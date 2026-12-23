import { ellipsoid, merge, rgb } from '../../lib/sculpt'
import { grounded, LEAF } from '../../models/kit/goods'
import type { Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { melted, pizza, TOP } from '../cheese_pizza/model'
import { mushroomSlice } from '../mushroom_soup/model'

/** A mushroom pizza: pale melted cheese with big slices of mushroom all round it and one in the middle, flecked with
 *  thyme. */
export const make = (): Structure<'pizza' | 'top'> => {
  const base = pizza(melted(rgb(0xfff2cf), rgb(0xf3d995)))
  const slices = [0, 1, 2, 3, 4].map((k) => {
    const a = (k / 5) * Math.PI * 2 + 0.3
    return mushroomSlice(Math.cos(a) * 0.062, TOP + 0.003, Math.sin(a) * 0.062, Math.PI / 2 - a + (k % 2 ? 0.5 : -0.4), 1.1)
  })
  const thyme = [0.95, 2.2, 3.5, 4.7, 6.0].map((a, k) =>
    ellipsoid(0.0045, 0.0035, 0.01, 6, 3)
      .place([Math.cos(a) * (0.03 + 0.05 * (k % 2)), TOP + 0.002, Math.sin(a) * (0.03 + 0.05 * (k % 2))], [0, a * 2.3, 0])
      .fill(LEAF, 0),
  )
  return grounded({ pizza: { shape: base, material: { roughness: 0.65 } }, top: { shape: merge(...slices, ...thyme), material: { roughness: 0.65 } } })
}

/** From high up: a pizza is its face. */
export const view: PictureView = { el: 52 }
