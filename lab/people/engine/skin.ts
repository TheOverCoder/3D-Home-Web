import { Matrix4, Vector3, type Object3D } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import type { V3 } from '../sdf'

// The round of a body, for whatever lies on it, hangs over it or is pressed to it (hair, a full sack). Nobody draws it by hand
// and nobody lists it: it is read off the corners of whoever is drawn, dressed as they are. Each limb is a line through its
// bone, and round it a small table: how far out the skin is, so high along the line and so far about it. So a nose stands out,
// a cheek is as full as it is, a belly is as deep as it is, and a new shape or a new shirt needs no word here.

/** how many heights along a limb, how many ways about it */
const [HIGH, ROUND] = [10, 20]
/** a corner is of a limb whose bone has so much of it */
const OF = 0.35
type Id = (typeof LINES)[number][0]
/** each limb: its name, its bone, and to where its line goes (none: straight up); how thick it is where nobody is drawn */
const LINES = [
  ['head', 'head', null, 0.09],
  ['neck', 'neck', 'head', 0.05],
  ['chest', 'chest', 'neck', 0.115],
  ['belly', 'spine', 'chest', 0.115],
  ['hips', 'hips', 'spine', 0.12],
  ['armL', 'armL', 'elbowL', 0.045],
  ['armR', 'armR', 'elbowR', 0.045],
  ['foreL', 'elbowL', 'wristL', 0.036],
  ['foreR', 'elbowR', 'wristR', 0.036],
  ['thighL', 'thighL', 'kneeL', 0.08],
  ['thighR', 'thighR', 'kneeR', 0.08],
  ['shinL', 'kneeL', 'ankleL', 0.05],
  ['shinR', 'kneeR', 'ankleR', 0.05],
] as const satisfies readonly (readonly [string, BoneName, BoneName | null, number])[]
type Limb = {
  id: Id
  bone: BoneName
  /** where its line starts, which way it goes, and the two ways across it; from where to where there is skin */
  a: Vector3
  y: Vector3
  u: Vector3
  w: Vector3
  from: number
  to: number
  r: Float32Array
  /** and the furthest out it is anywhere */
  most: number
  /** to the world from where it was made, and back */
  m: Matrix4
  back: Matrix4
}
const [P, Q] = [new Vector3(), new Vector3()]
const line = ([id, bone, end]: (typeof LINES)[number], joints: Record<BoneName, readonly number[]>): Limb => {
  const a = new Vector3(...(joints[bone] as V3))
  const y = end ? new Vector3(...(joints[end] as V3)).sub(a) : new Vector3(0, 0.12, 0)
  const long = y.length()
  y.normalize()
  const w = new Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize()
  return { id, bone, a, y, u: new Vector3().crossVectors(y, w), w, from: 0, to: long, r: new Float32Array(HIGH * ROUND), most: 0, m: new Matrix4(), back: new Matrix4() }
}

