import type { Rect } from './buildings'
import type { FloorKind } from './layout'
import { PLAZA as GATES } from './gates'
import { BROOK_AREA, GATES_AREA, LANE_NORTH, LANE_SOUTH, STREET_AREA } from './lot'

// The world outside the farm, west of everything a farm can buy: the street at the lane's west end and the brook's
// park across it (the rows `street` and `brook` of src/data/lot.ts). All of it is laid out here as plain numbers, in
// world metres (+x east, +z south): the roadway and its sidewalks, the crossing, the paths, the water (a waterfall's
// pool, a brook, a pond), the two decks over it, the trees, benches, lamps and flowers. The scene (src/farm/Stroll.tsx)
// draws these, the walls round the water are made from them (`wetBlocks`), the footsteps ask `strollFloor`, the people
// walking about follow the same ways (src/farm/strollers.ts), and src/data/stroll.test.ts holds that nothing stands in
// anything else, on land a farm can buy or under the sun's shadow box.

export interface Spot {
  x: number
  z: number
}

// ───────────────────────────── the street ─────────────────────────────

/** The street, north to south: a roadway between two sidewalks, a verge of grass along the farm's side. It is walked
 *  on from `STREET_AREA.z0` to `.z1` and drawn on from `from` to `to` in `piece`-metre pieces (each left out of a frame
 *  it is not in), so it runs into the haze to the north and the map has no end there; to the
 *  south it ends under the old gates' paving (./gates.ts). */
export const STREET = {
  east: { x0: -28.6, x1: -27 },
  road: { x0: -33.6, x1: -28.6 },
  west: { x0: STREET_AREA.x0, x1: -33.6 },
  from: -54,
  to: 42,
  piece: 8,
  /** the zebra crossing on the lane's axis, from sidewalk to sidewalk */
  crossing: { z0: 13.8, z1: 16.2 },
  /** where the lane's own surface ends: at the east sidewalk */
  laneEnd: -27,
} as const

// ───────────────────────────── the paths ─────────────────────────────

/** A path: a line of points and how wide it is. */
export interface Way {
  id: string
  width: number
  points: readonly Spot[]
}

/** The little square the paths start from, across the crossing; and the place to stand before the waterfall. */
export const PLAZA = { x: -40, z: 15.1, r: 2.3 } as const
export const VIEWPOINT = { x: -51.9, z: 18.6, r: 1.3 } as const
/** The footbridge over the brook and the jetty out over the pond: plank decks, flat, low enough to step onto. */
export const BRIDGE: Rect = { x0: -48.4, x1: -44.6, z0: 22.2, z1: 23.8 }
export const JETTY: Rect = { x0: -43.2, x1: -39.6, z0: 33.0, z1: 34.6 }
export const DECKS: readonly Rect[] = [BRIDGE, JETTY]

/** Where the paths meet west of the bridge. */
const FORK: Spot = { x: -50.4, z: 23.4 }

export const WAYS: readonly Way[] = [
  // from the crossing to the square
  {
    id: 'promenade',
    width: 2.2,
    points: [
      { x: STREET_AREA.x0, z: 15 },
      { x: PLAZA.x, z: PLAZA.z },
    ],
  },
  // from the square down to the bridge, and on from its far end to the fork
  {
    id: 'bridge-east',
    width: 1.5,
    points: [
      { x: PLAZA.x, z: PLAZA.z },
      { x: -42, z: 18.6 },
      { x: -43.7, z: 21.6 },
      { x: BRIDGE.x1, z: 23 },
    ],
  },
  { id: 'bridge-west', width: 1.5, points: [{ x: BRIDGE.x0, z: 23 }, FORK] },
  // up to the waterfall
  { id: 'falls', width: 1.5, points: [FORK, { x: -51.9, z: 21 }, { x: VIEWPOINT.x, z: VIEWPOINT.z }] },
  // the long way round: down the west side, round the pond's south and back up its east side to the square
  {
    id: 'round',
    width: 1.5,
    points: [
      FORK,
      { x: -52.6, z: 27 },
      { x: -52.7, z: 32 },
      { x: -51.2, z: 36.2 },
      { x: -47.2, z: 38.5 },
      { x: -42.6, z: 38.4 },
      { x: -39.4, z: 36.2 },
      { x: -38.3, z: 31 },
      { x: -38.6, z: 24 },
      { x: -39.5, z: 18.4 },
      { x: PLAZA.x, z: PLAZA.z },
    ],
  },
]

