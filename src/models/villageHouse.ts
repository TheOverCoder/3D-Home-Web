import { ellipsoid, merge, noise3, random, rgb, Shape, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { around, box, cuboid, type Paint } from './boxes'
import { mix, type Structure } from './structures'
import { cluster, CROWN_MATERIAL, leaves, WOOD_MATERIAL } from './trees'
import { block, grassBlade, houseShell, tone, type Hole } from './wildsKit'

// The village behind the third gate, in the south's look: what grows round it (an olive, a cypress, lavender), its
// stone cottages with tiled roofs, and what stands between them (the notice board, dry-stone walls). The inside of a
// cottage is ./cottageRoom.ts.

// ───────────────────────────── what grows ─────────────────────────────

const OLIVE = { dark: rgb(0x46603f), mid: rgb(0x728f5c), light: rgb(0xb3c891) }
const OLIVE_BARK = rgb(0x7f7362)
const OLIVE_BARK_DARK = rgb(0x4e453a)

/** An old olive, 3.4 m: a thick trunk twisted and split in two, a low wide crown, silver where the light is. */
export function olive(): Structure<'wood' | 'crown'> {
  const lumps = [
    { c: [0.05, 2.35, 0] as V3, r: 0.78 },
    { c: [1.0, 2.25, 0.3] as V3, r: 0.6 },
    { c: [-1.0, 2.3, -0.2] as V3, r: 0.62 },
    { c: [0.2, 2.1, -0.95] as V3, r: 0.55 },
    { c: [-0.25, 2.2, 0.98] as V3, r: 0.56 },
    { c: [0.4, 2.9, -0.15] as V3, r: 0.5 },
    { c: [-0.5, 2.85, 0.2] as V3, r: 0.46 },
  ]
  const skin = cluster(4, [0, 2.3, 0], [1, 0.8, 1], lumps, 0.03)
  skin.shape.displace((x, y, z) => 0.3 * (noise3(x * 2.6, y * 2.6, z * 2.6, 12) - 0.5))
  const crown = leaves(skin, OLIVE, { under: 1.75, bottom: 1.6, top: 3.3, seed: 6, axis: [0, 0, 0], width: 1.6 })
  // (a trunk of ropes twisted round each other: its ring a lobed one, turning as it goes up)
  const twist = (points: V3[], radii: number[], seg: number, turn: number, caps: [boolean, boolean] = [false, false]) =>
    tube(points, radii, { seg, steps: 1, caps, shape: (a, t) => 1 + 0.2 * Math.cos(a * 3 + t * turn) })
  const wood = merge(
    twist([[0, -0.03, 0], [0.04, 0.3, 0.02], [-0.06, 0.8, 0], [0.02, 1.15, 0.02]], [0.42, 0.27, 0.23, 0.22], 9, 3, [false, true]).warp((x, y, z) => [x, y < 0.15 ? -0.02 : y, z]), // prettier-ignore
    twist([[-0.03, 0.8, 0], [0.32, 1.35, 0.1], [0.6, 2.1, 0.15]], [0.17, 0.13, 0.08], 6, 2), // prettier-ignore
    twist([[-0.02, 0.85, 0], [-0.34, 1.4, -0.08], [-0.6, 2.1, -0.1]], [0.17, 0.13, 0.08], 6, 2), // prettier-ignore
    twist([[0, 1.0, 0], [0.02, 1.6, 0.03], [0.05, 2.1, 0]], [0.14, 0.1, 0.07], 5, 2), // prettier-ignore
  ).paint((x, y, z) => mix(OLIVE_BARK, OLIVE_BARK_DARK, 0.1 + 0.7 * noise3(x * 7, y * 2.5, z * 7, 31)), 0)
  return {
    wood: { shape: wood, material: WOOD_MATERIAL },
    crown: { shape: crown, material: CROWN_MATERIAL, soft: { centre: [0, 2.3, 0], radii: [1.7, 1.2, 1.7], k: 0.4 } },
  }
}

const CYPRESS = rgb(0x35543a)
const CYPRESS_DARK = rgb(0x1f3526)
const CYPRESS_LIGHT = rgb(0x6c8a4f)

/** A cypress, 5.4 m: a dark flame of leaves standing almost on the ground, its folds running up it. */
export function cypress(): Structure<'crown'> {
  const seg = 10
  const profile: [number, number][] = [[0, 0.32], [0.4, 0.42], [0.62, 1.0], [0.67, 1.8], [0.6, 2.8], [0.46, 3.75], [0.26, 4.6], [0.1, 5.15], [0, 5.42]] // prettier-ignore
  const fold = (i: number, a: number) => Math.cos(a * 5 + i * 0.9) // (every other side in and out, winding up)
  const crown = spin(profile, seg, {
    ring: (i, a) => 1 + 0.1 * fold(i, a) + 0.22 * (noise3(Math.cos(a) * 1.7, i * 1.3, Math.sin(a) * 1.7, 8) - 0.5),
    paint: (i, a) => {
      const up = i / (profile.length - 1)
      return mix(mix(CYPRESS_DARK, CYPRESS, smoothstep(-0.9, 0.4, fold(i, a)) * (i < 2 ? 0.3 : 1)), CYPRESS_LIGHT, smoothstep(0.2, 1, fold(i, a)) * (0.35 + 0.4 * up))
    },
  })
  for (let k = 0; k < crown.count; k++) crown.t[k] = 0
  const trunk = tube([[0, -0.03, 0], [0, 0.5, 0]], [0.16, 0.12], { seg: 6, steps: 1 }).fill(OLIVE_BARK_DARK, 0) // prettier-ignore
  return { crown: { shape: merge(crown, trunk), material: CROWN_MATERIAL, soft: { centre: [0, 2.4, 0], radii: [0.9, 3.2, 0.9], k: 0.25 } } }
}

/** A clump of lavender, half a metre high: grey-green leaves under two dozen violet spikes. */
export function lavender(): Structure<'clump'> {
  const r = random(41)
  const out: Shape[] = []
  const stem = rgb(0x7f9470)
  const violet = rgb(0x7d5cc0)
  const pale = rgb(0xab8ce0)
  const n = 24
  for (let k = 0; k < n; k++) {
    const a = k * 2.4
    const d = Math.sqrt(k / n)
    const h = 0.4 + r() * 0.07 - d * 0.13
    const at = (t: number): V3 => [Math.sin(a) * d * (0.03 + 0.27 * t), h * t, Math.cos(a) * d * (0.03 + 0.27 * t)]
    // each a thin stalk (one triangle) and a flat spike on it (a kite), turned its own way: together a violet cloud
    const turn = r() * Math.PI
    const [wx, wz] = [Math.cos(turn), Math.sin(turn)]
    const s = new Shape()
    const [foot, top, tip] = [at(0), at(1), at(1.5)]
    s.tri(s.vertex(...foot, stem, 0), s.vertex(top[0] + wx * 0.007, top[1], top[2] + wz * 0.007, stem, 0), s.vertex(top[0] - wx * 0.007, top[1], top[2] - wz * 0.007, stem, 0))
    const c = mix(violet, pale, r() * 0.8)
    const mid = at(1.14)
    const kite = [
      s.vertex(...at(0.95), tone(c, 0.8), 0),
      s.vertex(mid[0] + wx * 0.024, mid[1], mid[2] + wz * 0.024, c, 0),
      s.vertex(tip[0], tip[1], tip[2], mix(c, pale, 0.6), 0),
      s.vertex(mid[0] - wx * 0.024, mid[1], mid[2] - wz * 0.024, c, 0),
    ]
    s.tri(kite[0], kite[1], kite[2])
    s.tri(kite[0], kite[2], kite[3])
    out.push(s)
  }
  for (let k = 0; k < 6; k++) out.push(grassBlade([0, 0, 0], k * 1.05 + 0.3, 0.17 + r() * 0.06, 0.18 + r() * 0.06, 0.075, rgb(0x5f7350), rgb(0x9fb08a)))
  return { clump: { shape: merge(...out), material: { roughness: 0.9, doubleSided: true, leaf: true }, castShadow: false, soft: { centre: [0, -0.2, 0], radii: [0.5, 0.7, 0.5], k: 0.85 } } }
}

// ───────────────────────────── the cottage ─────────────────────────────

/** A cottage's plaster (the walls take an instance's colour too, over the cream), and its shutters and door. */
export const COTTAGE_TINTS = [
  { name: 'cream', plaster: 0xf0e2c4, wood: 0x4f7f86, door: 0x8a5a34 },
  { name: 'rose', plaster: 0xe6b79a, wood: 0x5d7a4a, door: 0x4d6f7c },
  { name: 'ochre', plaster: 0xe5c07c, wood: 0x8c4a3a, door: 0x6d4a30 },
] as const
export type CottageTint = 0 | 1 | 2

const WALL_STONE = rgb(0xb3a48c)
const TILE = rgb(0xc56f45)
const TILE_DARK = rgb(0x94482c)
const GLASS = rgb(0x33424a)
const FRAME = rgb(0xece4d2)

/** The cottage outside: half its plan, its eaves and ridge, and its door: the sill's middle on the front (m). */
export const COTTAGE = { hx: 2.7, hz: 2.2, eaves: 2.55, ridge: 3.85, door: { x: 0, z: 2.2, half: 0.5, high: 2.05 } } as const

const planks = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number, color: V3): Shape => {
  const w = (x1 - x0) / n
  return merge(...Array.from({ length: n }, (_, k) => cuboid(box(x0 + k * w, x0 + (k + 1) * w, y0, y1, z0, z1 - (k % 2) * 0.012), { color: tone(color, [1.05, 0.88, 0.98, 0.82][k % 4]) })))
}

