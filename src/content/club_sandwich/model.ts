import { ellipsoid, fbm3, lathe, loft, merge, rgb, smoothstep, squircle, tube, type V3 } from '../../lib/sculpt'
import { mix } from '../../models/structures'
import { EGG_WHITE, grounded, LEAF_LIGHT, YOLK } from '../../models/kit/goods'
import type { PictureView } from '../types'

const TOAST = rgb(0xe9a43a)
const CRUST = rgb(0xb8691f)
const TOMATO = rgb(0xdb3324)

const R = 0.078

/** A flat square layer from y0 to y1, `r` half across, its edge waved by `frill`. */
const layer = (y0: number, y1: number, r: number, frill: number, paint: (x: number, y: number, z: number) => V3) =>
  loft(
    [
      { c: [0, y0, 0], rx: r, ry: r },
      { c: [0, y1, 0], rx: r, ry: r },
    ],
    { seg: 40, steps: 1, up: [0, 0, 1], shape: (a) => squircle(a, 7) * (1 + frill * Math.sin(a * 8)), caps: [true, true] },
  ).paint(paint, 0)

/** A slice of toasted corn bread, its foot at `y`: golden faces, a browner crust round it. */
const slice = (y: number, turn: number) =>
  lathe(
    [
      [0, 0],
      [R - 0.004, 0],
      [R, 0.005],
      [R, 0.021],
      [R - 0.005, 0.026],
      [0, 0.027],
    ],
    { seg: 32, steps: 1, shape: (a) => squircle(a, 7) },
  )
    .paint((x, h, z) => (h > 0.002 && h < 0.024 ? CRUST : mix(TOAST, CRUST, 0.7 * smoothstep(0.45, 0.7, fbm3(x * 34, h, z * 34, 77)))), 0)
    .place([0, y, 0], [0, turn, 0])

/** A club sandwich: three slices of toasted corn bread, egg on lettuce between the lower two, tomato on lettuce under the
 *  top one, a little tomato on the pick that holds it all. */
export const make = () => {
  const egg = layer(0.03, 0.05, R * 0.99, 0.03, () => EGG_WHITE).pattern((x, y, z) => fbm3(x * 60, y * 40, z * 60, 67) + 0.02, YOLK)
  const lettuce = [layer(0.0255, 0.032, R * 1.1, 0.07, () => LEAF_LIGHT), layer(0.0745, 0.081, R * 1.1, 0.07, () => LEAF_LIGHT).place([0, 0, 0], [0, 0.4, 0])]
  // four rounds of tomato, a corner of the sandwich each, so they show on every side
  const rounds = [0, 1, 2, 3].map((k) => {
    const a = (k + 0.5) * (Math.PI / 2)
    return lathe(
      [
        [0, 0],
        [0.036, 0],
        [0.04, 0.008],
        [0.036, 0.016],
        [0, 0.016],
      ],
      { seg: 18, steps: 1 },
    )
      .fill(TOMATO, 0)
      .place([Math.cos(a) * 0.06, 0.08 + (k % 2) * 0.002, Math.sin(a) * 0.06])
  })
  const pick = tube(
    [
      [0, 0.09, 0],
      [0, 0.192, 0],
    ],
    0.0035,
    { seg: 6, steps: 1, caps: [true, true] },
  ).fill(rgb(0xd9b27a), 0)
  const bead = ellipsoid(0.023, 0.023, 0.021, 16, 8).fill(TOMATO, 0).place([0, 0.142, 0])
  return grounded({
    bread: { shape: merge(slice(0, 0), slice(0.049, 0.09), slice(0.096, -0.07)), material: { roughness: 0.75, detail: { scale: 190, bump: 0.003, shade: 0.12 } } },
    filling: { shape: merge(egg, ...lettuce, ...rounds, pick, bead), material: { roughness: 0.45 } },
  })
}

/** Where its picture is taken from. */
export const view: PictureView = { az: -30, el: 20 }
