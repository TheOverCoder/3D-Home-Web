import { Shape, type V3 } from '../../../src/lib/sculpt'
import { hex, lit, type Bench, type Finish, type Hold, type PutOptions } from './bench'
import {
  board,
  bolster,
  circle,
  curve,
  cutRect,
  drape,
  inlay,
  oval,
  pillow,
  pipe,
  plank,
  plankAt,
  post,
  rail,
  rod,
  sawn,
  skin,
  squared,
  steps,
  sweep,
  thrown,
  turned,
  upright,
  type PillowOptions,
} from './form'
import type { Back, Cloth, Crest, Design, Edge, Handle, Legs, Top } from './looks'

// The parts every piece is put together from: legs, tops, backs, doors and drawers, handles, mouldings, cushions. Each
// is drawn in the set's own way, so a chair and a wardrobe of one set are kin.

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

// ───────────────────────────── legs ─────────────────────────────

/** A leg's turning: how thick (of its half width) at what share of its height. The square block is over it. */
const TURNINGS: [number, number][][] = [
  [[0.62, 0], [0.85, 0.035], [0.55, 0.08], [0.78, 0.2], [1.02, 0.42], [0.62, 0.62], [1.05, 0.67], [0.6, 0.72], [0.72, 0.76]],
  [[0.5, 0], [0.92, 0.05], [0.5, 0.11], [0.62, 0.16], [0.95, 0.6], [0.55, 0.66], [1.05, 0.7], [0.7, 0.76]],
  [[0.6, 0], [0.62, 0.06], [1.05, 0.1], [0.62, 0.15], [0.98, 0.3], [0.62, 0.45], [1.02, 0.52], [0.62, 0.58], [0.8, 0.68], [0.72, 0.76]],
] // prettier-ignore

export type LegOptions = {
  /** half the width of a leg */
  r?: number
  f?: Finish
  /** only the two in front (the rear ones go up into a back) */
  front?: boolean
  /** bars between them */
  bars?: boolean
  inset?: number
}
/** What stands under a top or a seat: from the ground to `h`, its outer corners at `hx`, `hz`. */
export function legs(b: Bench, D: Design, kind: Legs, hx: number, hz: number, h: number, o: LegOptions = {}) {
  const f = o.f ?? D.leg
  const r = (o.r ?? 0.024) * (kind === 'hairpin' ? 1 : D.thick)
  const i = o.inset ?? 0.012
  const [cx, cz] = [hx - i - r, hz - i - r]
  const top = h + 0.006
  const corners: [number, number][] = o.front ? [[-1, 1], [1, 1]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]] // prettier-ignore
  const up = { up: true }
  if (kind === 'square') for (const [x, z] of corners) b.put(post(x * cx, z * cz, 0, top, r, r), f, up)
  if (kind === 'tapered')
    for (const [x, z] of corners) {
      // (thinner to the foot, on the two sides that look in)
      b.put(post(x * (cx + r * 0.42), z * (cz + r * 0.42), 0, top, r * 0.56, r * 0.56, { top: [r, r], lean: [-x * r * 0.42, -z * r * 0.42] }), f, up)
    }
  if (kind === 'round')
    for (const [x, z] of corners) {
      b.put(turned([[r * 0.82, 0], [r * 0.92, h * 0.04], [r, h * 0.5], [r, top]], b.seg(8)).place([x * cx, 0, z * cz]), f, up) // prettier-ignore
      if (D.look.id === 'bamboo') for (const y of [0.3, 0.68]) knot(b, f, [x * cx, h * y, z * cz], r)
    }
  if (kind === 'splayed') {
    const out = Math.min(0.09, h * 0.16)
    const cap = D.look.id === 'sixties' || D.look.id === 'deco'
    const r0 = r * 0.6
    for (const [x, z] of corners) {
      const [ax, az] = [x * (hx - i - r0), z * (hz - i - r0)]
      const [tx, tz] = [ax - x * out, az - z * out]
      const k = cap ? Math.min(0.05, h * 0.3) / h : 0
      if (cap) b.put(rod([ax, 0, az], [ax + (tx - ax) * k, h * k, az + (tz - az) * k], r0 * 1.02, { seg: b.seg(8), to: r0 * 1.1 }), D.metal)
      b.put(rod([ax + (tx - ax) * k * 0.9, h * k * 0.9, az + (tz - az) * k * 0.9], [tx, top, tz], r0, { seg: b.seg(8), to: r * 1.1 }), f, up)
    }
  }
  if (kind === 'turned') {
    const t = TURNINGS[Math.floor(b.d.of('turning')() * TURNINGS.length)]
    const from = h > 0.3 ? 0.76 : 0.72
    for (const [x, z] of corners) {
      b.put(turned([...t.map(([w, y]): [number, number] => [w * r * 1.12, (y / 0.76) * from * h]), [0, from * h + 0.004]], b.seg(8)).place([x * cx, 0, z * cz]), f, up) // prettier-ignore
      b.put(post(x * cx, z * cz, from * h, top, r, r), f, up)
    }
  }
  if (kind === 'cabriole')
    for (const [x, z] of corners) {
      const g = Math.min(0.045, h * 0.13)
      const out = ([y, k, w]: [number, number, number]): [V3, number] => [[x * (cx + k * g * 0.7), y * h, z * (cz + k * g * 0.7)], w * r]
      const pts = ([[0, 0.62, 0.72], [0.045, 0.62, 0.95], [0.1, 0.2, 0.62], [0.3, -0.2, 0.6], [0.62, 0.42, 0.98], [0.82, 0.62, 1.32], [1.01, 0, 1.2]] as [number, number, number][]).map(out) // prettier-ignore
      b.put(sweep(pts.map((p) => p[0]), (k) => circle(pts[k][1], b.seg(8)), { up: [0, 0, 1], round: true }), f, up) // prettier-ignore
      if (D.look.id === 'royal') b.put(pillow(r * 1.05, r * 0.45, r * 1.05, { nx: 2, nz: 2, square: 2 }).place([x * (cx + 0.62 * g * 0.7), h * 0.05, z * (cz + 0.62 * g * 0.7)]), D.metal) // prettier-ignore
    }
  if (kind === 'hairpin') {
    const w = Math.min(0.1, hx * 0.4)
    const m = D.look.id === 'industrial' || f.is !== 'metal' ? D.metal : f
    for (const [x, z] of corners) {
      const [px, pz] = [x * (hx - i - 0.012), z * (hz - i - 0.012)]
      b.put(pipe([[px - x * w, top, pz - z * 0.02], [px - x * 0.012, 0.03, pz - z * 0.004], [px - x * 0.004, 0.006, pz - z * 0.004], [px - x * 0.002, 0.03, pz - z * 0.012], [px - x * 0.02, top, pz - z * w]], 0.0065, 5), m) // prettier-ignore
    }
  }
  if (kind === 'sled')
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) b.put(post(x * cx, z * cz, r, top, r * 0.8, r * 0.8, { foot: false }), f, up)
      b.put(plank(x * cx - r * 0.82, x * cx + r * 0.82, 0, r * 1.6, -cz - r * 0.82, cz + r * 0.82, 0.004), f)
    }
  if (kind === 'panel') for (const x of [-1, 1]) b.put(plank(x * cx - r * 0.9, x * cx + r * 0.9, 0, top, -hz + i, hz - i, 0.005, 'x'), f, up)
  if (kind === 'bun') {
    const w = Math.min(h * 0.62, 0.06)
    for (const [x, z] of corners) b.put(turned([[w * 0.55, 0], [w * 0.95, h * 0.22], [w, h * 0.48], [w * 0.8, h * 0.76], [w * 0.5, h * 0.88], [w * 0.62, top]], b.seg(8)).place([x * (hx - i - w), 0, z * (hz - i - w)]), f, up) // prettier-ignore
  }
  if (kind === 'plinth') {
    const k = Math.min(0.05, hz * 0.2)
    b.put(plank(-hx + k, hx - k, 0, top, -hz + k * 0.4, hz - k, 0), D.look.id === 'deco' ? D.metal : f, { tone: 0.6 })
  }
  if (kind === 'pedestal') pedestal(b, D, hx, hz, h, f)
  if (kind === 'trestle') trestle(b, D, hx, hz, h, f)
  if (o.bars && ['square', 'round', 'turned', 'tapered', 'splayed'].includes(kind)) {
    // bars low between the legs: an H, or a box
    const y = h * (kind === 'turned' ? 0.79 : 0.32)
    const s = r * 0.55
    const k = kind === 'splayed' ? Math.min(0.09, h * 0.16) * 0.32 : 0
    for (const x of [-1, 1]) b.put(plankAt(x * (cx - k), y, 0, s, s * 1.2, cz - k, 0.003), f)
    b.put(plankAt(0, y, 0, cx - k, s * 1.15, s, 0.003), f)
  }
}
const knot = (b: Bench, f: Finish, at: V3, r: number) => b.put(turned([[r * 0.9, -0.007], [r * 1.22, -0.002], [r * 1.22, 0.003], [r * 0.9, 0.008]], b.seg(8)).place(at), f, { up: true, tone: 0.78 }) // prettier-ignore