// ───────────────────────────── the water ─────────────────────────────

/** The waterfall's rock (its ground: an ellipse), the pool under it, the brook's middle line down to the pond (half as
 *  wide as `half` says at each point), and the pond. The rock's face looks south over the pool. */
export const ROCK = { x: -50.5, z: 12.1, rx: 3.1, rz: 1.8, height: 3.3 } as const
export const POOL = { x: -50.5, z: 14.9, r: 1.9 } as const
export const FALL = { x: -50.5, z: 13.55, width: 1.5, height: 2.55 } as const
export const BROOK: readonly (Spot & { half: number })[] = [
  { x: -50.3, z: 16.2, half: 0.75 },
  { x: -49.4, z: 18, half: 0.6 },
  { x: -47.8, z: 20.6, half: 0.6 },
  { x: -46.6, z: 23, half: 0.6 },
  { x: -46.8, z: 26, half: 0.65 },
  { x: -46.2, z: 28.6, half: 0.7 },
  { x: -45.6, z: 31.2, half: 0.9 },
]
export const POND = { x: -45.2, z: 33.8, rx: 4.4, rz: 3.2 } as const

const inRect = (r: Rect, x: number, z: number, margin = 0) => x >= r.x0 - margin && x <= r.x1 + margin && z >= r.z0 - margin && z <= r.z1 + margin
const inEllipse = (e: { x: number; z: number; rx: number; rz: number }, x: number, z: number, margin = 0) => ((x - e.x) / (e.rx + margin)) ** 2 + ((z - e.z) / (e.rz + margin)) ** 2 <= 1

