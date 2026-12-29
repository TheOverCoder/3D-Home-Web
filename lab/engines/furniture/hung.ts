import { type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, mixed, type Bench, type Finish } from './bench'
import { board, circle, curve, oval, pipe, plank, plankAt, rod, squared, steps, sweep, turned } from './form'
import { crestBoard } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { kindOfArt, painted, sheet } from './pictures'
import { face, leaf, pot, sprig, type Dial } from './small'

// What hangs on a wall: mirrors, pictures alone and in company, clocks of many shapes, plates, baskets, a wreath. Each has
// its back at z 0 and its foot at y 0.

type P2 = [number, number]
/** A frame round something flat against a wall: its half sides, its middle's height. Returns the sight's half sides. */
function frame(b: Bench, D: Design, hx: number, hy: number, cy: number, f: Finish, w: number, how: 'oval' | 'arch' | 'square', deep = 0.024): (i: number) => P2[] {
  const arch = (i: number): P2[] => {
    const [x, y] = [hx - i, hy - i]
    const r = x
    const top: P2[] = steps(0, Math.PI, 10).map((t) => [Math.cos(t) * r, -(y - r) - Math.sin(t) * r])
    return [[-x, y], [x, y], ...top] // prettier-ignore
  }
  const out = how === 'oval' ? oval(hx, hy, b.seg(26)) : how === 'arch' ? arch : squared(hx, hy, 0)
  const carved = D.look.cornice > 0.4
  const profile: P2[] = carved
    ? [[0.003, 0], [0, 0.004], [0, deep * 0.6], [w * 0.25, deep], [w * 0.45, deep * 0.8], [w * 0.75, deep * 0.8], [w, deep * 0.5]]
    : [[0.002, 0], [0, 0.004], [0, deep - 0.003], [0.003, deep], [w - 0.002, deep], [w, deep * 0.5]] // prettier-ignore
  b.put(board(out, profile, { edges: carved ? [2, 4] : [3] }).place([0, cy, 0], [Math.PI / 2, 0, 0]), f)
  return (i) => out(w + i)
}
function mirror(b: Bench, D: Design, a: Ask) {
  const id = D.look.id
  const f = id === 'royal' || id === 'deco' || (id === 'classic' && b.d.of('gilt').yes(0.5)) ? D.metal : D.frame
  const crest = D.look.cornice > 0.5 && D.crest !== 'flat' ? 0.09 : 0
  const [hx, hy] = [a.w / 2, (a.h - crest) / 2]
  const sun = (id === 'sixties' || id === 'deco' || id === 'bamboo') && b.d.of('sun').yes(0.6)
  const glass: Finish = { is: 'glass', c: hex('#cfe2e4') }
  if (sun) {
    // rays round a small glass
    const R = Math.min(hx, hy)
    const n = 24
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      const l = k % 2 ? R * 0.8 : R
      b.put(
        rod([Math.sin(t) * R * 0.44, R + Math.cos(t) * R * 0.44, 0.008], [Math.sin(t) * l, R + Math.cos(t) * l, 0.008], 0.0058, { seg: 4, to: k % 2 ? 0.002 : 0.006 }),
        k % 2 ? D.metal : id === 'bamboo' ? D.wood : D.metal,
      )
    }
    b.put(board(circleOut(R * 0.52, b.seg(22)), [[0.003, 0], [0, 0.004], [0, 0.017], [0.014, 0.024], [0.026, 0.015]]).place([0, R, 0], [Math.PI / 2, 0, 0]), id === 'bamboo' ? D.wood : D.metal) // prettier-ignore
    b.put(board(circleOut(R * 0.52 - 0.024, b.seg(22)), [[0, 0.004], [0, 0.0165]]).place([0, R, 0], [Math.PI / 2, 0, 0]), glass) // prettier-ignore
    b.mark('wall', [0, 0, 0], { turn: 0 })
    return
  }
  const how = D.soft > 0.65 ? b.d.of('how').pick(['oval', 'oval', 'arch'] as const) : D.look.cornice > 0.4 ? b.d.of('how').pick(['oval', 'arch', 'square'] as const) : D.soft > 0.4 ? 'arch' : 'square'
  const w = 0.028 + 0.028 * D.look.cornice
  // (an oval of few sides ends a hair over its measure)
  const cy = how === 'oval' ? hy * Math.cos(Math.PI / (2 * b.seg(26))) - 0.0015 : hy
  const inner = frame(b, D, hx, hy, cy, f, w, how, 0.022 + 0.012 * D.look.cornice)
  b.put(board((i) => inner(i - 0.003), [[0, 0.002], [0, 0.0145 + 0.004 * D.look.cornice]]).place([0, cy, 0], [Math.PI / 2, 0, 0]), glass) // prettier-ignore
  // a slant of light over it
  const g = lit(glass.c, 1.12)
  const s = Math.min(hx, hy) * 0.5
  const streak = (x: number, k: number) => b.put(sheet([{ p: [[x - s * 0.5, s * 0.8], [x - s * 0.5 + k, s * 0.8], [x + s * 0.5 + k, -s * 0.8], [x + s * 0.5, -s * 0.8]], c: g }], 0.0158 + 0.004 * D.look.cornice).place([0, cy, 0], [Math.PI / 2, 0, 0]), glass, { color: g }) // prettier-ignore
  streak(-s * 0.2, s * 0.24)
  streak(s * 0.2, s * 0.08)
  if (crest) crestBoard(b, D, hx * 0.62, hy * 2 - (how === 'square' ? 0.004 : 0.014), 0.014, crest - 0.02, f)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
const circleOut = (r: number, n: number) => (i: number) => circle(r - i, n)

// ───────────────────────────── pictures ─────────────────────────────

