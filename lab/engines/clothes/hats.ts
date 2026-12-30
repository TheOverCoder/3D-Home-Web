import { ONE, THREE, TWO, type Baked, type Spec } from '../../people/engine/kit'
import { fromHead, skull, toHead } from '../../people/head'
import type { Kind } from '../../people/piece'
import { boneOf } from '../../people/bones'
import { blend, type Self } from '../../people/person'
import { clamp, egg, lumps, mix, norm, smax, smin, smooth, stack, type Sdf, type V3 } from '../../people/sdf'
import { along3, Hull, mid3, type Laid, type Rows } from './form'

// Hats, in the head's own space: turned row by row round it, from under the brim over its edge and up the crown.

export type HatForm = 'brim' | 'cap' | 'flat' | 'beret' | 'peaked' | 'knit' | 'ushanka' | 'kerchief' | 'turban' | 'kippah' | 'bonnet' | 'chef' | 'crown' | 'party' | 'helmet' | 'band' | 'hood'
export type HatWish = {
  form: HatForm
  kind: Kind
  /** how tall and how wide it is, 0 to 1 */
  tall: number
  wide: number
  crown: 'round' | 'flat' | 'pinch' | 'cow' | 'top' | 'bowler' | 'cone'
  up: 'none' | 'sides' | 'front' | 'back' | 'side' | 'round' | 'three' | 'down' | 'wavy'
  wrap: 'none' | 'ribbon' | 'bow' | 'cord' | 'belt' | 'flowers' | 'feather'
  split: 'none' | 'front' | 'parts' | 'edge' | 'stripes'
  tip: 'none' | 'pom' | 'tassel' | 'tail'
  tie: 'chin' | 'nape' | 'front'
  shell: 'hard' | 'bike' | 'ride' | 'round'
  ears: 'none' | 'cat' | 'bear' | 'bunny'
  /** a knitted edge folded up; flaps over the ears; a badge in front; a frill round the face */
  fold: boolean
  flaps: boolean
  badge: boolean
  frill: boolean
}
type Press = NonNullable<Spec['press']>
export type Hat = { pieces: Baked[]; cover: Sdf[] }

const TAU = Math.PI * 2
/** the band round a head: half as wide, half as deep, its middle */
const [W, D, Z] = [0.0935, 0.1115, -0.012]
const round = (N: number, f: (a: number, k: number) => V3): V3[] => Array.from({ length: N }, (_, k) => f((k / N) * TAU, k))
/** A place round the head at turn `a` (0 in front, growing to its left), `s` times the band, `out` metres beyond. */
const at = (a: number, y: number, s = 1, out = 0, w = W, d = D, z = Z): V3 => [Math.sin(a) * (w * s + out), y, z + Math.cos(a) * (d * s + out)]
/** The hat's edge: a plane that may lean back or to a side. */
const edgeOf =
  (p: Press) =>
  (z: number, x = 0) =>
    p.y + p.fw * z + p.side * x
/** Hair over the edge of a hat is inside it. */
const under =
  (s: Self, p: Press, more = 0.006): Sdf =>
  (px, py, pz) => {
    const [x, y, z] = toHead(s.body, [px, py, pz])
    return (p.y + p.fw * z + p.side * x + more - y) * s.body.b.head
  }
type Look = { m?: number; colors?: [string, string?]; name?: string }
const put = (s: Self, h: Hull, kind: Kind, o: Look = {}): Baked =>
  h.piece(o.name ?? 'hat', kind, o.colors ?? [ONE, TWO], { place: (p) => fromHead(s.body, p), bones: s.rigid('head'), way: { of: 'hat' } })
const metal = (s: Self, h: Hull, color = THREE): Baked => put(s, h, 'metal', { colors: [color], name: 'badge' })

/** What a crown is: how wide (of the band) and how high (of its height) it is, from its foot to its top. */
type Line = [scale: number, high: number, sharp?: 1][]
const dome = (p: number, n = 7): Line =>
  Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n
    const q = t * (Math.PI / 2)
    return [Math.cos(q) ** (2 / p), Math.sin(q) ** (2 / p)]
  })
const CROWNS: Record<HatWish['crown'], { line: Line; tall: [number, number] }> = {
  round: { line: dome(2.5), tall: [0.092, 0.12] },
  bowler: { line: dome(3), tall: [0.1, 0.125] },
  flat: {
    line: [
      [1, 0],
      [0.985, 0.55],
      [0.97, 0.93],
      [0.955, 0.985],
      [0.92, 1, 1],
      [0.5, 1.0],
      [0, 0.99],
    ],
    tall: [0.088, 0.112],
  },
  pinch: {
    line: [
      [1, 0],
      [0.975, 0.35],
      [0.935, 0.7],
      [0.9, 0.9],
      [0.83, 0.985],
      [0.7, 1],
      [0.5, 0.98],
      [0.25, 0.96],
      [0, 0.95],
    ],
    tall: [0.104, 0.13],
  },
  cow: {
    line: [
      [1, 0],
      [0.965, 0.35],
      [0.92, 0.7],
      [0.88, 0.9],
      [0.8, 0.99],
      [0.66, 1],
      [0.48, 0.97],
      [0.24, 0.95],
      [0, 0.94],
    ],
    tall: [0.115, 0.145],
  },
  top: {
    line: [
      [1, 0],
      [0.965, 0.3],
      [0.965, 0.6],
      [1.02, 0.94],
      [1.02, 0.99],
      [0.98, 1, 1],
      [0.5, 1],
      [0, 0.995],
    ],
    tall: [0.13, 0.21],
  },
  cone: {
    line: [
      [1, 0],
      [0.86, 0.13],
      [0.68, 0.29],
      [0.5, 0.46],
      [0.33, 0.64],
      [0.18, 0.82],
      [0.07, 0.95],
      [0, 1],
    ],
    tall: [0.16, 0.27],
  },
}
const BUCKET: (typeof CROWNS)['flat'] = {
  line: [
    [1, 0],
    [0.945, 0.5],
    [0.86, 0.9],
    [0.82, 0.97],
    [0.76, 1],
    [0.4, 1.015],
    [0, 1.015],
  ],
  tall: [0.074, 0.09],
}
/** A place on a line between its rows. */
const on = (line: Line, h: number): number => {
  for (let k = 1; k < line.length; k++) if (line[k][1] >= h) return mix(line[k - 1][0], line[k][0], clamp((h - line[k - 1][1]) / (line[k][1] - line[k - 1][1] || 1)))
  return 0
}

/** A loop of ribbon laid round a crown, and what hangs on it. */
function wrapped(s: Self, o: HatWish, base: (a: number, h: number, out: number) => V3, low: number): Baked[] {
  if (o.wrap === 'none') return []
  const out: Baked[] = []
  const N = 34
  const loop = (y0: number, y1: number, thick: number, h = new Hull()) => {
    const row = (y: number, t: number) => round(N, (a) => base(a, low + y, t))
    return h.lay([row(y0, -0.001), row(y0, thick), row(y1, thick), row(y1, -0.001)], { round: true, sharp: [1, 2] })
  }
  if (o.wrap === 'cord') {
    const h = new Hull()
    for (const y of [0.004, 0.0095])
      h.rope(
        round(30, (a) => base(a, low + y, 0.0022)),
        0.0027,
        5,
        true,
      )
    // (its knot and two ends at the side)
    const k = base(1.5, low + 0.007, 0.004)
    h.ball(k, [0.006, 0, 0], [0, 0.0055, 0], [0, 0, 0.007], { sides: 7, rings: 5 })
    for (const q of [0.012, 0.024]) h.rope([k, base(1.5 + q * 4, low - 0.002, 0.012), [k[0] + 0.02, k[1] - 0.012 - q * 0.3, k[2] + q]], 0.0024, 5)
    return [put(s, h, 'cloth', { colors: [TWO] })]
  }
  if (o.wrap === 'belt') {
    out.push(put(s, loop(0.002, 0.018, 0.002), 'leather', { colors: [TWO] }))
    const b = new Hull()
    const c = base(1.2, low + 0.01, 0.0035)
    const n = norm([Math.sin(1.2), 0, Math.cos(1.2)])
    const side: V3 = [n[2], 0, -n[0]]
    const q = (x: number, y: number) => along3([c[0], c[1] + y, c[2]], side, x)
    for (const [a1, a2] of [
      [q(-0.008, -0.01), q(0.008, -0.01)],
      [q(0.008, 0.01), q(-0.008, 0.01)],
      [q(-0.008, 0.011), q(-0.008, -0.011)],
      [q(0.008, -0.011), q(0.008, 0.011)],
    ])
      b.bar(a1, a2, n, 0.0022, 0.002)
    return [...out, metal(s, b)]
  }
  const tall = o.wrap === 'ribbon' ? 0.027 : 0.02
  out.push(put(s, loop(0.001, tall, 0.0018), 'cloth', { colors: [TWO, THREE] }))
  if (o.wrap === 'ribbon' || o.wrap === 'feather') {
    // a flat bow at the side: two folds and a loop over them
    const h = new Hull()
    const c = (x: number, y: number, t: number) => base(1.45 + x / 0.1, low + tall / 2 + y, t)
    const flat = (x0: number, x1: number, y: number, t: number) =>
      h.lay(
        [
          [c(x0, -y, 0), c(x1, -y, 0)],
          [c(x0, -y, t), c(x1, -y, t)],
          [c(x0, y, t), c(x1, y, t)],
          [c(x0, y, 0), c(x1, y, 0)],
        ],
        { sharp: [1, 2] },
      )
    flat(-0.019, 0.019, tall * 0.42, 0.0045)
    flat(-0.005, 0.005, tall * 0.55, 0.0065)
    out.push(put(s, h, 'cloth', { colors: [TWO, THREE] }))
  }
  if (o.wrap === 'feather') {
    const h = new Hull()
    const root = base(1.6, low + 0.006, 0.006)
    for (const [len, lean, m] of [
      [0.12, 0.55, 0],
      [0.085, 0.95, 1],
    ]) {
      const pts = Array.from({ length: 9 }, (_, k): V3 => {
        const t = k / 8
        return [root[0] + 0.008 + 0.012 * t + 0.01 * Math.sin(t * 2), root[1] + len * t * Math.cos(lean * (0.5 + t)), root[2] - len * t * Math.sin(lean * (0.5 + t))]
      })
      h.ribbon(
        pts,
        (k) => norm([0.1, Math.sin(lean * (0.5 + k / 8)), Math.cos(lean * (0.5 + k / 8))]),
        (t) => 0.013 * Math.sin(Math.PI * clamp(t * 0.86 + 0.1)) ** 0.7,
        { m, mid: 0.12 },
      )
    }
    out.push(put(s, h, 'cloth', { colors: [THREE, TWO], name: 'feather' }))
  }
  if (o.wrap === 'bow') out.push(put(s, bow(base(2.6, low + 0.012, 0.004), norm([Math.sin(2.6), 0.05, Math.cos(2.6)]), 0.04, true), 'cloth', { colors: [TWO, THREE] }))
  if (o.wrap === 'flowers') out.push(...garland(s, (a) => [base(a, low + 0.012 + 0.004 * Math.sin(a * 7), 0.002), norm([Math.sin(a), 0.25, Math.cos(a)])], 0.35, 2.5, 6))
  return out
}
/** A tied bow: two loops, a knot, two ends. `n`: the way it faces. */
export function bow(c: V3, n: V3, r: number, ends: boolean, h = new Hull()): Hull {
  const side = norm([n[2], 0, -n[0]])
  const up: V3 = [0, 1, 0]
  for (const k of [1, -1]) {
    const m = along3(along3(along3(c, side, k * r * 0.56), up, r * 0.1), n, r * 0.1)
    const x = norm(along3(side, up, k * 0.25))
    h.ball(m, [x[0] * r * 0.55, x[1] * r * 0.55, x[2] * r * 0.55], [0, r * 0.36, 0], [n[0] * r * 0.2, n[1] * r * 0.2, n[2] * r * 0.2], {
      sides: 10,
      rings: 6,
      // (gathered at the knot, open at its far side)
      lumps: (a) => (Math.sin(a) * k < 0 ? -0.35 * (Math.sin(a) * k) ** 2 : 0.05 * Math.cos(a * 4)),
    })
    if (ends) {
      const d = (t: number): V3 => along3(along3(along3(c, side, k * r * (0.12 + 0.5 * t)), up, -r * (0.1 + 1.25 * t)), n, r * (0.06 + 0.12 * Math.sin(t * 5)))
      h.ribbon(
        [d(0), d(0.35), d(0.7), d(1)],
        () => norm(along3(side, up, k * 0.45)),
        (t) => r * mix(0.12, 0.24, t),
      )
    }
  }
  return h.ball(along3(c, n, r * 0.16), [side[0] * r * 0.16, side[1] * r * 0.16, side[2] * r * 0.16], [0, r * 0.2, 0], [n[0] * r * 0.17, n[1] * r * 0.17, n[2] * r * 0.17], { sides: 8, rings: 5 })
}
/** Flowers and leaves along a line round the head, from one turn to another. */
function garland(s: Self, line: (a: number) => [V3, V3], from: number, to: number, count: number, whole = false): Baked[] {
  const [h, green] = [new Hull(), new Hull()]
  for (let k = 0; k < count; k++) {
    const a = whole ? (k / count) * TAU : mix(from, to, count > 1 ? k / (count - 1) : 0.5)
    const [p, n] = line(a)
    const big = [0.019, 0.0135, 0.0165, 0.012][k % 4]
    h.flower(along3(p, [0, k % 2 ? 0.004 : -0.002, 0], 1), norm(along3(n, [Math.cos(a), 0, -Math.sin(a)], k % 2 ? 0.2 : -0.2)), big, {
      petals: k % 3 === 1 ? 6 : 5,
      m: k % 2,
      heart: 1 - (k % 2),
      turn: k,
    })
    for (const e of [-1, 1]) {
      const [q, m] = line(a + (e * 0.55 * (whole ? TAU : to - from)) / count)
      const t: V3 = norm([Math.cos(a) * e, 0.35 * (k % 2 ? 1 : -1), -Math.sin(a) * e])
      const w = norm([m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]])
      const b = along3(q, m, 0.002)
      const L = 0.017
      green.lay(
        [
          [b, b, b],
          [along3(along3(b, t, L * 0.5), w, 0.0058), along3(along3(b, t, L * 0.5), m, 0.0035), along3(along3(b, t, L * 0.5), w, -0.0058)],
          [along3(along3(b, t, L), m, 0.004), along3(along3(b, t, L), m, 0.004), along3(along3(b, t, L), m, 0.004)],
        ],
        { flip: true },
      )
    }
  }
  return [put(s, h, 'cloth', { colors: [THREE, TWO], name: 'flowers' }), put(s, green, 'cloth', { colors: [GREEN], name: 'leaves' })]
}
/** (a part has three colours of its own and no more: leaves are of its second) */
const GREEN = TWO

