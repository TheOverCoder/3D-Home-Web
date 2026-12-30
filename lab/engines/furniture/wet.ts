import { Shape, type V3 } from '../../../src/lib/sculpt'
import { hex, type Bench, type Finish } from './bench'
import { board, circle, curve, hanging, oval, pipe, plank, plankAt, post, rail, rod, skin, squared, steps, sweep, thrown, turned } from './form'
import { carcass, cornice, door, drawer, front, handle, legs, veins } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'
import { dress, type SmallKind } from './small'

// The kitchen and the bathroom, and what is warm. A worktop is 0.88 to 0.92 m high and 0.6 deep, wall cupboards hang from
// 1.45; a basin's rim is at 0.82 to 0.86, a bath's at 0.56, a seat over water at 0.42.

const WHITE: Finish = { is: 'glaze', c: hex('#f4f1ea') }
const steel: Finish = { is: 'metal', c: hex('#c3c6c6') }
const black: Finish = { is: 'glaze', c: hex('#2e2f31') }
/** what is kept cold, and what in a cupboard */
const COLD: SmallKind[] = ['jug', 'fruit', 'jar', 'bottle', 'bowl', 'slice']
const KEPT: SmallKind[] = ['jar', 'stack', 'bowl', 'teapot', 'bottle', 'jar']

