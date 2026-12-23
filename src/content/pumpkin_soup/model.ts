import { ellipsoid, fbm3, spin, merge, rgb, smoothstep, tube, type V3 } from '../../lib/sculpt'
import { CREAM, grounded, LEAF } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** The soup in the shell: how high it stands. */
const FULL = 0.112

/** Pumpkin soup in its own shell: a ribbed pumpkin cut open and filled, a curl of yogurt and seeds on the soup, its lid
 *  leaning on its side. */
export const make = (): Structure<'shell' | 'soup'> => {
  const ribs = (a: number) => 1 - 0.1 * Math.pow(Math.abs(Math.sin(a * 5)), 0.6)
  const skin = (x: number, y: number, z: number): V3 => {
    const rib = Math.pow(Math.abs(Math.cos(Math.atan2(z, x) * 5)), 0.5)
    return mix(rgb(0xc8580f), rgb(0xf58a24), 0.45 + 0.45 * rib - 0.3 * smoothstep(0.04, 0, y))
  }
  const shell = spin(
    [
      [0, 0.004],
      [0.06, 0],
      [0.106, 0.03],
      [0.122, 0.068],
      [0.11, 0.108],
      [0.092, 0.128],
      [0.08, 0.124],
      [0.082, 0.104],
      [0, 0.1],
    ],
    40,
    { ring: (_i, a) => ribs(a) },
  ).paint((x, y, z) => (Math.hypot(x, z) < 0.094 && y > 0.09 ? rgb(0xffcf7a) : skin(x, y, z)), 0)
  const soup = spin(
    [
      [0, FULL - 0.01],
      [0.088, FULL - 0.004],
      [0.066, FULL],
      [0.04, FULL],
      [0, FULL],
    ],
    28,
    { ring: (_i, a) => ribs(a) },
  ).paint((x, _y, z) => mix(rgb(0xf5a01c), rgb(0xffc648), fbm3(x * 45, 3, z * 45, 83)), 0)
  const curl = tube(
    Array.from({ length: 19 }, (_, k): V3 => {
      const a = (k / 18) * Math.PI * 3
      const r = 0.012 + 0.045 * (k / 18)
      return [Math.cos(a) * r, FULL + 0.001, Math.sin(a) * r]
    }),
    Array.from({ length: 19 }, (_, k) => 0.006 * (1 - 0.6 * (k / 18))),
    { seg: 6, steps: 1, caps: [true, true] },
  ).fill(CREAM, 0)
  const seeds = [0.3, 1.1, 1.9].map((a) =>
    ellipsoid(0.006, 0.004, 0.011, 8, 4)
      .place([Math.cos(a) * 0.066, FULL + 0.001, Math.sin(a) * 0.066], [0, a * 2, 0])
      .fill(LEAF, 0),
  )
  // the lid, cut off the top and leaning against the shell: its stalk outwards
  const lid = merge(
    spin(
      [
        [0, 0],
        [0.066, 0.002],
        [0.07, 0.01],
        [0.05, 0.026],
        [0.014, 0.03],
        [0, 0.028],
      ],
      30,
      { ring: (_i, a) => ribs(a) },
    ).paint((x, y, z) => (y < 0.004 ? rgb(0xffcf7a) : skin(x, y + 0.06, z)), 0),
    tube(
      [
        [0, 0.022, 0],
        [0.002, 0.045, 0],
        [0.012, 0.062, 0.002],
      ],
      [0.012, 0.009, 0.008],
      { seg: 8, steps: 1, caps: [true, true] },
    ).fill(rgb(0x7f8a42), 0),
  ).place([0.112, 0.066, 0.054], [0.62, 0, -1.0])
  return grounded({ shell: { shape: merge(shell, lid), material: { roughness: 0.45 } }, soup: { shape: merge(soup, curl, ...seeds), material: { roughness: 0.35 } } })
}

/** From high enough to see the soup in the shell. */
export const view: PictureView = { el: 36 }
