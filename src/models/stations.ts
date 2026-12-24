import type { Object3D } from 'three'
import type { MachineId } from '../farm/data'
import { Shape, ellipsoid, lathe, merge, noise3, rgb, spin, type V3 } from '../lib/sculpt'
import { board, face } from './kit/board'
import { grain, mix, type Structure } from './structures'

// The stations of the kitchen lane (the salad bar and what follows it): a station is a small bench under a striped
// awning with what it works on set out on it, light enough that six of them stand in one view of the farm (the budget:
// tests/e2e/05; their weights are held in ./stations.test.ts).
//
// A station is one row of STATIONS: what stands still (`still`: a `frame` that casts into the sun's map and the
// `things` on it, which stand in the awning's shade and cast nothing), one part that moves while it works (`mover`,
// built round its own `pivot` and moved by `move` with the work level, 0 to 1), and its solid body. The scene draws
// every row the same way (src/farm/Station.tsx); a new station is its row here beside its row in MACHINES
// (src/farm/data.ts), built from the pieces below: `bench`, `awning`, `board` and the round things of the kit.
//
// A station stands in its own frame: the ground under its middle at the origin, its front (where you stand) at +z.

/** The machines drawn as stations: every machine but the five with a model of their own (src/farm/Workshop.tsx). */
export type StationId = Exclude<MachineId, 'mill' | 'loom' | 'oven' | 'dairy' | 'kettle'>

export type StationPart = 'frame' | 'things'

export interface StationLook {
  /** what stands still, in the station's frame */
  still: () => Structure<StationPart>
  /** where its moving part turns, in the station's frame */
  pivot: V3
  /** the moving part, built round its pivot (the origin) */
  mover: () => Shape
  /** moves it: `k` how hard the station works (0 still … 1), `t` the seconds it has worked */
  move: (part: Object3D, k: number, t: number) => void
  /** its solid parts: boxes by half-size and middle, in its frame */
  body: { half: V3; at: V3 }[]
}

/** An awning: a thin cloth roof `half` wide each way along x, from `back` down to `front` (each [z, y] of its
 *  underside), in stripes of two colours. One closed piece, each stripe with corners of its own. */
export function awning(half: number, back: [number, number], front: [number, number], stripes: number, a: V3, b: V3): Shape {
  const s = new Shape()
  const thick = 0.025
  for (let i = 0; i < stripes; i++) {
    const x0 = -half + (2 * half * i) / stripes
    const x1 = -half + (2 * half * (i + 1)) / stripes
    const c = i % 2 ? b : a
    const p = (x: number, end: [number, number], up: number): V3 => [x, end[1] + up * thick, end[0]]
    face(s, p(x0, back, 1), p(x0, front, 1), p(x1, front, 1), p(x1, back, 1), c)
    face(s, p(x0, back, 0), p(x1, back, 0), p(x1, front, 0), p(x0, front, 0), c)
    face(s, p(x0, back, 0), p(x0, back, 1), p(x1, back, 1), p(x1, back, 0), c)
    face(s, p(x1, front, 0), p(x1, front, 1), p(x0, front, 1), p(x0, front, 0), c)
    if (i === 0) face(s, p(x0, front, 0), p(x0, front, 1), p(x0, back, 1), p(x0, back, 0), c)
    if (i === stripes - 1) face(s, p(x1, back, 0), p(x1, back, 1), p(x1, front, 1), p(x1, front, 0), c)
  }
  return s
}

/** The bench every station is built on: where its top is, how far it reaches, and where its awning hangs. */
export const BENCH = { top: 0.885, half: 0.8, deep: 0.34, z: -0.05, post: -0.42, roof: { half: 0.9, back: [-0.58, 2.0], front: [0.52, 1.72] } } as const

const CREAM = rgb(0xf1e9d8)

/** A station's frame: a bench (a top on two end panels, a shelf between them), two posts behind it and the striped
 *  awning they hold over it. Its top is at BENCH.top; 116 triangles. */
export function bench(stripe: V3, seed: number): Shape {
  const { top, half, deep, z, post, roof } = BENCH
  const under = top - 0.05
  // where the awning's underside is over the posts: they end inside its cloth
  const [bz, by] = roof.back
  const [fz, fy] = roof.front
  const over = by + ((post - bz) / (fz - bz)) * (fy - by)
  return merge(
    board(0, top - 0.025, z, half, 0.025, deep, grain(0, seed)),
    ...[-1, 1].map((sx) => board(sx * (half - 0.08), under / 2, z, 0.03, under / 2, deep - 0.04, grain(1, seed + 1))),
    board(0, 0.3, z, half - 0.11, 0.02, deep - 0.06, grain(0, seed + 2)),
    ...[-1, 1].map((sx) => board(sx * (half - 0.04), (over + 0.015) / 2, post, 0.03, (over + 0.015) / 2, 0.03, grain(1, seed + 3))),
    awning(roof.half, [bz, by], [fz, fy], 5, stripe, CREAM),
  )
}

/** The bench's solid body (you stand in front of it; the posts are inside it). */
const BENCH_BODY: StationLook['body'] = [{ half: [BENCH.half, BENCH.top / 2, BENCH.deep + 0.06], at: [0, BENCH.top / 2, BENCH.z - 0.04] }]

const still = (frame: Shape, things: Shape): Structure<StationPart> => ({
  frame: { shape: frame, material: { roughness: 0.85 } },
  // (what is set out on the bench stands in the awning's shade: it casts nothing of its own)
  things: { shape: things, material: { roughness: 0.55 }, castShadow: false },
})