/** One foot in the middle: a column on a disc, or on three carved feet. */
function pedestal(b: Bench, D: Design, hx: number, hz: number, h: number, f: Finish) {
  const w = Math.min(hx, hz)
  const at = hx > hz * 1.7 ? [-hx * 0.52, hx * 0.52] : [0]
  const r = clamp(w * 0.13, 0.03, 0.09) * D.thick
  for (const x of at) {
    if (D.look.id === 'classic' || D.look.id === 'royal' || D.look.id === 'cottage') {
      b.put(turned([[0, h * 0.16], [r * 0.8, h * 0.17], [r * 1.15, h * 0.24], [r * 0.6, h * 0.34], [r, h * 0.5], [r * 0.6, h * 0.72], [r * 1.1, h * 0.78], [r * 0.7, h * 0.86], [r * 1.5, h + 0.004]], b.seg(10)).place([x, 0, 0]), f, { up: true }) // prettier-ignore
      for (let k = 0; k < 4; k++) {
        const a = ((k + 0.5) / 4) * Math.PI * 2
        const go = (d: number, y: number): V3 => [x + Math.cos(a) * d, y, Math.sin(a) * d]
        const way = curve([go(r * 0.4, h * 0.22), go(w * 0.32, h * 0.19), go(w * 0.6, h * 0.05), go(w * 0.74, Math.min(r * 0.42, 0.018) * 0.8)], 2)
        b.put(
          sweep(way, (_, t) => circle(r * (0.62 - 0.2 * t), 6, Math.min(r * (0.62 - 0.2 * t), 0.018 + (1 - t) * 0.03)), { round: true }),
          f,
        )
      }
    } else {
      const foot = clamp(w * 0.62, 0.12, 0.42)
      b.put(turned([[foot, 0], [foot, 0.012], [foot * 0.92, 0.022], [r * 1.5, 0.045 + r * 0.3], [r, 0.12], [r * 0.86, h * 0.6], [r * 1.1, h * 0.9], [r * 2, h + 0.004]], b.seg(16)).place([x, 0, 0]), f, { up: true }) // prettier-ignore
    }
  }
}
/** Two ends and a bar through them. */
function trestle(b: Bench, D: Design, hx: number, hz: number, h: number, f: Finish) {
  const r = 0.036 * D.thick
  const x0 = hx * 0.7
  const w = hz * 0.78
  for (const x of [-x0, x0]) {
    b.put(plankAt(x, h - r + 0.004, 0, r, r, w, 0.006), f)
    if (D.look.id === 'industrial') {
      for (const z of [-1, 1]) b.put(post(x, z * w * 0.92, 0, h - r, r * 0.6, r * 0.6, { lean: [0, -z * w * 0.62] }), f, { up: true })
      b.put(plankAt(x, h * 0.3, 0, r * 0.45, r * 0.5, w * 0.76, 0.003), f)
    } else {
      b.put(plankAt(x, r, 0, r * 1.05, r, w, 0.01), f)
      b.put(plank(x - r * 0.8, x + r * 0.8, r, h - r, -w * 0.4, w * 0.4, 0.008, 'x'), f, { up: true })
    }
  }
  const y = h * 0.34
  b.put(plankAt(0, y, 0, x0 + r * 2.6, r * 1.1, r * 0.55, 0.005, 'z'), f)
  if (D.look.id !== 'industrial') for (const x of [-1, 1]) b.put(plankAt(x * (x0 + r * 1.7), y, 0, r * 0.28, r * 2, r * 0.75, 0.002), f, { tone: 0.8, up: true }) // prettier-ignore
}

// ───────────────────────────── tops ─────────────────────────────

