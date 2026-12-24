import { BufferAttribute, BufferGeometry } from 'three'
import { blade, blob, fbm3, lathe, merge, random, rgb, Shape, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { BRIDGE, BROOK, FALL, JETTY, PLAZA, POND, POOL, ROCK, SIGNPOST, STREET, VIEWPOINT, WAYS, onWay, type Spot } from '../data/stroll'
import { box, cuboid } from './boxes'
import { mix, type Structure } from './structures'

// The street west of the farm and the brook's park across it (src/data/stroll.ts lays them out; src/farm/Stroll.tsx
// draws them). Lean on purpose: all of it stands where the farm's own views look out, so the street is one short piece
// drawn many times, the paths one flat mesh, the stones, flowers and reeds small models in crowds (far ones as lighter
// copies), and none of it casts into the sun's map (it lies outside the sun's box: soft shadows instead).
//
//   streetPiece   eight metres of street: asphalt, a dashed middle line, a kerb and a paved sidewalk either side
//   strollGround  the paths, the square and the viewpoint (gravel, swept of snow), the zebra crossing and the stop lines
//   fallsRock     the waterfall's rock: a few great boulders leaning together, a lip the water falls from
//   bankRock      a boulder of the banks (two of them)
//   deckModel     the footbridge (posts and rails either side) and the jetty (one rail at its end): planks
//   wildflower    a clump of meadow flowers: a tuft of leaves, five heads whose petals take the crowd's colour
//   reedModel     a clump of reeds with two cat's-tails;  lilyPad  a pad, with or without its flower
//   signpost      a post with two fingers
//   waterGeometry the pool, the brook, the pond and the fall as one mesh for the water's own material

const ASPHALT = rgb(0x4a4d51)
const LINE = rgb(0xe9e8e2)
const PAVING = rgb(0xb7b1a4)
const KERB = rgb(0xc9c5ba)
const GRAVEL = rgb(0xc7b48c)
const GRAVEL_DARK = rgb(0xa8946c)
const GRAVEL_EDGE = rgb(0x7d6a48)
const STONE = rgb(0x8d8a86)
const STONE_DARK = rgb(0x4e4d4f)
const MOSS = rgb(0x5d7a3c)
const WOOD = rgb(0x8c6a45)
const WOOD_DARK = rgb(0x5e4630)
const LEAF = rgb(0x4f8436)
const LEAF_LIGHT = rgb(0x86b04e)
const REED = rgb(0x7d8a3e)
const CATTAIL = rgb(0x5a3d26)
const PAD = rgb(0x3f7a3a)

// ───────────────────────────── the street ─────────────────────────────

/** Eight metres of the street, in the world's x, its middle at z = 0: put it every `STREET.piece` metres. Flat enough
 *  to walk over anywhere (the kerbs are a few centimetres). The roadway is swept; the sidewalks are paved (the
 *  material's stone courses: slabs 0.6 m deep) and take the snow. */
export function streetPiece(): Structure<'road' | 'walk'> {
  const half = STREET.piece / 2
  const road: Shape[] = [cuboid(box(STREET.road.x0, STREET.road.x1, -0.01, 0.012, -half, half), { color: ASPHALT })]
  // the middle line: two dashes a piece
  const mid = (STREET.road.x0 + STREET.road.x1) / 2
  for (const z of [-3, 1]) road.push(cuboid(box(mid - 0.06, mid + 0.06, 0, 0.016, z, z + 2), { color: LINE }))
  const walk: Shape[] = []
  for (const side of [STREET.west, STREET.east]) {
    const kerbAtX1 = side === STREET.west
    const k = kerbAtX1 ? side.x1 : side.x0
    // the kerb, towards the roadway, a shade paler than the paving and smooth
    walk.push(cuboid(box(k - 0.09, k + 0.09, -0.01, 0.055, -half, half), (n) => ({ color: n[1] > 0 ? KERB : mix(KERB, [0, 0, 0], 0.2), surface: 0 })))
    walk.push(cuboid(box(side.x0, side.x1, -0.01, 0.03, -half, half), { color: PAVING, surface: 1 }))
  }
  return {
    road: { shape: merge(...road), material: { roughness: 0.95, detail: { scale: 60, bump: 0.0012, shade: 0.06 } }, castShadow: false },
    walk: { shape: merge(...walk), material: { roughness: 0.95, surface: { kind: 'stone', size: 1.8, tone: 0.35, bump: 0.5 }, detail: { scale: 40, bump: 0.002, shade: 0.08 } }, castShadow: false },
  }
}

// ───────────────────────────── the paths ─────────────────────────────

/** The gravel's colour at a point of the ground: by the place alone, so two paths lying over each other where they
 *  meet are the same colour there. Darker along the paths' edges (trodden earth), where the gravel thins out. */
const gravelAt = (x: number, z: number): V3 => {
  const base = mix(GRAVEL, GRAVEL_DARK, 0.75 * fbm3(x * 0.9, 0, z * 0.9, 17))
  return onWay(x, z, -0.1) ? base : mix(base, GRAVEL_EDGE, 0.6)
}

/** A flat piece facing up at height `y`, closed by a skirt down to the ground all round: `rim` are its outline's
 *  points in order (seen from above, the way the kit's ground faces up), already vertices of `s`; one closed piece
 *  standing on the ground. */
function skirt(s: Shape, rim: number[], colour: (x: number, z: number) => V3) {
  const foot = rim.map((v) => s.vertex(s.p[v * 3], 0, s.p[v * 3 + 2], colour(s.p[v * 3], s.p[v * 3 + 2])))
  const n = rim.length
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    s.tri(rim[k], foot[k], rim[j])
    s.tri(rim[j], foot[k], foot[j])
  }
}

