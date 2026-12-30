import { edgeOf, markAt, type Item, type Place, type Spot } from '../place/engine'
import { areaTag, mayEnter } from '../../../src/life/areas'
import { ROUND } from '../../../src/life/follow'
import { ground, inRing, type Land } from '../../../src/life/ground'
import { INSIDE, NEEDS, SORTS, type Box, type Need, type P, type Person, type Rows, type Site, type Sort, type World } from '../../../src/life/rows'
import { coupled } from '../../../src/life/tags'
import { benchIn } from './loose'
import { keepRooms, livedIn, otherOf, roomFor, type Fitted, type RoomIn } from './rooms'
import { gap, ofLand, round, SHOPS, type Lay, type Stood, type Try, type Want } from './sites'

// A made place (place/engine.ts) as the writer knows it: boxes, the water's edge, spots where something is done, and a door
// for everyone. The only file here that knows a made place. A place that lacks something for its people is not taken, and
// says why; one made with `life: true` has it.

/** the water's rim: wet, nobody stands on it */
const RIM = 0.3
/** what is lower is stepped over, what begins higher is walked under */
const [LOW, HIGH] = [0.25, 1.7]
/** the least between two feet, and from feet to a door that is not theirs */
const APART = 0.62
const DOOR = 0.75
/** the least from the middle of a body to a box */
const BODY = 0.18
/** the most of a sort that a big place has too many of */
const MOST: Partial<Record<Sort, number>> = { tree: 3, trunk: 3, flowers: 3, lamp: 5, wall: 4, rock: 5, crates: 6, pots: 6, fence: 3, door: 3 }
/** things that are round: a box's corners would stand out of them */
const DISCS = new Set(['fountain', 'well', 'planter', 'picnic', 'pergola'])

const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const turn = (x: number, z: number, yaw: number): P => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]
const plus = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
/** What one bumps into of a thing (its own metres): middle, half sides. */
function solids(i: Item): { at: P; half: P }[] {
  const t = i.thing
  // (a building's floor is raised: nobody walks through it)
  const low = i.what === 'house' ? 0.08 : LOW
  if (t.solids?.length) return t.solids.filter((q) => q.at[1] - q.half[1] < HIGH && q.at[1] + q.half[1] > low).map((q) => ({ at: [q.at[0], q.at[2]], half: [q.half[0], q.half[2]] }))
  const soft = ['flower', 'low', 'plant', 'pads', 'shore'].includes(i.what) || i.recipe.values.kind === 'arch'
  return soft || t.size[1] < LOW ? [] : [{ at: [0, 0], half: [t.size[0] * 0.7, t.size[2] * 0.7] }]
}
function boxesOf(i: Item, s: Spot): Box[] {
  const k = s.scale ?? 1
  return solids(i).flatMap(({ at, half: [a, b] }) => {
    const mid = plus(s.at, turn(at[0] * k, at[1] * k, s.yaw))
    // (a round one: three boxes across one another)
    if (Math.abs(a - b) < 0.02 && a > 0.4 && DISCS.has(i.recipe.values.kind as string))
      return [0, 1, 2].map((n): Box => ({ at: mid, half: [a * k * 0.94, a * k * 0.4], yaw: s.yaw + (n * Math.PI) / 3 }))
    return [{ at: mid, half: [a * k, b * k], yaw: s.yaw }]
  })
}
function stood(i: Item, s: Spot, id: string): Stood {
  const k = s.scale ?? 1
  const l = solids(i)
  const all = l.length ? l : [{ at: [0, 0] as P, half: [i.thing.size[0] * 0.5, i.thing.size[2] * 0.5] as P }]
  // (its body is its largest piece; a board, a fence and a bus stop are all of theirs)
  const big = all.reduce((a, b) => (b.half[0] * b.half[1] > a.half[0] * a.half[1] ? b : a))
  const of = i.what === 'fence' || ['board', 'bus', 'swing'].includes(i.recipe.values.kind as string) ? all : [big]
  const span = (c: 0 | 1): [number, number] => [Math.min(...of.map((q) => q.at[c] - q.half[c])) * k, Math.max(...of.map((q) => q.at[c] + q.half[c])) * k]
  const marks = (i.thing.marks ?? []).map((m) => {
    const [x, y, z] = markAt(s, m)
    return { kind: m.kind, at: [x, z] as P, y, yaw: s.yaw + (m.turn ?? 0), wide: (m.room?.[0] ?? 0) * k, act: m.act }
  })
  return { id, what: i.what, kind: i.recipe.values.kind as string, at: s.at, yaw: s.yaw, tall: i.thing.size[1] * k, x: span(0), z: span(1), marks }
}
/** Every thing of a place, where it stands. The same place, the same names. */
const standing = (p: Place) => p.items.flatMap((i, a) => i.spots.map((s, b) => ({ i, s, id: `${i.what}${a}.${b}` })))

