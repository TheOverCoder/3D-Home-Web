import { writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ACTS } from '../motion/acts'
import { sayAt } from '../page/signs'
import { TOOL_NAMES } from '../tools/engine'
import { ALL, EVENT_WORDS } from './events'
import { PEOPLE } from './lives'
import { OFFER_WORDS } from './offers'
import { arrives, hiddenAt } from '../../../src/life/read'
import { DAY, HOUR, INSIDE, NEEDS, PICTURES, SORTS, byId, type Offer, type Person, type Scene, type Sign, type Site, type Sort, type State, type World } from '../../../src/life/rows'
import { DAY_ONE, STOPPED, WORLD } from './sample'
import { SCENE_WORDS } from './scenes'
import { THINGS, YARD } from './sites'
import { faults } from '../../../src/life/rules'
import { heard, hourSaid, line, said, tell } from './tell'
import { begin, write } from '../../../src/life/write'

// The rows are whole: what they name exists, everyone has enough to do, and what they did reads as a day.

const { offers, scenes, lives, traits, events } = ALL
const SEATS: readonly Sort[] = ['seat', 'table', 'rock', 'tv']
/** The neighbours in the sample's place, and in it the real rows. */
const people: readonly Person[] = PEOPLE.map((p) => ({ ...p, home: byId(WORLD.people, p.id)!.home }))
const sample: World = { ...WORLD, people }
const world: World = { ...sample, rows: ALL }
const may = (o: Offer, p: Person) => (!o.who || (o.who === 'kid') === !!p.kid) && (!o.life || o.life.includes(p.life))

test('each act, tool, picture and name of the rows is there', () => {
  for (const l of [offers, scenes, lives, traits, events, PEOPLE] as const) expect(new Set(l.map((q) => q.id)).size).toBe(l.length)
  const all = [...offers.map((o) => ({ ...o, acts: [o.act] })), ...scenes.map((s) => ({ ...s, acts: s.roles.map((r) => r.act) }))]
  // (decision 26)
  const out = ['pick-up', 'net', 'chop', 'pull-weed']
  for (const o of all) {
    const sign: Sign = o.sign
    expect(sign.hand ?? sign.picture ?? sign.line, `${o.id} shows nothing`).toBeTruthy()
    if (sign.picture) expect(PICTURES, o.id).toContain(sign.picture)
    if (sign.hand) expect(TOOL_NAMES, o.id).toContain(sign.hand)
    expect(o.why, o.id).toMatch(/[א-ת]/)
    expect(o.secs[0], o.id).toBeLessThanOrEqual(o.secs[1])
    for (const id of o.acts) {
      const act = ACTS.get(id)
      expect(act, `${o.id}: no act ${id}`).toBeDefined()
      expect(out, o.id).not.toContain(id)
      if (o.by.every((s) => INSIDE.has(s))) continue
      // (who sits is on a seat, and on a seat nothing is done that needs legs)
      for (const s of o.by) expect(SEATS.includes(s) ? act!.rest === 'chair' || !!act!.upper : act!.rest !== 'chair', `${o.id}: ${id} at a ${s}`).toBe(true)
      // (the tool in the hand is the act's own)
      if ('act' in o && sign.hand) expect(act!.holds?.map((h) => h.what), o.id).toContain(sign.hand) // prettier-ignore
    }
  }
  for (const o of offers) for (const t of [o.takes, o.leaves]) if (t) expect(TOOL_NAMES).toContain(t)
  // (nothing is waited for that nobody leaves)
  for (const o of offers) if (o.takes) expect(offers.some((q) => q.leaves === o.takes)).toBe(true)
  const known = new Set<string>([...NEEDS, ...offers.map((o) => o.id), ...scenes.map((s) => s.id)])
  for (const o of offers) for (const l of o.life ?? []) expect(byId(lives, l), o.id).toBeDefined()
  for (const s of scenes) for (const r of s.roles) if (r.life) expect(byId(lives, r.life), s.id).toBeDefined()
  for (const t of traits)
    expect(
      [t.offer, ...Object.keys(t.weigh)].filter((k) => !known.has(k)),
      t.id,
    ).toEqual([])
  for (const e of events) {
    for (const l of [e.when.life, ...e.brings.map((q) => q.life)]) if (l) expect(byId(lives, l), e.id).toBeDefined()
    for (const s of [e.asks?.scene, ...e.brings.map((q) => q.scene)]) if (s) expect(byId(scenes, s), e.id).toBeDefined()
  }
  for (const p of PEOPLE) {
    expect(byId(lives, p.life)).toBeDefined()
    for (const t of p.traits) expect(byId(traits, t), p.id).toBeDefined()
    for (const f of Object.keys(p.friends)) expect(byId(PEOPLE, f), p.id).toBeDefined()
    expect(p.walk).toBeGreaterThanOrEqual(0.85)
    expect(p.walk).toBeLessThanOrEqual(1.3)
  }
})

