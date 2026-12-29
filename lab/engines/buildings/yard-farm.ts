import { noise3, type V3 } from '../../../src/lib/sculpt'
import { block } from '../../../src/models/wildsKit'
import { bird, hen } from './life'
import { jar } from './yard-water'
import {
  as, bale, bead, beam, bent, bloom, box3, crate, CREAM, crop, dark, face, footGrass, gable, gableEnd, hoop, IRON, logBetween, mix, pipe, pole, post, ROPE, scallops, sheet, slope, SOIL, stick, stone, STRAW, straws, tip, tube, turned, weave, wheel, WHITE, TAU, type Good, type Y,
} from './yard-kit' // prettier-ignore

// What a farm has about it: carts, coops, hives, hay, a scarecrow, a dog's house, a barrow.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]
const GOODS: Good[] = ['apple', 'orange', 'tomato', 'cabbage', 'carrot', 'melon', 'lemon']

/** A box of boards, open above: a cart's body. */
function body(y: Y, hx: number, hz: number, y0: number, h: number, flare: number, c: V3, rows = 2, open = '') {
  const s = y.put.wood
  const n = Math.round((hz * 2) / 0.16)
  for (let k = 0; k < n; k++) box3(y.raw, [0, y0, -hz + (hz * 2 * (k + 0.5)) / n], X, UP, Z, [-hx, hx], [-0.02, 0.018], [-hz / n + 0.003, hz / n - 0.003], y.bare(y.d.in(0.85, 1.1)))
  for (const m of [-1, 1]) beam(s, [m * hx * 0.62, y0 - 0.045, -hz + 0.02], [m * hx * 0.62, y0 - 0.045, hz - 0.02], 0.03, 0.03, dark(c, 0.75))
  for (let i = 0; i < rows; i++) {
    const [a, b] = [y0 + 0.01 + (h * i) / rows, y0 + (h * (i + 0.9)) / rows]
    const o = (flare * (i + 0.5)) / rows
    for (const m of [-1, 1]) box3(s, [m * (hx + o), 0, 0], X, UP, Z, [-0.016, 0.016], [a, b], [-hz - 0.03, hz + 0.03], dark(c, 0.92 + (i % 2) * 0.12))
    for (const m of [-1, 1]) if (!open.includes(m > 0 ? 'f' : 'k')) box3(s, [0, 0, m * hz], X, UP, Z, [-hx - o, hx + o], [a, b], [-0.016, 0.016], dark(c, 0.95 + (i % 2) * 0.1)) // prettier-ignore
  }
  for (const m of [-1, 1]) for (const z of [-hz * 0.72, 0, hz * 0.72]) beam(s, [m * (hx + 0.02), y0 - 0.06, z], [m * (hx + flare + 0.035), y0 + h + 0.03, z], 0.022, 0.026, dark(c, 0.8))
}
export function cart(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.accent : look.wood
  const red = y.painted ? mix(look.flower, look.trim, 0.2) : dark(look.wood, 1.2)
  if (form === 2 || form === 4) {
    // four wheels, two of them small; with a cloth over hoops, or the hay's ladders
    const [hx, hz, y0] = [0.62, 1.15, 0.72]
    body(y, hx, hz, y0, 0.42, 0.1, c, 2)
    for (const [z, r] of [
      [-0.72, 0.48],
      [0.74, 0.38],
    ] as const) {
      logBetween(y.raw, [-hx - 0.14, r, z], [hx + 0.14, r, z], 0.045, y.bare(0.7), CREAM, 7)
      box3(y.raw, [0, 0, z], X, UP, Z, [-0.42, 0.42], [r, y0 - 0.01], [-0.06, 0.06], y.bare(0.75))
      for (const m of [-1, 1]) wheel(y, [m * (hx + 0.2), r, z], r, X, red, 10)
    }
    beam(y.raw, [0, 0.52, 0.76], [0, 0.4, 2.15], 0.035, 0.04, y.bare(0.9))
    beam(y.raw, [-0.35, 0.4, 2.08], [0.35, 0.4, 2.08], 0.03, 0.03, y.bare(0.9))
    if (form === 4) {
      const n = y.n(9, 5)
      const m = 6
      const at2 = (i: number, j: number): V3 => {
        const a = (i / n) * Math.PI
        const z = -hz - 0.12 + ((hz * 2 + 0.24) * j) / m
        const sag = 0.022 * Math.abs(Math.sin((j / m) * Math.PI * 3))
        return [-Math.cos(a) * (0.74 - sag), y0 + 0.36 + Math.sin(a) * (0.98 - sag), z * (1 + 0.06 * Math.sin(a))]
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) face(put.cloth, [at2(i, j), at2(i, j + 1), at2(i + 1, j + 1), at2(i + 1, j)], dark(weave(y, CREAM, mix(CREAM, look.accent, 0.75), j, i), 1 - 0.03 * (j % 2)), 0) // prettier-ignore
      for (const z of [-hz * 0.97, 0, hz * 0.97]) tube(y.raw, Array.from({ length: n + 1 }, (_, i): V3 => [-Math.cos((i / n) * Math.PI) * 0.72, y0 + 0.36 + Math.sin((i / n) * Math.PI) * 0.96, z]), 0.016, y.bare(1.1), 4) // prettier-ignore
      if (y.full > 0.3) {
        bale(y, [0, y0 + 0.02, 0.45], [0.42, 0.17, 0.25], 0)
        crate(y, [0.2, y0 + 0.02, -0.7], 0.26, 0.26, 0.18, d.pick(GOODS))
        jar(y, [-0.32, y0 + 0.02, -0.72], 0.46, look.roof)
      }
      y.mark('sit', [0, y0 + 0.36, 0.45], 0)
      y.solid(0, 0, 0.8, 1.9, 1.25)
      return
    }
    // ladders fore and aft
    for (const m of [-1, 1]) {
      for (const x of [-0.5, 0.5]) beam(y.raw, [x, y0 + 0.05, m * hz], [x, y0 + 0.95, m * (hz + 0.28)], 0.025, 0.025, y.bare())
      for (let k = 0; k < 4; k++) stick(y.raw, [-0.56, y0 + 0.3 + k * 0.19, m * (hz + 0.08 + k * 0.06)], [0.56, y0 + 0.3 + k * 0.19, m * (hz + 0.08 + k * 0.06)], 0.017, y.bare(1.1))
    }
    if (y.full > 0.25) load(y, hx + 0.05, hz, y0 + 0.36, 0.35 + y.full * 0.5)
    y.solid(0, 0, 0.8, 1.5, 1.3)
    return
  }
  if (form === 3) {
    // a flower seller's: steps of pots on two big wheels, a small roof of cloth
    const y0 = 0.62
    body(y, 0.78, 0.42, y0, 0.2, 0.02, c, 1)
    for (const m of [-1, 1]) wheel(y, [m * 0.9, 0.42, -0.05], 0.42, X, red, 8)
    logBetween(y.raw, [-0.95, 0.42, -0.05], [0.95, 0.42, -0.05], 0.035, y.bare(0.7), CREAM, 6)
    for (const m of [-0.62, 0.62]) {
      beam(put.wood, [m, 0, 0.36], [m, y0, 0.36], 0.03, 0.03, y.w(0.9))
      post(y, m * 1.16, -0.38, 2.01, 0.026, y.w())
      beam(put.wood, [m * 1.05, y0 - 0.03, 0.35], [m * 1.05, y0 + 0.1, 0.95], 0.024, 0.024, y.w())
    }
    stick(y.raw, [-0.68, y0 + 0.1, 0.93], [0.68, y0 + 0.1, 0.93], 0.022, y.bare(1.2))
    box3(put.wood, [0, 0, -0.24], X, UP, Z, [-0.76, 0.76], [y0 + 0.3, y0 + 0.34], [-0.14, 0.14], y.w())
    for (const x of [-0.6, 0.6]) box3(put.wood, [x, 0, -0.24], X, UP, Z, [-0.02, 0.02], [y0, y0 + 0.31], [-0.12, 0.12], y.w(0.9))
    for (const [z, h, n] of [
      [0.18, y0 + 0.02, 4],
      [-0.24, y0 + 0.34, 4],
    ] as const)
      for (let k = 0; k < n; k++) {
        const x = -0.57 + (1.14 * k) / (n - 1)
        turned(as(put, 'trim', 'iron'), x, z, [[0.075, h], [0.11, h + 0.2], [0.095, h + 0.2], [0.08, h + 0.16]], 7, dark(mix([0.45, 0.47, 0.48], look.accent, k % 2 ? 0.5 : 0), 1), { foot: true, top: true }) // prettier-ignore
        const col = d.pick([look.flower, mix(look.flower, WHITE, 0.6), [0.9, 0.62, 0.1] as V3, [0.45, 0.25, 0.6] as V3, [0.9, 0.4, 0.45] as V3])
        for (let i = 0; i < y.n(4, 2); i++) bloom(y, [x + d.in(-0.05, 0.05), h + 0.16, z + d.in(-0.05, 0.05)], d.in(0.16, 0.27), dark(col, d.in(0.85, 1.15)), 0.062)
      }
    canopy(y, 0.95, 0.62, 1.88, 0.24, 0, look.accent, mix(look.trim, WHITE, 0.4))
    y.solid(0, 0, 0.95, 0.9, 0.6)
    return
  }
  // two high wheels and two shafts, resting on them
  const y0 = 0.62
  body(y, 0.55, 0.72, y0, 0.36, 0.12, c, 2)
  for (const m of [-1, 1]) {
    wheel(y, [m * 0.78, 0.55, -0.12], 0.55, X, red, 10)
    put.wood.add(pipe([[m * 0.44, y0 - 0.05, 0.3], [m * 0.42, y0 - 0.06, 0.8], [m * 0.36, 0.34, 1.75], [m * 0.34, 0.03, 2.0]], [0.038, 0.036, 0.03, 0.026], { seg: 6, ends: ['flat', 'flat'], colour: () => look.wood, cut: () => CREAM })) // prettier-ignore
  }
  logBetween(y.raw, [-0.84, 0.55, -0.12], [0.84, 0.55, -0.12], 0.04, y.bare(0.7), CREAM, 7)
  beam(y.raw, [-0.44, 0.44, 1.45], [0.44, 0.44, 1.45], 0.022, 0.022, y.bare())
  if (y.full > 0.2) load(y, 0.55, 0.7, y0 + 0.28, 0.2 + y.full * 0.5)
  if (y.full > 0.55) stick(y.raw, [0.2, y0 + 0.4, 0.2], [0.5, y0 + 1.35, 0.42], 0.016, y.bare(1.3))
  y.solid(0, 0, 0.8, 1.1, 0.8)
}
/** Hay heaped on a cart. */
function load(y: Y, hx: number, hz: number, y0: number, h: number, deep = 0.36) {
  const s = y.put.hay
  const [nu, nv] = [y.n(8, 5), y.n(9, 5)]
  const seed = y.d() * 50
  const f = (a: number, b: number): V3 => {
    const [u, v] = [a * 2 - 1, b * 2 - 1]
    const k = Math.sqrt(Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(v)) ** 3))
    return [u * hx * (1.02 + 0.14 * k), y0 + h * k * (0.8 + 0.4 * noise3(u * 1.6 + seed, v * 1.6, seed)), v * hz * (1.02 + 0.1 * k)]
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const p = [f(i / nu, j / nv), f(i / nu, (j + 1) / nv), f((i + 1) / nu, (j + 1) / nv), f((i + 1) / nu, j / nv)]
      face(s, p, dark(STRAW, y.d.in(0.82, 1.15) * (0.8 + (p[0][1] - y0) * 0.35)), 1)
    }
  // (what lies in the cart under it)
  box3(s, [0, y0, 0], X, UP, Z, [-hx * 0.88, hx * 0.88], [-deep, 0.06], [-hz * 0.9, hz * 0.9], dark(STRAW, 0.7), 1)
  straws(y, [0, y0, 0], [hx, h * 0.95, hz], 46, 0.18)
}
/** A cloth roof on four posts, falling to the front (+z) or both ways (`drop` 0: round-backed). */
export function canopy(y: Y, hx: number, hz: number, top: number, fall: number, z: number, a: V3, b: V3, n = Math.round((hx * 2) / 0.24)) {
  const m = 4
  const f = (s: number, t: number): V3 => [-hx + 2 * hx * s, top + 0.02 + fall * Math.sin(Math.PI * (0.1 + 0.8 * t)) - fall * 0.31, z - hz + 2 * hz * t]
  sheet(y, n, m, (s, t) => f(s, 1 - t), (i, j) => weave(y, a, b, i, j)) // prettier-ignore
  scallops(y, f(0, 1), f(1, 1), n, 0.17, (k) => weave(y, a, b, k, 0))
  scallops(y, f(1, 0), f(0, 0), n, 0.17, (k) => weave(y, a, b, n - 1 - k, 0))
  for (const x of [0, 1]) {
    const p = Array.from({ length: m + 1 }, (_, j) => f(x, j / m))
    face(y.put.cloth, x ? p : [...p].reverse(), a, 0)
  }
}