function layOf(p: Place): Lay {
  const g = p.ground!
  const w = g.water
  const ring = (q: NonNullable<typeof w>) =>
    Array.from({ length: 32 }, (_, k): P => {
      const a = (k / 32) * Math.PI * 2
      const e = edgeOf(a, q.bends)
      return plus(q.at, turn(Math.cos(a) * (q.r[0] * e + RIM), Math.sin(a) * (q.r[1] * e + RIM), q.yaw))
    })
  return { mid: g.mid, r: g.r, paths: g.paths, beds: g.beds, water: w && { at: w.at, ring: ring(w) } }
}

/** Puts spots where they can be: free, reachable, and out of each other's way. */
class Picks {
  readonly sites: Site[] = []
  readonly mended: string[] = []
  constructor(
    readonly land: Land,
    readonly boxes: readonly Box[],
    readonly pond: readonly P[] | null,
  ) {}
  /** how far a place is from all that is hard, and from the water */
  clear(p: P): number {
    if (this.pond && inRing(this.pond, ...p)) return -1
    let least = Infinity
    for (const q of this.pond ?? []) least = Math.min(least, far(p, q))
    // (most are far off: a box is measured only where it may be the nearest)
    for (const b of this.boxes) if (far(p, b.at) - b.half[0] - b.half[1] < least) least = Math.min(least, gap(b, p))
    return least
  }
  stands(p: P, w: Pick<Want, 'sort' | 'thing' | 'seat'>): boolean {
    if (!this.land.free(p) || this.clear(p) < BODY) return false
    return this.sites.every((o) => {
      const d = far(o.foot, p)
      if (o.thing === w.thing) return d > (o.seat && w.seat ? 0.46 : 0.9) || w.sort === 'step'
      return d > (INSIDE.has(o.sort) !== INSIDE.has(w.sort) ? DOOR : APART)
    })
  }
  /** Whether somebody there shuts the way of `leaves`, with somebody at every other spot of that room; one shut already is shut by others. */
  private shuts({ id, many, seat, leaves }: Want, t: Try): boolean {
    const room = `${id.split(':in:')[0]}:in:`
    const disc = (at: P, n: number) => ({ at, r: n > 2 ? ROUND + 0.4 : ROUND })
    const others = this.sites.flatMap((s) => (s.id.startsWith(room) && s.sort !== 'toilet' && s.sort !== 'stove' ? [disc(s.seat ? s.at : s.foot, s.many)] : []))
    return !this.land.way(...leaves!, [...others, disc(seat ? t.at : t.foot, many)]) && !!this.land.way(...leaves!, others)
  }
  put(w: Want): boolean {
    if (!w.id.includes(':in:') && this.sites.filter((o) => o.sort === w.sort).length >= (MOST[w.sort] ?? 99)) return false
    const { spread, leaves } = w
    const k = w.tries.findIndex((t) => this.stands(t.foot, w) && !(leaves && this.shuts(w, t)) && !(spread && this.sites.some((o) => o.sort === w.sort && far(o.foot, t.foot) < spread)))
    if (k < 0) return false
    const t: Try = w.tries[k]
    if (w.own && far(t.foot, w.tries[0].foot) > 0.25) this.mended.push(`${w.id}: moved ${far(t.foot, w.tries[0].foot).toFixed(1)} m`)
    this.sites.push({ id: w.id, sort: w.sort, thing: w.thing, foot: t.foot, yaw: Math.atan2(Math.sin(t.yaw), Math.cos(t.yaw)), at: t.at, many: w.many, ...(w.seat ? { seat: w.seat } : {}) })
    return true
  }
}
/** The open middle, for a few together, and open grass, for one: the nearest to the yard's middle that are. */
function* open(q: Picks, l: Lay, square: number): Generator<void> {
  const step = 0.5
  const all: { at: P; clear: number; mid: number }[] = []
  for (let x = -l.r; x < l.r; x += step) {
    for (let z = -l.r; z < l.r; z += step) {
      const at: P = [l.mid[0] + x, l.mid[1] + z]
      const edge = l.r - 0.6 - Math.hypot(x, z)
      if (edge < 0.7 || !q.land.free(at)) continue
      const clear = Math.min(q.clear(at), edge)
      if (clear >= 0.7) all.push({ at, clear, mid: Math.hypot(...at) })
    }
    yield
  }
  all.sort((a, b) => a.mid - b.mid)
  const green = (at: P) => Math.hypot(...at) - square > 0.3 && l.paths.every((p) => p.line.every((e) => far(e, at) - p.wide / 2 > 0.3))
  const take = (sort: 'square' | 'grass', k: number, room: number, apart: number) => {
    const one = all.find((o) => o.clear > room && q.sites.every((s) => far(s.foot, o.at) > (s.sort === sort ? 3 : s.sort === 'square' ? apart + 1 : apart)) && (sort === 'square' || green(o.at)))
    if (one) q.sites.push({ id: `${sort}:${k}`, sort, thing: `${sort}:${k}`, foot: one.at, yaw: 0, at: one.at, many: sort === 'grass' ? 1 : one.clear > 1.5 ? 4 : 2 })
    return !!one
  }
  // (as roomy as there is)
  for (let k = 0; k < 3; k++) void (take('square', k, 1.5, 1.7) || take('square', k, 1.1, 1.4))
  for (let k = 0; k < 4; k++) take('grass', k, 0.7, 1.1)
}
/** What each need can be answered at, as the rows have it. */
export const sortsFor = (rows: Rows, need: Need): Set<Sort> => new Set([...rows.offers, ...rows.scenes].filter((o) => o.need === need).flatMap((o) => o.by))

