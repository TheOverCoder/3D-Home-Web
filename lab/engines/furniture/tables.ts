import { Shape, type V3 } from '../../../src/lib/sculpt'
import { hex, type Bench } from './bench'
import { board, circle, curve, pipe, plank, plankAt, post, rod, squared, sweep, turned } from './form'
import { apron, carcass, front, legs, tableTop } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design, Legs } from './looks'
import { dress, thing, type Set } from './small'

// Tables and desks. A dining table is 0.72 to 0.76 m high, a desk 0.74, a low one 0.36 to 0.46, a bar's 1.02 to 1.08; a
// sitter's knees want 0.62 m under the apron, so no apron comes lower.

const shapeOf = (D: Design, long: boolean) => (long && D.top === 'round' ? 'oval' : !long && D.top === 'live' ? 'soft' : D.top)

function table(b: Bench, D: Design, a: Ask, o: { set: Set; legs?: Legs; r?: number; apron?: number; under?: boolean; square?: boolean }) {
  let [hx, hz] = [a.w / 2, a.d / 2]
  const h = a.h
  const top = shapeOf(D, hx > hz * 1.25)
  if (top === 'round') hx = hz = Math.min(hx, Math.max(hz, hx * 0.8))
  const round = top === 'round' || top === 'oval'
  let kind = o.legs ?? D.legs
  if (kind === 'bun' || kind === 'plinth') kind = h < 0.5 ? kind : 'pedestal'
  if (round && (kind === 'trestle' || kind === 'panel' || kind === 'sled')) kind = 'pedestal'
  if (hx < 0.45 && kind === 'trestle') kind = 'square'
  const stone = D.stone && ['royal', 'modern', 'deco'].includes(D.look.id) && b.d.of('marble').yes(0.35)
  const { room, under } = tableTop(b, D, hx, hz, h, { top, f: stone ? D.stone : undefined, thick: h < 0.5 ? 0.028 : 0.034 })
  // the legs stand in from a round top's edge
  const [lx, lz] = round ? [hx * (top === 'oval' ? 0.8 : 0.74), hz * 0.74] : [hx - 0.035, hz - 0.03]
  legs(b, D, kind, kind === 'pedestal' ? hx : lx, kind === 'pedestal' ? hz : lz, under, {
    r: (o.r ?? 0.034) * (kind === 'splayed' || kind === 'round' ? 0.82 : 1),
    bars: h < 0.5 && kind === 'square' && hx < 0.4,
  })
  if (['square', 'turned', 'tapered', 'cabriole', 'round'].includes(kind)) apron(b, D, lx - 0.03, lz - 0.03, under + 0.002, o.apron ?? 0.08, D.frame)
  else if (kind === 'splayed' && !round) apron(b, D, lx - 0.1, lz - 0.09, under + 0.002, 0.04, D.frame)
  if (o.under && ['square', 'turned', 'tapered', 'round'].includes(kind) && !round && b.d.of('under').yes(0.6)) {
    // a shelf low between the legs, a pile of papers on it
    const y = h * 0.3
    b.put(plankAt(0, y, 0, lx - 0.02, 0.009, lz - 0.02, 0.004), D.topped)
    if (a.dressed) thing(b, D, b.d.of('papers'), 'stack', [lx * 0.3, y + 0.009, 0], Math.min(0.14, lz * 0.6), h * 0.5)
  }
  b.mark('top', [0, h, 0], { room }).solid(-hx, hx, under - 0.02, h, -hz, hz)
  // (what stands on a round top keeps within its square)
  const k = round ? 0.8 : 1
  if (a.dressed) dress(b, D, b.d.of('dress'), o.set, { x0: -room[0] * k, x1: room[0] * k, z0: -room[1] * k, z1: room[1] * k, y: h, high: h < 0.5 ? 0.42 : 0.5 }, hx > 0.7 ? 3 : hx > 0.4 ? 2 : 1)
}

