import { dice, type Dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Row as BaseRow, Style, Values } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { Bench, hex, lit, mixed } from './bench'
import { AUTO, ROOM, setOf } from './engine'
import { plank, plankAt, rod, turned } from './form'
import { Layout, type Item, type WallName } from './layout'
import { lookOf, LOOKS, type Design } from './looks'
import { doings } from './acts'
import { trinketsFor } from './hung'
import { artsFor, VIEWS, type ViewId } from './pictures'
import { LIT, NEEDS, PLANS, ROOMS, SEASONS, SHAPES, type Nook, type RoomId, type SeasonId, type ShapeId } from './plan'
import { floor, FLOORS, LEAN, niche, PANES, roof, trimOf, underRoof, wall, WALLS, type FloorId, type Hole, type PaneId, type WallId } from './shell'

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
  { key: 'shape', label: 'צורת החדר', group: 'גודל', kind: 'choice', options: SHAPES.map((q) => [q.id, q.label]), usual: 'plain' },
  { key: 'full', label: 'כמה מלא', group: 'סידור', kind: 'range', min: 0, max: 1, usual: 0.65, as: '%' },
  { key: 'order', label: 'סידור אחר', group: 'סידור', kind: 'range', min: 1, max: 12, step: 1, usual: 1, as: 'n' },
  { key: 'lived', label: 'כמה גרים בו', group: 'סידור', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%' },
  { key: 'season', label: 'עונה או חגיגה', group: 'סידור', kind: 'choice', options: SEASONS, usual: 'none' },
  { key: 'entry', label: 'הדלת', group: 'קירות', kind: 'choice', options: [['back', 'בקיר האחורי'], ['right', 'בקיר הימני']], usual: 'back' }, // prettier-ignore
  { key: 'windows', label: 'חלונות', group: 'קירות', kind: 'range', min: 0, max: 4, step: 1, usual: 2, as: 'n' },
  { key: 'view', label: 'מה רואים בחלון', group: 'קירות', kind: 'choice', options: [AUTO, ...VIEWS], usual: 'auto' },
  { key: 'panes', label: 'סוג החלון', group: 'קירות', kind: 'choice', options: [AUTO, ...PANE], usual: 'auto', when: (v) => (v.windows as number) > 0 },
  { key: 'curtains', label: 'וילונות', group: 'קירות', kind: 'toggle', usual: true, odds: 0.7, when: (v) => (v.windows as number) > 0 },
  { key: 'wall', label: 'קירות', group: 'קירות', kind: 'choice', options: [AUTO, ...WALL], usual: 'auto' },
  { key: 'floor', label: 'רצפה', group: 'קירות', kind: 'choice', options: [AUTO, ...FLOOR], usual: 'auto' },
  { key: 'lamp', label: 'מנורה מהתקרה', group: 'סידור', kind: 'toggle', usual: true, odds: 0.6 },
  { key: 'finish', label: 'הרהיטים', group: 'סידור', kind: 'choice', options: [AUTO, ['wood', 'עץ'], ['paint', 'צבועים']], usual: 'auto' },
  { key: 'fine', label: 'פירוט', group: 'סידור', kind: 'range', min: 0.3, max: 1, usual: 1, as: '%', still: true },
]
const sizeOf = (id: unknown) => ROOMS.find((r) => r.id === id) ?? ROOMS[0]
const SHOPS: RoomId[] = ['shop', 'cafe', 'bakery']
const TALL: RoomId[] = ['bedroom', 'study', 'library', 'shop', 'bakery', 'clinic', 'hall', 'cabin']
/** The door by an outer end of its wall, a niche in the back wall, windows side by side in what is left. */
function openings(v: Values, d: Dice, L: Layout, shape: ShapeId, fewer: number, ask: Fit): Nook | undefined {
  const id = v.room as RoomId
  const { holes: out, high: h } = L
  const shop = SHOPS.includes(id)
  const dw = shop ? 0.98 : 0.88
  const dh = Math.min(shop ? 2.12 : 2.04, h - 0.18)
  const at = v.entry === 'right' && shape !== 'attic' ? 'right' : 'back'
  // (never in the corner between the two walls)
  const end = at === 'back' ? -L.hx + 0.2 + dw / 2 : L.hz - 0.2 - dw / 2
  const u = at === 'back' && ask.door !== undefined ? Math.max(end, Math.min(-end, ask.door)) : end
  out[at].push({ x0: u - dw / 2, x1: u + dw / 2, y0: FY, y1: FY + dh, door: true, ...(ask.home && { wide: true }) })
  // a home's other door, shut, in the right wall by its open end: the way to what is never seen
  const closet = ask.home && at === 'back' && L.hz > 1.5 ? L.hz - 0.25 - 0.4 : null
  if (closet !== null) out.right.push({ x0: closet - 0.4, x1: closet + 0.4, y0: FY, y1: FY + Math.min(2.04, h - 0.18), door: true })
  /** what of a wall is free for windows */
  const left = (w: WallName): [number, number] => {
    const { mid, half } = L.faces[w]
    const [a, b] = [mid - half + 0.25, mid + half - 0.25 - (w === 'back' && L.roof ? 0.75 : 0)]
    if (w === 'right' && closet !== null) return [a, Math.min(b, closet - 0.6)]
    if (at !== w) return [a, b]
    // (the door wherever it is: the longer stretch beside it)
    if (w === 'back') return u - dw / 2 - 0.2 - a > b - (u + dw / 2 + 0.2) ? [a, u - dw / 2 - 0.2] : [Math.max(a, u + dw / 2 + 0.2), b]
    return [a, Math.min(b, u - dw / 2 - 0.2)]
  }
  let nook: Nook | undefined
  if (shape === 'bay' || shape === 'niche') {
    const [a, b] = left('back')
    const wide = Math.min(shape === 'bay' ? d.of('bay').in(1.5, 1.9) : d.of('niche').in(1.0, 1.5), b - a - 0.7)
    if (wide > 0.9) {
      const x0 = a + 0.1 + (b - a - 0.2 - wide) * d.of('nook at').pick([0.5, 0.25, 0.75, 1])
      nook = { x0, x1: x0 + wide, high: Math.min(2.1, h - 0.3), deep: shape === 'bay' ? 0.62 : 0.5, bay: shape === 'bay' }
      out.back.push({ x0, x1: x0 + wide, y0: FY, y1: FY + nook.high, open: true })
    }
  }
  const sill = sizeOf(id).sill
  const top = Math.min(h - 0.2, 2.12)
  // (where tall things have to stand by the walls, two windows are enough)
  const most = TALL.includes(id) ? 2 : 4
  const n = Math.max(1, Math.min(most, v.windows as number) - fewer) * Math.sign(v.windows as number)
  const back: WallName[] = nook ? ['right'] : L.cut ? ['back', 'right', 'back2'] : L.roof ? ['back'] : ['back', 'right']
  if (id !== 'kitchen' && id !== 'farm' && !d.of('first').yes(0.6)) back.push(back.shift()!)
  const share = new Map<WallName, number>()
  for (let k = 0; k < n; k++) share.set(back[k % back.length], (share.get(back[k % back.length]) ?? 0) + 1)
  for (const [w, many] of share) {
    const [a, b] = left(w)
    const room = b - a
    let m = many
    while (m > 0 && room / m - 0.3 < 0.45) m--
    if (!m) continue
    const wide = Math.min(id === 'bathroom' ? 0.8 : shop ? 1.5 : id === 'sunroom' ? 1.6 : d.of(`${w} wide`).in(0.95, 1.35), room / m - 0.3)
    // (side by side, so a stretch of the wall stays whole for what is tall)
    const step = Math.min(wide + 0.34, room / m)
    const long = wide + step * (m - 1)
    const over = d.of(`${w} at`).pick([0.5, 0.12, 0.88, 0.3, 0.7])
    for (let k = 0; k < m; k++) {
      const x = a + wide / 2 + (room - long) * over + k * step
      out[w].push({ x0: x - wide / 2, x1: x + wide / 2, y0: FY + sill, y1: FY + Math.max(sill + 0.5, top) })
    }
  }
  return nook
}
/** How much light what stands about takes from a spot. */
const shadow = (gap: number, k: number, far: number) => k * Math.exp(-Math.max(0, gap) / far)
const off = (a: number, b: number, v: number) => Math.max(a - v, v - b, 0)

