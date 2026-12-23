import { ellipsoid, loft, merge, rgb, Shape, squircle, tube, type V3 } from '../../lib/sculpt'
import { beam, pyramid, ROPE, WOOD, WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const TEAL = rgb(0x1f8f94)
const CREAM = rgb(0xfdf0d2)
const MUSTARD = rgb(0xf0b23c)
const TIMBER = mix(WOOD, rgb(0xb98a55), 0.55)

/** The cloth: from x = -L to L, W to each side; its bars at BAR high, its middle hanging SAG lower. */
const L = 0.82
const W = 0.42
const BAR = 0.98
const SAG = 0.36
const lie = (x: number, z: number) => BAR - SAG * (1 - (x / L) ** 2) + 0.1 * (z / W) ** 2 * (1 - (x / L) ** 4)

/** The cloth, closed: two faces that meet in its edges. Its stripes run along it, a column of corners down the middle of
 *  each (the pattern crosses its half between two columns: every stripe's edge is crisp). */
function cloth(): Shape {
  const s = new Shape()
  const [cols, rows] = [6, 6]
  const face = (under: number) => {
    const at: number[] = []
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const x = -L + (2 * L * i) / rows
        const z = -W + (2 * W * j) / cols
        const edge = i === 0 || i === rows || j === 0 || j === cols
        const k = s.vertex(x, lie(x, z) - (edge ? 0 : under), z, TEAL, 0)
        s.m[k] = j % 2
        for (let c = 0; c < 3; c++) s.c2[k * 3 + c] = CREAM[c]
        at.push(k)
      }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const [a, b, c, d] = [at[i * (cols + 1) + j], at[i * (cols + 1) + j + 1], at[(i + 1) * (cols + 1) + j], at[(i + 1) * (cols + 1) + j + 1]]
        if (under) s.i.push(a, c, b, b, c, d)
        else s.i.push(a, b, c, b, d, c)
      }
  }
  face(0)
  face(0.025)
  return s
}

/** A squared timber between two points, four flat sides and its ends. */
const timber = (a: V3, b: V3, half: number, up: V3) =>
  loft(
    [
      { c: a, rx: half, ry: half },
      { c: b, rx: half, ry: half },
    ],
    { seg: 8, steps: 1, up, shape: (t) => squircle(t, 7), caps: [true, true] },
  )

export function make(): Structure<'frame' | 'rope'> {
  const frame: Shape[] = [cloth()]
  const rope: Shape[] = []
  for (const s of [-1, 1]) {
    // a post leaning out a little, on a foot across it, a cap on its top
    const post = (y: number) => s * (1.1 + 0.1 * y)
    frame.push(timber([post(0.02), 0.02, 0], [post(1.36), 1.36, 0], 0.07, [0, 0, 1]).fill(TIMBER, 0))
    frame.push(
      beam(-0.46, 0.46, 0.05, 0, 0.075, 0.05, 6, 4)
        .place([post(0.05), 0, 0], [0, Math.PI / 2, 0])
        .fill(WOOD_DARK, 0),
    )
    rope.push(
      pyramid(0.095, 1.35, 1.45, 0.02, 8)
        .place([post(1.36), 0, 0])
        .fill(WOOD_DARK, 0),
    )
    // the bar that spreads the cloth, the cords from it to a knot, and the rope from there round the post
    rope.push(
      beam(-0.47, 0.47, BAR, 0, 0.024, 0.024, 2, 6)
        .place([s * L, 0, 0], [0, Math.PI / 2, 0])
        .fill(WOOD_DARK, 0),
    )
    const knot: V3 = [s * 1.11, 1.13, 0]
    for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) rope.push(tube([[s * L, BAR, z], knot], 0.011, { seg: 4, steps: 1 }).fill(ROPE, 0))
    rope.push(ellipsoid(0.03, 0.03, 0.036, 6, 4).place(knot).fill(ROPE, 0))
    rope.push(tube([knot, [post(1.18), 1.17, 0]], 0.018, { seg: 4, steps: 1 }).fill(ROPE, 0))
    rope.push(timber([post(1.13), 1.13, 0], [post(1.21), 1.21, 0], 0.082, [0, 0, 1]).fill(ROPE, 0))
  }
  // a cushion at one end
  const cushion = ellipsoid(0.24, 0.07, 0.15, 10, 5)
    .place([0, 0, 0], [0, Math.PI / 2, 0])
    .fill(MUSTARD, 0)
  rope.push(cushion.place([-0.54, lie(-0.54, 0) + 0.055, 0], [0, 0, -0.5]))
  return {
    frame: { shape: merge(...frame), material: { roughness: 0.85 } },
    rope: { shape: merge(...rope), material: { roughness: 0.9 }, castShadow: false },
  }
}

export const view: PictureView = { az: -28, el: 28 }