export function coop(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.wall : look.wood
  const coat = d.pick([[0.8, 0.72, 0.6], [0.42, 0.17, 0.06], [0.62, 0.4, 0.14], [0.1, 0.09, 0.09]] as V3[]) // prettier-ignore
  const boards = (z: number, x0: number, x1: number, y0: number, high: (x: number) => number, q: V3) => {
    const n = Math.max(2, Math.round((x1 - x0) / 0.15))
    for (let k = 0; k < n; k++) {
      const [a, b] = [x0 + ((x1 - x0) * k) / n + 0.003, x0 + ((x1 - x0) * (k + 1)) / n - 0.003]
      const p = [[a, y0, z], [b, y0, z], [b, high(b), z], [a, high(a), z]] as V3[] // prettier-ignore
      const g = dark(q, d.in(0.9, 1.08))
      const t = 0.022
      const o = (l: V3[], e: number) => l.map((v): V3 => [v[0], v[1], v[2] + e])
      face(put.wood, o(p, t), g, 0.8)
      face(put.wood, o([...p].reverse(), -t), g, 0.8)
      for (let i = 0; i < 4; i++) face(put.wood, [o(p, -t)[i], o(p, -t)[(i + 1) % 4], o(p, t)[(i + 1) % 4], o(p, t)[i]], dark(g, 0.85), 0.4)
    }
  }
  const ramp = (a: V3, b: V3) => {
    const l = Math.hypot(b[1] - a[1], b[2] - a[2])
    const v: V3 = [0, (b[1] - a[1]) / l, (b[2] - a[2]) / l]
    box3(y.raw, a, X, [0, -v[2], v[1]], v, [-0.13, 0.13], [-0.012, 0.012], [0, l], y.bare(1.05))
    for (let k = 1; k < 6; k++) box3(y.raw, [a[0], a[1] + (v[1] * l * k) / 6, a[2] + (v[2] * l * k) / 6], X, [0, v[2], -v[1]], v, [-0.13, 0.13], [0.01, 0.03], [-0.012, 0.012], y.bare(0.85)) // prettier-ignore
  }
  const hole = (x: number, y0: number, z: number) => {
    box3(put.trim, [x, y0, z], X, UP, Z, [-0.13, 0.13], [0, 0.34], [0.005, 0.03], [0.02, 0.014, 0.01], 0)
    for (const m of [-1, 1]) box3(put.trim, [x + m * 0.15, y0, z], X, UP, Z, [-0.025, 0.025], [0, 0.38], [0, 0.05], look.trim, 0)
    box3(put.trim, [x, y0 + 0.34, z], X, UP, Z, [-0.19, 0.19], [0, 0.05], [0, 0.055], look.trim, 0)
  }
  /** Wire on a frame: thin bars, far apart. */
  const wire = (a: V3, b: V3, h: number) => {
    const n = y.n(Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.13), 3)
    for (let k = 1; k < n; k++) {
      const p: V3 = [a[0] + ((b[0] - a[0]) * k) / n, a[1], a[2] + ((b[2] - a[2]) * k) / n]
      stick(put.metal, p, [p[0], p[1] + h, p[2]], 0.0035, [0.3, 0.31, 0.32])
    }
    for (const t of [0.33, 0.66]) stick(put.metal, [a[0], a[1] + h * t, a[2]], [b[0], b[1] + h * t, b[2]], 0.0035, [0.3, 0.31, 0.32])
  }
  if (form === 2) {
    // an A: half of it boards, half wire
    const [w, h, L] = [0.62, 1.12, 1.05]
    for (const z of [-L, 0, L]) for (const m of [-1, 1]) beam(put.wood, [m * w, 0.02, z], [0, h, z], 0.026, 0.03, y.w())
    for (const m of [-1, 1]) beam(put.wood, [m * w, 0.035, -L], [m * w, 0.035, L], 0.03, 0.035, y.w())
    beam(put.wood, [0, h, -L - 0.03], [0, h, L + 0.03], 0.035, 0.035, y.w())
    const l = Math.hypot(w, h)
    for (const m of [-1, 1]) slope(y, [0, h + 0.05, -L / 2], [(m * w) / l, -h / l, 0], [(m * h) / l, w / l, 0], L / 2 + 0.04, l * 0.96)
    gableEnd(put.wood, w - 0.03, 0.04, h - 0.1, -L + 0.0, 0.018, c)
    gableEnd(put.wood, w - 0.03, 0.04, h - 0.1, 0.0, 0.018, c)
    hole(0, 0.06, 0.018)
    for (const m of [-1, 1]) for (let k = 1; k < y.n(8, 4); k++) stick(put.metal, [m * w, 0.05, (L * k) / 8], [0, h, (L * k) / 8], 0.0035, [0.3, 0.31, 0.32])
    for (const m of [-1, 1]) for (const t of [0.35, 0.68]) stick(put.metal, [m * w * (1 - t), h * t, 0], [m * w * (1 - t), h * t, L], 0.0035, [0.3, 0.31, 0.32])
    for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) stick(put.metal, [x, 0.03, L], [x, h * (1 - Math.abs(x) / w), L], 0.0035, [0.3, 0.31, 0.32])
    if (y.full > 0.2) hen(as(put, 'trim', 'none'), [0.12, 0, 0.55], 0.6, coat)
    y.solid(0, 0, w, h, L)
    footGrass(y, 0.75, 12, 1.1)
    return
  }
  const wheels = form === 3
  const [hx, hz, y0, h] = wheels ? [0.8, 0.6, 0.52, 0.8] : [0.72, 0.62, 0.55, 0.72]
  const rise = 0.42
  if (wheels) {
    for (const m of [-1, 1]) for (const x of [-0.5, 0.5]) wheel(y, [x, 0.27, m * (hz + 0.1)], 0.27, Z, y.painted ? look.accent : y.bare(1.1), 6)
    for (const x of [-0.5, 0.5]) logBetween(y.raw, [x, 0.27, -hz - 0.14], [x, 0.27, hz + 0.14], 0.03, y.bare(0.7), CREAM, 6)
    for (const x of [-0.5, 0.5]) box3(y.raw, [x, 0, 0], X, UP, Z, [-0.05, 0.05], [0.27, y0], [-hz + 0.05, hz - 0.05], y.bare(0.7))
  } else for (const i of [-1, 1]) for (const k of [-1, 1]) post(y, i * (hx - 0.06), k * (hz - 0.06), y0 + 0.02, 0.045, y.w(0.9))
  box3(y.raw, [0, y0, 0], X, UP, Z, [-hx, hx], [0, 0.06], [-hz, hz], y.bare(0.9))
  const high = (x: number) => y0 + h + (wheels ? 0 : rise * 0.84 * (1 - Math.abs(x) / hx))
  boards(hz - 0.03, -hx, 0, y0 + 0.05, high, c)
  boards(hz - 0.03, 0, hx, y0 + 0.05, high, c)
  boards(-hz + 0.03, -hx, 0, y0 + 0.05, high, c)
  boards(-hz + 0.03, 0, hx, y0 + 0.05, high, c)
  for (const m of [-1, 1]) for (let k = 0; k < 5; k++) box3(put.wood, [m * (hx - 0.02), y0 + 0.05 + (h - 0.05) * (k / 5), 0], X, UP, Z, [-0.02, 0.02 + (k % 2) * 0.006], [0, (h - 0.05) / 5 - 0.003], [-hz + 0.04, hz - 0.04], dark(c, d.in(0.92, 1.06))) // prettier-ignore
  if (wheels) {
    // a round roof of tin or boards
    const n = 7
    for (let k = 0; k < n; k++) {
      const p = (t: number, o: number): V3 => {
        const a = Math.PI * (0.14 + (0.72 * t) / n)
        return [-Math.cos(a) * (0.98 + o), y0 + h - 0.36 + Math.sin(a) * (0.86 + o), 0]
      }
      const [a, b, e, g] = [p(k, 0), p(k + 1, 0), p(k + 1, 0.035), p(k, 0.035)]
      const L = hz + 0.14
      const q = dark(look.roof, d.in(0.92, 1.06))
      const zf = (v: V3, z: number): V3 => [v[0], v[1], z]
      face(put.roof, [zf(g, L), zf(e, L), zf(e, -L), zf(g, -L)], q, 1)
      face(put.roof, [zf(a, -L), zf(b, -L), zf(b, L), zf(a, L)], dark(q, 0.6), 0.5)
      face(put.roof, [zf(a, L), zf(b, L), zf(e, L), zf(g, L)], dark(q, 0.85), 0)
      face(put.roof, [zf(g, -L), zf(e, -L), zf(b, -L), zf(a, -L)], dark(q, 0.85), 0)
      if (k === 0) face(put.roof, [zf(a, L), zf(g, L), zf(g, -L), zf(a, -L)], q, 0)
      if (k === n - 1) face(put.roof, [zf(b, -L), zf(e, -L), zf(e, L), zf(b, L)], q, 0)
    }
    for (const m of [-1, 1]) {
      const p = Array.from({ length: 9 }, (_, k): V3 => [-Math.cos(Math.PI * (0.13 + (0.74 * k) / 8)) * 0.985, y0 + h - 0.36 + Math.sin(Math.PI * (0.13 + (0.74 * k) / 8)) * 0.87, m * (hz - 0.03)])
      const q = (l: V3[], e: number) => l.map((v): V3 => [v[0], v[1], v[2] + e])
      face(put.wood, q([...p].reverse(), 0.02), c, 0.6)
      face(put.wood, q(p, -0.02), c, 0.6)
      p.forEach((_, k) => face(put.wood, [q(p, 0.02)[k], q(p, 0.02)[(k + 1) % 9], q(p, -0.02)[(k + 1) % 9], q(p, -0.02)[k]], c, 0))
    }
    beam(y.raw, [0.5, 0.42, 0], [hx + 0.75, 0.32, 0], 0.03, 0.03, y.bare())
  } else {
    y.sub([0, 0, 0], 0, () => gable(y, hx + 0.16, hz + 0.14, y0 + h - 0.08, rise + 0.12))
    // the nest box at the side, its own lid
    const x = hx + 0.17
    box3(put.wood, [x, y0 + 0.12, 0], X, UP, Z, [-0.18, 0.17], [0, 0.32], [-0.4, 0.4], dark(c, 0.94), 0.8)
    const l = Math.hypot(0.44, 0.16)
    box3(put.roof, [hx - 0.02, y0 + 0.56, 0], [0.44 / l, -0.16 / l, 0], [0.16 / l, 0.44 / l, 0], Z, [0, l + 0.02], [-0.02, 0.02], [-0.45, 0.45], look.roof, 1)
  }
  hole(-0.24, y0 + 0.06, hz - 0.008)
  ramp([-0.24, y0 + 0.05, hz], [-0.24, 0.015, hz + 0.85])
  // a window of wire
  box3(put.trim, [0.32, y0 + 0.36, hz - 0.008], X, UP, Z, [-0.14, 0.14], [0, 0.22], [0, 0.012], [0.03, 0.024, 0.018], 0)
  for (const m of [-1, 1]) box3(put.trim, [0.32 + m * 0.16, y0 + 0.36, hz - 0.008], X, UP, Z, [-0.022, 0.022], [-0.04, 0.26], [0, 0.03], look.trim, 0)
  for (const v of [-0.03, 0.235]) box3(put.trim, [0.32, y0 + 0.36 + v, hz - 0.008], X, UP, Z, [-0.14, 0.14], [-0.014, 0.02], [0, 0.03], look.trim, 0)
  for (const u of [-0.07, 0, 0.07]) stick(put.metal, [0.32 + u, y0 + 0.35, hz + 0.012], [0.32 + u, y0 + 0.59, hz + 0.012], 0.004, [0.3, 0.31, 0.32])
  if (!wheels && y.full > 0.35) {
    // the run under it
    for (const z of [-hz + 0.06, hz - 0.06]) wire([-hx + 0.06, 0.02, z], [hx - 0.06, 0.02, z], y0)
    wire([hx - 0.06, 0.02, -hz + 0.06], [hx - 0.06, 0.02, hz - 0.06], y0)
  }
  if (y.full > 0.15) hen(as(put, 'trim', 'none'), [0.42, 0, hz + 0.5], -0.8, coat)
  if (y.full > 0.6) hen(as(put, 'trim', 'none'), [-0.24, y0 + 0.16, hz + 0.02], 0, mix(coat, WHITE, 0.35), true)
  if (y.full > 0.45) turned(put.metal, 0.75, hz + 0.75, [[0.13, 0], [0.17, 0.06], [0.15, 0.06], [0.12, 0.03]], 9, [0.4, 0.42, 0.43], { foot: true, top: true }) // prettier-ignore
  y.solid(0, 0, hx, y0 + h + rise, hz)
  footGrass(y, hx + 0.1, 12)
}

