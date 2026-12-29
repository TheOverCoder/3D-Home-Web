import type { Matter } from '../../../src/lib/sculpt/matter'
import { noise3, Shape, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Row, Style, Values, Wish } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { thingTris } from '../base/thing'
import { fromAfar } from './far'
import { mode } from './raise'
import { clump, LEAF_DARK, LEAF_LIGHT, leafOn, logBetween } from './dress'
import { as, at, bar, boxAt, dark, drawnAs, face, hex, madeOf, mix, plate, stick, swaying, turned, WHITE, woody, type Frame, type P2 } from './mesh'
import { fringe, paintSkin, shades, type Skin } from '../nature/kit'
import { coverFace, coverLook, ridgeCap, slab } from './roof'

// What is built along a line: fences, walls, hedges, railings, paths, steps, bridges. A line runs along x, straight or
// bent into an arc, its two ends level with each other, so pieces go on from one another. A fence is posts and what is
// between them; a wall, a kerb, a path is one outline carried along the line.

type Kind = 'picket' | 'rails' | 'ranch' | 'wattle' | 'palisade' | 'rope' | 'iron' | 'dry' | 'brick' | 'plaster' | 'hedge' | 'stones' | 'paved' | 'gravel' | 'walk' | 'steps' | 'bridge' | 'arch'
type Part = 'wood' | 'stone' | 'wall' | 'top' | 'metal' | 'leaf' | 'light'

// ───────────────────────────── what it can be told ─────────────────────────────

type Set = { id: string; label: string; paint: string; stone: string; wall: string; top: string; metal: string; flower: string }
const set = (id: string, label: string, paint: string, stone: string, wall: string, top: string, metal: string, flower: string): Set => ({ id, label, paint, stone, wall, top, metal, flower })
/** Colours that stand together: the wood (or its paint), the stone, the wall, what lies on its top, the metal, the flowers. */
const SETS: Set[] = [
  set('white', 'לבן', '#f7f2e6', '#b9b2a4', '#efe6d2', '#b9583a', '#2b2d30', '#e2557f'),
  set('wood', 'עץ טבעי', '#9a6b41', '#a99e8a', '#e9d3ac', '#a4553a', '#33302c', '#f0c24a'),
  set('old', 'עץ ישן', '#8d8172', '#928b80', '#cfc3ab', '#75503f', '#4a4640', '#e6a13c'),
  set('dark', 'עץ כהה', '#5b3f2a', '#85807a', '#d8c5a0', '#59524e', '#26272a', '#e8a23c'),
  set('sage', 'מרווה', '#8ba384', '#b0a48f', '#efe6d2', '#8a5a4c', '#35443a', '#efb6c2'),
  set('blue', 'תכלת', '#6fa3b8', '#c7bfb0', '#f6f1e6', '#3f7fae', '#2f5a7a', '#d6337a'),
  set('red', 'אדום', '#a8402f', '#9a948a', '#efeae0', '#6b7076', '#2b2d30', '#f3ede0'),
  set('green', 'ירוק כהה', '#3f5f48', '#9c8d78', '#b4573f', '#a99a86', '#1f3a2e', '#f3ede0'),
  set('honey', 'דבש', '#a5743f', '#cdb487', '#f0dcae', '#c4683c', '#3a3128', '#d8453c'),
  set('rose', 'ורוד חם', '#7a5636', '#bba88b', '#e9b496', '#b9583a', '#3a3128', '#f2efe6'),
  set('brick', 'לבנים', '#f0e8d8', '#b5ab9a', '#b0583f', '#c9beaa', '#24272b', '#f3ede0'),
  set('sand', 'חול', '#7a5232', '#cfae7d', '#dfb27c', '#c8935c', '#3f8f92', '#d6337a'),
  set('slate', 'אפור', '#6a7078', '#8d8f90', '#d9d3c4', '#59636d', '#24272b', '#e6a13c'),
]
const COLOURS: [keyof Set, string, string][] = [
  ['paint', 'cPaint', 'עץ'],
  ['stone', 'cStone', 'אבן'],
  ['wall', 'cWall', 'קיר'],
  ['top', 'cTop', 'ראש הקיר'],
  ['metal', 'cMetal', 'ברזל'],
  ['flower', 'cFlower', 'פרחים'],
]
const FENCES: Kind[] = ['picket', 'rails', 'ranch', 'wattle', 'palisade', 'rope', 'iron']
const WALLS: Kind[] = ['dry', 'brick', 'plaster', 'hedge']
const PATHS: Kind[] = ['stones', 'paved', 'gravel', 'walk']
const RISES: Kind[] = ['steps', 'bridge', 'arch']
const is =
  (...k: Kind[]) =>
  (v: Values) =>
    k.includes(v.kind as Kind)
const upright = is(...FENCES, ...WALLS)