/** How far a point is from a line of points, and how far along it (0…1 between the two nearest). */
function fromLine(points: readonly Spot[], x: number, z: number): { d: number; k: number; u: number } {
  let best = { d: Infinity, k: 0, u: 0 }
  for (let k = 0; k + 1 < points.length; k++) {
    const a = points[k]
    const b = points[k + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const u = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
    const d = Math.hypot(x - a.x - dx * u, z - a.z - dz * u)
    if (d < best.d) best = { d, k, u }
  }
  return best
}

/** Whether a point is on a deck (the bridge, the jetty), within `margin`. */
export const onDeck = (x: number, z: number, margin = 0) => DECKS.some((d) => inRect(d, x, z, margin))

/** Whether a point is in the water (the pool, the brook, the pond), `margin` metres counted in with it. */
export function inWater(x: number, z: number, margin = 0): boolean {
  if (Math.hypot(x - POOL.x, z - POOL.z) <= POOL.r + margin) return true
  if (inEllipse(POND, x, z, margin)) return true
  const b = fromLine(BROOK, x, z)
  const half = BROOK[b.k].half + (BROOK[b.k + 1].half - BROOK[b.k].half) * b.u
  return b.d <= half + margin
}

/** Whether a point is under the waterfall's rock. */
export const inRock = (x: number, z: number, margin = 0) => inEllipse({ x: ROCK.x, z: ROCK.z, rx: ROCK.rx - 0.15, rz: ROCK.rz - 0.15 }, x, z, margin)

/** Whether nobody can stand here: the water and the rock, except on a deck. */
export const wet = (x: number, z: number, margin = 0) => !onDeck(x, z) && (inWater(x, z, margin) || inRock(x, z, margin))

/** How high a deck's planks lie over the ground, and how long the ramp up to them is at each end on land. */
export const DECK_TOP = 0.09
export const RAMP_LONG = 1

/** A deck's ends that are on land (the bridge's two, the jetty's one): where its planks end (`x`), which way the land
 *  lies from there (`out`: +1 east, −1 west) and the deck's width. The step up is nine centimetres: taken in one
 *  stride it throws the walking body, which floats on a spring, into the air at a low frame rate — so each has a ramp
 *  to walk up, unseen (src/farm/Stroll.tsx). */
export function deckRamps(): { x: number; z: number; out: 1 | -1; half: number }[] {
  const out: { x: number; z: number; out: 1 | -1; half: number }[] = []
  for (const d of DECKS) {
    const z = (d.z0 + d.z1) / 2
    const half = (d.z1 - d.z0) / 2
    for (const [x, way] of [
      [d.x0, -1],
      [d.x1, 1],
    ] as const)
      if (!wet(x + way * (RAMP_LONG / 2), z) && !wet(x + way * RAMP_LONG, z)) out.push({ x, z, out: way, half })
  }
  return out
}

/** The side of the squares the water's walls are made of. */
const CELL = 0.5

/** The walls round the water and the rock, as rectangles: every half-metre square of the park whose middle is wet,
 *  joined into runs (the scene stands an unseen wall on each; the decks stay open, so the bridge crosses the brook and
 *  the jetty reaches out over the pond). */
export function wetBlocks(): Rect[] {
  const A = BROOK_AREA
  const rows = new Map<string, Rect>()
  const out: Rect[] = []
  // (the squares lie on the whole half metres, so a deck's edges fall on theirs)
  for (let z = Math.floor(A.z0 / CELL) * CELL; z < A.z1 - 1e-9; z += CELL) {
    let run: Rect | null = null
    const close = () => {
      if (!run) return
      // a run the same as the one above it in the row before grows that one down
      const key = `${run.x0}|${run.x1}`
      const above = rows.get(key)
      if (above && Math.abs(above.z1 - run.z0) < 1e-9) above.z1 = run.z1
      else {
        out.push(run)
        rows.set(key, run)
      }
      run = null
    }
    for (let x = A.x0; x < A.x1 - 1e-9; x += CELL) {
      if (wet(x + CELL / 2, z + CELL / 2)) {
        if (run) run.x1 = x + CELL
        else run = { x0: x, x1: x + CELL, z0: z, z1: z + CELL }
      } else close()
    }
    close()
  }
  return out
}

// ───────────────────────────── what stands there ─────────────────────────────

export type StrollTree = 'oak' | 'birch' | 'pine' | 'poplar'
/** The trees: where, which kind, how big beside its model and turned which way. */
export const STROLL_TREES: readonly (Spot & { kind: StrollTree; scale: number; turn: number })[] = [
  // either side of the waterfall, and along the park's north edge
  { x: -56.2, z: 11.6, kind: 'pine', scale: 1.05, turn: 0.4 },
  { x: -55.7, z: 15.8, kind: 'pine', scale: 0.85, turn: 2.1 },
  { x: -45.9, z: 11.3, kind: 'pine', scale: 0.95, turn: 4.0 },
  { x: -43.2, z: 11.4, kind: 'birch', scale: 1.0, turn: 1.2 },
  { x: -37.3, z: 11.5, kind: 'oak', scale: 0.95, turn: 0.9 },
  // between the paths and the brook
  { x: -45.5, z: 17.3, kind: 'birch', scale: 0.9, turn: 3.3 },
  { x: -42.3, z: 27.0, kind: 'birch', scale: 1.05, turn: 5.2 },
  { x: -49.6, z: 28.2, kind: 'poplar', scale: 0.9, turn: 0.2 },
  // the west side
  { x: -55.8, z: 22.4, kind: 'oak', scale: 1.0, turn: 2.6 },
  { x: -56.2, z: 30.6, kind: 'birch', scale: 1.0, turn: 4.4 },
  { x: -55.5, z: 37.7, kind: 'oak', scale: 0.9, turn: 5.6 },
  // a row along the street
  { x: -36.4, z: 20.8, kind: 'poplar', scale: 0.85, turn: 1.7 },
  { x: -36.5, z: 27.4, kind: 'poplar', scale: 0.95, turn: 3.9 },
  { x: -36.4, z: 38.3, kind: 'oak', scale: 0.85, turn: 0.5 },
]
/** A trunk's body (a post this thick). */
export const TRUNK = 0.24

/** The benches: where each stands and which way whoever sits on it looks (0 looks south, +z; as people's headings). */
export const STROLL_BENCHES: readonly (Spot & { heading: number; id: string })[] = [
  { id: 'plaza', x: -40, z: 12.95, heading: 0 },
  { id: 'falls', x: -53.2, z: 19.35, heading: Math.atan2(2.7, -4.85) },
  { id: 'pond', x: -37.45, z: 32.7, heading: -Math.PI / 2 },
  { id: 'meadow', x: -53.85, z: 29.6, heading: Math.PI / 2 },
  { id: 'south', x: -45, z: 39.6, heading: Math.PI },
  { id: 'street', x: -27.3, z: 19.3, heading: -Math.PI / 2 },
]
/** A bench's body: half its length and half its depth (the decoration's bench: src/farm/decorScene.tsx). */
export const BENCH_HALF = { long: 0.72, deep: 0.28 } as const

/** The lamp posts: along the street (at the kerbs, either side of the crossing), on the lane's west part, and in the
 *  park. Each is lit from the evening as the farm's own yard lamps are (src/farm/lampLight.ts). */
export const STROLL_LAMPS: readonly Spot[] = [
  { x: -28.35, z: 12.9 },
  { x: -33.85, z: 17.1 },
  { x: -28.35, z: 24.6 },
  { x: -33.85, z: 29.4 },
  { x: -28.35, z: 35.6 },
  { x: -22.4, z: LANE_NORTH + 0.62 },
  { x: -16.2, z: LANE_NORTH + 0.62 },
  { x: -38.1, z: 13.2 },
  { x: -44.2, z: 24.4 },
  { x: -53.3, z: 17.7 },
  { x: -37.5, z: 34.6 },
  { x: -50.5, z: 37.9 },
  { x: -53.7, z: 25.6 },
]
export const LAMP_POST = 0.1

/** The signpost on the square (a post with two fingers: to the waterfall, to the pond). */
export const SIGNPOST: Spot = { x: -42.6, z: 14.6 }

/** Everything round that stands in the way, as circles (the trees, the lamp posts, the signpost). */
export const STROLL_POSTS: readonly (Spot & { r: number })[] = [
  ...STROLL_TREES.map((t) => ({ x: t.x, z: t.z, r: TRUNK * t.scale })),
  ...STROLL_LAMPS.map((l) => ({ x: l.x, z: l.z, r: LAMP_POST })),
  { ...SIGNPOST, r: 0.08 },
]

/** How far a point is from a bench's body (0 inside it). */
export function benchGap(b: Spot & { heading: number }, x: number, z: number): number {
  const c = Math.cos(b.heading)
  const s = Math.sin(b.heading)
  // into the bench's own frame: along its length, and from back to front
  const along = (x - b.x) * c - (z - b.z) * s
  const deep = (x - b.x) * s + (z - b.z) * c
  return Math.hypot(Math.max(0, Math.abs(along) - BENCH_HALF.long), Math.max(0, Math.abs(deep) - BENCH_HALF.deep))
}

/** How far a point on the new ground is from the nearest thing in its way: the water's and the rock's walls, a trunk,
 *  a post, a bench (0 or less: inside one). */
export function strollGap(x: number, z: number): number {
  let gap = Infinity
  for (const r of wetBlocksOnce()) gap = Math.min(gap, Math.hypot(Math.max(0, r.x0 - x, x - r.x1), Math.max(0, r.z0 - z, z - r.z1)))
  for (const p of STROLL_POSTS) gap = Math.min(gap, Math.hypot(x - p.x, z - p.z) - p.r)
  for (const b of STROLL_BENCHES) gap = Math.min(gap, benchGap(b, x, z))
  return gap
}

let blocks: Rect[] | null = null
/** The water's walls, worked out once. */
export const wetBlocksOnce = (): readonly Rect[] => (blocks ??= wetBlocks())

// ───────────────────────────── what is underfoot ─────────────────────────────

/** Whether a point is on a path, the square or the viewpoint. */
export function onWay(x: number, z: number, margin = 0): boolean {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) <= PLAZA.r + margin) return true
  if (Math.hypot(x - VIEWPOINT.x, z - VIEWPOINT.z) <= VIEWPOINT.r + margin) return true
  return WAYS.some((w) => fromLine(w.points, x, z).d <= w.width / 2 + margin)
}