/** A small stone cottage, 5.4 × 4.4 m, its door to +z (its sill at the middle of the front), its ridge along x: plaster
 *  over stone that shows at its foot and corners, a tiled roof, a chimney, two windows with their shutters open or
 *  `shut`, a flower box under each. */
export function cottage(tint: CottageTint = 0, o: { shut?: boolean } = {}): Structure<'walls' | 'roof'> {
  const look = COTTAGE_TINTS[tint]
  const plaster = rgb(look.plaster)
  const wood = rgb(look.wood)
  const { hx, hz, eaves, ridge, door } = COTTAGE
  const wins = [-1.62, 1.62]
  const W = { half: 0.4, y0: 1.0, y1: 2.0 }
  const holes: Hole[] = [
    { x0: -door.half, x1: door.half, y0: 0, y1: door.high, deep: 0.24, side: tone(WALL_STONE, 0.8), back: tone(WALL_STONE, 0.3) },
    ...wins.map((x): Hole => ({ x0: x - W.half, x1: x + W.half, y0: W.y0, y1: W.y1, deep: 0.16, side: tone(plaster, 0.72), back: GLASS })),
  ]
  const shell = houseShell({ hx, hz, round: 0, levels: [[0, 0], [0.42, 0], [eaves, 0]], holes, color: plaster }) // prettier-ignore
  // the two gables over the ends, on the walls' own top edge
  for (const s of [-1, 1]) {
    const [a, b, c] = [shell.vertex(s * hx, eaves, hz, plaster, 1), shell.vertex(s * hx, eaves, -hz, plaster, 1), shell.vertex(s * hx, ridge - 0.02, 0, plaster, 1)]
    if (s > 0) shell.tri(a, b, c)
    else shell.tri(b, a, c)
  }
  // (and the loft's floor of the roof between them, which nobody sees: the walls are a closed box)
  for (const s of [-1, 1]) {
    const [a, b, c, d] = [
      shell.vertex(-hx, eaves, s * hz, plaster, 1),
      shell.vertex(hx, eaves, s * hz, plaster, 1),
      shell.vertex(hx, ridge - 0.02, 0, plaster, 1),
      shell.vertex(-hx, ridge - 0.02, 0, plaster, 1),
    ]
    if (s > 0) {
      shell.tri(a, b, c)
      shell.tri(a, c, d)
    } else {
      shell.tri(a, c, b)
      shell.tri(a, d, c)
    }
  }
  // the plaster takes an instance's colour, a little darker at its foot and under the eaves; the holes keep theirs
  shell.paint(
    (x, y, z, k) => {
      if (shell.c[k * 3] !== plaster[0] || shell.c[k * 3 + 2] !== plaster[2]) return null
      return tone(plaster, 0.9 + 0.1 * smoothstep(0, 1.2, y) - 0.12 * smoothstep(eaves - 0.5, eaves, y) * (Math.abs(z) > hz - 0.1 ? 1 : 0) + 0.05 * (noise3(x, y, z, 3) - 0.5))
    },
    () => 1,
  )
  // (plaster nearly smooth, its stone showing where it has come away at the foot)
  shell.surface((_x, y, _z, k) => (shell.t[k] ? (y < 0.1 ? 0.75 : 0.22) : 0))
  const plain = (b: Parameters<typeof cuboid>[0], color: V3 | ((n: V3) => Paint)) => cuboid(b, typeof color === 'function' ? color : { color })
  const things: Shape[] = []
  // the corners' stones, long and short by turns
  const stones: Shape[] = []
  const r = random(17 + tint)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const [lx, lz] = k % 2 ? [0.17, 0.27] : [0.27, 0.17]
        stones.push(plain(around(sx * (hx - lx + 0.03), 0.25 + k * 0.5, sz * (hz - lz + 0.03), lx, 0.245, lz), tone(WALL_STONE, 0.85 + r() * 0.3)))
      }
  // the door: planks in their recess, stones round it, a lintel, an iron handle, a step
  things.push(planks(-door.half, door.half, 0, door.high, hz - 0.2, hz - 0.14, 4, rgb(look.door)))
  things.push(plain(box(-door.half - 0.22, door.half + 0.22, door.high, door.high + 0.24, hz - 0.1, hz + 0.05), rgb(0x7a5a3c)))
  for (const s of [-1, 1]) for (const y of [0.45, 1.35]) stones.push(plain(around(s * (door.half + 0.1), y, hz - 0.02, y < 1 ? 0.13 : 0.1, 0.42, 0.06), tone(WALL_STONE, 0.9 + r() * 0.2)))
  things.push(ellipsoid(0.035, 0.035, 0.03, 6, 3).place([0.34, 1.02, hz - 0.13]).fill(rgb(0x2b2a2a), 0)) // prettier-ignore
  stones.push(plain(box(-0.72, 0.72, 0, 0.05, hz - 0.12, hz + 0.32), tone(WALL_STONE, 1.05)))
  // the windows: a cross in each, a sill, their shutters, a box of flowers under
  for (const x of wins) {
    if (o.shut) for (const s of [-1, 1]) things.push(planks(s < 0 ? x - W.half : x + 0.01, s < 0 ? x - 0.01 : x + W.half, W.y0, W.y1, hz - 0.05, hz + 0.02, 2, wood))
    else {
      things.push(plain(box(x - 0.025, x + 0.025, W.y0, W.y1, hz - 0.17, hz - 0.12), FRAME), plain(box(x - W.half, x + W.half, 1.5, 1.55, hz - 0.17, hz - 0.125), FRAME))
      for (const s of [-1, 1]) things.push(planks(s < 0 ? x - W.half * 2 : x + W.half, s < 0 ? x - W.half : x + W.half * 2, W.y0 - 0.02, W.y1 + 0.02, hz - 0.01, hz + 0.05, 2, wood))
    }
    things.push(plain(box(x - 0.46, x + 0.46, 0.76, 0.96, hz - 0.02, hz + 0.24), (n) => ({ color: n[1] > 0 ? rgb(0x47311f) : rgb(0x8a5f3a) })))
    for (let k = 0; k < 5; k++) {
      const c = k % 2 ? rgb(0xd8413a) : tint === 1 ? rgb(0xf0ead8) : rgb(0xe87a9a)
      things.push(ellipsoid(0.11, 0.1, 0.11, 5, 3).place([x - 0.36 + k * 0.18, 1.0 + 0.03 * (k % 2), hz + 0.12]).paint((_x, y) => (y > 0.99 ? c : rgb(0x54803c)), 0)) // prettier-ignore
    }
  }
  // the chimney, by the ridge at the left end, with its two pots' cap
  stones.push(plain(box(-1.95, -1.35, 2.9, 4.45, -0.75, -0.2), (n) => ({ color: tone(WALL_STONE, n[1] ? 0.7 : 1) })))
  things.push(
    plain(box(-2.03, -1.27, 4.38, 4.5, -0.83, -0.12), rgb(0xa3937a)),
    plain(box(-1.8, -1.5, 4.5, 4.68, -0.62, -0.33), (n) => ({ color: n[1] > 0 ? rgb(0x2a211c) : TILE })),
  )
  const walls = merge(shell, merge(...stones).surface(0.55), merge(...things).surface(0))
  return {
    walls: { shape: walls, material: { roughness: 0.92, surface: { kind: 'stone', size: 0.95, tone: 0.6, bump: 0.8 } } },
    roof: { shape: tiledRoof(hx + 0.24, hz, 0.36, eaves, ridge), material: { roughness: 0.85, surface: { kind: 'shingle', size: 1.7, tone: 0.45, bump: 0.8 } } },
  }
}