const ROWS: Row[] = [
  { key: 'kind', label: 'סוג', group: 'מה זה', kind: 'choice', usual: 'picket', options: [['picket', 'גדר יתדות'], ['rails', 'גדר קורות'], ['ranch', 'גדר חווה'], ['wattle', 'גדר ענפים'], ['palisade', 'גדר בולים'], ['rope', 'עמודים וחבל'], ['iron', 'גדר ברזל'], ['dry', 'גדר אבנים'], ['brick', 'חומת לבנים'], ['plaster', 'חומה עם רעפים'], ['hedge', 'משוכה'], ['stones', 'אבני דריכה'], ['paved', 'שביל אבן'], ['gravel', 'שביל חצץ'], ['walk', 'שביל קרשים'], ['steps', 'מדרגות'], ['bridge', 'גשר עץ'], ['arch', 'גשר אבן']] }, // prettier-ignore
  { key: 'long', label: 'אורך', group: 'מידות', kind: 'range', min: 1.5, max: 14, usual: 6, as: 'm' },
  { key: 'high', label: 'גובה', group: 'מידות', kind: 'range', min: 0.4, max: 2.4, usual: 1.05, as: 'm', when: upright },
  { key: 'wide', label: 'רוחב', group: 'מידות', kind: 'range', min: 0.7, max: 3, usual: 1.4, as: 'm', when: is(...PATHS, ...RISES) },
  { key: 'rise', label: 'כמה עולה', group: 'מידות', kind: 'range', min: 0.2, max: 2.4, usual: 0.9, as: 'm', when: is(...RISES) },
  { key: 'bend', label: 'עיקול', group: 'מידות', kind: 'range', min: -1, max: 1, usual: 0, as: 'n', when: is(...FENCES, ...WALLS, ...PATHS) },
  { key: 'gap', label: 'מרווח בין עמודים', group: 'מבנה', kind: 'range', min: 1, max: 3, usual: 1.8, as: 'm', when: is(...FENCES, 'brick', 'plaster', 'walk', 'bridge') },
  { key: 'tight', label: 'צפיפות', group: 'מבנה', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%', when: is('picket', 'iron', 'rails', 'ranch', 'stones') },
  {
    key: 'head',
    label: 'ראש היתד',
    group: 'מבנה',
    kind: 'choice',
    usual: 'point',
    when: is('picket', 'palisade', 'iron'),
    options: [
      ['point', 'מחודד'],
      ['round', 'עגול'],
      ['flat', 'ישר'],
    ],
  },
  { key: 'wave', label: 'גל בגובה', group: 'מבנה', kind: 'range', min: -1, max: 1, usual: 0, as: 'n', when: is('picket', 'iron', 'palisade') },
  { key: 'cross', label: 'אלכסונים', group: 'מבנה', kind: 'toggle', usual: false, odds: 0.3, when: is('ranch', 'bridge') },
  { key: 'cap', label: 'ראש העמוד', group: 'מבנה', kind: 'choice', usual: 'flat', when: is('picket', 'ranch', 'iron', 'brick', 'plaster', 'bridge', 'arch', 'steps'), options: [['none', 'בלי'], ['flat', 'לוח'], ['ball', 'כדור'], ['peak', 'פירמידה']] }, // prettier-ignore
  { key: 'rail', label: 'מעקה', group: 'מבנה', kind: 'toggle', usual: true, odds: 0.6, when: is('walk', 'steps') },
  {
    key: 'edge',
    label: 'שוליים',
    group: 'מבנה',
    kind: 'choice',
    usual: 'stone',
    when: is('paved', 'gravel'),
    options: [
      ['none', 'בלי'],
      ['stone', 'אבנים'],
      ['brick', 'לבנים'],
      ['log', 'בולי עץ'],
    ],
  },
  {
    key: 'gate',
    label: 'שער',
    group: 'שער',
    kind: 'choice',
    usual: 'none',
    when: upright,
    options: [
      ['none', 'בלי'],
      ['small', 'קטן'],
      ['big', 'רחב'],
    ],
  },
  { key: 'gateAt', label: 'מקום השער', group: 'שער', kind: 'range', min: -1, max: 1, usual: 0, as: 'n', when: (v) => upright(v) && v.gate !== 'none' },
  { key: 'ajar', label: 'כמה פתוח', group: 'שער', kind: 'range', min: 0, max: 1, usual: 0, as: '%', when: (v) => upright(v) && v.gate !== 'none' },
  { key: 'age', label: 'כמה ישן', group: 'מסביב', kind: 'range', min: 0, max: 1, usual: 0.2, as: '%' },
  {
    key: 'plants',
    label: 'צמחים',
    group: 'מסביב',
    kind: 'choice',
    usual: 'grass',
    options: [
      ['none', 'בלי'],
      ['grass', 'עשב'],
      ['flowers', 'פרחים'],
      ['climb', 'מטפסים'],
    ],
  },
  { key: 'lush', label: 'כמה צמחים', group: 'מסביב', kind: 'range', min: 0, max: 1, usual: 0.4, as: '%', when: (v) => v.plants !== 'none' },
  { key: 'lamps', label: 'מנורות', group: 'מסביב', kind: 'toggle', usual: false, odds: 0.2, when: is('picket', 'ranch', 'iron', 'brick', 'plaster', 'bridge', 'arch', 'walk', 'steps') },
  { key: 'palette', label: 'ערכת צבעים', group: 'צבעים', kind: 'choice', usual: 'white', options: [...SETS.map((q): [string, string] => [q.id, q.label]), ['own', 'בחירה שלי']] },
  ...COLOURS.map(([k, key, label]): Row => {
    const from = [...new Set(SETS.map((q) => q[k]))]
    return { key, label, group: 'צבעים', kind: 'colour', from, usual: from[0], when: (v) => v.palette === 'own' }
  }),
]

function settle(from: Values): Values {
  const v = { ...from }
  const k = v.kind as Kind
  const most = (key: string, a: number, b: number) => void (v[key] = Math.min(b, Math.max(a, v[key] as number)))
  const highs: Partial<Record<Kind, [number, number]>> = {
    picket: [0.6, 1.5],
    rails: [0.8, 1.5],
    ranch: [0.9, 1.6],
    wattle: [0.5, 1.5],
    palisade: [0.9, 2.4],
    rope: [0.6, 1.1],
    iron: [0.7, 2.2],
    dry: [0.45, 1.5],
    brick: [0.6, 2.4],
    plaster: [0.8, 2.4],
    hedge: [0.5, 2],
  }
  if (highs[k]) most('high', ...highs[k]) // prettier-ignore
  if (RISES.includes(k)) {
    most('long', 2, 12)
    // (a flight as steep as feet like it, an arch a cart can climb)
    if (k === 'steps') v.long = Math.min(12, Math.max(v.long as number, (v.rise as number) * 1.9))
    else most('rise', 0.2, (v.long as number) * (k === 'arch' ? 0.24 : 0.2))
    if (k === 'arch') most('rise', 0.6, 2.4)
    if (k === 'arch') v.long = Math.max(v.long as number, 3.4)
    if (k === 'bridge') v.long = Math.max(v.long as number, 2.4)
    v.bend = 0
  }
  if (k === 'arch') most('wide', 1.3, 3)
  if (k === 'stones') most('wide', 0.7, 1.4)
  // (a wide path does not bend sharper than its own inner side)
  const sharp = Math.asin(Math.min(1, (v.long as number) / (1.7 * (v.wide as number)))) / 0.95
  if (PATHS.includes(k)) most('bend', -sharp, sharp)
  // a gate needs a piece of fence on its two sides
  const need = v.gate === 'big' ? 4.2 : 2.6
  if (v.gate !== 'none' && (v.long as number) < need) v.gate = v.gate === 'big' && (v.long as number) >= 2.6 ? 'small' : 'none'
  if (['rope', 'hedge'].includes(k) && v.gate === 'big') v.gate = 'small'
  if (['stones', 'paved', 'gravel', 'steps', 'arch', 'walk', 'bridge'].includes(k) && v.plants === 'climb') v.plants = 'flowers'
  if (v.palette !== 'own') {
    const p = SETS.find((q) => q.id === v.palette) ?? SETS[0]
    for (const [q, key] of COLOURS) v[key] = p[q]
  }
  return v
}

// ───────────────────────────── the line and what is carried along it ─────────────────────────────

type Look = Record<'paint' | 'stone' | 'wall' | 'top' | 'metal' | 'flower', V3>
class Line {
  put: Record<Part, Shape> = { wood: new Shape(), stone: new Shape(), wall: new Shape(), top: new Shape(), metal: new Shape(), leaf: new Shape(), light: new Shape() }
  marks: Mark[] = []
  solids: { at: V3; half: V3 }[] = []
  /** half the angle of its arc, its radius (0: straight) */
  half = 0
  r = 0
  length: number
  /** how much of its leaves there are: less on one over its ceiling */
  leafy = 1
  constructor(
    public chord: number,
    bend: number,
    public look: Look,
    public d: Dice,
    public age: number,
  ) {
    this.half = bend * 0.95
    if (Math.abs(this.half) < 0.02) this.half = 0
    this.r = this.half ? chord / 2 / Math.sin(this.half) : 0
    this.length = this.half ? this.r * this.half * 2 : chord
  }
  /** The place `s` along it and `d` to its front: on the ground, or `y` up. */
  p(s: number, d = 0, y = 0): V3 {
    if (!this.half) return [s - this.chord / 2, y, d]
    const a = (s / this.length) * 2 * this.half - this.half
    // (the arc's middle and its ends as far from the axis)
    const mid = this.r * (1 + Math.cos(this.half)) * 0.5
    return [Math.sin(a) * (this.r + d), y, Math.cos(a) * (this.r + d) - mid]
  }
  /** Which way its front looks there. */
  n(s: number): V3 {
    const a = this.half ? (s / this.length) * 2 * this.half - this.half : 0
    return [Math.sin(a), 0, Math.cos(a)]
  }
  /** The straight frame between two places on it (u from the first to the second), and how long. */
  span(a: number, b: number, d = 0): { f: Frame; l: number } {
    const [p, q] = [this.p(a, d), this.p(b, d)]
    const l = Math.hypot(q[0] - p[0], q[2] - p[2])
    const u: V3 = [(q[0] - p[0]) / l, 0, (q[2] - p[2]) / l]
    return { f: { o: p, u, n: [-u[2], 0, u[0]] }, l }
  }
  /** The frame at one place, u along it. */
  frame(s: number, d = 0): Frame {
    const n = this.n(s)
    return { o: this.p(s, d), u: [n[2], 0, -n[0]], n }
  }
  /** Places from a to b, no further apart than `step` (straight: only the ends, unless `all`). */
  stops(a: number, b: number, step: number, all = false): number[] {
    const n = Math.max(1, all || this.half ? Math.ceil((b - a) / step - 1e-6) : 1)
    return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n)
  }
  /** An outline [front, up] (counter-clockwise seen from its end, the front at the right) carried along the stops, closed
   *  at both ends. */
  sweep(s: Shape, stops: number[], outline: (s: number, k: number) => P2[], c: V3 | ((k: number, j: number) => V3), surf = 0, ground = false) {
    const col = typeof c === 'function' ? c : () => c
    const rings = stops.map((q, i) => outline(q, i).map(([d, y]) => this.p(q, d, y)))
    const n = rings[0].length
    for (let i = 0; i + 1 < rings.length; i++)
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n
        if (ground && rings[i][k][1] < 1e-6 && rings[i][j][1] < 1e-6 && rings[i + 1][j][1] < 1e-6) continue
        face(s, [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]].reverse(), [col(i, k), col(i, j), col(i + 1, j), col(i + 1, k)].reverse(), surf) // prettier-ignore
      }
    face(s, rings[0], rings[0].map((_, k) => dark(col(0, k), 0.9)), surf) // prettier-ignore
    face(s, [...rings[rings.length - 1]].reverse(), rings[0].map((_, k) => dark(col(rings.length - 1, k), 0.9)), surf) // prettier-ignore
  }
  /** A box of an outline, from −t to t and y0 to y1. */
  box(s: Shape, stops: number[], t: number, y0: number, y1: number, c: V3, surf = 0) {
    this.sweep(s, stops, () => [[-t, y0], [t, y0], [t, y1], [-t, y1]], (_, j) => (j < 2 && y0 < 0.01 ? dark(c, 0.82) : c), surf, true) // prettier-ignore
  }
}
const num = (v: Values, k: string) => v[k] as number
const txt = (v: Values, k: string) => v[k] as string
const yes = (v: Values, k: string) => v[k] as boolean
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** A square block with crisp corners, turned as the line is there. */
function pier(s: Shape, x: number, z: number, turn: number, r: number, y0: number, y1: number, c: V3, surf: number) {
  const a = (turn * Math.PI) / 2
  const [u, n] = [[Math.cos(a) * r, -Math.sin(a) * r], [Math.sin(a) * r, Math.cos(a) * r]] // prettier-ignore
  const ring = (y: number) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]): V3 => [x + u[0] * i + n[0] * j, y, z + u[1] * i + n[1] * j]) // prettier-ignore
  const [lo, hi] = [ring(y0), ring(y1)]
  const foot = dark(c, y0 ? 0.92 : 0.8)
  for (let k = 0; k < 4; k++) face(s, [lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]], [foot, foot, c, c], surf)
  face(s, hi, dark(c, 1.04), surf)
  if (y0) face(s, [...lo].reverse(), dark(c, 0.6), surf)
}
/** What stands on a post's head. */
function cap(l: Line, s: Shape, p: V3, r: number, kind: string, c: V3, turn = 0) {
  if (kind === 'none') return
  const [x, y, z] = p
  const sq = (rr: number) => rr * Math.SQRT2
  pier(s, x, z, turn, r + 0.03, y - 0.01, y + 0.045, dark(c, 1.05), 0.3)
  if (kind === 'ball') {
    const b = r * 0.95
    turned(s, x, z, [[b * 0.5, y + 0.04], [b * 0.45, y + 0.06], [b, y + 0.06 + b * 0.65], [b * 0.92, y + 0.06 + b * 1.25], [b * 0.5, y + 0.06 + b * 1.75], [0, y + 0.06 + b * 1.9]], 8, c, { foot: true }) // prettier-ignore
  }
  if (kind === 'peak')
    turned(
      s,
      x,
      z,
      [
        [sq(r + 0.01), y + 0.04],
        [0, y + 0.05 + r * 1.3],
      ],
      4,
      c,
      { spin: 0.5 + turn, foot: true },
    )
  void l
}
/** A lantern on a post's head. */
function lantern(l: Line, p: V3, big = 1) {
  const [x, y, z] = p
  const c = l.look.metal
  const m = l.put.metal
  turned(m, x, z, [[0.03, y - 0.02], [0.03, y + 0.08 * big], [0.085 * big, y + 0.1 * big], [0.085 * big, y + 0.125 * big]], 6, c, { foot: true, top: true }) // prettier-ignore
  turned(
    l.put.light,
    x,
    z,
    [
      [0.06 * big, y + 0.12 * big],
      [0.085 * big, y + 0.34 * big],
    ],
    6,
    [0.95, 0.62, 0.26],
    { foot: true, top: true },
  )
  turned(m, x, z, [[0.12 * big, y + 0.33 * big], [0.04 * big, y + 0.43 * big], [0.025 * big, y + 0.45 * big], [0, y + 0.51 * big]], 6, c, { foot: true }) // prettier-ignore
  l.marks.push({ kind: 'light', at: [x, y + 0.23 * big, z] })
}
/** The angle a square thing turns by to stand along the line there, as a share of a quarter turn. */
const square = (l: Line, s: number) => {
  const n = l.n(s)
  return (Math.atan2(n[0], n[2]) / (Math.PI * 2)) * 4
}
/** A square post, its corners along the line, leaning as old ones do. Returns its head. */
function post(l: Line, s: number, r: number, y: number, c: V3, surf: number, part: Part = 'wood', d = 0): V3 {
  const lean = l.age * 0.035
  const f = l.frame(s, d)
  const [a, b] = [l.d.in(-lean, lean) * y, l.d.in(-lean, lean) * y]
  const o: V3 = [f.o[0], -0.01, f.o[2]]
  const q: V3 = [o[0] + a, y, o[2] + b]
  const k = (m: V3, u: number, n: number): V3 => [m[0] + f.u[0] * u + f.n[0] * n, m[1], m[2] + f.u[2] * u + f.n[2] * n]
  const ring = (m: V3) => [k(m, -r, r), k(m, r, r), k(m, r, -r), k(m, -r, -r)]
  const [lo, hi] = [ring(o), ring(q)]
  const sh = l.put[part]
  for (let i = 0; i < 4; i++) face(sh, [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]], [dark(c, 0.7), dark(c, 0.7), c, c], surf)
  face(sh, hi, dark(c, 1.05), surf)
  return q
}

type Bay = { a: number; b: number }
/** The stretches of it on both sides of its gate, and where the gate is. */
function runs(l: Line, v: Values, post: number): { runs: Bay[]; gate: Bay | null } {
  const g = txt(v, 'gate')
  if (g === 'none' || !upright(v)) return { runs: [{ a: 0, b: l.length }], gate: null }
  const w = g === 'big' ? 2.4 : 1.05
  const room = Math.max(0, l.length / 2 - w / 2 - 0.7)
  const m = l.length / 2 + num(v, 'gateAt') * room
  const gate = { a: m - w / 2, b: m + w / 2 }
  return {
    runs: [
      { a: 0, b: gate.a - post },
      { a: gate.b + post, b: l.length },
    ],
    gate,
  }
}
/** Where the posts of a stretch stand, evenly. */
const posts = (q: Bay, gap: number): number[] => {
  const n = Math.max(1, Math.round((q.b - q.a) / gap))
  return Array.from({ length: n + 1 }, (_, k) => q.a + ((q.b - q.a) * k) / n)
}

// ───────────────────────────── fences ─────────────────────────────

