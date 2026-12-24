import { ellipsoid, merge, noise3, random, rgb, smoothstep, spin, Shape, tube, type V3 } from '../../lib/sculpt'
import { lump, STONE, STONE_DARK, WATER_MAT } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** How the pond is wider than it is deep. */
const WIDE = 1.16
const R = 0.72

/** A lily's leaf: a flat round with a slice out of it, facing up at the origin. */
function pad(r: number): Shape {
  const s = new Shape()
  const n = 9
  const mid = s.vertex(0, 0.004, 0, rgb(0x7fb04e), 0)
  const ring = Array.from({ length: n + 1 }, (_, k) => {
    const a = 0.25 + (k / n) * (Math.PI * 2 - 0.5)
    return s.vertex(Math.sin(a) * r, 0.012, Math.cos(a) * r, k % 2 ? rgb(0x4d8a3a) : rgb(0x5f9c42), 0)
  })
  for (let k = 0; k < n; k++) s.tri(mid, ring[k], ring[k + 1])
  return s
}

/** A water lily, open: two rounds of pointed petals about a yellow heart. */
function lily(petal: V3): Shape {
  const round = (n: number, r: number, up: number, turn: number) =>
    Array.from({ length: n }, (_, k) =>
      ellipsoid(r * 0.3, 0.012, r * 0.55, 4, 3)
        .fill(petal, 0)
        .place([0, 0, r * 0.5], [-up, 0, 0])
        .place([0, 0.012, 0], [0, turn + (k / n) * Math.PI * 2, 0]),
    )
  return merge(...round(7, 0.12, 0.45, 0), ...round(5, 0.09, 0.95, 0.4), ellipsoid(0.024, 0.02, 0.024, 6, 3).fill(rgb(0xf5c338), 0).place([0, 0.014, 0]))
}

/** A frog sitting, 16 cm, looking along +z. */
function frog(): Shape {
  const green = rgb(0x6fae3c)
  return merge(
    ellipsoid(0.06, 0.05, 0.08, 8, 5)
      .paint((_x, y) => (y < -0.012 ? rgb(0xdfe8b0) : green), 0)
      .place([0, 0.05, 0], [-0.4, 0, 0]),
    ...[-1, 1].flatMap((sx) => [
      ellipsoid(0.021, 0.021, 0.021, 6, 4)
        .fill(green, 0)
        .place([sx * 0.032, 0.108, 0.035]),
      ellipsoid(0.011, 0.012, 0.008, 5, 3)
        .fill(rgb(0x16140f), 0)
        .place([sx * 0.036, 0.112, 0.053]),
      ellipsoid(0.028, 0.024, 0.05, 6, 4)
        .fill(mix(green, rgb(0x2f5a20), 0.3), 0)
        .place([sx * 0.062, 0.026, -0.02], [0, sx * 0.5, 0]),
    ]),
  )
}

/** A small round pond in a ring of stones, 1.9 m across: dark clear water, lily pads and two lilies on it, a clump of reeds,
 *  and a frog on the widest stone. */
export function make(): Structure<'rim' | 'water'> {
  const dice = random(77)
  const n = 13
  const stones = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2
    const big = 0.15 + 0.05 * dice()
    return lump(big, [Math.sin(a) * R * WIDE, 0.035, Math.cos(a) * R], k + 3, [1.25, 0.62, 1.1], 1)
      .warp((x, y, z) => [x, Math.max(y, -0.015), z])
      .paint((x, y, z) => mix(STONE_DARK, STONE, 0.3 * (k % 3) + 0.6 * noise3(x * 7, y * 7, z * 7, k)), 0)
  })
  const pads: [number, number, number, number][] = [
    [-0.3, 0.12, 0.15, 0.4],
    [0.12, 0.34, 0.13, 2.2],
    [0.36, -0.06, 0.16, 4.1],
    [-0.08, -0.3, 0.14, 5.2],
    [-0.48, -0.16, 0.11, 1.4],
  ]
  const y = 0.07
  const reeds = Array.from({ length: 7 }, (_, k): Shape => {
    const [x, z] = [-0.62 + 0.05 * (k % 3) - 0.03 * k, -0.42 + 0.045 * k]
    const h = 0.6 + 0.35 * dice()
    const lean = 0.12 * (dice() - 0.5)
    const stem = tube([[x, 0.03, z], [x + lean, h, z + lean * 0.6]], [0.011, 0.006], { seg: 3, steps: 1 }).fill(rgb(0x6d9440), 0) // prettier-ignore
    return k % 2 ? stem : merge(stem, tube([[x + lean * 0.8, h * 0.82, z + lean * 0.48], [x + lean * 1.02, h * 1.02, z + lean * 0.61]], 0.021, { seg: 5, steps: 1, caps: [true, true] }).fill(rgb(0x6a4126), 0)) // prettier-ignore
  })
  const water = spin(
    [
      [0, 0.02],
      [R, 0.02],
      [R, y - 0.004],
      [R * 0.6, y],
      [0, y],
    ],
    18,
  )
    .place([0, 0, 0], [0, 0, 0], [WIDE, 1, 1])
    .paint((x, _y, z) => mix(rgb(0x2d5f6e), rgb(0x5f93a0), smoothstep(R * 0.5, R, Math.hypot(x / WIDE, z))), 0)
  return {
    rim: {
      shape: merge(
        ...stones,
        ...pads.map(([x, z, r, turn]) => pad(r).place([x, y - 0.002, z], [0, turn, 0])),
        lily(rgb(0xf59ac0)).place([-0.24, y + 0.004, 0.16]),
        lily(rgb(0xfbf4f0)).place([0.34, y + 0.004, -0.02], [0, 0.6, 0]),
        ...reeds,
        frog().place([0.44, 0.115, 0.58], [0, 0.5, 0]),
      ),
      material: { roughness: 0.75, doubleSided: true },
    },
    water: { shape: water, material: WATER_MAT, castShadow: false },
  }
}
export const view: PictureView = { az: 20, el: 34 }