type Framed = { x: number; y0: number; hx: number; hy: number; how?: 'square' | 'oval' }
/** Several on one wall, laid out as a hand hangs them: a row, two over each other, a big one with small ones by it. */
function company(d: Dice, hx: number, h: number): Framed[] {
  const g = 0.016
  const way = d.pick(['row', 'gallery', 'pairs', 'steps', 'row'])
  if (way === 'row' || hx < 0.34) {
    const w = hx / 3 - g
    const y = Math.min(h / 2, w * 1.45)
    return [-1, 0, 1].map((k) => ({ x: k * (w * 2 + g * 3), y0: 0, hx: w, hy: y }))
  }
  if (way === 'steps') {
    const w = hx / 3 - g
    const y = Math.min(h * 0.38, w * 1.3)
    return [-1, 0, 1].map((k) => ({ x: k * (w * 2 + g * 3), y0: (k + 1) * (h / 2 - y), hx: w, hy: y }))
  }
  if (way === 'pairs') {
    const [w, y] = [hx / 2 - g, h / 4 - g]
    return [-1, 1].flatMap((k) => [0, 1].map((j) => ({ x: k * (w + g), y0: j * (y * 2 + g * 2), hx: w, hy: y })))
  }
  // a big one, and small ones up its side
  const s = d.pick([-1, 1])
  const [w, w2] = [hx * 0.58, hx * 0.42 - g]
  const y2 = h / 4 - g / 2
  return [
    { x: s * (hx - w), y0: 0, hx: w, hy: h / 2 },
    { x: -s * (hx - w2), y0: 0, hx: w2, hy: y2 },
    { x: -s * (hx - w2), y0: h / 2 + g / 2, hx: w2, hy: y2, how: d.yes(0.4) ? 'oval' : 'square' },
  ]
}
function picture(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('art')
  const id = D.look.id
  const one = (q: Framed, k: number, art: string) => {
    const e = d.of(k)
    const f =
      id === 'royal' || id === 'classic'
        ? e.yes(0.7)
          ? D.metal
          : D.wood
        : e.yes(0.25)
          ? D.metal
          : D.frame.is === 'metal'
            ? D.dark
            : e.yes(0.2)
              ? { is: 'paint' as const, c: hex(e.pick(['#f4eee2', D.plan.paint])) }
              : D.wood
    const w = Math.min(q.hx * 0.24, 0.014 + 0.026 * D.look.cornice)
    const how = q.how ?? 'square'
    const cy = q.y0 + q.hy
    const B = b.side(`frame ${k}`)
    const inner = frame(B, D, q.hx, q.hy, cy, f, w, how, 0.02 + 0.01 * D.look.cornice)
    const top = 0.013 + 0.005 * D.look.cornice
    const [sx, sy] = [q.hx - w, q.hy - w]
    B.put(board((i) => inner(i - 0.002), [[0, 0.001], [0, top]]).place([0, cy, 0], [Math.PI / 2, 0, 0]), { is: 'glaze', of: 'paper', c: hex('#f6f0e2') }) // prettier-ignore
    // (an oval holds a square of it that lies within; the rest have a white margin as often as not)
    const [mx, my] = how === 'oval' ? [sx * 0.66, sy * 0.66] : e.yes(0.55) ? [sx - Math.min(0.05, sx * 0.24), sy - Math.min(0.05, sx * 0.24)] : [sx - 0.002, sy - 0.002]
    const l = painted(art, mx / my, e.of('art'), D.plan).map(({ p, c }) => ({ p: p.map(([u, v]): P2 => [u * my, -v * my]), c }))
    // (each colour a hair over the one before it)
    B.own(sheet(l, top + 0.0004, 0.00022).place([0, cy, 0], [Math.PI / 2, 0, 0]), 'hard', 'paper')
    b.take(B, [q.x, 0, 0])
  }
  const [hx, hy] = [a.w / 2, a.h / 2]
  const kind = a.art ?? kindOfArt(id, a.of, d.of('kind'))
  if (a.extra) {
    const had = new Set<string>()
    company(d.of('company'), hx, a.h).forEach((q, k) => {
      let art = k ? kindOfArt(id, a.of, d.of(`kind ${k}`)) : kind
      for (let t = 0; had.has(art) && t < 6; t++) art = kindOfArt(id, a.of, d.of(`kind ${k} ${t}`))
      had.add(art)
      one(q, k, art)
    })
  } else one({ x: 0, y0: 0, hx, hy, how: D.soft > 0.5 && d.yes(0.12) ? 'oval' : 'square' }, 0, kind)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}

// ───────────────────────────── clocks ─────────────────────────────