// ── with a brim ──
function brimmed(s: Self, o: HatWish): Hat {
  const N = 40
  // (a soft hat of cloth is lower, and narrows to its top)
  const c = o.up === 'down' && o.crown === 'flat' ? BUCKET : CROWNS[o.crown]
  const H = mix(c.tall[0], c.tall[1], o.tall)
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const soft = o.kind !== 'straw' && o.up === 'down'
  const reach = o.up === 'down' ? mix(0.035, 0.075, o.wide) : mix(0.03, o.kind === 'straw' ? 0.13 : 0.105, o.wide)
  // which way the brim runs, `e` of the way out (radians, up over 0)
  const lean = (a: number, e: number): number => {
    const go = smooth(0.12, 0.55, e)
    const sides = Math.abs(Math.sin(a)) ** 1.6
    switch (o.up) {
      case 'sides':
        return mix(-0.2 * e, 1.15, sides * go)
      case 'front':
        return mix(-0.08 * e, 1.5, smooth(0.25, 0.8, Math.cos(a)) * go)
      case 'back':
        return mix(-0.3 * e, 1.35, smooth(-0.1, -0.75, Math.cos(a)) * go)
      case 'side':
        return mix(-0.18 * e, 1.45, smooth(0.3, 0.85, Math.sin(a)) * go)
      case 'round':
        return mix(0.05, 1.35, smooth(0.15, 0.6, e))
      case 'three':
        return mix(0.12, 1.5, smooth(0.1, 0.62, 0.5 - 0.5 * Math.cos(3 * a)) * smooth(0.05, 0.4, e))
      case 'down':
        return -0.98 + 0.12 * Math.cos(a) * e
      case 'wavy':
        return -0.16 - 0.3 * e + 0.42 * e * Math.sin(4 * a + 0.7) + 0.16 * e * Math.sin(7 * a)
      default:
        return -0.05 - 0.16 * e * Math.abs(Math.cos(a)) + (o.crown === 'cone' ? -0.1 + 0.12 * Math.sin(3 * a + 1) * e : 0)
    }
  }
  const steps = 7
  const thick = soft ? 0.0032 : o.kind === 'straw' ? 0.003 : 0.0036
  const far = (a: number) => reach * (o.up === 'three' ? 0.9 + 0.14 * Math.cos(3 * a) : o.up === 'sides' ? 1 - 0.05 * Math.cos(2 * a) : 1)
  // each column: where the brim is at every step, on top and beneath
  const cols = Array.from({ length: N }, (_, k) => {
    const a = (k / N) * TAU
    const y0 = foot(Z + Math.cos(a) * D, 0)
    let [r, y] = [0, y0]
    const top: V3[] = [at(a, y, 1, 0)]
    const low: V3[] = [at(a, y - thick, 1, -0.006)]
    for (let q = 1; q <= steps; q++) {
      const t = lean(a, (q - 0.5) / steps)
      const l = far(a) / steps
      r += Math.cos(t) * l
      y += Math.sin(t) * l
      const t2 = lean(a, q / steps)
      top.push(at(a, y, 1, r))
      low.push(at(a, y - Math.cos(t2) * thick, 1, r + Math.sin(t2) * thick))
    }
    return { top, low }
  })
  // the crown, dented where it is held
  const dent = (_a: number, high: number, scale: number, p: V3): V3 => {
    if (o.crown !== 'pinch' && o.crown !== 'cow') return p
    const [x, y, z] = [p[0], p[1], p[2] - Z]
    const up = smooth(0.62, 1, high)
    const hold = up * smooth(0.02, 0.085, z) * 0.02 * smooth(0.008, 0.04, Math.abs(x)) * (o.crown === 'cow' ? 1.3 : 1)
    const crease = up * 0.024 * Math.exp(-((x / 0.028) ** 2)) * smooth(0.95, 0.6, scale)
    const rise = o.crown === 'cow' ? up * 0.02 * smooth(0, 0.09, Math.abs(z)) - 0.006 : -up * 0.012 * smooth(0.02, -0.09, z)
    return [x - Math.sign(x) * hold, y - crease + rise, z + Z]
  }
  const droop = (p: V3, high: number): V3 => (o.crown === 'cone' ? [p[0] + 0.05 * high ** 2.4, p[1] - 0.03 * high ** 3, p[2] - 0.07 * high ** 2] : p)
  const crownAt = (a: number, high: number, out: number, scale = on(c.line, high)): V3 => {
    const y0 = foot(Z + Math.cos(a) * D, 0)
    return droop(dent(a, high, scale, at(a, mix(y0, 0.06 + H, high), scale, out)), high)
  }
  const crown = c.line.map(([scale, high]) => round(N, (a) => crownAt(a, high, 0, scale)))
  const rows: Rows = []
  for (let q = 0; q <= steps; q++) rows.push(cols.map((k) => k.low[q]))
  for (let q = steps; q >= 1; q--) rows.push(cols.map((k) => k.top[q]))
  const first = rows.length
  rows.push(...crown)
  const sharp = [steps, steps + 1, first, ...c.line.flatMap((q, k) => (q[2] ? [first + k] : []))]
  const edged = o.split === 'edge'
  const h = new Hull()
  const cloth = !['straw', 'fur'].includes(o.kind)
  // (rows of thread round a sewn brim: one by its edge, one halfway)
  const lay: Laid = {
    round: true,
    sharp,
    tell: (r, _k, q) => {
      const brim = r <= first
      const e = r <= steps ? r / steps : r < first ? (2 * steps + 1 - r) / steps : 0
      const from = (1 - e) * reach
      return {
        uv: o.kind === 'straw' ? [q.u, brim ? e * reach : q.v] : [q.u, q.v],
        m: edged ? (brim ? smooth(0.6, 1.2, e) : 0) : o.split === 'stripes' ? (brim ? 0 : 0.5 + 0.5 * Math.sin((q.p[1] - 0.06) * 150)) : o.split === 'parts' ? (brim ? 1 : 0) : 0,
        seam: cloth && brim ? [from - 0.006, q.u, from - reach * 0.5, q.u] : !cloth ? undefined : [9, 0, 9, 0],
      }
    },
  }
  h.lay(rows, lay)
  // (a straw one is frayed a little at its edge)
  if (o.kind === 'straw' && o.up !== 'down')
    for (let k = 0; k < 9; k++) {
      const q = cols[(k * 11 + 3) % N].top
      const [a, b] = [q[steps - 1], q[steps]]
      const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
      const side: V3 = [d[2], 0.2 * ((k % 3) - 1), -d[0]]
      const tip = along3(along3(b, d, 0.003 + 0.003 * (k % 3)), side, 0.003 * ((k % 5) - 2))
      h.rope([mid3(a, b, 0.9), tip], 0.0009, 3)
    }
  const out = [put(s, h, o.kind)]
  out.push(...wrapped(s, o, (a, y, t) => crownAt(a, clamp((y - 0.06) / H), t), 0.063))
  return { pieces: out, cover: [under(s, press)] }
}

// ── caps ──
/** A soft or stiff dome round the skull: rows from its edge to its top. */
const domed = (N: number, foot: (z: number, x: number) => number, tall: number, form: (a: number, q: number, p: V3) => V3 = (_a, _q, p) => p, p = 2.5, rows = 7, s0 = 1): Rows =>
  dome(p, rows).map(([scale, high]) =>
    round(N, (a) => {
      const e = at(a, 0, s0)
      const y0 = foot(e[2], e[0])
      const b = at(a, mix(y0, tall, high), scale * s0)
      return form(a, high, b)
    }),
  )
