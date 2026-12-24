import { ellipsoid, merge, rgb, smoothstep, spin, type Shape, type V3 } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { lump, WOOD, WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const RED = rgb(0xd8412f)
const CREAM = rgb(0xfbf3e0)
const BRASS = rgb(0xe0ae48)
const PUFF = rgb(0xf8d766)

/** A wheel standing in the xy plane, its hub at the origin: a disc, its spokes and its brass hub painted on it. */
const wheel = (r: number): Shape =>
  spin(
    [
      [0, -0.022],
      [r * 0.3, -0.022],
      [r * 0.82, -0.016],
      [r, -0.022],
      [r, 0.022],
      [r * 0.82, 0.016],
      [r * 0.3, 0.022],
      [0, 0.022],
    ],
    16,
  )
    .paint((x, _y, z) => (Math.hypot(x, z) > r * 0.9 ? WOOD_DARK : Math.hypot(x, z) < r * 0.2 ? BRASS : CREAM), 0)
    .pattern((x, _y, z) => (Math.hypot(x, z) < r * 0.4 || Math.hypot(x, z) > r * 0.9 ? 0 : 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 8)), RED)
    .place([0, 0, 0], [Math.PI / 2, 0, 0])

/** A cart from a fair, 1.9 m high: a painted box on two big wheels and a pair of legs, a case over it heaped with golden
 *  puffs behind brass posts, a striped roof with a hanging edge, a handle to push it by. */
export function make(): Structure<'cart' | 'trim'> {
  const box = merge(board(0, 0.68, 0, 0.58, 0.26, 0.31, RED), board(0, 0.955, 0, 0.62, 0.02, 0.35, RED)).paint(() => RED, 1)
  const roof: Shape[] = []
  for (let k = 0; k < 7; k++) {
    const x = -0.57 + k * 0.19
    const c: V3 = k % 2 ? CREAM : RED
    roof.push(board(x, 1.64, 0, 0.095, 0.02, 0.4, c))
    // (its edge hangs down in front and behind)
    for (const z of [-0.39, 0.39]) roof.push(board(x, 1.575, z, 0.095, 0.055, 0.01, c))
  }
  const cap = spin(
    [
      [0, 1.65],
      [0.42, 1.65],
      [0.12, 1.82],
      [0, 1.84],
    ],
    8,
  )
    .place([0, 0, 0], [0, 0, 0], [1.25, 1, 0.8])
    .paint((_x, y) => mix(RED, CREAM, smoothstep(1.72, 1.82, y)), 0)
  const posts = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => board(sx * 0.55, 1.3, sz * 0.28, 0.018, 0.34, 0.018, BRASS)))
  // the puffs: a mound, and the ones that show on it
  const mound = spin(
    [
      [0, 0.96],
      [0.5, 0.96],
      [0.44, 1.05],
      [0.24, 1.15],
      [0, 1.18],
    ],
    10,
  )
    .place([0, 0, 0], [0, 0, 0], [1, 1, 0.55])
    .fill(rgb(0xe0a92e), 0)
  const puffs = Array.from({ length: 20 }, (_, k) => {
    const d = Math.sqrt((k + 0.5) / 20)
    const [x, z] = [Math.sin(k * 2.4) * d * 0.41, Math.cos(k * 2.4) * d * 0.2]
    return ellipsoid(0.072, 0.066, 0.07, 6, 3)
      .fill(k % 3 ? PUFF : rgb(0xfbe08c), 0)
      .place([x, 0.985 + 0.195 * (1 - 0.75 * d * d), z], [k, k * 2, 0])
  })
  const sign = merge(board(0, 0.7, 0.318, 0.34, 0.13, 0.008, CREAM), ...[-0.18, 0, 0.18].map((x, k) => lump(0.055, [x, 0.7 + (k % 2) * 0.02, 0.325], k + 2, [1, 1, 0.4], 0).fill(PUFF, 0)))
  return {
    cart: { shape: box, material: { roughness: 0.55 } },
    trim: {
      shape: merge(
        ...roof,
        cap,
        ...posts,
        mound,
        ...puffs,
        sign,
        wheel(0.32).place([-0.22, 0.32, 0.35]),
        wheel(0.32).place([-0.22, 0.32, -0.35]),
        board(-0.22, 0.32, 0, 0.02, 0.02, 0.35, WOOD_DARK),
        board(-0.22, 0.4, 0, 0.05, 0.08, 0.26, WOOD_DARK),
        ...[-1, 1].map((sz) => board(0.45, 0.215, sz * 0.26, 0.025, 0.215, 0.025, WOOD)),
        // the handle
        ...[-1, 1].map((sz) => board(0.69, 0.88, sz * 0.25, 0.12, 0.016, 0.016, WOOD)),
        board(0.8, 0.88, 0, 0.018, 0.018, 0.29, WOOD),
      ),
      material: { roughness: 0.6 },
    },
  }
}
export const view: PictureView = { az: 28, el: 14 }
