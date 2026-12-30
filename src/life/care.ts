import { dice } from '../lib/dice'
import { arrives } from './read'
import { DAY, HOUR, INSIDE, type Event, type Site, type Sort, type State, type World } from './rows'

// People look after things, and what nobody looks after goes down by itself. Pure, as all the rules are: it reads what was
// written (who did what, where, and what happened) and says how neglected each thing is after it.
//
// Which spot counts for which thing. A spot's thing (`Site.thing`) is the thing it stands at, but a house has several: its
// doors (home and step), its wall and a shop's front are all the one house, so sweeping the step or painting the wall is
// care of `house3.0`. Open ground (`square:0`, `grass:2`), the pond and the beds are no thing of the plan and keep their
// own names: raking leaves there is care of that patch. Indoors and past the road's end nothing is looked after: it is not
// seen. Anything done at a thing (sitting on the bench, reading the board) keeps it a little: what is used is not left.

/** How neglected each thing is (0 to 1), by its name. */
export type Cares = Readonly<Record<string, number>>

/** The numbers, all in one place. */
export const CARE = {
  /** what a thing nobody looks after goes down in a farm day: seen after a week (0.4), plainly neglected in twelve days (0.66) */
  rise: 0.055,
  /** of that, for a house somebody lives in: a window is opened, a light is on */
  home: 0.3,
  /** where five live, nothing goes further down than this by itself (mild); with fewer, further: an empty place goes all the way */
  mild: 0.15,
  full: 5,
  /** what any use of a thing takes off: one who sits on a bench dusts it */
  used: 0.004,
  /** an act counts once it was done this long, real seconds */
  least: 5,
  /** how eager one is to look after a thing: nothing for one in perfect order (nobody paints a wall that was painted
   *  yesterday), this at mild (a little more than anything else there is to do), and so much more for one wholly neglected */
  keen: [1.35, 5.6],
  /** how much of a deed a thing takes, by its size: one sweep is no renovation of a house; a pot is put right in one go */
  size: { house: 12, ground: 6, yard: 4, small: 2 },
  /** who looked after things for more than this share of the last hours does it far less for a while: nobody mends all day */
  most: 0.2,
  hours: 5,
  tired: 0.12,
} as const

/** The thing a spot belongs to: a house's doors, wall and front are the house. */
export const thingOf = (s: Pick<Site, 'thing'>): string => /^([a-z]+\d+\.\d+):/.exec(s.thing)?.[1] ?? s.thing

/** Nobody looks after a rock: it is in no account, as what is indoors. */
const UNKEPT: ReadonlySet<Sort> = new Set<Sort>([...INSIDE, 'rock', 'stand'])
const GROUND: ReadonlySet<Sort> = new Set<Sort>(['square', 'grass', 'pond'])
const SMALL: ReadonlySet<Sort> = new Set<Sort>(['pots', 'flowers', 'bed', 'board', 'bikes', 'heap', 'seat', 'table', 'beside', 'hives'])
/** (a stall is only ever wiped, by the one whose it is: each wipe counts whole) */
const WIPED: ReadonlySet<Sort> = new Set<Sort>(['stall', 'counter'])
type Known = { names: readonly string[]; of: Map<string, string>; homes: Set<string>; cap: number; sorts: Map<Sort, string[]>; size: Map<string, number> }
const known = new WeakMap<World, Known>()
function knownOf(w: World): Known {
  let k = known.get(w)
  if (!k) {
    const of = new Map<string, string>()
    const sorts = new Map<Sort, string[]>()
    const homes = new Set<string>()
    const size = new Map<string, number>()
    for (const s of w.sites) {
      // (a bench that is carried about is nobody's to look after)
      if (s.on) continue
      const name = thingOf(s)
      if (s.sort === 'home' && w.people.some((p) => p.home === s.id)) homes.add(name)
      // (the biggest of what it is: a house with a stall is a house)
      const big =
        s.sort === 'home' || s.sort === 'wall' || s.sort === 'door'
          ? CARE.size.house
          : GROUND.has(s.sort)
            ? CARE.size.ground
            : SMALL.has(s.sort)
              ? CARE.size.small
              : WIPED.has(s.sort)
                ? 1
                : UNKEPT.has(s.sort)
                  ? 0
                  : CARE.size.yard
      size.set(name, Math.max(size.get(name) ?? 1, big))
      if (UNKEPT.has(s.sort)) continue
      of.set(s.id, name)
      if (!sorts.get(s.sort)?.includes(name)) sorts.set(s.sort, [...(sorts.get(s.sort) ?? []), name].toSorted())
    }
    const names = [...new Set([...of.values(), ...homes])].toSorted()
    known.set(w, (k = { names, of, homes, sorts, size, cap: w.people.length >= CARE.full ? CARE.mild : 1 - (w.people.length * (1 - CARE.mild)) / CARE.full }))
  }
  return k
}
/** The things of a world that can be looked after, by name. */
export const things = (w: World): readonly string[] => knownOf(w).names
/** How big a thing is for a deed: what an offer's `care` is divided by. */
export const sizeOf = (w: World, thing: string): number => knownOf(w).size.get(thing) ?? 1
/** The thing of a spot, by the spot's name; none: indoors, or no spot. */
export const thingAt = (w: World, site: string | undefined): string | undefined => (site === undefined ? undefined : knownOf(w).of.get(site))
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** How a world begins: `World.left` by the things' names (a house's may be given by any of its spots' things: the worst of
 *  them counts), and nothing left undone where it says nothing. */
