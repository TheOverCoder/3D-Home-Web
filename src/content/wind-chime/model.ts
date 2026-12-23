import { lathe, merge, rgb, smoothstep, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { WOOD, WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const BRASS = rgb(0xe6b244)
const BRASS_DARK = rgb(0xa8752a)
const ROOF = rgb(0x2f7d7a)

/** A big wind chime, 2.9 m: a turned post that opens into two carved arms like a lyre, a small roof on them, and under
 *  it seven brass tubes, each longer than the last, round their clapper and its sail. It hangs still. */
export function make(): Structure<'wood' | 'brass'> {
  const post = lathe(
    [
      [0.19, -0.02],
      [0.18, 0.1],
      [0.08, 0.18],
      [0.07, 0.4],
      [0.135, 0.52],
      [0.07, 0.64],
      [0.11, 0.9],
      [0, 0.99],
    ],
    { seg: 7, steps: 1, caps: [true, false] },
  )
  const arm = (side: number) =>
    tube(
      [
        [0, 0.86, 0],
        [side * 0.27, 1.03, 0],
        [side * 0.45, 1.5, 0],
        [side * 0.36, 2.34, 0],
      ],
      [0.065, 0.062, 0.055, 0.06],
      { seg: 4, steps: 2 },
    )
  const wood = merge(post, arm(-1), arm(1)).paint((_x, y) => mix(WOOD_DARK, WOOD, 0.35 + 0.65 * smoothstep(0, 0.5, y)), 0)
  const roof = spin(
    [
      [0, 2.31],
      [0.56, 2.25],
      [0.34, 2.44],
      [0.1, 2.66],
      [0, 2.76],
    ],
    8,
  ).paint((_x, y) => mix(ROOF, rgb(0x4aa39c), smoothstep(2.25, 2.7, y)), 1)

  const brass: Shape[] = []
  const line = (from: V3, to: V3) => tube([from, to], 0.008, { seg: 3, steps: 1 })
  // what they hang from, the clapper among them, the sail under it, and the ball on the roof
  const disc = (y: number, r: number, h: number) =>
    spin(
      [
        [0, y],
        [r, y],
        [r, y + h],
        [0, y + h],
      ],
      10,
    )
  brass.push(line([0, 1.2, 0], [0, 2.32, 0]), disc(2.12, 0.25, 0.045), disc(1.66, 0.1, 0.04))
  brass.push(
    lathe(
      [
        [0, 1.05],
        [0.085, 1.14],
        [0, 1.29],
      ],
      { seg: 6, steps: 1 },
    ),
  )
  brass.push(
    lathe(
      [
        [0, 2.72],
        [0.05, 2.79],
        [0.03, 2.85],
        [0, 2.95],
      ],
      { seg: 6, steps: 1 },
    ),
  )
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.25
    const [x, z] = [Math.cos(a) * 0.19, Math.sin(a) * 0.19]
    const foot = 1.58 - k * 0.062
    brass.push(line([x, 2.02, z], [x, 2.14, z]), tube([[x, foot, z], [x, 2.05, z]], 0.042, { seg: 6, steps: 1, caps: [true, true] })) // prettier-ignore
  }
  return {
    wood: { shape: merge(wood, roof), material: { roughness: 0.75 } },
    brass: { shape: merge(...brass).paint((_x, y) => mix(BRASS_DARK, BRASS, smoothstep(0.7, 1.7, y)), 0), material: { roughness: 0.3, metalness: 0.45 }, castShadow: false },
  }
}

export const view: PictureView = { az: -24, el: 10 }
