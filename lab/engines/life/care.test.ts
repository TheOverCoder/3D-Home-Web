import fc from 'fast-check'
import { expect, test } from 'vitest'
import { CARE, began, cared, caresOf, deeds, harmed, keen, thingOf, things, type Cares } from '../../../src/life/care'
import { ALL } from './events'
import { PEOPLE } from './lives'
import { DAY, HOUR, byId, type Move, type Note, type P, type Site, type State, type Stir, type World } from '../../../src/life/rows'
import { WORLD } from './sample'
import { changed, faults } from '../../../src/life/rules'
import { begin, stir, write } from '../../../src/life/write'

// People look after things: the rule by itself (care.ts), tried on any days a hand can make, and then the writer with it.
// `FC_RUNS=1000` tries more, `FC_SEED=7` others.

const RUNS = Number(process.env.FC_RUNS) || 150
const SEED = Number(process.env.FC_SEED) || 20261230

/** The sample's place with all the rows, the five neighbours, and a house as a made place names it: a door with its step, a
 *  wall, and a shed nobody lives in. */
const spot = (id: string, sort: Site['sort'], thing: string, foot: P): Site => ({ id, sort, thing, foot, yaw: 0, at: foot, many: 1 })
const SITES: readonly Site[] = [
  ...WORLD.sites,
  spot('house9.0:door0:step', 'step', 'house9.0:door0', [-6, -5.4]),
  spot('house9.0:wall', 'wall', 'house9.0:wall', [-9, -5.9]),
  spot('yard3.0:wall', 'wall', 'yard3.0', [9, 4]),
]
const TOWN: World = { ...WORLD, rows: ALL, sites: SITES, people: PEOPLE.map((p) => ({ ...p, home: byId(WORLD.people, p.id)!.home })) }
/** the same with nobody in it */
const EMPTY: World = { ...TOWN, people: [] }
const NONE: Pick<State, 'lists' | 'notes'> = { lists: {}, notes: [] }
const OUT = SITES.filter((q) => q.sort !== 'home' && q.sort !== 'road')

/** Something somebody did: who, where, what, when it ended and how long it took. */
type Did = { who: number; site: number; offer: number; end: number; secs: number }
const OFFERS = ['sweep', 'paint', 'water', 'fix', 'sit', 'look', 'read'] as const
const did = fc.record({ who: fc.nat(4), site: fc.nat(OUT.length - 1), offer: fc.nat(OFFERS.length - 1), end: fc.integer({ min: 1, max: 6 * DAY - 1 }), secs: fc.integer({ min: 1, max: 60 }) })
const dids = fc.array(did, { maxLength: 40 })
/** Lists that say so: care reads who did what, where and until when, and nothing else of a list. */
function written(l: readonly Did[]): Pick<State, 'lists' | 'notes'> {
  const lists: Record<string, Move[]> = Object.fromEntries(TOWN.people.map((p) => [p.id, []]))
  for (const q of l.toSorted((a, b) => a.end - b.end)) {
    const s = OUT[q.site]
    lists[TOWN.people[q.who].id].push({ from: q.end - q.secs, to: q.end, at: s.foot, yaw: 0, site: s.id, offer: OFFERS[q.offer], why: '' })
  }
  return { lists, notes: [] }
}
const start = fc
  .array(fc.integer({ min: 0, max: 100 }), { minLength: things(TOWN).length, maxLength: things(TOWN).length })
  .map((l): Cares => Object.fromEntries(things(TOWN).map((name, k) => [name, l[k] / 100])))
const moment = fc.integer({ min: 0, max: 6 * DAY })
const check = <T>(arb: fc.Arbitrary<T>, holds: (v: T) => void) => fc.assert(fc.property(arb, holds), { numRuns: RUNS, seed: SEED })

