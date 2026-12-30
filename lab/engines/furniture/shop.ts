import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, mixed, type Bench, type Finish } from './bench'
import { board, circle, oval, pipe, plank, plankAt, post, rod, squared, steps, sweep, turned } from './form'
import { crestBoard, front, legs, tableTop } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { bowl, dress, leaf, thing, vessel } from './small'

// A shop's and a café's: the counter one pays at, crates of what grew, shelves of jars, the coffee machine and its cakes.
// One stands behind a counter (−z) and is served from its front (+z). A bar's counter and shelves are the café's, asked
// `of: 'bar'`: taps and glasses on the one, bottles on the others; and the music for a party.

type P2 = [number, number]
const black: Finish = { is: 'glaze', c: hex('#2e2f31') }

/** What grew, by the crate: its colour, how big, its shape. */
const CROPS: [c: string, c2: string, r: number, long: number, leaf?: string][] = [
  ['#d8452f', '#e2603a', 0.036, 0.92], // apples
  ['#ef9434', '#f2a84a', 0.038, 1],
  ['#e2782e', '#ea8a3c', 0.022, 3.1, '#6b9448'], // carrots
  ['#d9b47a', '#c99f62', 0.036, 1.3], // potatoes
  ['#7a3f6a', '#8a4a78', 0.036, 1.5, '#5f8048'], // aubergines
  ['#8fae4a', '#a5c05c', 0.055, 0.94], // cabbages
  ['#f0cf4a', '#f4dc6a', 0.034, 1.25], // lemons
  ['#d8402f', '#c93a34', 0.032, 0.86, '#5f8a45'], // tomatoes
]
/** A crate of slats, full: its foot at y 0, tilted by whoever puts it down. */
export function crate(b: Bench, D: Design, d: Dice, hx: number, hz: number, h: number, what: number, way: { at: V3; turn?: V3 }, most = 14) {
  const f = D.frame.is === 'paint' && d.yes(0.3) ? D.frame : D.wood
  const B = b.side(`crate ${way.at.join()}`)
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) {
      if (s > 0 && (k || !way.turn)) B.put(plankAt(0, h * (0.24 + k * 0.52), s * (hz - 0.006), hx, h * 0.2, 0.006, 0, 'z'), f)
      if (k) B.put(plankAt(s * (hx - 0.006), h * (0.24 + k * 0.52), 0, 0.006, h * 0.2, hz - 0.01, 0), f)
    }
    B.put(plankAt(s * (hx - 0.016), h / 2, hz - 0.014, 0.009, h / 2, 0.01, 0), f, { up: true, tone: 0.86 })
  }
  const [c, c2, r0, long, green] = CROPS[what % CROPS.length]
  const [rx, rz] = [r0 * Math.max(1, long * 0.72), r0]
  // what lies under the ones one sees
  B.put(plankAt(0, h * 0.42, 0, hx - 0.008, h * 0.42, hz - 0.008, 0), { is: 'glaze', of: 'food', c: lit(hex(c), 0.62) })
  let [m, n] = [Math.max(2, Math.round((hx - 0.014) / rx)), Math.max(2, Math.round((hz - 0.014) / rz))]
  const less = Math.min(1, Math.sqrt(most / (m * n)))
  m = Math.max(2, Math.round(m * less))
  n = Math.max(2, Math.round(n * less))
  const grow = Math.min(1.45, 1 / less)
  const [sx, sz] = [((hx - 0.014) * 2) / m, ((hz - 0.014) * 2) / n]
  const r = r0 * grow
  const seg = r > 0.05 ? 7 : 6
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const at: V3 = [-hx + 0.014 + (i + 0.5) * sx + d.bell() * 0.004, h * 0.8 + r * 0.1 + d.bell() * r * 0.2, -hz + 0.014 + (j + 0.5) * sz + d.bell() * 0.004]
      const f2: Finish = { is: 'glaze', of: 'food', c: mixed(hex(c), hex(c2), d()) }
      const p: P2[] = long > 2 ? [[0, -1], [0.7, -0.4], [0.95, 0.72], [0, 0.95]] : [[0, -0.86], [0.92, -0.4], [0.9, 0.42], [0, 0.82]] // prettier-ignore
      B.put(turned(p.map(([q, y]) => [q * r, y * r * long]), seg), f2, { at, turn: long > 1.2 ? [0, d.bell() * 0.5, Math.PI / 2 + d.bell() * 0.3] : [d.bell(), d() * 3, d.bell()], plain: true }) // prettier-ignore
      if (green && (i + j) % 3 === 0)
        B.put(
          leaf(r * (long > 2 ? 2.6 : 1.1), r * 0.8, 0.5, 0.1, 0.5),
          { is: 'glaze', of: 'leaf', c: hex(green) },
          { at: [at[0] - (long > 1.2 ? r * long * 0.62 : 0), at[1] + (long > 1.2 ? 0 : r * 0.5), at[2]], turn: [0, long > 1.2 ? -1.57 : d() * 6, 0], plain: true },
        )
    }
  for (const s of Object.values(B.s)) s.place(way.at, way.turn)
  b.take(B)
}
/** Crates on two or three steps, a sign over them. */
function crates(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const d = b.d.of('crates')
  const rows = 2
  const across = a.w > 1.2 ? 3 : 2
  const w = (a.w - 0.07) / across
  const deep = a.d / rows
  const tilt = 0.32
  const y0 = 0.34
  // the frame: two sides, boards for the crates to lean on
  const at = (k: number): [number, number] => [y0 + k * 0.26, hz - 0.012 - k * (deep - 0.012)]
  for (const s of [-1, 1]) {
    const X = s * (hx - 0.018)
    b.put(post(X, hz - 0.03, 0, y0 + 0.05, 0.018, 0.022), f, { up: true })
    b.put(post(X, -hz + 0.03, 0, a.extra ? a.h : y0 + 0.62, 0.018, 0.022), f, { up: true })
    b.put(sweep([[X, y0 + 0.01, hz - 0.02], [X, y0 + 0.59, -hz + 0.03]], () => [[0.014, -0.02], [0.014, 0.02], [-0.014, 0.02], [-0.014, -0.02]]), f) // prettier-ignore
    b.put(plankAt(X, 0.16, 0, 0.012, 0.018, hz - 0.03, 0.003), f)
  }
  b.put(plankAt(0, 0.16, -hz + 0.05, hx - 0.02, 0.018, 0.012, 0.003), f)
  let what = Math.floor(d() * CROPS.length)
  for (let k = 0; k < rows; k++) {
    const [y, z] = at(k)
    b.put(plankAt(0, 0.028, z - 0.006, hx - 0.012, 0.04, 0.009, 0.004, 'z'), f, { at: [0, y, 0] })
    b.put(plankAt(0, y + Math.sin(tilt) * deep * 0.94, z - deep * 0.9, hx - 0.012, 0.02, 0.012, 0.003), f)
    for (const s of [-1, 1]) b.put(sweep([[s * (hx - 0.018), y - 0.004, z + 0.004], [s * (hx - 0.018), y + Math.sin(tilt) * deep * 0.94, z - deep * 0.95]], () => [[0.013, -0.018], [0.013, 0.018], [-0.013, 0.018], [-0.013, -0.018]]), f) // prettier-ignore
    for (let i = 0; i < across; i++) {
      crate(
        b,
        D,
        d.of(`${k} ${i}`),
        w / 2 - 0.006,
        deep / 2 - 0.012,
        0.13,
        what,
        { at: [-a.w / 2 + 0.035 + (i + 0.5) * w, y + 0.012 + Math.sin(tilt) * deep * 0.46, z - 0.002 - deep * 0.48], turn: [tilt, 0, 0] },
        across === 3 ? 11 : 16,
      )
      what += 1 + Math.floor(d() * 2)
    }
  }
  if (a.extra) {
    // a striped awning over it
    const [n, e] = [Math.round(a.w / 0.13) | 1, 0.03]
    const sw = (a.w + 0.12) / n
    const cloth = D.cloth.is === 'leather' ? D.accent : D.cloth
    for (let k = 0; k < n; k++) {
      const x = -hx - 0.06 + (k + 0.5) * sw
      const c = k % 2 ? D.linen : cloth
      b.put(
        plank(x - sw / 2, x + sw / 2, -0.005, 0.005, -hz - e, hz + 0.1, 0).warp((u, v, z) => [u, v + a.h + 0.0 - ((z + hz + e) / (2 * hz + 0.13)) * 0.3, z]),
        c,
        { plain: true },
      )
      b.put(turned([[0, 0], [sw / 2, 0.004], [sw / 2, 0.008]], 8), c, { at: [x, a.h - 0.302, hz + 0.099], turn: [0, 0, 0], scale: [1, 1, 0.02], plain: true }) // prettier-ignore
      b.put(board((i) => [[sw / 2 - i, -0.05], [sw / 2 - i, 0], ...steps(0, Math.PI, 5).map((t): P2 => [Math.cos(t) * (sw / 2 - i), Math.sin(t) * 0.05]), [-sw / 2 + i, -0.05]] as P2[], [[0, -0.004], [0, 0.004]]), c, { at: [x, a.h - 0.34, hz + 0.099], turn: [Math.PI / 2, 0, 0], plain: true }) // prettier-ignore
    }
    for (const s of [-1, 1]) b.put(rod([s * (hx - 0.018), a.h - 0.42, -hz + 0.05], [s * (hx - 0.018), a.h - 0.3, hz + 0.08], 0.008, { seg: 5 }), D.metal)
  }
  b.solid(-hx, hx, 0, y0 + 0.5, -hz, hz)
}
/** The body of a shop's counter: panels to the front, its top a worktop. Returns what one may put on it. */
function body(b: Bench, D: Design, hx: number, hz: number, h: number) {
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const z = hz - 0.05
  b.put(plank(-hx + 0.05, hx - 0.05, 0, 0.09, -hz + 0.04, z - 0.03, 0), f, { tone: 0.55 })
  b.put(plank(-hx + 0.02, hx - 0.02, 0.08, h - 0.03, -hz + 0.02, z, 0.006, 'z', true), f, { up: true, tone: 0.92 })
  const n = Math.max(2, Math.round((2 * hx) / 0.55))
  const w = (2 * hx - 0.06) / n
  for (let k = 0; k < n; k++)
    front(b, D, -hx + 0.03 + k * w, -hx + 0.03 + (k + 1) * w, 0.1, h - 0.05, z - 0.002, { hand: 'no', kind: D.door === 'glass' || D.door === 'flat' || D.door === 'lattice' ? 'framed' : D.door, f })
  // behind it: shelves to keep things on
  b.put(plank(-hx + 0.06, hx - 0.06, 0.14, h - 0.1, -hz + 0.016, -hz + 0.024, 0), f, { tone: 0.4 })
  b.put(plankAt(0, h * 0.5, -hz + 0.03, hx - 0.05, 0.01, 0.03, 0.003), f)
  const { room } = tableTop(b, D, hx, hz, h, {
    top: D.top === 'planks' ? 'planks' : D.soft > 0.8 ? 'soft' : 'plain',
    f: D.stone && b.d.of('stone').yes(0.35) ? D.stone : D.wood,
    thick: 0.04,
    corner: 0.06,
  })
  b.solid(-hx, hx, 0, h, -hz, hz).mark('top', [0, h, 0], { room })
}
function till(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  body(b, D, hx, hz, h)
  const y = h - 0.0008
  const x = hx - 0.3
  const old = !['modern', 'scandi', 'industrial', 'japanese'].includes(D.look.id)
  // the till, its keys to the one behind
  if (old) {
    const c: Finish = D.look.id === 'royal' || D.look.id === 'deco' || D.look.id === 'classic' ? D.metal : { is: 'glaze', c: hex(D.plan.accent) }
    b.put(plankAt(x, y + 0.045, 0, 0.17, 0.045, 0.17, 0.008), D.wood)
    b.put(plankAt(x, y + 0.045, -0.172, 0.1, 0.004, 0.006, 0), D.metal)
    b.put(sweep([[x - 0.155, y + 0.17, 0.01], [x + 0.155, y + 0.17, 0.01]], () => [[-0.15, -0.085], [0.15, -0.085], [0.14, 0.03], [0.09, 0.1], [0, 0.125], [-0.06, 0.1], [-0.13, 0.0]].map(([p, q]): P2 => [p, q]), { up: [0, 1, 0] }), c) // prettier-ignore
    b.put(plankAt(x, y + 0.34, 0.03, 0.11, 0.05, 0.022, 0.012, 'z'), c)
    for (const g of [-1, 1]) b.put(plankAt(x, y + 0.34, 0.03 + g * 0.021, 0.09, 0.032, 0.003, 0), { is: 'glaze', of: 'paper', c: hex('#f4ecd8') })
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) b.put(turned([[0.011, -0.006], [0.0105, 0.012], [0, 0.014]], 6), { is: 'glaze', c: hex('#f4ecd8') }, { at: [x - 0.09 + i * 0.06, y + 0.2 + j * 0.045, -0.128 + j * 0.03], turn: [-1.0, 0, 0] }) // prettier-ignore
    b.put(rod([x + 0.155, y + 0.2, 0], [x + 0.2, y + 0.25, -0.05], 0.006, { seg: 5 }), D.metal)
    b.put(turned([[0, -0.016], [0.015, 0], [0, 0.016]], 7), D.dark, { at: [x + 0.2, y + 0.256, -0.054] }) // prettier-ignore
  } else {
    b.put(plankAt(x, y + 0.03, -0.02, 0.17, 0.03, 0.15, 0.006), black)
    b.put(plankAt(x, y + 0.14, 0.014, 0.018, 0.1, 0.016, 0), black)
    b.put(plankAt(0, 0, 0, 0.15, 0.1, 0.009, 0.005, 'z'), black, { at: [x, y + 0.24, 0.0], turn: [0.3, 0, 0] })
    b.put(plankAt(0, 0, -0.0085, 0.138, 0.088, 0.002, 0), { is: 'glow', c: hex('#8fc4c8') }, { at: [x, y + 0.24, 0.0], turn: [0.3, 0, 0] })
  }
  if (a.dressed) {
    if (a.w > 1.3) scales(b, D, [x - 0.48, y, 0.02])
    dress(b, D, b.d.of('dress'), 'kitchen', { x0: -hx + 0.06, x1: Math.max(-hx + 0.3, x - (a.w > 1.3 ? 0.72 : 0.24)), z0: -hz + 0.06, z1: hz - 0.08, y: h, high: 0.34 }, a.w > 1.6 ? 3 : 2)
  }
}
/** A pair of scales, weighing. */
function scales(b: Bench, D: Design, [x, y, z]: V3) {
  const c: Finish = { is: 'glaze', c: hex(D.plan.cloth) }
  b.put(sweep([[x, y, z], [x, y + 0.06, z], [x, y + 0.17, z], [x, y + 0.19, z]], (k) => circle([0.11, 0.1, 0.06, 0.04][k], b.seg(12), [0.08, 0.075, 0.05, 0.03][k]), { round: true, up: [0, 0, 1] }), c) // prettier-ignore
  b.put(turned([[0.05, 0], [0.05, 0.004], [0, 0.0045]], b.seg(14)), { is: 'glaze', c: hex('#f6f0e2') }, { at: [x, y + 0.1, z + 0.06], turn: [1.25, 0, 0] }) // prettier-ignore
  b.put(plankAt(0, 0.018, 0.006, 0.002, 0.022, 0.0012, 0), { is: 'glaze', c: hex('#c4452f') }, { at: [x, y + 0.1, z + 0.061], turn: [-0.32, 0, -0.5] })
  b.put(turned([[0.02, 0.18], [0.02, 0.2], [0.1, 0.208], [0.14, 0.232], [0.135, 0.234], [0.09, 0.214], [0, 0.212]], b.seg(14)), D.metal, { at: [x, y, z] }) // prettier-ignore
}
/** A café's counter: the machine, cups, cakes under a glass. */
function cafe(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  body(b, D, hx, hz, h)
  if (a.of === 'bar') return void taps(b, D, a).mark('top', [hx * 0.3, h, 0], { room: [hx * 0.4, hz - 0.05] })
  const y = h - 0.0008
  const x = -hx + 0.4
  // the machine, its works to the one behind, cups warming on it
  const c: Finish = D.look.id === 'royal' || D.look.id === 'deco' ? D.metal : { is: 'glaze', c: hex(D.plan.accent) }
  const steel: Finish = { is: 'metal', c: hex('#c3c6c6') }
  for (const s of [-1, 1]) for (const z of [-0.13, 0.13]) b.put(rod([x + s * 0.22, y, z], [x + s * 0.22, y + 0.04, z], 0.014, { seg: 6 }), D.dark)
  b.put(plankAt(x, y + 0.06, 0, 0.27, 0.025, 0.18, 0.008), steel)
  b.put(plankAt(x, y + 0.2, 0.06, 0.26, 0.13, 0.11, 0.02, 'z', true), c)
  b.put(plankAt(x, y + 0.36, -0.01, 0.275, 0.045, 0.18, 0.016), c)
  b.put(plankAt(x, y + 0.408, -0.01, 0.255, 0.006, 0.16, 0.002), steel)
  b.put(plankAt(x, y + 0.2, 0.171, 0.17, 0.03, 0.004, 0.003, 'z'), D.metal)
  for (const s of [-1, 1]) {
    b.put(turned([[0.034, 0.285], [0.036, 0.29], [0.036, 0.322]], b.seg(10)), steel, { at: [x + s * 0.12, y, -0.1] }) // prettier-ignore
    b.put(rod([x + s * 0.12, y + 0.29, -0.12], [x + s * 0.12, y + 0.28, -0.25], 0.0105, { seg: 6 }), D.dark)
    b.put(
      pipe(
        [
          [x + s * 0.24, y + 0.32, -0.15],
          [x + s * 0.262, y + 0.25, -0.19],
          [x + s * 0.262, y + 0.14, -0.2],
        ],
        0.005,
        5,
      ),
      steel,
    )
    for (const k of [0, 1, 2])
      vessel(b, 0.06, 'jar', { is: 'glaze', c: hex(k % 2 ? '#f6f0e4' : D.plan.cloth) }, { at: [x + s * (0.05 + k * 0.075), y + 0.4135, (k % 2) * 0.05 - 0.05], seg: 7, wide: 1.3 })
  }
  b.mark('top', [hx * 0.4, h, 0], { room: [hx * 0.5, hz - 0.05] })
  if (!a.dressed) return
  const d = b.d.of('cakes')
  const spots = Math.max(1, Math.min(3, Math.floor((a.w - 0.85) / 0.36)))
  for (let k = 0; k < spots; k++) {
    const at: V3 = [x + 0.5 + k * 0.36, y, 0.04]
    if (k % 2 === 0) cake(b, at, d.of(k))
    else {
      // rolls heaped in a bowl
      bowl(b, { is: 'glaze', c: hex(D.plan.second) }, at, 0.13)
      for (let i = 0; i < 6; i++) b.put(turned([[0, -0.03], [0.042, -0.012], [0.045, 0.01], [0.024, 0.03], [0, 0.034]], 8), { is: 'glaze', of: 'food', c: hex(i % 2 ? '#c98a4a' : '#d99c58') }, { at: [at[0] + Math.cos(i * 1.26) * (i < 5 ? 0.062 : 0), at[1] + (i < 5 ? 0.075 : 0.105), at[2] + Math.sin(i * 1.26) * (i < 5 ? 0.062 : 0)] }) // prettier-ignore
    }
  }
  if (x + 0.5 + spots * 0.36 < hx - 0.12) thing(b, D, d.of('last'), 'flowers', [hx - 0.13, h, 0.05], 0.11, 0.34)
}
/** What a bar's counter has on it: three taps on a column, their spouts to whoever pours, glasses upside down beside them,
 *  bottles at the other end. */
