import type { Matter } from '../../../src/lib/sculpt/matter'
import { Shape, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { Bench, hex, lit, mixed, type Finish, type Slot } from './bench'
import { cutOff, plank, plankAt, rail, rod, steps, turned } from './form'
import { front } from './joinery'
import type { Design, LookId } from './looks'
import { seen, sheet, type ViewId } from './pictures'

// A room's floor and walls. Two walls stand whole (behind and to the right); the two one looks in over are cut away. A
// wall is built lying on its own measures (x along it, y up, z out into the room), then stood in its place. All that is
// flat is laid as sheets of coloured cells, split finer where something stands by them, so the light dies away in corners.

export type FloorId = 'boards' | 'wide' | 'herringbone' | 'checker' | 'tiles' | 'terracotta' | 'mats' | 'stone'
export type WallId = 'plain' | 'panels' | 'beads' | 'stripes' | 'cladding' | 'tiles' | 'brick' | 'frame' | 'paper'
export type PaneId = 'cross' | 'grid' | 'plain' | 'arch' | 'tall'
/** `open`: the way into a niche. */
export type Hole = { x0: number; x1: number; y0: number; y1: number; door?: boolean; open?: boolean; /** a door that stands open, its leaf back against the wall */ wide?: boolean }
export type Rect = { x0: number; x1: number; y0: number; y1: number; c: V3 }
/** How dark it is there (1: not at all). */
export type Dim = (x: number, y: number) => number

export const FLOORS: Record<LookId, FloorId[]> = {
  rustic: ['wide', 'wide', 'terracotta', 'stone'],
  scandi: ['boards', 'boards', 'herringbone'],
  sixties: ['herringbone', 'boards'],
  classic: ['herringbone', 'checker', 'herringbone'],
  industrial: ['stone', 'wide', 'boards'],
  mediterranean: ['terracotta', 'tiles', 'terracotta'],
  japanese: ['mats', 'boards', 'mats'],
  cottage: ['wide', 'checker', 'boards'],
  modern: ['boards', 'stone', 'herringbone'],
  royal: ['checker', 'herringbone'],
  play: ['boards', 'boards'],
  bamboo: ['terracotta', 'boards', 'tiles'],
  deco: ['checker', 'herringbone'],
}
export const WALLS: Record<LookId, WallId[]> = {
  rustic: ['frame', 'cladding', 'plain', 'frame'],
  scandi: ['plain', 'beads', 'cladding'],
  sixties: ['plain', 'stripes', 'plain'],
  classic: ['panels', 'panels', 'stripes'],
  industrial: ['brick', 'brick', 'plain'],
  mediterranean: ['plain', 'tiles', 'plain'],
  japanese: ['paper'],
  cottage: ['beads', 'stripes', 'beads', 'cladding'],
  modern: ['plain', 'panels', 'plain'],
  royal: ['panels', 'stripes', 'panels'],
  play: ['beads', 'stripes', 'plain'],
  bamboo: ['plain', 'beads', 'plain'],
  deco: ['panels', 'stripes', 'plain'],
}
export const PANES: Record<LookId, PaneId[]> = {
  rustic: ['cross', 'grid'],
  scandi: ['plain', 'cross'],
  sixties: ['plain', 'tall'],
  classic: ['grid', 'arch'],
  industrial: ['grid'],
  mediterranean: ['arch', 'cross'],
  japanese: ['grid'],
  cottage: ['cross', 'grid'],
  modern: ['plain', 'tall', 'arch'],
  royal: ['arch', 'grid'],
  play: ['cross', 'arch'],
  bamboo: ['cross', 'arch'],
  deco: ['grid', 'tall'],
}

/** A rectangle less the holes in it. */
const less = (r: Rect, holes: readonly Hole[]): Rect[] => {
  let out = [r]
  for (const h of holes)
    out = out.flatMap((q) => {
      if (h.x1 <= q.x0 || h.x0 >= q.x1 || h.y1 <= q.y0 || h.y0 >= q.y1) return [q]
      const l: Rect[] = []
      if (h.x0 > q.x0) l.push({ ...q, x1: h.x0 })
      if (h.x1 < q.x1) l.push({ ...q, x0: h.x1 })
      const [x0, x1] = [Math.max(q.x0, h.x0), Math.min(q.x1, h.x1)]
      if (h.y0 > q.y0) l.push({ ...q, x0, x1, y1: h.y0 })
      if (h.y1 < q.y1) l.push({ ...q, x0, x1, y0: h.y1 })
      return l
    })
  return out
}
/** Cells of colour as one sheet; `at` puts a flat place in the room, `flip` turns its face. */
function lay(b: Bench, slot: Slot, is: Matter, rects: Rect[], at: (x: number, y: number) => V3, dim: Dim, o: { flip?: boolean; grain?: number; step?: number; lift?: number } = {}) {
  const s = new Shape()
  const step = o.step ?? 0.22
  for (const [nth, r] of rects.entries()) {
    // (on a wall each lies a hair over the last: a wall with a window in it is so many plain pieces)
    const lift = o.lift === undefined ? 0 : (((nth + o.lift) * 5) % 23) * 0.00003
    const [w, h] = [r.x1 - r.x0, r.y1 - r.y0]
    if (w < 1e-4 || h < 1e-4) continue
    // (finer only where the light changes across it)
    let lo = 1
    let hi = 0
    for (const u of [0, 0.25, 0.5, 0.75, 1])
      for (const v of [0, 0.5, 1]) {
        const k = dim(r.x0 + w * u, r.y0 + h * v)
        lo = Math.min(lo, k)
        hi = Math.max(hi, k)
      }
    const fine = hi - lo > 0.035
    const [m, n] = fine ? [Math.max(1, Math.ceil(w / step - 0.2)), Math.max(1, Math.ceil(h / step - 0.2))] : [1, 1]
    const ids: number[] = []
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        const [x, y] = [r.x0 + (w * i) / m, r.y0 + (h * j) / n]
        const c = lit(r.c, dim(x, y))
        const [px, py, pz] = at(x, y)
        const k = s.vertex(px, py, pz + lift, c, 0)
        for (let q = 0; q < 3; q++) s.c2[k * 3 + q] = c[q]
        ids.push(k)
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) {
        const [p, q, u, v] = [ids[j * (m + 1) + i], ids[j * (m + 1) + i + 1], ids[(j + 1) * (m + 1) + i + 1], ids[(j + 1) * (m + 1) + i]]
        if (o.flip) s.i.push(p, u, q, p, v, u)
        else s.i.push(p, q, u, p, u, v)
      }
  }
  b.own(s, slot, is, o.grain ?? 0)
}