/** A round thing on the bench: a profile [radius, height over the bench's top] turned round (x, z). What stands on the
 *  bench or a shelf starts at its foot's rim, not on its axis: its underside is never seen, and is not built. */
const turned = (x: number, z: number, profile: [number, number][], seg: number, paint: (y: number, r: number) => V3) =>
  lathe(
    profile.map(([r, y]): [number, number] => [r, BENCH.top + y]),
    { seg, steps: 1 },
  )
    .paint((px, py, pz) => paint(py - BENCH.top, Math.hypot(px, pz)), 0)
    .place([x, 0, z])

/** A round thing whose top is flat or sinks (a full bowl, a pot of soup, a pizza): as `turned`, for a profile that comes
 *  back in level or lower than it went out (a lathe turns each ring to its spine, and there is none across a flat top). */
const dish = (x: number, z: number, profile: [number, number][], seg: number, paint: (y: number, r: number) => V3) =>
  spin(
    profile.map(([r, y]): [number, number] => [r, BENCH.top + y]),
    seg,
  )
    .paint((px, py, pz) => paint(py - BENCH.top, Math.hypot(px, pz)), 0)
    .place([x, 0, z])

/** A small round thing lying on the bench (an egg, a tomato, a lemon): `r` across, `h` half its height, at (x, z), its
 *  lowest point pressed two millimetres into what it lies on, `up` over the bench's top. With `long`, half its length
 *  along the bench's depth (a cucumber, a loaf). */
function lying(x: number, z: number, r: number, h: number, up: number, colour: V3, seg = 6, long = r): Shape {
  const s = ellipsoid(r, h, long, seg, 3).paint(() => colour, 0)
  let low = Infinity
  for (let k = 1; k < s.p.length; k += 3) low = Math.min(low, s.p[k])
  return s.place([x, BENCH.top + up - 0.002 - low, z])
}

const BOWL = rgb(0xc99a62)
const BOWL_DARK = rgb(0x9a6f42)
const LEAF = rgb(0x5a9a3c)
const LEAF_LIGHT = rgb(0x9fd06a)
const TOMATO = rgb(0xe0402c)
const EGG = rgb(0xf3e6cf)
const WHITE = rgb(0xf4f1ea)

// ───────────────────────────── the salad bar ─────────────────────────────

/** Where the salad bar's big bowl stands on its bench, and how high its salad is heaped. */
const SALAD_BOWL = { x: -0.32, z: -0.02, r: 0.2, heap: 0.17 } as const

/** The salad bar: a wooden bowl heaped with salad, a small bowl of eggs, a head of lettuce and two tomatoes on a
 *  chopping board, under a green awning. */
function saladBar(): Structure<StationPart> {
  const b = SALAD_BOWL
  const salad = turned(
    b.x,
    b.z,
    [
      [b.r * 0.5, 0],
      [b.r, 0.13],
      [b.r - 0.02, 0.13],
      [b.r * 0.55, b.heap - 0.02],
      [0, b.heap],
    ],
    10,
    (y, r) => (y < 0.128 || r > b.r - 0.01 ? mix(BOWL, BOWL_DARK, 1 - y / 0.13) : LEAF),
  ).paint((x, y, z) => (y > BENCH.top + 0.135 ? mix(LEAF, noise3(x * 40, y * 40, z * 40, 7) > 0.15 ? TOMATO : LEAF_LIGHT, 0.75 * Math.abs(noise3(x * 31, y * 31, z * 31, 3))) : null), 0)
  const eggs = turned(
    0.12,
    0.08,
    [
      [0.06, 0],
      [0.115, 0.07],
      [0.1, 0.07],
      [0, 0.04],
    ],
    8,
    () => WHITE,
  )
  return still(
    bench(rgb(0x5c9a4a), 110),
    merge(
      salad,
      eggs,
      // three eggs in the small bowl, round its middle
      ...[90, 210, 330].map((deg) => lying(0.12 + 0.036 * Math.cos((deg * Math.PI) / 180), 0.08 + 0.036 * Math.sin((deg * Math.PI) / 180), 0.03, 0.036, 0.047, EGG, 5)),
      lying(-0.02, -0.2, 0.085, 0.07, 0, LEAF_LIGHT),
      board(0.5, BENCH.top + 0.01, 0, 0.17, 0.01, 0.12, grain(0, 114)),
      lying(0.44, -0.03, 0.05, 0.043, 0.02, TOMATO),
      lying(0.57, 0.04, 0.05, 0.043, 0.02, TOMATO),
    ),
  )
}

/** The salad servers: a fork and a spoon standing crossed in the salad, tossing it while the bar works. */
function saladServers(): Shape {
  const arm = (sx: number) => board(0, 0.13, 0, 0.012, 0.15, 0.006, grain(1, 118)).place([sx * 0.02, 0, 0], [0, 0, -sx * 0.5])
  return merge(arm(-1), arm(1))
}

// ───────────────────────────── the juicer ─────────────────────────────

const LEMON = rgb(0xf2d43a)
const JUICE = rgb(0xf0b030)
const GLASS = rgb(0xdfeee8)
const CORK = rgb(0xb98a55)

/** A bottle on the bench at (x, z): filled to its shoulder with `fill`, a cork in its neck. 30 triangles. */
const bottleAt = (x: number, z: number, fill: V3) =>
  turned(
    x,
    z,
    [
      [0.04, 0],
      [0.04, 0.12],
      [0.016, 0.18],
      [0, 0.2],
    ],
    6,
    (y) => (y > 0.15 ? CORK : fill),
  )

