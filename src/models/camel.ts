import type { BufferGeometry } from 'three'
import { Color } from 'three'
import { ellipsoid, loft, merge, noise3, Parts, rgb, Shape, smoothstep, tube, type V3 } from '../lib/sculpt'
import { mix, type Structure } from './structures'
import { tone } from './wildsKit'

// A dromedary, 2 m at its hump, facing +z, standing on y = 0. Its moving parts are the body (hump and tail with it),
// the neck and head, and the legs in two pieces each, bent at the knee — so the same camel stands, paces (both legs of
// a side together, as camels do) and lies down on its folded legs. A load may be put on it: a striped saddle cloth
// with two packs, and a rope with tassels round its neck. The coat is an instance's colour (CAMEL_COATS), so a caravan
// of every coat is one crowd. `stillCamel` is the same camel in one lighter piece, for scenery.

/** The joints on the standing camel: where the neck leaves the chest, and the four legs' tops, front left, front
 *  right, hind left, hind right (left is +x). */
export const CAMEL_PIVOTS = {
  neck: [0, 1.45, 0.5] as V3,
  legs: [
    [0.15, 1.3, 0.4],
    [-0.15, 1.3, 0.4],
    [0.15, 1.32, -0.46],
    [-0.15, 1.32, -0.46],
  ] as V3[],
}
/** The legs' two pieces: joint to knee, front and hind, and knee to sole; how far the hind ones bend at rest (rad). */
const UPPER = [0.64, 0.68]
const LOWER = 0.66
const HOCK = 0.17
/** Lying: how high the knees and the folded feet's middles are, and the feet's middle on the lower leg. */
const KNEE_Y = 0.085
const FOOT_Y = 0.14
const FOOT = 0.58

/** The coats: sand, dark brown, nearly white. */
export const CAMEL_COATS = [
  { name: 'sand', color: 0xc99a62 },
  { name: 'brown', color: 0x8f6340 },
  { name: 'cream', color: 0xe2cba0 },
] as const

const EYE = rgb(0x1a120d)
const PAD = rgb(0x5b4636)
const CLOTH = rgb(0xb23a30)
const CLOTH_STRIPE = rgb(0xf0c96a)
const CLOTH_HEM = rgb(0x2f6f7a)
const PACK = rgb(0xcaa36c)
const PACK_BAND = rgb(0x7a3f2a)
const ROPE = rgb(0xd9b562)

/** How fine it is built: sides round the body, the neck and the legs. */
interface Fine {
  body: number
  neck: number
  leg: number
  steps: number
}
const WHOLE: Fine = { body: 12, neck: 8, leg: 7, steps: 2 }
const STILL: Fine = { body: 8, neck: 6, leg: 5, steps: 1 }
/** Carved in stone, half the size. */
const CARVED: Fine = { body: 8, neck: 6, leg: 4, steps: 1 }

const BODY = [
  { z: -0.62, y: 1.42, rx: 0.17, ry: 0.2 },
  { z: -0.42, y: 1.41, rx: 0.25, ry: 0.3 },
  { z: -0.25, y: 1.4, rx: 0.285, ry: 0.33 },
  { z: -0.1, y: 1.39, rx: 0.3, ry: 0.345 },
  { z: 0.06, y: 1.39, rx: 0.3, ry: 0.35 },
  { z: 0.21, y: 1.39, rx: 0.28, ry: 0.35 },
  { z: 0.4, y: 1.41, rx: 0.235, ry: 0.33 },
  { z: 0.58, y: 1.43, rx: 0.165, ry: 0.25 },
]
/** The rings of it the body is built with: all, or in one still piece six. */
const ringsOf = (f: Fine) => (f === WHOLE ? BODY : BODY.filter((_, k) => k !== 1 && k !== 6))
/** The hump, as how much higher the back is than the barrel, at angle `a` round it and place `z` along it. */
const hump = (a: number, z: number) => 1 + 0.93 * Math.max(0, Math.sin(a)) ** 2.4 * Math.exp(-((Math.abs(z + 0.02) / 0.3) ** 2.6))