export function dog(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.wall : look.wood
  const DARKNESS: V3 = [0.018, 0.013, 0.01]
  if (form === 2) {
    // a barrel lying in its cradle
    const r = 0.46
    const n = 14
    const L = 0.52
    const p = (k: number, z: number, q: number): V3 => [Math.sin((k / n) * TAU) * q, 0.12 + r + Math.cos((k / n) * TAU) * q, z]
    const rings: [number, number][] = [[-L, r * 0.86], [-L * 0.4, r], [L * 0.4, r], [L, r * 0.86], [L, r * 0.76], [-L * 0.8, r * 0.8]] // prettier-ignore
    for (let k = 0; k < n; k++) {
      const q = y.bare(d.in(0.88, 1.12))
      for (let i = 0; i + 1 < rings.length; i++) face(y.raw, [p(k, rings[i][0], rings[i][1]), p(k, rings[i + 1][0], rings[i + 1][1]), p(k + 1, rings[i + 1][0], rings[i + 1][1]), p(k + 1, rings[i][0], rings[i][1])], dark(q, i === 4 ? 0.3 : i === 3 ? 1.2 : 1), 0.7) // prettier-ignore
    }
    face(y.raw, Array.from({ length: n }, (_, k) => p(-k, -L, r * 0.86)).reverse(), y.bare(0.95), 0.7)
    face(y.raw, Array.from({ length: n }, (_, k) => p(k, -L * 0.8, r * 0.8)).reverse(), DARKNESS, 0)
    for (const z of [-0.36, -0.12, 0.12, 0.36]) hoop(put.metal, [0, 0.12 + r, z], r * (Math.abs(z) > 0.2 ? 0.93 : 1.0), 0.02, IRON, Z, n)
    for (const z of [-0.3, 0.3]) {
      box3(y.raw, [0, 0, z], X, UP, Z, [-0.44, 0.44], [0, 0.17], [-0.05, 0.05], y.bare(0.8))
      for (const m of [-1, 1]) box3(y.raw, [m * 0.36, 0, z], X, UP, Z, [-0.07, 0.07], [0.15, 0.31], [-0.045, 0.045], y.bare(0.8))
    }
    turned(put.cloth, 0, 0.12, [[0.3, 0.2], [0.24, 0.24], [0, 0.24]], 9, look.accent) // prettier-ignore
  } else if (form === 3) {
    // of today: a slanting roof, a deck
    box3(y.raw, [0, 0, 0.18], X, UP, Z, [-0.62, 0.62], [0, 0.08], [-0.62, 0.66], y.bare(1.05))
    const [w, h0, h1] = [0.52, 0.78, 0.98]
    const side = (x: number) => {
      const q = [[x, 0.07, 0.36], [x, 0.07, -0.44], [x, h0, -0.44], [x, h1, 0.36]] as V3[] // prettier-ignore
      const o = (l: V3[], e: number) => l.map((v): V3 => [v[0] + e, v[1], v[2]])
      face(put.wood, o(q, 0.025), c, 0.6)
      face(put.wood, o([...q].reverse(), -0.025), c, 0.6)
      for (let i = 0; i < 4; i++) face(put.wood, [o(q, -0.025)[i], o(q, -0.025)[(i + 1) % 4], o(q, 0.025)[(i + 1) % 4], o(q, 0.025)[i]], dark(c, 0.9), 0)
    }
    for (const m of [-1, 1]) side(m * w)
    box3(put.wood, [0, 0, -0.42], X, UP, Z, [-w, w], [0.07, h0], [-0.02, 0.02], dark(c, 0.94))
    box3(put.wood, [0.28, 0, 0.33], X, UP, Z, [-0.26, 0.24], [0.07, h1 - 0.03], [-0.02, 0.02], c)
    box3(put.wood, [-0.25, 0, 0.33], X, UP, Z, [-0.27, 0.28], [0.72, h1 - 0.03], [-0.02, 0.02], c)
    box3(put.trim, [-0.25, 0, 0.3], X, UP, Z, [-0.26, 0.27], [0.08, 0.74], [-0.3, -0.29], DARKNESS, 0)
    const l = Math.hypot(1.04, 0.26)
    box3(put.roof, [0, h0 - 0.04, -0.56], X, [0, 1.04 / l, -0.26 / l], [0, 0.26 / l, 1.04 / l], [-0.64, 0.64], [0, 0.05], [0, l + 0.04], dark(look.roof, 1), 0.6)
  } else {
    const [w, hz, h, rise] = [0.48, 0.55, 0.52, 0.4]
    box3(y.raw, [0, 0, 0], X, UP, Z, [-w - 0.03, w + 0.03], [0, 0.07], [-hz - 0.03, hz + 0.03], y.bare(0.8))
    for (const m of [-1, 1]) for (let k = 0; k < 4; k++) box3(put.wood, [m * w, 0.06 + (h - 0.06) * (k / 4), 0], X, UP, Z, [-0.02, 0.02], [0, (h - 0.06) / 4 - 0.003], [-hz, hz], dark(c, d.in(0.9, 1.08))) // prettier-ignore
    for (const m of [-1, 1]) {
      box3(put.wood, [0, 0, m * (hz - 0.03)], X, UP, Z, [-w + 0.01, w - 0.01], [0.06, h], [-0.02, 0.02], c)
      gableEnd(put.wood, w, h - 0.004, rise * 0.92, m * (hz - 0.03), 0.02, c)
    }
    // the way in, round above
    const n = 6
    const arc = (r: number, z: number): V3[] => [[-r, 0.08, z], [r, 0.08, z], ...Array.from({ length: n + 1 }, (_, k): V3 => [Math.cos((k / n) * Math.PI) * r, 0.36 + Math.sin((k / n) * Math.PI) * r, z])] // prettier-ignore
    const [a, b] = [arc(0.23, hz + 0.002), arc(0.29, hz + 0.002)]
    face(put.trim, a.map((p): V3 => [p[0], p[1], hz + 0.012]), DARKNESS, 0) // prettier-ignore
    face(put.trim, [...a].reverse().map((p): V3 => [p[0], p[1], hz - 0.012]), DARKNESS, 0) // prettier-ignore
    a.forEach((p, k) => {
      const q = a[(k + 1) % a.length]
      face(put.trim, [[p[0], p[1], hz - 0.012], [q[0], q[1], hz - 0.012], [q[0], q[1], hz + 0.012], [p[0], p[1], hz + 0.012]], DARKNESS, 0) // prettier-ignore
    })
    for (let k = 1; k < a.length; k++) {
      const j = (k + 1) % a.length
      if (j === 1) continue
      const o = (p: V3, z: number): V3 => [p[0], p[1], z]
      const [z0, z1] = [hz - 0.012, hz + 0.045]
      face(put.trim, [o(b[k], z1), o(b[j], z1), o(a[j], z1), o(a[k], z1)], look.trim, 0)
      face(put.trim, [o(b[k], z0), o(b[j], z0), o(b[j], z1), o(b[k], z1)], look.trim, 0)
      face(put.trim, [o(a[j], z0), o(a[k], z0), o(a[k], z1), o(a[j], z1)], dark(look.trim, 0.8), 0)
      face(put.trim, [o(a[k], z0), o(a[j], z0), o(b[j], z0), o(b[k], z0)], look.trim, 0)
      if (k === 1 || j === 0) {
        const e = j === 0 ? 0 : k
        const q = [o(a[e], z0), o(b[e], z0), o(b[e], z1), o(a[e], z1)]
        face(put.trim, e ? q : q.reverse(), look.trim, 0)
      }
    }
    gable(y, w + 0.15, hz + 0.12, h - 0.1, rise + 0.13)
    // a heart over the door, no name on it
    bead(put.trim, [0, h + 0.2, hz - 0.008], 0.05, look.flower, 1, 7)
  }
  if (y.full > 0.25) {
    // its bowl and its bone
    turned(as(put, 'trim', 'clay'), 0.72, 0.72, [[0.15, 0], [0.12, 0.09], [0.1, 0.09], [0.09, 0.05]], 10, look.accent, { foot: true }) // prettier-ignore
    turned(put.water, 0.72, 0.72, [[0.1, 0.045], [0.1, 0.07], [0, 0.071]], 10, [0.4, 0.62, 0.66], { foot: true }) // prettier-ignore
    if (y.full > 0.5) {
      logBetween(put.trim, [-0.72, 0.03, 0.8], [-0.52, 0.03, 0.9], 0.02, CREAM, CREAM, 5)
      for (const [x, z] of [[-0.735, 0.775], [-0.715, 0.82], [-0.525, 0.88], [-0.505, 0.925]]) bead(put.trim, [x, 0.03, z], 0.03, CREAM, 1, 5) // prettier-ignore
    }
  }
  y.solid(0, 0, 0.55, 0.95, 0.55)
  footGrass(y, 0.66, 12)
}