/** Where the juicer's press stands on its bench: its post, and the cone the lemons are pressed on. */
const PRESS = { x: -0.5, z: -0.05, top: 0.4, cone: 0.17 } as const

/** The juicer: a wooden press with a reamer cone under its arm, a glass jug of juice, lemons waiting and two bottles
 *  filled, under an orange awning. */
function juicer(): Structure<StationPart> {
  const p = PRESS
  return still(
    bench(rgb(0xe8922e), 120),
    merge(
      // the press: a base, the post its arm turns on, and the cone
      board(p.x + 0.15, BENCH.top + 0.02, p.z, 0.2, 0.02, 0.14, grain(0, 121)),
      board(p.x, BENCH.top + p.top / 2, p.z, 0.025, p.top / 2, 0.03, grain(1, 122)),
      turned(
        p.x + p.cone,
        p.z,
        [
          [0.07, 0.035],
          [0.05, 0.07],
          [0, 0.14],
        ],
        8,
        () => WHITE,
      ),
      // a jug of juice
      turned(
        0.08,
        0.02,
        [
          [0.07, 0],
          [0.085, 0.09],
          [0.06, 0.17],
          [0, 0.17],
        ],
        8,
        (y, r) => (y > 0.135 && r > 0.03 ? GLASS : JUICE),
      ),
      lying(0.34, 0.1, 0.04, 0.036, 0, LEMON),
      lying(0.45, 0.03, 0.04, 0.036, 0, LEMON),
      lying(0.36, -0.06, 0.04, 0.036, 0, LEMON),
      bottleAt(0.62, -0.2, JUICE),
      bottleAt(0.5, -0.24, JUICE),
    ),
  )
}

/** The press's arm, built round its hinge on the post: a bar out over the cone and the block that presses down on it. */
function pressArm(): Shape {
  return merge(board(0.2, 0, 0, 0.24, 0.016, 0.022, grain(0, 124)), board(PRESS.cone, -0.05, 0, 0.055, 0.035, 0.055, grain(0, 125)))
}

// ───────────────────────────── the yeast shelf ─────────────────────────────

const STARTER = rgb(0xe8d9b0)
const LINEN = rgb(0xe9e2d0)
const BLUE = rgb(0x4f78b0)

/** A jar of starter with a cloth tied over it, `up` over the bench's top (on a shelf). 30 triangles. */
const starterJar = (x: number, z: number, up: number, band: V3) =>
  turned(
    x,
    z,
    [
      [0.045, up],
      [0.05, up + 0.08],
      [0.054, up + 0.095],
      [0, up + 0.115],
    ],
    6,
    (y) => (y - up > 0.09 ? LINEN : y - up > 0.07 ? band : STARTER),
  )

/** Where the yeast shelf's working jar stands on its bench (the one whose cloth rises), and how tall it is. */
const BIG_JAR = { x: -0.34, z: 0.06, r: 0.075, h: 0.14 } as const
/** The shelf behind it: how high its two boards are over the bench's top. */
const SHELF = { z: -0.22, low: 0.2, high: 0.4 } as const

/** The yeast shelf: a small shelf of starter jars under their cloths, the big jar at work in front of it, a bag of
 *  sugar and a spoon, under a yellow awning. */
function yeastShelf(): Structure<StationPart> {
  const j = BIG_JAR
  const s = SHELF
  return still(
    bench(rgb(0xe3c25a), 130),
    merge(
      ...[-1, 1].map((sx) => board(sx * 0.52, BENCH.top + (s.high + 0.012) / 2, s.z, 0.015, (s.high + 0.012) / 2, 0.1, grain(1, 131))),
      board(0, BENCH.top + s.low, s.z, 0.52, 0.012, 0.1, grain(0, 132)),
      board(0, BENCH.top + s.high, s.z, 0.54, 0.012, 0.1, grain(0, 133)),
      starterJar(-0.3, s.z, s.low + 0.01, BLUE),
      starterJar(0.25, s.z, s.low + 0.01, TOMATO),
      starterJar(-0.05, s.z, s.high + 0.01, TOMATO),
      starterJar(0.34, s.z, s.high + 0.01, BLUE),
      // the big jar, its starter up to the brim
      turned(
        j.x,
        j.z,
        [
          [j.r - 0.006, 0],
          [j.r, j.h],
          [0, j.h],
        ],
        8,
        (y) => (y > j.h - 0.03 ? STARTER : mix(STARTER, WHITE, 0.45)),
      ),
      // a bag of sugar and the spoon
      lying(0.2, 0.08, 0.075, 0.07, 0, WHITE),
      board(0.5, BENCH.top + 0.008, 0.1, 0.012, 0.008, 0.11, grain(2, 134)),
    ),
  )
}

/** The big jar's cloth, built round the middle of the jar's mouth: it rises and sinks as the starter breathes. */
function starterCloth(): Shape {
  const r = BIG_JAR.r + 0.008
  return lathe(
    [
      [0, -0.022],
      [r, -0.022],
      [r, 0.004],
      [r * 0.6, 0.02],
      [0, 0.026],
    ],
    { seg: 8, steps: 1 },
  ).paint((_x, y) => (y < -0.004 ? BLUE : LINEN), 0)
}

// ───────────────────────────── the vinegar cask ─────────────────────────────

const OAK = rgb(0x9a6b3c)
const HOOP = rgb(0x4a4d50)
const VINEGAR = rgb(0xb5651d)

