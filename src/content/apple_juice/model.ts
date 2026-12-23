import { blade, lathe, merge, rgb, smoothstep, tube } from '../../lib/sculpt'
import { grounded, LEAF, LEAF_LIGHT } from '../../models/kit/goods'
import { mix } from '../../models/structures'
import type { PictureView } from '../types'

const CLAY = rgb(0xf0e0be)
const GLAZE = rgb(0xa85a24)
const GLAZE_DARK = rgb(0x7a3c16)
const RED = rgb(0xd92a2a)

/** Apple juice in a stone jug: a big round belly, half dipped in brown glaze, a loop to carry it by, a cork, and an apple
 *  leaning on it. */
export const make = () => {
  const jug = lathe(
    [
      [0, 0],
      [0.07, 0],
      [0.092, 0.03],
      [0.1, 0.075],
      [0.092, 0.12],
      [0.058, 0.158],
      [0.027, 0.175],
      [0.026, 0.2],
      [0.034, 0.208],
      [0.032, 0.218],
      [0, 0.218],
    ],
    { seg: 28, steps: 2 },
  )
    .fill(CLAY, 0)
    // (the glaze stops in a wavy line round its belly)
    .pattern(
      (x, y, z) => 0.5 + (y - 0.088 - 0.006 * Math.sin(Math.atan2(z, x) * 5)) * 12,
      (_x, y) => mix(GLAZE, GLAZE_DARK, smoothstep(0.1, 0.21, y)),
    )
  const loop = tube(
    [
      [0.022, 0.19, 0],
      [0.06, 0.212, 0],
      [0.1, 0.19, 0],
      [0.104, 0.15, 0],
      [0.08, 0.118, 0],
    ],
    [0.012, 0.012, 0.0125, 0.0125, 0.014],
    { seg: 9, steps: 3, up: [0, 0, 1], caps: [true, true] },
  ).fill(GLAZE_DARK, 0)
  const cork = lathe([[0, 0.21], [0.021, 0.21], [0.024, 0.243], [0.019, 0.248], [0, 0.248]], { seg: 14, steps: 1 }).fill(rgb(0xd9b078), 0) // prettier-ignore
  const apple = merge(
    lathe([[0, 0.006], [0.02, 0], [0.044, 0.02], [0.052, 0.05], [0.04, 0.078], [0.018, 0.084], [0, 0.072]], { seg: 20, steps: 2 }).paint((_x, y) => mix(rgb(0xb01a22), RED, smoothstep(0, 0.05, y)), 0), // prettier-ignore
    tube([[0, 0.07, 0], [0.004, 0.1, 0.002]], [0.004, 0.005], { seg: 5, steps: 1, caps: [true, true] }).fill(rgb(0x5a3a1e), 0), // prettier-ignore
    blade({ length: 0.055, width: 0.03, fold: 0.3, bend: 0.5, segL: 5, segW: 1 })
      .paint((x) => (Math.abs(x) < 0.002 ? LEAF_LIGHT : LEAF), 0)
      .place([0.002, 0.088, 0], [-0.5, 1.1, 0]),
  ).place([-0.062, 0, 0.098], [0, 0.4, 0])
  return grounded({ jug: { shape: merge(jug, loop, cork), material: { roughness: 0.35 } }, apple: { shape: apple, material: { roughness: 0.4, doubleSided: true } } })
}

export const view: PictureView = { az: -8, el: 18 }
