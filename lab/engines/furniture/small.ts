import { Shape, type V3 } from '../../../src/lib/sculpt'
import { bit, BITS, bitSize, type BitKind } from './bits'
import type { Dice } from '../base/dice'
import { hex, lit, madeOf, mixed, type Bench, type Finish } from './bench'
import { circle, pillow, pipe, plank, plankAt, rod, steps, sweep, turned } from './form'
import type { Design } from './looks'

// The small things that make a room lived in: books, jugs, plates, plants, a clock. Each stands on its spot (its foot at
// the origin) and says how much room it takes, so nothing is ever put half over an edge or through its neighbour.

type P2 = [number, number]
const GREENS = ['#5f8a45', '#7fa050', '#4a7a4c', '#8fae5a', '#3f6e52']
const BLOOMS = ['#e2574a', '#f0b43c', '#f3e6d0', '#d87fa0', '#8f7fc4', '#ef8f4a', '#f4efe4']
const BOOKS = ['#8f3b34', '#2f5f73', '#c9963e', '#4c6b45', '#e6d8b8', '#5c4a6b', '#b8623a', '#2f4a4a', '#d9b27a', '#7a8fa0']
const plant: Finish = { is: 'cloth', of: 'leaf', c: hex('#5f8a45') }
const clay: Finish = { is: 'glaze', of: 'clay', c: hex('#b96a42') }

/** A leaf with a little body, closed (it needs no two-sided paint): from the origin along +z. `rise`: how far it is tipped up.
 *  8 triangles. */
export function leaf(long: number, wide: number, bend: number, thick = 0.1, rise = 0): Shape {
  const s = new Shape()
  const mid = long * 0.45
  const y = bend * long * 0.35
  const a = s.vertex(0, 0, 0, undefined, 0)
  const l = s.vertex(-wide / 2, y + wide * 0.12, mid, undefined, 0)
  const r = s.vertex(wide / 2, y + wide * 0.12, mid, undefined, 0)
  const u = s.vertex(0, y, mid, undefined, 0)
  const d = s.vertex(0, y - wide * thick, mid, undefined, 0)
  const t = s.vertex(0, bend * long, long * (1 - Math.abs(bend) * 0.3), undefined, 0)
  s.i.push(a, l, u, a, u, r, u, l, t, u, t, r, a, d, l, a, r, d, d, t, l, d, r, t)
  return rise ? s.place([0, 0, 0], [-rise, 0, 0]) : s
}
/** Leaves on their stalks out of a middle. */
export function sprig(b: Bench, d: Dice, at: V3, o: { n: number; long: number; wide: number; rise: [number, number]; droop: number; color: string; stalk?: number }) {
  const c = hex(o.color)
  for (let k = 0; k < o.n; k++) {
    const turn = k * 2.4 + d.bell() * 0.4
    const rise = o.rise[0] + (o.rise[1] - o.rise[0]) * (k / Math.max(1, o.n - 1))
    const l = o.long * d.in(0.8, 1.12)
    const st = (o.stalk ?? 0) * d.in(0.7, 1.15)
    const tip: V3 = [at[0] + Math.sin(turn) * Math.cos(rise) * st, at[1] + Math.sin(rise) * st, at[2] + Math.cos(turn) * Math.cos(rise) * st]
    if (st > 0.02) b.put(rod(at, tip, 0.0045, { seg: 4, to: 0.003, caps: [false, true] }), plant, { color: lit(c, 0.75) })
    const s = leaf(l, o.wide * d.in(0.85, 1.1), -o.droop * d.in(0.6, 1.2), 0.1, rise).place(tip, [0, turn, 0])
    b.put(s, plant, { color: mixed(c, hex('#c8d47a'), d() * 0.25), tone: d.in(0.86, 1.12) })
  }
}
export function flowers(b: Bench, d: Dice, at: V3, tall: number, n: number, bloom = d.pick(BLOOMS)) {
  const green = d.pick(GREENS)
  sprig(b, d.of('green'), at, { n: 4, long: tall * 0.55, wide: tall * 0.16, rise: [0.7, 1.2], droop: 0.35, color: green })
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + d()
    const out = tall * (k ? 0.34 : 0.05) * d.in(0.8, 1.1)
    const top: V3 = [at[0] + Math.cos(a) * out, at[1] + tall * d.in(0.72, 1), at[2] + Math.sin(a) * out]
    b.put(rod(at, top, 0.0035, { seg: 4, caps: [false, false] }), plant, { color: lit(hex(green), 0.8) })
    const r = tall * 0.13
    b.put(turned([[0, -r * 0.6], [r * 0.7, -r * 0.2], [r, r * 0.25], [r * 0.45, r * 0.42], [0, r * 0.3]], 7).place(top, [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]), plant, { color: k % 3 === 1 ? mixed(hex(bloom), [1, 1, 1], 0.4) : hex(bloom) }) // prettier-ignore
  }
}

