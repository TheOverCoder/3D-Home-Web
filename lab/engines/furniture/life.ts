import type { Matter } from '../../../src/lib/sculpt/matter'
import { type V3 } from '../../../src/lib/sculpt'
import { open } from './bits'
import { hex, lit, type Bench, type Finish } from './bench'
import { board, circle, curve, pillow, pipe, plankAt, rod, steps, sweep, thrown, turned } from './form'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { painted, sheet } from './pictures'
import { cake } from './shop'
import { leaf, pot, sprig } from './small'
import { shoe } from './work'

// Signs that somebody lives here: a cat asleep, a dog in its basket, slippers, a book left open, toys on the floor, things
// for a birthday, and what each season brings in.

type P2 = [number, number]
const glaze = (h: string, of?: Matter): Finish => ({ of, is: 'glaze', c: hex(h) })
const cloth = (h: string, of?: Matter): Finish => ({ of, is: 'cloth', c: hex(h) })
const paint = (h: string, of?: Matter): Finish => ({ of, is: 'paint', c: hex(h) })
const FLAT: V3 = [Math.PI / 2, 0, 0]
const ball = (r: V3, n: number, m: number) => turned(steps(-1, 1, m).map((t): P2 => [Math.sqrt(Math.max(0, 1 - t * t)), t]), n).place([0, 0, 0], [0, 0, 0], r) // prettier-ignore

