import type { Dice } from '../base/dice'
import type { AreaTagId } from '../../../src/life/areas'
import { Layout, type Item, type WallName } from './layout'

// What rooms are made of besides single pieces: the groups that stand together (a table and its chairs, a sofa with what
// is round it), what fills a niche and the open front, and what shows that somebody lives there.

export type RoomId =
  | 'living' | 'bedroom' | 'kitchen' | 'dining' | 'study' | 'child' | 'bathroom' | 'farm' | 'shop' | 'cafe'
  | 'hall' | 'laundry' | 'studio' | 'workshop' | 'sunroom' | 'library' | 'playroom' | 'classroom' | 'clinic' | 'bakery' | 'cabin' | 'bar' | 'party' // prettier-ignore
/** `tags`: what the room is for, in the words a place may have (src/life/areas.ts): who goes in behaves as one does there. */
export const ROOMS: { id: RoomId; label: string; w: [number, number]; d: [number, number]; sill: number; tags: AreaTagId[] }[] = [
  { id: 'living', label: 'סלון', w: [4.2, 6.2], d: [3.6, 5.0], sill: 0.95, tags: ['living'] },
  { id: 'bedroom', label: 'חדר שינה', w: [3.8, 5.4], d: [3.5, 4.7], sill: 1.0, tags: ['bedroom'] },
  { id: 'kitchen', label: 'מטבח', w: [3.8, 5.6], d: [3.2, 4.6], sill: 1.12, tags: ['kitchen'] },
  { id: 'dining', label: 'פינת אוכל', w: [3.8, 5.6], d: [3.4, 4.8], sill: 0.95, tags: ['kitchen', 'living'] },
  { id: 'study', label: 'חדר עבודה', w: [3.3, 4.9], d: [3.0, 4.3], sill: 0.95, tags: ['study'] },
  { id: 'child', label: 'חדר ילדים', w: [3.5, 5.1], d: [3.3, 4.6], sill: 0.95, tags: ['bedroom', 'play'] },
  { id: 'bathroom', label: 'חדר אמבטיה', w: [2.8, 4.2], d: [2.5, 3.6], sill: 1.3, tags: ['bath', 'toilet'] },
  { id: 'farm', label: 'מטבח כפרי', w: [4.4, 6.2], d: [3.8, 5.2], sill: 1.12, tags: ['kitchen', 'living'] },
  { id: 'shop', label: 'חנות', w: [4.4, 6.6], d: [3.8, 5.4], sill: 0.95, tags: ['shop'] },
  { id: 'cafe', label: 'בית קפה', w: [4.6, 6.8], d: [4.0, 5.8], sill: 0.95, tags: ['cafe'] },
  { id: 'hall', label: 'כניסה', w: [3.0, 4.4], d: [2.7, 3.7], sill: 1.0, tags: ['living'] },
  { id: 'laundry', label: 'חדר כביסה', w: [3.0, 4.4], d: [2.7, 3.7], sill: 1.2, tags: ['wash'] },
  { id: 'studio', label: 'סדנת אומנות', w: [3.8, 5.6], d: [3.4, 4.8], sill: 0.9, tags: ['craft'] },
  { id: 'workshop', label: 'נגרייה', w: [3.8, 5.6], d: [3.4, 4.8], sill: 1.15, tags: ['craft'] },
  { id: 'sunroom', label: 'חדר שמש', w: [3.6, 5.2], d: [3.2, 4.4], sill: 0.5, tags: ['living'] },
  { id: 'library', label: 'ספרייה', w: [4.0, 6.0], d: [3.6, 5.0], sill: 1.0, tags: ['study'] },
  { id: 'playroom', label: 'חדר משחקים', w: [3.8, 5.6], d: [3.5, 4.8], sill: 0.9, tags: ['play'] },
  { id: 'classroom', label: 'כיתה', w: [4.6, 6.6], d: [4.2, 5.6], sill: 1.0, tags: ['study'] },
  { id: 'clinic', label: 'מרפאה', w: [3.6, 5.2], d: [3.3, 4.5], sill: 1.15, tags: ['care'] },
  { id: 'bakery', label: 'מאפייה', w: [4.4, 6.4], d: [3.8, 5.2], sill: 1.0, tags: ['shop', 'kitchen'] },
  { id: 'cabin', label: 'בקתה', w: [4.6, 6.4], d: [3.8, 5.0], sill: 0.95, tags: ['living', 'kitchen', 'bedroom'] },
  { id: 'bar', label: 'בר', w: [4.6, 6.6], d: [4.0, 5.4], sill: 1.2, tags: ['bar'] },
  { id: 'party', label: 'חדר מסיבות', w: [4.8, 6.8], d: [4.2, 5.8], sill: 1.0, tags: ['party'] },
]
/** What a room is like seen from above. */
export type ShapeId = 'plain' | 'corner' | 'bay' | 'niche' | 'step' | 'half' | 'beams' | 'attic'
export const SHAPES: { id: ShapeId; label: string }[] = [
  { id: 'plain', label: 'מלבן' },
  { id: 'corner', label: 'צורת ר' },
  { id: 'bay', label: 'גומחת חלונות' },
  { id: 'niche', label: 'גומחה' },
  { id: 'step', label: 'במה' },
  { id: 'half', label: 'חצי קיר' },
  { id: 'beams', label: 'קורות עץ' },
  { id: 'attic', label: 'עליית גג' },
]
export type SeasonId = 'none' | 'spring' | 'summer' | 'autumn' | 'winter' | 'birthday'
export const SEASONS: [SeasonId, string][] = [
  ['none', 'סתם יום'],
  ['spring', 'אביב'],
  ['summer', 'קיץ'],
  ['autumn', 'סתיו'],
  ['winter', 'חורף'],
  ['birthday', 'יום הולדת'],
]
/** A place behind the back wall: from where to where, how high and deep, with windows or not. */
export type Nook = { x0: number; x1: number; high: number; deep: number; bay: boolean }
export type Ctx = {
  L: Layout
  d: Dice
  id: RoomId
  full: number
  /** how much one sees that somebody lives there */
  lived: number
  season: SeasonId
  nook?: Nook
  shape: ShapeId
  /** the curtains, once what stands under the windows is there */
  curtains: () => void
  /** a piece that is asked for by name: what the room is turned to is that one, where it may be */
  must?: string
}
export const PI = Math.PI
export const between = (d: Dice, a: number, b: number) => d.in(a, b)
/** Yes, as often as the room is asked to be full. */
export const maybe = (c: Ctx, odds: number, name: string) => c.d.of(name)() < odds * (0.35 + 1.1 * c.full)
export const other = (w: WallName): WallName => (w === 'back' ? 'right' : 'back')
/** The way a wall faces into the room. */
export const OUT: Record<WallName, [number, number]> = { back: [0, 1], right: [-1, 0], left: [1, 0], front: [0, -1], back2: [0, 1], right2: [-1, 0] }