/** A vessel's outline as shares of its height: [radius, height]. Its mouth is dark. */
const VESSELS: Record<string, P2[]> = {
  belly: [[0.2, 0], [0.34, 0.18], [0.38, 0.42], [0.24, 0.74], [0.15, 0.86], [0.2, 1]],
  bottle: [[0.2, 0], [0.24, 0.05], [0.24, 0.5], [0.09, 0.7], [0.07, 0.94], [0.1, 1]],
  drop: [[0.14, 0], [0.32, 0.2], [0.34, 0.36], [0.12, 0.75], [0.09, 1]],
  tall: [[0.16, 0], [0.18, 0.05], [0.24, 0.6], [0.2, 0.9], [0.23, 1]],
  jar: [[0.3, 0], [0.36, 0.06], [0.36, 0.72], [0.27, 0.84], [0.29, 1]],
  round: [[0.22, 0], [0.42, 0.22], [0.48, 0.5], [0.38, 0.8], [0.2, 0.93], [0.24, 1]],
} // prettier-ignore
export function vessel(b: Bench, tall: number, shape: string, f: Finish, o: { at?: V3; seg?: number; band?: V3; wide?: number } = {}) {
  const p = VESSELS[shape]
  const w = o.wide ?? 1
  const [r, h] = p[p.length - 1]
  const out: P2[] = [...p, [r * 0.72, h * 0.995], [0, h * 0.86]]
  const s = turned(out.map(([x, y]) => [x * tall * w, y * tall - (y === 0 ? 0.001 : 0)]), b.seg(o.seg ?? 10)) // prettier-ignore
  const n = b.seg(o.seg ?? 10)
  const ring = (k: number) => Math.min(out.length - 1, Math.floor(k / n))
  const at = o.at ?? [0, 0, 0]
  s.place(at)
  const own = new Shape().add(s)
  own.paint((_x, _y, _z, k) => (ring(k) >= p.length ? lit(f.c, 0.3) : o.band && ring(k) >= p.length - 3 ? o.band : f.c), 0)
  b.own(own, f.is === 'cloth' ? 'soft' : f.is === 'metal' ? 'metal' : 'hard', madeOf(f))
  return Math.max(...p.map(([x]) => x)) * tall * w
}

/** A closed book: its cover, the pages at its head. Upright, its spine to +z. */
function book(x0: number, x1: number, y: number, tall: number, z0: number, z1: number, c: V3, lean = 0): Shape {
  const s = plank(x0, x1, y, y + tall, z0, z1, 0)
  s.paint(() => c, 0)
  // (its head: the pages, from above)
  for (let k = s.count - 4; k < s.count; k++) for (let j = 0; j < 3; j++) s.c[k * 3 + j] = s.c2[k * 3 + j] = [0.78, 0.7, 0.55][j]
  if (lean) s.place([-x0, -y, 0]).place([x0, y, 0], [0, 0, lean])
  return s
}
/** Books along a shelf from x0 to x1, their backs at z0: runs of them, a leaning one, a pile, a thing between. */
export function bookRow(b: Bench, D: Design, d: Dice, x0: number, x1: number, y: number, z0: number, z1: number, high: number, full = 0.85, thick = 1) {
  const deep = z1 - z0
  let x = x0 + 0.004
  const most = Math.min(0.32, high - 0.03)
  const plain = d.pick([0, 0, 1])
  const tones = plain ? [D.plan.cloth, D.plan.second, D.plan.accent, '#e6d8b8'] : BOOKS
  while (x < x1 - 0.05) {
    const left = x1 - x
    if (d() > full) {
      const w = Math.min(left, d.in(0.1, 0.24))
      if (w > 0.12 && high > 0.16 && d.yes(0.75))
        thing(
          b,
          D,
          d.of(`thing ${Math.round(x * 999)}`),
          d.pick(['vase', 'box', 'jug', 'frame', 'plant', 'stack', 'bowl', 'boat', 'camera', 'hourglass', 'bird', 'shell', 'cactus', 'teapot', 'globe', 'candle']),
          [x + w / 2, y, (z0 + z1) / 2 + 0.01],
          w * 0.46,
          high - 0.02,
        )
      x += w
      continue
    }
    const n = Math.round((3 + Math.floor(d() * 5)) / thick)
    const run = d.pick(tones)
    for (let k = 0; k < n && x < x1 - 0.03; k++) {
      const w = d.in(0.018, 0.042) * thick
      if (x + w > x1 - 0.002) break
      const h = most * d.in(0.68, 1)
      const back = z0 + d.in(0.004, deep * 0.2)
      const deepth = Math.min(z1 - 0.008 - back, h * 0.78, 0.2)
      b.own(book(x, x + w, y - 0.0006, h, z1 - 0.012 - deepth, z1 - d.in(0.012, 0.03), lit(hex(d.yes(0.45) ? run : d.pick(tones)), d.in(0.85, 1.12))), 'hard', 'paper')
      x += w + 0.0012
    }
    if (d.yes(0.3) && x < x1 - 0.14) {
      const h = most * 0.8
      b.own(book(x + 0.02 + h * 0.2, x + 0.05 + h * 0.2, y - 0.0006, h, z0 + deep * 0.2, z1 - 0.02, hex(d.pick(tones)), 0.2), 'hard', 'paper')
      x += 0.08 + h * 0.2
    } else x += d.in(0, 0.03)
  }
}

