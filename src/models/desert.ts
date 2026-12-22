import { blob, fbm3, lathe, merge, noise3, random, rgb, Shape, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { box, cuboid } from './boxes'
import { mix, type Structure } from './structures'
import { CROWN_MATERIAL, WOOD_MATERIAL } from './trees'
import { feather, grassBlade, houseShell, tone, type Hole } from './wildsKit'

// What stands in the desert (src/wilds/worlds.ts: each kind's footprint; the camel is ./camel.ts). Seen on a phone from 2
// to 60 m, so each is its outline and its colour first, as light as a crowd of them asks:
//
//   dune        a ridge of blown sand along x, its gentle side to −z, its steep one to +z, its foot run out into the ground
//   acacia      a flat umbrella of leaves in three plates on a forked trunk
//   datePalm    a bent trunk in the stumps of its old fronds, a head of feathered fronds, clusters of dates
//   tuft, jar   a clump of dry grass; a clay water jar
//   nomadTent   a low black and brown tent, open to +z, on its poles and ropes, a rug and cushions in it
//   mudHouse    mud brick: a flat house with its ladder, a domed one, one with an upper room; its door to +z

const SAND = rgb(0xdfba84)
const SAND_LIGHT = rgb(0xe9c994)
const SAND_DARK = rgb(0xcfa26a)

/** A smooth ridge of sand: `large` about 9.6 × 4 m and 1.7 m high, `small` 4.4 × 2.2 and 0.8. Its rim lies a little
 *  under the ground, in the ground's own colour. */
export function dune(size: 'large' | 'small'): Structure<'sand'> {
  const large = size === 'large'
  const [hx, hz, high] = large ? [4.8, 2.05, 1.7] : [2.2, 1.12, 0.8]
  const cols = large ? 14 : 11
  // across: from the windward foot (−1) up to the crest, over it, and down the steep side
  const across = large ? [-1, -0.7, -0.35, -0.05, 0.14, 0.2, 0.34, 0.5, 0.72, 1] : [-1, -0.6, -0.2, 0.14, 0.2, 0.42, 0.68, 1]
  const crest = 0.17
  const s = new Shape()
  const height = (u: number, v: number) => {
    const along = Math.pow(Math.max(0, 1 - u * u), 1.25) * (1 + 0.14 * Math.sin(u * 3.1 + 0.6))
    // (either side a hollow slope that runs out into the ground, up to one edge between them: the lee side the steeper)
    const side = v < crest ? ((v + 1) / (crest + 1)) ** 1.55 : ((1 - v) / (1 - crest)) ** 1.7
    return high * along * side
  }
  const point = (u: number, v: number): V3 => {
    const wide = Math.sqrt(Math.max(0, 1 - u * u)) ** 0.8
    // the ridge winds a little, its two ends drawn on ahead of its middle as the wind leaves them
    const wind = hz * (0.1 * Math.sin(u * 2.6) + 0.22 * u * u - 0.1) * (1 - v * v)
    const y = Math.abs(v) >= 1 ? -0.03 : height(u, v)
    return [u * hx, y, v * hz * wide + wind]
  }
  const colour = (p: V3, v: number): V3 => {
    const k = fbm3(p[0] * 0.5, p[1], p[2] * 0.5, large ? 5 : 8)
    const lee = smoothstep(crest - 0.02, crest + 0.3, v) * (1 - smoothstep(0.8, 1, v))
    const lit = smoothstep(0.35, 0.95, p[1] / high) * (1 - lee)
    return mix(mix(mix(SAND, SAND_LIGHT, 0.25 * k + 0.75 * lit), SAND_DARK, 0.55 * lee), SAND, 1 - smoothstep(0, 0.12 * high, p[1]))
  }
  const add = (u: number, v: number) => {
    const p = point(u, v)
    return s.vertex(...p, colour(p, v), 0)
  }
  const from = s.vertex(-hx, -0.03, hz * 0.12, SAND, 0)
  const rows: number[][] = []
  for (let c = 1; c < cols; c++) {
    // (the columns closer together towards the ends, where the outline turns)
    const u = -Math.cos((c / cols) * Math.PI) * 0.72 + (-1 + (2 * c) / cols) * 0.28
    rows.push(across.map((v) => add(u, v)))
  }
  const to = s.vertex(hx, -0.03, hz * 0.12, SAND, 0)
  const last = across.length - 1
  for (let j = 0; j < last; j++) {
    s.tri(from, rows[0][j + 1], rows[0][j])
    s.tri(to, rows[rows.length - 1][j], rows[rows.length - 1][j + 1])
  }
  for (let c = 0; c + 1 < rows.length; c++)
    for (let j = 0; j < last; j++) {
      s.tri(rows[c][j], rows[c][j + 1], rows[c + 1][j])
      s.tri(rows[c + 1][j], rows[c][j + 1], rows[c + 1][j + 1])
    }
  return { sand: { shape: s, material: { roughness: 1, detail: { scale: 6, bump: 0.018, shade: 0.07 } }, castShadow: false } }
}

const BARK = rgb(0x6b5340)
const BARK_LIGHT = rgb(0x937658)
const ACACIA_DARK = rgb(0x4a5c30)
const ACACIA = rgb(0x73873f)
const ACACIA_LIGHT = rgb(0xb0ba62)

/** An umbrella thorn, about 4.6 m high and as wide: three flat plates of leaves over a trunk that forks low. */
export function acacia(): Structure<'wood' | 'crown'> {
  const plates: [V3, V3, number][] = [
    [[0.1, 4.0, -0.1], [1.75, 0.66, 1.65], 3],
    [[-1.25, 3.55, 0.5], [1.2, 0.46, 1.1], 7],
    [[1.3, 3.45, 0.3], [1.1, 0.44, 1.1], 11],
  ]
  const leaves = plates.map(([at, half, seed]) =>
    blob(1, 2, (x, y, z) => 0.42 * (noise3(x * 2.4 + seed, y * 1.5, z * 2.4, seed) - 0.5))
      // (a flat plate: thin at its rim, its underside flatter than its top)
      .warp((x, y, z) => [x, y < 0 ? y * 0.45 : y, z])
      .place(at, [0, seed, 0], half)
      .paint((x, y, z) => {
        const up = smoothstep(at[1] - half[1] * 0.35, at[1] + half[1] * 0.85, y)
        const c = mix(ACACIA_DARK, ACACIA, smoothstep(0, 0.45, up))
        return mix(c, ACACIA_LIGHT, smoothstep(0.45, 1, up) * (0.35 + 0.8 * noise3(x * 2.6, y, z * 2.6, 21)))
      }, 0)
      // (clumps a shade deeper, crisp: leaves, not one smooth lid)
      .pattern((x, y, z) => 0.12 + 0.6 * noise3(x * 2.1, y * 2.1, z * 2.1, seed) + 0.4 * (1 - smoothstep(at[1] - half[1] * 0.3, at[1] + half[1] * 0.4, y)), ACACIA),
  )
  const limb = (from: V3, bend: V3, to: V3, r: number) => tube([from, bend, to], [r, r * 0.75, r * 0.5], { seg: 5, steps: 1 })
  const wood = merge(
    tube([[0, -0.03, 0], [0.04, 0.35, 0.02], [0.12, 1.25, 0.05]], [0.27, 0.17, 0.15], { seg: 7, steps: 1, round: [0, 0.08] }).warp((x, y, z) => [x, y < 0.1 ? -0.02 : y, z]), // prettier-ignore
    limb([0.1, 1.05, 0.04], [0.55, 2.2, 0.15], [1.2, 3.45, 0.35], 0.12),
    limb([0.1, 1.15, 0.05], [-0.35, 2.3, 0.2], [-1.15, 3.55, 0.45], 0.12),
    limb([0.12, 1.15, 0.05], [0.15, 2.6, -0.2], [0.2, 3.95, -0.05], 0.1),
  ).paint((x, y, z) => mix(BARK, BARK_LIGHT, 0.2 + 0.6 * noise3(x * 6, y * 2, z * 6, 31)), 0)
  return {
    wood: { shape: wood, material: WOOD_MATERIAL },
    crown: { shape: merge(...leaves), material: CROWN_MATERIAL, soft: { centre: [0, 3.0, 0], radii: [2.6, 1.7, 2.4], k: 0.45 } },
  }
}

const PALM_BARK = rgb(0x8a6b4a)
const PALM_BARK_DARK = rgb(0x5f4631)
const PALM = rgb(0x5f7f3a)
const PALM_DARK = rgb(0x3f5a2c)
const PALM_LIGHT = rgb(0x9db458)
const DATES = rgb(0xb5642a)

/** Where a palm's head is over its foot, for a trunk this tall that bends this much. */
const palmHead = (tall: number, bend: number): V3 => [bend, tall, 0]

/** A palm's trunk: swollen at its foot, a bend in it, thicker again under the head; the material's shingles are the
 *  stumps of its old fronds. */
export function palmTrunk(tall: number, r: number, bend: number, seg = 8): Shape {
  const at = (t: number): V3 => [bend * t * t, tall * t, 0]
  return tube([[0, -0.03, 0], [0, 0.18, 0], at(0.35), at(0.7), at(0.96), at(1)], [r * 1.55, r * 1.15, r * 0.9, r * 0.84, r * 1.12, r * 0.9], { seg, steps: 1, round: [0, r * 0.6] }) // prettier-ignore
    .paint((x, y, z) => mix(PALM_BARK, PALM_BARK_DARK, 0.15 + 0.4 * noise3(x * 3, y * 1.7, z * 3, 17) + 0.35 * smoothstep(tall * 0.8, tall, y)), 0)
}

/** A palm's head of fronds round `at`: `rows` of [how many, how they set out, how much they droop, how long]. */
export function palmFronds(at: V3, rows: readonly (readonly [number, number, number, number])[], pairs: number, width: number, seed: number): Shape {
  const r = random(seed)
  const out: Shape[] = []
  rows.forEach(([n, rise, droop, length], row) => {
    for (let k = 0; k < n; k++) {
      const a = ((k + row * 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.35
      const len = length * (0.9 + r() * 0.2)
      const f = feather({
        length: len,
        width,
        pairs,
        rise: rise + (r() - 0.5) * 0.2,
        droop: droop + (r() - 0.5) * 0.3,
        slant: 0.75,
        hang: 0.3,
        bare: 0.12,
        foot: mix(PALM_DARK, PALM, row === 0 ? 0.6 : 0.2),
        tip: mix(PALM, PALM_LIGHT, row === 0 ? 0.9 : 0.45),
      })
      out.push(f.place(at, [0, a, 0]))
    }
  })
  return merge(...out)
}

/** A date palm, about 5.6 m to the top of its head: 13 fronds, three clusters of dates hanging under them. */
export function datePalm(): Structure<'wood' | 'fronds'> {
  const tall = 4.6
  const bend = 0.5
  const head = palmHead(tall, bend)
  const dates = [0.5, 2.6, 4.6].map((a) => {
    const out: V3 = [head[0] + Math.sin(a) * 0.3, head[1] - 0.42, head[2] + Math.cos(a) * 0.3]
    return merge(
      blob(1, 1, (x, y, z) => 0.3 * (noise3(x * 4, y * 4, z * 4, 9) - 0.5))
        .place(out, [0, a, 0], [0.15, 0.27, 0.15])
        .paint((_x, y) => mix(DATES, rgb(0x6f3518), smoothstep(out[1] + 0.1, out[1] - 0.25, y)), 0),
    )
  })
  return {
    wood: { shape: merge(palmTrunk(tall, 0.2, bend), merge(...dates).surface(0)), material: { roughness: 0.95, surface: { kind: 'shingle', size: 0.95, tone: 0.5, bump: 1.4 } } },
    fronds: { shape: palmFronds([head[0], head[1] + 0.06, head[2]], [[5, 1.15, 1.7, 2.1], [8, 0.62, 1.75, 2.35]], 15, 0.5, 71), material: { roughness: 0.85, doubleSided: true, leaf: true } }, // prettier-ignore
  }
}

/** A clump of dry grass, knee high. */
export function tuft(): Structure<'grass'> {
  const r = random(83)
  const foot = rgb(0x9c7f45)
  const tip = rgb(0xe3cd86)
  const blades = Array.from({ length: 19 }, (_, k) => {
    const a = k * 2.4
    const out = 0.03 + 0.1 * Math.sqrt(k / 19)
    return grassBlade([Math.sin(a) * out, 0, Math.cos(a) * out], a, 0.5 - 0.28 * (k / 19) + r() * 0.1, 0.05 + 0.24 * (k / 19), 0.042, foot, mix(tip, foot, r() * 0.35))
  })
  // (lit as one clump, from above, whichever way each blade faces)
  return { grass: { shape: merge(...blades), material: { roughness: 0.9, doubleSided: true, leaf: true }, castShadow: false, soft: { centre: [0, -0.35, 0], radii: [0.5, 0.6, 0.5], k: 0.85 } } }
}

const CLAY = rgb(0xb9683f)
const CLAY_LIGHT = rgb(0xd48f60)
const CLAY_DARK = rgb(0x7d4128)

/** A clay jar about the vertical axis, `tall` high: a round belly, a neck and a lip, dark in its mouth. `band` paints a
 *  stripe round its shoulder. */
export function clayJar(tall: number, seg: number, base: V3 = CLAY, band?: V3): Shape {
  const k = tall / 0.62
  const s = spin(
    [
      [0.11 * k, -0.005],
      [0.215 * k, 0.15 * k],
      [0.245 * k, 0.31 * k],
      [0.17 * k, 0.46 * k],
      [0.095 * k, 0.53 * k],
      [0.135 * k, 0.62 * k],
      [0.085 * k, 0.6 * k],
      [0, 0.52 * k],
    ],
    seg,
  ).paint((x, y, z) => mix(mix(base, CLAY_LIGHT, 0.5 * noise3(x * 6, y * 6, z * 6, 3)), tone(base, 0.62), 1 - smoothstep(0, 0.16 * k, y)), 0)
  // (the mouth's inside: its last ring and its bottom)
  s.paint((_x, _y, _z, v) => (v >= 6 * seg ? tone(base, 0.28) : null))
  // (the stripe: the shoulder's ring, half way to the rings under and over it)
  if (band) {
    s.pattern(() => 0, band)
    for (let v = 3 * seg; v < 4 * seg; v++) s.m[v] = 1
  }
  return s
}

/** A clay water jar, 0.62 m, a dark stripe round its shoulder. */
export function jar(): Structure<'clay'> {
  return { clay: { shape: clayJar(0.62, 9, CLAY, CLAY_DARK), material: { roughness: 0.85, detail: { scale: 22, bump: 0.008, shade: 0.12 } } } }
}

// ───────────────────────────── the nomads' tent ─────────────────────────────

const GOAT = rgb(0x2f2723)
const GOAT_BROWN = rgb(0x6d4a31)
const CREAM = rgb(0xd9c7a0)
const POLE = rgb(0x7a5a3c)
const ROPE = rgb(0xc9ae7c)
const RUG = rgb(0xa8392f)

/** A pole or a rope between two points, `seg` round. */
const stick = (a: V3, b: V3, r: number, color: V3, seg = 5, caps: [boolean, boolean] = [false, true]) => tube([a, b], r, { seg, steps: 1, caps }).fill(color, 0)

/** The nomads' tent, 4.4 m along x and 2.6 deep, 2 m at its ridge: one cloth striped along it, high on its poles at the
 *  front, low behind, its sides down to the sand; the ropes that hold it, a red rug and cushions inside. */
export function nomadTent(): Structure<'tent'> {
  const [hx, hz] = [2.0, 1.25]
  const cloth = new Shape()
  // the roof: over three poles in front and three along the ridge, sagging between them
  const poles = [-1.45, 0, 1.45]
  const peak = (x: number) => Math.max(...poles.map((p) => Math.exp(-Math.abs(x - p) * 1.5)))
  const xs = [-2, -1.45, -1.05, -0.45, 0, 0.45, 1.05, 1.45, 2]
  const zs = [1.25, 0.95, 0.6, 0.25, -0.15, -0.55, -0.9, -1.25]
  const roof = (x: number, z: number) => {
    const across = z > 0.1 ? 1.62 + (1.98 - 1.62) * smoothstep(1.35, 0.1, z) : 0.75 + (1.98 - 0.75) * (1 - ((0.1 - z) / 1.35) ** 1.15)
    const end = smoothstep(2.35, 1.35, Math.abs(x))
    return across * (0.78 + 0.22 * end) + (peak(x) - 0.62) * 0.3 * end
  }
  const stripes = [0, 1, 0, 0, 1, 1, 0, 1]
  const at = (x: number, y: number, z: number, stripe: number, dark = 1) => {
    const v = cloth.vertex(x, y, z, tone(GOAT, dark), 0)
    cloth.m[v] = stripe
    for (let j = 0; j < 3; j++) cloth.c2[v * 3 + j] = GOAT_BROWN[j] * dark
    return v
  }
  const sheet = (rows: number[][]) => {
    for (let i = 0; i + 1 < rows.length; i++)
      for (let c = 0; c + 1 < rows[i].length; c++) {
        cloth.tri(rows[i][c], rows[i][c + 1], rows[i + 1][c])
        cloth.tri(rows[i + 1][c], rows[i][c + 1], rows[i + 1][c + 1])
      }
  }
  // the hem hanging in front, then the roof back to its low edge, then the back wall down to the sand
  const hem = xs.map((x, k) => at(x, roof(x, hz) - (k % 2 ? 0.14 : 0.24), hz + 0.05, 1))
  const rows = zs.map((z, k) => xs.map((x) => at(x, roof(x, z), z, stripes[k])))
  const back = xs.map((x) => at((x / hx) * (hx + 0.2), 0, -hz - 0.22, 0, 0.8))
  sheet([hem, ...rows, back])
  // the two ends: from the roof's edge out and down to the sand
  for (const side of [-1, 1]) {
    const c = side < 0 ? 0 : xs.length - 1
    const top = zs.map((z, k) => at(side * hx, cloth.p[rows[k][c] * 3 + 1], z, stripes[k]))
    const foot = zs.map((z, k) => at(side * (hx + 0.2), 0, k === zs.length - 1 ? -hz - 0.22 : z * 1.04, stripes[k], 0.85))
    sheet(side < 0 ? [top, foot] : [foot, top])
  }
  const things: Shape[] = []
  for (const x of poles) {
    things.push(stick([x, 0, hz - 0.03], [x, roof(x, hz - 0.03) + 0.1, hz - 0.03], 0.035, POLE, 5))
    if (x) things.push(stick([x, 0, 0.1], [x, roof(x, 0.1) - 0.01, 0.1], 0.035, POLE, 4))
  }
  // the ropes: out from the poles' tops to their pegs in the sand
  for (const [x, z, dx, dz] of [
    [-1.45, 1.25, -0.25, 0.95],
    [0, 1.25, 0, 1.0],
    [1.45, 1.25, 0.25, 0.95],
    [-2, 0.25, -0.55, 0],
    [2, 0.25, 0.55, 0],
    [-1.45, -1.2, -0.2, -0.65],
    [1.45, -1.2, 0.2, -0.65],
  ]) {
    things.push(stick([x, roof(x, z) - 0.03, z], [x + dx, -0.01, z + dz], 0.014, ROPE, 3, [false, false]))
  }
  things.push(
    cuboid(box(-1.3, 1.3, 0, 0.03, -0.75, 1.0), { color: RUG }),
    cuboid(box(-1.12, 1.12, 0, 0.036, -0.6, 0.85), { color: CREAM }),
    cuboid(box(-1.0, 1.0, 0, 0.042, -0.48, 0.73), { color: tone(RUG, 0.85) }),
  )
  for (const [x, z, c] of [[-0.75, -0.45, rgb(0xd08a2e)], [0.05, -0.55, rgb(0x2f6f7a)], [0.8, -0.4, rgb(0xd08a2e)]] as [number, number, V3][]) things.push(blob(1, 1).place([x, 0.17, z], [0.35, 0.3, 0], [0.27, 0.15, 0.2]).fill(c, 0)) // prettier-ignore
  return { tent: { shape: merge(cloth, ...things), material: { roughness: 0.95, doubleSided: true, detail: { scale: 26, bump: 0.006, shade: 0.14 } } } }
}

// ───────────────────────────── the mud-brick houses ─────────────────────────────

const MUD = rgb(0xc99f6e)
const MUD_LIGHT = rgb(0xdbb685)
const MUD_DARK = rgb(0x9a7248)
const DOOR = rgb(0x8a5f3a)
const DOOR_BLUE = rgb(0x4d8791)
const BEAM = rgb(0x6a4c33)
const DARK = rgb(0x231a14)

export type MudKind = 'flat' | 'dome' | 'two'
export const MUD_KINDS: readonly MudKind[] = ['flat', 'dome', 'two']

/** A shape's colours as mud laid by hand: patches lighter and darker, damp and dark at the foot. Only what is painted
 *  MUD: the holes' sides and backs keep their own. */
function mud(s: Shape, seed: number): Shape {
  return s.paint((x, y, z, k) => {
    if (s.c[k * 3] !== MUD[0] || s.c[k * 3 + 2] !== MUD[2]) return null
    const c = mix(mix(MUD, MUD_LIGHT, fbm3(x * 0.8, y * 0.9, z * 0.8, seed)), MUD_DARK, 0.3 * smoothstep(0.55, 0.8, noise3(x * 1.3, y * 1.6, z * 1.3, seed + 4)))
    return mix(c, MUD_DARK, 0.55 * (1 - smoothstep(0, 0.7, y)))
  }, 0)
}

const doorHole = (x: number, half: number, high: number): Hole => ({ x0: x - half, x1: x + half, y0: 0, y1: high, deep: 0.3, side: tone(MUD_DARK, 0.85), back: DARK })
const windowHole = (x: number, y: number, half = 0.24, high = 0.44): Hole => ({ x0: x - half, x1: x + half, y0: y, y1: y + high, deep: 0.2, side: tone(MUD_DARK, 0.7), back: DARK })

/** A door of three planks and a bar across it, standing in its hole at height y0, its face `back` from the wall's. */
function plankDoor(x: number, half: number, y0: number, high: number, z: number, color: V3): Shape {
  const w = (half * 2) / 3
  return merge(
    ...[0, 1, 2].map((k) => cuboid(box(x - half + k * w, x - half + (k + 1) * w, y0, y0 + high, z - 0.06, z + (k === 1 ? 0.012 : 0)), { color: tone(color, [0.92, 1.08, 0.84][k]) })),
    cuboid(box(x - half + 0.04, x + half - 0.04, y0 + high * 0.62, y0 + high * 0.7, z - 0.02, z + 0.035), { color: tone(color, 0.6) }),
  )
}

/** Roof beams sticking out of a wall along x at height y: out of the front (z > 0) or the back. */
const beams = (xs: number[], y: number, z: number, out: number): Shape[] => xs.map((x) => stick([x, y, z - Math.sign(z) * 0.12], [x, y - 0.015, z + Math.sign(z) * out], 0.065, BEAM, 5))

/** A mud-brick house, its door to +z: `flat` 4.6 × 3.2 m with a ladder to its roof; `dome` 4 × 4 under a dome; `two`
 *  6.6 × 3.6 with an upper room on its right side. One part. */
export function mudHouse(kind: MudKind): Structure<'house'> {
  const out: Shape[] = []
  const add = (s: Shape) => out.push(s.surface(0))
  /** the walls: thinner upward, a parapet round a flat roof */
  const walls = (hx: number, hz: number, y0: number, y1: number, holes: Hole[], rail = 0.3): Shape =>
    houseShell({ hx, hz, round: 0.34, levels: [[y0, 0], [y0 + 0.55, 0.03], [y1 + rail, 0.13], [y1 + rail, 0.36], [y1, 0.38]], holes, roof: true, color: MUD }) // prettier-ignore
  if (kind === 'flat') {
    out.push(mud(walls(2.3, 1.6, 0, 2.55, [doorHole(-0.35, 0.5, 2.0), windowHole(-1.45, 1.25), windowHole(1.25, 1.25)]), 3))
    add(plankDoor(-0.35, 0.5, 0, 1.96, 1.34, DOOR))
    add(cuboid(box(-1.02, 0.32, 1.98, 2.13, 1.3, 1.6), { color: BEAM }))
    for (const b of [...beams([-1.7, -0.95, -0.2, 0.55, 1.3], 2.42, 1.5, 0.28), ...beams([-1.4, -0.47, 0.47, 1.4], 2.42, -1.5, 0.25)]) add(b)
    // the ladder against the front
    const rail = (x: number) => stick([x, 0, 2.05], [x + 0.03, 3.1, 1.46], 0.03, POLE, 4, [true, true])
    add(merge(rail(1.72), rail(2.08), ...[0.35, 0.8, 1.25, 1.7, 2.15, 2.6].map((y) => stick([1.68, y, 2.05 - y * 0.19], [2.13, y, 2.05 - y * 0.19], 0.022, POLE, 3, [true, true]))))
  } else if (kind === 'dome') {
    out.push(mud(walls(2, 2, 0, 2.05, [doorHole(0, 0.5, 1.9), windowHole(-1.18, 1.1, 0.2, 0.4), windowHole(1.18, 1.1, 0.2, 0.4)], 0.18), 9))
    const dome = lathe(
      [
        [1.58, 1.98],
        [1.6, 2.3],
        [1.42, 2.82],
        [1.0, 3.28],
        [0.45, 3.52],
        [0, 3.58],
      ],
      { seg: 16, steps: 1 },
    ).fill(MUD, 0)
    out.push(mud(dome, 11))
    // little holes for the light round the dome, a knob on its top, a horn on each corner of the walls
    for (const a of [-0.55, 0.55, 2.6, 3.7]) {
      const s = Math.sin(a)
      const c = Math.cos(a)
      add(
        blob(1, 0)
          .place([s * 1.49, 2.62, c * 1.49], [0, a, 0], [0.13, 0.17, 0.07])
          .fill(DARK, 0),
      )
    }
    out.push(mud(lathe([[0.2, 3.5], [0.13, 3.68], [0.2, 3.8], [0, 4.0]], { seg: 6, steps: 1 }).fill(MUD, 0), 2)) // prettier-ignore
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(mud(lathe([[0, 2.12], [0.2, 2.15], [0.16, 2.42], [0, 2.68]], { seg: 5, steps: 1 }).fill(MUD, 0).place([x * 1.62, 0, z * 1.62]), 5)) // prettier-ignore
    add(plankDoor(0, 0.5, 0, 1.86, 1.74, DOOR_BLUE))
    add(cuboid(box(-0.66, 0.66, 1.88, 2.02, 1.7, 1.99), { color: BEAM }))
  } else {
    out.push(mud(walls(3.3, 1.8, 0, 2.6, [doorHole(-0.8, 0.52, 2.0), windowHole(-2.2, 1.2), windowHole(0.6, 1.2), windowHole(2.1, 1.2)]), 5))
    // the upper room, over the right end, its own door out on to the roof's other half
    const up = houseShell({ hx: 1.45, hz: 1.5, round: 0.3, levels: [[2.55, 0], [5.15, 0.1], [5.15, 0.32], [4.88, 0.34]], holes: [windowHole(-0.55, 3.55, 0.22, 0.55), windowHole(0.45, 3.55, 0.22, 0.55)], roof: true, color: MUD }) // prettier-ignore
    out.push(mud(up, 7).place([1.62, 0, -0.05]))
    add(plankDoor(-0.8, 0.52, 0, 1.96, 1.54, DOOR_BLUE))
    add(cuboid(box(-1.5, -0.1, 1.98, 2.13, 1.5, 1.8), { color: BEAM }))
    for (const b of [...beams([-2.6, -1.5, 0.35, 1.45, 2.55], 2.47, 1.7, 0.28), ...beams([-1.6, 1.6], 2.47, -1.7, 0.25), ...beams([1.0, 2.2], 4.72, 1.36, 0.26)]) add(b)
    // a striped awning over the roof's open half: two poles in front, its back edge on the upper room's height
    const shade = new Shape()
    const [n, x0, x1] = [5, -2.75, 0.2]
    for (let k = 0; k < n; k++) {
      const c = k % 2 ? CREAM : rgb(0xb5533a)
      const [a, b] = [x0 + ((x1 - x0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n]
      shade.add(cuboid(box(a, b, 4.2, 4.24, -1.15, 1.15), { color: c }))
    }
    add(shade)
    for (const [x, z] of [[-2.6, 1.05], [-2.6, -1.05], [0.05, 1.05], [0.05, -1.05]]) add(stick([x, 2.55, z], [x, 4.22, z], 0.035, POLE, 4)) // prettier-ignore
  }
  return { house: { shape: merge(...out), material: { roughness: 0.95, surface: { kind: 'clay', size: 1.6, tone: 0.32, bump: 1.6 } } } }
}