/** Where the cask lies on its bench (along the bench, on a cradle): its middle, how long and how thick it is. */
const CASK = { x: -0.28, z: -0.05, half: 0.26, r: 0.17, up: 0.06 } as const

/** The vinegar cask: an oak cask on its cradle with a tap in its head, a jug under the tap, two bottles drawn and a
 *  bag of sugar, under a plum awning. */
function vinegarCask(): Structure<StationPart> {
  const c = CASK
  // turned upright (its staves in grain, an iron hoop a third of the way from each head), then laid along the bench
  const cask = lathe(
    [
      [0, -c.half],
      [c.r * 0.78, -c.half],
      [c.r * 0.97, -c.half * 0.42],
      [c.r, 0],
      [c.r * 0.97, c.half * 0.42],
      [c.r * 0.78, c.half],
      [0, c.half],
    ],
    { seg: 10, steps: 1 },
  )
    .paint((_x, y) => (Math.abs(Math.abs(y) - c.half * 0.42) < 0.01 ? HOOP : mix(OAK, BOWL_DARK, Math.abs(y) / c.half > 0.9 ? 0.6 : 0)), 0)
    .place([c.x, BENCH.top + c.up + c.r, c.z], [0, 0, Math.PI / 2])
  return still(
    bench(rgb(0x8e4a6a), 140),
    merge(
      cask,
      ...[-1, 1].map((sx) => board(c.x + sx * c.half * 0.6, BENCH.top + 0.045, c.z, 0.025, 0.045, 0.15, grain(2, 141))),
      // the tap in its head, and the jug it drips into
      board(c.x + c.half + 0.02, BENCH.top + c.up + 0.05, c.z, 0.035, 0.012, 0.012, HOOP),
      turned(
        c.x + c.half + 0.09,
        c.z,
        [
          [0.05, 0],
          [0.06, 0.06],
          [0.042, 0.1],
          [0, 0.1],
        ],
        8,
        (y, r) => (y > 0.08 && r < 0.03 ? VINEGAR : GLASS),
      ),
      bottleAt(0.46, -0.2, VINEGAR),
      bottleAt(0.6, -0.12, VINEGAR),
      lying(0.5, 0.1, 0.075, 0.07, 0, WHITE),
    ),
  )
}

/** The bung in the top of the cask, built round where it sits: it lifts as the cask breathes. */
function caskBung(): Shape {
  return lathe(
    [
      [0, -0.012],
      [0.026, -0.012],
      [0.03, 0.03],
      [0, 0.036],
    ],
    { seg: 6, steps: 1 },
  ).paint(() => CORK, 0)
}

// ───────────────────────────── the pickling bench ─────────────────────────────

const PICKLE = rgb(0x6f9a3e)
const STONEWARE = rgb(0xcbbf9f)
const BRINE = rgb(0xa9b77a)
const STONE = rgb(0x8c8b86)

/** A big preserving jar on the bench: packed with `fill` up to its shoulder, a lid on it. 35 triangles. */
const picklingJar = (x: number, z: number, fill: V3, lid: V3) =>
  turned(
    x,
    z,
    [
      [0.07, 0],
      [0.075, 0.13],
      [0.058, 0.17],
      [0, 0.185],
    ],
    7,
    (y) => (y > 0.15 ? lid : y > 0.125 ? GLASS : fill),
  )

/** Where the pickling crock stands on its bench, how wide and how tall. */
const CROCK = { x: -0.42, z: 0, r: 0.11, h: 0.16 } as const

/** The pickling bench: a stoneware crock with a stone pressing down what is in it, three jars packed and lidded,
 *  cucumbers and a tomato on a board, under a teal awning. */
function picklingBench(): Structure<StationPart> {
  const c = CROCK
  return still(
    bench(rgb(0x3f8f8a), 150),
    merge(
      turned(
        c.x,
        c.z,
        [
          [c.r * 0.82, 0],
          [c.r, c.h * 0.6],
          [c.r * 0.9, c.h],
          [0, c.h],
        ],
        8,
        (y, r) => (y > c.h - 0.005 && r < c.r * 0.8 ? BRINE : y > c.h * 0.55 && y < c.h * 0.7 ? BLUE : STONEWARE),
      ),
      picklingJar(-0.12, -0.18, PICKLE, CORK),
      picklingJar(0.06, -0.2, TOMATO, CORK),
      picklingJar(0.62, -0.18, PICKLE, CORK),
      board(0.3, BENCH.top + 0.01, 0.05, 0.2, 0.01, 0.13, grain(0, 151)),
      lying(0.2, 0.02, 0.03, 0.028, 0.02, PICKLE, 5, 0.09),
      lying(0.28, 0.07, 0.03, 0.028, 0.02, PICKLE, 5, 0.085),
      lying(0.36, 0.0, 0.03, 0.028, 0.02, LEAF, 5, 0.09),
      lying(0.44, 0.1, 0.05, 0.043, 0.02, TOMATO),
    ),
  )
}

/** The stone that weighs the crock's pickles down, built round where it rests on them. */
function crockStone(): Shape {
  const r = CROCK.r * 0.62
  return lathe(
    [
      [0, -0.014],
      [r, -0.014],
      [r * 1.05, 0.012],
      [r * 0.6, 0.03],
      [0, 0.032],
    ],
    { seg: 8, steps: 1 },
  ).paint(() => STONE, 0)
}

// ───────────────────────────── the sandwich bar ─────────────────────────────

const CRUST = rgb(0xb9783a)
const CRUMB = rgb(0xf0dfb8)
const YOLK = rgb(0xf0c040)
const STEEL = rgb(0xb9bec4)

