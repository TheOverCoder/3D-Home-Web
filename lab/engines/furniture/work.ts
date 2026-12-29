import type { Matter } from '../../../src/lib/sculpt/matter'
import { type V3 } from '../../../src/lib/sculpt'
import { hex, lit, mixed, type Bench, type Finish } from './bench'
import { board, circle, curve, oval, pillow, pipe, plank, plankAt, post, rod, squared, steps, sweep, thrown, turned } from './form'
import { apron, carcass, cushion, front, legs, shelves, tableTop, thrownCushion } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { painted, sheet, type Patch } from './pictures'
import { dress, leaf, pot, sprig, thing, vessel } from './small'
import { cake } from './shop'
import { flame, logs } from './wet'

// What the rooms of a trade need: a laundry's, a joiner's and a painter's, a class and a surgery, a bakery, a hall. Real
// measures: a washer 0.6 square and 0.85 high, a workbench 0.88, a school desk 0.66, a couch in a surgery 0.72.

type P2 = [number, number]
const paint = (h: string): Finish => ({ is: 'paint', c: hex(h) })
const glaze = (h: string, of?: Matter): Finish => ({ of, is: 'glaze', c: hex(h) })
const cloth = (h: string, of?: Matter): Finish => ({ of, is: 'cloth', c: hex(h) })
const FLAT: V3 = [Math.PI / 2, 0, 0]
const tones = (D: Design) => [D.plan.cloth, D.plan.accent, D.plan.second, D.plan.paint]
/** Colours laid on a face that looks along +z: (x, y) round a middle. */
const drawn = (b: Bench, l: readonly Patch[], at: V3, k = 1) =>
  b.own(
    sheet(
      l.map(({ p, c }) => ({ p: p.map(([x, y]): P2 => [x * k, -y * k]), c })),
      0,
      0.0002,
    ).place(at, FLAT),
    'hard',
    'paper',
  )
/** Something flat of any outline (x, y), from z0 to z1. */
const cutOut = (points: P2[], z0: number, z1: number) => sweep([[0, 0, z0], [0, 0, z1]], () => points) // prettier-ignore
/** A wheel or a round door standing up, its face to +z. */
const disc = (profile: P2[], n: number) => turned(profile, n).place([0, 0, 0], FLAT)

// ───────────────────────────── the laundry ─────────────────────────────