/** The body's skin at `z`, angle `a` from +x over the top, `out` metres off it. */
function skin(z: number, a: number, out: number): V3 {
  let i = 0
  while (i < BODY.length - 2 && BODY[i + 1].z < z) i++
  const [p, q] = [BODY[i], BODY[i + 1]]
  const t = (z - p.z) / (q.z - p.z)
  const at = (k: 'y' | 'rx' | 'ry') => p[k] + (q[k] - p[k]) * t
  const m = hump(a, z)
  return [Math.cos(a) * (at('rx') * m + out), at('y') + Math.sin(a) * (at('ry') * m + out), z]
}

const WOOL = 0.72 // (the shag on the hump, the throat and the head's top: the coat, that much darker)

type Ring = { c: V3; rx: number; ry: number }
/** Rings closed to a point beyond either end: the cheapest end that is no hole. */
const pointed = (rings: Ring[], from: V3, to: V3): Ring[] => [{ c: from, rx: 0, ry: 0 }, ...rings, { c: to, rx: 0, ry: 0 }]

function body(f: Fine): Shape {
  const zs = [-0.71, ...ringsOf(f).map((r) => r.z), 0.64]
  const s = loft(
    pointed(
      ringsOf(f).map((r) => ({ c: [0, r.y, r.z] as V3, rx: r.rx, ry: r.ry })),
      [0, 1.42, -0.71],
      [0, 1.43, 0.64],
    ),
    // (`t` counts the rings, wherever they are)
    { seg: f.body, steps: 1, up: [0, 1, 0], shape: (a, t) => hump(a, zs[Math.round(t * (zs.length - 1))]) },
  )
  s.paint((x, y, z) => {
    const shag = Math.max(smoothstep(1.78, 1.96, y), 0.5 * smoothstep(0.5, 0.75, noise3(x * 5, y * 5, z * 5, 3)))
    const k = (1 - (1 - WOOL) * shag) * (0.74 + 0.26 * smoothstep(1.02, 1.42, y))
    return [k, k, k]
  }, 1)
  const tail = tube([[0, 1.52, -0.62], [0, 1.42, -0.74], [0, 1.12, -0.74]], [0.035, 0.022, 0.02], { seg: 4, steps: 1 }).fill([0.85, 0.85, 0.85], 1) // prettier-ignore
  const tuft = loft([{ c: [0, 1.18, -0.74], rx: 0, ry: 0 }, { c: [0, 1.08, -0.745], rx: 0.04, ry: 0.04 }, { c: [0, 0.95, -0.74], rx: 0, ry: 0 }], { seg: 4, steps: 1, up: [0, 0, 1] }).fill([0.45, 0.42, 0.4], 1) // prettier-ignore
  return merge(s, tail, tuft)
}

