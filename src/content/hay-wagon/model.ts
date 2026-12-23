import { lathe, loft, merge, noise3, rgb, smoothstep, tube, Shape, type V3 } from '../../lib/sculpt'
import { WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const BOARD = rgb(0x9a5a34)
const WHEEL = rgb(0xa8794a)
const TYRE = rgb(0x4b4540)
const STRAW = rgb(0xe8bf5c)
const STRAW_DARK = rgb(0xb98a36)

/** A board with flat faces, half its size each way, its middle at the origin: twelve triangles. */
function board(hx: number, hy: number, hz: number): Shape {
  const s = new Shape()
  const h = [hx, hy, hz]
  for (const axis of [0, 1, 2])
    for (const side of [1, -1]) {
      const [u, v] = side > 0 ? [(axis + 1) % 3, (axis + 2) % 3] : [(axis + 2) % 3, (axis + 1) % 3]
      const first = s.count
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p: V3 = [0, 0, 0]
        p[axis] = side * h[axis]
        p[u] = a * h[u]
        p[v] = b * h[v]
        s.vertex(...p)
      }
      s.tri(first, first + 1, first + 2)
      s.tri(first, first + 2, first + 3)
    }
  return s
}

/** A spoked wheel standing in the xy plane, its hub at the origin: an iron-shod rim of `n` lengths (even), one
 *  of its corners on the ground, eight spokes. */
function wheel(r: number, n: number): Shape {
  const rim = new Shape()
  // (its section a wedge: the tread flat outside, the two sides meeting inside)
  for (const [dr, z, colour] of [
    [0, 0.035, TYRE],
    [-0.085, 0, WHEEL],
    [0, -0.035, TYRE],
  ] as [number, number, V3][])
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2
      rim.vertex(Math.cos(a) * (r + dr), Math.sin(a) * (r + dr), z, colour, 0)
    }
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < n; k++) {
      const [a, b] = [i * n + k, i * n + ((k + 1) % n)]
      const [c, d] = [((i + 1) % 3) * n + k, ((i + 1) % 3) * n + ((k + 1) % n)]
      rim.tri(a, c, b)
      rim.tri(b, c, d)
    }
  const spokes = [0, 1, 2, 3].map((k) => {
    const s = tube([[-r + 0.05, 0, 0], [r - 0.05, 0, 0]], 0.022, { seg: 3, steps: 1 }) // prettier-ignore
    return s.fill(WHEEL, 0).place([0, 0, 0], [0, 0, ((k + 0.5) / 4) * Math.PI])
  })
  return merge(rim, ...spokes)
}

/** A hay wagon: a boarded bed with flared rails on four spoked wheels, heaped with hay, a pumpkin on the load, its drawbar
 *  down on the ground. The long side to the front; about 2.4 m long with the drawbar, 1.3 m high. */
export function make(): Structure<'wagon' | 'wheels'> {
  const old = (s: Shape, seed: number) => s.paint((x, y, z) => mix(BOARD, WOOD_DARK, 0.7 * noise3(x * 3, y * 9, z * 9, seed)), 1)
  const boards: Shape[] = [board(0.95, 0.035, 0.36).place([0, 0.56, 0])]
  for (const s of [-1, 1]) {
    const lean = s * 0.22
    // two rails a side, and the two stakes that hold them
    for (const y of [0.68, 0.87]) boards.push(board(1.0, 0.06, 0.018).place([0, y, s * (0.36 + (y - 0.56) * 0.22)], [lean, 0, 0]))
    for (const x of [-0.62, 0.62]) boards.push(board(0.035, 0.23, 0.02).place([x, 0.75, s * (0.385 + 0.19 * 0.22)], [lean, 0, 0]))
    // the end boards
    boards.push(board(0.02, 0.13, 0.4).place([s * 0.94, 0.7, 0]))
  }
  const hay = loft(
    [
      { c: [-0.95, 0.76, 0], rx: 0, ry: 0 },
      { c: [-0.88, 0.8, 0], rx: 0.36, ry: 0.24 },
      { c: [-0.3, 0.9, 0.01], rx: 0.44, ry: 0.4 },
      { c: [0.4, 0.88, -0.01], rx: 0.43, ry: 0.24 },
      { c: [0.89, 0.8, 0], rx: 0.36, ry: 0.18 },
      { c: [0.95, 0.76, 0], rx: 0, ry: 0 },
    ],
    { seg: 8, steps: 1 },
  ).paint((x, y, z) => mix(STRAW_DARK, STRAW, 0.7 * smoothstep(0.75, 1.15, y) + 0.4 * noise3(x * 9, y * 9, z * 9, 7)), 0)
  const bar = board(0.4, 0.03, 0.03)
    .paint(() => WOOD_DARK, 0)
    .place([0.95, 0.19, 0], [0, 0, -0.35])

  const gear: Shape[] = []
  for (const [x, r, n] of [
    [-0.55, 0.42, 12],
    [0.55, 0.33, 10],
  ]) {
    for (const s of [-1, 1]) gear.push(wheel(r, n).place([x, r, s * 0.5]))
    // the axle through both, its ends the hubs, and the block the bed lies on
    gear.push(tube([[x, r, -0.58], [x, r, 0.58]], 0.065, { seg: 4, steps: 1, caps: [true, true] }).fill(WOOD_DARK, 0)) // prettier-ignore
    gear.push(board(0.05, (0.54 - r) / 2, 0.3).fill(WOOD_DARK, 0).place([x, (0.54 + r) / 2, 0])) // prettier-ignore
  }
  const pumpkin = lathe(
    [
      [0, 0],
      [0.15, 0.02],
      [0.2, 0.11],
      [0.14, 0.22],
      [0, 0.21],
    ],
    { seg: 8, steps: 1 },
  )
    .paint((_x, y) => mix(rgb(0xb8501a), rgb(0xf0842c), smoothstep(0, 0.16, y)), 0)
    .place([0.45, 1.03, 0.05], [0.1, 0, -0.12])
  const stalk = tube([[0.47, 1.22, 0.05], [0.5, 1.31, 0.05]], [0.03, 0.018], { seg: 4, steps: 1, caps: [false, true] }).fill(rgb(0x55702f), 0) // prettier-ignore
  return {
    wagon: { shape: merge(old(merge(...boards), 11), hay, bar), material: { roughness: 0.9, detail: { scale: 26, bump: 0.03, shade: 0.16 } } },
    wheels: { shape: merge(...gear, pumpkin, stalk), material: { roughness: 0.8 }, castShadow: false },
  }
}

/** Where its picture is taken from: its front wheels and drawbar towards the eye. */
export const view: PictureView = { az: 28, el: 20 }
