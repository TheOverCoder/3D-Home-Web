import { ellipsoid, loft, merge, rgb, Shape, smoothstep, spin, tube, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import { mix } from '../structures'
import { tone } from '../wildsKit'
import { COTTAGE_ROOM, CREAM, HIGH, HX, HZ, OAK, OAK_DARK, OAK_LIGHT, plain, roomOf, WINDOW, type RoomDef, type RoomSolid, type Stand } from './kit'

// Yosef's room, the potter's. From the door: his kiln in the back corner, a brick bottle up through the ceiling with a
// fire in its mouth and two pots baking in it; his wheel under the window with a jar half made; the jars that came out
// round on the shelf over his head. Down the left wall the drying rack (wet clay at its foot, bone dry over it, fired on
// top); down the right one the glazing bench, his plates over it, clay in blocks under it.
// The cat has found the bench by the kiln.

const CLAY = rgb(0xc4683f)
const BRICK = rgb(0xb25a3a)
const WET = rgb(0x8d6350)
const BONE = rgb(0xdcc6a6)
const GLAZE = rgb(0xf2e6cb)
const OCHRE = rgb(0xdd9a3c)
const TEAL = rgb(0x3f8580)
const IRON = rgb(0x35312e)
const CAT = rgb(0xe59a4c)

// ───────────────────────────── his pots ─────────────────────────────

type Kind = 'jar' | 'vase' | 'bowl' | 'crock' | 'bottle'
/** Each kind's outside from its foot to its lip, for a pot 1 m tall. */
const OUTLINE: Record<Kind, [number, number][]> = {
  jar: [[0.24, 0], [0.4, 0.28], [0.41, 0.56], [0.25, 0.87], [0.34, 1]], // prettier-ignore
  vase: [[0.2, 0], [0.32, 0.3], [0.13, 0.76], [0.22, 1]], // prettier-ignore
  bowl: [[0.4, 0], [0.85, 0.62], [1, 1]], // prettier-ignore
  crock: [[0.4, 0], [0.46, 0.5], [0.42, 1]], // prettier-ignore
  bottle: [[0.26, 0], [0.34, 0.42], [0.11, 0.72], [0.15, 1]], // prettier-ignore
}
/** A pot standing at `at`, `tall` high; dipped: its shoulders and lip in the glaze `dip`. It is dark inside. */
function pot(kind: Kind, tall: number, at: V3, clay: V3, dip: V3 = clay, seg = 8): Shape {
  const out = OUTLINE[kind]
  const lip = out[out.length - 1]
  // (a hair into what it stands on)
  const rings = out.map(([r, y]): [number, number] => [r * tall, y * tall - 0.004])
  return spin([...rings, [0, lip[1] * tall * 0.72]], seg, { paint: (i) => (i >= out.length ? tone(clay, 0.12) : i >= out.length - 2 ? dip : clay) }).place(at)
}

/** A round slab or disc between two heights, its rim sharp. */
const disc = (x: number, z: number, r: number, y0: number, y1: number, color: V3, seg = 12) => tube([[x, y0, z], [x, y1, z]], r, { seg, steps: 1, caps: [true, true] }).fill(color, 0) // prettier-ignore
const rod = (a: V3, b: V3, r: number, color: V3, caps: [boolean, boolean] = [false, false], seg = 5) => tube([a, b], r, { seg, steps: 1, caps }).fill(color, 0)
/** A box without the faces nobody sees: a post's foot and head, or the back of what is set in a wall. */
const post = (x: number, z: number, half: number, high: number, color: V3) => cuboid(box(x - half, x + half, 0, high, z - half, z + half), { color }, (_c, n) => n[1] !== 0)
const backless = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: V3) => cuboid(box(x0, x1, y0, y1, z0, z1), { color }, (_c, n) => n[2] < 0)

// ───────────────────────────── the kiln ─────────────────────────────

/** Where the kiln stands and which way its mouth looks: at whoever is in the doorway. */
const KILN = { at: [1.15, 0, -1.8] as V3, turn: -0.33 }
/** Its outside, [radius, height]: a bottle, its neck through the ceiling. */
const BOTTLE: [number, number][] = [[0.55, 0], [0.57, 0.45], [0.55, 0.9], [0.46, 1.25], [0.31, 1.62], [0.2, 2.05], [0.18, HIGH]] // prettier-ignore
const kilnRadius = (y: number) => {
  const k = Math.max(
    1,
    BOTTLE.findIndex((p) => p[1] >= y),
  )
  const [[r0, y0], [r1, y1]] = [BOTTLE[k - 1], BOTTLE[k]]
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)
}
/** Its mouth: half its width, its sill, where its arch springs from, and how far out the arch and the fire stand. */
const MOUTH = { half: 0.21, sill: 0.34, spring: 0.66, front: 0.68, fire: 0.585 }