/** One upright board with its head, standing on y0. */
function board(s: Shape, f: Frame, u: number, w: number, y0: number, y1: number, d0: number, d1: number, head: string, c: V3, surf: number, lean = 0) {
  const p = (x: number, y: number): P2 => [u + x + lean * (y - y0), y]
  const h = Math.min(w, (y1 - y0) * 0.2)
  const pts: P2[] = head === 'point' ? [p(-w, y0), p(w, y0), p(w, y1 - h * 1.3), p(0, y1), p(-w, y1 - h * 1.3)] : head === 'round' ? [p(-w, y0), p(w, y0), p(w, y1 - h), p(w * 0.6, y1 - h * 0.2), p(0, y1), p(-w * 0.6, y1 - h * 0.2), p(-w, y1 - h)] : [p(-w, y0), p(w, y0), p(w, y1), p(-w, y1)] // prettier-ignore
  plate(s, f, pts, d0, d1, c, '', surf)
}
function fence(l: Line, v: Values, g: ReturnType<typeof runs>) {
  const { look, d, put } = l
  const kind = txt(v, 'kind') as Kind
  const high = num(v, 'high')
  const tight = num(v, 'tight')
  const c = look.paint
  const wood = put.wood
  // (paint hides the grain, bare wood shows it)
  const grain = c[0] > c[2] * 1.7 && c[0] < 0.5 ? 1 : 0.25
  const tint = (n: number): V3 => dark(c, 1 + n * d.in(-1, 1) * (0.06 + l.age * 0.12))
  const wave = num(v, 'wave')
  for (const run of g.runs) {
    if (run.b - run.a < 0.25) continue
    const at_ = posts(run, num(v, 'gap'))
    for (let i = 0; i < at_.length; i++) {
      const s = at_[i]
      // (the gate stands between posts of its own)
      if (g.gate && Math.abs(s - (g.gate.a + g.gate.b) / 2) < (g.gate.b - g.gate.a) / 2 + 0.3) continue
      const t = square(l, s)
      if (kind === 'picket' || kind === 'ranch') {
        const r = kind === 'ranch' ? 0.065 : 0.055
        const top = post(l, s, r, high + (kind === 'picket' ? 0.08 + Math.max(0, wave) * 0.1 : 0.06), c, grain)
        const hangs = yes(v, 'lamps') && i % 2 === 0
        cap(l, wood, top, r, hangs ? 'flat' : txt(v, 'cap'), c, t)
        if (hangs) lantern(l, [top[0], top[1] + 0.04, top[2]])
      } else if (kind === 'rails' || kind === 'rope') {
        const r = kind === 'rope' ? 0.07 : 0.085
        const o = l.p(s, 0, -0.01)
        const y = high * d.in(1, 1 + 0.12 * l.age)
        const top: V3 = [o[0] + d.in(-0.05, 0.05) * l.age, y + 0.08, o[2] + d.in(-0.05, 0.05) * l.age]
        logBetween(wood, o, top, r, tint(1), mix(c, WHITE, 0.15), 7, '', d(), grain)
        if (kind === 'rope') for (const q of [0.98, 0.6]) turned(put.top, ...([lerp(o, top, q)[0], lerp(o, top, q)[2]] as [number, number]), [[r + 0.018, lerp(o, top, q)[1] - 0.06], [r + 0.03, lerp(o, top, q)[1] - 0.03], [r + 0.018, lerp(o, top, q)[1]]], 7, ROPE, { foot: true, top: true }) // prettier-ignore
      } else if (kind === 'iron') {
        const o = l.p(s)
        const top = high + 0.1
        stick(put.metal, [o[0], -0.01, o[2]], [o[0], top, o[2]], 0.035, look.metal)
        const hangs = yes(v, 'lamps') && i % 2 === 0
        cap(l, put.metal, [o[0], top, o[2]], 0.04, hangs ? 'flat' : txt(v, 'cap'), look.metal, t)
        if (hangs) lantern(l, [o[0], top + 0.04, o[2]], 1.1)
      }
    }
    for (let i = 0; i + 1 < at_.length; i++) bay(at_[i], at_[i + 1], i)
  }
  function bay(a: number, b: number, i: number) {
    const { f, l: w } = l.span(a, b)
    // (its top may dip or rise between the posts)
    const swell = (u: number) => (1 - (2 * (u / w) - 1) ** 2) * wave * Math.min(0.22, high * 0.2)
    if (kind === 'picket') {
      for (const y of [high * 0.24, high * 0.74]) bar(wood, f, 0, w, y - 0.035, y + 0.035, -0.05, -0.005, dark(c, 0.9), '', grain)
      const pw = 0.045
      const n = Math.max(2, Math.round(w / (0.21 - tight * 0.08)))
      for (let k = 0; k < n; k++) {
        const u = (w * (k + 0.5)) / n
        if (l.age > 0.55 && d.yes((l.age - 0.55) * 0.25)) continue
        const low = 0.05 + d() * 0.03 * l.age
        board(wood, f, u, pw, low, high + swell(u) + d.in(-0.02, 0.02) * l.age, -0.012, 0.014, txt(v, 'head'), tint(0.7), grain, d.in(-0.05, 0.05) * l.age * (d.yes(0.2) ? 2 : 0.6))
      }
    } else if (kind === 'ranch') {
      const n = Math.max(2, Math.round(2 + tight * 2))
      const rows = yes(v, 'cross') ? [0.16, 0.94] : Array.from({ length: n }, (_, k) => 0.24 + (0.7 * k) / (n - 1))
      for (const y of rows) {
        const sag = d.in(-0.03, 0.03) * l.age
        plate(wood, f, [[0, high * y - 0.065], [w, high * y - 0.065 + sag], [w, high * y + 0.065 + sag], [0, high * y + 0.065]], 0.02, 0.055 + (i % 2) * 0.004, tint(1), '', grain) // prettier-ignore
      }
      if (yes(v, 'cross'))
        for (const m of [0, 1]) {
          const [p, q] = m ? [high * 0.88, high * 0.22] : [high * 0.22, high * 0.88]
          plate(wood, f, [[0.02, p - 0.055], [w - 0.02, q - 0.055], [w - 0.02, q + 0.055], [0.02, p + 0.055]], m ? -0.01 : -0.035, m ? 0.018 : -0.008, tint(1), '', grain) // prettier-ignore
        }
    } else if (kind === 'rails') {
      const n = Math.round(2 + tight * 1.4)
      for (let k = 0; k < n; k++) {
        const y = high * (0.3 + (0.6 * k) / Math.max(1, n - 1))
        const [y0, y1] = [y + d.in(-0.05, 0.05) * (0.3 + l.age), y + d.in(-0.05, 0.05) * (0.3 + l.age)]
        logBetween(wood, at(f, -0.13, y0, 0.012 * (k % 2 ? 1 : -1)), at(f, w + 0.13, y1, 0.012 * (k % 2 ? -1 : 1)), 0.055, tint(1), mix(c, WHITE, 0.2), 6, '', d(), grain)
      }
    } else if (kind === 'wattle') {
      // stakes, and withies woven in front of one and behind the next
      // (thicker withies, further stakes on a big one)
      const big = Math.sqrt(Math.max(1, (l.length * high) / 8.6))
      const n = Math.max(2, Math.round(w / (0.42 * big)))
      const rows = Math.max(4, Math.round(high / (0.105 * big)))
      const step = w / n
      for (let k = 0; k <= n; k++) if (k < n || i === -1 || b > l.length - 1e-6 || !g.runs.some((r) => b < r.b - 1e-6 && b > r.a)) logBetween(wood, at(f, k * step, -0.01, 0), at(f, k * step + d.in(-0.02, 0.02), high + d.in(0.05, 0.14), 0), 0.032, dark(c, 0.75), dark(c, 1.3), 5, '', d(), 1) // prettier-ignore
      for (let r = 0; r < rows; r++) {
        const t = (high / rows) * 0.52
        const y = t + 0.015 + ((high - t - 0.05) * r) / (rows - 1)
        const cc = tint(1.4)
        const pts = Array.from({ length: n * 2 + 1 }, (_, k): V3 => at(f, Math.min(w - 0.001, Math.max(0.001, (k * step) / 2)), y + d.in(-0.008, 0.008), k % 2 ? 0 : ((k / 2 + r + i * n) % 2 ? 1 : -1) * 0.038)) // prettier-ignore
        ribbon(wood, pts, t, 0.016, cc)
      }
    } else if (kind === 'palisade') {
      const n = Math.max(2, Math.round(w / 0.19))
      for (let k = 0; k < n; k++) {
        const u = (w * (k + 0.5)) / n
        const r = (w / n) * d.in(0.5, 0.57)
        const y = high + swell(u) + d.in(-0.07, 0.07) * (0.4 + l.age)
        const p = at(f, u, 0, d.in(-0.02, 0.02))
        const e = txt(v, 'head')
        const cc = tint(1.3)
        const tip: P2[] = e === 'point' ? [[r, y - 0.2], [0, y]] : e === 'round' ? [[r, y - 0.08], [r * 0.7, y - 0.01], [0, y + 0.01]] : [[r, y - 0.01], [0, y]] // prettier-ignore
        turned(wood, p[0], p[2], [[r * 1.03, -0.01], ...tip], 7, (q) => (q === 0 ? dark(cc, 0.7) : q === tip.length ? mix(cc, WHITE, 0.25) : cc), { spin: d(), surf: 1 }) // prettier-ignore
      }
      for (const y of [high * 0.28, high * 0.72]) logBetween(wood, at(f, -0.06, y, -0.12), at(f, w + 0.06, y, -0.12), 0.05, dark(c, 0.8), mix(c, WHITE, 0.2), 6, '', 0, 1)
    } else if (kind === 'rope') {
      for (const y of [high * 0.98, high * 0.6]) {
        const drop = 0.1 + 0.05 * w
        const pts = Array.from({ length: 7 }, (_, k): V3 => at(f, (w * k) / 6, y - 0.02 - drop * (1 - (k / 3 - 1) ** 2), 0))
        tube(put.top, pts, 0.024, ROPE, 5, 0.4)
      }
    } else if (kind === 'iron') {
      const m = put.metal
      for (const y of [0.16, high * 0.8]) bar(m, f, 0, w, y - 0.018, y + 0.018, -0.016, 0.016, look.metal)
      // (further apart on a very long one)
      const n = Math.max(3, Math.round(w / ((0.2 - tight * 0.08) * Math.max(1, l.length / 7.5))))
      for (let k = 1; k < n; k++) {
        const u = (w * k) / n
        const y = high + swell(u)
        const p = at(f, u, 0, 0)
        turned(
          m,
          p[0],
          p[2],
          [
            [0.014, 0.1],
            [0.014, y - 0.1],
          ],
          4,
          look.metal,
          { foot: true },
        )
        const e = txt(v, 'head')
        const tip: P2[] = e === 'point' ? [[0.014, y - 0.1], [0.036, y - 0.07], [0, y + 0.03]] : e === 'round' ? [[0.014, y - 0.1], [0.032, y - 0.07], [0.032, y - 0.04], [0, y - 0.015]] : [[0.014, y - 0.1], [0, y - 0.098]] // prettier-ignore
        turned(m, p[0], p[2], tip, 4, dark(look.metal, 1.25))
      }
      // rings under the upper rail
      if (tight < 0.75 && high > 0.85) {
        bar(m, f, 0, w, high * 0.8 - 0.17, high * 0.8 - 0.14, -0.014, 0.014, look.metal)
        for (let k = 0; k < n; k += 1) hoop(m, f, (w * (k + 0.5)) / n, high * 0.8 - 0.079, Math.min(0.062, (w / n) * 0.46), look.metal)
      }
    }
  }
}
const ROPE: V3 = [0.5, 0.36, 0.2]
/** A flat ring standing in the line. */
function hoop(s: Shape, f: Frame, u: number, v: number, r: number, c: V3) {
  const n = 7
  const p = (q: number, k: number): P2 => [u + Math.cos((k / n) * Math.PI * 2) * q, v + Math.sin((k / n) * Math.PI * 2) * q]
  for (let k = 0; k < n; k++) {
    const [a, b, i, j] = [p(r, k), p(r, k + 1), p(r - 0.018, k), p(r - 0.018, k + 1)]
    face(s, [at(f, ...a, 0.009), at(f, ...b, 0.009), at(f, ...j, 0.009), at(f, ...i, 0.009)], c)
    face(s, [at(f, ...i, -0.009), at(f, ...j, -0.009), at(f, ...b, -0.009), at(f, ...a, -0.009)], c)
    face(s, [at(f, ...a, -0.009), at(f, ...b, -0.009), at(f, ...b, 0.009), at(f, ...a, 0.009)], c)
    face(s, [at(f, ...i, 0.009), at(f, ...j, 0.009), at(f, ...j, -0.009), at(f, ...i, -0.009)], c)
  }
}
/** A flat band through points: `t` half its height, `r` half its thickness. */
function ribbon(s: Shape, pts: V3[], t: number, r: number, c: V3) {
  const n = pts.length
  const rings = pts.map((p, k) => {
    const [a, b] = [pts[Math.max(0, k - 1)], pts[Math.min(n - 1, k + 1)]]
    const w = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    const m: V3 = [-(b[2] - a[2]) / w, 0, (b[0] - a[0]) / w]
    return [[-1, -r], [-1, r], [1, r], [1, -r]].map(([y, q]): V3 => [p[0] + m[0] * q, p[1] + y * t, p[2] + m[2] * q]) // prettier-ignore
  })
  for (let k = 0; k + 1 < n; k++)
    for (let j = 0; j < 4; j++) {
      const q = (j + 1) % 4
      const shade = j === 0 ? 0.6 : j === 2 ? 1.12 : 1
      face(s, [rings[k][j], rings[k + 1][j], rings[k + 1][q], rings[k][q]], dark(c, shade), 0.6)
    }
  face(s, rings[0], c, 0.6)
  face(s, [...rings[n - 1]].reverse(), c, 0.6)
}