export function hives(y: Y, form: number) {
  const { put, look, d } = y
  if (form === 2) {
    // straw skeps on a shelf under a little roof
    const [w, h] = [1.05, 0.5]
    for (const m of [-1, 1]) for (const z of [-0.26, 0.26]) post(y, m * (w - 0.05), z, z > 0 ? 1.42 : 1.62, 0.04, y.w(0.9)) // prettier-ignore
    for (const v of [h]) box3(y.raw, [0, v, 0], X, UP, Z, [-w, w], [-0.05, 0], [-0.3, 0.3], y.bare(0.95))
    const l = Math.hypot(0.82, 0.24)
    slope(y, [0, 1.7, -0.42], [0, -0.24 / l, 0.82 / l], [0, 0.82 / l, 0.24 / l], w + 0.14, l)
    for (const x of [-0.66, 0, 0.66]) skep(y, [x, h, 0], 0.27)
    y.solid(0, 0, w, 1.6, 0.32)
  } else if (form === 3) {
    // hollow logs standing on stones, a flat stone over each
    for (const [x, z, k] of [
      [-0.52, 0, 1],
      [0.08, -0.12, 1.2],
      [0.62, 0.08, 0.9],
    ]) {
      // prettier-ignore
      stone(y, [x, 0.06, z], [0.24, 0.07, 0.22], d())
      y.raw.add(pipe([[x, 0.1, z], [x, 0.4 * k, z], [x, 0.78 * k, z]], [0.2, 0.185, 0.19], { seg: 9, ends: ['flat', 'flat'], ring: (_, a) => 1 + 0.05 * Math.sin(a * 4 + x * 9), colour: () => y.bare(0.72), cut: () => CREAM })) // prettier-ignore
      bead(put.trim, [x, 0.34 * k, z + 0.185], 0.035, [0.02, 0.013, 0.01], 0.6, 7)
      box3(y.raw, [x, 0.34 * k - 0.05, z + 0.17], X, UP, Z, [-0.08, 0.08], [-0.012, 0.012], [0, 0.1], y.bare(1.1))
      if (y.cover === 'thatch') tip(y, 0.3, 0.77 * k, 0.24, 9, x, z)
      else stone(y, [x, 0.81 * k, z], [0.26, 0.045, 0.24], d())
    }
    y.solid(0, 0, 0.8, 0.9, 0.3)
  } else {
    // boxes one over the other, each its own colour
    const cols: V3[] = y.painted ? [look.accent, mix(look.trim, WHITE, 0.4), mix(look.flower, WHITE, 0.25), mix(look.accent, WHITE, 0.55), [0.85, 0.6, 0.15]] : [y.bare(1.2), y.bare(1.05), y.bare(1.3)]
    const n = y.full > 0.6 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const [x, z, turn] = [(i - (n - 1) / 2) * 0.82, d.in(-0.08, 0.08), d.in(-0.12, 0.12)]
      const c = cols[i % cols.length]
      y.sub([x, 0, z], turn, () => {
        const s = y.put.wood
        for (const q of [-1, 1]) for (const k of [-1, 1]) beam(y.raw, [q * 0.2, 0, k * 0.2], [q * 0.18, 0.24, k * 0.18], 0.025, 0.025, y.bare(0.8))
        box3(y.raw, [0, 0.22, 0], X, UP, Z, [-0.27, 0.27], [0, 0.05], [-0.26, 0.38], y.bare(0.95))
        const floors = 2 + ((i + 1) % 2)
        let h = 0.265
        for (let k = 0; k < floors; k++) {
          const t = k ? 0.18 : 0.26
          s.add(block(0.245 - (k % 2) * 0.004, t / 2 + 0.002, 0.245 - (k % 2) * 0.004, 0.012).fill(dark(k % 2 ? mix(c, WHITE, 0.3) : c, d.in(0.95, 1.04))).surface(0.4).place([0, h + t / 2, 0])) // prettier-ignore
          for (const m of [-1, 1]) box3(y.put.trim, [m * 0.25, h + t * 0.62, 0], X, UP, Z, [-0.012, 0.012], [-0.018, 0.018], [-0.07, 0.07], dark(c, 0.45), 0)
          h += t
        }
        box3(y.put.trim, [0, 0.285, 0.24], X, UP, Z, [-0.15, 0.15], [0, 0.03], [0, 0.012], [0.02, 0.013, 0.01], 0)
        if (i % 2 === 0) {
          gable(y, 0.32, 0.32, h - 0.03, 0.17, y.cover === 'thatch' ? 'planks' : y.cover)
          for (const m of [-1, 1]) gableEnd(s, 0.25, h - 0.01, 0.12, m * 0.23, 0.012, dark(c, 0.95))
        } else box3(y.put.metal, [0, h - 0.02, 0], X, UP, Z, [-0.28, 0.28], [0, 0.06], [-0.28, 0.28], [0.45, 0.47, 0.48], 0)
        if (i === 1 && y.full > 0.3) stone(y, [0.05, h + 0.09, 0], [0.09, 0.055, 0.07], 0.5)
      })
    }
    y.solid(0, 0, n * 0.41, 0.95, 0.3)
  }
  if (y.full > 0.2) for (let k = 0; k < y.n(4 + y.full * 6, 0); k++) crop(y, [d.in(-1.2, 1.2), 0, d.pick([-1, 1, 1]) * d.in(0.42, 0.62)], d.pick(['lavender', 'flower', 'lavender'])) // prettier-ignore
  footGrass(y, 1.05, 12, 0.45)
}
/** A hive of straw ropes, wound round and round. */
function skep(y: Y, p: V3, r: number) {
  const n = 7
  const rows: [number, number][] = []
  for (let k = 0; k <= n; k++) {
    const t = k / n
    const q = r * Math.sqrt(Math.max(0, 1 - (t * 0.97) ** 2.6))
    const h = p[1] + t * r * 1.75
    if (k) rows.push([q * 0.965 + 0.004, h - 0.022])
    rows.push([q, h])
  }
  rows.push([0, p[1] + r * 1.76])
  turned(y.put.hay, p[0], p[2], rows, y.n(12, 8), (i) => dark(STRAW, i % 2 ? 1.12 : 0.72), { foot: true, surf: 0.6 })
  bead(y.put.trim, [p[0], p[1] + 0.09, p[2] + r * 0.94], 0.045, [0.02, 0.013, 0.01], 0.75, 7)
  tube(y.put.hay, [[p[0] - 0.05, p[1] + r * 1.7, p[2]], [p[0], p[1] + r * 1.98, p[2]], [p[0] + 0.05, p[1] + r * 1.7, p[2]]], 0.014, dark(STRAW, 0.9), 5) // prettier-ignore
}