/** What whoever makes a home of a room asks of it (../life/rooms.ts). */
export type Fit = {
  /** the floor's width and depth in metres, whatever the two sliders say */
  fit?: [number, number]
  /** where the door's middle is along the back wall (x) */
  door?: number
  /** a piece it must have, where it can: `television` */
  must?: string
  /** half the body that must pass from the door to every piece (layout.ts, `body`) */
  body?: number
  /** somebody lives in it: its door stands open, and a second one, shut, is in the right wall */
  home?: boolean
  /** each wall a thing of its own, with what hangs on it (`Room.walls`): whoever draws it may leave one out */
  apart?: boolean
}
export type Room = { b: Bench; L: Layout; D: Design; hx: number; hz: number; h: number; shape: ShapeId; nook?: Nook; beams: number[]; walls?: Partial<Record<WallName, Bench>> }
const KNEE = 1.02
/** What the walls are made of. */
function walledWith(v: Values, D: Design, id: RoomId, d: Dice): WallId {
  return v.wall !== 'auto'
    ? (v.wall as WallId)
    : id === 'cabin'
      ? 'cladding'
      : id === 'bathroom'
        ? D.look.id === 'japanese'
          ? 'cladding'
          : 'tiles'
        : ['kitchen', 'farm', 'laundry', 'clinic', 'bakery'].includes(id) && d.of('tiled').yes(0.35)
          ? 'tiles'
          : d.of('wall').pick(WALLS[D.look.id])
}
/** The room's things, in one arrangement of its openings. */
function arrange(v: Values, D: Design, d: Dice, seed: number, hx: number, hz: number, h: number, fewer: number, made: Map<string, Bench>, light: number, ask: Fit): Room {
  const id = v.room as RoomId
  // (what the walls and the floor will take is kept back)
  const L = new Layout(D, seed, hx, hz, FY, h, 19500, light, made)
  L.walled = walledWith(v, D, id, dice(seed).of('shell'))
  if (ask.body) L.body = ask.body
  const shape = v.shape as ShapeId
  if (shape === 'corner') L.notch(hx - Math.max(1.1, hx * 0.62), -hz + Math.max(0.9, hz * 0.52))
  if (shape === 'attic') L.roof = (x) => Math.min(h, KNEE + (hx - x) / LEAN)
  const nook = openings(v, d.of('openings'), L, shape, fewer, ask)
  for (const w of ['back', 'right'] as const)
    for (const q of L.holes[w])
      if (q.door)
        // (a door that stands open takes its leaf's width of the way in: so much more is kept beside it)
        L.keep.push(
          w === 'back' ? { x0: q.x0 - 0.02, x1: q.x1 + (q.wide ? 0.3 : 0.02), z0: -hz, z1: -hz + 0.85, y0: 0, y1: 2.2 } : { x0: hx - 0.85, x1: hx, z0: q.x0 - 0.02, z1: q.x1 + 0.02, y0: 0, y1: 2.2 },
        )
  if (nook) L.keep.push({ x0: nook.x0, x1: nook.x1, z0: -hz, z1: -hz + 0.55, y0: 0, y1: 2, of: 'niche' })
  // a floor that lies higher, away from the door
  if (shape === 'step') {
    const deep = d.of('step').in(0.42, 0.5)
    L.steps.push(v.entry === 'right' ? { x0: -hx, x1: hx, z0: -hz, z1: -hz + Math.max(2.3, 2 * hz * deep), h: 0.17 } : { x0: hx - Math.max(2.3, 2 * hx * deep), x1: hx, z0: -hz, z1: hz, h: 0.17 })
  }
  // beams from wall to front, under the ceiling
  const n = Math.max(2, Math.round(hx / 0.85))
  Object.assign(L, { room: id, arts: artsFor(D.look.id, id, d.of('arts')), trinkets: trinketsFor(D.look.id, id, d.of('trinkets')) })
  const beams = shape === 'beams' ? Array.from({ length: n }, (_, k) => -hx + (2 * hx * (k + 0.5)) / n) : []
  PLANS[id]?.({
    L,
    d: d.of('plan'),
    id,
    full: v.full as number,
    lived: v.lived as number,
    season: v.season as SeasonId,
    nook,
    shape,
    curtains: () => v.curtains && id !== 'bathroom' && id !== 'sunroom' && drapes(L, d, id),
    must: ask.must,
  })
  if (v.lamp) hanging(L, D, d.of('lamp'), id, beams)
  return { b: new Bench(d.of('room'), D.wood.c, light), L, D, hx, hz, h, shape, nook, beams }
}
/** How much of what the room is for is not in it. */
const lack = (id: RoomId, L: Layout, must?: string) => {
  const has = (l: string[]) => L.items.some((i) => l.includes(i.kind))
  const q = NEEDS[id]
  const asked = must && !has([must]) ? 10 : 0
  if (!q) return asked
  return asked + q.must.filter((l) => !has(l)).length * 10 + q.want.filter((l) => !has(l)).length
}
/** A room arranged and nothing of it built: its pieces where they stand with their marks (`L.items`), its openings
 *  (`L.holes`), and the places to stand (`stands`). What a home's ground and spots are read from (../life/rooms.ts). */
