import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import type { Built } from '../../engines/base/thing'
import type { Grip, Held } from '../../engines/tools/engine'
import { toolSize } from '../../engines/tools/kit'
import type { Pose } from '../draw'
import { ARM_OUT } from '../bones'
import { Full } from './full'
import { lipsOf } from '../../engines/motion/figure'
import type { Person } from './assemble'
import { shapeFrom } from './recipe'
import type { V3 } from '../sdf'

// Things in a person's hands. A closed fist has a line through it, from the little finger to the thumb: a handle lies on
// it. What hangs (a bucket) stays upright whatever the arm does; what two hands carry stands between them.

type Side = 'L' | 'R'
/** The sculpted hand (../body.ts), in the metres of a hand of size 1, down from the wrist: how long it is, how far out of
 *  the arm's line the palm's face is, and where a handle lies along the palm. */
export const HAND = { long: 0.143, palm: 0.02, at: 0.045 }
/** How far the fingers turn about their one joint until their inner side lies on a thing so thick (metres of that hand)
 *  that lies there on the palm. Measured on the hand's own shape; hold.test.ts holds every tool to it. */
const CURL: [thick: number, curl: number][] = [[0.003, 1.71], [0.006, 1.62], [0.009, 1.55], [0.012, 1.49], [0.016, 1.41], [0.02, 1.34], [0.024, 1.27], [0.028, 1.21], [0.032, 1.15], [0.036, 1.09], [0.039, 1.06]] // prettier-ignore
/** the widest thing a hand closes round, against its own length (a fifth of it is comfortable) */
const WIDEST = 0.27
/** A hand round a thing `thick` across (in the person's own metres; `size`: the hand against the middle one): how far the
 *  fingers close, and where the thing's middle is from the wrist, down the hand and out of the palm. The fingers have one
 *  joint: the thing lies on the palm, one radius out of it, and they come down until they touch it. So a thin thing is in
 *  a tight fist and a thick one in an open curl. */
export function grasp(thick: number, size = 1): { curl: number; along: number; out: number } {
  const t = Math.min(thick / size, WIDEST * HAND.long)
  const at = CURL.findIndex(([q]) => q >= t)
  const k = at < 0 ? CURL.length - 1 : Math.max(1, at)
  const [[t0, c0], [t1, c1]] = [CURL[k - 1], CURL[k]]
  const curl = c0 + (c1 - c0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
  return { curl, along: HAND.at * size, out: (HAND.palm + t / 2) * size }
}
/** Between the first two fingers, half closed: where they meet near their ends, from the wrist (down the hand, out of the
 *  palm, to the thumb; metres of a hand of size 1), and how far they lean there out of the hand's own line. Measured on
 *  the hand's own shape; hold.test.ts holds them to it. */
const PINCH = { curl: 0.55, along: 0.11, out: 0.009, side: 0.0208, lean: 0.3 }
/** the fingers' joint, down the hand */
const JOINT = 0.08
/** Where a hand has what it holds: `curl` its fingers, from its wrist down the hand, out of the palm and to the thumb (own
 *  metres), and how far the thing's line is turned from the thumb's to straight through between the fingers. */
export type Has = { curl: number; along: number; out: number; side: number; through: number | null }
export function pinched(size = 1): Has {
  const { curl, along, out, side, lean } = PINCH
  const [c, s, a] = [Math.cos(curl), Math.sin(curl), along - JOINT]
  return { curl, along: (JOINT + a * c - out * s) * size, out: (a * s + out * c) * size, side: side * size, through: curl + lean }
}
/** The same of any thing: pinched, in a fist as thick as it is, or (none) in the closed hand's middle. `size`: the
 *  hand against the middle one; `by`: that with its arm. */
export function hasIn(held: { thick?: number; grip?: Grip }, tall: number, size: number, by: number): Has {
  if (held.grip?.pinch) return pinched(size)
  return { curl: CLOSED, along: 0.074 * by, out: 0.021 * by, ...(held.thick && grasp(held.thick / tall, size)), side: 0.004, through: null }
}
/** The middle of what a hand holds, in its wrist's own space, and the way it is turned (y: to the thumb, z: to the
 *  fingers; of a pinched thing y: out of the palm, z: on along the fingers). */
export function fist(p: Person, side: Side, held: { thick?: number; grip?: Grip }): { at: Vector3; turn: Quaternion } {
  const s = shapeFrom(p.recipe.shape)
  const k = side === 'L' ? 1 : -1
  const down = new Vector3(Math.sin(ARM_OUT) * k, -Math.cos(ARM_OUT), 0)
  const thumb = new Vector3(0, 0, 1)
  // (the palm looks at the thigh)
  const palm = new Vector3(-Math.cos(ARM_OUT) * k, -Math.sin(ARM_OUT), 0)
  const g = hasIn(held, p.info.tall, s.hands, s.hands * (0.6 + 0.4 * s.limb) * 0.98)
  const at = down.clone().multiplyScalar(g.along).addScaledVector(palm, g.out).addScaledVector(thumb, g.side)
  return { at, turn: lies(g, down, palm, thumb) }
}
/** How a held thing's axes lie in a hand whose own are given: down to the fingers, out of the palm, to the thumb. */
export function lies(g: Has, down: Vector3, palm: Vector3, thumb: Vector3): Quaternion {
  let [y, z] = [thumb, down]
  if (g.through !== null) {
    const [c, s] = [Math.cos(g.through), Math.sin(g.through)]
    y = palm.clone().multiplyScalar(c).addScaledVector(down, -s)
    z = down.clone().multiplyScalar(c).addScaledVector(palm, s)
  }
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z))
}
const v3 = (v: V3) => new Vector3(...v)
/** Turns a tool so that its grip is where a hand is: its thumb line along y, its knuckles along z. (What lies in an open
 *  hand looks where the palm does, and that is another way in each hand.) */