/** What is underfoot on the new ground, for the footsteps: the decks' planks, the street's paving and asphalt, the
 *  paths' gravel; null on the grass (and anywhere else). */
export function strollFloor(x: number, z: number): FloorKind | null {
  if (onDeck(x, z)) return 'wood'
  if (inRect(STREET_AREA, x, z)) return x <= STREET.east.x1 ? 'tile' : z >= LANE_NORTH + 0.7 && z <= LANE_SOUTH ? 'stone' : null
  if (inRect(BROOK_AREA, x, z)) return onWay(x, z) ? 'stone' : null
  if (inRect(GATES_AREA, x, z)) return Math.hypot(x - GATES.x, z - GATES.z) <= GATES.r ? 'tile' : null
  return null
}

// ───────────────────────────── the flowers ─────────────────────────────

/** A drift of wild flowers: its middle, how far it spreads, how many clumps, and which of the flowers' colours it
 *  mixes (rows of the scene's palette). */
export interface Drift extends Spot {
  r: number
  n: number
  mix: readonly number[]
}
export const DRIFTS: readonly Drift[] = [
  // the meadow west of the brook
  { x: -54.6, z: 26.5, r: 2.6, n: 26, mix: [0, 1, 2] },
  { x: -55.2, z: 33.6, r: 2.8, n: 26, mix: [1, 3, 4] },
  { x: -49.8, z: 31.6, r: 1.9, n: 16, mix: [0, 2, 4] },
  { x: -49.4, z: 25.2, r: 1.5, n: 12, mix: [3, 1] },
  // between the brook and the east path
  { x: -42.6, z: 23.4, r: 2.2, n: 20, mix: [2, 0, 3] },
  { x: -42.4, z: 30.2, r: 1.7, n: 14, mix: [4, 1] },
  // by the waterfall and along the north edge
  { x: -46.6, z: 14.6, r: 1.6, n: 14, mix: [0, 4] },
  { x: -54.6, z: 19.4, r: 1.3, n: 9, mix: [2, 3] },
  { x: -41.0, z: 11.2, r: 1.2, n: 8, mix: [1, 2] },
  // by the square, the street's row of trees and the pond's far side
  { x: -37.2, z: 17.4, r: 1.4, n: 12, mix: [3, 0, 1] },
  { x: -36.6, z: 24.2, r: 1.1, n: 9, mix: [4, 2] },
  { x: -36.7, z: 31.2, r: 1.0, n: 8, mix: [0, 3] },
  { x: -48.4, z: 39.4, r: 0.5, n: 4, mix: [1] },
  // the street's verge and the lane's north side
  { x: -26.5, z: 21.5, r: 0.45, n: 4, mix: [2, 0] },
  { x: -26.5, z: 27.5, r: 0.45, n: 4, mix: [1, 3] },
  { x: -26.5, z: 33, r: 0.45, n: 4, mix: [4, 0] },
]