type ClockId = 'case' | 'round' | 'square' | 'rays' | 'cuckoo' | 'school' | 'balls' | 'slice' | 'station' | 'plate' | 'cat' | 'pan' | 'sun'
const CLOCKS: Record<Design['look']['id'], ClockId[]> = {
  rustic: ['case', 'cuckoo', 'slice', 'round', 'pan'],
  scandi: ['round', 'square', 'slice', 'sun'],
  sixties: ['rays', 'balls', 'square', 'rays'],
  classic: ['case', 'school', 'round', 'rays'],
  industrial: ['station', 'square', 'school', 'round'],
  mediterranean: ['plate', 'round', 'sun', 'pan'],
  japanese: ['square', 'slice', 'round'],
  cottage: ['plate', 'cuckoo', 'case', 'round', 'pan'],
  modern: ['round', 'square', 'balls', 'sun'],
  royal: ['case', 'rays', 'school', 'plate'],
  play: ['cat', 'sun', 'cuckoo', 'plate', 'round'],
  bamboo: ['rays', 'slice', 'plate', 'round'],
  deco: ['rays', 'school', 'square', 'station'],
}
function wallClock(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('clock')
  let kind = d.pick(CLOCKS[D.look.id])
  const tall = a.h > a.w * 1.25
  if (!tall && (kind === 'case' || kind === 'cuckoo' || kind === 'school' || kind === 'cat' || kind === 'pan')) kind = D.look.id === 'play' ? 'sun' : 'plate'
  const r = a.w / 2
  const flat: V3 = [Math.PI / 2, 0, 0]
  const dial = (x: number, y: number, z: number, q: number, o: Dial = {}) => face(b, D, [x, y, z], q, d.of('face'), o)
  const bob = (y1: number, y0: number, z: number, q: number) => {
    b.put(rod([0, y1, z], [0.01, y0, z], 0.003, { seg: 4 }), D.metal)
    b.put(turned([[q, 0], [q * 0.92, 0.005], [0, 0.007]], b.seg(12)), D.metal, { at: [0.011, y0 - q * 0.6, z - 0.002], turn: flat }) // prettier-ignore
  }
  const paint = (h: string): Finish => ({ is: 'paint', c: hex(h) })
  const plain = D.look.id === 'play' ? paint(D.plan.accent) : D.look.id === 'royal' || D.look.id === 'deco' ? D.metal : D.frame.is === 'metal' ? D.dark : D.wood
  if (kind === 'case') {
    // a case with its pendulum
    const [w, h] = [r * 0.8, a.h]
    const f = D.frame
    b.put(plank(-w, w, 0.05, h - 0.06, 0, 0.075, 0.006, 'z', true), f, { up: true })
    b.put(plank(-w * 0.62, w * 0.62, 0.11, h * 0.52, 0.06, 0.0765, 0), D.dark)
    b.put(board(squared(w + 0.016, 0.046), [[0.012, 0], [0, 0.016], [0, 0.024], [0.004, 0.028]]), f, { at: [0, h - 0.066, 0.046] }) // prettier-ignore
    crestBoard(b, D, w * 0.9, h - 0.042, 0.05, 0.04, f, 0.01, D.crest === 'flat' ? 'arch' : D.crest)
    b.put(board(squared(w + 0.012, 0.044), [[0.03, 0], [0.004, 0.03], [0, 0.036], [0, 0.05], [0.006, 0.056]]), f, { at: [0, 0, 0.044] }) // prettier-ignore
    const cy = h - 0.075 - w * 0.86
    b.put(turned([[w * 0.84, 0], [w * 0.84, 0.01], [w * 0.74, 0.013], [0, 0.0128]], b.seg(20)), D.metal, { at: [0, cy, 0.074], turn: flat }) // prettier-ignore
    dial(0, cy, 0.0885, w * 0.72)
    bob(cy - w * 0.8, 0.18, 0.078, 0.026)
  } else if (kind === 'cuckoo') {
    // a little house: its roof, a door for the bird, weights under it
    const [w, h] = [r * 0.78, a.h]
    const y0 = h * 0.3
    const y1 = h - r * 0.62
    const f = D.look.id === 'play' ? paint(D.plan.paint) : D.wood
    b.put(plank(-w, w, y0, y1 + 0.02, 0, 0.08, 0.005, 'z', true), f, { up: true })
    const s = Math.atan2(r * 0.6, r)
    const l = Math.hypot(r, r * 0.6) / 2
    // (its gable, then the two sides of its roof)
    b.put(sweep([[0, y1, 0.002], [0, y1, 0.076]], () => [[-w, 0], [w, 0], [0, w * 0.62]], { caps: [true, true] }), f, { up: true }) // prettier-ignore
    for (const g of [-1, 1])
      b.put(plankAt(0, 0, 0, l + 0.012, 0.009, 0.056, 0.003), D.look.id === 'play' ? D.accent : D.wood, { at: [g * r * 0.5, y1 + r * 0.31 + 0.004, 0.056], turn: [0, 0, -g * s], tone: 0.72 })
    b.put(plank(-w * 0.24, w * 0.24, y1 - w * 0.34, y1 + w * 0.2, 0.076, 0.084, 0.002, 'z'), D.accent.is === 'cloth' ? paint(D.plan.accent) : D.accent)
    b.put(plank(-w - 0.012, w + 0.012, y0 - 0.012, y0 + 0.012, 0, 0.09, 0.004), f, { tone: 0.8 })
    const q = Math.min(w * 0.66, (y1 - w * 0.36 - y0) / 2)
    dial(0, y0 + 0.014 + q, 0.083, q * 0.94)
    for (const g of [-1, 1]) {
      const low = g < 0 ? 0.075 : 0.13
      b.put(rod([g * w * 0.4, y0, 0.045], [g * w * 0.4, low, 0.045], 0.0025, { seg: 4 }), D.metal)
      b.put(turned([[0.004, 0.06], [0.013, 0.035], [0.014, -0.02], [0.006, -0.05], [0, -0.055]].reverse() as P2[], 7), D.look.id === 'play' ? D.metal : { is: 'paint', c: hex('#6b4a34') }, { at: [g * w * 0.4, low, 0.045] }) // prettier-ignore
    }
    bob(y0, y0 * 0.55, 0.03, 0.02)
  } else if (kind === 'school') {
    // eight sides, and a little box under it for its pendulum
    const cy = a.h - r
    b.put(board((i) => circle(r - i, 8).map(([x, y]): P2 => [x * 0.924 - y * 0.383, x * 0.383 + y * 0.924]), [[0.004, 0], [0, 0.005], [0, 0.034], [0.012, 0.044], [r * 0.2, 0.036]]).place([0, cy, 0], flat), D.wood) // prettier-ignore
    dial(0, cy, 0.0385, r * 0.76)
    const w = r * 0.42
    b.put(plank(-w, w, 0.02, cy - r * 0.8, 0, 0.034, 0.004, 'z', true), D.wood, { up: true })
    b.put(plank(-w * 0.66, w * 0.66, 0.045, cy - r * 0.92, 0.03, 0.0355, 0), D.dark)
    bob(cy - r * 0.93, 0.085, 0.038, w * 0.36)
    b.put(plank(-w * 1.2, w * 1.2, 0, 0.024, 0, 0.04, 0.005), D.wood, { tone: 0.85 })
  } else if (kind === 'cat') {
    // a cat's body, the hours on its belly
    const f = paint(d.pick(['#4a4f5c', '#e08a4a', D.plan.accent, D.plan.paint]))
    const cy = r * 1.02 + a.h * 0.16
    b.put(turned([[r, 0], [r, 0.02], [r * 0.94, 0.03], [0, 0.0295]], b.seg(20)), f, { at: [0, cy, 0], turn: flat }) // prettier-ignore
    const [hy, q] = [cy + r * 1.36, r * 0.62]
    b.put(turned([[q, 0], [q, 0.024], [q * 0.9, 0.034], [0, 0.0335]], b.seg(16)), f, { at: [0, hy, 0], turn: flat }) // prettier-ignore
    for (const g of [-1, 1]) {
      b.put(sweep([[0, 0, 0.004], [0, 0, 0.026]], () => [[g * q * 0.3, q * 0.7], [g * q * 0.98, q * 0.42], [g * q * 0.86, q * 1.36]]), f, { at: [0, hy, 0] }) // prettier-ignore
      b.put(turned([[q * 0.22, 0], [q * 0.2, 0.004], [0, 0.005]], 9), { is: 'glaze', c: hex('#f6e8a8') }, { at: [g * q * 0.38, hy + q * 0.12, 0.033], turn: flat }) // prettier-ignore
      b.put(plankAt(g * q * 0.38, hy + q * 0.12, 0.039, q * 0.05, q * 0.17, 0.0015, 0), D.dark)
    }
    b.put(turned([[q * 0.1, 0], [0, 0.007]], 6), { is: 'glaze', c: hex('#e08f94') }, { at: [0, hy - q * 0.22, 0.033], turn: flat }) // prettier-ignore
    b.put(pipe(curve([[0, cy - r * 0.9, 0.012], [r * 0.16, cy - r * 1.2, 0.012], [-r * 0.1, cy - r * 1.5, 0.012], [r * 0.05, 0.012, 0.012]], 2), r * 0.075, 5), f) // prettier-ignore
    dial(0, cy, 0.031, r * 0.74)
  } else if (kind === 'pan') {
    // a frying pan off its hook
    const cy = r
    b.put(turned([[r * 0.86, 0], [r, 0.03], [r * 0.95, 0.032], [r * 0.82, 0.008], [0, 0.0075]], b.seg(22)), D.metal, { at: [0, cy, 0], turn: flat }) // prettier-ignore
    b.put(plank(-0.014, 0.014, cy + r * 0.93, a.h, 0.012, 0.024, 0.004, 'z'), D.metal)
    dial(0, cy, 0.0105, r * 0.76, { rim: true })
  } else if (kind === 'rays' || kind === 'balls' || kind === 'sun') {
    // rays or balls on wires round a small face
    const n = kind === 'rays' ? 24 : 12
    const q = r * (kind === 'sun' ? 0.62 : 0.44)
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      const l = kind === 'rays' ? (k % 2 ? r * 0.8 : r) : r * 0.93
      const [s, c] = [Math.sin(t), Math.cos(t)]
      if (kind === 'sun')
        b.put(plankAt(0, (q * 0.94 + r) / 2, 0.012, r * 0.085, (r - q * 0.94) / 2, 0.007, 0.004, 'z'), k % 2 ? plain : { is: 'paint', c: hex(D.plan.accent) }, { at: [0, r, 0], turn: [0, 0, -t] }) // prettier-ignore
      else
        b.put(
          rod([s * q * 0.9, r + c * q * 0.9, 0.012], [s * l, r + c * l, 0.012], kind === 'rays' ? 0.0065 : 0.0035, { seg: 4, to: kind === 'rays' && k % 2 ? 0.003 : undefined }),
          k % 2 && kind === 'rays' ? D.metal : kind === 'rays' ? D.wood : D.metal,
        )
      if (kind === 'balls') b.put(turned([[0, -r * 0.075], [r * 0.066, -r * 0.03], [r * 0.066, r * 0.03], [0, r * 0.075]], b.seg(8)), k % 3 ? D.wood : { is: 'paint', c: hex(D.plan.accent) }, { at: [s * l, r + c * l, 0.014] }) // prettier-ignore
    }
    b.put(turned([[q, 0], [q, 0.022], [q * 0.9, 0.032], [q * 0.84, 0.026], [0, 0.0255]], b.seg(22)), kind === 'sun' ? { is: 'paint', c: hex('#f0b93c') } : D.metal, { at: [0, r, 0], turn: flat }) // prettier-ignore
    dial(0, r, 0.0275, q * 0.83)
  } else if (kind === 'square') {
    const q = r * 0.92
    b.put(board(squared(q, q, D.soft > 0.4 ? q * 0.22 : 0), [[0.003, 0], [0, 0.004], [0, 0.026], [0.006, 0.032]]).place([0, q, 0], flat), plain) // prettier-ignore
    dial(0, q, 0.034, q * 0.84)
  } else if (kind === 'slice') {
    // a slice of a trunk, its bark round it, rods for hours
    const wild = steps(0, 1, 15).map((_, k) => 1 + d.of(k).bell() * 0.05)
    const ring = (i: number) => circle(1, 16).map(([x, y], k): P2 => [x * (r * 0.95 * wild[k] - i), y * (r * 0.95 * wild[k] - i)])
    b.put(board(ring, [[0.004, 0], [0, 0.005], [0, 0.03], [0.006, 0.033]], { soft: true }).place([0, r, 0], flat), { is: 'cloth', c: lit(D.wood.c, 0.6) }) // prettier-ignore
    b.put(board((i) => ring(i + 0.011), [[0, 0.02], [0, 0.0345]]).place([0, r, 0], flat), D.wood, { tone: 1.25 }) // prettier-ignore
    dial(0, r, 0.0302, r * 0.8, { bare: true })
  } else if (kind === 'station') {
    // a thick round case, black hands on white, its rim dark
    b.put(turned([[r, 0], [r, 0.05], [r * 0.93, 0.056], [r * 0.9, 0.044], [0, 0.0435]], b.seg(26)), D.dark, { at: [0, r, 0], turn: flat }) // prettier-ignore
    dial(0, r, 0.0455, r * 0.89, { bars: true })
  } else if (kind === 'plate') {
    // painted on a plate
    const c = hex(d.pick([D.plan.accent, D.plan.cloth, D.plan.paint, '#4a7a9a']))
    b.put(turned([[r * 0.6, 0], [r * 0.98, 0.02], [r, 0.026], [r * 0.94, 0.026], [r * 0.7, 0.014], [0, 0.0135]], b.seg(24)), { is: 'glaze', c: mixed(c, [1, 1, 1], 0.12) }, { at: [0, r, 0], turn: flat }) // prettier-ignore
    for (let k = 0; k < 12; k++) {
      const t = (k / 12) * Math.PI * 2
      b.put(turned([[r * 0.045, 0], [0, 0.004]], 6), { is: 'glaze', c: hex(k % 3 ? '#f6f0e2' : D.plan.second) }, { at: [Math.sin(t) * r * 0.84, r + Math.cos(t) * r * 0.84, 0.0205], turn: flat }) // prettier-ignore
    }
    dial(0, r, 0.0165, r * 0.66)
  } else {
    b.put(turned([[r, 0], [r, 0.022], [r * 0.95, 0.032], [r * 0.88, 0.026], [0, 0.0255]], b.seg(26)), plain, { at: [0, r, 0], turn: flat, up: true }) // prettier-ignore
    dial(0, r, 0.0275, r * 0.87)
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}

