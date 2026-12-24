import { merge, rgb, smoothstep, spin } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { peanut } from '../peanut/model'
import { kernel } from '../roasted_corn/model'
import { seed } from '../roasted_seeds/model'

const GLAZE = rgb(0x2f6f7a)
const GLAZE_LIGHT = rgb(0x67aab0)

/** A turquoise bowl of the three together: peanuts, corn and sunflower seeds, shining with honey. */
export function make(): Structure<'bowl' | 'nuts'> {
  const bowl = spin(
    [
      [0, 0],
      [0.052, 0],
      [0.056, 0.008],
      [0.098, 0.046],
      [0.116, 0.078],
      [0.108, 0.08],
      [0.1, 0.072],
      [0.06, 0.082],
      [0, 0.09],
    ],
    28,
  ).paint((x, y, z) => (Math.hypot(x, z) < 0.103 && y > 0.068 ? rgb(0x8a5626) : mix(GLAZE, GLAZE_LIGHT, smoothstep(0.02, 0.08, y))), 0)
  const nuts = Array.from({ length: 33 }, (_, k) => {
    const d = Math.sqrt((k + 0.4) / 33)
    const a = k * 2.4
    const s = k % 3 === 0 ? peanut(0.052, 6, 1) : k % 3 === 1 ? kernel(0.014) : seed(0.028)
    return s.place([Math.sin(a) * d * 0.09, 0.078 + 0.018 * (1 - d * d), Math.cos(a) * d * 0.09], [0.5 * Math.sin(k * 1.7), k * 1.3, 0.4 * Math.cos(k * 2.9)])
  })
  return grounded({ bowl: { shape: bowl, material: { roughness: 0.3 } }, nuts: { shape: merge(...nuts), material: { roughness: 0.32 } } })
}
export const view: PictureView = { el: 40 }