/** A top's side, from its under side (0) to its face (`t`): how far in, how high; and which steps are taken-off edges. */
const EDGES: Record<Edge, (t: number) => { profile: [number, number][]; edges: number[]; soft?: boolean }> = {
  square: (t) => ({ profile: [[0.004, 0], [0, 0.004], [0, t - 0.005], [0.005, t]], edges: [0, 2] }), // prettier-ignore
  bevel: (t) => ({ profile: [[t * 1.1, 0], [0.002, t * 0.62], [0, t - 0.004], [0.004, t]], edges: [2] }), // prettier-ignore
  round: (t) => ({ profile: [[t * 0.45, 0], [t * 0.13, t * 0.14], [0, t * 0.5], [t * 0.13, t * 0.86], [t * 0.45, t]], edges: [], soft: true }), // prettier-ignore
  ogee: (t) => ({ profile: [[t * 0.9, 0], [t * 0.6, t * 0.26], [t * 0.2, t * 0.42], [t * 0.2, t * 0.56], [0, t * 0.7], [0, t * 0.92], [t * 0.12, t]], edges: [3, 5] }), // prettier-ignore
}
export type TopOptions = { top?: Top; edge?: Edge; f?: Finish; corner?: number; thick?: number }
/** A table's top, its face at `y`. Returns the half sides one may put things on. */
export function tableTop(b: Bench, D: Design, hx: number, hz: number, y: number, o: TopOptions = {}): { room: [number, number]; under: number } {
  const kind = o.top ?? D.top
  const f = o.f ?? D.topped
  const t = (o.thick ?? 0.03) * (0.6 + 0.4 * D.thick)
  const e = EDGES[o.edge ?? D.edge](t)
  if (kind === 'planks') {
    const n = clamp(Math.round((hz * 2) / 0.17), 2, 6)
    const w = (hz * 2) / n
    const end = hx > 0.55 && b.d.of('ends').yes(0.5) ? 0.07 : 0
    for (let k = 0; k < n; k++) b.put(plank(-hx + end, hx - end, y - t, y, -hz + k * w, -hz + (k + 1) * w, 0.006), f)
    for (const x of end ? [-1, 1] : []) b.put(plankAt(x * (hx - end / 2), y - t / 2, 0, end / 2, t / 2 + 0.001, hz + 0.006, 0.006), f)
    return { room: [hx - 0.05, hz - 0.04], under: y - t }
  }
  const round = kind === 'round' || kind === 'oval'
  const deep = Math.min(hx, hz)
  const out =
    kind === 'live'
      ? sawn(hx, hz, () => (b.d() - 0.5) * 0.06, 8)
      : round
        ? oval(hx, hz, b.fine ? 28 : 22)
        : kind === 'soft'
          ? squared(hx, hz, o.corner ?? Math.min(0.12, deep * 0.35), 4)
          : squared(hx, hz, 0)
  // (the wander of a sawn edge is one for the whole board)
  const kept = new Map<number, [number, number][]>()
  const first = out(0)
  const same = kind === 'live' ? (i: number) => kept.get(i) ?? first.map(([x, z]): [number, number] => [x * (1 - i / hx), z - Math.sign(z) * i]) : out
  b.put(board(same, e.profile.map(([i, h]) => [i, y - t + h]), { soft: e.soft, edges: e.edges }), f) // prettier-ignore
  if (f.is === 'stone') veins(b, f, hx * (round ? 0.66 : 0.8), hz * (round ? 0.62 : 0.7), y)
  return { room: round ? [hx * 0.66, hz * 0.66] : [hx - 0.05, hz - (kind === 'live' ? 0.09 : 0.04)], under: y - t }
}
/** The veins of a marble top. */
export function veins(b: Bench, f: Finish, hx: number, hz: number, y: number, cx = 0) {
  const d = b.d.of('veins')
  for (let k = 0; k < (hx > 0.35 ? 4 : 2); k++) {
    let [x, z] = [d.in(-hx, hx * 0.4), d.in(-hz, hz)]
    const pts: [number, number][] = [[x, z]]
    const lean = d.in(-0.5, 0.5)
    for (let s = 0; s < 4; s++) pts.push([(x = Math.min(hx, x + d.in(0.05, 0.16) * (hx / 0.5))), (z = clamp(z + (lean + d.bell()) * 0.08, -hz, hz))])
    for (let s = 0; s < 4; s++) {
      const w = 0.004 * (1 - Math.abs(s - 1.5) * 0.35)
      const [p, q] = [pts[s], pts[s + 1]]
      if (q[0] - p[0] < 0.004) continue
      b.put(inlay([[p[0], p[1] - w], [q[0], q[1] - w * 0.8], [q[0], q[1] + w * 0.8], [p[0], p[1] + w]], y + 0.0009), f, { at: [cx, 0, 0], color: lit(f.c2 ?? f.c, 1.1), plain: true }) // prettier-ignore
    }
  }
}
/** The boards under a top, between the legs; cut in the set's own line. */
export function apron(b: Bench, D: Design, hx: number, hz: number, y1: number, tall: number, f: Finish, sides = true) {
  const t = 0.011 * D.thick
  const cut = D.crest === 'scallop' ? 'scallop' : D.crest === 'arch' || D.crest === 'swoop' || D.crest === 'crown' ? 'arch' : 'flat'
  const low = (u: number) => (cut === 'flat' ? 0 : cut === 'arch' ? 0.42 * (1 - u ** 4) * tall : (0.18 + 0.24 * Math.abs(Math.cos(u * Math.PI * 1.5))) * tall)
  const n = cut === 'flat' ? 1 : cut === 'arch' ? 6 : 12
  const one = (h: number) => rail(steps(-h, h, n), (x) => [y1 - tall + low(x / h), y1 + 0.002, -t, t], 0.003)
  for (const z of [-1, 1]) b.put(one(hx).place([0, 0, z * hz]), f)
  if (sides) for (const x of [-1, 1]) b.put(one(hz).place([x * hx, 0, 0], [0, Math.PI / 2, 0]), f)
}

// ───────────────────────────── backs ─────────────────────────────

/** How much a crest stands up over its rail at u (−1 to 1 across), as a share of its rise. */
export const crestAt = (c: Crest, u: number): number => {
  const a = Math.abs(u)
  if (c === 'arch') return 1 - u * u
  if (c === 'swoop') return 0.75 * Math.cos(u * Math.PI * 0.95) * 0.5 + 0.35 + 0.35 * a ** 5
  if (c === 'scallop') return 0.35 + 0.65 * Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - 0.35 * a)
  if (c === 'crown') return Math.exp(-((u / 0.24) ** 2)) + 0.4 * Math.exp(-(((a - 0.72) / 0.16) ** 2)) + 0.05
  if (c === 'step') return a < 0.34 ? 1 : a < 0.68 ? 0.55 : 0.1
  if (c === 'round') return Math.max(0, 1 - a ** 5) ** 0.6
  return 0.4
}
const crestSteps = (c: Crest) => (c === 'flat' ? 4 : c === 'step' ? 0 : c === 'scallop' ? 12 : c === 'crown' ? 14 : 8)
export const crestXs = (c: Crest, hw: number) =>
  c === 'round'
    ? [-1, -0.985, -0.94, -0.85, -0.68, 0, 0.68, 0.85, 0.94, 0.985, 1].map((u) => u * hw)
    : c === 'step'
      ? [-1, -0.681, -0.679, -0.341, -0.339, 0.339, 0.341, 0.679, 0.681, 1].map((u) => u * hw)
      : steps(-hw, hw, crestSteps(c))

