import type { Dice } from '../base/dice'
import type { Item, Layout, WallName } from './layout'

// What each kind of room is furnished with, and how it is grouped: first what the room is for, by the wall it belongs
// to, then what goes with it (a table before the sofa, lamps by the bed), then what fills it (pictures, plants, a
// basket), as much of it as was asked. Whatever finds no good place is left out (`void (a ?? b)`: the first that fits).

export type RoomId = 'living' | 'bedroom' | 'kitchen' | 'dining' | 'study' | 'child' | 'bathroom' | 'farm' | 'shop' | 'cafe'
export const ROOMS: { id: RoomId; label: string; w: [number, number]; d: [number, number]; sill: number }[] = [
  { id: 'living', label: 'סלון', w: [4.2, 6.2], d: [3.6, 5.0], sill: 0.95 },
  { id: 'bedroom', label: 'חדר שינה', w: [3.8, 5.4], d: [3.5, 4.7], sill: 1.0 },
  { id: 'kitchen', label: 'מטבח', w: [3.8, 5.6], d: [3.2, 4.6], sill: 1.12 },
  { id: 'dining', label: 'פינת אוכל', w: [3.8, 5.6], d: [3.4, 4.8], sill: 0.95 },
  { id: 'study', label: 'חדר עבודה', w: [3.3, 4.9], d: [3.0, 4.3], sill: 0.95 },
  { id: 'child', label: 'חדר ילדים', w: [3.5, 5.1], d: [3.3, 4.6], sill: 0.95 },
  { id: 'bathroom', label: 'חדר אמבטיה', w: [2.8, 4.2], d: [2.5, 3.6], sill: 1.3 },
  { id: 'farm', label: 'מטבח כפרי', w: [4.4, 6.2], d: [3.8, 5.2], sill: 1.12 },
  { id: 'shop', label: 'חנות', w: [4.4, 6.6], d: [3.8, 5.4], sill: 0.95 },
  { id: 'cafe', label: 'בית קפה', w: [4.6, 6.8], d: [4.0, 5.8], sill: 0.95 },
]
type Ctx = { L: Layout; d: Dice; full: number; /** the curtains, once what stands under the windows is there */ curtains: () => void }
const PI = Math.PI
const between = (d: Dice, a: number, b: number) => d.in(a, b)
/** Yes, as often as the room is asked to be full. */
const maybe = (c: Ctx, odds: number, name: string) => c.d.of(name)() < odds * (0.35 + 1.1 * c.full)
const other = (w: WallName): WallName => (w === 'back' ? 'right' : 'back')
/** The way a wall faces into the room. */
const OUT: Record<WallName, [number, number]> = { back: [0, 1], right: [-1, 0], left: [1, 0], front: [0, -1] }

// ───────────────────────────── groups ─────────────────────────────

