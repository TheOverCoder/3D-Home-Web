import { blade, blob, ellipsoid, fbm3, lathe, loft, merge, rgb, smoothstep, squircle, tube, type Shape, type V3 } from '../../lib/sculpt'
import { mix, type Structure, type StructurePart } from '../structures'
import { around, leaflet } from './crops'

// What the goods' models share (src/models/goods.ts and a good's own folder in src/content): the colours of what they are
// made of, the cake, the jar, the bowl, the bottle, the berries on top, and how a model is set down. Metres, the good
// standing on y = 0 round the origin, about 0.25 across.

export const ORANGE = rgb(0xf27d22)
export const ORANGE_DARK = rgb(0xc9561a)
export const LEAF = rgb(0x4f8f3a)
export const LEAF_LIGHT = rgb(0x8cc85a)
export const CALYX = rgb(0x4a8a32)
export const CREAM = rgb(0xfff4dc)
export const ICING = rgb(0xfffaf0)
export const CRUST = rgb(0xdca15b)
export const BERRY = rgb(0xe02a3c)
export const LEMON = rgb(0xffd21f)

export const leafy = { roughness: 0.6, doubleSided: true, leaf: true }

/** A part's shape and its plainer ones: they move together. */
const makes = (p: StructurePart) => [p.shape, ...(p.plain ?? []).map((s) => s.shape)]

/** Sets a structure down: its lowest point on the ground (y = 0). */
export function grounded<K extends string>(s: Structure<K>): Structure<K> {
  const parts = Object.values(s) as StructurePart[]
  let low = Infinity
  for (const p of parts) for (let k = 1; k < p.shape.p.length; k += 3) low = Math.min(low, p.shape.p[k])
  for (const p of parts) for (const m of makes(p)) m.place([0, -low, 0])
  return s
}

/** Turns every part of a structure together (the pose its picture shows), then sets it down. */
export function posed<K extends string>(s: Structure<K>, rot: V3): Structure<K> {
  for (const p of Object.values(s) as StructurePart[]) for (const m of makes(p)) m.place([0, 0, 0], rot)
  return grounded(s)
}

/** A round layer cake: two sponges, cream between, icing over the top running down the sides, and what is on top. */
export function cake(sponge: V3, icing: V3, top: Shape): Structure<'cake' | 'top'> {
  const R = 0.12
  const body = lathe(
    [
      [0, 0],
      [R, 0.002],
      [R, 0.05],
      [R - 0.004, 0.056],
      [R, 0.062],
      [R, 0.11],
      [0.0, 0.112],
    ],
    { seg: 40, steps: 1 },
  ).paint((_x, y) => (y > 0.05 && y < 0.064 ? CREAM : mix(sponge, mix(sponge, rgb(0x5a3a1a), 0.25), smoothstep(0.03, 0.0, y))), 0)
  const drip = (a: number) => 0.024 + 0.02 * Math.max(0, Math.sin(a * 7)) + 0.012 * Math.max(0, Math.sin(a * 13 + 1))
  // the icing: a closed coat over the top, its edge running down the sides in drips, sunk into the sponge below
  const ice = lathe(
    [
      [0.0, 0.122],
      [R + 0.004, 0.12],
      [R + 0.006, 0.108],
      [R + 0.006, 0.09],
      [R - 0.004, 0.09],
      [0.0, 0.104],
    ],
    { seg: 56, steps: 1 },
  )
    .warp((x, y, z) => {
      if (y > 0.1) return [x, y, z]
      const a = Math.atan2(z, x)
      return [x, 0.11 - drip(a), z]
    })
    .fill(icing, 0)
  return { cake: { shape: merge(body, ice), material: { roughness: 0.5 } }, top: { shape: top, material: { roughness: 0.35 } } }
}