/** Whether a clump of flowers, a rock or a reed may stand here: on the new ground's grass, off the paths and decks,
 *  out of the water and away from every trunk, post and bench. */
export function clearGrass(x: number, z: number, margin = 0.25): boolean {
  if (!inRect(BROOK_AREA, x, z, -0.2) && !(inRect(STREET_AREA, x, z, -0.05) && x > STREET.east.x1 + 0.1)) return false
  if (z >= LANE_NORTH && z <= LANE_SOUTH && x > STREET.east.x1) return false
  if (onWay(x, z, margin) || onDeck(x, z, margin) || inWater(x, z, margin) || inRock(x, z, margin)) return false
  if (STROLL_POSTS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + margin + 0.15)) return false
  return STROLL_BENCHES.every((b) => benchGap(b, x, z) > margin + 0.2)
}

/** The same dice every time (a seed to a run of numbers in 0…1). */
export function dice(seed: number) {
  let a = seed % 2147483647 || 1
  return () => {
    a = (a * 16807) % 2147483647
    return a / 2147483647
  }
}

/** Every clump of flowers: where it stands, its colour (a row of the palette), its size and its turn. */
export function flowerSpots(): (Spot & { hue: number; scale: number; turn: number })[] {
  const out: (Spot & { hue: number; scale: number; turn: number })[] = []
  DRIFTS.forEach((d, k) => {
    const r = dice(977 + k * 131)
    for (let n = 0, tries = 0; n < d.n && tries < d.n * 12; tries++) {
      // thicker towards the drift's middle
      const a = r() * Math.PI * 2
      const far = d.r * Math.pow(r(), 0.7)
      const x = d.x + Math.cos(a) * far
      const z = d.z + Math.sin(a) * far
      const hue = d.mix[Math.floor(r() * d.mix.length)]
      const scale = 0.8 + r() * 0.5
      const turn = r() * Math.PI * 2
      if (!clearGrass(x, z) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.3)) continue
      out.push({ x, z, hue, scale, turn })
      n++
    }
  })
  return out
}