/** A cat rolled up asleep, its nose under its tail. */
function cat(b: Bench, _D: Design, a: Ask) {
  const d = b.d.of('cat')
  const s = a.w / 0.42
  const [fur, patch] = d.pick([['#e0954e', '#f3e2c4'], ['#5a5a5e', '#efeae0'], ['#3c3a3c', '#3c3a3c'], ['#efe6d6', '#c98a4a'], ['#a8988a', '#efe6d6'], ['#efeae0', '#5a5a5e']]) // prettier-ignore
  const tabby = d.yes(0.6)
  const f: Finish = { is: 'cloth', of: 'none', c: hex(fur), c2: tabby ? lit(hex(fur), 0.62) : hex(patch) }
  const o = { plain: true }
  const at = (t: number, r: number, y: number): V3 => [Math.cos(t) * r * s, y * s, Math.sin(t) * r * s]
  // a fat ring of a body, haunches to shoulders
  const back = steps(-0.35, 3.9, 9).map((t) => at(t, 0.112, 0.074))
  const fat = [0.04, 0.066, 0.074, 0.076, 0.078, 0.082, 0.086, 0.086, 0.074, 0.04]
  const body = sweep(back, (i) => circle(fat[i] * s, b.seg(10), fat[i] * 0.92 * s), { round: true, up: [0, 1, 0] }) // prettier-ignore
  for (let k = 0; k < body.p.length; k += 3) body.p[k + 1] = Math.max(0, body.p[k + 1])
  if (tabby) for (let k = 0; k < body.count; k++) body.m[k] = Math.floor(k / b.seg(10)) % 2 && body.p[k * 3 + 1] > 0.05 * s ? 0.75 : 0
  b.put(body, f, o)
  // its head on its paws, ears up, eyes shut
  const [hx, hy, hz] = [0.085 * s, 0.096 * s, 0.108 * s]
  b.put(ball([0.066 * s, 0.054 * s, 0.056 * s], b.seg(10), 6), f, { at: [hx, hy, hz], ...o })
  for (const g of [-1, 1]) b.put(turned([[0.028 * s, 0], [0, 0.058 * s]], 4), f, { at: [hx + g * 0.04 * s, hy + 0.034 * s, hz - 0.006 * s], turn: [0, 0.4, -g * 0.25], ...o }) // prettier-ignore
  b.put(ball([0.024 * s, 0.018 * s, 0.02 * s], 7, 4), { is: 'cloth', of: 'none', c: hex(patch === fur ? '#5a5658' : patch) }, { at: [hx + 0.012 * s, hy - 0.014 * s, hz + 0.046 * s], ...o })
  const lid = (x: number, y: number, r: V3) => r[2] * Math.sqrt(Math.max(0.1, 1 - (x / r[0]) ** 2 - (y / r[1]) ** 2)) - 0.011
  for (const g of [-1, 1])
    b.put(plankAt(0, 0, 0, 0.0105 * s, 0.0024 * s, 0.012 * s, 0), glaze('#2c2624', 'none'), {
      at: [hx + (0.012 + g * 0.021) * s, hy + 0.01 * s, hz + lid(0.012 + g * 0.021, 0.01, [0.066, 0.054, 0.056]) * s],
      turn: [0, 0.2 + g * 0.35, g * 0.2],
    })
  b.put(sweep(steps(3.75, 7.1, 9).map((t) => at(t, 0.185 - 0.006 * (t - 3.75), 0.03)), (_, u) => circle((0.03 - 0.008 * u) * s, 7), { round: true, up: [0, 1, 0] }), f, o) // prettier-ignore
  // (turned with its face to who looks from the front's left, as every room is seen)
  for (const q of Object.values(b.s)) q.place([0, 0, 0], [0, -1.4, 0])
  b.mark('stand', [0, 0, 0.42 * s], { turn: Math.PI, act: 'pet-low', room: [0.3, 0.3] })
}
/** A dog in its basket, or the basket waiting for it. */
function dogBed(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('dog')
  const [hx, hz, h] = [a.w / 2, a.d / 2, 0.16]
  const n = b.seg(20)
  // the rim is low where it steps in
  const rim = (r: number, y: number, dip = 0) => Array.from({ length: n }, (_, k): V3 => { const t = (k / n) * Math.PI * 2; const u = Math.max(0, Math.sin(t)) ** 4; return [Math.cos(t) * hx * r, y - dip * u, Math.sin(t) * hz * r] }) // prettier-ignore
  const wicker = d.yes(0.5)
  const f = wicker ? { ...D.straw, c2: lit(D.straw.c, 0.62) } : D.cloth.is === 'leather' ? D.second : D.cloth
  if (wicker) {
    const s = turned([[0.88, 0], [0.96, 0.3], [0.99, 0.62], [1, 0.9], [0.99, 1], [0.93, 1], [0.9, 0.5], [0, 0.42]], n) // prettier-ignore
    for (let k = 0; k < s.count; k++) {
      const [x, y, z] = [s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]]
      const r = Math.hypot(x, z) || 1
      const u = Math.max(0, z / r) ** 4
      s.p[k * 3] = x * hx
      s.p[k * 3 + 1] = y * h * (y > 0.45 ? 1 - 0.42 * u : 1)
      s.p[k * 3 + 2] = z * hz
      s.m[k] = (Math.floor(k / n) + (k % n)) % 2 ? 0.8 : 0
    }
    b.put(s, f, { plain: true })
  } else b.put(sweep(rim(0.86, 0.074, 0.03), (i) => circle(0.076 - 0.03 * Math.max(0, Math.sin((i / n) * Math.PI * 2)) ** 4, 8), { ring: true, round: true, up: [0, 1, 0] }), f, { plain: true }) // prettier-ignore
  b.put(pillow(hx * 0.84, 0.05, hz * 0.84, { nx: 4, nz: 4, square: 2.4, under: 0.6 }), D.linen, { at: [0, wicker ? 0.095 : 0.036, 0], plain: true })
  if (!wicker) b.put(plankAt(0, 0.006, 0, hx * 0.6, 0.006, hz * 0.6, 0), f, { plain: true })
  if (!a.dressed) return
  const [fur, pale] = d.pick([['#b9814a', '#f0e2c8'], ['#8a5a3a', '#e9cfa4'], ['#e6cfa6', '#f6ecd8'], ['#4a4442', '#b98a5a'], ['#f0ebe0', '#8a6242']]) // prettier-ignore
  const c: Finish = { is: 'cloth', of: 'none', c: hex(fur) }
  const p: Finish = { is: 'cloth', of: 'none', c: hex(pale) }
  const y = wicker ? 0.13 : 0.075
  const s = Math.min(hx / 0.4, hz / 0.32)
  const o = { plain: true }
  // lying round, its chin on the rim
  b.put(sweep([[-0.24, 0.05, 0.02], [-0.21, 0.07, -0.02], [-0.1, 0.085, -0.075], [0.04, 0.088, -0.07], [0.14, 0.08, -0.02], [0.18, 0.09, 0.04]].map(([x, v, z]): V3 => [x * s, y + v * s, z * s]), (i) => circle([0.045, 0.085, 0.098, 0.1, 0.09, 0.05][i] * s, b.seg(10)), { round: true, up: [0, 1, 0] }), c, o) // prettier-ignore
  const m: V3 = [0.17 * s, y + 0.13 * s, 0.085 * s]
  b.put(ball([0.066 * s, 0.056 * s, 0.066 * s], b.seg(10), 6), c, { at: m, ...o })
  b.put(ball([0.037 * s, 0.031 * s, 0.056 * s], 8, 5), p, { at: [m[0] + 0.012 * s, m[1] - 0.018 * s, m[2] + 0.07 * s], turn: [0, 0.2, 0], ...o })
  b.put(ball([0.015 * s, 0.012 * s, 0.01 * s], 6, 4), glaze('#2c2624', 'none'), { at: [m[0] + 0.022 * s, m[1] - 0.004 * s, m[2] + 0.122 * s] })
  for (const g of [-1, 1]) {
    b.put(
      ball([0.016 * s, 0.05 * s, 0.03 * s], 7, 5),
      { is: 'cloth', of: 'none', c: lit(c.c, 0.7) },
      { at: [m[0] + g * 0.062 * s, m[1] - 0.008 * s, m[2] - 0.004 * s], turn: [0.2, 0, g * 0.25], ...o },
    )
    b.put(plankAt(0, 0, 0, 0.011 * s, 0.0024 * s, 0.014 * s, 0), glaze('#2c2624'), { at: [m[0] + 0.006 * s + g * 0.026 * s, m[1] + 0.017 * s, m[2] + 0.0465 * s], turn: [-0.2, g * 0.3, g * 0.2] })
    b.put(ball([0.026 * s, 0.022 * s, 0.075 * s], 7, 5), p, { at: [(0.13 + g * 0.045) * s, y + 0.009 * s, 0.112 * s], turn: [0, 0.2, 0], ...o })
  }
  b.put(sweep(curve([[-0.22, 0.05, 0.03], [-0.2, 0.045, 0.12], [-0.1, 0.045, 0.16], [0.0, 0.04, 0.15]].map(([x, v, z]): V3 => [x * s, y + v * s, z * s]), 2), (_, u) => circle((0.026 - 0.012 * u) * s, 6), { round: true, up: [0, 1, 0] }), c, o) // prettier-ignore
  b.mark('stand', [0, 0, hz + 0.32], { turn: Math.PI, act: 'pet-low', room: [0.3, 0.3] }).solid(-hx, hx, 0, h, -hz, hz)
}
function slippers(b: Bench, D: Design, a: Ask) {
  const f = b.d.of('slippers').pick([D.accent, D.second, cloth('#c98a7a'), cloth('#7a8f9a')])
  const s = a.w / 0.24
  const in_ = cloth('#efe4cf')
  for (const [x, z, t] of [
    [-0.06, 0, 0.12],
    [0.065, 0.035, -0.3],
  ]) {
    const o = { at: [x * s, 0, z * s] as V3, turn: [0, t, 0] as V3, plain: true }
    // a sole like a foot, the toe under a fat soft cover, open behind it
    const foot = (k: number): [number, number][] => Array.from({ length: b.seg(14) }, (_, i) => { const q = (i / b.seg(14)) * Math.PI * 2; const v = Math.sin(q); return [Math.cos(q) * (0.043 + 0.007 * v - k) * s, v * (0.125 - k) * s] }) // prettier-ignore
    b.put(board(foot, [[0.002, 0], [0, 0.004], [0, 0.017], [0.005, 0.021]], { soft: true }), f, { ...o, tone: 0.72 }) // prettier-ignore
    b.put(board((k) => foot(0.008 + k), [[0, 0.018], [0.002, 0.0245]]), in_, o) // prettier-ignore
    const top = ball([0.049 * s, 0.036 * s, 0.07 * s], b.seg(10), 6).place([0, 0.016, 0.056 * s])
    for (let k = 1; k < top.p.length; k += 3) top.p[k] = Math.max(0.0035, top.p[k])
    b.put(top, f, o)
  }
}
/** Books on the floor by a chair, one open on the others, a cup by them. */
function reading(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('books')
  let y = 0
  const c = [D.plan.accent, D.plan.cloth, '#5f7a5a', '#c98a4a', '#7a3f3a']
  const s = a.w / 0.42
  for (let k = 0; k < 3; k++) {
    const [t, w, q] = [0.032 - k * 0.004, 0.105 * s, 0.075 * s]
    const o = { at: [-0.05 * s, y, 0] as V3, turn: [0, d.of(k).bell() * 0.5, 0] as V3 }
    b.put(plankAt(0, t / 2, 0, w, t / 2, q, 0.002), glaze(c[(k + 1) % 5], 'paper'), o)
    b.put(plankAt(0.004, t / 2, 0.004, w, t / 2 - 0.005, q, 0), glaze('#efe6d0', 'paper'), o)
    y += t - 0.0006
  }
  open(b, [-0.05 * s, y, 0], 0.3, s, glaze(c[0]))
  b.put(turned([[0.026, 0], [0.036, 0.012], [0.04, 0.07], [0.035, 0.07], [0.032, 0.05], [0, 0.049]], b.seg(10)), glaze(D.plan.second), { at: [0.14 * s, 0, 0.05 * s] }) // prettier-ignore
  b.put(pipe([[0.175 * s, 0.056, 0.05 * s], [0.205 * s, 0.05, 0.05 * s], [0.2 * s, 0.025, 0.05 * s], [0.17 * s, 0.018, 0.05 * s]], 0.005, 5), glaze(D.plan.second)) // prettier-ignore
}
/** A wooden train going round on its track. */
function train(b: Bench, D: Design, a: Ask) {
  const R = a.w / 2 - 0.05
  const n = b.seg(26)
  b.put(sweep(circle(R, n).map(([x, z]): V3 => [x, 0.007, z]), () => [[-0.045, -0.007], [0.045, -0.007], [0.045, 0.005], [-0.045, 0.005]], { ring: true, up: [0, 1, 0] }), { is: 'wood', c: hex('#d9b57e') }) // prettier-ignore
  for (const g of [-1, 1]) b.put(sweep(circle(R + g * 0.022, n).map(([x, z]): V3 => [x, 0.012, z]), () => [[-0.004, -0.004], [0.004, -0.004], [0.004, 0.002], [-0.004, 0.002]], { ring: true, up: [0, 1, 0] }), { is: 'wood', c: hex('#a87a4a') }) // prettier-ignore
  const c = ['#d8452f', '#f0b93c', '#3f7fae', '#6f9a4a']
  for (let k = 0; k < 4; k++) {
    const t = 0.7 - (k * 0.128) / R
    const at: V3 = [Math.cos(t) * R, 0.0132, Math.sin(t) * R]
    const o = { at, turn: [0, -t, 0] as V3 }
    // (it goes along its own z)
    for (const z of [-0.032, 0.032]) for (const x of [-1, 1]) b.put(turned([[0.0145, 0], [0.0145, 0.008], [0, 0.0085]], 8).place([0, 0, 0], [0, 0, (-x * Math.PI) / 2]).place([x * 0.022, 0.0145, z]), D.dark, o) // prettier-ignore
    b.put(plankAt(0, 0.021, 0, 0.0235, 0.009, 0.054, 0.003), D.wood, o)
    if (k === 0) {
      b.put(rod([0, 0.052, -0.004], [0, 0.052, 0.052], 0.0235, { seg: 9 }), paint(c[0]), o)
      b.put(plankAt(0, 0.057, -0.03, 0.026, 0.03, 0.022, 0.004), paint(c[2]), o)
      b.put(turned([[0.007, 0], [0.008, 0.026], [0.014, 0.038], [0, 0.039]], 7).place([0, 0.07, 0.034]), D.dark, o) // prettier-ignore
    } else {
      b.put(plankAt(0, 0.044, 0, 0.025, 0.016, 0.05, 0.003), paint(c[k]), o)
      if (k < 3) for (const z of [-0.024, 0.016]) b.put(ball([0.016, 0.016, 0.016], 7, 4), glaze(c[(k + 2) % 4]), { ...o, at: [at[0] + Math.sin(-t) * z, at[1] + 0.066, at[2] + Math.cos(-t) * z] })
    }
    if (k < 3) b.put(plankAt(0, 0.021, -0.064, 0.004, 0.003, 0.016, 0), D.dark, o)
  }
}
/** Bricks built into a gate, some still about. */
function bricks(b: Bench, _D: Design, a: Ask) {
  const d = b.d.of('bricks')
  const c = ['#d8452f', '#f0b93c', '#3f7fae', '#6f9a4a', '#e8dcc4', '#c9a06a']
  const s = a.w / 0.62
  const u = 0.032 * s
  const box = (x: number, y: number, z: number, hx: number, hy: number, k: number, turn = 0) =>
    b.put(plankAt(0, hy, 0, hx, hy, u, 0.004), k % 6 > 3 ? { is: 'wood', c: hex(c[k % 6]) } : paint(c[k % 6]), { at: [x, y - 0.0005, z], turn: [0, turn, 0] })
  for (const g of [-1, 1]) {
    box(g * u * 3, 0, 0, u, u * 1.9, g > 0 ? 0 : 2)
    box(g * u * 3, u * 3.8, 0, u, u, g > 0 ? 4 : 1)
  }
  box(0, u * 5.8 - 0.004, 0, u * 4.2, u * 0.7, 5)
  b.put(turned([[u * 1.05, 0], [0, u * 2]], 4), paint(c[3]), { at: [-u * 3, u * 7.2 - 0.0056, 0], turn: [0, Math.PI / 4, 0], scale: [1.35, 1, 1.35] }) // prettier-ignore
  b.put(turned([[u * 1.05, 0], [0, u * 2]], 4), paint(c[0]), { at: [u * 3, u * 7.2 - 0.0056, 0], turn: [0, Math.PI / 4, 0], scale: [1.35, 1, 1.35] }) // prettier-ignore
  b.put(sweep([[0, u * 7.2 - 0.0056, -u], [0, u * 7.2 - 0.0056, u]], () => steps(0, Math.PI, 7).map((t): P2 => [Math.cos(t) * u * 1.6, Math.sin(t) * u * 1.6])), paint(c[1])) // prettier-ignore
  for (let k = 0; k < 5; k++) {
    const t = 0.4 + k * 0.62
    const r = a.w * d.of(k).in(0.32, 0.46)
    if (k % 2) box(Math.cos(t) * r, 0, Math.sin(t) * a.d * 0.42 + u, u, u, k + 1, k)
    else b.put(turned([[u, 0], [u, u * 1.8], [0, u * 1.8]], 10), paint(c[k % 4]), { at: [Math.cos(t) * r, 0, Math.sin(t) * a.d * 0.42 + u] }) // prettier-ignore
  }
}
/** A birthday's cake, its candles lit. */
function party(b: Bench, D: Design, _a: Ask) {
  cake(b, [0, 0, 0], b.d.of('cake'))
  const c = [D.plan.accent, '#f0b93c', D.plan.cloth, '#f4eee2', D.plan.second]
  for (let k = 0; k < 5; k++) {
    const t = k * 0.95 + 0.5
    const at: V3 = [Math.cos(t) * 0.045, 0.18, Math.sin(t) * 0.045]
    b.put(rod(at, [at[0], 0.245, at[2]], 0.0042, { seg: 5 }), glaze(c[k]))
    b.put(turned([[0.0025, -0.002], [0.0065, 0.008], [0, 0.024]], 5), { is: 'glow', c: hex('#ffc85a') }, { at: [at[0], 0.245, at[2]] }) // prettier-ignore
  }
}
/** Presents in a heap, tied with ribbon. */
function gifts(b: Bench, D: Design, a: Ask) {
  const s = a.w / 0.62
  const c = [D.plan.accent, D.plan.second, D.plan.cloth, '#f0b93c', '#7fb0c4']
  const box = (x: number, y: number, z: number, w: number, h: number, q: number, k: number, turn: number) => {
    const o = { at: [x * s, y * s - 0.0006, z * s] as V3, turn: [0, turn, 0] as V3 }
    const r = glaze(c[(k + 2) % 5], 'cloth')
    b.put(plankAt(0, (h * s) / 2, 0, w * s, (h * s) / 2, q * s, 0.004), glaze(c[k % 5], 'paper'), o)
    b.put(plankAt(0, (h * s) / 2 + 0.001, 0, 0.014 * s, (h * s) / 2 + 0.002, q * s + 0.002, 0), r, o)
    b.put(plankAt(0, (h * s) / 2 + 0.0008, 0, w * s + 0.002, (h * s) / 2 + 0.002, 0.014 * s, 0), r, o)
    for (const g of [-1, 1]) b.put(sweep(curve([[0, h * s, 0], [g * 0.03 * s, h * s + 0.05 * s, 0], [g * 0.075 * s, h * s + 0.035 * s, 0], [g * 0.05 * s, h * s + 0.004, 0], [0, h * s + 0.002, 0]], 1), () => [[-0.012 * s, -0.002], [0.012 * s, -0.002], [0.012 * s, 0.002], [-0.012 * s, 0.002]], { up: [0, 0, 1] }).place([0, 0, 0], [0, g * 0.35, 0]), r, o) // prettier-ignore
  }
  box(-0.12, 0, -0.03, 0.15, 0.2, 0.13, 0, 0.12)
  box(0.18, 0, 0.0, 0.11, 0.13, 0.11, 1, -0.3)
  box(-0.13, 0.2, -0.03, 0.095, 0.11, 0.085, 3, 0.55)
  box(0.02, 0, 0.17, 0.08, 0.075, 0.065, 4, 0.2)
}
/** Balloons on their strings, tied to a weight. */
function balloons(b: Bench, D: Design, a: Ask) {
  const h = a.h
  const c = [D.plan.accent, '#f0b93c', D.plan.cloth, D.plan.second, '#7fb0c4', '#e98f9a']
  const w = a.w / 0.62
  b.put(plankAt(0, 0.045, 0, 0.06, 0.045, 0.05, 0.006), glaze(c[1], 'paper'))
  b.put(plankAt(0, 0.046, 0, 0.011, 0.047, 0.052, 0), glaze('#f6f0e2', 'paper'))
  const all: V3[] = [[0, h - 0.17, 0], [-0.17, h - 0.34, 0.03], [0.17, h - 0.37, 0.02], [0.03, h - 0.45, 0.14], [-0.05, h - 0.5, -0.13]] // prettier-ignore
  for (const [k, q] of all.entries()) {
    const [x, y, z] = [q[0] * w, q[1], q[2] * w]
    const s = 0.125 * w * (1 - 0.06 * (k % 3))
    b.put(turned([[0.012, -1.3], [0.05, -1.18], [0.45, -0.8], [0.85, -0.25], [1, 0.25], [0.9, 0.72], [0.52, 1.02], [0, 1.12]].map(([r, t]): P2 => [r * s, t * s]), b.seg(12)), glaze(c[k % 6]), { at: [x, y, z] }) // prettier-ignore
    b.put(turned([[0.014, -1.38], [0.004, -1.26]].map(([r, t]): P2 => [k >= 0 ? r : 0, t * s]), 6), glaze(c[k % 6]), { at: [x, y, z], tone: 0.8 }) // prettier-ignore
    b.put(rod([0, 0.088, 0], [x, y - 1.3 * s, z], 0.0018, { seg: 3 }), cloth('#f3ecde', 'rope'))
  }
}
/** Small lamps on a wire along a wall. */
function lights(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w / 2, a.h]
  const n = Math.max(2, Math.round(a.w / 0.7))
  const y = (x: number) => {
    const u = ((x + hx) / a.w) * n
    const t = u - Math.floor(Math.min(u, n - 1e-6))
    return h - 0.02 - 4 * t * (1 - t) * (h - 0.1)
  }
  b.put(sweep(steps(-hx, hx, n * 5).map((x): V3 => [x, y(x), 0.0085]), () => circle(0.0036, 4), { round: true }), { is: 'cloth', of: 'rope', c: hex('#4a5a48') }) // prettier-ignore
  const m = Math.round(a.w / 0.13)
  const warm = b.d.of('warm').yes(0.7)
  const c = ['#ffd98a', '#ff9f7a', '#9fdcc0', '#ffd98a', '#8fc8f0']
  for (let k = 0; k < m; k++) {
    const x = -hx + (a.w * (k + 0.5)) / m
    b.put(turned([[0.008, 0.004], [0.017, -0.014], [0.014, -0.034], [0, -0.046]].reverse() as P2[], 7), { is: 'glow', c: hex(warm ? '#ffd98a' : c[k % 5]) }, { at: [x, y(x), 0.0095] }) // prettier-ignore
  }
  for (let k = 0; k <= n; k++) b.put(turned([[0.01, 0], [0.009, 0.014], [0, 0.016]], 6), D.metal, { at: [-hx + (a.w * k) / n, h - 0.02, 0], turn: FLAT }) // prettier-ignore
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 }).mark('light', [0, h * 0.5, 0.05])
}
/** A shelf's end of a plant: a pot on the wall, its leaves trailing far down. */
function trailing(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('trail')
  const [r, h] = [a.w * 0.24, a.h]
  const y = h - r * 1.9
  const z = r + 0.02
  // a ring of iron on a plate holds it
  b.put(plankAt(0, y + r * 1.1, 0.005, 0.022, 0.07, 0.006, 0.003, 'z'), D.dark)
  b.put(sweep(circle(r * 0.99, 14).map(([x, v]): V3 => [x, y + r * 1.1, z + v]), () => circle(0.006, 5), { ring: true, round: true }), D.dark) // prettier-ignore
  b.put(rod([0, y + r * 1.1, 0.002], [0, y + r * 1.1, 0.045], 0.009, { seg: 6 }), D.dark)
  pot(b, d, D, [0, y, z], r, r * 1.7, d.pick(['clay', 'glaze', 'foot']))
  const green = d.pick(['#6f9a4a', '#5f8a55', '#8fae5a', '#7a9a6a'])
  sprig(b, d.of('up'), [0, y + r * 1.5, z], { n: b.fine ? 10 : 7, long: r * 1.9, wide: 0.04, rise: [0.1, 1.2], droop: 0.7, color: green })
  const n = b.fine ? 6 : 5
  for (let k = 0; k < n; k++) {
    const t = -1.45 + (2.9 * (k + 0.5)) / n
    const q = d.of(k)
    const low = y * q.in(0.02, 0.5)
    const [x, zz] = [Math.sin(t) * r * 1.12, z + Math.cos(t) * r * 1.02]
    const line = curve([[Math.sin(t) * r * 0.5, y + r * 1.55, z + Math.cos(t) * r * 0.5], [x, y + r * 1.75, zz], [x * 1.12, y + r * 0.4, zz + 0.01], [x * 1.1 + q.bell() * 0.03, (y + low) / 2, zz + 0.012], [x * 1.05 + q.bell() * 0.05, low, zz]], 2) // prettier-ignore
    b.put(
      sweep(line, () => circle(0.0036, 3), { round: true, up: [0, 0, 1] }),
      cloth('#6a7f45'),
      { plain: true },
    )
    for (let j = 3; j < line.length; j++)
      for (const g of [-1, 1]) if (j > 3 || g > 0) b.put(leaf(0.05, 0.036, -0.2, 0.14, -0.5), cloth(j % 2 ? green : '#8fb05a', 'leaf'), { at: line[j], turn: [0, t + g * 1.0, 0], plain: true })
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** Pumpkins and corn from the autumn field. */
function pumpkins(b: Bench, _D: Design, a: Ask) {
  const s = a.w / 0.72
  const one = (x: number, z: number, r: number, c: string) => {
    const n = 16
    const m = b.fine ? 7 : 5
    const g = turned(steps(-1, 1, m).map((t): P2 => [Math.sqrt(Math.max(0, 1 - t * t)) * 0.98 + 0.02, t * 0.72]), n) // prettier-ignore
    for (let k = 0; k < g.count - 2; k++) {
      const q = (k % n) % 2 ? 1.05 : 0.92
      g.p[k * 3] *= q
      g.p[k * 3 + 2] *= q
      if (Math.abs(g.p[k * 3 + 1]) > 0.7) g.p[k * 3 + 1] *= 0.86
    }
    b.put(g, cloth(c, 'food'), { at: [x * s, r * 0.62 * s, z * s], scale: r * s, plain: true })
    b.put(pipe([[x * s, r * 1.1 * s, z * s], [x * s, r * 1.36 * s, z * s], [(x + r * 0.2) * s, r * 1.56 * s, z * s]], [r * 0.13 * s, r * 0.09 * s, r * 0.075 * s], 5), cloth('#7a8a4a', 'leaf')) // prettier-ignore
  }
  one(-0.13, 0, 0.17, '#e08a35')
  one(0.17, 0.02, 0.12, '#d9762c')
  one(0.02, 0.17, 0.085, '#efe2c4')
  one(-0.29, 0.13, 0.06, '#e9b04a')
  for (let k = 0; k < 3; k++) {
    const t = 0.5 + k * 0.5
    b.put(turned([[0.012, 0], [0.026, 0.04], [0.024, 0.12], [0, 0.17]], 7), cloth('#f0c24a', 'food'), { at: [(0.16 + k * 0.05) * s, 0.022 * s, (0.13 + 0.018 * k) * s], turn: [1.45, t, 0], plain: true, scale: s }) // prettier-ignore
  }
  for (let k = 0; k < 6; k++)
    b.put(leaf(0.1, 0.07, 0, 0.1, 0.06), cloth(['#c8562a', '#e0a03a', '#a8452a'][k % 3], 'leaf'), {
      at: [Math.cos(k * 1.1) * 0.26 * s, 0.004, Math.sin(k * 1.1) * 0.17 * s + 0.03],
      turn: [0, k * 1.7, 0],
      plain: true,
    })
}
/** Spring's flowers in a tin bucket. */
function tulips(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('tulips')
  const [r, h] = [a.w * 0.3, a.h]
  const y = h * 0.44
  const f = d.yes(0.5) ? { is: 'metal' as const, c: hex('#b9bfbf') } : glaze(D.plan.cloth)
  b.put(turned([[r * 0.74, 0], [r * 0.78, y * 0.1], [r * 0.98, y * 0.96], [r * 1.03, y], [r * 0.95, y], [r * 0.9, y * 0.86], [0, y * 0.85]], b.seg(14)), f) // prettier-ignore
  const c = d.pick([['#e8574a', '#f4b83c'], ['#f29ab0', '#f7f0e2'], ['#f4c83c', '#f29a4a'], ['#a46fb0', '#f4d8e4']]) // prettier-ignore
  const n = b.fine ? 13 : 9
  for (let k = 0; k < n; k++) {
    const t = k * 2.4
    const q = Math.sqrt((k + 0.4) / n)
    const tip: V3 = [Math.cos(t) * a.w * 0.44 * q, h * (0.9 - 0.2 * q) + d.bell() * 0.03, Math.sin(t) * a.w * 0.44 * q]
    b.put(sweep([[tip[0] * 0.45, y * 0.8, tip[2] * 0.45], [tip[0] * 0.8, (y + tip[1]) / 2, tip[2] * 0.8], tip], () => circle(0.0048, 4), { round: true, up: [0, 0, 1] }), cloth('#6f9a4a', 'leaf'), { plain: true }) // prettier-ignore
    b.put(turned([[0.008, -0.004], [0.026, 0.014], [0.029, 0.036], [0.02, 0.06], [0, 0.05]], 6), cloth(c[k % 3 ? 0 : 1], 'leaf'), { at: tip, turn: [0, k, 0], plain: true }) // prettier-ignore
    if (k % 2) b.put(leaf(h * 0.42, 0.034, -0.35, 0.1, 1.15), cloth('#7fae5a', 'leaf'), { at: [Math.cos(t + 0.6) * r * 0.5, y * 0.8, Math.sin(t + 0.6) * r * 0.5], turn: [0, -t + 1, 0], plain: true })
  }
  b.solid(-r, r, 0, y, -r, r)
}
/** A sledge leaning, a scarf on it, boots by it. */
function sledge(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w * 0.3, a.h]
  const lean = 0.16
  const z = (y: number, out = 0) => -a.d / 2 + 0.05 + (h - y) * Math.tan(lean) + out
  const f = D.wood
  for (const s of [-1, 1]) {
    const x = -a.w * 0.18 + s * (hx - 0.05)
    b.put(sweep(curve([[x, 0, z(0, 0.06)], [x, h * 0.5, z(h * 0.5, 0.06)], [x, h * 0.86, z(h * 0.86, 0.06)], [x, h - 0.02, z(h, 0.0)], [x, h * 0.95, z(h, -0.02)]], 2), () => [[-0.011, -0.007], [0.011, -0.007], [0.011, 0.007], [-0.011, 0.007]], { up: [0, 0, 1] }), D.metal) // prettier-ignore
    for (const y of [0.25, 0.6]) b.put(rod([x, h * y, z(h * y, 0.065)], [x, h * y, z(h * y, -0.0)], 0.011, { seg: 6 }), f)
  }
  for (const u of [-0.72, -0.24, 0.24, 0.72]) b.put(plankAt(0, 0, 0, 0.034, h * 0.38, 0.008, 0.004, 'z'), f, { at: [-a.w * 0.18 + u * hx, h * 0.47, z(h * 0.47)], turn: [-lean, 0, 0], up: true })
  for (const y of [0.25, 0.6]) b.put(plankAt(0, 0, 0.012, hx, 0.018, 0.008, 0.003, 'z'), f, { at: [-a.w * 0.18, h * y, z(h * y)], turn: [-lean, 0, 0], tone: 0.8 })
  b.put(thrown([[h * 0.42, z(h * 0.42, 0.034)], [h * 0.82, z(h * 0.82, 0.026)], [h * 0.86, z(h * 0.86, 0.006)], [h * 0.82, z(h * 0.82, -0.012)], [h * 0.6, z(h * 0.6, -0.012)]], 0.05, { nx: 3, thick: 0.012, mark: (_, k) => k % 2 === 1 }), { ...D.accent, c2: hex('#f6efe0') }, { at: [-a.w * 0.18 + 0.03, 0, 0] }) // prettier-ignore
  for (const g of [0, 1]) shoe(b, cloth(D.plan.accent), [a.w * 0.26 + g * 0.11, 0, 0.0 + g * 0.03], 0.1 - g * 0.3, 'boot', 0.95)
}
/** Things for the sea: a bag with a towel, a ball, a hat. */
function beach(b: Bench, D: Design, a: Ask) {
  const s = a.w / 0.72
  const stripes = { ...cloth('#f6efe0'), c2: hex(D.plan.accent) }
  const bag = sweep([[0, 0, 0], [0, 0.06 * s, 0], [0, 0.17 * s, 0], [0, 0.3 * s, 0]], (i) => circle([0.13, 0.155, 0.17, 0.18][i] * s, 14, [0.07, 0.08, 0.08, 0.075][i] * s), { round: true, up: [0, 0, 1] }) // prettier-ignore
  for (let k = 0; k < bag.count; k++) bag.m[k] = (k % 14) % 4 < 2 ? 1 : 0
  b.put(bag, stripes, { at: [-0.12 * s, 0, 0], plain: true })
  b.put(turned([[0.172 * s, 0], [0, 0.003]], 14).place([0, 0, 0], [0, 0, 0], [0.99, 1, 0.4]), cloth('#a98a5a'), { at: [-0.12 * s, 0.2995 * s, 0], plain: true }) // prettier-ignore
  for (const g of [-1, 1]) b.put(pipe(curve([[-0.21 * s, 0.28 * s, g * 0.06 * s], [-0.18 * s, 0.44 * s, g * 0.05 * s], [-0.06 * s, 0.44 * s, g * 0.05 * s], [-0.03 * s, 0.28 * s, g * 0.06 * s]], 2), 0.0085, 5), cloth('#c9a26a'), { plain: true }) // prettier-ignore
  b.put(rod([-0.2 * s, 0.32 * s, 0], [-0.02 * s, 0.335 * s, 0], 0.045 * s, { seg: 8 }), cloth(D.plan.cloth), { plain: true })
  const r = 0.115 * s
  const n = 12
  const g = turned(steps(-1, 1, 7).map((t): P2 => [r * Math.sqrt(Math.max(0, 1 - t * t)), r * t]), n) // prettier-ignore
  for (let k = 0; k < g.count - 2; k++) g.m[k] = (k % n) % 4 < 2 ? 1 : 0
  b.put(g, { ...glaze('#f6efe0'), c2: hex(D.plan.cloth) }, { at: [0.2 * s, r * 0.965, 0.03 * s], turn: [0.5, 0.4, 0.3], plain: true })
  b.put(turned([[0.17, 0], [0.175, 0.007], [0.092, 0.018], [0.088, 0.08], [0.06, 0.1], [0, 0.098]], b.seg(16)), D.straw, { at: [0.03 * s, 0, 0.2 * s], plain: true, scale: 0.85 * s }) // prettier-ignore
  b.put(turned([[0.093, 0.016], [0.0905, 0.04]], b.seg(16)), D.accent, { at: [0.03 * s, 0, 0.2 * s], plain: true, scale: 0.85 * s }) // prettier-ignore
}
/** A child's drawings pinned up, a little askew. */
function drawings(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('drawings')
  const [hx, h] = [a.w / 2, a.h]
  const n = Math.max(2, Math.round(a.w / 0.28))
  const all = ['sun', 'cat', 'flower', 'fish', 'balloon', 'moon', 'bird', 'mushrooms'].sort((p, q) => d.of(p)() - d.of(q)())
  b.put(sweep(steps(-hx, hx, 6).map((x): V3 => [x, h - 0.02 - (1 - (x / hx) ** 2) * 0.05, 0.004]), () => circle(0.0024, 4), { round: true }), D.linen) // prettier-ignore
  for (let k = 0; k < n; k++) {
    const x = -hx + (a.w * (k + 0.5)) / n
    const q = d.of(k)
    const wide = k % 2 === 0
    const [w, t] = [Math.min(0.115, (hx / n) * 0.88), wide ? 0.085 : 0.11]
    const y = h - 0.02 - (1 - (x / hx) ** 2) * 0.05 - t + 0.012
    const way: V3 = [0, 0, q.bell() * 0.09]
    b.put(plankAt(0, 0, 0, w, t, 0.0015, 0), glaze('#faf6ea', 'paper'), { at: [x, y, 0.0065], turn: way })
    b.own(sheet(painted(all[k % all.length], w / t, q, D.plan).slice(1).map(({ p, c }) => ({ p: p.map(([u, v]): P2 => [u * t * 0.82, -v * t * 0.82]), c })), 0, 0.00015).place([0, 0, 0], FLAT).place([x, y, 0.0083], way), 'hard', 'paper') // prettier-ignore
    b.put(plankAt(x, y + t - 0.006, 0.008, 0.006, 0.018, 0.005, 0), D.wood)
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}

export const LIFE: Kind[] = [
  { id: 'cat', label: 'חתול ישן', group: 'life', layer: 'floor', w: [0.36, 0.42, 0.48], d: [0.36, 0.42, 0.48], h: [0.17, 0.17, 0.17], rows: [], weight: 0.6, make: cat }, // prettier-ignore
  { id: 'dogbed', label: 'סל כלב', group: 'life', layer: 'floor', w: [0.7, 0.82, 0.95], d: [0.55, 0.64, 0.74], h: [0.3, 0.3, 0.3], rows: ['dressed', 'cloth'], weight: 0.6, make: dogBed }, // prettier-ignore
  { id: 'slippers', label: 'נעלי בית', group: 'life', layer: 'floor', w: [0.21, 0.24, 0.27], d: [0.28, 0.3, 0.32], h: [0.06, 0.06, 0.06], rows: ['cloth'], weight: 0.3, make: slippers }, // prettier-ignore
  { id: 'reading', label: 'ספרים על הרצפה', group: 'life', layer: 'floor', w: [0.38, 0.42, 0.48], d: [0.26, 0.28, 0.3], h: [0.12, 0.12, 0.12], rows: ['cloth'], weight: 0.4, make: reading }, // prettier-ignore
  { id: 'train', label: 'רכבת עץ', group: 'life', layer: 'floor', w: [0.7, 0.9, 1.2], d: [0.7, 0.9, 1.2], h: [0.12, 0.12, 0.12], rows: ['wood'], weight: 0.5, make: train }, // prettier-ignore
  { id: 'bricks', label: 'קוביות', group: 'life', layer: 'floor', w: [0.52, 0.62, 0.78], d: [0.4, 0.46, 0.56], h: [0.3, 0.3, 0.3], rows: ['wood'], weight: 0.4, make: bricks }, // prettier-ignore
  { id: 'cake', label: 'עוגת יום הולדת', group: 'life', layer: 'top', w: [0.31, 0.31, 0.31], d: [0.31, 0.31, 0.31], h: [0.27, 0.27, 0.27], rows: ['cloth'], weight: 0.3, make: party }, // prettier-ignore
  { id: 'gifts', label: 'מתנות', group: 'life', layer: 'floor', w: [0.52, 0.62, 0.76], d: [0.4, 0.46, 0.54], h: [0.35, 0.35, 0.35], rows: ['cloth'], weight: 0.4, make: gifts }, // prettier-ignore
  { id: 'balloons', label: 'בלונים', group: 'life', layer: 'floor', w: [0.52, 0.62, 0.76], d: [0.45, 0.5, 0.6], h: [1.4, 1.65, 1.9], rows: ['cloth'], weight: 0.4, make: balloons }, // prettier-ignore
  { id: 'lights', label: 'שרשרת אורות', group: 'life', layer: 'wall', hang: 1.9, w: [0.9, 1.7, 3.2], d: [0.03, 0.03, 0.03], h: [0.2, 0.26, 0.34], rows: ['metal'], weight: 0.4, make: lights }, // prettier-ignore
  { id: 'trailing', label: 'צמח נופל', group: 'life', layer: 'wall', hang: 1.05, w: [0.3, 0.38, 0.46], d: [0.24, 0.26, 0.3], h: [0.55, 0.8, 1.1], rows: [], weight: 0.7, make: trailing }, // prettier-ignore
  { id: 'drawings', label: 'ציורי ילדים', group: 'life', layer: 'wall', hang: 1.3, w: [0.55, 0.9, 1.4], d: [0.02, 0.02, 0.02], h: [0.26, 0.28, 0.3], rows: ['wood'], weight: 0.4, make: drawings }, // prettier-ignore
  { id: 'pumpkins', label: 'דלעות', group: 'life', layer: 'floor', w: [0.6, 0.72, 0.85], d: [0.42, 0.48, 0.56], h: [0.27, 0.27, 0.27], rows: [], weight: 0.4, make: pumpkins }, // prettier-ignore
  { id: 'tulips', label: 'צבעונים בדלי', group: 'life', layer: 'floor', w: [0.34, 0.4, 0.48], d: [0.34, 0.4, 0.48], h: [0.5, 0.6, 0.72], rows: ['cloth'], weight: 0.5, make: tulips }, // prettier-ignore
  { id: 'sledge', label: 'מזחלת', group: 'life', layer: 'floor', w: [0.6, 0.7, 0.8], d: [0.3, 0.34, 0.38], h: [0.85, 1.0, 1.1], rows: ['wood', 'cloth', 'metal'], weight: 0.4, make: sledge }, // prettier-ignore
  { id: 'beach', label: 'תיק לים', group: 'life', layer: 'floor', w: [0.62, 0.72, 0.84], d: [0.46, 0.5, 0.56], h: [0.44, 0.44, 0.44], rows: ['cloth'], weight: 0.4, make: beach }, // prettier-ignore
]