/** Where the points across a path stand, from its left edge to its right (shares of its half-width): an edge band
 *  either side of the middle. */
const ACROSS = [-1, -0.8, 0.8, 1]

/** A flat ribbon along a line of points, `width` wide, at height `y`, facing up; `colour` paints it by place. Each
 *  bend is filled with a round patch. */
function ribbon(points: readonly Spot[], width: number, y: number, colour: (x: number, z: number) => V3, step = 2.2): Shape {
  const h = width / 2
  const out: Shape[] = []
  for (let k = 0; k + 1 < points.length; k++) {
    const a = points[k]
    const b = points[k + 1]
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    const nx = (b.z - a.z) / len
    const nz = -(b.x - a.x) / len
    const n = Math.max(1, Math.round(len / step))
    const s = new Shape()
    // rows[i][c]: the vertex i steps along, at ACROSS[c]
    const rows: number[][] = []
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n
      const z = a.z + ((b.z - a.z) * i) / n
      rows.push(ACROSS.map((c) => s.vertex(x + nx * h * c, y, z + nz * h * c, colour(x + nx * h * c, z + nz * h * c))))
    }
    const last = ACROSS.length - 1
    for (let i = 0; i < n; i++)
      for (let c = 0; c < last; c++) {
        // (the left edge is at −1: a quad between two rows and two places across, facing up)
        s.tri(rows[i][c], rows[i + 1][c], rows[i][c + 1])
        s.tri(rows[i + 1][c], rows[i + 1][c + 1], rows[i][c + 1])
      }
    // its outline: up the left edge, across the far end, back down the right edge, across the near end
    const rim = [...rows.map((r) => r[0]), ...rows[n].slice(1, last), ...rows.map((r) => r[last]).reverse(), ...rows[0].slice(1, last).reverse()]
    skirt(s, rim, colour)
    out.push(s)
    if (k > 0) out.push(disc(a.x, a.z, h, y, colour, 10))
  }
  return merge(...out)
}

/** A flat round patch facing up: its middle, a ring inside its edge, its rim. */
function disc(x: number, z: number, radius: number, y: number, colour: (x: number, z: number) => V3, seg = 16): Shape {
  const s = new Shape()
  const mid = s.vertex(x, y, z, colour(x, z))
  const ring = (r: number) => {
    const out: number[] = []
    for (let k = 0; k < seg; k++) {
      const a = -(k / seg) * Math.PI * 2
      out.push(s.vertex(x + Math.cos(a) * r, y, z + Math.sin(a) * r, colour(x + Math.cos(a) * r, z + Math.sin(a) * r)))
    }
    return out
  }
  const inner = ring(radius * 0.86)
  const rim = ring(radius)
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg
    s.tri(mid, inner[k], inner[j])
    s.tri(inner[k], rim[k], inner[j])
    s.tri(inner[j], rim[k], rim[j])
  }
  skirt(s, rim, colour)
  return s
}

