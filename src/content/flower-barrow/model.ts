import { merge, rgb, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { headsOn, IRON, leafy, LEAVES, lump, SOIL, WOOD, WOOD_DARK } from '../../models/kit/decor'
import { grain, mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** A wooden wheelbarrow at rest on its wheel and two legs, 1.6 m long, full of flowers that spill over its edge. */
export function make(): Structure<'wood' | 'leaves' | 'petals'> {
  // its tray: four boards leaning out and a floor
  const tray = merge(
    board(0, 0.36, -0.08, 0.24, 0.02, 0.4, WOOD),
    ...[-1, 1].map((sx) => board(0, 0, 0, 0.016, 0.14, 0.45, WOOD).place([sx * 0.29, 0.48, -0.08], [0, 0, -sx * 0.3])),
    board(0, 0, 0, 0.3, 0.14, 0.016, WOOD).place([0, 0.48, 0.34], [0.3, 0, 0]),
    board(0, 0, 0, 0.3, 0.14, 0.016, WOOD).place([0, 0.48, -0.5], [-0.3, 0, 0]),
  )
    .paint(grain(2, 41), 1)
    .surface(0)
  const wheel = spin(
    [
      [0, -0.035],
      [0.17, -0.02],
      [0.2, -0.03],
      [0.2, 0.03],
      [0.17, 0.02],
      [0, 0.035],
    ],
    12,
  )
    .paint((x, _y, z) => (Math.hypot(x, z) > 0.18 ? IRON : mix(WOOD, WOOD_DARK, 0.4)), 0)
    .place([0, 0.2, 0.62], [0, 0, Math.PI / 2])
  // the two long handles run from the wheel's axle under the tray and out behind
  const bars = [-1, 1].map((sx) => {
    const at: V3[] = [
      [sx * 0.07, 0.2, 0.66],
      [sx * 0.2, 0.335, 0.2],
      [sx * 0.25, 0.4, -0.45],
      [sx * 0.27, 0.52, -0.84],
    ]
    return tube(at, [0.022, 0.024, 0.024, 0.02], { seg: 5, steps: 1, caps: [true, true] }).fill(WOOD_DARK, 0)
  })
  const legs = [-1, 1].map((sx) => board(sx * 0.235, 0.18, -0.36, 0.022, 0.19, 0.022, WOOD_DARK))
  const axle = board(0, 0.2, 0.62, 0.1, 0.014, 0.014, IRON)
  const soil = board(0, 0.54, -0.08, 0.27, 0.02, 0.4, SOIL)
  const mound: Shape = merge(lump(0.27, [0.02, 0.6, 0.14], 21, [1.2, 0.62, 1.05], 1), lump(0.27, [-0.02, 0.6, -0.28], 23, [1.2, 0.68, 1.05], 1), lump(0.13, [0.3, 0.55, 0.04], 25, [0.9, 1, 1.4], 1))
  const spots: [number, number][] = [
    [-0.18, 0.28],
    [0.02, 0.3],
    [0.2, 0.22],
    [-0.08, 0.12],
    [0.12, 0.06],
    [-0.22, -0.02],
    [0.02, -0.1],
    [0.22, -0.16],
    [-0.14, -0.24],
    [0.08, -0.32],
    [-0.22, -0.42],
    [0.04, -0.48],
    [0.33, 0.04],
    [0.22, -0.4],
  ]
  return {
    wood: { shape: merge(tray, wheel, axle, ...bars, ...legs, soil), material: { roughness: 0.85 } },
    leaves: { shape: leafy(mound, rgb(0x3f6e33), rgb(0x72a44c), 0.5, 0.78, 33), material: LEAVES },
    petals: { shape: headsOn(mound, spots, 0.075, 91), material: { roughness: 0.65 } },
  }
}
export const view: PictureView = { az: 52, el: 26 }