export function hay(y: Y, form: number) {
  const { put, d } = y
  if (form === 2) {
    // rolls: a spiral on each end
    const roll = (p: V3, r: number, L: number, turn: number) =>
      y.sub(p, turn, () => {
        const s = y.put.hay
        const n = y.n(18, 10)
        const m = 3
        const q = (k: number, z: number, w: number): V3 => [Math.sin((k / n) * TAU) * w, Math.cos((k / n) * TAU) * w < 0.03 - r ? 0 : r + Math.cos((k / n) * TAU) * w, z]
        const out = Array.from({ length: n }, () => r * d.in(0.985, 1.015))
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n
          for (let i = 0; i < m; i++) face(s, [q(k, -L + (2 * L * i) / m, out[k]), q(k, -L + (2 * L * (i + 1)) / m, out[k]), q(k + 1, -L + (2 * L * (i + 1)) / m, out[j]), q(k + 1, -L + (2 * L * i) / m, out[j])], dark(STRAW, d.in(0.84, 1.1)), 1) // prettier-ignore
          // the ends: rings, darker and lighter by turns, that wind inwards
          const rings = y.fine < 0.6 ? 2 : 4
          for (const z of [-L, L])
            for (let i = 0; i < rings; i++) {
              const w = (t: number, e: number) => out[e % n] * Math.max(0, 1 - (i + t) / rings)
              const pts = [q(k, z, w(0, k)), q(k, z, w(1, k)), q(k + 1, z, w(1, j)), q(k + 1, z, w(0, j))]
              const c = dark(STRAW, (i + (k > n / 2 ? 1 : 0)) % 2 ? 1.22 : 0.78)
              face(s, (z > 0 ? pts : pts.reverse()).filter((v, h, l) => Math.hypot(v[0] - l[(h + 1) % l.length][0], v[1] - l[(h + 1) % l.length][1]) > 1e-6), c, 0.8) // prettier-ignore
            }
        }
        for (const z of [-L * 0.5, L * 0.5]) hoop(as(y.put, 'trim', 'rope'), [0, r, z], r * 0.99, 0.017, [0.7, 0.6, 0.42], Z, n)
        straws(y, [0, r, 0], [r, r, L], 16)
      })
    roll([-0.68, 0, 0], 0.62, 0.55, 0.15)
    if (y.full > 0.3) roll([0.72, 0, 0.08], 0.6, 0.55, -0.12)
    if (y.full > 0.7) roll([0.02, 0.98, 0.02], 0.58, 0.52, 0.05)
    y.solid(0, 0, 1.3, 1.2, 0.6)
    y.mark('top', [0.72, 1.2, 0.08])
  } else if (form === 3) {
    // a stack round a pole, combed down
    const [r, h] = [1.05, 2.1]
    const n = y.n(16, 9)
    const prof: [number, number][] = [[r * 0.86, 0], [r, h * 0.22], [r * 1.02, h * 0.36], [r * 0.86, h * 0.56], [r * 0.56, h * 0.78], [r * 0.2, h * 0.95], [0.05, h]] // prettier-ignore
    const seed = d() * 40
    const w = (i: number, k: number): V3 => {
      const a = ((k % n) / n) * TAU
      const q = prof[i][0] * (0.93 + 0.16 * noise3(Math.sin(a) * 1.8 + seed, prof[i][1] * 1.4, Math.cos(a) * 1.8))
      return [Math.sin(a) * q, prof[i][1], Math.cos(a) * q]
    }
    for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < n; k++) face(put.hay, [w(i, k), w(i, k + 1), w(i + 1, k + 1), w(i + 1, k)], dark(STRAW, d.in(0.78, 1.12) * (0.85 + i * 0.05)), 1) // prettier-ignore
    pole(y.raw, [0, h - 0.1, 0], [0.02, h + 0.55, 0], 0.052, y.bare(), 6)
    straws(y, [0, h * 0.3, 0], [r * 0.98, h * 0.5, r * 0.98], 60, 0.22)
    // the straw that fell round it
    straws(y, [0, 0, 0], [r * 1.15, 0.03, r * 1.15], 24, 0.2)
    if (y.full > 0.4) fork(y, [0.95, 0, 0.55], [0.55, 1.45, 0.42])
    if (y.full > 0.7) pole(y.raw, [-1.0, 0, 0.5], [-0.35, 1.75, 0.2], 0.022, y.bare(1.1), 5)
    y.solid(0, 0, 0.9, 1.8, 0.9)
  } else if (form === 4) {
    // a manger: hay between two leaning racks
    const L = 0.95
    for (const x of [-L, L]) {
      for (const m of [-1, 1]) beam(put.wood, [x, 0, m * 0.12], [x, 1.12, m * 0.44], 0.035, 0.035, y.w())
      beam(put.wood, [x, 0.42, -0.24], [x, 0.42, 0.24], 0.03, 0.03, y.w(0.9))
    }
    for (const m of [-1, 1]) {
      beam(put.wood, [-L - 0.05, 1.08, m * 0.44], [L + 0.05, 1.08, m * 0.44], 0.03, 0.035, y.w())
      beam(put.wood, [-L - 0.05, 0.46, m * 0.25], [L + 0.05, 0.46, m * 0.25], 0.03, 0.035, y.w())
      const n = y.n(9, 5)
      for (let k = 0; k <= n; k++) stick(y.raw, [-L * 0.92 + (L * 1.84 * k) / n, 0.45, m * 0.25], [-L * 0.92 + (L * 1.84 * k) / n, 1.08, m * 0.44], 0.013, y.bare(1.1))
    }
    y.sub([0, 0.5, 0], 0, () => load(y, L - 0.06, 0.33, 0.42, 0.26))
    box3(put.hay, [0, 0.45, 0], X, UP, Z, [-L + 0.05, L - 0.05], [0, 0.5], [-0.23, 0.23], dark(STRAW, 0.75), 1)
    box3(y.raw, [0, 0.42, 0], X, UP, Z, [-L, L], [-0.02, 0.03], [-0.24, 0.24], y.bare(0.8))
    straws(y, [0, 0.02, 0], [L, 0.02, 0.6], 26, 0.16)
    y.solid(0, 0, L, 1.1, 0.4)
  } else {
    // bales, one course over another
    const [hx, hh, hz] = [0.46, 0.19, 0.25]
    const low = y.full > 0.35 ? 3 : 2
    for (let k = 0; k < low; k++) bale(y, [d.in(-0.03, 0.03), 0, (k - (low - 1) / 2) * hz * 2.06], [hx, hh, hz], d.in(-0.03, 0.03))
    if (y.full > 0.15) for (const m of low > 2 ? [-1, 1] : [0]) bale(y, [d.in(-0.03, 0.03), hh * 2 + 0.005, m * hz * 1.04 - 0.02], [hx, hh, hz], d.in(-0.05, 0.05))
    if (y.full > 0.6) bale(y, [-0.02, hh * 4 + 0.01, 0.02], [hx, hh, hz], 0.35)
    if (y.full > 0.45) bale(y, [0.95, 0, 0.35], [hx, hh, hz], 1.1)
    if (y.full > 0.5) fork(y, [-0.62, 0, 0.12], [-0.3, 1.3, 0.05])
    straws(y, [0, 0.01, 0], [0.75, 0.02, 0.95], 22, 0.16)
    y.solid(0, 0, hx, y.full > 0.15 ? 0.76 : 0.38, low * hz)
    y.mark('sit', y.full > 0.45 ? [0.95, 0.4, 0.35] : [0, y.full > 0.15 ? 0.78 : 0.4, 0], 0.5)
  }
}
/** A pitchfork leaning. */
function fork(y: Y, a: V3, b: V3) {
  const { put } = y
  const t = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
  pole(y.raw, t(0.2), b, 0.015, y.bare(1.25), 5)
  const e = t(0.21)
  stick(put.metal, [e[0] - 0.08, e[1], e[2]], [e[0] + 0.08, e[1], e[2]], 0.011, IRON)
  for (const m of [-0.075, 0, 0.075]) stick(put.metal, [e[0] + m, e[1], e[2]], [t(0)[0] + m, 0.005, t(0)[2]], 0.008, IRON)
}