test('a house is one thing: its door, its step, its wall; anything else is itself', () => {
  expect(['house9.0:door0', 'house9.0:wall', 'house3.1:front0r1.3', 'yard3.0', 'square:0', 'grass:2', 'pond', 'bed1', 'house:a'].map((thing) => thingOf({ thing }))).toEqual(['house9.0', 'house9.0', 'house3.1', 'yard3.0', 'square:0', 'grass:2', 'pond', 'bed1', 'house:a']) // prettier-ignore
  expect(things(TOWN)).toEqual(expect.arrayContaining(['house9.0', 'yard3.0', 'bench', 'pot', 'house:a']))
  // (indoors and past the road's end nothing is looked after; a house somebody lives in is a thing all the same)
  expect(things(TOWN)).not.toContain('path')
  expect(began({ ...TOWN, left: { 'house9.0:wall': 0.4, 'house9.0:door0': 0.7, pot: 2, 'no-such-thing': 0.5 } })).toEqual({
    ...Object.fromEntries(things(TOWN).map((name) => [name, 0])),
    'house9.0': 0.7,
    pot: 1,
  })
})

test('what nobody looks after goes down by itself: seen in a week, neglected in ten to fourteen days, and never back', () => {
  const at = (days: number) => cared(EMPTY, NONE, began(EMPTY), 0, days * DAY).bench
  expect(at(7)).toBeGreaterThan(0.3)
  expect(at(10)).toBeGreaterThan(0.5)
  expect(at(14)).toBeLessThan(0.85)
  expect(at(40)).toBe(1)
  check(fc.tuple(start, moment, moment), ([was, a, b]) => {
    const [soon, late] = [cared(EMPTY, NONE, was, 0, Math.min(a, b)), cared(EMPTY, NONE, was, 0, Math.max(a, b))]
    for (const name of things(EMPTY)) {
      expect(late[name]).toBeGreaterThanOrEqual(soon[name])
      expect(soon[name]).toBeGreaterThanOrEqual(was[name])
    }
  })
})

test('where five live nothing goes further than mild by itself, a home slower than a shed, and fewer people hold less', () => {
  const after = (w: World, days: number) => cared(w, NONE, began(w), 0, days * DAY)
  const [soon, late] = [after(TOWN, 2), after(TOWN, 60)]
  expect(soon['house:a']).toBeLessThan(soon.bench * 0.5)
  expect(soon['house:a']).toBeGreaterThan(0)
  for (const name of things(TOWN)) expect(late[name]).toBeLessThanOrEqual(CARE.mild)
  expect(late.bench).toBe(CARE.mild)
  // (what was let go further than that stays where it is until somebody comes)
  expect(cared(TOWN, NONE, { ...began(TOWN), bench: 0.6 }, 0, 9 * DAY).bench).toBe(0.6)
  const two: World = { ...TOWN, people: TOWN.people.slice(0, 2) }
  expect(after(two, 60).bench).toBeGreaterThan(0.5)
  expect(after(two, 60).bench).toBeLessThan(1)
})

test('one deed is seen: care takes off what the offer says, use a little, and what was cut short its part', () => {
  const was: Cares = { ...began(TOWN), 'house9.0': 0.5, bench: 0.5, pot: 0.5 }
  const day = (l: Did[]) => cared(TOWN, written(l), was, 0, HOUR)
  const site = (id: string) => OUT.findIndex((q) => q.id === id)
  const of = (name: (typeof OFFERS)[number]) => OFFERS.indexOf(name)
  const sweep = byId(ALL.offers, 'sweep')!
  const idle = day([])
  // (swept at the step, the whole house is better kept; painted at the wall, far more)
  expect(idle['house9.0'] - day([{ who: 0, site: site('house9.0:door0:step'), offer: of('sweep'), end: 40, secs: 30 }])['house9.0']).toBeCloseTo(sweep.care! / CARE.size.house, 5)
  expect(day([{ who: 0, site: site('house9.0:wall'), offer: of('paint'), end: 40, secs: 40 }])['house9.0']).toBeCloseTo(idle['house9.0'] - byId(ALL.offers, 'paint')!.care! / CARE.size.house, 5)
  // (half of it done, half of it counts; begun and left, nothing)
  expect(idle['house9.0'] - day([{ who: 0, site: site('house9.0:door0:step'), offer: of('sweep'), end: 40, secs: sweep.secs[0] / 2 }])['house9.0']).toBeCloseTo(sweep.care! / CARE.size.house / 2, 5)
  expect(day([{ who: 0, site: site('house9.0:door0:step'), offer: of('sweep'), end: 40, secs: 2 }])['house9.0']).toBe(idle['house9.0'])
  // (who sits on a bench keeps it a little, and nothing else)
  const sat = day([{ who: 1, site: site('seat:0'), offer: of('sit'), end: 40, secs: 30 }])
  expect(idle.bench - sat.bench).toBeCloseTo(CARE.used, 5)
  for (const name of things(TOWN)) if (name !== 'bench') expect(sat[name]).toBeCloseTo(idle[name], 9)
  // (the deeds, as they are told to whoever asks)
  expect(deeds(TOWN, written([{ who: 2, site: site('pots'), offer: of('water'), end: 40, secs: 30 }]), 0, HOUR)).toEqual([
    { t: 40, thing: 'pot', by: -byId(ALL.offers, 'water')!.care! / CARE.size.small, who: 'knitter', offer: 'water', site: 'pots' },
  ])
})