/** The paths, the square and the viewpoint; the zebra crossing over the street and a stop line either side of it. In
 *  world metres. */
export function strollGround(): Structure<'gravel' | 'marks'> {
  const y = 0.012
  const gravel = merge(...WAYS.map((w) => ribbon(w.points, w.width, y, gravelAt)), disc(PLAZA.x, PLAZA.z, PLAZA.r, y, gravelAt, 20), disc(VIEWPOINT.x, VIEWPOINT.z, VIEWPOINT.r, y, gravelAt, 14))
  const marks: Shape[] = []
  const c = STREET.crossing
  for (let x = STREET.road.x0 + 0.3; x < STREET.road.x1 - 0.3; x += 0.9) marks.push(cuboid(box(x, x + 0.45, 0, 0.017, c.z0, c.z1), { color: LINE }))
  const mid = (STREET.road.x0 + STREET.road.x1) / 2
  marks.push(cuboid(box(mid, STREET.road.x1 - 0.1, 0, 0.017, c.z0 - 1.2, c.z0 - 0.95), { color: LINE }))
  marks.push(cuboid(box(STREET.road.x0 + 0.1, mid, 0, 0.017, c.z1 + 0.95, c.z1 + 1.2), { color: LINE }))
  return {
    gravel: { shape: gravel, material: { roughness: 1, detail: { scale: 34, bump: 0.02, shade: 0.22 } }, castShadow: false },
    marks: { shape: merge(...marks), material: { roughness: 0.95, detail: { scale: 60, bump: 0.0012, shade: 0.06 } }, castShadow: false },
  }
}

// ───────────────────────────── stone ─────────────────────────────

/** Stone that takes the snow (the kit's surface, its pattern off: a boulder has no courses). */
export const ROCK_MATERIAL = { roughness: 0.95, surface: { kind: 'stone' as const, size: 0.6 }, detail: { scale: 9, bump: 0.05, shade: 0.25 } }

/** A shape with every triangle on vertices of its own: its faces are flat, their edges sharp (stone broken, not
 *  worn round). It stays one closed piece: the corners still meet. */
export function faceted(s: Shape): Shape {
  const out = new Shape()
  for (let k = 0; k < s.i.length; k += 3) {
    const base = out.count
    for (let j = 0; j < 3; j++) {
      const v = s.i[k + j]
      out.p.push(s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2])
      out.c.push(s.c[v * 3], s.c[v * 3 + 1], s.c[v * 3 + 2])
      out.c2.push(s.c2[v * 3], s.c2[v * 3 + 1], s.c2[v * 3 + 2])
      out.m.push(s.m[v])
      out.t.push(s.t[v])
      out.s.push(s.s[v])
    }
    out.tri(base, base + 1, base + 2)
  }
  return out
}

/** A boulder: a lumpy ball of these half-sizes standing at `at`, flat underneath, grey with moss where it faces the
 *  sky. `square` (0…1): how much of a block it is rather than a ball (a ledge, a buttress). */
export function boulder(size: V3, at: V3, seed: number, detail = 2, moss = 0.5, square = 0.3): Shape {
  const power = 1 - square * 0.6
  const blocky = (c: number) => Math.sign(c) * Math.abs(c) ** power
  // (the kit's blob takes what is added to its radius: 0.8 to 1.2 of it)
  const s = blob(1, detail, (x, y, z) => -0.2 + 0.4 * fbm3(x * 2.1, y * 2.1, z * 2.1, seed))
    // (turned before it is sized: its lumps differ from the next boulder's, its sizes stay along x, y and z)
    .place([0, 0, 0], [0, seed * 1.3, 0])
    .warp((x, y, z) => {
      // (each part of the way it points raised to a power under 1: a ball swells towards the block round it)
      const len = Math.hypot(x, y, z) || 1
      return [blocky(x / len) * len, blocky(y / len) * len, blocky(z / len) * len]
    })
    .place([0, 0, 0], [0, 0, 0], size)
    // flat underneath: what is under its middle is pressed up to its foot
    .warp((x, y, z) => [x, y < 0 ? y * 0.002 : y, z])
    .place([at[0], at[1], at[2]])
  return s
    .paint((x, y, z) => {
      const tone = fbm3(x * 1.7, y * 1.7, z * 1.7, seed + 3)
      const base = mix(STONE, STONE_DARK, 0.15 + 0.7 * tone)
      const top = smoothstep(0.45, 0.95, (y - at[1]) / size[1]) * moss * smoothstep(0.35, 0.7, fbm3(x * 2.3, y, z * 2.3, seed + 9))
      return mix(base, MOSS, top)
    }, 0)
    .surface(0)
}