/** The neck and head, round the neck's joint: out of the chest, down a little, up in one long curve, the head level. */
function head(f: Fine): Shape {
  const neck = loft(
    pointed(
      [
        { c: [0, -0.02, -0.14], rx: 0.14, ry: 0.2 },
        { c: [0, -0.05, 0.12], rx: 0.125, ry: 0.19 },
        { c: [0, 0.06, 0.34], rx: 0.095, ry: 0.135 },
        { c: [0, 0.32, 0.49], rx: 0.078, ry: 0.1 },
        { c: [0, 0.62, 0.52], rx: 0.07, ry: 0.082 },
        { c: [0, 0.75, 0.55], rx: 0.06, ry: 0.07 },
      ],
      [0, 0, -0.22],
      [0, 0.8, 0.56],
    ),
    { seg: f.neck, steps: f.steps, up: [0, 1, 0] },
  ).paint((_x, y, z) => {
    // the mane under the throat, and a paler front
    const k = 1 - 0.22 * smoothstep(0.02, 0.2, 0.42 * z + 0.02 - y * 0.5) - 0.1 * noise3(0, y * 9, z * 9, 4)
    return [k, k, k]
  }, 1)
  const skull = loft(
    pointed(
      [
        { c: [0, 0.77, 0.45], rx: 0.055, ry: 0.06 },
        { c: [0, 0.79, 0.54], rx: 0.092, ry: 0.098 },
        { c: [0, 0.77, 0.66], rx: 0.078, ry: 0.082 },
        { c: [0, 0.725, 0.79], rx: 0.06, ry: 0.06 },
        { c: [0, 0.7, 0.88], rx: 0.066, ry: 0.066 },
        { c: [0, 0.69, 0.93], rx: 0.05, ry: 0.05 },
      ],
      [0, 0.765, 0.415],
      [0, 0.688, 0.952],
    ),
    { seg: f.neck, steps: 1, up: [0, 1, 0] },
  ).paint((_x, y, z) => {
    // a woolly crown, a darker mouth
    const k = 1 - 0.3 * smoothstep(0.8, 0.86, y) * (1 - smoothstep(0.55, 0.66, z)) - 0.32 * smoothstep(0.84, 0.93, z)
    return [k, k, k]
  }, 1)
  const parts = [neck, skull]
  for (const s of [-1, 1]) {
    parts.push(ellipsoid(0.02, 0.026, 0.03, f === WHOLE ? 5 : 4, f === WHOLE ? 3 : 2).place([s * 0.08, 0.805, 0.63]).fill(EYE, 0)) // prettier-ignore
    const ear = loft([{ c: [0, 0, 0], rx: 0.02, ry: 0.012 }, { c: [0, 0.05, 0], rx: 0.026, ry: 0.012 }, { c: [0, 0.1, 0], rx: 0, ry: 0 }], { seg: 4, steps: 1, up: [0, 0, 1] }) // prettier-ignore
    parts.push(ear.fill([0.8, 0.78, 0.76], 1).place([s * 0.04, 0.82, 0.51], [-0.35, 0, -s * 0.7]))
  }
  return merge(...parts)
}

/** A leg's upper piece from its joint down to the knee, both ends round (they show as it bends). */
function upper(f: Fine, hind: boolean): Shape {
  const L = UPPER[hind ? 1 : 0]
  const rings = hind
    ? [
        { c: [0, 0.1, 0.02], rx: 0.1, ry: 0.17 },
        { c: [0, -0.2, 0.03], rx: 0.1, ry: 0.16 },
        { c: [0, -0.46, 0.01], rx: 0.062, ry: 0.08 },
        { c: [0, -L, 0], rx: 0.055, ry: 0.066 },
      ]
    : [
        { c: [0, 0.1, 0], rx: 0.085, ry: 0.13 },
        { c: [0, -0.22, 0.01], rx: 0.08, ry: 0.105 },
        { c: [0, -0.46, 0], rx: 0.058, ry: 0.064 },
        { c: [0, -L, 0], rx: 0.064, ry: 0.068 },
      ]
  return loft(pointed(rings as Ring[], [0, 0.19, 0.01], [0, -L - 0.06, 0]), { seg: f.leg, steps: 1, up: [0, 0, 1] }).paint((_x, y) => {
    const k = 0.95 - 0.13 * smoothstep(-0.3, -0.6, y)
    return [k, k, k]
  }, 1)
}

/** A leg's lower piece from the knee to the broad soft foot. */
function lower(f: Fine): Shape {
  return loft(
    [
      { c: [0, 0.05, 0], rx: 0, ry: 0 },
      { c: [0, 0.0, 0], rx: 0.06, ry: 0.066 },
      { c: [0, -0.14, 0], rx: 0.042, ry: 0.048 },
      { c: [0, -0.5, 0.0], rx: 0.04, ry: 0.044 },
      { c: [0, -0.6, 0.03], rx: 0.085, ry: 0.105 },
      { c: [0, -LOWER, 0.035], rx: 0.09, ry: 0.115 },
      { c: [0, -LOWER, 0.035], rx: 0, ry: 0 },
    ],
    { seg: f.leg, steps: 1, up: [0, 0, 1] },
  )
    .paint((_x, y) => {
      const k = 0.82 + 0.1 * smoothstep(0, -0.4, y)
      return [k, k, k]
    }, 1)
    .paint((_x, y) => (y < -0.62 ? PAD : null), 0)
}