export const lemonSlice = (at: V3, turn: number) =>
  lathe(
    [
      [0, -0.007],
      [0.036, -0.007],
      [0.038, 0.0],
      [0.036, 0.007],
      [0, 0.007],
    ],
    { seg: 20, steps: 1 },
  )
    .paint((x, _y, z) => (Math.hypot(x, z) > 0.031 ? LEMON : mix(rgb(0xfdeb8a), rgb(0xfbf7e4), Math.abs(Math.sin(Math.atan2(z, x) * 4)) > 0.92 ? 1 : 0)), 0)
    .place([0, 0, 0], [Math.PI / 2 - 0.5, turn, 0])
    .place(at)

export const berry = (at: V3, turn: number) =>
  merge(
    lathe(
      [
        [0, -0.034],
        [0.02, -0.022],
        [0.027, 0.0],
        [0.022, 0.014],
        [0, 0.019],
      ],
      { seg: 14, steps: 2 },
    ).fill(BERRY, 0),
    around(leaflet(0.026, 0.014, -0.004, 4).fill(CALYX, 0), -0.3, 0, [0, 0.016, 0]),
    around(leaflet(0.022, 0.012, -0.004, 4).fill(CALYX, 0), -0.3, 2.3, [0, 0.016, 0]),
  )
    .place([0, 0, 0], [Math.PI, turn, 0.2])
    .place(at)

export const littleCarrot = (at: V3, turn: number) =>
  merge(
    lathe(
      [
        [0, -0.04],
        [0.011, -0.024],
        [0.015, 0.0],
        [0, 0.005],
      ],
      { seg: 12, steps: 1 },
    ).fill(ORANGE, 0),
    tube(
      [
        [0, 0.002, 0],
        [0, 0.024, 0.005],
      ],
      [0.005, 0],
      { seg: 5, steps: 1, round: [0.004, 0] },
    ).fill(LEAF, 0),
  )
    .place([0, 0, 0], [Math.PI / 2 - 0.2, turn, 0])
    .place(at)

/** A leaf from the origin along +x, tilted up a little (a fruit's own leaf). */
export function fruitLeaf(length: number, width: number, dark: V3, light: V3, teeth = 0): Shape {
  return blade({ length, width, fold: 0.35, bend: 0.35, teeth, toothCount: 7, segL: 8, segW: 2 })
    .paint((x, _y, z) => mix(dark, light, 0.45 * smoothstep(0.004, 0, Math.abs(x)) + 0.4 * (z / length)), 0)
    .place([0, 0, 0], [0, Math.PI / 2, 0])
}

export const CHERRY = rgb(0xb8122c)
export const CHERRY_DARK = rgb(0x6e0a1c)
export const BLUEBERRY = rgb(0x3b4f8f)
export const PASTRY = rgb(0xe3b16a)
export const PASTRY_DARK = rgb(0xb47634)
export const CERAMIC = rgb(0xc8553d)

/** A fruit pie's dish, a rim of crimped crust round its top, `R` its top's radius. */
export function pieDish(R: number, dish: V3): Shape {
  return lathe(
    [
      [0, 0],
      [R - 0.02, 0.002],
      [R + 0.01, 0.045],
      [R + 0.02, 0.05],
      [R - 0.01, 0.042],
      [0, 0.01],
    ],
    { seg: 40, steps: 1 },
  ).fill(dish, 0)
}

/** Cloth folded in a soft stack of three, in squares of `patches`, stitched in `stitch` round each square. */
export function folded(patches: V3[], stitch: V3): Structure<'quilt'> {
  const W = 0.16
  const D = 0.12
  const layer = (y: number, h: number, inset: number) =>
    loft(
      [
        { c: [0, y, -D + inset], rx: W - inset, ry: h },
        { c: [0, y, D - inset], rx: W - inset, ry: h },
      ],
      { seg: 20, steps: 1, up: [0, 1, 0], shape: (a) => squircle(a, 5), caps: [true, true], round: [h * 0.8, h * 0.8] },
    )
  const square = 0.055
  const all = merge(layer(0.022, 0.022, 0), layer(0.064, 0.021, 0.006), layer(0.104, 0.02, 0.012))
    .paint((x, _y, z) => {
      const i = Math.floor((x + 1) / square)
      const j = Math.floor((z + 1) / square)
      return patches[(i + 2 * j) % patches.length]
    }, 0)
    // white stitching along the squares' edges
    .pattern((x, _y, z) => {
      const u = ((x + 1) / square) % 1
      const v = ((z + 1) / square) % 1
      return Math.min(u, 1 - u, v, 1 - v) < 0.06 ? 1 : 0
    }, stitch)
  return grounded({ quilt: { shape: all, material: { roughness: 0.92, detail: { scale: 300, bump: 0.002, shade: 0.12 } } } })
}

