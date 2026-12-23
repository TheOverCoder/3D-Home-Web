import { ellipsoid, fbm3, spin, merge, noise3, rgb, smoothstep, type Shape, type V3 } from '../../lib/sculpt'
import { around, leaflet } from '../../models/kit/crops'
import { grounded, LEAF, LEAF_LIGHT } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** Where a pizza's top lies: what is put on it stands here. */
export const TOP = 0.021
/** The colour of its sauce, showing at the crust. */
export const SAUCE = rgb(0xcf3a20)

/** A pizza: its crust blown up round the edge and browned in spots, `top` its face by place (in rings enough to paint
 *  it). The other pizzas' too. */
export const pizza = (top: (x: number, z: number, r: number) => V3): Shape =>
  spin(
    [
      [0, 0],
      [0.118, 0],
      [0.134, 0.01],
      [0.136, 0.022],
      [0.126, 0.032],
      [0.113, 0.028],
      [0.106, TOP - 0.003],
      [0.098, TOP],
      [0.078, TOP + 0.001],
      [0.058, TOP + 0.001],
      [0.038, TOP + 0.001],
      [0.018, TOP + 0.001],
      [0, TOP + 0.001],
    ],
    40,
    { ring: (_i, a) => 1 + 0.012 * Math.sin(a * 5) + 0.01 * Math.sin(a * 9 + 1) },
  ).paint((x, y, z) => {
    const r = Math.hypot(x, z)
    if (r < 0.109 && y > 0.01) return top(x, z, r)
    return mix(mix(rgb(0xc98740), rgb(0xf0c583), smoothstep(0.004, 0.026, y)), rgb(0x7a4218), 0.75 * smoothstep(0.55, 0.75, noise3(x * 55, y * 55, z * 55, 91)))
  }, 0)

/** Melted cheese: gold, browned here and there, the sauce showing at its edge. */
export const melted = (pale: V3, gold: V3) => (x: number, z: number, r: number) =>
  mix(mix(pale, gold, fbm3(x * 50, 4, z * 50, 92)), SAUCE, smoothstep(0.094, 0.105, r + 0.01 * noise3(x * 60, 1, z * 60, 93)))

/** A cheese pizza: gold from edge to edge, pools of white cheese melting on it, three leaves of basil in its middle. */
export const make = (): Structure<'pizza' | 'top'> => {
  const base = pizza(melted(rgb(0xffd257), rgb(0xf0a326)))
  const pools = [0.3, 1.5, 2.8, 4.1, 5.3].map((a, k) =>
    ellipsoid(0.019 + 0.003 * (k % 2), 0.005, 0.016, 12, 4)
      .place([Math.cos(a) * 0.068, TOP + 0.001, Math.sin(a) * 0.068], [0, a, 0])
      .fill(rgb(0xfff6dc), 0),
  )
  const basil = [0.6, 2.7, 4.8].map((a, k) => around(leaflet(0.046, 0.032, -0.004, 8).fill(k % 2 ? LEAF_LIGHT : LEAF, 0), -0.14, a, [0, TOP + 0.004, 0]))
  return grounded({ pizza: { shape: base, material: { roughness: 0.65 } }, top: { shape: merge(...pools, ...basil), material: { roughness: 0.5 } } })
}

/** From high up: a pizza is its face. */
export const view: PictureView = { el: 52 }
