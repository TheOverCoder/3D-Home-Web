import { describe, expect, test } from 'vitest'
import { arrives, whereAt } from '../../../src/life/read'
import { HOUR, type Box, type Event, type Move, type Offer, type P, type Person, type Site, type State, type Stir, type World } from '../../../src/life/rows'
import { changed, faults, fromBox, fromRing, measures, type Rule, type Told } from '../../../src/life/rules'
import { BROKEN, DAY_ONE, STOPPED, WISH, WORLD } from './sample'

// The judge judged: the sample's good days have no fault, and a day broken in one way is caught by that one rule, at the
// right person and moment, and by no other.

const PLACE = (id: string) => WORLD.sites.find((s) => s.id === id)!
const at = (who: string, k: number) => DAY_ONE.lists[who][k]
/** The good day with some moves changed. */
const day = (...by: [who: string, k: number, change: Partial<Move>][]): State => {
  const lists = { ...DAY_ONE.lists }
  for (const [who, k, change] of by) lists[who] = lists[who].map((m, i) => (i === k ? { ...m, ...change } : m))
  return { ...DAY_ONE, lists }
}
/** A move cut in two at a moment, with others between (or none). */
const cut = (who: string, k: number, t: number, between: readonly Partial<Move>[], rest: Partial<Move> = {}): State => {
  const m = at(who, k)
  const mid = between.map((q) => ({ ...m, way: undefined, offer: undefined, site: undefined, act: undefined, ...q }))
  return {
    ...DAY_ONE,
    lists: { ...DAY_ONE.lists, [who]: DAY_ONE.lists[who].flatMap((q, i) => (i === k ? [{ ...m, to: t }, ...mid, { ...m, from: mid.at(-1)?.to ?? t, way: undefined, ...rest }] : [q])) },
  }
}
const offers = (id: string, by: Partial<Offer>): World => ({ ...WORLD, rows: { ...WORLD.rows, offers: WORLD.rows.offers.map((o) => (o.id === id ? { ...o, ...by } : o)) } })
const sites = (id: string, by: Partial<Site>): World => ({ ...WORLD, sites: WORLD.sites.map((o) => (o.id === id ? { ...o, ...by } : o)) })
const person = (id: string, by: Partial<Person>): World => ({ ...WORLD, people: WORLD.people.map((o) => (o.id === id ? { ...o, ...by } : o)) })
/** Rows of the one, places of the other, people of whichever has them changed. */
const both = (a: World, b: World): World => ({ ...WORLD, rows: a.rows, sites: b.sites, people: b.people })
const asks = (by: Partial<Event['asks']>): World => ({ ...WORLD, rows: { ...WORLD.rows, events: WORLD.rows.events.map((e) => ({ ...e, asks: { ...e.asks!, ...by } })) } })
const open: State = { ...DAY_ONE, wish: { event: WISH.event, who: WISH.who, from: WISH.at } }
const rain: Told = { stirs: [{ kind: 'rain', t: 7.5 * HOUR, to: 9 * HOUR }] }
const box = (t: number, at: P, half: P = [0.4, 0.4]): Stir => ({ kind: 'block', t, box: { at, half, yaw: 0 } })

test('the good days have no fault: untouched, with somebody stopped, with a wish open', () => {
  expect(faults(WORLD, DAY_ONE)).toEqual([])
  expect(faults(WORLD, STOPPED.state)).toEqual([])
  expect(faults(WORLD, open)).toEqual([])
  // (the teacher and the knitter with no house of their own: they come by a road, and sleep past its end)
  expect(faults(sites('home:b', { sort: 'road' }), DAY_ONE)).toEqual([])
})

test('what needs rain is done in it, and what has its hours in them, also past midnight', () => {
  expect(faults(offers('play', { wet: true }), DAY_ONE, { stirs: [{ kind: 'rain', t: 7.9 * HOUR, to: 9.4 * HOUR }] }).filter((f) => f.who === 'child')).toEqual([])
  for (const hours of [[6, 8], [23, 32]] as const) expect(faults(offers('water', { hours }), DAY_ONE)).toEqual([]) // prettier-ignore
})