// ───────────────────────────── the floor ─────────────────────────────

export function floor(b: Bench, D: Design, d: Dice, kind: FloorId, hx: number, hz: number, y: number, dim: Dim) {
  const wood = D.look.id === 'industrial' || D.look.id === 'japanese' ? lit(D.wood.c, 1.12) : D.wood.c
  // (a floor lighter or darker than what stands on it)
  const lum = wood[0] + wood[1] + wood[2]
  const c = lum > 1.0 ? mixed(lit(wood, 0.86), hex('#8a6a48'), 0.35) : mixed(lit(wood, 1.5), hex('#c49a6a'), 0.45)
  const at = (x: number, z: number): V3 => [x, y, z]
  const list: Rect[] = []
  const tone = (q: V3, k: number) => lit(q, 1 + (d() - 0.5) * k)
  const add = (x0: number, x1: number, y0: number, y1: number, q: V3) => {
    const r = { x0: Math.max(-hx, x0), x1: Math.min(hx, x1), y0: Math.max(-hz, y0), y1: Math.min(hz, y1), c: q }
    if (r.x1 > r.x0 && r.y1 > r.y0) list.push(r)
  }
  if (kind === 'boards' || kind === 'wide') {
    const n = Math.round((2 * hz) / (kind === 'wide' ? 0.24 : 0.135))
    const w = (2 * hz) / n
    const gap = kind === 'wide' ? 0.007 : 0.004
    const seam = lit(c, 0.5)
    for (let k = 0; k < n; k++) {
      const z = -hz + k * w
      let x = -hx
      let long = d.in(0.6, 1.9)
      while (x < hx) {
        const to = hx - x - long < 0.4 ? hx : x + long
        add(x, to - (to < hx ? gap : 0), z, z + w - gap, tone(c, 0.2))
        if (to < hx) add(to - gap, to, z, z + w - gap, seam)
        x = to
        long = d.in(1.1, 2.1)
      }
      add(-hx, hx, z + w - gap, z + w, seam)
    }
    lay(b, 'wood', 'wood', list, at, dim, { flip: true, grain: 1, step: 0.24 })
    return
  }
  if (kind === 'herringbone') {
    const [w, l] = [0.105, 0.42]
    // blocks two ways about, each stepped by its width
    const m = Math.ceil((hx + hz) / w) + 4
    for (let i = -m; i < m; i++)
      for (let j = -m; j < m; j++) {
        const x = i * w + j * l
        const z = i * w - j * l
        const g = 0.0022
        add(x + g, x + l - g, z + g, z + w - g, tone(c, 0.24))
        add(x + l + g, x + l + w - g, z + w - l + g, z + w - g, tone(lit(c, 0.9), 0.2))
      }
    plate(b, hx, hz, y, lit(c, 0.55), 'wood', 'wood')
    lay(b, 'wood', 'wood', list, at, dim, { flip: true, grain: 0.35, step: 0.21 })
    return
  }
  if (kind === 'mats') {
    // straw mats with dark bands, laid as bricks
    const straw = hex('#cdbf86')
    const n = Math.max(2, Math.round((2 * hz) / 0.92))
    const w = (2 * hz) / n
    for (let k = 0; k < n; k++) {
      const m = Math.max(1, Math.round((2 * hx) / 1.84))
      const l = (2 * hx) / m
      for (let i = -1; i < m + 1; i++) {
        const x = -hx + (i + (k % 2 ? 0.5 : 0)) * l
        const q = tone(straw, 0.07)
        const e = 0.028
        const band = lit(mixed(D.cloth.is === 'leather' ? D.second.c : D.cloth.c, hex('#3a4038'), 0.55), 0.8)
        add(x, x + l, -hz + k * w, -hz + k * w + e, band)
        add(x, x + l, -hz + (k + 1) * w - e, -hz + (k + 1) * w, band)
        add(x + 0.003, x + l - 0.003, -hz + k * w + e, -hz + (k + 1) * w - e, q)
      }
    }
    plate(b, hx, hz, y, lit(straw, 0.5), 'soft', 'thatch')
    lay(b, 'soft', 'thatch', list, at, dim, { flip: true, step: 0.24 })
    return
  }
  // squares: of two colours, of clay, of glazed tile with a pattern, of stone
  const p = D.plan
  const of: Matter = kind === 'terracotta' ? 'clay' : kind === 'stone' || kind === 'checker' ? 'stone' : 'glaze'
  const size = kind === 'stone' ? 0.62 : kind === 'checker' ? 0.42 : kind === 'terracotta' ? 0.31 : 0.36
  const [m, n] = [Math.max(2, Math.round((2 * hx) / size)), Math.max(2, Math.round((2 * hz) / size))]
  const [w, h] = [(2 * hx) / m, (2 * hz) / n]
  const pale = hex('#ece5d6')
  const dark = D.look.id === 'cottage' ? mixed(hex(p.paint), hex('#7f9a90'), 0.35) : D.look.id === 'royal' ? mixed(hex(p.cloth), hex('#5a5a60'), 0.45) : hex('#4d4a48')
  const clay = hex('#bd7448')
  const slab = D.look.id === 'industrial' ? hex('#a5a199') : D.look.id === 'rustic' ? hex('#b3a792') : hex('#d6cdbd')
  const g = kind === 'checker' ? 0.0015 : 0.004
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const q = kind === 'checker' ? ((i + j) % 2 ? pale : dark) : kind === 'terracotta' ? clay : kind === 'stone' ? slab : pale
      const [x0, z0] = [-hx + i * w, -hz + j * h]
      if (kind === 'tiles' && (i + j) % 2 === 0) {
        // a square in the middle of every second one
        const t = mixed(hex(p.cloth), pale, 0.2)
        const [a, e] = [w * 0.28, h * 0.28]
        add(x0 + g, x0 + w - g, z0 + g, z0 + e, pale)
        add(x0 + g, x0 + w - g, z0 + h - e, z0 + h - g, pale)
        add(x0 + g, x0 + a, z0 + e, z0 + h - e, pale)
        add(x0 + w - a, x0 + w - g, z0 + e, z0 + h - e, pale)
        add(x0 + a, x0 + w - a, z0 + e, z0 + h - e, t)
      } else add(x0 + g, x0 + w - g, z0 + g, z0 + h - g, tone(q, kind === 'terracotta' ? 0.24 : 0.09))
    }
  plate(b, hx, hz, y, kind === 'terracotta' ? hex('#d8c4a4') : lit(kind === 'checker' ? pale : slab, 0.72), 'hard', of)
  lay(b, 'hard', of, list, at, dim, { flip: true, step: 0.22 })
}
/** What shows between the pieces of a floor. */
const plate = (b: Bench, hx: number, hz: number, y: number, c: V3, slot: Slot, is: Matter) =>
  lay(
    b,
    slot,
    is,
    [{ x0: -hx, x1: hx, y0: -hz, y1: hz, c }],
    (x, z) => [x, y - 0.0012, z],
    () => 1,
    { flip: true },
  )

