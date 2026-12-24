import { merge, rgb, tube, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import type { Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { puffed, snackBag, snackSpots } from '../corn_puffs/model'

const PUFF = rgb(0xfbb03a)
const PUFF_DARK = rgb(0xd9731a)

/** A green paper bag of orange cheese rings, two of them beside it. */
export function make(): Structure<'bag' | 'puffs'> {
  const ring = (k: number) => {
    const n = 12
    const r = 0.0235 + 0.001 * (k % 3)
    // (closed on itself: its end is a hair past its start, both capped inside it)
    const at = Array.from({ length: n + 1 }, (_, i): V3 => [Math.cos((i / n) * Math.PI * 2.02) * r, 0, Math.sin((i / n) * Math.PI * 2.02) * r])
    return puffed(tube(at, 0.0115, { seg: 6, steps: 1, caps: [true, true] }), PUFF, PUFF_DARK, 60 + k)
  }
  return grounded({
    bag: { shape: snackBag(rgb(0x3f9a56), PUFF_DARK), material: { roughness: 0.8 } },
    puffs: {
      shape: merge(
        ...snackSpots(0.0115).map((s, k) =>
          ring(k)
            .place([0, 0, 0], [s.at[1] > 0.1 ? 0.45 : 0, s.turn, s.tip])
            .place(s.at),
        ),
      ),
      material: { roughness: 0.9 },
    },
  })
}
export const view: PictureView = { el: 32 }