/** The boulders along the brook's banks and round the pool and the pond: where, how big, turned which way, and which
 *  of the two rocks. Each lies on the water's edge, half in it. */
export function bankRocks(): (Spot & { scale: number; turn: number; kind: 0 | 1 })[] {
  const r = dice(4421)
  const out: (Spot & { scale: number; turn: number; kind: 0 | 1 })[] = []
  const put = (x: number, z: number, scale: number) => {
    // (none on a deck or a path, nor out in the water where the brook runs into the pool and the pond)
    if (onDeck(x, z, 0.35) || onWay(x, z, 0.1) || inWater(x, z, -0.3)) return
    out.push({ x, z, scale, turn: r() * Math.PI * 2, kind: r() < 0.5 ? 0 : 1 })
  }
  // down both banks of the brook, a stone every metre or so
  for (let k = 0; k + 1 < BROOK.length; k++) {
    const a = BROOK[k]
    const b = BROOK[k + 1]
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    const nx = (b.z - a.z) / len
    const nz = -(b.x - a.x) / len
    for (let at = 0.3; at < len; at += 0.75 + r() * 0.5) {
      const u = at / len
      const half = a.half + (b.half - a.half) * u
      for (const side of [-1, 1]) {
        if (r() < 0.28) continue
        const off = side * (half + 0.05 + r() * 0.12)
        put(a.x + (b.x - a.x) * u + nx * off, a.z + (b.z - a.z) * u + nz * off, 0.55 + r() * 0.6)
      }
    }
  }
  // round the pool (its north is under the rock) and the pond
  for (let a = 0.15; a < Math.PI - 0.1; a += 0.3 + r() * 0.2) put(POOL.x + Math.cos(a) * (POOL.r + 0.05), POOL.z + Math.sin(a) * (POOL.r + 0.05), 0.5 + r() * 0.5)
  for (let a = 0; a < Math.PI * 2; a += 0.2 + r() * 0.25) {
    if (r() < 0.35) continue
    put(POND.x + Math.cos(a) * (POND.rx + 0.08), POND.z + Math.sin(a) * (POND.rz + 0.08), 0.5 + r() * 0.7)
  }
  return out
}