// ───────────────────────────── the rest that hangs ─────────────────────────────

type HungId = 'plates' | 'baskets' | 'weaving' | 'wreath' | 'pots' | 'hats' | 'guitar' | 'flags' | 'pans' | 'fan' | 'letters' | 'keys'
const HUNG: Record<Design['look']['id'], HungId[]> = {
  rustic: ['pans', 'wreath', 'hats', 'baskets', 'keys'],
  scandi: ['weaving', 'wreath', 'pots', 'baskets'],
  sixties: ['weaving', 'guitar', 'fan', 'pots'],
  classic: ['plates', 'fan', 'keys'],
  industrial: ['guitar', 'pots', 'keys', 'pans'],
  mediterranean: ['plates', 'pots', 'baskets', 'hats'],
  japanese: ['fan', 'weaving'],
  cottage: ['plates', 'wreath', 'hats', 'pots'],
  modern: ['weaving', 'pots', 'guitar'],
  royal: ['plates', 'fan'],
  play: ['flags', 'letters', 'pots', 'hats'],
  bamboo: ['baskets', 'hats', 'fan', 'pots'],
  deco: ['fan', 'plates', 'weaving'],
}
const IN: Record<string, HungId[]> = { kitchen: ['plates', 'pans', 'baskets', 'pots', 'wreath'], child: ['flags', 'letters', 'guitar', 'hats'], hall: ['keys', 'hats', 'baskets', 'wreath'], laundry: ['baskets', 'wreath', 'keys'], workshop: ['hats', 'keys', 'guitar'], studio: ['pots', 'weaving', 'fan', 'letters'], bakery: ['baskets', 'pans', 'wreath', 'plates'], sunroom: ['pots', 'hats', 'baskets', 'weaving'], playroom: ['flags', 'letters', 'hats'], classroom: ['letters', 'flags', 'pots'], clinic: ['pots', 'weaving'], cabin: ['hats', 'pans', 'wreath', 'guitar'], farm: ['plates', 'pans', 'baskets', 'wreath'], cafe: ['plates', 'pots', 'baskets', 'wreath'], bathroom: ['pots', 'weaving', 'baskets'] } // prettier-ignore
/** What may hang in a room besides pictures, the likeliest first. */
export const trinketsFor = (look: Design['look']['id'], room: string, d: { of: (k: string) => () => number }): string[] => (IN[room] ?? HUNG[look]).slice().sort((p, q) => d.of(p)() - d.of(q)())
function wallThing(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('hung')
  const kind = (a.art as HungId | undefined) ?? d.pick((a.of && IN[a.of]) || HUNG[D.look.id])
  const [hx, h] = [a.w / 2, a.h]
  const flat: V3 = [Math.PI / 2, 0, 0]
  const tones = [D.plan.cloth, D.plan.accent, D.plan.second, D.plan.paint]
  const glaze = (c: string): Finish => ({ is: 'glaze', c: hex(c) })
  // (what hangs side by side hangs on one cord behind it)
  const cord = (l: readonly (readonly number[])[]) => l.slice(1).forEach(([x, y], k) => b.put(rod([l[k][0], l[k][1], 0.004], [x, y, 0.004], 0.0015, { seg: 3 }), D.linen))
  // round things spread over the wall, none on another: big ones first
  const spread = (n: number, most: number) => {
    const l: [number, number, number][] = []
    for (let k = 0; k < 60 && l.length < n; k++) {
      const r = most * (l.length < 1 ? 1 : l.length < 3 ? d.in(0.72, 0.9) : d.in(0.5, 0.66))
      if (r > hx || r * 2 > h) return l
      const [x, y] = [d.in(-hx + r, hx - r), d.in(r, h - r)]
      if (l.every(([u, v, q]) => Math.hypot(u - x, v - y) > r + q + 0.015)) l.push([x, y, r])
    }
    return l
  }
  if (kind === 'plates') {
    const all = spread(6, Math.min(hx * 0.46, h * 0.28, 0.16))
    cord(all)
    for (const [k, [x, y, r]] of all.entries()) {
      const c = tones[k % 4]
      b.put(turned([[r * 0.6, 0], [r * 0.96, 0.016], [r, 0.022], [r * 0.95, 0.022], [r * 0.66, 0.01], [0, 0.0095]], b.seg(18)), glaze(k % 2 ? '#f4eee2' : c), { at: [x, y, 0], turn: flat }) // prettier-ignore
      const l = k % 3 === 2 ? painted('flower', 1, d.of(k), D.plan).slice(1) : [0.52, 0.34, 0.16].map((q, i) => ({ p: circle(q, 14), c: hex(i % 2 ? (k % 2 ? '#f4eee2' : c) : k % 2 ? c : '#f4eee2') }))
      b.own(
        sheet(
          l.map(({ p, c: q }) => ({ p: p.map(([u, v]): P2 => [u * r * 0.62, -v * r * 0.62]), c: q })),
          0.0099,
          0.0002,
        ).place([x, y, 0], flat),
        'hard',
        'glaze',
      )
    }
  } else if (kind === 'baskets') {
    const all = spread(5, Math.min(hx * 0.5, h * 0.32, 0.22))
    cord(all)
    for (const [k, [x, y, r]] of all.entries()) {
      const n = b.seg(18)
      const s = turned([[r * 0.5, 0], [r * 0.9, 0.018], [r, 0.034], [r * 0.95, 0.036], [r * 0.72, 0.022], [r * 0.45, 0.014], [r * 0.2, 0.0125], [0, 0.012]], n) // prettier-ignore
      for (let j = 0; j < s.count; j++) s.m[j] = k % 2 ? (Math.floor(j / n) % 2 ? 0.9 : 0) : Math.floor((j % n) / 2) % 2 ? 0.9 : 0
      b.put(s, { ...D.straw, c2: k % 3 ? hex(tones[k % 4]) : lit(D.straw.c, 0.7) }, { at: [x, y, 0], turn: flat, plain: true })
    }
  } else if (kind === 'weaving') {
    // a cloth hung from a stick, its fringe cut to a point
    b.put(rod([-hx, h - 0.05, 0.014], [hx, h - 0.05, 0.014], 0.012, { seg: b.seg(8) }), D.wood)
    for (const g of [-1, 1]) b.put(rod([g * hx * 0.86, h - 0.045, 0.014], [0, h - 0.004, 0.012], 0.003, { seg: 4 }), D.linen) // prettier-ignore
    const w = hx * 0.86
    const y1 = h - 0.05
    const y0 = h * 0.42
    b.put(plank(-w, w, y0, y1, 0.004, 0.012, 0), D.linen)
    const rows = 5
    const l = Array.from({ length: rows }, (_, i) => i).flatMap((i) => {
      const [v0, v1] = [y1 - ((y1 - y0) * (i + 0.85)) / rows, y1 - ((y1 - y0) * (i + 0.12)) / rows - 0.012]
      const c = hex(tones[(i + 1) % 4])
      if (i % 2) return [{ p: [[-w, -v0], [w, -v0], [w, -v1], [-w, -v1]] as P2[], c }]
      const n = 6
      return Array.from({ length: n }, (_v, k) => ({ p: [[-w + (2 * w * k) / n, -v0], [-w + (2 * w * (k + 1)) / n, -v0], [-w + (2 * w * (k + 0.5)) / n, -v1]] as P2[], c }))
    }) // prettier-ignore
    b.own(sheet(l, 0.0125).place([0, 0, 0], flat), 'soft', 'cloth')
    const n = b.fine ? 18 : 12
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) / n) * 2 - 1
      const low = y0 * (0.05 + 0.75 * Math.abs(u) ** 1.2)
      b.put(plank(w * u - (w / n) * 0.8, w * u + (w / n) * 0.8, low, y0 + 0.004, 0.005, 0.0115, 0), k % 3 === 1 ? D.accent : D.linen, { tone: k % 2 ? 0.94 : 1 })
    }
  } else if (kind === 'wreath') {
    const r = Math.min(hx, h / 2) * 0.82
    const cy = h / 2
    b.put(sweep(circle(r * 0.86, 12).map(([x, y]): V3 => [x, cy + y, 0.022]), () => circle(0.014, 5), { ring: true, round: true, up: [0, 0, 1] }), { is: 'cloth', of: 'bark', c: hex('#7a5a3c') }) // prettier-ignore
    const n = b.fine ? 45 : 33
    const green = d.pick(['#5f8a45', '#7f9a62', '#4a7a54'])
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      b.put(leaf(r * 0.4, r * 0.17, -0.1, 0.12, 0.3), { is: 'cloth', of: 'leaf', c: mixed(hex(green), hex('#c8d47a'), d() * 0.3) }, { at: [Math.cos(t) * r * 0.86, cy + Math.sin(t) * r * 0.86, 0.024], turn: [Math.PI / 2, Math.atan2(Math.cos(t + 1.57 + (k % 3) * 0.55 - 0.55), -Math.sin(t + 1.57 + (k % 3) * 0.55 - 0.55)), 0], plain: true }) // prettier-ignore
    }
    for (let k = 0; k < 9; k++) {
      const t = k * 0.7 + 0.2
      b.put(turned([[0, -0.016], [0.02, 0], [0, 0.018]], 6), { is: 'glaze', of: 'leaf', c: hex(k % 3 ? D.plan.accent : '#f3e6d0') }, { at: [Math.cos(t) * r * 0.88, cy + Math.sin(t) * r * 0.88, 0.036] }) // prettier-ignore
    }
  } else if (kind === 'pots') {
    // pots in rings on a board, their leaves hanging
    const n = hx > 0.32 ? 3 : 2
    b.put(plank(-hx, hx, h * 0.52, h * 0.52 + 0.075, 0, 0.018, 0.004, 'z'), D.wood)
    for (let k = 0; k < n; k++) {
      const x = -hx + (2 * hx * (k + 0.5)) / n
      const r = Math.min(0.062, (hx / n) * 0.62)
      pot(b, d.of(k), D, [x, h * 0.44, 0.02 + r], r, r * 1.7, d.of(k).pick(['clay', 'glaze', 'clay']))
      sprig(b, d.of(`leaf ${k}`), [x, h * 0.44 + r * 1.55, 0.02 + r], {
        n: b.fine ? 9 : 7,
        long: h * 0.26,
        wide: 0.034,
        rise: [0.1, 1.3],
        droop: d.in(0.3, 1),
        color: d.pick(['#5f8a45', '#7fa050', '#4a7a4c']),
      })
    }
  } else if (kind === 'hats') {
    b.put(plank(-hx, hx, h - 0.09, h - 0.02, 0, 0.018, 0.005, 'z'), D.frame.is === 'metal' ? D.wood : D.frame)
    const n = hx > 0.4 ? 3 : 2
    for (let k = 0; k < n; k++) {
      const x = -hx + (2 * hx * (k + 0.5)) / n
      b.put(rod([x, h - 0.055, 0.01], [x, h - 0.045, 0.06], 0.008, { seg: 6 }), D.metal)
      const r = Math.min(0.17, (hx / n) * 0.94, h * 0.3)
      if (k === 1 && n === 3) {
        // a bag between the hats
        b.put(pipe([[x - 0.05, h * 0.5, 0.04], [x, h - 0.045, 0.045], [x + 0.05, h * 0.5, 0.04]], 0.006, 5), D.accent) // prettier-ignore
        b.put(plank(x - 0.1, x + 0.1, h * 0.16, h * 0.52, 0.006, 0.07, 0.02, 'z'), D.accent)
        continue
      }
      // (hung by its crown, the brim to the wall)
      b.put(turned([[r, 0], [r * 0.98, 0.008], [r * 0.55, 0.014], [r * 0.5, 0.075], [r * 0.38, 0.1], [0, 0.104]], b.seg(16)), k ? D.second : D.straw, { at: [x, h - 0.05 - r * 0.36, 0.02], turn: [Math.PI / 2 - 0.12, 0, 0], plain: true }) // prettier-ignore
      b.put(turned([[r * 0.56, 0.014], [r * 0.54, 0.036]], b.seg(16)), D.accent, { at: [x, h - 0.05 - r * 0.36, 0.02], turn: [Math.PI / 2 - 0.12, 0, 0], plain: true }) // prettier-ignore
    }
  } else if (kind === 'guitar') {
    const s = Math.min(h / 0.98, hx / 0.18)
    const body: P2[] = steps(0, Math.PI * 2, 22).slice(0, -1).map((t) => [Math.sin(t) * (0.165 - 0.03 * Math.cos(t) - 0.05 * Math.exp(-((Math.cos(t) - 0.12) ** 2) / 0.06)), 0.23 - Math.cos(t) * 0.23]) // prettier-ignore
    const o = (i: number): P2[] => body.map(([x, y]) => [x * s * (1 - i * 6), -(0.23 + (y - 0.23) * (1 - i * 5)) * s])
    b.put(board(o, [[0.003, 0.004], [0, 0.008], [0, 0.07], [0.002, 0.074]], { soft: true }).place([0, 0, 0], flat), D.wood, { tone: 1.15 }) // prettier-ignore
    b.put(turned([[0.045 * s, 0], [0, 0.002]], 14), D.dark, { at: [0, 0.27 * s, 0.0735], turn: flat }) // prettier-ignore
    b.put(plank(-0.026 * s, 0.026 * s, 0.3 * s, 0.84 * s, 0.066, 0.084, 0.003, 'z'), D.dark)
    b.put(plank(-0.036 * s, 0.036 * s, 0.83 * s, 0.97 * s, 0.056, 0.076, 0.004, 'z'), D.wood, { tone: 0.8 })
    b.put(plank(-0.06 * s, 0.06 * s, 0.115 * s, 0.135 * s, 0.07, 0.082, 0.002, 'z'), D.dark)
    for (const g of [-1, 1]) for (const y of [0.86, 0.9, 0.94]) b.put(rod([g * 0.034 * s, y * s, 0.066], [g * 0.052 * s, y * s, 0.066], 0.006, { seg: 5 }), D.metal)
    for (const g of [-1, 0, 1]) b.put(rod([g * 0.012 * s, 0.125 * s, 0.0815], [g * 0.012 * s, 0.84 * s, 0.0845], 0.0012, { seg: 3 }), D.metal)
    b.put(rod([0, 0.87 * s, 0], [0, 0.87 * s, 0.06], 0.012, { seg: 6 }), D.metal)
  } else if (kind === 'flags') {
    // little flags on a string from nail to nail
    const y = (x: number) => h - 0.03 - (1 - (x / hx) ** 2) * h * 0.3
    b.put(sweep(steps(-hx, hx, 10).map((x): V3 => [x, y(x), 0.008]), () => circle(0.0035, 4), { round: true }), D.linen) // prettier-ignore
    const n = Math.max(5, Math.round(hx / 0.075))
    for (let k = 0; k < n; k++) {
      const x = -hx + (2 * hx * (k + 0.5)) / n
      const w = (hx / n) * 0.8
      b.put(sweep([[x, y(x), 0.003], [x, y(x), 0.0085]], () => [[-w, 0.003], [w, 0.003], [0, -w * 2.3]]), { is: 'cloth', c: hex([...tones, '#e4604a', '#4f9fc0'][k % 6]) }, { plain: true }) // prettier-ignore
    }
    for (const g of [-1, 1]) b.put(turned([[0.011, 0], [0.009, 0.014], [0, 0.016]], 6), D.metal, { at: [g * hx * 0.99, h - 0.03, 0], turn: flat }) // prettier-ignore
  } else if (kind === 'pans') {
    // pans off a rail, big to small
    b.put(rod([-hx, h - 0.04, 0.045], [hx, h - 0.04, 0.045], 0.009, { seg: 6 }), D.metal)
    for (const g of [-1, 1]) b.put(rod([g * hx * 0.9, h - 0.04, 0], [g * hx * 0.9, h - 0.04, 0.046], 0.008, { seg: 6 }), D.metal)
    const n = Math.max(2, Math.min(4, Math.floor(hx / 0.11)))
    let x = -hx
    for (let k = 0; k < n; k++) {
      const r = Math.min(0.13, (hx / n) * 0.96) * (1 - k * 0.09)
      x += r + (hx / n - r)
      const cy = h - 0.05 - 0.15 - r
      b.put(turned([[r * 0.88, 0], [r, 0.03], [r * 0.95, 0.032], [r * 0.84, 0.007], [0, 0.0065]].reverse() as P2[], b.seg(16)), k % 2 ? { is: 'metal', c: hex('#b8734a') } : D.metal, { at: [x, cy, 0.058], turn: [-Math.PI / 2, 0, 0] }) // prettier-ignore
      b.put(plank(x - 0.011, x + 0.011, cy + r * 0.8, h - 0.032, 0.046, 0.057, 0.002, 'z'), D.metal)
      x += hx / n
    }
  } else if (kind === 'fan') {
    // a painted fan, open
    const n = 11
    const [r, r0] = [Math.min(hx, h * 0.94), Math.min(hx, h * 0.94) * 0.36]
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [Math.PI * (0.06 + (0.88 * k) / n), Math.PI * (0.06 + (0.88 * (k + 1)) / n)]
      const at = (t: number, q: number): P2 => [Math.cos(t) * q, 0.03 + Math.sin(t) * q]
      b.put(sweep([[0, 0, 0.004 + (k % 2) * 0.002], [0, 0, 0.011 + (k % 2) * 0.002]], () => [at(t0, r0), at(t0, r), at(t1, r), at(t1, r0)]), { is: 'cloth', c: hex(k % 2 ? D.plan.accent : D.plan.cloth) }, { tone: k % 2 ? 1 : 1.08, plain: true }) // prettier-ignore
      const t = (t0 + t1) / 2
      b.put(plankAt(0, r * 0.47, 0.0145, 0.006, r * 0.47, 0.002, 0), D.wood, { at: [0, 0.03, 0], turn: [0, 0, t - Math.PI / 2] })
    }
    b.put(turned([[0.02, 0], [0.018, 0.02], [0, 0.022]], 8), D.metal, { at: [0, 0.03, 0], turn: flat }) // prettier-ignore
  } else if (kind === 'letters') {
    // three blocks of colour with a shape cut on each
    const n = 3
    const s = Math.min(hx / n, h / 2) * 0.92
    cord([-1, 0, 1].map((k) => [k * (hx / n) * 2, h / 2]))
    for (let k = 0; k < n; k++) {
      const x = (k - 1) * (hx / n) * 2
      const y = h / 2 + (k === 1 ? 0.03 : -0.02)
      b.put(plankAt(x, y, 0.02, s, s, 0.02, 0.008, 'z'), { is: 'paint', c: hex(['#e4604a', '#4f9fc0', '#f0b93c'][k]) }, { up: true })
      const l = painted(['flower', 'cat', 'fish', 'moon', 'balloon'][Math.floor(d.of('art')() * 3 + k) % 5], 1, d.of(k), D.plan)
      b.own(
        sheet(
          l.map(({ p, c }) => ({ p: p.map(([u, v]): P2 => [u * s * 0.74, -v * s * 0.74]), c })),
          0.0402,
          0.0002,
        ).place([x, y, 0], flat),
        'hard',
        'paint',
      )
    }
  } else {
    // a board with hooks: keys, an umbrella, a scarf
    b.put(plank(-hx, hx, h - 0.13, h, 0, 0.02, 0.006, 'z'), D.frame.is === 'metal' ? D.wood : D.frame)
    const n = Math.max(3, Math.round(hx / 0.075))
    for (let k = 0; k < n; k++) {
      const x = -hx + (2 * hx * (k + 0.5)) / n
      b.put(pipe([[x, h - 0.075, 0.018], [x, h - 0.09, 0.045], [x, h - 0.065, 0.058]], 0.005, 5), D.metal) // prettier-ignore
      if (k % 3 === 0) {
        b.put(sweep(circle(0.018, 8).map(([u, v]): V3 => [x + u, h - 0.106 + v, 0.044]), () => circle(0.0028, 4), { ring: true, round: true, up: [0, 0, 1] }), D.metal) // prettier-ignore
        for (const g of [-1, 1])
          b.put(plankAt(0, -0.035, 0, 0.007, 0.03, 0.002, 0), g < 0 ? D.metal : { is: 'metal', c: hex('#c9a24a') }, { at: [x, h - 0.12, 0.044 + g * 0.003], turn: [0, 0, g * 0.22] })
      } else if (k % 3 === 1) b.put(plank(x - 0.05, x + 0.05, h * 0.08, h - 0.075, 0.03, 0.05, 0.008, 'z'), k > 2 ? D.second : D.accent, { plain: true })
    }
  }
  b.sink()
  b.mark('wall', [0, 0, 0], { turn: 0 })
}