test('every sort and every need, for the grown and the child, and each life its own', () => {
  for (const s of SORTS) expect([...offers, ...scenes].filter((o) => o.by.includes(s)).length, s).toBeGreaterThan(0)
  for (const p of PEOPLE) {
    const own = offers.filter((o) => may(o, p))
    // (sleep is the night's alone: by day nobody is tired enough for a second row of it to be picked)
    for (const need of NEEDS) expect(own.filter((o) => o.need === need).length, `${p.id}: ${need}`).toBeGreaterThanOrEqual(need === 'sleep' ? 1 : 3)
    expect(own.filter((o) => o.life).length, p.id).toBeGreaterThanOrEqual(3)
    // (one knows them by it: they can do what each trait is known by)
    for (const t of p.traits) expect(own.map((o) => o.id)).toContain(byId(traits, t)!.offer)
  }
  expect(traits.length).toBe(14)
  // (a child's hands: no axe, saw, hammer or ladder)
  for (const o of offers.filter((q) => q.who !== 'grown' && !q.life)) expect(['axe', 'saw', 'hammer', 'shears', 'pan'], o.id).not.toContain(o.sign.hand)
  for (const s of scenes) expect(s.lines!.length, s.id).toBeGreaterThanOrEqual(3)
})

test('a row can happen: its sort is somewhere, and what it needs is not against itself', () => {
  // (a house and a booth give their own, sites.ts; the ground its own, of-place.ts)
  const there = new Set<Sort>([
    'home',
    'toilet',
    'wait',
    'road',
    'step',
    'door',
    'wall',
    'stall',
    'counter',
    'pond',
    'bed',
    'tree',
    'flowers',
    'fence',
    'square',
    'grass',
    'rock',
    'trunk',
    'beside',
    'stove',
    'bedin',
    'basin',
  ])
  for (const l of [...Object.values(YARD), ...Object.values(THINGS)]) for (const r of l) there.add(r.sort)
  // (a seat that looks at a screen is a home's room's: sites.ts)
  // (and where the bench is carried to is found once all the rest is there: loose.ts)
  for (const t of ['seat', 'table', 'tv', 'screen', 'stand', 'wardrobe', 'changing'] as const) there.add(t)
  for (const s of SORTS) expect(there, s).toContain(s)
  for (const o of [...offers, ...scenes]) {
    if (o.hours) expect(o.hours[1] - o.hours[0], o.id).toBeGreaterThanOrEqual(2)
    // (a clock looks two days back, and what is done on the spot comes by one)
    if (o.every) expect([o.every[0] < o.every[1], o.every[1] <= 48], o.id).toEqual([true, true])
    if ('here' in o) expect([o.by.length, !!o.every, o.kg], o.id).toEqual([0, true, undefined])
    if (!('act' in o)) continue
    expect(o.wet && o.dry, o.id).toBeFalsy()
    // (in the rain one plays, and nobody works without a roof)
    if (o.wet) expect(['fun', 'rest'], o.id).toContain(o.need)
    if (o.care) expect([o.need, o.care > 0 && o.care <= 0.8], o.id).toEqual(['work', true])
    if (o.care && o.who !== 'grown' && !o.life) expect(o.care, o.id).toBeLessThanOrEqual(0.4)
  }
  expect(offers.filter((o) => o.wet).length).toBeLessThanOrEqual(5)
  // (a greeting, a no and a puzzled look are for one who stands)
  for (const o of [...offers.map((q) => ({ ...q, acts: [q.act] })), ...scenes.map((q) => ({ ...q, acts: q.roles.map((r) => r.act) }))])
    if (o.acts.some((q) => ['greet', 'refuse', 'confused'].includes(q))) for (const s of o.by) expect(SEATS, o.id).not.toContain(s)
})