test('whatever was done: between none and all, the same in one stretch or in two, more care never worse', () => {
  check(fc.tuple(dids, start, moment, moment, moment, did), ([l, was, a, b, c, more]) => {
    const [from, mid, to] = [a, b, c].toSorted((x, y) => x - y)
    const s = written(l)
    const frozen = JSON.stringify([s, was])
    const whole = cared(TOWN, s, was, from, to)
    for (const name of things(TOWN)) {
      expect(whole[name]).toBeGreaterThanOrEqual(0)
      expect(whole[name]).toBeLessThanOrEqual(1)
    }
    // (in two: the same; cut on a whole hour, to the last digit)
    const two = cared(TOWN, s, cared(TOWN, s, was, from, mid), mid, to)
    for (const name of things(TOWN)) expect(two[name]).toBeCloseTo(whole[name], 9)
    const tick = Math.min(to, Math.max(from, Math.round(mid / HOUR) * HOUR))
    expect(cared(TOWN, s, cared(TOWN, s, was, from, tick), tick, to)).toEqual(whole)
    // (one more deed: nothing is worse kept for it; a more neglected beginning: nothing better)
    const with_ = cared(TOWN, written([...l, more]), was, from, to)
    const worse = cared(TOWN, s, Object.fromEntries(Object.entries(was).map(([k, v]) => [k, Math.min(1, v + 0.2)])), from, to)
    for (const name of things(TOWN)) {
      expect(with_[name]).toBeLessThanOrEqual(whole[name] + 1e-12)
      expect(worse[name]).toBeGreaterThanOrEqual(whole[name] - 1e-12)
    }
    // (nothing it was given is changed, and the same again is the same)
    expect(JSON.stringify([s, was])).toBe(frozen)
    expect(cared(TOWN, s, was, from, to)).toEqual(whole)
  })
})

test('what happens to a thing is seen on it once, whoever heard of it', () => {
  const e = byId(ALL.events, 'wind-pot')!
  const thing = harmed(TOWN, e, 3 * HOUR)!
  expect(thing).toBe('pot')
  const notes: Note[] = TOWN.people.map((p) => ({ t: 3 * HOUR, who: p.id, did: e.id, why: e.told }))
  const [calm, windy] = [cared(TOWN, NONE, began(TOWN), 0, 4 * HOUR), cared(TOWN, { lists: {}, notes }, began(TOWN), 0, 4 * HOUR)]
  // (what it added, less the little that the pot would have gone down by itself since)
  expect(windy.pot - calm.pot).toBeGreaterThan(e.harms!.by - 0.01)
  expect(windy.pot - calm.pot).toBeLessThanOrEqual(e.harms!.by)
  expect({ ...windy, pot: 0 }).toEqual({ ...calm, pot: 0 })
})

test('one is keener on a thing the more it is neglected, and less than on anything else where all is well', () => {
  // (what is in perfect order is left for the worst)
  expect(keen(0)).toBe(0)
  expect(keen(CARE.mild)).toBeGreaterThan(1)
  expect(keen(1)).toBeGreaterThan(4)
  check(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true })), ([a, b]) => {
    expect(keen(Math.max(a, b))).toBeGreaterThanOrEqual(keen(Math.min(a, b)))
  })
})