/** Its edge turned in, so that no light shows under it. */
const hemmed = (g: Rows, foot = 0.004): Rows => [g[0].map(([x, y, z]): V3 => [x * 0.955, y + foot, (z - Z) * 0.955 + Z]), ...g]
/** A stiff peak in front of a cap: `long` out, bent down at its sides. */
function peak(h: Hull, foot: (z: number, x: number) => number, o: { long: number; half: number; bend: number; slope: number; thick?: number; m?: number; lift?: number }): Hull {
  const [K, R] = [15, 5]
  const t0 = o.thick ?? 0.0032
  const place = (k: number, r: number, low: number): V3 => {
    const q = (k / (K - 1)) * 2 - 1
    const a = q * o.half
    const root = at(a, 0, 1, -0.003)
    const e = r / R
    // (its outline from above: longest in the middle, round at its corners)
    const l = o.long * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 2.6))
    const x = root[0] * (1 + 0.03 * e)
    const z = root[2] + l * e
    const y = foot(root[2], root[0]) + (o.lift ?? 0.003) - o.slope * l * e - o.bend * (x / 0.08) ** 2 * (0.25 + 0.75 * e) - low
    return [x, y, z]
  }
  const row = (r: number, low: number) => Array.from({ length: K }, (_, k) => place(k, r, low))
  const rows: Rows = []
  for (let r = 0; r <= R; r++) rows.push(row(r, t0))
  for (let r = R; r >= 0; r--) rows.push(row(r, 0))
  return h.lay(rows, {
    sharp: [R, R + 1],
    tell: (r, _k, q) => {
      const e = r <= R ? r / R : (2 * R + 1 - r) / R
      return { m: o.m ?? 0, uv: [q.p[0], q.p[2]], seam: [(1 - e) * o.long - 0.006, q.p[0], (1 - e) * o.long - 0.018, q.p[0]] }
    },
  })
}
/** Six panels and their seams, meeting at a button. */
const panels =
  (n: number, N: number) =>
  (k: number): number => {
    const w = N / n
    const q = (((k + w / 2) % w) + w) % w
    return Math.min(q, w - q) / w
  }
function badge(s: Self, p: V3, n: V3, r = 0.012): Baked {
  const h = new Hull()
  h.knob(
    p,
    n,
    [
      [-0.002, r],
      [0.002, r],
      [0.0032, r * 0.86],
      [0.002, r * 0.74],
      [0.0024, r * 0.4],
      [0.0044, r * 0.28],
    ],
    12,
  )
  return metal(s, h)
}
function ears(s: Self, o: HatWish, on: (x: number) => [V3, V3], kind: Kind): Baked[] {
  if (o.ears === 'none') return []
  const h = new Hull()
  for (const q of [1, -1]) {
    const [p, n] = on(q)
    const side: V3 = norm([q * 0.9, 0.35, 0])
    const f: V3 = [0, 0.1, 1]
    const big = { cat: [0.026, 0.036, 0.009], bear: [0.024, 0.024, 0.012], bunny: [0.018, 0.075, 0.009] }[o.ears] as V3
    const up = norm(along3(n, side, o.ears === 'bunny' ? 0.02 : 0.25))
    const c = along3(p, up, big[1] * (o.ears === 'bear' ? 0.55 : 0.75))
    const lumps = o.ears === 'cat' ? (_a: number, b: number) => (b > 0 ? -0.3 * Math.sin(b * 2) : 0.25 * Math.sin(-b)) : undefined
    const scale = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k]
    const x = norm([up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]])
    h.ball(c, scale(x, big[0]), scale(up, big[1]), scale(norm(f), big[2]), { sides: 12, rings: 8, lumps })
    h.mark(1, () =>
      h.ball(along3(along3(c, f, big[2] * 0.55), up, -big[1] * 0.08), scale(x, big[0] * 0.62), scale(up, big[1] * 0.68), scale(norm(f), big[2] * 0.62), { sides: 10, rings: 6, lumps, m: 1 }),
    )
  }
  return [put(s, h, kind)]
}
const pom = (s: Self, c: V3, r: number, color = TWO): Baked =>
  put(
    s,
    new Hull().ball(c, [r, 0, 0], [0, r, 0], [0, 0, r], { sides: 14, rings: 9, lumps: (a, b) => 0.16 * lumps(Math.sin(a) * Math.cos(b) * 5, Math.sin(b) * 5, Math.cos(a) * Math.cos(b) * 5, 3) }),
    'fur',
    { colors: [color] },
  )
/** A tassel on its cord. */
const tassel = (h: Hull, top: V3, to: V3, long = 0.03): Hull => {
  h.rope([top, mid3(top, along3(to, [0, 0.006, 0], 1), 0.55), to], 0.0016, 4)
  h.ball(to, [0.005, 0, 0], [0, 0.005, 0], [0, 0, 0.005], { sides: 7, rings: 4 })
  const row = (y: number, r: number) => round(12, (a, k) => [to[0] + Math.sin(a) * r * (k % 2 ? 1 : 0.8), to[1] - y, to[2] + Math.cos(a) * r * (k % 2 ? 1 : 0.8)])
  return h.lay([row(long, 0.0075), row(long * 0.5, 0.0062), row(0.003, 0.004)], { round: true })
}

function cap(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 36
  const tall = mix(0.15, 0.162, o.tall)
  // (its front stands up straighter than its back)
  const form = (a: number, q: number, [x, y, z]: V3): V3 => {
    const f = smooth(0.2, 0.9, Math.cos(a)) * Math.sin(Math.PI * q ** 0.8) * 0.011
    const seam = 0.0016 * (1 - smooth(0, 0.18, panels(6, N)((a / TAU) * N))) * (1 - q)
    return [x * (1 - seam * 8), y + f * 0.35, z + f - seam]
  }
  const g = hemmed(domed(N, foot, tall, form, 2.45, 8))
  const pan = panels(6, N)
  const h = new Hull()
  h.lay(g, {
    round: true,
    sharp: [1],
    tell: (r, k, q) => {
      const a = (k / N) * TAU
      const d = pan(k) * (TAU / 6) * Math.hypot(q.p[0], q.p[2] - Z)
      const front = Math.cos(a) - 0.5
      const m = o.split === 'front' ? clamp(0.5 + front * 6) : o.split === 'parts' ? clamp(0.5 + 8 * Math.sin((k / N) * TAU * 3 + Math.PI / 2)) : 0
      // (the front panels are sewn to the rest along their own seams, and a sweatband all round)
      return { m, seam: r > 1 ? [d - 0.0025, q.v, q.p[1] - foot(q.p[2], q.p[0]) - 0.008, q.u] : undefined, uv: [q.u, q.v] }
    },
  })
  h.soften()
  peak(h, foot, { long: mix(0.05, 0.078, o.wide), half: 0.93, bend: 0.024, slope: 0.16, m: o.split === 'none' ? 0 : 1, thick: 0.0034 })
  const top = g[g.length - 1][0]
  h.mark(o.split === 'none' ? 0 : 1, () =>
    h.knob(
      [top[0], top[1] - 0.001, top[2]],
      [0, 1, 0],
      [
        [0, 0.0072],
        [0.0028, 0.0066],
        [0.0044, 0.0035],
      ],
      8,
    ),
  )
  const pieces = [put(s, h, o.kind)]
  // (breathing holes, each with its thread)
  const e = new Hull()
  for (let k = 0; k < 6; k++) {
    const i = Math.round(((k + 0.5) / 6) * N) % N
    const p = g[6][i]
    const n = norm([p[0], p[1] - 0.05, p[2] - Z])
    e.knob(
      along3(p, n, -0.0006),
      n,
      [
        [0, 0.0034],
        [0.0012, 0.003],
        [0.0002, 0.0014],
      ],
      7,
    )
  }
  pieces.push(put(s, e, 'cloth', { colors: [o.split === 'none' ? THREE : TWO] }))
  if (o.badge) pieces.push(badge(s, [0, 0.102, g[4][0][2] - 0.001], [0, 0.25, 1], 0.014))
  pieces.push(...ears(s, o, (x) => [[x * 0.056, tall - 0.026, 0.0], norm([x * 0.6, 0.8, 0])], o.kind))
  return { pieces, cover: [under(s, press)] }
}
/** A flat cap: a soft crown pulled forward over a short peak. (With eight panels and a button: a paper boy's.) */
function flatCap(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 32
  const boy = o.tall > 0.5
  const puff = mix(0.012, 0.03, o.wide)
  const line: [number, number, number][] = [
    [1, 0, 0],
    [1, 0.012, 0.002],
    [1.0, 0.024, puff * 0.8],
    [1.0, 0.04, puff],
    [0.93, 0.06, puff * 0.6],
    [0.75, 0.074, 0],
    [0.4, 0.081, 0],
    [0, 0.083, 0],
  ]
  const up = boy ? 1.15 : 1
  const rows = line.map(([scale, y, out]) =>
    round(N, (a) => {
      const b = at(a, 0, scale, out)
      const f = smooth(-0.3, 0.95, Math.cos(a))
      // (in front it runs out over the peak and lies low on it)
      const ahead = f * smooth(0.012, 0.045, y) * scale * (boy ? 0.018 : 0.03)
      const low = f * smooth(0.02, 0.07, y) * scale ** 1.5 * (boy ? 0.012 : 0.026)
      const crease = boy ? 0.0022 * Math.cos(a * 8) * smooth(0.01, 0.04, y) * scale : 0
      return [b[0] * (1 + crease * 4), foot(Z + Math.cos(a) * D * scale, 0) + y * up * 1.12 - low + crease, b[2] + ahead] as V3
    }),
  )
  const h = new Hull()
  const pan = panels(boy ? 8 : 3, N)
  h.lay(hemmed(rows), {
    round: true,
    sharp: [1],
    tell: (r, k, q) => ({
      uv: r < 5 ? [q.u, q.v] : [q.p[0], q.p[2] + 0.2],
      m: o.split === 'parts' ? clamp(0.5 + 8 * Math.sin((k / N) * TAU * (boy ? 4 : 1))) : 0,
      seam: r > 3 && boy ? [pan(k) * (TAU / 8) * Math.hypot(q.p[0], q.p[2] - Z) - 0.0022, q.v, 9, 0] : [q.p[1] - foot(q.p[2], 0) - 0.009, q.u, 9, 0],
    }),
  })
  h.soften()
  peak(h, foot, { long: 0.05, half: 0.86, bend: 0.02, slope: 0.22, lift: 0.002, m: o.split === 'front' ? 1 : 0 })
  const top = rows[rows.length - 1][0]
  if (boy)
    h.knob(
      top,
      [0, 1, 0],
      [
        [-0.001, 0.009],
        [0.004, 0.0085],
        [0.006, 0.005],
      ],
    )
  return { pieces: [put(s, h, o.kind)], cover: [under(s, press)] }
}
function beret(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 32
  const big = mix(0.02, 0.046, o.wide)
  const line: [number, number, number][] = [
    [0.985, 0, 0],
    [1, 0.004, 0.001],
    [0.995, 0.017, 0.001],
    [1, 0.022, big * 0.75],
    [1, 0.034, big],
    [0.98, 0.046, big * 0.85],
    [0.78, 0.056, big * 0.4],
    [0.42, 0.061, 0],
    [0, 0.061, 0],
  ]
  const rows = line.map(([scale, y, out], r) =>
    round(N, (a) => {
      const b = at(a, 0, scale, out, W, D - 0.002, Z - 0.004)
      const slide = smooth(0.015, 0.04, y)
      const y0 = foot(b[2], b[0]) + y * mix(1, 1.25, o.tall)
      const w = r > 2 ? 0.0024 * Math.sin(a * 5 + 1) * (scale > 0.3 ? 1 : 0) : 0
      return [b[0] - 0.013 * slide, y0 + w + slide * 0.12 * b[0], b[2] - 0.006 * slide] as V3
    }),
  )
  const h = new Hull()
  h.lay(rows, { round: true, sharp: [1, 2, 3], tell: (r) => ({ m: r <= 3 && o.split !== 'none' ? 1 : 0 }) })
  const top = rows[8][0]
  if (o.tip === 'none' || o.tip === 'tail') h.rope([along3(top, [0, 1, 0], -0.002), along3(top, [0.1, 1, 0], 0.007), along3(top, [0.5, 1, 0], 0.013)], 0.0028, 6)
  const pieces = [put(s, h, o.kind)]
  if (o.tip === 'pom') pieces.push(pom(s, along3(top, [0, 1, 0], 0.012), 0.017))
  if (o.tip === 'tassel') pieces.push(put(s, tassel(new Hull(), top, [top[0] - 0.1, top[1] - 0.03, top[2] + 0.01]), 'cloth', { colors: [TWO] }))
  if (o.badge) pieces.push(badge(s, [-0.03, foot(0.09, -0.03) + 0.011, 0.0885], [-0.25, 0.05, 1], 0.01))
  return { pieces, cover: [under(s, press)] }
}
/** With a stiff band, a wide flat top and a shiny peak: whoever brings the post, sails, or drives a train. */
function peaked(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 34
  const flare = mix(0.008, 0.032, o.wide)
  const H = mix(0.07, 0.09, o.tall)
  const row = (scale: number, y: number, out: number, front = 0) =>
    round(N, (a) => {
      const b = at(a, 0, scale, out)
      return [b[0], foot(b[2], 0) + y + front * (0.5 + 0.5 * Math.cos(a)), b[2] - 0.005 * smooth(0.03, 0.08, y)] as V3
    })
  const band = 0.034
  const h = new Hull()
  h.lay([row(0.96, 0.004, 0), row(1, 0, 0), row(1, band, 0.0005), row(0.985, band + 0.001, 0)], { round: true, sharp: [1, 2], tell: () => ({ m: o.split === 'none' ? 0 : 1 }) })
  h.lay(
    [
      row(0.98, band - 0.001, 0),
      row(1, band + 0.012, flare * 0.55, 0.002),
      row(1, H - 0.01, flare, 0.012),
      row(0.99, H - 0.002, flare, 0.014),
      row(0.93, H, flare * 0.8, 0.014),
      row(0.5, H, 0, 0.007),
      row(0, H, 0, 0.007),
    ],
    {
      round: true,
      sharp: [3],
      thread: [0.05],
    },
  )
  const p = peak(new Hull(), foot, { long: 0.05, half: 0.9, bend: 0.017, slope: 0.42, thick: 0.003 })
  const g = new Hull()
  // (a cord over the peak, a button at each end)
  const line = Array.from({ length: 11 }, (_, k) => {
    const a = mix(-0.95, 0.95, k / 10)
    const b = at(a, 0, 1, 0.003)
    return [b[0], foot(b[2], 0) + 0.009, b[2]] as V3
  })
  g.rope(line, 0.0024, 5)
  for (const q of [line[0], line[10]])
    g.knob(q, norm([q[0], 0, q[2] + 0.02]), [
      [0, 0.0055],
      [0.003, 0.005],
      [0.0045, 0.0025],
    ])
  const pieces = [put(s, h, o.kind), put(s, p, 'leather', { colors: [TWO] }), metal(s, g)]
  if (o.badge) pieces.push(badge(s, [0, foot(0.1, 0) + band + 0.006, 0.1025], [0, 0.1, 1], 0.0125))
  return { pieces, cover: [under(s, press)] }
}

