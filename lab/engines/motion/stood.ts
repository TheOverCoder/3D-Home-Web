import * as THREE from 'three'
import { build, discard, type Built } from '../base/thing'
import type { Act } from './act'
import type { Mover } from './mover'
import { pieceFor, type Refs } from './needs'
import { Swung } from './open'

// For whoever plays an act by itself (the page's behaviour tab, its four): the piece the act needs stands before them, and
// the mover is told of it, so the hands go to its real edge, to the handle of its door, and the eyes to its real screen.

/** `tick` before each step of the mover: the door they open, where it is now. `drop` when the act is over. */
export type Stood = Built & { tick: () => void; drop: () => void }

/** The piece this act is done at, built and standing before whoever is at the middle looking to +z (null: it needs none);
 *  the mover is told its edge, and where its screen is if it is watched. */
export function pieceBefore(act: Act | undefined, mover: Mover, refs: Refs = {}): Stood | null {
  const piece = act ? pieceFor(act, refs) : null
  mover.before(piece?.rim, piece?.front)
  mover.look(null)
  if (!piece) return null
  const b = build(piece.thing)
  b.root.position.z = piece.front + piece.back
  b.root.rotation.y = Math.PI
  if (act!.watches) {
    // (the screen: the upper half of the set, its middle)
    const box = new THREE.Box3().setFromObject(b.root)
    mover.look([0, box.min.y + (box.max.y - box.min.y) * 0.72, (box.min.z + box.max.z) / 2])
  }
  if (!piece.leaf) return { ...b, tick: () => {}, drop: () => discard(b) }
  const leaf = build(piece.leaf.door)
  const hinge = new THREE.Group().add(leaf.root)
  const all = new THREE.Group().add(b.root, hinge)
  // (it stands where the handle of its door comes to their hand: anew for another body, and not before there is one)
  let [swung, whose]: [Swung | null, unknown] = [null, null]
  const { handle } = piece.leaf
  const tick = () => {
    if (!mover.figure) return
    if (whose !== mover.figure) {
      whose = mover.figure
      swung = new Swung(mover, handle)
      for (const q of [b.root, hinge]) {
        q.position.set(swung.at.x, 0, swung.at.z)
        q.rotation.y = swung.at.turn
      }
    }
    swung!.tick()
    leaf.root.position.set(...swung!.leaf.at)
    leaf.root.rotation.y = swung!.leaf.turn
  }
  tick()
  const drop = () => {
    mover.reach('L', null)
    mover.reach('R', null)
    discard(b)
    discard(leaf)
  }
  return { root: all, tris: b.tris + leaf.tris, draws: b.draws + leaf.draws, tick, drop }
}