function washer(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('washer')
  const [hx, hz] = [a.w / 2, a.d / 2]
  const white: Finish = d.yes(0.75) ? glaze('#eeece4') : glaze(D.plan.paint)
  const one = (y: number, dryer: boolean) => {
    const h = 0.85
    b.put(plank(-hx, hx, y + 0.02, y + h, -hz, hz - 0.012, 0.012, 'z'), white)
    b.put(plank(-hx + 0.03, hx - 0.03, y, y + 0.03, -hz + 0.03, hz - 0.05, 0), D.dark)
    b.put(plank(-hx + 0.012, hx - 0.012, y + h - 0.13, y + h - 0.018, hz - 0.016, hz - 0.004, 0.004, 'z'), white, { tone: 0.9 })
    // its window: a ring of steel round what turns in it
    const at: V3 = [0, y + 0.4, hz - 0.014]
    const n = b.seg(22)
    b.put(disc([[0.205, 0], [0.205, 0.02], [0.185, 0.034], [0.16, 0.03], [0.15, 0.012]], n), dryer ? white : D.metal, { at, tone: dryer ? 0.92 : 1 }) // prettier-ignore
    b.put(disc([[0.158, 0.004], [0.13, 0.026], [0, 0.0265]], n), { is: 'glass', c: hex('#5c7780') }, { at }) // prettier-ignore
    if (!dryer) drawn(b, [{ p: [[-0.12, -0.05], [0.12, -0.03], [0.085, -0.09], [0, -0.12], [-0.085, -0.09]], c: hex(D.plan.accent) }, { p: [[-0.11, -0.045], [-0.02, 0.012], [0.05, -0.04], [-0.02, -0.07]], c: hex(D.plan.second) }, { p: [[0.0, -0.045], [0.06, 0.0], [0.115, -0.03], [0.06, -0.07]], c: hex('#f4eee2') }], [0, y + 0.4, hz + 0.0127]) // prettier-ignore
    b.put(plankAt(0.186, y + 0.4, hz + 0.016, 0.014, 0.05, 0.012, 0.004, 'z'), D.dark)
    b.put(disc([[0.034, -0.002], [0.032, 0.02], [0, 0.022]], b.seg(12)), D.metal, { at: [-hx * 0.42, y + h - 0.074, hz - 0.004] }) // prettier-ignore
    b.put(plankAt(hx * 0.42, y + h - 0.074, hz - 0.004, 0.07, 0.022, 0.003, 0), { is: 'glow', c: hex(dryer ? '#f0b860' : '#7fd0c4') })
    for (const k of [0, 1, 2]) b.put(disc([[0.009, -0.001], [0, 0.006]], 7), D.dark, { at: [-0.02 + k * 0.035, y + h - 0.074, hz - 0.004] }) // prettier-ignore
  }
  one(0, false)
  const h = a.extra ? 1.7 : 0.85
  if (a.extra) one(0.849, true)
  else if (a.dressed) {
    const at = { x0: -hx + 0.04, x1: hx - 0.04, z0: -hz + 0.04, z1: hz - 0.08, y: h, high: 0.4 }
    dress(b, D, d.of('on'), 'bath', at, 2)
  }
  b.mark('top', [0, h, 0], { room: [hx - 0.04, hz - 0.06] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A shirt, a pair of trousers, a cloth, socks: flat, hung by their upper edge from y, their middle at x and z. */
function wash(b: Bench, kind: string, f: Finish, x: number, y: number, z: number, s: number) {
  const t = 0.011
  const shapes: Record<string, P2[]> = {
    shirt: [[-0.16, 0.01], [-0.07, 0.022], [-0.04, -0.012], [0.04, -0.012], [0.07, 0.022], [0.16, 0.01], [0.27, -0.13], [0.2, -0.18], [0.15, -0.13], [0.16, -0.47], [-0.16, -0.47], [-0.15, -0.13], [-0.2, -0.18], [-0.27, -0.13]],
    trousers: [[-0.13, 0.01], [0.13, 0.01], [0.15, -0.56], [0.045, -0.56], [0.0, -0.2], [-0.045, -0.56], [-0.15, -0.56]],
    dress: [[-0.09, 0.015], [-0.03, -0.02], [0.03, -0.02], [0.09, 0.015], [0.13, -0.08], [0.085, -0.12], [0.075, -0.2], [0.2, -0.52], [-0.2, -0.52], [-0.075, -0.2], [-0.085, -0.12], [-0.13, -0.08]],
    sock: [[-0.03, 0.01], [0.03, 0.01], [0.032, -0.12], [0.075, -0.15], [0.07, -0.185], [0, -0.185], [-0.03, -0.15]],
  } // prettier-ignore
  if (kind === 'towel') b.put(thrown([[y - 0.34, z + 0.026], [y - 0.05, z + 0.016], [y + 0.011, z + 0.004], [y + 0.011, z - 0.004], [y - 0.05, z - 0.016], [y - 0.28, z - 0.026]].map(([v, w]): P2 => [v, w]), 0.17 * s, { nx: 4, thick: 0.009, mark: (i) => i === 1 }), f, { at: [x, 0, 0] }) // prettier-ignore
  else b.put(sweep([[x, y, z - t / 2], [x, y, z + t / 2]], () => shapes[kind].map(([u, v]): P2 => [u * s, v * s])), f, { plain: true }) // prettier-ignore
}
function airer(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('wash')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.frame.is === 'metal' || D.look.id === 'modern' ? D.metal : D.wood
  const r = 0.011
  // two frames crossed, and rods between them
  for (const x of [-1, 1])
    for (const z of [-1, 1]) b.put(rod([x * (hx - 0.01 - (z > 0 ? 0.02 : 0)), 0, z * hz], [x * (hx - 0.01 - (z > 0 ? 0.02 : 0)), h, -z * hz * 0.82], r, { seg: b.seg(7) }), f, { up: true })
  const zs = [-0.82, -0.28, 0.28, 0.82]
  for (const z of zs) b.put(rod([-hx, z === -0.82 || z === 0.82 ? h - 0.012 : h - 0.03, z * hz], [hx, z === -0.82 || z === 0.82 ? h - 0.012 : h - 0.03, z * hz], 0.007, { seg: 6 }), f)
  for (const x of [-1, 1]) b.put(rod([x * (hx - 0.02), h - 0.02, -hz * 0.84], [x * (hx - 0.02), h - 0.02, hz * 0.84], 0.009, { seg: 6 }), f)
  for (const z of [-1, 1]) b.put(rod([-hx + 0.02, 0.2, z * hz * 0.64], [hx - 0.02, 0.2, z * hz * 0.64], 0.007, { seg: 6 }), f)
  if (!a.dressed) return void b.solid(-hx, hx, 0, h, -hz, hz)
  const c = [D.plan.accent, '#f3eee2', D.plan.cloth, D.plan.second, '#8fb0bd']
  let k = Math.floor(d() * 5)
  for (const [row, z] of [zs[3], zs[1], zs[0]].entries()) {
    let x = -hx + 0.05
    const y = row === 1 ? h - 0.03 : h - 0.012
    while (x < hx - 0.12) {
      const kind = d.pick(['shirt', 'towel', 'trousers', 'dress', 'sock', 'sock'])
      const s = kind === 'sock' ? 0.9 : Math.min(1, (h - 0.12) / 0.62)
      const w = { shirt: 0.27, towel: 0.17, trousers: 0.15, dress: 0.2, sock: 0.075 }[kind]! * s
      if (x + w * 2 > hx - 0.04) break
      wash(b, kind, cloth(c[k++ % c.length]), x + w, y, z * hz, s)
      x += w * 2 + 0.025
    }
  }
  b.solid(-hx, hx, 0, h, -hz, hz)
}
function ironing(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  // a board pointed at one end
  const out = (i: number): P2[] => [[-hx + i, -hz + i], [hx * 0.45, -hz + i], [hx * 0.85, -hz * 0.5], [hx - i, 0], [hx * 0.85, hz * 0.5], [hx * 0.45, hz - i], [-hx + i, hz - i]] // prettier-ignore
  b.put(board(out, [[0.006, h - 0.04], [0, h - 0.034], [0, h - 0.006], [0.008, h]]), D.cloth.is === 'leather' ? D.second : D.cloth, { plain: true }) // prettier-ignore
  const f = D.metal
  for (const z of [-1, 1])
    for (const x of [-1, 1]) b.put(rod([x * hx * 0.56, 0.012, z * hz * 0.72 * (x > 0 ? 0.86 : 1)], [-x * hx * 0.5, h - 0.03, z * hz * 0.5 * (x > 0 ? 0.86 : 1)], 0.0105, { seg: 6 }), f)
  for (const x of [-1, 1]) b.put(rod([x * hx * 0.56, 0.012, -hz * 0.8], [x * hx * 0.56, 0.012, hz * 0.8], 0.0122, { seg: 6 }), f)
  b.put(rod([0, h * 0.5, -hz * 0.6], [0, h * 0.5, hz * 0.6], 0.009, { seg: 5 }), f)
  // the iron on its heel, a shirt half done
  if (a.dressed) {
    const x = -hx + 0.14
    const y = h - 0.0008
    b.put(plankAt(x - 0.055, y + 0.115, 0, 0.012, 0.115, 0.058, 0.006, 'x'), { is: 'metal', c: hex('#d5d8d8') })
    b.put(plankAt(x - 0.02, y + 0.09, 0, 0.03, 0.09, 0.05, 0.014, 'x'), glaze(D.plan.accent))
    b.put(pipe([[x, y + 0.03, 0], [x + 0.05, y + 0.05, 0], [x + 0.05, y + 0.14, 0], [x, y + 0.16, 0]], 0.011, 6), D.dark) // prettier-ignore
    b.put(board((i) => [[-0.13 + i, -hz * 0.8 + i], [0.2 - i, -hz * 0.8 + i], [0.2 - i, hz * 0.7 - i], [-0.13 + i, hz * 0.7 - i]], [[0, 0], [0, 0.008], [0.006, 0.012]]), D.linen, { at: [hx * 0.12, y, 0], plain: true }) // prettier-ignore
    b.put(thrown([[y - 0.22, hz + 0.024], [y - 0.02, hz + 0.014], [y + 0.013, hz * 0.8], [y + 0.013, hz * 0.2]], 0.13, { nx: 4, thick: 0.01, wave: (i) => (i % 2 ? 0.5 : 0) }), D.linen, { at: [hx * 0.16, 0, 0], plain: true }) // prettier-ignore
  }
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** A tall basket of clothes, some over its rim. */
function hamper(b: Bench, D: Design, a: Ask) {
  const [r, h] = [a.w / 2, a.h]
  const n = b.seg(18)
  const s = turned([[r * 0.82, 0], [r * 0.87, h * 0.15], [r * 0.91, h * 0.32], [r * 0.94, h * 0.5], [r * 0.96, h * 0.68], [r * 0.98, h * 0.86], [r, h], [r * 0.9, h], [r * 0.86, h * 0.78], [0, h * 0.76]], n) // prettier-ignore
  for (let k = n; k < n * 7; k++) s.m[k] = (Math.floor(k / n) + (k % n)) % 2 ? 0.8 : 0
  b.put(s, b.d.of('straw').yes(0.6) ? D.straw : { ...D.linen, c2: hex(D.plan.cloth) }, { plain: true })
  const c = [D.plan.accent, '#f3eee2', D.plan.cloth, D.plan.second]
  for (let k = 0; k < 5; k++) {
    const t = k * 1.4
    b.put(pillow(r * 0.52, r * 0.26, r * 0.42, { nx: 4, nz: 4, square: 2.2, crown: 0.4 }), cloth(c[k % 4]), { at: [Math.cos(t) * r * (k ? 0.3 : 0), h * (0.92 + (k ? 0 : 0.1)), Math.sin(t) * r * 0.3], turn: [0.3 * Math.sin(t), t, 0.3 * Math.cos(t)], plain: true }) // prettier-ignore
  }
  b.put(thrown([[h * 0.96, r * 0.4], [h + 0.02, r * 0.85], [h * 0.96, r * 1.06], [h * 0.62, r * 1.08]], r * 0.34, { nx: 4, thick: 0.012, wave: (i) => (i % 2 ? 0.6 : 0) }), cloth(c[1]), { plain: true }) // prettier-ignore
  b.solid(-r, r, 0, h, -r, r)
}

// ───────────────────────────── the hall ─────────────────────────────

/** One shoe, its toe to +z. */
export function shoe(b: Bench, f: Finish, at: V3, turn: number, kind: 'shoe' | 'boot' | 'slipper', s = 1) {
  const side = b.side('shoe')
  const out = (i: number): P2[] => circle(1, 10).map(([x, z]): P2 => [(x * (z > 0 ? 0.043 : 0.034) - Math.sign(x) * i) * 1, z * 0.13 - Math.sign(z) * i]) // prettier-ignore
  side.put(board(out, [[0, 0], [0, 0.016]]), kind === 'slipper' ? { is: 'cloth', c: lit(f.c, 0.75) } : { is: 'cloth', c: hex('#4a3a30') }) // prettier-ignore
  if (kind === 'slipper') {
    side.put(pillow(0.042, 0.04, 0.078, { nx: 4, nz: 5, square: 2.2, under: 0.2 }).place([0, 0.018, 0.05]), f, { plain: true })
    side.put(
      board(
        (i) => out(i + 0.005),
        [
          [0, 0.013],
          [0, 0.021],
        ],
      ),
      { is: 'cloth', c: hex('#f3e9d6') },
      { plain: true },
    )
  } else {
    side.put(board((i) => out(i + 0.003), [[0, 0.012], [0, 0.034], [0.012, 0.05], [0.03, 0.056]], { soft: true }), f, { plain: true }) // prettier-ignore
    const up = kind === 'boot' ? 0.24 : 0.085
    side.put(sweep([[0, 0.03, -0.055], [0, 0.065, -0.062], [0, up, -0.066]], (i) => circle([0.036, 0.036, 0.042][i], 8, [0.066, 0.05, 0.05][i]), { round: true, up: [0, 0, -1] }), f, { plain: true }) // prettier-ignore
    side.put(turned([[0.034, 0], [0, 0.002]], 8), { is: 'cloth', c: hex('#3a2e28') }, { at: [0, up - 0.0005, -0.066], plain: true }) // prettier-ignore
  }
  for (const q of Object.values(side.s)) q.place([0, 0, 0], [0, 0, 0], s)
  b.take(side, at, turn)
}
const pair = (b: Bench, f: Finish, x: number, y: number, z: number, kind: 'shoe' | 'boot' | 'slipper', s = 1, turn = 0) => {
  for (const g of [-1, 1]) shoe(b, f, [x + g * 0.052 * s * Math.cos(turn), y, z - g * 0.052 * s * Math.sin(turn)], turn + g * -0.06, kind, s)
}
const LEATHERS = ['#7a4a2e', '#3f3a38', '#c98a4a', '#b8453a', '#e9dfc8', '#4f7a8a', '#6f8a4a']
/** A bench with shoes under it. */
function shoes(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('shoes')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const y0 = 0.09
  for (const s of [-1, 1]) b.put(plank(s < 0 ? -hx : hx - 0.03, s < 0 ? -hx + 0.03 : hx, 0, h - 0.028, -hz, hz, 0.005, 'z'), D.frame, { up: true })
  for (const y of [y0, (h + y0) / 2 - 0.01]) {
    b.put(plank(-hx + 0.024, hx - 0.024, y - 0.018, y, -hz + 0.01, hz - 0.01, 0.003), D.frame)
    let x = -hx + 0.13
    while (x < hx - 0.1) {
      if (d.yes(0.8) && b.tris() < 2450) pair(b, { is: 'cloth', c: hex(d.pick(LEATHERS)) }, x, y - 0.0008, 0.0, 'shoe', d.in(0.8, 1), 0)
      x += 0.225
    }
  }
  b.put(plank(-hx - 0.01, hx + 0.01, h - 0.03, h, -hz - 0.005, hz + 0.005, 0.006), D.wood)
  if (a.cosy) cushion(b, D.cloth, -hx + 0.02, hx - 0.02, h - 0.003, h + 0.05, -hz + 0.015, hz - 0.015, { pattern: D.pattern })
  const n = Math.max(1, Math.round(a.w / 0.55))
  for (let k = 0; k < n; k++) b.mark('sit', [-hx + (a.w * (k + 0.5)) / n, h + (a.cosy ? 0.045 : 0), 0.02], { turn: 0, room: [a.w / n / 2, hz], act: 'sit' })
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** Coats and bags on their hooks, a shelf of hats over them. */
function hooks(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('hooks')
  const [hx, h] = [a.w / 2, a.h]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const y = h - 0.2
  b.put(plank(-hx, hx, y - 0.11, y + 0.02, 0, 0.02, 0.005, 'z'), f)
  b.put(plank(-hx, hx, y + 0.015, y + 0.035, 0, 0.2, 0.005, 'z'), f)
  for (const s of [-1, 1]) b.put(sweep([[s * (hx - 0.03) - 0.01, 0, 0], [s * (hx - 0.03) + 0.01, 0, 0]], () => [[-0.004, y - 0.09], [-0.17, y + 0.018], [-0.004, y + 0.018]].map(([u, v]): P2 => [u, v]), { up: [0, 1, 0] }), f, { up: true }) // prettier-ignore
  const n = Math.max(3, Math.round(a.w / 0.24))
  const c = [D.plan.cloth, D.plan.accent, '#5a4a3a', D.plan.second, '#6f7f8a']
  let q = Math.floor(d() * 5)
  for (let k = 0; k < n; k++) {
    const x = -hx + (a.w * (k + 0.5)) / n
    b.put(pipe([[x, y - 0.03, 0.016], [x, y - 0.045, 0.06], [x, y - 0.02, 0.08]], 0.0065, 5), D.metal) // prettier-ignore
    const what = k % 4 === 3 ? 'none' : d.pick(['coat', 'coat', 'bag', 'scarf'])
    const o = cloth(c[q++ % 5])
    if (what === 'coat') {
      const l = d.in(0.62, 0.9) * Math.min(1, (y - 0.02) / 0.95)
      // shoulders narrow on its hook, its hem wide; one side a little over the other
      b.put(sweep([[x, y - 0.035, 0.05], [x, y - 0.075, 0.062], [x, y - 0.2, 0.07], [x, y - l * 0.6, 0.075], [x, y - l, 0.08]], (i) => circle([0.018, 0.085, 0.105, 0.11, 0.128][i], 12, [0.018, 0.034, 0.044, 0.046, 0.05][i]).map(([u, v], j): P2 => [u * (j % 2 ? 0.94 : 1.04), v * (j % 2 ? 0.76 : 1.06)]), { round: true, up: [0, 0, 1] }), o, { plain: true }) // prettier-ignore
      for (const s of [-1, 1]) b.put(sweep(curve([[x + s * 0.07, y - 0.09, 0.07], [x + s * 0.115, y - 0.2, 0.085], [x + s * 0.12, y - 0.5 * Math.min(1, l / 0.7), 0.1]], 1), (i) => circle([0.028, 0.034, 0.031, 0.03][Math.min(i, 3)], 6), { round: true, up: [0, 0, 1] }), o, { plain: true, tone: 0.92 }) // prettier-ignore
      b.put(plankAt(x, y - l * 0.5, 0.122, 0.006, l * 0.38, 0.005, 0), o, { tone: 0.72, plain: true })
    } else if (what === 'bag') {
      b.put(pipe(curve([[x - 0.08, y - 0.4, 0.06], [x - 0.05, y - 0.12, 0.066], [x, y - 0.028, 0.062], [x + 0.05, y - 0.12, 0.066], [x + 0.08, y - 0.4, 0.06]], 1), 0.007, 5), { is: 'cloth', c: hex('#7a4f34') }) // prettier-ignore
      b.put(plankAt(x, y - 0.48, 0.062, 0.115, 0.105, 0.042, 0.02, 'z'), { is: 'cloth', c: hex('#9a6540') })
      b.put(plankAt(x, y - 0.425, 0.106, 0.118, 0.055, 0.006, 0.004, 'z'), { is: 'cloth', c: hex('#855333') })
      b.put(plankAt(x, y - 0.478, 0.112, 0.014, 0.012, 0.005, 0.002, 'z'), D.metal)
    } else if (what === 'scarf')
      for (const s of [-1, 1])
        b.put(plank(x - 0.038 + s * 0.02, x + 0.038 + s * 0.02, y - (s > 0 ? 0.62 : 0.5), y - 0.022, 0.042 + s * 0.008, 0.06 + s * 0.008, 0.006, 'z'), o, { plain: true, tone: s > 0 ? 1 : 0.88 })
  }
  // on the shelf: a hat, a box
  if (a.dressed) {
    b.put(turned([[0.13, 0], [0.135, 0.007], [0.075, 0.014], [0.072, 0.07], [0.05, 0.09], [0, 0.086]], b.seg(14)), D.straw, { at: [-hx * 0.5, y + 0.0342, 0.12], plain: true, scale: 0.72 }) // prettier-ignore
    b.put(turned([[0.076, 0.013], [0.0745, 0.034]], b.seg(14)), D.accent, { at: [-hx * 0.5, y + 0.0342, 0.12], plain: true, scale: 0.72 }) // prettier-ignore
    b.put(plank(hx * 0.1, hx * 0.1 + Math.min(0.3, hx * 0.7), y + 0.034, y + 0.17, 0.015, 0.18, 0.008), D.straw, { plain: true })
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** Towels on a bar on the wall. */
function towelBar(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w / 2, a.h]
  const y = h - 0.03
  const f = D.frame.is === 'metal' || D.look.id === 'deco' || D.look.id === 'royal' ? D.metal : D.wood
  for (const s of [-1, 1]) {
    b.put(turned([[0.022, 0], [0.02, 0.008], [0.009, 0.014], [0.009, 0.062]], 8), D.metal, { at: [s * (hx - 0.03), y, 0], turn: FLAT }) // prettier-ignore
  }
  b.put(rod([-hx, y, 0.058], [hx, y, 0.058], 0.0105, { seg: 7 }), f)
  const c = [D.cloth.is === 'leather' ? D.accent : D.cloth, D.linen, D.accent]
  const n = a.w > 0.5 ? 2 : 1
  for (let k = 0; k < n; k++) {
    const w = (hx - 0.05) / n - 0.012
    const l = (h - 0.05) * (k ? 0.7 : 1)
    b.put(thrown([[y - l, 0.084], [y - 0.04, 0.076], [y + 0.0135, 0.064], [y + 0.0135, 0.052], [y - 0.04, 0.041], [y - l * 0.8, 0.034]], w, { nx: 4, thick: 0.01, mark: (_, q) => q === 0 }), c[k], { at: [n > 1 ? (k - 0.5) * (hx - 0.05) : 0, 0, 0] }) // prettier-ignore
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** Umbrellas and a stick in a stand. */
function umbrellas(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const h = 0.48
  const d = b.d.of('umbrellas')
  b.put(turned([[r * 0.86, 0], [r, 0.02], [r, h - 0.02], [r * 1.04, h], [r * 0.92, h], [r * 0.88, 0.05], [0, 0.048]], b.seg(14)), d.yes(0.5) ? D.glaze : D.metal) // prettier-ignore
  const c = [D.plan.accent, D.plan.cloth, '#3f4c54']
  for (let k = 0; k < 3; k++) {
    const t = k * 2.1 + 0.5
    const s = Math.sin(t) * r * 0.55
    const q = Math.cos(t) * r * 0.55
    const top: V3 = [s * 1.5, a.h - 0.1 - k * 0.03, q * 1.5]
    const at = (u: number): V3 => [s * 0.6 + (top[0] - s * 0.6) * u, 0.04 + (top[1] - 0.04) * u, q * 0.6 + (top[2] - q * 0.6) * u]
    if (k < 2) b.put(sweep([at(0), at(0.12), at(0.74), at(0.86)], (i) => circle([0.008, 0.026, 0.04, 0.014][i], 8).map(([u, v], j): P2 => (j % 2 ? [u * 0.76, v * 0.76] : [u, v])), { round: true }), cloth(c[k]), { plain: true }) // prettier-ignore
    b.put(pipe(curve([at(0.8), at(1), [top[0] + 0.02, top[1] + 0.06, top[2]], [top[0] + 0.06, top[1] + 0.06, top[2]], [top[0] + 0.075, top[1] + 0.02, top[2]]], 3), 0.0095, 6), D.wood) // prettier-ignore
    if (k === 2) b.put(rod(at(0), at(0.84), 0.0095, { seg: 6 }), D.wood)
  }
  b.solid(-r, r, 0, h, -r, r)
}
/** A mat before the door, letters fallen on it. */
function mat(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const c = D.straw.c
  const l: Patch[] = [
    { p: [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], c: lit(c, 0.72) },
    { p: [[-hx + 0.035, -hz + 0.035], [hx - 0.035, -hz + 0.035], [hx - 0.035, hz - 0.035], [-hx + 0.035, hz - 0.035]], c: lit(c, 0.92) },
    ...(['flower', 'cat', 'fish'][Math.floor(b.d.of('mat')() * 3)] === 'cat' ? painted('cat', 1, b.d, D.plan).slice(1, 7).map(({ p, c: q }) => ({ p: p.map(([x, y]): P2 => [x * hz * 0.72, -y * hz * 0.72]), c: q })) : [0.7, 0.42].map((k, i) => ({ p: [[-hx * k, 0], [0, -hz * k], [hx * k, 0], [0, hz * k]] as P2[], c: i ? lit(c, 0.92) : hex(D.plan.cloth) }))),
  ] // prettier-ignore
  b.put(plank(-hx, hx, 0, 0.011, -hz, hz, 0.003), D.straw, { tone: 0.75, plain: true })
  b.own(
    sheet(
      l.map(({ p, c: q }) => ({ p: p.map(([x, z]): P2 => [x * 0.99, z * 0.99]), c: q })),
      0.0112,
      0.0003,
    ),
    'soft',
    'cloth',
  )
  if (a.dressed)
    for (let k = 0; k < 3; k++) {
      const d = b.d.of(`letter ${k}`)
      b.put(plankAt(0, 0.0135 + k * 0.0016, 0, 0.062, 0.0015, 0.044, 0), glaze(['#f6f1e4', '#e9d9b8', '#cfe0e6'][k], 'paper'), {
        at: [0.1 + d.bell() * 0.08, 0, 0.02 + d.bell() * 0.05],
        turn: [0, d.bell() * 1.4, 0],
      })
    }
}

// ───────────────────────────── the joiner and the painter ─────────────────────────────

function workbench(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('bench')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f: Finish = { is: 'wood', c: hex(d.pick(['#b98a56', '#a87a4a', '#c9a06a'])) }
  for (const s of [-1, 1]) b.put(plank(-hx, hx, h - 0.07, h, s < 0 ? -hz : 0.003, s < 0 ? -0.003 : hz, 0.007), f)
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) b.put(post(x * (hx - 0.12), z * (hz - 0.07), 0, h - 0.066, 0.042, 0.042), f, { up: true })
    b.put(plankAt(x * (hx - 0.12), 0.2, 0, 0.03, 0.045, hz - 0.08, 0.004), f)
  }
  b.put(plank(-hx + 0.08, hx - 0.08, 0.235, 0.262, -hz + 0.05, hz - 0.05, 0.004), f, { tone: 0.9 })
  b.put(plank(-hx + 0.12, hx - 0.12, h - 0.18, h - 0.066, hz - 0.055, hz - 0.03, 0.004, 'z'), f)
  // a vice at its end
  const v = hx - 0.32
  b.put(plankAt(v, h - 0.09, hz + 0.017, 0.11, 0.085, 0.02, 0.006, 'z'), f, { tone: 0.85 })
  b.put(rod([v, h - 0.11, hz - 0.02], [v, h - 0.11, hz + 0.13], 0.014, { seg: 7 }), D.metal)
  b.put(rod([v - 0.075, h - 0.11, hz + 0.118], [v + 0.075, h - 0.11, hz + 0.118], 0.0075, { seg: 6 }), D.metal)
  const y = h - 0.0008
  if (a.dressed) {
    // a plank being planed, its shavings, a mallet, a box of tools below
    b.put(plankAt(0, 0.0125, 0, 0.42, 0.0125, 0.065, 0.003), { is: 'wood', c: hex('#e0c08a') }, { at: [-hx * 0.28, y, hz * 0.35], turn: [0, 0.05, 0] })
    const p: V3 = [-hx * 0.28 + 0.08, y + 0.024, hz * 0.35]
    b.put(plankAt(0, 0.028, 0, 0.12, 0.028, 0.032, 0.005), D.wood, { at: p })
    b.put(pipe([[-0.05, 0.05, 0], [-0.075, 0.1, 0], [-0.045, 0.115, 0]], 0.013, 6), D.dark, { at: p }) // prettier-ignore
    b.put(turned([[0.012, 0.05], [0.02, 0.075], [0, 0.092]], 8), D.dark, { at: [p[0] + 0.08, p[1], p[2]] }) // prettier-ignore
    b.put(plankAt(0, 0.062, 0, 0.004, 0.03, 0.022, 0), D.metal, { at: p, turn: [0, 0, -0.6] })
    for (let k = 0; k < 5; k++) b.put(pipe(curve(steps(0, 5.4, 4).map((t): V3 => [Math.cos(t) * 0.018, 0.019 + Math.sin(t) * 0.018, t * 0.004]), 1), 0.0035, 4), { is: 'wood', c: hex('#e6cc9a') }, { at: [p[0] - 0.24 - d() * 0.26, y, p[2] + 0.1 - d() * 0.03 * k], turn: [0, d() * 6, 0], plain: true }) // prettier-ignore
    b.put(rod([hx * 0.32, y + 0.034, -hz * 0.2], [hx * 0.32 + 0.24, y + 0.034, -hz * 0.36], 0.011, { seg: 6 }), D.wood)
    b.put(plankAt(0, 0.036, 0, 0.034, 0.036, 0.06, 0.007, 'z'), D.wood, { at: [hx * 0.32, y, -hz * 0.2], turn: [0, 0.59, 0], tone: 0.8 })
    vessel(b, 0.12, 'jar', glaze(D.plan.accent), { at: [-hx + 0.12, y, -hz * 0.5] })
    for (let k = 0; k < 4; k++)
      b.put(
        rod([-hx + 0.12 + 0.02 * Math.cos(k * 1.6), y + 0.03, -hz * 0.5 + 0.02 * Math.sin(k * 1.6)], [-hx + 0.12 + 0.05 * Math.cos(k * 1.6), y + 0.2, -hz * 0.5 + 0.05 * Math.sin(k * 1.6)], 0.006, {
          seg: 5,
        }),
        k % 2 ? D.wood : D.metal,
      )
    const z = 0.2613
    b.put(plank(-hx + 0.2, -hx + 0.62, z, z + 0.16, -hz * 0.5, hz * 0.4, 0.006), paint(D.plan.accent))
    b.put(pipe([[-hx + 0.24, z + 0.15, 0], [-hx + 0.24, z + 0.23, 0], [-hx + 0.58, z + 0.23, 0], [-hx + 0.58, z + 0.15, 0]], 0.01, 6), D.metal) // prettier-ignore
    for (let k = 0; k < 4; k++) b.put(plank(0, hx - 0.14, z + k * 0.0315, z + 0.03 + k * 0.0315, -hz * 0.55 + k * 0.012, hz * 0.3 - k * 0.02, 0.003), { is: 'wood', c: hex(['#d9b57e', '#c4965a', '#e4c896', '#b98a56'][k]) }) // prettier-ignore
  }
  b.mark('top', [hx * 0.45, h, hz * 0.3], { room: [hx * 0.3, hz * 0.5] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A board of tools on the wall, each on its nail. */
function tools(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w / 2, a.h]
  const d = b.d.of('tools')
  b.put(plank(-hx, hx, 0, h, 0, 0.018, 0.004, 'z'), d.yes(0.5) ? { is: 'wood', c: hex('#c9a878') } : paint(D.plan.paint))
  const z = 0.0172
  const steel: Finish = { is: 'metal', c: hex('#c6cacb') }
  const f: Finish[] = [D.wood, paint('#c8402f'), paint('#e0a82e'), paint('#3f6f8a')]
  let x = -hx + 0.11
  const y1 = h - 0.07
  const each: ((x: number, f: Finish) => number)[] = [
    // a hammer
    (u, q) => { b.put(rod([u, y1 - 0.34, z + 0.012], [u, y1 - 0.02, z + 0.012], 0.012, { seg: 6 }), q, { up: true }); b.put(plankAt(u, y1 - 0.02, z + 0.016, 0.055, 0.017, 0.015, 0.004, 'z'), steel); return 0.15 },
    // a saw
    (u, q) => { b.put(cutOut([[u - 0.02, y1 - 0.12], [u + 0.09, y1 - 0.12], [u + 0.05, y1 - 0.52], [u - 0.0, y1 - 0.52]], z, z + 0.004), steel); b.put(cutOut([[u - 0.035, y1], [u + 0.075, y1 + 0.01], [u + 0.1, y1 - 0.13], [u - 0.03, y1 - 0.13]], z, z + 0.02), q); b.put(plankAt(u + 0.03, y1 - 0.055, z + 0.019, 0.022, 0.032, 0.002, 0), D.dark); return 0.2 },
    // a spanner
    (u) => { b.put(plankAt(u, y1 - 0.14, z + 0.005, 0.011, 0.12, 0.005, 0.002, 'z'), steel); for (const s of [0, -0.26]) b.put(disc([[0.03, 0], [0.03, 0.01], [0.012, 0.0105], [0.011, 0.002]], 8), steel, { at: [u, y1 - 0.015 + s, z] }); return 0.1 }, // prettier-ignore
    // screwdrivers
    (u, q) => { for (const [k, s] of [-0.03, 0.03].entries()) { b.put(rod([u + s, y1, z + 0.013], [u + s, y1 - 0.1, z + 0.013], 0.014, { seg: 6, to: 0.011 }), k ? f[2] : q, { up: true }); b.put(rod([u + s, y1 - 0.095, z + 0.01], [u + s, y1 - 0.24 + k * 0.05, z + 0.01], 0.0045, { seg: 5 }), steel) } b.put(plankAt(u, y1 - 0.05, z + 0.003, 0.055, 0.008, 0.005, 0), D.metal); return 0.13 },
    // pliers
    (u, q) => { for (const s of [-1, 1]) { b.put(pipe([[u + s * 0.012, y1 - 0.1, z + 0.008], [u + s * 0.034, y1 - 0.18, z + 0.008], [u + s * 0.026, y1 - 0.28, z + 0.008]], 0.0085, 5), q); b.put(cutOut([[u, y1 - 0.12], [u + s * 0.022, y1 - 0.08], [u + s * 0.006, y1], [u, y1]], z, z + 0.013), steel) } return 0.13 }, // prettier-ignore
    // a square and a rule
    (u) => { b.put(plankAt(u - 0.03, y1 - 0.12, z + 0.005, 0.014, 0.13, 0.006, 0.002, 'z'), D.wood, { up: true }); b.put(plankAt(u + 0.045, y1 - 0.235, z + 0.004, 0.07, 0.014, 0.004, 0), steel); return 0.17 },
    // a coil of rope
    (u) => { b.put(sweep(circle(0.062, 12).map(([p, q]): V3 => [u + 0.01 + p, y1 - 0.08 + q, z + 0.012]), () => circle(0.016, 6), { ring: true, round: true, up: [0, 0, 1] }), D.straw, { plain: true }); return 0.17 },
  ] // prettier-ignore
  let k = Math.floor(d() * each.length)
  while (x < hx - 0.1) x += each[k++ % each.length](x, f[k % 4])
  // a shelf of tins under them
  if (h > 0.72) {
    b.put(plank(-hx + 0.04, hx - 0.04, 0.09, 0.108, 0.012, 0.13, 0.003, 'z'), D.wood)
    for (let i = 0; i * 0.13 + 0.12 < a.w - 0.1; i++) if (d.of(i).yes(0.75)) b.put(turned([[0.042, 0], [0.042, 0.085], [0.036, 0.087], [0, 0.0865]], b.seg(10)), i % 3 ? glaze(tones(D)[i % 4]) : steel, { at: [-hx + 0.12 + i * 0.13, 0.1072, 0.075] }) // prettier-ignore
  }
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** A painter's easel, the picture on it half a day old. */
function canvas(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('canvas')
  const [hx, h] = [a.w / 2, a.h]
  const z = a.d / 2
  const f: Finish = { is: 'wood', c: hex('#c9a06a') }
  const lean = 0.2
  const at = (y: number) => z - 0.06 - y * Math.tan(lean)
  for (const s of [-1, 1]) b.put(sweep([[s * hx * 0.8, 0, at(0)], [s * 0.05, h, at(h)]], () => [[-0.016, -0.011], [0.016, -0.011], [0.016, 0.011], [-0.016, 0.011]], { up: [0, 0, 1] }), f, { up: true }) // prettier-ignore
  b.put(sweep([[0, 0, -z + 0.03], [0, h * 0.94, at(h * 0.94) - 0.012]], () => [[-0.015, -0.011], [0.015, -0.011], [0.015, 0.011], [-0.015, 0.011]], { up: [0, 0, 1] }), f, { up: true }) // prettier-ignore
  b.put(plankAt(0, h - 0.03, at(h) + 0.004, 0.07, 0.03, 0.014, 0.003, 'z'), f)
  const y0 = h * 0.42
  b.put(plankAt(0, y0 - 0.02, at(y0) + 0.028, hx * 0.86, 0.014, 0.034, 0.004), f)
  const [w, t] = [hx * 0.92, Math.min(h * 0.27, hx * 0.92)]
  const way = { at: [0, y0 - 0.008 + t, at(y0) + 0.016 - t * Math.tan(lean)] as V3, turn: [-lean, 0, 0] as V3 }
  b.put(plankAt(0, 0, 0, w, t / Math.cos(lean), 0.011, 0.002, 'z'), D.linen, way)
  b.put(plankAt(0, h * 0.42 + t * 2 + 0.012, at(h * 0.42 + t * 2) + 0.012, 0.035, 0.02, 0.022, 0.003), f)
  const art = painted(a.art ?? d.pick(['hills', 'sea', 'flower', 'lemons', 'balloon', 'field', 'mountains', 'bird', 'vase']), w / t, d, D.plan)
  b.own(
    sheet(
      art.map(({ p, c }) => ({ p: p.map(([x, y]): P2 => [x * t * 0.96, -y * t * 0.96]), c })),
      0.0114,
      0.0002,
    )
      .place([0, 0, 0], FLAT)
      .place(way.at, way.turn),
    'hard',
    'cloth',
  )
  b.solid(-hx, hx, 0, h, -z, z)
  b.mark('stand', [0.12, 0, z + 0.4], { turn: Math.PI, act: 'paint', room: [0.3, 0.3] })
}
/** A painter's small table: brushes in jars, tubes, a palette. */
function paints(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('paints')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const { under } = tableTop(b, D, hx, hz, h, { top: 'plain', edge: 'square' })
  legs(b, D, D.legs === 'trestle' || D.legs === 'hairpin' ? D.legs : 'square', hx - 0.02, hz - 0.02, under, { r: 0.022 })
  b.put(plank(-hx + 0.03, hx - 0.03, 0.2, 0.218, -hz + 0.03, hz - 0.03, 0.003), D.frame)
  const y = h - 0.0008
  for (const [k, x] of [-0.62, -0.18].entries()) {
    const r = 0.036
    b.put(turned([[r * 0.9, 0], [r, 0.01], [r, 0.09], [r * 0.9, 0.09], [r * 0.86, 0.03], [0, 0.03]], b.seg(10)), glaze(k ? '#dfe7e4' : D.plan.accent), { at: [x * hx, y, -hz * 0.5] }) // prettier-ignore
    for (let i = 0; i < 5; i++) {
      const t = i * 1.26
      const [u, v] = [x * hx + Math.cos(t) * 0.018, -hz * 0.5 + Math.sin(t) * 0.018]
      const top: V3 = [x * hx + Math.cos(t) * 0.055, y + 0.2 + (i % 3) * 0.02, -hz * 0.5 + Math.sin(t) * 0.055]
      b.put(rod([u, y + 0.025, v], top, 0.0045, { seg: 5 }), D.wood)
      b.put(turned([[0.007, -0.006], [0.009, 0.01], [0, 0.032]], 5), cloth(tones(D)[i % 4]), { at: top }) // prettier-ignore
    }
  }
  // a palette with its blots, and tubes
  b.put(board(oval(0.13, 0.1, 14), [[0.002, 0], [0, 0.003], [0, 0.008], [0.002, 0.01]]), { is: 'wood', c: hex('#d9b57e') }, { at: [hx * 0.42, y, hz * 0.28], turn: [0, 0.4, 0] }) // prettier-ignore
  const c = ['#d8452f', '#f0b93c', '#3f7fae', '#6f9a4a', '#f4eee2', '#8a4a8a']
  for (let k = 0; k < 6; k++) b.put(turned([[0.017, -0.001], [0.013, 0.006], [0, 0.009]], 7), glaze(c[k], 'paint'), { at: [hx * 0.42 + Math.cos(k * 0.75 + 0.6) * 0.085, y + 0.0095, hz * 0.28 + Math.sin(k * 0.75 + 0.6) * 0.062] }) // prettier-ignore
  for (let k = 0; k < 4; k++)
    b.put(rod([-hx * 0.5 + k * 0.045, y + 0.012, hz * 0.1], [-hx * 0.5 + k * 0.045 + 0.01, y + 0.012, hz * 0.1 + 0.095], 0.0125, { seg: 6, to: 0.009 }), glaze(c[(k + Math.floor(d() * 6)) % 6]))
  for (let k = 0; k < 3; k++) b.put(turned([[0.06, 0], [0.06, 0.1], [0.052, 0.104], [0, 0.103]], b.seg(10)), glaze(c[(k * 2 + 1) % 6]), { at: [-hx * 0.55 + k * hx * 0.5, 0.2172, 0] }) // prettier-ignore
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** A potter's wheel, a vase rising on it, its stool. */
function wheel(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.wood
  const z0 = -hz * 0.35
  const q = hx - 0.03
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(post(x * q, z0 + z * (hz * 0.6), 0, h - 0.1, 0.026, 0.026), f, { up: true })
  for (const y of [0.16, h - 0.17]) {
    for (const z of [-1, 1]) b.put(plankAt(0, y, z0 + z * hz * 0.6, q, 0.03, 0.013, 0.003), f)
    for (const x of [-1, 1]) b.put(plankAt(x * q, y, z0, 0.013, 0.03, hz * 0.6, 0.003), f)
  }
  // a tray round the wheel
  b.put(board(squared(hx, hz * 0.62 + 0.03, 0.05, 3), [[0.01, h - 0.11], [0, h - 0.1], [0, h + 0.03], [0.015, h + 0.03], [0.02, h - 0.08]]), glaze('#cfd6d2'), { at: [0, 0, z0] }) // prettier-ignore
  b.put(turned([[0.028, 0.02], [0.028, h - 0.05], [0.17, h - 0.045], [0.172, h - 0.02], [0, h - 0.02]], b.seg(18)), D.metal, { at: [0, 0, z0] }) // prettier-ignore
  b.put(turned([[0.24, 0.05], [0.245, 0.06], [0.245, 0.11], [0, 0.115]], b.seg(18)), { is: 'stone', c: hex('#a9a296') }, { at: [0, 0, z0] }) // prettier-ignore
  b.put(turned([[0.045, 0], [0.09, 0.06], [0.1, 0.12], [0.07, 0.2], [0.05, 0.24], [0.062, 0.27], [0.054, 0.268], [0.043, 0.24], [0, 0.23]], b.seg(16)), { is: 'cloth', of: 'clay', c: hex('#b8704a') }, { at: [0, h - 0.0208, z0], plain: true }) // prettier-ignore
  // the stool before it, joined to it by its foot board
  const y = 0.48
  const zs = hz - 0.17
  b.put(plankAt(0, 0.045, (z0 + zs) / 2, 0.05, 0.018, (zs - z0) / 2 + 0.1, 0.004), f)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(rod([x * 0.13, 0, zs + z * 0.11], [x * 0.09, y - 0.02, zs + z * 0.08], 0.015, { seg: 7 }), f, { up: true })
  b.put(rod([-0.125, 0.05, zs], [0.125, 0.05, zs], 0.012, { seg: 5 }), f)
  for (const x of [-1, 1]) b.put(rod([x * 0.125, 0.05, zs - 0.105], [x * 0.125, 0.05, zs + 0.105], 0.011, { seg: 5 }), f)
  b.put(turned([[0.15, y - 0.03], [0.16, y - 0.02], [0.16, y - 0.006], [0.15, y], [0, y - 0.004]], b.seg(16)), f, { at: [0, 0, zs] }) // prettier-ignore
  b.mark('sit', [0, y, zs], { turn: Math.PI, room: [0.16, 0.16], act: 'sit' }).solid(-hx, hx, 0, h, -hz, z0 + hz * 0.62)
}

// ───────────────────────────── the class ─────────────────────────────

function schoolDesk(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('desk')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  // a lid aslant, a seat on the same runners
  const f: Finish = { is: 'wood', c: hex(d.pick(['#c29562', '#a9743f', '#d2a566'])) }
  const iron = D.look.id === 'modern' || D.look.id === 'scandi' ? D.metal : D.dark
  const zt = -hz + 0.21
  const zs = hz - 0.17
  const y = 0.4
  for (const x of [-1, 1]) {
    const X = x * (hx - 0.05)
    b.put(plankAt(X, 0.016, 0, 0.018, 0.016, hz, 0.004), iron)
    for (const z of [-0.09, 0.09]) b.put(sweep(curve([[X, 0.02, zt + z * 1.3], [X, h * 0.45, zt + z * 0.35], [X, h - 0.12, zt + z * 1.5]], 2), () => cutRectAt(0.009, 0.013), { up: [1, 0, 0] }), iron) // prettier-ignore
    for (const z of [-0.07, 0.07]) b.put(sweep(curve([[X, 0.02, zs + z * 1.3], [X, y * 0.5, zs + z * 0.4], [X, y - 0.012, zs + z * 1.4]], 2), () => cutRectAt(0.009, 0.013), { up: [1, 0, 0] }), iron) // prettier-ignore
    b.put(sweep([[X, y - 0.02, zs + 0.1], [X, 0.76, zs + 0.155]], () => cutRectAt(0.009, 0.014), { up: [0, 0, 1] }), iron) // prettier-ignore
  }
  for (const x of [-1, 1]) b.put(plankAt(x * (hx - 0.05), y - 0.026, zs, 0.012, 0.008, 0.12, 0.002), iron)
  for (const k of [0, 1, 2]) b.put(plank(-hx, hx, y - 0.02, y, zs - 0.13 + k * 0.088, zs - 0.13 + k * 0.088 + 0.082, 0.004), f)
  for (const [k, s] of [0.55, 0.68].entries()) b.put(plankAt(0, s, zs + 0.112 + k * 0.022, hx, 0.045, 0.009, 0.004, 'z'), f, { turn: [0, 0, 0] })
  b.put(plank(-hx + 0.02, hx - 0.02, h - 0.14, h - 0.035, zt - 0.17, zt + 0.16, 0.004), f, { tone: 0.9 })
  const lid = { at: [0, h - 0.028, zt - 0.005] as V3, turn: [0.12, 0, 0] as V3 }
  b.put(plankAt(0, 0, 0, hx, 0.011, 0.2, 0.005), f, lid)
  if (a.dressed) {
    const T = 0.0108
    b.put(plankAt(-0.02, T + 0.004, 0.02, 0.105, 0.0045, 0.074, 0), glaze(d.pick([D.plan.accent, D.plan.cloth, '#d8a24a']), 'paper'), lid)
    b.put(plankAt(-0.02, T + 0.009, 0.02, 0.1, 0.0035, 0.07, 0), glaze('#f8f3e6', 'paper'), lid)
    b.put(plankAt(-0.02, T + 0.0105, 0.02, 0.0015, 0.003, 0.07, 0), glaze('#cfc6b4', 'paper'), lid)
    b.put(rod([0.14, T + 0.004, -0.04], [0.16, T + 0.004, 0.09], 0.0045, { seg: 5 }), glaze('#e0a82e', 'paint'), lid)
  }
  b.mark('sit', [0, y, zs], { turn: Math.PI, room: [hx, 0.14], act: 'write' }).solid(-hx, hx, 0, h, -hz, hz)
}
const cutRectAt = (x: number, y: number): P2[] => [[-x, -y], [x, -y], [x, y], [-x, y]] // prettier-ignore
function blackboard(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('board')
  const [hx, h] = [a.w / 2, a.h]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  b.put(plank(-hx + 0.01, hx - 0.01, 0.03, h - 0.01, 0, 0.016, 0), glaze(d.pick(['#3d5f50', '#38463f', '#3d5f50']), 'stone'))
  for (const s of [-1, 1]) b.put(plank(s < 0 ? -hx : hx - 0.045, s < 0 ? -hx + 0.045 : hx, 0.02, h, 0, 0.028, 0.004, 'z', true), f, { up: true })
  b.put(plank(-hx + 0.04, hx - 0.04, h - 0.045, h, 0, 0.028, 0.004, 'z', true), f)
  b.put(plank(-hx, hx, 0, 0.03, 0, 0.085, 0.004), f)
  // what the lesson is about
  const w = hex('#f2efe4')
  const line = (p: P2[], t = 0.006, c = w): Patch[] => p.slice(1).map((q, k) => { const o = p[k]; const [u, v] = [q[0] - o[0], q[1] - o[1]]; const l = Math.hypot(u, v) || 1; const [n, m] = [(-v / l) * t, (u / l) * t]; return { p: [[o[0] - n, o[1] - m], [q[0] - n, q[1] - m], [q[0] + n, q[1] + m], [o[0] + n, o[1] + m]] as P2[], c } }) // prettier-ignore
  const ring = (x: number, y: number, r: number, c = w, n = 14) =>
    line(
      steps(0, Math.PI * 2, n).map((t): P2 => [x + Math.cos(t) * r, y + Math.sin(t) * r]),
      0.006,
      c,
    )
  const s = Math.min(hx * 0.42, h * 0.36)
  const z = 0.0163
  const [L, R]: V3[] = [
    [-hx * 0.48, h * 0.52, z],
    [hx * 0.48, h * 0.52, z],
  ]
  const yellow = hex('#f0cf6a')
  const pink = hex('#eea0a0')
  const blue = hex('#9fcbe0')
  const topics: Record<string, Patch[]> = {
    house: [...line([[-0.6, -0.8], [0.6, -0.8], [0.6, 0.1], [-0.6, 0.1], [-0.6, -0.8]]), ...line([[-0.8, 0.05], [0, 0.75], [0.8, 0.05]], 0.012, pink), ...line([[-0.15, -0.8], [-0.15, -0.3], [0.18, -0.3], [0.18, -0.8]]), ...ring(0.85, 0.75, 0.16, yellow)],
    sun: [...ring(0, 0, 0.32, yellow), ...ring(0, 0, 0.75, blue, 20), { p: circle(0.11, 9).map(([x, y]): P2 => [x + 0.75, y]), c: blue }, { p: circle(0.07, 8).map(([x, y]): P2 => [x - 0.38, y + 0.36]), c: pink }],
    sums: [0.6, 0.05, -0.5].flatMap((y, k) => [...ring(-0.72, y, 0.13, [yellow, pink, blue][k], 8), ...line([[-0.42, y], [-0.2, y]]), ...line([[-0.31, y - 0.11], [-0.31, y + 0.11]]), ...ring(0.05, y, 0.13, [yellow, pink, blue][k], 8), ...line([[0.32, y + 0.05], [0.52, y + 0.05]]), ...line([[0.32, y - 0.05], [0.52, y - 0.05]]), ...ring(0.76, y + 0.02, 0.12, w, 8), ...ring(1.02, y + 0.02, 0.12, w, 8)]),
    waves: [0.45, 0.1, -0.25].flatMap((y, k) => line(steps(-0.95, 0.95, 16).map((x): P2 => [x, y + Math.sin(x * 6 + k) * 0.1]), 0.009, [blue, w, yellow][k])),
    flower: [...line([[0, -0.9], [0.02, 0.1]], 0.01, hex('#a9d08a')), ...[0, 1, 2, 3, 4].flatMap((k) => ring(Math.cos(k * 1.257 + 0.3) * 0.26, 0.38 + Math.sin(k * 1.257 + 0.3) * 0.26, 0.17, pink, 8)), ...ring(0, 0.38, 0.1, yellow, 8), ...line([[0.02, -0.5], [0.35, -0.2], [0.02, -0.4]], 0.007, hex('#a9d08a'))],
  } // prettier-ignore
  const two = Object.keys(topics).sort((p, q) => d.of(p)() - d.of(q)())
  drawn(b, topics[two[0]], L, s)
  if (hx > 0.6) drawn(b, topics[two[1]], R, s)
  for (let k = 0; k < 4; k++)
    b.put(rod([-hx * 0.3 + k * 0.09, 0.036, 0.058], [-hx * 0.3 + k * 0.09 + 0.055, 0.036, 0.06], 0.0075, { seg: 5 }), glaze(['#f4f0e6', '#f0cf6a', '#eea0a0', '#9fcbe0'][k], 'stone'))
  b.put(plankAt(hx * 0.42, 0.049, 0.055, 0.07, 0.02, 0.026, 0.004), D.wood)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** A globe on its own stand. */
function globe(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2 - 0.035
  const cy = a.h - r - 0.03
  const f = D.wood
  const R = r + 0.022
  for (let k = 0; k < 3; k++) {
    const t = (k / 3) * Math.PI * 2 + 0.5
    const go = (q: number, y: number): V3 => [Math.sin(t) * q, y, Math.cos(t) * q]
    b.put(sweep(curve([go(R * 0.92, 0), go(R * 0.55, cy * 0.45), go(R * 0.8, cy * 0.8), go(R, cy)], 2), (_, u) => circle(0.018 - 0.006 * u, 7), { round: true }), f, { up: true }) // prettier-ignore
    b.put(rod(go(R * 0.62, cy * 0.3), [0, cy * 0.26, 0], 0.01, { seg: 6 }), f)
  }
  b.put(turned([[0.03, cy * 0.23], [0.034, cy * 0.26], [0, cy * 0.3]], 9), f) // prettier-ignore
  b.put(sweep(circle(R, 20).map(([x, z]): V3 => [x, cy, z]), () => cutRectAt(0.022, 0.009), { ring: true, up: [0, 1, 0] }), f) // prettier-ignore
  const n = b.seg(18)
  const m = b.fine ? 12 : 9
  const d = b.d.of('lands')
  const ball = turned(steps(-1, 1, m).map((t): P2 => [r * Math.sqrt(Math.max(0, 1 - t * t)), r * t]), n) // prettier-ignore
  // lands in lumps, not in spots
  const seeds = Array.from({ length: 7 }, (_, k): V3 => [d.of(k).in(-1, 1), d.of(`y${k}`).in(-0.8, 0.8), d.of(`z${k}`).in(-1, 1)])
  for (let k = 0; k < ball.count; k++) {
    const p = [ball.p[k * 3] / r, ball.p[k * 3 + 1] / r, ball.p[k * 3 + 2] / r]
    ball.m[k] = seeds.some((q) => { const l = Math.hypot(...q); return Math.hypot(p[0] - q[0] / l, p[1] - q[1] / l, p[2] - q[2] / l) < 0.46 }) ? 1 : 0 // prettier-ignore
  }
  b.put(ball.place([0, 0, 0], [0, 0, 0.4]), { is: 'glaze', of: 'paper', c: hex(D.look.id === 'royal' || D.look.id === 'classic' ? '#8fa9a0' : '#5f9db0'), c2: hex('#c9b06a') }, { at: [0, cy, 0] })
  b.put(sweep(steps(-1.4, 1.4, 10).map((t): V3 => [Math.cos(t) * (r + 0.012), cy + Math.sin(t) * (r + 0.012), 0]), () => cutRectAt(0.004, 0.01), { up: [0, 0, 1] }), D.metal) // prettier-ignore
  b.put(rod([0, cy, 0], [R, cy, 0], 0.006, { seg: 4 }), D.metal)
  b.solid(-R, R, 0, a.h, -R, R)
}

// ───────────────────────────── the surgery ─────────────────────────────

function couch(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const c: Finish = { is: 'leather', c: hex(D.look.plans[0] ? D.plan.cloth : '#5f8a8a') }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(post(x * (hx - 0.05), z * (hz - 0.12), 0, h - 0.12, 0.018, 0.018), D.metal)
  for (const z of [-1, 1]) b.put(plankAt(0, 0.16, z * (hz - 0.12), hx - 0.05, 0.012, 0.012, 0), D.metal)
  for (const x of [-1, 1]) b.put(plankAt(x * (hx - 0.05), 0.16, 0, 0.012, 0.012, hz - 0.12, 0), D.metal)
  b.put(plank(-hx + 0.02, hx - 0.02, h - 0.15, h - 0.095, -hz + 0.02, hz - 0.02, 0.005), glaze('#eeece4'))
  cushion(b, c, -hx, hx, h - 0.1, h, -hz + 0.5, hz, { nx: 4, nz: 5 })
  // its head end raised a little
  const s = pillow(hx, 0.05, 0.27, { nx: 4, nz: 4, square: 6, corner: 0.05 })
  b.put(s, c, { at: [0, h - 0.0 + 0.0, -hz + 0.27], turn: [0.38, 0, 0] })
  b.put(plankAt(0, h - 0.07, -hz + 0.2, hx - 0.1, 0.06, 0.03, 0.004), D.metal)
  b.put(pillow(0.17, 0.045, 0.11, { nx: 4, nz: 4, square: 3 }), D.linen, { at: [0, h + 0.098, -hz + 0.17], turn: [0.38, 0, 0], plain: true })
  // paper from its roll over the couch
  b.put(thrown([[h - 0.13, hz + 0.017], [h - 0.03, hz + 0.013], [h + 0.0035, hz - 0.03], [h + 0.0045, 0], [h + 0.0045, -hz + 0.52]], hx * 0.62, { nx: 2, thick: 0.006 }), D.linen, { plain: true }) // prettier-ignore
  // a step up to it
  if (a.extra) {
    b.put(plank(hx + 0.03, hx + 0.33, 0.17, 0.2, hz - 0.62, hz - 0.18, 0.005), D.wood)
    for (const x of [0.06, 0.3]) for (const z of [-0.58, -0.22]) b.put(rod([hx + x, 0, hz + z], [hx + x, 0.175, hz + z], 0.013, { seg: 6 }), D.metal)
    b.put(rod([hx - 0.05, 0.155, hz - 0.4], [hx + 0.1, 0.172, hz - 0.4], 0.01, { seg: 5 }), D.metal)
  }
  b.mark('lie', [0, h + 0.004, 0], { turn: 0, room: [hx, hz], act: 'lie' }).solid(-hx, hx, 0, h, -hz, hz)
}
/** Rows of marks to be read from afar, smaller and smaller. */
function eyechart(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w / 2, a.h]
  b.put(plank(-hx, hx, 0, h, 0, 0.016, 0.003, 'z'), D.frame.is === 'metal' ? D.metal : D.wood)
  b.put(plank(-hx + 0.014, hx - 0.014, 0.014, h - 0.014, 0.01, 0.0172, 0), glaze('#faf7ee', 'paper'))
  const d = b.d.of('chart')
  const l: Patch[] = []
  const ink = hex('#2e2c2a')
  let y = h - 0.05
  for (let k = 0; k < 6; k++) {
    const s = (hx * 0.52) / (1 + k * 0.62)
    const n = k + 1
    for (let i = 0; i < n; i++) {
      // three bars and a back, turned any way
      const x = (i - (n - 1) / 2) * s * 1.75
      const t = d.of(k * 9 + i).pick([0, 1, 2, 3])
      const go = ([u, v]: P2): P2 => { const [p, q] = [[u, v], [-v, u], [-u, -v], [v, -u]][t]; return [x + (p * s) / 2, y - s / 2 + (q * s) / 2] } // prettier-ignore
      for (const [u0, u1, v0, v1] of [[-1, -0.6, -1, 1], [-0.6, 1, 0.6, 1], [-0.6, 1, -0.2, 0.2], [-0.6, 1, -1, -0.6]]) l.push({ p: ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as P2[]).map(go), c: ink }) // prettier-ignore
    }
    y -= s + 0.034
    if (y < 0.06) break
  }
  drawn(b, l, [0, 0, 0.0174])
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** One stands on it and is weighed and measured. */
function scale(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = glaze('#eeece4')
  b.put(plank(-hx, hx, 0.012, 0.075, -hz, hz, 0.01), f)
  b.put(plank(-hx + 0.03, hx - 0.03, 0.07, 0.082, -hz + 0.12, hz - 0.03, 0.002), D.dark)
  b.put(plank(-hx + 0.04, hx - 0.04, 0, 0.02, -hz + 0.04, hz - 0.04, 0), D.dark)
  b.put(plankAt(0, h * 0.43, -hz + 0.045, 0.035, h * 0.4, 0.022, 0.006, 'z'), f, { up: true })
  b.put(plankAt(0, h * 0.8, -hz + 0.055, 0.15, 0.035, 0.02, 0.006, 'z'), f)
  b.put(plankAt(0, h * 0.8, -hz + 0.076, 0.13, 0.008, 0.005, 0), D.dark)
  b.put(plankAt(0.04, h * 0.8, -hz + 0.082, 0.014, 0.026, 0.01, 0.003, 'z'), D.metal)
  b.put(rod([0, h * 0.8, -hz + 0.04], [0, h, -hz + 0.04], 0.009, { seg: 6 }), D.metal)
  b.put(plankAt(0, h - 0.012, -hz + 0.13, 0.022, 0.007, 0.1, 0.002), D.metal)
  b.mark('stand', [0, 0.082, 0.02], { turn: 0, act: 'hips', room: [0.2, 0.2] }).solid(-hx, hx, 0, h, -hz, hz)
}

// ───────────────────────────── the bakery ─────────────────────────────

const CRUST = ['#c98a4a', '#b8703a', '#d99c58', '#a9622f']
/** A loaf of one kind or another, its foot at `at`. */
export function loaf(b: Bench, at: V3, kind: number, s: number, turn = 0) {
  const crust: Finish = { is: 'glaze', of: 'food', c: hex(CRUST[kind % 4]), c2: hex('#ecd0a0') }
  const o = { at: [at[0], at[1] - 0.0035 * s, at[2]] as V3, turn: [0, turn, 0] as V3, plain: true }
  if (kind % 4 === 0) b.put(pillow(0.05 * s, 0.045 * s, 0.13 * s, { nx: 3, nz: 6, square: 2.4, under: 0.3, mark: (_, j) => j % 2 === 1 }).place([0, 0.011 * s, 0]), crust, o)
  else if (kind % 4 === 1) {
    const l = turned([[0.055, 0], [0.085, 0.014], [0.088, 0.04], [0.06, 0.066], [0, 0.076]].map(([r, y]): P2 => [r * s, y * s]), 9) // prettier-ignore
    for (let k = 27; k < l.count; k++) l.m[k] = k % 3 ? 0 : 1
    b.put(l, crust, o)
  } else if (kind % 4 === 2) b.put(pillow(0.03 * s, 0.026 * s, 0.17 * s, { nx: 3, nz: 8, square: 2, under: 0.4, mark: (_, j) => j % 2 === 1 }).place([0, 0.008 * s, 0]), crust, o)
  else b.put(sweep(circle(0.05 * s, 9).map(([x, z]): V3 => [x, 0.0215 * s, z]), () => circle(0.028 * s, 6), { ring: true, round: true }), crust, o) // prettier-ignore
}
/** A counter one sees into: cakes on its shelves, loaves on its top. */
function cakes(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('cakes')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const m = 0.34
  carcass(b, D, -hx, hx, 0.07, m, -hz, hz - 0.018)
  b.put(plank(-hx + 0.03, hx - 0.03, 0, 0.08, -hz + 0.03, hz - 0.06, 0), D.dark)
  const n = Math.max(2, Math.round(a.w / 0.5))
  for (let k = 0; k < n; k++)
    front(b, D, -hx + 0.012 + ((a.w - 0.024) * k) / n, -hx + 0.012 + ((a.w - 0.024) * (k + 1)) / n, 0.08, m - 0.004, hz - 0.018, {
      hand: 'no',
      kind: D.door === 'glass' || D.door === 'louvre' ? 'framed' : D.door,
    })
  const inner = { is: 'paint' as const, c: mixed(hex(D.plan.wall), [1, 1, 1], 0.4) }
  const ys = shelves(b, D, -hx, hx, m - 0.002, h - 0.025, -hz, hz - 0.03, 2, { inner, f: D.frame })
  b.put(board(squared(hx + 0.02, hz + 0.01), [[0.006, 0], [0, 0.006], [0, 0.024], [0.008, 0.03]]), D.stone ?? D.topped, { at: [0, h - 0.03, 0] }) // prettier-ignore
  // its glass is only its brass edges: what is in it is to be seen
  for (const x of [-hx + 0.012, 0, hx - 0.012]) b.put(plankAt(x, (m + h) / 2 - 0.014, hz - 0.022, 0.009, (h - m) / 2 - 0.014, 0.008, 0.002, 'z'), D.metal, { up: true })
  for (const y of [m + 0.02, h - 0.034]) b.put(plankAt(0, y, hz - 0.021, hx - 0.004, 0.009, 0.009, 0.002), D.metal)
  for (const [k, y] of ys.entries()) {
    let x = -hx + 0.17
    let i = 0
    while (x < hx - 0.13) {
      // (each shelf has its share; past it, what is made of few faces)
      const what = b.tris() > 650 + 720 * (k + 1) ? 'rolls' : d.of(`${k} ${i++}`).pick(['cake', 'tarts', 'loaves', 'buns'])
      if (what === 'cake') cake(b, [x, y - 0.0008, 0.02], d.of(`cake ${k} ${i}`))
      else {
        b.put(plankAt(x, y + 0.006, 0.02, 0.13, 0.0075, 0.17, 0.003), what === 'tarts' ? glaze('#f4eee2') : D.wood)
        const T = y + 0.0128
        if (what === 'rolls') for (const q of [-1, 0, 1]) b.put(turned([[0.03, 0], [0.036, 0.02], [0, 0.04]], 6), glaze(CRUST[(q + i++ + 4) % 4], 'food'), { at: [x + q * 0.083, T, 0.02] }) // prettier-ignore
        else if (what === 'loaves') for (const q of [-1, 0, 1]) loaf(b, [x + q * 0.083, T, 0.02], 0, 0.82, 0.06 * q)
        else for (const q of [-1, 0, 1]) for (const w of [-1, 1]) {
          const p: V3 = [x + q * 0.082, T, 0.02 + w * 0.075]
          if (what === 'buns') b.put(turned([[0.026, 0], [0.037, 0.012], [0.032, 0.03], [0, 0.04]], 7), glaze(CRUST[(q + w + 4) % 4], 'food'), { at: p }) // prettier-ignore
          else {
            b.put(turned([[0.026, 0], [0.037, 0.018], [0.03, 0.018], [0, 0.014]], 7), glaze('#d9a860', 'food'), { at: p }) // prettier-ignore
            b.put(turned([[0.028, 0.013], [0.02, 0.026], [0, 0.03]], 7), glaze(['#c8323a', '#f0cf6a', '#6b4130'][(k + i + q + 1) % 3], 'food'), { at: p }) // prettier-ignore
          }
        } // prettier-ignore
      }
      x += 0.31
    }
  }
  if (a.dressed) {
    const y = h - 0.0008
    b.put(turned([[0.12, 0], [0.17, 0.05], [0.175, 0.06], [0.16, 0.058], [0.1, 0.018], [0, 0.016]], b.seg(14)), D.straw, { at: [-hx + 0.24, y, 0.02], plain: true }) // prettier-ignore
    for (let k = 0; k < 6; k++) loaf(b, [-hx + 0.24 + Math.cos(k * 1.05) * 0.075, y + 0.03, 0.02 + Math.sin(k * 1.05) * 0.075], 1, 0.72, k)
    if (a.w > 1.1) cake(b, [hx - 0.24, y, 0.02], d.of('top'))
  }
  b.mark('top', [0, h, 0], { room: [Math.max(0.06, hx - 0.45), hz - 0.06] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** An oven of brick, its mouth glowing, wood under it. */
function oven(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('oven')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const brick: Finish = { is: 'stone', of: 'brick', c: hex(d.pick(['#b9694a', '#c9b79a', '#a8573c'])), c2: hex('#d8c6a8') }
  const base = 0.78
  const pale = mixed(brick.c, [1, 0.96, 0.88], 0.62)
  for (const s of [-1, 1]) b.put(plank(s < 0 ? -hx : 0.36, s < 0 ? -0.36 : hx, 0, base, -hz, hz - 0.012, 0), { is: 'stone', c: pale })
  b.put(plank(-0.37, 0.37, 0, base, -hz, -hz + 0.12, 0), { is: 'stone', c: hex('#4a3a30') })
  b.put(plank(-hx, hx, base - 0.16, base, -hz, hz - 0.012, 0), { is: 'stone', c: pale })
  b.put(plank(-hx - 0.03, hx + 0.03, base - 0.004, base + 0.055, -hz, hz + 0.05, 0.01), D.stone ?? { is: 'stone', c: hex('#d9cdb8') })
  logs(b, [0, 0.0, -0.02], 0.3)
  logs(b, [0, 0.112, -0.02], 0.28)
  // its dome, and the arch of its mouth in bricks
  const top = base + 0.054
  const H = h - top
  b.put(sweep([[0, top, -hz], [0, top, hz - 0.1]], () => [[-hx + 0.02, 0], [hx - 0.02, 0], ...steps(0, Math.PI, 10).map((t): P2 => [Math.cos(t) * (hx - 0.02), H * 0.36 + Math.sin(t) * H * 0.6])], { up: [0, 1, 0] }), { is: 'paint', c: mixed(hex(D.plan.wall), [1, 1, 1], 0.45) }) // prettier-ignore
  const [w, r] = [0.27, 0.27]
  const zf = hz - 0.1
  const mouth = (q: number): P2[] => [[-w * q, 0], [w * q, 0], ...steps(0, Math.PI, 8).map((t): P2 => [Math.cos(t) * r * q, 0.1 + Math.sin(t) * r * 0.86 * q])] // prettier-ignore
  b.put(sweep([[0, top, zf - 0.02], [0, top, zf + 0.004]], () => mouth(1), { up: [0, 1, 0] }), { is: 'stone', c: hex('#33251e') }) // prettier-ignore
  const n = 9
  for (let k = 0; k < n; k++) {
    const t = ((k + 0.5) / n) * Math.PI
    b.put(plankAt(0, r * 1.0 + 0.05, 0, 0.05, 0.055, 0.03, 0.005, 'z'), brick, {
      at: [0, top + 0.1, zf + 0.02],
      turn: [0, 0, t - Math.PI / 2],
      scale: [1, 0.95, 1],
      tone: d.of(k).in(0.86, 1.12),
    })
  }
  for (const s of [-1, 1]) b.put(plankAt(s * (r + 0.052), top + 0.048, zf + 0.02, 0.052, 0.05, 0.03, 0.005, 'z'), brick)
  b.own(sheet([{ p: mouth(0.78).map(([x, y]): P2 => [x, -y - 0.01]), c: hex('#e8662c') }, { p: mouth(0.52).map(([x, y]): P2 => [x, -y - 0.01]), c: hex('#ffc04a') }], 0, 0.0004).place([0, top, zf + 0.0046], FLAT), 'glow', 'none') // prettier-ignore
  b.put(plank(-0.13, 0.13, h - 0.16, h, -hz + 0.05, -hz + 0.35, 0.01), { is: 'paint', c: mixed(hex(D.plan.wall), [1, 1, 1], 0.45) })
  // loaves on its ledge, the long peel leaning by it
  if (a.dressed) {
    for (const [k, x] of [-0.42, 0.44].entries()) if (Math.abs(x) + 0.09 < hx) loaf(b, [x, top - 0.0006, hz - 0.04], 1, 0.95, k)
    const x = hx - 0.09
    b.put(rod([x, 0.05, hz + 0.13], [x, 1.5, hz - 0.075], 0.0125, { seg: 6 }), D.wood, { up: true })
    b.put(board((i) => circle(1, 12).map(([u, v]): P2 => [u * (0.11 - i), v * (0.15 - i)]), [[0.004, 0], [0, 0.004], [0, 0.012], [0.004, 0.016]]).place([0, 0, 0], FLAT), D.wood, { at: [x, 1.6, hz - 0.098], turn: [-0.14, 0, 0] }) // prettier-ignore
    b.put(turned([[0.016, 0], [0.018, 0.05], [0, 0.07]], 7), D.dark, { at: [x, 0, hz + 0.134] }) // prettier-ignore
  }
  b.mark('light', [0, top + 0.15, hz + 0.1]).mark('stand', [0, 0, hz + 0.5], { turn: Math.PI, act: 'stir', room: [0.35, 0.3] })
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** A tall trolley of trays. */
function trays(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('trays')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.look.id === 'industrial' || D.look.id === 'modern' || D.look.id === 'deco' ? D.metal : D.wood
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      b.put(post(x * (hx - 0.015), z * (hz - 0.015), 0.06, h, 0.014, 0.014), f, { up: true })
      b.put(sweep([[x * (hx - 0.015) - 0.01, 0.034, z * (hz - 0.015)], [x * (hx - 0.015) + 0.01, 0.034, z * (hz - 0.015)]], () => circle(0.034, 10), { round: true }), D.dark) // prettier-ignore
    }
    b.put(plankAt(x * (hx - 0.015), h - 0.02, 0, 0.012, 0.016, hz - 0.02, 0.002), f)
  }
  for (const z of [-1, 1]) b.put(plankAt(0, h - 0.02, z * (hz - 0.015), hx - 0.02, 0.016, 0.012, 0.002), f)
  const n = 5
  for (let k = 0; k < n; k++) {
    const y = 0.16 + ((h - 0.42) * k) / (n - 1)
    b.put(plank(-hx + 0.01, hx - 0.01, y, y + 0.016, -hz + 0.01, hz - 0.01, 0.003), k % 2 ? D.metal : f)
    const kind = d.of(k).pick([0, 1, 2, 3, 0])
    if (d.of(`${k} full`).yes(0.12)) continue
    // (a row less on each, where all of them full are too much)
    const m = (kind === 2 ? 5 : kind === 0 ? 4 : 3) - (a.dressed ? 0 : 1)
    for (let i = 0; i < m; i++) {
      const x = -hx + 0.07 + ((a.w - 0.14) * (i + 0.5)) / m
      if (kind === 0 || kind === 2) loaf(b, [x, y + 0.0152, 0.0], kind, kind === 2 ? 0.95 : 1, d.of(i).bell() * 0.08)
      else for (const z of [-0.11, 0.1]) loaf(b, [x, y + 0.0152, z], kind, 0.86, i)
    }
  }
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** The wide hearth of a farmhouse kitchen: stone cheeks, a beam, a hood to the ceiling, a cauldron over the fire. */
function hearth(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('hearth')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const stone: Finish = { is: 'stone', c: hex(d.pick(['#b9a88e', '#a99a86', '#c7b594', '#b5785a'])) }
  const m = hx - 0.3
  const y1 = 1.28
  const z1 = hz - 0.1
  const soot: Finish = { is: 'stone', c: hex('#2f2824') }
  for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [-hx, -m] : [m, hx]
    b.put(plank(p + 0.006, q - 0.006, 0, y1, -hz, z1 - 0.014, 0), stone, { tone: 0.6 })
    const n = 8
    for (let k = 0; k < n; k++) {
      const [y0, y2] = [(y1 * k) / n, (y1 * (k + 1)) / n]
      const cut = k % 3 === 1 ? [0, 1] : [0, d.of(`${s} ${k}`).in(0.36, 0.64), 1]
      for (let i = 0; i + 1 < cut.length; i++)
        b.put(plank(p + (q - p) * cut[i] + 0.003, p + (q - p) * cut[i + 1] - 0.003, y0 + 0.003, y2 - 0.003, z1 - 0.06, z1 + d.of(`${k} ${i} ${s}`).in(-0.004, 0.012), 0.012, 'z', true), stone, {
          tone: d.of(`t${k} ${i} ${s}`).in(0.82, 1.14),
        })
    }
  }
  // the beam, the hood over it drawing in
  b.put(plank(-hx - 0.05, hx + 0.05, y1 - 0.01, y1 + 0.19, -hz, hz - 0.02, 0.014, 'z'), D.wood, { tone: 0.92 })
  b.put(plank(-hx - 0.09, hx + 0.09, y1 + 0.185, y1 + 0.225, -hz, hz + 0.04, 0.008), D.wood)
  const y2 = y1 + 0.222
  if (h > y2 + 0.15) b.put(sweep([[0, y2, -hz], [0, h, -hz]], (i) => (i ? [[-hx * 0.62, 0], [hx * 0.62, 0], [hx * 0.62, a.d * 0.55], [-hx * 0.62, a.d * 0.55]] : [[-hx + 0.04, 0], [hx - 0.04, 0], [hx - 0.04, a.d - 0.16], [-hx + 0.04, a.d - 0.16]]).map(([x, z]): P2 => [x, z]), { up: [0, 0, 1] }), { is: 'paint', c: mixed(hex(D.plan.wall), [1, 1, 1], 0.5) }) // prettier-ignore
  b.put(plank(-m - 0.01, m + 0.01, 0, y1, -hz, -hz + 0.03, 0), soot)
  for (const s of [-1, 1]) b.put(plankAt(s * m, y1 / 2, (z1 - hz) / 2 - 0.02, 0.008, y1 / 2, (z1 + hz) / 2 - 0.03, 0), soot, { tone: 1.3 })
  b.put(plank(-hx - 0.02, hx + 0.02, 0, 0.05, -hz, hz + 0.16, 0.01), stone, { tone: 0.88 })
  const z = -hz + 0.27
  logs(b, [0, 0.045, z], m * 0.55)
  flame(b, [0, 0.12, z], 1.05)
  // a pot over it from its crane
  b.put(pipe(curve([[-m + 0.02, 0.95, z], [-m * 0.4, 1.04, z], [0.02, 1.02, z]], 2), 0.013, 6), D.dark) // prettier-ignore
  b.put(rod([-m + 0.008, 0.3, z], [-m + 0.008, 1.0, z], 0.017, { seg: 6 }), D.dark)
  b.put(rod([0, 1.03, z], [0, 0.69, z], 0.007, { seg: 5 }), D.dark)
  b.put(turned([[0.06, 0], [0.13, 0.05], [0.15, 0.12], [0.12, 0.2], [0.135, 0.215], [0.118, 0.215], [0.1, 0.18], [0, 0.178]], b.seg(14)), D.dark, { at: [0, 0.42, z], tone: 1.4 }) // prettier-ignore
  b.put(pipe(curve([[-0.125, 0.62, z], [-0.09, 0.73, z], [0.09, 0.73, z], [0.125, 0.62, z]], 2), 0.007, 5), D.dark) // prettier-ignore
  if (a.dressed) dress(b, D, d.of('dress'), 'kitchen', { x0: -hx + 0.02, x1: hx - 0.02, z0: hz - 0.115, z1: hz + 0.02, y: y1 + 0.225, high: 0.24 }, 4)
  b.mark('light', [0, 0.35, hz + 0.1]).mark('stand', [0, 0, hz + 0.5], { turn: Math.PI, act: 'stir', room: [0.3, 0.3] })
  b.solid(-hx, hx, 0, h, -hz, hz)
}

// ───────────────────────────── the library, the garden room, a child's ─────────────────────────────

/** Steps to the high shelves. */
function ladder(b: Bench, D: Design, a: Ask) {
  const [hx, h] = [a.w / 2, a.h]
  const z = a.d / 2
  const at = (y: number) => z - 0.02 - (y / h) * (a.d - 0.05)
  for (const s of [-1, 1]) b.put(sweep([[s * (hx - 0.016), 0, at(0)], [s * (hx - 0.026), h, at(h)]], () => cutRectAt(0.014, 0.024), { up: [0, 0, 1] }), D.wood, { up: true }) // prettier-ignore
  const n = Math.round(h / 0.27)
  for (let k = 1; k < n; k++) b.put(plankAt(0, (h * k) / n, at((h * k) / n), hx - 0.022, 0.011, 0.038, 0.004), D.wood)
  if (D.look.id === 'royal' || D.look.id === 'classic' || D.look.id === 'deco') for (const s of [-1, 1]) b.put(turned([[0.014, -0.004], [0.02, 0.014], [0, 0.036]], 8), D.metal, { at: [s * (hx - 0.026), h, at(h)] }) // prettier-ignore
  b.solid(-hx, hx, 0, h, -z, z)
}
/** Open cubes, baskets in some, books and toys in the rest. */
function cubes(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('cubes')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const n = Math.max(2, Math.round(a.w / 0.38))
  const m = Math.max(1, Math.round(h / 0.38))
  const t = 0.022
  const ys = shelves(b, D, -hx, hx, 0, h, -hz, hz, m, { t })
  const w = (a.w - t) / n
  for (let i = 1; i < n; i++) b.put(plank(-hx + i * w, -hx + i * w + t, 0.01, h - 0.01, -hz + 0.004, hz - 0.004, 0.003, 'z'), D.frame, { up: true })
  const tall = ys[1] ? ys[1] - ys[0] - t : h - t * 2
  for (const [k, y] of ys.entries())
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [-hx + i * w + t + 0.012, -hx + (i + 1) * w - 0.012]
      const x = (x0 + x1) / 2
      const q = d.of(`${k} ${i}`)
      const what = q.pick(['basket', 'books', 'things', 'basket', 'none', 'books'])
      if (what === 'basket') {
        const c = q.of('c').pick([D.straw, D.accent, D.cloth.is === 'leather' ? D.second : D.cloth, D.straw])
        b.put(plank(x0, x1, y - 0.0008, y + tall * 0.72, -hz + 0.03, hz - 0.02, 0.014, 'z'), c, { plain: true })
        b.put(plankAt(x, y + tall * 0.5, hz - 0.019, 0.04, 0.012, 0.004, 0), c, { tone: 0.55, plain: true })
      } else if (what === 'things') thing(b, D, q.of('t'), q.of('k').pick(['bear', 'plant', 'box', 'globe', 'stack', 'vase'] as never[]), [x, y, 0.02], w * 0.36, tall - 0.03)
      else if (what === 'books')
        for (let j = 0; j < 7; j++) {
          const bw = 0.028 + q.of(j)() * 0.018
          const bx = x0 + 0.01 + j * 0.042
          if (bx + bw < x1)
            b.put(
              plank(bx, bx + bw, y - 0.0008, y + tall * (0.6 + q.of(`h${j}`)() * 0.28), -hz + 0.05, hz - 0.05, 0.003, 'z'),
              glaze(q.of(`c${j}`).pick([...tones(D), '#c25b46', '#f0b93c', '#4f7a8a']), 'paper'),
            )
        }
    }
  if (a.extra) {
    // its back is to the room: a frame round panels, in the look's paint
    const c = D.frame.is === 'paint' ? D.frame : { is: 'paint' as const, c: mixed(hex(D.plan.paint), D.frame.c, 0.15) }
    const [e, r] = [0.036, -hz - 0.011]
    const s = Math.min(3, Math.max(2, Math.round(a.w / 0.42)))
    for (const y of [0.012, h - 0.012 - e]) b.put(plank(-hx + 0.004, hx - 0.004, y, y + e, r, -hz + 0.004, 0.004), D.frame)
    for (let i = 0; i <= s; i++) {
      const x = -hx + 0.004 + ((a.w - 0.008 - e) * i) / s
      b.put(plank(x, x + e, 0.03, h - 0.03, r + 0.001, -hz + 0.004, 0.003, 'z', true), D.frame, { up: true })
    }
    b.put(plank(-hx + 0.02, hx - 0.02, 0.03, h - 0.03, r + 0.007, -hz + 0.004, 0), c, { up: true, tone: 0.94 })
  }
  b.mark('top', [0, h, 0], { room: [hx - 0.03, hz - 0.03] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A tent to play in: four poles, a cloth round them, its door tied back. */
function tent(b: Bench, D: Design, a: Ask) {
  const [r, h] = [a.w / 2, a.h]
  const top = h * 0.84
  const f = D.wood
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(rod([x * (r - 0.02), 0, z * (r - 0.02)], [-x * 0.1, h, -z * 0.1], 0.013, { seg: 6 }), f, { up: true })
  const at = (y: number) => (r - 0.02) * (1 - y / top) + 0.012
  const c = { ...(D.linen as Finish), c2: hex(D.plan.accent) }
  // three sides whole, the front in two flaps
  const wall = (g: number) => sweep(steps(0.012, top - 0.02, 6).map((y): V3 => [0, y, at(y)]), (i) => { const w = at(0.012 + ((top - 0.032) * i) / 6); return [[-w, -0.006], [w, -0.006], [w, 0.006], [-w, 0.006]] }, { up: [0, 0, 1] }).place([0, 0, 0], [0, g, 0]) // prettier-ignore
  for (const g of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const s = wall(g)
    b.put(s, c, { plain: true, tone: g === Math.PI ? 0.82 : 1 })
  }
  for (const s of [-1, 1]) {
    const flap: [number, number, number][] = [[0.012, 0.52, 1], [0.35, 0.72, 1], [0.6, 0.5, 1], [top - 0.02, 0, 1]].map(([y, k, l]) => [y, k, l]) // prettier-ignore
    b.put(sweep(flap.map(([y]): V3 => [0, y, at(y) + 0.008]), (i) => { const w = at(flap[i][0]); const p = w * flap[i][1]; return s > 0 ? [[p, -0.006], [w, -0.006], [w, 0.006], [p, 0.006]] : [[-w, -0.006], [-p, -0.006], [-p, 0.006], [-w, 0.006]] }, { up: [0, 0, 1] }), D.accent, { plain: true }) // prettier-ignore
    b.put(rod([s * at(0.35) * 0.74, 0.35, at(0.35) + 0.005], [s * (at(0.35) + 0.01), 0.39, at(0.39)], 0.01, { seg: 5 }), D.second)
  }
  // stars or spots sewn on it, a soft floor, a cushion in it
  for (const g of [Math.PI / 2, -Math.PI / 2]) for (const [y, u] of [[0.25, -0.4], [0.32, 0.4], [0.6, 0.02], [0.9, -0.1]]) if (y < top - 0.25) b.own(sheet([{ p: circle(0.045, 8), c: hex(D.plan.accent) }], 0).place([0, 0, 0], FLAT).place([u * at(y), y, at(y) + 0.0085], [-Math.atan((r - 0.02) / top), 0, 0]).place([0, 0, 0], [0, g, 0]), 'soft', 'cloth') // prettier-ignore
  b.put(plank(-r + 0.05, r - 0.05, 0, 0.035, -r + 0.05, r - 0.06, 0.01), D.cloth.is === 'leather' ? D.second : D.cloth, { plain: true })
  thrownCushion(b, D.second, [-0.1, 0.17, -r * 0.38], 0.15, 0.5, 0.3)
  // a pennant on it
  b.put(sweep([[0.1, h - 0.02, 0.098], [0.1, h - 0.02, 0.104]], () => [[0, 0], [0.16, -0.045], [0, -0.1]]), D.accent, { plain: true }) // prettier-ignore
  b.mark('sit', [0, 0.035, r * 0.35], { turn: 0, act: 'floor', room: [0.3, 0.3] }).solid(-r, r, 0, h * 0.7, -r, r)
}
/** A small slide with its steps. */
function slide(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const y = h - 0.22
  const zt = -hz + 0.34
  const c = [D.plan.accent, D.plan.cloth, D.plan.second]
  for (const s of [-1, 1]) {
    // its steps' cheeks, and a rail to hold
    b.put(sweep([[s * (hx - 0.012) - 0.012, 0, 0], [s * (hx - 0.012) + 0.012, 0, 0]], () => [[hz, 0], [hz - 0.1, 0], [-zt + 0.16, y - 0.02], [-zt - 0.03, y - 0.02], [-zt - 0.03, 0], [-zt - 0.09, 0], [-zt - 0.09, y + 0.02], [-zt + 0.2, y + 0.02]], { up: [0, 1, 0] }), paint(c[1]), { up: true }) // prettier-ignore
    b.put(pipe(curve([[s * (hx - 0.01), y - 0.03, zt - 0.17], [s * (hx - 0.01), h, zt - 0.14], [s * (hx - 0.01), h, zt + 0.02], [s * (hx - 0.01), y, zt + 0.07]], 2), 0.013, 6), paint(c[0])) // prettier-ignore
  }
  b.put(plank(-hx + 0.015, hx - 0.015, y - 0.02, y + 0.004, zt - 0.2, zt + 0.08, 0.005), paint(c[2]))
  const n = 3
  for (let k = 0; k < n; k++) {
    const u = (k + 0.6) / (n + 0.4)
    b.put(plankAt(0, y * u, -hz + 0.05 + (zt - 0.16 + hz - 0.05) * u, hx - 0.015, 0.011, 0.045, 0.004), paint(c[2]))
  }
  // the way down, flat at its end
  const way = curve([[0, y + 0.002, zt + 0.04], [0, y * 0.72, zt + (hz - zt) * 0.3], [0, y * 0.22, zt + (hz - zt) * 0.72], [0, 0.07, hz - 0.12], [0, 0.065, hz - 0.01]], 3) // prettier-ignore
  const w = hx - 0.035
  b.put(sweep(way, () => [[-w, -0.012], [w, -0.012], [w, 0.055], [w - 0.02, 0.055], [w - 0.024, 0.004], [-w + 0.024, 0.004], [-w + 0.02, 0.055], [-w, 0.055]]), paint(c[0])) // prettier-ignore
  b.put(plankAt(0, 0.03, hz - 0.08, w * 0.8, 0.03, 0.03, 0.004), paint(c[1]))
  b.solid(-hx, hx, 0, y, -hz, hz)
}
/** A kitchen a child cooks in. */
function toyKitchen(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const m = h * 0.56
  const f = D.frame.is === 'metal' ? paint(D.plan.paint) : D.frame
  carcass(b, D, -hx, hx, 0, m, -hz, hz - 0.014, f)
  for (const s of [-1, 1])
    front(b, D, s < 0 ? -hx + 0.01 : 0.004, s < 0 ? -0.004 : hx - 0.01, 0.03, m - 0.016, hz - 0.014, { kind: 'flat', hand: s < 0 ? 'no' : 'l', f: s < 0 ? paint(D.plan.accent) : f })
  // the oven's window
  b.put(plankAt(-hx / 2, m * 0.48, hz + 0.003, hx * 0.32, m * 0.22, 0.004, 0.002, 'z'), { is: 'glass', c: hex('#5a5048') })
  b.put(rod([-hx * 0.82, m - 0.06, hz + 0.018], [-hx * 0.18, m - 0.06, hz + 0.018], 0.008, { seg: 6 }), D.metal)
  for (const x of [-0.8, -0.2]) b.put(rod([x * hx, m - 0.06, hz - 0.004], [x * hx, m - 0.06, hz + 0.02], 0.007, { seg: 5 }), D.metal)
  b.put(plank(-hx - 0.012, hx + 0.012, m - 0.004, m + 0.02, -hz, hz + 0.012, 0.005), D.wood)
  const y = m + 0.0192
  for (const z of [-0.45, 0.4]) b.put(turned([[0.055, 0], [0.055, 0.006], [0.04, 0.008], [0, 0.007]], b.seg(12)), D.dark, { at: [-hx * 0.55, y, z * hz] }) // prettier-ignore
  b.put(turned([[0.04, 0.007], [0.048, 0.05], [0.042, 0.05], [0.038, 0.018], [0, 0.016]], b.seg(10)), glaze(D.plan.cloth), { at: [-hx * 0.55, y, hz * 0.4] }) // prettier-ignore
  b.put(turned([[0.08, 0.002], [0.088, 0.006], [0.07, 0.006], [0.06, 0.0025], [0, 0.002]], b.seg(12)), D.metal, { at: [hx * 0.45, y, 0] }) // prettier-ignore
  b.put(pipe([[hx * 0.45, y, -hz * 0.7], [hx * 0.45, y + 0.13, -hz * 0.7], [hx * 0.45, y + 0.13, -hz * 0.05]], 0.009, 6), D.metal) // prettier-ignore
  // a back with a shelf, a window painted on it
  b.put(plank(-hx, hx, m, h, -hz, -hz + 0.016, 0.006, 'z'), f, { up: true })
  b.put(plank(-hx, hx, h - 0.17, h - 0.152, -hz, hz * 0.25, 0.004), D.wood)
  for (const [k, x] of [-0.7, -0.35, 0, 0.4, 0.72].entries()) b.put(turned([[0.026, 0], [0.028, 0.02], [0.026, 0.06], [0, 0.064]], 7), glaze([D.plan.accent, '#f0b93c', D.plan.cloth, '#f4eee2', '#6f9a4a'][k]), { at: [x * hx, h - 0.1525, -hz * 0.35] }) // prettier-ignore
  b.mark('stand', [0, 0, hz + 0.32], { turn: Math.PI, act: 'stir', room: [0.3, 0.3] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A small low table, its stools, a game on it. */
function playTable(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('play')
  const [r, h] = [a.w * 0.3, a.h]
  const c = [D.plan.accent, D.plan.cloth, D.plan.second, '#f0b93c']
  b.put(turned([[r, h - 0.028], [r + 0.006, h - 0.02], [r + 0.006, h - 0.006], [r - 0.002, h], [0, h]], b.seg(22)), D.wood) // prettier-ignore
  b.put(rod([0, 0.02, 0], [0, h - 0.026, 0], 0.035, { seg: 9 }), paint(c[0]), { up: true })
  b.put(turned([[r * 0.66, 0], [r * 0.66, 0.018], [0.05, 0.032], [0, 0.032]], b.seg(16)), paint(c[0])) // prettier-ignore
  for (let k = 0; k < 2; k++) {
    const t = k * 2.5 + 0.7
    const [x, z] = [Math.sin(t) * (r + 0.13), Math.cos(t) * (r + 0.13)]
    b.put(turned([[0.105, 0], [0.12, 0.02], [0.1, 0.13], [0.12, 0.262], [0.112, 0.275], [0, 0.277]], b.seg(14)), paint(c[k + 1]), { at: [x, 0, z] }) // prettier-ignore
    b.put(plankAt(0, 0.011, 0, 0.014, 0.008, 0.09, 0), paint(c[0]), { at: [x * 0.8, 0, z * 0.8], turn: [0, t, 0] })
    b.mark('sit', [x, 0.277, z], { turn: t + Math.PI, act: 'sit-knees', room: [0.12, 0.12] })
  }
  const y = h - 0.0008
  if (d.yes(0.5)) {
    // a drawing and its crayons
    b.put(plankAt(0, 0.002, 0, 0.13, 0.002, 0.095, 0), glaze('#faf6ea', 'paper'), { at: [-0.04, y, 0.04], turn: [0, 0.3, 0] })
    b.own(sheet(painted(d.pick(['sun', 'flower', 'cat', 'balloon', 'fish']), 1.3, d, D.plan).slice(1).map(({ p, c: q }) => ({ p: p.map(([u, v]): P2 => [u * 0.085, -v * 0.085]), c: q })), 0.0042, 0.0001).place([-0.04, y, 0.04], [0, 0.3, 0]), 'hard', 'paper') // prettier-ignore
    for (let k = 0; k < 5; k++)
      b.put(
        rod([0.12 + k * 0.012, y + 0.006, -0.1 + k * 0.034], [0.2 + (k % 2) * 0.012, y + 0.006, -0.12 + k * 0.034], 0.0065, { seg: 5 }),
        glaze(['#d8452f', '#f0b93c', '#3f7fae', '#6f9a4a', '#8a4a8a'][k], 'paint'),
      )
  } else {
    // a tower of blocks
    let t = y
    for (let k = 0; k < 5; k++) {
      const s = 0.042 - k * 0.004
      b.put(plankAt(0, s, 0, s, s, s, 0.005), paint(c[k % 4]), { at: [0.02 + d.bell() * 0.006, t, 0], turn: [0, d.bell() * 0.5, 0] })
      t += s * 2 - 0.0006
    }
    for (let k = 0; k < 4; k++)
      b.put(plankAt(0, 0.03, 0, 0.03, 0.03, 0.03, 0.004), paint(c[(k + 1) % 4]), { at: [Math.cos(k * 1.5 + 1) * r * 0.6, y, Math.sin(k * 1.5 + 1) * r * 0.6], turn: [0, k, 0] })
  }
  b.solid(-r, r, 0, h, -r, r)
}
/** A long chair of cane to lie back in. */
function lounger(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f: Finish =
    D.look.id === 'modern' || D.look.id === 'industrial' ? D.metal : D.look.id === 'scandi' || D.look.id === 'rustic' || D.look.id === 'japanese' ? D.wood : { is: 'wood', c: hex('#c9a062') }
  const y = 0.34
  const z = -hz + 0.62
  for (const s of [-1, 1]) {
    b.put(sweep(curve([[s * (hx - 0.02), y - 0.02, hz - 0.02], [s * (hx - 0.02), y + 0.015, z + 0.3], [s * (hx - 0.02), y, z], [s * (hx - 0.02), a.h - 0.02, -hz + 0.06]], 3), () => circle(0.019, 7), { round: true, up: [1, 0, 0] }), f) // prettier-ignore
    for (const q of [hz - 0.2, z + 0.12]) b.put(rod([s * (hx - 0.01), 0, q], [s * (hx - 0.022), y, q], 0.0165, { seg: 7 }), f, { up: true })
    b.put(rod([s * (hx - 0.01), 0, -hz + 0.12], [s * (hx - 0.022), y + 0.16, z - 0.16], 0.0165, { seg: 7 }), f, { up: true })
  }
  for (const [q, v] of [[hz - 0.02, y - 0.02], [z, y]]) b.put(rod([-hx + 0.02, v, q], [hx - 0.02, v, q], 0.0165, { seg: 6 }), f) // prettier-ignore
  b.put(rod([-hx + 0.02, a.h - 0.02, -hz + 0.06], [hx - 0.02, a.h - 0.02, -hz + 0.06], 0.0185, { seg: 6 }), f)
  const n = 9
  for (let k = 0; k < n; k++) b.put(rod([-hx + 0.02, y + 0.0, z + ((hz - 0.06 - z) * (k + 0.5)) / n], [hx - 0.02, y, z + ((hz - 0.06 - z) * (k + 0.5)) / n], 0.0075, { seg: 4 }), f, { tone: 0.92 })
  const pat = D.pattern === 'plain' ? 'stripes' : D.pattern
  const c = D.cloth.is === 'leather' ? D.second : D.cloth
  cushion(b, c, -hx + 0.045, hx - 0.045, y - 0.002, y + 0.09, z - 0.02, hz - 0.03, { pattern: pat, nz: 6 })
  const lean = Math.atan2(a.h - y - 0.02, z + hz - 0.06)
  const l = Math.hypot(a.h - y, z + hz - 0.06)
  b.put(pillow(hx - 0.045, 0.045, l / 2 - 0.02, { nx: pat === 'stripes' ? 9 : 5, nz: 5, square: 6, corner: 0.05, mark: pat === 'stripes' ? (i) => i % 2 === 1 : undefined }), c, {
    at: [0, (y + a.h) / 2 + 0.035, (z - hz) / 2 + 0.055],
    turn: [lean, 0, 0],
  })
  thrownCushion(b, D.accent, [0, a.h - 0.11, -hz + 0.2], 0.16, 0.9, 0)
  b.mark('lie', [0, y + 0.09, 0.05], { turn: 0, act: 'hands-behind', room: [hx, hz] })
    .mark('sit', [0, y + 0.09, z + 0.2], { turn: 0, act: 'read', room: [hx, 0.3] })
    .solid(-hx, hx, 0, y + 0.1, -hz, hz)
}
/** A nest of cane that hangs from its own stand. */
function nest(b: Bench, D: Design, a: Ask) {
  const [r, h] = [a.w / 2 - 0.02, a.h]
  const f = D.look.id === 'modern' || D.look.id === 'industrial' || D.look.id === 'deco' ? D.metal : D.dark
  const z0 = -r * 0.9
  b.put(sweep(circle(r * 0.86, 20).map(([x, z]): V3 => [x, 0.0142, z]), () => circle(0.0145, 6), { ring: true, round: true }), f) // prettier-ignore
  b.put(pipe(curve([[0, 0.014, z0 + 0.04], [0, h * 0.5, z0 - 0.06], [0, h * 0.95, z0 + 0.2], [0, h - 0.018, -0.02], [0, h - 0.06, 0.04]], 3), 0.019, 7), f) // prettier-ignore
  b.put(rod([0, h - 0.06, 0.04], [0, h * 0.86 - 0.02, 0.04], 0.007, { seg: 5 }), D.metal)
  // the egg: open in front
  const cy = h * 0.55
  const [rx, ry] = [r * 0.82, h * 0.3]
  const cane: Finish = { is: 'cloth', of: 'wood', c: hex('#c9a062'), c2: hex('#9a7038') }
  const n = b.fine ? 14 : 11
  const gap = 0.95
  const at = (t: number, v: number): V3 => [Math.sin(t) * rx * Math.cos(v), cy + Math.sin(v) * ry, 0.04 - Math.cos(t) * rx * 0.92 * Math.cos(v)]
  for (let k = 0; k <= n; k++) {
    const t = -Math.PI + gap + ((2 * Math.PI - 2 * gap) * k) / n
    b.put(sweep(steps(-1.45, 1.5, b.fine ? 8 : 6).map((v) => at(t, v)), () => circle(k === 0 || k === n ? 0.018 : 0.0085, 5), { round: true }), cane, { plain: true }) // prettier-ignore
  }
  for (const v of [-1.1, -0.75, -0.4, -0.02, 0.36, 0.72, 1.08]) b.put(sweep(steps(-Math.PI + gap, Math.PI - gap, 12).map((t) => at(t, v)), () => circle(0.0085, 4), { round: true }), cane, { plain: true }) // prettier-ignore
  b.put(turned([[0.12, -0.02], [0.05, 0.012], [0, 0.03]], 10), cane, { at: [0, cy + ry * 0.985, 0.04], plain: true }) // prettier-ignore
  b.put(turned([[0.2, -0.0], [0.16, -0.03], [0, -0.042]].reverse() as P2[], 12), cane, { at: [0, cy - ry * 0.955, 0.04], plain: true }) // prettier-ignore
  const y = cy - ry * 0.5
  const c = D.cloth.is === 'leather' ? D.second : D.cloth
  b.put(turned([[0.1, -0.1], [rx * 0.72, -0.07], [rx * 0.83, 0], [rx * 0.76, 0.05], [0, 0.06]], b.seg(16)), c, { at: [0, y, 0.03], plain: true }) // prettier-ignore
  thrownCushion(b, D.accent, [0.04, y + 0.21, -rx * 0.42], 0.18, 0.42, 0.1)
  b.mark('sit', [0, y + 0.055, 0.06], { turn: 0, act: 'read', room: [0.3, 0.3] }).solid(-r, r, 0, h, -r, r)
}
/** A gardener's bench: pots, trays of seedlings, a can. */
function potting(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('potting')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const m = 0.82
  for (const x of [-1, 1]) {
    b.put(post(x * (hx - 0.025), hz - 0.025, 0, m - 0.02, 0.024, 0.024), f, { up: true })
    b.put(post(x * (hx - 0.025), -hz + 0.025, 0, h, 0.024, 0.024), f, { up: true })
    b.put(plankAt(x * (hx - 0.025), 0.22, 0, 0.018, 0.028, hz - 0.03, 0.003), f)
  }
  for (const s of [-1, 0, 1]) {
    const w = (hz * 2) / 3
    b.put(plank(-hx - 0.01, hx + 0.01, m - 0.024, m, s * w - w / 2 + 0.003, s * w + w / 2 - 0.003, 0.004), f)
    b.put(plank(-hx + 0.01, hx - 0.01, 0.235, 0.255, s * w * 0.94 - w / 2 + 0.008, s * w * 0.94 + w / 2 - 0.014, 0.003), f, { tone: 0.92 })
  }
  b.put(plank(-hx, hx, h - 0.24, h - 0.222, -hz + 0.005, -hz + 0.18, 0.003), f)
  b.put(plank(-hx, hx, h - 0.1, h, -hz + 0.004, -hz + 0.02, 0.005, 'z'), f)
  b.put(plank(-hx + 0.02, hx - 0.02, m, m + 0.09, -hz + 0.004, -hz + 0.02, 0.003, 'z'), f)
  const green = ['#6f9a4a', '#8fae3c', '#5f8a45', '#a9c06a']
  const n = Math.floor((a.w - 0.12) / 0.16)
  for (let k = 0; k < n; k++) {
    const q = d.of(`up ${k}`)
    const x = -hx + 0.1 + ((a.w - 0.2) * (k + 0.5)) / n
    pot(b, q, D, [x, h - 0.2228, -hz + 0.095], 0.05, 0.085, 'clay')
    if (q.yes(0.75)) sprig(b, q, [x, h - 0.148, -hz + 0.095], { n: 6, long: 0.13, wide: 0.034, rise: [0.5, 1.4], droop: 0.4, color: green[k % 4] })
  }
  // a tray of seedlings, a stack of pots, a can
  const y = m - 0.0008
  const x0 = -hx + 0.27
  b.put(board(squared(0.2, 0.13), [[0.01, 0], [0, 0.05], [0.012, 0.05], [0.014, 0.036]], { caps: [true, true] }), D.wood, { at: [x0, y, 0.03], tone: 0.85 }) // prettier-ignore
  b.put(plankAt(x0, y + 0.034, 0.03, 0.187, 0.006, 0.117, 0), cloth('#5a4030', 'earth'))
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (const s of [-1, 1]) b.put(leaf(0.045, 0.026, 0, 0.12, 0.9), cloth(green[(i + j) % 4], 'leaf'), { at: [x0 - 0.135 + i * 0.09, y + 0.038, -0.045 + j * 0.075], turn: [0, s * 1.5 + i, 0], plain: true }) // prettier-ignore
  for (let k = 0; k < 4; k++) b.put(turned([[0.042, 0], [0.058, 0.07], [0.064, 0.071], [0.066, 0.092], [0.056, 0.092], [0.05, 0.07], [0, 0.066]], b.seg(10)), glaze('#c4714a', 'clay'), { at: [hx * 0.32, y + k * 0.026, -0.02], tone: 1 - k * 0.03 }) // prettier-ignore
  const c = glaze(D.plan.accent)
  const at: V3 = [hx - 0.24, 0.2542, 0]
  b.put(turned([[0.085, 0], [0.09, 0.01], [0.082, 0.17], [0.07, 0.17], [0.07, 0.15], [0, 0.148]], b.seg(12)), c, { at }) // prettier-ignore
  b.put(rod([at[0] - 0.07, at[1] + 0.05, 0], [at[0] - 0.24, at[1] + 0.2, 0], 0.013, { seg: 6 }), c)
  b.put(rod([at[0] - 0.228, at[1] + 0.188, 0], [at[0] - 0.262, at[1] + 0.216, 0], 0.012, { seg: 8, to: 0.032 }), c)
  b.put(pipe(curve([[at[0] - 0.05, at[1] + 0.165, 0], [at[0], at[1] + 0.27, 0], [at[0] + 0.1, at[1] + 0.2, 0], [at[0] + 0.08, at[1] + 0.06, 0]], 2), 0.0085, 5), c) // prettier-ignore
  b.put(pillow(0.17, 0.13, 0.13, { nx: 4, nz: 4, square: 3 }), cloth('#b59a72'), { at: [-hx * 0.42, 0.37, 0], plain: true })
  b.mark('stand', [0, 0, hz + 0.35], { turn: Math.PI, act: 'plant', room: [0.3, 0.3] }).solid(-hx, hx, 0, m, -hz, hz)
}
/** Three steps of plants. */
function plantStand(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('stand')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.look.id === 'cottage' || D.look.id === 'mediterranean' || D.look.id === 'industrial' ? D.dark : D.wood
  const n = 3
  const deep = a.d / n
  for (const s of [-1, 1]) {
    b.put(rod([s * (hx - 0.03), 0, -hz + 0.02], [s * (hx - 0.03), h * 0.76, -hz + 0.02], 0.013, { seg: 6 }), f, { up: true })
    b.put(rod([s * (hx - 0.03), 0, hz - 0.02], [s * (hx - 0.03), h * 0.76, -hz + 0.02], 0.013, { seg: 6 }), f, { up: true })
  }
  const greens = ['#5f8a45', '#7fa050', '#4a7a4c', '#8fae6a', '#a9b86a']
  for (let k = 0; k < n; k++) {
    const y = h * (0.16 + 0.3 * k) + 0.02
    const z = hz - deep * (k + 0.5)
    b.put(plankAt(0, y - 0.008, z, hx, 0.009, deep * 0.46, 0.003), f.is === 'wood' ? f : D.wood)
    for (const s of [-1, 1]) b.put(rod([s * (hx - 0.03), y - 0.02, -hz + 0.02], [s * (hx - 0.03), y - 0.02, z + deep * 0.36], 0.009, { seg: 5 }), f)
    const m = Math.max(2, Math.floor(a.w / 0.27))
    for (let i = 0; i < m; i++) {
      const q = d.of(`${k} ${i}`)
      const x = -hx + (a.w * (i + 0.5)) / m
      const r = Math.min(0.062, deep * 0.42)
      pot(b, q, D, [x, y, z], r, r * 1.7)
      sprig(b, q, [x, y + r * 1.5, z], { n: b.fine ? 9 : 7, long: h * q.in(0.16, 0.24), wide: q.in(0.028, 0.055), rise: [0.3, 1.45], droop: q.in(0.2, 1), color: greens[(k * 2 + i) % 5] })
    }
  }
  b.solid(-hx, hx, 0, h, -hz, hz)
}
/** A glass tank on its stand, fish in it. */
function tank(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('tank')
  const [hx, hz] = [a.w / 2, a.d / 2]
  const m = 0.62
  const h = a.h
  carcass(b, D, -hx, hx, 0.05, m, -hz, hz - 0.018)
  b.put(plank(-hx + 0.03, hx - 0.03, 0, 0.06, -hz + 0.03, hz - 0.05, 0), D.dark)
  for (const s of [-1, 1]) front(b, D, s < 0 ? -hx + 0.012 : 0.003, s < 0 ? -0.003 : hx - 0.012, 0.06, m - 0.01, hz - 0.018, { hand: s < 0 ? 'r' : 'l' })
  b.put(plank(-hx - 0.008, hx + 0.008, m - 0.004, m + 0.022, -hz, hz + 0.004, 0.005), D.wood)
  const [y0, y1] = [m + 0.021, h - 0.03]
  // the water: its front is a picture, lit from within
  b.put(plank(-hx + 0.015, hx - 0.015, y0, y1, -hz + 0.015, hz - 0.02, 0), { is: 'glow', c: hex('#5fb0c4') })
  const H = (y1 - y0) / 2
  const k = (hx - 0.015) / H
  const l: Patch[] = [
    {
      p: [
        [-k, -1],
        [k, -1],
        [k, -0.72],
        [k * 0.4, -0.66],
        [-k * 0.3, -0.78],
        [-k, -0.7],
      ],
      c: hex('#e4cf96'),
    },
  ]
  for (let i = 0; i < 5; i++) {
    const x = -k * 0.86 + i * k * 0.42 + d.of(i).bell() * 0.1
    const t = d.of(`t${i}`).in(0.5, 1.2)
    l.push({ p: steps(0, 1, 5).flatMap((u): P2[] => [[x - 0.05 * (1 - u) + Math.sin(u * 6 + i) * 0.05, -0.75 + u * t]]).concat(steps(1, 0, 5).map((u): P2 => [x + 0.06 * (1 - u) + Math.sin(u * 6 + i) * 0.05, -0.75 + u * t])), c: hex(['#4f9a5a', '#7fb04a', '#3f8a6a'][i % 3]) }) // prettier-ignore
  }
  for (let i = 0; i < 5; i++) {
    const q = d.of(`fish ${i}`)
    const [x, y, s, g] = [q.in(-0.8, 0.8) * k, q.in(-0.35, 0.75), q.in(0.1, 0.17), q.pick([-1, 1])]
    const c = hex(['#f08a34', '#f4d04a', '#e8574a', '#f4f0e6', '#7a5fae'][i])
    l.push({ p: circle(s, 9, s * 0.55).map(([u, v]): P2 => [x + u, y + v]), c }, { p: [[x - g * s * 0.8, y], [x - g * s * 1.6, y + s * 0.6], [x - g * s * 1.6, y - s * 0.6]], c }, { p: circle(s * 0.12, 5).map(([u, v]): P2 => [x + g * s * 0.6 + u, y + s * 0.12 + v]), c: hex('#2c2c2c') }) // prettier-ignore
  }
  b.own(sheet(l.map(({ p, c }) => ({ p: p.map(([x, y]): P2 => [x * H, -y * H]), c })), 0.0003, 0.0002).place([0, (y0 + y1) / 2, hz - 0.02], FLAT), 'glow', 'none') // prettier-ignore
  for (const y of [y0 + 0.006, y1]) for (const z of [-1, 1]) b.put(plankAt(0, y, z * (hz - 0.014), hx - 0.004, 0.011, 0.009, 0.002), D.dark)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(plankAt(x * (hx - 0.012), (y0 + y1) / 2, z * (hz - 0.014), 0.008, H, 0.008, 0), D.dark, { up: true })
  b.put(plank(-hx + 0.004, hx - 0.004, y1 - 0.004, h, -hz + 0.006, hz - 0.006, 0.006), D.wood)
  b.mark('light', [0, (y0 + y1) / 2, hz]).solid(-hx, hx, 0, h, -hz, hz)
}
/** A sewing machine on its table, a cloth under its needle. */
function sewing(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const h = 0.74
  const { under } = tableTop(b, D, hx, hz, h, { top: 'plain' })
  legs(b, D, D.legs === 'pedestal' || D.legs === 'bun' || D.legs === 'plinth' ? 'square' : D.legs, hx - 0.03, hz - 0.03, under, { r: 0.024 })
  apron(b, D, hx - 0.06, hz - 0.05, under + 0.002, 0.08, D.frame)
  const y = h - 0.0008
  const f: Finish = D.look.id === 'modern' || D.look.id === 'scandi' || D.look.id === 'play' ? glaze('#f0ede4') : D.dark
  b.put(plank(-0.22, 0.2, y, y + 0.045, -hz * 0.5, hz * 0.18, 0.01), D.wood)
  const z = -hz * 0.16
  b.put(plankAt(0.13, y + 0.16, z, 0.036, 0.12, 0.045, 0.012, 'z'), f)
  b.put(plankAt(-0.02, y + 0.25, z, 0.17, 0.036, 0.042, 0.014, 'x'), f)
  b.put(plankAt(-0.16, y + 0.18, z, 0.03, 0.06, 0.034, 0.008, 'z'), f)
  b.put(rod([-0.16, y + 0.13, z], [-0.16, y + 0.044, z], 0.005, { seg: 5 }), D.metal)
  b.put(turned([[0.055, -0.012], [0.058, 0], [0.055, 0.012], [0, 0.014]], b.seg(14)).place([0, 0, 0], [0, 0, -Math.PI / 2]), D.metal, { at: [0.172, y + 0.24, z] }) // prettier-ignore
  b.put(turned([[0.014, 0], [0.02, 0.004], [0.012, 0.01], [0.012, 0.04], [0.02, 0.046], [0, 0.05]], 8), D.accent, { at: [0.05, y + 0.284, z], plain: true }) // prettier-ignore
  const c = D.cloth.is === 'leather' ? D.accent : D.cloth
  b.put(thrown([[y - 0.32, hz + 0.03], [y - 0.02, hz + 0.016], [y + 0.012, hz - 0.04], [y + 0.05, hz * 0.2], [y + 0.05, z - 0.03]], 0.13, { nx: 4, thick: 0.009, wave: (i) => (i % 2 ? 0.5 : 0), mark: (_, k) => k % 2 === 1 }), c, { at: [-0.12, 0, 0] }) // prettier-ignore
  for (let k = 0; k < 3; k++) b.put(turned([[0.02, 0], [0.024, 0.005], [0.016, 0.01], [0.016, 0.044], [0.024, 0.05], [0, 0.053]], 8), cloth([D.plan.accent, D.plan.second, '#f0b93c'][k]), { at: [hx - 0.1 - (k % 2) * 0.055, y, -hz * 0.4 + k * 0.05], plain: true }) // prettier-ignore
  b.solid(-hx, hx, 0, h, -hz, hz)
}

// ───────────────────────────── built into the room ─────────────────────────────

/** Half a wall, low, a board along its top. */
function halfWall(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f: Finish = { is: 'paint', c: mixed(hex(D.plan.wall), [1, 1, 1], 0.2) }
  const trim: Finish = D.look.id === 'cottage' || D.look.id === 'royal' ? paint('#f4eee2') : D.wood
  b.put(plank(-hx, hx, 0, h - 0.03, -hz, hz, 0.004), f)
  b.put(plank(-hx - 0.012, hx + 0.012, h - 0.034, h, -hz - 0.02, hz + 0.02, 0.008), trim)
  for (const s of [-1, 1]) b.put(plank(-hx - 0.006, hx + 0.006, 0, 0.09, s > 0 ? hz - 0.004 : -hz - 0.012, s > 0 ? hz + 0.012 : -hz + 0.004, 0.003, 'z'), trim)
  const n = Math.max(1, Math.round(a.w / 0.55))
  if (D.look.cornice > 0.3)
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) b.put(plankAt(-hx + (a.w * (k + 0.5)) / n, h * 0.52, s * hz, a.w / n / 2 - 0.05, h * 0.33, 0.007, 0.005, 'z'), f, { tone: 1.05 })
  if (a.dressed) dress(b, D, b.d.of('dress'), 'living', { x0: -hx + 0.02, x1: hx - 0.02, z0: -hz - 0.01, z1: hz + 0.01, y: h, high: 0.34 }, Math.min(4, 1 + n))
  b.mark('top', [0, h, 0], { room: [hx, hz] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A seat under a window, drawers in it, cushions on it. */
function windowSeat(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = a.h - 0.07
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  carcass(b, D, -hx, hx, 0, y - 0.02, -hz, hz - 0.016, f)
  const n = Math.max(1, Math.round(a.w / 0.6))
  for (let k = 0; k < n; k++)
    front(b, D, -hx + 0.012 + ((a.w - 0.024) * k) / n, -hx + 0.012 + ((a.w - 0.024) * (k + 1)) / n, 0.05, y - 0.03, hz - 0.016, {
      hand: 'm',
      kind: D.door === 'glass' || D.door === 'lattice' || D.door === 'cane' ? 'framed' : D.door,
      f,
    })
  b.put(plank(-hx, hx, y - 0.024, y, -hz, hz + 0.006, 0.005), D.wood)
  cushion(b, D.cloth, -hx + 0.015, hx - 0.015, y - 0.002, a.h, -hz + 0.02, hz - 0.01, { pattern: D.pattern })
  const c = [D.accent, D.second, D.linen]
  if (a.cosy)
    for (const s of [-1, 1])
      for (const k of a.w > 1.3 ? [0, 1] : [0])
        thrownCushion(
          b,
          c[(k + (s > 0 ? 1 : 0)) % 3],
          [s * (hx - 0.12 - k * 0.2), a.h + 0.13 - k * 0.012, -hz + 0.14 + k * 0.05],
          0.155 - k * 0.015,
          0.34,
          -s * (0.9 - k * 0.45),
          k ? undefined : D.pattern,
        )
  const m = Math.max(1, Math.round(a.w / 0.7))
  for (let k = 0; k < m; k++) b.mark('sit', [-hx + (a.w * (k + 0.5)) / m, a.h - 0.01, 0.04], { turn: 0, room: [a.w / m / 2, hz], act: 'read' })
  b.solid(-hx, hx, 0, a.h, -hz, hz)
}
/** A bed for the day, its back and ends of cushions. */
function daybed(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = 0.3
  b.put(plank(-hx, hx, y - 0.09, y, -hz, hz, 0.007), D.frame)
  legs(b, D, ['square', 'round', 'turned', 'tapered', 'splayed', 'hairpin', 'bun', 'cabriole'].includes(D.legs) ? D.legs : 'square', hx - 0.02, hz - 0.02, y - 0.088, { r: 0.026 })
  cushion(b, D.cloth, -hx + 0.02, hx - 0.02, y - 0.003, y + 0.15, -hz + 0.02, hz - 0.015, { pattern: D.pattern })
  for (const s of [-1, 1]) b.put(rod([s * (hx - 0.11), y + 0.205, -hz + 0.05], [s * (hx - 0.11), y + 0.205, hz - 0.05], 0.085, { seg: b.seg(12) }), D.second, { plain: true })
  const n = Math.max(2, Math.round((a.w - 0.4) / 0.46))
  for (let k = 0; k < n; k++)
    thrownCushion(b, [D.accent, D.linen, D.second][k % 3], [-hx + 0.2 + ((a.w - 0.4) * (k + 0.5)) / n, y + 0.33, -hz + 0.14], 0.2, 0.3, b.d.of(k).bell() * 0.15, k % 2 ? undefined : D.pattern)
  if (a.cosy) b.put(thrown([[y - 0.08, hz + 0.02], [y + 0.1, hz + 0.014], [y + 0.154, hz - 0.05], [y + 0.153, 0.02], [y + 0.153, -hz * 0.3]], 0.24, { nx: 5, thick: 0.012, wave: (i) => (i % 2 ? 0.5 : 0), mark: (_, k) => k % 3 === 1 }), D.accent, { at: [hx * 0.36, 0, 0] }) // prettier-ignore
  b.mark('lie', [0, y + 0.15, 0], { turn: Math.PI / 2, room: [hz, hx], act: 'sleep-side' })
  for (const s of [-0.4, 0.4]) b.mark('sit', [s * hx, y + 0.145, 0.06], { turn: 0, room: [hx / 2, hz], act: 'sit-back' })
  b.solid(-hx, hx, 0, y + 0.15, -hz, hz)
}
export const WORK: Kind[] = [
  { id: 'washer', label: 'מכונת כביסה', group: 'work', layer: 'floor', w: [0.58, 0.6, 0.66], d: [0.55, 0.6, 0.64], h: [0.85, 0.85, 0.85], rows: ['extra', 'dressed', 'metal'], weight: 0.6, make: washer }, // prettier-ignore
  { id: 'airer', label: 'מתלה כביסה', group: 'work', layer: 'floor', w: [0.9, 1.15, 1.4], d: [0.5, 0.56, 0.64], h: [0.92, 1.0, 1.1], rows: ['dressed', 'wood', 'metal', 'cloth'], weight: 0.6, make: airer }, // prettier-ignore
  { id: 'ironing', label: 'קרש גיהוץ', group: 'work', layer: 'floor', w: [1.15, 1.25, 1.35], d: [0.34, 0.38, 0.42], h: [0.86, 0.9, 0.94], rows: ['dressed', 'cloth', 'metal'], weight: 0.5, make: ironing }, // prettier-ignore
  { id: 'hamper', label: 'סל כביסה', group: 'work', layer: 'floor', w: [0.38, 0.44, 0.52], d: [0.38, 0.44, 0.52], h: [0.42, 0.52, 0.62], rows: ['cloth'], weight: 0.6, make: hamper }, // prettier-ignore
  { id: 'sewing', label: 'מכונת תפירה', group: 'work', layer: 'floor', w: [0.85, 1.0, 1.15], d: [0.46, 0.5, 0.56], h: [1.04, 1.04, 1.04], rows: ['legs', 'edge', 'wood', 'paint', 'cloth', 'metal'], weight: 0.6, make: sewing }, // prettier-ignore
  { id: 'shoes', label: 'ספסל נעליים', group: 'work', layer: 'floor', w: [0.7, 0.92, 1.2], d: [0.32, 0.34, 0.38], h: [0.44, 0.46, 0.48], rows: ['cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.7, make: shoes }, // prettier-ignore
  { id: 'hooks', label: 'מתלה מעילים', group: 'work', layer: 'wall', hang: 0.78, w: [0.75, 1.0, 1.4], d: [0.2, 0.2, 0.2], h: [1.0, 1.1, 1.2], rows: ['dressed', 'wood', 'paint', 'cloth', 'metal'], weight: 0.7, make: hooks }, // prettier-ignore
  { id: 'towelbar', label: 'מתלה מגבות', group: 'bath', layer: 'wall', hang: 0.75, w: [0.34, 0.58, 0.8], d: [0.09, 0.09, 0.09], h: [0.45, 0.6, 0.75], rows: ['wood', 'cloth', 'metal'], weight: 0.5, make: towelBar }, // prettier-ignore
  { id: 'umbrellas', label: 'מעמד מטריות', group: 'work', layer: 'floor', w: [0.22, 0.25, 0.3], d: [0.22, 0.25, 0.3], h: [0.82, 0.88, 0.95], rows: ['wood', 'metal', 'cloth'], weight: 0.5, make: umbrellas }, // prettier-ignore
  { id: 'mat', label: 'שטיח כניסה', group: 'work', layer: 'rug', w: [0.6, 0.75, 0.95], d: [0.4, 0.48, 0.56], h: [0.011, 0.011, 0.011], rows: ['dressed', 'cloth'], weight: 0.4, make: mat }, // prettier-ignore
  { id: 'workbench', label: 'שולחן נגרים', group: 'work', layer: 'floor', w: [1.4, 1.7, 2.1], d: [0.6, 0.66, 0.74], h: [0.85, 0.88, 0.92], rows: ['dressed', 'wood', 'metal'], weight: 0.7, make: workbench }, // prettier-ignore
  { id: 'tools', label: 'לוח כלים', group: 'work', layer: 'wall', hang: 1.15, w: [0.9, 1.25, 1.7], d: [0.13, 0.13, 0.13], h: [0.66, 0.78, 0.95], rows: ['wood', 'paint', 'metal'], weight: 0.6, make: tools }, // prettier-ignore
  { id: 'canvas', label: 'כן ציור', group: 'work', layer: 'floor', w: [0.62, 0.74, 0.88], d: [0.7, 0.76, 0.84], h: [1.5, 1.66, 1.85], rows: ['wood'], weight: 0.7, make: canvas }, // prettier-ignore
  { id: 'paints', label: 'שולחן צבעים', group: 'work', layer: 'floor', w: [0.55, 0.7, 0.85], d: [0.4, 0.46, 0.52], h: [0.7, 0.74, 0.78], rows: ['legs', 'wood', 'paint'], weight: 0.5, make: paints }, // prettier-ignore
  { id: 'wheel', label: 'אובניים', group: 'work', layer: 'floor', w: [0.6, 0.68, 0.76], d: [1.05, 1.12, 1.2], h: [0.52, 0.56, 0.6], rows: ['wood', 'metal'], weight: 0.5, make: wheel }, // prettier-ignore
  { id: 'schooldesk', label: 'שולחן תלמיד', group: 'work', layer: 'floor', w: [0.56, 0.62, 1.1], d: [0.86, 0.9, 0.96], h: [0.64, 0.68, 0.72], rows: ['dressed', 'wood', 'metal'], weight: 0.6, make: schoolDesk }, // prettier-ignore
  { id: 'blackboard', label: 'לוח וגיר', group: 'work', layer: 'wall', hang: 0.95, w: [1.0, 1.7, 2.4], d: [0.085, 0.085, 0.085], h: [0.8, 1.0, 1.15], rows: ['wood', 'paint'], weight: 0.6, make: blackboard }, // prettier-ignore
  { id: 'globe', label: 'גלובוס עומד', group: 'work', layer: 'floor', w: [0.42, 0.5, 0.6], d: [0.42, 0.5, 0.6], h: [0.86, 0.95, 1.05], rows: ['wood', 'metal'], weight: 0.6, make: globe }, // prettier-ignore
  { id: 'couch', label: 'מיטת טיפולים', group: 'work', layer: 'floor', w: [0.6, 0.64, 0.7], d: [1.8, 1.88, 1.95], h: [0.68, 0.72, 0.76], rows: ['extra', 'cloth', 'metal'], weight: 0.5, make: couch }, // prettier-ignore
  { id: 'eyechart', label: 'לוח ראייה', group: 'work', layer: 'wall', hang: 1.2, w: [0.32, 0.38, 0.46], d: [0.02, 0.02, 0.02], h: [0.6, 0.72, 0.85], rows: ['wood', 'metal'], weight: 0.4, make: eyechart }, // prettier-ignore
  { id: 'scale', label: 'משקל', group: 'work', layer: 'floor', w: [0.36, 0.4, 0.44], d: [0.5, 0.54, 0.6], h: [1.5, 1.65, 1.8], rows: ['metal'], weight: 0.4, make: scale }, // prettier-ignore
  { id: 'cakes', label: 'ויטרינת עוגות', group: 'shop', layer: 'floor', w: [1.0, 1.5, 2.0], d: [0.5, 0.56, 0.64], h: [1.0, 1.1, 1.2], rows: ['door', 'dressed', 'wood', 'paint', 'metal'], weight: 0.7, make: cakes }, // prettier-ignore
  { id: 'oven', label: 'תנור לבנים', group: 'shop', layer: 'floor', w: [1.3, 1.5, 1.75], d: [0.85, 0.95, 1.05], h: [1.75, 1.9, 2.1], rows: ['dressed', 'wood'], weight: 0.6, make: oven }, // prettier-ignore
  { id: 'trays', label: 'עגלת לחמים', group: 'shop', layer: 'floor', w: [0.55, 0.64, 0.74], d: [0.44, 0.5, 0.56], h: [1.4, 1.6, 1.75], rows: ['wood', 'metal'], weight: 0.6, make: trays }, // prettier-ignore
  { id: 'hearth', label: 'אח גדולה', group: 'kitchen', layer: 'floor', w: [1.8, 2.1, 2.5], d: [0.6, 0.68, 0.78], h: [1.52, 2.2, 2.6], rows: ['dressed', 'wood'], weight: 0.7, make: hearth }, // prettier-ignore
  { id: 'ladder', label: 'סולם', group: 'work', layer: 'floor', w: [0.4, 0.44, 0.5], d: [0.4, 0.46, 0.56], h: [1.5, 1.8, 2.1], rows: ['wood', 'metal'], weight: 0.5, make: ladder }, // prettier-ignore
  { id: 'cubes', label: 'כוורת', group: 'stores', layer: 'floor', w: [0.78, 1.16, 1.55], d: [0.32, 0.34, 0.38], h: [0.42, 0.8, 1.5], rows: ['wood', 'paint', 'cloth'], weight: 0.9, make: cubes }, // prettier-ignore
  { id: 'tent', label: 'אוהל משחק', group: 'small', layer: 'floor', w: [0.95, 1.1, 1.25], d: [0.95, 1.1, 1.25], h: [1.4, 1.6, 1.8], rows: ['wood', 'cloth'], weight: 0.7, make: tent }, // prettier-ignore
  { id: 'slide', label: 'מגלשה', group: 'small', layer: 'floor', w: [0.44, 0.5, 0.56], d: [1.5, 1.7, 1.9], h: [0.9, 1.0, 1.1], rows: ['paint', 'cloth'], weight: 0.5, make: slide }, // prettier-ignore
  { id: 'toykitchen', label: 'מטבח משחק', group: 'small', layer: 'floor', w: [0.72, 0.84, 0.96], d: [0.28, 0.32, 0.36], h: [0.9, 1.0, 1.1], rows: ['wood', 'paint', 'metal'], weight: 0.6, make: toyKitchen }, // prettier-ignore
  { id: 'playtable', label: 'שולחן קטן', group: 'small', layer: 'floor', w: [1.0, 1.1, 1.2], d: [1.0, 1.1, 1.2], h: [0.44, 0.47, 0.5], rows: ['wood', 'cloth'], weight: 0.7, make: playTable }, // prettier-ignore
  { id: 'lounger', label: 'כיסא נוח', group: 'seats', layer: 'floor', w: [0.6, 0.66, 0.74], d: [1.5, 1.62, 1.75], h: [0.78, 0.86, 0.95], rows: ['wood', 'cloth', 'pattern'], weight: 0.8, make: lounger }, // prettier-ignore
  { id: 'nest', label: 'כיסא תלוי', group: 'seats', layer: 'floor', w: [0.95, 1.02, 1.1], d: [0.95, 1.02, 1.1], h: [1.8, 1.92, 2.0], rows: ['cloth', 'metal'], weight: 0.7, make: nest }, // prettier-ignore
  { id: 'potting', label: 'שולחן שתילה', group: 'work', layer: 'floor', w: [0.95, 1.15, 1.4], d: [0.46, 0.5, 0.56], h: [1.3, 1.42, 1.55], rows: ['wood', 'paint'], weight: 0.6, make: potting }, // prettier-ignore
  { id: 'plantstand', label: 'מדרגות עציצים', group: 'small', layer: 'floor', w: [0.6, 0.8, 1.05], d: [0.45, 0.54, 0.62], h: [0.85, 1.0, 1.15], rows: ['wood'], weight: 0.8, make: plantStand }, // prettier-ignore
  { id: 'tank', label: 'אקווריום', group: 'small', layer: 'floor', w: [0.7, 0.9, 1.15], d: [0.34, 0.38, 0.44], h: [1.0, 1.1, 1.2], rows: ['door', 'handle', 'wood', 'paint', 'metal'], weight: 0.6, make: tank }, // prettier-ignore
  { id: 'halfwall', label: 'חצי קיר', group: 'walls', layer: 'floor', w: [0.8, 1.3, 2.0], d: [0.1, 0.12, 0.14], h: [0.9, 1.0, 1.1], rows: ['dressed', 'wood'], weight: 0.3, make: halfWall }, // prettier-ignore
  { id: 'windowseat', label: 'ספסל חלון', group: 'seats', layer: 'floor', w: [0.95, 1.45, 1.9], d: [0.48, 0.52, 0.6], h: [0.44, 0.47, 0.5], rows: ['door', 'handle', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.6, make: windowSeat }, // prettier-ignore
  { id: 'daybed', label: 'מיטת יום', group: 'beds', layer: 'floor', w: [1.6, 1.85, 2.0], d: [0.76, 0.84, 0.92], h: [0.8, 0.8, 0.8], rows: ['legs', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.8, make: daybed }, // prettier-ignore
]