export type BackOptions = {
  kind: Back
  /** half its width, how tall over the seat */
  hw: number
  tall: number
  /** where it stands: the seat's height and its back edge; how it leans (radians) */
  y: number
  z: number
  rake: number
  /** its own uprights (else they are the rear legs, already there) */
  posts?: boolean
  f?: Finish
  pad?: Finish
  bow?: number
  crest?: Crest
}
/** A chair's back, made flat and then leaned: everything over the seat between its uprights. */
export function chairBack(b: Bench, D: Design, o: BackOptions) {
  const f = o.f ?? D.frame
  const pad = o.pad ?? D.cloth
  const way = { at: [0, o.y, o.z] as V3, turn: [-o.rake, 0, 0] as V3 }
  const up = { ...way, up: true }
  const { hw, tall: H } = o
  const t = 0.0095 * D.thick
  const r = 0.017 * D.thick
  const bow = o.bow ?? 0.03
  const at = (x: number) => -bow * (1 - (x / hw) ** 2)
  const crest = o.crest ?? D.crest
  const rise = Math.min(0.055, H * 0.13)
  const bar = (y: number, half: number, w = hw + 0.004, tone = 1) => b.put(rail(steps(-w, w, 4), (x) => [y - half, y + half, at(x) - t, at(x) + t]), f, { ...way, tone }) // prettier-ignore
  const head = (y: number, half: number, w = hw + r) => b.put(rail(crestXs(crest, w), (x) => [y - half - (crest === 'arch' || crest === 'swoop' ? -0.3 * rise * crestAt('arch', x / w) : 0), y + half * 0.4 + rise * crestAt(crest, x / w), at(x) * 0.98 - t * 1.25, at(x) + t * 1.25]), f, way) // prettier-ignore
  const upright = (x: number, y0: number, y1: number, w: number, z = at(x)) => b.put(post(x, z, y0, y1, w, t * 0.9, { foot: true, e: 0.003 }), f, up)
  if (o.posts) for (const x of [-1, 1]) b.put(post(x * hw, 0, -0.075, o.kind === 'panel' ? H * 0.72 : H - 0.01, r, r, { foot: true, top: [r * 0.8, r * 0.8] }), f, up)
  const h = 0.032
  if (o.kind === 'ladder') {
    head(H - h * 0.6, h * 0.8)
    const n = H > 0.5 ? 3 : 2
    for (let k = 0; k < n; k++) bar(H * (0.2 + (0.62 * k) / n), h * 0.72)
  }
  if (o.kind === 'slats' || o.kind === 'spindles' || o.kind === 'cross' || o.kind === 'vase' || o.kind === 'cane') {
    head(H - h * 0.7, h)
    const low = o.kind === 'spindles' && !o.posts ? -0.02 : H * 0.17
    if (low > 0) bar(low, h * 0.55)
    const top = H - h
    if (o.kind === 'slats') {
      const n = Math.max(3, Math.round(hw / 0.055))
      for (let k = 0; k < n; k++) upright(((k + 0.5) / n - 0.5) * 2 * (hw - r), low, top, (hw / n) * 0.52)
    }
    if (o.kind === 'spindles') {
      const n = Math.max(4, Math.round(hw / 0.036))
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.5) / n - 0.5) * 2 * (hw - r)
        b.put(rod([x * 0.92, low, at(x)], [x, top, at(x)], 0.0062 * D.thick, { seg: 5, caps: [true, true] }), f, up)
      }
    }
    if (o.kind === 'cross') {
      const [y0, y1] = [low + h * 0.2, top + 0.004]
      for (const s of [-1, 1]) {
        const a: V3 = [-s * (hw - r * 0.4), y0, 0]
        const c: V3 = [s * (hw - r * 0.4), y1, 0]
        b.put(sweep(curve([a, [0, (y0 + y1) / 2, -bow + s * t * 0.7], c], 3), () => cutRect(t * 1.7, t * 0.8, 0.003), { up: [0, 0, 1] }), f, up) // prettier-ignore
      }
    }
    if (o.kind === 'vase') {
      const w = (u: number) => hw * (0.2 + 0.24 * Math.sin(Math.PI * (0.12 + u * 1.1)) ** 2 + 0.14 * u ** 3)
      const rings = steps(0, 1, 8).map((u) => cutRect(w(u), t * 0.8, 0.003).map(([x, z]): V3 => [x, low + (top - low) * u, at(0) + z]))
      b.put(skin(rings, { around: 'crease', edge: (_, k) => k % 2 === 0 }), f, up)
    }
    if (o.kind === 'cane') weave(b, D, hw - r * 0.6, (top - low) / 2 + 0.004, { at: [0, (top + low) / 2, -bow * 0.55], way }, 0.004)
  }
  if (o.kind === 'panel') {
    const y0 = H * 0.32
    b.put(rail(crestXs(crest, hw + r), (x) => [y0 + 0.02 * (x / hw) ** 2, H - rise + rise * crestAt(crest, x / (hw + r)), at(x) - t, at(x) + t], 0.006), f, way) // prettier-ignore
  }
  if (o.kind === 'hoop') {
    const y = (x: number) => H * Math.sqrt(Math.max(0, 1 - Math.abs(x / hw) ** 2.6))
    b.put(pipe(curve([[-hw * 0.96, -0.02, 0], [-hw, H * 0.4, -0.004], [-hw * 0.72, H * 0.86, -bow * 0.6], [0, H, -bow], [hw * 0.72, H * 0.86, -bow * 0.6], [hw, H * 0.4, -0.004], [hw * 0.96, -0.02, 0]], 2), 0.0115 * D.thick, 6), f, up) // prettier-ignore
    const n = 7
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * 1.7 * hw
      b.put(rod([x * 0.82, -0.02, 0], [x, y(x) - 0.012, at(x)], 0.0058 * D.thick, { seg: 5 }), f, up)
    }
  }
  if (o.kind === 'soft' || o.kind === 'buttoned') {
    head(H - h * 0.4, h * 0.6)
    bar(H * 0.16, h * 0.5)
    const [y0, y1] = [H * 0.16, H - h * 0.55]
    const n = o.kind === 'buttoned' ? 6 : 4
    cushion(b, pad, -hw + r * 0.5, hw - r * 0.5, -0.026, 0.03, -(y1 - y0) / 2 - 0.008, (y1 - y0) / 2 + 0.008, { pattern: D.pattern, nx: o.kind === 'buttoned' ? 6 : undefined, nz: n, tuft: o.kind === 'buttoned' ? 0.012 : 0, square: 5 }, { way, at: [0, (y0 + y1) / 2, -bow * 0.62] }) // prettier-ignore
  }
  if (o.kind === 'shell') {
    // a fan of staves (a peacock's), or a cushion sewn in flutes
    const n = 9
    if (D.look.id === 'deco' || D.look.id === 'royal') {
      const fan = steps(-1, 1, n * 2).map((u, k) => {
        const a = u * 1.15
        const l = H * (1 - 0.2 * u * u)
        return { x: Math.sin(a) * l * 0.92 * (hw / (Math.sin(1.15) * H * 0.74)) * 1.08, y: Math.max(0.02, Math.cos(a) * l), k }
      })
      const s = new Shape()
      const ring = (z: number, w: number, bump: number) => fan.map((q) => s.vertex(q.x * (0.6 + 0.4 * w), q.y * w - (1 - w) * 0.03, z + (q.k % 2 ? bump : 0), undefined, 0))
      const rows = [ring(0.012, 0.12, 0.004), ring(0.02, 0.6, 0.02), ring(0.02, 0.94, 0.022), ring(0, 1, 0), ring(-0.02, 1, 0), ring(-0.028, 0.6, 0), ring(-0.02, 0.12, 0)] // prettier-ignore
      for (let q = 0; q + 1 < rows.length; q++) for (let k = 0; k + 1 < fan.length; k++) s.i.push(rows[q][k], rows[q + 1][k + 1], rows[q + 1][k], rows[q][k], rows[q][k + 1], rows[q + 1][k + 1])
      const last = rows[rows.length - 1]
      for (let k = 0; k + 1 < fan.length; k++) s.i.push(last[k], last[k + 1], rows[0][k + 1], last[k], rows[0][k + 1], rows[0][k])
      for (const k of [0, fan.length - 1])
        for (let q = 1; q + 1 < rows.length; q++) {
          if (k) s.i.push(rows[0][k], rows[q + 1][k], rows[q][k]) // prettier-ignore
 else s.i.push(rows[0][k], rows[q][k], rows[q + 1][k]) // prettier-ignore
        }
      b.put(s, pad, way)
      b.put(plank(-hw * 0.72, hw * 0.72, -0.03, 0.03, -0.02, 0.012, 0.005, 'z'), f, way)
      return
    }
    const hub: V3 = [0, 0.02, 0.004]
    const rim = steps(-1, 1, 14).map((u): V3 => {
      const a = u * 1.95
      return [Math.sin(a) * hw * 1.18, H * 0.55 + Math.cos(a) * H * 0.45, -0.01 - 0.05 * Math.max(0, Math.cos(a))]
    })
    b.put(pipe([[-hw * 0.55, -0.02, 0], ...rim.slice(1, -1), [hw * 0.55, -0.02, 0]], 0.0125, 6), f, up)
    const small = rim.map(([x, y, z]): V3 => [x * 0.52, H * 0.2 + (y - H * 0.2) * 0.52, z * 0.6 + 0.002])
    b.put(pipe(small.slice(2, -2), 0.007, 5), f, up)
    for (let k = 3; k < 12; k++) b.put(rod(hub, [rim[k][0], rim[k][1], rim[k][2]], 0.0055, { seg: 5 }), f, up)
    weave(b, D, hw * 0.55, H * 0.13, { at: [0, H * 0.1, 0], way }, 0.005)
  }
}
/** A panel of woven cane: straw with its holes, standing, round a middle. */
export function weave(b: Bench, D: Design, hw: number, hh: number, o: { at: V3; way?: PutOptions }, t = 0.004) {
  const s = new Shape()
  const [n, m] = [clamp(Math.round(hw / 0.03), 4, 12), clamp(Math.round(hh / 0.03), 3, 14)]
  const ids: number[] = []
  const inner = (i: number, j: number) => i > 0 && j > 0 && i < n && j < m
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const id = s.vertex(-hw + (2 * hw * i) / n, -hh + (2 * hh * j) / m, inner(i, j) ? t : 0, undefined, 0)
      if (inner(i, j) && (i + j) % 2) s.m[id] = 0.92
      ids.push(id)
    }
  const at = (i: number, j: number) => ids[j * (n + 1) + i]
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const [p, q, u, v] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      // (cut clear of the holes, so each is a whole diamond)
      if ((i + j) % 2) s.i.push(p, q, v, q, u, v)
      else s.i.push(p, q, u, p, u, v)
    }
  // its back, from the same rim
  const rim: number[] = []
  for (let i = 0; i < n; i++) rim.push(at(i, 0))
  for (let j = 0; j < m; j++) rim.push(at(n, j))
  for (let i = n; i > 0; i--) rim.push(at(i, m))
  for (let j = m; j > 0; j--) rim.push(at(0, j))
  const back = rim.map((k) => s.vertex(s.p[k * 3], s.p[k * 3 + 1], 0, undefined, 0))
  const mid = s.vertex(0, 0, -t, undefined, 0)
  back.forEach((k, i) => s.i.push(mid, back[(i + 1) % back.length], k))
  s.place(o.at)
  b.put(s, D.straw, { ...o.way, plain: true })
}

