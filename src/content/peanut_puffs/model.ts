import { merge, rgb, tube, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import type { Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { puffed, snackBag, snackSpots } from '../corn_puffs/model'

const PUFF = rgb(0xe9bd78)
const PUFF_DARK = rgb(0xb97a35)

/** A blue paper bag of short curved peanut sticks, two of them beside it. */
export function make(): Structure<'bag' | 'puffs'> {
  const stick = (k: number) => {
    const l = 0.034 + 0.004 * (k % 3)
    const at: V3[] = [
      [-l, 0, 0.008],
      [0, 0, -0.008],
      [l, 0, 0.008],
    ]
    return puffed(tube(at, [0.0165, 0.019, 0.0165], { seg: 8, steps: 2, round: [0.014, 0.014] }), PUFF, PUFF_DARK, 40 + k)
  }
  return grounded({
    bag: { shape: snackBag(rgb(0x2f79c4), PUFF_DARK), material: { roughness: 0.8 } },
    puffs: { shape: merge(...snackSpots(0.019).map((s, k) => stick(k).place(s.at, [0, s.turn, s.tip]))), material: { roughness: 0.95, detail: { scale: 260, bump: 0.003, shade: 0.12 } } },
  })
}
export const view: PictureView = { el: 30 }