/** A rope or a stem through points: one round skin, closed at both ends. */
function tube(s: Shape, pts: V3[], r: number | ((k: number) => number), c: V3, n = 5, surf = 0) {
  const last = pts.length - 1
  const ids = pts.map((p, k) => {
    const [a, b] = [pts[Math.max(0, k - 1)], pts[Math.min(last, k + 1)]]
    const w: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l = Math.hypot(...w) || 1
    const f: V3 = [w[0] / l, w[1] / l, w[2] / l]
    // (a side that turns with it slowly: from up, or from the front when it climbs)
    const up: V3 = Math.abs(f[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]
    const x0: V3 = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]]
    const m = Math.hypot(...x0) || 1
    const x: V3 = [x0[0] / m, x0[1] / m, x0[2] / m]
    const y: V3 = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]]
    const rr = typeof r === 'number' ? r : r(k)
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2
      const q = [0, 1, 2].map((j) => p[j] + (x[j] * Math.cos(a) + y[j] * Math.sin(a)) * rr) as V3
      const id = s.vertex(...q, c, 0)
      s.s[id] = surf
      return id
    })
  })
  for (let k = 0; k < last; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      s.tri(ids[k][i], ids[k][j], ids[k + 1][j])
      s.tri(ids[k][i], ids[k + 1][j], ids[k + 1][i])
    }
  for (let i = 1; i + 1 < n; i++) {
    s.tri(ids[0][0], ids[0][i + 1], ids[0][i])
    s.tri(ids[last][0], ids[last][i], ids[last][i + 1])
  }
}

// ───────────────────────────── walls ─────────────────────────────

function wall(l: Line, v: Values, g: ReturnType<typeof runs>) {
  const { look, d, put } = l
  const kind = txt(v, 'kind') as Kind
  const high = num(v, 'high')
  for (const run of g.runs) {
    if (run.b - run.a < 0.25) continue
    if (kind === 'dry') dryStones(l, run, high)
    else if (kind === 'hedge') hedge(l, run, high)
    else {
      const brick = kind === 'brick'
      const t = brick ? 0.11 : 0.14
      const stops = l.stops(run.a, run.b, 0.7)
      l.box(put.stone, stops, t + 0.05, 0, brick ? 0.12 : 0.2, look.stone, 0.8)
      l.box(put.wall, stops, t, 0, high, look.wall, 1)
      if (brick)
        l.sweep(put.stone, stops, () => [[-t - 0.05, high - 0.01], [t + 0.05, high - 0.01], [t + 0.05, high + 0.045], [0, high + 0.075], [-t - 0.05, high + 0.045]], look.stone, 0.4) // prettier-ignore
      else tiles(l, stops, t, high)
      const at_ = posts(run, num(v, 'gap') * 1.35)
      const r = t + 0.07
      at_.forEach((s, i) => {
        if (g.gate && Math.abs(s - (g.gate.a + g.gate.b) / 2) < (g.gate.b - g.gate.a) / 2 + 0.5) return
        // (its end posts stand inside the line's ends)
        const q = Math.min(run.b - r, Math.max(run.a + r, s))
        const [x, , z] = l.p(q)
        const turn = square(l, q)
        const y = high + 0.14
        const hangs = yes(v, 'lamps') && i % 2 === 0
        pier(put.wall, x, z, turn, r, 0, y, look.wall, 1)
        pier(put.stone, x, z, turn, r + 0.045, 0, brick ? 0.14 : 0.22, look.stone, 0.8)
        cap(l, put.stone, [x, y, z], r, hangs || txt(v, 'cap') === 'none' ? 'flat' : txt(v, 'cap'), look.stone, turn)
        if (hangs) lantern(l, [x, y + 0.04, z], 1.35)
      })
    }
  }
  void d
}
/** A small roof of tiles on a wall. */
function tiles(l: Line, stops: number[], t: number, y: number) {
  const { put, look } = l
  const w = t + 0.13
  const h = 0.15
  const q = coverLook('tile', look.top, 0.5)
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b] = [stops[i], stops[i + 1]]
    const P = (s: number, e: number, v: number) => l.p(s, e, v)
    const faces = [
      [P(a, w, y - 0.03), P(b, w, y - 0.03), P(b, 0, y + h), P(a, 0, y + h)],
      [P(b, -w, y - 0.03), P(a, -w, y - 0.03), P(a, 0, y + h), P(b, 0, y + h)],
    ]
    slab(put.top, faces, 0.045, dark(look.top, 0.6), dark(look.top, 0.75), dark(look.top, 0.55))
    for (const f of faces) coverFace(put.top, f, 0.045, { ...q, wave: 0.045, deep: 0.02 }, l.d.of(`tiles ${i}`), () => false)
    ridgeCap(put.top, P(a, 0, y + h), P(b, 0, y + h), 0.055, { ...q, kind: 'metal', color: dark(look.top, 0.8) })
  }
}
/** Stones laid by hand with nothing between them: courses of them, each a rough block through the wall, big ones low, and
 *  a row on edge along its top. */
function dryStones(l: Line, run: Bay, high: number) {
  const { put, look, d } = l
  const s = put.stone
  const L = run.b - run.a
  const rows = Math.max(2, Math.round(high / 0.21))
  const top = high * 0.86
  const thick = (y: number) => 0.24 - (y / high) * 0.07
  // the dark between the stones
  l.sweep(s, l.stops(run.a + 0.06, run.b - 0.06, 0.7), () => [[-thick(0) + 0.05, 0], [thick(0) - 0.05, 0], [thick(top) - 0.05, top - 0.02], [-thick(top) + 0.05, top - 0.02]], dark(look.stone, 0.32), 0, true) // prettier-ignore
  const tint = (): V3 => dark(mix(look.stone, d.pick([[0.5, 0.42, 0.3], [0.32, 0.33, 0.33], [0.55, 0.5, 0.42]] as V3[]), d.in(0, 0.45)), d.in(0.78, 1.18)) // prettier-ignore
  const block = (a: number, b: number, y0: number, y1: number, t: number, tilt = 0) => {
    const j = () => d.in(-0.018, 0.018)
    const c = tint()
    const ring = (y: number, k: number): V3[] => [[a, t], [b, t], [b, -t], [a, -t]].map(([q, e]) => l.p(q + j() * 0.7 + tilt * k, e * d.in(0.93, 1.07), y + (k ? j() : 0))) // prettier-ignore
    const [lo, hi] = [ring(y0, 0), ring(y1, 1)]
    for (let i = 0; i < 4; i++) face(s, [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]], [dark(c, 0.78), dark(c, 0.78), c, c], 0.7)
    face(s, hi, dark(c, 1.08), 0.7)
    face(s, [...lo].reverse(), dark(c, 0.6), 0.7)
  }
  const h = top / rows
  // (few enough on a long, high wall)
  const wide = Math.max(1, Math.sqrt((L * rows) / 70))
  for (let r = 0; r < rows; r++) {
    let a = run.a
    while (a < run.b - 0.02) {
      let w = d.in(0.22, 0.5) * wide * (1.2 - (0.4 * r) / rows)
      if (run.b - a - w < 0.16) w = run.b - a
      const b = a + w
      const y0 = r * h
      block(a + (a > run.a ? 0.008 : 0), b - 0.008, y0 + (r ? 0.004 : 0), y0 + h - 0.004, thick(y0 + h / 2))
      a = b
    }
  }
  // its top: broad flat stones laid level, here and there one that sits higher or has gone
  let a = run.a
  const [level, over] = [top - 0.02, thick(top) + 0.035]
  while (a < run.b - 0.02) {
    let w = d.in(0.3, 0.62) * Math.max(1, wide * 0.8)
    if (run.b - a - w < 0.2) w = run.b - a
    const end = a < run.a + 0.01 || a + w > run.b - 0.01
    const odd = !end && d.yes(0.06 + l.age * 0.2)
    if (!(odd && d.yes(0.35))) block(a + (a > run.a ? 0.006 : 0), a + w - 0.006, level, high * 0.985 + (odd ? d.in(0.02, 0.06) : d.in(-0.008, 0.008)), over)
    a += w
  }
}
/** A hedge: a rounded body swelling and sinking like leaves do, light on its swells and deep between them, and single
 *  leaves all over it that break its edge. */
function hedge(l: Line, run: Bay, high: number) {
  const { put, d } = l
  const L = run.b - run.a
  const t = 0.27 + high * 0.08
  const seed = d() * 50
  const step = Math.max(mode.far ? 0.45 : 0.2, L / 40)
  const n = Math.max(6, Math.round(L / step))
  // half its outline seen from its end: from the ground up and over to the middle of its top
  const half: P2[] = mode.far ? [[0.8, 0], [1.03, 0.4], [0.9, 0.82]] : [[0.8, 0], [0.98, 0.16], [1.03, 0.4], [1, 0.64], [0.88, 0.85], [0.55, 0.975]] // prettier-ignore
  const outline: P2[] = [...half, [0, 1], ...[...half].reverse().map(([e, y]): P2 => [-e, y])]
  const s = new Shape()
  const [sun, hue, of]: number[][] = [[], [], []]
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    // (its ends round off)
    const far = Math.min(i, n - i) * (L / n)
    const end = far < 0.34 ? Math.sqrt(Math.max(0, 1 - (1 - far / 0.34) ** 2)) : 1
    const at = run.a + (L * i) / n
    return outline.map(([e, y]) => {
      const [x, h, z] = l.p(at, e * t * (0.45 + 0.55 * end), y * high * (0.8 + 0.2 * end))
      const lump = noise3(x * 2.6, h * 2.9, z * 2.6, seed) - 0.5
      const small = noise3(x * 6.5, h * 6.5, z * 6.5, seed + 3) - 0.5
      const out = y ? 0.17 * lump + 0.1 * small : 0
      const m = l.n(at)
      const k = Math.max(-1, Math.min(1, e * 1.4))
      const v = s.vertex(x + m[0] * k * out, Math.max(0, h + (y > 0.6 ? out * (y - 0.2) : 0)), z + m[2] * k * out, WHITE, 0)
      sun.push(Math.max(0, Math.min(1, 0.12 + 0.3 * y + (y > 0.8 ? 0.16 : 0) + 0.75 * lump + 0.5 * small)))
      hue.push(noise3(x * 0.9, h, z * 0.9, seed + 7))
      of.push(0)
      return v
    })
  })
  for (let i = 0; i < n; i++)
    for (let k = 0; k + 1 < outline.length; k++) {
      const [a, b, c, e] = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]]
      if ((i + k) % 2) {
        s.tri(a, b, c)
        s.tri(a, c, e)
      } else {
        s.tri(a, b, e)
        s.tri(b, c, e)
      }
    }
  for (const [row, flip] of [[rows[0], 0], [rows[n], 1]] as [number[], number][]) for (let k = 1; k + 1 < row.length; k++) s.tri(row[0], row[k + flip], row[k + 1 - flip]) // prettier-ignore
  const green = mix(LEAF_DARK, LEAF_LIGHT, 0.45)
  const [one, two] = [shades(green, 0.45), shades(mix(green, [0.32, 0.42, 0.07], 0.4), 0.55)]
  const skin: Skin = { shape: s, sun, hue, of }
  paintSkin(skin, one, two, 0.4)
  // (from far off fewer and larger leaves)
  const many = Math.round(Math.min(1150, L * (high * 2 + 0.6) * 75) * l.leafy)
  put.leaf.add(s, fringe(skin, mode.far ? many / 6 : many, { kind: 'oval', size: mode.far ? 0.27 : 0.125, hang: 0.25, lift: 0.4 }, one, two, 0.4, d.of('fringe')))
  put.leaf.warp((x, y, z) => [x, Math.max(y, 0), z])
}

