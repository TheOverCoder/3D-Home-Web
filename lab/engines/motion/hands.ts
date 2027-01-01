import { Matrix4, Quaternion, Vector3 } from 'three'
import { grasp, gripTurn, hasIn, lies, pinched, upright, type Holding } from '../../people/engine/hold'
import type { Held } from '../tools/kit'
import type { Hold } from './act'
import type { Figure, Mannequin } from './figure'
import type { Mover } from './mover'
import type { Pose } from './pose'

// How a tool lies in the hand while it is used, over where the hand holds it (lab/people/engine/hold.ts): a hoe bites the
// ground and not the air beside it, an axe comes down on its edge, a can is tipped to pour. Called after `Holding.step`.

/** tools with a side that bites (their +z), and where along them it is: down at the foot, or up at the head */
const BITES: Record<string, 1 | -1> = { hoe: -1, rake: -1, spade: -1, fork: -1, broom: -1, axe: 1, hammer: 1, trowel: -1, net: -1 }
/** over a shoulder their working end is behind: for these it is the top one */
const TOPS = ['axe', 'net', 'rod', 'hammer']
/** what hangs or stands before whoever has it, whichever way the hand is turned */
const AHEAD = ['can', 'hose', 'kite', 'tray']
const [X, Y, Z] = [new Vector3(), new Vector3(), new Vector3()]
const [m, q, g, at] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()]
const SIDE = new Vector3(1, 0, 0)
const UP = new Vector3(0, 1, 0)

/** How a guitar is turned between its two hands (`at` on its neck, `o` over the strings): its strings before them. */
export function strung(at: Vector3, o: Vector3, held: Pick<Held, 'grip' | 'second'>, to: Quaternion) {
  const second = held.second!.at
  Y.copy(at).sub(o).normalize()
  Z.set(0, 0.12, 1)
    .addScaledVector(Y, -Y.z - 0.12 * Y.y)
    .normalize()
  X.crossVectors(Y, Z)
  // (the strings are nearer to the front than the neck is: tipped by as much)
  return to.setFromRotationMatrix(m.makeBasis(X, Y, Z)).multiply(q.setFromAxisAngle(SIDE, Math.atan2(second[2] - held.grip.at[2], held.grip.at[1] - second[1])))
}

/** Which hand has the `k`th thing of what they do now (or it is in the lips). */
export function sideOf(mover: Mover, h: Hold, k: number): 'L' | 'R' | 'mouth' {
  const first = mover.holdsIn
  return h.hand === 'mouth' ? 'mouth' : h.hand === 'both' || !k ? first : first === 'R' ? 'L' : 'R'
}
const rowOf = (mover: Mover, what: string) => mover.act?.holds?.find((t) => t.what === what) ?? mover.act?.holds?.[0]
/** how far before them two hands come down to what is on the ground (./acts/carry.ts; of a middle body) */
const BEFORE = 0.28
/** So near their places on it two hands have it (metres), and so much longer they have to come there (of the act's round). */
const [HAS, SLOW] = [0.03, 0.14]
/** What two hands take from the ground stands there, where they will take it, until they have come to it: it goes up because
 *  they hold it, and not because its moment came. What is too heavy stays there. Called before `Holding.step`. */
export function onGround(h: Holding, mover: Mover, what: string) {
  const row = rowOf(mover, what)
  const { grip, both } = h.held
  const waits = !!both && (!!row?.stays || (!!row?.from && (mover.through < row.from || (!!h.stands && mover.through < row.from + SLOW && offIt(h, both, grip.at) > HAS))))
  if (!waits) h.stands = null
  else (h.stands ??= new Vector3()).set(0, 0, BEFORE * mover.figure.k * mover.figure.tall - grip.at[2])
}
/** The farther hand from its place on what stands there. */
const offIt = (h: Holding, both: number, [x, y, z]: readonly [number, number, number]) =>
  Math.max(
    ...(['L', 'R'] as const).map((s) =>
      h
        .of(s)
        .sub(h.stands!)
        .distanceTo(at.set(x + ((s === 'L' ? 1 : -1) * both) / 2, y, z)),
    ),
  )