test('what is for some is no fault of theirs, nor what is done on the spot, nor what follows where there is no place for it', () => {
  expect(faults(both(offers('water', { tags: ['smoke'], from: 18, only: ['smoke'] }), person('baker', { age: 18, tags: { smoke: 0.6 } })), DAY_ONE)).toEqual([])
  // (a grown child near is none, and one inside the house is not seen)
  expect(faults(both(offers('hoe', { clearOf: { under: 18, m: 8 } }), person('child', { age: 18 })), DAY_ONE).filter((f) => f.rule === 'clear')).toEqual([])
  expect(faults(offers('sell', { clearOf: { under: 18, m: 11 } }), DAY_ONE)).toEqual([])
  expect(faults(offers('water', { leads: { offer: 'look', odds: 0.9 } }), DAY_ONE)).toEqual([])
  const yawns = { ...WORLD, rows: { ...WORLD.rows, offers: [...WORLD.rows.offers, { ...WORLD.rows.offers[0], id: 'yawn', act: 'yawn', by: [], here: true as const, need: 'rest' as const }] } }
  const t = 15.5 * HOUR
  const spot = (more: Partial<Move> = {}) => cut('teacher', 5, t, [{ from: t, to: t + 5, offer: 'yawn', act: 'yawn', sign: { picture: 'sleep' }, ...more }])
  expect(faults(yawns, spot())).toEqual([])
  expect(faults(yawns, spot({ way: [at('teacher', 5).at, at('teacher', 5).at] })).map((f) => f.rule)).toEqual(['place'])
})

/** When each broken day of the sample shows (hours). */
const WHEN = { hole: 10, wall: 7.9, through: 10.1, taken: 8.7, alone: 13.75 }
test.each(BROKEN.map((b) => [b.fault, b] as const))('the sample broken by %s is caught, whose and when', (rule, b) => {
  const found = faults(WORLD, b.state).filter((f) => f.rule === rule && f.who === b.who)
  expect(found.length).toBeGreaterThan(0)
  expect(Math.abs(found[0].t / HOUR - WHEN[rule])).toBeLessThan(0.3)
})

