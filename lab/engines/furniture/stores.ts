import type { V3 } from '../../../src/lib/sculpt'
import { hex, lit, type Bench, type Finish } from './bench'
import { board, circle, curve, pipe, plank, plankAt, post, rod, squared, steps, sweep, turned } from './form'
import { carcass, cornice, crestBoard, door, drawer, front, legs, shelves, tableTop } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design, Legs } from './looks'
import { bookRow, dress, thing } from './small'

// What things are kept in. A wardrobe is 1.8 to 2.2 m high and 0.56 to 0.62 deep, a chest of drawers 0.75 to 1.2 high, a
// sideboard's top 0.75 to 0.9, a bookshelf's boards 0.28 to 0.38 apart. A cupboard's face is at its front, 2 cm behind its
// doors; what hangs on a wall has its back at z 0 there.

const caseLegs = (k: Legs): Legs => (k === 'pedestal' || k === 'trestle' || k === 'panel' ? 'plinth' : k)
/** The foot of a cupboard: what it stands on and how high that is. */
function foot(b: Bench, D: Design, hx: number, hz: number, o: { high?: number; heavy?: boolean } = {}): number {
  let kind = caseLegs(D.legs)
  if (o.heavy && !['plinth', 'bun', 'square'].includes(kind))
    kind = kind === 'cabriole' || kind === 'turned' ? 'bun' : kind === 'tapered' || kind === 'splayed' || kind === 'round' ? 'square' : 'plinth'
  const h = kind === 'plinth' ? 0.07 : kind === 'bun' ? 0.09 : (o.high ?? 0.14)
  legs(b, D, kind, hx - (kind === 'plinth' ? 0 : 0.01), hz - (kind === 'plinth' ? 0 : 0.01), h, { r: kind === 'splayed' ? 0.021 : 0.023, inset: kind === 'splayed' ? 0.03 : 0.006 })
  return h
}
/** Drawers one over another between two heights; the top one in two where it is wide. */
function drawers(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z: number, n: number, split = false, deep = 0.36) {
  const h = (y1 - y0) / n
  const kind = D.door === 'fluted' ? 'fluted' : D.door === 'framed' || D.door === 'glass' ? 'framed' : 'flat'
  for (let k = 0; k < n; k++) {
    const [a, c] = [y0 + k * h, y0 + (k + 1) * h]
    if (split && k === n - 1 && x1 - x0 > 0.7) {
      const m = (x0 + x1) / 2
      drawer(b, D, x0, m, a, c, z, deep, { kind })
      drawer(b, D, m, x1, a, c, z, deep, { kind })
    } else drawer(b, D, x0, x1, a, c, z, deep, { kind })
  }
}
/** Doors side by side, opening from the middle. */
function doors(b: Bench, D: Design, x0: number, x1: number, y0: number, y1: number, z: number, n: number, o: { kind?: Design['door']; pane?: Finish } = {}) {
  const w = (x1 - x0) / n
  for (let k = 0; k < n; k++) front(b, D, x0 + k * w, x0 + (k + 1) * w, y0, y1, z, { hand: n === 1 ? 'r' : k < n / 2 ? 'r' : 'l', ...o })
}
/** A cupboard's top board, standing a little over its sides. */
const cap = (b: Bench, D: Design, hx: number, hz: number, y: number, t = 0.026) =>
  tableTop(b, D, hx + 0.014, hz + 0.012, y, { top: D.top === 'planks' ? 'planks' : D.soft > 0.85 ? 'soft' : 'plain', corner: 0.04, thick: t })

/** Behind a wardrobe's door: a rail from side to side and clothes on it, one beside another, and the board under them,
 *  filled down to `foot` (the drawers' fronts below have it at their backs). */
