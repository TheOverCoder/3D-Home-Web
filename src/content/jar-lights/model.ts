import { lathe, merge, rgb, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { GLASS, GLASS_MAT, IRON, ROPE } from '../../models/kit/decor'
import { grain, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** A branch set in the ground as a post, 1.9 m, its two arms holding three glass jars of light on ropes. */
export function make(): Structure<'post' | 'glass'> {
  const trunk: V3[] = [
    [0, -0.02, 0],
    [0.02, 0.7, 0.01],
    [-0.02, 1.3, 0],
    [0.03, 1.86, 0],
  ]
  const wood = merge(
    tube(trunk, [0.065, 0.05, 0.045, 0.028], { seg: 6, steps: 2, caps: [true, true] }),
    tube([[-0.01, 1.38, 0], [0.16, 1.62, -0.04], [0.29, 1.66, -0.1]], [0.032, 0.026, 0.018], { seg: 5, steps: 2, caps: [true, true] }), // prettier-ignore
    tube([[0.01, 1.52, 0], [-0.14, 1.76, -0.05], [-0.28, 1.78, -0.1]], [0.03, 0.024, 0.017], { seg: 5, steps: 2, caps: [true, true] }), // prettier-ignore
    tube([[0.01, 1.05, 0.01], [0.03, 1.22, 0.09], [0.0, 1.26, 0.17]], [0.028, 0.022, 0.015], { seg: 5, steps: 2, caps: [true, true] }), // prettier-ignore
  ).paint(grain(1, 71), 0)
  const jars: Shape[] = []
  const hung: Shape[] = []
  for (const [x, z, from, drop] of [
    [0.27, -0.09, 1.66, 0.2],
    [-0.265, -0.095, 1.78, 0.32],
    [0.0, 0.155, 1.26, 0.16],
  ]) {
    const top = from - drop
    hung.push(tube([[x, from + 0.01, z], [x, top, z]], 0.007, { seg: 4, steps: 1, caps: [true, true] }).fill(ROPE, 0)) // prettier-ignore
    hung.push(
      spin(
        [
          [0, top - 0.035],
          [0.05, top - 0.035],
          [0.05, top],
          [0, top + 0.012],
        ],
        8,
      )
        .fill(IRON, 0)
        .place([x, 0, z]),
    )
    jars.push(
      lathe(
        [
          [0, top - 0.2],
          [0.058, top - 0.195],
          [0.07, top - 0.13],
          [0.064, top - 0.06],
          [0.044, top - 0.028],
          [0, top - 0.026],
        ],
        { seg: 8, steps: 1 },
      )
        .paint((_x, y) => (y < top - 0.15 ? rgb(0xffe3a0) : GLASS), 0)
        .place([x, 0, z]),
    )
  }
  return {
    post: { shape: merge(wood, ...hung), material: { roughness: 0.8 } },
    glass: { shape: merge(...jars), material: GLASS_MAT, castShadow: false },
  }
}
export const view: PictureView = { az: 20, el: 8 }