// ───────────────────────────── groups ─────────────────────────────

/** A table with its chairs tucked in round it. */
export function table(
  c: Ctx,
  kind: 'dining' | 'round' | 'clothed',
  x: number,
  z: number,
  w: number,
  d: number,
  turn: number,
  o: { chair?: string; bench?: boolean; n?: number; dressed?: boolean; name?: string; heads?: boolean } = {},
): Item | null {
  const { L } = c
  const group = `table ${o.name ?? ''}`
  const t = L.at(kind, x, z, turn, { w, d, dressed: o.dressed ?? true }, { group }, `table${kind}${o.name ?? ''}`)
  if (!t) return null
  const r = c.d.of(group)
  const quarter = Math.abs(Math.cos(turn)) < 0.5
  const [hx, hz] = quarter ? [d / 2, w / 2] : [w / 2, d / 2]
  const put = (px: number, pz: number, face: number, k: number, what = o.chair ?? 'chair', ask = {}) => {
    // (now and then one was left pulled out)
    const out = r.of(k).yes(0.2) ? r.of(`${k} out`).in(0.12, 0.26) : r.of(`${k} in`).in(0, 0.05)
    const skew = what === 'bench' ? 0 : r.of(`${k} skew`).bell() * (out > 0.1 ? 0.35 : 0.06)
    const at = (o: number, turn: number) => L.at(what, x + px - Math.sin(face) * (0.07 + o), z + pz - Math.cos(face) * (0.07 + o), turn, { cosy: false, ...ask }, { group, gap: 0.01 }, 'chair')
    // (where that is in one's way, pushed right in)
    void (at(out, face + skew) ?? at(-0.03, face))
  }
  if (kind !== 'dining') {
    const n = o.n ?? (w > 1.05 ? 4 : w > 0.8 ? 3 : 2)
    const from = r.yes() ? 0 : PI / n
    for (let k = 0; k < n; k++) {
      const a = from + (k / n) * 2 * PI + (n === 2 ? PI / 2 : 0)
      put(Math.sin(a) * hx, Math.cos(a) * hz, a + PI, k)
    }
    return t
  }
  // the long sides, then the heads
  const long = quarter ? hz : hx
  const n = Math.max(1, Math.floor((long * 2 - 0.16) / 0.58))
  for (const s of [-1, 1]) {
    if (o.bench && s > 0) {
      const ask = { w: Math.min(1.7, long * 2 - 0.36), h: 0.45 }
      if (quarter) put(-hx, 0, PI / 2, 90, 'bench', ask)
      else put(0, hz, PI, 90, 'bench', ask)
      continue
    }
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) / n - 0.5) * (long * 2 - 0.16)
      if (quarter) put(s * -hx, u, (s * PI) / 2, k + (s > 0 ? 10 : 0))
      else put(u, s * hz, s > 0 ? PI : 0, k + (s > 0 ? 10 : 0))
    }
  }
  if (o.heads)
    for (const s of [-1, 1]) {
      const what = 'carver'
      if (quarter) put(0, s * hz, s > 0 ? PI : 0, 20 + s, what)
      else put(s * hx, 0, (-s * PI) / 2, 20 + s, what)
    }
  return t
}
/** A sofa by its wall, a rug before it, a low table on the rug, armchairs turned to it. */
export function lounge(c: Ctx, w: WallName, want: number, o: { chairs?: number } = {}) {
  const { L, d } = c
  const half = L.half(w)
  const seats = half * 2 > 5 ? 3 : half * 2 > 3.6 ? d.of('seats').pick([2, 3, 3]) : 2
  const corner = seats > 2 && d.of('corner').yes(0.3)
  const wide = seats === 2 ? between(d.of('sw'), 1.5, 1.75) : between(d.of('sw'), 1.95, 2.25)
  const sofa =
    L.wall('sofa', w, want, { seats, w: wide, d: 0.88, corner, cosy: true }, { over: 0.1 }) ??
    L.wall('sofa', w, want, { seats: 2, w: 1.45, d: 0.84, cosy: true }, { over: 0.3 }) ??
    L.wall('armchair', w, want)
  if (!sofa) return null
  const cx = (sofa.x0 + sofa.x1) / 2
  const cz = (sofa.z0 + sofa.z1) / 2
  // (measured from the seat's front, whatever its corner reaches)
  const front = 0.46
  const deep = w === 'back' ? cz - (sofa.z1 - sofa.z0) / 2 + 0.88 : sofa.x1 - 0.88
  const shift = corner && sofa.kind === 'sofa' ? -0.36 : 0
  const at = (out: number, along: number): [number, number] => (w === 'back' ? [cx + along, deep + out] : [deep - out, cz + along])
  const [tx, tz] = at(front + 0.26, shift)
  const tw = between(d.of('tw'), 0.85, 1.1)
  const round = d.of('round table').yes(0.25)
  const t = L.at('coffee', tx, tz, sofa.turn, { w: tw * (corner ? 0.82 : 1), d: round ? 0.62 : 0.55, dressed: true }, { gap: 0.2 })
  const [rx, rz] = at(front + 0.3, 0)
  L.rug(rx, rz, Math.min(2.9, wide + 0.55), 1.75, sofa.turn)
  // by its ends: small tables, a lamp on one
  const side = d.of('side').pick([-1, 1])
  const a = L.beside(sofa, side, 'side', { w: 0.42, d: 0.4, dressed: false }, { over: 0.1 })
  if (a && !L.top(a, 'tablelamp', { w: 0.28, d: 0.28, h: 0.46 }, 0)) L.top(a, 'tablelamp', { w: 0.22, d: 0.22, h: 0.38 }, 0, {}, 'small lamp')
  if (!L.beside(sofa, -side, 'floorlamp', { h: 1.6, w: 0.36, d: 0.36 }, { over: 0.1 })) L.beside(sofa, -side, 'side', { w: 0.42, d: 0.4 }, { over: 0.1 }, 'side 2')
  // over it: a big picture, or three
  const three = d.of('three').yes(0.45)
  void (L.over(sofa, 'picture', three ? { w: 1.5, h: 0.62, extra: true } : { w: 1.05, h: 0.68 }, 1.25) ?? L.over(sofa, 'picture', { w: 0.6, h: 0.55 }, 1.25, {}, 'picture small'))
  // across the table and at its ends
  const n = o.chairs ?? 1
  const spots: [number, number, number][] = [[front + 0.42, -(wide / 2 + 0.42), PI / 2], [front + 1.35, -0.5, PI], [front + 0.42, wide / 2 + 0.42, -PI / 2], [front + 1.35, 0.5, PI]] // prettier-ignore
  let k = 0
  for (const i of d.of('spots').yes() ? [0, 1, 2, 3] : [0, 2, 1, 3]) {
    if (k >= n) break
    const [out, along, face] = spots[i]
    const [x, z] = at(out, along)
    if (
      L.at(
        'armchair',
        x,
        z,
        sofa.turn + face + (d.of(`turn ${i}`).bell() - 0.2 * Math.sign(along) * Math.sin(face)) * 0.3,
        { w: 0.78, d: 0.8, cosy: d.of(`cosy ${i}`).yes(0.4) },
        { gap: 0.12 },
        'armchair',
      )
    )
      k++
  }
  if (t && maybe(c, 0.4, 'pouf')) {
    const [x, z] = at(front + 0.95, 0.35)
    L.at('pouf', x, z, 0, { w: 0.46, d: 0.46 }, { gap: 0.14 })
  }
  return sofa
}
/** What a room is turned to: a fire, a screen, a wall of books. */
export function focus(c: Ctx, w: WallName, want: number) {
  const { L, d } = c
  const id = L.D.look.id
  const all = ['fireplace', 'television', 'bookcase']
  const kind = all.includes(c.must ?? '') ? c.must : d.of('focus').pick(all, ['modern', 'scandi', 'sixties', 'industrial', 'play', 'japanese'].includes(id) ? [1, 2, 0.7] : [2.2, 0.5, 0.8])
  if (kind === 'television' && c.must) {
    // (asked for: narrower, or on the other wall, before anything else is taken)
    const f = L.wall('television', w, want, { w: 1.5, dressed: true }) ?? L.wall('television', w, want, { w: 1.2 }) ?? L.wall('television', w, 0.5, { w: 1.2 }, { over: 0.4 })
    if (f) return f
  }
  if (kind === 'fireplace') {
    const f = L.wall('fireplace', w, want, { w: 1.45, dressed: true })
    if (f) {
      L.over(f, d.of('over').yes(0.6) ? 'mirror' : 'picture', { w: 0.8, h: 0.75 }, 1.32)
      if (maybe(c, 0.8, 'logs')) L.beside(f, d.of('logs').pick([-1, 1]), 'basket', { w: 0.38, d: 0.38, h: 0.28 }, { gap: 0.1 })
      return f
    }
  }
  if (kind === 'television') {
    const f = L.wall('television', w, want, { w: 1.5, dressed: true })
    if (f) return f
  }
  return L.wall('bookcase', w, want, { w: 1.1, h: 1.95, n: 5 }) ?? L.wall('sideboard', w, want, { w: 1.3 }, { over: 0.4 })
}
/** A run of cupboards with what goes over it; the fridge at its end. */
export function run(c: Ctx, w: WallName, wide: number, want: number, o: { fridge?: boolean } = {}) {
  const { L, d } = c
  const r = L.wall('counter', w, want, { w: wide, dressed: true }, { over: 0.6 }, 'counter') ?? L.wall('counter', w, want, { w: wide * 0.75, dressed: true }, { over: 0.6 }, 'counter')
  if (!r) return null
  if (o.fridge) {
    const s = d.of('fridge').pick([-1, 1])
    void (L.beside(r, s, 'fridge', { h: 1.72 }, { gap: 0.03 }) ?? L.beside(r, -s, 'fridge', { h: 1.72 }, { gap: 0.03 }) ?? L.wall('fridge', other(w), w === 'back' ? 0 : 1, { h: 1.72 }))
  }
  // cupboards on the wall over it, or open shelves
  const [u0, u1] = w === 'back' ? [r.x0, r.x1] : [r.z0, r.z1]
  const open = d.of('open').yes(0.35)
  for (const [k, [p, q]] of L.gaps(w, 1.46, 2.1).entries()) {
    const [a, b] = [Math.max(p, u0), Math.min(q, u1)]
    if (b - a < 0.62) continue
    const long = Math.min(1.9, b - a - 0.02)
    if (open || k > 1) L.hang('shelf', w, (a + b) / 2, 1.45, { w: Math.min(1.3, long), h: 0.52 }, { near: 0.2 }, `kitchen shelf ${k}`)
    else L.hang('cupboards', w, (a + b) / 2, 1.44, { w: long, h: Math.min(0.72, L.high - 1.55) }, { near: 0.2 }, 'cupboards')
  }
  // (none over it, its window being there: then beside it)
  if (!L.items.some((i) => i.kind === 'cupboards' || i.kind === 'shelf'))
    for (const q of [w, ...L.walls.filter((o) => o !== w)])
      for (const [a, b] of L.gaps(q, 1.46, 2.0)) if (b - a > 0.45 && L.hang('shelf', q, (a + b) / 2, 1.45, { w: Math.min(1.1, b - a - 0.04), h: 0.5 }, { near: 0.2 }, 'kitchen shelf')) return r
  return r
}
// ───────────────────────────── what fills ─────────────────────────────

