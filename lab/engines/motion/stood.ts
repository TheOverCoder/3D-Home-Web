import * as THREE from 'three'
import { build, type Built } from '../base/thing'
import type { Act } from './act'
import type { Mover } from './mover'
import { pieceFor, type Refs } from './needs'

// For whoever plays an act by itself (the page's behaviour tab, its four): the piece the act needs stands before them, and
// the mover is told of it, so the hands go to its real edge and the eyes to its real screen.

/** The piece this act is done at, built and standing before whoever is at the middle looking to +z (null: it needs none);
 *  the mover is told its edge, and where its screen is if it is watched. */
export function pieceBefore(act: Act | undefined, mover: Mover, refs: Refs = {}): Built | null {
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
  return b
}
