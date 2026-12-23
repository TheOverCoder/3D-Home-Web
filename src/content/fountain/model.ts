import { fbm3, lathe, merge, rgb, smoothstep, spin, type Shape, type V3 } from '../../lib/sculpt'
import { flowerHead, WATER, WATER_MAT } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const PALE = rgb(0xc9c1b2)
const GREY = rgb(0x9a9286)
const SHALLOW = rgb(0x6fb0c4)
const GLAZE = rgb(0x1f7f86)
const PAD = rgb(0x4f8f3a)

/** Still water in a bowl: a disc lighter round its middle, a pale ring lying on it, its edge in the stone. */
function water(r: number, y: number, seg: number, ring: number): Shape {
  return (
    spin(
      [
        [0, y - 0.03],
        [r, y - 0.03],
        [r, y],
        [ring, y + 0.003],
        [0, y + 0.004],
      ],
      seg,
    )
      .paint((x, _y, z) => mix(SHALLOW, WATER, smoothstep(ring * 0.6, r, Math.hypot(x, z))), 0)
      // (above a half on a narrow band round the ring alone)
      .pattern((x, y1, z) => (y1 > y && Math.abs(Math.hypot(x, z) - ring) < 0.05 ? 0.54 : 0), rgb(0xb4dbe4))
  )
}

export function make(): Structure<'stone' | 'water'> {
  // (the only part that casts: under 250 triangles)
  const basin = spin(
    [
      [0.95, 0],
      [0.87, 0.3],
      [0.97, 0.4],
      [0.84, 0.46],
      [0.8, 0.4],
    ],
    18,
  )
  const stem = spin(
    [
      [0.17, 0.4],
      [0.09, 0.72],
      [0.47, 1.04],
      [0.45, 1.09],
      [0.39, 1.05],
    ],
    12,
  )
  const stone = merge(basin, stem)
    .paint((x, y, z) => mix(PALE, GREY, 0.6 * smoothstep(0.35, 0.8, fbm3(x * 4, y * 4, z * 4, 91))), 1)
    // weathered darker and mossy low down
    .blend(rgb(0x5f6e43), (_x, y) => 0.45 * smoothstep(0.2, 0, y))
    .shade((_x, y) => (y < 0.38 ? 0.82 + 0.18 * smoothstep(0.05, 0.4, y) : 1))

  // a glazed ball on its foot, out of the upper bowl
  const ball = lathe(
    [
      [0.1, 1.03],
      [0.045, 1.12],
      [0.05, 1.17],
      [0.12, 1.24],
      [0.12, 1.32],
      [0.06, 1.39],
      [0, 1.4],
    ],
    { seg: 10, steps: 1 },
  ).paint((_x, y) => (y < 1.18 ? PALE : GLAZE), 0)
  // water lilies: a few pads, two of them in flower
  const lily = (a: number, r: number, size: number, petal?: V3): Shape => {
    const at: V3 = [Math.cos(a) * r, 0.418, Math.sin(a) * r]
    const pad = lathe(
      [
        [0, -0.012],
        [size, 0.004],
        [0, 0.008],
      ],
      { seg: 9, steps: 1 },
    ).fill(PAD, 0)
    if (petal) pad.add(flowerHead(size * 0.62, petal, rgb(0xf6d25a)).place([0, 0.012, 0], [0, 0, 0], [1, 2.4, 1]))
    return pad.place(at, [0, a, 0])
  }
  const lilies = merge(lily(0.95, 0.6, 0.15, rgb(0xf6a9c4)), lily(0.5, 0.64, 0.1), lily(2.5, 0.58, 0.15, rgb(0xfff3f0)), lily(4.4, 0.6, 0.13))
  return {
    stone: { shape: stone, material: { roughness: 0.9, detail: { scale: 14, bump: 0.05, shade: 0.06 } } },
    water: { shape: merge(water(0.83, 0.415, 18, 0.4), water(0.42, 1.07, 12, 0.22), ball, lilies), material: WATER_MAT, castShadow: false },
  }
}

export const view: PictureView = { el: 34 }