test('enough of each need, and none that eats the day', () => {
  expect(offers.length).toBeGreaterThanOrEqual(110)
  expect(scenes.length).toBeGreaterThanOrEqual(25)
  for (const p of PEOPLE) {
    const own = offers.filter((o) => may(o, p))
    for (const need of ['work', 'rest', 'fun'] as const) expect(own.filter((o) => o.need === need).length, `${p.id}: ${need}`).toBeGreaterThanOrEqual(10)
    // (food and talk have the scenes too)
    for (const need of ['food', 'talk'] as const) expect([...own, ...scenes.filter((s) => s.roles.some((r) => (!r.who || (r.who === 'kid') === !!p.kid) && (!r.life || r.life === p.life)))].filter((o) => o.need === need).length, `${p.id}: ${need}`).toBeGreaterThanOrEqual(5) // prettier-ignore
  }
  for (const need of NEEDS) expect(offers.filter((o) => o.need === need).length / offers.length, need).toBeLessThan(0.5)
  // (whoever does one act over and over has only one row of it: no act is in many)
  const acts = new Map<string, number>()
  for (const o of offers) acts.set(o.act, (acts.get(o.act) ?? 0) + 1)
  expect([...acts].filter(([, n]) => n > 6)).toEqual([])
  expect(acts.size).toBeGreaterThanOrEqual(80)
})

test('every trait is somebody’s, and no two have one', () => {
  const had = PEOPLE.flatMap((p) => p.traits)
  expect(new Set(had).size).toBe(had.length)
  expect(traits.filter((t) => !had.includes(t.id)).map((t) => t.id)).toEqual([])
})

test('nothing is said twice', () => {
  const all = [
    ...offers.flatMap((o) => o.sign.line ?? []),
    ...scenes.flatMap((s) => s.lines ?? []),
    ...traits.map((t) => t.line),
    ...[...OFFER_WORDS.values()].flatMap((w) => [w.did, ...(w.asides ?? [])]),
    ...[...SCENE_WORDS.values()].flatMap((w) => w.asides ?? []),
  ]
  expect(all.filter((t, k) => all.indexOf(t) !== k)).toEqual([])
})

test('the hours of the lives: without a hole, three meals, and somebody about from before dawn until late', () => {
  const at = (l: (typeof lives)[number], h: number) => l.blocks.filter((b) => (b.from <= h && h < b.to) || (b.from <= h + 24 && h + 24 < b.to))
  for (const l of lives) {
    for (let h = 0.01; h < 24; h += 0.05) expect(at(l, h).length, `${l.id} at ${h.toFixed(2)}`).toBe(1)
    expect(l.blocks.filter((b) => b.does === 'food').length, l.id).toBe(3)
    expect(at(l, 3)[0].does).toBe('sleep')
  }
  for (let h = 4.61; h < 23; h += 0.1) expect(lives.filter((l) => !['sleep', 'food'].includes(at(l, h)[0].does)).length, `at ${h.toFixed(1)}`).toBeGreaterThan(0)
})