function desk(b: Bench, D: Design, a: Ask, o: { computer?: boolean } = {}) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const h = a.h
  const top = D.top === 'round' || D.top === 'oval' ? 'soft' : D.top
  const { room, under } = tableTop(b, D, hx, hz, h, { top, thick: 0.03 })
  const n = Math.min(4, a.n)
  let kind: Legs = D.legs === 'pedestal' || D.legs === 'plinth' || D.legs === 'bun' ? 'panel' : D.legs
  if (kind === 'trestle' && n) kind = 'square'
  const [lx, lz] = [hx - 0.03, hz - 0.03]
  const side = n > 0 ? (b.d.of('side').yes() ? 1 : -1) : 0
  const w = Math.min(0.42, a.w * 0.34)
  const foot = 0.1
  const case_ = n >= 3
  if (case_ && ['square', 'tapered', 'turned', 'panel', 'sled'].includes(kind)) {
    // a case of drawers down one side, legs at the other
    const [x0, x1] = side > 0 ? [lx - w, lx] : [-lx, -lx + w]
    carcass(b, D, x0, x1, foot, under + 0.003, -lz, lz, D.frame)
    const each = (under - foot - 0.03) / n
    for (let k = 0; k < n; k++) front(b, D, x0 + 0.012, x1 - 0.012, foot + 0.014 + k * each, foot + 0.014 + (k + 1) * each, lz, { hand: 'm', kind: D.door === 'framed' ? 'framed' : 'flat' })
    for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [-1, 1]) b.put(post(x, z * (lz - 0.03), 0, foot + 0.004, 0.02, 0.02), D.leg, { up: true })
    const x = -side * (lx - 0.028)
    if (kind === 'panel' || kind === 'sled') b.put(plank(x - 0.016, x + 0.016, 0, under + 0.004, -lz, lz, 0.004, 'x'), D.frame, { up: true })
    else for (const z of [-1, 1]) b.put(post(x, z * (lz - 0.03), 0, under + 0.004, 0.026 * D.thick, 0.026 * D.thick), D.leg, { up: true })
    const [p0, p1] = side > 0 ? [-lx + 0.02, x0 + 0.004] : [x1 - 0.004, lx - 0.02]
    b.put(plank(p0, p1, under - 0.3, under + 0.003, -lz + 0.03, -lz + 0.045, 0), D.frame, { tone: 0.85 })
    b.solid(x0, x1, 0, h, -lz, lz)
  } else {
    legs(b, D, kind, lx, lz, under, { r: 0.028 })
    if (n > 0 && kind !== 'trestle') {
      // drawers under its top
      const in_ = kind === 'splayed' ? 0.12 : 0.05
      const [x0, x1, tall] = [-lx + in_, lx - in_, 0.1]
      carcass(b, D, x0, x1, under - tall, under + 0.003, -lz + 0.05, lz - 0.024, D.frame, 0.014)
      const m = Math.max(1, Math.min(3, Math.round((x1 - x0) / 0.42)))
      for (let k = 0; k < m; k++)
        front(b, D, x0 + 0.008 + ((x1 - x0 - 0.016) * k) / m, x0 + 0.008 + ((x1 - x0 - 0.016) * (k + 1)) / m, under - tall + 0.008, under - 0.002, lz - 0.024, { hand: 'm', kind: 'flat' })
    } else if (kind !== 'panel' && kind !== 'trestle' && kind !== 'hairpin' && kind !== 'splayed') apron(b, D, lx - 0.03, lz - 0.03, under + 0.002, 0.07, D.frame)
    else if (kind === 'panel') b.put(plank(-lx + 0.02, lx - 0.02, under - 0.28, under + 0.003, -lz + 0.03, -lz + 0.045, 0), D.frame, { tone: 0.85 })
  }
  b.mark('top', [0, h, 0], { room }).solid(-hx, hx, under - 0.1, h, -hz, hz)
  if (o.computer) {
    computer(b, D, h, hz)
    if (a.dressed) for (const s of [-1, 1]) dress(b, D, b.d.of(`dress ${s}`), 'desk', { x0: s < 0 ? -room[0] : 0.34, x1: s < 0 ? -0.34 : room[0], z0: -room[1], z1: room[1], y: h }, 1)
  } else if (a.dressed) {
    dress(b, D, b.d.of('dress'), 'desk', { x0: -room[0], x1: room[0], z0: -room[1], z1: 0.02, y: h }, a.w > 1.2 ? 3 : 2)
    // what is being written
    const d = b.d.of('paper')
    const x = d.in(-0.12, 0.12)
    b.put(plankAt(0, 0.0015, 0, 0.105, 0.0022, 0.074, 0), { is: 'glaze', of: 'paper', c: hex('#f6f0e0') }, { at: [x, h, room[1] * 0.45], turn: [0, d.in(-0.2, 0.3), 0] })
    b.put(rod([x + 0.13, h + 0.004, room[1] * 0.45 - 0.05], [x + 0.17, h + 0.004, room[1] * 0.45 + 0.07], 0.0042, { seg: 5, to: 0.0025 }), { is: 'glaze', c: hex(D.plan.accent) })
  }
}
/** A screen, its keys and mouse, on a desk's top. */
export function computer(b: Bench, D: Design, h: number, hz: number) {
  const [w, t] = [0.27, 0.16]
  const y = h + 0.12
  const z = -hz * 0.42
  const shell = { is: 'glaze' as const, c: hex(D.look.id === 'play' ? '#f0b93c' : '#e9e6de') }
  b.put(board(squared(0.11, 0.08, 0.03, 3), [[0.004, 0], [0, 0.004], [0, 0.008], [0.004, 0.012]]), shell, { at: [0, h - 0.0005, z] }) // prettier-ignore
  b.put(plankAt(0, h + 0.09, z - 0.02, 0.026, 0.09, 0.008, 0.003, 'z'), shell)
  b.put(plank(-w, w, y, y + 2 * t, z - 0.012, z + 0.012, 0.005, 'z'), shell)
  b.put(plank(-w + 0.012, w - 0.012, y + 0.016, y + 2 * t - 0.012, z + 0.008, z + 0.0135, 0), { is: 'glow', c: hex('#6fb0c4') })
  // what is on it: a hill and a sun
  b.put(plank(-w + 0.012, w - 0.012, y + 0.016, y + 0.1, z + 0.008, z + 0.0145, 0), { is: 'glow', c: hex('#7fae58') })
  b.put(turned([[0.032, 0], [0, 0.002]], 10).place([0.12, y + 0.2, z + 0.0132], [Math.PI / 2, 0, 0]), { is: 'glow', c: hex('#f4cf5a') }) // prettier-ignore
  b.put(plankAt(-0.02, h + 0.008, z + 0.26, 0.2, 0.009, 0.062, 0.004), shell)
  for (let k = 0; k < 4; k++) b.put(plankAt(-0.02, h + 0.018, z + 0.215 + k * 0.029, k === 3 ? 0.09 : 0.186, 0.003, 0.011, 0.002), shell, { tone: 0.72 })
  b.put(board(circleOut(0.03, 0.046), [[0.004, 0], [0, 0.006], [0.004, 0.018], [0.016, 0.026]], { soft: true }), shell, { at: [0.25, h - 0.0005, z + 0.26] }) // prettier-ignore
}
const circleOut = (rx: number, rz: number) => (i: number) => circle(rx - i, 10, rz - i)