function kiln(): Shape[] {
  const out: Shape[] = []
  const m = MOUTH
  // (smoke has blackened its neck)
  out.push(spin(BOTTLE, 14).paint((_x, y) => mix(BRICK, tone(BRICK, 0.5), smoothstep(1.7, 2.6, y)), 0))
  // two iron hoops hold it
  for (const y of [1.22, 1.92]) {
    const r = kilnRadius(y)
    out.push(spin([[r - 0.02, y - 0.035], [r + 0.022, y - 0.005], [r - 0.03, y + 0.045]], 14).fill(IRON, 0)) // prettier-ignore
  }
  // bricks darker and lighter, just proud of it
  const bricks: [number, number, number][] = [
    [-0.95, 0.24, 1.22], [-0.72, 0.6, 0.78], [-0.62, 1.02, 1.2], [0.9, 0.3, 0.8],
    [0.05, 1.44, 1.24], [0.5, 1.66, 1.2], [-0.1, 2.12, 0.75],
  ] // prettier-ignore
  for (const [a, y, k] of bricks) {
    const [r, over, under] = [kilnRadius(y), kilnRadius(y + 0.04), kilnRadius(y - 0.04)]
    out.push(backless(-0.08, 0.08, -0.04, 0.04, -0.05, 0.016, tone(BRICK, k)).place([Math.sin(a) * r, y, Math.cos(a) * r], [Math.atan2(over - under, 0.08), a, 0]))
  }
  // the mouth: a sill, a pier at either side and an arch of seven bricks, standing out of it
  const back = 0.36
  out.push(plain(-m.half - 0.15, m.half + 0.15, 0, m.sill, back, m.front + 0.03, tone(BRICK, 0.9)))
  out.push(plain(-m.half - 0.17, m.half + 0.17, m.sill - 0.05, m.sill, back, m.front + 0.06, tone(CREAM, 0.95)))
  for (const s of [-1, 1]) out.push(backless(s < 0 ? -m.half - 0.13 : m.half, s < 0 ? -m.half : m.half + 0.13, m.sill - 0.01, m.spring, back, m.front, BRICK))
  const n = 7
  const wide = (Math.PI * (m.half + 0.14)) / n / 2
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI
    const r = m.half + 0.065
    out.push(
      backless(-0.066, 0.066, -wide, wide, back, m.front + (k % 2 ? 0 : 0.012), k % 2 ? tone(BRICK, 0.85) : mix(BRICK, CREAM, 0.35)).place([Math.cos(a) * r, m.spring + Math.sin(a) * r, 0], [0, 0, a]),
    )
  }
  // two pots in the fire, dark against it
  out.push(pot('crock', 0.18, [-0.085, m.sill, 0.632], rgb(0x7c2a14), rgb(0x9c3a18), 6), pot('bottle', 0.19, [0.1, m.sill, 0.64], rgb(0x7c2a14), rgb(0x9c3a18), 6))
  // the stone before it, the fire's light on it
  const slab = new Shape()
  const [x0, x1, z0, z1, top] = [-0.46, 0.46, 0.45, 1.02, 0.03]
  slab.add(cuboid(box(x0, x1, 0, top, z0, z1), { color: tone(CREAM, 0.62) }))
  slab.paint((x, _y, z) => mix(rgb(0xf0a45c), tone(CREAM, 0.62), smoothstep(0.1, 0.6, Math.hypot(x * 0.6, z - 0.62))), 0)
  out.push(slab)
  return out.map((s) => s.place(KILN.at, [0, KILN.turn, 0]))
}