function hung(q: Bench, D: Design, d: Bench['d'], x0: number, x1: number, foot: number, y0: number, y1: number, z0: number, z1: number): V3 {
  const [y, z] = [y1 - 0.09, (z0 + z1) / 2]
  q.put(plank(x0 - 0.002, x1 + 0.002, foot, y0 + 0.022, z0, z1 - 0.004, 0), D.frame, { tone: 0.8 })
  q.put(rod([x0 - 0.002, y, z], [x1 + 0.002, y, z], 0.011, { seg: q.seg(8) }), D.metal)
  const n = Math.max(3, Math.round((x1 - x0) / 0.085))
  const colours = [D.plan.accent, '#f2ecdf', D.plan.cloth, D.plan.second, '#5b6f86', '#b9574a']
  const first = Math.floor(d() * 6)
  const deep = Math.min(0.2, (z1 - z0) / 2 - 0.05)
  for (let k = 0; k < n; k++) {
    const x = x0 + ((x1 - x0) * (k + 0.5)) / n
    const long = Math.min(y - y0 - 0.1, d.in(0.55, 1.05))
    const c: Finish = { is: 'cloth', c: hex(colours[(first + k) % 6]) }
    // (seen by its edge: from the hook over the rail to the shoulders, and down)
    const way: [number, number, number][] = [[-0.018, 0.012, 0.02], [0.05, 0.016, 0.07], [0.09, 0.026, deep], [long * 0.6, 0.027, deep * 0.94], [long, 0.031, deep]] // prettier-ignore
    q.put(
      sweep(
        way.map(([low]): V3 => [x, y - low, z]),
        (i) => circle(way[i][1], q.seg(12), way[i][2]),
        { round: true, up: [0, 0, 1] },
      ),
      c,
      { plain: true },
    )
  }
  return [(x0 + x1) / 2, y - 0.3, z1 - 0.1]
}
function wardrobe(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz, { heavy: true })
  const over = D.look.cornice >= 0.35 ? 0.03 + 0.05 * D.look.cornice : 0.024
  const rise = D.crest !== 'flat' && D.look.cornice > 0.5 ? 0.13 : 0
  const top = a.h - over - rise
  const z = hz - 0.02
  const n = Math.max(1, Math.round(a.w / 0.52))
  const low = a.n >= 3 ? 0.24 : 0
  const [x0, x1] = [-hx + 0.012, hx - 0.012]
  const bay = (k: number): [number, number] => [x0 + (k * (x1 - x0)) / n, x0 + ((k + 1) * (x1 - x0)) / n]
  carcass(b, D, -hx, hx, f, top, -hz, hz - 0.02, D.frame, 0.02, b.ajar >= 0 && b.ajar < n ? bay(b.ajar) : undefined)
  if (low)
    for (let k = 0; k < Math.ceil(n / 2); k++)
      front(b, D, x0 + ((x1 - x0) * k) / Math.ceil(n / 2), x0 + ((x1 - x0) * (k + 1)) / Math.ceil(n / 2), f + 0.012, f + low, z, { hand: 'm', kind: D.door === 'framed' ? 'framed' : 'flat' })
  for (let k = 0; k < n; k++) {
    const mirror = n === 3 && k === 1 && D.look.id !== 'japanese' && D.look.id !== 'industrial'
    const o = {
      hand: k < n / 2 ? ('r' as const) : ('l' as const),
      kind: mirror ? ('glass' as const) : D.door === 'glass' ? ('framed' as const) : D.door,
      pane: mirror ? ({ is: 'glass', c: hex('#cfe2e4') } as Finish) : undefined,
    }
    const [p, r] = bay(k)
    door(b, D, p, r, f + 0.012 + low, top - 0.012, z, o, (q) =>
      hung(q, D, b.d.of(`hung ${k}`), Math.max(p, -hx + 0.02) + 0.004, Math.min(r, hx - 0.02) - 0.004, f + 0.018, f + low, top - 0.02, -hz + 0.01, z),
    )
  }
  cornice(b, D, -hx, hx, top, -hz, z)
  if (rise) crestBoard(b, D, hx * 0.86, top + over - 0.004, hz - 0.05, rise - 0.012, D.frame)
  if (a.dressed && !rise) {
    // boxes kept on top of it
    const d = b.d.of('boxes')
    const y = top + over - 0.004
    for (let k = 0; k < 2; k++) {
      const [bw, bh] = [d.in(0.15, 0.2), d.in(0.09, 0.14)]
      const x = (k ? 1 : -1) * hx * 0.45
      b.put(plankAt(x, y + bh, -0.02, bw, bh, 0.15, 0.006), k ? D.straw : { is: 'paint', c: hex(D.plan.accent) })
      b.put(plankAt(x, y + bh * 2 - 0.004, -0.02, bw + 0.008, 0.02, 0.158, 0.005), k ? D.straw : { is: 'paint', c: hex(D.plan.accent) }, { tone: 0.86 })
    }
  }
  b.solid(-hx, hx, 0, a.h, -hz, hz).mark('top', [0, a.h - rise, -0.02], { room: [hx - 0.05, hz - 0.08] })
}
function chest(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz)
  const top = a.h - 0.022
  carcass(b, D, -hx, hx, f, top, -hz, hz - 0.018)
  drawers(b, D, -hx + 0.014, hx - 0.014, f + 0.012, top - 0.004, hz - 0.018, Math.max(2, a.n), true, a.d - 0.05)
  cap(b, D, hx, hz, a.h)
  b.solid(-hx, hx, 0, a.h, -hz, hz).mark('top', [0, a.h, 0], { room: [hx - 0.04, hz - 0.04] })
  if (a.dressed) dress(b, D, b.d.of('dress'), 'living', { x0: -hx + 0.03, x1: hx - 0.03, z0: -hz + 0.03, z1: hz - 0.03, y: a.h }, a.w > 0.8 ? 3 : 2)
}
function nightstand(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz, { high: 0.16 })
  const top = a.h - 0.02
  const open = b.d.of('open').yes(0.5)
  if (open) {
    const m = f + (top - f) * 0.55
    carcass(b, D, -hx, hx, m, top, -hz, hz - 0.018, D.frame, 0.016)
    front(b, D, -hx + 0.01, hx - 0.01, m + 0.008, top - 0.004, hz - 0.018, { hand: 'm', kind: D.door === 'framed' ? 'framed' : 'flat' })
    const [y] = shelves(b, D, -hx, hx, f, m + 0.004, -hz, hz - 0.018, 1, { t: 0.016 })
    if (a.dressed) thing(b, D, b.d.of('in'), 'stack', [0, y, 0.01], Math.min(0.13, hx * 0.7), m - y - 0.02)
  } else {
    carcass(b, D, -hx, hx, f, top, -hz, hz - 0.018, D.frame, 0.016)
    drawers(b, D, -hx + 0.01, hx - 0.01, f + 0.01, top - 0.004, hz - 0.018, a.n > 2 ? 3 : 2, false, a.d - 0.05)
  }
  cap(b, D, hx, hz, a.h, 0.022)
  b.solid(-hx, hx, 0, a.h, -hz, hz).mark('top', [0, a.h, 0], { room: [hx - 0.03, hz - 0.03] })
  if (a.dressed) dress(b, D, b.d.of('dress'), 'bed', { x0: -hx + 0.02, x1: hx - 0.02, z0: -hz + 0.02, z1: hz - 0.02, y: a.h, high: 0.32 }, 2)
}
function sideboard(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz, { high: Math.min(0.24, a.h * 0.24) })
  const top = a.h - 0.022
  const z = hz - 0.018
  carcass(b, D, -hx, hx, f, top, -hz, z)
  const plan = b.d.of('plan').pick(['sides', 'row', 'top', 'open'])
  const n = Math.max(2, Math.min(5, Math.round(a.w / 0.48)))
  const [x0, x1, y0, y1] = [-hx + 0.014, hx - 0.014, f + 0.012, top - 0.004]
  const w = (x1 - x0) / n
  if (plan === 'top') {
    const m = y1 - Math.min(0.16, (y1 - y0) * 0.32)
    for (let k = 0; k < n; k++) front(b, D, x0 + k * w, x0 + (k + 1) * w, m, y1, z, { hand: 'm', kind: D.door === 'framed' || D.door === 'glass' ? 'framed' : 'flat' })
    doors(b, D, x0, x1, y0, m, z, n)
  } else if (n > 2) {
    // drawers (or a shelf) in the middle, a door at each side
    const [p, q] = [x0 + w * Math.floor((n - 1) / 2), x0 + w * (Math.floor((n - 1) / 2) + (n % 2 ? 1 : 2))]
    doors(b, D, x0, p, y0, y1, z, Math.floor((n - 1) / 2))
    if (plan === 'row') doors(b, D, p, q, y0, y1, z, n % 2 ? 1 : 2)
    else drawers(b, D, p, q, y0, y1, z, y1 - y0 > 0.42 ? 3 : 2, false, a.d - 0.05)
    doors(b, D, q, x1, y0, y1, z, n - Math.floor((n - 1) / 2) - (n % 2 ? 1 : 2))
  } else doors(b, D, x0, x1, y0, y1, z, 2)
  cap(b, D, hx, hz, a.h)
  b.solid(-hx, hx, 0, a.h, -hz, hz).mark('top', [0, a.h, 0], { room: [hx - 0.04, hz - 0.04] })
  if (a.dressed) dress(b, D, b.d.of('dress'), 'living', { x0: -hx + 0.04, x1: hx - 0.04, z0: -hz + 0.03, z1: hz - 0.03, y: a.h }, a.w > 1.4 ? 4 : 3)
}
function bookcase(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const n = Math.max(2, Math.min(6, a.n + (a.h > 1.5 ? 1 : 0)))
  const d = b.d.of('books')
  const metal = D.look.id === 'industrial'
  const airy = !metal && (D.look.id === 'scandi' || D.look.id === 'sixties' || D.look.id === 'bamboo') && b.d.of('airy').yes(0.5)
  const shelfAt: [number, number][] = []
  if (metal || airy) {
    // boards between open ends
    const r = metal ? 0.011 : 0.015
    const f = D.frame
    for (const x of [-hx + r, hx - r]) {
      for (const z of [-hz + r, hz - r]) b.put(airy && D.look.id === 'bamboo' ? rod([x, 0, z], [x, a.h, z], r, { seg: 7 }) : post(x, z, 0, a.h, r, r), f, { up: true })
      for (const y of [0.1, a.h - 0.04]) b.put(plankAt(x, y, 0, r * 0.7, r * 0.9, hz - r, 0.002, 'x'), f)
    }
    if (metal) for (const s of [-1, 1]) b.put(sweep([[s * (hx - 0.02), 0.12, -hz + 0.006], [-s * (hx - 0.02), a.h - 0.1, -hz + 0.006]], () => circle(0.004, 4), { round: true }), f) // prettier-ignore
    const h = (a.h - 0.18) / n
    for (let k = 0; k <= n; k++) {
      const y = 0.14 + k * h
      if (k === n && metal === false && a.h > 1.4) break
      b.put(plank(-hx + (metal ? -0.006 : r), hx - (metal ? -0.006 : r), y - 0.022, y, -hz + 0.004, hz - 0.004, 0.004), D.topped)
      shelfAt.push([y, k < n ? h - 0.03 : 0.3])
    }
  } else {
    const f = foot(b, D, hx, hz, { heavy: true })
    const over = D.look.cornice >= 0.35 ? 0.03 + 0.05 * D.look.cornice : 0.024
    const top = a.h - over
    let from = f
    if (a.extra && a.h > 1.4) {
      // doors below, books over them
      from = f + Math.min(0.62, (top - f) * 0.34)
      carcass(b, D, -hx, hx, f, from + 0.002, -hz, hz - 0.018)
      doors(b, D, -hx + 0.012, hx - 0.012, f + 0.01, from - 0.004, hz - 0.018, Math.max(1, Math.round(a.w / 0.5)), { kind: D.door === 'glass' ? 'framed' : D.door })
    }
    const m = Math.max(2, Math.round((top - from) / 0.36))
    const ys = shelves(b, D, -hx, hx, from, top + 0.002, -hz, hz - 0.018, Math.min(m, n + 1), {
      inner: D.frame.is === 'paint' && b.d.of('inner').yes(0.4) ? { is: 'paint', c: hex(D.plan.cloth) } : undefined,
    })
    ys.forEach((y, k) => shelfAt.push([y, (ys[k + 1] ?? top) - y - 0.024]))
    if (a.w > 1.05) b.put(plank(-0.01, 0.01, from, top, -hz + 0.004, hz - 0.024, 0.003, 'z'), D.frame, { up: true })
    cornice(b, D, -hx, hx, top, -hz, hz - 0.018)
    if (D.crest !== 'flat' && D.look.cornice > 0.8) crestBoard(b, D, hx * 0.8, top + over - 0.006, hz - 0.05, 0.09, D.frame)
  }
  const wide = a.w > 1.05 && !metal && !airy
  // (books as many as the case has triangles left for: many shelves have fatter ones)
  const thick = Math.max(b.fine ? 1.05 : 1.15, (a.w * shelfAt.length * 0.75 * 26) / 0.031 / Math.max(300, 2700 - b.tris()))
  if (a.dressed)
    for (const [k, [y, h]] of shelfAt.entries()) {
      const parts: [number, number][] = wide ? [[-hx + 0.022, -0.012], [0.012, hx - 0.022]] : [[-hx + 0.026, hx - 0.026]] // prettier-ignore
      for (const [q, [x0, x1]] of parts.entries()) bookRow(b, D, d.of(`${k} ${q}`), x0, x1, y, -hz + 0.02, hz - 0.03, h, b.fine ? 0.78 : 0.7, thick)
    }
  for (const [y, h] of shelfAt) b.mark('top', [0, y, 0], { room: [hx - 0.03, Math.min(hz - 0.03, h)] })
  b.solid(-hx, hx, 0, a.h, -hz, hz)
}
/** A dresser: cupboards below, plates standing on the shelves over them. */
function dresser(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz, { heavy: true })
  const m = 0.88
  const z = hz - 0.018
  carcass(b, D, -hx, hx, f, m - 0.022, -hz, z)
  const n = Math.max(2, Math.round(a.w / 0.48))
  const [x0, x1] = [-hx + 0.014, hx - 0.014]
  for (let k = 0; k < n; k++)
    front(b, D, x0 + ((x1 - x0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n, m - 0.17, m - 0.026, z, { hand: 'm', kind: D.door === 'framed' || D.door === 'glass' ? 'framed' : 'flat' })
  doors(b, D, x0, x1, f + 0.012, m - 0.17, z, n, { kind: D.door === 'glass' ? 'framed' : D.door })
  cap(b, D, hx, hz, m)
  const back = -hz + 0.27
  const over = D.look.cornice >= 0.35 ? 0.03 + 0.05 * D.look.cornice : 0.024
  const top = a.h - over
  const ys = shelves(b, D, -hx + 0.02, hx - 0.02, m - 0.002, top + 0.002, -hz + 0.004, back, 3, { t: 0.018 })
  cornice(b, D, -hx + 0.02, hx - 0.02, top, -hz + 0.004, back)
  if (a.dressed) {
    const d = b.d.of('plates')
    const tones = [D.plan.accent, D.plan.cloth, '#f2ecdf', D.plan.second]
    const step = (ys[2] - ys[1]) * 0.5
    for (const [k, y] of ys.entries()) {
      if (!k) continue
      const r = Math.min(0.105, step - 0.025)
      const c = Math.floor((2 * hx - 0.1) / (r * 2.15))
      const cups = d.yes(0.4) && k === 2
      for (let q = 0; q < c; q++) {
        const x = (q - (c - 1) / 2) * r * 2.15
        if (cups && q % 2) thing(b, D, d.of(`cup ${q}`), 'jar', [x, y, -hz + 0.13], 0.055, step * 1.6)
        else b.put(turned([[0, 0.004], [r * 0.6, 0.004], [r * 0.96, 0.016], [r, 0.012], [r * 0.6, -0.003], [0, -0.003]].reverse() as [number, number][], b.fine ? (c < 5 ? 10 : 8) : 7).place([0, 0, 0], [Math.PI / 2 - 0.2, 0, 0]), { is: 'glaze', c: hex(tones[(q + k) % (k === 1 ? 2 : 3)]) }, { at: [x, y + r * 0.9, -hz + 0.062] }) // prettier-ignore
      }
      b.put(plankAt(0, y + 0.035, back - 0.02, hx - 0.03, 0.006, 0.004, 0), D.frame)
    }
    dress(b, D, d.of('counter'), 'kitchen', { x0: -hx + 0.05, x1: hx - 0.05, z0: -hz + 0.05, z1: hz - 0.04, y: m, high: ys[1] - m - 0.04 }, 3)
  }
  b.solid(-hx, hx, 0, m, -hz, hz)
    .solid(-hx, hx, m, a.h, -hz, back)
    .mark('top', [0, m, 0.1], { room: [hx - 0.04, hz - 0.14] })
}
/** A shelf or two on a wall, their brackets under them. */
function shelf(b: Bench, D: Design, a: Ask) {
  const hx = a.w / 2
  const n = a.h > 0.62 ? 2 : 1
  const d = b.d.of('books')
  const step = (a.h - 0.3) / Math.max(1, n - 1)
  for (let k = 0; k < n; k++) {
    const y = 0.17 + k * (n > 1 ? step : 0)
    b.put(plank(-hx, hx, y - 0.026, y, 0, a.d, 0.005), D.topped)
    for (const s of [-1, 1]) {
      const x = s * hx * 0.72
      if (D.look.id === 'industrial' || D.look.id === 'sixties' || D.look.id === 'scandi' || D.look.id === 'modern' || D.look.id === 'deco') {
        b.put(plankAt(x, y - 0.1, 0.006, 0.009, 0.082, 0.007, 0), D.metal)
        b.put(
          sweep(
            [
              [x, y - 0.17, 0.006],
              [x, y - 0.028, a.d * 0.82],
            ],
            () => circle(0.0055, 5),
            { round: true },
          ),
          D.metal,
        )
      } else {
        const curl = curve([[x, y - 0.165, 0.012], [x, y - 0.1, 0.03], [x, y - 0.05, a.d * 0.42], [x, y - 0.03, a.d * 0.8]], 2) // prettier-ignore
        b.put(
          sweep(curl, () => circle(0.0125, 6, 0.0165), { round: true }),
          D.frame,
        )
        b.put(plankAt(x, y - 0.1, 0.008, 0.016, 0.082, 0.009, 0.003, 'z'), D.frame, { up: true })
      }
    }
  }
  for (let k = 0; k < n; k++) {
    const y = 0.17 + k * (n > 1 ? step : 0)
    if (a.dressed) bookRow(b, D, d.of(k), -hx + 0.02, hx - 0.02, y, 0.012, a.d - 0.008, n > 1 && !k ? step - 0.05 : 0.27, 0.5)
    b.mark('top', [0, y, a.d / 2], { room: [hx - 0.02, a.d / 2 - 0.01] })
  }
  // two boards hang on the same straps
  if (n > 1) for (const s of [-1, 1]) b.put(plankAt(s * hx * 0.72, 0.17 + step / 2, 0.005, 0.0085, step / 2 + 0.01, 0.0055, 0), D.metal)
  b.mark('wall', [0, 0, 0], { turn: 0 })
}
/** A travelling chest, its lid domed or flat, bound with bands. */
function trunk(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const lid = Math.min(0.14, a.h * 0.32)
  const y1 = a.h - lid
  const dome = D.look.id !== 'japanese' && D.look.id !== 'modern' && b.d.of('dome').yes(0.6)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(plankAt(x * (hx - 0.05), 0.022, z * (hz - 0.05), 0.035, 0.022, 0.035, 0.004), f, { tone: 0.75 })
  const n = 3
  const h = (y1 - 0.04) / n
  for (let k = 0; k < n; k++) b.put(plank(-hx, hx, 0.04 + k * h, 0.04 + (k + 1) * h, -hz, hz, 0.006), f)
  const top = (z: number) => (dome ? y1 + 0.03 + (lid - 0.03) * Math.sqrt(Math.max(0, 1 - (z / (hz * 1.02)) ** 2)) : a.h)
  const zs = steps(-hz - 0.006, hz + 0.006, dome ? 8 : 1)
  const across = (x0: number, x1: number, up: number, fin: Finish) => {
    for (let k = 0; k + 1 < zs.length; k++) {
      const [p, q] = [zs[k], zs[k + 1]]
      const s = plank(x0, x1, 0, 1, p, q, 0)
      s.warp((x, y, z) => [x, y > 0.5 ? top(z) + up : y1 + 0.006, z + Math.sign(z) * (up > 0 && (k === 0 || k === zs.length - 2) && Math.abs(z) > hz ? up : 0)])
      b.put(s, fin, { tone: 1 })
    }
  }
  if (dome) across(-hx - 0.006, hx + 0.006, 0, f)
  else b.put(plank(-hx - 0.008, hx + 0.008, y1 + 0.004, a.h, -hz - 0.008, hz + 0.008, 0.012), f)
  const band = D.metal
  for (const x of [-hx * 0.62, hx * 0.62]) {
    b.put(plank(x - 0.022, x + 0.022, 0.03, y1 + 0.002, -hz - 0.005, hz + 0.005, 0.002), band)
    if (dome) across(x - 0.022, x + 0.022, 0.0045, band)
    else b.put(plank(x - 0.022, x + 0.022, y1 + 0.008, a.h + 0.0035, -hz - 0.012, hz + 0.012, 0.002), band)
  }
  b.put(plankAt(0, y1 - 0.02, hz + 0.004, 0.035, 0.045, 0.005, 0.002, 'z'), band)
  b.put(plankAt(0, y1 + 0.01, hz + 0.011, 0.014, 0.03, 0.006, 0.002, 'z'), band)
  for (const s of [-1, 1]) b.put(pipe([[s * hx, y1 * 0.62, -0.07], [s * (hx + 0.028), y1 * 0.6, -0.05], [s * (hx + 0.028), y1 * 0.6, 0.05], [s * hx, y1 * 0.62, 0.07]], 0.009, 6), band) // prettier-ignore
  if (a.cosy && !dome) b.put(board(squared(hx * 0.4, hz * 0.8, 0.04, 2), [[0.01, 0], [0, 0.012], [0, 0.05], [0.014, 0.062]], { soft: true }), D.accent, { at: [-hx * 0.02, a.h - 0.001, 0], plain: true }) // prettier-ignore
  b.solid(-hx, hx, 0, a.h, -hz, hz)
  if (!dome) b.mark('top', [0, a.h, 0], { room: [hx - 0.04, hz - 0.04] })
}
/** A stand for coats and hats. */
function coats(b: Bench, D: Design, a: Ask) {
  const f = D.frame
  const h = a.h
  const bent = D.look.id === 'classic' || D.look.id === 'cottage' || D.look.id === 'bamboo' || D.look.id === 'royal'
  if (bent)
    b.put(turned([[0.02, 0.1], [0.032, 0.2], [0.02, 0.34], [0.026, 0.5], [0.018, h * 0.7], [0.026, h * 0.86], [0.016, h * 0.92], [0.03, h - 0.03], [0, h]], b.seg(9)), f, { up: true }) // prettier-ignore
  else b.put(rod([0, 0.02, 0], [0, h, 0], 0.017 * Math.max(0.8, D.thick), { seg: b.seg(8), to: 0.012 }), f, { up: true })
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * Math.PI * 2 + 0.4
    const go = (r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r]
    b.put(sweep(curve([go(0.012, 0.2), go(0.1, 0.17), go(0.2, 0.05), go(0.25, 0.0098)], 2), (_, u) => circle(0.0155 - 0.004 * u, 6), { round: true }), f) // prettier-ignore
    const up = h - 0.12 - (k % 2) * 0.06
    b.put(pipe(curve([go(0.01, up - 0.04), go(0.09, up - 0.05), go(0.15, up + 0.01), go(0.155, up + 0.075)], 2), [0.0095, 0.0095, 0.009, 0.009, 0.0085, 0.0085, 0.008], 6), f) // prettier-ignore
    b.put(turned([[0.004, -0.012], [0.014, 0], [0, 0.014]], 7).place(go(0.155, up + 0.082)), D.metal) // prettier-ignore
  }
  if (a.dressed) {
    const d = b.d.of('coat')
    const t = 0.4 + Math.PI / 2
    const go = (r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r]
    const c: Finish = { is: 'cloth', c: hex(d.pick([D.plan.cloth, D.plan.accent, '#5a4a3a'])) }
    // a coat on its hook, a scarf round it, a hat on another
    const [x, , z] = go(0.115, 0)
    const y = h - 0.2
    b.put(sweep([[x * 0.95, y + 0.02, z * 0.95], [x, y - 0.04, z], [x * 1.05, y - 0.35, z * 1.05], [x * 1.08, y - 0.85, z * 1.08]], (i) => circle([0.03, 0.085, 0.13, 0.175][i], 12, [0.02, 0.05, 0.06, 0.08][i]).map(([p, q], k): [number, number] => [p * (k % 2 ? 0.86 : 1.04), q * (k % 2 ? 0.8 : 1.08)]), { round: true, up: [z, 0, -x] }), c, { plain: true }) // prettier-ignore
    const hat = go(-0.125, h - 0.045)
    b.put(turned([[0.13, -0.004], [0.135, 0.004], [0.078, 0.014], [0.074, 0.075], [0.055, 0.098], [0, 0.092]], 14), D.straw, { at: hat, turn: [0.25, 0, 0.15], plain: true }) // prettier-ignore
    b.put(turned([[0.079, 0.012], [0.0785, 0.034]], 14), D.accent, { at: hat, turn: [0.25, 0, 0.15], plain: true }) // prettier-ignore
  }
  b.solid(-0.24, 0.24, 0, h, -0.24, 0.24)
}
/** Shelves behind glass, good things on them. */
function cabinet(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = foot(b, D, hx, hz)
  const over = D.look.cornice >= 0.35 ? 0.03 + 0.05 * D.look.cornice : 0.024
  const top = a.h - over
  const m = f + 0.34
  const z = hz - 0.018
  carcass(b, D, -hx, hx, f, m, -hz, z)
  doors(b, D, -hx + 0.012, hx - 0.012, f + 0.01, m - 0.006, z, 2, { kind: D.door === 'glass' ? 'framed' : D.door })
  const ys = shelves(b, D, -hx, hx, m - 0.002, top + 0.002, -hz, z, 3, { inner: { is: 'paint', c: lit(hex(D.plan.wall), 0.9) } })
  if (a.dressed)
    for (const [k, y] of ys.entries())
      dress(b, D, b.d.of(`shelf ${k}`), k === 1 ? 'kitchen' : 'living', { x0: -hx + 0.04, x1: hx - 0.04, z0: -hz + 0.03, z1: z - 0.03, y, high: ys[1] - ys[0] - 0.06 }, 2)
  // its doors: frames only, so what is inside is seen
  for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [-hx + 0.012, -0.002] : [0.002, hx - 0.012]
    for (const x of [p + 0.014, q - 0.014]) b.put(plank(x - 0.014, x + 0.014, m + 0.004, top - 0.004, z - 0.004, z + 0.016, 0.004, 'z'), D.doors, { up: true })
    for (const y of [m + 0.018, top - 0.018, ys[1] - 0.008, ys[2] - 0.008]) b.put(plank(p + 0.02, q - 0.02, y - 0.012, y + 0.012, z - 0.004, z + 0.013, 0.003, 'z'), D.doors)
    b.put(turned([[0.005, -0.003], [0.013, 0.012], [0, 0.02]], 7).place([0, 0, 0], [Math.PI / 2, 0, 0]), D.metal, { at: [s * 0.018, (m + top) / 2 - 0.1, z + 0.016] }) // prettier-ignore
  }
  cornice(b, D, -hx, hx, top, -hz, z)
  if (D.crest !== 'flat' && D.look.cornice > 0.5) crestBoard(b, D, hx * 0.8, top + over - 0.006, hz - 0.05, 0.08, D.frame)
  b.solid(-hx, hx, 0, a.h, -hz, hz)
}
/** A low stand, a television on it. */
function television(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const h = 0.46
  sideboard(b, D, { ...a, h, dressed: false })
  const w = Math.min(0.62, hx * 0.72)
  const old = D.look.id === 'sixties' || D.look.id === 'rustic' || D.look.id === 'cottage'
  const y = h - 0.001
  if (old) {
    // a set in a wooden case, two knobs and a horn of wires
    const [W, H] = [0.36, 0.46]
    b.put(plank(-W, W, y + 0.035, y + 0.035 + H, -hz + 0.02, 0.12, 0.018, 'z'), D.wood)
    for (const x of [-1, 1]) for (const z of [-hz + 0.07, 0.07]) b.put(rod([x * (W - 0.06), y, z], [x * (W - 0.07), y + 0.04, z], 0.009, { seg: 6, to: 0.013 }), D.metal)
    b.put(board(squared(W - 0.125, H / 2 - 0.05, 0.06, 4), [[0, -0.004], [0, 0.006], [0.018, 0.012], [0.05, 0.018]], { soft: true }), { is: 'glass', c: hex('#54666a') }, { at: [-0.075, y + 0.035 + H / 2, 0.12], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
    for (const q of [0.34, 0.25]) b.put(turned([[0.024, -0.003], [0.022, 0.012], [0, 0.014]], 9).place([0, 0, 0], [Math.PI / 2, 0, 0]), D.metal, { at: [W - 0.06, y + 0.035 + q, 0.12] }) // prettier-ignore
    for (let k = 0; k < 4; k++) b.put(plankAt(W - 0.06, y + 0.07 + k * 0.026, 0.121, 0.03, 0.006, 0.002, 0), D.dark)
    for (const s of [-1, 1]) b.put(rod([0, y + 0.033 + H, -0.02], [s * 0.17, y + 0.035 + H + 0.26, -0.05], 0.0035, { seg: 4 }), D.metal)
  } else {
    const H = w * 1.14
    const dark: Finish = { is: 'glaze', c: hex('#2c2e30') }
    b.put(plankAt(0, y + 0.007, -0.03, w * 0.45, 0.008, 0.09, 0.003), dark)
    b.put(plankAt(0, y + 0.05, -0.05, 0.05, 0.05, 0.008, 0), dark)
    b.put(plank(-w, w, y + 0.07, y + 0.07 + H, -0.055, -0.025, 0.004, 'z'), dark)
    b.put(plank(-w + 0.012, w - 0.012, y + 0.084, y + 0.058 + H, -0.03, -0.0235, 0), { is: 'glass', c: hex('#46585e') })
  }
  if (a.dressed)
    for (const s of [-1, 1])
      dress(
        b,
        D,
        b.d.of(`side ${s}`),
        'living',
        { x0: s < 0 ? -hx + 0.03 : Math.max(0.4, w * (old ? 0.4 : 0.5)), x1: s < 0 ? -Math.max(0.4, w * (old ? 0.4 : 0.5)) : hx - 0.03, z0: old ? -hz + 0.03 : 0.0, z1: hz - 0.03, y: h, high: 0.3 },
        1,
      )
}
export const STORES: Kind[] = [
  { id: 'wardrobe', label: 'ארון בגדים', group: 'stores', layer: 'floor', w: [0.9, 1.25, 1.9], d: [0.54, 0.58, 0.64], h: [1.8, 2.0, 2.25], rows: ['n', 'legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.8, make: wardrobe }, // prettier-ignore
  { id: 'chest', label: 'שידת מגירות', group: 'stores', layer: 'floor', w: [0.6, 0.9, 1.35], d: [0.4, 0.46, 0.52], h: [0.72, 0.88, 1.25], rows: ['n', 'legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.5, make: chest }, // prettier-ignore
  { id: 'nightstand', label: 'שידת לילה', group: 'stores', layer: 'floor', w: [0.38, 0.45, 0.55], d: [0.34, 0.39, 0.45], h: [0.46, 0.55, 0.64], rows: ['n', 'legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], make: nightstand }, // prettier-ignore
  { id: 'sideboard', label: 'מזנון', group: 'stores', layer: 'floor', w: [1.1, 1.55, 2.2], d: [0.4, 0.45, 0.52], h: [0.7, 0.8, 0.92], rows: ['legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.5, make: sideboard }, // prettier-ignore
  { id: 'bookcase', label: 'ספרייה', group: 'stores', layer: 'floor', w: [0.6, 0.9, 1.4], d: [0.27, 0.31, 0.38], h: [0.9, 1.7, 2.2], rows: ['n', 'extra', 'legs', 'door', 'dressed', 'wood', 'paint', 'metal'], weight: 1.8, make: bookcase }, // prettier-ignore
  { id: 'dresser', label: 'ארון כלים', group: 'stores', layer: 'floor', w: [0.95, 1.25, 1.6], d: [0.42, 0.46, 0.52], h: [1.75, 1.95, 2.15], rows: ['legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 1.2, make: dresser }, // prettier-ignore
  { id: 'cabinet', label: 'ויטרינה', group: 'stores', layer: 'floor', w: [0.75, 0.95, 1.2], d: [0.34, 0.38, 0.44], h: [1.5, 1.7, 1.95], rows: ['legs', 'door', 'dressed', 'wood', 'paint', 'metal'], weight: 0.8, make: cabinet }, // prettier-ignore
  { id: 'shelf', label: 'מדף קיר', group: 'stores', layer: 'wall', hang: 1.3, w: [0.6, 0.95, 1.4], d: [0.18, 0.21, 0.26], h: [0.45, 0.55, 0.85], rows: ['dressed', 'wood', 'paint', 'metal'], make: shelf }, // prettier-ignore
  { id: 'trunk', label: 'תיבה', group: 'stores', layer: 'floor', w: [0.7, 0.92, 1.2], d: [0.4, 0.48, 0.56], h: [0.4, 0.47, 0.56], rows: ['cosy', 'wood', 'paint', 'metal'], weight: 0.8, make: trunk }, // prettier-ignore
  { id: 'coats', label: 'קולב עומד', group: 'stores', layer: 'floor', w: [0.5, 0.5, 0.5], d: [0.5, 0.5, 0.5], h: [1.62, 1.72, 1.85], rows: ['dressed', 'wood', 'paint', 'metal', 'cloth'], weight: 0.6, make: coats }, // prettier-ignore
  { id: 'television', label: 'טלוויזיה על שידה', group: 'stores', layer: 'floor', w: [1.2, 1.5, 1.9], d: [0.38, 0.42, 0.48], h: [0.46, 0.46, 0.46], rows: ['legs', 'door', 'handle', 'dressed', 'wood', 'paint', 'metal'], weight: 0.9, make: television }, // prettier-ignore
]