export function began(w: World): Cares {
  const out: Record<string, number> = Object.fromEntries(things(w).map((name) => [name, 0]))
  for (const [k, v] of Object.entries(w.left ?? {})) {
    const name = thingOf({ thing: k })
    // (a name that is no thing of this place says nothing)
    if (name in out) out[name] = Math.max(out[name], clamp(v))
  }
  return out
}
/** The thing that something which happened did harm to: one with a spot of that sort, by the world's dice and the day. */
export function harmed(w: World, e: Pick<Event, 'id' | 'harms'>, t: number): string | undefined {
  const l = e.harms && knownOf(w).sorts.get(e.harms.sort)
  return l?.length
    ? dice(w.n)
        .of('harm')
        .of(e.id)
        .of(Math.floor(t / DAY))
        .pick(l)
    : undefined
}
/** How eager one is to look after a thing that neglected, beside anything else there is to do. */
export function keen(left: number): number {
  const v = clamp(left)
  return v < CARE.mild ? (CARE.keen[0] * v) / CARE.mild : CARE.keen[0] + ((CARE.keen[1] - CARE.keen[0]) * (v - CARE.mild)) / (1 - CARE.mild)
}

/** Something done to a thing, or that happened to it: `by` is what it adds to its neglect (care takes off). */
export type Deed = { t: number; thing: string; by: number; who?: string; /** the offer, when it is one that looks after things, and where */ offer?: string; site?: string; event?: string }
/** What was done to things, and what happened to them, from one moment to before another, in order. */
export function deeds(w: World, s: Pick<State, 'lists' | 'notes'>, from: number, to: number): Deed[] {
  const k = knownOf(w)
  const out: Deed[] = []
  for (const p of w.people) {
    for (const m of s.lists[p.id] ?? []) {
      if (m.to < from || m.to >= to || !m.site || m.hides) continue
      const thing = k.of.get(m.site)
      const row = m.offer ? w.rows.offers.find((o) => o.id === m.offer) : m.scene ? w.rows.scenes.find((o) => o.id === m.scene) : undefined
      if (!thing || !row) continue
      const secs = m.to - Math.max(arrives(m), m.since ?? 0)
      if (secs < CARE.least) continue
      const care = (row as { care?: number }).care
      // (what was cut short did part of it)
      out.push({
        t: m.to,
        thing,
        by: -(care ? (care * Math.min(1, secs / Math.max(1, row.secs[0]))) / (k.size.get(thing) ?? 1) : CARE.used),
        who: p.id,
        ...(care ? { offer: row.id, site: m.site } : {}),
      })
    }
  }
  const seen = new Set<string>()
  for (const n of s.notes) {
    if (n.t < from || n.t >= to || seen.has(`${n.t} ${n.did}`)) continue
    seen.add(`${n.t} ${n.did}`)
    const e = w.rows.events.find((q) => q.id === n.did)
    const thing = e?.harms && harmed(w, e, n.t)
    if (thing) out.push({ t: n.t, thing, by: e!.harms!.by, event: e!.id })
  }
  return out.sort((a, b) => a.t - b.t || a.by - b.by || (a.thing < b.thing ? -1 : a.thing > b.thing ? 1 : 0))
}
/** The same after what was done, and not done, from one moment until before another (real seconds; both written already, and
 *  not yet let go). What somebody did at a thing with an offer that has `care` takes that much off, of a big thing less (`CARE.size`); any other use takes a
 *  little; what happened to it (`harms`) adds; and between, everything goes down by itself: a home slower, and where people
 *  live only as far as mild. It goes hour by hour of the farm's clock, so a stretch cut at whole hours gives the very same
 *  numbers in one call or in many (cut elsewhere, the same to the last digits). */
export function cared(w: World, s: Pick<State, 'lists' | 'notes'>, was: Cares, from: number, to: number): Cares {
  if (to <= from) return was
  const k = knownOf(w)
  const out: Record<string, number> = { ...Object.fromEntries(k.names.map((name) => [name, 0])), ...was }
  const all = deeds(w, s, from, to)
  let i = 0
  for (let a = from; a < to;) {
    const b = Math.min(to, (Math.floor(a / HOUR + 1e-9) + 1) * HOUR)
    let at = a
    const rise = (until: number) => {
      const by = (CARE.rise * (until - at)) / DAY
      if (by > 0) for (const name in out) if (out[name] < k.cap) out[name] = Math.min(k.cap, out[name] + by * (k.homes.has(name) ? CARE.home : 1))
      at = until
    }
    for (; i < all.length && all[i].t < b; i++) {
      rise(all[i].t)
      out[all[i].thing] = clamp((out[all[i].thing] ?? 0) + all[i].by)
    }
    rise(b)
    a = b
  }
  return out
}
/** What the writer keeps of it (`State.minds.care`, when the world has a `left`): how things were at a moment that is still
 *  written. */
export type Kept = { at: number; was: Cares }
/** How neglected each thing is at a moment, out of `World.left` and what is written. For whoever shows the place: ask it at
 *  night, or after a deed, and keep each item anew. A world with no `left` keeps no account (give `left: {}` for one): then
 *  it is right only while the first day is still written. Before what is kept: as it was kept. */
export function caresOf(w: World, s: State, t: number): Cares {
  const kept = (s.minds as { care?: Kept } | null)?.care ?? { at: 0, was: began(w) }
  return cared(w, s, kept.was, kept.at, Math.min(t, s.until))
}
