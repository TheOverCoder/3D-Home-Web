import { Line3, Quaternion, Vector3 } from 'three'
import { ARM_OUT } from '../../people/bones'
import type { Holding } from '../../people/engine/hold'
import type { Mannequin } from './figure'
import type { Mover } from './mover'

// How near a hand, a mouth and a thing really are, in numbers: measured on the bones and on the thing as they are shown,
// not on what the pose wanted. For the tests, and for whoever looks at an act and asks what is wrong with it.

/** The skull under its hair, and the skin over the bones of a hand and its fingers, for what burns (own metres). */
const [HEAD, HAND] = [[0.1, 0.15, 0.118], 0.014]
export type Touch = {
  /** the hand from where the act wants it (metres) */
  hand: number
  /** what touches the lips from the lips, and how far it turns from straight into them (radians; none for an edge one
   *  drinks over): only while the act has it at the mouth */
  mouth?: number
  into?: number
  /** what burns from the nearest of the head and the hands (metres) */
  burns?: number
}
const [lips, at, on, q] = [new Vector3(), new Vector3(), new Vector3(), new Quaternion()]
/** Of one who holds this, now: after `Holding.step` and `inHand`. */
export function touchOf(mover: Mover, hold: Holding): Touch {
  const { held, group, person } = hold
  const { bones } = person
  const { figure: f } = mover
  person.root.updateWorldMatrix(true, true)
  const out: Touch = { hand: hold.side === 'mouth' ? 0 : mover.miss(hold.side === 'L' ? 0 : 1) }
  const wants = hold.side === 'mouth' ? 0 : mover.sips()
  // (what is on its way there, or taken from there, is not at the lips; an edge is at the lower one)
  if (held.mouth && wants !== null && wants < 0.007) {
    bones.head.localToWorld(lips.set(...f.lips))
    at.set(...held.mouth.at)
    if (held.mouth.rim) {
      group.worldToLocal(on.copy(lips)).sub(at).setY(0).setLength(held.mouth.rim)
      at.add(on)
    } else {
      on.set(...held.mouth.along).applyQuaternion(group.getWorldQuaternion(q))
      out.into = on.angleTo(at.set(0, 0, -1).applyQuaternion(bones.head.getWorldQuaternion(q)))
      at.set(...held.mouth.at)
    }
    out.mouth = group.localToWorld(at).distanceTo(lips)
  }
  if (held.burns && group.visible) {
    const here = group.localToWorld(at.set(...held.burns))
    bones.head.worldToLocal(on.copy(here)).sub(lips.set(0, 0.095 * f.head, 0.018 * f.head))
    const [x, y, z] = HEAD.map((r) => r * f.head)
    const far = on.length()
    let least = far - far / (Math.hypot(on.x / x, on.y / y, on.z / z) || 1e-6)
    here.divideScalar(f.tall)
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const tip = new Vector3(Math.sin(ARM_OUT) * k, -Math.cos(ARM_OUT), 0).multiplyScalar(0.062 * f.hand)
      const [a, b, c] = [bones[`wrist${s}`].getWorldPosition(new Vector3()), bones[`fingers${s}`].getWorldPosition(new Vector3()), bones[`fingers${s}`].localToWorld(tip)].map((v) =>
        v.divideScalar(f.tall),
      )
      for (const line of [new Line3(a, b), new Line3(b, c)]) least = Math.min(least, line.closestPointToPoint(here, true, on).distanceTo(here) - HAND * f.hand)
    }
    out.burns = least * f.tall
  }
  return out
}

/** The hips from a seat so high (metres; + over it): there is so much of a body under the joints of its thighs. */
export function offSeat(mover: Mover, person: Mannequin, seat: number): number {
  const { bones, root } = person as Mannequin & Pick<Holding['person'], 'root' | 'bones'>
  root.updateWorldMatrix(true, true)
  return (bones.thighL.getWorldPosition(at).y + bones.thighR.getWorldPosition(on).y) / 2 - mover.place.y - UNDER * mover.figure.k * mover.figure.tall - seat
}
/** (as ./rests.ts sits them down) */
const UNDER = 0.08
/** The hands from the height of a rim they are washed at (metres): the farther of the two. */
export const offRim = (mover: Mover, rim: number) => Math.max(...[1, 4].map((k) => Math.abs(mover.body.palm[k] * mover.figure.tall - rim)))

/** Where the eyes look from the straight way to a place of the world (radians), the head and the eyes in it as shown. */
export function offGaze(mover: Mover, person: Mannequin, to: readonly [number, number, number]): number {
  const { bones } = person as Mannequin & Pick<Holding['person'], 'bones'>
  const [yaw, up] = mover.eyes
  bones.head.localToWorld(lips.set(0, 0.08 * mover.figure.head, 0))
  on.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)).applyQuaternion(bones.head.getWorldQuaternion(q))
  return on.angleTo(at.set(...to).sub(lips))
}
/** The thing from the hands that have it (metres): each palm from its own grip, the farther one. What is in the air (thrown)
 *  or in the lips is in no hand. */
export function gapOf(mover: Mover, hold: Holding): number {
  const { held, group, side } = hold
  if (side === 'mouth' || !group.visible || mover.act?.flies || (mover.act?.lifts?.(mover.through) ?? 0) > 0) return 0
  const inIt = (s: 'L' | 'R') => hold.of(s).sub(group.position).applyQuaternion(q.copy(group.quaternion).invert())
  const grip = at.set(...held.grip.at)
  // (its two ends are alike: a book that is turned to its reader has the other one in the left hand)
  if (held.both) return Math.min(...[1, -1].map((way) => Math.max(...([['L', way], ['R', -way]] as const).map(([s, k]) => inIt(s).distanceTo(on.copy(grip).setX(grip.x + (k * held.both!) / 2)))))) // prettier-ignore
  const own = inIt(side).distanceTo(grip)
  if (!held.second || hold.one) return own
  // (the second hand may slide along the pole)
  const pole = new Line3(grip.clone(), new Vector3(...held.second.at))
  const o = inIt(side === 'L' ? 'R' : 'L')
  return Math.max(own, pole.closestPointToPoint(o, false, on).distanceTo(o))
}
/** The skin of an empty hand from a place of the world, and from the middle of a palm (metres). */
export function handFrom(mover: Mover, person: Holding['person'], s: 'L' | 'R', to: Vector3): number {
  const { figure: f } = mover
  const tip = new Vector3(Math.sin(ARM_OUT) * (s === 'L' ? 1 : -1), -Math.cos(ARM_OUT), 0).multiplyScalar(0.062 * f.hand)
  const [a, b, c] = [person.bones[`wrist${s}`].getWorldPosition(new Vector3()), person.bones[`fingers${s}`].getWorldPosition(new Vector3()), person.bones[`fingers${s}`].localToWorld(tip)]
  return Math.max(0, Math.min(...[new Line3(a, b), new Line3(b, c)].map((l) => l.closestPointToPoint(to, true, on).distanceTo(to))) - HAND * f.hand * f.tall)
}
/** How deep a place of the world is in the skull (metres; 0: outside it). */
export function inHead(mover: Mover, person: Holding['person'], to: Vector3): number {
  const { figure: f } = mover
  person.bones.head.worldToLocal(on.copy(to)).sub(lips.set(0, 0.095 * f.head, 0.018 * f.head))
  const [x, y, z] = HEAD.map((r) => r * f.head)
  const k = Math.hypot(on.x / x, on.y / y, on.z / z)
  return k >= 1 ? 0 : (on.length() / (k || 1e-6) - on.length()) * f.tall
}
