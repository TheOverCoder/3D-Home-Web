import { ellipsoid, lathe, merge, noise3, rgb, smoothstep, spin, tube, type Shape } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { flowerHead, STONE, STONE_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const HAT = rgb(0xd13b2c)
const COAT = rgb(0x3f7fb8)
const SKIN = rgb(0xf0b48e)
const BEARD = rgb(0xf7f2e6)
const BOOT = rgb(0x5a3a26)

/** A garden gnome on a flat stone, 0.95 m to the tip of its hat: a blue coat and a belt, a long white beard, boots, a
 *  lifted hand and a daisy in the other. */
export function make(): Structure<'hat' | 'gnome'> {
  const hat = lathe(
    [
      [0.02, 0.585],
      [0.15, 0.585],
      [0.135, 0.63],
      [0.09, 0.76],
      [0.045, 0.88],
      [0, 0.95],
    ],
    { seg: 12, steps: 1, caps: [true, false] },
  )
    .paint((_x, y) => mix(mix(HAT, [0, 0, 0], 0.18), HAT, smoothstep(0.58, 0.66, y)), 1)
    // (its tip flops back a little)
    .warp((x, y, z) => [x + 0.06 * smoothstep(0.7, 0.95, y) ** 2, y, z - 0.05 * smoothstep(0.7, 0.95, y) ** 2])
    .place([0, 0.03, -0.012], [-0.05, 0, 0])
  const stone = spin(
    [
      [0, 0],
      [0.27, 0],
      [0.29, 0.03],
      [0.25, 0.07],
      [0, 0.075],
    ],
    9,
  ).paint((x, y, z) => mix(STONE_DARK, STONE, noise3(x * 9, y * 9, z * 9, 3)), 0)
  const coat = lathe(
    [
      [0.02, 0.13],
      [0.17, 0.13],
      [0.165, 0.2],
      [0.15, 0.3],
      [0.152, 0.33],
      [0.13, 0.42],
      [0.07, 0.5],
    ],
    { seg: 12, steps: 1, caps: [true, true] },
  )
    .fill(COAT, 0)
    .pattern((_x, y) => (y > 0.28 && y < 0.345 ? 1 : 0), rgb(0x3a2a1c))
  const arm = (sx: number, hand: [number, number, number]): Shape =>
    merge(
      tube([[sx * 0.09, 0.42, 0], [sx * 0.19, 0.36, 0.04], hand], [0.045, 0.042, 0.034], { seg: 6, steps: 1, caps: [true, true] }).fill(COAT, 0), // prettier-ignore
      ellipsoid(0.034, 0.034, 0.034, 6, 4).fill(SKIN, 0).place(hand),
    )
  const beard = spin(
    [
      [0, -0.2],
      [0.05, -0.13],
      [0.095, -0.03],
      [0.1, 0.04],
      [0, 0.06],
    ],
    9,
  )
    .fill(BEARD, 0)
    .place([0, 0, 0], [0, 0, 0], [1, 1, 0.55])
    .place([0, 0.5, 0.085], [-0.14, 0, 0])
  const flower = merge(
    tube([[-0.25, 0.27, 0.13], [-0.255, 0.44, 0.15]], 0.007, { seg: 4, steps: 1, caps: [true, true] }).fill(rgb(0x4f8a34), 0), // prettier-ignore
    flowerHead(0.05, rgb(0xfbf7ee), rgb(0xf2b82e)).place([-0.255, 0.44, 0.155], [0.9, 0, 0]),
  )
  return {
    hat: { shape: hat, material: { roughness: 0.6 } },
    gnome: {
      shape: merge(
        stone,
        coat,
        ellipsoid(0.115, 0.1, 0.11, 10, 6).fill(SKIN, 0).place([0, 0.545, 0]),
        beard,
        ellipsoid(0.032, 0.028, 0.03, 7, 4).fill(rgb(0xe8967a), 0).place([0, 0.545, 0.125]),
        ...[-1, 1].map((sx) =>
          ellipsoid(0.013, 0.016, 0.01, 5, 3)
            .fill(rgb(0x1c1612), 0)
            .place([sx * 0.042, 0.572, 0.104]),
        ),
        ...[-1, 1].map((sx) =>
          ellipsoid(0.066, 0.05, 0.1, 8, 4)
            .fill(BOOT, 0)
            .place([sx * 0.078, 0.11, 0.05]),
        ),
        arm(1, [0.27, 0.5, 0.07]),
        arm(-1, [-0.245, 0.29, 0.12]),
        flower,
        // the belt's buckle
        board(0, 0.312, 0.156, 0.028, 0.026, 0.008, rgb(0xe6b244)),
      ),
      material: { roughness: 0.6 },
    },
  }
}
export const view: PictureView = { az: 18, el: 10 }
