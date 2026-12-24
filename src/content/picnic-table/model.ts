import { ellipsoid, merge, rgb, smoothstep, spin, type Shape } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { WOOD, WOOD_DARK } from '../../models/kit/decor'
import { grain, mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const CLOTH = rgb(0xd8412f)
const CREAM = rgb(0xfbf3e0)

/** A picnic table with its two benches, 1.8 m long: a checked cloth across it, a jug of lemonade, a pie and three apples. */
export function make(): Structure<'wood' | 'lunch'> {
  const planks: Shape[] = [-0.28, -0.093, 0.093, 0.28].map((z, k) => board(0, 0.73, z, 0.9, 0.02, 0.086, grain(0, 60 + k)))
  for (const s of [-1, 1]) {
    planks.push(board(0, 0.43, s * 0.68, 0.9, 0.02, 0.13, grain(0, 65 + s)))
    // each end: a beam under the benches, one under the top, two legs leaning in
    planks.push(board(s * 0.62, 0.39, 0, 0.03, 0.035, 0.76, WOOD_DARK), board(s * 0.62, 0.685, 0, 0.03, 0.03, 0.34, WOOD_DARK))
    for (const z of [-1, 1]) planks.push(board(0, 0, 0, 0.026, 0.39, 0.04, WOOD_DARK).place([s * 0.575, 0.345, z * 0.4], [-z * 0.52, 0, 0]))
  }
  const wood = merge(...planks).paint((x, y, z) => (y > 0.4 ? grain(0, 61)(x, y, z) : mix(WOOD, WOOD_DARK, 0.6)), 1)
  // the cloth, in squares over the table's middle and hanging over both its edges
  const cloth: Shape[] = []
  for (let i = 0; i < 4; i++) {
    const x = -0.33 + i * 0.22
    for (let j = 0; j < 4; j++) cloth.push(board(x, 0.756, -0.2835 + j * 0.189, 0.11, 0.008, 0.0945, (i + j) % 2 ? CREAM : CLOTH))
    for (const s of [-1, 1]) cloth.push(board(x, 0.69, s * 0.384, 0.11, 0.074, 0.007, (i + (s < 0 ? 1 : 0)) % 2 ? CLOTH : CREAM))
  }
  const jug = spin(
    [
      [0, 0.762],
      [0.06, 0.762],
      [0.078, 0.82],
      [0.05, 0.92],
      [0.062, 0.965],
      [0.05, 0.965],
      [0, 0.935],
    ],
    10,
  )
    .paint((x, y, z) => (y > 0.9 && Math.hypot(x, z) < 0.045 ? rgb(0xf6dc5a) : mix(rgb(0xf3cf45), rgb(0xe8f1ec), smoothstep(0.86, 0.93, y))), 0)
    .place([-0.2, 0, -0.12])
  const handle = board(-0.29, 0.87, -0.12, 0.02, 0.045, 0.01, rgb(0xe8f1ec))
  const pie = spin(
    [
      [0, 0.762],
      [0.1, 0.762],
      [0.135, 0.8],
      [0.12, 0.812],
      [0, 0.825],
    ],
    12,
  )
    .paint((x, y, z) => (Math.hypot(x, z) > 0.11 && y < 0.805 ? rgb(0x4a78b4) : mix(rgb(0xe3b16a), rgb(0xb47634), 0.5 + 0.5 * Math.sin(x * 70) * Math.sin(z * 70))), 0)
    .place([0.12, 0, 0.1])
  const apples = (
    [
      [0.28, -0.16],
      [0.36, -0.12],
      [0.3, -0.08],
    ] as const
  ).map(([x, z], k) =>
    ellipsoid(0.042, 0.04, 0.042, 7, 4)
      .fill(k === 1 ? rgb(0x8fb83a) : rgb(0xc8322c), 0)
      .place([x, 0.8, z]),
  )
  return {
    wood: { shape: wood, material: { roughness: 0.85 } },
    lunch: { shape: merge(...cloth, jug, handle, pie, ...apples), material: { roughness: 0.6 } },
  }
}
export const view: PictureView = { az: -34, el: 28 }