/** The fire that fills the kiln's mouth: white-gold low in the middle, red at its rim. */
function kilnFire(): Shape {
  const m = MOUTH
  const w = m.half + 0.02
  const s = new Shape()
  const [low, mid, rim] = [rgb(0xffd873), rgb(0xf9902c), rgb(0xc8401a)]
  const rows: number[][] = []
  // the arch's shape as rays from low in its middle, in two rings
  const arch: [number, number][] = [[w, m.sill - 0.02], [w, m.spring]] // prettier-ignore
  for (let k = 1; k < 8; k++) arch.push([Math.cos((k / 8) * Math.PI) * w, m.spring + Math.sin((k / 8) * Math.PI) * w])
  arch.push([-w, m.spring], [-w, m.sill - 0.02])
  const cy = m.sill + 0.12
  const heart = s.vertex(0, cy, m.fire, low, 0)
  for (const [k, color] of [[0.55, mid], [1, rim]] as [number, V3][]) rows.push(arch.map(([x, y]) => s.vertex(x * k, cy + (y - cy) * k, m.fire, color, 0))) // prettier-ignore
  arch.forEach((_, i) => {
    const j = (i + 1) % arch.length
    s.tri(heart, rows[0][i], rows[0][j])
    s.tri(rows[0][i], rows[1][i], rows[1][j])
    s.tri(rows[0][i], rows[1][j], rows[0][j])
  })
  // (its edge runs back into the bricks)
  const deep = arch.map(([x, y]) => s.vertex(x, y, m.fire - 0.2, rim, 0))
  arch.forEach((_, i) => {
    const j = (i + 1) % arch.length
    s.tri(rows[1][i], deep[i], deep[j])
    s.tri(rows[1][i], deep[j], rows[1][j])
  })
  return s.place(KILN.at, [0, KILN.turn, 0])
}

// ───────────────────────────── the wheel ─────────────────────────────

const WHEEL = { x: -1.2, z: -1.7 }

/** His kick wheel: a stone to kick round at its foot, the head a jar grows on, in an oak frame; his stool. */
function wheel(): Shape[] {
  const { x, z } = WHEEL
  const out: Shape[] = []
  out.push(disc(x, z, 0.36, 0.09, 0.2, rgb(0xa79a86)), rod([x, 0, z], [x, 0.66, z], 0.035, IRON))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) out.push(post(x + sx * 0.4, z + sz * 0.34, 0.03, 0.55, OAK))
    out.push(plain(x + sx * 0.4 - 0.035, x + sx * 0.4 + 0.035, 0.5, 0.57, z - 0.38, z + 0.38, OAK_LIGHT))
  }
  out.push(plain(x - 0.41, x + 0.41, 0.49, 0.55, z + 0.3, z + 0.37, OAK_LIGHT), plain(x - 0.41, x + 0.41, 0.49, 0.55, z - 0.05, z + 0.05, OAK_DARK))
  out.push(plain(x - 0.44, x + 0.44, 0.55, 0.585, z - 0.42, z - 0.2, OAK_LIGHT))
  // the head, wet clay round the jar's foot, and the jar: his fingers' rings up it, its lip still leaning
  out.push(disc(x, z, 0.21, 0.63, 0.68, rgb(0x6f6257), 10))
  const rings: [number, number][] = [[0.17, 0.675], [0.115, 0.7], [0.165, 0.79], [0.175, 0.86], [0.145, 0.94], [0.1, 1.0], [0.145, 1.065], [0.12, 1.055], [0, 0.93]] // prettier-ignore
  out.push(
    spin(rings, 10, {
      lift: (i, a) => (i > 5 && i < 9 ? 0.012 * Math.cos(a) : 0),
      paint: (i) => (i > 7 ? tone(WET, 0.35) : i % 2 ? WET : tone(WET, 1.28)),
    }).place([x, 0, z]),
  )
  // a loaf of clay to go on with
  out.push(
    ellipsoid(0.1, 0.06, 0.08, 6, 3)
      .place([x + 0.24, 0.622, z - 0.31])
      .fill(WET, 0),
  )
  // the stool
  const [sx, sz] = [x - 0.78, z + 0.2]
  out.push(disc(sx, sz, 0.17, 0.43, 0.48, OAK_LIGHT, 8))
  for (let k = 0; k < 3; k++) {
    const a = 0.4 + (k * Math.PI * 2) / 3
    out.push(rod([sx + Math.cos(a) * 0.17, -0.006, sz + Math.sin(a) * 0.17], [sx + Math.cos(a) * 0.1, 0.44, sz + Math.sin(a) * 0.1], 0.022, OAK))
  }
  return out
}

/** On the window's sill, a round little plant in one of his own. */
function sillPot(): Shape[] {
  const [x, y, z] = [WINDOW.x1 - 0.24, WINDOW.y0 + 0.015, -HZ + 0.04]
  return [
    pot('crock', 0.13, [x, y, z], CLAY, GLAZE, 7),
    ellipsoid(0.085, 0.08, 0.085, 6, 4)
      .place([x, y + 0.17, z])
      .fill(rgb(0x6d9a4c), 0),
  ]
}