// ───────────────────────────── soft ─────────────────────────────

export const marksOf = (c: Cloth | undefined): PillowOptions['mark'] =>
  c === 'stripes' ? (i) => i % 2 === 1 : c === 'checks' ? (i, j) => (i + j) % 2 === 1 : c === 'dots' ? (i, j) => i % 2 === 1 && j % 2 === 1 : undefined
export type CushionOptions = {
  pattern?: Cloth
  nx?: number
  nz?: number
  /** how deep its buttons pull it in */ tuft?: number
  square?: number
  crown?: number
  corner?: number
  under?: number
  /** the most squares across it */ most?: number
}
/** A made cushion between two corners (its plan in x and z, its face up); `o.way` stands it up against a back. */
export function cushion(b: Bench, f: Finish, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: CushionOptions = {}, stand?: { way?: PutOptions; at?: V3 }) {
  const [hx, hy, hz] = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]
  const busy = o.pattern && o.pattern !== 'plain' && f.is === 'cloth'
  const odd = (n: number) => n + ((n + 1) % 2)
  const nx = o.nx ?? (busy ? clamp(odd(Math.round(hx / 0.036)), 5, o.most ?? 13) : b.fine ? 5 : 4)
  const nz = o.nz ?? (busy && o.pattern !== 'stripes' ? clamp(odd(Math.round(hz / 0.036)), 5, o.most ?? 13) : b.fine ? 5 : 4)
  const tuft = o.tuft ?? 0
  const shape = pillow(hx, hy, hz, { nx, nz, square: o.square ?? 6, crown: o.crown ?? 0.12, corner: o.corner ?? 0.05, under: o.under, mark: busy ? marksOf(o.pattern) : undefined, dots: o.pattern === 'dots' }) // prettier-ignore
  if (tuft) {
    // each square of the grid is a tuft, each crossing a button's pull
    const n = nx + 1
    const m = nz + 1
    let k = 0
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++, k++) if (i > 0 && j > 0 && i < n - 1 && j < m - 1) shape.p[k * 3 + 1] += (i + j) % 2 ? tuft * 0.55 : -tuft
  }
  const mid: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
  if (stand) {
    // its face looks along +z
    upright(shape).place(stand.at ?? [0, 0, 0])
    b.put(shape.place([mid[0], mid[2], mid[1]]), f, stand.way)
  } else b.put(shape.place(mid), f)
}
/** A thrown cushion, leaning: its middle, how far it leans back, how it is turned. */
export function thrownCushion(b: Bench, f: Finish, at: V3, half: number, lean: number, turn: number, pattern?: Cloth) {
  const n = pattern && pattern !== 'plain' ? 5 : 4
  const s = upright(pillow(half, half * 0.36, half, { nx: n, nz: n, square: 2.1, corner: -0.1, rim: 0.78, mark: marksOf(pattern), dots: pattern === 'dots' }))
  s.place([0, 0, 0], [-lean, 0, 0]).place(at, [0, turn, 0])
  b.put(s, f)
}
/** A blanket thrown over something: `path` is where it lies (y, z), from its front end to its back one. */
export function blanket(b: Bench, f: Finish, path: [number, number][], x: number, hw: number, turn = 0) {
  const s = thrown(path, hw, { nx: 6, thick: 0.014, wave: (i, k) => ((i + (k % 2)) % 2 ? 0.55 : -0.15), mark: (_, k) => k % 3 === 1 })
  if (turn) s.place([0, 0, 0], [0, turn, 0])
  b.put(s.place([x, 0, 0]), f)
}
export { bolster, drape }

// ───────────────────────────── doors, drawers, handles ─────────────────────────────