/** What a life asks of a place (`Life.things`): a sort of spot, or a kind of thing that gives one. */
const STANDS_FOR: Record<string, readonly Sort[]> = {
  shop: ['stall'],
  cafe: ['stall'],
  hive: ['hives'],
  bench: ['seat', 'table', 'rock'],
  seat: ['seat', 'table', 'rock'],
  board: ['board', 'table'],
  school: ['board', 'table'],
  grass: ['grass', 'square'],
  open: ['grass', 'square'],
}
/** The things of these lives that a place has not. */
export function lacks(sites: readonly Site[], rows: Rows, people: readonly Person[], kinds: ReadonlySet<string> = new Set()): string[] {
  const has = new Set<string>(sites.map((s) => s.sort))
  // (a stall nobody can come to sells nothing)
  if (!has.has('counter')) has.delete('stall')
  const things = new Set(people.flatMap((p) => rows.lives.find((l) => l.id === p.life)?.things ?? []))
  return [...things].filter((t) => !has.has(t) && !(kinds.has(t) && !(SORTS as readonly string[]).includes(t)) && !STANDS_FOR[t]?.some((s) => has.has(s)))
}

/** Whose house it may be: a grown one; of whom no age is said, whoever is no child. */
const heads = (p: Person) => !p.kid && (p.age ?? 18) >= 18
/** A door for everyone: a child (and a youth) lives with the grown one it likes best, whoever sells lives at the shop, a home is for one
 *  household, then for two; who is left over comes by the road. `tags`: what the room behind a house's door is for: a
 *  household is not given a door that one of them may not enter (a bar, from 18) while there is another. */