/** What it carries on its back: a striped cloth over the hump, a pack at either side under it, a roll of rug behind. */
function load(f: Fine): Shape {
  const cloth = new Shape()
  // on the body's own rings and the body's own sides, so nothing of the coat comes through it; hanging a little past them
  const half = f.body / 2
  const angles = [-0.3, ...Array.from({ length: half + 1 }, (_, k) => (k / half) * Math.PI), Math.PI + 0.3]
  const across = angles.length
  const rows = ringsOf(f)
    .slice(1, -1)
    .map(({ z }) => {
      const row = angles.map((a, k) => {
        const hem = k === 0 || k === across - 1
        const v = cloth.vertex(...skin(z, a, hem ? 0.05 : 0.025), CLOTH, 0)
        // (stripes along it, crisp: every other row of points the second colour, the hems' their own)
        cloth.m[v] = k % 2 ? 0 : 1
        const c = k <= 1 || k >= across - 2 ? CLOTH_HEM : CLOTH_STRIPE
        for (let j = 0; j < 3; j++) cloth.c2[v * 3 + j] = c[j]
        return v
      })
      // (closed through the body, where nobody sees)
      for (const a of [Math.PI, Math.PI / 2, 0]) row.push(cloth.vertex(...skin(z, a, -0.1), CLOTH_HEM, 0))
      return row
    })
  const n = rows[0].length
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      cloth.tri(rows[i][k], rows[i][j], rows[i + 1][k])
      cloth.tri(rows[i][j], rows[i + 1][j], rows[i + 1][k])
    }
  // its front and back edges, closed as fans about the point under the spine
  for (const [row, front] of [
    [rows[0], false],
    [rows[rows.length - 1], true],
  ] as [number[], boolean][]) {
    const mid = across + 1
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      if (k === mid || j === mid) continue
      if (front) cloth.tri(row[k], row[j], row[mid])
      else cloth.tri(row[k], row[mid], row[j])
    }
  }
  const [ps, pr] = f === WHOLE ? [8, 5] : [6, 4]
  const packs = [-1, 1].map((s) =>
    ellipsoid(0.14, 0.24, 0.27, ps, pr)
      // (stuffed square)
      .warp((x, y, z) => [x * 1.05, y * (1 + 0.6 * Math.abs(z)), z * (1 + 0.5 * Math.abs(y))])
      .place([s * 0.4, 1.36, -0.03], [0, 0, s * 0.12])
      .paint((_x, y) => mix(tone(PACK, 0.72), PACK, smoothstep(1.15, 1.5, y)), 0)
      .pattern((_x, _y, z) => 1 - Math.abs(Math.abs(z + 0.03) - 0.13) / 0.08, PACK_BAND),
  )
  return merge(cloth, ...packs)
}

/** The rope round the base of its neck, in the neck's own frame, with a tassel under it. */
function rope(f: Fine): Shape {
  const n = f === WHOLE ? 8 : 6
  const [y, z] = [0.12, 0.38]
  const tilt = 0.75 // (square to the neck there)
  const s = new Shape()
  const ring = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2
    // three points round the rope's own thickness
    return [0, 1, 2].map((j) => {
      const b = (j / 3) * Math.PI * 2
      const r = 0.018 * Math.cos(b)
      const u = [Math.cos(a) * (0.1 + r), Math.sin(a) * (0.135 + r)]
      const h = 0.018 * Math.sin(b)
      return s.vertex(u[0], y - u[1] * Math.sin(tilt) + h * Math.cos(tilt), z + u[1] * Math.cos(tilt) + h * Math.sin(tilt), k % 2 ? ROPE : CLOTH, 0)
    })
  })
  for (let k = 0; k < n; k++)
    for (let j = 0; j < 3; j++) {
      const [a, b, c, d] = [ring[k][j], ring[(k + 1) % n][j], ring[(k + 1) % n][(j + 1) % 3], ring[k][(j + 1) % 3]]
      s.tri(a, d, b)
      s.tri(b, d, c)
    }
  const at: V3 = [0, y - 0.135 * Math.sin(tilt), z + 0.135 * Math.cos(tilt)]
  const tassel = loft([{ c: [0, at[1] + 0.02, at[2]], rx: 0, ry: 0 }, { c: [0, at[1] - 0.1, at[2] + 0.01], rx: 0.03, ry: 0.03 }, { c: [0, at[1] - 0.16, at[2] + 0.01], rx: 0, ry: 0 }], { seg: 4, steps: 1, up: [0, 0, 1] }).fill(CLOTH, 0) // prettier-ignore
  return merge(s, tassel)
}