export function laid(v: Values, seed: number, ask: Fit = {}): Room & { stands: Mark[] } {
  const D = setOf({ ...v, plan: v.plan }, seed)
  const id = v.room as RoomId
  const light = Math.max(0.3, (v.fine as number | undefined) ?? 1) * ROOM
  // (as big as what it is for asks, its two sliders within that; a room with a corner out of it is larger round it)
  const s = sizeOf(id)
  const more = v.shape === 'corner' ? 0.35 : 0
  const [hx, hz, h] = ask.fit
    ? [ask.fit[0] / 2, ask.fit[1] / 2, v.tall as number]
    : [(lerp(s.w[0], s.w[1], v.wide as number) + more) / 2, (lerp(s.d[0], s.d[1], v.deep as number) + more) / 2, v.tall as number]
  // where the openings leave no place for what matters, they and the rest are tried another way, at last with a
  // window less: the best is kept
  const made = new Map<string, Bench>()
  let best: Room | undefined
  let least = Infinity
  for (let k = 0; k < 7 && least > (k > 2 ? 9 : 0); k++) {
    const r = arrange(k > 4 ? { ...v, shape: 'plain' } : v, D, dice(seed).of(`order ${v.order} ${k}`), seed, hx, hz, h, Math.floor(k / 3), made, light, ask)
    const q = lack(id, r.L, ask.must)
    if (q < least) [best, least] = [r, q]
  }
  const r = best!
  return { ...r, stands: doings(r.L, dice(seed).of('doings'), FY) }
}
/** `ajar`: one door of one piece is made apart (the room's bench has it as its `leaf`), and what is behind it is there. */
export function furnish(v: Values, seed: number, ajar?: { item: number; opens: number }, ask: Fit = {}): Room {
  const { stands, ...r }: Room & { stands: Mark[] } = laid(v, seed, ask)
  if (ask.apart) r.walls = Object.fromEntries(r.L.walls.map((w) => [w, r.b.side(`apart ${w}`)]))
  r.L.build(r.b, ajar, r.walls)
  r.b.marks.push(...stands)
  shell(r, dice(seed).of('shell'), v)
  return r
}
function drapes(L: Layout, d: Dice, id: RoomId) {
  const long = id !== 'kitchen' && id !== 'farm' && d.of('long').yes(0.6)
  for (const w of L.walls) {
    const all = L.holes[w].filter((q) => !q.door && !q.open)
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
/** A lamp over what the room is about: from a rose at the ceiling's height, its wire run along to the back wall, or from
 *  the nearest beam. Small and high enough, so the room is seen under it. */
function hanging(L: Layout, D: Design, d: Dice, id: RoomId, beams: number[]) {
  const over = L.items.find((i) => LIT[id]?.includes(i.kind))
  const long = !!over && over.x1 - over.x0 > 1.5
  const bars = L.items.filter((i) => i.kind === 'cafebar' || i.kind === 'till')
  const spots: [number, number][] =
    (SHOPS.includes(id) || id === 'bar') && bars.length
      ? bars.flatMap((i) => [-0.55, 0.55].map((k): [number, number] => [i.x + k, i.z]))
      : id === 'dining' && long && d.yes(0.4)
        ? [-0.42, 0.42].map((k): [number, number] => [over!.x + k, over!.z])
        : [over ? [over.x, over.z] : [-0.1, 0.1]]
  const kind = spots.length === 1 && D.look.cornice > 0.4 && ['dining', 'living', 'bedroom', 'farm', 'library'].includes(id) && d.yes(0.5) ? 'chandelier' : 'pendant'
  const small = spots.length > 1 || id === 'bathroom' || id === 'hall'
  const ceiling = FY + L.high
  const bottom = over && LIT[id] && id !== 'living' ? 1.5 : Math.min(1.85, L.high - 0.6)
  for (const [x0, z] of spots) {
    // (it hangs from the nearest beam, if that is near enough)
    const beam = beams.slice().sort((a, b) => Math.abs(a - x0) - Math.abs(b - x0))[0]
    if (beam !== undefined && Math.abs(beam - x0) > 0.4 && over) continue
    const x = beam ?? x0
    if (Math.abs(x) > L.hx - 0.3 || z > L.hz - 0.3) continue
    const y = beam === undefined ? ceiling - 0.012 : ceiling - 0.17
    const p = L.make(kind, { w: kind === 'chandelier' ? 0.62 : small ? 0.28 : 0.38, d: 0.38, h: Math.max(0.4, y - FY - bottom) })
    const e = p.box()
    const foot = y - e.max[1] + 0.002
    if (L.dear(p) || foot < FY + 1.25 || (L.roof && L.roof(x + e.max[0]) < L.high)) continue
    if (L.cut && x + e.max[0] > L.cut.x0 && z - e.max[2] < L.cut.z1) continue
    if (L.items.some((i) => i.y1 > foot && x + e.max[0] > i.x0 && x - e.max[0] < i.x1 && z + e.max[2] > i.z0 && z - e.max[2] < i.z1)) continue
    if (beam === undefined) {
      const back = L.cut && x > L.cut.x0 ? L.cut.z1 : -L.hz
      const f = D.look.id === 'industrial' ? D.dark : D.linen
      L.also((b) => {
        b.put(turned([[0.058, 0], [0.056, 0.012], [0.02, 0.022], [0, 0.023]], 12), { is: 'glaze', c: f.c }, { at: [x, y - 0.004, z] }) // prettier-ignore
        b.put(rod([x, y + 0.008, z], [x, y + 0.008, back - 0.01], 0.0045, { seg: 5 }), { is: 'glaze', c: f.c })
      })
    }
    L.set(kind, p, x, foot, z, 0, { soft: true, ground: false })
  }
}
function shell(r: Room, d: Dice, v: Values) {
  const { b, D, L, hx, hz, h, nook, beams } = r
  const { holes } = L
  const id = v.room as RoomId
  const low = (at: number) => L.items.filter((i) => Math.abs(i.y0 - at) < 0.03 && i.kind !== 'rug')
  // the floor darkens under and round what stands on it, and along the walls
  const onFloor = (at: number) => {
    const all = low(at)
    return (x: number, z: number) => {
      let k = 1 - shadow(L.cut && x > L.cut.x0 ? Math.abs(z - L.cut.z1) : z + hz, 0.16, 0.16) - shadow(hx - x, 0.16, 0.16)
      for (const i of all) {
        const g = Math.hypot(off(i.x0, i.x1, x), off(i.z0, i.z1, z))
        if (g < 0.4) k *= 1 - shadow(g, 0.24, 0.1)
      }
      return Math.max(0.42, k)
    }
  }
  const flooring: FloorId =
    v.floor !== 'auto'
      ? (v.floor as FloorId)
      : id === 'bathroom' || id === 'laundry' || id === 'clinic'
        ? d.of('wet floor').pick(D.look.id === 'japanese' ? ['stone'] : ['checker', 'tiles', 'stone', ...(EARTHY.includes(D.look.id) ? (['terracotta'] as const) : [])])
        : id === 'kitchen' || id === 'farm' || SHOPS.includes(id) || id === 'sunroom' || id === 'hall'
          ? d.of('floor').pick([...FLOORS[D.look.id].filter((k) => k !== 'mats'), 'checker', D.look.id === 'mediterranean' ? 'tiles' : EARTHY.includes(D.look.id) ? 'terracotta' : 'stone'])
          : d.of('floor').pick(FLOORS[D.look.id])
  const walls = L.walled
  const panes: PaneId = v.panes !== 'auto' ? (v.panes as PaneId) : d.of('panes').pick(PANES[D.look.id])
  const season = v.season as SeasonId
  const view: ViewId = v.view !== 'auto' ? (v.view as ViewId) : season === 'winter' ? 'snow' : id === 'cabin' ? d.of('view').pick(['forest', 'mountains', 'snow', 'sea']) : SHOPS.includes(id) || id === 'clinic' ? 'street' : d.of('view').pick(['garden', 'hills', 'sea', 'street', 'forest', 'field', 'mountains', 'garden']) // prettier-ignore
  // the slab, its edge where the room is cut
  const edge = { is: 'paint' as const, c: mixed(lit(D.wall, 0.8), hex('#b9a88c'), 0.5) }
  b.put(plank(-hx - 0.05, hx + T, 0, FY - 0.002, -hz - T, hz + 0.05, 0.008), edge)
  const trim = D.look.id === 'industrial' ? D.dark : D.wood
  for (const [x0, x1, z0, z1] of [[-hx - 0.05, -hx, -hz, hz + 0.05], [-hx - 0.05, hx + T, hz, hz + 0.05]]) b.put(plank(x0, x1, FY - 0.02, FY + 0.006, z0, z1, 0.004), trim) // prettier-ignore
  floor(b, D, d.of('laid'), flooring, hx, hz, FY, onFloor(FY))
  for (const s of L.steps) {
    // the higher floor on its own box, a board along its edge
    const [cx, cz, w, q] = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, (s.x1 - s.x0) / 2, (s.z1 - s.z0) / 2]
    const y = FY + s.h
    b.put(plank(s.x0, s.x1, FY - 0.004, y - 0.002, s.z0, s.z1, 0), { is: 'paint', c: mixed(D.wall, hex('#f1e9d9'), 0.5) })
    const top = b.side('step')
    const dark = onFloor(y)
    floor(top, D, d.of('laid high'), ['mats', 'boards', 'wide', 'herringbone'].includes(flooring) ? flooring : 'boards', w, q, y, (x, z) => dark(x + cx, z + cz))
    b.take(top, [cx, 0, cz])
    if (s.x0 > -hx + 0.1) b.put(plank(s.x0 - 0.022, s.x0 + 0.05, y - 0.028, y + 0.005, s.z0, s.z1, 0.006, 'z'), trim)
    if (s.z1 < hz - 0.1) b.put(plank(s.x0, s.x1, y - 0.028, y + 0.005, s.z1 - 0.05, s.z1 + 0.022, 0.006), trim)
  }
  for (const w of L.walls) {
    const side = b.side(w)
    const face = L.faces[w]
    const high = w === 'right' && L.roof ? KNEE : h
    const [u0, u1] = [face.mid - face.half, face.mid + face.half]
    const by = L.items
      .filter((i) => (face.x ? i.z0 < face.at + 0.3 && i.z1 > face.at : i.x1 > face.at - 0.3 && i.x0 < face.at))
      .map((i) => (face.x ? { u0: i.x0, u1: i.x1, y0: i.y0, y1: i.y1, g: i.z0 - face.at } : { u0: i.z0, u1: i.z1, y0: i.y0, y1: i.y1, g: face.at - i.x1 }))
    const dim = (u: number, y: number) => {
      // (dark in the corner it makes with the next wall: `back2` and `right` meet the corner at one end, as the rest do)
      let k = 1 - shadow(y - FY, 0.13, 0.22) - shadow(face.x ? u1 - u : u - u0, 0.17, 0.24)
      for (const i of by) {
        const g = Math.hypot(off(i.u0, i.u1, u), off(i.y0, i.y1, y))
        if (g < 0.4) k *= 1 - shadow(g + i.g * 0.5, 0.2, 0.11)
      }
      return Math.max(0.5, k)
    }
    wall(side, D, d.of(`wall ${walls}`), {
      x0: w === 'back' ? u0 : w === 'back2' ? u0 + 0.004 : u0 + 0.003,
      x1: w === 'right2' ? u1 - 0.002 : u1,
      y0: FY,
      y1: FY + high,
      t: T,
      ends: face.x,
      kind: walls,
      holes: holes[w],
      panes,
      dim,
      view,
      glazed: SHOPS.includes(id),
      wet: id === 'bathroom',
      bare: !!L.roof,
    })
    if (w === 'back' && nook)
      niche(side, D, d.of('niche'), { ...nook, y0: FY, y1: FY + nook.high, t: T, kind: nook.bay ? 'plain' : d.of('in it').pick(['plain', walls === 'tiles' ? 'plain' : walls]), panes, view })
    if (w === 'back' && L.roof) underRoof(side, hx, FY, KNEE)
    ;(r.walls?.[w] ?? b).take(side, face.x ? [0, 0, face.at] : [face.at, 0, 0], face.x ? 0 : -Math.PI / 2)
    const q = holes[w].find((o) => o.door)
    if (q) b.mark('door', face.x ? [(q.x0 + q.x1) / 2, FY, face.at] : [face.at, FY, (q.x0 + q.x1) / 2], { turn: face.x ? 0 : -Math.PI / 2, room: [(q.x1 - q.x0) / 2, 0.1] })
    // one may stand and look out of a window, where nothing is before it
    for (const o of holes[w].filter((q) => !q.door && !q.open)) {
      const m = (o.x0 + o.x1) / 2
      const [x, z] = L.spot(w, m, 0.42)
      if (L.free({ x0: x - 0.24, x1: x + 0.24, z0: z - 0.24, z1: z + 0.24, y0: FY, y1: FY + 1.7 }, { gap: 0 })) {
        b.mark('stand', [x, FY + (L.under({ x0: x, x1: x, z0: z, z1: z }) ?? 0), z], { turn: face.x ? Math.PI : Math.PI / 2, act: 'shade', room: [0.3, 0.3] })
        break
      }
    }
  }
  if (L.cut) {
    // the corner that stands out into the room, a post down it
    const { x0, z1 } = L.cut
    b.put(plank(x0 - 0.016, x0 + 0.045, FY, FY + h - 0.002, z1 - 0.045, z1 + 0.016, 0.005, 'z', true), trimOf(D), { up: true })
  }
  if (L.roof)
    roof(b, D, d.of('roof'), {
      hx,
      hz,
      y0: FY,
      knee: KNEE,
      high: h,
      t: T,
      windows: hz > 1.9 ? 2 : 1,
      panes,
      view,
      kind: walls === 'tiles' || walls === 'brick' || walls === 'panels' || walls === 'beads' ? 'cladding' : walls,
    })
  for (const x of beams) {
    const y = FY + h
    b.put(plank(x - 0.045, x + 0.045, y - 0.17, y - 0.06, -hz - 0.01, hz, 0.012, 'z', true), D.look.id === 'cottage' || D.look.id === 'royal' ? trimOf(D) : D.wood)
    b.put(plankAt(x, y - 0.23, -hz + 0.06, 0.028, 0.07, 0.07, 0.01, 'x'), D.look.id === 'cottage' || D.look.id === 'royal' ? trimOf(D) : D.wood)
  }
  b.solid(-hx, hx + T, 0, FY + h, -hz - T, -hz)
    .solid(hx, hx + T, 0, FY + (L.roof ? KNEE : h), -hz, hz)
    .solid(-hx, hx, 0, FY, -hz, hz)
  if (L.cut) b.solid(L.cut.x0, hx, 0, FY + h, -hz, L.cut.z1)
  for (const s of L.steps) b.solid(s.x0, s.x1, 0, FY + s.h, s.z0, s.z1)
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
        // (the bar and the party's room came after numbers that people keep: the plain dice never bring them, so an old
        // number is the old room; they come by hand, and by the dice of their # on the page)
        odds: ROOMS.map((r) =>
          r.id === 'bar' || r.id === 'party' ? 0 : r.id === 'farm' && !['rustic', 'cottage', 'mediterranean', 'classic', 'bamboo'].includes(l.id) ? 0.2 : r.id === 'child' && l.id === 'play' ? 3 : 1,
        ),
      },
      plan: { any: l.plans.map((_, k) => k + 1) },
      wide: { from: 0, to: 0.6 },
      deep: { from: 0, to: 0.5 },
      tall: { from: 2.4, to: 2.9 },
      full: { from: 0.5, to: 1 },
      order: { from: 1, to: 12 },
      entry: { any: ['back', 'right'] },
      windows: { any: [1, 2, 2, 2, 3, 3, 4] },
      shape: { any: SHAPES.map((q) => q.id), odds: SHAPES.map((q) => (q.id === 'plain' ? 5 : 1)) },
      lived: { from: 0.25, to: 1 },
      season: { any: SEASONS.map(([id]) => id), odds: SEASONS.map(([id]) => (id === 'none' ? 9 : 1)) },
      ...Object.fromEntries(['view', 'panes', 'wall', 'floor', 'finish'].map((k) => [k, 'auto'])),
    },
  })),
  settle: (v) => ({ ...v, plan: Math.min(v.plan as number, lookOf(v.look).plans.length) }),
  make: (v, seed) => furnish(v, seed).b.done(6, false),
}
export type { Item }
export default room