// ── knitted ──
function knit(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 48
  const tail = o.tip === 'tail'
  const tall = mix(0.142, 0.172, o.tall)
  const rib = (k: number, by = 0.0013) => 1 + (k % 2 ? by : -by) * 10
  const g = domed(N, foot, tall, (_a, q, [x, y, z]) => [x, y, z - 0.03 * smooth(0.5, 1, q) * o.tall], tail ? 1.9 : 2.5, 8, 1.005)
  g.forEach((row, r) => row.forEach((p, k) => r < 8 && ((p[0] *= rib(k, 0.0007)), (p[2] = Z + (p[2] - Z) * rib(k, 0.0007)))))
  const stripes = (y: number) => (o.split === 'stripes' ? 0.5 + 0.5 * Math.sin((y - 0.05) * 130) : o.split === 'parts' ? clamp(0.5 + (y - 0.105) * 90) : 0)
  const h = new Hull()
  h.lay(hemmed(g, 0.006), { round: true, sharp: [1], tell: (_r, _k, q) => ({ m: stripes(q.p[1]) }) })
  // its edge: folded up, or only ribbed
  const wide = o.fold ? mix(0.034, 0.05, o.wide) : 0.016
  const fat = o.fold ? 0.0068 : 0.0024
  const cuff = (y: number, out: number) =>
    round(N, (a, k) => {
      const b = at(a, 0, 1.0 - 0.5 * (y / 0.3) ** 2, out + (k % 2 ? 0.0011 : -0.0011))
      return [b[0], foot(b[2], 0) + y, b[2]] as V3
    })
  h.lay([cuff(0.004, -0.004), cuff(-0.002, fat * 0.5), cuff(0.002, fat), cuff(wide * 0.5, fat + 0.001), cuff(wide - 0.003, fat), cuff(wide, fat * 0.4), cuff(wide - 0.004, -0.004)], {
    round: true,
    tell: () => ({ m: o.split === 'none' ? 0 : 1 }),
  })
  const pieces: Baked[] = []
  const top = g[8][0]
  if (tail) {
    // a long cap that falls to one side, thinner and thinner to its end
    const from = g[5]
    const path = (t: number): V3 => {
      const a = t * 1.9
      return [0.02 * t + 0.062 * Math.sin(a) ** 1.4 * smooth(0, 0.6, t) + 0.035 * t, tall - 0.02 + 0.055 * Math.sin(a * 1.25) - 0.075 * t * t, -0.03 - 0.055 * t]
    }
    const c0 = from.reduce((q, p) => [q[0] + p[0] / N, q[1] + p[1] / N, q[2] + p[2] / N] as V3, [0, 0, 0] as V3)
    const rows: Rows = [from]
    const n = 8
    for (let r = 1; r <= n; r++) {
      const t = r / n
      const c = path(t)
      const d = norm([path(t + 0.02)[0] - path(t - 0.02)[0], path(t + 0.02)[1] - path(t - 0.02)[1], path(t + 0.02)[2] - path(t - 0.02)[2]])
      const w = mix(0.62, 0.05, t ** 0.75)
      rows.push(
        from.map((p) => {
          const q: V3 = [(p[0] - c0[0]) * w, 0, (p[2] - c0[2]) * w]
          // (laid across the way it goes)
          const k = (q[0] * d[0] + q[2] * d[2]) / (1 + Math.max(0.15, d[1]))
          return [c[0] + q[0] - d[0] * k, c[1] - k, c[2] + q[2] - d[2] * k] as V3
        }),
      )
    }
    h.lay(rows, { round: true, tell: (_r, _k, q) => ({ m: stripes(q.p[1] + q.p[0] * 0.5) }), uv0: [0, 0.1] })
    pieces.push(pom(s, path(1.03), 0.019))
  }
  if (o.flaps) {
    const f = new Hull()
    for (const q of [1, -1]) {
      const flap = (out: number) =>
        Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 7 }, (_q, k) => {
            const t = r / 5
            const half = 0.034 * Math.sqrt(Math.max(0, 1 - t ** 3)) + 0.004 * (1 - t)
            const z = -0.012 + ((k / 6) * 2 - 1) * half
            const y = mix(foot(z, 0) + 0.012, -0.062, t)
            return [q * (0.0915 - 0.012 * smooth(0, -0.07, y) - 1.1 * z * z + out), y, z] as V3
          }),
        )
      const [a, b] = [flap(0.004), flap(-0.002)]
      f.lay(a, { flip: q > 0, tell: () => ({ m: 0 }) })
      f.lay(b, { flip: q < 0 })
      f.lay([b.map((r) => r[0]), a.map((r) => r[0])], { flip: q > 0 })
      f.lay([b.map((r) => r[6]), a.map((r) => r[6])], { flip: q < 0 })
      f.lay([a[5], b[5]], { flip: q > 0 })
      f.mark(1, () => {
        f.rope(
          [
            [q * 0.083, -0.058, -0.012],
            [q * 0.082, -0.09, -0.004],
            [q * 0.074, -0.125, 0.008],
          ],
          0.0036,
          6,
        )
        f.ball([q * 0.073, -0.133, 0.009], [0.007, 0, 0], [0, 0.01, 0], [0, 0, 0.007], { sides: 8, rings: 5 })
      })
    }
    pieces.push(put(s, f, o.kind))
  }
  if (o.tip === 'pom') pieces.push(pom(s, along3(top, [0, 1, -0.1], 0.016), 0.025))
  if (o.tip === 'tassel')
    pieces.push(put(s, tassel(tassel(new Hull(), top, [top[0] + 0.05, top[1] - 0.012, top[2] + 0.02]), top, [top[0] - 0.045, top[1] - 0.012, top[2] - 0.02]), 'cloth', { colors: [TWO] }))
  pieces.push(...ears(s, o, (x) => [[x * 0.062, tall - 0.03, -0.012], norm([x * 0.75, 0.75, 0])], o.kind))
  return { pieces: [put(s, h, o.kind), ...pieces], cover: [under(s, press)] }
}
/** Fur outside, flaps tied up or let down over the ears. */
function ushanka(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  // (its crown sits where it does with the flaps up)
  const foot = edgeOf({ ...press, y: 0.046 })
  const N = 34
  const g = domed(N, foot, mix(0.158, 0.178, o.tall), (_a, _q, p) => p, 2.9, 7, 1.02)
  const h = new Hull()
  h.lay(hemmed(g), { round: true, sharp: [1], tell: (r, k, q) => ({ seam: r > 1 ? [panels(4, N)(k) * (TAU / 4) * Math.hypot(q.p[0], q.p[2] - Z) - 0.002, q.v, 9, 0] : undefined }) })
  const f = new Hull()
  const fuzz = (a: number, b: number) => 0.0022 * lumps(a * 9, b * 60, a * 4, 5)
  // round the back and sides, higher in front: one thick roll of fur
  const roll = (q: number) =>
    round(N, (a) => {
      const front = smooth(0.3, 0.85, Math.cos(a))
      const tall = mix(o.flaps ? 0.022 : 0.046, 0.058, front)
      const c = Math.cos(q)
      const e = Math.sin(q)
      const b = at(a, 0, 1.02, 0.0085 + 0.0125 * c + fuzz(a, q))
      return [b[0], foot(b[2], 0) + tall / 2 - 0.004 + (tall / 2) * e + fuzz(q, a), b[2]] as V3
    })
  // (its upper edge goes in to the crown)
  const top = roll(2.3).map((p): V3 => [p[0] * 0.9, p[1] - 0.004, Z + (p[2] - Z) * 0.9])
  f.lay([...[-2.3, -1.57, -0.9, -0.3, 0.3, 0.9, 1.57, 2.3].map(roll), top], { round: true })
  if (o.flaps)
    for (const q of [1, -1]) {
      const rows = Array.from({ length: 7 }, (_, r) =>
        Array.from({ length: 11 }, (_q, k) => {
          const t = r / 6
          const e = (k / 10) * TAU
          const w = 0.036 * Math.sqrt(Math.max(0.0004, 1 - t ** 4))
          const thick = 0.0105 * Math.sqrt(Math.max(0.0004, 1 - t ** 5))
          const y = mix(0.045, -0.068, t)
          return [q * (0.099 - 0.016 * smooth(0.02, -0.07, y)) + Math.cos(e) * thick + fuzz(y * 20, e), y, -0.014 + Math.sin(e) * w * (q > 0 ? -1 : -1)] as V3
        }),
      )
      f.lay(rows, { flip: false })
    }
  return { pieces: [put(s, h, o.kind), put(s, f, 'fur', { colors: [TWO] })], cover: [under(s, { ...press, y: 0.046 })] }
}