/** Green things and lamps for the corners, then what the walls still have room for. */
export function finish(c: Ctx, o: { corners?: string[]; walls?: string[]; low?: string[]; front?: string[] } = {}) {
  const { L, d } = c
  nooked(c)
  if (c.shape === 'half') halved(c)
  c.curtains()
  const spots: [WallName, number][] = [['back', 1], ['right', 1], ['back', 0], ['right', 0]] // prettier-ignore
  const list = (o.corners ?? ['plant', 'floorlamp', 'urn', 'plant', 'basket']).slice()
  let lamps = L.items.some((i) => i.kind === 'floorlamp')
  for (const [k, [w, u]] of spots.entries()) {
    const kind = list[(k + Math.floor(d.of('corner')() * list.length)) % list.length]
    if (kind === 'floorlamp' && lamps) continue
    if (kind !== 'plant' && kind !== 'floorlamp' && L.items.some((i) => i.kind === kind)) continue
    if (!maybe(c, 0.75, `corner ${k}`)) continue
    const h = kind === 'plant' ? between(d.of(`tall ${k}`), 0.75, 1.5) : undefined
    const i = L.wall(kind, w, u, h ? { h } : {}, { near: 0.5, over: h && h > 1.1 ? -1 : 0.3, gap: 0.05 }, `corner ${kind} ${k}`)
    if (i?.kind === 'floorlamp') lamps = true
  }
  // what stands before the room, where its walls are cut away
  if (o.low) {
    const front: [WallName, number][] = [['left', 0.5], ['front', 0.75], ['left', 0.98], ['front', 0.25]] // prettier-ignore
    const few = o.low
    let m = Math.round(2 * c.full)
    for (const [k, [w, u]] of front.entries()) {
      if (m <= 0) break
      const kind = few[(k + Math.floor(d.of('low')() * few.length)) % few.length]
      if (kind !== 'plant' && L.items.some((i) => i.kind === kind)) continue
      const ask = kind === 'plant' ? { h: between(d.of(`low ${k}`), 0.55, 0.95) } : {}
      if (L.wall(kind, w, u, ask, { near: 0.9, gap: 0.22 }, `low ${kind} ${k}`)) m--
    }
  } else foreground(c, o.front ?? ['read', 'shelf', 'green', 'floor', 'chest'], c.full > 0.55 ? 2 : 1)
  livedIn(c)
  const kinds = o.walls ?? ['picture', 'clock', 'picture', 'shelf', 'hanging', 'mirror', 'trailing', 'picture']
  let j = Math.floor(d.of('walls')() * kinds.length)
  let n = Math.round(1.5 + 4.5 * c.full)
  const used = new Set(L.items.map((i) => i.kind))
  const wide1: Record<string, number> = { shelf: 1.0, clock: 0.36, hanging: 0.9, mirror: 0.6, trailing: 0.4, picture: 0.95 }
  for (const w of L.walls)
    for (const [u0, u1] of L.gaps(w, 1.25, 1.9)) {
      if (n <= 0 || u1 - u0 < 0.5) continue
      const wide = Math.min(u1 - u0 - 0.24, 0.95)
      if (wide < 0.26) continue
      let kind = kinds[j++ % kinds.length]
      for (let t = 0; t < kinds.length && kind !== 'picture' && (used.has(kind) || (kind === 'hanging' && wide < 0.45) || (kind === 'shelf' && wide < 0.5)); t++) kind = kinds[j++ % kinds.length]
      const q = d.of(`pic ${j}`)
      const most = Math.min(wide, wide1[kind] ?? 0.9)
      const ask =
        kind === 'picture'
          ? wide > 0.8 && q.yes(0.45)
            ? { w: wide, h: q.in(0.45, 0.75), extra: true }
            : { w: most * q.in(0.55, 0.85), h: Math.min(0.75, most * q.in(0.6, 1.05)) }
          : kind === 'clock'
            ? { w: Math.min(most, q.in(0.28, 0.38)), h: q.yes() ? 0.34 : 0.6 }
            : kind === 'mirror'
              ? { w: most, h: q.in(0.6, 0.95) }
              : kind === 'hanging'
                ? { w: most * q.in(0.8, 1), h: q.in(0.55, 0.8) }
                : kind === 'trailing'
                  ? { h: 0.8 }
                  : { w: most, h: 0.5 }
      const y = { clock: 1.5, mirror: 1.15, trailing: 1.05, hanging: 1.25 }[kind] ?? 1.35
      if (L.hang(kind, w, (u0 + u1) / 2, y, ask, { near: 0.25 }, `wall ${kind} ${j}`)) {
        n--
        used.add(kind)
      }
    }
}
/** Lamps on whatever has a free top; books and cups lie where they were made. */
export const lampOn = (c: Ctx, i: Item | null, along = 0.7, name = 'lamp') => i && c.L.top(i, 'tablelamp', { w: 0.26, d: 0.26, h: 0.42 }, along, {}, name)

