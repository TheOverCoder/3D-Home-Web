import { Quaternion, Vector3, type Object3D } from 'three'
import { build, discard, type Built } from '../base/thing'
import { toolOf } from '../tools/engine'
import type { Held } from '../tools/kit'
import { smooth } from './math'
import type { Mover } from './mover'

// One thing that two carry by its ends. The thing leads: it is where its two ends are, each end as high as the hands of
// whoever has it, and the hands are told where the ends are (`Mover.reach`), so they stay on it whatever the feet do. Whoever
// moves the two (the living world's bodies, a picture) says only how far up it is and whose hands are on it.

const UP = new Vector3(0, 1, 0)
const SIDE = new Vector3(0, 0, 1)
const [q, at, a, b] = [new Quaternion(), new Vector3(), new Vector3(), new Vector3()]
/** how far before the body the hands have it (m), and how far in from its end, and from its middle line to each side */
export const REACH = 0.3
const IN = 0.03
const WIDE = 0.105
/** How high the hands of someone hang with a thing in them that is `REACH` before the body (metres). */
const hang = ({ figure: f }: Mover) => (f.shoulder - Math.sqrt(Math.max(0, (0.96 * f.arm) ** 2 - (REACH / f.tall) ** 2))) * f.tall
/** How far apart the two stand who carry something so long. */
export const apartFor = (ends: number) => ends + 2 * REACH
export type Carrier = { mover: Mover }
export class Shared {
  readonly held: Held
  private readonly built: Built
  constructor(
    readonly what: string,
    seed: number,
    private readonly parent: Object3D,
  ) {
    this.held = toolOf(what, seed)
    this.built = build(this.held)
    this.built.root.name = what
    parent.add(this.built.root)
  }
  get root() {
    return this.built.root
  }
  /** `front` has its +x end and `back` the other. `up`: 0 it stands on the ground, 1 it is carried; `on`: whose hands are on
   *  it; `lies`: where it stands while it is on the ground (its middle, and which way its +x end looks): none, between them. */
  step(front: Carrier, back: Carrier, up: number, on: readonly [boolean, boolean], lies?: { x: number; z: number; yaw: number }) {
    const { root } = this.built
    const [f, k] = [front.mover.place, back.mover.place]
    const e = smooth(0, 1, up)
    const way = Math.atan2(f.x - k.x, f.z - k.z)
    // (on the ground it is where it was put; in the hands, between whoever has it)
    const yaw = lies ? lies.yaw + Math.atan2(Math.sin(way - lies.yaw), Math.cos(way - lies.yaw)) * e : way
    const [x, z] = lies ? [lies.x + ((f.x + k.x) / 2 - lies.x) * e, lies.z + ((f.z + k.z) / 2 - lies.z) * e] : [(f.x + k.x) / 2, (f.z + k.z) / 2]
    const grip = this.held.grip.at[1]
    const long = this.held.ends ?? this.held.size[0] * 2
    // each end as high as its own hands: a tall one and a short one carry it tilted
    const high = (m: Mover) => Math.max(0, hang(m) - grip) * e
    const [yf, yb] = [f.y + high(front.mover), k.y + high(back.mover)]
    root.position.set(x, (yf + yb) / 2, z)
    root.quaternion.setFromAxisAngle(UP, yaw - Math.PI / 2).multiply(q.setFromAxisAngle(SIDE, Math.atan2(yf - yb, long)))
    root.updateMatrixWorld(true)
    for (const [c, end, has] of [
      [front, 1, on[0]],
      [back, -1, on[1]],
    ] as const) {
      if (!has) {
        c.mover.reach('L', null)
        c.mover.reach('R', null)
        continue
      }
      a.set(end * (long / 2 - IN), grip, WIDE)
      b.set(end * (long / 2 - IN), grip, -WIDE)
      root.localToWorld(a)
      root.localToWorld(b)
      // (whichever of the two is on their left)
      const p = c.mover.place
      at.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw))
      const left = (a.x - b.x) * at.x + (a.z - b.z) * at.z > 0
      c.mover.reach('L', (left ? a : b).toArray(), 1)
      c.mover.reach('R', (left ? b : a).toArray(), 1)
    }
  }
  /** Their hands are their own again. */
  free(front?: Carrier, back?: Carrier) {
    for (const c of [front, back]) for (const h of ['L', 'R'] as const) c?.mover.reach(h, null)
  }
  /** It stands on the ground, and nobody has it: just let go, it comes down in no time. */
  rest(lies: { x: number; z: number; yaw: number }, dt: number) {
    const { root } = this.built
    root.position.set(lies.x, Math.max(0, root.position.y - 1.6 * dt), lies.z)
    root.quaternion.setFromAxisAngle(UP, lies.yaw - Math.PI / 2)
    root.updateMatrixWorld(true)
  }
  /** Nobody has it any more, and it is gone. */
  drop(front?: Carrier, back?: Carrier) {
    this.free(front, back)
    this.parent.remove(this.built.root)
    discard(this.built)
  }
}