/** A pitched roof of round tiles, its ridge along x: two slabs waved across, a row of tiles over the ridge. `hx` half its
 *  length, `hz` half the walls' depth, `over` how far it stands out past them. */
function tiledRoof(hx: number, hz: number, over: number, eaves: number, ridge: number): Shape {
  const s = new Shape()
  const n = 34 // (a crest and a hollow to a tile's width: 17 rows of round tiles)
  const fall = (ridge - eaves) / hz
  const len = hz + over
  for (const side of [-1, 1]) {
    const row = (t: number, up: number, wave: number, dark: number) =>
      Array.from({ length: n + 1 }, (_, k) => {
        const crest = k % 2
        const c = tone(mix(TILE, TILE_DARK, crest ? 0.05 + 0.35 * noise3(k * 0.9, t * 3, side, 5) : 0.75), dark)
        return s.vertex((-1 + (2 * k) / n) * hx, ridge - fall * len * t + up + crest * wave, side * len * t, c, 0)
      })
    const top = row(0, 0.1, 0.05, 1)
    const low = row(1, 0.1, 0.05, 0.95)
    const lip = row(1, 0.1, 0.05, 0.62)
    const foot = row(1, 0, 0, 0.5)
    const quads = (a: number[], b: number[]) => {
      for (let k = 0; k < n; k++) {
        if (side > 0) {
          s.tri(a[k], b[k], a[k + 1])
          s.tri(a[k + 1], b[k], b[k + 1])
        } else {
          s.tri(a[k], a[k + 1], b[k])
          s.tri(a[k + 1], b[k + 1], b[k])
        }
      }
    }
    quads(top, low)
    quads(lip, foot)
    // its underside and its two ends, flat
    const v = (x: number, t: number, up: number, c: number) => s.vertex(x * hx, ridge - fall * len * t + up, side * len * t, tone(TILE_DARK, c), 0)
    const [a, b] = [v(-1, 0, 0, 0.45), v(1, 0, 0, 0.45)]
    const edge = Array.from({ length: n + 1 }, (_, k) => v(-1 + (2 * k) / n, 1, 0, 0.45))
    const down = (p: number, q: number, r: number) => (side > 0 ? s.tri(p, q, r) : s.tri(p, r, q))
    down(a, b, edge[n])
    for (let k = 0; k < n; k++) down(a, edge[k + 1], edge[k])
    for (const e of [-1, 1]) {
      const [p, q, r, t] = [v(e, 0, 0.1, 0.85), v(e, 1, 0.1, 0.85), v(e, 1, 0, 0.7), v(e, 0, 0, 0.7)]
      if (e * side < 0) {
        s.tri(p, r, q)
        s.tri(p, t, r)
      } else {
        s.tri(p, q, r)
        s.tri(p, r, t)
      }
    }
  }
  // the ridge's own tiles
  const cap = tube([[-hx - 0.02, ridge + 0.1, 0], [hx + 0.02, ridge + 0.1, 0]], 0.13, { seg: 6, steps: 1, caps: [true, true] }).paint((x) => mix(TILE, TILE_DARK, 0.3 + 0.3 * noise3(x * 3, 0, 0, 2)), 0) // prettier-ignore
  return merge(s, cap)
}