// ───────────────────────────── the shelves ─────────────────────────────

/** Over his head, the ones that came out right: cream, terracotta and one teal. */
function bestShelf(): Shape[] {
  const y = 1.8
  const z = -HZ + 0.13
  const out = [backless(-0.8, 0.8, y - 0.045, y, -HZ, -HZ + 0.27, OAK)]
  for (const x of [-0.62, 0.62]) out.push(backless(x - 0.025, x + 0.025, y - 0.2, y - 0.04, -HZ, -HZ + 0.18, OAK_DARK))
  out.push(pot('jar', 0.32, [-0.64, y, z], CLAY, GLAZE), pot('bottle', 0.36, [-0.38, y, z], GLAZE, TEAL, 8))
  // (low ones in the middle: his "!" floats before them)
  out.push(pot('bowl', 0.085, [-0.13, y, z], GLAZE, OCHRE, 8), pot('bowl', 0.075, [0.12, y, z], CLAY, GLAZE, 8))
  out.push(pot('vase', 0.38, [0.38, y, z], CLAY, GLAZE, 8), pot('jar', 0.27, [0.63, y, z], GLAZE, CLAY))
  return out
}

const RACK = { x0: -HX + 0.02, x1: -2.5, z0: -0.75, z1: 0.95 }

/** The drying rack: clay just thrown at its foot, paler as it dries, out of the kiln on top. */
function rack(): Shape[] {
  const { x0, x1, z0, z1 } = RACK
  const out: Shape[] = []
  for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) out.push(post(x, z, 0.028, 1.52, OAK_DARK))
  const rows: { y: number; clay: V3; pots: [Kind, number, number][] }[] = [
    { y: 0.24, clay: WET, pots: [['crock', 0.42, -0.46], ['jar', 0.5, 0.08], ['crock', 0.36, 0.62]] },
    { y: 0.9, clay: BONE, pots: [['vase', 0.46, -0.52], ['bowl', 0.17, -0.14], ['crock', 0.4, 0.26], ['vase', 0.46, 0.68]] },
    { y: 1.54, clay: CLAY, pots: [['jar', 0.44, -0.44], ['bottle', 0.52, 0.1], ['jar', 0.4, 0.62]] },
  ] // prettier-ignore
  for (const { y, clay, pots } of rows) {
    out.push(plain(x0, x1, y - 0.04, y, z0, z1, OAK))
    pots.forEach(([kind, tall, z], k) => out.push(pot(kind, tall, [(x0 + x1) / 2 + (k % 2 ? 0.015 : -0.01), y, z], clay)))
  }
  return out
}

// ───────────────────────────── the glazing bench ─────────────────────────────

const BENCH = { x0: 2.38, x1: HX - 0.02, z0: -1.0, z1: 0.55, top: 0.82 }

/** A plate hung on the +x wall, a painted ring and a heart of another colour on it. */
const wallPlate = (y: number, z: number, r: number, rim: V3, ring: V3, heart: V3) =>
  spin([[r * 0.5, -0.01], [r, 0.035], [r * 0.62, 0.026], [r * 0.56, 0.024], [r * 0.3, 0.02], [0, 0.02]], 10, { paint: (i) => (i < 3 ? rim : i < 5 ? ring : heart) }) // prettier-ignore
    .place([HX - 0.01, y, z], [0, 0, Math.PI / 2])