/** Where the beekeeper has come to at half past eleven, when he goes at three centimetres a second; and home from there. */
const LATE = [whereAt(day(['beekeeper', 2, { walk: 0.03 }]).lists.beekeeper, 11.5 * HOUR - 1e-6), ...at('beekeeper', 3).way!.slice(1)]
/** The teacher goes to the stall in the middle of the talk, and the baker talks on. */
const LEFT = ((): State => {
  const s = cut('teacher', 4, 14 * HOUR, [], { scene: undefined, with: undefined, since: undefined, ...at('child', 2), from: 14 * HOUR, to: 14.6 * HOUR, way: [[3, 1.025], [5, 3.9]] }) // prettier-ignore
  return { ...s, lists: { ...s.lists, teacher: s.lists.teacher.map((m, k) => (k === 6 ? { ...m, way: [[5, 3.9], ...m.way!.slice(1)] } : m)) } }
})()
type Case = { rule: Rule; who: string; hour: number; s: State; w?: World; told?: Told }
/** One change each. */
const CASES: Record<string, Case> = {
  'a number that is none': { rule: 'number', who: 'baker', hour: 7.2, s: day(['baker', 2, { yaw: NaN }]) },
  'a moment that never comes': { rule: 'number', who: 'child', hour: 18, s: day(['child', 5, { to: Infinity }]) },
  'a way of one point': { rule: 'number', who: 'baker', hour: 7.2, s: day(['baker', 2, { way: [[-3.5, -6.1]] }]) },
  'a set among the writer’s own': { rule: 'text', who: '', hour: 0, s: { ...DAY_ONE, minds: { free: new Set(['baker']) } } },
  'a move over before it begins': { rule: 'back', who: 'baker', hour: 6.5, s: day(['baker', 1, { to: 6 * HOUR }]) },
  'a list that ends too soon': { rule: 'hole', who: 'teacher', hour: 16.4, s: { ...DAY_ONE, lists: { ...DAY_ONE.lists, teacher: DAY_ONE.lists.teacher.slice(0, -1) } } },
  'somebody with no list': { rule: 'hole', who: 'knitter', hour: 0, s: { ...DAY_ONE, lists: Object.fromEntries(Object.entries(DAY_ONE.lists).filter(([k]) => k !== 'knitter')) } },
  'a way from where they are not': { rule: 'start', who: 'beekeeper', hour: 9, s: day(['beekeeper', 2, { way: [[-8.6, -1.6], ...at('beekeeper', 2).way!.slice(1)] }]) },
  'a way that stops short': { rule: 'place', who: 'beekeeper', hour: 9, s: day(['beekeeper', 2, { way: [[-9, -2], [-7.4, -1], [-7.9, 1.6]] }]) }, // prettier-ignore
  'a seat too high': { rule: 'place', who: 'knitter', hour: 8.4, s: day(['knitter', 1, { seat: 0.9 }]) },
  'beside the site': {
    rule: 'place',
    who: 'child',
    hour: 8,
    s: day(['child', 1, { at: [-3, -2.1], way: [...at('child', 1).way!.slice(0, -1), [-3, -2.1]] }], ['child', 2, { way: [[-3, -2.1], ...at('child', 2).way!.slice(1)] }]),
  },
  'too slow to come in time': { rule: 'late', who: 'beekeeper', hour: 11.5, s: day(['beekeeper', 2, { walk: 0.03 }], ['beekeeper', 3, { way: LATE }]) },
  'through the water': { rule: 'water', who: 'beekeeper', hour: 11.6, s: day(['beekeeper', 3, { way: [[-8, 2], [-7.6, 8], [-2, 5.4], [-2, -3], [4, -3.6], [7.5, -2]] }]) }, // prettier-ignore
  'round by where there is no ground': { rule: 'off', who: 'teacher', hour: 7.9, s: day(['teacher', 2, { way: [[2, -7.5], [2.4, -3], [2.6, 3], [2.4, 8.6], [10, 11.8], [0, 12.8]] }]) }, // prettier-ignore
  'a place for one, with two': { rule: 'taken', who: 'baker', hour: 13.6, s: DAY_ONE, w: sites('square', { many: 1 }) },
  'an act that is not the offer’s': { rule: 'act', who: 'baker', hour: 7.2, s: day(['baker', 2, { act: 'dig' }]) },
  'an act that is none of the scene’s': { rule: 'act', who: 'child', hour: 16.7, s: day(['child', 4, { act: 'talk' }]) },
  'at a thing that is not for it': { rule: 'sort', who: 'baker', hour: 7.2, s: DAY_ONE, w: offers('water', { by: ['well'] }) },
  'no such offer': { rule: 'sort', who: 'baker', hour: 7.2, s: day(['baker', 2, { offer: 'fly' }]) },
  'what is done in rooms, in the yard': { rule: 'sort', who: 'baker', hour: 7.2, s: DAY_ONE, w: offers('water', { rooms: true }) },
  'a shave, by who grows no beard': { rule: 'who', who: 'baker', hour: 7.2, s: DAY_ONE, w: both(offers('water', { beard: true }), person('baker', { she: true })) },
  'a comb, by who has a hat on': { rule: 'who', who: 'baker', hour: 7.2, s: DAY_ONE, w: both(offers('water', { bare: 'head' }), person('baker', { covers: ['head'] })) },
  'a child’s game, by a grown one': { rule: 'who', who: 'child', hour: 8, s: DAY_ONE, w: person('child', { kid: undefined }) },
  'a grown one’s work, by a child': { rule: 'who', who: 'beekeeper', hour: 9, s: DAY_ONE, w: person('beekeeper', { kid: true }) },
  'a baker’s work, by another': { rule: 'life', who: 'baker', hour: 7.9, s: DAY_ONE, w: offers('sell', { life: ['teacher'] }) },
  'watering in the rain': { rule: 'wet', who: 'baker', hour: 7.55, s: DAY_ONE, told: rain },
  'puddles without rain': { rule: 'wet', who: 'child', hour: 8, s: DAY_ONE, w: offers('play', { wet: true }) },
  'stars in the morning': { rule: 'hour', who: 'baker', hour: 7.2, s: DAY_ONE, w: offers('water', { hours: [19, 25] }) },
  'not in this month': { rule: 'month', who: 'child', hour: 8, s: DAY_ONE, w: { ...offers('play', { months: [6, 7] }), month: 1 } },
  'a party’s dance, in the yard': { rule: 'area', who: 'baker', hour: 7.2, s: DAY_ONE, w: offers('water', { in: ['party'] }) },
  'at a bar in the morning': { rule: 'area', who: 'baker', hour: 7.2, s: DAY_ONE, w: { ...WORLD, areas: [{ id: 'bar', tags: ['bar'], at: PLACE(at('baker', 2).site!).foot, r: 0.1 }] } },
  'asleep in somebody else’s house': {
    rule: 'house',
    who: 'child',
    hour: 0,
    s: DAY_ONE,
    w: { ...person('child', { home: 'home:x' }), sites: [...WORLD.sites, { ...PLACE('home:c'), id: 'home:x' }] },
  },
  'smoking, by one whose age nobody knows': { rule: 'age', who: 'baker', hour: 7.2, s: DAY_ONE, w: offers('water', { tags: ['smoke'] }) },
  'what is for 18, at 17': { rule: 'age', who: 'baker', hour: 7.2, s: DAY_ONE, w: both(offers('water', { from: 18 }), person('baker', { age: 17 })) },
  'a child who is said to like a drink': { rule: 'age', who: 'child', hour: 0, s: DAY_ONE, w: person('child', { tags: { tipsy: 1 } }) },
  'what is only for the wild, by another': { rule: 'only', who: 'baker', hour: 7.2, s: DAY_ONE, w: both(offers('water', { only: ['wild'] }), person('baker', { tags: { wild: -0.5, garden: 1 } })) },
  'begun with a child near': { rule: 'clear', who: 'beekeeper', hour: 9.2, s: DAY_ONE, w: offers('hoe', { clearOf: { under: 18, m: 8 } }) },
  'not followed by what always follows it': { rule: 'leads', who: 'baker', hour: 7.9, s: DAY_ONE, w: offers('water', { leads: { offer: 'look', odds: 1 } }) },
  'waiting for a toilet that is free': {
    rule: 'queue',
    who: 'child',
    hour: 9.6,
    s: DAY_ONE,
    w: {
      ...both(offers('look', { by: ['wait', 'pond'] }), sites('counter', { sort: 'wait' })),
      sites: [...sites('counter', { sort: 'wait' }).sites, { ...PLACE('counter'), id: 'booth', sort: 'toilet' }],
    },
  },
  'waiting for ever': { rule: 'queue', who: 'baker', hour: 9.48, s: DAY_ONE, w: both(offers('sell', { by: ['wait'] }), sites('stall', { sort: 'wait' })) },
  'left alone in the middle of it': { rule: 'alone', who: 'baker', hour: 14, s: LEFT },
  'two who both talk': { rule: 'roles', who: 'baker', hour: 13.75, s: day(['teacher', 4, { act: 'talk' }]) },
  'begun before they came': { rule: 'since', who: 'baker', hour: 13.3, s: day(['baker', 5, { since: 13.3 * HOUR }], ['teacher', 4, { since: 13.3 * HOUR }]) },
  'a scene without an end': { rule: 'ends', who: 'teacher', hour: 13.95, s: DAY_ONE, w: { ...WORLD, rows: { ...WORLD.rows, scenes: WORLD.rows.scenes.map((q) => (q.id === 'chat' ? { ...q, secs: [5, 10] } : q)) } } }, // prettier-ignore
  'seen inside the house': { rule: 'hides', who: 'teacher', hour: 11.8, s: day(['teacher', 3, { hides: undefined }]) },
  'gone in the open': { rule: 'hides', who: 'child', hour: 8, s: day(['child', 1, { hides: true }]) },
  'awake at three': { rule: 'awake', who: 'knitter', hour: 3, s: day(['knitter', 0, { offer: 'eat', act: 'eat' }]) },
  'a loaf that was not bought': { rule: 'hand', who: 'teacher', hour: 14.6, s: DAY_ONE, w: offers('read', { takes: 'loaf' }) },
  'a hoe in the hand of a reader': { rule: 'hand', who: 'teacher', hour: 14.6, s: day(['teacher', 5, { sign: { hand: 'hoe' } }]) },
  'a wish of nobody': { rule: 'wish', who: 'miller', hour: 15, s: { ...open, wish: { ...open.wish!, who: 'miller' } } },
  'a wish of another life': { rule: 'wish', who: 'teacher', hour: 15, s: { ...open, wish: { ...open.wish!, who: 'teacher' } } },
  'a wish with no scene after it': { rule: 'wish', who: 'baker', hour: 15, s: open, w: asks({ scene: 'feast' }) },
  'a wish given, and still open': { rule: 'wish', who: 'baker', hour: 15, s: open, told: { stirs: [{ kind: 'give', t: 15.5 * HOUR, who: 'baker', good: 'flour' }] } },
  'no why': { rule: 'why', who: 'baker', hour: 7.9, s: day(['baker', 3, { why: '' }]) },
  'nothing to see of it': { rule: 'sign', who: 'baker', hour: 7.9, s: day(['baker', 3, { sign: {} }]) },
  'a picture there is not': { rule: 'sign', who: 'baker', hour: 7.9, s: day(['baker', 3, { sign: { picture: 'moon' as 'sun' } }]) },
  'through a box put down in the way': { rule: 'wall', who: 'baker', hour: 7.95, s: DAY_ONE, told: { stirs: [box(7 * HOUR, [0, -2.7])] } },
  'staying in a box put down on them': { rule: 'wall', who: 'child', hour: 8.8, s: DAY_ONE, told: { stirs: [box(8.6 * HOUR, [-3, -2.5])] } },
}
describe('one change, one rule', () => {
  test.each(Object.entries(CASES))('%s', (_, c) => {
    const found = faults(c.w ?? WORLD, c.s, c.told)
    expect([...new Set(found.map((f) => f.rule))], found.map((f) => `${f.rule} ${f.who}: ${f.what}`).join('\n')).toEqual([c.rule])
    const own = found.filter((f) => f.who === c.who)
    expect(own.length, JSON.stringify(found)).toBeGreaterThan(0)
    expect(Math.abs(own[0].t / HOUR - c.hour), own[0].what).toBeLessThan(0.3)
  })
})