/** A jar of jam: one jar, the jam's colour through its glass, a cloth cover (its colour, or a checked one) tied over its
 *  lid, a paper label round its middle. The kettle's every jam is this jar in its own colours. */
export function jamJar(jam: V3, cloth: V3, check: boolean): () => Structure<'jar' | 'cover'> {
  return () => {
    const jar = lathe(
      [
        [0, 0],
        [0.055, 0],
        [0.062, 0.015],
        [0.064, 0.1],
        [0.056, 0.12],
        [0.05, 0.125],
        [0, 0.125],
      ],
      { seg: 24, steps: 2 },
    )
      .paint((_x, y) => mix(jam, mix(jam, rgb(0xffffff), 0.25), smoothstep(0.0, 0.11, y)), 0)
      .pattern((_x, y) => (y > 0.045 && y < 0.085 ? 1 : 0), rgb(0xf5edd8))
    const cover = lathe(
      [
        [0, 0.123],
        [0.056, 0.121],
        [0.066, 0.108],
        [0.068, 0.114],
        [0.06, 0.138],
        [0, 0.143],
      ],
      { seg: 24, steps: 1, shape: (a) => 1 + 0.05 * Math.max(0, Math.sin(a * 6)) },
    )
      .fill(cloth, 0)
      .pattern((x, _y, z) => (check && Math.sin(x * 140) * Math.sin(z * 140) > 0 ? 1 : 0), rgb(0xf4ece0))
    return { jar: { shape: jar, material: { roughness: 0.15 } }, cover: { shape: cover, material: { roughness: 0.9 } } }
  }
}

/** A bowl of salad: a glazed bowl heaped with `heap` (its colour by position), what lies on top of it given. */
export function saladBowl(glaze: V3, heap: (x: number, y: number, z: number) => V3, top: Shape): () => Structure<'bowl' | 'salad'> {
  return () => {
    const bowl = lathe(
      [
        [0, 0],
        [0.05, 0],
        [0.056, 0.008],
        [0.1, 0.05],
        [0.118, 0.078],
        [0.112, 0.082],
        [0.094, 0.056],
        [0, 0.05],
      ],
      { seg: 32, steps: 2 },
    ).paint((_x, y) => mix(glaze, rgb(0xfdfaf2), smoothstep(0.066, 0.08, y)), 0)
    const mound = blob(0.1, 3, (x, y, z) => 0.16 * (fbm3(x * 26, y * 26, z * 26, 61) - 0.45))
      .place([0, 0.062, 0], [0, 0, 0], [1, 0.5, 1])
      .paint(heap, 0)
    return { bowl: { shape: bowl, material: { roughness: 0.3 } }, salad: { shape: merge(mound, top), material: { roughness: 0.7 } } }
  }
}

export const YOLK = rgb(0xf2b632)
export const EGG_WHITE = rgb(0xfbf7ee)

/** Half a boiled egg, cut face up: the white with its yolk. */
export const eggHalf = (at: V3, turn: number) =>
  merge(
    ellipsoid(0.022, 0.012, 0.028, 14, 6).place(at, [0, turn, 0]).fill(EGG_WHITE, 0),
    ellipsoid(0.012, 0.008, 0.012, 12, 5)
      .place([at[0], at[1] + 0.007, at[2]])
      .fill(YOLK, 0),
  )