test('all is told: both ways of each word, for him and for her', () => {
  for (const o of offers) expect(OFFER_WORDS.get(o.id), o.id).toBeDefined()
  for (const s of scenes) expect(SCENE_WORDS.get(s.id)?.parts.length, s.id).toBe(s.roles.length)
  for (const e of events) expect(EVENT_WORDS.get(e.id), e.id).toBeDefined()
  const texts = [...OFFER_WORDS.values()].flatMap((w) => [w.now, w.did, ...(w.asides ?? [])]).concat([...SCENE_WORDS.values()].flatMap((w) => [w.now, ...w.parts, ...(w.asides ?? [])]))
  for (const t of texts)
    for (const she of [true, false]) {
      const told = said(t, she, ['דליה', 'אורי'], 'בחוץ')
      expect(told, t).not.toMatch(/[{}[\]|@#&]| {2}/)
      // (a letter that ends words stands in the middle of none, and a word does not end in one that has another at its end)
      expect(told, t).not.toMatch(/[ךםןףץ][א-ת]|[כמנפצ](?![א-ת'׳"])/)
    }
  expect(said('{מכר|מכרה} לחם [ל] @', true, ['דליה', 'אורי', 'טלי'], 'בחוץ')).toBe('מכרה לחם לדליה, לאורי ולטלי בחוץ')
  expect([hourSaid(4 * HOUR), hourSaid(20.4 * HOUR), hourSaid(23.9 * HOUR)]).toEqual(['ארבע', 'שמונה וחצי', 'חצות'])
})

const reads = (l: readonly string[], who: string) => {
  expect(l.length, who).toBeGreaterThanOrEqual(5)
  expect(l.length, who).toBeLessThanOrEqual(12)
  expect(new Set(l).size, who).toBe(l.length)
  for (const t of l) expect(t, who).toMatch(/^["א-ת][^{}[\]|@#&]*[.!?"]$/)
}
test('the sample day, told', () => {
  const day = Object.fromEntries(people.map((p) => [p.id, tell(sample, DAY_ONE, p.id, 0)]))
  for (const p of people) reads(day[p.id], p.id)
  expect(day.baker.join(' ')).toContain('דליה')
  expect(day.teacher.join(' ')).toContain('פטפטה עם משה')
  expect(day.child[0]).toContain('טלי קמה')
  expect(tell(sample, STOPPED.state, 'beekeeper', 0).join(' ')).toContain('עצר באמצע הדרך לדבר איתך.')
  expect(line(DAY_ONE.lists.baker[3], people[0])).toMatch(/^משה האופה מוכר לחם בדוכן\. .+/)
  // a wish: passed over, it hurt nobody; given, it is told
  const with_ = (...more: State['notes']): State => ({ ...DAY_ONE, notes: [...DAY_ONE.notes, ...more] })
  const wish = { t: 9 * HOUR, who: 'baker', did: 'no-flour', why: 'לאופה נגמר הקמח' }
  expect(tell(sample, with_(wish), 'baker', 0).join(' ')).toMatch(/נגמר לו הקמח.*\. אז אפה/)
  expect(tell(sample, with_(wish, { t: 10 * HOUR, who: 'baker', did: 'give', why: 'תודה' }), 'baker', 0).join(' ')).toContain('הבאת קמח')
  if (process.env.TELL) writeFileSync(process.env.TELL, people.map((p) => `${p.name}\n${day[p.id].join('\n')}\n`).join('\n'))
})

test('days that are written of these rows: every need answered, never an empty square, and told as days', () => {
  const missed: string[] = []
  for (let d = 0; d < 3; d++) {
    // (each day when it is over: what was over a day before that is let go)
    const s = write(world, begin(world), (d + 1) * DAY)
    for (const p of people) {
      const l = s.lists[p.id]
      const of = l.filter((m) => m.to > d * DAY && m.from < (d + 1) * DAY)
      const needs = new Set(of.map((m) => byId(offers, m.offer)?.need ?? byId(scenes, m.scene)?.need))
      // (a meal and the night always; one of the others is passed over now and then: over 640 days, 6 before anything came by a clock, 17 with it)
      for (const need of NEEDS) if (!needs.has(need)) missed.push(`${p.id}, day ${d}: ${need}`)
      reads(tell(world, s, p.id, d), `${p.id}, day ${d}`)
      // (an ending in the wrong gender is the first thing one hears)
      const night = l.find((m) => byId(offers, m.offer)?.need === 'sleep')!
      expect(line(night, p)).toMatch(p.she ? /ישנה/ : /ישן(?!ה)/)
      // what is told to have been said is what the page shows them say
      for (const m of of.filter((q) => q.scene)) {
        const scene = byId(scenes, m.scene)!
        const t = Math.max(arrives(m), m.since!) + 2
        const heads = [p.id, ...m.with!].map((id) => sayAt(world.n, id, m.with!.includes(id) ? { ...m, with: [p.id] } : m, scene, t, 1))
        if (t < m.to) expect(heads).toContain(heard(world.n, scene, m))
      }
    }
    for (let h = 7; h < 20; h++) {
      const seen = [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => people.some((p) => !hiddenAt(s.lists[p.id], (d * 24 + h + k) * HOUR)))
      expect(seen, `day ${d}, from ${h}`).toBe(true)
    }
  }
  expect(missed.filter((q) => /food|sleep/.test(q))).toEqual([])
  expect(missed.length, missed.join()).toBeLessThanOrEqual(1)
})

/** The sample's place with room for more than two: a wide square, a table for three, a stall with a second place to stand. */
const wide = (n: number): World => {
  const at = (id: string) => byId(world.sites, id)!
  /** One spot by itself, for so many. */
  const room = (id: string, sort: Sort, foot: [number, number], many: number, thing = id): Site => ({ id, sort, thing, foot, at: foot, yaw: 0, many })
  const more = [0, 1, 2].map((k): Site => ({ ...at('seat:0'), id: `table:${k}`, sort: 'table', thing: 'table', foot: [-1 + k * 0.7, -4.3], at: [-1 + k * 0.7, -4.8] }))
  // (and a table with a cake on it, three of them side by side before it)
  for (const k of [0, 1, 2]) more.push(room(`beside:${k}`, 'beside', [-1.6 + k * 0.62, 6.5], 1, 'cake'))
  more.push(room('counter:1', 'counter', [6, 3.9], 1, at('counter').thing), room('square:1', 'square', [3, -4], 5))
  for (const [k, sort] of (['crates', 'wall', 'flowers', 'tree', 'step', 'lamp'] as const).entries()) more.push(room(sort, sort, [8 - k * 2.2, 9], 2, sort === 'step' ? 'house:a' : sort))
  // (a sofa for two before a television)
  for (const k of [0, 1]) more.push({ ...at('seat:0'), id: `tv:${k}`, sort: 'tv', thing: 'sofa', foot: [-1 + k * 0.7, -5.5], at: [-1 + k * 0.7, -6] })
  return { ...world, n, sites: [...world.sites, ...more] }
}
/** How many are in the scene when it comes in a day of one place, where it is the only one there is, and dear to all. */
const happens = (scene: Scene, n: number): number[] => {
  // (where such a thing is done: the whole of it is a party, or a bar, and nobody has a supper to go home for)
  const all = wide(n)
  const more = all.people.filter((p) => !p.kid).map((p) => ({ ...p, id: `${p.id}2` }))
  const any: World = scene.in ? { ...all, people: [...all.people, ...more], areas: [{ id: 'here', tags: scene.in, at: [0, 0], r: 60 }] } : all
  const lives = scene.in ? any.rows.lives.map((l) => ({ ...l, loose: 0, blocks: [{ from: 25, to: 32, does: 'sleep' as const }, { from: 8, to: 9, does: 'food' as const }, { from: 9, to: 25, does: 'free' as const }] })) : any.rows.lives // prettier-ignore
  // (all of an age for it and lovers of it, where it is for such alone; and a couple's by two and two who are one)
  const of = [...(scene.only ?? []), ...(scene.tags?.includes('tipsy') ? ['tipsy'] : [])]
  const old = any.people.filter((p) => !p.kid).map((p) => p.id)
  const dear = (id: string) => (scene.couple ? { couple: old[old.indexOf(id) ^ 1] } : {})
  const people = of.length || scene.from ? any.people.map((p) => (p.kid ? p : { ...p, ...dear(p.id), age: 40, tags: Object.fromEntries(of.map((q) => [q, 1])) })) : any.people
  const w: World = { ...any, people, rows: { ...any.rows, lives, scenes: [{ ...scene, odds: 9 }], events: [] } }
  const s = write(w, begin(w), DAY)
  expect(faults(w, s), scene.id).toEqual([])
  return [...new Set(Object.values(s.lists).flatMap((l) => l.flatMap((m) => (m.scene ? [m.with!.length + 1] : []))))]
}
test('each scene happens where there is room for it, all its roles in it, and without a fault', () => {
  expect(scenes.filter((s) => s.roles.length === 3).length).toBeGreaterThanOrEqual(4)
  // (the bench needs a place that has one: loose.test.ts)
  for (const scene of scenes.filter((q) => !q.haul)) {
    let got = happens(scene, 3)
    // (all five of a place are free at once on two days of three: such a scene has a few more to come in)
    for (let n = 4; (scene.roles.length > 4 || scene.in) && !got.length && n < 9; n++) got = happens(scene, n)
    expect(got, scene.id).toEqual([scene.roles.length])
  }
})

test('one is told from another by the acts alone, without the rows of their work', () => {
  type Day = { n: number; who: string; of: string[] }
  const days: Day[] = []
  for (let n = 1; n <= 8; n++) {
    const w = wide(n)
    const s = write(w, begin(w), DAY)
    for (const p of people)
      days.push({ n, who: p.id, of: s.lists[p.id].flatMap((m) => (m.act && m.offer && !byId(offers, m.offer)!.life && !['sleep', 'food'].includes(byId(offers, m.offer)!.need) ? [m.act] : [])) })
  }
  /** Whose day it is most like, by how often each does each thing in the other places. */
  const guess = (day: Day) => {
    const like = people.map((p) => {
      const all = days.filter((q) => q.who === p.id && q.n !== day.n).flatMap((q) => q.of)
      return { id: p.id, k: day.of.reduce((a, act) => a + Math.log((all.filter((q) => q === act).length + 0.3) / (all.length + 30)), 0) }
    })
    return like.reduce((a, b) => (b.k > a.k ? b : a)).id
  }
  const right = days.filter((q) => guess(q) === q.who).length / days.length
  // (by luck: a fifth)
  expect(right).toBeGreaterThan(0.6)
})