// ───────────────────────────── gates ─────────────────────────────

function gate(l: Line, v: Values, q: Bay) {
  const { look, put } = l
  const kind = txt(v, 'kind') as Kind
  const high = num(v, 'high')
  const mid = (q.a + q.b) / 2
  const walls = WALLS.includes(kind)
  const iron = kind === 'iron' || kind === 'brick'
  const [r, y] = walls ? [0.2, high + 0.2] : iron ? [0.055, high + 0.25] : [0.075, high + 0.22]
  const s = kind === 'dry' || kind === 'hedge' ? put.stone : walls ? put.wall : iron ? put.metal : put.wood
  const c = kind === 'dry' || kind === 'hedge' ? look.stone : walls ? look.wall : iron ? look.metal : look.paint
  for (const m of [q.a - r, q.b + r]) {
    const [x, , z] = l.p(m)
    const turn = square(l, m)
    pier(s, x, z, turn, r, 0, y, c, walls ? 1 : 0.3)
    const top = walls ? put.stone : s
    cap(l, top, [x, y, z], r, yes(v, 'lamps') ? 'flat' : txt(v, 'cap') === 'none' ? 'flat' : txt(v, 'cap') === 'ball' || walls ? 'ball' : 'peak', walls ? look.stone : c, turn)
    if (yes(v, 'lamps')) lantern(l, [x, y + 0.04, z], walls ? 1.4 : 1.1)
  }
  // its leaves, hung on their posts, ajar
  const w = q.b - q.a
  const two = w > 2 && (iron || kind === 'plaster')
  const swing = num(v, 'ajar') * 1.35
  const full = l.span(q.a, q.b)
  for (const side of two ? [0, 1] : [0]) {
    const long = (two ? full.l / 2 : full.l) - 0.05
    const hinge = side ? at(full.f, full.l - 0.02, 0, 0) : at(full.f, 0.02, 0, 0)
    const a = side ? Math.PI - swing : swing
    const [cs, sn] = [Math.cos(a), Math.sin(a)]
    // (it opens to the back)
    const u: V3 = [full.f.u[0] * cs - full.f.n[0] * sn, 0, full.f.u[2] * cs - full.f.n[2] * sn]
    leaf({ o: hinge, u, n: [-u[2], 0, u[0]] }, long)
    // its hinges reach into the post
    const g: Frame = { o: hinge, u, n: [-u[2], 0, u[0]] }
    for (const h of [0.22, 0.76]) stick(put.metal, at(g, 0.05, high * h, 0), at({ ...full.f, o: hinge }, side ? 0.07 : -0.07, high * h, 0), 0.018, look.metal)
  }
  const n = l.n(mid)
  l.marks.push({ kind: 'door', at: l.p(mid, 0.8), turn: Math.atan2(n[0], n[2]), room: [w / 2, 0.4] })
  function leaf(f: Frame, w: number) {
    const paint = look.paint
    if (iron) {
      const m = put.metal
      const top = (u: number) => high + 0.1 * Math.sin((u / w) * Math.PI * (two ? 0.5 : 1))
      for (const u of [0.02, w - 0.02]) bar(m, f, u - 0.02, u + 0.02, 0.06, top(u), -0.02, 0.02, look.metal)
      for (const h of [0.12, high * 0.5, high * 0.82]) bar(m, f, 0, w, h - 0.016, h + 0.016, -0.015, 0.015, look.metal)
      const k = Math.max(3, Math.round(w / 0.13))
      for (let i = 1; i < k; i++) {
        const u = (w * i) / k
        const p = at(f, u, 0, 0)
        turned(m, p[0], p[2], [[0.013, 0.1], [0.013, top(u) - 0.05], [0.032, top(u) - 0.02], [0, top(u) + 0.07]], 4, look.metal, { foot: true }) // prettier-ignore
      }
      return
    }
    const s = put.wood
    if (kind === 'picket' || kind === 'hedge' || kind === 'dry' || kind === 'wattle' || kind === 'rope' || (kind !== 'plaster' && w < 1.6)) {
      for (const h of [0.24, 0.74]) bar(s, f, 0, w, high * h - 0.04, high * h + 0.04, -0.045, -0.005, dark(paint, 0.88), '', 0.3)
      plate(s, f, [[0.05, high * 0.26], [0.16, high * 0.26], [w - 0.05, high * 0.72], [w - 0.16, high * 0.72]], -0.04, -0.008, dark(paint, 0.85), '', 0.3) // prettier-ignore
      const n = Math.max(4, Math.round(w / 0.145))
      for (let k = 0; k < n; k++)
        board(s, f, (w * (k + 0.5)) / n, (w / n) * 0.36, 0.07, high * (0.98 + 0.12 * Math.sin(((k + 0.5) / n) * Math.PI)), -0.01, 0.016, kind === 'picket' ? txt(v, 'head') : 'round', paint, 0.3)
    } else if (kind === 'plaster') {
      // a door of planks
      const n = Math.max(4, Math.round(w / 0.17))
      const top = (u: number) => high * 0.94 + (two ? 0 : 0.1 * Math.sin((u / w) * Math.PI))
      for (let k = 0; k < n; k++) board(s, f, (w * (k + 0.5)) / n, (w / n) * 0.47, 0.05, top((w * (k + 0.5)) / n), -0.02, 0.02, 'flat', dark(paint, k % 2 ? 0.94 : 1.03), 0.5)
      for (const h of [0.18, 0.8]) for (const e of [0.018, -0.036]) bar(s, f, 0.0, w, high * h - 0.05, high * h + 0.05, e, e + 0.018, dark(paint, 0.8), '', 0.3)
      bar(put.metal, f, w - 0.14, w - 0.1, high * 0.5, high * 0.5 + 0.14, 0.01, 0.06, look.metal)
    } else {
      // a field gate: five bars, two ends and a brace
      for (const u of [0.05, w - 0.05]) bar(s, f, u - 0.05, u + 0.05, 0.08, high * (u < 1 ? 1.05 : 0.98), -0.03, 0.03, paint, '', 0.3)
      for (let k = 0; k < 5; k++) {
        const h = high * (0.16 + (0.76 * k) / 4)
        bar(s, f, 0.02, w - 0.02, h - 0.035, h + 0.035, -0.018, 0.018, dark(paint, 1 - (k % 2) * 0.05), '', 0.3)
      }
      plate(s, f, [[0.08, high * 0.14], [0.2, high * 0.14], [w * 0.55, high * 0.93], [w * 0.55 - 0.12, high * 0.93]], 0.012, 0.036, dark(paint, 0.92), '', 0.3) // prettier-ignore
    }
  }
}

// ───────────────────────────── paths ─────────────────────────────