/** A sandwich on the bench at (x, z), `up` over its top: two slices and what is between them. 36 triangles. */
const sandwichAt = (x: number, z: number, up: number) =>
  merge(
    board(x, BENCH.top + up + 0.012, z, 0.055, 0.012, 0.055, CRUMB),
    board(x, BENCH.top + up + 0.03, z, 0.058, 0.007, 0.058, (px, _y, pz) => (Math.abs(px - x) > 0.05 || Math.abs(pz - z) > 0.05 ? LEAF_LIGHT : YOLK)),
    board(x, BENCH.top + up + 0.048, z, 0.055, 0.012, 0.055, (_x, y) => (y > BENCH.top + up + 0.055 ? CRUST : CRUMB)),
  )

/** Where the sandwich bar's bread board lies, and the loaf on it. */
const BREAD_BOARD = { x: -0.36, z: 0, thick: 0.024, loaf: -0.44 } as const

/** The sandwich bar: a loaf on a bread board, two sandwiches on a plate, a bowl of egg salad, a lettuce and a tomato,
 *  under a red awning. */
function sandwichBar(): Structure<StationPart> {
  const b = BREAD_BOARD
  return still(
    bench(rgb(0xc9463a), 160),
    merge(
      board(b.x, BENCH.top + b.thick / 2, b.z, 0.26, b.thick / 2, 0.17, grain(0, 161)),
      lying(b.loaf, b.z, 0.075, 0.055, b.thick, CRUST, 8, 0.14),
      // a plate with two sandwiches
      turned(
        0.2,
        0.05,
        [
          [0.11, 0],
          [0.15, 0.016],
          [0, 0.012],
        ],
        10,
        () => WHITE,
      ),
      sandwichAt(0.14, 0.05, 0.01),
      sandwichAt(0.27, 0.05, 0.01),
      // the egg salad that goes in
      turned(
        0.6,
        -0.02,
        [
          [0.06, 0],
          [0.11, 0.07],
          [0.095, 0.07],
          [0, 0.085],
        ],
        8,
        (y, r) => (y > 0.068 && r < 0.1 ? mix(YOLK, WHITE, 0.4) : BOWL),
      ),
      lying(0.48, -0.22, 0.075, 0.062, 0, LEAF_LIGHT),
      lying(0.66, -0.24, 0.05, 0.043, 0, TOMATO),
    ),
  )
}

/** The bread knife, built round the middle of its blade's edge: it lies on the board, and saws at the loaf. */
function breadKnife(): Shape {
  return merge(board(0, 0.016, 0.03, 0.004, 0.018, 0.12, STEEL), board(0, 0.018, -0.14, 0.009, 0.013, 0.05, BOWL_DARK))
}

// ───────────────────────────── the soup pot ─────────────────────────────

const EMBER = rgb(0xf07a24)
const COPPER = rgb(0xc8763c)
const COPPER_LIGHT = rgb(0xe6a468)
const TOMATO_SOUP = rgb(0xd8432a)
const PUMPKIN = rgb(0xf08a24)
const MUSHROOM = rgb(0xb0703f)

/** Where the soup pot stands on its bench: its middle, its rim, how high its foot and its soup are. */
const POT = { x: -0.34, z: -0.05, r: 0.19, foot: 0.06, soup: 0.28, rim: 0.31 } as const

/** A bowl of soup set out on the bench at (x, z). 24 triangles. */
const soupAt = (x: number, z: number, soup: V3) =>
  dish(
    x,
    z,
    [
      [0.04, 0],
      [0.09, 0.055],
      [0, 0.045],
    ],
    8,
    (y, r) => (y > 0.04 && r < 0.05 ? soup : WHITE),
  )

/** The soup pot: a copper pot of tomato soup over a pan of embers, two bowls served, a pumpkin, a tomato and a mushroom
 *  waiting, under a blue awning. */
function soupPot(): Structure<StationPart> {
  const p = POT
  return still(
    bench(rgb(0x4a78b4), 170),
    merge(
      // the pan of embers, glowing round the pot's foot
      dish(
        p.x,
        p.z,
        [
          [0.2, 0],
          [0.235, 0.05],
          [0.21, 0.07],
          [0, 0.07],
        ],
        8,
        (y) => (y > 0.06 ? EMBER : HOOP),
      ),
      dish(
        p.x,
        p.z,
        [
          [p.r * 0.75, p.foot],
          [p.r, p.foot + 0.07],
          [p.r * 0.97, p.rim],
          [p.r * 0.88, p.rim],
          [p.r * 0.86, p.soup],
          [0, p.soup],
        ],
        10,
        (y, r) => (r < p.r * 0.87 && y > p.soup - 0.01 ? TOMATO_SOUP : mix(COPPER, COPPER_LIGHT, y / p.rim)),
      ),
      // its two handles
      ...[-1, 1].map((sx) => board(p.x + sx * (p.r + 0.02), BENCH.top + 0.24, p.z, 0.035, 0.012, 0.05, HOOP)),
      soupAt(0.12, 0.12, TOMATO_SOUP),
      soupAt(0.36, 0.14, PUMPKIN),
      lying(0.28, -0.17, 0.12, 0.09, 0, PUMPKIN, 7),
      lying(0.52, -0.12, 0.05, 0.043, 0, TOMATO, 5),
      lying(0.64, 0.02, 0.045, 0.035, 0, MUSHROOM, 5),
    ),
  )
}