export const HUNG_KINDS: Kind[] = [
  { id: 'mirror', label: 'מראה', group: 'walls', layer: 'wall', hang: 1.15, w: [0.45, 0.62, 0.9], d: [0.03, 0.03, 0.03], h: [0.6, 0.85, 1.2], rows: ['wood', 'paint', 'metal'], make: mirror }, // prettier-ignore
  { id: 'picture', label: 'תמונה', group: 'walls', layer: 'wall', hang: 1.3, w: [0.35, 0.62, 1.15], d: [0.03, 0.03, 0.03], h: [0.35, 0.52, 0.8], rows: ['extra', 'wood', 'metal'], weight: 1.6, make: picture }, // prettier-ignore
  { id: 'clock', label: 'שעון קיר', group: 'walls', layer: 'wall', hang: 1.5, w: [0.24, 0.32, 0.42], d: [0.09, 0.09, 0.09], h: [0.24, 0.5, 0.75], rows: ['wood', 'paint', 'metal'], weight: 1.1, make: wallClock }, // prettier-ignore
  { id: 'hanging', label: 'קישוט קיר', group: 'walls', layer: 'wall', hang: 1.25, w: [0.45, 0.7, 1.0], d: [0.09, 0.09, 0.09], h: [0.5, 0.65, 0.95], rows: ['wood', 'paint', 'cloth', 'metal'], weight: 1.4, make: wallThing }, // prettier-ignore
]
