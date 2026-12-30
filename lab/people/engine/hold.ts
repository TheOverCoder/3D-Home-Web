import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import type { Built } from '../../engines/base/thing'
import type { Grip, Held } from '../../engines/tools/engine'
import { toolSize } from '../../engines/tools/kit'
import type { Pose } from '../draw'
import { ARM_OUT } from '../bones'
import type { Person } from './assemble'
import { shapeFrom } from './recipe'
import type { V3 } from '../sdf'

// Things in a person's hands. A closed fist has a line through it, from the little finger to the thumb: a handle lies on
// it. What hangs (a bucket) stays upright whatever the arm does; what two hands carry stands between them.

type Side = 'L' | 'R'
/** The middle of a closed hand, in its wrist's own space, and the way it is turned (y: to the thumb, z: to the fingers). */
export function fist(p: Person, side: Side): { at: Vector3; turn: Quaternion } {
  const s = shapeFrom(p.recipe.shape)
  const k = side === 'L' ? 1 : -1
  const down = new Vector3(Math.sin(ARM_OUT) * k, -Math.cos(ARM_OUT), 0)
  const thumb = new Vector3(0, 0, 1)
  // (the palm looks at the thigh)
  const palm = new Vector3(-Math.cos(ARM_OUT) * k, -Math.sin(ARM_OUT), 0)
  const size = s.hands * (0.6 + 0.4 * s.limb) * 0.98
  const at = down
    .clone()
    .multiplyScalar(0.074 * size)
    .addScaledVector(palm, 0.021 * size)
    .addScaledVector(thumb, 0.004)
  const x = new Vector3().crossVectors(thumb, down)
  return { at, turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, thumb, down)) }
}
const v3 = (v: V3) => new Vector3(...v)
/** Turns a tool so that its grip is where a hand is: its thumb line along y, its knuckles along z. (What lies in an open
 *  hand looks where the palm does, and that is another way in each hand.) */
function gripTurn(g: Grip, side: Side): Quaternion {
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
  /** a tool of two hands that only the first one has now (over a shoulder) */
  one = false
  constructor(
    readonly person: Person,
    readonly held: Held,
    readonly built: Built,
    /** the hand that has its first grip */
    public side: Side = 'R',
  ) {
    this.group.add(built.root)
    this.person.root.add(this.group)
    this.step()
  }
  /** Where a hand's middle is, in the person's own room. */
  of(side: Side): Vector3 {
    return this.at(side).at.applyMatrix4(this.person.root.matrixWorld.clone().invert())
  }
  private at(side: Side) {
    const f = fist(this.person, side)
    const b = this.person.bones[`wrist${side}`]
    return { at: f.at.applyMatrix4(b.matrixWorld), turn: f.turn.premultiply(b.getWorldQuaternion(new Quaternion())) }
  }
  step() {
    const { person: p, held, group } = this
    p.root.updateWorldMatrix(true, true)
    const inside = p.root.matrixWorld.clone().invert()
    const own = p.root.getWorldQuaternion(new Quaternion()).invert()
    const at = new Vector3()
    const turn = new Quaternion()
    if (held.both) {
      // between two hands, level from hand to hand, its front where they look
      const [l, r] = [this.at('L').at.applyMatrix4(inside), this.at('R').at.applyMatrix4(inside)]
      at.copy(l).add(r).multiplyScalar(0.5)
      const x = l.sub(r).normalize()
      const z = new Vector3().crossVectors(x, UP).normalize()
      if (held.spins) {
        // (a wheel on its column: that stays, and the wheel goes round as the hands do)
        const flat = Math.atan2(z.x, z.z)
        turn.setFromAxisAngle(UP, flat)
        const u = v3(held.spins).normalize()
        const l = x.applyQuaternion(turn.clone().invert())
        turn.multiply(new Quaternion().setFromAxisAngle(u, Math.atan2(l.dot(new Vector3().crossVectors(u, new Vector3(1, 0, 0))), l.x)))
      } else turn.setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z))
      if (held.rolls) {
        // (tipped from the hands until its wheel is on the ground)
        const [y, far] = [held.rolls[1] - held.grip.at[1], held.rolls[2] - held.grip.at[2]]
        const long = Math.hypot(y, far)
        const down = Math.max(-0.9, Math.min(0.9, at.y / long))
        turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.atan2(y, far) + Math.asin(down)))
      }
      group.position.copy(at).sub(v3(held.grip.at).applyQuaternion(turn))
      group.quaternion.copy(turn)
      return
    }
    const h = this.at(this.side)
    at.copy(h.at).applyMatrix4(inside)
    turn.copy(h.turn).premultiply(own).multiply(gripTurn(held.grip, this.side))
    if (held.hangs) {
      // (upright, and turned about as the hand turns it)
      const f = new Vector3(0, 0, 1).applyQuaternion(turn)
      if (Math.hypot(f.x, f.z) < 0.2) f.set(1, 0, 0).applyQuaternion(turn).cross(UP)
      turn.setFromAxisAngle(UP, Math.atan2(f.x, f.z))
    } else if (held.second && !this.one) {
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