/** The ladle, built round where it goes into the soup: it leans on the pot's rim, and stirs. */
function soupLadle(): Shape {
  const grip = board(0, 0.17, 0, 0.012, 0.2, 0.008, grain(1, 172))
  const hook = board(0.024, 0.37, 0, 0.03, 0.012, 0.008, grain(1, 173))
  return merge(grip, hook).place([0, 0, 0], [0, 0, -0.42])
}

// ───────────────────────────── the pizza oven ─────────────────────────────

const CLAY = rgb(0xd9a679)
const CLAY_DARK = rgb(0xa8704a)
const BRICK = rgb(0xb4553a)
const SOOT = rgb(0x2a1c16)
const CHEESE = rgb(0xf5c04a)

/** Where the pizza oven's dome stands on its bench, how big it is, and which way its mouth looks (a turn from the front
 *  towards the bench's middle: the peel goes in along it). */
const DOME = { x: -0.42, z: -0.09, r: 0.26, h: 0.31, turn: 0.72 } as const

/** A pizza lying at (x, z), `up` over the bench's top. 24 triangles. */
const pizzaAt = (x: number, z: number, up: number, r: number) =>
  dish(
    x,
    z,
    [
      [r, up],
      [r * 0.86, up + 0.022],
      [0, up + 0.016],
    ],
    8,
    (y) => (y > up + 0.018 ? CRUST : y > up + 0.01 ? CHEESE : CRUST),
  )

/** The pizza oven: a clay dome with a brick mouth, a fire in it, and a short chimney; a baked pizza on a board, two balls
 *  of dough and a tomato, under a brown awning. */
function pizzaOven(): Structure<StationPart> {
  const d = DOME
  // the mouth, built facing the front and turned with the oven: two jambs and a lintel round the dark, embers in it
  const mouth = merge(
    ...[-1, 1].map((sx) => board(sx * 0.125, 0.075, 0, 0.03, 0.077, 0.045, BRICK)),
    board(0, 0.175, 0, 0.155, 0.027, 0.045, BRICK),
    board(0, 0.075, -0.012, 0.1, 0.077, 0.02, (_x, y) => (y < 0.02 ? EMBER : SOOT)),
  )
    .place([0, BENCH.top - 0.002, d.r - 0.015])
    .place([d.x, 0, d.z], [0, d.turn, 0])
  return still(
    bench(rgb(0x8a5a3a), 180),
    merge(
      dish(
        d.x,
        d.z,
        [
          [d.r, 0],
          [d.r * 0.97, d.h * 0.4],
          [d.r * 0.7, d.h * 0.8],
          [0, d.h],
        ],
        10,
        (y) => mix(CLAY_DARK, CLAY, Math.min(1, 0.25 + y / 0.2)),
      ),
      mouth,
      board(d.x, BENCH.top + d.h + 0.03, d.z - 0.05, 0.045, 0.07, 0.045, BRICK),
      board(0.5, BENCH.top + 0.01, 0.0, 0.17, 0.01, 0.17, grain(0, 181)),
      pizzaAt(0.5, 0.0, 0.02, 0.145),
      lying(0.12, -0.24, 0.06, 0.045, 0, CRUMB, 6),
      lying(0.27, -0.26, 0.06, 0.045, 0, CRUMB, 6),
      lying(0.7, -0.27, 0.05, 0.043, 0, TOMATO, 5),
    ),
  )
}

/** The peel with a pizza on it, built round the pizza's middle with the oven's mouth towards -z: it lies on the bench
 *  before the mouth, its handle towards you, and slides the pizza in. */
function pizzaPeel(): Shape {
  const pie = pizzaAt(0, 0, 0.012, 0.095).place([0, -BENCH.top, 0])
  return merge(board(0, 0.006, 0, 0.1, 0.008, 0.1, grain(2, 182)), board(0, 0.006, 0.2, 0.014, 0.008, 0.12, grain(2, 183)), pie).place([0, 0, 0], [0, DOME.turn, 0])
}
/** How far from the dome's middle the peel's pizza lies at rest. */
const PEEL = 0.41

// ───────────────────────────── the nut roaster ─────────────────────────────

const IRON = rgb(0x3d4246)
const IRON_LIGHT = rgb(0x6b7278)
const KRAFT = rgb(0xd2a56c)
const PEANUT = rgb(0xd9ab66)
const KERNEL = rgb(0xf5c038)
const SEEDS = rgb(0x3a322b)

/** Where the roaster's drum turns: its middle, how high its axle is over the bench, its radius, and half its length. */
const DRUM = { x: -0.32, z: -0.05, up: 0.27, r: 0.135, half: 0.2 } as const

/** A small paper cone's worth of a roasted thing, in a cup of brown paper on the bench at (x, z). 24 triangles. */
const cupOf = (x: number, z: number, band: V3, fill: V3) =>
  dish(
    x,
    z,
    [
      [0.045, 0],
      [0.07, 0.12],
      [0, 0.135],
    ],
    8,
    (y, r) => (r < 0.03 && y > 0.1 ? fill : y > 0.1 ? band : KRAFT),
  )

/** The nut roaster: a pan of embers on the bench, two iron stands that hold the drum over it, three paper cups of what it
 *  roasted and two nuts dropped beside them, under a green awning. */