// ───────────────────────────── the walls ─────────────────────────────

export type WallAsk = {
  /** from where to where along it, where the floor is, how high */
  x0: number
  x1: number
  y0: number
  y1: number
  /** how thick, going away from the room */
  t: number
  kind: WallId
  holes: Hole[]
  panes: PaneId
  dim: Dim
  /** a door with glass in it (a shop's) */
  glazed?: boolean
  /** its far end turns the corner */
  ends: boolean
  /** over a sink or a bath tiles go higher */
  wet?: boolean
  /** what one sees out of its windows */
  view: ViewId
  /** no moulding under the ceiling (it is cut off aslant) */
  bare?: boolean
}
const cream = hex('#f1e9d9')
/** The wood and paint of what frames the walls. */
export const trimOf = (D: Design): Finish => {
  const id = D.look.id
  if (id === 'rustic' || id === 'bamboo' || id === 'japanese' || id === 'sixties') return D.wood
  if (id === 'industrial') return { is: 'paint', c: hex('#3d4143') }
  if (id === 'classic') return D.wood
  if (id === 'mediterranean' || id === 'play' || id === 'cottage') return { is: 'paint', c: hex(id === 'cottage' ? '#f6f0e3' : D.plan.paint) }
  return { is: 'paint', c: cream }
}
/** A slab with holes through it, one closed piece: a face within it, seen edge on, would show as a line on the wall. */
function body(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, holes: readonly Hole[]): Shape {
  const s = new Shape()
  const cuts = (a: number, b: number, l: number[]) => [a, ...[...new Set(l)].filter((v) => v > a + 1e-4 && v < b - 1e-4).sort((p, q) => p - q), b]
  const xs = cuts(x0, x1, holes.flatMap((h) => [h.x0, h.x1])) // prettier-ignore
  const ys = cuts(y0, y1, holes.flatMap((h) => [h.y0, h.y1])) // prettier-ignore
  const full = (i: number, j: number) => {
    if (i < 0 || j < 0 || i > xs.length - 2 || j > ys.length - 2) return false
    const [x, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2]
    return !holes.some((h) => x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1)
  }
  const quad = (...l: V3[]) => {
    const k = l.map((p) => s.vertex(...p, undefined, 0))
    s.i.push(k[0], k[1], k[2], k[0], k[2], k[3])
  }
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      if (!full(i, j)) continue
      const [a, c, d, e] = [xs[i], xs[i + 1], ys[j], ys[j + 1]]
      quad([a, d, z1], [c, d, z1], [c, e, z1], [a, e, z1])
      quad([c, d, z0], [a, d, z0], [a, e, z0], [c, e, z0])
      if (!full(i - 1, j)) quad([a, d, z0], [a, d, z1], [a, e, z1], [a, e, z0])
      if (!full(i + 1, j)) quad([c, d, z1], [c, d, z0], [c, e, z0], [c, e, z1])
      if (!full(i, j - 1)) quad([a, d, z0], [c, d, z0], [c, d, z1], [a, d, z1])
      if (!full(i, j + 1)) quad([a, e, z1], [c, e, z1], [c, e, z0], [a, e, z0])
    }
  return s
}
/** The posts of a wall that has them: their middles between its two ends, each from where it begins (over a door or a
 *  window, or none where there is no height for it), half as wide, and how far they come out. */