/** A straw out of a trouser's end at (x, h), its foot on the ground. */
const straw = (x: number, h: number, a: number): V3[] => {
  const at2 = (r: number, v: number): V3 => [x + Math.sin(a) * r, v, Math.cos(a) * r]
  return [at2(0.08, h + 0.07), at2(0.135, h + 0.05), at2(0.1, 0)]
}
export function scare(y: Y, form: number) {
  const { put, look, d } = y
  const shirt = form === 3 ? look.flower : look.accent
  const other = form === 3 ? mix(look.accent, WHITE, 0.4) : mix(look.accent, [0.05, 0.07, 0.16], 0.6)
  const skin: V3 = form === 2 ? [0.82, 0.32, 0.05] : [0.66, 0.5, 0.28]
  pole(y.raw, [0, 0, 0], [0, 1.72, 0], 0.035, y.bare(0.8), 6)
  pole(y.raw, [-0.78, 1.32, 0], [0.78, 1.34, 0], 0.026, y.bare(0.85), 6)
  // a body of cloth stuffed with straw, belted; its sleeves hang from the cross pole
  const T = put.cloth
  const n = y.n(9, 6)
  const cl = (i: number) => weave(y, shirt, mix(shirt, CREAM, 0.6), i, 0)
  const sq = (pts: [number, number, number][], c: (i: number) => V3) => {
    // rings flattened front to back
    const o = pts.map(([rx, h, rz]) => Array.from({ length: n }, (_, k): V3 => [Math.sin((k / n) * TAU) * rx, h, Math.cos((k / n) * TAU) * rz]))
    for (let i = 0; i + 1 < o.length; i++) for (let k = 0; k < n; k++) face(T, [o[i][k], o[i][(k + 1) % n], o[i + 1][(k + 1) % n], o[i + 1][k]], dark(c(i), 0.94 + (k % 2) * 0.1), 0) // prettier-ignore
  }
  if (form === 3) sq([[0.46, 0.3, 0.4], [0.33, 0.62, 0.27], [0.19, 0.95, 0.14], [0.24, 1.12, 0.15], [0.24, 1.32, 0.13], [0.07, 1.42, 0.07]], (i) => (i < 2 ? weave(y, shirt, mix(shirt, WHITE, 0.6), i, 0) : cl(i))) // prettier-ignore
  else sq([[0.27, 0.72, 0.17], [0.24, 0.92, 0.15], [0.25, 1.12, 0.16], [0.24, 1.33, 0.13], [0.07, 1.42, 0.07]], cl) // prettier-ignore
  turned(as(put, 'trim', 'rope'), 0, 0, [[0.2, 0.9], [0.2, 0.93], [0, 0.93]], 8, ROPE, { foot: true }) // prettier-ignore
  hoop(as(put, 'trim', 'rope'), [0, form === 3 ? 0.97 : 0.93, 0], form === 3 ? 0.19 : 0.23, 0.018, ROPE, UP, 9)
  for (const m of [-1, 1]) {
    const s = pipe([[m * 0.18, 1.29, 0], [m * 0.42, 1.31, 0], [m * 0.66, 1.27, 0]], [0.085, 0.075, 0.1], { seg: 7, ends: ['open', 'open'], colour: () => dark(shirt, 0.92) }) // prettier-ignore
    T.add(s)
    for (let k = 0; k < y.n(7, 3); k++) {
      const a = d() * TAU
      face(put.hay, [[m * 0.62, 1.325 + Math.sin(a) * 0.012, Math.cos(a) * 0.012], [m * 0.62, 1.342 + Math.sin(a) * 0.012, Math.cos(a) * 0.012], [m * d.in(0.78, 0.9), 1.24 + Math.sin(a) * 0.09, Math.cos(a) * 0.1]], dark(STRAW, d.in(0.85, 1.3)), 0) // prettier-ignore
    }
    if (form !== 3) {
      // two legs of trousers, one a little shorter, a patch on the knee
      const f = m > 0 ? 0.1 : 0.16
      T.add(
        pipe(
          [
            [m * 0.1, 0.84, 0],
            [m * 0.12, 0.5, 0.02],
            [m * 0.14, f, 0],
          ],
          [0.115, 0.095, 0.11],
          { seg: 7, ends: ['open', 'open'], colour: () => dark(other, 1) },
        ),
      )
      if (m > 0) box3(as(put, 'trim', 'cloth'), [m * 0.13, 0.5, 0.108], X, UP, Z, [-0.05, 0.05], [-0.05, 0.05], [-0.02, 0.012], look.flower, 0)
      for (let k = 0; k < y.n(5, 2); k++) face(put.hay, straw(m * 0.14, f, d() * TAU), dark(STRAW, d.in(0.85, 1.3)), 0) // prettier-ignore
    }
  }
  // the head: a sack, or a pumpkin
  const hy = 1.62
  if (form === 2) {
    const m = 14
    const ring = (h: number, r: number) => Array.from({ length: m }, (_, k): V3 => [Math.sin((k / m) * TAU) * r * (k % 2 ? 0.93 : 1.03), hy + h, Math.cos((k / m) * TAU) * r * (k % 2 ? 0.93 : 1.03)])
    const rows = [ring(-0.16, 0.08), ring(-0.1, 0.18), ring(0.02, 0.205), ring(0.12, 0.16), ring(0.15, 0.05)]
    rows.slice(1).forEach((r, i) => r.forEach((_, k) => face(as(put, 'trim', 'food'), [rows[i][k], rows[i][(k + 1) % m], r[(k + 1) % m], r[k]], dark(skin, k % 2 ? 0.75 : 1.05), 0)))
    face(as(put, 'trim', 'food'), [...rows[0]].reverse(), dark(skin, 0.6), 0)
    face(as(put, 'trim', 'food'), rows[4], dark(skin, 0.8), 0)
  } else turned(put.cloth, 0, 0, [[0.05, hy - 0.2], [0.1, hy - 0.17], [0.155, hy - 0.06], [0.15, hy + 0.06], [0.09, hy + 0.15], [0, hy + 0.17]], 10, (i) => dark(skin, 0.8 + i * 0.05), { foot: true }) // prettier-ignore
  const front = form === 2 ? 0.185 : 0.14
  for (const m of [-1, 1]) turned(put.trim, m * 0.055, front, [[0.022, hy + 0.0], [0.024, hy + 0.02], [0.016, hy + 0.042], [0, hy + 0.045]], 6, [0.02, 0.015, 0.01], { foot: true }) // prettier-ignore
  put.trim.add(
    pipe(
      [
        [0, hy - 0.02, front - 0.01],
        [0, hy - 0.035, front + 0.11],
      ],
      [0.022, 0.003],
      { seg: 5, ends: ['flat', 'flat'], colour: () => [0.85, 0.3, 0.04], cut: () => [0.85, 0.3, 0.04] },
    ),
  )
  tube(put.trim, bent([-0.065, hy - 0.06, front - 0.01], [0, hy - 0.105, front + 0.015], [0.065, hy - 0.06, front - 0.01], 4), 0.007, [0.05, 0.02, 0.015], 4)
  // a hat of straw or of felt, a scarf
  const hat: V3 = form === 1 ? STRAW : form === 2 ? dark(look.wood, 0.6) : dark(STRAW, 1.1)
  const y1 = hy + (form === 2 ? 0.12 : 0.09)
  y.sub([0, y1, 0], 0, () => {
    const o = y.put.hay
    turned(o, 0, 0, [[0.14, 0.01], [0.32, -0.03 + 0.02], [0.33, 0.005], [0.15, 0.035]], 12, (i) => dark(hat, [0.6, 0.85, 1.1, 1][i])) // prettier-ignore
    turned(o, 0, 0, form === 2 ? [[0.155, 0.02], [0.12, 0.2], [0.06, 0.33], [0, 0.4]] : [[0.15, 0.02], [0.135, 0.13], [0.09, 0.17], [0, 0.175]], 12, (i) => dark(hat, 1 + i * 0.05), { foot: true }) // prettier-ignore
    turned(as(y.put, 'trim', 'cloth'), 0, 0, [[0.14, 0.03], [0.162, 0.03], [0.158, 0.07], [0.136, 0.07]], 12, look.flower) // prettier-ignore
  })
  if (form === 3) for (const m of [-1, 1]) for (let k = 0; k < y.n(6, 3); k++) face(put.hay, [[m * 0.1, hy + 0.05, 0.03 - k * 0.02], [m * 0.1, hy + 0.07, -k * 0.02], [m * d.in(0.17, 0.25), hy - 0.24 + d.in(-0.05, 0.05), 0.02 - k * 0.02]], dark(STRAW, d.in(0.9, 1.3)), 0) // prettier-ignore
  turned(as(put, 'trim', 'cloth'), 0, 0, [[0.09, 1.4], [0.115, 1.42], [0.11, 1.46], [0.08, 1.47]], 9, look.flower, { foot: true, top: true }) // prettier-ignore
  if (y.full > 0.5) bird(as(y.put, 'trim', 'none'), [0.6, 1.36, 0], 0.7, [0.03, 0.03, 0.036], 1.5)
  y.solid(0, 0, 0.25, 1.8, 0.2)
  footGrass(y, 0.22, 10)
  if (form === 2 && y.full > 0.3) for (const [x, z] of [[0.42, 0.25], [-0.38, 0.32]]) crop(y, [x, 0, z], 'pumpkin') // prettier-ignore
}

