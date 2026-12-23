import { fbm3, spin, merge, rgb, smoothstep, tube, type Shape, type V3 } from '../../lib/sculpt'
import { around, leaflet } from '../../models/kit/crops'
import { CREAM, grounded, LEAF, LEAF_LIGHT } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

/** How high the soup stands in its bowl, and how wide it is there. */
export const SOUP = { y: 0.071, r: 0.1 } as const

/** A wide bowl of soup (its glaze, the soup's colour by place): rings enough on the soup to draw a swirl of cream; the
 *  mushroom soup's is this bowl too. */
export function soupBowl(glaze: V3, rim: V3, soup: (x: number, z: number) => V3): Shape {
  const wall = spin(
    [
      [0, 0],
      [0.05, 0],
      [0.054, 0.012],
      [0.1, 0.05],
      [0.116, 0.084],
      [0.108, 0.086],
      [0.096, 0.06],
      [0, 0.052],
    ],
    32,
  ).paint((_x, y) => mix(glaze, rim, smoothstep(0.074, 0.082, y)), 0)
  const top = spin(
    [
      [0, SOUP.y - 0.014],
      [SOUP.r + 0.002, SOUP.y - 0.006],
      [SOUP.r * 0.82, SOUP.y],
      [SOUP.r * 0.64, SOUP.y],
      [SOUP.r * 0.46, SOUP.y],
      [SOUP.r * 0.28, SOUP.y],
      [0, SOUP.y],
    ],
    32,
  ).paint((x, _y, z) => soup(x, z), 0)
  return merge(wall, top)
}

/** A line of cream lying on the soup in a spiral, thinning to its end. */
export function creamSwirl(turns: number, from: number, to: number, colour: V3): Shape {
  const n = 22
  const at = Array.from({ length: n + 1 }, (_, k): V3 => {
    const t = k / n
    const a = t * Math.PI * 2 * turns
    const r = from + (to - from) * t
    return [Math.cos(a) * r, SOUP.y + 0.001, Math.sin(a) * r]
  })
  return tube(
    at,
    at.map((_, k) => 0.0065 * (1 - 0.6 * (k / n))),
    { seg: 6, steps: 1, caps: [true, true] },
  ).fill(colour, 0)
}

/** A bowl of tomato soup: red in a white bowl with two ears, a swirl of cream and two leaves of basil on it. */
export const make = (): Structure<'bowl' | 'top'> => {
  const ear = (sx: number) =>
    tube(
      [
        [sx * 0.104, 0.068, -0.026],
        [sx * 0.142, 0.074, -0.018],
        [sx * 0.142, 0.074, 0.018],
        [sx * 0.104, 0.068, 0.026],
      ],
      0.008,
      { seg: 8, steps: 2, caps: [true, true] },
    ).fill(rgb(0xfdfaf2), 0)
  const bowl = soupBowl(rgb(0xf6f1e4), rgb(0xffffff), (x, z) => mix(rgb(0xc9301c), rgb(0xea5230), fbm3(x * 40, 1, z * 40, 81)))
  const basil = [0.5, 2.7].map((a, k) => around(leaflet(0.056, 0.038, 0, 8).fill(k ? LEAF : LEAF_LIGHT, 0), -0.24, a, [0, SOUP.y - 0.004, 0]))
  return grounded({
    bowl: { shape: merge(bowl, ear(-1), ear(1)), material: { roughness: 0.3 } },
    top: { shape: merge(creamSwirl(1.7, 0.03, 0.078, CREAM), ...basil), material: { roughness: 0.5 } },
  })
}

/** From high enough to see into the bowl. */
export const view: PictureView = { el: 42 }