export class Skin {
  /** the way out of what `off` was asked of (the world's) */
  readonly out = new Vector3()
  /** whose skin that was */
  whose: Id | null = null
  private size = 1
  private constructor(
    private readonly joints: Record<BoneName, readonly number[]>,
    readonly limbs: readonly Limb[],
  ) {
    for (const o of limbs) o.most = Math.max(...o.r)
  }
  /** Nobody is drawn: a round body of the usual thickness. */
  static plain(joints: Record<BoneName, readonly number[]>, by: Partial<Record<Id, number>> = {}) {
    return new Skin(
      joints,
      LINES.map((l) => {
        const o = line(l, joints)
        o.r.fill(by[l[0]] ?? l[3])
        if (l[0] === 'head') [o.from, o.to] = [-0.1, 0.1]
        return o
      }),
    )
  }
  /** Of a drawn body: `P` its corners where they were made, `BI` and `BW` its bones; `but`: corners that are not of it. */
  static of(P0: ArrayLike<number>, BI: ArrayLike<number>, BW: ArrayLike<number>, joints: Record<BoneName, readonly number[]>, but: Uint8Array) {
    const limbs = LINES.map((l) => line(l, joints))
    const by = new Map(limbs.map((o) => [BONES.indexOf(o.bone), { o, all: [] as number[] }]))
    for (let v = 0; v < P0.length / 3; v++) if (!but[v]) for (let k = 0; k < 4; k++) if (BW[v * 4 + k] > OF * 255) by.get(BI[v * 4 + k])?.all.push(v)
    for (const { o, all } of by.values()) {
      if (all.length < 30) {
        o.r.fill(0)
        continue
      }
      // (its line goes through its middle)
      const c = new Vector3()
      for (const v of all) c.add(P.fromArray(P0, v * 3))
      c.divideScalar(all.length).sub(o.a)
      o.a.add(c.addScaledVector(o.y, -c.dot(o.y)))
      const up = all.map((v) => P.fromArray(P0, v * 3).sub(o.a).dot(o.y)).sort((p, q) => p - q) // prettier-ignore
      ;[o.from, o.to] = [up[0], up[up.length - 1]]
      for (const v of all) {
        P.fromArray(P0, v * 3).sub(o.a)
        const t = P.dot(o.y)
        const [x, z] = [P.dot(o.u), P.dot(o.w)]
        const i = Math.min(HIGH - 1, Math.floor(((t - o.from) / (o.to - o.from)) * HIGH))
        const j = Math.round((Math.atan2(x, z) / (Math.PI * 2) + 1) * ROUND) % ROUND
        o.r[i * ROUND + j] = Math.max(o.r[i * ROUND + j], Math.hypot(x, z))
      }
      // (where no corner fell, as far as the nearest beside it that has one)
      for (let i = 0; i < HIGH; i++) {
        const row = o.r.slice(i * ROUND, (i + 1) * ROUND)
        for (let j = 0; j < ROUND; j++)
          for (let d = 1; d <= ROUND / 2 && !o.r[i * ROUND + j]; d++) o.r[i * ROUND + j] = Math.max(row[(j + d) % ROUND], row[(j + ROUND - d) % ROUND])
      }
    }
    return new Skin(joints, limbs)
  }
  /** Where the body is now. */
  place(bones: Record<BoneName, Object3D> | readonly Object3D[]) {
    const at = (b: BoneName) => (Array.isArray(bones) ? (bones as readonly Object3D[])[BONES.indexOf(b)] : (bones as Record<BoneName, Object3D>)[b]).matrixWorld
    this.size = at('hips').getMaxScaleOnAxis()
    this.some = this.limbs
    for (const o of this.limbs) {
      const [x, y, z] = this.joints[o.bone]
      o.m.copy(at(o.bone)).multiply(AWAY.makeTranslation(-x, -y, -z))
      o.back.copy(o.m).invert()
    }
    return this
  }
  /** From now on only the limbs are asked that come as near as `far` to a place (until `place`). */
  near(x: Vector3, far: number, of: (id: Id) => boolean) {
    this.some = this.limbs.filter((o) => {
      if (!of(o.id)) return false
      P.copy(x).applyMatrix4(o.back).sub(o.a)
      const t = P.dot(o.y)
      const over = Math.max(o.from - t, t - o.to, 0)
      return Math.hypot(Math.max(0, Math.sqrt(Math.max(0, P.lengthSq() - t * t)) - o.most), over) * this.size < far
    })
  }
  private some: readonly Limb[] = []
  /** How far a place of the world is from the skin (metres; under 0: inside), and the way out of it in `out`. `of`: only these;
   *  `under`: nothing is said of what is further than this (9 then). */
  off(x: Vector3, of?: (id: Id) => boolean, under = 9): number {
    let [least, whose] = [under, null as Limb | null]
    for (const o of this.some) {
      if (of && !of(o.id)) continue
      P.copy(x).applyMatrix4(o.back).sub(o.a)
      const t = P.dot(o.y)
      if (t < o.from || t > o.to) continue
      const [a, b] = [P.dot(o.u), P.dot(o.w)]
      const l = Math.hypot(a, b)
      if (l - o.most >= least) continue
      const d = l - this.at(o, t, a, b)
      if (d >= least) continue
      ;[least, whose] = [d, o]
      if (l > 1e-6) Q.copy(o.u).multiplyScalar(a / l).addScaledVector(o.w, b / l) // prettier-ignore
      else Q.copy(o.w)
    }
    if (!whose) {
      this.whose = null
      return 9
    }
    this.whose = whose.id
    this.out.copy(Q).transformDirection(whose.m)
    return least * this.size
  }
  private at(o: Limb, t: number, a: number, b: number) {
    const u = Math.min(HIGH - 1, Math.max(0, ((t - o.from) / (o.to - o.from)) * HIGH - 0.5))
    const v = (Math.atan2(a, b) / (Math.PI * 2) + 1) * ROUND
    const [i, j] = [Math.min(HIGH - 2, Math.floor(u)), Math.floor(v)]
    const [p, q] = [u - i, v - j]
    const [j0, j1] = [j % ROUND, (j + 1) % ROUND]
    const r = o.r
    return (r[i * ROUND + j0] * (1 - q) + r[i * ROUND + j1] * q) * (1 - p) + (r[(i + 1) * ROUND + j0] * (1 - q) + r[(i + 1) * ROUND + j1] * q) * p
  }
}
const AWAY = new Matrix4()