// ───────────────────────────── between the houses ─────────────────────────────

const POST = rgb(0x7d5c3e)

/** The village's notice board, 1.75 m high, its face to +z: two posts, a board under a little roof, papers pinned on it. */
export function noticeBoard(): Structure<'board'> {
  const out: Shape[] = []
  for (const x of [-0.62, 0.62]) out.push(cuboid(around(x, 0.85, 0, 0.05, 0.87, 0.05), { color: POST }))
  out.push(planks(-0.58, 0.58, 0.72, 1.5, -0.03, 0.03, 4, rgb(0xb48a5c)))
  out.push(cuboid(around(0, 0.7, 0.0, 0.62, 0.035, 0.05), { color: tone(POST, 0.85) }))
  // the roof: two slopes of boards
  for (const s of [-1, 1]) out.push(cuboid(around(0, 0, 0, 0.8, 0.022, 0.17), { color: tone(rgb(0xa8553a), s > 0 ? 1 : 0.8) }).place([0, 1.68, s * 0.135], [s * 0.6, 0, 0])) // prettier-ignore
  // the papers, each a little askew, a red pin in each
  const paper = rgb(0xf4ead2)
  for (const [x, y, w, h, turn, c] of [
    [-0.36, 1.13, 0.14, 0.19, 0.06, paper],
    [0.02, 1.2, 0.17, 0.13, -0.05, rgb(0xf3d98e)],
    [0.05, 0.93, 0.12, 0.1, 0.04, paper],
    [0.38, 1.1, 0.13, 0.2, -0.08, rgb(0xd8e4e4)],
  ] as [number, number, number, number, number, V3][]) {
    out.push(cuboid(around(0, 0, 0, w, h, 0.006), { color: c }).place([x, y, 0.031], [0, 0, turn]))
    out.push(ellipsoid(0.018, 0.018, 0.012, 4, 2).place([x, y + h * 0.8, 0.04]).fill(rgb(0xc23a30), 0)) // prettier-ignore
  }
  return { board: { shape: merge(...out), material: { roughness: 0.85 } } }
}