function taps(b: Bench, D: Design, a: Ask): Bench {
  const [hx, y] = [a.w / 2, a.h - 0.0008]
  const x = -hx + 0.42
  const steel: Finish = { is: 'metal', c: hex('#c3c6c6') }
  // (whoever pours stands at them, not at the counter's middle)
  b.mark('stand', [x, 0, -a.d / 2 - 0.34], { turn: 0, act: 'tap-pour', room: [0.3, 0.3] })
  b.put(plankAt(x, y + 0.008, -0.07, 0.2, 0.008, 0.09, 0.004), steel)
  b.put(rod([x, y, 0.04], [x, y + 0.34, 0.04], 0.024, { seg: b.seg(10) }), D.metal)
  b.put(rod([x - 0.17, y + 0.34, 0.04], [x + 0.17, y + 0.34, 0.04], 0.027, { seg: b.seg(10) }), D.metal)
  for (const [k, c] of [D.plan.accent, '#f0c860', D.plan.second].entries()) {
    const px = x + (k - 1) * 0.12
    b.put(pipe([[px, y + 0.34, 0.04], [px, y + 0.32, -0.05], [px, y + 0.26, -0.07]], 0.008, 6), steel) // prettier-ignore
    b.put(rod([px, y + 0.36, 0.035], [px, y + 0.48, 0.02], 0.012, { seg: 6 }), { is: 'glaze', c: hex(c) })
  }
  for (let k = 0; k < 6; k++) b.put(turned([[0.034, 0], [0.029, 0.105], [0, 0.106]], 8), { is: 'glaze', c: hex('#e3ecec') }, { at: [x + 0.36 + (k % 3) * 0.085, y, -0.11 + Math.floor(k / 3) * 0.085] }) // prettier-ignore
  const d = b.d.of('bottles')
  const n = Math.max(2, Math.min(6, Math.floor((a.w - 1.25) / 0.1)))
  for (let k = 0; k < n; k++)
    vessel(
      b,
      d.in(0.25, 0.31),
      'bottle',
      { is: 'glaze', c: mixed(hex(d.pick([D.plan.accent, D.plan.second, '#c98a3a', '#7f9a58', '#b8502f'])), hex('#4f6a4a'), 0.35) },
      { at: [hx - 0.14 - k * 0.1, y, d.in(-0.04, 0.05)], seg: 8, wide: 0.62 },
    )
  return b
}
/** The music for a party: a table with a record turning on it, a loudspeaker at each end, the records under it. */
function music(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const top = 0.8
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  legs(b, D, 'square', hx - 0.02, hz - 0.02, top - 0.03, { r: 0.022 })
  b.put(plank(-hx, hx, top - 0.03, top, -hz, hz, 0.006), D.topped)
  b.put(plankAt(0, 0.26, 0, hx - 0.04, 0.011, hz - 0.04, 0.004), f)
  // (the sleeves stand in a row, each of its own colour)
  const d = b.d.of('records')
  const tones = [D.plan.accent, D.plan.cloth, D.plan.second, '#e6d8b8', '#2e2f31', '#b8502f']
  for (let x = -hx + 0.1; x < hx - 0.1; x += 0.016 + d() * 0.012) b.put(plankAt(x, 0.262 + 0.155, 0, 0.005, 0.155, 0.155, 0), { is: 'glaze', of: 'paper', c: hex(d.pick(tones)) }, { plain: true })
  // the player: the record, its label, the arm over it
  b.put(plankAt(0, top + 0.035, 0, 0.23, 0.035, hz - 0.05, 0.008), f, { tone: 0.8 })
  b.put(turned([[0.15, 0], [0.15, 0.006], [0, 0.007]], b.seg(18)), black, { at: [-0.04, top + 0.07, 0] }) // prettier-ignore
  b.put(turned([[0.048, 0], [0.048, 0.008], [0, 0.009]], 10), { is: 'glaze', of: 'paper', c: hex(D.plan.accent) }, { at: [-0.04, top + 0.07, 0] }) // prettier-ignore
  b.put(rod([0.18, top + 0.1, -hz + 0.1], [0.07, top + 0.085, 0.05], 0.006, { seg: 5 }), { is: 'metal', c: hex('#c3c6c6') })
  b.put(turned([[0.02, 0], [0.02, 0.035], [0, 0.036]], 8), black, { at: [0.18, top + 0.07, -hz + 0.1] }) // prettier-ignore
  for (const s of [-1, 1]) {
    const x = s * (hx - 0.14)
    b.put(plankAt(x, top + 0.19, -0.02, 0.115, 0.19, hz - 0.07, 0.008), black)
    for (const [y, r] of [[0.12, 0.075], [0.29, 0.04]]) b.put(turned([[r, 0], [r * 0.7, 0.012], [0, 0.004]], b.seg(12)), { is: 'glaze', c: hex('#5a5c60') }, { at: [x, top + y, hz - 0.09], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  }
  b.solid(-hx, hx, 0, top + 0.38, -hz, hz)
}
/** A cake on a stand, a slice gone. */
export function cake(b: Bench, at: V3, d: Dice) {
  b.put(turned([[0.07, 0], [0.066, 0.008], [0.014, 0.022], [0.013, 0.08], [0.04, 0.092], [0.15, 0.098], [0.155, 0.106], [0.15, 0.11], [0, 0.106]], b.seg(16)), { is: 'glaze', c: hex('#f4eee2') }, { at }) // prettier-ignore
  const [icing, crumb] = d.pick([['#f2b8b4', '#e9c78a'], ['#6b4130', '#8a5a3c'], ['#f6ecd6', '#c98a4a'], ['#f0cf6a', '#f0dca8']]) // prettier-ignore
  const n = b.seg(14)
  const gone = 2
  const r = 0.105
  const [y0, y1] = [0.104, 0.18]
  const ring = (k: number): P2 => [Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r]
  const out: P2[] = [[0, 0], ...Array.from({ length: n - gone + 1 }, (_, k) => ring(k))]
  const cut = (i: number): P2[] => out.map(([x, z], k): P2 => (k ? [x * (1 - i / r), z * (1 - i / r)] : [x, z]))
  b.put(board(cut, [[0, y0], [0, y1 - 0.004]]), { is: 'glaze', of: 'food', c: hex(icing) }, { at }) // prettier-ignore
  b.put(board((i) => cut(i + 0.004), [[0, y1 - 0.006], [0.004, y1 + 0.004]], { soft: true }), { is: 'glaze', of: 'food', c: lit(hex(icing), 1.06) }, { at }) // prettier-ignore
  // where it was cut: its crumb, and the cream between
  for (const k of [0, n - gone]) {
    const [x, z] = ring(k)
    const t = Math.atan2(z, x)
    for (const [p, q, c] of [[0.002, 0.034, crumb], [0.034, 0.04, '#fbf4e4'], [0.04, 0.07, crumb]] as const) b.put(plank(0.002, r - 0.007, y0 + p, y0 + q, -0.002, 0.0025, 0), { is: 'glaze', of: 'food', c: hex(c) }, { at, turn: [0, -t, 0] }) // prettier-ignore
  }
  for (let k = 0; k * 2 + 1 < n - gone; k++) b.put(turned([[0, -0.012], [0.012, 0], [0, 0.014]], 6), { is: 'glaze', of: 'food', c: hex('#c8323a') }, { at: [at[0] + ring(k * 2 + 1)[0] * 0.72, at[1] + y1 + 0.01, at[2] + ring(k * 2 + 1)[1] * 0.72] }) // prettier-ignore
}
/** Tall shelves of goods in rows: jars, tins, boxes, loaves. */
function goods(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = D.frame.is === 'metal' ? D.dark : D.frame
  const d = b.d.of('goods')
  const n = Math.max(3, Math.min(5, a.n))
  const foot = 0.1
  const top = a.h - 0.1
  for (const s of [-1, 1]) b.put(plank(s < 0 ? -hx : hx - 0.024, s < 0 ? -hx + 0.024 : hx, 0, top, -hz, hz - 0.01, 0.005, 'z', true), f, { up: true })
  b.put(plank(-hx + 0.012, hx - 0.012, 0.02, top, -hz, -hz + 0.012, 0), f, { up: true, tone: 0.72 })
  b.put(plank(-hx + 0.012, hx - 0.012, 0, foot, hz - 0.05, hz - 0.03, 0), f, { tone: 0.8 })
  const h = (top - foot) / n
  for (let k = 0; k < n; k++) {
    const y = foot + k * h
    const back = -hz + 0.012
    b.put(plank(-hx + 0.012, hx - 0.012, y - 0.02, y, back, hz - 0.012, 0.004, 'z', true), k ? D.topped : f)
    b.put(plankAt(0, y + 0.012, hz - 0.016, hx - 0.02, 0.014, 0.005, 0), f, { tone: 1.08 })
    b.mark('top', [0, y, 0], { room: [hx - 0.04, hz - 0.04] })
    if (!a.dressed) continue
    let x = -hx + 0.05
    while (x < hx - 0.16) {
      // a run of one thing, side by side
      // (each shelf has its share; past it, plain boxes)
      // (a bar's shelves are bottles, of six sides so that all of them are made, and boxes of them at the foot)
      const bar = a.of === 'bar'
      const kind = bar
        ? k === 0 && d.yes(0.5)
          ? 'box'
          : 'bottle'
        : b.tris() > 350 + (1600 * (k + 1)) / n
          ? 'box'
          : d.pick(k === 0 ? ['sack', 'crate', 'box'] : ['jar', 'jar', 'tin', 'box', 'bottle', 'loaf'])
      const left = hx - 0.045 - x
      const tone = hex(d.pick([D.plan.accent, D.plan.cloth, D.plan.second, '#c98a3a', '#7f9a58', '#b8502f', '#e6d8b8']))
      if (kind === 'crate' && left > 0.3) {
        const w = Math.min(left, 0.42)
        crate(b, D, d.of(`${k} ${x}`), w / 2, hz - 0.05, Math.min(0.16, h * 0.5), Math.floor(d() * 8), { at: [x + w / 2, y - 0.001, 0.004] }, 12)
        x += w + 0.02
        continue
      }
      if (kind === 'sack' || kind === 'crate') {
        const r = Math.min(0.12, left / 2, hz - 0.03)
        const t = Math.min(0.26, h * 0.72)
        b.put(turned([[r * 0.8, 0], [r, t * 0.2], [r * 0.98, t * 0.6], [r * 0.7, t * 0.82], [r * 0.86, t], [r * 0.76, t * 1.01], [r * 0.62, t * 0.86], [0, t * 0.96]], b.seg(12)), { is: 'cloth', c: hex('#d2b98a') }, { at: [x + r, y - 0.001, 0], plain: true }) // prettier-ignore
        b.put(turned([[r * 0.68, t * 0.8], [r * 0.6, t * 0.92], [0, t * 1.02]], 9), { is: 'cloth', of: 'food', c: tone }, { at: [x + r, y, 0], plain: true }) // prettier-ignore
        x += r * 2 + 0.02
        continue
      }
      const m = 2 + Math.floor(d() * 3)
      const r = kind === 'loaf' ? 0.075 : kind === 'box' ? 0.05 : d.in(0.036, 0.048)
      const t = Math.min(h - 0.07, kind === 'bottle' ? 0.26 : kind === 'box' ? d.in(0.13, 0.22) : kind === 'loaf' ? 0.1 : d.in(0.11, 0.16))
      for (let i = 0; i < m && x + 2 * r < hx - 0.03; i++) {
        const z = hz - 0.045 - r
        const at: V3 = [x + r, y - 0.001, z]
        if (kind === 'jar') {
          b.put(turned([[r * 0.84, 0], [r, t * 0.12], [r, t * 0.78], [r * 0.8, t * 0.98]], 8), { is: 'glaze', c: tone }, { at }) // prettier-ignore
          b.put(turned([[r * 0.9, t * 0.96], [r * 0.84, t * 1.08], [0, t * 1.09]], 8), { is: 'cloth', c: hex('#efe3c8') }, { at, plain: true }) // prettier-ignore
        } else if (kind === 'tin') {
          b.put(turned([[r, 0], [r, t * 0.86], [0, t * 0.87]], 8), { is: 'glaze', of: 'iron', c: tone }, { at }) // prettier-ignore
          b.put(turned([[r * 1.012, t * 0.27], [r * 1.012, t * 0.63]], 8), { is: 'glaze', of: 'paper', c: hex('#f4ecd8') }, { at }) // prettier-ignore
        } else if (kind === 'bottle')
          b.put(turned([[r, 0], [r, t * 0.56], [r * 0.4, t * 0.76], [r * 0.4, t], [0, t]], bar ? 6 : 7), { is: 'glaze', c: mixed(tone, hex('#4f6a4a'), 0.35) }, { at }) // prettier-ignore
        else if (kind === 'loaf')
          b.put(board(oval(r * 0.94, hz * 0.62, 10), [[0.01, 0], [0, 0.02], [0.004, t * 0.6], [0.03, t * 0.95]], { soft: true }), { is: 'glaze', of: 'food', c: mixed(hex('#c98a4a'), hex('#a8662e'), d()) }, { at: [at[0], at[1], 0] }) // prettier-ignore
        else {
          b.put(plankAt(at[0], y - 0.001 + t / 2, z, r * 0.93, t / 2, r * 0.8, 0), { is: 'glaze', of: 'paper', c: tone })
          b.put(plankAt(at[0], y + t * 0.56, z + r * 0.8, r * 0.66, t * 0.17, 0.0015, 0), { is: 'glaze', of: 'paper', c: hex('#f6eedc') })
        }
        x += 2 * r + 0.006
      }
      x += d.in(0.012, 0.05)
    }
  }
  b.put(board(squared(hx + 0.012, hz + 0.008), [[0.012, 0], [0, 0.012], [0, 0.03], [0.004, 0.034]]), f, { at: [0, top - 0.004, 0] }) // prettier-ignore
  if (D.crest !== 'flat') crestBoard(b, D, hx * 0.86, top + 0.028, hz - 0.05, a.h - top - 0.05, f)
  b.solid(-hx, hx, 0, a.h, -hz, hz)
}
/** A board of what is served, written in chalk: on the wall, or folded on the ground. */
function menu(b: Bench, D: Design, a: Ask) {
  const [w, h] = [a.w / 2, a.h]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const chalk: Finish[] = ['#f4ecdc', D.plan.accent, '#f0c860'].map((c) => ({ is: 'glaze', c: mixed(hex(c), [1, 1, 1], 0.2) }))
  const slate: Finish = { is: 'glaze', of: 'stone', c: hex(b.d.of('slate').pick(['#38403e', '#3f5a50'])) }
  const d = b.d.of('words')
  const page = (way: { at: V3; turn: V3 }) => {
    b.put(plank(-w, w, 0, h, -0.011, 0.011, 0.005, 'z', true), f, { ...way, up: true })
    b.put(plank(-w + 0.035, w - 0.035, 0.035, h - 0.035, 0, 0.0125, 0), slate, way)
    const line = (x0: number, x1: number, y: number, t: number, c: Finish) => b.put(plank(x0, x1, y - t, y + t, 0.01, 0.0135, 0), c, way)
    line(-w * 0.42, w * 0.42, h - 0.11, 0.012, chalk[1])
    line(-w * 0.2, w * 0.2, h - 0.145, 0.003, chalk[0])
    const n = Math.floor((h - 0.42) / 0.052)
    for (let k = 0; k < n; k++) {
      const y = h - 0.2 - k * 0.052
      line(-w * 0.72, -w * 0.72 + w * d.in(0.5, 0.95), y, 0.0055, chalk[0])
      line(w * 0.5, w * 0.72, y, 0.0055, chalk[2])
    }
    // a cup, steaming
    const cy = 0.12
    b.put(board((i) => [[0.05 - i, -0.03], [0.036 - i, 0.028], [-0.036 + i, 0.028], [-0.05 + i, -0.03]] as P2[], [[0, 0.009], [0, 0.0135]]).place([0, cy, 0], [Math.PI / 2, 0, 0]), chalk[0], way) // prettier-ignore
    for (const s of [-1, 0, 1]) b.put(plankAt(s * 0.022, cy + 0.056, 0.0115, 0.0025, 0.016, 0.002, 0), chalk[0], way)
  }
  if (!a.extra) {
    page({ at: [0, 0, 0.011], turn: [0, 0, 0] })
    crestBoard(b, D, w * 0.8, h - 0.004, 0.011, 0.06, f, 0.009)
    b.mark('wall', [0, 0, 0], { turn: 0 })
    return
  }
  const lean = 0.2
  const up = 0.0022
  page({ at: [0, up, Math.sin(lean) * h + 0.009], turn: [-lean, 0, 0] })
  b.put(plank(-w, w, 0, h, -0.011, 0.011, 0.005, 'z', true), f, { at: [0, up, -Math.sin(lean) * h - 0.009], turn: [lean, 0, 0], up: true })
  b.solid(-w, w, 0, h, -0.2, 0.2)
}
export const SHOP: Kind[] = [
  { id: 'till', label: 'דלפק חנות', group: 'shop', layer: 'floor', w: [1.1, 1.6, 2.3], d: [0.56, 0.62, 0.72], h: [0.9, 0.95, 1.0], rows: ['door', 'dressed', 'wood', 'paint', 'metal'], weight: 0.8, make: till }, // prettier-ignore
  { id: 'cafebar', label: 'דלפק קפה', group: 'shop', layer: 'floor', w: [1.4, 1.9, 2.5], d: [0.58, 0.64, 0.74], h: [0.94, 1.0, 1.05], rows: ['door', 'dressed', 'wood', 'paint', 'metal'], weight: 0.8, make: cafe }, // prettier-ignore
  { id: 'crates', label: 'דוכן ירקות', group: 'shop', layer: 'floor', w: [0.95, 1.2, 1.6], d: [0.72, 0.8, 0.9], h: [1.75, 1.85, 2.0], rows: ['extra', 'wood', 'paint', 'cloth'], weight: 0.8, make: crates }, // prettier-ignore
  { id: 'goods', label: 'מדפי חנות', group: 'shop', layer: 'floor', w: [0.9, 1.2, 1.6], d: [0.32, 0.36, 0.42], h: [1.5, 1.85, 2.1], rows: ['n', 'dressed', 'wood', 'paint'], weight: 0.8, make: goods }, // prettier-ignore
  { id: 'music', label: 'שולחן מוזיקה', group: 'shop', layer: 'floor', w: [0.95, 1.2, 1.5], d: [0.42, 0.46, 0.52], h: [1.18, 1.18, 1.18], rows: ['wood', 'paint'], weight: 0.4, make: music }, // prettier-ignore
  { id: 'menu', label: 'לוח תפריט', group: 'shop', layer: 'wall', hang: 1.2, w: [0.45, 0.6, 0.9], d: [0.03, 0.03, 0.03], h: [0.7, 0.85, 1.05], rows: ['extra', 'wood', 'paint'], weight: 0.5, make: menu }, // prettier-ignore
]