/** Where the rock's face stands back for the fall, and how high the ledge the water runs over is. */
const GORGE = { face: FALL.z - 0.14, ledge: FALL.height - 0.07, back: FALL.z - 0.85 }

/** The waterfall's rock, in world metres: great boulders leaning together, a gorge cut into its south face (+z) where
 *  the water comes over a ledge and falls clear of the stone, buttresses either side of it and a few stones at its
 *  foot. Broken stone: flat faces. */
export function fallsRock(): Structure<'rock'> {
  const R = ROCK
  const at = (x: number, y: number, z: number): V3 => [R.x + x, y, R.z + z]
  const rocks = merge(
    boulder([1.75, R.height * 0.9, 1.15], at(0.15, 0, -0.45), 3, 3, 0.7, 0.35),
    boulder([1.35, 2.3, 1.1], at(-1.7, 0, -0.25), 5, 2, 0.6, 0.4),
    boulder([1.3, 2.65, 1.05], at(1.7, 0, -0.35), 7, 2, 0.6, 0.4),
    boulder([1.9, 1.7, 0.8], at(0.2, 0, -1.0), 11, 2, 0.5),
    // the block the water runs over, and the buttresses either side of the fall
    boulder([1.15, FALL.height * 1.35, 0.85], at(FALL.x - R.x, 0, 0.6), 13, 3, 0.15, 0.8),
    boulder([0.7, 1.9, 0.75], at(-1.45, 0, 1.0), 17, 2, 0.4, 0.5),
    boulder([0.75, 2.2, 0.7], at(1.5, 0, 0.95), 19, 2, 0.4, 0.5),
    // at its foot
    boulder([0.55, 0.5, 0.45], at(-2.6, 0, 0.9), 23, 1, 0.5),
    boulder([0.5, 0.42, 0.5], at(2.65, 0, 0.75), 29, 1, 0.5),
  )
  // the gorge: across the fall's width nothing stands in front of the face, nor over the ledge before it; its sides
  // slope back out to the buttresses
  const inGorge = (x: number) => 1 - smoothstep(FALL.width / 2 + 0.08, FALL.width / 2 + 0.5, Math.abs(x - FALL.x))
  rocks
    .warp((x, y, z) => {
      const k = inGorge(x)
      if (k <= 0) return [x, y, z]
      const ledge = GORGE.ledge - 0.05 * fbm3(x * 3, 0, z * 3, 71)
      const ny = z > GORGE.back && y > ledge ? y + (ledge - y) * k * smoothstep(GORGE.back, GORGE.back + 0.3, z) : y
      const face = GORGE.face - 0.1 * fbm3(x * 3, y * 2, 0, 73)
      return [x, ny, z > face ? z + (face - z) * k : z]
    })
    // wet where the water runs: darker in the gorge
    .blend(mix(STONE_DARK, [0, 0, 0], 0.35), (x, _y, z) => 0.55 * inGorge(x) * smoothstep(GORGE.back, GORGE.face - 0.1, z))
  return { rock: { shape: faceted(rocks), material: ROCK_MATERIAL, castShadow: false } }
}

/** A boulder of the banks (about three quarters of a metre across at scale 1; two kinds). */
export function bankRock(kind: 0 | 1): Structure<'rock'> {
  const size: V3 = kind === 0 ? [0.42, 0.27, 0.33] : [0.33, 0.36, 0.38]
  return { rock: { shape: faceted(boulder(size, [0, 0, 0], 41 + kind * 6, 1, 0.45, 0.4)), material: ROCK_MATERIAL, castShadow: false } }
}

// ───────────────────────────── the decks ─────────────────────────────

const plank = (x: number, y: number, z: number): V3 => mix(WOOD, WOOD_DARK, 0.15 + 0.5 * fbm3(x * 0.7, y * 3, z * 9, 5))