// ───────────────────────────── niches, the open front ─────────────────────────────

/** Into the bay a seat under its windows, into a niche shelves, a desk or a seat. */
export function nooked(c: Ctx) {
  const { L, d, nook } = c
  if (!nook || L.items.some((i) => i.z1 < -L.hz + 0.3 && i.x1 > nook.x0 && i.x0 < nook.x1)) return
  const wide = nook.x1 - nook.x0 - 0.05
  const mid = (nook.x0 + nook.x1) / 2
  const go = (kind: string, ask: object, name = kind) => {
    const e = Layout.extent(L.make(kind, ask, name), 0)
    return L.at(kind, mid - (e.x0 + e.x1) / 2, -L.hz - nook.deep - e.z0 + 0.025, 0, ask, { deep: nook.deep, within: true, gap: 0.004 }, name)
  }
  if (nook.bay) {
    const s = go('windowseat', { w: wide, d: nook.deep - 0.06, h: 0.46, cosy: true })
    if (s && !L.items.some((i) => i.kind === 'rug' && i.x1 > nook.x0 && i.x0 < nook.x1 && i.z0 < -L.hz + 1)) L.rug(mid, -L.hz + 0.62, wide, 0.95, 0, 'bay rug')
    return
  }
  const shelves: [string, object][] = [['bookcase', { w: wide, d: 0.32, h: nook.high - 0.12, n: 5 }]] // prettier-ignore
  const seat: [string, object][] = [['windowseat', { w: wide, d: 0.47, h: 0.46, cosy: true }]] // prettier-ignore
  const store: [string, object][] = [['cubes', { w: wide, d: 0.34, h: Math.min(1.5, nook.high - 0.3) }]] // prettier-ignore
  const way: [string, object][][] =
    { kitchen: [shelves, store], farm: [shelves, seat], shop: [[['goods', { w: wide, d: 0.36, h: nook.high - 0.15, n: 4 }]]], bakery: [[['goods', { w: wide, d: 0.36, h: nook.high - 0.15, n: 4 }]]], child: [seat, store], playroom: [seat, store], hall: [seat, [['shoes', { w: wide }]]], bathroom: [[['cubes', { w: wide, d: 0.34, h: 0.8 }]]], workshop: [store] }[c.id as string] as never ?? [shelves, seat, shelves, store] // prettier-ignore
  for (const [kind, ask] of d.of('nook').pick(way)) if (go(kind, ask)) return
  void (go('cubes', { w: wide, d: 0.34, h: 0.8 }) ?? go('chest', { w: wide, d: 0.42 }))
}
/** Half a wall out from the back wall, at the door's side: it hides the coats from the room. */
function halved(c: Ctx) {
  const { L, d } = c
  const door = L.keep[0]
  if (!door) return
  const long = Math.min(1.35, L.hz * 0.62)
  const back = door.z0 <= -L.hz + 0.01
  const ask = { w: long, d: 0.12, h: 1.0, dressed: true }
  // (0.45 m clear of what stands by it, or it looks pushed into it)
  for (const g of [0.45, 0.2, 0.06])
    for (const k of [0.16, 0.3, 0.05])
      if (back ? L.at('halfwall', door.x1 + k, -L.hz + long / 2 + 0.024, PI / 2, ask, { gap: g }) : L.at('halfwall', L.hx - long / 2 - 0.024, door.z0 - k, 0, ask, { gap: g })) return
  // or one that begins at an open side of the room, wherever there is a place
  for (const g of [0.2, 0.05])
    for (const w of [long, 0.95]) for (const z of [d.of('half').in(-0.1, 0.3), -0.35, 0.5, -0.7, 0.8]) if (L.at('halfwall', -L.hx + w / 2 + 0.03, z, 0, { ...ask, w }, { gap: g })) return
}
/** What stands nearest to who looks: low, and composed, so the room begins with something. */
const FRONT: Record<string, (c: Ctx, k: number) => boolean> = {
  // an armchair turned in from its corner, a small table by it, books on the floor
  read: ({ L, d }, k) => {
    for (const s of d.of(`side ${k}`).yes(0.6) ? [-1, 1] : [1, -1]) {
      const [x, z] = [s * (L.hx - 0.66), L.hz - 0.66]
      const a = L.at(d.of('read').pick(['armchair', 'rocker', 'armchair']), x, z, s < 0 ? PI * 0.76 : -PI * 0.76, { w: 0.78, d: 0.8, cosy: true }, { gap: 0.1 }, 'front chair')
      if (!a) continue
      void (L.at('side', x - s * 0.02, z - 0.72, 0, { w: 0.36, d: 0.36, dressed: true }, { gap: 0.03 }, 'front side') ?? L.at('floorlamp', x - s * 0.1, z - 0.7, 0, { h: 1.45, w: 0.32, d: 0.32 }, { gap: 0.03 }, 'front lamp'))
      if (!L.items.some((i) => i.kind === 'rug' && Math.abs(i.x - x) < 1.4 && Math.abs(i.z - z) < 1.4)) L.rug(x - s * 0.55, z - 0.5, 1.3, 1.1, s < 0 ? PI / 4 : -PI / 4, 'front rug')
      return true
    }
    return false
  },
  // a low shelf with its back to us, things on it
  shelf: ({ L, d }, k) => {
    if (d.of(`other ${k}`).yes(0.4)) return FRONT[d.of(`which ${k}`).pick(['chest', 'pots', 'baskets'])]({ L, d } as Ctx, k)
    const ask = { w: d.of(`long ${k}`).pick([0.78, 1.16]), h: 0.42, d: 0.34, extra: true }
    const i = L.wall('cubes', 'front', d.of(`at ${k}`).in(0.2, 0.8), ask, { gap: 0.2, near: 1.2 }, 'front cubes') ?? L.wall('cubes', 'left', d.of(`at ${k}`).in(0.4, 0.9), ask, { gap: 0.2, near: 1.2 }, 'front cubes')
    if (!i) return false
    const on = d.of(`on ${k}`).pick(['plant', 'cat', 'plant', 'books', 'none'])
    if (on === 'plant') L.top(i, 'plant', { h: 0.4, w: 0.36, d: 0.36 }, d.of('end').pick([-0.85, 0.85]), { back: 0 }, 'on shelf')
    if (on === 'cat' && !L.items.some((q) => q.kind === 'cat')) L.top(i, 'cat', { w: 0.36 }, 0.1, { back: 0 })
    if (on === 'books') L.top(i, 'reading', { w: 0.34, d: 0.28 }, -0.4, { back: 0 })
    return true
  },
  // three pots of three heights in the corner
  pots: ({ L, d }, k) => {
    const s = d.of(`side ${k}`).pick([-1, 1])
    const i = L.at('plant', s * (L.hx - 0.42), L.hz - 0.42, 0, { h: 0.95 }, { gap: 0.08 }, 'pot a') ?? L.at('plant', -s * (L.hx - 0.42), L.hz - 0.42, 0, { h: 0.95 }, { gap: 0.08 }, 'pot a')
    if (!i) return false
    const q = i.x > 0 ? -1 : 1
    L.at(d.of('pot').pick(['urn', 'plant', 'tulips']), i.x + q * 0.55, i.z + 0.05, 0, { h: 0.6 }, { gap: 0.03 }, 'pot b')
    L.at('plant', i.x + 0.02, i.z - 0.52, 0, { h: 0.5 }, { gap: 0.03 }, 'pot c')
    return true
  },
  // a pouf by a basket, a lamp over them
  baskets: ({ L, d }, k) => {
    const s = d.of(`side ${k}`).pick([-1, 1])
    const i = L.at('pouf', s * (L.hx - 0.75), L.hz - 0.55, 0.3, {}, { gap: 0.1 }, 'front pouf') ?? L.at('pouf', -s * (L.hx - 0.75), L.hz - 0.55, 0.3, {}, { gap: 0.1 }, 'front pouf')
    if (!i) return false
    const q = i.x > 0 ? 1 : -1
    if (!L.items.some((o) => o.kind === 'basket')) L.at('basket', i.x + q * 0.42, i.z + 0.2, 0, { w: 0.4, d: 0.4, h: 0.3 }, { gap: 0.02 }, 'front basket')
    if (!L.items.some((o) => o.kind === 'floorlamp')) L.at('floorlamp', i.x + q * 0.42, i.z - 0.4, 0, { h: 1.45, w: 0.32, d: 0.32 }, { gap: 0.02 }, 'front lamp')
    return true
  },
  // plants in a company of three heights
  green: ({ L, d }, k) => {
    const s = d.of(`side ${k}`).pick([-1, 1])
    // (its steps to who looks)
    const i = [s, -s].map((q) => () => L.at('plantstand', q * (L.hx - 0.5), L.hz - 0.5, q < 0 ? 0 : -0.5, { w: 0.62, h: 0.82, d: 0.46 }, { gap: 0.12 })).reduce<Item | null>((r, go) => r ?? go(), null) ?? L.wall('urn', 'front', 0.85, { h: 0.55 }, { gap: 0.15, near: 0.8 }) // prettier-ignore
    if (!i) return false
    void (L.beside(i, 1, 'plant', { h: 0.7 }, { gap: 0.06 }, 'green a') ?? L.beside(i, -1, 'plant', { h: 0.7 }, { gap: 0.06 }, 'green a'))
    return true
  },
  // cushions on a rug, a tray or a game between them
  floor: ({ L, d }, k) => {
    for (const s of d.of(`side ${k}`).yes() ? [-1, 1] : [1, -1]) {
      const [x, z] = [s * (L.hx - 0.95), L.hz - 0.85]
      const i = L.at('cushions', x, z, d.of('turn').bell() * 0.6, {}, { gap: 0.14 }, 'front cushions')
      if (!i) continue
      L.rug(x, z, 1.7, 1.45, 0, 'front rug')
      L.at('reading', x - s * 0.55, z - 0.4, 0.4, {}, { gap: 0.03 })
      return true
    }
    return false
  },
  chest: ({ L, d }, k) => !!(L.wall(d.of(`kind ${k}`).pick(['trunk', 'bench', 'daybed']), 'front', d.of(`at ${k}`).in(0.3, 0.9), { cosy: true }, { gap: 0.2, near: 1.2 }, 'front chest') ?? L.wall('trunk', 'left', 0.7, { w: 0.85 }, { gap: 0.2, near: 1 }, 'front trunk')),
  bench: ({ L }) => !!(L.wall('bench', 'front', 0.6, { w: 1.1, cosy: true }, { gap: 0.2, near: 1.2 }) ?? L.wall('bench', 'left', 0.7, { w: 0.95, cosy: true }, { gap: 0.2, near: 1 })),
  play: ({ L }) => !!(L.at('playtable', -L.hx + 0.85, L.hz - 0.85, 0.4, {}, { gap: 0.1 }) ?? L.at('playtable', L.hx - 0.9, L.hz - 0.85, -0.4, {}, { gap: 0.1 })),
  toys: ({ L }) => !!(L.wall('cubes', 'front', 0.75, { w: 1.16, h: 0.42, extra: true }, { gap: 0.15, near: 1.2 }, 'front cubes') ?? L.wall('toys', 'front', 0.5, {}, { gap: 0.15, near: 1.2 })),
  crates: ({ L }) => !!(L.wall('crates', 'front', 0.75, { w: 1.0, extra: false }, { gap: 0.25, near: 1 }) ?? L.wall('trolley', 'left', 0.7, {}, { gap: 0.2, near: 1 })),
} // prettier-ignore
export function foreground(c: Ctx, ways: string[], n: number) {
  const l = ways.slice().sort((a, b) => c.d.of(`front ${a}`)() - c.d.of(`front ${b}`)())
  for (const [k, w] of l.entries()) if (n > 0 && FRONT[w](c, k)) n--
}

