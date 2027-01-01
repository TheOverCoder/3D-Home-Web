import { Quaternion, Vector3, type Object3D, type SkinnedMesh } from 'three'
import type { Bone as BoneName } from '../../people/bones'
import type { Body, World } from '../../physics/world'
import type { Mannequin } from './figure'
import { Balance } from './balance'
import { Recoil } from './recoil'

// Someone stands among things that fall, roll and fly: each part of the body is a round thing of the same world, where its
// bones are in this very frame. What meets it meets the body itself, by the laws of every other thing; what is pushed into it
// goes to ./recoil.ts, and the body gives; and to ./balance.ts, and if it was too much for where they stand, they step.

/** From a bone to a bone (or `up` from it), how thick (metres of a middle body, dressed), and what of them it moves. Of someone who
 *  is drawn it is measured on them, with their clothes and hair; this is for the bare bones of a test, and where to look first. */
type Limb = { id: string; from: BoneName; to: BoneName | null; round: number; of: 'head' | 'trunk' | 'legs'; up?: number }
type Side = 'L' | 'R'
const both = (f: (s: Side) => Limb[]) => (['L', 'R'] as const).flatMap(f)
export const LIMBS: readonly Limb[] = [
  { id: 'skull', from: 'head', to: null, round: 0.133, of: 'head', up: 0.125 },
  { id: 'neck', from: 'neck', to: 'head', round: 0.054, of: 'head' },
  { id: 'back', from: 'spine', to: 'chest', round: 0.126, of: 'trunk' },
  { id: 'hip', from: 'hips', to: 'spine', round: 0.121, of: 'trunk' },
  ...both((s) => [
    { id: `shoulder${s}`, from: 'neck', to: `arm${s}`, round: 0.068, of: 'trunk' },
    { id: `arm${s}`, from: `arm${s}`, to: `elbow${s}`, round: 0.056, of: 'trunk' },
    { id: `fore${s}`, from: `elbow${s}`, to: `wrist${s}`, round: 0.035, of: 'trunk' },
    { id: `thigh${s}`, from: `thigh${s}`, to: `knee${s}`, round: 0.09, of: 'legs' },
    { id: `shin${s}`, from: `knee${s}`, to: `ankle${s}`, round: 0.055, of: 'legs' },
  ]),
]
const [A, B, D, UP] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0, 1, 0)]
const Q = new Quaternion()

/** How thick each limb of someone is as they are drawn: every corner goes to the limb it is nearest to, and the middle one of them
 *  tells. Read where they were sculpted, so no pose changes it, and nothing has to be told when a garment or a build is new. */
function thick(who: Mannequin, mesh: SkinnedMesh): Map<Limb, number> {
  const P = mesh.geometry.attributes.position
  const { joints } = who.info
  const axes = LIMBS.map((o) => {
    const a = new Vector3(...joints[o.from])
    if (!o.to) return { o, a: a.setY(a.y + o.up!), d: new Vector3(), k: 0, all: [] as number[] }
    const d = new Vector3(...joints[o.to]).sub(a)
    return { o, a, d, k: 1 / d.lengthSq(), all: [] as number[] }
  })
  for (let k = 0; k < P.count; k += 3) {
    let [least, far, whose] = [9, 0, axes[0]]
    for (const q of axes) {
      B.fromBufferAttribute(P, k).sub(q.a)
      const d = B.addScaledVector(q.d, -Math.min(1, Math.max(0, B.dot(q.d) * q.k))).length()
      if (d - q.o.round < least) [least, far, whose] = [d - q.o.round, d, q]
    }
    whose.all.push(far)
  }
  return new Map(axes.map(({ o, all }) => [o, all.length > 20 ? Math.min(1.6 * o.round, all.sort((p, q) => p - q)[all.length >> 1]) : o.round]))
}

export class Struck {
  readonly recoil: Recoil
  readonly balance: Balance
  /** whoever moves them is told here how far their feet have to go (the world's metres) */
  goes: ((x: number, z: number) => void) | null = null
  private readonly limbs: { o: Limb; b: Body }[]
  constructor(
    private readonly who: Mannequin,
    readonly world: World,
    kg: number,
    mesh?: SkinnedMesh,
  ) {
    const rounds = mesh && thick(who, mesh)
    this.recoil = new Recoil(who, kg)
    this.balance = new Balance(kg, who.info.tall)
    const { tall } = who.info
    this.limbs = LIMBS.map((o) => {
      this.place(o)
      const long = B.length() / 2
      const at = [A.x, A.y, A.z] as const
      const round = (rounds?.get(o) ?? o.round) * tall
      const b = world.add({ id: o.id, is: 'skin', kg: 1, form: o.to ? 'rod' : 'ball', size: o.to ? [round, long] : [round], at, held: true })
      b.q.copy(Q)
      return { o, b }
    })
  }
  /** Where it is now: its middle in `A`, the way from end to end in `B`, its turn in `Q`. */
  private place({ from, to, up = 0 }: Limb) {
    const at = (b: BoneName, into: Vector3) => into.setFromMatrixPosition((this.who.bones[b] as unknown as Object3D).matrixWorld)
    at(from, A)
    if (to) at(to, B).sub(A)
    else B.set(0, 0, 0)
    if (up) A.add(D.set(0, up * this.who.info.tall, 0).applyQuaternion((this.who.bones[from] as unknown as Object3D).getWorldQuaternion(Q)))
    A.addScaledVector(B, 0.5)
    Q.setFromUnitVectors(UP, D.copy(B).normalize())
    if (!to) Q.identity()
  }
  /** One frame, after the movement put the bones: the body gives for what hit it until now, and then the world goes on. */
  step(dt: number, each?: (w: World) => void) {
    this.recoil.step(dt)
    for (const { o, b } of this.limbs) {
      this.place(o)
      this.world.lead(b, A, Q, dt)
    }
    this.world.run(dt, each)
    const feet = A.setFromMatrixPosition(this.who.root!.matrixWorld)
    for (const { o, b } of this.limbs) {
      if (b.push.lengthSq()) {
        this.recoil.hit(o.of, b.pushAt, b.push)
        this.balance.hit(D.copy(b.pushAt).sub(feet), b.push)
      }
      b.push.set(0, 0, 0)
    }
    if (!this.goes) return
    const e = this.who.root!.matrixWorld.elements
    const { x, z } = this.balance.step(dt, Math.atan2(e[8], e[10]), D)
    if (x || z) this.goes(x, z)
  }
}
