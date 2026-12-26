import type { V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Row as BaseRow, Style, Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { Bench, hex, lit, mixed } from './bench'
import { AUTO, setOf } from './engine'
import { plank, plankAt } from './form'
import { Layout, type Item } from './layout'
import { lookOf, LOOKS, type Design } from './looks'
import { LIT, NEEDS, PLANS, ROOMS, type RoomId } from './plan'
import { floor, FLOORS, PANES, trimOf, wall, WALLS, type FloorId, type Hole, type PaneId, type WallId } from './shell'

// A whole room, as one sees it in a designer's drawing: two walls whole, two cut away, and everything in it of one set.

const MOST = 30000
const T = 0.12
const EARTHY = ['rustic', 'mediterranean', 'cottage', 'bamboo']
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const FY = 0.1
const FLOOR: [FloorId, string][] = [['boards', 'קרשים'], ['wide', 'קרשים רחבים'], ['herringbone', 'אדרה'], ['checker', 'שחמט'], ['tiles', 'אריחים מצוירים'], ['terracotta', 'חרס'], ['mats', 'מחצלות'], ['stone', 'אבן']] // prettier-ignore
const WALL: [WallId, string][] = [['plain', 'חלק'], ['panels', 'לוחות עד החצי'], ['beads', 'פסי עץ עד החצי'], ['stripes', 'טפט פסים'], ['cladding', 'קרשים'], ['tiles', 'אריחים'], ['brick', 'לבנים'], ['frame', 'קורות'], ['paper', 'מסגרות עץ']] // prettier-ignore
const PANE: [PaneId, string][] = [['cross', 'צלב'], ['grid', 'משבצות'], ['plain', 'פשוט'], ['arch', 'קשת'], ['tall', 'פסים']] // prettier-ignore

const rows: BaseRow[] = [
  { key: 'room', label: 'איזה חדר', group: 'החדר', kind: 'choice', options: ROOMS.map((r) => [r.id, r.label]), usual: 'living' },
  { key: 'look', label: 'סגנון', group: 'החדר', kind: 'choice', options: LOOKS.map((l) => [l.id, l.label]), usual: 'rustic' },
  { key: 'plan', label: 'צירוף צבעים', group: 'החדר', kind: 'range', min: 1, max: 6, step: 1, usual: 1, as: 'n' },
  { key: 'wide', label: 'רוחב', group: 'גודל', kind: 'range', min: 0, max: 1, usual: 0.35, as: '%' },
  { key: 'deep', label: 'עומק', group: 'גודל', kind: 'range', min: 0, max: 1, usual: 0.35, as: '%' },
  { key: 'tall', label: 'גובה הקירות', group: 'גודל', kind: 'range', min: 2.3, max: 3.2, usual: 2.6, as: 'm' },
  { key: 'full', label: 'כמה מלא', group: 'סידור', kind: 'range', min: 0, max: 1, usual: 0.65, as: '%' },
  { key: 'order', label: 'סידור אחר', group: 'סידור', kind: 'range', min: 1, max: 12, step: 1, usual: 1, as: 'n' },
  { key: 'entry', label: 'הדלת', group: 'קירות', kind: 'choice', options: [['back', 'בקיר האחורי'], ['right', 'בקיר הימני']], usual: 'back' }, // prettier-ignore
  { key: 'windows', label: 'חלונות', group: 'קירות', kind: 'range', min: 0, max: 4, step: 1, usual: 2, as: 'n' },
  { key: 'panes', label: 'סוג החלון', group: 'קירות', kind: 'choice', options: [AUTO, ...PANE], usual: 'auto', when: (v) => (v.windows as number) > 0 },
  { key: 'curtains', label: 'וילונות', group: 'קירות', kind: 'toggle', usual: true, odds: 0.7, when: (v) => (v.windows as number) > 0 },
  { key: 'wall', label: 'קירות', group: 'קירות', kind: 'choice', options: [AUTO, ...WALL], usual: 'auto' },
  { key: 'floor', label: 'רצפה', group: 'קירות', kind: 'choice', options: [AUTO, ...FLOOR], usual: 'auto' },
  { key: 'lamp', label: 'מנורה מהתקרה', group: 'סידור', kind: 'toggle', usual: true, odds: 0.6 },
  { key: 'finish', label: 'הרהיטים', group: 'סידור', kind: 'choice', options: [AUTO, ['wood', 'עץ'], ['paint', 'צבועים']], usual: 'auto' },
]
const sizeOf = (id: unknown) => ROOMS.find((r) => r.id === id) ?? ROOMS[0]
/** The windows and the door: the door by an outer end, windows spread over what is left. */
function openings(v: Values, d: Dice, hx: number, hz: number, h: number, fewer: number): Record<'back' | 'right', Hole[]> {
  const id = v.room as RoomId
  const out: Record<'back' | 'right', Hole[]> = { back: [], right: [] }
  const shop = id === 'shop' || id === 'cafe'
  const dw = shop ? 0.98 : 0.88
  const dh = Math.min(shop ? 2.12 : 2.04, h - 0.18)
  const at = v.entry === 'right' ? 'right' : 'back'
  // (never in the corner between the two walls)
  const u = at === 'back' ? -hx + 0.2 + dw / 2 : hz - 0.2 - dw / 2
  out[at].push({ x0: u - dw / 2, x1: u + dw / 2, y0: FY, y1: FY + dh, door: true })
  const sill = sizeOf(id).sill
  const top = Math.min(h - 0.2, 2.12)
  let n = Math.max(1, (v.windows as number) - fewer) * Math.sign(v.windows as number)
  const share = { back: 0, right: 0 }
  const first = d.of('first').yes(id === 'kitchen' || id === 'farm' ? 1 : 0.6) ? 'back' : 'right'
  const second = first === 'back' ? 'right' : 'back'
  share[first] = Math.ceil(n / 2)
  share[second] = Math.floor(n / 2)
  for (const w of ['back', 'right'] as const) {
    n = share[w]
    if (!n) continue
    const half = w === 'back' ? hx : hz
    const [a, b] = at === w ? (w === 'back' ? [u + dw / 2 + 0.2, half - 0.25] : [-half + 0.25, u - dw / 2 - 0.2]) : [-half + 0.25, half - 0.25]
    const room = b - a
    const wide = Math.min(id === 'bathroom' ? 0.8 : shop ? 1.5 : d.of(`${w} wide`).in(0.95, 1.35), room / n - 0.3)
    if (wide < 0.45) continue
    // (side by side, so a stretch of the wall stays whole for what is tall)
    const step = Math.min(wide + 0.34, room / n)
    const long = wide + step * (n - 1)
    const over = d.of(`${w} at`).pick([0.5, 0.12, 0.88, 0.3, 0.7])
    for (let k = 0; k < n; k++) {
      const m = a + wide / 2 + (room - long) * over + k * step
      out[w].push({ x0: m - wide / 2, x1: m + wide / 2, y0: FY + sill, y1: FY + Math.max(sill + 0.5, top) })
    }
  }
  return out
}
/** How much light what stands about takes from a spot. */
const shadow = (gap: number, k: number, far: number) => k * Math.exp(-Math.max(0, gap) / far)
const off = (a: number, b: number, v: number) => Math.max(a - v, v - b, 0)

type Room = { b: Bench; L: Layout; D: Design; hx: number; hz: number; h: number }
/** The room's things, in one arrangement of its openings. */
function arrange(v: Values, D: Design, d: Dice, seed: number, hx: number, hz: number, h: number, fewer: number): Room {
  const id = v.room as RoomId
  const b = new Bench(d.of('room'), D.wood.c, 0)
  // (what the walls and the floor will take is kept back)
  const L = new Layout(b, D, seed, hx, hz, FY, h, 20500)
  Object.assign(L.holes, openings(v, d.of('openings'), hx, hz, h, fewer))
  for (const w of ['back', 'right'] as const)
    for (const q of L.holes[w])
      if (q.door)
        L.keep.push(w === 'back' ? { x0: q.x0 - 0.02, x1: q.x1 + 0.02, z0: -hz, z1: -hz + 0.85, y0: 0, y1: 2.2 } : { x0: hx - 0.85, x1: hx, z0: q.x0 - 0.02, z1: q.x1 + 0.02, y0: 0, y1: 2.2 })
  PLANS[id]({ L, d: d.of('plan'), full: v.full as number, curtains: () => v.curtains && id !== 'bathroom' && drapes(L, d, id) })
  if (v.lamp) hanging(b, L, D, d.of('lamp'), id)
  return { b, L, D, hx, hz, h }
}
/** How much of what the room is for is not in it. */
const lack = (id: RoomId, L: Layout) => {
  const has = (l: string[]) => L.items.some((i) => l.includes(i.kind))
  return NEEDS[id].must.filter((l) => !has(l)).length * 10 + NEEDS[id].want.filter((l) => !has(l)).length
}
export function furnish(v: Values, seed: number): Room {
  const D = setOf({ ...v, plan: v.plan }, seed)
  const id = v.room as RoomId
  // (as big as what it is for asks, its two sliders within that)
  const s = sizeOf(id)
  const [hx, hz, h] = [lerp(s.w[0], s.w[1], v.wide as number) / 2, lerp(s.d[0], s.d[1], v.deep as number) / 2, v.tall as number]
  // where the openings leave no place for what matters, they and the rest are tried another way, at last with a
  // window less: the best is kept
  let best: Room | undefined
  let least = Infinity
  for (let k = 0; k < 7 && least > (k > 2 ? 9 : 0); k++) {
    const r = arrange(v, D, dice(seed).of(`order ${v.order} ${k}`), seed, hx, hz, h, Math.floor(k / 3))
    const q = lack(id, r.L)
    if (q < least) [best, least] = [r, q]
  }
  const r = best!
  shell(r.b, D, dice(seed).of('shell'), v, r.L, r.L.holes, hx, hz, h)
  return r
}
function drapes(L: Layout, d: Dice, id: RoomId) {
  const long = id !== 'kitchen' && id !== 'farm' && d.of('long').yes(0.6)
  for (const w of ['back', 'right'] as const) {
    const all = L.holes[w].filter((q) => !q.door)
    const hang = (q: Hole, from: number, name: string, dry: boolean) => {
      const top = q.y1 - FY + 0.13
      // (two windows close by share the wall between them)
      const by = Math.min(0.36, ...L.holes[w].filter((o) => o !== q).map((o) => Math.max(o.x0 - q.x1, q.x0 - o.x1) - 0.12))
      const y = from < 0 ? top + from : from
      return L.hang('curtains', w, (q.x0 + q.x1) / 2, y, { w: q.x1 - q.x0 + by, d: 0.11, h: top - y }, { near: 0.02, gap: 0, across: true, dry }, name)
    }
    if (!all.length) continue
    // to the floor, to the sill, or only a gathered head where something stands before a window: the same on the whole wall
    const sill = all[0].y0 - FY
    const ways: [number, string][] = [...(long ? [[0.02, 'curtains'] as [number, string]] : []), [sill - 0.1, 'curtains short'], [sill + 0.015, 'curtains sill'], [-0.42, 'valance']]
    const way = ways.find(([y, name]) => all.every((q) => hang(q, y, name, true)))
    if (way) for (const q of all) hang(q, way[0], way[1], false)
  }
  L.left = L.left.filter((l) => !l.startsWith('curtains'))
}
/** A beam from the back wall, and a lamp hung from it over what the room is about. */
function hanging(b: Bench, L: Layout, D: Design, d: Dice, id: RoomId) {
  const over = L.items.find((i) => LIT[id]?.includes(i.kind))
  const spots: V3[] = id === 'cafe' ? L.items.filter((i) => i.kind === 'cafebar').flatMap((i) => [-0.55, 0.55].map((k): V3 => [i.x + k, 0, i.z])) : id === 'dining' && over && over.x1 - over.x0 > 1.5 && d.yes(0.4) ? [-0.42, 0.42].map((k): V3 => [over.x + k, 0, over.z]) : [over ? [over.x, 0, over.z] : [-0.1, 0, 0.1]] // prettier-ignore
  const y = FY + L.high - 0.2
  const thin = D.look.id === 'modern' || D.look.id === 'scandi' || D.look.id === 'sixties' || D.look.id === 'deco' || D.look.id === 'industrial'
  const f = D.look.id === 'industrial' ? D.dark : thin ? D.metal : D.look.id === 'royal' || D.look.id === 'cottage' || D.look.id === 'play' ? trimOf(D) : D.wood
  const [r, t] = thin ? [0.012, 0.012] : [0.05, 0.055]
  const kind = spots.length === 1 && D.look.cornice > 0.4 && (id === 'dining' || id === 'living' || id === 'bedroom' || id === 'farm') && d.yes(0.65) ? 'chandelier' : 'pendant'
  // (a lamp on a thin rail is for over something; without that it needs a beam)
  if (thin && !over) return
  const small = spots.length > 1 || id === 'bathroom'
  const bottom = over && LIT[id] && id !== 'living' ? 1.42 : Math.min(1.75, L.high - 0.75)
  for (const [x, , z] of spots) {
    const p = L.make(kind, { w: kind === 'chandelier' ? 0.72 : small ? 0.32 : 0.46, d: 0.46, h: Math.max(0.42, y - t - FY - bottom) })
    const e = p.box()
    if (L.dear(p)) return
    const foot = y - t - e.max[1] + 0.002
    // (a beam runs on past its lamp, and ends where the ceiling was cut)
    const z1 = Math.min(L.hz, z + (thin ? 0.12 : 0.42))
    if (foot < FY + 1.25 || L.holes.back.some((q) => q.y1 > y - 0.08 && x > q.x0 - 0.1 && x < q.x1 + 0.1)) continue
    if (L.items.some((i) => i.y1 > y - t - 0.03 && x + r > i.x0 && x - r < i.x1 && z1 > i.z0)) continue
    if (L.items.some((i) => i.y1 > foot && x + e.max[0] > i.x0 && x - e.max[0] < i.x1 && z + e.max[2] > i.z0 && z - e.max[2] < i.z1)) continue
    b.put(plank(x - r, x + r, y - t, y + t, -L.hz - 0.01, z1, thin ? 0.003 : 0.012, 'x', true), f)
    if (!thin) b.put(plankAt(x, y - 0.12, -L.hz + 0.07, 0.03, 0.1, 0.08, 0.01, 'x'), f)
    L.set(kind, p, x, foot, z, 0, { soft: true, ground: false })
  }
}
function shell(b: Bench, D: Design, d: Dice, v: Values, L: Layout, holes: Record<'back' | 'right', Hole[]>, hx: number, hz: number, h: number) {
  const id = v.room as RoomId
  const wet = id === 'bathroom' || id === 'kitchen' || id === 'farm'
  const low = L.items.filter((i) => i.y0 < FY + 0.02 && i.kind !== 'rug')
  // the floor darkens under and round what stands on it, and along the walls
  const onFloor = (x: number, z: number) => {
    let k = 1 - shadow(z + hz, 0.16, 0.16) - shadow(hx - x, 0.16, 0.16)
    for (const i of low) {
      const g = Math.hypot(off(i.x0, i.x1, x), off(i.z0, i.z1, z))
      if (g < 0.4) k *= 1 - shadow(g, 0.24, 0.1)
    }
    return Math.max(0.42, k)
  }
  const flooring: FloorId =
    v.floor !== 'auto'
      ? (v.floor as FloorId)
      : id === 'bathroom'
        ? d.of('wet floor').pick(D.look.id === 'japanese' ? ['stone'] : ['checker', 'tiles', 'stone', ...(EARTHY.includes(D.look.id) ? (['terracotta'] as const) : [])])
        : id === 'kitchen' || id === 'farm' || id === 'cafe'
          ? d.of('floor').pick([...FLOORS[D.look.id].filter((k) => k !== 'mats'), 'checker', D.look.id === 'mediterranean' ? 'tiles' : EARTHY.includes(D.look.id) ? 'terracotta' : 'stone'])
          : d.of('floor').pick(FLOORS[D.look.id])
  const walls: WallId =
    v.wall !== 'auto' ? (v.wall as WallId) : id === 'bathroom' ? (D.look.id === 'japanese' ? 'cladding' : 'tiles') : wet && d.of('tiled').yes(0.35) ? 'tiles' : d.of('wall').pick(WALLS[D.look.id])
  const panes: PaneId = v.panes !== 'auto' ? (v.panes as PaneId) : d.of('panes').pick(PANES[D.look.id])
  // the slab, its edge where the room is cut
  const edge = { is: 'paint' as const, c: mixed(lit(D.wall, 0.8), hex('#b9a88c'), 0.5) }
  b.put(plank(-hx - 0.05, hx + T, 0, FY - 0.002, -hz - T, hz + 0.05, 0.008), edge)
  for (const [x0, x1, z0, z1] of [[-hx - 0.05, -hx, -hz, hz + 0.05], [-hx - 0.05, hx + T, hz, hz + 0.05]]) b.put(plank(x0, x1, FY - 0.02, FY + 0.006, z0, z1, 0.004), D.look.id === 'industrial' ? D.dark : D.wood) // prettier-ignore
  floor(b, D, d.of('laid'), flooring, hx, hz, FY, onFloor)
  for (const w of ['back', 'right'] as const) {
    const side = b.side(w)
    const half = w === 'back' ? hx : hz
    const by = L.items
      .filter((i) => (w === 'back' ? i.z0 < -hz + 0.3 : i.x1 > hx - 0.3))
      .map((i) => (w === 'back' ? { u0: i.x0, u1: i.x1, y0: i.y0, y1: i.y1, g: i.z0 + hz } : { u0: i.z0, u1: i.z1, y0: i.y0, y1: i.y1, g: hx - i.x1 }))
    const dim = (u: number, y: number) => {
      let k = 1 - shadow(y - FY, 0.13, 0.22) - shadow(w === 'back' ? half - u : u + half, 0.17, 0.24)
      for (const i of by) {
        const g = Math.hypot(off(i.u0, i.u1, u), off(i.y0, i.y1, y))
        if (g < 0.4) k *= 1 - shadow(g + i.g * 0.5, 0.2, 0.11)
      }
      return Math.max(0.5, k)
    }
    wall(side, D, d.of(`wall ${walls}`), {
      x0: w === 'back' ? -half : -half + 0.003,
      x1: half,
      y0: FY,
      y1: FY + h,
      t: T,
      ends: w === 'back',
      kind: walls,
      holes: holes[w],
      panes,
      dim,
      glazed: id === 'shop' || id === 'cafe',
      wet: id === 'bathroom',
    })
    b.take(side, w === 'back' ? [0, 0, -hz] : [hx, 0, 0], w === 'back' ? 0 : -Math.PI / 2)
    const q = holes[w].find((o) => o.door)
    if (q) b.mark('door', w === 'back' ? [(q.x0 + q.x1) / 2, FY, -hz] : [hx, FY, (q.x0 + q.x1) / 2], { turn: w === 'back' ? 0 : -Math.PI / 2, room: [(q.x1 - q.x0) / 2, 0.1] })
  }
  b.solid(-hx, hx + T, 0, FY + h, -hz - T, -hz)
    .solid(hx, hx + T, 0, FY + h, -hz, hz)
    .solid(-hx, hx, 0, FY, -hz, hz)
}
export const room: Engine<Thing> = {
  id: 'room',
  title: 'חדר',
  v: 1,
  most: MOST,
  rows,
  styles: LOOKS.map((l): Style => ({
    id: l.id,
    label: l.label,
    set: {
      look: l.id,
      room: {
        any: ROOMS.map((r) => r.id),
        odds: ROOMS.map((r) => (r.id === 'farm' && !['rustic', 'cottage', 'mediterranean', 'classic', 'bamboo'].includes(l.id) ? 0.2 : r.id === 'child' && l.id === 'play' ? 3 : 1)),
      },
      plan: { any: l.plans.map((_, k) => k + 1) },
      wide: { from: 0, to: 0.6 },
      deep: { from: 0, to: 0.5 },
      tall: { from: 2.4, to: 2.9 },
      full: { from: 0.5, to: 1 },
      order: { from: 1, to: 12 },
      entry: { any: ['back', 'right'] },
      windows: { any: [1, 2, 2, 2, 3, 3, 4] },
      ...Object.fromEntries(['panes', 'wall', 'floor', 'finish'].map((k) => [k, 'auto'])),
    },
  })),
  settle: (v) => ({ ...v, plan: Math.min(v.plan as number, lookOf(v.look).plans.length) }),
  make: (v, seed) => furnish(v, seed).b.done(6, false),
}
export type { Item }
export default room