export function gripTurn(g: Grip, side: Side): Quaternion {
  const y = v3(g.along).normalize()
  const z = v3(g.out)
  z.addScaledVector(y, -z.dot(y)).normalize()
  if (g.palm) {
    const x = z.multiplyScalar(side === 'L' ? -1 : 1)
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y))).invert()
  }
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z)).invert()
}
const UP = new Vector3(0, 1, 0)
/** What hangs in a hand turned so: upright, and turned about as the hand turns it. */
export function upright(turn: Quaternion): Quaternion {
  const f = new Vector3(0, 0, 1).applyQuaternion(turn)
  if (Math.hypot(f.x, f.z) < 0.2) f.set(1, 0, 0).applyQuaternion(turn).cross(UP)
  return turn.setFromAxisAngle(UP, Math.atan2(f.x, f.z))
}

/** A tool as large as who holds it can manage: a child has a child's rake. Of `toolOf`, before `build`; `tall` is the
 *  person's (`info.tall`). Its grips go with it. */
export function forHand(held: Held, tall: number): Held {
  const size = toolSize(tall)
  if (Math.abs(size - 1) < 0.02) return held
  const at = (v: V3): V3 => [v[0] * size, v[1] * size, v[2] * size]
  const grip = <G extends Grip | undefined>(g: G): G => (g ? { ...g, at: at(g.at) } : g) as G
  for (const p of Object.values(held.parts)) p.shape.place([0, 0, 0], [0, 0, 0], [size, size, size])
  return {
    ...held,
    size: at(held.size),
    grip: grip(held.grip),
    second: grip(held.second),
    kg: held.kg * size * size,
    thick: held.thick && held.thick * size,
    both: held.both && held.both * size,
    rolls: held.rolls && at(held.rolls),
    solid: held.solid && { at: at(held.solid.at), half: at(held.solid.half) },
    mouth: held.mouth && { ...held.mouth, at: at(held.mouth.at), rim: held.mouth.rim && held.mouth.rim * size },
    burns: held.burns && at(held.burns),
    flame: held.flame && at(held.flame),
    hose: held.hose && { ...held.hose, at: at(held.hose.at) },
  }
}

/** How far fingers are closed round what they hold (Pose.fingersL and R). */
export const CLOSED = 1.25

/** How arms stand round what is held, over whatever else they do: a pose's arms. */
export function armsFor(h: Held, side: Side = 'R'): Pose {
  if (h.both) {
    // (hands as far apart as the thing is wide)
    const out = Math.max(-0.12, Math.min(0.5, (h.both - 0.36) * 1.1))
    return { armL: [0.55, out], armR: [0.55, out], elbowL: 1.1, elbowR: 1.1, fingersL: 0.5, fingersR: 0.5 }
  }
  const heavy = h.hangs && h.size[2] > 0.15
  const arm = (heavy ? [0.06, 0.16] : [0.5, 0.14]) as [number, number]
  return { [`arm${side}`]: arm, [`elbow${side}`]: heavy ? 0.12 : 1.35, [`fingers${side}`]: CLOSED }
}

