import { ellipsoid, lathe, merge, rgb, smoothstep, tube, type Shape, type V3 } from '../../lib/sculpt'
import { around, leaflet } from '../../models/kit/crops'
import { BERRY, BLUEBERRY, grounded, CREAM, LEAF_LIGHT, LEAF } from '../../models/kit/goods'
import { mix } from '../../models/structures'
import type { PictureView } from '../types'

const SPONGE = rgb(0xd9953f)
const SPONGE_DARK = rgb(0xa9652a)
const HONEY = rgb(0xf2a51e)
const WHEAT = rgb(0xf0c04a)

/** The tiers: where each stands, its radius, how tall; the icing's drips round it. */
const TIERS = [
  { y: 0, r: 0.125, h: 0.07, drips: 9 },
  { y: 0.068, r: 0.088, h: 0.066, drips: 7 },
  { y: 0.132, r: 0.053, h: 0.06, drips: 5 },
] as const

/** A tier: a golden sponge with a line of jam through it, and its icing over the top, running down in drips. */
function tier({ y, r, h, drips }: (typeof TIERS)[number]): Shape {
  const seg = drips * 3
  const sponge = lathe(
    [
      [0, 0],
      [r - 0.002, 0.001],
      [r, h * 0.3],
      [r - 0.003, h * 0.38],
      [r, h * 0.46],
      [r, h * 0.8],
    ],
    { seg: Math.round(seg * 0.85), steps: 1 },
  ).paint((_x, v) => (v > h * 0.34 && v < h * 0.42 ? BERRY : mix(SPONGE_DARK, SPONGE, smoothstep(0, h * 0.5, v))), 0)
  const icing = lathe(
    [
      // (its underside starts inside the sponge)
      [r - 0.006, h * 0.72],
      [r + 0.001, h * 0.62],
      [r + 0.006, h * 0.66],
      [r + 0.006, h * 0.94],
      [r - 0.002, h + 0.002],
      [0, h + 0.003],
    ],
    { seg, steps: 1 },
  )
    // the lowest edge down in drips, one every three points round it
    .warp((x, v, z) => {
      const low = smoothstep(h * 0.72, h * 0.66, v) * smoothstep(r * 0.5, r, Math.hypot(x, z))
      const drip = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * drips)
      return [x, v - low * h * (0.32 * drip - 0.08), z]
    })
    .fill(CREAM, 0)
  return merge(sponge, icing).place([0, y, 0])
}

/** A strawberry sitting point up. */
const strawberry = (at: V3, turn: number, size = 1) =>
  lathe(
    [
      [0, -0.006],
      [0.014, 0],
      [0.0165, 0.01],
      [0.009, 0.025],
      [0, 0.031],
    ],
    { seg: 7, steps: 1 },
  )
    .paint((_x, y) => mix(rgb(0xb81428), BERRY, smoothstep(-0.002, 0.014, y)), 0)
    .place(at, [0, turn, 0.12], size)

/** An ear of wheat from its foot, leaning out by `lean`: a stalk, and grains in pairs up it. */
function ear(turn: number, lean: number): Shape {
  const stalk = tube(
    [
      [0, -0.012, 0],
      [0, 0.05, 0],
    ],
    0.0028,
    { seg: 4, steps: 1, caps: [true, true] },
  )
  const grains = Array.from({ length: 7 }, (_, k) =>
    ellipsoid(0.0066, 0.0125, 0.0066, 4, 3).place([k === 6 ? 0 : (k % 2 ? 1 : -1) * 0.0062, 0.026 + Math.floor(k / 2) * 0.0125 + (k % 2) * 0.004, 0], [0, 0, k === 6 ? 0 : (k % 2 ? -1 : 1) * 0.35]),
  )
  return merge(stalk, ...grains)
    .paint((_x, y) => mix(HONEY, WHEAT, smoothstep(0.01, 0.06, y)), 0)
    .place([0, 0, 0], [0, 0, lean])
    .place([0, 0, 0], [0, turn, 0])
}

/** The harvest cake: three tiers, berries and leaves round each ledge, a sheaf of golden wheat for its crown. */
export const make = () => {
  const fruit: Shape[] = []
  TIERS.slice(0, 2).forEach((t, k) => {
    const [n, r, y] = [k ? 6 : 8, (t.r + TIERS[k + 1].r) / 2 + 0.002, t.y + t.h + 0.004]
    for (let i = 0; i < n; i++) {
      const a = ((i + k * 0.5) / n) * Math.PI * 2
      const at: V3 = [Math.cos(a) * r, y, Math.sin(a) * r]
      if (i % 2 === k) fruit.push(strawberry(at, a, k ? 0.88 : 1))
      else fruit.push(ellipsoid(0.0115, 0.0115, 0.0115, 6, 4).place([at[0], y + 0.006, at[2]]).fill(BLUEBERRY, 0)) // prettier-ignore
      if (i % 2) fruit.push(around(leaflet(0.026, 0.015, -0.004, 4).fill(i % 4 === 1 ? LEAF : LEAF_LIGHT, 0), 0.05, Math.PI / 2 - a, [at[0] * 0.98, y + 0.001, at[2] * 0.98]))
    }
  })
  const top = TIERS[2].y + TIERS[2].h
  const crown = merge(ear(0, 0), ...[0, 1, 2].map((k) => ear(0.5 + (k / 3) * Math.PI * 2, -0.5))).place([0, top, 0])
  const foot = [0, 1, 2].map((k) => strawberry([Math.cos(k * 2.1 + 1.2) * 0.026, top + 0.003, Math.sin(k * 2.1 + 1.2) * 0.026], k, 0.9))
  return grounded({
    cake: { shape: merge(...TIERS.map(tier)), material: { roughness: 0.55 } },
    fruit: { shape: merge(...fruit, ...foot, crown), material: { roughness: 0.35 } },
  })
}

export const view: PictureView = { el: 20 }