export function inHand(h: Holding, mover: Mover, what: string) {
  const { group, held } = h
  const holds = rowOf(mover, what)
  if (h.stands) {
    group.visible = true
    return
  }
  // (what is picked is not there until it is picked)
  group.visible = (!holds?.from || mover.through >= holds.from) && (!holds?.to || mover.through < holds.to)
  if (h.side === 'mouth') return
  // the hand that has it now: of a left-handed person, or while they walk with it in one
  const one = !!holds?.one
  const side = holds === mover.act?.holds?.[0] ? mover.holdsIn : mover.holdsIn === 'R' ? 'L' : 'R'
  if (!held.both && (h.one !== one || h.side !== side)) {
    h.one = one
    h.side = side
    h.step()
  }
  g.set(held.grip.at[0], held.grip.at[1], held.grip.at[2])
  at.copy(g).applyQuaternion(group.quaternion).add(group.position)
  const flies = mover.act?.flies?.(mover.through, mover.figure, held.grip.at[1] / mover.figure.tall)
  if (flies) {
    // (in nobody's hands: on its own way, and it turns as it goes)
    at.set(mover.holdsIn === 'L' ? -flies[0] : flies[0], flies[1], flies[2]).multiplyScalar(mover.figure.tall)
    group.quaternion.setFromAxisAngle(SIDE, mover.through * Math.PI * 4)
    group.position.copy(at).sub(g.applyQuaternion(group.quaternion))
    return
  }
  const end = BITES[what]
  if (mover.act?.lifts) at.y += mover.act.lifts(mover.through) * mover.figure.tall
  if (mover.act?.id === 'shoulder' && at.z > 0.1) {
    // over the shoulder: from the fist to just above it, and on behind
    const f = mover.figure
    Y.set(0, at.y - (f.shoulder * f.tall + 0.07), at.z + 0.02).normalize()
    if (TOPS.includes(what)) Y.negate()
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
  } else if (what === 'saw' && mover.act?.id === 'saw') {
    // its blade goes on forward from the fist, the teeth down
    Y.set(-0.06, -0.36, 0.93).normalize()
    Z.crossVectors(SIDE, Y).normalize()
    X.copy(Z).negate()
    Z.crossVectors(X, Y)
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
  } else if (what === 'guitar' && held.second && !one) {
    // along the line between the hands, its strings before them
    strung(at, h.of(h.side === 'L' ? 'R' : 'L'), held, group.quaternion)
  } else if (what === 'guitar' && one) {
    // by its neck, the rest of it down behind the leg
    Y.set(0, 0.62, 0.78).normalize()
    Z.set(h.side === 'L' ? 1 : -1, 0, 0)
    X.crossVectors(Y, Z)
    group.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z))
  } else if (what === 'cane') {
    // from the hand to the ground, before it or behind
    group.quaternion.setFromAxisAngle(SIDE, -mover.tilt)
  } else if (AHEAD.includes(what) && !held.both) group.quaternion.setFromAxisAngle(SIDE, what === 'can' || held.hangs ? mover.tilt : 0)
  else if (what === 'teapot' || what === 'jug') {
    // (it pours to where the other hand has the cup)
    const o = h.of(h.side === 'L' ? 'R' : 'L')
    const yaw = mover.act?.holds?.[1] ? Math.atan2(o.x - at.x, o.z - at.z) : Math.atan2(h.side === 'R' ? 0.5 : -0.5, 1)
    group.quaternion.setFromAxisAngle(UP, yaw).multiply(q.setFromAxisAngle(SIDE, mover.tilt))
  } else if (held.hangs && mover.tilt) {
    // (a cup comes to the mouth; anything else pours out in front)
    group.quaternion.premultiply(q.setFromAxisAngle(SIDE, held.mouth ? -mover.tilt : mover.tilt))
  } else if (!mover.act?.lifts) return
  group.position.copy(at).sub(g.applyQuaternion(group.quaternion))
}

/** The end of a thing that is not for the mouth: where it burns, or as far on from the hand as the mouth's end is. */
const farOf = ({ burns, flame, grip, mouth }: Eats): readonly number[] => burns ?? flame ?? grip.at.map((v, i) => 2 * v - mouth!.at[i])
/** From a closed hand's middle to what touches the lips of the thing it has (own metres), the hand turned so (`turn`, into
 *  `to`): as `Holding` and `inHand` lay it there. `faces`: which way the face looks (radians about the room's up).
 *  `burns`: to its other end. */