/** A plank deck over `r` (in world metres), its planks across its length (along z), on beams; `rails`: a post-and-rail
 *  along each long side, or across its west end only (the jetty's). */
function deck(r: { x0: number; x1: number; z0: number; z1: number }, rails: 'sides' | 'end'): Shape {
  const top = 0.09
  const parts: Shape[] = []
  // the planks: 0.28 m boards with a gap between
  for (let x = r.x0; x < r.x1 - 1e-6; x += 0.3)
    parts.push(cuboid(box(x + 0.01, Math.min(r.x1, x + 0.29), top - 0.035, top, r.z0, r.z1), (n) => ({ color: mix(WOOD, [0, 0, 0], n[1] > 0 ? 0 : 0.25), surface: 1 })))
  // the beams under them, down into the bank and the water
  for (const z of [r.z0 + 0.12, r.z1 - 0.12]) parts.push(cuboid(box(r.x0, r.x1, -0.02, top - 0.035, z - 0.06, z + 0.06), { color: WOOD_DARK }))
  const post = (x: number, z: number) => cuboid(box(x - 0.045, x + 0.045, -0.02, 0.98, z - 0.045, z + 0.045), { color: WOOD_DARK })
  const rail = (a: V3, b: V3) => tube([a, b], 0.03, { seg: 6, caps: [true, true] }).fill(WOOD, 0)
  if (rails === 'sides') {
    for (const z of [r.z0 + 0.05, r.z1 - 0.05]) {
      const n = 4
      for (let k = 0; k < n; k++) parts.push(post(r.x0 + 0.1 + ((r.x1 - r.x0 - 0.2) * k) / (n - 1), z))
      for (const y of [0.52, 0.93]) parts.push(rail([r.x0 + 0.1, y, z], [r.x1 - 0.1, y, z]))
    }
  } else {
    const x = r.x0 + 0.06
    for (const z of [r.z0 + 0.06, (r.z0 + r.z1) / 2, r.z1 - 0.06]) parts.push(post(x, z))
    for (const y of [0.52, 0.93]) parts.push(rail([x, y, r.z0 + 0.06], [x, y, r.z1 - 0.06]))
  }
  // the planks' own tones, board by board
  return merge(...parts).paint((x, y, z) => (y <= top + 1e-3 && y > top - 0.04 ? plank(x, y, z) : null))
}

/** The footbridge and the jetty, in world metres: one shape of planks. */
export function deckModel(): Structure<'wood'> {
  return { wood: { shape: merge(deck(BRIDGE, 'sides'), deck(JETTY, 'end')), material: { roughness: 0.85, surface: { kind: 'boards', size: 0.6, tone: 0.5 } }, castShadow: false } }
}

/** The decks and the signpost as one shape of wood (one draw). */
export function strollWood(): Structure<'wood'> {
  const decks = deckModel().wood
  return { wood: { ...decks, shape: merge(decks.shape, signpost().wood.shape) } }
}

/** The signpost on the square: a post, a cap, two fingers pointing the ways (west to the waterfall, south to the pond). */
export function signpost(): Structure<'wood'> {
  const post = tube(
    [
      [0, -0.02, 0],
      [0, 2.15, 0],
    ],
    [0.055, 0.045],
    { seg: 8, caps: [true, true] },
  ).fill(WOOD_DARK, 0)
  const finger = (y: number, turn: number, tone: V3) => {
    // a board with a pointed end, along +x
    const s = new Shape()
    const pts: [number, number][] = [
      [0.02, -0.075],
      [0.62, -0.075],
      [0.76, 0],
      [0.62, 0.075],
      [0.02, 0.075],
    ]
    for (const z of [-0.016, 0.016]) for (const [x, dy] of pts) s.vertex(x, dy, z, tone, 0)
    const n = pts.length
    for (let k = 1; k + 1 < n; k++) {
      s.tri(0, k + 1, k)
      s.tri(n, n + k, n + k + 1)
    }
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      s.tri(k, j, n + k)
      s.tri(j, n + j, n + k)
    }
    return s.place([0, y, 0], [0, turn, 0])
  }
  const shape = merge(post, finger(1.95, Math.PI, mix(WOOD, [1, 1, 1], 0.25)), finger(1.72, -Math.PI / 2, mix(WOOD, [1, 1, 1], 0.12))).place([SIGNPOST.x, 0, SIGNPOST.z])
  return { wood: { shape: shape.surface(0), material: { roughness: 0.85, surface: { kind: 'boards', size: 0.6, tone: 0.5 } }, castShadow: false } }
}

