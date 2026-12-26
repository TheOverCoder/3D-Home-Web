import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Holding } from '../../people/engine/hold'
import type { Mover } from './mover'

// How a tool lies in the hand while it is used, over where the hand holds it (lab/people/engine/hold.ts): a hoe bites the
// ground and not the air beside it, an axe comes down on its edge, a can is tipped to pour. Called after `Holding.step`.

/** tools with a side that bites (their +z), and where along them it is: down at the foot, or up at the head */
const BITES: Record<string, 1 | -1> = { hoe: -1, rake: -1, spade: -1, fork: -1, broom: -1, axe: 1, hammer: 1 }
const [X, Y, Z] = [new Vector3(), new Vector3(), new Vector3()]
const [m, q, g, at] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()]
const SIDE = new Vector3(1, 0, 0)
const UP = new Vector3(0, 1, 0)

export function inHand(h: Holding, mover: Mover, what: string) {
  const { group, held } = h
  g.set(held.grip.at[0], held.grip.at[1], held.grip.at[2])
  at.copy(g).applyQuaternion(group.quaternion).add(group.position)
  const end = BITES[what]
  if (mover.act?.id === 'shoulder' && at.z > 0.1) {
    // over the shoulder: from the fist to just above it, and on behind
    const f = mover.figure
    Y.set(0, at.y - (f.shoulder * f.tall + 0.07), at.z + 0.02).normalize()
    X.set(1, 0, 0)
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z.crossVectors(X, Y)))
  } else if (end) {
    // the way it points, and the biting side a quarter turn on from it, as it goes when it comes down
    Y.set(0, 1, 0).applyQuaternion(group.quaternion)
    Z.crossVectors(SIDE, Y).multiplyScalar(end)
    if (Z.lengthSq() < 0.03) return
    Z.normalize()
    X.crossVectors(Y, Z).normalize()
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z))
  } else if (what === 'saw') {
    // its blade goes on forward from the fist, the teeth down
    Y.set(-0.06, -0.36, 0.93).normalize()
    Z.crossVectors(SIDE, Y).normalize()
    X.copy(Z).negate()
    Z.crossVectors(X, Y)
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z))
  } else if (what === 'brush') {
    // the hair to what is brushed, in front of them
    Y.set(0, 1, 0).applyQuaternion(group.quaternion)
    Z.set(0, 0, 1).addScaledVector(Y, -Y.z)
    if (Z.lengthSq() < 0.03) return
    X.crossVectors(Y, Z.normalize())
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z))
  } else if (what === 'pan') {
    // level from side to side, as its handle goes
    Z.set(0, 0, 1).applyQuaternion(group.quaternion)
    X.crossVectors(UP, Z)
    if (X.lengthSq() < 0.03) return
    X.normalize()
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y.crossVectors(Z, X), Z))
  } else if (what === 'book') {
    // its pages to who reads it
    group.quaternion.setFromAxisAngle(UP, Math.PI).multiply(q.setFromAxisAngle(SIDE, -0.75))
  } else if (what === 'can') {
    // (its spout is always before them)
    group.quaternion.setFromAxisAngle(SIDE, mover.tilt)
  } else if (held.hangs && mover.tilt) {
    // (a cup comes to the mouth; anything else pours out in front)
    group.quaternion.premultiply(q.setFromAxisAngle(SIDE, what === 'cup' ? -mover.tilt : mover.tilt))
  } else return
  group.position.copy(at).sub(g.applyQuaternion(group.quaternion))
}