export function barrow(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.accent : y.bare(1)
  wheel(y, [0, 0.2, 0.72], 0.2, X, y.bare(1.1), 6)
  for (const m of [-1, 1]) {
    beam(y.raw, [m * 0.07, 0.2, 0.74], [m * 0.3, 0.5, -0.85], 0.022, 0.026, y.bare(1.05))
    beam(y.raw, [m * 0.24, 0.42, -0.28], [m * 0.27, 0, -0.34], 0.022, 0.022, y.bare(0.9))
  }
  stick(put.metal, [-0.11, 0.2, 0.72], [0.11, 0.2, 0.72], 0.014, IRON)
  // its tray, wider above
  const [a, b]: V3[][] = [[[-0.2, 0.36, 0.42], [-0.24, 0.42, -0.32], [0.24, 0.42, -0.32], [0.2, 0.36, 0.42]], [[-0.32, 0.66, 0.66], [-0.36, 0.68, -0.44], [0.36, 0.68, -0.44], [0.32, 0.66, 0.66]]] // prettier-ignore
  const inn = (p: V3, k: number): V3 => [p[0] * k, p[1] + 0.02, 0.05 + (p[2] - 0.05) * k]
  const s = form === 2 ? put.metal : put.wood
  const tc = form === 2 ? dark(look.accent, 0.9) : c
  face(s, [...a], dark(tc, 0.7), 0.6)
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    face(s, [a[k], b[k], b[j], a[j]], dark(tc, 0.9 + (k % 2) * 0.12), 0.6)
    face(s, [inn(a[k], 0.94), inn(b[k], 0.94), inn(b[j], 0.94), inn(a[j], 0.94)].reverse(), dark(tc, 0.7), 0.6)
    face(s, [b[k], inn(b[k], 0.94), inn(b[j], 0.94), b[j]], dark(tc, 1.15), 0.4)
  }
  // earth, and what goes in it (its own lid, so the tray is shut)
  const e = b.map((p) => inn(p, 0.93)).map((p): V3 => [p[0] * 0.98, 0.62, p[2] * 0.98])
  const low = a.map((p) => inn(p, 0.94))
  face(s, [...low].reverse(), dark(tc, 0.6), 0.6)
  const what = form === 3 ? 'hay' : y.full > 0.25 ? 'flowers' : 'none'
  if (what === 'flowers' || what === 'hay') {
    face(as(put, 'trim', 'earth'), [...e].reverse(), what === 'hay' ? dark(STRAW, 0.7) : SOIL, 0)
    face(as(put, 'trim', 'earth'), e.map((p): V3 => [p[0], p[1] - 0.05, p[2]]), SOIL, 0) // prettier-ignore
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4
      const o = (p: V3): V3 => [p[0], p[1] - 0.05, p[2]]
      face(as(put, 'trim', 'earth'), [e[k], e[j], o(e[j]), o(e[k])], SOIL, 0)
    }
  }
  if (what === 'hay') y.sub([0, 0, 0.08], 0, () => load(y, 0.3, 0.48, 0.6, 0.35, 0.04))
  else if (what === 'flowers') for (let i = 0; i < y.n(9, 5); i++) crop(y, [((i % 3) - 1) * 0.18 + d.in(-0.03, 0.03), 0.62, -0.22 + Math.floor(i / 3) * 0.3], form === 2 ? d.pick(['cabbage', 'lettuce', 'carrot']) : 'flower') // prettier-ignore
  y.solid(0, 0, 0.36, 0.7, 0.75)
  footGrass(y, 0.4, 6, 0.8)
}
