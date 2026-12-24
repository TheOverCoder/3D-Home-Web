import { ellipsoid, lathe, merge, rgb, spin, type Shape } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { WOOD, WOOD_DARK } from '../../models/kit/decor'
import { grain, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const WALL = rgb(0xf0e6cf)
const ROOF = rgb(0xb5482f)
const BLUE = rgb(0x4a86c4)

/** A robin on the porch, about 14 cm long, looking out along +z: its feet at the origin. */
function robin(): Shape {
  return merge(
    ellipsoid(0.042, 0.042, 0.062, 8, 5)
      .paint((_x, y, z) => (z > 0.01 && y < 0.02 ? rgb(0xe8642c) : rgb(0x7a5a40)), 0)
      .place([0, 0.055, 0], [-0.5, 0, 0]),
    ellipsoid(0.031, 0.03, 0.032, 8, 4)
      .paint((_x, y, z) => (z > 0.012 && y < 0.008 ? rgb(0xe8642c) : rgb(0x7a5a40)), 0)
      .place([0, 0.108, 0.034]),
    lathe([[0.008, 0], [0, 0.026]], { seg: 4, steps: 1, caps: [true, false] }).fill(rgb(0x3a2f26), 0).place([0, 0.106, 0.06], [Math.PI / 2, 0, 0]), // prettier-ignore
    ...[-1, 1].map((sx) =>
      ellipsoid(0.005, 0.006, 0.005, 5, 3)
        .fill(rgb(0x14100c), 0)
        .place([sx * 0.025, 0.116, 0.052]),
    ),
    board(0, 0.055, -0.075, 0.014, 0.006, 0.04, rgb(0x5a4030)),
  )
}

/** A bird house on a post, 2 m high: a painted box with a round door and a porch, a red gabled roof, a smaller house on
 *  its side, a robin just out. */
export function make(): Structure<'house' | 'trim'> {
  const wall = (x: number, y: number, hx: number, hy: number, hz: number) => {
    // the box, its two ends drawn up into gables
    const b = board(x, y, 0, hx, hy, hz, WALL)
    const gable = board(x, y + hy + hx * 0.36, 0, hx, hx * 0.36, hz * 0.98, WALL).warp((px, py, pz) => [py > y + hy + hx * 0.3 ? x : px, py, pz])
    return merge(b, gable)
  }
  const roofOn = (x: number, top: number, hx: number, hz: number) =>
    [-1, 1].map((sx) => {
      const l = Math.hypot(hx, hx * 0.72) / 2 + 0.03
      return board(0, 0, 0, l, 0.012, hz + 0.05, ROOF).place([x + sx * (hx / 2 + 0.012), top - hx * 0.36, 0], [0, 0, -sx * Math.atan(0.72)])
    })
  const door = (x: number, y: number, z: number, r: number) =>
    merge(
      spin([[0, 0], [r * 1.35, 0], [r * 1.35, 0.012], [0, 0.012]], 10).fill(BLUE, 0), // prettier-ignore
      spin([[0, 0.006], [r, 0.006], [r, 0.016], [0, 0.016]], 10).fill(rgb(0x241a14), 0), // prettier-ignore
    ).place([x, y, z], [Math.PI / 2, 0, 0])
  const post = lathe(
    [
      [0.07, -0.02],
      [0.05, 0.06],
      [0.042, 1.36],
    ],
    { seg: 7, steps: 1, caps: [true, true] },
  ).paint(grain(1, 51), 0)
  return {
    house: { shape: merge(wall(0, 1.56, 0.15, 0.17, 0.13), wall(0.235, 1.47, 0.085, 0.085, 0.09)).paint(() => WALL, 1), material: { roughness: 0.75 } },
    trim: {
      shape: merge(
        post,
        board(0.05, 1.375, 0.03, 0.27, 0.018, 0.2, WOOD),
        ...[-1, 1].map((sx) => board(0, 0, 0, 0.012, 0.13, 0.02, WOOD_DARK).place([sx * 0.085, 1.27, 0], [0, 0, -sx * 0.72])),
        ...roofOn(0, 1.843, 0.15, 0.13),
        ...roofOn(0.235, 1.62, 0.085, 0.09),
        door(0, 1.6, 0.128, 0.042),
        door(0.235, 1.48, 0.088, 0.026),
        robin().place([-0.08, 1.392, 0.17], [0, 0.5, 0]),
      ),
      material: { roughness: 0.7 },
    },
  }
}
export const view: PictureView = { az: 24, el: 8 }
