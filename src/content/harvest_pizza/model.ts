import { ellipsoid, spin, merge, rgb, type Shape } from '../../lib/sculpt'
import { around, leaflet } from '../../models/kit/crops'
import { grounded, LEAF, LEAF_LIGHT } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { melted, pizza, TOP } from '../cheese_pizza/model'

/** A round of tomato lying on the pizza: its skin, its paler flesh and the seeds round its middle. */
function tomatoRound(x: number, z: number, turn: number): Shape {
  return spin(
    [
      [0, 0],
      [0.029, 0],
      [0.03, 0.006],
      [0.024, 0.009],
      [0.012, 0.0085],
      [0, 0.0085],
    ],
    20,
  )
    .paint((px, _y, pz) => {
      const r = Math.hypot(px, pz)
      if (r > 0.027) return rgb(0xc2220f)
      if (r > 0.018) return rgb(0xf0563a)
      return r > 0.006 && Math.sin(Math.atan2(pz, px) * 5) > 0 ? rgb(0xffb765) : rgb(0xea4a30)
    }, 0)
    .place([x, TOP - 0.001, z], [0, turn, 0])
}

/** A harvest pizza: rounds of tomato on red and gold, yellow corn strewn between them, green leaves over it. */
export const make = (): Structure<'pizza' | 'top'> => {
  const base = pizza(melted(rgb(0xf08a3a), rgb(0xd9502a)))
  const rounds = [0, 1, 2, 3].map((k) => {
    const a = (k / 4) * Math.PI * 2 + 0.5
    return tomatoRound(Math.cos(a) * 0.063, Math.sin(a) * 0.063, a)
  })
  // the corn: in the gaps between the rounds, and a heap in the middle
  const corn = [
    ...[0, 1, 2, 3].flatMap((k) => [-0.16, 0.02, 0.18].map((d, j) => [(k / 4) * Math.PI * 2 + 0.5 + Math.PI / 4 + d, 0.075 + 0.014 * (j % 2)] as const)),
    ...[0, 1, 2, 3, 4].map((k) => [(k / 5) * Math.PI * 2, 0.017] as const),
  ].map(([a, r], k) =>
    ellipsoid(0.0085, 0.007, 0.0075, 7, 4)
      .place([Math.cos(a) * r, TOP + 0.004, Math.sin(a) * r], [0, k, 0])
      .fill(mix(rgb(0xffd21f), rgb(0xffe567), (k % 3) / 2), 0),
  )
  const leaves = [0, 1, 2, 3]
    .map((k) => 0.285 + (k / 4) * Math.PI * 2)
    .map((a, k) => around(leaflet(0.042, 0.027, 0, 6).fill(k % 2 ? LEAF_LIGHT : LEAF, 0), -0.3, a, [Math.sin(a) * 0.026, TOP - 0.003, Math.cos(a) * 0.026]))
  return grounded({ pizza: { shape: base, material: { roughness: 0.65 } }, top: { shape: merge(...rounds, ...corn, ...leaves), material: { roughness: 0.45 } } })
}

/** From high up: a pizza is its face. */
export const view: PictureView = { el: 52 }