function settle(people: readonly Person[], sites: readonly Site[], shops: ReadonlySet<string>, rows: Rows, tags: ReadonlyMap<string, readonly string[]> = new Map()): Person[] {
  const doors = sites.filter((s) => s.sort === 'home')
  const shop = doors.filter((s) => shops.has(s.thing))
  const roads = sites.filter((s) => s.sort === 'road')
  const grown = people.filter(heads)
  const own = grown.length ? grown : people
  // (a couple is one household)
  const house = new Map<string, string[]>()
  const headOf = new Map<string, string>()
  for (const p of own) {
    const dear = own.find((q) => coupled(p, q))
    const head = dear && house.has(dear.id) ? dear.id : p.id
    headOf.set(p.id, head)
    house.set(head, [...(house.get(head) ?? []), p.id])
  }
  for (const k of people)
    if (!headOf.has(k.id)) {
      const love = (p: Person) => (k.friends[p.id] ?? 0) + (p.friends[k.id] ?? 0)
      house.get(headOf.get(own.reduce((a, b) => (love(b) > love(a) ? b : a)).id)!)!.push(k.id)
    }
  const homes = new Map<string, string>()
  const lives = new Map<string, number>()
  // (whoever has a child first: a child is never sent to the road while there is a door)
  const order = [...house].toSorted((a, b) => b[1].length - a[1].length)
  let away = 0
  for (const [head, all] of order) {
    const sells = !!rows.lives.find((l) => l.id === people.find((p) => p.id === head)!.life)?.things.some((t) => t === 'stall' || STANDS_FOR[t]?.includes('stall'))
    const free = doors.filter((d) => (sells || !shop.includes(d)) && (lives.get(d.id) ?? 0) < 2)
    const roomOf = (d: Site) => tags.get(d.thing.split(':')[0]) ?? []
    const open = free.filter((d) =>
      all.every((id) =>
        mayEnter(
          people.find((p) => p.id === id)!,
          roomOf(d),
        ),
      ),
    )
    const may = open.length ? open : free
    const best = may.toSorted((a, b) => (lives.get(a.id) ?? 0) - (lives.get(b.id) ?? 0) || (sells ? +shop.includes(b) - +shop.includes(a) : 0))[0]
    if (best) lives.set(best.id, (lives.get(best.id) ?? 0) + 1)
    const id = best?.id ?? roads[away++ % (roads.length || 1)]?.id ?? ''
    for (const one of all) homes.set(one, id)
  }
  return people.map((p) => ({ ...p, home: homes.get(p.id)! }))
}