/** A frame with its middle sunk, facing +z from `z`: each step how far in, and how far out it stands there. */
function stepped(x0: number, x1: number, y0: number, y1: number, z: number, rings: [number, number][], edge: number[]): Shape {
  return skin(
    rings.map(([i, d]): V3[] => [[x0 + i, y0 + i, z + d], [x1 - i, y0 + i, z + d], [x1 - i, y1 - i, z + d], [x0 + i, y1 - i, z + d]]), // prettier-ignore
    { along: 'crease', around: 'crease', edge: (k) => edge.includes(k), caps: [false, true] },
  )
}
export function handle(b: Bench, D: Design, kind: Handle, x: number, y: number, z: number, o: { up?: boolean; wide?: number } = {}): Hold {
  const big0 = D.look.id === 'play' ? 1.7 : 1
  const held: Record<Handle, Hold> = {
    knob: { at: [x, y, z + 0.016 * big0], along: [0, 1, 0], thick: 0.028 * big0 },
    bar: { at: [x, y, z + 0.024], along: o.up ? [0, 1, 0] : [1, 0, 0], thick: 0.01 },
    cup: { at: [x, y - 0.004, z + 0.014], along: [1, 0, 0], thick: 0 },
    ring: { at: [x, y - 0.036, z + 0.011], along: [1, 0, 0], thick: 0.0064 },
    groove: { at: [x, y, z], along: [1, 0, 0], thick: 0 },
  }
  shaped(b, D, kind, x, y, z, o)
  return held[kind]
}
function shaped(b: Bench, D: Design, kind: Handle, x: number, y: number, z: number, o: { up?: boolean; wide?: number }) {
  const wooden = D.look.id === 'play' || D.look.id === 'cottage' || D.look.id === 'scandi'
  const f = wooden && kind === 'knob' ? (D.frame.is === 'wood' ? D.metal : D.wood) : D.metal
  const at = { at: [x, y, z] as V3 }
  const big = D.look.id === 'play' ? 1.7 : 1
  if (kind === 'knob') b.put(turned([[0.006, -0.003], [0.007, 0.008], [0.015, 0.014], [0.014, 0.022], [0, 0.026]].map(([r, h]): [number, number] => [r * big, h * big]), b.seg(8)).place([0, 0, 0], [Math.PI / 2, 0, 0]), f, at) // prettier-ignore
  const w = o.wide ?? 0.055
  if (kind === 'bar') {
    const [hx, hy] = o.up ? [0.005, w * 1.3] : [w, 0.005]
    b.put(plankAt(0, 0, 0.024, hx, hy, 0.005, 0.003, 'z'), f, at)
    for (const s of [-0.75, 0.75]) b.put(plankAt(o.up ? 0 : s * hx, o.up ? s * hy : 0, 0.009, 0.004, 0.004, 0.012, 0), f, at)
  }
  if (kind === 'cup') b.put(rail(steps(-0.038, 0.038, 4), (u) => [-0.012, 0.014 - 14 * u * u, -0.002, 0.006 + 0.018 * Math.sqrt(Math.max(0, 1 - (u / 0.0385) ** 2))], 0.003), f, at) // prettier-ignore
  if (kind === 'ring') {
    b.put(turned([[0.013, -0.002], [0.013, 0.004], [0.006, 0.01], [0, 0.012]], 6).place([0, 0, 0], [Math.PI / 2, 0, 0]), f, at) // prettier-ignore
    const n = 8
    b.put(sweep(Array.from({ length: n }, (_, k): V3 => [Math.sin((k / n) * 6.2832) * 0.019, -0.019 + Math.cos((k / n) * 6.2832) * 0.019, 0.011]), () => circle(0.0032, 4), { ring: true, round: true, up: [0, 0, 1] }), f, at) // prettier-ignore
  }
}
export type FrontOptions = {
  kind?: Design['door']
  f?: Finish
  /** where its handle is: its right, its left, its middle, none */ hand?: 'r' | 'l' | 'm' | 'no'
  handle?: Handle
  pane?: Finish
  /** hung on a wall: its handle is at its foot, where a hand gets to it */ low?: boolean
}
/** A door (or a drawer's front) on a cupboard whose face is at z. */
export function front(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z: number, o: FrontOptions = {}): Hold | null {
  const [w, h] = [x1 - x0, y1 - y0]
  let kind = o.kind ?? D.door
  const small = Math.min(w, h) < 0.13
  if (small && kind !== 'fluted') kind = kind === 'framed' && Math.min(w, h) > 0.1 ? 'framed' : 'flat'
  const f = o.f ?? D.doors
  const g = 0.0022
  const [a, c, d, e] = [x0 + g, x1 - g, y0 + g, y1 - g]
  const up = { up: h > w * 0.9 }
  const k = clamp(Math.min(w, h) * 0.16, 0.024, 0.06)
  const t = 0.018
  let face = t
  if (kind === 'flat') b.put(stepped(a, c, d, e, z, [[0, -0.002], [0, t - 0.004], [0.004, t]], [1]), f, up) // prettier-ignore
  else if (kind === 'framed') b.put(stepped(a, c, d, e, z, [[0, -0.002], [0, t - 0.004], [0.004, t], [k, t], [k + 0.008, t - 0.011], [k + 0.02, t - 0.011], [k + 0.036, t - 0.004]].filter(([i]) => i * 2 < Math.min(w, h) * 0.8) as [number, number][], [1, 3, 5]), f, up) // prettier-ignore
  if (kind === 'framed' && D.look.id === 'royal') {
    // a gilded bead round the panel
    b.put(skin([[k - 0.004, t - 0.002], [k, t + 0.0035], [k + 0.008, t - 0.004], [k - 0.004, t - 0.002]].map(([i, q]): V3[] => [[a + i, d + i, z + q], [c - i, d + i, z + q], [c - i, e - i, z + q], [a + i, e - i, z + q]]), { along: 'crease', around: 'crease', caps: [false, false] }), D.metal) // prettier-ignore
  }
  if (kind === 'planks') {
    const n = clamp(Math.round(w / 0.1), 2, 6)
    const s = (c - a) / n
    for (let q = 0; q < n; q++) b.put(stepped(a + q * s, a + (q + 1) * s, d, e, z, [[0, -0.002], [0, t - 0.009], [0.005, t - 0.004]], [1]), f, { up: true }) // prettier-ignore
    if (h > 0.4) for (const y of [d + h * 0.16, e - h * 0.16]) b.put(stepped(a + 0.012, c - 0.012, y - 0.026, y + 0.026, z + t - 0.006, [[0, -0.004], [0, 0.007], [0.004, 0.011]], [1]), f, { tone: 0.94 }) // prettier-ignore
    face = t - 0.004
  } else if (kind === 'fluted') {
    const n = clamp(Math.round(w / 0.034), 4, 26)
    const s = new Shape()
    const xs = steps(a, c, n * 2)
    const row = (y: number) => [
      ...xs.map((x, q) => s.vertex(x, y, z + (q % 2 ? t + 0.004 : t - 0.006), undefined, 0)),
      s.vertex(c, y, z - 0.002, undefined, 0),
      s.vertex(a, y, z - 0.002, undefined, 0),
    ]
    const [p, q] = [row(d), row(e)]
    for (let v = 0; v + 1 < p.length; v++) s.i.push(p[v], p[v + 1], q[v + 1], p[v], q[v + 1], q[v])
    s.i.push(p[p.length - 1], p[0], q[0], p[p.length - 1], q[0], q[p.length - 1])
    // its ends, flute by flute
    for (const [y, turn] of [
      [d, 0],
      [e, 1],
    ] as const) {
      const r = row(y)
      const m = r.length
      for (let v = 0; v + 1 < xs.length; v++) {
        const tri = v < xs.length / 2 ? [r[v], r[m - 1], r[v + 1]] : [r[v], r[m - 2], r[v + 1]]
        s.i.push(...(turn ? [tri[0], tri[2], tri[1]] : tri))
      }
      const v = Math.floor(xs.length / 2 + 0.5)
      s.i.push(...(turn ? [r[v], r[m - 2], r[m - 1]] : [r[v], r[m - 1], r[m - 2]]))
    }
    b.put(s, f, { up: true })
    face = t - 0.004
  } else if (kind !== 'flat' && kind !== 'framed') {
    // a frame round something else: slats, panes, paper, cane
    b.put(stepped(a, c, d, e, z, [[0, -0.002], [0, t - 0.004], [0.004, t], [k, t], [k + 0.003, 0.003]], [1]), f, up) // prettier-ignore
    const [p, q, r, s] = [a + k, c - k, d + k, e - k]
    if (kind === 'louvre') {
      const n = clamp(Math.round((s - r) / 0.045), 2, 18)
      const step = (s - r) / n
      for (let v = 0; v < n; v++) b.put(plank(p - 0.003, q + 0.003, -0.004, 0.004, -step * 0.5, step * 0.62, 0), f, { at: [0, r + (v + 0.5) * step, z + 0.0095], turn: [Math.PI / 2 - 0.42, 0, 0] }) // prettier-ignore
    } else if (kind === 'cane') weave(b, D, (q - p) / 2 + 0.002, (s - r) / 2 + 0.002, { at: [(p + q) / 2, (r + s) / 2, z + 0.004] }, 0.004)
    else {
      const paper = kind === 'lattice'
      b.put(plank(p - 0.002, q + 0.002, r - 0.002, s + 0.002, z + 0.001, z + 0.006, 0, 'z'), o.pane ?? (paper ? { is: 'glaze', of: 'paper', c: [0.86, 0.8, 0.66] } : D.glass))
      const bar = 0.0042
      const nx = paper ? Math.max(1, Math.round((q - p) / 0.13)) : q - p > 0.3 ? 2 : 1
      const ny = paper ? Math.max(2, Math.round((s - r) / 0.16)) : Math.max(1, Math.round((s - r) / 0.28))
      for (let v = 1; v < nx; v++) b.put(plankAt(p + ((q - p) * v) / nx, (r + s) / 2, z + 0.009, bar, (s - r) / 2 + 0.003, 0.005, 0), f, { up: true })
      for (let v = 1; v < ny; v++) b.put(plankAt((p + q) / 2, r + ((s - r) * v) / ny, z + 0.0085, (q - p) / 2 + 0.003, bar, 0.0045, 0), f)
    }
  }
  const hand = o.hand ?? 'r'
  // (a narrow framed front ends at the bottom of its sunk panel)
  if (kind === 'framed' && hand === 'm') face = (k + 0.036) * 2 < Math.min(w, h) * 0.8 ? t - 0.004 : (k + 0.008) * 2 < Math.min(w, h) * 0.8 ? t - 0.011 : t
  if (hand === 'no') return null
  const hk = o.handle ?? D.handle
  const m = (x0 + x1) / 2
  if (hk === 'groove') {
    // a hand's hold cut in its upper edge
    b.put(hand === 'm' ? plankAt(m, y1 - 0.012, z + face - 0.001, Math.min(0.06, w * 0.3), 0.006, 0.003, 0) : plankAt(hand === 'r' ? x1 - 0.013 : x0 + 0.013, (y0 + y1) / 2 + h * 0.1, z + face - 0.001, 0.005, 0.05, 0.003, 0), f, { tone: 0.38 }) // prettier-ignore
    return hand === 'm'
      ? { at: [m, y1 - 0.012, z + face], along: [1, 0, 0], thick: 0 }
      : { at: [hand === 'r' ? x1 - 0.013 : x0 + 0.013, (y0 + y1) / 2 + h * 0.1, z + face], along: [0, 1, 0], thick: 0 }
  }
  if (hand === 'm') {
    // (two on a wide drawer: one hand takes the right one)
    if (w > 0.62 && hk !== 'bar') return [-1, 1].map((s) => handle(b, D, hk, m + s * w * 0.28, (y0 + y1) / 2, z + face))[1]
    return handle(b, D, hk, m, (y0 + y1) / 2 + (hk === 'ring' ? 0.012 : 0), z + face, { wide: clamp(w * 0.16, 0.035, 0.16) })
  }
  const inset = kind === 'framed' || kind === 'glass' || kind === 'louvre' || kind === 'lattice' || kind === 'cane' ? k / 2 : 0.04
  const y = o.low ? y0 + Math.min(0.12, h * 0.25) : y0 > 1 ? y0 + h * 0.2 : h > 1 ? (y0 + y1) / 2 : y1 - Math.min(0.12, h * 0.25)
  return handle(b, D, hk === 'cup' ? 'knob' : hk, hand === 'r' ? x1 - inset : x0 + inset, y, z + face, { up: true })
}
/** How far a door swings open, and how far a drawer comes out of what it is in (at most). */
const SWING = 1.75
const DRAWN = 0.3
/** A door on its hinges, at the side away from its handle; `inside`: what is behind it. */
export function door(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z: number, o: FrontOptions = {}, inside?: (q: Bench) => V3 | void) {
  const left = o.hand === 'l'
  b.opens(
    { hinge: [left ? x1 : x0, y0, z], swing: left ? SWING : -SWING },
    (q) => {
      const h = front(q, D, x0, x1, y0, y1, z, o)
      if (q === b) return h
      // (open, it is seen from behind too: a back of its own, only round what one sees through)
      const back = q.side('back')
      const kind = o.kind ?? D.door
      const [p, r, low, top, g] = [x0 + 0.0022, x1 - 0.0022, y0 + 0.0022, y1 - 0.0022, clamp(Math.min(x1 - x0, y1 - y0) * 0.16, 0.024, 0.06)]
      const whole = kind === 'flat' || kind === 'framed' || kind === 'planks'
      const boards = whole ? [[p, r, low, top]] : [[p, p + g, low, top], [r - g, r, low, top], [p + g, r - g, low, low + g], [p + g, r - g, top - g, top]] // prettier-ignore
      if (kind !== 'fluted') for (const [l, m, n, u] of boards) back.put(plank(l, m, n, u, z - 0.005, z - 0.0015, 0, 'z'), o.f ?? D.doors, { up: u - n > m - l, tone: 0.92 })
      q.take(back)
      return h
    },
    inside,
  )
}
/** A drawer `deep` from its front to its back: its front, and when it is drawn out, the box behind it with a few things in. */
export function drawer(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z: number, deep: number, o: FrontOptions = {}) {
  const long = Math.min(DRAWN, deep * 0.62)
  b.opens({ slide: [0, 0, 1], long }, (q) => {
    const h = front(q, D, x0, x1, y0, y1, z, { hand: 'm', ...o })
    if (q === b) return h
    // (its box goes with it: sides, a back and a bottom, a cloth folded in it)
    const [p, r, low, top, back] = [x0 + 0.012, x1 - 0.012, y0 + 0.012, y1 - 0.03, z - Math.min(deep - 0.03, long + 0.1)]
    const f = D.frame.is === 'wood' ? D.frame : D.wood
    for (const s of [0, 1]) q.put(plank(s ? r - 0.012 : p, s ? r : p + 0.012, low, top, back, z, 0.002, 'z'), f, { tone: 1.12 })
    q.put(plank(p + 0.012, r - 0.012, low, top, back, back + 0.012, 0.002), f, { tone: 1.12 })
    q.put(plank(p + 0.012, r - 0.012, low, low + 0.008, back + 0.012, z, 0), f, { tone: 0.9 })
    const [mx, hw] = [(p + r) / 2, (r - p) / 2 - 0.03]
    q.put(plank(mx - hw * 0.8, mx + hw * 0.1, low + 0.008, low + 0.03, z - long * 0.8, z - 0.03, 0.006), { is: 'cloth', c: hex(D.plan.cloth) })
    q.put(plank(mx + hw * 0.3, mx + hw * 0.85, low + 0.008, low + 0.022, z - long * 0.7, z - 0.04, 0.004), { is: 'cloth', c: [0.93, 0.9, 0.84] })
    return h
    // (a hand goes into it from over its edge, in the part of it that is out)
  }, () => [(x0 + x1) / 2, Math.max(y0 + 0.05, y1 - 0.045), z + Math.min(long, 0.2) * 0.5]) // prettier-ignore
}