export type SmallKind =
  | 'vase'
  | 'flowers'
  | 'jug'
  | 'bowl'
  | 'fruit'
  | 'plate'
  | 'stack'
  | 'box'
  | 'frame'
  | 'candle'
  | 'plant'
  | 'clock'
  | 'cup'
  | 'tea'
  | 'jar'
  | 'bottle'
  | 'globe'
  | 'lantern'
  | 'loaf'
  | 'soap'
  | 'towels'
  | 'radio'
  | 'bust'
  | BitKind
/** Puts one small thing with its foot at `at`, no wider than `r` round it nor taller than `high`. */
export function thing(b: Bench, D: Design, d: Dice, kind: SmallKind, at: V3, r: number, high = 0.5) {
  const [x, y0, z] = at
  const y = y0 - 0.0008
  if ((BITS as string[]).includes(kind)) return bit(b, D, d, kind as BitKind, [x, y, z], r, high)
  const tones = [D.plan.accent, D.plan.cloth, D.plan.second, '#f0e9da', '#b96a42', '#3f6470', '#d8a24a']
  const f: Finish = { is: 'glaze', c: hex(d.pick(tones)) }
  const pale = hex('#f4eee2')
  const fit = (w: number, h: number) => Math.min(1, r / w, high / h)
  if (kind === 'vase' || kind === 'jug' || kind === 'bottle' || kind === 'jar') {
    const shape = kind === 'vase' ? d.pick(['belly', 'drop', 'tall', 'round', 'bottle']) : kind === 'jug' ? 'belly' : kind === 'jar' ? 'jar' : 'bottle'
    const w = Math.max(...VESSELS[shape].map(([q]) => q))
    const t = Math.min(high * 0.9, r / w, d.in(0.16, 0.3))
    vessel(b, t, shape, f, { at: [x, y, z], band: d.yes(0.4) ? pale : undefined })
    if (kind === 'jug') b.put(pipe([[x + t * 0.17, y + t * 0.86, z], [x + t * 0.42, y + t * 0.8, z], [x + t * 0.44, y + t * 0.55, z], [x + t * 0.33, y + t * 0.36, z]], t * 0.03, 5), f) // prettier-ignore
    if (kind === 'jar') b.put(turned([[0.31 * t, 0], [0.32 * t, 0.05 * t], [0.06 * t, 0.09 * t], [0.07 * t, 0.15 * t], [0, 0.17 * t]], 8).place([x, y + t * 0.99, z]), D.wood) // prettier-ignore
  } else if (kind === 'flowers') {
    const t = Math.min(high * 0.48, d.in(0.13, 0.2), r / 0.42)
    vessel(b, t, d.pick(['belly', 'tall', 'jar', 'round']), f, { at: [x, y, z] })
    flowers(b, d, [x, y + t * 0.88, z], Math.min(high - t, t * 1.35), b.fine ? 7 : 5)
  } else if (kind === 'plant') {
    const t = Math.min(0.13, high * 0.35, r * 1.1)
    pot(b, d, D, [x, y, z], t * 0.62, t)
    sprig(b, d, [x, y + t * 0.85, z], { n: b.fine ? 11 : 8, long: Math.min(r * 1.05, high - t, 0.2), wide: t * 0.36, rise: [0.35, 1.45], droop: d.in(0.1, 0.7), color: d.pick(GREENS) })
  } else if (kind === 'bowl' || kind === 'fruit') {
    const w = Math.min(r, d.in(0.1, 0.15))
    bowl(b, f, [x, y, z], w)
    if (kind === 'fruit') {
      const [c, c2] = d.pick([['#d8452f', '#e9b23a'], ['#ef9a34', '#f2c84a'], ['#8fae3c', '#d8452f'], ['#f0d04a', '#8fae3c']]) // prettier-ignore
      for (let k = 0; k < 6; k++) {
        const a = k * 1.256
        const q: V3 = k < 5 ? [x + Math.cos(a) * w * 0.5, y + w * 0.5, z + Math.sin(a) * w * 0.5] : [x, y + w * 0.68, z]
        b.put(turned([[0, -w * 0.27], [w * 0.24, -w * 0.12], [w * 0.28, w * 0.08], [w * 0.1, w * 0.24], [0, w * 0.2]], 7).place(q), { is: 'glaze', of: 'food', c: hex(k % 3 ? c : c2) }) // prettier-ignore
      }
    }
  } else if (kind === 'plate')
    b.put(turned([[0, 0], [r * 0.55, 0], [r * 0.95, 0.012], [r, 0.016], [r * 0.6, 0.008], [0, 0.006]], b.seg(14)).place([x, y, z]), f) // prettier-ignore
  else if (kind === 'stack') {
    let h = y
    const s = Math.min(1, r / 0.13)
    for (let k = 0; k < 2 + Math.floor(d() * 2); k++) {
      const t = d.in(0.022, 0.036)
      if (h + t > y + high) break
      const [w, q] = [0.1 * s * d.in(0.82, 1), 0.072 * s * d.in(0.85, 1)]
      const a = d.bell() * 0.3
      const c = hex(d.pick(BOOKS))
      b.put(plankAt(0, 0.003, 0, w, 0.003, q, 0), { is: 'glaze', of: 'paper', c }, { at: [x, h, z], turn: [0, a, 0] })
      b.put(plankAt(0.003, t / 2, 0, w - 0.004, t / 2 - 0.004, q - 0.004, 0), { is: 'glaze', of: 'paper', c: hex('#eadfc4') }, { at: [x, h, z], turn: [0, a, 0] })
      b.put(plankAt(0, t - 0.003, 0, w, 0.003, q, 0), { is: 'glaze', of: 'paper', c }, { at: [x, h, z], turn: [0, a, 0] })
      b.put(plankAt(-w + 0.002, t / 2, 0, 0.003, t / 2, q, 0), { is: 'glaze', of: 'paper', c }, { at: [x, h, z], turn: [0, a, 0] })
      h += t - 0.0005
    }
  } else if (kind === 'box') {
    const s = fit(0.12, 0.13)
    const c: Finish = d.yes(0.5) ? D.wood : { is: 'paint', c: hex(d.pick(tones)) }
    b.put(plankAt(x, y + 0.04 * s, z, 0.09 * s, 0.04 * s, 0.062 * s, 0.004), c)
    b.put(plankAt(x, y + 0.092 * s, z, 0.094 * s, 0.013 * s, 0.066 * s, 0.004), c, { tone: 0.92 })
    b.put(plankAt(x, y + 0.076 * s, z + 0.066 * s, 0.008 * s, 0.013 * s, 0.003, 0), D.metal)
  } else if (kind === 'frame') {
    const s = Math.min(1, r / 0.09, high / 0.24)
    const [w, h] = [0.075 * s, 0.1 * s]
    const way = { at: [x, y + h * 0.985, z - 0.01] as V3, turn: [-0.2, 0, 0] as V3 }
    b.put(plank(-w, w, -h, h, -0.006, 0.006, 0.003, 'z'), d.yes(0.5) ? D.metal : D.wood, way)
    b.put(plank(-w + 0.014, w - 0.014, -h + 0.014, h - 0.014, 0, 0.0075, 0), { is: 'glaze', of: 'paper', c: pale }, way)
    b.put(turned([[0, 0], [w * 0.4, 0.001], [0, 0.0025]], 8).place([0, 0.01, 0.007], [Math.PI / 2, 0, 0]), { is: 'glaze', of: 'paper', c: hex(d.pick(tones)) }, way) // prettier-ignore
    const lean = z - 0.01 - Math.tan(0.2) * h * 0.3
    b.put(sweep([[x, y + 0.001, lean - 0.05 * s], [x, y + h * 1.28, lean - 0.003]], () => [[0.012, -0.003], [0.012, 0.003], [-0.012, 0.003], [-0.012, -0.003]], { up: [0, 0, 1] }), D.wood) // prettier-ignore
  } else if (kind === 'candle') {
    const h = Math.min(high * 0.55, d.in(0.07, 0.2))
    b.put(turned([[0.042, 0], [0.042, 0.008], [0.012, 0.016], [0.009, h * 0.5], [0.014, h * 0.6], [0.009, h * 0.9], [0.022, h]].map(([q, t]): P2 => [q * Math.min(1, r / 0.045), t]), 8).place([x, y, z]), D.metal) // prettier-ignore
    b.put(rod([x, y + h - 0.002, z], [x, y + h + 0.09, z], 0.011, { seg: 7 }), { is: 'glaze', c: pale })
    b.put(turned([[0, -0.004], [0.006, 0.006], [0, 0.024]], 5).place([x, y + h + 0.09, z]), { is: 'glow', c: hex('#ffc860') }) // prettier-ignore
  } else if (kind === 'clock') {
    const s = Math.min(1, r / 0.09, high / 0.2)
    b.put(plankAt(x, y + 0.011 * s, z, 0.085 * s, 0.011 * s, 0.04 * s, 0.003), D.wood)
    b.put(sweep([[x, y + 0.1 * s, z - 0.03 * s], [x, y + 0.1 * s, z + 0.03 * s]], () => circle(0.08 * s, 14), { round: true }), D.wood, { up: true }) // prettier-ignore
    face(b, D, [x, y + 0.1 * s, z + 0.0305 * s], 0.066 * s, d.of('face'))
  } else if (kind === 'cup' || kind === 'tea') {
    const c: Finish = { is: 'glaze', c: hex(d.pick([D.plan.accent, D.plan.cloth, '#f4eee2'])) }
    const cup = (cx: number, cz: number, q: number) => {
      b.put(turned([[q * 1.5, 0], [q * 1.75, 0.006], [q * 0.9, 0.005], [q * 0.9, 0.0055]].slice(0, 3) as P2[], 10).place([cx, y, cz]), { is: 'glaze', c: pale }) // prettier-ignore
      vessel(b, q * 1.9, 'jar', c, { at: [cx, y + 0.003, cz], seg: 8, wide: 1.45 })
      b.put(pipe([[cx + q * 0.9, y + q * 1.45, cz], [cx + q * 1.5, y + q * 1.3, cz], [cx + q * 1.45, y + q * 0.75, cz], [cx + q * 0.95, y + q * 0.6, cz]], q * 0.13, 4), c) // prettier-ignore
    }
    if (kind === 'cup' || r < 0.155) cup(x, z, Math.min(0.03, r / 1.8))
    else {
      const q = 0.062
      b.put(turned([[0.04, 0], [q, 0.03], [q * 1.02, 0.062], [q * 0.5, 0.1], [q * 0.5, 0.106], [0.01, 0.12], [0.014, 0.134], [0, 0.142]], b.seg(10)).place([x - 0.05, y, z]), c) // prettier-ignore
      b.put(
        pipe(
          [
            [x - 0.05 - q * 0.9, y + 0.05, z],
            [x - 0.05 - q * 1.45, y + 0.075, z],
            [x - 0.05 - q * 1.7, y + 0.11, z],
          ],
          [0.014, 0.009, 0.007],
          5,
        ),
        c,
      )
      b.put(
        pipe(
          [
            [x - 0.05 + q * 0.7, y + 0.09, z],
            [x - 0.05 + q * 1.4, y + 0.09, z],
            [x - 0.05 + q * 1.4, y + 0.045, z],
            [x - 0.05 + q * 0.9, y + 0.032, z],
          ],
          0.006,
          5,
        ),
        c,
      )
      cup(x + 0.085, z + 0.04, 0.026)
    }
  } else if (kind === 'globe') {
    const q = Math.min(0.1, r * 0.8, high * 0.36)
    b.put(turned([[q * 0.65, 0], [q * 0.65, q * 0.12], [q * 0.16, q * 0.24], [q * 0.12, q * 0.72]], 10).place([x, y, z]), D.wood) // prettier-ignore
    const ball = turned(steps(-1, 1, b.fine ? 9 : 7).map((t): P2 => [q * Math.sqrt(Math.max(0, 1 - t * t)), q * t]), b.seg(12)) // prettier-ignore
    for (let k = 0; k < ball.count; k++) ball.m[k] = d() < 0.42 ? 1 : 0
    b.put(ball.place([0, 0, 0], [0, 0, 0.4]), { is: 'glaze', c: hex('#5f9db0'), c2: hex('#a9b56a') }, { at: [x, y + q * 1.62, z] })
    b.put(sweep(steps(-1.9, 1.2, 8).map((a): V3 => [x + Math.cos(a) * q * 1.1, y + q * 1.62 + Math.sin(a) * q * 1.1, z]), () => circle(q * 0.05, 4), { round: true, up: [0, 0, 1] }), D.metal) // prettier-ignore
  } else if (kind === 'lantern') {
    const s = Math.min(1, r / 0.075, high / 0.28)
    lanternAt(b, D, [x, y, z], s)
  } else if (kind === 'loaf') {
    const s = Math.min(1, r / 0.14)
    b.put(plankAt(x, y + 0.008, z, 0.14 * s, 0.008, 0.08 * s, 0.003), D.wood)
    const l = pillow(0.11 * s, 0.075 * s, 0.055 * s, { nx: 6, nz: 4, square: 2.6, under: 0.35, corner: 0.2 })
    for (let k = 0; k < l.count; k++) l.m[k] = l.p[k * 3 + 1] > 0.05 * s && k % 2 ? 0.8 : 0
    b.put(l, { is: 'glaze', of: 'food', c: hex('#b8703a'), c2: hex('#e8c48a') }, { at: [x, y + 0.04 * s, z], plain: true })
  } else if (kind === 'soap') {
    vessel(b, Math.min(0.13, high), 'jar', f, { at: [x, y, z], seg: 8, wide: 0.75 })
    b.put(
      pipe(
        [
          [x, y + 0.11, z],
          [x, y + 0.15, z],
          [x, y + 0.152, z + 0.035],
        ],
        0.005,
        5,
      ),
      D.metal,
    )
  } else if (kind === 'towels') {
    const s = Math.min(1, r / 0.14)
    for (let k = 0; k < 3; k++) b.put(pillow(0.13 * s, 0.026, 0.09 * s, { nx: 4, nz: 4, square: 7 }).place([x, y + 0.022 + k * 0.044, z]), k === 1 ? D.accent : k ? D.linen : D.cloth.is === 'leather' ? D.second : D.cloth, { plain: true }) // prettier-ignore
  } else if (kind === 'radio') {
    const s = Math.min(1, r / 0.15)
    b.put(plank(x - 0.14 * s, x + 0.14 * s, y, y + 0.16 * s, z - 0.05 * s, z + 0.05 * s, 0.012, 'z'), D.wood)
    b.put(plankAt(x - 0.04 * s, y + 0.085 * s, z + 0.05 * s, 0.075 * s, 0.05 * s, 0.003, 0.002, 'z'), { is: 'glaze', c: hex('#d9c9a4') })
    for (const q of [0.11, 0.055]) b.put(turned([[0.014 * s, 0], [0.013 * s, 0.012], [0, 0.013]], 8).place([x + 0.085 * s, y + q * s, z + 0.049 * s], [Math.PI / 2, 0, 0]), D.metal) // prettier-ignore
  } else if (kind === 'bust') {
    // a carved head on a block, plain and pale
    const s = Math.min(1, r / 0.09, high / 0.3)
    const g: Finish = { is: 'stone', c: hex('#ebe4d8') }
    b.put(plankAt(x, y + 0.03 * s, z, 0.05 * s, 0.03 * s, 0.05 * s, 0.004), g, { tone: 0.8 })
    b.put(turned([[0.045, 0.05], [0.08, 0.1], [0.07, 0.135], [0.03, 0.15], [0.03, 0.18], [0.05, 0.21], [0.056, 0.245], [0.035, 0.285], [0, 0.295]].map(([q, t]): P2 => [q * s, t * s]), 9).place([x, y, z], [0, 0, 0], [1, 1, 0.82]), g) // prettier-ignore
  }
}
export function bowl(b: Bench, f: Finish, at: V3, w: number) {
  b.put(turned([[w * 0.42, 0], [w * 0.5, w * 0.06], [w * 0.92, w * 0.42], [w, w * 0.62], [w * 0.9, w * 0.6], [w * 0.45, w * 0.22], [0, w * 0.18]], b.seg(12)).place(at), f) // prettier-ignore
}
export type Dial = { /** only its hours and hands, on what is behind it */ bare?: boolean; /** a ring round it */ rim?: boolean; /** broad bars for the hours */ bars?: boolean }
/** A clock's face: its hours marked one way or another, its hands at an hour of its own. */
export function face(b: Bench, D: Design, at: V3, r: number, d: Dice, o: Dial = {}) {
  const night = !o.bare && !o.bars && d.of('dark').yes(0.2)
  const back = hex(night ? '#3a4048' : d.of('back').pick(['#f6f0e2', '#f6f0e2', '#fbf8f0', '#efe2c0', mixHex(D.plan.second)]))
  if (!o.bare) b.put(turned([[r, -0.003], [r, 0.003], [r * 0.96, 0.005], [0, 0.005]], b.seg(18)).place([0, 0, 0], [Math.PI / 2, 0, 0]), { is: 'glaze', c: back }, { at }) // prettier-ignore
  const ink: Finish = { is: 'glaze', c: hex(night ? '#f4ecd8' : '#33302c') }
  const way = o.bars ? 'bars' : d.of('hours').pick(['ticks', 'dots', 'four', 'ticks', 'bars'])
  for (let k = 0; k < 12; k++) {
    if (way === 'four' && k % 3) continue
    const a = (k / 12) * Math.PI * 2
    if (way === 'dots') {
      b.put(turned([[r * (k % 3 ? 0.035 : 0.055), 0], [0, 0.002]], 6), ink, { at: [at[0] + Math.sin(a) * r * 0.82, at[1] + Math.cos(a) * r * 0.82, at[2] + 0.0045], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
      continue
    }
    const l = way === 'bars' ? (k % 3 ? 0.12 : 0.22) : k % 3 ? 0.05 : way === 'four' ? 0.2 : 0.11
    const w = way === 'bars' ? 0.036 : k % 3 ? 0.018 : 0.028
    b.put(plankAt(0, r * (0.9 - l / 2), 0.0055, r * w, (r * l) / 2, 0.0012, 0), ink, { at, turn: [0, 0, -a] })
  }
  const time = d.of('time').in(0, 12)
  const hand: Finish = D.look.id === 'play' ? { is: 'glaze', c: hex('#d8452f') } : ink
  for (const [a, l, w] of [[time / 12, 0.5, 0.036], [time % 1, 0.74, 0.024]] as const) b.put(plankAt(0, r * (l / 2 - 0.06), 0.0075 + (w < 0.03 ? 0.0012 : 0), r * w, (r * l) / 2 + r * 0.06, 0.0015, 0), hand, { at, turn: [0, 0, -a * Math.PI * 2] }) // prettier-ignore
  b.put(turned([[r * 0.06, 0], [r * 0.05, 0.005], [0, 0.006]], 7).place([0, 0, 0.0055], [Math.PI / 2, 0, 0]), D.metal, { at }) // prettier-ignore
  if (o.rim) b.put(turned([[r * 1.06, -0.003], [r * 1.05, 0.007], [r * 0.98, 0.0075], [r * 0.975, 0.004]], b.seg(18)).place([0, 0, 0], [Math.PI / 2, 0, 0]), D.metal, { at }) // prettier-ignore
}
const mixHex = (h: string) => '#' + mixed(hex(h), [1, 1, 1], 0.6).map((v) => Math.round(255 * v ** (1 / 2.2)).toString(16).padStart(2, '0')).join('') // prettier-ignore
export function lanternAt(b: Bench, D: Design, [x, y, z]: V3, s: number) {
  b.put(turned([[0.07 * s, 0], [0.07 * s, 0.012 * s], [0.055 * s, 0.022 * s], [0, 0.022 * s]], 8).place([x, y, z]), D.metal) // prettier-ignore
  b.put(turned([[0.046 * s, 0.018 * s], [0.052 * s, 0.09 * s], [0.04 * s, 0.17 * s]], 8).place([x, y, z]), { is: 'glow', c: hex('#ffdf9a') }) // prettier-ignore
  for (let k = 0; k < 4; k++) {
    const [c, q] = [Math.cos(k * 1.5708 + 0.785) * 0.056 * s, Math.sin(k * 1.5708 + 0.785) * 0.056 * s]
    b.put(rod([x + c, y + 0.015 * s, z + q], [x + c, y + 0.18 * s, z + q], 0.0035 * s, { seg: 4 }), D.metal)
  }
  b.put(turned([[0.066 * s, 0.168 * s], [0.07 * s, 0.178 * s], [0.03 * s, 0.215 * s], [0.012 * s, 0.24 * s], [0, 0.242 * s]], 8).place([x, y, z]), D.metal) // prettier-ignore
  b.put(sweep(Array.from({ length: 8 }, (_, k): V3 => [x + Math.sin(k * 0.7854) * 0.022 * s, y + 0.258 * s + Math.cos(k * 0.7854) * 0.022 * s, z]), () => circle(0.0035 * s, 4), { ring: true, round: true, up: [0, 0, 1] }), D.metal) // prettier-ignore
}
/** A flower pot, its earth in it. */
export function pot(b: Bench, d: Dice, D: Design, at: V3, r: number, h: number, kind = d.pick(['clay', 'glaze', 'basket', 'square', 'foot'])) {
  const glaze: Finish = { is: 'glaze', c: hex(d.pick([D.plan.accent, D.plan.cloth, '#efe8da', '#efe8da', '#4a5a5c'])) }
  const f = kind === 'clay' ? clay : glaze
  const earth: Finish = { is: 'cloth', of: 'earth', c: hex('#4a3526') }
  if (kind === 'square') {
    b.put(plank(-r * 0.94, r * 0.94, 0, h, -r * 0.94, r * 0.94, 0.006), f, { at })
    b.put(plank(-r * 0.8, r * 0.8, h - 0.004, h + 0.002, -r * 0.8, r * 0.8, 0), earth, { at })
    return
  }
  if (kind === 'basket') {
    const s = turned([[r * 0.8, 0], [r * 1.02, h * 0.25], [r * 1.04, h * 0.5], [r * 0.98, h * 0.75], [r * 0.92, h], [r * 0.8, h * 0.98], [r * 0.78, h * 0.86], [0, h * 0.86]], b.seg(12)) // prettier-ignore
    const n = b.seg(12)
    for (let k = 0; k < n * 5; k++) s.m[k] = (Math.floor(k / n) + (k % n)) % 2 ? 0.9 : 0
    b.put(s, D.straw, { at, plain: true })
    b.put(turned([[r * 0.8, h * 0.8], [r * 0.79, h * 0.9], [0, h * 0.93]], 10), earth, { at }) // prettier-ignore
    return
  }
  const p: P2[] = kind === 'clay' ? [[0.7, 0], [0.92, 0.76], [1.04, 0.77], [1.06, 0.97], [1, 1], [0.86, 1], [0.84, 0.88], [0, 0.88]] : kind === 'foot' ? [[0.5, 0], [0.46, 0.1], [0.9, 0.3], [1.02, 0.6], [0.98, 1], [0.86, 1], [0.84, 0.88], [0, 0.88]] : [[0.72, 0], [0.8, 0.03], [1, 0.5], [1, 0.97], [0.96, 1], [0.86, 1], [0.84, 0.88], [0, 0.88]] // prettier-ignore
  b.put(turned(p.map(([q, t]) => [q * r, t * h]), b.seg(14)), f, { at }) // prettier-ignore
  b.put(turned([[r * 0.84, h * 0.86], [r * 0.6, h * 0.92], [0, h * 0.94]], b.seg(10)), earth, { at }) // prettier-ignore
}
export type Set = 'living' | 'kitchen' | 'bed' | 'desk' | 'bath' | 'table' | 'cafe'
const SETS: Record<Set, SmallKind[]> = {
  living: [
    'flowers',
    'stack',
    'vase',
    'candle',
    'frame',
    'plant',
    'bowl',
    'clock',
    'box',
    'jug',
    'bust',
    'radio',
    'openbook',
    'cactus',
    'hourglass',
    'boat',
    'bird',
    'shell',
    'camera',
    'gramophone',
    'letters',
  ],
  kitchen: ['jug', 'loaf', 'fruit', 'jar', 'jar', 'bottle', 'tea', 'plant', 'bowl', 'stack', 'teapot', 'scales', 'slice', 'cactus'],
  bed: ['stack', 'candle', 'flowers', 'cup', 'clock', 'frame', 'plant', 'openbook', 'glasses', 'shell', 'letters'],
  desk: ['stack', 'globe', 'lantern', 'plant', 'jar', 'cup', 'frame', 'clock', 'pencils', 'letters', 'openbook', 'phone', 'typewriter', 'camera', 'cactus', 'glasses', 'hourglass'],
  bath: ['soap', 'towels', 'plant', 'candle', 'jar', 'vase', 'shell', 'bottle', 'cactus'],
  table: ['flowers', 'fruit', 'jug', 'candle', 'tea', 'loaf', 'bowl', 'teapot', 'slice', 'openbook', 'letters'],
  cafe: ['flowers', 'cup', 'tea', 'candle', 'jar', 'slice', 'teapot', 'cactus'],
}
/** How much room each asks (m round its middle), at its ease. */
const WIDE: Partial<Record<SmallKind, number>> = {
  flowers: 0.12,
  plant: 0.13,
  tea: 0.16,
  stack: 0.13,
  fruit: 0.14,
  bowl: 0.13,
  loaf: 0.15,
  radio: 0.15,
  towels: 0.14,
  candle: 0.05,
  cup: 0.055,
  soap: 0.05,
  bottle: 0.05,
  jar: 0.06,
  frame: 0.09,
}
/** A few things on a surface (from x0 to x1, z0 to z1, at y), none over its edge, none through another. */
export function dress(b: Bench, D: Design, d: Dice, set: Set, at: { x0: number; x1: number; z0: number; z1: number; y: number; high?: number }, n = 3, only?: readonly SmallKind[]) {
  const put: [number, number, number][] = []
  const kinds = [...(only ?? SETS[set])]
  const [w, h] = [at.x1 - at.x0, at.z1 - at.z0]
  for (let k = 0; k < n && kinds.length; k++) {
    const kind = kinds.splice(Math.floor(d() * kinds.length), 1)[0]
    for (let i = kinds.length - 1; i >= 0; i--) if (kinds[i] === kind) kinds.splice(i, 1)
    const r = Math.min((BITS as string[]).includes(kind) ? bitSize(kind as BitKind)[0] : (WIDE[kind] ?? 0.1), w / 2, h / 2)
    if (r < 0.035) return
    for (let t = 0; t < 8; t++) {
      // (tall things to the back, as a hand puts them)
      const x = at.x0 + r + (w - 2 * r) * d()
      const z = at.z0 + r + (h - 2 * r) * Math.min(1, d() * 0.8)
      if (put.some(([a, c, q]) => Math.hypot(a - x, c - z) < q + r + 0.02)) continue
      put.push([x, z, r])
      thing(b, D, d.of(`small ${k}`), kind, [x, at.y, z], r, at.high ?? 0.5)
      break
    }
  }
}