export function postsOf(kind: WallId, x0: number, x1: number, y0: number, y1: number, holes: readonly Hole[]) {
  if (kind !== 'frame' && kind !== 'paper') return null
  const w = kind === 'paper' ? 0.032 : 0.06
  const n = Math.max(2, Math.round((x1 - x0) / (kind === 'paper' ? 0.95 : 1.35)))
  const at: { x: number; y0: number }[] = []
  for (let k = 0; k <= n; k++) {
    const x = Math.min(x1 - w, Math.max(x0 + w, x0 + ((x1 - x0) * k) / n))
    const over = holes.filter((h) => x + w > h.x0 - 0.07 && x - w < h.x1 + 0.07)
    const top = Math.max(...over.map((h) => h.y1))
    if (!over.length) at.push({ x, y0 })
    else if (y1 - top > 0.3) at.push({ x, y0: top + 0.07 })
  }
  return { w, out: kind === 'paper' ? 0.014 : 0.026, at }
}
export function wall(b: Bench, D: Design, d: Dice, a: WallAsk) {
  const { x0, x1, y0, y1, t, holes, dim } = a
  const at = (x: number, y: number): V3 => [x, y, 0]
  const trim = trimOf(D)
  const own = lit(D.wall, 0.94)
  const paint = (c: V3): Finish => ({ is: 'paint', c })
  // the body behind, cut round its holes
  const cut = mixed(own, cream, 0.6)
  // (the back one runs on behind the other: their corner is closed)
  b.put(body(x0, x1 + (a.ends ? t : 0), y0, y1, -t, -0.0018, holes), { ...paint(cut), of: 'plaster' }, { up: true, plain: true })
  b.put(plank(x0, x1 + (a.ends ? t : 0), y1 - 0.004, y1 + 0.022, -t - 0.006, 0.008, 0.004), D.look.id === 'industrial' ? paint(hex('#8b8680')) : paint(cream), { up: true })
  let laid = a.ends ? 0 : 2
  const next = (n: number) => (laid += n) - n
  const face = (r: Omit<Rect, 'c'>, c: V3, is: Matter = 'plaster') => {
    // (they lie over each other by a hair: no crack shows between them)
    const l = less({ ...r, c }, holes).map((q) => ({ ...q, x0: q.x0 > r.x0 ? q.x0 - 0.0015 : q.x0, x1: q.x1 < r.x1 ? q.x1 + 0.0015 : q.x1 }))
    lay(b, 'post', is, l, at, dim, { lift: next(l.length) })
  }
  const many = (l: Rect[], slot: Slot, is: Matter, grain = 0) =>
    lay(
      b,
      slot,
      is,
      l.flatMap((r) => less(r, holes)),
      at,
      dim,
      { grain, lift: next(l.length) },
    )
  const all = { x0, x1, y0, y1 }
  // how far a thing on the wall may run at a height, between its doors and windows
  const along = (h0: number, h1: number) => {
    let l: [number, number][] = [[x0, x1]]
    for (const h of holes) if (h.y0 < h1 + 0.04 && h.y1 > h0 - 0.08) l = l.flatMap(([u, v]): [number, number][] => (h.x1 <= u || h.x0 >= v ? [[u, v]] : ([[u, h.x0 - 0.06], [h.x1 + 0.06, v]] as [number, number][]).filter(([m, n]) => n - m > 0.03))) // prettier-ignore
    return l
  }
  const strip = (h0: number, h1: number, out: number, f: Finish, e = 0.004) => along(h0, h1).forEach(([p, q]) => b.put(plank(p, q, h0, h1, -0.004, out, e, 'z'), f))
  let skirt = true
  if (a.kind === 'plain') face(all, own)
  if (a.kind === 'panels' || a.kind === 'beads') {
    const rail_ = y0 + (a.kind === 'panels' ? 0.95 : 1.12)
    const low = D.look.id === 'classic' ? D.wood.c : D.look.id === 'cottage' || D.look.id === 'play' || D.look.id === 'mediterranean' ? mixed(hex(D.plan.paint), cream, 0.25) : mixed(own, cream, 0.75)
    const lowIs = D.look.id === 'classic' ? 'wood' : 'paint'
    face({ ...all, y0: rail_ }, own)
    if (a.kind === 'beads') {
      const n = Math.round((x1 - x0) / 0.115)
      const w = (x1 - x0) / n
      const l: Rect[] = []
      for (let k = 0; k < n; k++) {
        l.push({ x0: x0 + k * w, x1: x0 + (k + 1) * w - 0.012, y0, y1: rail_, c: lit(low, 1 + (d() - 0.5) * 0.03) })
        l.push({ x0: x0 + (k + 1) * w - 0.012, x1: x0 + (k + 1) * w, y0, y1: rail_, c: lit(low, 0.78) })
      }
      many(l, 'post', lowIs)
    } else {
      face({ ...all, y1: rail_ }, low, lowIs)
      const f: Finish = D.look.id === 'classic' ? D.wood : paint(low)
      for (const [p, q] of along(y0 + 0.2, rail_ - 0.1)) {
        const n = Math.max(1, Math.round((q - p) / 0.62))
        const w = (q - p) / n
        if (w > 0.2) for (let k = 0; k < n; k++) b.put(plank(p + k * w + 0.06, p + (k + 1) * w - 0.06, y0 + 0.2, rail_ - 0.1, -0.004, 0.009, 0.007, 'z', true), f, { up: true, tone: 1.03 })
      }
    }
    strip(rail_ - 0.02, rail_ + 0.03, 0.022, D.look.id === 'classic' ? D.wood : D.look.id === 'royal' || D.look.id === 'deco' ? D.metal : paint(lit(low, 1.04)))
  }
  if (a.kind === 'stripes') {
    const c2 = mixed(own, D.look.id === 'play' ? hex(D.plan.second) : mixed(hex(D.plan.cloth), cream, 0.3), 0.3)
    const n = Math.round((x1 - x0) / 0.15)
    const w = (x1 - x0) / n
    many(
      Array.from({ length: n }, (_, k) => ({ x0: x0 + k * w, x1: x0 + (k + 1) * w, y0, y1, c: k % 2 ? c2 : mixed(own, cream, 0.35) })),
      'post',
      'plaster',
    )
  }
  if (a.kind === 'cladding') {
    const n = Math.round((y1 - y0) / 0.17)
    const h = (y1 - y0) / n
    const bare = D.look.id === 'rustic'
    const c = bare ? lit(D.wood.c, 1.15) : mixed(own, cream, 0.4)
    const l: Rect[] = []
    for (let k = 0; k < n; k++) {
      l.push({ x0, x1, y0: y0 + k * h, y1: y0 + (k + 1) * h - 0.009, c: lit(c, 1 + (d() - 0.5) * (bare ? 0.16 : 0.035)) })
    }
    // (the shadow between them lies behind them all)
    lay(b, 'post', bare ? 'wood' : 'paint', less({ ...all, c: lit(c, 0.66) }, holes), (x, y) => [x, y, -0.0009], dim, { lift: next(1) })
    many(l, bare ? 'wood' : 'post', bare ? 'wood' : 'paint', bare ? 0.8 : 0)
  }
  if (a.kind === 'tiles') {
    const top = Math.min(y1 - 0.3, y0 + (a.wet ? 1.55 : 1.1))
    face({ ...all, y0: top }, own)
    const s = 0.15
    const [m, n] = [Math.round((x1 - x0) / s), Math.round((top - y0) / s)]
    const [w, h] = [(x1 - x0) / m, (top - y0) / n]
    const bold = ['mediterranean', 'bamboo', 'play', 'cottage'].includes(D.look.id)
    const c = bold ? mixed(hex(D.plan.paint), cream, 0.12) : mixed(own, hex('#f6f2ea'), 0.7)
    const c2 = bold ? cream : lit(c, 0.93)
    const way = d.pick(['checks', 'band', 'plain'] as const)
    const l: Rect[] = []
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const on = way === 'checks' ? (i + j) % 2 === 0 : way === 'band' ? j < n - 2 || (j === n - 2 && i % 2 === 0) : true
        l.push({
          x0: x0 + i * w + 0.0022,
          x1: x0 + (i + 1) * w - 0.0022,
          y0: y0 + j * h + 0.0022,
          y1: y0 + (j + 1) * h - 0.0022,
          c: lit(on ? (way === 'band' ? c2 : c) : way === 'band' ? c : c2, 1 + (d() - 0.5) * 0.09),
        })
      }
    lay(
      b,
      'hard',
      'plaster',
      less({ x0, x1, y0, y1: top, c: lit(cream, 0.8) }, holes),
      (x, y) => [x, y, -0.0009],
      () => 1,
      { lift: next(1) },
    )
    many(l, 'hard', 'glaze')
    strip(top - 0.004, top + 0.02, 0.012, { is: 'glaze', c: bold ? hex(D.plan.accent) : cream })
    skirt = false
  }
  if (a.kind === 'brick') {
    const c = hex(D.plan.wall)
    const white = c[0] - c[2] < 0.12
    const [bw, bh] = [0.245, 0.082]
    const n = Math.round((y1 - y0) / bh)
    const h = (y1 - y0) / n
    lay(b, 'post', 'plaster', less({ ...all, c: white ? lit(c, 0.78) : hex('#b9a793') }, holes), (x, y) => [x, y, -0.0009], dim, { lift: next(1) })
    const l: Rect[] = []
    for (let j = 0; j < n; j++)
      for (let x = x0 - (j % 2 ? bw / 2 : 0); x < x1; x += bw) {
        const r = {
          x0: Math.max(x0, x + 0.005),
          x1: Math.min(x1, x + bw - 0.005),
          y0: y0 + j * h + 0.005,
          y1: y0 + (j + 1) * h - 0.005,
          c: lit(mixed(c, hex('#7a4636'), white ? 0 : d() * 0.35), 0.86 + d() * 0.2),
        }
        if (r.x1 > r.x0) l.push(r)
      }
    lay(
      b,
      'post',
      'brick',
      l.flatMap((r) => less(r, holes)),
      at,
      dim,
      { step: 0.5, lift: next(1) },
    )
    skirt = false
  }
  const posts = postsOf(a.kind, x0, x1, y0, y1, holes)
  if (posts) {
    face(all, a.kind === 'paper' ? mixed(own, cream, 0.5) : own)
    const f = D.wood
    const { w, out } = posts
    for (const p of posts.at) b.put(plank(p.x - w, p.x + w, p.y0, y1 - 0.004, -0.004, out, 0.005, 'z'), f, { up: true })
    if (!a.bare) strip(y1 - (a.kind === 'paper' ? 0.07 : 0.13), y1 - 0.004, out + 0.004, f)
    if (a.kind === 'paper' && y1 > y0 + 2.1) strip(y0 + 1.96, y0 + 2.02, out + 0.003, f)
  }
  if (skirt) strip(y0, y0 + (D.look.cornice > 0.5 ? 0.14 : 0.085), 0.013, a.kind === 'cladding' && D.look.id === 'rustic' ? D.wood : D.look.id === 'classic' ? D.wood : trim)
  if (D.look.cornice > 0.55 && a.kind !== 'frame' && !a.bare) strip(y1 - 0.075, y1 - 0.004, 0.034, D.look.id === 'classic' ? D.wood : paint(cream), 0.02)
  for (const h of holes) {
    if (h.open) opening(b, D, h, t, trim)
    else if (h.door) door(b, D, h, t, trim, !!a.glazed, a.view)
    else pane(b, D, h, t, trim, a.panes, a.view)
  }
}
/** What one sees through glass: a picture just behind it. */
function view(b: Bench, kind: ViewId, x0: number, x1: number, y0: number, y1: number, z: number) {
  const h = (y1 - y0) / 2
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const l = seen(kind, (x1 - x0) / 2 / h, x, b.d.of('view'))
  b.own(
    sheet(
      l.map(({ p, c }) => ({ p: p.map(([u, v]): [number, number] => [u * h, -v * h]), c })),
      0,
      0.0002,
    ).place([x, y, z - 0.0016], [Math.PI / 2, 0, 0]),
    'glow',
    'none',
  )
  b.put(plank(x0, x1, y0, y1, z - 0.014, z - 0.0022, 0), { is: 'glow', c: hex('#a9c8d0') })
}
/** The way into a niche: boards round it, as round a door. */
function opening(b: Bench, D: Design, { x0, x1, y0, y1 }: Hole, t: number, f: Finish) {
  const c = 0.06
  for (const s of [x0, x1]) b.put(plank(s === x0 ? s : s - 0.02, s === x0 ? s + 0.02 : s, y0, y1, -t - 0.004, 0.0, 0), f, { up: true })
  b.put(plank(x0, x1, y1 - 0.02, y1, -t - 0.004, 0.0, 0), f)
  for (const g of [x0, x1]) b.put(plank(g === x0 ? g - c : g - 0.004, g === x0 ? g + 0.004 : g + c, y0, y1, -0.003, 0.022, 0.004), f, { up: true })
  const over = D.look.cornice > 0.5 ? 0.02 : 0
  b.put(plank(x0 - c - over, x1 + c + over, y1 - 0.004, y1 + c + over, -0.003, 0.026 + over, 0.005), f)
}
export type NicheAsk = { x0: number; x1: number; y0: number; y1: number; t: number; deep: number; /** windows round it */ bay: boolean; panes: PaneId; view: ViewId; kind: WallId }
/** What lies behind a niche's opening, on its wall's own measures: a floor, a back, two sides, a ceiling. */
export function niche(b: Bench, D: Design, d: Dice, a: NicheAsk) {
  const { x0, x1, y0, y1, t, deep } = a
  const w = 0.07
  const shut = (_: number, y: number) => Math.max(0.6, (a.bay ? 1 : 0.92) - 0.3 * Math.exp(-(y - y0) / 0.25) - (a.bay ? 0 : 0.18 * Math.exp(-(y1 - y) / 0.3)))
  const base = { y0, y1: y1 + 0.02, t: w, panes: a.panes, dim: shut, ends: false, kind: a.kind, view: a.view, bare: true }
  const win = (p: number, q: number): Hole[] => (a.bay && q - p > 0.36 ? [{ x0: p, x1: q, y0: y0 + 0.62, y1: y1 - 0.14 }] : [])
  const long = x1 - x0
  const n = long > 1.5 ? 2 : 1
  const wide = (long - 0.16 * (n + 1)) / n
  const back = b.side('niche back')
  wall(back, D, d.of('back'), { ...base, x0: x0 - w, x1: x1 + w, holes: Array.from({ length: n }, (_, k) => win(x0 + 0.16 + k * (wide + 0.16), x0 + 0.16 + k * (wide + 0.16) + wide)).flat() })
  b.take(back, [0, 0, -deep])
  for (const s of [-1, 1]) {
    const side = b.side(`niche ${s}`)
    // (it runs from the back of the wall to the niche's own back)
    const [p, q] = s < 0 ? [t - 0.002, deep - 0.002] : [-deep + 0.002, -t + 0.002]
    wall(side, D, d.of(`side ${s}`), { ...base, x0: p, x1: q, holes: win(p + 0.1, q - 0.1) })
    b.take(side, [s < 0 ? x0 : x1, 0, 0], (-s * Math.PI) / 2)
  }
  b.put(plank(x0 - w, x1 + w, y1 + 0.016, y1 + 0.07, -deep - w, -t + 0.002, 0), { is: 'paint', c: mixed(D.wall, cream, 0.5) })
  b.put(plank(x0 - w, x1 + w, 0.001, y0 - 0.002, -deep - w, -t + 0.02, 0), { is: 'paint', c: mixed(lit(D.wall, 0.8), hex('#b9a88c'), 0.5) })
  b.put(plank(x0, x1, y0 - 0.012, y0 + 0.004, -deep, 0.012, 0.002), D.wood)
}
function pane(b: Bench, D: Design, h: Hole, t: number, f: Finish, kind: PaneId, out_: ViewId) {
  const up = { up: true }
  const w = 0.026
  const z = -t * 0.55
  const { x0, x1, y0, y1 } = h
  view(b, out_, x0 - 0.004, x1 + 0.004, y0 - 0.004, y1 + 0.004, z - 0.012)
  const arch = kind === 'arch'
  const [hx, m] = [(x1 - x0) / 2, (x0 + x1) / 2]
  const rise = Math.min(hx, (y1 - y0) * 0.42)
  const bow = (x: number) => y1 - rise + rise * Math.sqrt(Math.max(0, 1 - ((x - m) / hx) ** 2))
  const wide = D.look.id === 'industrial' ? 0.018 : 0.03
  // the frame in the wall, and its bars
  for (const s of [x0, x1]) b.put(plank(s === x0 ? s : s - wide, s === x0 ? s + wide : s, y0, y1, z - 0.012, z + w, 0.003), f, up)
  for (const y of arch ? [y0] : [y0, y1]) b.put(plank(x0, x1, y === y0 ? y : y - wide, y === y0 ? y + wide : y, z - 0.012, z + w, 0.003), f)
  const bar = 0.011
  const nx = kind === 'plain' ? (hx > 0.55 ? 2 : 1) : kind === 'tall' ? Math.max(2, Math.round(hx / 0.28)) : kind === 'grid' ? Math.max(2, Math.round((2 * hx) / 0.34)) : hx > 0.75 ? 4 : 2
  const ny = kind === 'grid' ? Math.max(2, Math.round((y1 - y0) / 0.36)) : kind === 'cross' || arch ? 2 : 1
  const top = (x: number) => (arch ? bow(x) : y1 - 0.004)
  for (let k = 1; k < nx; k++) {
    const x = x0 + ((x1 - x0) * k) / nx
    const q = nx === 4 && k === 2 ? 0.024 : bar
    b.put(plank(x - q, x + q, y0 + 0.004, top(x), z - 0.012, z + w * 0.7, 0.002), f, up)
  }
  for (let k = 1; k < ny; k++) {
    const y = y0 + (arch ? y1 - y0 - rise : y1 - y0) * (arch ? 1 : ny === 2 ? 0.62 : k / ny)
    b.put(plank(x0 + 0.004, x1 - 0.004, y - bar, y + bar, z - 0.012, z + w * 0.66, 0.002), f)
  }
  const out = 0.02
  const c = D.look.cornice > 0.5 ? 0.075 : 0.05
  if (arch) {
    // the wall over the bow, and a moulding round it
    const xs = steps(0, Math.PI, 14).map((q) => m - Math.cos(q) * hx)
    b.put(
      rail(xs, (x) => [bow(x) - 0.0005, y1 + 0.002, -t * 0.9, 0.001], 0),
      { is: 'paint', c: lit(D.wall, 0.94) },
      up,
    )
    const ring = steps(0, Math.PI, 14)
    const s = new Shape()
    const prof: [number, number][] = [[0, 0], [0, out], [c, out], [c, 0]] // prettier-ignore
    const rows = ring.map((q) => prof.map(([r, zz]) => s.vertex(m - Math.cos(q) * (hx - 0.004 + r), y1 - rise + Math.sin(q) * (rise - 0.004 + r), zz - 0.002, undefined, 0)))
    for (let k = 0; k + 1 < rows.length; k++) for (let j = 0; j < 4; j++) s.i.push(rows[k][j], rows[k + 1][(j + 1) % 4], rows[k][(j + 1) % 4], rows[k][j], rows[k + 1][j], rows[k + 1][(j + 1) % 4])
    for (const [r, q] of [
      [rows[0], 0],
      [rows[rows.length - 1], 1],
    ] as const) {
      if (q) s.i.push(r[0], r[2], r[1], r[0], r[3], r[2]) // prettier-ignore
 else s.i.push(r[0], r[1], r[2], r[0], r[2], r[3]) // prettier-ignore
    }
    b.put(s, f, up)
    for (const g of [x0, x1]) b.put(plank(g === x0 ? g - c : g - 0.004, g === x0 ? g + 0.004 : g + c, y0 - 0.02, y1 - rise + 0.004, -0.003, out - 0.002, 0.003), f, up)
  } else {
    for (const g of [x0, x1]) b.put(plank(g === x0 ? g - c : g - 0.004, g === x0 ? g + 0.004 : g + c, y0 - 0.02, y1, -0.003, out, 0.004), f, up)
    b.put(plank(x0 - c - (D.look.cornice > 0.5 ? 0.02 : 0), x1 + c + (D.look.cornice > 0.5 ? 0.02 : 0), y1 - 0.004, y1 + c, -0.003, out + (D.look.cornice > 0.5 ? 0.012 : 0.002), 0.004), f)
  }
  b.put(plank(x0 - c - 0.02, x1 + c + 0.02, y0 - 0.034, y0 + 0.004, -t * 0.6, 0.062, 0.006), f)
}
function door(b: Bench, D: Design, h: Hole, t: number, f: Finish, glazed: boolean, out_: ViewId) {
  const { x0, x1, y0, y1 } = h
  const z = -t * 0.5
  const c = 0.065
  const leaf: Finish =
    D.look.id === 'industrial'
      ? { is: 'paint', c: hex(D.plan.paint) }
      : D.look.id === 'cottage' || D.look.id === 'mediterranean' || D.look.id === 'play'
        ? { is: 'paint', c: hex(D.plan.accent), c2: D.wood.c, worn: D.look.worn * 0.6 }
        : f
  for (const s of [x0, x1]) b.put(plank(s === x0 ? s : s - 0.022, s === x0 ? s + 0.022 : s, y0, y1, -t * 0.98, 0.0, 0), f, { up: true })
  b.put(plank(x0, x1, y1 - 0.022, y1, -t * 0.98, 0.0, 0), f)
  if (h.wide) {
    // (swung into the room about its hinge, a hand's width off the wall)
    b.put(plank(x0 - 0.012, x0 + 0.018, y0 + 0.004, y1 - 0.02, 0.02, x1 - x0 - 0.02, 0.003, 'x', true), leaf, { up: true })
    return
  }
  b.put(plank(x0 + 0.02, x1 - 0.02, y0 + 0.004, y1 - 0.02, z - 0.03, z, 0.003, 'z', true), leaf, { up: true })
  if (glazed || D.look.id === 'japanese') {
    const g = 0.1
    if (glazed) view(b, out_, x0 + g, x1 - g, y0 + 0.85, y1 - 0.14, z + 0.0015)
    else b.put(plank(x0 + g, x1 - g, y0 + 0.5, y1 - 0.1, z - 0.004, z + 0.002, 0), { is: 'glaze', of: 'paper', c: hex('#f3ead4') })
    const low = glazed ? y0 + 0.85 : y0 + 0.5
    const hi = glazed ? y1 - 0.14 : y1 - 0.1
    for (const k of [1, 2]) b.put(plankAt(x0 + g + ((x1 - x0 - 2 * g) * k) / 3, (low + hi) / 2, z + 0.004, 0.008, (hi - low) / 2, 0.006, 0), leaf, { up: true })
    for (const k of glazed ? [1, 2] : [1, 2, 3, 4]) b.put(plankAt((x0 + x1) / 2, low + ((hi - low) * k) / (glazed ? 3 : 5), z + 0.004, (x1 - x0) / 2 - g, 0.008, 0.0055, 0), leaf)
    for (const s of [low, hi]) b.put(plankAt((x0 + x1) / 2, s, z + 0.004, (x1 - x0) / 2 - g + 0.02, 0.014, 0.008, 0.002), leaf)
    for (const s of [x0 + g, x1 - g]) b.put(plankAt(s, (low + hi) / 2, z + 0.004, 0.014, (hi - low) / 2, 0.008, 0.002), leaf, { up: true })
    if (glazed) front(b, D, x0 + 0.05, x1 - 0.05, y0 + 0.08, y0 + 0.8, z - 0.004, { hand: 'no', kind: 'framed', f: leaf })
  } else {
    const kind = D.door === 'glass' || D.door === 'cane' || D.door === 'lattice' || (D.door === 'flat' && D.look.id !== 'modern' && D.look.id !== 'industrial') ? 'framed' : D.door
    if (kind !== 'flat') {
      const mid = y0 + 0.86
      const q = kind === 'framed' ? [[y0 + 0.06, mid], [mid, y1 - 0.06]] : [[y0 + 0.04, y1 - 0.04]] // prettier-ignore
      for (const [p, r] of q) front(b, D, x0 + 0.05, x1 - 0.05, p, r, z - 0.004, { hand: 'no', kind, f: leaf })
    }
  }
  const kx = x1 - 0.085
  b.put(turned([[0.026, -0.006], [0.024, 0.006], [0.009, 0.01], [0.009, 0.04], [0.026, 0.05], [0.028, 0.062], [0.016, 0.074], [0, 0.076]], 9), D.metal, { at: [kx, y0 + 1.0, z + (D.door === 'flat' ? 0.004 : 0.014)], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
  for (const y of [0.3, y1 - y0 - 0.3]) b.put(rod([x0 + 0.024, y0 + y - 0.05, z + 0.004], [x0 + 0.024, y0 + y + 0.05, z + 0.004], 0.008, { seg: 6 }), D.metal)
  for (const g of [x0, x1]) b.put(plank(g === x0 ? g - c : g - 0.004, g === x0 ? g + 0.004 : g + c, y0, y1, -0.003, 0.022, 0.004), f, { up: true })
  const over = D.look.cornice > 0.5 ? 0.02 : 0
  b.put(plank(x0 - c - over, x1 + c + over, y1 - 0.004, y1 + c + over, -0.003, 0.026 + over, 0.005), f)
  b.put(plank(x0, x1, y0 - 0.004, y0 + 0.006, -t, 0.01, 0.002), f, { tone: 0.8 })
}
/** How far a sloping ceiling comes into the room for every metre it rises. */
export const LEAN = 0.6
export type RoofAsk = { hx: number; hz: number; y0: number; knee: number; high: number; t: number; windows: number; panes: PaneId; view: ViewId; kind: WallId }
/** The ceiling that comes down to the right wall, with windows in it: a wall laid aslant. */
export function roof(b: Bench, D: Design, d: Dice, a: RoofAsk) {
  const { hx, hz, y0, knee, high, t, windows } = a
  const lean = Math.atan(LEAN)
  const long = (high - knee) / Math.cos(lean)
  const side = b.side('roof')
  const holes = Array.from({ length: windows }, (_, k): Hole => {
    const x = -hz + (2 * hz * (k + 0.5)) / windows
    return { x0: x - 0.36, x1: x + 0.36, y0: 0.32, y1: Math.min(long - 0.25, 1.3) }
  })
  const dim = (x: number, y: number) => 1 - 0.16 * Math.exp(-y / 0.3) - 0.17 * Math.exp(-(x + hz) / 0.24)
  wall(side, D, d, {
    x0: -hz - t,
    x1: hz,
    y0: 0,
    y1: long,
    t,
    ends: false,
    kind: a.kind,
    holes,
    panes: a.panes === 'arch' ? 'cross' : a.panes,
    dim: (x, y) => Math.max(0.5, dim(x, y)),
    view: a.view,
    bare: true,
  })
  // rafters between the windows
  const n = Math.max(2, Math.round((2 * hz) / 1.1))
  for (let k = 0; k <= n; k++) {
    const x = Math.min(hz - 0.04, Math.max(-hz + 0.05, -hz + (2 * hz * k) / n))
    if (!holes.some((h) => x + 0.05 > h.x0 - 0.1 && x - 0.05 < h.x1 + 0.1)) side.put(plank(x - 0.038, x + 0.038, 0.001, long, -0.004, 0.075, 0.006, 'z', true), trimOf(D), { up: true })
  }
  const at = new Bench(d, b.grain, b.level).take(side, [0, 0, 0], -Math.PI / 2)
  for (const s of Object.values(at.s)) s.place([hx, y0 + knee, 0], [0, 0, lean])
  b.take(at)
}
/** Cuts a back wall off under that ceiling. */
export function underRoof(b: Bench, hx: number, y0: number, knee: number) {
  b.s = Object.fromEntries(Object.entries(b.s).map(([k, s]) => [k, cutOff(s, 1, LEAN, hx + LEAN * (y0 + knee) + 0.06)]))
}