/** The case of a cupboard: its sides, top and bottom, dark within its face, so the gaps round its doors are shadow. */
export function carcass(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, f: Finish = D.frame, t = 0.02, bay?: [number, number]) {
  for (const s of [0, 1]) b.put(plank(s ? x1 - t : x0, s ? x1 : x0 + t, y0, y1, z0, z1, 0.004, 'z'), f, { up: true })
  b.put(plank(x0 + t, x1 - t, y0, y0 + t, z0 + 0.002, z1 - 0.001, 0), f)
  if (D.look.id === 'bamboo') for (const x of [x0 + 0.004, x1 - 0.004]) b.put(rod([x, y0 - 0.004, z1 - 0.004], [x, y1, z1 - 0.004], 0.0135, { seg: 7 }), f, { up: true, tone: 0.9 })
  b.put(plank(x0 + t, x1 - t, y1 - t, y1, z0 + 0.002, z1 - 0.001, 0), f)
  if (!bay) return void b.put(plank(x0 + t, x1 - t, y0 + t, y1 - t, z0, z1 - 0.004, 0), f, { tone: 0.34, plain: true })
  // (one of its doors is open: from `bay[0]` to `bay[1]` it is hollow, a back and a wall each side; dark behind the others.
  // The rest of the piece keeps the tones it has shut: this board's throw of the dice is made all the same.)
  b.d()
  const q = b.side('bay')
  const [p, r] = [Math.max(bay[0], x0 + t), Math.min(bay[1], x1 - t)]
  if (p - x0 - t > 0.004) q.put(plank(x0 + t, p, y0 + t, y1 - t, z0, z1 - 0.004, 0), f, { tone: 0.34, plain: true })
  if (x1 - t - r > 0.004) q.put(plank(r, x1 - t, y0 + t, y1 - t, z0, z1 - 0.004, 0), f, { tone: 0.34, plain: true })
  q.put(plank(p - 0.001, r + 0.001, y0 + t - 0.001, y1 - t + 0.001, z0, z0 + 0.012, 0), f, { tone: 0.62, plain: true })
  for (const s of [0, 1]) q.put(plank(s ? r - 0.006 : p - 0.001, s ? r + 0.001 : p + 0.006, y0 + t - 0.001, y1 - t + 0.001, z0 + 0.01, z1 - 0.004, 0), f, { tone: 0.72, plain: true })
  b.take(q)
}
/** Open shelves in their case: sides, back and boards, the light falling off to the back. Returns each board's face. */
export function shelves(
  b: Bench,
  D: Design,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  n: number,
  o: { f?: Finish; t?: number; back?: boolean; sides?: boolean; inner?: Finish } = {},
): number[] {
  const f = o.f ?? D.frame
  const t = o.t ?? 0.02
  const deep = (_x: number, _y: number, z: number) => 0.62 + 0.38 * clamp((z - z0) / (z1 - z0), 0, 1)
  if (o.sides ?? true) for (const s of [0, 1]) b.put(plank(s ? x1 - t : x0, s ? x1 : x0 + t, y0, y1, z0, z1, 0.004, 'z'), f, { up: true, shade: deep })
  if (o.back ?? true) b.put(plank(x0 + t * 0.5, x1 - t * 0.5, y0, y1, z0, z0 + 0.01, 0), o.inner ?? f, { up: true, tone: 0.66 })
  const ys: number[] = []
  for (let k = 0; k <= n; k++) {
    const y = y0 + ((y1 - y0 - t) * k) / n
    b.put(plank(x0 + t * 0.6, x1 - t * 0.6, y, y + t, z0 + 0.003, z1 - (k && k < n ? 0.006 : 0.001), 0.003, 'z', true), f, { shade: deep })
    if (k < n) ys.push(y + t)
  }
  return ys
}
/** A moulding round the head of a cupboard, its foot at y. Returns its height. */
export function cornice(b: Bench, D: Design, x0: number, x1: number, y: number, z0: number, z1: number, f: Finish = D.frame): number {
  const k = D.look.cornice
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  const out = 0.012 + 0.03 * k
  const [hx, hz] = [(x1 - x0) / 2 + out, (z1 - z0) / 2 + out / 2]
  // (it stands out to the front and the sides; its back is the wall's)
  if (k < 0.35) {
    b.put(board(squared(hx - out * 0.6, hz - out * 0.2), [[0.003, 0], [0, 0.004], [0, 0.022], [0.004, 0.026]], { edges: [0, 2] }).place([cx, y - 0.002, cz + out * 0.2]), f) // prettier-ignore
    return 0.024
  }
  const h = 0.03 + 0.05 * k
  b.put(board(squared(hx, hz), [[out * 0.9, 0], [out * 0.9, h * 0.2], [out * 0.62, h * 0.34], [out * 0.5, h * 0.52], [out * 0.12, h * 0.74], [0, h * 0.8], [0, h * 0.95], [0.004, h]], { edges: [6] }).place([cx, y - 0.002, cz + out / 2]), f) // prettier-ignore
  return h - 0.002
}
/** The carved head over a cupboard, a mirror or a bed: the set's crest on a board. */
export function crestBoard(b: Bench, D: Design, hw: number, y: number, z: number, rise: number, f: Finish, t = 0.011, crest: Crest = D.crest, low = 0.02) {
  if (crest === 'flat') return 0
  b.put(
    rail(crestXs(crest, hw), (x) => [y - low, y + 0.012 + rise * crestAt(crest, x / hw), z - t, z + t], 0.004),
    D.look.id === 'royal' ? D.metal : f,
  )
  return rise + 0.012
}