function nutRoaster(): Structure<StationPart> {
  const d = DRUM
  return still(
    bench(rgb(0x5f8f4a), 190),
    merge(
      // the pan, and the embers heaped in it
      board(d.x, BENCH.top + 0.03, d.z, 0.21, 0.032, 0.12, IRON),
      board(d.x, BENCH.top + 0.066, d.z, 0.185, 0.012, 0.095, (x, _y, z) => (Math.sin(x * 90) * Math.sin(z * 90) > 0 ? EMBER : TOMATO)),
      ...[-1, 1].map((sx) => board(d.x + sx * (d.half + 0.035), BENCH.top + d.up / 2, d.z, 0.012, d.up / 2 + 0.022, 0.035, IRON_LIGHT)),
      cupOf(0.2, 0.1, rgb(0xf0b429), SEEDS),
      cupOf(0.39, 0.02, rgb(0x4f9a4a), KERNEL),
      cupOf(0.58, 0.1, rgb(0xc8402f), PEANUT),
      lying(0.33, 0.2, 0.017, 0.015, 0, PEANUT, 5, 0.032),
      lying(0.47, 0.22, 0.017, 0.015, 0, PEANUT, 5, 0.032),
    ),
  )
}

/** The drum on its axle, built round its middle: a copper barrel, its lid, and the crank that turns it. */
function roasterDrum(): Shape {
  const d = DRUM
  const barrel = spin(
    [
      [0, -d.half],
      [d.r, -d.half],
      [d.r, d.half],
      [0, d.half],
    ],
    6,
  )
    .paint((x, _y, z) => (Math.hypot(x, z) < d.r * 0.5 ? IRON : COPPER), 0)
    .place([0, 0, 0], [0, 0, Math.PI / 2])
  return merge(
    barrel,
    // its lid, that shows it turn
    board(0, d.r * 0.88, 0, 0.075, 0.014, 0.05, IRON_LIGHT),
    board(0.02, 0, 0, d.half + 0.09, 0.01, 0.01, IRON_LIGHT),
    board(d.half + 0.105, 0.05, 0, 0.01, 0.07, 0.014, OAK),
  )
}

// ───────────────────────────── the snack maker ─────────────────────────────

const PUFF = rgb(0xf8d050)
const PUFF_LIGHT = rgb(0xfbe08a)
const STEEL_DARK = rgb(0x7f8890)
const RED = rgb(0xcf3f2f)

/** Where the snack maker's barrel lies on its bench: its middle, how high its axis is, its radius, half its length (its
 *  narrow mouth towards the bench's middle), and the crate the puffs fall into. */
const EXTRUDER = { x: -0.34, z: -0.05, up: 0.2, r: 0.075, half: 0.25, crate: 0.24 } as const

/** The snack maker: a steel barrel on two feet with a red heater round it, a funnel of cornmeal on its back, the crate
 *  before its mouth heaped with golden puffs, and two bags filled, under a yellow awning. */
function snackMaker(): Structure<StationPart> {
  const e = EXTRUDER
  const barrel = lathe(
    [
      [0, -e.half],
      [e.r, -e.half],
      [e.r, e.half * 0.55],
      [e.r * 0.45, e.half * 0.8],
      [e.r * 0.45, e.half],
      [0, e.half],
    ],
    { seg: 6, steps: 1 },
  )
    .paint((_x, y) => (y > e.half * 0.6 ? COPPER : Math.abs(y) < e.half * 0.4 ? STEEL_DARK : STEEL), 0)
    // (its mouth, the last ring, looks along +x)
    .place([0, 0, 0], [0, 0, -Math.PI / 2])
    .place([e.x, BENCH.top + e.up, e.z])
  const at = (dx: number, dz: number, up: number, r: number) => lying(e.crate + dx, e.z + dz, r, r, up, up > 0.085 ? PUFF_LIGHT : PUFF, 5)
  const bagAt = (x: number, z: number, stripe: V3) =>
    merge(
      board(x, BENCH.top + 0.07, z, 0.05, 0.072, 0.035, (_x, y) => (y > BENCH.top + 0.1 ? WHITE : stripe)),
      board(x, BENCH.top + 0.15, z, 0.036, 0.012, 0.024, PUFF),
    )
  return still(
    bench(rgb(0xe0a92e), 200),
    merge(
      barrel,
      // the heater round it, its two feet, the motor behind it
      board(e.x, BENCH.top + e.up, e.z, 0.075, e.r + 0.012, e.r + 0.012, RED),
      ...[-0.17, 0.09].map((dx) => board(e.x + dx, BENCH.top + 0.065, e.z, 0.02, 0.07, 0.055, STEEL_DARK)),
      board(e.x - e.half - 0.05, BENCH.top + 0.14, e.z, 0.055, 0.142, 0.09, RED),
      // the funnel, full of cornmeal
      dish(
        e.x - 0.15,
        e.z,
        [
          [0.03, e.up + 0.05],
          [0.03, e.up + 0.1],
          [0.11, e.up + 0.2],
          [0.095, e.up + 0.2],
          [0, e.up + 0.215],
        ],
        6,
        (y, r) => (r < 0.1 && y > e.up + 0.19 ? PUFF_LIGHT : STEEL),
      ),
      // the crate, and the puffs in it
      board(e.crate, BENCH.top + 0.04, e.z, 0.12, 0.042, 0.14, grain(0, 201)),
      at(-0.05, 0.06, 0.08, 0.035),
      at(0.045, 0.07, 0.08, 0.036),
      at(0.05, -0.03, 0.08, 0.034),
      at(-0.045, -0.04, 0.08, 0.036),
      at(0.0, 0.015, 0.088, 0.046),
      bagAt(0.5, 0.06, RED),
      bagAt(0.65, -0.02, BLUE),
    ),
  )
}