export function toLips(held: Eats, side: 'L' | 'R', f: Figure, size: number, turn: Quaternion, tilt: number, faces: number, to: Vector3, burns = false): Vector3 {
  const { at, rim } = burns ? { at: farOf(held), rim: undefined } : (held.mouth ?? { at: held.flame!, rim: undefined })
  const palm = side === 'L' ? LEFT : RIGHT
  const has = hasIn(held, f.tall, size, f.hand)
  // (a tool is planned by the hand's middle, and lies where the hand has it)
  const off = new Vector3()
    .addScaledVector(DOWN, has.along - 0.074 * f.hand)
    .addScaledVector(palm, has.out - 0.021 * f.hand)
    .addScaledVector(THUMB, has.side - 0.004)
    .applyQuaternion(turn)
  turn.multiply(lies(has, DOWN, palm, THUMB)).multiply(gripTurn(held.grip, side))
  if (held.hangs) upright(turn).premultiply(q.setFromAxisAngle(SIDE, -tilt))
  to.set(at[0] - held.grip.at[0], at[1] - held.grip.at[1], at[2] - held.grip.at[2]).applyQuaternion(turn)
  // (the edge that is nearest to the face)
  if (rim)
    to.add(
      g
        .set(-Math.sin(faces), 0, -Math.cos(faces))
        .applyQuaternion(q.setFromAxisAngle(SIDE, held.hangs ? -tilt : 0))
        .multiplyScalar(rim),
    )
  return to.divideScalar(f.tall).add(off)
}
/** Which way it goes into the mouth, in the hand's own axes. */
export function intoOf(held: Eats, side: 'L' | 'R', f: Figure, to: Vector3): Vector3 {
  const turn = lies(hasIn(held, f.tall, 1, 1), DOWN, side === 'L' ? LEFT : RIGHT, THUMB).multiply(gripTurn(held.grip, side))
  // (what lights has no end for a mouth: it is upright by its own top)
  return (held.mouth ? to.set(...held.mouth.along) : to.set(0, 1, 0)).applyQuaternion(turn)
}
/** what a thing is that goes to a mouth */
export type Eats = Pick<Held, 'grip' | 'mouth' | 'hangs' | 'thick' | 'burns' | 'flame'>
/** a hand's own axes (./solve.ts): down to the fingers, to the thumb, out of each palm */
const [DOWN, THUMB, LEFT, RIGHT] = [new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0), new Vector3(1, 0, 0)]

/** Fingers close round what is in them as far as it is thick, a pencil and a hoe each its own way, and the hand's middle
 *  is then that thing's (../../people/engine/hold.ts `grasp`): of what is held, where the act closes the hand at all, and
 *  of what a hand was sent to (a door's handle), as much as it has come to it. `pinch`: the hand that has a thin thing
 *  between its fingers. */
export function closed(p: Pose, body: { fist: [Fist | null, Fist | null] }, who: Mannequin | null, held: number, sent: { w: number; thick: number }[], pinch: 0 | 1 | null) {
  const size = who?.recipe?.shape?.hands ?? 1
  const tall = who?.info.tall ?? 1
  for (const s of [0, 1] as const) {
    const fi = s ? 'Rfi' : 'Lfi'
    const to = sent[s].w > 0 && sent[s].thick > 0
    const g = to ? grasp(sent[s].thick / tall, size) : held > 0 && p[fi] >= 0.7 ? grasp(held / tall, size) : null
    // (a hand sent to a handle has its middle on it; a tool is planned by the hand as it always was, and lies where
    // the hand has it: ../../people/engine/hold.ts)
    body.fist[s] = to ? g : null
    if (s === pinch && !to && p[fi] >= 0.7) p[fi] = pinched().curl
    else if (g) p[fi] = to ? p[fi] + (g.curl - p[fi]) * sent[s].w * sent[s].w : g.curl
  }
}
type Fist = { along: number; out: number }