/** `rooms`: the homes that have a room in the ground, for whoever draws them (rooms.ts). */
export type Read = { world: World; mended: string[]; rooms?: RoomIn[] } | { world: null; why: string }
/** A made place as a world, a little at a time: whoever draws meanwhile rests at each `yield`. */
/** `rooms`: every home that has the measure for it gets a room people walk into (off until the brain's rules know one). */
export function* worldIn(n: number, p: Place, rows: Rows, people: readonly Person[], rooms = false): Generator<void, Read> {
  if (!p.ground) return { world: null, why: 'a room, not a place outside' }
  const lay = layOf(p)
  const all = standing(p)
  const pond = lay.water?.ring ?? null
  const beds = lay.beds.map((b): Box => ({ at: b.at, half: b.half, yaw: b.yaw }))
  const fitted = new Map<string, Fitted>()
  // (one house of the place may be a bar, a party's room or a bathroom: rooms.ts)
  const other = rooms
    ? otherOf(
        n,
        all.flatMap(({ i, s, id }) => (livedIn(i, s) ? [id] : [])),
      )
    : null
  if (rooms)
    for (const { i, s, id } of all) {
      const f = roomFor(i, s, id, n, lay, other?.house === id ? other.kind : undefined)
      if (f) fitted.set(id, f)
      if (i.what === 'house') yield
    }
  const boxes = [...all.flatMap(({ i, s, id }) => fitted.get(id)?.boxes ?? boxesOf(i, s)), ...beds]
  yield
  const q = new Picks(ground({ boxes, pond, mid: lay.mid, r: lay.r }), boxes, pond)
  yield
  // (chairs at one table are one thing with it: who eats together sits there, and who looks after it looks after all of it)
  const tables = all.filter(({ i }) => i.what === 'seat')
  const thingOf = ({ i, s, id }: (typeof all)[number]) => (i.what === 'chair' ? (tables.find((q) => far(q.s.at, s.at) < Math.max(q.i.thing.size[0], q.i.thing.size[2]) + 1)?.id ?? id) : id)
  // (a home with a room: its hidden spot is in the room, with the room's own spots)
  const inside = (id: string, l: Want[]) => (fitted.has(id) ? [...l.filter((w) => w.id !== fitted.get(id)!.room.home), ...fitted.get(id)!.wants] : l)
  const wants = [...all.flatMap((q) => inside(q.id, round(stood(q.i, q.s, q.id), [0, 0])).map((w) => (w.thing === q.id ? { ...w, thing: thingOf(q) } : w))), ...ofLand(lay)]
  const near = (w: Want) => Math.hypot(...w.tries[0].at)
  // (of what there is much of, the nearest to the middle)
  const order = wants.filter((w) => w.tries.length).toSorted((a, b) => a.first - b.first || (a.first > 6 ? near(a) - near(b) : 0))
  const fronts = new Set<string>()
  for (const [k, w] of order.entries()) {
    if (k % 25 === 0) yield
    if (!w.id.includes(':front')) {
      if (w.first > 5 && !q.sites.some((s) => s.sort === 'square')) yield* open(q, lay, p.ground.square)
      q.put(w)
      continue
    }
    // (a shop's front is two spots or none, and one for each door)
    const door = w.id.split(':front')[0]
    if (w.sort !== 'stall' || fronts.has(door)) continue
    if (!q.put(w)) continue
    if (q.put(order[k + 1])) fronts.add(door)
    else q.sites.pop()
  }
  if (!q.sites.some((s) => s.sort === 'square')) yield* open(q, lay, p.ground.square)

  const kinds = new Set(p.items.map((i) => i.recipe.values.kind as string))
  const shops = new Set(all.filter(({ i }) => i.what === 'house' && SHOPS.has(i.recipe.values.kind as string)).flatMap(({ id, i }) => (i.thing.marks ?? []).map((_, k) => `${id}:door${k}`)))
  const settled = settle(people, q.sites, shops, rows, new Map([...fitted].map(([id, f]) => [id, f.room.tags])))
  // (a party or a bar is no place for the day's needs: it has hours, and not everybody goes in)
  const halls = [...fitted.values()].flatMap((f) => (f.room.tags.some((id) => areaTag(id)?.own) ? [`${f.room.house}:in:`] : []))
  const yard = q.sites.filter((s) => !halls.some((id) => s.id.startsWith(id)))
  const has = new Set(yard.map((s) => s.sort))
  const out = yard.filter((s) => !INSIDE.has(s.sort))
  if (settled.some((o) => !o.home)) return { world: null, why: 'no door and no way out for its people' }
  const none = NEEDS.filter((need) => ![...sortsFor(rows, need)].some((s) => has.has(s)))
  if (none.length) return { world: null, why: `nowhere for ${none.join(', ')}` }
  if (out.length < people.length * 3) return { world: null, why: `${out.length} spots for ${people.length} people` }
  const short = lacks(yard, rows, people, kinds)
  if (short.length) return { world: null, why: `no ${short.join(', ')}` }
  const made = [...fitted.values()].map((f) => f.room)
  // (what is in a room is under a roof, and for who lives there: write.ts, `theirs`)
  const owned = (s: Site): Site => {
    const room = made.find((r) => s.id.startsWith(`${r.house}:in:`))
    return room ? { ...s, of: room.home, roof: true } : s
  }
  yield
  const bench = yield* benchIn({ boxes, pond, mid: lay.mid, r: lay.r }, q.sites.map(owned), lay.paths)
  const sites = [...q.sites.map(owned), ...bench.sites]
  if (rooms) keepRooms(sites, made)
  return {
    world: { n, mid: lay.mid, r: lay.r, boxes, pond, sites, people: settled, rows, loose: bench.loose, ...(rooms && { areas: made.map((r) => ({ id: r.house, tags: r.tags, of: r.home })) }) },
    mended: [...(p.mended ?? []), ...q.mended],
    ...(rooms && { rooms: made }),
  }
}
/** The same in one go. */
export function worldOf(n: number, p: Place, rows: Rows, people: readonly Person[], rooms = false): Read {
  const g = worldIn(n, p, rows, people, rooms)
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
  }
}