// ───────────────────────────── what grows ─────────────────────────────

/** A clump of meadow flowers, about 0.45 m across: a tuft of leaves and five heads on their stalks. The petals are
 *  white, to take the crowd's colour (a drift's reds, blues, yellows); each eye stays yellow. */
export function wildflower(): Structure<'leaves' | 'petals'> {
  const r = random(307)
  const leaves: Shape[] = []
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + r() * 0.6
    const len = 0.2 + r() * 0.12
    leaves.push(
      blade({ length: len, width: 0.07, bend: -0.5, fold: 0.3, segL: 2, segW: 1 })
        .paint((_x, _y, z) => mix(LEAF, LEAF_LIGHT, smoothstep(0, len, z) * 0.8), 0)
        // (tilted up from the ground first, then turned round the clump)
        .place([0, 0, 0.03], [-0.95 + r() * 0.3, 0, 0])
        .place([0, 0, 0], [0, a, 0]),
    )
  }
  const heads: Shape[] = []
  const stalks: Shape[] = []
  const spots: [number, number, number][] = [
    [0.02, 0, 0.42],
    [0.14, 0.06, 0.3],
    [-0.12, 0.09, 0.35],
    [-0.03, -0.14, 0.27],
  ]
  for (const [x, z, h] of spots) {
    const size = 0.055 + r() * 0.015
    stalks.push(
      tube(
        [
          [x * 0.25, 0, z * 0.25],
          [x, h, z],
        ],
        0.007,
        { seg: 3, steps: 1 },
      ).fill(LEAF, 0),
    )
    // the head: a shallow cup of petals round a yellow eye, tipped a little outwards
    const YOLK = rgb(0xf2c230)
    const head = spin(
      [
        [0, 0],
        [size, 0.014],
        [size * 0.42, 0.022],
        [0, 0.04],
      ],
      5,
      { paint: (ring) => (ring < 2 ? [1, 1, 1] : YOLK) },
    )
    // (only the petals take the crowd's colour: the eye's ring and its tip keep theirs)
    for (let v = 1 + 5; v < head.count; v++) head.t[v] = 0
    heads.push(head.place([x, h - 0.006, z], [z * 1.6, 0, -x * 1.6]))
  }
  return {
    leaves: { shape: merge(...leaves, ...stalks), material: { roughness: 0.9, doubleSided: true, leaf: true, foliage: true }, castShadow: false },
    petals: { shape: merge(...heads), material: { roughness: 0.6 }, castShadow: false },
  }
}

/** A clump of reeds in the shallows: seven long blades and two cat's-tails on their stalks. */
export function reedModel(): Structure<'reeds'> {
  const r = random(911)
  const parts: Shape[] = []
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + r()
    const len = 0.7 + r() * 0.5
    parts.push(
      blade({ length: len, width: 0.045, bend: -0.25 - r() * 0.3, fold: 0.5, segL: 2, segW: 1, outline: (u) => 1 - u * 0.9 })
        .paint((_x, _y, z) => mix(REED, LEAF_LIGHT, smoothstep(0, len, z) * 0.6), 0)
        .place([0, 0, 0.05], [-1.35 + r() * 0.2, 0, 0])
        .place([0, 0, 0], [0, a, 0]),
    )
  }
  for (const [x, z, h] of [
    [0.04, 0.02, 1.25],
    [-0.05, -0.03, 1.05],
  ]) {
    parts.push(
      tube(
        [
          [x, 0, z],
          [x * 1.4, h, z * 1.4],
        ],
        0.008,
        { seg: 3, steps: 1 },
      ).fill(REED, 0),
    )
    parts.push(
      tube(
        [
          [x * 1.4, h - 0.02, z * 1.4],
          [x * 1.45, h + 0.16, z * 1.45],
        ],
        0.024,
        { seg: 4, steps: 1, caps: [true, true] },
      ).fill(CATTAIL, 0),
    )
  }
  return { reeds: { shape: merge(...parts), material: { roughness: 0.9, doubleSided: true, leaf: true }, castShadow: false } }
}

