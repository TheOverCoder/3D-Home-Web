import { ellipsoid, fbm3, merge, rgb, type Shape, type V3 } from '../../lib/sculpt'
import { grounded, LEAF } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { SOUP, soupBowl } from '../tomato_soup/model'

const CAP = rgb(0xa8693a)
const FLESH = rgb(0xf7eedb)

/** A slice of a mushroom lying flat at (x, z), `up` from the ground: the brown cap round its pale middle, its stalk.
 *  The mushroom pizza's too. */
export function mushroomSlice(x: number, up: number, z: number, turn: number, size = 1): Shape {
  const at: V3 = [x, up, z]
  const rim = ellipsoid(0.034, 0.006, 0.024, 14, 4).fill(CAP, 0)
  const flesh = ellipsoid(0.027, 0.006, 0.017, 12, 4).place([0, 0.003, 0.003]).fill(FLESH, 0)
  const stalk = ellipsoid(0.01, 0.007, 0.024, 8, 4).place([0, 0.0015, 0.026]).fill(FLESH, 0)
  return merge(rim, flesh, stalk).place(at, [0, turn, 0], size)
}

/** A bowl of mushroom soup: a pale brown soup in a dark stoneware bowl, three slices of mushroom and chives on it. */
export const make = (): Structure<'bowl' | 'top'> => {
  const bowl = soupBowl(rgb(0x4d5f73), rgb(0x8fa3b3), (x, z) => mix(rgb(0xc7a272), rgb(0xe6cfa2), fbm3(x * 45, 2, z * 45, 82)))
  const slices = [0.4, 2.5, 4.6].map((a) => mushroomSlice(Math.cos(a) * 0.042, SOUP.y + 0.003, Math.sin(a) * 0.042, -a + 1.2, 1.12))
  const chives = [1.4, 1.75, 3.5, 3.9, 5.6, 5.9].map((a, k) =>
    ellipsoid(0.0035, 0.003, 0.011, 6, 3)
      .place([Math.cos(a) * (0.066 + 0.012 * (k % 2)), SOUP.y + 0.001, Math.sin(a) * (0.066 + 0.012 * (k % 2))], [0, a * 3, 0])
      .fill(LEAF, 0),
  )
  return grounded({ bowl: { shape: bowl, material: { roughness: 0.35 } }, top: { shape: merge(...slices, ...chives), material: { roughness: 0.7 } } })
}

/** From high enough to see into the bowl. */
export const view: PictureView = { el: 44 }
