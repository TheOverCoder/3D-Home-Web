import type { Matter } from '../../../src/lib/sculpt/matter'
import { type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, type Bench, type Finish } from './bench'
import { board, circle, curve, pipe, plank, plankAt, rod, steps, sweep, turned } from './form'
import type { Design } from './looks'

// More of the small things that lie about on tops and shelves: what a hand put down a moment ago, what was brought from a
// journey. (small.ts has the vases, bowls and plants.)

type P2 = [number, number]
export type BitKind =
  'openbook' | 'letters' | 'pencils' | 'cactus' | 'camera' | 'hourglass' | 'boat' | 'bird' | 'phone' | 'teapot' | 'slice' | 'glasses' | 'shell' | 'scales' | 'typewriter' | 'gramophone' | 'bell'
export const BITS: BitKind[] = [
  'openbook',
  'letters',
  'pencils',
  'cactus',
  'camera',
  'hourglass',
  'boat',
  'bird',
  'phone',
  'teapot',
  'slice',
  'glasses',
  'shell',
  'scales',
  'typewriter',
  'gramophone',
  'bell',
]
const glaze = (h: string, of?: Matter): Finish => ({ of, is: 'glaze', c: hex(h) })
const cloth = (h: string, of?: Matter): Finish => ({ of, is: 'cloth', c: hex(h) })
/** A book lying open, its two pages bowed. */
export function open(b: Bench, at: V3, turn: number, s: number, f: Finish) {
  const [w, q] = [0.115 * s, 0.08 * s]
  b.put(plankAt(0, 0.003, 0, w, 0.003, q, 0), { ...f, of: 'paper' }, { at, turn: [0, turn, 0] })
  for (const g of [-1, 1]) {
    const bow = steps(0, 1, 4).map((t): V3 => [g * (0.003 + t * (w - 0.008)), 0.006 + 0.016 * Math.sin((1 - t) ** 0.6 * 2.6) * (1 - t * 0.5) + 0.004, 0]) // prettier-ignore
    b.put(sweep(g > 0 ? bow : bow.slice().reverse(), () => [[-q + 0.004, -0.007], [q - 0.004, -0.007], [q - 0.004, 0], [-q + 0.004, 0]], { up: [0, 1, 0] }), glaze('#f8f3e4', 'paper'), { at, turn: [0, turn, 0] }) // prettier-ignore
    for (let k = 0; k < 4; k++) b.put(plankAt(g * w * 0.55, 0.0195, -q * 0.6 + k * q * 0.38, w * 0.3, 0.0008, 0.0022, 0), glaze('#b9b0a0', 'paper'), { at, turn: [0, turn, 0] })
  }
}
/** Its foot at `at`, made in its own measures and drawn in by `s`; `s` = 1 is its real size, `wide` half of what it covers. */
const SIZES: Record<BitKind, [number, number]> = { openbook: [0.13, 0.03], letters: [0.1, 0.03], pencils: [0.05, 0.2], cactus: [0.075, 0.2], camera: [0.08, 0.13], hourglass: [0.05, 0.19], boat: [0.13, 0.28], bird: [0.1, 0.15], phone: [0.12, 0.17], teapot: [0.13, 0.18], slice: [0.09, 0.09], glasses: [0.08, 0.04], shell: [0.08, 0.09], scales: [0.13, 0.26], typewriter: [0.16, 0.22], gramophone: [0.17, 0.42], bell: [0.05, 0.07] } // prettier-ignore
export const bitSize = (k: BitKind) => SIZES[k]
export function bit(b: Bench, D: Design, d: Dice, kind: BitKind, [x, y, z]: V3, r: number, high: number) {
  const s = Math.min(1, r / SIZES[kind][0], high / SIZES[kind][1])
  const turn = kind === 'openbook' || kind === 'letters' || kind === 'glasses' ? d.bell() * 0.6 : d.bell() * 0.3
  const tone = [D.plan.accent, D.plan.cloth, D.plan.second, '#5f7a5a', '#c98a4a']
  const f = glaze(d.pick(tone))
  const at: V3 = [x, y, z]
  if (kind === 'openbook') return open(b, at, turn, s, f)
  const o = { at, turn: [0, turn, 0] as V3, scale: s }
  if (kind === 'letters') {
    for (let k = 0; k < 4; k++)
      b.put(plankAt(0, 0.0016 + k * 0.0026, 0, 0.075 - k * 0.004, 0.0018, 0.052 - k * 0.003, 0), glaze(['#f6f1e4', '#e9d9b8', '#cfe0e6', '#f6f1e4'][k], 'paper'), {
        at,
        turn: [0, turn + d.of(k).bell() * 0.5, 0],
        scale: s,
      })
    b.put(turned([[0.01, 0], [0.009, 0.0025], [0, 0.003]], 7), glaze('#b8352f'), { at: [x, y + 0.0105 * s, z], scale: s }) // prettier-ignore
  } else if (kind === 'pencils') {
    b.put(turned([[0.032, 0], [0.036, 0.006], [0.036, 0.088], [0.031, 0.088], [0.03, 0.02], [0, 0.02]], b.seg(9)), f, o) // prettier-ignore
    for (let k = 0; k < 5; k++) {
      const t = k * 1.26
      b.put(
        rod([Math.cos(t) * 0.012, 0.018, Math.sin(t) * 0.012], [Math.cos(t) * 0.034, 0.15 + (k % 3) * 0.018, Math.sin(t) * 0.034], 0.0045, { seg: 5 }),
        glaze(['#e0a82e', '#3f7fae', '#d8452f', '#6f9a4a', '#4a4a4a'][k], 'paint'),
        o,
      )
    }
  } else if (kind === 'cactus') {
    b.put(turned([[0.034, 0], [0.044, 0.05], [0.05, 0.051], [0.05, 0.066], [0.042, 0.066], [0.04, 0.056], [0, 0.056]], b.seg(9)), glaze('#c4714a', 'clay'), o) // prettier-ignore
    const green: Finish = { is: 'cloth', of: 'leaf', c: hex('#6f9a5a'), c2: hex('#9fbf7a') }
    const n = 10
    const round = d.yes(0.4)
    const g = turned((round ? [[0.02, 0], [0.045, 0.022], [0.048, 0.05], [0.03, 0.075], [0, 0.082]] : [[0.02, 0], [0.027, 0.02], [0.028, 0.08], [0.02, 0.11], [0, 0.118]]) as P2[], n) // prettier-ignore
    for (let k = 0; k < g.count - 1; k++) if ((k % n) % 2) [g.p[k * 3], g.p[k * 3 + 2], g.m[k]] = [g.p[k * 3] * 0.82, g.p[k * 3 + 2] * 0.82, 1]
    b.put(g.place([0, 0.052, 0]), green, { ...o, plain: true })
    if (!round) b.put(pipe([[0.02, 0.09, 0], [0.052, 0.095, 0], [0.056, 0.135, 0]], [0.012, 0.0125, 0.009], 6), green, { ...o, plain: true }) // prettier-ignore
    b.put(turned([[0.004, 0], [0.013, 0.006], [0, 0.012]], 6), glaze('#ee7f96', 'leaf'), { at: [x, y + (round ? 0.131 : 0.167) * s, z], scale: s }) // prettier-ignore
  } else if (kind === 'camera') {
    b.put(plank(-0.066, 0.066, 0, 0.078, -0.022, 0.022, 0.008, 'z'), glaze('#3c3836'), o)
    b.put(plank(-0.064, 0.064, 0.058, 0.09, -0.02, 0.02, 0.005), glaze('#c9c4b8'), o)
    b.put(rod([0, 0.04, 0.018], [0, 0.04, 0.056], 0.028, { seg: b.seg(12) }), glaze('#c9c4b8'), o)
    b.put(rod([0, 0.04, 0.05], [0, 0.04, 0.0585], 0.021, { seg: b.seg(10) }), { is: 'glass', c: hex('#33404a') }, o)
    b.put(rod([0.042, 0.086, 0], [0.042, 0.1, 0], 0.01, { seg: 7 }), D.metal, o)
  } else if (kind === 'hourglass') {
    for (const q of [0, 0.166]) b.put(turned([[0.04, 0], [0.042, 0.004], [0.042, 0.01], [0.038, 0.014], [0, 0.014]], b.seg(10)).place([0, q, 0]), D.wood, o) // prettier-ignore
    b.put(turned([[0.028, 0.012], [0.03, 0.04], [0.006, 0.09], [0.03, 0.14], [0.028, 0.168]], b.seg(9)), { is: 'glass', c: hex('#cfe0de') }, o) // prettier-ignore
    b.put(turned([[0.0305, 0.013], [0.031, 0.04], [0.012, 0.07]], b.seg(9)), glaze('#e0b46a', 'earth'), o) // prettier-ignore
    for (let k = 0; k < 3; k++) b.put(rod([Math.cos(k * 2.1) * 0.033, 0.008, Math.sin(k * 2.1) * 0.033], [Math.cos(k * 2.1) * 0.033, 0.172, Math.sin(k * 2.1) * 0.033], 0.0045, { seg: 4 }), D.wood, o)
  } else if (kind === 'boat') {
    b.put(sweep([[-0.12, 0.052, 0], [-0.09, 0.045, 0], [0, 0.04, 0], [0.07, 0.042, 0], [0.11, 0.05, 0]], (i) => { const w = [0.004, 0.022, 0.032, 0.028, 0.018][i]; return [[-w, 0.014], [0, -0.024], [w, 0.014]] as P2[] }, { up: [0, 1, 0] }), f, o) // prettier-ignore
    b.put(plankAt(0, 0.008, 0, 0.05, 0.008, 0.024, 0.003), D.wood, o)
    b.put(plankAt(0, 0.016, 0, 0.01, 0.01, 0.018, 0), D.wood, o)
    b.put(rod([0.01, 0.05, 0], [0.01, 0.265, 0], 0.0035, { seg: 5 }), D.wood, o)
    for (const l of [[[0.006, 0.075], [0.006, 0.255], [-0.095, 0.075]], [[0.014, 0.08], [0.1, 0.08], [0.014, 0.23]]] as P2[][]) b.put(sweep([[0, 0, -0.0025], [0, 0, 0.0025]], () => l), cloth('#f4eee0'), { ...o, plain: true }) // prettier-ignore
    b.put(rod([-0.096, 0.076, 0], [0.012, 0.076, 0], 0.0028, { seg: 4 }), D.wood, o)
    b.put(rod([0.012, 0.08, 0], [0.1, 0.0805, 0], 0.0026, { seg: 4 }), D.wood, o)
  } else if (kind === 'bird') {
    b.put(turned([[0.034, 0], [0.036, 0.006], [0.03, 0.014], [0, 0.014]], 9), D.wood, o) // prettier-ignore
    b.put(rod([0, 0.01, 0], [0, 0.07, 0], 0.0035, { seg: 5 }), D.metal, o)
    b.put(sweep([[-0.1, 0.082, 0], [-0.05, 0.085, 0], [-0.01, 0.085, 0], [0.03, 0.1, 0], [0.052, 0.12, 0], [0.066, 0.124, 0]], (i) => circle([0.007, 0.012, 0.026, 0.028, 0.02, 0.012][i], 8, [0.014, 0.014, 0.024, 0.022, 0.018, 0.011][i]), { round: true, up: [0, 1, 0] }), f, { ...o, plain: true }) // prettier-ignore
    b.put(turned([[0.006, 0], [0, 0.02]], 5).place([0.064, 0.123, 0], [0, 0, -Math.PI / 2]), glaze('#e0a02e'), o) // prettier-ignore
  } else if (kind === 'phone') {
    const p = d.yes(0.5) ? glaze('#34302e') : f
    b.put(sweep([[0, 0, -0.062], [0, 0, 0.074]], (i) => (i ? [[-0.085, 0], [0.085, 0], [0.075, 0.03], [-0.075, 0.03]] : [[-0.085, 0], [0.085, 0], [0.055, 0.09], [-0.055, 0.09]]) as P2[], { up: [0, 1, 0] }), p, o) // prettier-ignore
    const lean: V3 = [0.42, 0, 0]
    b.put(turned([[0.043, -0.004], [0.043, 0.006], [0.015, 0.0085], [0, 0.0085]], b.seg(12)), glaze('#efe8d8'), { at: [x + Math.sin(turn) * 0.018 * s, y + 0.057 * s, z + Math.cos(turn) * 0.018 * s], turn: [lean[0], turn, 0], scale: s }) // prettier-ignore
    b.put(pipe(curve([[-0.09, 0.094, -0.036], [-0.07, 0.115, -0.036], [0.07, 0.115, -0.036], [0.09, 0.094, -0.036]], 2), 0.0115, 6), p, o) // prettier-ignore
    for (const g of [-1, 1]) b.put(turned([[0.026, 0], [0.027, 0.014], [0.014, 0.026], [0, 0.026]], 8).place([g * 0.09, 0.08, -0.036]), p, o) // prettier-ignore
    for (const g of [-1, 1]) b.put(plankAt(g * 0.038, 0.094, -0.036, 0.007, 0.014, 0.01, 0), p, o)
  } else if (kind === 'teapot') {
    b.put(turned([[0.04, 0], [0.044, 0.006], [0.076, 0.04], [0.078, 0.07], [0.05, 0.108], [0.03, 0.114], [0.028, 0.122], [0.008, 0.13], [0.012, 0.142], [0, 0.15]], b.seg(12)), f, o) // prettier-ignore
    b.put(pipe([[0.066, 0.05, 0], [0.1, 0.07, 0], [0.125, 0.115, 0]], [0.016, 0.0115, 0.008], 6), f, o) // prettier-ignore
    b.put(pipe(curve([[-0.042, 0.088, 0], [-0.105, 0.1, 0], [-0.112, 0.055, 0], [-0.054, 0.04, 0]], 2), 0.0072, 5), f, o) // prettier-ignore
  } else if (kind === 'slice') {
    b.put(turned([[0.05, 0], [0.08, 0.008], [0.086, 0.012], [0.07, 0.0105], [0, 0.008]], b.seg(12)), glaze('#f4eee2'), o) // prettier-ignore
    const cut = (i: number): P2[] => [[-0.05 + i * 2, 0], [0.045 - i, -0.026 + i], [0.045 - i, 0.026 - i]] // prettier-ignore
    const [icing, crumb] = d.pick([['#f2b8b4', '#e9c78a'], ['#6b4130', '#8a5a3c'], ['#f6ecd6', '#c98a4a']]) // prettier-ignore
    b.put(board(cut, [[0, 0.0075], [0, 0.032]]), glaze(crumb, 'food'), o) // prettier-ignore
    b.put(board((i) => cut(i + 0.001), [[0, 0.031], [0, 0.037]]), glaze('#fbf4e4', 'food'), o) // prettier-ignore
    b.put(board(cut, [[0, 0.036], [0, 0.066]]), glaze(icing, 'food'), o) // prettier-ignore
    b.put(turned([[0.006, 0], [0.011, 0.008], [0, 0.02]], 6), glaze('#c8323a', 'food'), { at: [x, y + 0.0655 * s, z], scale: s }) // prettier-ignore
  } else if (kind === 'glasses') {
    for (const g of [-1, 1]) {
      b.put(sweep(circle(0.022, 10).map(([p, q]): V3 => [g * 0.03 + p, 0.02 + q * 0.8, 0.03]), () => circle(0.0028, 4), { ring: true, round: true, up: [0, 0, 1] }), D.dark, o) // prettier-ignore
      b.put(pipe([[g * 0.051, 0.026, 0.03], [g * 0.052, 0.026, -0.05], [g * 0.05, 0.003, -0.066]], 0.0024, 4), D.dark, o) // prettier-ignore
    }
    b.put(rod([-0.009, 0.024, 0.03], [0.009, 0.024, 0.03], 0.0026, { seg: 4 }), D.dark, o)
  } else if (kind === 'shell') {
    const path = curve([[0.06, 0.022, 0], [0.02, 0.034, 0.03], [-0.02, 0.04, 0], [0.005, 0.05, -0.022], [0.02, 0.062, 0], [0.004, 0.072, 0.01]], 1) // prettier-ignore
    b.put(pipe(path, [0.03, 0.034, 0.028, 0.02, 0.013, 0.004].slice(0, path.length), b.seg(8)), { is: 'glaze', c: hex('#f0d2ba') }, { ...o, plain: true })
  } else if (kind === 'scales') {
    b.put(plank(-0.06, 0.06, 0, 0.022, -0.04, 0.04, 0.005), D.wood, o)
    b.put(rod([0, 0.02, 0], [0, 0.24, 0], 0.006, { seg: 6 }), D.metal, o)
    b.put(rod([-0.1, 0.206, 0], [0.1, 0.206, 0], 0.0045, { seg: 5 }), D.metal, o)
    for (const g of [-1, 1]) {
      for (const q of [-1, 1]) b.put(rod([g * 0.096, 0.206, 0], [g * 0.096 + q * 0.032, 0.09, 0], 0.0016, { seg: 3 }), D.metal, o)
      b.put(turned([[0.012, 0.074], [0.034, 0.088], [0.037, 0.092], [0.03, 0.09], [0, 0.082]], b.seg(10)).place([g * 0.096, 0, 0]), D.metal, o) // prettier-ignore
    }
  } else if (kind === 'typewriter') {
    const p = d.yes(0.5) ? glaze('#3f4a4a') : f
    b.put(sweep([[-0.14, 0, 0], [0.14, 0, 0]], () => [[-0.12, 0], [-0.12, 0.03], [-0.03, 0.055], [0.0, 0.1], [0.1, 0.105], [0.12, 0]] as P2[], { up: [0, 1, 0] }), p, { ...o, turn: [0, turn, 0] }) // prettier-ignore
    b.put(rod([-0.15, 0.118, -0.06], [0.15, 0.118, -0.06], 0.021, { seg: b.seg(9) }), D.dark, o)
    b.put(plankAt(0, 0.165, -0.076, 0.085, 0.055, 0.0015, 0), glaze('#faf6ea', 'paper'), { ...o })
    for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) b.put(turned([[0.0085, -0.006], [0.0085, 0.004], [0, 0.005]], 6), glaze('#efe8d8'), { at: [x + s * ((-0.09 + j * 0.03) * Math.cos(turn) + (0.045 + i * 0.026) * Math.sin(turn)), y + s * (0.054 - i * 0.0075), z + s * (-(-0.09 + j * 0.03) * Math.sin(turn) + (0.045 + i * 0.026) * Math.cos(turn))], scale: s }) // prettier-ignore
  } else if (kind === 'gramophone') {
    b.put(plank(-0.13, 0.13, 0, 0.09, -0.13, 0.13, 0.01), D.wood, o)
    b.put(plank(-0.14, 0.14, 0, 0.018, -0.14, 0.14, 0.005), D.wood, o)
    b.put(turned([[0.105, 0.088], [0.105, 0.097], [0.03, 0.098], [0, 0.099]], b.seg(16)), glaze('#2e2a2a'), o) // prettier-ignore
    b.put(turned([[0.028, 0.097], [0, 0.1005]], 10), f, o) // prettier-ignore
    b.put(pipe(curve([[0.05, 0.103, 0.03], [0.1, 0.12, -0.05], [0.105, 0.2, -0.1], [0.05, 0.25, -0.08]], 2), 0.0095, 6), D.metal, o) // prettier-ignore
    b.put(sweep([[0.055, 0.246, -0.082], [0.02, 0.27, -0.05], [-0.02, 0.298, 0.01], [-0.045, 0.312, 0.055]], (i) => circle([0.014, 0.036, 0.075, 0.115][i], b.seg(12)), { round: true }), { ...D.metal, c: lit(D.metal.c, 1.05) }, o) // prettier-ignore
    b.put(rod([0.105, 0.1, -0.1], [0.105, 0.2, -0.1], 0.006, { seg: 5 }), D.metal, o)
  } else if (kind === 'bell') {
    b.put(turned([[0.046, 0], [0.046, 0.008], [0.036, 0.01], [0.034, 0.026], [0.018, 0.042], [0, 0.044]], b.seg(12)), D.metal, o) // prettier-ignore
    b.put(rod([0, 0.04, 0], [0, 0.056, 0], 0.006, { seg: 6 }), D.dark, o)
  }
}