// ── cloth wound and tied ──
function kerchief(s: Self, o: HatWish): Hat {
  if (o.tie !== 'chin') {
    // over the hair from the brow, tied behind or on top
    const press = pressOf(o)!
    const foot = edgeOf(press)
    const N = 52
    const nape = o.tie === 'nape'
    // (drawn to its knot: folds run out from there over the back and the sides, and the edge over the brow is folded over
    // twice; without them a smooth round cap is a helmet)
    const knot: V3 = nape ? [0, foot(-0.12, 0) + 0.004, Z - D] : [0, foot(0.1, 0) + 0.014, Z + D]
    const g = domed(
      N,
      foot,
      0.129,
      (_a, q, [x, y, z]) => {
        const far = Math.hypot(x, y - knot[1], z - knot[2])
        const turn = Math.atan2(x, Math.max(0.004, y - knot[1] + 0.012))
        const drawn = 0.0095 * Math.sin(turn * 9 + 0.8 * Math.sin(turn * 3)) * smooth(0.25, 0.06, far) * smooth(0.004, 0.03, far)
        const down = y - foot(z, x)
        const brow = 0.0042 * Math.sin((down / 0.023) * Math.PI * 2 + x * 9) * smooth(0.06, 0.03, down) * smooth(0.08, 0.14, far)
        const full = nape ? 0.008 * Math.exp(-(((down - 0.045) / 0.03) ** 2)) * smooth(-0.03, -0.09, z) : 0
        const l = Math.hypot(x, z - Z) || 1
        const out = (drawn + brow + full) * smooth(1, 0.8, q)
        return [x + (x / l) * out, y, z + ((z - Z) / l) * out - 0.004 * q]
      },
      2.2,
      13,
      0.995,
    )
    const h = new Hull()
    h.lay(hemmed(g), {
      round: true,
      sharp: [1],
      tell: (_r, _k, q) => {
        // (its print runs out from the top of the head)
        const far = Math.hypot(q.p[0], q.p[2] - Z)
        const m = (far + 0.62 * (0.137 - q.p[1])) / Math.max(far, 0.004)
        return { uv: [q.p[0] * m, (q.p[2] - Z) * m], seam: [q.v - 0.012, q.u, 9, 0], m: o.split === 'edge' ? clamp(0.5 + (0.02 - q.v) * 120) : 0 }
      },
    })
    // its edge, sewn over (thin: a thick roll is a brim)
    const roll = round(28, (a) => {
      const b = at(a, 0, 0.99, 0.0012)
      return [b[0], foot(b[2], 0) + 0.004, b[2]] as V3
    })
    h.rope(roll, 0.0034, 5, true)
    if (nape) {
      const k: V3 = [0, foot(-0.12, 0) + 0.004, Z - D - 0.008]
      h.ball(k, [0.0185, 0, 0], [0, 0.014, 0], [0, 0, 0.0135], { sides: 12, rings: 7, lumps: (a, b) => 0.13 * Math.sin(a * 3 + b * 4) })
      for (const q of [1, -1]) {
        const p = (t: number): V3 => [q * (0.006 + 0.044 * t), k[1] - 0.085 * t, k[2] - 0.004 - 0.012 * Math.sin(t * 2.4)]
        h.ribbon(
          [p(0), p(0.3), p(0.65), p(1)],
          () => norm([1, q * 0.4, 0]),
          (t) => mix(0.007, 0.02, t) * (t > 0.95 ? 0.55 : 1),
          { mid: 0.25 },
        )
      }
      // (the corner of the cloth under the knot)
      const back = (t: number, x: number): V3 => [x * mix(0.05, 0.004, t), k[1] + 0.01 - 0.07 * t, k[2] + 0.012 - 0.006 * Math.sin(t * 3) + 1.6 * (x * mix(0.05, 0.004, t)) ** 2]
      h.lay(
        [0, 0.35, 0.7, 1].map((t) => [-1, -0.5, 0, 0.5, 1].map((x) => back(t, x))),
        { flip: false },
      )
    } else {
      // two ears of cloth standing up over the brow
      const k: V3 = [0, foot(0.1, 0) + 0.014, Z + D + 0.004]
      h.ball(k, [0.017, 0, 0], [0, 0.013, 0], [0, 0, 0.011], { sides: 9, rings: 6 })
      for (const q of [1, -1])
        h.ball(along3(k, [q * 0.026, 0.017, -0.002], 1), [q * 0.022, 0.014, 0], [-q * 0.008, 0.013, 0], [0, 0, 0.0075], {
          sides: 9,
          rings: 6,
          lumps: (a) => (Math.sin(a) < 0 ? -0.4 * Math.sin(a) ** 2 : 0),
        })
    }
    return { pieces: [put(s, h, o.kind)], cover: [under(s, press)] }
  }
  // tied under the chin: from the hairline round the back of the head, a corner of it on the neck
  const K = 31
  const c: V3 = [0, 0.02, -0.02]
  const most = 2.62
  /** (behind the neck its two sides meet) */
  const round2 = (b: number, q: number) => b * mix(1, Math.PI / most, smooth(0.25, 0.7, q))
  const edge = (b: number) => mix(1.12, 1.42, smooth(0.6, 1.9, Math.abs(b)))
  const shape = (b: number, q: number): V3 => {
    // (`b` round the face from its top, `q` from the face's edge to the back)
    const e = mix(edge(b), Math.PI - 0.0001, q)
    const [x, y, z] = [Math.sin(e) * Math.sin(b), Math.sin(e) * Math.cos(b), Math.cos(e)]
    const [rx, ry, rz] = [0.0955, y > 0 ? 0.117 : 0.112, z > 0 ? 0.1 : 0.113]
    const r = 1 / Math.hypot(x / rx, y / ry, z / rz)
    const fold = 0.0022 * Math.sin(b * 6 + q * 9) * smooth(0.15, 0.5, q) + 0.0024 * Math.sin(q * 22) * smooth(1.5, 2.4, Math.abs(b))
    return [c[0] + x * (r + fold), c[1] + y * (r + fold) - 0.012 * smooth(1.9, 2.6, Math.abs(b)) * (1 - q), c[2] + z * (r + fold)]
  }
  const rows: Rows = [-0.04, 0, 0.1, 0.24, 0.4, 0.56, 0.72, 0.88, 1].map((q) =>
    Array.from({ length: K }, (_, k) => {
      const b = ((k / (K - 1)) * 2 - 1) * most
      const p = shape(round2(b, q), Math.max(0, q))
      return q < 0 ? ([p[0] * 0.93, c[1] + (p[1] - c[1]) * 0.93, p[2] - 0.002] as V3) : p
    }),
  )
  /** its print runs out from the back of the head */
  const out = (p: V3): [number, number] => {
    const far = Math.hypot(p[0], p[1] - c[1]) || 1
    const m = (Math.atan2(far, c[2] - p[2]) * 0.112) / far
    return [p[0] * m, (p[1] - c[1]) * m]
  }
  const h = new Hull()
  h.lay(rows, { sharp: [1], tell: (_r, _k, q) => ({ uv: out(q.p), seam: [q.v - 0.02, q.u, 9, 0], m: o.split === 'edge' ? clamp(0.5 + (0.032 - q.v) * 100) : 0 }) })
  // the corner behind
  const back = (t: number, x: number): V3 => {
    const half = mix(0.088, 0.006, t ** 0.9)
    const X = x * half
    return [X, mix(-0.02, -0.135, t), Z - 0.112 - 0.012 * Math.sin(t * 2.6) + 5.2 * X * X + 0.0022 * Math.sin(x * 6)]
  }
  const T = [0, 0.2, 0.4, 0.6, 0.8, 1]
  const X = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]
  h.lay(
    T.map((t) => X.map((x) => back(t, x))),
    { tell: (_r, _k, q) => ({ uv: [q.p[0] * 1.2, q.p[1] - 0.12], m: o.split === 'edge' ? clamp(0.5 + (Math.abs(q.p[0]) / 0.088 - 1 + (-0.02 - q.p[1]) / 0.115 + 0.2) * 5) : 0 }) },
  )
  h.lay(
    T.map((t) => X.map((x) => along3(back(t, x), [0, 0, 1], 0.002))),
    { flip: true },
  )
  // the knot and its two ends
  const k: V3 = [0, -0.112, 0.058]
  h.ball(k, [0.013, 0, 0], [0, 0.0105, 0], [0, 0, 0.01], { sides: 9, rings: 6 })
  for (const q of [1, -1]) {
    const from = shape(q * most, 0.02)
    h.ribbon(
      [from, mid3(from, k, 0.5), k],
      () => norm([0, 0.75, 0.65]),
      () => 0.012,
      { mid: 0.3 },
    )
    const p = (t: number): V3 => [q * (0.006 + 0.038 * t), k[1] - 0.052 * t, k[2] + 0.006 + 0.02 * t]
    h.ribbon(
      [p(0), p(0.4), p(0.75), p(1)],
      () => norm([1, q * 0.55, 0]),
      (t) => mix(0.006, 0.017, t) * (t > 0.95 ? 0.4 : 1),
      { mid: 0.3 },
    )
  }
  return {
    pieces: [put(s, h, o.kind)],
    cover: [
      (px, py, pz) => {
        const [x, y, z] = toHead(s.body, [px, py, pz])
        const b = Math.atan2(x, y - c[1])
        const e = Math.atan2(Math.hypot(x, y - c[1]), z - c[2])
        return Math.max((edge(b) + 0.06 - e) * 0.1, (Math.abs(b) - most + 0.15) * 0.08, -0.075 - y) * s.body.b.head
      },
    ],
  }
}
function turban(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 38
  const fat = mix(0.012, 0.034, o.wide)
  const tall = mix(0.152, 0.182, o.tall)
  const R = 23
  const rows: Rows = Array.from({ length: R + 1 }, (_, r) =>
    round(N, (a) => {
      const t = r / R
      const q = t * Math.PI * 0.5
      const scale = Math.cos(q) ** 0.72
      const b = at(a, 0, scale, 0)
      const y0 = foot(Z + Math.cos(a) * D * scale, 0)
      // each turn of the cloth lies slantwise over the last, down to one side of the brow and up at the nape
      const slant = Math.sin(a) * 1.15 + 0.25 * Math.sin(2 * a)
      const turns = t * 5 + slant * smooth(1, 0.55, t)
      const w = turns - Math.floor(turns)
      const roll = Math.sin(Math.PI * Math.min(1, w * 0.62 + 0.12)) * smooth(1, 0.8, w)
      const out = Math.sin(Math.PI * clamp(t * 1.15 + 0.04)) ** 0.7 * fat + 0.0085 * (roll - 0.6) * smooth(1, 0.86, t)
      const n = norm([Math.sin(a) * Math.cos(q), Math.sin(q) * 0.7, Math.cos(a) * Math.cos(q)])
      return along3([b[0], mix(y0, tall, Math.sin(q) ** 1.1), b[2]], n, out)
    }),
  )
  const h = new Hull()
  h.lay(hemmed(rows), { round: true, tell: (r, _k, q) => ({ uv: [q.u, q.v], m: o.split === 'stripes' ? clamp(0.5 + 5 * Math.sin(r * 1.7)) : 0 }) })
  const pieces = [put(s, h, o.kind)]
  // (its cap shows at the very top)
  if (o.badge) {
    const g = new Hull()
    const p: V3 = [0, foot(0.1, 0) + 0.036, Z + D + fat + 0.001]
    g.knob(
      p,
      [0, 0.15, 1],
      [
        [-0.004, 0.013],
        [0.003, 0.0125],
        [0.007, 0.007],
      ],
      10,
    )
    pieces.push(metal(s, g))
    if (o.wrap === 'feather') {
      const f = new Hull()
      const pts = Array.from({ length: 8 }, (_, k): V3 => along3(p, [0.006 * Math.sin(k * 0.5), 0.0125 * k, 0.004 + 0.0009 * k * k], 1))
      f.ribbon(
        pts,
        () => [1, 0, 0],
        (t) => 0.011 * Math.sin(Math.PI * clamp(t * 0.85 + 0.12)) ** 0.7,
        { mid: 0.15 },
      )
      pieces.push(put(s, f, 'cloth', { colors: [TWO], name: 'feather' }))
    }
  }
  return { pieces, cover: [under(s, press)] }
}
function kippah(s: Self, o: HatWish): Hat {
  // a shallow cap on the back of the top of the head
  const big = mix(0.62, 0.86, o.wide)
  const axis = norm([0, 0.86, -0.5])
  const X: V3 = [1, 0, 0]
  const Y: V3 = [0, -axis[2], axis[1]]
  const c: V3 = [0, 0.032, -0.014]
  const N = 28
  const place = (a: number, e: number, out: number): V3 => {
    const d = [0, 1, 2].map((q) => axis[q] * Math.cos(e) + (X[q] * Math.sin(a) + Y[q] * Math.cos(a)) * Math.sin(e)) as V3
    let r = 0.09
    for (let k = 0; k < 12; k++) r -= skull(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r) - out
    return along3(c, d, r)
  }
  const R = 7
  const rows: Rows = [round(N, (a) => place(a, big, 0.007)), ...Array.from({ length: R + 1 }, (_, r) => round(N, (a) => place(a, Math.max(0.0001, big * (1 - r / R)), 0.019 + 0.003 * (r / R))))]
  const h = new Hull()
  // (rows run the other way round about this axis)
  const probe = rows[3][0]
  const flip = (() => {
    const [p, q, t] = [rows[3][0], rows[3][1], rows[4][0]]
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
    const v = [t[0] - p[0], t[1] - p[1], t[2] - p[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    return n[0] * (probe[0] - c[0]) + n[1] * (probe[1] - c[1]) + n[2] * (probe[2] - c[2]) < 0
  })()
  h.lay(rows, {
    round: true,
    sharp: [1],
    flip,
    tell: (r, k, q) => ({
      m:
        o.split === 'none'
          ? 0
          : o.split === 'parts'
            ? clamp(0.5 + 8 * Math.sin((k / N) * TAU * 2))
            : r <= 1
              ? 1
              : r === 2
                ? o.split === 'edge' || o.split === 'stripes'
                  ? 0.75
                  : 0
                : o.split === 'stripes' && r % 2 === 1
                  ? 0.8
                  : 0.1,
      seam: [panels(4, N)(k) * (TAU / 4) * big * 0.09 * (1 - Math.max(0, r - 1) / R) - 0.002, q.v, q.v - 0.02, q.u],
    }),
  })
  return {
    pieces: [put(s, h, o.kind)],
    cover: [
      (px, py, pz) => {
        const [x, y, z] = toHead(s.body, [px, py, pz])
        const d = norm([x - c[0], y - c[1], z - c[2]])
        const e = Math.acos(clamp(d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2], -1, 1))
        // (only what would come up through it)
        return Math.max((e - big + 0.015) * 0.09, 0.009 - skull(x, y, z)) * s.body.b.head
      },
    ],
  }
}
/** A bonnet: a stiff brim round the face, a soft crown behind, a ribbon under the chin. */
function bonnet(s: Self, o: HatWish): Hat {
  const K = 29
  const c: V3 = [0, 0.02, -0.02]
  const most = 2.05
  const e0 = 1.22
  const shape = (b: number, e: number, out = 0): V3 => {
    const [x, y, z] = [Math.sin(e) * Math.sin(b), Math.sin(e) * Math.cos(b), Math.cos(e)]
    const r = 1 / Math.hypot(x / 0.097, y / (y > 0 ? 0.118 : 0.1), z / 0.115) + out
    return [c[0] + x * r, c[1] + y * r, c[2] + z * r]
  }
  const col = (f: (b: number, k: number) => V3) => Array.from({ length: K }, (_, k) => f(((k / (K - 1)) * 2 - 1) * most, k))
  // the brim: out and forward from the hairline, widest over the brow
  const long = mix(0.03, 0.075, o.wide)
  const brim = (t: number, low: number) =>
    col((b, k) => {
      const p = shape(b, e0, 0.001)
      const l = long * (0.35 + 0.65 * Math.cos(b * 0.72) ** 1.2)
      const n = norm([Math.sin(b) * 0.55, Math.cos(b) * 0.55, 1])
      const wave = o.frill ? 0.0042 * Math.sin(k * 2.1) * t : 0
      return along3(along3(p, n, l * t), [Math.sin(b), Math.cos(b), 0], wave - low)
    })
  const h = new Hull()
  h.lay([brim(0, 0.003), brim(0.5, 0.003), brim(1, 0.003), brim(1, 0), brim(0.5, 0), brim(0, 0)], {
    sharp: [2, 3],
    tell: (r, _k, q) => ({ uv: [q.u, q.v], m: o.split === 'none' ? 0 : r < 3 ? 1 : 0, seam: r >= 3 ? [(r === 5 ? 1 : r === 4 ? 0.5 : 0) * long - 0.007, q.u, 9, 0] : undefined }),
  })
  const puff = mix(0.004, 0.02, o.tall)
  const crown = [e0, e0 + 0.12, 1.65, 2.0, 2.35, 2.7, 2.95, Math.PI - 0.0001].map((e, r) =>
    col((b, k) => shape(b, e, puff * Math.sin(Math.PI * clamp((e - e0) / 1.9)) ** 0.6 + (r > 0 && r < 7 ? 0.0019 * (k % 2 ? 1 : -1) : 0))),
  )
  h.lay(crown, { tell: (r, _k, q) => ({ uv: [q.u, q.v + 0.1], seam: [q.v - 0.004, q.u, 9, 0], m: o.split === 'parts' && r < 2 ? 1 : 0 }) })
  // (its lower edge, gathered on the neck)
  const g = new Hull()
  const line = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8
    const e = mix(e0, 2 * Math.PI - e0, t)
    return shape(e <= Math.PI ? most : -most, e <= Math.PI ? e : TAU - e, 0.002)
  })
  g.rope(line, 0.0042, 5)
  // the ribbon, down the cheeks to a bow
  const k: V3 = [0.012, -0.112, 0.05]
  for (const q of [1, -1]) {
    const a = shape(q * most, e0 + 0.1, 0.002)
    g.ribbon(
      [a, mid3(a, [q * 0.062, -0.085, 0.03], 0.55), [q * 0.045, -0.1, 0.042], k],
      () => norm([q * 0.35, 0.25, 0.9]),
      () => 0.0075,
    )
  }
  bow(k, [0.1, -0.05, 1], 0.036, true, g)
  const pieces = [put(s, h, o.kind), put(s, g, 'cloth', { colors: [TWO, THREE] })]
  if (o.frill) {
    const f = new Hull()
    const row = (t: number, amp: number) => {
      const l = brim(1, 0)
      return Array.from({ length: (K - 1) * 4 + 1 }, (_, j) => {
        const p = mid3(l[Math.floor(j / 4)], l[Math.min(K - 1, Math.floor(j / 4) + 1)], (j % 4) / 4)
        const b = ((j / (K * 4 - 4)) * 2 - 1) * most
        return along3(along3(p, norm([Math.sin(b) * 0.5, Math.cos(b) * 0.5, 1]), t), [Math.sin(b), Math.cos(b), 0], Math.sin(j * 1.35) * amp - 0.0015)
      })
    }
    f.lay([row(-0.004, 0.0004), row(0.013, 0.0038)], {})
    f.lay(
      [row(0.013, 0.0038), row(-0.004, 0.0004)].map((r) => r.map((p) => along3(p, [0, 1, 0], -0.0012))),
      {},
    )
    pieces.push(put(s, f, 'cloth', { colors: [TWO] }))
  }
  return {
    pieces,
    cover: [
      (px, py, pz) => {
        const [x, y, z] = toHead(s.body, [px, py, pz])
        const b = Math.atan2(x, y - c[1])
        const e = Math.atan2(Math.hypot(x, y - c[1]), z - c[2])
        return Math.max((e0 + 0.02 - e) * 0.1, (Math.abs(b) - most + 0.12) * 0.08) * s.body.b.head
      },
    ],
  }
}