/** A corked or capped bottle: glass round `fill` (what is in it, up to `full`), a paper label, its stopper. */
export function bottle(profile: [number, number][], fill: V3, full: number, label: [number, number], stopper: V3): () => Structure<'bottle' | 'stopper'> {
  return () => {
    const top = profile[profile.length - 1][1]
    const neck = profile[profile.length - 2][0]
    const glass = lathe(profile, { seg: 24, steps: 2 })
      .paint((_x, y) => (y < full ? mix(mix(fill, rgb(0x3a1a08), 0.18), fill, smoothstep(0, full * 0.7, y)) : rgb(0xdfeee4)), 0)
      .pattern((_x, y) => (y > label[0] && y < label[1] ? 1 : 0), rgb(0xf5edd8))
    const cap = lathe(
      [
        [0, top - 0.004],
        [neck + 0.003, top - 0.004],
        [neck + 0.004, top + 0.012],
        [neck * 0.7, top + 0.02],
        [0, top + 0.02],
      ],
      { seg: 16, steps: 1 },
    ).fill(stopper, 0)
    return { bottle: { shape: glass, material: { roughness: 0.3 } }, stopper: { shape: cap, material: { roughness: 0.7 } } }
  }
}

/** A jar's side as a profile with a ring every few millimetres up its straight wall (what is seen through its glass is
 *  painted on it: enough rings to draw it). */
export const jarWall = (r: number, from: number, to: number, rings: number): [number, number][] => Array.from({ length: rings + 1 }, (_, k): [number, number] => [r, from + ((to - from) * k) / rings])

/** What shows through a jar's glass in `rows` rows of `n` round it, from `from` up `tall` (each row turned half a
 *  piece from the one under it): which piece is at an angle and a height, and how far from its middle (0) to its
 *  cell's edge (1), across and up. */
export function packing(n: number, rows: number, a: number, y: number, from = 0.014, tall = 0.12) {
  const h = ((y - from) / tall) * rows
  const row = Math.max(0, Math.min(rows - 1, Math.floor(h)))
  const turn = (a / (Math.PI * 2)) * n + row * 0.5
  return { piece: row * n + (Math.floor(turn) % n), across: Math.abs((turn % 1) - 0.5) * 2, up: Math.abs(h - row - 0.5) * 2 }
}

/** A preserving jar: glass round its brine (lighter up the jar), what is packed in it drawn through the glass (`packed`:
 *  over 0.5 where a piece shows, at an angle round the jar and a height; its `colour` there), a screwed metal lid. */
export function preserveJar(brine: V3, packed: (a: number, y: number) => number, colour: (a: number, y: number) => V3, lid: V3): () => Structure<'jar' | 'lid'> {
  return () => {
    const round = (x: number, z: number) => Math.atan2(z, x) + Math.PI
    const jar = lathe([[0, 0], [0.058, 0], [0.066, 0.012], ...jarWall(0.068, 0.018, 0.132, 16), [0.058, 0.15], [0.056, 0.164], [0, 0.164]], { seg: 60, steps: 1 })
      .paint((_x, y) => (y > 0.14 ? rgb(0xe6efe6) : mix(brine, rgb(0xffffff), 0.35 * smoothstep(0.0, 0.14, y))), 0)
      .pattern(
        (x, y, z) => (y > 0.136 || y < 0.012 ? 0 : packed(round(x, z), y)),
        (x, y, z) => colour(round(x, z), y),
      )
    const top = lathe(
      [
        [0, 0.16],
        [0.06, 0.16],
        [0.062, 0.164],
        [0.062, 0.18],
        [0.056, 0.186],
        [0, 0.187],
      ],
      { seg: 28, steps: 1, shape: (a) => 1 + 0.012 * Math.cos(a * 28) },
    ).fill(lid, 0)
    return { jar: { shape: jar, material: { roughness: 0.2 } }, lid: { shape: top, material: { roughness: 0.4, metalness: 0.5 } } }
  }
}