/** A lily pad lying on the water (a round leaf with a notch), and its flower: white petals round a yellow heart. */
export function lilyPad(flower: boolean): Structure<'pad'> {
  const s = new Shape()
  const seg = 10
  const c = s.vertex(0, 0, 0, mix(PAD, LEAF_LIGHT, 0.3), 0)
  const ring: number[] = []
  // (the notch: the round stops a slice short)
  for (let k = 0; k <= seg; k++) {
    const a = 0.35 + (k / seg) * (Math.PI * 2 - 0.7)
    ring.push(s.vertex(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, PAD, 0))
  }
  for (let k = 0; k < seg; k++) s.tri(c, ring[k + 1], ring[k])
  const parts = [s]
  if (flower) {
    const petals = lathe(
      [
        [0, 0],
        [0.075, 0.03],
        [0.05, 0.075],
      ],
      { seg: 7, steps: 1, shape: (a) => 0.8 + 0.2 * Math.cos(a * 7) },
    ).fill(rgb(0xf6f1ec), 0)
    const heart = lathe(
      [
        [0.03, 0.02],
        [0.02, 0.06],
        [0, 0.07],
      ],
      { seg: 6, steps: 1 },
    ).fill(rgb(0xf0c040), 0)
    parts.push(merge(petals, heart).place([0.03, 0, -0.02]))
  }
  return { pad: { shape: merge(...parts), material: { roughness: 0.6, doubleSided: true }, castShadow: false } }
}

// ───────────────────────────── the water ─────────────────────────────

/** What a point of the water's mesh is, for its material (the third number of its `flow`): the wet stones of the
 *  shore, still water (the pool, the pond), running water (the brook), falling water, and the foam under the fall. Still
 *  water says how near its bank it is as well: up to STILL_BANK more, there. */
export const WATER = { shore: 0, still: 1, brook: 2, fall: 3, foam: 4 } as const
export const STILL_BANK = 0.4

const DEEP = rgb(0x2f6f86)
const SHALLOW = rgb(0x5fa3ad)
const SHORE = rgb(0x6f6654)
const WHITE = rgb(0xf2f7f8)

/** A smooth line through points (Catmull-Rom), a point every `step` metres or so, each with its half-width. */
function smoothLine(points: readonly (Spot & { half: number })[], step: number): (Spot & { half: number; along: number })[] {
  const out: (Spot & { half: number; along: number })[] = []
  const at = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))]
  let along = 0
  for (let k = 0; k + 1 < points.length; k++) {
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)]
    const n = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.z - p1.z) / step))
    for (let i = k === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
      const p = { x: cr(p0.x, p1.x, p2.x, p3.x), z: cr(p0.z, p1.z, p2.z, p3.z), half: p1.half + (p2.half - p1.half) * t, along: 0 }
      const last = out[out.length - 1]
      if (last) along += Math.hypot(p.x - last.x, p.z - last.z)
      p.along = along
      out.push(p)
    }
  }
  return out
}

/** The water as one mesh, in world metres: the shore's wet stones under everything, the pond, the brook, the pool, the
 *  falling sheet and its foam. Each vertex carries `flow`: how far along its water it is (metres), how far across
 *  (−1…1; for still water its place on the ground instead), and what it is (`WATER`). */