// ── for a trade, for a day ──
function chef(s: Self, o: HatWish): Hat {
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 48
  const band = 0.05
  const H = mix(0.1, 0.19, o.tall)
  const fat = mix(0.012, 0.04, o.wide)
  const ring = (y: number, scale: number, out: number) =>
    round(N, (a) => {
      const b = at(a, 0, scale, out)
      return [b[0], foot(b[2], 0) + y, b[2]] as V3
    })
  const h = new Hull()
  h.lay([ring(0.004, 0.96, 0), ring(0, 1, 0.001), ring(band, 1.0, 0.002), ring(band + 0.001, 0.97, 0)], {
    round: true,
    sharp: [1, 2],
    tell: (r, _k, q) => ({ m: o.split === 'none' ? 0 : 1, seam: [q.v - 0.012, q.u, q.v - 0.055, q.u], uv: [q.u, r * 0.02] }),
  })
  // the soft top: pleated into the band, falling over it a little
  const line: [number, number, number, number][] = [
    [band - 0.001, 0.985, 0, 1],
    [band + H * 0.18, 1, fat * 0.55, 1],
    [band + H * 0.42, 1, fat, 0.8],
    [band + H * 0.66, 1, fat * 0.95, 0.6],
    [band + H * 0.85, 0.9, fat * 0.8, 0.5],
    [band + H * 0.97, 0.66, fat * 0.4, 0.5],
    [band + H, 0.34, 0, 0.35],
    [band + H * 0.985, 0, 0, 0],
  ]
  h.lay(
    line.map(([y, scale, out, fold]) =>
      round(N, (a, k) => {
        const b = at(a, 0, scale, out + fold * 0.0032 * (k % 2 ? 1 : -1) * (scale > 0 ? 1 : 0))
        const lean = smooth(band, band + H, y)
        return [b[0] + 0.012 * lean + 0.004 * Math.sin(a * 3) * lean * scale, foot(b[2], 0) * (1 - lean) + 0.06 * lean + y + 0.006 * Math.sin(a * 2 + 1) * lean * scale, b[2] - 0.012 * lean] as V3
      }),
    ),
    { round: true, uv0: [0, 0.06] },
  )
  return { pieces: [put(s, h, o.kind)], cover: [under(s, press)] }
}
/** Points all round: gilded, or of folded paper; or a wreath. */
function crown(s: Self, o: HatWish): Hat {
  const paper = o.kind !== 'metal'
  const y0 = 0.066
  const n = paper ? 7 : 8
  const N = n * 4
  const H = mix(0.03, 0.062, o.tall)
  const open = 0.004 + 0.1 * o.wide
  const wave = (k: number) => {
    const q = (k % 4) / 4
    const t = 1 - Math.abs(q * 2 - 1)
    return paper ? t : t ** 1.6
  }
  const ring = (f: (k: number) => number, out: number) =>
    round(N, (a, k) => {
      const y = f(k)
      const b = at(a, 0, 1.03, out + open * y)
      return [b[0], y0 + 0.04 * b[2] + y, b[2]] as V3
    })
  const base = 0.021
  const h = new Hull()
  const rows = (out: number) => [ring(() => 0, out), ring(() => base, out), ring((k) => base + wave(k) * H * 0.55, out), ring((k) => base + wave(k) * H, out)]
  const [a, b] = [rows(0.0018), rows(0)]
  const tell = (r: number) => ({ m: o.split === 'edge' && r < 2 ? 1 : 0 })
  h.lay(a, { round: true, tell })
  h.lay(b, { round: true, flip: true, tell })
  h.lay([b[0], a[0]], { round: true })
  h.lay([a[3], b[3]], { round: true })
  const pieces = [put(s, h, o.kind)]
  // stones round its foot and a ball on every point
  const g = new Hull()
  for (let k = 0; k < n; k++) {
    const p = a[1][k * 4 + 2]
    const q = a[3][k * 4 + 2]
    const w = norm([p[0], 0, p[2] - Z])
    g.knob(
      [p[0], p[1] - base * 0.45, p[2]],
      w,
      [
        [-0.001, k % 2 ? 0.0052 : 0.0072],
        [0.0024, k % 2 ? 0.0046 : 0.0064],
        [0.0038, 0.0022],
      ],
      8,
    )
    if (!paper) g.ball(along3(q, [0, 1, 0], 0.002), [0.0046, 0, 0], [0, 0.0046, 0], [0, 0, 0.0046], { sides: 7, rings: 5 })
  }
  pieces.push(put(s, g, paper ? 'rubber' : 'metal', { colors: [paper ? THREE : TWO], name: 'stones' }))
  return { pieces, cover: [] }
}
/** A paper cone on an elastic, for a birthday. */
function party(s: Self, o: HatWish): Hat {
  const N = 26
  const H = mix(0.1, 0.17, o.tall)
  const lean = -0.1
  const c: V3 = [0.012, 0.121, 0.008]
  const place = (p: V3): V3 => [c[0] + p[0] + p[1] * 0.12, c[1] + p[1] * 0.98 + p[2] * lean, c[2] + p[2] + p[1] * -lean]
  const ring = (y: number, r: number) => round(N, (a) => place([Math.sin(a) * r, y - 0.9 * Math.min(0.012, 0) + (y < 0.01 ? -4.5 * (Math.sin(a) * r) ** 2 + 0.006 : 0), Math.cos(a) * r]))
  const r0 = mix(0.05, 0.066, o.wide)
  const T = Array.from({ length: 13 }, (_, k) => k / 12)
  const h = new Hull()
  h.lay([ring(0.002, r0 * 0.94), ...T.map((t) => ring(H * t, mix(r0, 0.0025, t)))], {
    round: true,
    sharp: [1],
    tell: (r, k, q) => ({
      uv: [q.u, q.v],
      m: o.split === 'stripes' ? 0.5 + 0.5 * Math.sin((k / N) * TAU * 2 + r * 0.72) : o.split === 'parts' ? clamp(0.5 + 8 * Math.sin((k / N) * TAU * 4)) : o.split === 'edge' ? (r < 4 ? 1 : 0) : 0,
    }),
  })
  const g = new Hull()
  for (const q of [1, -1]) g.rope([place([q * r0, -0.006, 0]), [q * 0.082, 0.05, 0.012], [q * 0.0775, 0.0, 0.02], [q * 0.064, -0.06, 0.03], [q * 0.03, -0.102, 0.05], [0, -0.11, 0.056]], 0.0011, 4)
  const pieces = [put(s, h, o.kind), put(s, g, 'cloth', { colors: [THREE] })]
  const tip = place([0, H, 0])
  if (o.tip === 'tassel') {
    const t = new Hull()
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU
      const p = (e: number): V3 => [tip[0] + Math.sin(a) * 0.035 * e, tip[1] + 0.012 * Math.sin(e * 2.6) - 0.03 * e * e, tip[2] + Math.cos(a) * 0.035 * e]
      t.ribbon(
        [p(0), p(0.35), p(0.7), p(1)],
        () => norm([Math.cos(a), 0, -Math.sin(a)]),
        () => 0.0032,
        { m: k % 2 },
      )
    }
    pieces.push(put(s, t, 'cloth', { colors: [TWO, THREE] }))
  } else pieces.push(pom(s, along3(tip, [0, 1, 0], 0.004), 0.016))
  const near: Sdf = (px, py, pz) => {
    const [x, y, z] = toHead(s.body, [px, py, pz])
    const u = (y - c[1]) / H
    return (Math.hypot(x - c[0], z - c[2]) - mix(r0, 0, clamp(u)) + 0.007 + (u < 0 ? 0.05 : 0)) * s.body.b.head
  }
  return { pieces, cover: [near] }
}
function helmet(s: Self, o: HatWish): Hat {
  const hard = o.shell === 'hard'
  const bike = o.shell === 'bike'
  const press = pressOf(o)!
  const foot = edgeOf(press)
  const N = 40
  const tall = mix(0.162, 0.178, o.tall)
  const fat = bike ? 1.14 : hard ? 1.1 : 1.07
  const g = domed(
    N,
    foot,
    tall,
    (a, q, [x, y, z]) => {
      const ridge = hard ? 0.006 * Math.exp(-((x / 0.012) ** 2)) * smooth(0.25, 0.6, q) + 0.003 * Math.exp(-(((Math.abs(x) - 0.038) / 0.008) ** 2)) * smooth(0.4, 0.7, q) : 0
      const back = bike ? 0.018 * smooth(0.2, -0.9, Math.cos(a)) * Math.sin(Math.PI * q) : 0
      return [x, y + ridge, z - back]
    },
    2.5,
    10,
    fat,
  )
  const h = new Hull()
  h.lay([g[0].map(([x, y, z]): V3 => [x * 0.9, y + 0.006, (z - Z) * 0.9 + Z]), ...g], {
    round: true,
    sharp: [1],
    tell: (_r, _k, q) => ({
      m: o.split === 'stripes' ? clamp(0.5 + (0.016 - Math.abs(q.p[0])) * 140) : o.split === 'edge' ? clamp(0.5 + (0.012 - q.v + 0.01) * 100) : 0,
    }),
  })
  if (bike)
    // five long holes for air, on each of three lines
    for (const [x, from, to] of [
      [0, 0.075, 0.005],
      [0, -0.015, -0.085],
      [0.034, 0.066, 0.0],
      [0.034, -0.02, -0.08],
      [0.063, 0.035, -0.045],
    ] as const)
      for (const q of x ? [1, -1] : [1]) {
        const on = (z: number): V3 => {
          const X = q * (x + 0.006 * Math.cos(z * 25))
          const rho = Math.hypot(X / (W * fat), (z - Z) / (D * fat))
          const high = Math.max(0, 1 - rho ** 2.5) ** (1 / 2.5)
          const back = 0.018 * smooth(0.2, -0.9, (z - Z) / (D * fat) / (rho || 1)) * Math.sin(Math.PI * high)
          return [X * 1.012, mix(foot(z, X), tall, high) + 0.0016, z - back]
        }
        h.ribbon(
          [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => on(mix(from, to, t))),
          () => norm([1, -q * x * 9, 0]),
          (t) => 0.0085 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05)) ** 0.6,
          { m: 1 },
        )
      }
  const pieces: Baked[] = []
  if (hard || o.shell === 'round') {
    // a gutter all round, longer over the brow
    const rim = (out: number, y: number) =>
      round(N, (a) => {
        const f = smooth(0.35, 0.95, Math.cos(a))
        const b = at(a, 0, fat, out * (hard ? 1 + 2.6 * f : 1))
        return [b[0], foot(b[2], 0) + y - (hard ? 0.006 * f * (out / 0.012) : 0), b[2]] as V3
      })
    h.lay([rim(-0.002, -0.001), rim(0.011, -0.0035), rim(0.0125, -0.001), rim(0.011, 0.001), rim(-0.002, 0.004)], { round: true })
  } else if (o.shell === 'ride') peak(h, foot, { long: 0.042, half: 0.75, bend: 0.02, slope: 0.3, lift: 0.004 })
  else {
    // (its lower edge is soft and dark)
    h.mark(1, () =>
      h.rope(
        round(30, (a) => {
          const b = at(a, 0, fat * 0.985)
          return [b[0], foot(b[2], 0), b[2]] as V3
        }),
        0.0045,
        5,
        true,
      ),
    )
  }
  pieces.push(put(s, h, bike || hard ? 'rubber' : o.kind === 'cloth' ? 'rubber' : o.kind))
  if (o.shell === 'ride')
    pieces.push(
      put(
        s,
        new Hull().knob(
          [0, tall - 0.001, Z],
          [0, 1, 0],
          [
            [0, 0.01],
            [0.004, 0.009],
            [0.006, 0.004],
          ],
        ),
        'cloth',
        { colors: [TWO] },
      ),
    )
  if (bike || o.shell === 'ride' || (hard && o.flaps)) {
    const g2 = new Hull()
    for (const q of [1, -1]) {
      const ear: V3 = [q * 0.0835, -0.045, 0.012]
      for (const z of [0.05, -0.05]) {
        const p: V3 = [q * 0.09, foot(z, 0) + 0.004, z]
        g2.ribbon(
          [p, mid3(p, ear, 0.5), ear],
          () => [0, 0.25, 1],
          () => 0.0048,
        )
      }
      g2.ribbon(
        [ear, [q * 0.066, -0.082, 0.026], [q * 0.034, -0.112, 0.04], [0, -0.119, 0.046]],
        () => [0, 0.45, 0.9],
        () => 0.0055,
      )
    }
    pieces.push(put(s, g2, 'cloth', { colors: [THREE], name: 'straps' }))
  }
  if (o.badge) pieces.push(badge(s, [0, foot(0.1, 0) + 0.04, Z + D * fat - 0.004], [0, 0.3, 1], 0.013))
  return { pieces, cover: [under(s, press)] }
}
/** What goes round the hair and leaves it: a knitted band, a knotted cloth, a wreath, a hoop with a bow or ears. */
function band(s: Self, o: HatWish): Hat {
  const flowers = o.wrap === 'flowers'
  const hoop = o.ears !== 'none' || o.wrap === 'bow'
  if (hoop) {
    // over the top of the head, from ear to ear
    const p = (t: number, out: number, z = 0): V3 => {
      const a = mix(-1.72, 1.72, t)
      const [x, y] = [Math.sin(a), Math.cos(a)]
      const r = 1 / Math.hypot(x / 0.092, y / 0.107) + out
      return [x * r, 0.026 + y * r, 0.012 + z - 0.012 * Math.cos(a)]
    }
    const n = 22
    const wide = mix(0.004, 0.013, o.wide)
    const col = (out: number, z: number) => Array.from({ length: n + 1 }, (_, k) => p(k / n, out, z))
    const h = new Hull()
    h.lay([col(0, wide), col(0.0035, wide), col(0.0045, 0), col(0.0035, -wide), col(0, -wide)], { sharp: [1, 3], thread: [0.007] })
    const pieces = [put(s, h, o.kind)]
    if (o.wrap === 'bow') pieces.push(put(s, bow(p(0.62, 0.018), norm([0.5, 0.75, 0.55]), 0.044, false), 'cloth', { colors: [TWO, THREE] }))
    pieces.push(...ears(s, o, (x) => [p(0.5 + x * 0.17, 0.002), norm([x * 0.55, 0.85, 0])], 'fur'))
    return { pieces, cover: [] }
  }
  const N = 34
  const fw = flowers ? 0.12 : 0.28
  const y0 = flowers ? 0.066 : 0.05
  const foot = (z: number) => y0 + fw * z
  if (flowers) {
    const line = (a: number): [V3, V3] => {
      const b = at(a, 0, 1.02, 0.005)
      return [[b[0], foot(b[2]) + 0.004, b[2]], norm([Math.sin(a), 0.5, Math.cos(a)])]
    }
    const h = new Hull()
    for (const q of [0, 1])
      h.rope(
        round(36, (a) => {
          const b = at(a, 0, 1.02, 0.002 + 0.003 * Math.sin(a * 9 + q * Math.PI))
          return [b[0], foot(b[2]) + 0.003 * Math.cos(a * 9 + q * Math.PI), b[2]] as V3
        }),
        0.0028,
        5,
        true,
      )
    return { pieces: [put(s, h, 'cloth', { colors: [GREEN] }), ...garland(s, line, 0, TAU, 13, true)], cover: [] }
  }
  const wide = mix(0.024, 0.062, o.wide)
  const twist = o.tie === 'front'
  const row = (e: number, out: number) =>
    round(N, (a) => {
      // (twisted in front: it narrows there; and at the nape)
      const pinch = twist ? 1 - 0.55 * Math.exp(-((Math.sin(a / 2) / 0.12) ** 2)) : 1
      const b = at(a, 0, 1 - 0.35 * ((e * wide) / 0.1) ** 2 * smooth(0, 1, e), out + 0.0009 * Math.sin(a * 11 + e * 6))
      return [b[0], foot(b[2]) + (e - 0.15) * wide * pinch, b[2]] as V3
    })
  const h = new Hull()
  h.lay([row(0.04, -0.004), row(0, 0.0012), row(0.12, 0.0038), row(0.5, 0.0048), row(0.88, 0.0036), row(1, 0.0008), row(0.96, -0.004)], {
    round: true,
    tell: (r, _k, q) => ({ uv: [q.u, q.v], m: o.split === 'stripes' ? (r === 3 ? 1 : 0) : o.split === 'parts' ? 0.5 + 0.5 * Math.sin(q.u * 60) : 0, seam: undefined }),
  })
  if (twist) {
    const k: V3 = [0, foot(0.1) + wide * 0.32, Z + D + 0.005]
    h.ball(k, [0.012, 0, 0], [0, wide * 0.36, 0], [0, 0, 0.0095], { sides: 9, rings: 6 })
    if (o.tip !== 'none')
      for (const q of [1, -1])
        h.ball(along3(k, [q * 0.026, 0.015, -0.002], 1), [q * 0.023, 0.013, 0], [-q * 0.007, 0.012, 0], [0, 0, 0.007], {
          sides: 9,
          rings: 6,
          lumps: (a) => (Math.sin(a) < 0 ? -0.4 * Math.sin(a) ** 2 : 0),
        })
  }
  return { pieces: [put(s, h, o.kind)], cover: [] }
}
/** A hood worn up: round the face, over the neck and on the shoulders. */
function hoodUp(s: Self, o: HatWish): Hat {
  const { body } = s
  const B = body.b.head
  const point = mix(0, 0.055, o.tall)
  const big = mix(0, 0.008, o.wide)
  const face: Sdf = (x, y, z) => Math.max(Math.hypot(x / 0.074, (y - 0.002) / (y > 0 ? 0.089 : 0.108)) - 1, -1) * 0.07 + (z < 0.02 ? 0.09 : 0)
  const shell: Sdf = (x, y, z) => {
    const a = egg([0, 0.028, -0.018], [0.1 + big, 0.118 + big, 0.119 + big])(x, y, z)
    const c = egg([0, -0.075, 0.0], [0.084, 0.07, 0.086])(x, y, z)
    // (its corner, falling back)
    const t = clamp((-z - 0.06) / 0.1)
    const tip = Math.hypot(x, y - 0.075 - t * 0.006) - mix(0.055, 0.008, t)
    const end = Math.max(tip, -z - 0.1 - point * 1.1, z + 0.03)
    return smin(smin(a, c, 0.05), point > 0.004 ? end : 1, 0.03)
  }
  const onBody = body.trunk(0.3, 0.034)
  /** the cape ends in a round over the shoulders, and at one height before and behind: there it hangs down, and a round seen
   *  from above would run along the cloth and tear it */
  const ends: Sdf = (x, y, z) => smax((Math.hypot(x / 0.186, (z + 0.012) / 0.21) - 1) * 0.17, 1.312 - y, 0.05)
  const f: Sdf = (px, py, pz) => {
    const [x, y, z] = toHead(body, [px, py, pz])
    const fold = 0.0026 * Math.sin((y * 0.7 + Math.abs(x) * 0.6 + z * 0.35) * 150 + 2.2 * lumps(x * 20, y * 20, z * 20, 6)) * smooth(0.0, -0.08, y)
    const a = smax(shell(x, y, z) - fold, -face(x, y, z), 0.008) * B
    const neck =
      stack(
        [
          [1.4, 0.115, 0.1, 0.1, -0.012],
          [1.45, 0.092, 0.088, 0.09, -0.012],
          [1.5, 0.08, 0.083, 0.088, -0.006],
        ],
        { end: 0.02 },
      )(px, py, pz) -
      0.0034 * Math.sin((py * 1.2 + px * 0.6) * 95)
    const lay = smax(Math.abs(onBody(px, py, pz) - 0.004 - 0.0024 * Math.sin(Math.atan2(px, pz) * 9)) - 0.007, ends(px, py, pz), 0.006)
    return smax(smin(smin(a, neck, 0.024), lay, 0.02), -face(x, y, z) * B, 0.006)
  }
  const [atHead, atChest] = [s.rigid('head')(), s.rigid('chest')()]
  const trim = o.split === 'edge'
  const pieces: Baked[] = [
    {
      name: 'hat',
      f,
      lo: [-0.23, 1.27, -0.29],
      hi: [0.23, 1.8, 0.2],
      h: 0.0066,
      tris: 2700,
      kind: o.kind,
      look: [1, 0, 0],
      look2: [0, 1, 0],
      uv: (x, y, z) => [Math.abs(Math.atan2(x, z)) * 0.11, y],
      seam: (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        return [face(x, y, z) - 0.014, Math.atan2(x, y) * 0.09, -ends(px, py, pz) - 0.01, Math.atan2(px, pz) * 0.18]
      },
      bones: (x, y, z) => {
        const k = smooth(1.46, 1.535, y)
        return y > 1.4
          ? (
              [
                [atHead[0][0], k],
                [atChest[0][0], 1 - k],
              ] as [number, number][]
            ).filter((q) => q[1] > 0)
          : blend(body.move(x, y, z), [[boneOf('chest'), 1]], 0.7)
      },
      way: { drape: true, off: 0.03, of: 'hat' },
    },
  ]
  if (trim) {
    // fur (or a knitted edge) round the face
    const h = new Hull()
    const n = 26
    const ring = Array.from({ length: n }, (_, k): V3 => {
      const a = (k / n) * TAU
      const [x, y] = [Math.sin(a) * 0.077, 0.002 + Math.cos(a) * (Math.cos(a) > 0 ? 0.093 : 0.112)]
      let z = 0.12
      for (let q = 0; q < 40 && shell(x * 1.02, y, z) > 0; q++) z -= 0.003
      return [x * 1.02, y, z + 0.002]
    })
    h.rope(ring, 0.0115, 7, true)
    h.move((p) => along3(p, norm([p[0], p[1], 0.03]), 0.0035 * lumps(p[0] * 120, p[1] * 120, p[2] * 120, 4)))
    pieces.push({ ...put(s, h, 'fur', { colors: [TWO] }), way: { of: 'hat' } })
  }
  pieces.push(...ears(s, o, (x) => [[x * 0.056, 0.118 + big, -0.01], norm([x * 0.5, 0.85, 0])], o.kind))
  return {
    pieces,
    cover: [
      (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        // (what hangs down is inside it, or cut off where it ends; what is by the face shows)
        const deep = shell(x, y, z)
        if (py > 1.5 && deep > -0.018 && face(x, y, z) > 0.012) return -0.02
        const inside = deep < -0.002
        if (py > 1.5) return Math.max(inside ? Math.min(z - 0.03, y + 0.055 + 0.6 * Math.max(0, z)) : -0.02, inside ? -1 : Math.min(z - 0.03, y + 0.12)) * B
        // (hair is cut off where the cape ends; arms and hands beside it are not)
        if (Math.abs(px) > 0.15 && body.armT(px, py, pz) > 0.12) return 1
        return ends(px, py, pz) < -0.03 || onBody(px, py, pz) > -0.026 ? -0.02 : 1
      },
    ],
  }
}