/** The worktop over a run of cupboards, holes left in it for what is sunk. */
function worktop(b: Bench, D: Design, x0: number, x1: number, y: number, z0: number, z1: number, holes: { x0: number; x1: number; z0: number; z1: number }[] = []) {
  const stone = D.stone && !['rustic', 'scandi', 'cottage', 'play', 'industrial', 'sixties', 'bamboo'].includes(D.look.id)
  const f = stone ? D.stone : D.topped.is === 'paint' ? D.wood : D.topped
  const t = 0.036
  let from = x0
  const cut = [...holes].sort((a, c) => a.x0 - c.x0)
  for (const h of cut) {
    if (h.x0 - from > 0.004) b.put(plank(from, h.x0, y - t, y, z0, z1, 0.005, 'z'), f, { tone: 1 })
    b.put(plank(h.x0 - 0.001, h.x1 + 0.001, y - t, y, z0, h.z0, 0), f)
    b.put(plank(h.x0 - 0.001, h.x1 + 0.001, y - t, y, h.z1, z1, 0.005, 'z'), f)
    from = h.x1
  }
  if (x1 - from > 0.004) b.put(plank(from, x1, y - t, y, z0, z1, 0.005, 'z'), f)
  if (stone && !holes.length) veins(b, f, (x1 - x0) * 0.4, (z1 - z0) * 0.3, y, (x0 + x1) / 2)
  return f
}
function tap(b: Bench, D: Design, at: V3, o: { f?: Finish; tall?: number; reach?: number; /** its two handles one behind the other */ along?: boolean } = {}) {
  const f = o.f ?? (D.look.id === 'modern' || D.look.id === 'scandi' ? steel : D.metal)
  const h = o.tall ?? 0.24
  const r = o.reach ?? 0.15
  b.put(turned([[0.024, -0.003], [0.024, 0.01], [0.014, 0.02], [0.012, 0.05]], 8).place(at), f) // prettier-ignore
  b.put(pipe(curve([[at[0], at[1] + 0.03, at[2]], [at[0], at[1] + h * 0.75, at[2]], [at[0], at[1] + h, at[2] + r * 0.45], [at[0], at[1] + h * 0.92, at[2] + r * 0.9], [at[0], at[1] + h * 0.76, at[2] + r]], 2), 0.0095, 6), f) // prettier-ignore
  for (const s of [-1, 1]) {
    const [x, z] = o.along ? [at[0], at[2] + s * 0.07] : [at[0] + s * 0.07, at[2]]
    b.put(rod([x, at[1] - 0.004, z], [x, at[1] + 0.045, z], 0.009, { seg: 6 }), f)
    b.put(plankAt(x, at[1] + 0.05, z, 0.026, 0.007, 0.007, 0.003), f)
  }
}
/** A sunk trough: walls, a floor and a rim, open above. */
function trough(x0: number, x1: number, z0: number, z1: number, y: number, deep: number, rim: number, r = 0.04): Shape {
  const [hx, hz] = [(x1 - x0) / 2, (z1 - z0) / 2]
  const o = squared(hx, hz, r, 3)
  return board(o, [[0, y - 0.01], [0, y + 0.004], [0.004, y + 0.008], [rim, y + 0.008], [rim + 0.006, y], [rim + 0.02, y - deep * 0.85], [rim + 0.045, y - deep]], { soft: true }).place([(x0 + x1) / 2, 0, (z0 + z1) / 2]) // prettier-ignore
}
type Unit = 'sink' | 'stove' | 'drawers' | 'doors' | 'open' | 'fridge'
/** A run of kitchen cupboards along a wall: its units from the left. */
export function counter(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = a.h
  const n = Math.max(1, Math.round(a.w / 0.6))
  const w = a.w / n
  const d = b.d.of('units')
  const units: Unit[] = Array.from({ length: n }, () => d.pick<Unit>(['drawers', 'doors', 'doors', 'open']))
  const sink = Math.floor((n - 1) / 2)
  if (n > 1) units[sink] = 'sink'
  if (n > 2) units[sink + (n > 5 ? 2 : 1)] = 'stove'
  const face = hz - 0.03
  const base = 0.09
  b.put(plank(-hx + 0.01, hx - 0.01, 0, base + 0.004, -hz, face - 0.05, 0), D.frame, { tone: 0.5 })
  const under = y - 0.036
  const holes: { x0: number; x1: number; z0: number; z1: number }[] = []
  units.forEach((u, k) => {
    const [x0, x1] = [-hx + k * w, -hx + (k + 1) * w]
    const m = (x0 + x1) / 2
    if (u === 'stove' || u === 'sink') b.mark('stand', [m, 0, hz + 0.35], { turn: Math.PI, act: u === 'sink' ? 'wash' : d.of('cooks').pick(['stir', 'fry', 'taste']), room: [0.3, 0.3] })
    if (u === 'stove') {
      // an oven under four rings
      const c = D.look.id === 'cottage' || D.look.id === 'play' || D.look.id === 'mediterranean' ? WHITE : D.look.id === 'modern' || D.look.id === 'scandi' ? steel : black
      b.put(plank(x0 + 0.004, x1 - 0.004, base, under + 0.03, -hz, face + 0.002, 0.004, 'z'), c)
      b.put(plank(x0 + 0.03, x1 - 0.03, base + 0.06, under - 0.13, face - 0.004, face + 0.02, 0.006, 'z', true), c, { tone: 0.94 })
      b.put(plank(x0 + 0.09, x1 - 0.09, base + 0.14, under - 0.22, face + 0.016, face + 0.023, 0), { is: 'glass', c: hex('#3c3f42') })
      b.put(rod([x0 + 0.07, under - 0.16, face + 0.045], [x1 - 0.07, under - 0.16, face + 0.045], 0.009, { seg: 6 }), D.metal)
      for (const s of [-1, 1]) b.put(rod([m + s * (w / 2 - 0.1), under - 0.16, face + 0.012], [m + s * (w / 2 - 0.1), under - 0.16, face + 0.045], 0.006, { seg: 5 }), D.metal)
      for (let q = 0; q < 4; q++) b.put(turned([[0.019, -0.003], [0.017, 0.014], [0, 0.016]], 8).place([0, 0, 0], [Math.PI / 2, 0, 0]), q === 3 ? D.metal : c === black ? D.metal : black, { at: [x0 + w * (0.2 + q * 0.2), under - 0.055, face + 0.002] }) // prettier-ignore
      b.put(plank(x0 + 0.002, x1 - 0.002, under + 0.02, y + 0.008, -hz, hz, 0.004), c === black ? c : steel, { tone: 0.95 })
      for (const [px, pz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const at: V3 = [m + px * w * 0.23, y + 0.008, pz * hz * 0.45]
        b.put(turned([[0.075, -0.001], [0.075, 0.006], [0.03, 0.005], [0.028, 0.012], [0, 0.013]], b.seg(12)), black, { at }) // prettier-ignore
        for (const t of [0, 1]) b.put(plankAt(0, 0.015, 0, t ? 0.004 : 0.085, 0.004, t ? 0.085 : 0.004, 0), D.dark, { at })
      }
      if (a.dressed) pan(b, D, [m - w * 0.23, y + 0.026, -hz * 0.45], b.d.of('pan').yes(0.5))
      if (a.dressed && b.d.of('kettle').yes(0.6)) kettle(b, D, [m + w * 0.23, y + 0.026, hz * 0.42])
      return
    }
    if (u === 'open') {
      for (const s of [x0, x1]) b.put(plank(s === x0 ? s : s - 0.018, s === x0 ? s + 0.018 : s, base, under + 0.002, -hz, face + 0.012, 0.003, 'z'), D.frame, { up: true })
      b.put(plank(x0 + 0.01, x1 - 0.01, base, under, -hz, -hz + 0.02, 0), D.frame, { tone: 0.5 })
      for (const h of [base, base + (under - base) * 0.5]) {
        b.put(plank(x0 + 0.01, x1 - 0.01, h, h + 0.018, -hz + 0.01, face, 0.003, 'z', true), D.frame, { tone: 0.88 })
        if (a.dressed) dress(b, D, b.d.of(`open ${k} ${h}`), 'kitchen', { x0: x0 + 0.05, x1: x1 - 0.05, z0: -0.02, z1: face - 0.02, y: h + 0.018, high: 0.26 }, 2)
      }
      return
    }
    carcass(b, D, x0, x1, base, under + 0.002, -hz, face)
    if (u === 'sink') {
      const farm = ['rustic', 'cottage', 'classic', 'mediterranean', 'royal'].includes(D.look.id)
      const [p, q] = [m - Math.min(0.27, w * 0.44), m + Math.min(0.27, w * 0.44)]
      const basin = farm ? WHITE : steel
      const z0 = -hz + 0.13
      const z1 = farm ? hz + 0.012 : hz - 0.09
      holes.push({ x0: p + 0.004, x1: q - 0.004, z0: z0 + 0.004, z1: farm ? hz - 0.001 : z1 - 0.004 })
      if (farm) b.put(plank(p, q, y - 0.21, y - 0.006, hz - 0.045, hz + 0.012, 0.008, 'z', true), basin)
      b.put(trough(p, q, z0, z1, y, 0.17, farm ? 0.026 : 0.014, farm ? 0.03 : 0.045), basin)
      tap(b, D, [m, y - 0.001, -hz + 0.07])
      const top = farm ? y - 0.21 : under - 0.004
      const half = (x0 + x1) / 2
      front(b, D, x0 + 0.004, half, base + 0.006, top, face, { hand: 'r', kind: D.door === 'glass' ? 'framed' : D.door })
      front(b, D, half, x1 - 0.004, base + 0.006, top, face, { hand: 'l', kind: D.door === 'glass' ? 'framed' : D.door })
    } else if (u === 'drawers') {
      const h = under - 0.004 - base - 0.006
      for (const [s, t] of [
        [0, 0.4],
        [0.4, 0.78],
        [0.78, 1],
      ])
        drawer(b, D, x0 + 0.004, x1 - 0.004, base + 0.006 + h * s, base + 0.006 + h * t, face, a.d - 0.06, {
          kind: D.door === 'framed' || D.door === 'glass' ? 'framed' : D.door === 'fluted' ? 'fluted' : 'flat',
        })
    } else {
      const t = under - 0.17
      front(b, D, x0 + 0.004, x1 - 0.004, t, under - 0.004, face, { hand: 'm', kind: 'flat' })
      front(b, D, x0 + 0.004, x1 - 0.004, base + 0.006, t, face, { hand: k % 2 ? 'l' : 'r', kind: D.door === 'glass' ? 'framed' : D.door })
    }
  })
  // the worktop between the stoves
  let from = 0
  for (let k = 0; k <= n; k++)
    if (k === n || units[k] === 'stove') {
      if (k > from) {
        const [x0, x1] = [-hx + from * w - (from === 0 ? 0.01 : 0), -hx + k * w + (k === n ? 0.01 : 0)]
        worktop(
          b,
          D,
          x0,
          x1,
          y,
          -hz,
          hz,
          holes.filter((h) => h.x0 > x0 && h.x1 < x1),
        )
      }
      from = k + 1
    }
  units.forEach((u, k) => {
    if (u === 'stove' || u === 'sink') return
    const [x0, x1] = [-hx + k * w, -hx + (k + 1) * w]
    b.mark('top', [(x0 + x1) / 2, y, 0], { room: [w / 2 - 0.03, hz - 0.04] })
    if (a.dressed) dress(b, D, b.d.of(`on ${k}`), 'kitchen', { x0: x0 + 0.04, x1: x1 - 0.04, z0: -hz + 0.03, z1: hz - 0.12, y, high: 0.34 }, n > 3 ? 1 : 2)
  })
  b.solid(-hx, hx, 0, y, -hz, hz)
}
function pan(b: Bench, D: Design, at: V3, pot: boolean, open = false) {
  const f: Finish = pot ? { is: 'glaze', c: hex(D.plan.accent) } : D.metal
  const r = 0.095
  const h = pot ? 0.1 : 0.04
  b.put(turned([[r * 0.9, 0], [r, 0.01], [r * 1.02, h], [r * 0.96, h], [r * 0.94, 0.014], [0, 0.012]], b.seg(12)), f, { at }) // prettier-ignore
  if (pot) {
    // (open: what cooks in it is seen, and may be salted)
    if (open) b.put(turned([[r * 0.95, h * 0.7], [r * 0.4, h * 0.74], [0, h * 0.74]], b.seg(12)), { is: 'glaze', c: hex('#c9702c') }, { at }) // prettier-ignore
    else b.put(turned([[r * 0.99, h - 0.003], [r * 1.05, h + 0.002], [r * 1.02, h + 0.008], [r * 0.5, h + 0.028], [0.012, h + 0.032], [0.016, h + 0.046], [0, h + 0.05]], b.seg(12)), f, { at, tone: 0.92 }) // prettier-ignore
    for (const s of [-1, 1]) b.put(pipe([[s * r * 0.84, h * 0.75, -0.03], [s * (r + 0.032), h * 0.78, 0], [s * r * 0.84, h * 0.75, 0.03]], 0.007, 5), f, { at }) // prettier-ignore
  } else b.put(rod([r * 0.52, 0.026, r * 0.52], [r * 1.75, 0.055, r * 1.75], 0.008, { seg: 5, to: 0.011 }), D.dark, { at })
}
function kettle(b: Bench, D: Design, at: V3) {
  const f: Finish = { is: 'glaze', c: hex(D.plan.cloth) }
  b.put(turned([[0.08, 0], [0.09, 0.02], [0.085, 0.075], [0.05, 0.125], [0.018, 0.13], [0.016, 0.145], [0, 0.15]], b.seg(12)), f, { at }) // prettier-ignore
  b.put(
    pipe(
      [
        [0.06, 0.05, 0],
        [0.115, 0.085, 0],
        [0.13, 0.13, 0],
      ],
      [0.019, 0.013, 0.01],
      6,
    ),
    f,
    { at },
  )
  b.put(pipe(curve([[-0.045, 0.1, 0], [-0.055, 0.19, 0], [0.03, 0.205, 0], [0.042, 0.108, 0]], 2), 0.0065, 5), D.metal, { at }) // prettier-ignore
}
/** A run of cupboards on the wall, or a shelf and hooks. */
function wallCupboards(b: Bench, D: Design, a: Ask) {
  const hx = a.w / 2
  const n = Math.max(1, Math.round(a.w / 0.48))
  const over = D.look.cornice >= 0.35 ? 0.03 + 0.05 * D.look.cornice : 0.024
  const top = a.h - over
  const w = (2 * hx - 0.016) / n
  const bay = (k: number): [number, number] => [-hx + 0.008 + k * w, -hx + 0.008 + (k + 1) * w]
  carcass(b, D, -hx, hx, 0, top, 0, a.d - 0.018, D.frame, 0.02, b.ajar >= 0 && b.ajar < n ? bay(b.ajar) : undefined)
  for (let k = 0; k < n; k++) {
    const [x0, x1] = bay(k)
    door(b, D, x0, x1, 0.008, top - 0.006, a.d - 0.018, { hand: k < n / 2 ? 'r' : 'l', low: true }, (q) => {
      // a shelf, and what is kept on it and under it
      const [p, r, mid] = [Math.max(x0, -hx + 0.02) + 0.005, Math.min(x1, hx - 0.02) - 0.005, top / 2]
      q.put(plank(p - 0.002, r + 0.002, mid - 0.016, mid, 0.008, a.d - 0.03, 0.002, 'z', true), D.frame, { tone: 0.8 })
      for (const [j, y] of [0.02, mid].entries()) dress(q, D, b.d.of(`kept ${k} ${j}`), 'kitchen', { x0: p + 0.015, x1: r - 0.015, z0: 0.03, z1: a.d - 0.05, y, high: top / 2 - 0.06 }, 2, KEPT)
      return [(p + r) / 2, 0.1, a.d - 0.09]
    })
  }
  cornice(b, D, -hx, hx, top, 0, a.d - 0.018)
  b.mark('wall', [0, 0, 0], { turn: 0 }).solid(-hx, hx, 0, a.h, 0, a.d)
}
function fridge(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const round = D.soft > 0.3 || ['rustic', 'classic', 'sixties', 'cottage'].includes(D.look.id)
  const f: Finish =
    D.look.id === 'industrial' || (D.look.id === 'japanese' && !round) ? steel : { is: 'glaze', c: hex(round && D.look.id !== 'modern' && D.look.id !== 'royal' ? D.plan.accent : '#eceae4') }
  const r = round ? 0.07 : 0.012
  b.put(plank(-hx + 0.04, hx - 0.04, 0, 0.05, -hz + 0.04, hz - 0.08, 0), D.dark)
  const body = (y0: number, y1: number, z0: number, z1: number, e: number) =>
    skin([[e, z0], [0, z0 + e], [0, z1 - e], [e * 0.3, z1 - e * 0.3], [e, z1]].map(([i, z]) => squared(hx - i, (y1 - y0) / 2 - i, r, 4)(0).map(([x, y]): V3 => [x, (y0 + y1) / 2 + y, z])), {}) // prettier-ignore
  const split = a.h > 1.3 ? a.h - 0.46 : 0
  const doors: [number, number][] = split ? [[0.055, split - 0.004], [split + 0.004, a.h - 0.004]] : [[0.055, a.h - 0.004]] // prettier-ignore
  const [back, face] = [-hz, hz - 0.075]
  // (its big door open: the case is hollow behind it, white within, with its shelves and what is cold)
  const [low, high, wall] = [doors[0][0] + 0.05, doors[0][1] - 0.03, 0.04]
  const ring = (i: number, y0: number, y1: number, z: number, round = r) => squared(hx - i, (y1 - y0) / 2, round, 4)(0).map(([x, y]): V3 => [x, (y0 + y1) / 2 + y, z])
  if (b.ajar !== 0) b.put(body(0.045, a.h, back, face, 0.012), f, { tone: 0.93 })
  else b.put(skin([[0.012, back], [0, back + 0.012], [0, face - 0.012], [0.0036, face - 0.0036], [0.012, face]].map(([i, z]) => ring(i, 0.045 + i, a.h - i, z)).concat([ring(wall, low, high, face, 0.012), ring(wall, low, high, back + wall, 0.012)]), {}), f, { tone: 0.93 }) // prettier-ignore
  const within = (q: Bench): V3 => {
    const [p, t] = [wall + 0.0006, 0.004]
    const [x0, x1, z0, z1] = [-hx + p + t, hx - p - t, back + p + t, face - 0.002]
    q.put(skin([ring(p, low + 0.0006, high - 0.0006, back + p, 0.012), ring(p, low + 0.0006, high - 0.0006, z1, 0.012), ring(p + t, low + 0.0006 + t, high - 0.0006 - t, z1, 0.012), ring(p + t, low + 0.0006 + t, high - 0.0006 - t, back + p + t, 0.012)], {}), WHITE, { shade: (_x, _y, z) => 0.8 + 0.2 * Math.min(1, Math.max(0, (z - z0) / (z1 - z0))) }) // prettier-ignore
    const n = high - low > 0.9 ? 3 : 2
    const d = b.d.of('cold')
    const floors = Array.from({ length: n + 1 }, (_, k) => low + t + ((high - low - 2 * t) * k) / (n + 1))
    for (const [k, y] of floors.entries()) {
      if (k) q.put(plank(x0 - 0.002, x1 + 0.002, y - 0.006, y, z0 - 0.002, z1 - 0.04, 0.002, 'z', true), WHITE, { tone: 0.9 })
      dress(q, D, d.of(k), 'kitchen', { x0: x0 + 0.02, x1: x1 - 0.02, z0: z0 + 0.03, z1: z1 - 0.07, y, high: (high - low) / (n + 1) - 0.05 }, 2, COLD)
    }
    return [0, floors[n - 1] + 0.07, z1 - 0.1]
  }
  for (const [k, [y0, y1]] of doors.entries()) {
    const leaf = (q: Bench) => {
      q.put(body(y0, y1, face - 0.002, hz, 0.02), f)
      const y = y1 - y0 > 0.7 ? y1 - 0.24 : (y0 + y1) / 2
      q.put(rod([-hx + 0.075, y - 0.13, hz + 0.028], [-hx + 0.075, y + 0.13, hz + 0.028], 0.011, { seg: 7 }), D.metal)
      for (const s of [-1, 1]) q.put(rod([-hx + 0.075, y + s * 0.1, hz - 0.004], [-hx + 0.075, y + s * 0.1, hz + 0.028], 0.007, { seg: 5 }), D.metal)
      return { at: [-hx + 0.075, y, hz + 0.028] as V3, along: [0, 1, 0] as V3, thick: 0.022, half: 0.09 }
    }
    // (the big one opens, on hinges at its right)
    if (k) leaf(b)
    else b.opens({ hinge: [hx - 0.01, y0, face], swing: 1.75 }, leaf, within)
  }
  // (what is on the big door goes with it)
  const on = (y: number) => (b.leaf && y < doors[0][1] ? b.leaf : b)
  on(a.h - 0.1).put(plankAt(hx - 0.13, a.h - 0.1, hz + 0.002, 0.05, 0.011, 0.004, 0.003, 'z'), D.metal)
  if (a.dressed) {
    // a child's drawing and two magnets
    const d = b.d.of('notes')
    const y = (split || a.h) - 0.42
    on(y).put(plankAt(0, 0, 0, 0.075, 0.1, 0.0016, 0), { is: 'glaze', of: 'paper', c: hex('#f8f2e0') }, { at: [0.06, y, hz + 0.0008], turn: [0, 0, d.in(-0.12, 0.12)] })
    on(y).put(plankAt(0, 0, 0, 0.03, 0.022, 0.0016, 0), { is: 'glaze', of: 'paper', c: hex(D.plan.cloth) }, { at: [0.05, y - 0.02, hz + 0.0026] })
    on(y).put(turned([[0.02, 0], [0, 0.002]], 8), { is: 'glaze', c: hex('#f0b43c') }, { at: [0.09, y + 0.04, hz + 0.0022], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
    on(y).put(turned([[0.011, 0], [0.01, 0.007], [0, 0.008]], 8), { is: 'glaze', c: hex('#d8452f') }, { at: [0.06, y + 0.088, hz + 0.001], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  }
  b.solid(-hx, hx, 0, a.h, -hz, hz)
}
/** An island: cupboards one side, a place for stools the other. */
function island(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = a.h
  const face = hz - 0.05
  const back = -hz + 0.26
  b.put(plank(-hx + 0.05, hx - 0.05, 0, 0.09, back + 0.03, face - 0.05, 0), D.frame, { tone: 0.5 })
  carcass(b, D, -hx + 0.03, hx - 0.03, 0.085, y - 0.036, back, face)
  const n = Math.max(2, Math.round(a.w / 0.5))
  const w = (2 * hx - 0.08) / n
  for (let k = 0; k < n; k++) {
    const [x0, x1] = [-hx + 0.04 + k * w, -hx + 0.04 + (k + 1) * w]
    if (k % 2 && n > 2) for (let q = 0; q < 3; q++) front(b, D, x0, x1, 0.095 + q * 0.253, 0.095 + (q + 1) * 0.253, face, { hand: 'm', kind: D.door === 'framed' ? 'framed' : 'flat' })
    else front(b, D, x0, x1, 0.095, y - 0.042, face, { hand: k < n / 2 ? 'r' : 'l', kind: D.door === 'glass' ? 'framed' : D.door })
  }
  // panels on its other side
  for (let k = 0; k < n; k++) b.put(board(squared(w / 2 - 0.02, (y - 0.2) / 2, 0), [[0, 0], [0.004, 0.008], [0.03, 0.008], [0.036, 0.002]], { edges: [0, 2] }), D.frame, { at: [-hx + 0.04 + (k + 0.5) * w, 0.09 + (y - 0.13) / 2, back + 0.001], turn: [-Math.PI / 2, 0, 0] }) // prettier-ignore
  worktop(b, D, -hx, hx, y, -hz, hz)
  for (const s of [-1, 1]) b.put(post(s * (hx - 0.06), -hz + 0.05, 0, y - 0.034, 0.03, 0.03), D.leg, { up: true })
  b.mark('top', [0, y, 0], { room: [hx - 0.05, hz - 0.05] }).solid(-hx, hx, 0, y, -hz, hz)
  if (a.dressed) dress(b, D, b.d.of('dress'), 'kitchen', { x0: -hx + 0.06, x1: hx - 0.06, z0: -hz + 0.08, z1: hz - 0.08, y }, 3)
}

// ───────────────────────────── fire ─────────────────────────────

export const flame = (b: Bench, at: V3, s: number) => {
  for (const [k, [x, z, h]] of [[0, 0, 1], [-0.07, 0.02, 0.62], [0.075, 0.01, 0.7], [0.03, 0.04, 0.45]].entries())
    b.put(turned([[0, -0.02], [0.042, 0.03], [0.05, 0.08], [0.026, 0.16], [0, 0.24]].map(([r, y]): [number, number] => [r * s * (0.6 + 0.4 * h), y * s * h]), 6).place([at[0] + x * s, at[1], at[2] + z * s], [0, 0, x * 1.6]), { is: 'glow', of: 'none', c: hex(k === 0 ? '#ff9a3c' : k === 3 ? '#ffe07a' : '#ffb84a') }) // prettier-ignore
}
export const logs = (b: Bench, at: V3, w: number) => {
  const bark: Finish = { is: 'wood', of: 'bark', c: hex('#5a3d2a') }
  for (const [x, y, z, t] of [[-0.02, 0.035, 0.045, 0.12], [0.02, 0.035, -0.045, -0.1], [0, 0.092, 0, 0.3]]) b.put(rod([-w, 0, 0], [w, 0, 0], 0.036, { seg: 7 }), bark, { at: [at[0] + x, at[1] + y, at[2] + z], turn: [0, t, 0], plain: true }) // prettier-ignore
}
/** A hearth: a chimney piece round a dark mouth, its fire lit. */
function fireplace(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const z1 = hz - 0.03
  const id = D.look.id
  const rough = id === 'rustic' || id === 'mediterranean' || id === 'industrial' || id === 'bamboo' || id === 'cottage'
  const c = b.d.of('stone').pick(rough ? ['#b9a88e', '#a99a86', '#c7b594'] : ['#ece5d8', '#dcd2c2', '#8f938c'])
  const stone: Finish = { is: 'stone', of: id === 'industrial' ? 'brick' : 'stone', c: id === 'industrial' ? hex('#a5583e') : hex(c), c2: hex('#a99f92') }
  const mouth = Math.min(0.42, hx * 0.62)
  const high = Math.min(0.72, a.h * 0.6)
  const deep = z1 - 0.32
  const soot: Finish = { is: 'stone', c: hex('#2b2522') }
  const d = b.d.of('stones')
  if (rough) {
    // laid stones, each its own
    const row = id === 'industrial' ? 0.1 : 0.15
    const lay = (x0: number, x1: number, y0: number, y1: number, front_: number) => {
      const n = Math.max(1, Math.round((y1 - y0) / row))
      for (let k = 0; k < n; k++) {
        const [p, q] = [y0 + ((y1 - y0) * k) / n, y0 + ((y1 - y0) * (k + 1)) / n]
        const m = Math.max(1, Math.round((x1 - x0) / (row * 1.7) + (k % 2 ? 0.5 : 0)))
        let x = x0
        for (let i = 0; i < m; i++) {
          const next = i === m - 1 ? x1 : x0 + ((x1 - x0) * (i + 1 + d.bell() * 0.22 - (k % 2 ? 0.25 : 0))) / m
          b.put(plank(x + 0.003, next - 0.003, p + 0.003, q - 0.003, front_ - 0.05, front_ + d.in(-0.006, 0.012), id === 'industrial' ? 0 : 0.012, 'z', true), stone, { tone: d.in(0.8, 1.14) })
          x = next
        }
      }
    }
    const ch = a.h - 0.07
    for (const s of [-1, 1]) {
      b.put(plank(s < 0 ? -hx + 0.004 : mouth, s < 0 ? -mouth : hx - 0.004, 0, ch, -hz, z1 - 0.012, 0), stone, { tone: 0.62 })
      if (s < 0) lay(-hx, -mouth, 0, ch, z1)
      else lay(mouth, hx, 0, ch, z1)
    }
    b.put(plank(-mouth - 0.01, mouth + 0.01, high + 0.02, ch, -hz, z1 - 0.012, 0), stone, { tone: 0.62 })
    if (id === 'rustic' || id === 'bamboo') {
      b.put(plankAt(0, high + 0.05, z1 - 0.05, mouth + 0.1, 0.055, 0.07, 0.01, 'z'), D.wood)
      if (ch - high - 0.11 > 0.05) lay(-mouth, mouth, high + 0.108, ch, z1)
    } else {
      // an arch of cut stones over it
      const n = 7
      for (let k = 0; k < n; k++) {
        const x = -mouth + ((2 * mouth) / n) * k
        const lift = (u: number) => 0.05 * (1 - (u / mouth) ** 2)
        b.put(
          plank(x + 0.003, x + (2 * mouth) / n - 0.003, high - 0.045, high + 0.095, z1 - 0.06, z1 + 0.014, 0.01, 'z', true).warp((u, v, w) => [u, v + lift(u), w]),
          stone,
          { tone: k % 2 ? 1.08 : 0.9 },
        )
      }
      if (ch - high - 0.15 > 0.05) lay(-mouth, mouth, high + 0.15, ch, z1)
    }
    b.put(plank(-hx - 0.05, hx + 0.05, ch - 0.002, a.h, -hz, hz + 0.04, 0.01), id === 'industrial' || id === 'mediterranean' ? stone : D.wood, { tone: 0.9 })
  } else {
    // a carved chimney piece: two pilasters, a frieze, a shelf
    const f: Finish =
      id === 'classic' && d.yes(0.4)
        ? D.wood
        : id === 'modern' || id === 'scandi' || id === 'japanese'
          ? { ...stone, c: hex(id === 'japanese' ? '#74736c' : '#eee9de') }
          : D.frame.is === 'paint'
            ? D.frame
            : stone
    const up = { up: true }
    for (const s of [-1, 1]) {
      b.put(plank(s < 0 ? -hx : mouth, s < 0 ? -mouth : hx, 0, a.h - 0.05, -hz, z1, 0.006, 'z', true), f, up)
      if (D.look.cornice > 0.3) {
        const x = s * (mouth + (hx - mouth) / 2)
        const w = (hx - mouth) / 2 - 0.025
        b.put(plank(x - w, x + w, 0.1, high + 0.06, z1 - 0.004, z1 + 0.022, 0.008, 'z', true), f, { ...up, tone: 1.03 })
        for (const y of [0.05, high + 0.09]) b.put(plankAt(x, y, z1 + 0.012, w + 0.012, y < 0.2 ? 0.05 : 0.03, 0.024, 0.006, 'z'), f)
      }
    }
    b.put(plank(-mouth - 0.004, mouth + 0.004, high, a.h - 0.05, -hz, z1, 0.006, 'z', true), f)
    if (D.look.cornice > 0.5) b.put(rail(steps(-mouth * 0.8, mouth * 0.8, 12), (x) => [high + 0.09 - 0.05 * Math.cos((x / mouth) * 7) ** 2, high + 0.15, z1 - 0.004, z1 + 0.014], 0.004), id === 'royal' ? D.metal : f, { tone: 1.04 }) // prettier-ignore
    b.put(board(squared(hx + 0.05, hz + 0.02), [[0.045, 0], [0.04, 0.014], [0.012, 0.026], [0, 0.034], [0, 0.05], [0.005, 0.055]], { edges: [4] }), f, { at: [0, a.h - 0.055, 0.02] }) // prettier-ignore
    if (id === 'deco')
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.put(plankAt(s * (mouth + 0.03 + k * 0.035), (a.h - 0.06) / 2, z1 + 0.006, 0.009, (a.h - 0.08) / 2, 0.008, 0.003, 'z'), D.metal, up)
  }
  // the dark behind
  b.put(plank(-mouth - 0.006, mouth + 0.006, 0, high + 0.05, -hz, deep - 0.02, 0), soot)
  for (const s of [-1, 1]) b.put(plankAt(s * (mouth + 0.002), high / 2, (deep + z1) / 2 - 0.02, 0.005, high / 2, (z1 - deep) / 2, 0), soot, { tone: 1.25 })
  b.put(plank(-mouth, mouth, high + 0.02, high + 0.03, deep - 0.03, z1 - 0.03, 0), soot)
  b.put(plank(-hx - 0.02, hx + 0.02, 0, 0.04, deep - 0.03, hz + 0.26, 0.008), stone, { tone: rough ? 0.86 : 0.94 })
  logs(b, [0, 0.055, deep + 0.13], mouth * 0.62)
  for (const s of [-1, 1]) {
    b.put(plankAt(s * mouth * 0.42, 0.05, deep + 0.13, 0.008, 0.014, 0.12, 0), D.dark) // prettier-ignore
    b.put(rod([s * mouth * 0.42, 0.036, deep + 0.245], [s * mouth * 0.42, 0.17, deep + 0.245], 0.0085, { seg: 5 }), D.dark) // prettier-ignore
  }
  flame(b, [0, 0.13, deep + 0.13], 1.05)
  b.mark('light', [0, 0.3, deep + 0.2]).mark('top', [0, a.h, 0], { room: [hx, hz - 0.02] })
  b.solid(-hx, hx, 0, a.h, -hz, hz)
  if (a.dressed) dress(b, D, b.d.of('dress'), 'living', { x0: -hx + 0.03, x1: hx - 0.03, z0: -hz + 0.02, z1: hz - 0.01, y: a.h, high: 0.4 }, 4)
}
/** An iron stove on its legs, a pipe up from it. */
function ironStove(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f: Finish = { is: 'metal', c: hex(b.d.of('iron').pick(['#3d3c3b', '#3d3c3b', '#35524e', '#6e3a30'])) }
  const top = Math.min(0.82, a.h * 0.46)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(sweep([[x * (hx + 0.01), 0, z * (hz + 0.005)], [x * (hx - 0.02), 0.05, z * (hz - 0.02)], [x * (hx - 0.05), 0.15, z * (hz - 0.05)]], (_, t) => circle(0.016 + 0.014 * t, 6), { round: true, up: [0, 0, 1] }), f) // prettier-ignore
  b.put(plank(-hx, hx, 0.13, top - 0.02, -hz, hz, 0.02), f)
  b.put(board(squared(hx + 0.03, hz + 0.03, 0.03, 3), [[0.01, 0], [0, 0.008], [0, 0.024], [0.008, 0.032]]), f, { at: [0, top - 0.024, 0], tone: 1.12 }) // prettier-ignore
  b.put(board(squared(hx + 0.015, hz + 0.015, 0.02, 2), [[0.008, 0], [0, 0.008], [0, 0.02], [0.01, 0.028]]), f, { at: [0, 0.12, 0], tone: 1.1 }) // prettier-ignore
  // its door, the fire behind the bars
  const [w, y0, y1] = [hx * 0.66, 0.24, top - 0.12]
  b.put(plank(-w, w, y0, y1, hz - 0.004, hz + 0.018, 0.008, 'z', true), f, { tone: 1.15 })
  b.put(plank(-w + 0.045, w - 0.045, y0 + 0.05, y1 - 0.05, hz + 0.012, hz + 0.02, 0), { is: 'glow', of: 'none', c: hex('#ff9c40') })
  for (let k = 1; k < 5; k++) b.put(plankAt(-w + 0.045 + ((2 * w - 0.09) * k) / 5, (y0 + y1) / 2, hz + 0.021, 0.006, (y1 - y0) / 2 - 0.045, 0.004, 0), f)
  handle(b, { ...D, metal: { is: 'metal', c: hex('#c39a4c') } }, 'knob', w - 0.018, (y0 + y1) / 2, hz + 0.016)
  // a rail round it, a kettle or a pan on it
  b.put(pipe([[-hx, top - 0.1, hz - 0.002], [-hx, top - 0.1, hz + 0.06], [hx, top - 0.1, hz + 0.06], [hx, top - 0.1, hz - 0.002]], 0.007, 5), { is: 'metal', c: hex('#c39a4c') }) // prettier-ignore
  const pz = -hz * 0.35
  b.put(rod([0, top, pz], [0, a.h, pz], 0.06, { seg: b.seg(12) }), f)
  for (const y of [top + 0.02, top + (a.h - top) * 0.6]) b.put(turned([[0.06, -0.02], [0.07, -0.012], [0.07, 0.012], [0.06, 0.02]], b.seg(12)), f, { at: [0, y, pz], tone: 1.2 }) // prettier-ignore
  if (a.dressed) {
    if (hx > 0.28) {
      kettle(b, D, [-hx * 0.58, top + 0.008, hz * 0.36])
      pan(b, D, [hx * 0.55, top + 0.008, hz * 0.3], true, true)
    } else kettle(b, D, [0, top + 0.008, hz * 0.5])
  }
  b.mark('light', [0, (y0 + y1) / 2, hz + 0.1]).solid(-hx, hx, 0, top, -hz, hz)
}

// ───────────────────────────── the bathroom ─────────────────────────────

function bath(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const free = D.look.id !== 'japanese' && D.look.id !== 'industrial'
  const feet = D.look.cornice > 0.4
  const wood = D.look.id === 'japanese'
  const tint = b.d.of('tint').yes(0.45) && !wood ? { is: 'glaze' as const, c: hex(D.plan.paint === '#f1ece0' ? D.plan.cloth : D.plan.paint) } : WHITE
  const n = b.fine ? 28 : 22
  const ring = (k: number, y: number, slope = 0): V3[] =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2
      const q = Math.pow(Math.abs(Math.cos(t)) ** 3 + Math.abs(Math.sin(t)) ** 3, -1 / 3)
      const x = Math.cos(t) * q
      // one end higher: the head's
      return [x * (hx - k), y + slope * Math.max(0, -x) ** 2.5, Math.sin(t) * q * (hz - k)]
    })
  const up = free && b.d.of('slipper').yes(0.6) ? 0.11 : 0
  const y0 = feet ? 0.12 : 0
  if (wood || D.look.id === 'industrial') {
    // a tub of staves, or one boxed in boards
    const f = D.wood
    b.put(board(squared(hx, hz, 0.06, 4), [[0.004, 0], [0, 0.004], [0, h - 0.03], [0.004, h - 0.026], [0.07, h - 0.026], [0.074, h - 0.1]]), f, { up: true }) // prettier-ignore
    b.put(board(squared(hx + 0.02, hz + 0.02, 0.07, 4), [[0.004, 0], [0, 0.006], [0, 0.03], [0.006, 0.036], [0.085, 0.036], [0.09, 0.03], [0.1, -0.1]], { caps: [false, false] }), wood ? f : D.frame, { at: [0, h - 0.036, 0], tone: 1.05 }) // prettier-ignore
    b.put(board(squared(hx - 0.07, hz - 0.07, 0.04, 4), [[0, -0.02], [0, 0]]), { is: 'glaze', of: 'none', c: hex('#a9d4d8') }, { at: [0, h - 0.036, 0] }) // prettier-ignore
  } else {
    const foot = feet ? 0.2 : 0.12
    const rings = [ring(foot, y0), ring(foot * 0.55, y0 + (h - y0) * 0.16), ring(0.035, y0 + (h - y0) * 0.6, up * 0.3), ring(0.012, h - 0.03, up), ring(0, h - 0.02, up), ring(0, h - 0.004, up), ring(0.012, h, up), ring(0.042, h, up), ring(0.052, h - 0.012, up), ring(0.09, h - 0.12, up * 0.3), ring(0.1, h - 0.16)] // prettier-ignore
    // (white within, whatever it is painted without)
    b.own(
      skin(rings).paint((_x, _y, _z, k) => (k >= n * 6 ? WHITE.c : tint.c), 0),
      'hard',
      'glaze',
    )
    b.put(board((i) => ring(0.086 + i, 0).map(([x, , z]): [number, number] => [x, z]), [[0, -0.03], [0, 0]]), { is: 'glaze', of: 'none', c: hex('#a9d4d8') }, { at: [0, h - 0.125, 0] }) // prettier-ignore
    if (feet) for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(sweep(curve([[x * (hx - 0.25), 0.25, z * (hz - 0.21)], [x * (hx - 0.14), 0.12, z * (hz - 0.1)], [x * (hx - 0.18), 0.05, z * (hz - 0.13)], [x * (hx - 0.14), 0.016, z * (hz - 0.09)]], 2), (_, t) => circle(0.036 - 0.014 * Math.sin(t * 3.1), 6), { round: true, up: [0, 0, 1] }), D.metal) // prettier-ignore
  }
  // foam
  if (a.dressed) {
    const d = b.d.of('foam')
    for (let k = 0; k < 5; k++) b.put(turned([[0, -0.03], [0.06, -0.01], [0.055, 0.03], [0, 0.052]], 7), { ...WHITE, of: 'none' }, { at: [-hx * 0.5 + d.in(-0.12, 0.2), h - (wood || !free ? 0.036 : 0.12), d.in(-0.12, 0.12)], scale: d.in(0.7, 1.2) }) // prettier-ignore
    // a towel over its side
    const pz = hz + 0.004
    b.put(towel([[h - 0.09, pz - 0.075], [h + 0.006, pz - 0.05], [h + 0.012, pz - 0.02], [h - 0.004, pz + 0.004], [h - 0.12, pz], [h - 0.27, pz - 0.02]], 0.14), D.cloth.is === 'leather' ? D.accent : D.cloth, { at: [hx * 0.2, 0, 0] }) // prettier-ignore
  }
  tap(b, D, [hx - 0.03, h - 0.001, 0], { tall: 0.17, reach: 0.0001, along: true })
  b.put(pipe([[hx - 0.03, h + 0.13, 0], [hx - 0.1, h + 0.16, 0], [hx - 0.17, h + 0.135, 0], [hx - 0.175, h + 0.1, 0]], 0.011, 6), D.metal) // prettier-ignore
  b.solid(-hx, hx, 0, h, -hz, hz).mark('sit', [-hx * 0.3, h - 0.3, 0], { turn: Math.PI / 2, room: [0.3, 0.25] })
}
const towel = (path: [number, number][], hw: number) => thrown(path, hw, { nx: 4, thick: 0.012, mark: (_i, k) => k === 4 })
/** A basin: on a cupboard, on a foot, or on a stand. */
function basin(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const how = a.w < 0.56 ? 'foot' : b.d.of('how').pick(['case', 'case', 'stand'])
  if (how === 'foot') {
    b.put(turned([[0.13, 0], [0.13, 0.02], [0.08, 0.06], [0.065, 0.3], [0.09, h - 0.12]], b.seg(14)).place([0, 0, -hz * 0.35], [0, 0, 0], [1, 1, 0.8]), WHITE) // prettier-ignore
    b.put(board(squared(hx, hz, 0.12, 4), [[hx * 0.6, -0.17], [hx * 0.32, -0.12], [0.02, -0.05], [0, -0.02], [0.004, 0], [0.045, 0], [0.055, -0.008], [0.1, -0.07], [0.15, -0.08]], { soft: true }), WHITE, { at: [0, h, 0] }) // prettier-ignore
    tap(b, D, [0, h - 0.002, -hz + 0.035], { tall: 0.13, reach: 0.12 })
    b.solid(-hx, hx, h - 0.2, h, -hz, hz)
    return
  }
  const top = h - 0.1
  const face = hz - 0.018
  if (how === 'case') {
    const y0 = 0.14
    carcass(b, D, -hx, hx, y0, top - 0.02, -hz, face)
    legs(b, D, D.legs === 'plinth' || D.legs === 'pedestal' ? 'square' : D.legs === 'trestle' || D.legs === 'panel' ? 'square' : D.legs, hx - 0.01, hz - 0.01, y0, { r: 0.022 })
    if (hx > 0.42) {
      const w = (2 * hx - 0.024) / 3
      front(b, D, -hx + 0.012, -hx + 0.012 + w, y0 + 0.01, top - 0.026, face, { hand: 'r' })
      for (let k = 0; k < 2; k++) front(b, D, -w / 2, w / 2, y0 + 0.01 + (k * (top - 0.036 - y0)) / 2, y0 + 0.01 + ((k + 1) * (top - 0.036 - y0)) / 2, face, { hand: 'm', kind: 'flat' })
      front(b, D, hx - 0.012 - w, hx - 0.012, y0 + 0.01, top - 0.026, face, { hand: 'l' })
    } else for (const s of [0, 1]) front(b, D, s ? 0 : -hx + 0.012, s ? hx - 0.012 : 0, y0 + 0.01, top - 0.026, face, { hand: s ? 'l' : 'r' })
  } else {
    legs(b, D, ['square', 'round', 'turned', 'tapered', 'hairpin', 'sled'].includes(D.legs) ? D.legs : 'square', hx - 0.02, hz - 0.02, top - 0.03, { r: 0.022 })
    b.put(plankAt(0, 0.2, 0, hx - 0.05, 0.01, hz - 0.05, 0.004), D.topped)
    if (a.dressed) dress(b, D, b.d.of('low'), 'bath', { x0: -hx + 0.08, x1: hx - 0.08, z0: -hz + 0.07, z1: hz - 0.07, y: 0.21, high: 0.3 }, 2)
  }
  const stone = D.stone
  const f = b.d.of('stone').yes(0.5) ? stone : D.topped.is === 'paint' ? D.wood : D.topped
  b.put(plank(-hx - 0.01, hx + 0.01, top - 0.024, top, -hz, hz + 0.008, 0.005), f)
  const r = Math.min(0.2, hz - 0.05)
  b.put(board(b.d.of('bowl').yes() ? oval(r * 1.18, r, b.seg(20)) : squared(r * 1.18, r, 0.06, 4), [[r * 0.5, -0.002], [r * 0.2, 0.03], [0.004, 0.1], [0, 0.105], [0.012, 0.106], [0.03, 0.09], [r * 0.35, 0.035], [r * 0.6, 0.03]], { soft: true }), WHITE, { at: [0, top, 0.03] }) // prettier-ignore
  tap(b, D, [0, top - 0.002, -hz + 0.04], { tall: 0.25, reach: 0.13 })
  if (a.dressed && hx > r * 1.18 + 0.1)
    for (const s of [-1, 1])
      dress(b, D, b.d.of(`on ${s}`), 'bath', { x0: s < 0 ? -hx + 0.01 : r * 1.18 + 0.01, x1: s < 0 ? -r * 1.18 - 0.01 : hx - 0.01, z0: -hz + 0.02, z1: hz - 0.03, y: top, high: 0.26 }, 1)
  b.solid(-hx, hx, 0, top, -hz, hz)
  // (the bowl stands on it: hands are washed over that edge, not over the counter's)
  b.solid(-r * 1.18, r * 1.18, top, h, 0.03 - r, 0.03 + r)
}
function toilet(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const old = D.look.cornice > 0.4 && a.h > 1.2
  const seat = 0.42
  const zc = hz - 0.255
  const egg = (k: number): [number, number][] => Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * Math.PI * 2; return [Math.cos(t) * (0.185 - k), zc + Math.sin(t) * (Math.sin(t) > 0 ? 0.25 - k : 0.21 - k)] }) // prettier-ignore
  b.put(board((i) => egg(i).map(([x, z]): [number, number] => [x, z - i * 0.35]), [[0.075, 0], [0.075, 0.02], [0.1, 0.06], [0.09, 0.2], [0.03, 0.32], [0.004, 0.37], [0, 0.4]], { soft: true }), WHITE) // prettier-ignore
  const lid = D.look.id === 'rustic' || D.look.id === 'classic' || D.look.id === 'japanese' || D.look.id === 'industrial' ? D.wood : WHITE
  b.put(board(egg, [[0.004, 0], [-0.004, 0.006], [-0.004, 0.016], [0.004, 0.02]]), lid, { at: [0, 0.398, 0], tone: 0.97 }) // prettier-ignore
  b.put(board(egg, [[0.004, 0], [-0.002, 0.004], [-0.002, 0.012], [0.02, 0.019]]), lid, { at: [0, 0.4165, 0] }) // prettier-ignore
  const y0 = old ? a.h - 0.3 : 0.4
  b.put(plank(-0.12, 0.12, 0.02, 0.415, -hz + 0.02, zc - 0.05, 0.02), WHITE)
  b.put(plank(-hx + 0.0, hx - 0.0, y0, y0 + 0.3, -hz, -hz + 0.17, 0.016, 'y'), WHITE)
  b.put(plank(-hx - 0.008, hx + 0.008, y0 + 0.296, y0 + 0.322, -hz, -hz + 0.18, 0.008), old ? D.wood : WHITE)
  if (old) {
    b.put(rod([0, 0.34, -hz + 0.05], [0, y0 + 0.01, -hz + 0.05], 0.018, { seg: 7 }), D.metal)
    b.put(rod([hx - 0.05, y0 - 0.32, -hz + 0.13], [hx - 0.05, y0 + 0.01, -hz + 0.13], 0.003, { seg: 4 }), D.metal)
    b.put(turned([[0, 0], [0.014, 0.01], [0.016, 0.05], [0.006, 0.07], [0, 0.072]], 7), D.wood, { at: [hx - 0.05, y0 - 0.38, -hz + 0.13] }) // prettier-ignore
  } else b.put(turned([[0.018, 0], [0.016, 0.006], [0, 0.008]], 9), D.metal, { at: [0, y0 + 0.32, -hz + 0.09] }) // prettier-ignore
  b.mark('sit', [0, seat + 0.015, zc], { turn: 0, room: [0.18, 0.2] }).solid(-hx, hx, 0, seat, -hz, hz)
}
/** A ladder of a rail with towels over it. */
function towels(b: Bench, D: Design, a: Ask) {
  const hx = a.w / 2
  const f = D.frame.is === 'metal' ? D.metal : D.frame
  // (against a wall; or on its own feet, where there is none)
  const lean = a.extra ? 0 : a.d - 0.04
  const at = (y: number) => (a.extra ? 0 : a.d / 2 - 0.02 - lean * (y / a.h))
  if (a.extra) for (const s of [-1, 1]) b.put(rod([s * (hx - 0.016), 0.014, -a.d / 2 + 0.02], [s * (hx - 0.016), 0.014, a.d / 2 - 0.02], 0.014, { seg: b.seg(7) }), f)
  for (const s of [-1, 1]) b.put(rod([s * (hx - 0.016), a.extra ? 0.01 : 0, at(0)], [s * (hx - 0.016), a.h, at(a.h)], 0.0155, { seg: b.seg(7) }), f, { up: true })
  const n = 5
  const ys = steps(0.24, a.h - 0.12, n - 1)
  for (const y of ys) b.put(rod([-hx + 0.014, y, at(y)], [hx - 0.014, y, at(y)], 0.0115, { seg: 6 }), f)
  const hang = (y: number, w: number, x: number, c: Finish, l: number) => {
    const z = at(y)
    b.put(towel([[y - l * 0.7, at(y - l * 0.7) - 0.018], [y - 0.05, z - 0.014], [y + 0.009, z - 0.006], [y + 0.0095, z + 0.006], [y - 0.05, z + 0.0175], [y - l, at(y - l) + 0.034]].reverse() as [number, number][], w), c, { at: [x, 0, 0] }) // prettier-ignore
  }
  if (a.dressed) {
    hang(ys[3], hx * 0.62, -hx * 0.18, D.cloth.is === 'leather' ? D.accent : D.cloth, 0.42)
    hang(ys[1], hx * 0.55, hx * 0.2, D.linen, 0.24)
  }
  b.solid(-hx, hx, 0, a.h, -a.d / 2, a.d / 2)
}
/** A shower: a tray, a tiled back with the head on it, and a curtain on a rail round the other three sides, drawn shut: nobody
 *  inside is ever seen (acts.ts, `PRIVATE`). `extra`: the curtain drawn aside, to see the piece itself, empty. */
function shower(b: Bench, D: Design, a: Ask) {
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const f = D.look.id === 'modern' || D.look.id === 'scandi' ? steel : D.metal
  b.put(board(squared(hx, hz, 0.05, 4), [[0.012, 0], [0, 0.012], [0, 0.09], [0.008, 0.098], [0.045, 0.098], [0.06, 0.06]], { soft: true }), WHITE) // prettier-ignore
  b.put(plank(-hx + 0.05, hx - 0.05, 0.03, 0.062, -hz + 0.05, hz - 0.05, 0), WHITE, { tone: 0.94 })
  b.put(turned([[0.04, 0], [0.04, 0.004], [0, 0.005]], 10), f, { at: [0, 0.059, 0.05] }) // prettier-ignore
  // its own back, so that it is shut on every side wherever it stands; on it the pipe with its two handles, the arm, the head
  b.put(plank(-hx, hx, 0.09, h, -hz, -hz + 0.022, 0.004, 'z', true), WHITE, { up: true })
  const z = -hz + 0.032
  b.put(rod([0, 1.0, z], [0, h - 0.12, z], 0.011, { seg: 6 }), f)
  b.put(pipe(curve([[0, h - 0.12, z], [0, h - 0.05, z + 0.08], [0, h - 0.06, z + 0.24], [0, h - 0.105, z + 0.3]], 2), 0.0095, 6), f) // prettier-ignore
  b.put(turned([[0.016, 0.03], [0.1, 0.008], [0.1, 0], [0, 0]], b.seg(12)), f, { at: [0, h - 0.13, z + 0.3] }) // prettier-ignore
  b.put(plankAt(0, 1.0, z, 0.1, 0.022, 0.016, 0.006), f)
  for (const s of [-1, 1]) b.put(rod([s * 0.07, 1.0, z], [s * 0.07, 1.0, z + 0.05], 0.021, { seg: 8 }), f)
  // the rail round its three open sides, and the curtain on it
  const [y, rx, rz] = [h - 0.03, hx - 0.016, hz - 0.016]
  for (const s of [-1, 1]) b.put(rod([s * rx, y, -hz], [s * rx, y, rz], 0.009, { seg: 6 }), f)
  b.put(rod([-rx, y, rz], [rx, y, rz], 0.009, { seg: 6 }), f)
  const cloth = D.cloth.is === 'leather' ? D.linen : D.cloth
  const fall = (hw: number, o: Parameters<typeof hanging>[3] = {}) => hanging(hw, 0.11, y - 0.012, { folds: Math.max(4, Math.round(hw * 14)), deep: 0.018, rows: 3, ...o })
  for (const s of [-1, 1]) b.put(fall(hz - 0.02), cloth, { at: [s * rx, 0, 0], turn: [0, Math.PI / 2, 0], plain: true })
  b.put(a.extra ? fall(hx - 0.02, { folds: 5, wide: () => 0.26, shift: () => -(hx - 0.02) * 0.72 }) : fall(hx - 0.02), cloth, { at: [0, 0, rz], plain: true })
  // (where one stands in it; a room never puts anybody there to be seen)
  b.mark('stand', [0, 0.062, 0], { turn: 0, room: [0.3, 0.3] }).solid(-hx, hx, 0, h, -hz, hz)
}
export const WET: Kind[] = [
  { id: 'counter', label: 'דלפק מטבח', group: 'kitchen', layer: 'floor', w: [1.2, 2.4, 3.6], d: [0.58, 0.62, 0.66], h: [0.87, 0.9, 0.93], rows: ['door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.6, make: counter }, // prettier-ignore
  { id: 'cupboards', label: 'ארונות קיר', group: 'kitchen', layer: 'wall', hang: 1.46, w: [0.6, 1.2, 1.9], d: [0.3, 0.33, 0.36], h: [0.55, 0.7, 0.85], rows: ['door', 'handle', 'wood', 'paint', 'metal'], weight: 0.7, make: wallCupboards }, // prettier-ignore
  { id: 'fridge', label: 'מקרר', group: 'kitchen', layer: 'floor', w: [0.6, 0.68, 0.8], d: [0.62, 0.66, 0.72], h: [1.45, 1.75, 1.95], rows: ['dressed', 'metal'], weight: 0.9, make: fridge }, // prettier-ignore
  { id: 'island', label: 'אי מטבח', group: 'kitchen', layer: 'floor', w: [1.2, 1.6, 2.1], d: [0.78, 0.88, 1.0], h: [0.88, 0.91, 0.94], rows: ['door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 0.9, make: island }, // prettier-ignore
  { id: 'fireplace', label: 'אח', group: 'lights', layer: 'floor', w: [1.2, 1.45, 1.8], d: [0.42, 0.46, 0.54], h: [1.05, 1.18, 1.36], rows: ['dressed', 'wood', 'paint'], weight: 1.2, make: fireplace }, // prettier-ignore
  { id: 'stove', label: 'תנור ברזל', group: 'kitchen', layer: 'floor', w: [0.44, 0.6, 0.92], d: [0.42, 0.5, 0.6], h: [1.6, 1.9, 2.3], rows: ['dressed'], weight: 0.9, make: ironStove }, // prettier-ignore
  { id: 'bath', label: 'אמבטיה', group: 'bath', layer: 'floor', w: [1.45, 1.65, 1.8], d: [0.7, 0.76, 0.84], h: [0.52, 0.57, 0.62], rows: ['dressed', 'cloth', 'metal'], weight: 1.1, make: bath }, // prettier-ignore
  { id: 'shower', label: 'מקלחת', group: 'bath', layer: 'floor', w: [0.8, 0.9, 1.0], d: [0.8, 0.9, 1.0], h: [1.98, 2.05, 2.12], rows: ['extra', 'cloth', 'metal'], weight: 0.6, make: shower }, // prettier-ignore
  { id: 'basin', label: 'כיור', group: 'bath', layer: 'floor', w: [0.5, 0.75, 1.15], d: [0.42, 0.46, 0.52], h: [0.82, 0.86, 0.9], rows: ['legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.1, make: basin }, // prettier-ignore
  { id: 'toilet', label: 'אסלה', group: 'bath', layer: 'floor', w: [0.38, 0.4, 0.44], d: [0.66, 0.7, 0.74], h: [1.5, 1.7, 1.9], rows: ['wood', 'metal'], weight: 0.6, make: toilet }, // prettier-ignore
  { id: 'towels', label: 'סולם מגבות', group: 'bath', layer: 'floor', w: [0.45, 0.52, 0.62], d: [0.2, 0.26, 0.32], h: [1.35, 1.55, 1.75], rows: ['extra', 'dressed', 'wood', 'paint', 'cloth'], weight: 0.6, make: towels }, // prettier-ignore
]
