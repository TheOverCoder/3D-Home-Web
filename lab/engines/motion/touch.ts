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