const MAKE: Record<HatForm, (s: Self, o: HatWish) => Hat> = {
  brim: brimmed,
  cap,
  flat: flatCap,
  beret,
  peaked,
  knit,
  ushanka,
  kerchief,
  turban,
  kippah,
  bonnet,
  chef,
  crown,
  party,
  helmet,
  band,
  hood: hoodUp,
}
export const hat = (s: Self, o: HatWish): Hat => MAKE[o.form](s, o)
/** Where hair goes in under each of them (assemble.ts, Press); none: it stays as it is. */
export function pressOf(o: HatWish): Press | undefined {
  const P = (y: number, fw: number, w = 0.09, d = 0.107, side = 0, z = Z): Press => ({ y, fw, side, w, d, z })
  switch (o.form) {
    case 'brim':
      return P(0.06, o.crown === 'cone' ? 0.1 : 0.03, 0.088, 0.106)
    case 'cap':
      return P(0.05, -0.04)
    case 'flat':
      return P(0.05, -0.02)
    case 'beret':
      return P(0.07, -0.12, 0.09, 0.105, -0.16, -0.018)
    case 'peaked':
      return P(0.056, -0.03, 0.089)
    case 'knit':
      return P(0.036, 0.13, 0.092)
    case 'ushanka':
      return P(o.flaps ? -0.04 : 0.046, 0.04, 0.088, 0.105)
    case 'kerchief':
      return o.tie === 'chin' ? P(-0.07, 0, 0.088, 0.104, 0, -0.015) : P(o.tie === 'nape' ? 0.027 : 0.05, o.tie === 'nape' ? 0.3 : 0.2, 0.088, 0.1045)
    case 'turban':
      return P(0.046, 0.1, 0.09, 0.106)
    case 'bonnet':
      return P(-0.02, 0.2, 0.088, 0.104, 0, -0.015)
    case 'chef':
      return P(0.06, 0.02, 0.088, 0.106)
    case 'helmet':
      return P(o.shell === 'bike' ? 0.052 : 0.044, o.shell === 'bike' ? 0.12 : 0.02)
    case 'hood':
      return P(-0.1, 0, 0.088, 0.106)
    case 'band':
      return o.ears === 'none' && !['flowers', 'bow'].includes(o.wrap) ? P(0.052, 0.28, 0.0915, 0.109) : undefined
    default:
      return undefined
  }
}