export interface CamelGeometries {
  body: BufferGeometry
  head: BufferGeometry
  frontUpper: BufferGeometry
  hindUpper: BufferGeometry
  lower: BufferGeometry
  load: BufferGeometry
  rope: BufferGeometry
}
let made: CamelGeometries | null = null

/** The camel's parts, each round the joint it turns about (built once, then shared). */
export function camelGeometries(): CamelGeometries {
  const f = WHOLE
  made ??= {
    body: body(f).geometry(),
    head: head(f).geometry(),
    frontUpper: upper(f, false).geometry(),
    hindUpper: upper(f, true).geometry(),
    lower: lower(f).geometry(),
    load: load(f).geometry(),
    rope: rope(f).geometry(),
  }
  return made
}

// ───────────────────────────── drawing and posing ─────────────────────────────

/** Instanced draws for a caravan of up to `max` camels (the load's two parts are drawn only while a camel carries
 *  one); the soft shadow on the ground is the scene's. */
export function camelParts(max: number): Parts {
  const g = camelGeometries()
  return new Parts(
    {
      body: { geometry: g.body, max },
      head: { geometry: g.head, max },
      frontUpper: { geometry: g.frontUpper, max: max * 2 },
      hindUpper: { geometry: g.hindUpper, max: max * 2 },
      lower: { geometry: g.lower, max: max * 4 },
      load: { geometry: g.load, max },
      rope: { geometry: g.rope, max },
    },
    'camels',
  )
}

export interface CamelPose {
  /** walk cycle, radians (a full stride per 2π: about 2.1 m of ground) */
  gait: number
  /** 0 standing … 1 walking */
  stride: number
  /** the neck's nod, radians (positive: nose down) */
  head: number
  /** 0 standing … 1 lying on its folded legs (between them it is getting down or up) */
  couched: number
  /** head turned to the side, radians (positive: to its left) */
  look?: number
}

export interface CamelLook {
  /** its coat: a place in CAMEL_COATS */
  coat: number
  /** it carries its saddle cloth, two packs and the rope */
  loaded?: boolean
}

/** How the camel stands in a pose: how high its body is moved, and each leg's two turns (upper, then lower, each from
 *  the vertical; rad), front left, front right, hind left, hind right. */
export function camelStance(p: CamelPose): { y: number; legs: [number, number][] } {
  const c = smoothstep(0, 1, p.couched)
  const s = p.stride * (1 - c)
  const legs = CAMEL_PIVOTS.legs.map(([lx, ly], j): [number, number] => {
    const hind = j >= 2
    // pacing: both legs of a side together, the hind one a little before the front
    const beat = p.gait + (lx > 0 ? 0 : Math.PI) + (hind ? 0.35 : 0)
    const swing = -Math.sin(beat) * 0.42 * s
    // (the foot comes up while the leg swings forward)
    const lift = Math.max(0, Math.cos(beat)) * 0.55 * s
    const up = (hind ? HOCK : 0) + swing - lift * 0.25
    const low = (hind ? -HOCK : 0) + swing * 0.9 + lift
    // lying: the upper leg forward along the ground to the knee, the lower one folded back under it
    const L = UPPER[hind ? 1 : 0]
    const flat = -Math.acos((ly - LIE - KNEE_Y) / L)
    const back = Math.acos((KNEE_Y - FOOT_Y) / FOOT)
    return [up + (flat - up) * c, low + (back - low) * c]
  })
  // as high as its legs hold it: the one that reaches lowest, its sole or its knee, is on the ground
  const reach = legs.map(([u, l], j) => {
    const sole = LOWER * Math.cos(l) + Math.max(0.14 * Math.sin(l), -0.08 * Math.sin(l))
    return UPPER[j < 2 ? 0 : 1] * Math.cos(u) + Math.max(sole, 0.07) - CAMEL_PIVOTS.legs[j][1]
  })
  return { y: Math.max(-LIE, ...reach) - 0.006, legs }
}
/** How much lower its body is lying than standing (m). */
const LIE = 0.94

