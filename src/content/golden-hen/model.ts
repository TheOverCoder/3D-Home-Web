import { ellipsoid, lathe, loft, merge, rgb, Shape, smoothstep, type V3 } from '../../lib/sculpt'
import { mix, type Structure } from '../../models/structures'
import { timber } from '../rose-pergola/model'

const GOLD = rgb(0xf6b92c)
const GOLD_LIGHT = rgb(0xffdc6a)
const GOLD_DEEP = rgb(0xc97f12)
const PALE = rgb(0xd9d2c4)
const PALE_DARK = rgb(0xb3aa9b)
const EYE = rgb(0x3a2508)

/** The plinth's top (m): where she sits. */
const TOP = 0.76

/** Her body from her tail over her round back to her neck, sitting on the plinth: rings along her, `k` their size. */
const hen = (k: number, seg: number, steps: number) =>
  loft(
    ([[-0.34, 0.47, 0.05, 0.07], [-0.24, 0.36, 0.14, 0.17], [-0.05, 0.25, 0.235, 0.255], [0.12, 0.27, 0.215, 0.24], [0.21, 0.42, 0.13, 0.14], [0.235, 0.58, 0.078, 0.08]] as const).map(([z, y, rx, ry]) => ({ c: [0, TOP + y, z] as V3, rx: rx * k, ry: ry * k })), // prettier-ignore
    { seg, steps, caps: [true, true] },
  )

/** A flat outline (counter-clockwise from the front) given a thickness, from z = 0 (its back open, sunk in the stone) to `deep`. */
function cut(outline: [number, number][], deep: number): Shape {
  const s = new Shape()
  const front = outline.map(([x, y]) => s.vertex(x, y, deep))
  const middle = s.vertex(0, 0, deep)
  const edge = outline.map(([x, y]) => [s.vertex(x, y, deep), s.vertex(x, y, 0)])
  outline.forEach((_, i) => {
    const j = (i + 1) % outline.length
    s.tri(middle, front[i], front[j])
    s.tri(edge[i][0], edge[i][1], edge[j][1])
    s.tri(edge[i][0], edge[j][1], edge[j][0])
  })
  return s
}

/** A golden hen sitting on a stone plinth (1.6 m in all), facing +z, an egg at her breast, a star on the stone. */
export function make(): Structure<'stone' | 'gold'> {
  const stone = merge(timber([0, 0.05, 0], [0.47, 0.055, 0.47]), timber([0, 0.14, 0], [0.4, 0.05, 0.4]), timber([0, 0.42, 0], [0.32, 0.25, 0.32]), timber([0, 0.71, 0], [0.4, 0.05, 0.4]))
    .paint((_x, y) => mix(PALE_DARK, PALE, smoothstep(0, 0.25, y)), 0)
    .shade((_x, y) => (y > 0.65 && y < 0.68 ? 0.8 : 1))
  // (only the stone casts: a plain hen of a few triangles, hidden inside the golden one, makes her shadow with it)
  const shade = merge(hen(0.88, 5, 1), ellipsoid(0.075, 0.075, 0.08, 4, 3).place([0, TOP + 0.65, 0.25])).fill(GOLD_DEEP, 0)

  const parts: Shape[] = [
    hen(1, 8, 2),
    ellipsoid(0.092, 0.092, 0.1, 7, 5).place([0, TOP + 0.655, 0.25]),
    // her beak
    lathe([[0.036, 0], [0, 0.09]], { seg: 5, steps: 1, caps: [true, false] }).place([0, TOP + 0.645, 0.335], [Math.PI / 2 + 0.15, 0, 0]), // prettier-ignore
    // the egg
    ellipsoid(0.075, 0.075, 0.095, 6, 4).place([0.16, TOP + 0.06, 0.31], [0, 0.9, 0]),
  ]
  for (const s of [-1, 1]) {
    // a wing folded along her side
    parts.push(ellipsoid(0.05, 0.12, 0.2, 6, 4).place([s * 0.205, TOP + 0.31, -0.03], [0.35, -s * 0.12, 0]))
    // her tail: a short fan, two feathers a side round the middle one
    for (const k of [1, 2]) parts.push(ellipsoid(0.03, 0.05, 0.14, 4, 3).place([s * 0.045 * k, TOP + 0.53 - 0.035 * k, -0.37], [0.95 - 0.16 * k, s * 0.2 * k, 0]))
  }
  // her wattles, and the tail's middle feather
  for (const s of [-1, 1]) parts.push(ellipsoid(0.02, 0.042, 0.022, 4, 3).place([s * 0.026, TOP + 0.565, 0.33]))
  parts.push(ellipsoid(0.032, 0.055, 0.155, 4, 3).place([0, TOP + 0.56, -0.37], [1.0, 0, 0]))
  const gold = merge(...parts).paint(
    (x, y, z) => mix(mix(GOLD_DEEP, GOLD, smoothstep(TOP - 0.02, TOP + 0.26, y)), GOLD_LIGHT, 0.55 * smoothstep(TOP + 0.4, TOP + 0.75, y + 0.2 * z - 0.1 * Math.abs(x))),
    0,
  )
  // her comb, a deeper gold, and her eyes
  const comb = merge(...([[0.755, 0.29, 0.038], [0.77, 0.235, 0.046], [0.745, 0.18, 0.036]] as const).map(([y, z, r]) => ellipsoid(r * 0.6, r * 1.2, r, 4, 3).place([0, TOP + y, z]))).fill(GOLD_DEEP, 0) // prettier-ignore
  const eyes = merge(...[-1, 1].map((s) => ellipsoid(0.014, 0.017, 0.017, 4, 2).place([s * 0.08, TOP + 0.675, 0.29]))).fill(EYE, 0)
  // the star on the plinth's face
  const star = cut(
    Array.from({ length: 10 }, (_, k): [number, number] => {
      const [a, r] = [Math.PI / 2 + (k / 10) * Math.PI * 2, k % 2 ? 0.075 : 0.17]
      return [Math.cos(a) * r, Math.sin(a) * r]
    }),
    0.035,
  )
    .place([0, 0.42, 0.31])
    .fill(GOLD, 0)
  // (she is modelled a little small: drawn up from where she sits)
  const size = 1.14
  const grow = (s: Shape) => s.place([0, TOP * (1 - size), 0], [0, 0, 0], size)
  return {
    stone: { shape: merge(stone, grow(shade)), material: { roughness: 0.9 } },
    gold: { shape: merge(grow(merge(gold, comb, eyes)), star), material: { roughness: 0.28, metalness: 0.4 }, castShadow: false },
  }
}