test('two who walk at each other are caught, however short the meeting; a hand’s width more, and they pass', () => {
  // (alone on open ground: 24 m at 2.4 m/s towards each other, `by` metres aside)
  const pass = (by: number) => {
    const w: World = { ...WORLD, boxes: [], pond: null, r: 40, people: WORLD.people.slice(0, 2).map((p) => ({ ...p, home: '' })) }
    const go = (x: number, z: number): Move[] => [{ from: 0, to: 60, way: [[x, z], [-x, z]], walk: 1.2, at: [-x, z], yaw: 0, sign: { picture: 'look' }, why: 'הולך' }] // prettier-ignore
    return faults(w, { until: 60, lists: { baker: go(12, 0), teacher: go(-12, by) }, notes: [], wish: null, minds: null }).map((f) => f.rule)
  }
  for (const by of [0, 0.2, 0.4, 0.435]) expect(pass(by), `${by} m`).toEqual(['through'])
  for (const by of [0.445, 0.6]) expect(pass(by), `${by} m`).toEqual([])
})
test('two of one bench or one scene are let off at their spots, not on the way there', () => {
  const near = sites('seat:1', { foot: [-4.05, 4.62], at: [-4.05, 4.1] })
  const child = at('child', 4)
  const to = (at: P, more: Partial<Move> = {}) => day(['child', 4, { at, way: [...child.way!.slice(0, -1), at], ...more }], ['child', 5, { way: [at, ...DAY_ONE.lists.child[5].way!.slice(1)] }]) // prettier-ignore
  expect(faults(near, to([-4.05, 4.62])).filter((f) => f.rule === 'through')).toEqual([])
  // (the baker comes by the very corner where the child waits for a long time: far from the seats)
  const t = arrives(at('baker', 7))
  const mid = whereAt(DAY_ONE.lists.baker, t - 6)
  const waits: Move = { ...child, to: t - 1, way: [child.way![0], mid], at: mid, scene: undefined, with: undefined, since: undefined }
  const s: State = { ...DAY_ONE, lists: { ...DAY_ONE.lists, child: [...DAY_ONE.lists.child.slice(0, 4), waits, { ...child, from: t - 1, way: [mid, child.at] }, DAY_ONE.lists.child[5]] } }
  expect(faults(WORLD, s).some((f) => f.rule === 'through' && Math.abs(f.t - (t - 6)) < 2)).toBe(true)
})
test('one who sets off sideways after a hug brushes by the other, who is taken into the next one where they stand; a stranger there may not', () => {
  const w: World = { ...WORLD, boxes: [], pond: null, r: 40 }
  const hug = (who: string, since: number, more: Partial<Move>): Move => ({
    from: since,
    to: since + 8,
    at: [0, 0],
    yaw: 0,
    act: 'hug-up',
    scene: 'hug',
    with: [who],
    since,
    sign: { picture: 'heart' },
    why: 'חיבוק',
    ...more,
  })
  const s = (with_: string): State => ({
    until: 40,
    lists: {
      baker: [hug('child', 0, { at: [0, -0.45] }), { from: 8, to: 40, way: [[0, -0.45], [1.8, -0.045]], walk: 1.05, at: [1.8, -0.045], yaw: 0, sign: { picture: 'look' }, why: 'הולך' }], // prettier-ignore
      child: [hug(with_, 0, { since: with_ === 'baker' ? 0 : 0.5 }), hug('knitter', 8, { to: 40, since: 12 })],
    },
    notes: [],
    wish: null,
    minds: null,
  })
  const through = (with_: string) => faults(w, s(with_)).filter((f) => f.rule === 'through' && f.t > 8)
  expect(through('baker')).toEqual([])
  expect(through('teacher').length).toBeGreaterThan(0)
})
test('one who stands where a box is put down may come out of it', () => {
  const t = 8.6 * HOUR
  const stirs = [box(t, [-3, -2.5])]
  const out: P = [-3, -1.5]
  const s = cut('child', 1, t, [], { way: [[-3, -2.5], out], at: out, offer: undefined, site: undefined })
  const lists = { ...s.lists, child: s.lists.child.map((m, k) => (k === 3 ? { ...m, way: [out, ...m.way!.slice(1)] as P[] } : m)) }
  expect(faults(WORLD, { ...s, lists }, { stirs }).filter((f) => f.who === 'child')).toEqual([])
})
test('a box turned about, and a ring', () => {
  const b: Box = { at: [2, 1], half: [2, 0.5], yaw: Math.PI / 2 }
  expect(fromBox(b, [2, 2.5])).toBeCloseTo(-0.5)
  expect(fromBox(b, [3.5, 1])).toBeCloseTo(1)
  // (three.js turns +x towards −z)
  expect(fromBox({ ...b, yaw: Math.PI / 4 }, [3, 0])).toBeLessThan(0)
  expect(fromBox({ ...b, yaw: Math.PI / 4 }, [3, 2])).toBeGreaterThan(0)
  const ring: P[] = [[0, 0], [2, 0], [2, 2], [0, 2]] // prettier-ignore
  expect(fromRing(ring, [1, 0.5])).toBeCloseTo(-0.5)
  expect(fromRing(ring, [3, 1])).toBeCloseTo(1)
})
test('what was shown stays: a stop leaves the morning as it was, a morning written anew is found', () => {
  expect(changed(DAY_ONE, STOPPED.state, STOPPED.at)).toEqual([])
  expect(changed(DAY_ONE, day(['baker', 2, { yaw: 1 }]), STOPPED.at).map((f) => [f.rule, f.who])).toEqual([['past', 'baker']])
  expect(changed(DAY_ONE, day(['baker', 2, { yaw: 1 }]), 7 * HOUR)).toEqual([])
  expect(changed(DAY_ONE, cut('baker', 3, 9 * HOUR, []), 10 * HOUR).map((f) => f.who)).toEqual(['baker'])
})

