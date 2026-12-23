import { ellipsoid, lathe, merge, noise3, rgb, smoothstep, spin, type V3 } from '../../lib/sculpt'
import { around, leaflet } from '../../models/kit/crops'
import { BERRY, grounded, LEAF, LEAF_LIGHT, ORANGE, ORANGE_DARK } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const PITH = rgb(0xfff0cf)
const SEGMENT = rgb(0xffa030)
const RASPBERRY = rgb(0xb3124e)

/** Half a big orange for a bowl, its edge cut in points, heaped with strawberries, raspberries and slices of orange, a
 *  sprig of mint on top. */
export function make(): Structure<'peel' | 'fruit'> {
  const zigzag = (a: number) => 0.011 * (1 - 2 * Math.abs((((a / (Math.PI * 2)) * 12) % 1) * 2 - 1))
  const skin = (a: number): V3 => mix(ORANGE_DARK, ORANGE, 0.6 + 0.4 * noise3(Math.cos(a) * 6, 0, Math.sin(a) * 6, 3))
  const peel = spin(
    [
      [0, 0],
      [0.045, 0.002],
      [0.084, 0.026],
      [0.105, 0.062],
      [0.109, 0.092],
      [0.107, 0.093],
      [0.092, 0.09],
      [0.07, 0.06],
      [0, 0.05],
    ],
    48,
    { lift: (i, a) => (i >= 4 && i <= 6 ? zigzag(a) : 0), paint: (i, a) => (i <= 4 ? skin(a) : PITH) },
  ).paint(() => null, 0)
  const at = (r: number, turn: number, y: number): V3 => [Math.cos(turn) * r, y, Math.sin(turn) * r]
  const heap = ellipsoid(0.088, 0.045, 0.088, 14, 6).place([0, 0.078, 0]).fill(rgb(0xc9281f), 0)
  // strawberries on their sides and standing, their tips out
  const strawberries = [
    [0.062, 0.3, 0.106],
    [0.062, 1.35, 0.106],
    [0.062, 2.75, 0.106],
    [0.062, 4.0, 0.106],
    [0.062, 5.2, 0.106],
    [0.02, 0.8, 0.127],
  ].map(([r, turn, y]) =>
    lathe(
      [
        [0, -0.024],
        [0.02, -0.018],
        [0.025, -0.004],
        [0.016, 0.018],
        [0, 0.032],
      ],
      { seg: 10, steps: 1 },
    )
      .fill(BERRY, 0)
      .place([0, 0, 0], [0.75, Math.PI / 2 - turn, 0])
      .place(at(r, turn, y)),
  )
  const raspberries = [
    [0.074, 0.82, 0.106],
    [0.072, 2.05, 0.106],
    [0.074, 3.4, 0.106],
    [0.074, 4.6, 0.106],
    [0.074, 5.8, 0.106],
    [0.034, 3.0, 0.124],
    [0.034, 5.0, 0.124],
  ].map(([r, turn, y]) =>
    ellipsoid(0.017, 0.017, 0.017, 8, 5)
      .place(at(r, turn, y))
      .fill(RASPBERRY, 0),
  )
  // round slices of orange standing in the heap: peel, pith, eight segments
  const slices = [
    [-0.044, 0.128, 0.026, -0.35],
    [0.046, 0.13, -0.012, 0.35],
  ].map(([x, y, z, turn]) =>
    spin(
      [
        [0, -0.005],
        [0.036, -0.005],
        [0.036, 0.004],
        [0.033, 0.005],
        [0.028, 0.0055],
        [0.006, 0.0055],
        [0, 0.0055],
      ],
      24,
      { paint: (i, a) => (i < 3 ? ORANGE : i === 3 || i > 5 || Math.round((a / (Math.PI * 2)) * 24) % 3 === 0 ? PITH : SEGMENT) },
    )
      .paint(() => null, 0)
      .place([0, 0, 0], [Math.PI / 2 - 0.35, turn, 0])
      .place([x, y, z]),
  )
  const mint = [0.2, 2.3, 4.2].map((turn) =>
    around(
      leaflet(0.05, 0.036, 0.004, 6).paint((_x, _y, z) => mix(LEAF, LEAF_LIGHT, smoothstep(0, 0.05, z)), 0),
      -0.55,
      turn,
      [0, 0.132, 0.002],
    ),
  )
  return grounded({
    peel: { shape: peel, material: { roughness: 0.55 } },
    fruit: { shape: merge(heap, ...strawberries, ...raspberries, ...slices, ...mint), material: { roughness: 0.35 } },
  })
}

/** Where its picture is taken from: a little more from above, onto the fruit. */
export const view: PictureView = { el: 28 }