/** A flat stone with a worn edge, its corners given round it. */
function flag(s: Shape, pts: V3[], y0: number, y: number, c: V3, surf = 0.8) {
  const mid = pts.reduce<V3>((a, p) => [a[0] + p[0] / pts.length, 0, a[2] + p[2] / pts.length], [0, 0, 0])
  const inn = pts.map((p): V3 => [p[0] + (mid[0] - p[0]) * 0.1, y, p[2] + (mid[2] - p[2]) * 0.1])
  const out = pts.map((p): V3 => [p[0], y - Math.min(0.02, (y - y0) * 0.5), p[2]])
  const n = pts.length
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    face(s, [out[k], out[j], inn[j], inn[k]], dark(c, 0.9), surf)
    face(s, [[pts[k][0], y0, pts[k][2]], [pts[j][0], y0, pts[j][2]], out[j], out[k]], dark(c, 0.65), surf)
  }
  face(s, inn, c, surf)
  if (y0 > 1e-6) face(s, pts.map((p): V3 => [p[0], y0, p[2]]).reverse(), dark(c, 0.5), 0) // prettier-ignore
}
function path(l: Line, v: Values) {
  const { put, look, d } = l
  const kind = txt(v, 'kind') as Kind
  const w = num(v, 'wide') / 2
  const L = l.length
  const tint = (): V3 => dark(mix(look.stone, d.pick([[0.5, 0.42, 0.3], [0.32, 0.33, 0.33], [0.55, 0.5, 0.42]] as V3[]), d.in(0, 0.35)), d.in(0.85, 1.15)) // prettier-ignore
  if (kind === 'stones') {
    const step = 0.86 - num(v, 'tight') * 0.3
    const n = Math.max(2, Math.round(L / step))
    for (let k = 0; k < n; k++) {
      const s = (L * (k + 0.5)) / n
      const side = (k % 2 ? 1 : -1) * (w - 0.3) * 0.5
      const m = l.p(s, side + d.in(-0.05, 0.05))
      const r = Math.min(0.36, (L / n) * 0.46)
      const q = d.pick([6, 7, 8])
      const a0 = d() * 6
      // (counter-clockwise from above)
      const pts = Array.from({ length: q }, (_, i): V3 => {
        const a = a0 + (i / q) * Math.PI * 2
        const rr = r * d.in(0.86, 1.1)
        return [m[0] + Math.sin(a) * rr * 1.08, 0, m[2] + Math.cos(a) * rr * 0.92]
      })
      flag(put.stone, pts, 0, d.in(0.045, 0.07), tint())
    }
    return
  }
  if (kind === 'walk') {
    boards(l, v, w)
    return
  }
  // the bed, and what holds its sides
  const stops = l.stops(0, L, 0.6)
  const edge = txt(v, 'edge')
  const e = edge === 'none' ? 0 : edge === 'log' ? 0.12 : 0.11
  const bed = kind === 'gravel' ? mix(look.stone, [0.6, 0.5, 0.36], 0.4) : dark(mix(look.stone, [0.2, 0.17, 0.12], 0.55), 0.8)
  const h = kind === 'gravel' ? 0.05 : 0.03
  const inner = w - e
  l.sweep(put.stone, stops, () => [[-inner, 0], [inner, 0], [inner * 0.94, h * 0.7], [0, h + (kind === 'gravel' ? 0.012 : 0)], [-inner * 0.94, h * 0.7]], (_, k) => (k < 2 ? dark(bed, 0.85) : bed), 1, true) // prettier-ignore
  if (edge !== 'none')
    for (const m of [-1, 1]) {
      const c0 = m * (w - e / 2)
      if (edge === 'log') {
        const at_ = l.stops(0, L, l.half ? 0.9 : 2.4, true)
        for (let k = 0; k + 1 < at_.length; k++) {
          const [a, b] = [l.p(at_[k] + 0.01, c0, 0.05), l.p(at_[k + 1] - 0.01, c0, 0.05)]
          logBetween(put.wood, a, b, 0.065, dark(look.paint, d.in(0.85, 1.1)), mix(look.paint, WHITE, 0.25), 6, '', 0, 1)
        }
        continue
      }
      const n = Math.max(2, Math.round(L / (edge === 'brick' ? 0.24 : 0.36)))
      for (let k = 0; k < n; k++) {
        const j = edge === 'brick' ? 0 : 0.02
        const [a, b] = [(L * k) / n + 0.007, (L * (k + 1)) / n - 0.007]
        const pts = [l.p(a, c0 + e / 2 - d() * j), l.p(b, c0 + e / 2 - d() * j), l.p(b, c0 - e / 2 + d() * j), l.p(a, c0 - e / 2 + d() * j)]
        flag(edge === 'brick' ? put.top : put.stone, pts, 0, edge === 'brick' ? 0.075 : d.in(0.07, 0.105), edge === 'brick' ? dark(look.top, d.in(0.8, 1.12)) : tint(), 0.4)
      }
    }
  if (kind === 'gravel') {
    const n = Math.min(210, Math.round(L * inner * 2 * 13))
    for (let k = 0; k < n; k++) {
      const m = l.p(d.in(0.09, L - 0.09), d.in(-0.84, 0.84) * inner)
      const r = d.in(0.025, 0.06)
      const c = dark(mix(tint(), d.pick([WHITE, [0.3, 0.28, 0.27], look.stone] as V3[]), d.in(0, 0.45)), 1.05)
      turned(put.stone, m[0], m[2], [[r, 0], [r * 0.7, h + r * 0.45], [0, h + r * 0.55]], 5, (i) => (i ? c : dark(c, 0.6)), { spin: d() }) // prettier-ignore
    }
    return
  }
  // flagstones: rows of two or three, every joint shared, no line straight
  const rows = Math.max(2, Math.round(L / 0.62))
  const across = Math.max(1, Math.round((inner * 2) / 0.62))
  const r = inner - 0.02
  const cuts = Array.from({ length: rows }, () => {
    const n = Math.max(1, across + d.pick([0, 0, 1, -1]))
    const c = Array.from({ length: n + 1 }, (_, k) => -r + (2 * r * k) / n)
    return c.map((q, k) => (k && k < n ? q + d.in(-0.22, 0.22) * ((2 * r) / n) : q))
  })
  const line = Array.from({ length: rows + 1 }, (_, k) => {
    const off = k && k < rows ? [d.in(-0.09, 0.09), d.in(-0.09, 0.09)] : [0, 0]
    return (e: number) => (L * k) / rows + off[0] * Math.sin(((e / r + 1) / 2) * Math.PI) + off[1] * (e / r) * 0.8
  })
  for (let k = 0; k < rows; k++)
    for (let i = 0; i + 1 < cuts[k].length; i++) {
      const [a, b] = [cuts[k][i] + 0.014, cuts[k][i + 1] - 0.014]
      const g = 0.014
      const pts = [l.p(line[k](b) + g, b), l.p(line[k + 1](b) - g, b), l.p(line[k + 1](a) - g, a), l.p(line[k](a) + g, a)]
      flag(put.stone, pts, 0.01, d.in(0.05, 0.068), tint())
    }
}
/** A walk of planks on short posts, a rope or a rail beside it. */
function boards(l: Line, v: Values, w: number) {
  const { put, look, d } = l
  const s = put.wood
  const c = look.paint
  const L = l.length
  const y = 0.3
  const n = Math.max(3, Math.round(L / 0.21))
  for (let k = 0; k < n; k++) {
    const j = (0.4 + l.age) * 0.05
    const [a, b] = [(L * k) / n + 0.008, (L * (k + 1)) / n - 0.008]
    const [p, q] = [w + d.in(-j, j), -w + d.in(-j, j)]
    const cc = dark(c, d.in(0.84, 1.1))
    const lo = [l.p(a, p), l.p(b, p), l.p(b, q), l.p(a, q)]
    const at_ = (h: number) => lo.map((m): V3 => [m[0], h, m[2]])
    const [u, t] = [at_(y - 0.045), at_(y)]
    for (let i = 0; i < 4; i++) face(s, [u[i], u[(i + 1) % 4], t[(i + 1) % 4], t[i]], dark(cc, 0.75), 0.7)
    face(s, t, cc, 0.7)
    face(s, [...u].reverse(), dark(cc, 0.5), 0.7)
  }
  for (const m of [-0.72, 0.72]) l.sweep(s, l.stops(0.02, L - 0.02, 0.7), () => [[m * w - 0.04, y - 0.16], [m * w + 0.04, y - 0.16], [m * w + 0.04, y - 0.04], [m * w - 0.04, y - 0.04]], dark(c, 0.62), 0.7) // prettier-ignore
  const at_ = posts({ a: 0.12, b: L - 0.12 }, num(v, 'gap'))
  const tall = yes(v, 'rail')
  const heads: V3[][] = [[], []]
  at_.forEach((q, i) =>
    [-1, 1].forEach((m, side) => {
      const o = l.p(q, m * (w + 0.03), -0.01)
      const top: V3 = [o[0] + d.in(-0.02, 0.02) * l.age, tall && (m < 0 || w > 0.55) ? y + 0.82 : y + 0.04, o[2]]
      logBetween(s, o, top, 0.055, dark(c, 0.85), mix(c, WHITE, 0.2), 7, '', d(), 0.8)
      heads[side].push(top)
      if (yes(v, 'lamps') && tall && i % 2 === 0 && m < 0) lantern(l, [top[0], top[1] - 0.01, top[2]], 1.1)
    }),
  )
  if (tall)
    for (const row of heads)
      for (let i = 0; i + 1 < row.length; i++) {
        if (row[i][1] < y + 0.5) continue
        for (const h of [0.08, 0.42]) {
          const pts = Array.from({ length: 6 }, (_, k): V3 => {
            const p = lerp(row[i], row[i + 1], k / 5)
            return [p[0], p[1] - h - 0.11 * (1 - (k / 2.5 - 1) ** 2), p[2]]
          })
          tube(put.top, pts, 0.02, ROPE, 5, 0.4)
        }
      }
}

// ───────────────────────────── steps and bridges ─────────────────────────────