/** The cutter before the barrel's mouth, built round its axle: a wheel of four blades that cuts what comes out. */
function snackCutter(): Shape {
  const blades = [0, 1].map((k) => board(0, 0, 0, 0.006, 0.085, 0.014, STEEL).place([0, 0, 0], [(k * Math.PI) / 2, 0, 0]))
  return merge(board(0, 0, 0, 0.014, 0.02, 0.02, RED), ...blades)
}

// ───────────────────────────── the stations ─────────────────────────────

export const STATIONS: Record<StationId, StationLook> = {
  salads: {
    still: saladBar,
    pivot: [SALAD_BOWL.x, BENCH.top + SALAD_BOWL.heap - 0.07, SALAD_BOWL.z],
    mover: saladServers,
    // the servers rock from side to side and lift a little, tossing
    move(part, k, t) {
      part.rotation.z = Math.sin(t * 4.2) * 0.3 * k
      part.rotation.x = Math.sin(t * 2.1) * 0.18 * k
      part.position.y = Math.abs(Math.sin(t * 4.2)) * 0.03 * k
    },
    body: BENCH_BODY,
  },
  juicer: {
    still: juicer,
    pivot: [PRESS.x, BENCH.top + PRESS.top - 0.02, PRESS.z],
    mover: pressArm,
    // the arm rests raised, and pumps down onto the cone while it squeezes
    move(part, k, t) {
      part.rotation.z = 0.3 - 0.42 * k * (0.5 + 0.5 * Math.sin(t * 3.4))
    },
    body: BENCH_BODY,
  },
  starter: {
    still: yeastShelf,
    pivot: [BIG_JAR.x, BENCH.top + BIG_JAR.h + 0.018, BIG_JAR.z],
    mover: starterCloth,
    // the cloth swells and sinks slowly: the starter under it is alive
    move(part, k, t) {
      const breath = 0.5 + 0.5 * Math.sin(t * 2.2)
      part.position.y = 0.016 * k * breath
      part.scale.setScalar(1 + 0.04 * k * breath)
    },
    body: BENCH_BODY,
  },
  cask: {
    still: vinegarCask,
    pivot: [CASK.x, BENCH.top + CASK.up + 2 * CASK.r, CASK.z],
    mover: caskBung,
    // the bung lifts and settles as the cask works, turning a little
    move(part, k, t) {
      part.position.y = 0.014 * k * Math.abs(Math.sin(t * 2.6))
      part.rotation.y = 0.5 * k * Math.sin(t * 1.3)
    },
    body: BENCH_BODY,
  },
  pickler: {
    still: picklingBench,
    pivot: [CROCK.x, BENCH.top + CROCK.h + 0.01, CROCK.z],
    mover: crockStone,
    // the stone is pressed down and let up, slowly, turning a little
    move(part, k, t) {
      part.position.y = -0.012 * k * (0.5 + 0.5 * Math.sin(t * 1.8))
      part.rotation.y = 0.3 * k * Math.sin(t * 0.9)
    },
    body: BENCH_BODY,
  },
  sandwiches: {
    still: sandwichBar,
    pivot: [BREAD_BOARD.x + 0.12, BENCH.top + BREAD_BOARD.thick, BREAD_BOARD.z],
    mover: breadKnife,
    // the knife goes over to the loaf, up onto it, and saws
    move(part, k, t) {
      part.position.x = -0.13 * k
      part.position.y = 0.1 * k - 0.012 * k * (0.5 + 0.5 * Math.sin(t * 3.5))
      part.position.z = 0.05 * k * Math.sin(t * 7)
    },
    body: BENCH_BODY,
  },
  soups: {
    still: soupPot,
    pivot: [POT.x, BENCH.top + POT.soup - 0.01, POT.z],
    mover: soupLadle,
    // the ladle goes slowly round the pot, leaning on its rim all the way
    move(part, k, t) {
      part.rotation.y = t * 1.6
      part.position.y = 0.01 * k * Math.sin(t * 3.2)
    },
    body: BENCH_BODY,
  },
  pizzas: {
    still: pizzaOven,
    pivot: [DOME.x + Math.sin(DOME.turn) * PEEL, BENCH.top, DOME.z + Math.cos(DOME.turn) * PEEL],
    mover: pizzaPeel,
    // the peel slides in at the mouth, waits there, and comes out again
    move(part, k, t) {
      const into = 0.13 * k * Math.min(1, Math.max(0, 0.5 + 0.9 * Math.sin(t * 1.3)))
      part.position.x = -Math.sin(DOME.turn) * into
      part.position.z = -Math.cos(DOME.turn) * into
    },
    body: BENCH_BODY,
  },
  roaster: {
    still: nutRoaster,
    pivot: [DRUM.x, BENCH.top + DRUM.up, DRUM.z],
    mover: roasterDrum,
    // the drum goes round over the embers
    move(part, _k, t) {
      part.rotation.x = t * 2.4
    },
    body: BENCH_BODY,
  },
  snacks: {
    still: snackMaker,
    pivot: [EXTRUDER.x + EXTRUDER.half + 0.012, BENCH.top + EXTRUDER.up, EXTRUDER.z],
    mover: snackCutter,
    // the cutter spins before the mouth
    move(part, _k, t) {
      part.rotation.x = t * 6
    },
    body: BENCH_BODY,
  },
}
export const STATION_IDS = Object.keys(STATIONS) as StationId[]

/** A station whole, its moving part at rest in its place (for the gallery and the checks). */
export function stationWhole(id: StationId): Structure<StationPart | 'mover'> {
  const look = STATIONS[id]
  return { ...look.still(), mover: { shape: look.mover().place(look.pivot), material: { roughness: 0.7 } } }
}