/** A dry-stone wall, 2 m along x (its ends at ±1: pieces run on into each other), 0.62 m high. */
export function lowWall(): Structure<'stone'> {
  const r = random(77)
  const out: Shape[] = [cuboid(box(-1, 1, 0, 0.5, -0.18, 0.18), (n) => ({ color: tone(WALL_STONE, n[1] ? 0.6 : 0.92), surface: 1 }))]
  // the capping stones, set across it, each its own size: worn blocks and plain ones by turns
  let x = -1
  const widths = [0.44, 0.36, 0.42, 0.34, 0.44]
  widths.forEach((w, k) => {
    const h = 0.055 + r() * 0.035
    const c = tone(WALL_STONE, 0.85 + r() * 0.3)
    const deep = 0.2 + r() * 0.03
    const s =
      k % 2 === 0
        ? cuboid(around(0, 0, 0, w / 2, h, deep), { color: c, surface: 0.3 })
        : block(w / 2, h, deep, 0.03)
            .fill(c, 0)
            .surface(0.3)
    out.push(s.place([x + w / 2, 0.49 + h, 0]))
    x += w
  })
  return { stone: { shape: merge(...out), material: { roughness: 0.95, surface: { kind: 'stone', size: 0.5, tone: 0.7, bump: 1.2 } } } }
}
/*TEMP*/ export const cottageRoom = (): Structure => ({ walls: noticeBoard().board })