// ───────────────────────────── somebody lives here ─────────────────────────────

/** By a piece, wherever round it is free: `r` off its side, the side to the room first. */
export function near(c: Ctx, i: Item | undefined | null, kind: string, ask: object = {}, r = 0.05, name = kind, turn?: number): Item | null {
  if (!i) return null
  const { L, d } = c
  const e = Layout.extent(L.make(kind, ask, name), turn ?? 0)
  const [hw, hd] = [(e.x1 - e.x0) / 2, (e.z1 - e.z0) / 2]
  const [cx, cz, qx, qz] = [(i.x0 + i.x1) / 2, (i.z0 + i.z1) / 2, (i.x1 - i.x0) / 2, (i.z1 - i.z0) / 2]
  const l: [number, number][] = []
  for (const u of [-0.7, 0, 0.7]) l.push([cx + u * qx, cz + qz + hd + r], [cx - qx - hw - r, cz + u * qz], [cx + qx + hw + r, cz + u * qz])
  const from = d.of(`near ${name}`)
  // (towards who looks, and to the middle of the room)
  l.sort((a, b) => Math.hypot(a[0] + 0.3, a[1] - 0.6) + from.of(a[0])() * 0.5 - Math.hypot(b[0] + 0.3, b[1] - 0.6) - from.of(b[0])() * 0.5)
  for (const [x, z] of l) {
    const p = L.at(kind, x, z, turn ?? 0, ask, { gap: 0.02 }, name)
    if (p) return p
  }
  return null
}
const find = (c: Ctx, ...kinds: string[]) => kinds.map((k) => c.L.items.find((i) => i.kind === k)).find(Boolean)
const HOMES = ['living', 'bedroom', 'kitchen', 'dining', 'study', 'child', 'farm', 'hall', 'sunroom', 'library', 'playroom', 'cabin', 'laundry']
const SIGNS: Record<string, { in: string[]; put: (c: Ctx) => unknown }> = {
  // a cat finds the best place there is
  cat: { in: HOMES, put: (c) => {
    const { L, d } = c
    const soft = L.items.filter((i) => ['armchair', 'sofa', 'windowseat', 'daybed', 'childbed', 'bed', 'pouf', 'nest', 'rocker'].includes(i.kind) && i.marks.some((m) => m.kind === 'sit' || m.kind === 'lie'))
    const i = d.of('cat on').yes(0.6) && soft.length ? d.of('cat').pick(soft) : null
    const small = { w: i?.kind === 'pouf' || i?.kind === 'nest' ? 0.36 : 0.4 }
    if (i) return i.marks.find((m) => m.kind === 'sit' || m.kind === 'lie')!.kind === 'lie' ? L.on(i, 'cat', small, 0.2, 0.55, d.of('turn').bell() * 0.4) : L.on(i, 'cat', small, 0, 0.02, d.of('turn').bell() * 0.4)
    const rug = L.items.find((q) => q.kind === 'rug')
    return near(c, find(c, 'fireplace', 'stove', 'hearth', 'sofa', 'armchair', 'coffee', 'desk') ?? rug, 'cat', {}, 0.1)
  } },
  dog: { in: ['living', 'kitchen', 'farm', 'hall', 'cabin', 'library', 'study'], put: (c) => near(c, find(c, 'fireplace', 'stove', 'hearth', 'armchair', 'sofa', 'dresser', 'shoes'), 'dogbed', { w: 0.76, d: 0.6 }, 0.1) ?? c.L.wall('dogbed', 'front', 0.5, { w: 0.76, d: 0.6 }, { gap: 0.12 }) },
  slippers: { in: ['bedroom', 'living', 'child', 'cabin', 'library'], put: (c) => near(c, find(c, 'bed', 'childbed', 'armchair', 'sofa'), 'slippers', {}, 0.04, 'slippers', 0.4) },
  reading: { in: ['living', 'bedroom', 'study', 'library', 'sunroom', 'cabin'], put: (c) => near(c, find(c, 'armchair', 'nest', 'lounger', 'rocker', 'bed', 'sofa'), 'reading', {}, 0.03, 'reading', 0.3) },
  train: { in: ['child', 'playroom'], put: (c) => { const r = c.L.items.find((q) => q.kind === 'rug'); return (r && c.L.at('train', r.x, r.z, 0, { w: 0.9, d: 0.9 }, { gap: 0.04 })) ?? c.L.at('train', 0, 0.3, 0, { w: 0.76, d: 0.76 }, { gap: 0.04 }) } },
  bricks: { in: ['child', 'playroom', 'living'], put: (c) => near(c, find(c, 'toys', 'cubes', 'tent', 'rug'), 'bricks', {}, 0.1, 'bricks', 0.3) },
  drawings: { in: ['child', 'playroom', 'classroom', 'kitchen'], put: (c) => ['back', 'right'].some((w) => c.L.gaps(w as WallName, 1.3, 1.62).some(([a, b]) => b - a > 0.62 && c.L.hang('drawings', w as WallName, (a + b) / 2, 1.32, { w: Math.min(1.2, b - a - 0.1) }, { near: 0.1 }))) },
  hamper: { in: ['bathroom', 'bedroom', 'laundry'], put: (c) => c.L.wall('hamper', 'right', 0.9, {}, { gap: 0.05, over: 0.1 }) ?? c.L.wall('hamper', 'left', 0.8, {}, { gap: 0.12 }) },
  coats: { in: ['hall', 'cabin', 'farm', 'classroom', 'cafe', 'clinic'], put: (c) => !c.L.items.some((i) => i.kind === 'hooks' || i.kind === 'coats') && ['back', 'right', 'back2'].some((w) => c.L.walls.includes(w as WallName) && c.L.gaps(w as WallName, 0.8, 1.8).some(([a, b]) => b - a > 0.85 && c.L.hang('hooks', w as WallName, (a + b) / 2, 0.8, { w: Math.min(1.2, b - a - 0.08), h: 1.05 }, { near: 0.2 }))) },
  boots: { in: ['farm', 'cabin', 'laundry'], put: (c) => c.L.wall('shoes', 'left', 0.5, { w: 0.8 }, { gap: 0.15 }) },
  trailing: { in: [...HOMES, 'cafe', 'bathroom', 'studio'], put: (c) => ['back', 'right'].some((w) => c.L.gaps(w as WallName, 1.05, 1.85).some(([a, b]) => b - a > 0.42 && c.L.hang('trailing', w as WallName, (a + b) / 2, 1.05, { h: 0.8, w: 0.36 }, { near: 0.1 }))) },
  lights: { in: ['bedroom', 'child', 'playroom', 'cafe', 'sunroom', 'studio'], put: (c) => strung(c) },
} // prettier-ignore
/** Little lamps along a wall, over all that stands there. */
const strung = (c: Ctx) => {
  const { L } = c
  for (const w of L.walls)
    for (const wide of [L.half(w) * 2 - 0.4, 2.4, 1.6])
      for (const y of [L.highOf(w) - 0.36, 2.0]) if (wide < L.half(w) * 2 - 0.3 && y > 1.7 && L.hang('lights', w, L.faces[w].mid, y, { w: wide, h: 0.24 }, { near: 1.2 }, `lights ${w}`)) return true
  return false
}
/** What a season brings in, or a birthday. */
const SEASON: Record<SeasonId, ((c: Ctx) => unknown)[]> = {
  none: [],
  spring: [(c) => c.L.wall('tulips', 'left', 0.75, {}, { gap: 0.1 }) ?? c.L.wall('tulips', 'back', 0.8, {}, { over: 0.2 }), (c) => c.L.wall('tulips', 'front', 0.7, { w: 0.34, h: 0.5 }, { gap: 0.1 }, 'tulips 2')],
  summer: [(c) => c.L.wall('beach', 'left', 0.8, {}, { gap: 0.1 }) ?? c.L.wall('beach', 'front', 0.6, {}, { gap: 0.1 })],
  autumn: [(c) => c.L.wall('pumpkins', 'left', 0.8, {}, { gap: 0.1 }) ?? c.L.wall('pumpkins', 'front', 0.6, {}, { gap: 0.1 }), (c) => c.L.wall('basket', 'right', 0.9, {}, { over: 0.2 })],
  winter: [(c) => c.L.wall('sledge', 'back', 0.2, {}, { over: 0.1 }) ?? c.L.wall('sledge', 'right', 0.9, {}, { over: 0.1 }), strung],
  birthday: [
    (c) => { const t = c.L.items.filter((i) => ['coffee', 'dining', 'round', 'clothed', 'island', 'sideboard', 'playtable', 'desk', 'chest', 'side', 'till', 'counter', 'cubes'].includes(i.kind)).find((i) => i.marks.some((m) => m.kind === 'top')); return c.L.top(t ?? null, 'cake', {}, 0.25, { back: -0.3 }) },
    (c) => near(c, find(c, 'coffee', 'dining', 'round', 'bed', 'childbed', 'rug'), 'gifts', {}, 0.12) ?? c.L.wall('gifts', 'front', 0.5, {}, { gap: 0.1 }),
    (c) => c.L.wall('balloons', 'back', 0.95, {}, { over: -1, gap: 0.05 }) ?? c.L.wall('balloons', 'right', 0.95, {}, { over: -1, gap: 0.05 }),
    (c) => ['back', 'right'].some((w) => c.L.hang('hanging', w as WallName, 0, 1.9, { art: 'flags', w: 1.0, h: 0.4 }, { near: 2 }, 'flags')),
    strung,
  ],
} // prettier-ignore
/** How often each sign is seen where it may be: one sees them again and again, so none is in every room. */
const OFTEN: Record<string, number> = { cat: 0.45, slippers: 0.45, reading: 0.55, lights: 0.25, trailing: 0.35, bricks: 0.5, dog: 0.4 }
export function livedIn(c: Ctx) {
  const { d } = c
  if (c.season !== 'birthday' || HOMES.includes(c.id) || c.id === 'cafe' || c.id === 'classroom') for (const put of SEASON[c.season]) put(c)
  const l = Object.keys(SIGNS).filter((k) => SIGNS[k].in.includes(c.id) && d.of(`often ${k}`).yes((OFTEN[k] ?? 0.7) * (0.6 + 0.7 * c.lived))).sort((a, b) => d.of(`sign ${a}`)() - d.of(`sign ${b}`)()) // prettier-ignore
  let n = Math.round(c.lived * 5.4)
  for (const k of l) if (n > 0 && SIGNS[k].put(c)) n--
}