/** One thing held by one person. Call `step` after every pose. */
export class Holding {
  readonly group = new Group()
  /** it is full of grain: it gives and shifts */
  readonly full: Full | null = null
  /** a tool of two hands that only the first one has now (over a shoulder) */
  one = false
  /** it stands on the ground by itself, in nobody's hands: where (the person's own room) */
  stands: Vector3 | null = null
  constructor(
    readonly person: Person,
    readonly held: Held,
    readonly built: Built,
    /** the hand that has its first grip, or it is in the lips */
    public side: Side | 'mouth' = 'R',
  ) {
    this.group.add(built.root)
    if (held.full && held.both) this.full = new Full(built.root, person)
    this.person.root.add(this.group)
    this.step()
  }
  /** Where a hand's middle is, in the person's own room. */
  of(side: Side): Vector3 {
    return this.at(side).at.applyMatrix4(this.person.root.matrixWorld.clone().invert())
  }
  private at(side: Side) {
    const f = fist(this.person, side, this.held)
    const b = this.person.bones[`wrist${side}`]
    return { at: f.at.applyMatrix4(b.matrixWorld), turn: f.turn.premultiply(b.getWorldQuaternion(new Quaternion())) }
  }
  /** How much the palms are under what they carry (0: they look at each other). */
  private under() {
    let up = 0
    for (const s of ['L', 'R'] as const) up += v3([-Math.cos(ARM_OUT) * (s === 'L' ? 1 : -1), -Math.sin(ARM_OUT), 0]).transformDirection(this.person.bones[`wrist${s}`].matrixWorld).y / 2
    const u = Math.min(1, Math.max(0, (up - 0.2) / 0.5))
    return u * u * (3 - 2 * u)
  }
  /** `dt`: seconds since the last time, for what shifts in it. */
  step(dt = 1 / 60) {
    const { person: p, held, group } = this
    p.root.updateWorldMatrix(true, true)
    if (this.stands) {
      group.position.copy(this.stands)
      group.quaternion.identity()
      group.updateWorldMatrix(true, false)
      return
    }
    const inside = p.root.matrixWorld.clone().invert()
    const own = p.root.getWorldQuaternion(new Quaternion()).invert()
    const at = new Vector3()
    const turn = new Quaternion()
    if (this.side === 'mouth') {
      // (its other end a little lower: nobody bites it level)
      const m = held.mouth ?? { at: held.grip.at, along: held.grip.along }
      const head = p.bones.head
      at.set(...lipsOf(p.info.head / 1.18, p.recipe.face))
      at.applyMatrix4(head.matrixWorld).applyMatrix4(inside)
      const way = new Vector3(0, 0.25, -1).normalize().applyQuaternion(head.getWorldQuaternion(turn)).applyQuaternion(own)
      turn.setFromUnitVectors(v3(m.along).normalize(), way)
      group.quaternion.copy(turn)
      group.position.copy(at).sub(v3(m.at).applyQuaternion(turn))
      return
    }
    if (held.both) {
      // between two hands, level from hand to hand, its front where they look
      const [l, r] = [this.at('L').at.applyMatrix4(inside), this.at('R').at.applyMatrix4(inside)]
      at.copy(l).add(r).multiplyScalar(0.5)
      const x = l.sub(r).normalize()
      const z = new Vector3().crossVectors(x, UP).normalize()
      if (held.spins) {
        // (a wheel on its column: that stays straight ahead, and the wheel goes round as the hands do)
        const u = v3(held.spins).normalize()
        turn.multiply(new Quaternion().setFromAxisAngle(u, Math.atan2(x.dot(new Vector3().crossVectors(u, new Vector3(1, 0, 0))), x.x)))
      } else turn.setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z))
      if (held.rolls) {
        // (tipped from the hands until its wheel is on the ground)
        const [y, far] = [held.rolls[1] - held.grip.at[1], held.rolls[2] - held.grip.at[2]]
        const long = Math.hypot(y, far)
        const down = Math.max(-0.9, Math.min(0.9, at.y / long))
        turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.atan2(y, far) + Math.asin(down)))
      }
      const grip = v3(held.grip.at)
      // (by its sides between two hands; on them once the palms are under it)
      if (held.full) grip.y *= 1 - this.under()
      group.position.copy(at).sub(grip.applyQuaternion(turn))
      group.quaternion.copy(turn)
      if (this.full) {
        group.updateWorldMatrix(true, false)
        this.full.step(group.matrixWorld, dt)
      }
      return
    }
    const h = this.at(this.side)
    at.copy(h.at).applyMatrix4(inside)
    turn.copy(h.turn).premultiply(own).multiply(gripTurn(held.grip, this.side))
    if (held.hangs) upright(turn)
    else if (held.second && !this.one) {
      // two hands on one pole: it lies on the line between them
      const o = this.at(this.side === 'R' ? 'L' : 'R').at.applyMatrix4(inside)
      const line = o.sub(at)
      if (line.length() > 0.08 && line.length() < 1.2) {
        const own2 = v3(held.second.at).sub(v3(held.grip.at)).applyQuaternion(turn).normalize()
        turn.premultiply(new Quaternion().setFromUnitVectors(own2, line.normalize()))
      }
    }
    group.quaternion.copy(turn)
    group.position.copy(at).sub(v3(held.grip.at).applyQuaternion(turn))
  }
  drop() {
    this.person.root.remove(this.group)
  }
}
