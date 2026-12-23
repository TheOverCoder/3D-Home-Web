import { ellipsoid, lathe, merge, rgb, smoothstep, spin, type V3 } from '../../lib/sculpt'
import { fruitLeaf, grounded, LEAF, LEAF_LIGHT, ORANGE } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const JUICE = rgb(0xf98412)
const JUICE_DEEP = rgb(0xee6a08)
const GLASS = rgb(0xeaf3ee)
const PITH = rgb(0xfff0cf)
const PULP = rgb(0xff9a2a)

/** Half an orange, its cut face up: the peel, the pith round it, ten segments. */
function half(r: number) {
  const SEG = 40
  const peel = lathe(
    [
      [0, -r],
      [r * 0.6, -r * 0.8],
      [r * 0.92, -r * 0.4],
      [r, 0],
    ],
    { seg: 24, steps: 1 },
  ).fill(ORANGE, 0)
  const face = spin(
    [
      [r, -0.001],
      [r * 0.95, 0.002],
      [r * 0.84, 0.003],
      [r * 0.76, 0.003],
      [r * 0.16, 0.003],
      [0, 0.003],
    ],
    SEG,
  ).paint((x, _y, z) => {
    const d = Math.hypot(x, z) / r
    const wall = Math.round((Math.atan2(z, x) / (Math.PI * 2)) * SEG + SEG) % 5 === 0
    return d > 0.98 ? ORANGE : d > 0.8 || d < 0.05 || wall ? PITH : PULP
  }, 0)
  return merge(peel, face)
}

/** The dear bottle: a round-bellied carafe of deep orange juice under a cork ball, half an orange leaning at its foot. */
export function make(): Structure<'carafe' | 'orange'> {
  const carafe = lathe(
    [
      [0, 0],
      [0.058, 0],
      [0.074, 0.018],
      [0.08, 0.055],
      [0.068, 0.096],
      [0.036, 0.128],
      [0.024, 0.15],
      [0.024, 0.185],
      [0.032, 0.196],
      [0, 0.197],
    ],
    { seg: 28, steps: 2 },
  ).paint((_x, y): V3 => (y < 0.137 ? mix(JUICE_DEEP, JUICE, smoothstep(0, 0.09, y)) : GLASS), 0)
  const cork = ellipsoid(0.027, 0.027, 0.027, 14, 7).place([0, 0.214, 0]).fill(rgb(0xc79a5e), 0)
  const slice = half(0.05).place([0, 0, 0], [1.05, -0.45, 0]).place([-0.045, 0.05, 0.088])
  const leaf = fruitLeaf(0.07, 0.036, LEAF, LEAF_LIGHT).place([0.02, 0.19, 0.018], [0, -0.6, 0.1])
  return grounded({
    carafe: { shape: carafe, material: { roughness: 0.18 } },
    orange: { shape: merge(cork, slice, leaf), material: { roughness: 0.55, doubleSided: true } },
  })
}

export const view: PictureView = { el: 18 }