/** The reeds in the pond's shallows and the lily pads on it (out of the jetty's way). */
export function pondPlants(): { reeds: (Spot & { scale: number; turn: number })[]; pads: (Spot & { scale: number; turn: number; flower: boolean })[] } {
  const r = dice(7103)
  const reeds: (Spot & { scale: number; turn: number })[] = []
  const pads: (Spot & { scale: number; turn: number; flower: boolean })[] = []
  // reeds: in clusters along the west and south shores, just inside the water's edge
  for (const [from, to] of [
    [2.3, 3.5],
    [0.9, 1.7],
    [4.3, 4.9],
  ]) {
    for (let a = from; a < to; a += 0.11 + r() * 0.08) {
      const k = 0.86 + r() * 0.1
      const x = POND.x + Math.cos(a) * POND.rx * k
      const z = POND.z + Math.sin(a) * POND.rz * k
      if (!onDeck(x, z, 0.5)) reeds.push({ x, z, scale: 0.8 + r() * 0.5, turn: r() * Math.PI * 2 })
    }
  }
  for (let tries = 0; pads.length < 11 && tries < 200; tries++) {
    const a = r() * Math.PI * 2
    const k = 0.25 + r() * 0.5
    const x = POND.x + Math.cos(a) * POND.rx * k
    const z = POND.z + Math.sin(a) * POND.rz * k
    if (onDeck(x, z, 0.5) || pads.some((p) => Math.hypot(p.x - x, p.z - z) < 0.75)) continue
    pads.push({ x, z, scale: 0.8 + r() * 0.5, turn: r() * Math.PI * 2, flower: pads.length % 3 === 0 })
  }
  return { reeds, pads }
}

// ───────────────────────────── places to hide something ─────────────────────────────

/** The places a treasure chest hides on the new ground (rows of src/data/chestSpots.ts's `CHEST_SPOTS`, which reads
 *  them from here): each on ground you can walk to, at least 0.6 m clear of everything in the way, with an id that
 *  never changes (the save keeps it), the way its lock faces (a quarter turn, as people's headings: 0 looks south;
 *  towards where a player comes from), the estate agent's words for it ("One is hidden …") and what hides it.
 *  src/data/stroll.test.ts holds them to the park's ground, src/data/chestSpots.test.ts to a chest's own rules. */
export const HIDING_SPOTS: readonly (Spot & { id: string; heading: number; where: string; why: string })[] = [
  { id: 'brook-rock', x: -54.6, z: 13.4, heading: Math.PI / 2, where: "behind the waterfall's rock", why: 'off the path, between the two pines: seen only from round the pool' },
  { id: 'brook-pool', x: -47.0, z: 16.6, heading: -Math.PI / 2, where: "on the bank of the waterfall's pool", why: 'under the birch, hidden from the square by the rock' },
  { id: 'brook-bridge', x: -49.0, z: 21.4, heading: -Math.PI / 2, where: "on the brook's bank by the footbridge", why: 'just upstream of the bridge: seen from its rail' },
  { id: 'brook-bank', x: -44.9, z: 25.6, heading: Math.PI / 2, where: "in the flowers on the brook's bank", why: 'below the bridge, off both paths' },
  { id: 'meadow-west', x: -57.0, z: 26.4, heading: Math.PI / 2, where: "at the far edge of the park's meadow", why: "behind the big drift of flowers and the bench's back" },
  { id: 'meadow-corner', x: -56.9, z: 34.4, heading: Math.PI / 2, where: 'between two trees at the far side of the meadow', why: 'the furthest point from the street' },
  { id: 'pond-reeds', x: -50.7, z: 34.2, heading: -Math.PI / 2, where: "behind the reeds on the pond's shore", why: 'between the path and the water' },
  { id: 'pond-jetty', x: -42.4, z: 37.15, heading: 0, where: "on the pond's shore behind the jetty", why: 'between the path and the water' },
  { id: 'brook-far-corner', x: -57.1, z: 39.2, heading: Math.PI / 2, where: "in the park's furthest corner", why: 'behind the oak: nothing leads there' },
  { id: 'brook-oak', x: -36.3, z: 10.5, heading: 0, where: "behind the oak at the park's near corner", why: 'a step off the sidewalk' },
  { id: 'pond-bench', x: -36.2, z: 34.8, heading: Math.PI / 2, where: 'behind the bench by the pond', why: "between the street's row of trees and the bench's back" },
  { id: 'street-north', x: -27.5, z: 10.2, heading: 0, where: "at the north end of the street's near sidewalk", why: "where the walk stops by the farm's corner, off the jogger's line" },
  { id: 'street-verge', x: -26.75, z: 36.9, heading: -Math.PI / 2, where: 'on the verge behind the car park', why: 'behind its back corner, past the last lamp' },
]