function glazing(): Shape[] {
  const { x0, x1, z0, z1, top } = BENCH
  const out: Shape[] = [plain(x0, x1, top - 0.05, top, z0, z1, OAK_LIGHT), plain(x0 + 0.05, x1, 0.2, 0.24, z0 + 0.04, z1 - 0.04, OAK)]
  for (const x of [x0 + 0.05, x1 - 0.04]) for (const z of [z0 + 0.06, z1 - 0.06]) out.push(post(x, z, 0.03, top - 0.02, OAK))
  // three crocks full of glaze, run over their lips; a brush in one
  ;[TEAL, OCHRE, GLAZE].forEach((glaze, k) => {
    const [x, z, r, h] = [2.6, -0.76 + k * 0.33, 0.12, 0.21]
    const run = (_i: number, a: number) => 0.5 + 0.5 * Math.sin(a * 3 + k)
    out.push(
      spin([[r * 0.82, -0.004], [r * 1.02, h * 0.42], [r * 1.04, h * 0.6], [r, h], [0, h - 0.02]], 10, {
        lift: (i, a) => (i === 1 || i === 2 ? -0.06 * run(i, a) + 0.03 : 0),
        paint: (i) => (i < 2 ? CLAY : glaze),
      }).place([x, top, z]),
    ) // prettier-ignore
  })
  out.push(rod([2.63, top + 0.18, -0.74], [2.74, top + 0.42, -0.82], 0.013, OAK_DARK, [false, true]))
  // what has had its coat
  out.push(pot('vase', 0.34, [2.7, top, 0.18], TEAL, GLAZE), pot('bowl', 0.11, [2.56, top, 0.36], OCHRE, GLAZE))
  // clay in blocks on the shelf below, as it comes
  for (const [z, y, k] of [[-0.55, 0.24, 1], [-0.18, 0.24, 1.15], [-0.37, 0.42, 1.08]]) out.push(plain(2.5, 2.8, y - 0.003, y + 0.18, z - 0.16, z + 0.16, tone(WET, k))) // prettier-ignore
  // his plates on the wall over it
  out.push(wallPlate(1.62, -0.72, 0.21, GLAZE, TEAL, GLAZE), wallPlate(1.86, -0.24, 0.25, CLAY, GLAZE, OCHRE), wallPlate(1.62, 0.24, 0.21, GLAZE, CLAY, GLAZE))
  return out
}

// ───────────────────────────── the warm bench ─────────────────────────────

/** The bench by the kiln with the firewood under it, and who sleeps on it. */
function warmBench(): Shape[] {
  const out: Shape[] = [plain(1.86, 2.84, 0.4, 0.45, -2.36, -2.02, OAK_LIGHT)]
  for (const x of [1.92, 2.78]) out.push(backless(x - 0.03, x + 0.03, 0, 0.41, -2.34, -2.05, OAK))
  for (const [x, y, k] of [
    [2.08, 0.08, 1],
    [2.25, 0.08, 1.2],
    [2.42, 0.08, 0.9],
    [2.335, 0.225, 1.1],
  ]) {
    const log = rod([x, y, -HZ + 0.025], [x, y, -2.0], 0.086, tone(rgb(0x6b4a30), k), [false, true], 7)
    // (its cut end)
    for (let v = log.ends!; v < log.count; v++) log.c.splice(v * 3, 3, ...rgb(0xd2a874))
    out.push(log)
  }
  // the cat, curled up: a round back, a head on its paws, a tail along it
  const [x, y, z] = [2.32, 0.45, -2.17]
  const stripes = (px: number) => (Math.sin(px * 62) > 0.45 ? tone(CAT, 0.72) : CAT)
  out.push(ellipsoid(0.13, 0.09, 0.2, 8, 6).place([x, y + 0.075, z], [0, Math.PI / 2, 0]).paint((px) => stripes(px), 0)) // prettier-ignore
  out.push(ellipsoid(0.075, 0.066, 0.075, 7, 4).place([x - 0.17, y + 0.065, z + 0.07]).fill(CAT, 0), ellipsoid(0.03, 0.022, 0.03, 5, 3).place([x - 0.185, y + 0.05, z + 0.14]).fill(GLAZE, 0)) // prettier-ignore
  for (const s of [-1, 1]) out.push(spin([[0.026, 0], [0, 0.06]], 4).fill(tone(CAT, 0.8), 0).place([x - 0.17 + s * 0.042, y + 0.112, z + 0.065], [0, 0, -s * 0.2])) // prettier-ignore
  out.push(tube([[x + 0.12, y + 0.05, z], [x + 0.17, y + 0.03, z + 0.06], [x + 0.1, y + 0.03, z + 0.12], [x - 0.04, y + 0.03, z + 0.145]], [0.03, 0.03, 0.028, 0.018], { seg: 5, steps: 1, caps: [false, true] }).paint((px) => stripes(px), 0)) // prettier-ignore
  return out
}

// ───────────────────────────── the table ─────────────────────────────