test('the writer: who has time goes to what needs it most; the same in one call or in many; no account where none is asked', () => {
  // (the same town three times: all well, the pot let go, the house let go)
  const kept = (left: World['left']) => ({ ...TOWN, left })
  const [well, pot, house] = [kept({}), kept({ pot: 0.9 }), kept({ 'house9.0': 0.9 })].map((w) => ({ w, s: write(w, begin(w), 2 * DAY) }))
  // (somebody comes to it sooner than where all is well: after that it is as well kept as the rest)
  const first = (q: { w: World; s: State }, thing: string) => deeds(q.w, q.s, 0, 2 * DAY).find((o) => o.offer && o.thing === thing)?.t ?? Infinity
  expect(first(pot, 'pot')).toBeLessThan(first(well, 'pot'))
  expect(first(house, 'house9.0')).toBeLessThan(first(well, 'house9.0'))
  // (and it shows on the thing)
  expect(caresOf(pot.w, pot.s, 2 * DAY).pot).toBeLessThan(0.45)
  expect(caresOf(house.w, house.s, 2 * DAY)['house9.0']).toBeLessThan(0.45)

  // six days, an hour and a bit at a time, or all at once: the same lists, and the same account of every thing
  const { w } = pot
  let s = begin(w)
  const daily: Cares[] = [began(w)]
  for (let t = 0; t < 6 * DAY;) {
    t = Math.min(6 * DAY, t + 1.3 * HOUR)
    s = write(w, s, t)
    // (each day as it is over, while all of it is still written)
    if (t >= daily.length * DAY) daily.push(cared(w, s, daily.at(-1)!, (daily.length - 1) * DAY, daily.length * DAY))
  }
  const once = write(w, begin(w), 6 * DAY)
  expect(s.lists).toEqual(once.lists)
  expect(s.minds).toEqual(once.minds)
  // (what is long over is let go, and the account goes on from what is kept)
  expect(Math.min(...Object.values(once.lists).map((l) => l[0].from))).toBeGreaterThan(2 * DAY)
  expect(caresOf(w, once, 6 * DAY)).toEqual(daily[6])
  expect(caresOf(w, once, 5 * DAY)).toEqual(daily[5])

  // a world that does not say how it was left keeps no account, and is written as if nothing needed care more than anything
  const plain = write(TOWN, begin(TOWN), DAY)
  expect((plain.minds as { care?: unknown }).care).toBeUndefined()
  expect(JSON.stringify(plain)).not.toContain('"care"')
}, 60_000)

test('with an account kept, what comes from outside changes nothing that was shown, and the day is whole after it', () => {
  const w: World = { ...TOWN, left: { pot: 0.9, 'house9.0': 0.6 } }
  const stirs: Stir[] = [
    { kind: 'rain', t: 1.4 * DAY, to: 1.4 * DAY + 3 * HOUR },
    { kind: 'stop', t: 1.6 * DAY, who: 'knitter', secs: 5, by: [0, 0] },
    { kind: 'block', t: 2.3 * DAY, box: { at: [1, 3], half: [0.6, 0.4], yaw: 0.3 } },
  ]
  const play = (step: number) => {
    let s = begin(w)
    for (const q of stirs) {
      // (written ahead of the moment, as a page does)
      for (let t = s.until; t < q.t + 2 * HOUR;) s = write(w, s, (t = Math.min(q.t + 2 * HOUR, t + step)))
      const was = s
      s = stir(w, s, q)
      expect(changed(was, s, q.t)).toEqual([])
    }
    for (let t = s.until; t < 4 * DAY;) s = write(w, s, (t = Math.min(4 * DAY, t + step)))
    return s
  }
  const [a, b] = [play(0.7 * HOUR), play(9 * HOUR)]
  expect(faults(w, a, { stirs })).toEqual([])
  expect(a.lists).toEqual(b.lists)
  expect(caresOf(w, a, 4 * DAY)).toEqual(caresOf(w, b, 4 * DAY))
}, 60_000)