/** A tea or drinks trolley. */
function trolley(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const r = 0.011
  const f = D.frame.is === 'metal' || D.look.id === 'deco' || D.look.id === 'royal' || D.look.id === 'sixties' ? D.metal : D.frame
  for (const x of [-1, 1]) {
    b.put(pipe(curve([[x * hx, 0.075, -hz], [x * hx, h + 0.05, -hz], [x * (hx + 0.02), h + 0.12, -hz * 0.6], [x * (hx + 0.02), h + 0.12, hz * 0.6], [x * hx, h + 0.05, hz], [x * hx, 0.075, hz]], 2), r, 6), f) // prettier-ignore
    for (const z of [-1, 1]) {
      b.put(sweep([[x * hx - 0.011, 0.045, z * hz], [x * hx + 0.011, 0.045, z * hz]], () => circle(0.045, 12), { round: true }), D.dark) // prettier-ignore
      b.put(rod([x * hx, 0.045, z * hz], [x * hx, 0.09, z * hz], 0.008, { seg: 5 }), f) // prettier-ignore
    }
  }
  const ys = [0.22, h]
  for (const [k, y] of ys.entries()) {
    b.put(board(squared(hx + 0.004, hz + 0.004, 0.02, 2), [[0.004, 0], [0, 0.004], [0, 0.016], [0.004, 0.02]], { edges: [0, 2] }), D.topped, { at: [0, y - 0.02, 0] }) // prettier-ignore
    for (const z of [-1, 1]) b.put(rod([-hx, y + 0.045, z * hz], [hx, y + 0.045, z * hz], 0.005, { seg: 5 }), f)
    if (a.dressed) dress(b, D, b.d.of(`tier ${k}`), 'kitchen', { x0: -hx + 0.02, x1: hx - 0.02, z0: -hz + 0.02, z1: hz - 0.02, y, high: k ? 0.32 : 0.3 }, 3)
  }
  b.mark('top', [0, h, 0], { room: [hx - 0.03, hz - 0.03] }).solid(-hx, hx, 0, h, -hz, hz)
}
/** A dressing table: a low desk with its mirror. */
function vanity(b: Bench, D: Design, a: Ask) {
  desk(b, D, { ...a, h: 0.74, n: 1, dressed: false })
  const h = 0.74
  const [w, t] = [a.w * 0.27, a.h - h - 0.05]
  const z = -a.d / 2 + 0.05
  const arch = D.soft > 0.3 || D.look.cornice > 0.5
  const out = arch ? (i: number) => circle(w - i, 22, t / 2 - i) : squared(w, t / 2, 0.012, 2)
  const at: V3 = [0, h + 0.045 + t / 2, z]
  const way = { at, turn: [Math.PI / 2 - 0.06, 0, 0] as V3 }
  b.put(board(out, [[0.004, -0.012], [0, -0.008], [0, 0.008], [0.006, 0.013], [0.026, 0.009]], { edges: [2, 3] }), D.frame, way) // prettier-ignore
  b.put(board((i) => out(i + 0.024), [[0, 0], [0, 0.0108]]), { is: 'glass', c: hex('#cfe2e4') }, way) // prettier-ignore
  for (const s of [-1, 1]) {
    b.put(post(s * (w + 0.018), z, h - 0.004, h + 0.045 + t * 0.62, 0.0105, 0.0105, { foot: true }), D.frame, { up: true })
    b.put(rod([s * (w - 0.008), h + 0.045 + t / 2, z], [s * (w + 0.026), h + 0.045 + t / 2, z], 0.006, { seg: 6 }), D.metal)
  }
  b.put(plankAt(0, h + 0.012, z, w + 0.03, 0.014, 0.035, 0.004), D.frame)
  if (a.dressed)
    for (const s of [-1, 1])
      dress(b, D, b.d.of(`side ${s}`), 'bed', { x0: s < 0 ? -a.w / 2 + 0.05 : w * 0.75, x1: s < 0 ? -w * 0.75 : a.w / 2 - 0.05, z0: -a.d / 2 + 0.12, z1: a.d / 2 - 0.05, y: h, high: 0.3 }, 1)
}
/** A small round table under a cloth (a café's, a cottage's). */
function clothed(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const h = a.h
  legs(b, D, 'pedestal', r, r, h - 0.02)
  // a round cloth falling in folds over the edge
  const n = 32
  const deep = 0.24
  const rings: [number, number, number][] = [[r * 0.5, h, 0], [r * 0.97, h, 0], [r * 1.005, h - 0.012, 0], [r * 1.03, h - deep * 0.5, 0.022], [r * 1.05, h - deep, 0.045]] // prettier-ignore
  const s = turnedCloth(rings, n, h)
  for (let k = 0; k < s.count; k++) s.m[k] = D.pattern === 'plain' ? (Math.hypot(s.p[k * 3], s.p[k * 3 + 2]) > r * 1.04 ? 1 : 0) : Math.floor((k % n) / 2) % 2 === 1 && k < n * 5 ? 1 : 0
  b.put(s, D.cloth.is === 'leather' ? D.second : D.cloth, { plain: true })
  b.mark('top', [0, h, 0], { room: [r * 0.66, r * 0.66] }).solid(-r, r, 0, h, -r, r)
  if (a.dressed) dress(b, D, b.d.of('dress'), 'table', { x0: -r * 0.54, x1: r * 0.54, z0: -r * 0.54, z1: r * 0.54, y: h }, 2)
}
function turnedCloth(rings: [number, number, number][], n: number, h: number) {
  const s = new Shape()
  for (const [r, y, wave] of rings)
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      const q = r + (k % 2 ? wave : -wave * 0.5)
      s.vertex(Math.cos(t) * q, y, Math.sin(t) * q, undefined, 0)
    }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      const [a, c, d, e] = [i * n + k, i * n + j, (i + 1) * n + j, (i + 1) * n + k]
      s.i.push(a, c, d, a, d, e)
    }
  const top = s.vertex(0, h, 0, undefined, 0)
  for (let k = 0; k < n; k++) s.i.push(top, (k + 1) % n, k)
  // closed under the table's top
  const low = s.vertex(0, h - 0.03, 0, undefined, 0)
  const last = (rings.length - 1) * n
  for (let k = 0; k < n; k++) s.i.push(low, last + k, last + ((k + 1) % n))
  return s
}
export const TABLES: Kind[] = [
  { id: 'dining', label: 'שולחן אוכל', group: 'tables', layer: 'floor', w: [1.0, 1.6, 2.3], d: [0.8, 0.88, 1.02], h: [0.72, 0.74, 0.76], rows: ['legs', 'top', 'edge', 'dressed', 'wood', 'paint'], weight: 1.8, make: (b, D, a) => table(b, D, a, { set: 'table' }) }, // prettier-ignore
  { id: 'round', label: 'שולחן עגול', group: 'tables', layer: 'floor', w: [0.6, 0.9, 1.3], d: [0.6, 0.9, 1.3], h: [0.72, 0.74, 0.76], rows: ['legs', 'edge', 'dressed', 'wood', 'paint'], make: (b, D, a) => table(b, { ...D, top: 'round' }, { ...a, d: a.w }, { set: 'table', legs: a.w < 0.95 ? 'pedestal' : undefined }) }, // prettier-ignore
  { id: 'clothed', label: 'שולחן עם מפה', group: 'tables', layer: 'floor', w: [0.6, 0.8, 1.1], d: [0.6, 0.8, 1.1], h: [0.73, 0.75, 0.76], rows: ['dressed', 'cloth', 'pattern'], weight: 0.6, make: clothed }, // prettier-ignore
  { id: 'coffee', label: 'שולחן סלון', group: 'tables', layer: 'floor', w: [0.75, 1.05, 1.4], d: [0.5, 0.6, 0.78], h: [0.34, 0.41, 0.47], rows: ['legs', 'top', 'edge', 'dressed', 'wood', 'paint'], weight: 1.3, make: (b, D, a) => table(b, D, a, { set: 'living', r: 0.026, apron: 0.05, under: true }) }, // prettier-ignore
  { id: 'side', label: 'שולחן צד', group: 'tables', layer: 'floor', w: [0.36, 0.45, 0.56], d: [0.34, 0.42, 0.5], h: [0.45, 0.54, 0.64], rows: ['legs', 'top', 'edge', 'dressed', 'wood', 'paint'], make: (b, D, a) => table(b, D, a, { set: 'living', r: 0.02, apron: 0.05, under: true }) }, // prettier-ignore
  { id: 'console', label: 'קונסולה', group: 'tables', layer: 'floor', w: [0.85, 1.15, 1.6], d: [0.28, 0.34, 0.42], h: [0.74, 0.8, 0.88], rows: ['legs', 'top', 'edge', 'dressed', 'wood', 'paint'], weight: 0.7, make: (b, D, a) => table(b, { ...D, top: D.top === 'round' || D.top === 'oval' || D.top === 'live' ? 'soft' : D.top }, a, { set: 'living', r: 0.024, under: true }) }, // prettier-ignore
  { id: 'desk', label: 'שולחן כתיבה', group: 'tables', layer: 'floor', w: [0.95, 1.25, 1.7], d: [0.52, 0.6, 0.75], h: [0.73, 0.74, 0.76], rows: ['n', 'legs', 'top', 'edge', 'door', 'handle', 'dressed', 'wood', 'paint'], weight: 1.4, make: (b, D, a) => desk(b, D, a) }, // prettier-ignore
  { id: 'computer', label: 'שולחן מחשב', group: 'tables', layer: 'floor', w: [1.05, 1.25, 1.6], d: [0.6, 0.66, 0.75], h: [0.73, 0.74, 0.76], rows: ['n', 'legs', 'top', 'edge', 'handle', 'dressed', 'wood', 'paint'], weight: 0.8, make: (b, D, a) => desk(b, D, a, { computer: true }) }, // prettier-ignore
  { id: 'vanity', label: 'שולחן איפור', group: 'tables', layer: 'floor', w: [0.85, 1.05, 1.25], d: [0.42, 0.46, 0.52], h: [1.3, 1.42, 1.6], rows: ['legs', 'top', 'edge', 'handle', 'dressed', 'wood', 'paint'], weight: 0.7, make: vanity }, // prettier-ignore
  { id: 'trolley', label: 'עגלת הגשה', group: 'tables', layer: 'floor', w: [0.55, 0.68, 0.8], d: [0.36, 0.4, 0.46], h: [0.72, 0.78, 0.84], rows: ['dressed', 'wood', 'metal'], weight: 0.6, make: trolley }, // prettier-ignore
]