test('measures of the good day', () => {
  const m = measures(WORLD, DAY_ONE)
  // (the baker: waters, sells, chats, shares; the child: plays, looks, shares)
  expect(m.acts).toMatchObject({ baker: 4, child: 3, knitter: 2 })
  expect(m.most.baker.act).toBe('sell')
  expect(m.most.baker.share).toBeGreaterThan(0.6)
  expect(m.scenes).toBe(2)
  expect(m.out[3]).toBe(0)
  expect(m.out[9]).toBeGreaterThan(3)
  for (const v of Object.values(m.walks)) expect(v).toBeGreaterThan(0.02)
  for (const v of Object.values(m.walks)) expect(v).toBeLessThan(0.4)
  expect(m.dull.secs).toBeGreaterThan(60)
  expect(m.alike!.apart).toBeGreaterThan(0.5)
  const twin = { ...DAY_ONE, lists: { ...DAY_ONE.lists, knitter: DAY_ONE.lists.baker } }
  expect(measures(WORLD, twin).alike).toEqual({ a: 'baker', b: 'knitter', apart: 0 })
})
test('two who are in one place all day are found, among eight', () => {
  const more = WORLD.people.slice(0, 3).map((p) => ({ ...p, id: `${p.id}2` }))
  const s = { ...DAY_ONE, lists: { ...DAY_ONE.lists, ...Object.fromEntries(more.map((p) => [p.id, structuredClone(DAY_ONE.lists[p.id.slice(0, -1)])])) } }
  const w = { ...WORLD, people: [...WORLD.people, ...more] }
  expect(faults(w, s).some((f) => f.rule === 'through')).toBe(true)
})
