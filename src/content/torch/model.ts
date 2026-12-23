import { lathe, merge, noise3, rgb, smoothstep, spin, tube } from '../../lib/sculpt'
import { FIRE_MAT, flame, ROPE } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'

/** A garden torch: a bamboo cane with a bowl on top and a flame in it. */
export function make(): Structure<'pole' | 'glass'> {
  // a bamboo cane, sharpened into the ground, a ring at each node; its top inside the bowl
  const nodes = [0.4, 0.78, 1.13]
  const cane: [number, number][] = [
    [0.016, -0.02],
    [0.031, 0.05],
  ]
  for (const n of nodes) cane.push([0.031, n - 0.03], [0.039, n], [0.031, n + 0.03])
  cane.push([0.032, 1.37])
  const pole = lathe(cane, { seg: 6, steps: 1 })
    .paint((_x, y) => (nodes.some((n) => Math.abs(y - n) < 0.01) ? rgb(0x8a6a34) : mix(rgb(0xd2b46c), rgb(0xb89a52), noise3(0.4, y * 5, 0.2, 71))), 0)
    .shade((_x, y) => 0.82 + 0.18 * smoothstep(0, 0.5, y))
  // a binding of rope under the bowl
  const binding = tube(
    [
      [0, 1.24, 0],
      [0, 1.34, 0],
    ],
    0.043,
    { seg: 6, steps: 1, caps: [true, true] },
  ).paint(() => ROPE, 0)
  // the bowl: dark metal, sooty inside, its rim a little lighter (up its outside, over the rim and down to its floor)
  const bowl = spin(
    [
      [0, 1.32],
      [0.06, 1.332],
      [0.115, 1.4],
      [0.132, 1.48],
      [0.132, 1.5],
      [0.113, 1.5],
      [0.096, 1.435],
      [0, 1.415],
    ],
    10,
  ).paint((x, y, z) => (Math.hypot(x, z) < 0.1 && y > 1.41 && y < 1.44 ? rgb(0x1a1613) : mix(rgb(0x3a322b), rgb(0x6e5c48), smoothstep(1.4, 1.5, y))), 0)
  // the flame in it, and a smaller tongue beside it
  const fire = merge(flame(0.4, 0.086, 1, 8, 2).place([0, 1.405, 0]), flame(0.24, 0.05, 3.4).place([-0.04, 1.41, 0.035]))
  return { pole: { shape: merge(pole, binding, bowl), material: { roughness: 0.7 } }, glass: { shape: fire, material: FIRE_MAT, castShadow: false } }
}