const COAT_COLOURS = CAMEL_COATS.map((c) => new Color(c.color))

/** Puts one camel at x, z facing `turn`, in a pose, in its coat, with or without its load. */
export function putCamel(parts: Parts, x: number, z: number, turn: number, p: CamelPose, look: CamelLook) {
  const color = COAT_COLOURS[look.coat % COAT_COLOURS.length]
  const { y, legs } = camelStance(p)
  // the body rolls from side to side as it paces
  const roll = Math.sin(p.gait) * 0.03 * p.stride
  parts.at(x, 0, z, turn)
  parts.put('body', 0, y, 0, 0, 0, roll, 1, color)
  if (look.loaded) parts.put('load', 0, y, 0, 0, 0, roll)
  const [nx, ny, nz] = CAMEL_PIVOTS.neck
  parts.put('head', nx, ny + y, nz, p.head, p.look ?? 0, 0, 1, color)
  if (look.loaded) parts.put('rope', nx, ny + y, nz, p.head, p.look ?? 0, 0)
  CAMEL_PIVOTS.legs.forEach(([lx, ly, lz], j) => {
    const [u, l] = legs[j]
    const L = UPPER[j < 2 ? 0 : 1]
    parts.put(j < 2 ? 'frontUpper' : 'hindUpper', lx, ly + y, lz, u, 0, 0, 1, color)
    parts.put('lower', lx, ly + y - Math.cos(u) * L, lz - Math.sin(u) * L, l, 0, 0, 1, color)
  })
}

/** The camel as one still shape, standing or lying (`couched`), its coat baked in: for scenery, and
 *  `carved` a little plainer for the statue. */
export function camelShape(o: { coat?: V3; loaded?: boolean; couched?: boolean; carved?: boolean } = {}): Shape {
  const f = o.carved ? CARVED : STILL
  const pose: CamelPose = { gait: 0, stride: 0, head: 0, couched: o.couched ? 1 : 0 }
  const { y, legs } = camelStance(pose)
  const neck: V3 = [CAMEL_PIVOTS.neck[0], CAMEL_PIVOTS.neck[1] + y, CAMEL_PIVOTS.neck[2]]
  const out = [body(f).place([0, y, 0]), head(f).place(neck, [0.03, 0, 0])]
  if (o.loaded) out.push(load(f).place([0, y, 0]), rope(f).place(neck, [0.03, 0, 0]))
  CAMEL_PIVOTS.legs.forEach(([lx, ly, lz], j) => {
    const [u, l] = legs[j]
    const L = UPPER[j < 2 ? 0 : 1]
    out.push(upper(f, j >= 2).place([lx, ly + y, lz], [u, 0, 0]), lower(f).place([lx, ly + y - Math.cos(u) * L, lz - Math.sin(u) * L], [l, 0, 0]))
  })
  const s = merge(...out)
  const coat = o.coat ?? rgb(CAMEL_COATS[0].color)
  for (let v = 0; v < s.count; v++)
    if (s.t[v]) {
      for (let j = 0; j < 3; j++) s.c[v * 3 + j] *= coat[j]
      s.t[v] = 0
    }
  return s
}

/** A camel standing (or lying) still, in one part, for scenery: `coat` a place in CAMEL_COATS. */
export function stillCamel(o: { coat?: number; loaded?: boolean; couched?: boolean } = {}): Structure<'camel'> {
  return { camel: { shape: camelShape({ coat: rgb(CAMEL_COATS[(o.coat ?? 0) % CAMEL_COATS.length].color), loaded: o.loaded, couched: o.couched }), material: {} } }
}