function flight(l: Line, v: Values) {
  const { put, look, d } = l
  const w = num(v, 'wide') / 2
  const [L, rise] = [l.length, num(v, 'rise')]
  const n = Math.max(2, Math.round(rise / 0.165))
  const go = L / n
  const s = put.stone
  const h = rise / n
  const x0 = -L / 2
  for (let k = 0; k < n; k++) {
    const c = dark(look.stone, d.in(0.9, 1.1))
    const [a, b] = [x0 + go * k, x0 + go * (k + 1)]
    // the riser's block, and the tread that stands out over it
    boxAt(s, a + 0.03, k === n - 1 ? b : b + 0.05, 0, h * (k + 1) - 0.045, -w, w, dark(c, 0.55), 'b', 0.8)
    boxAt(s, a, k === n - 1 ? b : b + 0.04, h * (k + 1) - 0.05, h * (k + 1), -w, w, dark(mix(c, WHITE, 0.12), 1.05), '', 0.7)
  }
  // a wall on each side, going up with them, and a post at both of its ends
  const t = 0.12
  for (const m of [-1, 1]) {
    const z = m * (w + t - 0.01)
    const f: Frame = { o: [0, 0, z], u: [1, 0, 0], n: [0, 0, 1] }
    const top = (x: number) => ((x - x0) / L) * rise + 0.3
    plate(put.wall, f, [[x0 + 0.04, 0], [x0 + L - 0.02, 0], [x0 + L - 0.02, top(x0 + L)], [x0 + 0.04, top(x0)]], -t + 0.01, t - 0.01, look.wall, '', 1) // prettier-ignore
    plate(s, f, [[x0 + 0.02, top(x0) - 0.02], [x0 + L - 0.01, top(x0 + L) - 0.02], [x0 + L - 0.01, top(x0 + L) + 0.05], [x0 + 0.02, top(x0) + 0.05]], -t - 0.03, t + 0.03, dark(look.stone, 1.05), '', 0.4) // prettier-ignore
    for (const end of [0, 1]) {
      const x = end ? x0 + L - 0.16 : x0 + 0.16
      const y = top(x) + 0.16
      boxAt(put.wall, x - 0.15, x + 0.15, 0, y, z - 0.15, z + 0.15, look.wall, 'b', 1)
      const lit = yes(v, 'lamps') && end === (m > 0 ? 0 : 1)
      cap(l, s, [x, y, z], 0.15, lit ? 'flat' : txt(v, 'cap'), look.stone)
      if (lit) lantern(l, [x, y + 0.04, z], 1.4)
    }
    if (yes(v, 'rail')) {
      const [a, b] = [x0 + 0.3, x0 + L - 0.3]
      const k = Math.max(1, Math.round((b - a) / 1.1))
      const P = (x: number, y: number): V3 => [x, top(x) + y, z]
      for (let i = 0; i <= k; i++) stick(put.metal, P(a + ((b - a) * i) / k, 0), P(a + ((b - a) * i) / k, 0.62), 0.018, look.metal)
      stick(put.metal, P(a - 0.1, 0.62), P(b + 0.1, 0.62), 0.028, look.metal)
    }
  }
}
/** A wooden bridge: two bowed beams, planks across, and rails that follow the bow. */
function timber(l: Line, v: Values) {
  const { put, look, d } = l
  const w = num(v, 'wide') / 2
  const [L, rise] = [l.length, num(v, 'rise')]
  const s = put.wood
  const c = look.paint
  const bow = (x: number) => 0.14 + rise * (1 - (x / (L / 2)) ** 2)
  const deck = mix(look.top, [0.36, 0.24, 0.14], 0.8)
  const n = Math.max(6, Math.round(L / 0.21))
  for (let k = 0; k < n; k++) {
    const [a, b] = [-L / 2 + (L * k) / n + 0.007, -L / 2 + (L * (k + 1)) / n - 0.007]
    const e = w + d.in(-0.02, 0.02)
    const cc = dark(deck, d.in(0.84, 1.12))
    const f: Frame = { o: [0, 0, 0], u: [1, 0, 0], n: [0, 0, 1] }
    plate(
      as(put, 'wood', 'wood'),
      f,
      [
        [a, bow(a) - 0.05],
        [b, bow(b) - 0.05],
        [b, bow(b)],
        [a, bow(a)],
      ],
      -e,
      e,
      cc,
      '',
      0.8,
    )
  }
  const m = Math.max(6, Math.min(12, Math.round(L / 0.6)))
  const xs = Array.from({ length: m + 1 }, (_, k) => -L / 2 + (L * k) / m)
  const follow = (z: number, y0: number, y1: number, r: number, c: V3, ends = 0) => {
    const rings = xs.map((x) => {
      const q = Math.sign(x) * Math.min(Math.abs(x), L / 2 - ends)
      return ([[-r, y0], [r, y0], [r, y1], [-r, y1]] as P2[]).map(([e, y]): V3 => [q, Math.max(0, bow(q) + y), z + e]) // prettier-ignore
    })
    for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < 4; j++) face(s, [rings[k][j], rings[k][(j + 1) % 4], rings[k + 1][(j + 1) % 4], rings[k + 1][j]].reverse(), dark(c, j ? 1 : 0.7), 0.2) // prettier-ignore
    face(s, rings[0], c, 0.2)
    face(s, [...rings[m]].reverse(), c, 0.2)
  }
  for (const side of [-1, 1]) {
    const z = side * (w - 0.02)
    follow(z, -0.2, 0.03, 0.05, c)
    follow(z, 0.78, 0.86, 0.045, c, 0.05)
    if (!yes(v, 'cross')) follow(z, 0.4, 0.45, 0.025, c, 0.12)
    const k = Math.max(2, Math.round(L / num(v, 'gap')))
    const at_ = Array.from({ length: k + 1 }, (_, i) => -L / 2 + 0.12 + ((L - 0.24) * i) / k)
    at_.forEach((x, i) => {
      const end = i === 0 || i === k
      const r = end ? 0.075 : 0.045
      const y = bow(x) + (end ? 0.98 : 0.8)
      boxAt(s, x - r, x + r, end ? 0 : bow(x) - 0.15, y, z - r, z + r, c, end ? 'b' : '', 0.2)
      if (!end) return
      const lit = yes(v, 'lamps') && side === (i ? -1 : 1)
      cap(l, s, [x, y, z], r, lit ? 'flat' : txt(v, 'cap'), c)
      if (lit) lantern(l, [x, y + 0.04, z], 1.2)
    })
    if (yes(v, 'cross'))
      for (let i = 0; i < k; i++) {
        const [a, b] = [at_[i], at_[i + 1]]
        stick(s, [a, bow(a) + 0.05, z], [b, bow(b) + 0.76, z], 0.024, c)
        stick(s, [a, bow(a) + 0.76, z], [b, bow(b) + 0.05, z], 0.022, c)
      }
    l.solids.push({ at: [0, bow(0) / 2 + 0.4, z], half: [L / 2, bow(0) / 2 + 0.45, 0.08] })
  }
}
/** A stone bridge: an arch, a road over it, a low wall on each side. */
function stoneBridge(l: Line, v: Values) {
  const { put, look, d } = l
  const w = num(v, 'wide') / 2
  const [L, rise] = [l.length, num(v, 'rise')]
  const s = put.wall
  const road = (x: number) => 0.04 + rise * Math.cos((Math.min(1, Math.abs(x) / (L / 2)) * Math.PI) / 2) ** 1.4
  // the arch's span: as wide as leaves a stone's depth over it everywhere
  const crown = Math.max(0.3, rise - 0.26)
  let r = Math.min(L * 0.34, crown * 1.9)
  const under = (x: number) => (Math.abs(x) >= r ? 0 : crown * Math.sqrt(1 - (x / r) ** 2))
  while (r > 0.5 && Array.from({ length: 12 }, (_, k) => (r * k) / 12).some((x) => road(x) - under(x) < 0.2)) r -= 0.06
  const N = 7
  const inner = Array.from({ length: N * 2 + 1 }, (_, k) => -r * Math.cos((k / (N * 2)) * Math.PI))
  const outer = (q: number) => Array.from({ length: 4 }, (_, k) => q * (L / 2 - ((L / 2 - r) * k) / 4))
  const xs = [...outer(-1), ...inner, ...outer(1).reverse()]
  const high = 0.42
  const T = 0.13
  const wz = w + T
  const c = look.wall
  const f: Frame = { o: [0, 0, 0], u: [1, 0, 0], n: [0, 0, 1] }
  // both faces, slice by slice, from the arch up to the road
  const P = (x: number, y: number, z: number): V3 => [x, y, z]
  for (let k = 0; k + 1 < xs.length; k++) {
    const [a, b] = [xs[k], xs[k + 1]]
    const [ua, ub, ra, rb] = [under(a), under(b), road(a), road(b)]
    const shade = [dark(c, ua < 0.05 ? 0.75 : 0.95), dark(c, ub < 0.05 ? 0.75 : 0.95), c, c]
    face(s, [P(a, ua, wz), P(b, ub, wz), P(b, rb, wz), P(a, ra, wz)], shade, 1)
    face(s, [P(b, ub, -wz), P(a, ua, -wz), P(a, ra, -wz), P(b, rb, -wz)], [shade[1], shade[0], c, c], 1)
    face(s, [P(a, ra, wz), P(b, rb, wz), P(b, rb, -wz), P(a, ra, -wz)], c, 1)
    if (ua > 0 || ub > 0) face(s, [P(a, ua, -wz), P(b, ub, -wz), P(b, ub, wz), P(a, ua, wz)], dark(c, 0.45), 1)
  }
  for (const m of [-1, 1]) face(s, (m > 0 ? [P(L / 2, 0, wz), P(L / 2, 0, -wz), P(L / 2, road(L / 2), -wz), P(L / 2, road(L / 2), wz)] : [P(-L / 2, 0, -wz), P(-L / 2, 0, wz), P(-L / 2, road(L / 2), wz), P(-L / 2, road(L / 2), -wz)]), c, 1) // prettier-ignore
  // the ring of stones round the arch, on both faces
  const ring = (q: number, g: number): P2 => {
    const a = Math.PI * (1 - q)
    return [Math.cos(a) * (r + g), Math.max(0, Math.sin(a) * (crown + g))]
  }
  const K = 11
  for (const m of [-1, 1])
    for (let k = 0; k < K; k++) {
      const [q0, q1] = [k / K + 0.004, (k + 1) / K - 0.004]
      const key = k === (K - 1) / 2 ? 0.05 : 0
      const pts = [ring(q0, 0.0), ring(q0, 0.2 + key), ring(q1, 0.2 + key), ring(q1, 0.0)]
      plate(put.stone, f, [...pts].reverse(), m > 0 ? wz - 0.05 : -wz - 0.04, m > 0 ? wz + 0.04 : -wz + 0.05, dark(look.stone, d.in(0.88, 1.12)), '', 0.4)
    }
  // the low walls, their coping, the road's flags
  const top = Array.from({ length: 13 }, (_, k) => -L / 2 + (L * k) / 12)
  const strip = (sh: Shape, z0: number, z1: number, y0: number, y1: number, c: V3, surf: number) => {
    const rings = top.map((x) => [P(x, road(x) + y0, z0), P(x, road(x) + y0, z1), P(x, road(x) + y1, z1), P(x, road(x) + y1, z0)])
    for (let k = 0; k < 12; k++) for (let j = 0; j < 4; j++) face(sh, [rings[k][j], rings[k][(j + 1) % 4], rings[k + 1][(j + 1) % 4], rings[k + 1][j]].reverse(), c, surf) // prettier-ignore
    face(sh, rings[0], c, surf)
    face(sh, [...rings[12]].reverse(), c, surf)
  }
  for (const m of [-1, 1]) {
    const [a, b] = m > 0 ? [w - T + 0.02, wz - 0.004] : [-wz + 0.004, -w + T - 0.02]
    strip(s, a, b, -0.06, high, dark(c, 1.02), 1)
    strip(put.stone, a - 0.035, b + 0.04, high - 0.01, high + 0.07, look.stone, 0.4)
    for (const e of [-1, 1]) {
      const x = e * (L / 2 - 0.17)
      const y = road(L / 2) + high + 0.2
      const z = (a + b) / 2
      boxAt(s, x - 0.17, x + 0.17, 0, y, z - 0.18, z + 0.18, c, 'b', 1)
      const lit = yes(v, 'lamps') && e === m
      cap(l, put.stone, [x, y, z], 0.17, lit ? 'flat' : txt(v, 'cap'), look.stone)
      if (lit) lantern(l, [x, y + 0.04, z], 1.5)
    }
    l.solids.push({ at: [0, (rise + high) / 2, (a + b) / 2], half: [L / 2, (rise + high) / 2, 0.15] })
  }
  const g = w - T
  const n = Math.max(4, Math.round(L / 0.55))
  for (let k = 0; k < n; k++) {
    const [a, b] = [-L / 2 + (L * k) / n + 0.01, -L / 2 + (L * (k + 1)) / n - 0.01]
    const q = d.in(-0.3, 0.3) * g
    for (const [z0, z1] of [[-g, q - 0.01], [q + 0.01, g]]) {
      const cc = dark(look.stone, d.in(0.82, 1.08))
      plate(put.stone, f, [[a, road(a) - 0.05], [b, road(b) - 0.05], [b, road(b) + 0.02], [a, road(a) + 0.02]], z0, z1, cc, '', 0.7)
    } // prettier-ignore
  }
}

// ───────────────────────────── what grows by it ─────────────────────────────

function plants(l: Line, v: Values, g: ReturnType<typeof runs>) {
  const kind = txt(v, 'kind') as Kind
  const how = txt(v, 'plants')
  if (how === 'none') return
  const { put, look, d } = l
  const lush = num(v, 'lush')
  const L = l.length
  const free = (s: number) => !g.gate || s < g.gate.a - 0.05 || s > g.gate.b + 0.05
  const off = PATHS.includes(kind) ? num(v, 'wide') / 2 + 0.07 : RISES.includes(kind) ? num(v, 'wide') / 2 + 0.36 : WALLS.includes(kind) ? 0.3 : 0.12
  // tufts of grass at its foot, on both sides, and flowers among them
  const n = Math.round(Math.min(90, L * (1.5 + lush * 7)) * l.leafy)
  for (let k = 0; k < n; k++) {
    const s = d.in(0.1, L - 0.1)
    if (!free(s)) continue
    const side = d.yes() ? 1 : -1
    const p = l.p(s, side * (off + d.bell() * 0.07 + 0.03), 0)
    if (RISES.includes(kind) && Math.abs(p[0]) < L * 0.36 && kind !== 'steps') continue
    const flower = how === 'flowers' && d.yes(0.45)
    const blades = 4
    const big = d.in(0.1, 0.22) * (0.8 + lush * 0.5)
    const f: Frame = l.frame(s)
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + d()
      const [cx, cz] = [Math.cos(a), Math.sin(a)]
      const c = mix(LEAF_DARK, LEAF_LIGHT, d.in(0.3, 1))
      const [x, z] = [p[0], p[2]]
      face(put.leaf, [[x - cz * 0.018, 0, z + cx * 0.018], [x + cz * 0.018, 0, z - cx * 0.018], [x + cx * big * 0.55, big, z + cz * big * 0.55]], [dark(c, 0.55), dark(c, 0.55), c]) // prettier-ignore
    }
    if (flower) {
      const h = big * 1.35
      stick(put.leaf, p, [p[0] + f.u[0] * 0.02, h + 0.02, p[2] + f.u[2] * 0.02], 0.004, LEAF_DARK, false)
      clump(put.leaf, [p[0] + f.u[0] * 0.02, h, p[2] + f.u[2] * 0.02], 0.045, d.yes(0.7) ? look.flower : mix(look.flower, WHITE, 0.6), 0.7, 5, d())
    }
  }
  if (how !== 'climb') return
  // something that climbs it: stems from the ground, woven up and along, leaves and flowers all along them
  const high = num(v, 'high')
  const walls = WALLS.includes(kind)
  const out = kind === 'dry' ? 0.22 : kind === 'brick' ? 0.125 : kind === 'plaster' ? 0.155 : kind === 'hedge' ? 0.35 + high * 0.08 : 0.03
  const spots = Math.min(5, Math.max(1, Math.round((L / 3) * (0.5 + lush * 0.8))))
  const leaves = Math.min(130, (kind === 'hedge' || kind === 'iron' ? 330 : 520) / spots) * (0.5 + lush * 0.5) * l.leafy
  for (let k = 0; k < spots; k++) {
    const m = (L * (k + d.in(0.25, 0.75))) / spots
    const wide = d.in(0.5, 1) * (0.7 + lush * 0.8)
    const stems = 4
    for (let i = 0; i < stems; i++) {
      const to = (i / (stems - 1)) * 2 - 1
      const tall = high * (1 - Math.abs(to) * 0.25) * d.in(0.84, 1) * (walls ? 0.94 : 1)
      const q = d() * 6
      const N = 7
      const pts: V3[] = []
      const where: P2[] = []
      for (let j = 0; j <= N; j++) {
        const t = j / N
        // (up first, then along)
        const s = m + to * wide * t ** 1.6 + 0.05 * Math.sin(t * 9 + q)
        if (s < 0.04 || s > L - 0.04 || !free(s)) break
        const y = j ? tall * Math.sin(t * 1.5) : -0.01
        pts.push(l.p(s, out + (walls ? 0 : 0.025 * Math.sin(t * 11 + q)), y))
        where.push([s, y])
      }
      if (pts.length < 3) continue
      tube(as(put, 'leaf', 'bark'), pts, (j) => 0.016 - j * 0.0014, [0.12, 0.08, 0.04], 4)
      for (let j = 0; j < leaves / stems; j++) {
        const u = d() ** 0.75 * (pts.length - 1)
        const e = Math.min(pts.length - 2, Math.floor(u))
        const [a, b] = [where[e], where[e + 1]]
        const [s, y] = [a[0] + (b[0] - a[0]) * (u - e), a[1] + (b[1] - a[1]) * (u - e)]
        // (none where the stem is still in the ground: a leaf stands over it)
        if (y < 0.012) continue
        const p = lerp(pts[e], pts[e + 1], u - e)
        const c = d.yes(0.26) ? mix(look.flower, WHITE, d.in(0, 0.3)) : mix(LEAF_DARK, LEAF_LIGHT, d() * 0.7 + (y / high) * 0.25)
        const f: Frame = { ...l.frame(s), o: [p[0], 0, p[2]] }
        // (both sides of a fence, the front of a wall)
        const g: Frame = !walls && d.yes(0.4) ? { o: f.o, u: [-f.u[0], 0, -f.u[2]], n: [-f.n[0], 0, -f.n[2]] } : f
        leafOn(put.leaf, g, 0, y, [0.004, 0.0], d.in(0.13, 0.24), d() * 6.3, c)
      }
    }
  }
}