export function waterGeometry(): BufferGeometry {
  const p: number[] = []
  const c: number[] = []
  const f: number[] = []
  const idx: number[] = []
  const vertex = (x: number, y: number, z: number, colour: V3, u: number, v: number, kind: number) => {
    p.push(x, y, z)
    c.push(colour[0], colour[1], colour[2])
    f.push(u, v, kind)
    return p.length / 3 - 1
  }
  /** a round (or oval) sheet in rings from its middle out: `rings` as [share of the radius, colour] */
  const round = (x: number, z: number, rx: number, rz: number, y: number, rings: [number, V3][], kind: number, seg: number, from = 0, to = Math.PI * 2) => {
    const bank = kind === WATER.still ? STILL_BANK : 0
    const mid = vertex(x, y, z, rings[0][1], x, z, kind)
    let inner: number[] = []
    rings.forEach(([share, colour], k) => {
      if (k === 0) return
      const ring: number[] = []
      for (let i = 0; i <= seg; i++) {
        const a = from + ((to - from) * i) / seg
        const px = x + Math.cos(a) * rx * share
        const pz = z + Math.sin(a) * rz * share
        ring.push(vertex(px, y, pz, colour, px, pz, kind + bank * share))
      }
      for (let i = 0; i < seg; i++) {
        if (k === 1) idx.push(mid, ring[i + 1], ring[i])
        else idx.push(inner[i], inner[i + 1], ring[i], ring[i], inner[i + 1], ring[i + 1])
      }
      inner = ring
    })
  }
  /** a ribbon along a line, in strips across: `across` as [share of the half-width, colour] from one bank to the other */
  const strip = (line: (Spot & { half: number; along: number })[], y: number, across: [number, V3][], kind: number, wider = 0) => {
    let last: number[] | null = null
    line.forEach((q, k) => {
      const a = line[Math.max(0, k - 1)]
      const b = line[Math.min(line.length - 1, k + 1)]
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
      const nx = (b.z - a.z) / len
      const nz = -(b.x - a.x) / len
      const row = across.map(([v, colour]) => vertex(q.x + nx * v * (q.half + wider), y, q.z + nz * v * (q.half + wider), colour, q.along, v, kind))
      if (last) for (let i = 0; i + 1 < row.length; i++) idx.push(last[i], row[i], last[i + 1], last[i + 1], row[i], row[i + 1])
      last = row
    })
  }
  const brook = smoothLine(BROOK, 0.6)
  // the shore: wet stones a little wider than the water, under it
  const shore: [number, V3][] = [
    [0, SHORE],
    [1, SHORE],
  ]
  round(POOL.x, POOL.z, POOL.r + 0.3, POOL.r + 0.3, 0.014, shore, WATER.shore, 18)
  round(POND.x, POND.z, POND.rx + 0.35, POND.rz + 0.35, 0.014, shore, WATER.shore, 28)
  strip(
    brook,
    0.014,
    [
      [-1, SHORE],
      [1, SHORE],
    ],
    WATER.shore,
    0.28,
  )
  // the pond and the pool: deep in the middle, pale in the shallows
  const still: [number, V3][] = [
    [0, DEEP],
    [0.6, DEEP],
    [1, SHALLOW],
  ]
  round(POND.x, POND.z, POND.rx, POND.rz, 0.03, still, WATER.still, 28)
  round(POOL.x, POOL.z, POOL.r, POOL.r, 0.042, still, WATER.still, 18)
  strip(
    brook,
    0.036,
    [
      [-1, SHALLOW],
      [-0.45, mix(DEEP, SHALLOW, 0.35)],
      [0.45, mix(DEEP, SHALLOW, 0.35)],
      [1, SHALLOW],
    ],
    WATER.brook,
  )
  // the fall: over the lip and down, a sheet as wide as the fall
  const drop: [number, number][] = [
    [FALL.z - 0.75, FALL.height + 0.05],
    [FALL.z - 0.2, FALL.height + 0.03],
    [FALL.z - 0.02, FALL.height - 0.08],
    [FALL.z + 0.07, FALL.height - 0.6],
    [FALL.z + 0.12, FALL.height * 0.45],
    [FALL.z + 0.15, 0.05],
  ]
  let lastRow: number[] | null = null
  let run = 0
  drop.forEach(([z, y], k) => {
    if (k > 0) run += Math.hypot(z - drop[k - 1][0], y - drop[k - 1][1])
    const row = [-1, -0.4, 0.4, 1].map((v) => vertex(FALL.x + (v * FALL.width) / 2, y, z, mix(SHALLOW, WHITE, k < 2 ? 0.1 : 0.45), run, v, WATER.fall))
    if (lastRow) for (let i = 0; i + 1 < row.length; i++) idx.push(lastRow[i], row[i], lastRow[i + 1], row[i], row[i + 1], lastRow[i + 1])
    lastRow = row
  })
  // the foam where it lands
  round(
    FALL.x,
    FALL.z + 0.35,
    FALL.width * 0.75,
    0.7,
    0.05,
    [
      [0, WHITE],
      [0.6, WHITE],
      [1, SHALLOW],
    ],
    WATER.foam,
    14,
  )
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3))
  g.setAttribute('flow', new BufferAttribute(new Float32Array(f), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}