/** On the table: a clay hen he is painting, the saucer and the brush, and a teapot that came out a little sideways. */
function table(): Shape[] {
  const { table: t } = COTTAGE_ROOM
  const y = t.top
  const out: Shape[] = []
  const [x, z] = [0.42, t.z - 0.02]
  out.push(disc(x, z, 0.15, y - 0.004, y + 0.022, OAK_DARK, 9))
  // the hen: her head and breast in cream, her tail still bare clay
  const half = (px: number, _py: number, pz: number): V3 => (px < x + (pz > z ? 0.03 : -0.02) ? GLAZE : CLAY)
  out.push(
    loft([[0.13, 0.13, 0.018, 0.03], [0.085, 0.095, 0.05, 0.05], [0, 0.085, 0.075, 0.07], [-0.06, 0.105, 0.06, 0.07], [-0.085, 0.175, 0.036, 0.04]].map(([dx, dy, rx, ry]) => ({ c: [x + dx, y + dy, z] as V3, rx, ry })), { seg: 8, steps: 2, caps: [true, true] }).paint(half, 0), // prettier-ignore
    ellipsoid(0.042, 0.042, 0.042, 7, 4)
      .place([x - 0.088, y + 0.205, z])
      .fill(GLAZE, 0),
    spin([[0.016, 0], [0, 0.045]], 5).fill(OCHRE, 0).place([x - 0.122, y + 0.2, z], [0, 0, Math.PI / 2]), // prettier-ignore
  )
  for (const [dx, dy, r] of [[-0.11, 0.247, 0.016], [-0.086, 0.256, 0.019], [-0.062, 0.245, 0.016]]) out.push(ellipsoid(r, r, r * 0.8, 4, 3).place([x + dx, y + dy, z]).fill(rgb(0xb8392c), 0)) // prettier-ignore
  out.push(pot('bowl', 0.035, [x - 0.19, y, z + 0.2], GLAZE, GLAZE, 8), rod([x - 0.08, y + 0.012, z + 0.26], [x + 0.14, y + 0.012, z + 0.19], 0.011, OAK_DARK, [true, true]))
  // the teapot, leaning, and its cup
  const p = merge(
    spin([[0.07, 0], [0.115, 0.07], [0.1, 0.14], [0.056, 0.168], [0.018, 0.195], [0.024, 0.215], [0, 0.228]], 9, { paint: (i) => (i !== 2 ? CLAY : GLAZE) }), // prettier-ignore
    tube([[0.09, 0.06, 0], [0.155, 0.1, 0], [0.18, 0.165, 0]], [0.03, 0.022, 0.017], { seg: 6, steps: 1, caps: [true, true] }).fill(CLAY, 0), // prettier-ignore
    tube([[-0.09, 0.13, 0], [-0.165, 0.13, 0], [-0.165, 0.06, 0], [-0.095, 0.045, 0]], 0.014, { seg: 5, steps: 1, caps: [true, true] }).fill(CLAY, 0), // prettier-ignore
  )
  out.push(p.place([-0.46, y - 0.006, t.z + 0.06], [0, 0.5, 0.07]))
  return out
}

// ───────────────────────────── the room ─────────────────────────────

const STANDS: Stand[] = [
  [KILN.at[0], KILN.at[2] + 0.1, 0.5, 0.5, 0.35],
  [WHEEL.x, WHEEL.z, 0.36, 0.32, 0.35],
  [WHEEL.x - 0.78, WHEEL.z + 0.2, 0.12, 0.12, 0.3],
  [-2.69, 0.1, 0.18, 0.82, 0.4],
  [2.64, -0.22, 0.22, 0.74, 0.4],
  [2.35, -2.19, 0.46, 0.15, 0.4],
]
const SOLIDS: RoomSolid[] = [
  [1.1, HIGH / 2, -1.76, 0.58, HIGH / 2, 0.64],
  [WHEEL.x, 0.53, WHEEL.z, 0.45, 0.53, 0.42],
  [WHEEL.x - 0.78, 0.24, WHEEL.z + 0.2, 0.18, 0.24, 0.18],
  [-2.69, 1.05, 0.1, 0.21, 1.05, 0.86],
  [2.63, 0.6, -0.225, 0.26, 0.6, 0.79],
  [2.35, 0.3, -2.19, 0.5, 0.3, 0.19],
]

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...kiln(), ...wheel(), ...sillPot(), ...bestShelf(), ...rack(), ...glazing(), ...warmBench(), ...table()],
      light: [kilnFire()],
      stands: STANDS,
      rug: [CLAY, CREAM, OCHRE, CLAY, OCHRE, CREAM, CLAY],
      curtain: rgb(0xc9703f),
    }),
  solids: SOLIDS,
  weight: 4972,
}