// ───────────────────────────── the engine ─────────────────────────────

const MATS: Record<Part, SculptMaterialOptions> = {
  wood: { roughness: 0.85, surface: { kind: 'bark', size: 0.6, tone: 0.35, bump: 0.5, turn: true } },
  stone: { roughness: 0.95, surface: { kind: 'clay', size: 0.7, tone: 0.45, bump: 1.1 } },
  wall: { roughness: 0.93, surface: { kind: 'clay', size: 1.6, tone: 0.18, bump: 0.7 } },
  top: { roughness: 0.85, surface: { kind: 'clay', size: 0.7, tone: 0.3, bump: 0.6 } },
  metal: { roughness: 0.5, metalness: 0.2 },
  leaf: { roughness: 0.85, doubleSided: true, leaf: true },
  light: { roughness: 0.4, glow: 1.6 },
}
function make(v: Values, seed: number, leafy = 1): Thing {
  const d = dice(seed)
  const kind = txt(v, 'kind') as Kind
  const look = Object.fromEntries(COLOURS.map(([k, key]) => [k, hex(txt(v, key))])) as Look
  const l = new Line(num(v, 'long'), num(v, 'bend'), look, d.of('line'), num(v, 'age'))
  l.leafy = leafy
  const g = runs(l, v, WALLS.includes(kind) ? 0.4 : kind === 'iron' ? 0.11 : 0.15)
  if (FENCES.includes(kind)) fence(l, v, g)
  else if (WALLS.includes(kind)) wall(l, v, g)
  else if (PATHS.includes(kind)) path(l, v)
  else if (kind === 'steps') flight(l, v)
  else if (kind === 'bridge') timber(l, v)
  else stoneBridge(l, v)
  if (g.gate) gate(l, v, g.gate)
  l.d = d.of('plants')
  plants(l, v, g)
  const mats = { ...MATS }
  if (kind === 'brick') mats.wall = { roughness: 0.9, surface: { kind: 'brick', size: 1.1, tone: 0.6, bump: 1, joint: [0.6, 0.5, 0.4] } }
  if (kind === 'arch' || kind === 'steps') mats.wall = { roughness: 0.93, surface: { kind: 'stone', size: 0.85, tone: 0.75, bump: 1.1 } }
  // (grain runs up a post, along a rail)
  if (['picket', 'palisade', 'rope', 'iron', 'hedge', 'dry', 'brick', 'plaster'].includes(kind)) mats.wood = { ...MATS.wood, surface: { ...MATS.wood.surface!, turn: false } }
  if (kind === 'hedge') mats.leaf = { ...MATS.leaf, roughness: 0.92, detail: { scale: 5, bump: 0.05, shade: 0.14 } }
  const is: Record<Part, Matter> = {
    wood: woody(look.paint) ? 'wood' : 'paint',
    stone: 'stone',
    wall: kind === 'brick' || kind === 'plaster' ? kind : 'stone',
    top: WALLS.includes(kind) ? 'clay' : kind === 'rope' || kind === 'walk' ? 'rope' : 'brick',
    metal: 'iron',
    leaf: 'leaf',
    light: 'glass',
  }
  const parts: Thing['parts'] = {}
  let [x, y, z] = [0, 0, 0]
  for (const [name, s] of Object.entries(l.put)) {
    if (!s.i.length) continue
    const k = drawnAs<Part>(name)
    parts[name] = { shape: s, material: mats[k], is: madeOf(name) ?? is[k] }
    if (k === 'light') parts[name].castShadow = false
    for (let i = 0; i < s.p.length; i += 3) [x, y, z] = [Math.max(x, Math.abs(s.p[i])), Math.max(y, s.p[i + 1]), Math.max(z, Math.abs(s.p[i + 2]))]
  }
  // what one bumps into: a box to each straight bit of it, but not in the gate
  if (upright(v)) {
    const t = WALLS.includes(kind) ? 0.26 : 0.12
    const high = num(v, 'high')
    for (const run of g.runs) {
      if (run.b - run.a < 0.1) continue
      const at_ = l.stops(run.a, run.b, 1)
      for (let k = 0; k + 1 < at_.length; k++) {
        const [p, q] = [l.p(at_[k]), l.p(at_[k + 1])]
        l.solids.push({ at: [(p[0] + q[0]) / 2, high / 2, (p[2] + q[2]) / 2], half: [Math.abs(q[0] - p[0]) / 2 + (l.half ? 0.04 : 0), high / 2, Math.abs(q[2] - p[2]) / 2 + t] })
      }
    }
  }
  return { parts, size: [x, y, z], marks: l.marks, solids: l.solids.length ? l.solids : undefined, sway: swaying(parts, 0.2) }
}

const any = (...a: (string | number | boolean)[]): Wish => ({ any: a })
const often = (o: Record<string, number>): Wish => ({ any: Object.keys(o), odds: Object.values(o) })
const some = (from: number, to: number): Wish => ({ from, to })
const maybe = (odds: number): Wish => ({ any: [true, false], odds: [odds, 1 - odds] })
const bent: Wish = { any: [0, 0, -0.5, 0.5, 0.3, -0.3] }
const style = (id: string, label: string, q: Record<string, Wish>): Style => ({ id, label, set: { long: some(3.6, 9), bend: bent, ajar: any(0, 0, 0.4, 0.8), gateAt: some(-0.5, 0.5), ...q } })
const STYLES: Style[] = [
  style('cottage', 'גינה של בקתה', { kind: often({ picket: 5, dry: 3, hedge: 2, wattle: 1.4, stones: 1, paved: 1 }), high: some(0.8, 1.1), gate: often({ small: 4, none: 3 }), head: any('point', 'round'), wave: any(0, 0, -0.8, 0.8), plants: often({ flowers: 4, climb: 3, grass: 1 }), lush: some(0.4, 0.9), age: some(0, 0.35), palette: any('white', 'sage', 'honey', 'blue', 'old') }), // prettier-ignore
  style('farm', 'חווה', { kind: often({ ranch: 5, rails: 4, dry: 1, gravel: 1, picket: 0.6 }), high: some(1.05, 1.35), long: some(5, 12), gate: often({ big: 4, none: 4, small: 1 }), cross: maybe(0.35), cap: any('none', 'flat'), plants: 'grass', age: some(0.1, 0.6), palette: any('white', 'wood', 'old', 'dark', 'red') }), // prettier-ignore
  style('south', 'כפר ים תיכוני', { kind: often({ plaster: 5, dry: 3, iron: 1, paved: 2, steps: 1.6 }), high: some(1.1, 2), gate: often({ small: 3, none: 3, big: 1 }), cap: any('ball', 'flat', 'peak'), plants: often({ climb: 4, flowers: 2, grass: 1 }), lamps: maybe(0.4), rise: some(0.7, 1.6), palette: any('honey', 'rose', 'blue', 'sand') }), // prettier-ignore
  style('town', 'רחוב בעיר', { kind: often({ iron: 5, brick: 4, paved: 1, steps: 1.2 }), high: some(1, 1.8), gate: often({ small: 3, big: 2, none: 3 }), cap: any('ball', 'peak', 'flat'), lamps: maybe(0.55), plants: often({ none: 3, climb: 2, grass: 1 }), bend: any(0, 0, 0, 0.3), age: 0, rise: some(0.5, 1.3), edge: 'brick', palette: any('brick', 'slate', 'green', 'white') }), // prettier-ignore
  style('sea', 'על שפת הים', { kind: often({ rope: 5, walk: 5, picket: 2, bridge: 0.8 }), high: some(0.75, 1), wide: some(1, 1.8), rail: maybe(0.7), gate: 'none', plants: 'grass', lush: some(0.1, 0.5), age: some(0.2, 0.7), lamps: maybe(0.35), palette: any('white', 'old', 'blue', 'wood') }), // prettier-ignore
  style('woods', 'ביער', { kind: often({ palisade: 4, wattle: 4, rails: 3, stones: 1.4, gravel: 1.4 }), high: some(0.9, 1.8), head: any('point', 'point', 'flat'), edge: 'log', gate: often({ none: 3, small: 1 }), plants: 'grass', lush: some(0.4, 0.9), age: some(0.4, 1), palette: any('wood', 'dark', 'old') }), // prettier-ignore
  style('pond', 'גן עם בריכה', { kind: often({ bridge: 6, stones: 3, walk: 1, wattle: 1 }), long: some(3, 6.5), wide: some(1, 1.6), rise: some(0.5, 1.2), cross: maybe(0.4), cap: any('ball', 'flat', 'peak'), lamps: maybe(0.4), plants: often({ grass: 2, flowers: 2 }), palette: any('red', 'dark', 'green', 'white', 'wood') }), // prettier-ignore
  style('bridges', 'גשרים', { kind: often({ arch: 5, bridge: 4 }), long: some(4, 9), wide: some(1.4, 2.4), rise: some(0.7, 1.7), cross: maybe(0.5), cap: any('ball', 'flat', 'peak', 'none'), lamps: maybe(0.5), plants: any('grass', 'flowers'), palette: any('honey', 'slate', 'old', 'white', 'sand', 'wood') }), // prettier-ignore
  style('paths', 'שבילים', { kind: often({ paved: 4, gravel: 3, stones: 3, walk: 1 }), wide: some(0.9, 2), edge: often({ stone: 3, brick: 2, log: 2, none: 1 }), plants: often({ grass: 3, flowers: 3 }), lush: some(0.3, 0.9), palette: any('honey', 'slate', 'old', 'wood', 'sand', 'brick') }), // prettier-ignore
  style('tale', 'גדר מאגדה', { kind: often({ picket: 5, wattle: 2, palisade: 2, dry: 1, bridge: 1 }), high: some(0.8, 1.3), age: some(0.7, 1), wave: any(-1, 1), head: any('point', 'round'), cap: any('ball', 'peak'), gate: often({ small: 4, none: 2 }), lamps: maybe(0.6), plants: often({ climb: 3, flowers: 3 }), lush: some(0.5, 1), palette: any('blue', 'red', 'sage', 'dark', 'rose') }), // prettier-ignore
  style('desert', 'חומות במדבר', { kind: often({ plaster: 4, dry: 3, stones: 1, steps: 1.4, palisade: 0.7 }), high: some(1, 2.1), cap: any('flat', 'peak'), gate: often({ small: 3, none: 3 }), plants: often({ none: 3, climb: 1.4, grass: 1 }), lush: some(0.1, 0.5), palette: 'sand' }), // prettier-ignore
  style('garden', 'משוכות', { kind: often({ hedge: 6, gravel: 1.4, iron: 1 }), high: some(0.6, 1.8), gate: often({ small: 3, none: 4 }), edge: any('stone', 'brick'), plants: often({ flowers: 2, none: 2, grass: 1 }), age: 0, palette: any('white', 'sage', 'green', 'honey', 'brick') }), // prettier-ignore
]

export const lines: Engine<Thing> = { id: 'lines', title: 'גדרות ושבילים', v: 1, rows: ROWS, styles: STYLES, most: 7000, settle, make: (v, seed) => grow(v, seed) }
/** `fine` as the buildings': under 0.7 as it is seen from far off (0.3: 40 m and more). */
export function grow(v: Values, seed: number, fine = 1): Thing {
  if (fine > 0.7) {
    let t = make(v, seed)
    // (too much in it, a long one of the richest: fewer leaves)
    for (const leafy of [0.7, 0.45, 0.25]) if (thingTris(t) > 7000) t = make(v, seed, leafy)
    return t
  }
  mode.far = true
  try {
    return fromAfar(make(v, seed), fine)
  } finally {
    mode.far = false
  }
}