/** A table with its chairs tucked in round it. */
function table(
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
function lounge(c: Ctx, w: WallName, want: number, o: { chairs?: number } = {}) {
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
function focus(c: Ctx, w: WallName, want: number) {
  const { L, d } = c
  const id = L.D.look.id
  const kind = d.of('focus').pick(['fireplace', 'television', 'bookcase'], ['modern', 'scandi', 'sixties', 'industrial', 'play', 'japanese'].includes(id) ? [1, 2, 0.7] : [2.2, 0.5, 0.8])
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
// ───────────────────────────── what fills ─────────────────────────────

/** Green things and lamps for the corners, then what the walls still have room for. */
function finish(c: Ctx, o: { corners?: string[]; walls?: string[]; low?: string[] } = {}) {
  const { L, d } = c
  c.curtains()
  const spots: [WallName, number][] = [['back', 1], ['right', 1], ['back', 0], ['right', 0]] // prettier-ignore
  const list = (o.corners ?? ['plant', 'floorlamp', 'urn', 'plant', 'basket']).slice()
  let lamps = L.items.some((i) => i.kind === 'floorlamp')
  for (const [k, [w, u]] of spots.entries()) {
    const kind = list[(k + Math.floor(d.of('corner')() * list.length)) % list.length]
    if (kind === 'floorlamp' && lamps) continue
    if (!maybe(c, 0.75, `corner ${k}`)) continue
    const h = kind === 'plant' ? between(d.of(`tall ${k}`), 0.75, 1.5) : undefined
    const i = L.wall(kind, w, u, h ? { h } : {}, { near: 0.5, over: h && h > 1.1 ? -1 : 0.3, gap: 0.05 }, `corner ${kind} ${k}`)
    if (i?.kind === 'floorlamp') lamps = true
  }
  // low things where the walls are cut away: they stand before the room, so nothing tall
  const front: [WallName, number][] = [['left', 0.5], ['front', 0.75], ['left', 0.98], ['front', 0.25]] // prettier-ignore
  const few = o.low ?? ['plant', 'basket', 'pouf', 'plant']
  let m = Math.round(2 * c.full)
  for (const [k, [w, u]] of front.entries()) {
    if (m <= 0) break
    const kind = few[(k + Math.floor(d.of('low')() * few.length)) % few.length]
    if (kind !== 'plant' && L.items.some((i) => i.kind === kind)) continue
    const ask = kind === 'plant' ? { h: between(d.of(`low ${k}`), 0.55, 0.95) } : kind === 'pouf' ? { w: 0.44, d: 0.44 } : {}
    if (L.wall(kind, w, u, ask, { near: 0.9, gap: 0.22 }, `low ${kind} ${k}`)) m--
  }
  const kinds = o.walls ?? ['picture', 'clock', 'picture', 'shelf', 'mirror', 'picture']
  let j = Math.floor(d.of('walls')() * kinds.length)
  let n = Math.round(1 + 4 * c.full)
  const used = new Set(L.items.map((i) => i.kind))
  for (const w of ['back', 'right'] as const)
    for (const [u0, u1] of L.gaps(w, 1.25, 1.9)) {
      if (n <= 0 || u1 - u0 < 0.5) continue
      let kind = kinds[j++ % kinds.length]
      if (used.has(kind) && kind !== 'picture') kind = 'picture'
      const wide = Math.min(u1 - u0 - 0.24, kind === 'shelf' ? 1.0 : kind === 'clock' ? 0.34 : 0.95)
      if (wide < 0.26) continue
      const q = d.of(`pic ${j}`)
      const ask =
        kind === 'picture'
          ? wide > 0.85 && q.yes(0.4)
            ? { w: wide, h: 0.42, extra: true }
            : { w: wide * q.in(0.55, 0.85), h: Math.min(0.7, wide * q.in(0.6, 1)) }
          : kind === 'clock'
            ? { w: 0.32, h: q.yes() ? 0.32 : 0.55 }
            : kind === 'mirror'
              ? { w: Math.min(0.55, wide), h: 0.8 }
              : { w: wide, h: 0.5 }
      if (L.hang(kind, w, (u0 + u1) / 2, kind === 'clock' ? 1.6 : kind === 'mirror' ? 1.15 : 1.35, ask, { near: 0.25 }, `wall ${kind} ${j}`)) {
        n--
        used.add(kind)
      }
    }
}
/** Lamps on whatever has a free top; books and cups lie where they were made. */
const lampOn = (c: Ctx, i: Item | null, along = 0.7, name = 'lamp') => i && c.L.top(i, 'tablelamp', { w: 0.26, d: 0.26, h: 0.42 }, along, {}, name)

// ───────────────────────────── the rooms ─────────────────────────────

const living = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.62) ? 'back' : 'right'
  const f = focus(c, other(w), w === 'back' ? 0.55 : 0.5)
  lounge(c, w, w === 'back' ? 0.5 : 0.52, { chairs: c.full > 0.3 ? 2 : 1 })
  if (f?.kind !== 'bookcase' && maybe(c, 0.9, 'books'))
    void (L.wall('bookcase', d.of('books').yes() ? 'right' : 'back', d.of('end').pick([0, 1]), { w: 0.85, h: 1.85, n: 5 }) ?? L.wall('chest', 'right', 0.9, { w: 0.8 }, { over: 0.4 }))
  if (maybe(c, 0.5, 'more')) L.wall(d.of('more').pick(['piano', 'cabinet', 'tallclock', 'sideboard']), 'right', 0.95, {}, { over: 0.1 })
  finish(c)
}
const bedroom = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.6) ? 'back' : 'right'
  const four = L.D.look.cornice > 0.5 && d.of('four').yes(0.4)
  const wide = L.half(w) > 1.9 ? 1.6 : 1.4
  const ask = { sleeps: 2, w: wide, d: 2.06, h: four ? 2.0 : 1.08, extra: four, cosy: true }
  const bed =
    L.wall('bed', w, 0.5, ask, { over: 0.2 }) ??
    L.wall('bed', other(w), 0.5, ask, { over: 0.2 }) ??
    L.wall('bed', w, 0.5, ask, { over: 0.5 }) ??
    L.wall('bed', w, 0.5, { ...ask, sleeps: 1, w: 0.95, extra: false }, { over: 0.4 })
  if (bed) {
    for (const s of [-1, 1]) {
      const t =
        L.beside(bed, s, 'nightstand', { w: 0.44, d: 0.38, h: 0.54, n: 2, dressed: false }, { over: 0.2 }, 'nightstand') ??
        L.beside(bed, s, 'side', { w: 0.38, d: 0.36, h: 0.52, dressed: false }, { over: 0.2 }, 'nightstand small')
      lampOn(c, t, 0, 'bed lamp')
    }
    const [ox, oz] = OUT[bed.wall!]
    const [mx, mz] = [(bed.x0 + bed.x1) / 2, (bed.z0 + bed.z1) / 2]
    L.rug(mx + ox * 0.62, mz + oz * 0.62, 2.5, 1.9, bed.turn)
    if (!four) L.over(bed, 'picture', { w: 0.95, h: 0.6, extra: d.of('three').yes(0.4) }, 1.36)
    if (maybe(c, 0.7, 'foot')) {
      const kind = d.of('foot').pick(['bench', 'trunk'])
      L.at(kind, mx + ox * 1.34, mz + oz * 1.34, bed.turn, kind === 'bench' ? { w: 1.1, h: 0.45, cosy: false } : { w: 1.0 }, { gap: 0.02 })
    }
  }
  const o = other(bed?.wall ?? w)
  void (
    L.wall('wardrobe', o, o === 'right' ? 0.05 : 0.9, { w: 1.3, dressed: true }) ??
    L.wall('wardrobe', o, 0.5, { w: 0.95 }) ??
    L.wall('wardrobe', other(o), 0.9, { w: 0.9 }) ??
    L.wall('wardrobe', o, 0.5, { w: 0.8 }, { over: 0.35 })
  )
  const v = maybe(c, 1, 'vanity') ? (d.of('vanity').yes() ? L.wall('vanity', o, 0.75, { w: 0.95 }, { over: 0.7 }) : null) : null
  if (v) L.at('stool', v.x + OUT[o][0] * 0.42, v.z + OUT[o][1] * 0.42, v.turn + PI, {}, { gap: 0.0, group: v.group })
  else {
    const chest = L.wall('chest', o, 0.75, { w: 0.9, dressed: true }, { over: 0.3 })
    L.over(chest, 'mirror', { w: 0.6, h: 0.75 }, 1.2)
  }
  if (maybe(c, 0.6, 'chair')) L.wall('armchair', 'right', 1, { w: 0.76, d: 0.78, cosy: true }, { over: 0.1 })
  finish(c, { corners: ['plant', 'basket', 'floorlamp', 'urn'], walls: ['picture', 'mirror', 'shelf', 'clock'], low: ['trunk', 'basket', 'plant', 'pouf'] })
}
/** A run of cupboards with what goes over it; the fridge at its end. */
function run(c: Ctx, w: WallName, wide: number, want: number, o: { fridge?: boolean } = {}) {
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
  return r
}
const kitchen = (c: Ctx) => {
  const { L, d } = c
  const wide = Math.min(3.3, L.hx * 2 - 1.7)
  run(c, 'back', wide, 0.45, { fridge: true })
  // (midway from the cupboards to the open side)
  const [x, z] = [-0.1, 0.36]
  if (d.of('island').yes(0.45) && L.hz > 1.85) {
    const i = L.at('island', x, z, 0, { w: 1.5, d: 0.8, dressed: true })
    if (i) for (const k of [-1, 0, 1]) L.at('barstool', x + k * 0.5, i.z1 + 0.16, PI, { h: 0.66, w: 0.34, d: 0.34 }, { group: i.group, gap: 0.01 }, 'barstool')
  } else {
    const round = d.of('round').yes(0.45)
    table(c, round ? 'round' : 'dining', x, z, round ? 1.0 : 1.4, round ? 1.0 : 0.8, 0, { n: 3 })
    L.rug(x, z, 2.1, 1.7)
  }
  void (L.wall(d.of('right').pick(['dresser', 'cabinet', 'sideboard']), 'right', 0.5, {}, { over: 0.1 }) ?? L.wall('trolley', 'right', 0.6, {}, { over: 0.2 }))
  if (maybe(c, 0.7, 'trolley') && !L.items.some((i) => i.kind === 'trolley')) L.wall('trolley', 'right', 1, {}, { over: 0.2 }, 'trolley')
  finish(c, { corners: ['plant', 'basket', 'plant', 'urn'], low: ['basket', 'plant', 'stool'], walls: ['clock', 'shelf', 'picture'] })
}
const dining = (c: Ctx) => {
  const { L, d } = c
  const long = L.hx > 2.2 ? 1.8 : 1.5
  const round = d.of('round').yes(0.3)
  const [x, z] = [-0.15, 0.32]
  const t = round
    ? table(c, 'round', x, z, 1.2, 1.2, 0, { n: 4 })
    : table(c, 'dining', x, z, long, 0.9, 0, { heads: L.hx > 2.3 && d.of('heads').yes(0.6), bench: L.D.look.thick > 1.05 && d.of('bench').yes(0.35) })
  if (t) L.rug(x, z, round ? 2.3 : long + 1.0, round ? 2.2 : 2.0)
  const s = L.wall(d.of('side').pick(['sideboard', 'dresser', 'sideboard']), 'back', 0.5, { w: 1.5 }, { over: 0.45 })
  if (s?.kind === 'sideboard') {
    L.over(s, d.of('over').pick(['mirror', 'picture']), { w: 0.9, h: 0.65 }, 1.3)
  }
  L.wall(d.of('right').pick(['cabinet', 'cabinet', 'fireplace', 'tallclock']), 'right', 0.45, {})
  if (maybe(c, 0.6, 'console')) L.wall('console', 'right', 0.95, { w: 0.9 }, { over: 0.4 })
  finish(c, { corners: ['plant', 'urn', 'floorlamp', 'plant'] })
}
const study = (c: Ctx) => {
  const { L, d } = c
  const free = d.of('free').yes(0.35) && L.hz > 1.75
  const kind = d.of('desk').pick(['desk', 'desk', 'computer'])
  let desk: Item | null = null
  if (free) desk = L.at(kind, -0.35, -L.hz + 1.55, 0, { w: 1.4, d: 0.68, n: 3 })
  desk ??= L.wall(kind, 'back', 0.42, { w: 1.35, n: 3 }, { over: 0.8 })
  if (desk) {
    // (one sits at its back when it stands free, before it by the wall)
    const s = free && !desk.wall ? -1 : 1
    L.at(d.of('seat').pick(['office', 'office', 'carver']), desk.x + 0.02, (s > 0 ? desk.z1 : desk.z0) + s * 0.16, (s > 0 ? PI : 0) + d.of('swing').bell() * 0.5, {}, { group: desk.group, gap: 0.01 })
    if (kind === 'desk') lampOn(c, desk, -0.85, 'desk lamp')
  }
  L.wall('bookcase', 'right', 0.02, { w: 1.2, h: 2.0, n: 5 })
  if (maybe(c, 1, 'second')) L.wall('bookcase', 'back', 1, { w: 0.9, h: 2.0, n: 5 })
  const a = L.wall('armchair', 'right', 0.78, { w: 0.8, d: 0.8, cosy: true }, { over: 0.1 })
  if (a) {
    void (L.beside(a, 1, 'floorlamp', { h: 1.55, w: 0.34, d: 0.34 }) ?? L.beside(a, -1, 'side', { w: 0.4, d: 0.38 }))
    L.rug(a.x - 0.9, a.z, 1.9, 1.4, PI / 2)
  } else L.rug(0, 0.4, 2.0, 1.4)
  if (maybe(c, 0.6, 'pouf')) L.at('pouf', (a?.x ?? 0) - 0.95, a?.z ?? 0.5, 0, { w: 0.44, d: 0.44 })
  if (maybe(c, 0.6, 'trunk')) L.wall(d.of('low').pick(['trunk', 'chest']), 'back', 0.05, { w: 0.85 }, { over: 0.2 })
  finish(c, { corners: ['plant', 'urn', 'basket', 'coats'], walls: ['picture', 'clock', 'shelf'] })
}
const child = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.55) ? 'right' : 'back'
  const bunk = d.of('bunk').yes(0.4)
  // the bed lies along its wall: its head in the corner
  const turn = w === 'right' ? 0 : PI / 2
  const ask = bunk ? {} : { w: 0.86, d: 1.65, extra: d.of('house').yes(0.5), cosy: true }
  const kind = bunk ? 'bunk' : 'childbed'
  const p = L.make(kind, ask)
  const e = p.box()
  const [bw, bd] = [(e.max[0] - e.min[0]) / 2, (e.max[2] - e.min[2]) / 2]
  const tryAt = (k: number) =>
    w === 'right' ? L.at(kind, L.hx - bw - 0.05 - (e.max[0] + e.min[0]) / 2, -L.hz + bd + 0.05 + k, turn, ask) : L.at(kind, L.hx - bd - 0.05 - k, -L.hz + bw + 0.05, -PI / 2, ask)
  if (![0, 0.4, 0.8].some((k) => tryAt(k))) L.wall('childbed', other(w), 0.5, { w: 0.86, d: 1.6 }, { over: 0.2 })
  const o = other(w)
  if (o === 'back') {
    const t = L.wall('desk', 'back', 0.35, { w: 1.0, d: 0.54, n: 2, h: 0.73 }, { over: 0.7 })
    if (t) L.at('chair', t.x, t.z1 + 0.1, PI + 0.15, { cosy: false }, { group: t.group, gap: 0.01 })
  } else L.wall('chest', 'right', 0.5, { w: 0.9, n: 3 }, { over: 0.4 })
  L.wall('bookcase', o, o === 'back' ? 0.75 : 0.9, { w: 0.85, h: 1.2, n: 3 }, { over: 0.3 })
  const [x, z] = [-0.35, L.hz * 0.32]
  L.rug(x, z, 1.9, 1.7)
  const play = ['toys', 'horse', 'easel', 'cushions'].sort((p1, p2) => d.of(p1)() - d.of(p2)())
  const spots: [number, number, number][] = [[x - 0.15, z - 0.05, 0.25], [L.hx - 0.75, L.hz - 0.55, -0.9], [-L.hx + 0.55, L.hz - 0.6, 0.6], [0.75, 0.1, -0.4], [-L.hx + 0.6, 0.2, 0.9]] // prettier-ignore
  let n = Math.round(1.6 + 2.4 * c.full)
  for (const k of play)
    for (const [i, s] of spots.entries())
      if (n > 0 && s[0] < 90 && L.at(k, s[0], s[1], s[2], {}, { gap: 0.1 })) {
        spots[i] = [99, 0, 0]
        n--
        break
      }
  if (maybe(c, 0.7, 'wardrobe')) L.wall('wardrobe', o, 0.95, { w: 0.95, h: 1.85 })
  finish(c, { corners: ['basket', 'plant', 'floorlamp', 'cushions'], low: ['toys', 'basket', 'pouf', 'plant'], walls: ['picture', 'shelf', 'picture', 'clock'] })
}
const bathroom = (c: Ctx) => {
  const { L, d } = c
  const back = d.of('wall').yes(0.6)
  const b = back ? L.wall('bath', 'back', 0.85, { w: 1.65, dressed: true }, { over: 0.4 }) : L.wall('bath', 'right', 0.2, { w: 1.65, dressed: true }, { over: 0.4 })
  const w: WallName = back ? 'right' : 'back'
  const s = L.wall('basin', w, back ? 0.6 : 0.62, { w: 0.85, dressed: true }, { over: 0.5 }) ?? L.wall('basin', other(w), 0.2, { w: 0.6 }, { over: 0.5 })
  if (s) {
    const m = L.over(s, 'mirror', { w: 0.6, h: 0.78 }, 1.12) ?? L.over(s, 'mirror', { w: 0.42, h: 0.6 }, 1.2, { near: 0.5 }, 'small mirror')
    const u = s.wall === 'back' ? s.x : s.z
    if (m) for (const k of [-1, 1]) L.hang('sconce', s.wall!, u + k * 0.48, 1.42, { w: 0.15, d: 0.2, h: 0.3 }, { near: 0.06 }, 'sconce')
  }
  void (
    L.wall('toilet', w, back ? 1 : 0.25, {}, { over: 0.1 }) ??
    L.wall('toilet', other(w), 0.2, {}, { over: 0.1 }) ??
    L.wall('toilet', w, back ? 1 : 0.25, {}, { over: 0.6 }) ??
    L.wall('toilet', other(w), 0.2, {}, { over: 0.6 })
  )
  if (b) void (L.rug(back ? b.x : b.x0 - 0.38, back ? b.z1 + 0.38 : b.z, 1.05, 0.62, back ? 0 : PI / 2) ?? L.rug(-0.1, 0.35, 0.95, 0.6))
  void (L.wall('towels', w, 0, {}, { over: 0.3 }) ?? L.wall('towels', other(w), 0.1, {}, { over: 0.3 }))
  if (maybe(c, 0.8, 'stool')) L.at('stool', back ? (b?.x0 ?? 0) - 0.3 : (b?.x0 ?? 0) - 0.35, back ? (b?.z ?? 0) : (b?.z1 ?? 0) + 0.1, 0.2, { w: 0.34, d: 0.34 })
  if (maybe(c, 0.7, 'store')) void (L.wall('cabinet', w, 0.3, { w: 0.75, h: 1.6 }) ?? L.wall('chest', 'back', 0.1, { w: 0.6 }, { over: 0.4 }))
  finish(c, { corners: ['plant', 'basket', 'plant'], walls: ['shelf', 'picture'], low: ['basket', 'plant', 'stool'] })
}
const farm = (c: Ctx) => {
  const { L, d } = c
  run(c, 'back', Math.min(2.4, L.hx * 2 - 2.2), 0.3)
  const heat = d.of('heat').pick(['fireplace', 'stove'])
  const f = L.wall(heat, 'right', 0.3, heat === 'stove' ? { w: 0.8, h: Math.min(2.3, L.high - 0.15) } : { w: 1.5 })
  if (!f) L.wall(heat === 'stove' ? 'fireplace' : 'stove', 'back', 1, {}, { over: 0.2 })
  if (f) void (L.beside(f, 1, 'basket', { w: 0.42, d: 0.42, h: 0.3 }, { gap: 0.12 }) ?? L.beside(f, -1, 'basket', { w: 0.42, d: 0.42, h: 0.3 }, { gap: 0.12 }))
  void (L.wall('dresser', 'back', 1, { w: 1.2 }) ?? L.wall('dresser', 'right', 0.9, { w: 1.1 }) ?? L.wall('cabinet', 'back', 1, { w: 0.8 }) ?? L.wall('cabinet', 'right', 0.9, { w: 0.8 }))
  const [x, z] = [-0.35, L.hz * 0.3]
  if (table(c, 'dining', x, z, L.hx > 2.5 ? 1.9 : 1.6, 0.88, 0, { bench: d.of('bench').yes(0.7), heads: L.hx > 2.7 })) L.rug(x, z, 2.8, 1.9)
  if (maybe(c, 0.8, 'rocker')) L.at('rocker', L.hx - 0.75, L.hz - 0.75, -2.3, { cosy: true }, { gap: 0.1 })
  if (maybe(c, 0.6, 'crates')) L.wall('trolley', 'right', 0.95, {}, { over: 0.2 })
  finish(c, { corners: ['basket', 'plant', 'urn', 'coats'], low: ['basket', 'plant', 'stool'], walls: ['shelf', 'clock', 'picture'] })
}
const shop = (c: Ctx) => {
  const { L, d } = c
  // the counter off the back wall, with room behind it for one to stand
  const s = d.of('side').pick([-1, 1])
  const x = s * L.hx * 0.32 + 0.1
  const t = L.at('till', x, -L.hz + 1.35, 0, { w: 1.7, dressed: true })
  L.wall('goods', 'back', 0.5 + s * 0.16, { w: 1.5, h: 1.95, n: 4, dressed: true }, {}, 'goods a')
  L.wall('goods', 'right', 0.62, { w: 1.4, h: 1.95, n: 4, dressed: true }, {}, 'goods b')
  L.wall('goods', 'back', 0.5 - s * 0.35, { w: 1.1, h: 1.95, n: 4, dressed: true }, {}, 'goods c')
  // what is fresh stands out on the floor, in one row or two
  const awning = d.of('awning').yes(0.5)
  void (L.at('crates', -s * L.hx * 0.3, L.hz * 0.35, 0, { w: 1.2, extra: awning }, { gap: 0.3 }) ?? L.at('crates', 0, L.hz * 0.35, 0, { w: 1.0, extra: false }, { gap: 0.2 }))
  if (maybe(c, 1.2, 'second'))
    void (L.at('crates', -L.hx + 0.6, L.hz * 0.1, PI / 2, { w: 1.1, extra: false }, { gap: 0.25 }, 'crates') ?? L.at('trolley', -L.hx + 0.45, L.hz * 0.4, PI / 2, {}, { gap: 0.2 }))
  if (maybe(c, 1, 'barrel')) L.wall('urn', 'front', d.of('barrel').in(0.1, 0.4), { h: 0.7 }, { gap: 0.15 })
  L.wall('goods', 'right', 1, { w: 1.1, h: 1.6, n: 3, dressed: true }, {}, 'goods d')
  if (maybe(c, 1, 'round')) L.at('round', s * L.hx * 0.5, L.hz * 0.5, 0, { w: 0.8, d: 0.8, dressed: true }, { gap: 0.3 })
  if (t) L.rug(t.x, t.z1 + 0.6, 1.6, 0.95)
  for (const [k, w] of (['back', 'right'] as const).entries())
    if (maybe(c, 0.8, `menu ${k}`)) void (L.hang('menu', w, k ? -0.5 : 0, 1.3, { w: 0.55, h: 0.8 }, { near: 3 }) ?? L.hang('menu', w, 0, 1.35, { w: 0.4, h: 0.6 }, { near: 3 }, 'menu small'))
  finish(c, { corners: ['basket', 'plant', 'basket', 'urn'], low: ['basket', 'plant', 'urn'], walls: ['shelf', 'clock', 'picture'] })
}
const cafe = (c: Ctx) => {
  const { L, d } = c
  const wide = Math.min(2.4, L.hx * 0.85)
  const x = L.hx - wide / 2 - 0.75
  const bar = L.at('cafebar', x, -L.hz + 1.32, 0, { w: wide, dressed: true })
  L.wall('goods', 'back', 0.72, { w: 1.2, h: 1.85, n: 4, dressed: true }, {}, 'goods a')
  void (L.hang('menu', 'back', x - 0.95, 1.25, { w: 0.6, h: 0.9 }, { near: 1.5 }) ?? L.hang('menu', 'right', 0, 1.25, { w: 0.6, h: 0.9 }, { near: 1.5 }))
  if (bar && maybe(c, 0.7, 'stools')) for (const k of [-0.6, 0, 0.6]) L.at('barstool', bar.x + k, bar.z1 + 0.22, PI, { h: 0.7, w: 0.34, d: 0.34 }, { gap: 0.02 }, 'barstool')
  const kind = d.of('cloths').yes(0.4) ? 'clothed' : 'round'
  const spots: [number, number][] = [[-L.hx * 0.52, L.hz * 0.52], [L.hx * 0.28, L.hz * 0.6], [-L.hx * 0.6, -L.hz * 0.18], [L.hx * 0.72, L.hz * 0.2], [-L.hx * 0.1, L.hz * 0.25]] // prettier-ignore
  let n = Math.round(2 + 2.2 * c.full)
  for (const [k, [px, pz]] of spots.entries()) if (n > 0 && table(c, kind, px, pz, 0.72, 0.72, 0, { n: 2, name: `cafe ${k}` })) n--
  finish(c, { corners: ['plant', 'plant', 'urn', 'coats'], low: ['plant', 'basket', 'plant'], walls: ['picture', 'clock', 'shelf', 'picture'] })
}
export const PLANS: Record<RoomId, (c: Ctx) => void> = { living, bedroom, kitchen, dining, study, child, bathroom, farm, shop, cafe }
/** What a room is not one without, then what it is poorer without: either of those on a line. */
export const NEEDS: Record<RoomId, { must: string[][]; want: string[][] }> = {
  living: { must: [['sofa'], ['coffee']], want: [['armchair'], ['fireplace', 'television', 'bookcase', 'sideboard'], ['rug']] },
  bedroom: { must: [['bed'], ['nightstand', 'side']], want: [['wardrobe'], ['chest', 'vanity'], ['rug']] },
  kitchen: {
    must: [['counter'], ['fridge']],
    want: [
      ['dining', 'round', 'island'],
      ['cupboards', 'shelf'],
    ],
  },
  dining: { must: [['dining', 'round'], ['chair']], want: [['sideboard', 'dresser', 'cabinet'], ['rug']] },
  study: {
    must: [
      ['desk', 'computer'],
      ['office', 'carver'],
    ],
    want: [['bookcase'], ['armchair'], ['rug']],
  },
  child: { must: [['bunk', 'childbed']], want: [['toys', 'horse', 'easel'], ['desk', 'chest'], ['rug']] },
  bathroom: { must: [['bath'], ['basin'], ['toilet']], want: [['mirror'], ['towels'], ['rug']] },
  farm: { must: [['counter'], ['dining'], ['fireplace', 'stove']], want: [['chair'], ['dresser', 'cabinet'], ['rug']] },
  shop: { must: [['till'], ['goods']], want: [['crates'], ['menu']] },
  cafe: { must: [['cafebar'], ['round', 'clothed'], ['chair']], want: [['goods'], ['menu']] },
}
/** Which rooms hang a lamp over what: the middle of this piece, or of the room. */
export const LIT: Partial<Record<RoomId, string[]>> = {
  living: ['coffee'],
  dining: ['dining', 'round'],
  kitchen: ['island', 'dining', 'round'],
  farm: ['dining'],
  cafe: ['cafebar'],
  shop: ['till'],
  study: ['desk', 'computer'],
}
