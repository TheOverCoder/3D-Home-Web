import { writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ACTS } from '../motion/acts'
import { sayAt } from '../page/signs'
import { TOOL_NAMES } from '../tools/engine'
import { ALL, EVENT_WORDS } from './events'
import { PEOPLE } from './lives'
import { OFFER_WORDS } from './offers'
import { arrives, hiddenAt } from './read'
import { DAY, HOUR, INSIDE, NEEDS, PICTURES, SORTS, byId, type Offer, type Person, type Sign, type Sort, type State, type World } from './rows'
import { DAY_ONE, STOPPED, WORLD } from './sample'
import { SCENE_WORDS } from './scenes'
import { heard, hourSaid, line, said, tell } from './tell'
import { begin, write } from './write'

// The rows are whole: what they name exists, everyone has enough to do, and what they did reads as a day.

const { offers, scenes, lives, traits, events } = ALL
const SEATS: readonly Sort[] = ['seat', 'table', 'rock']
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
  const known = new Set<string>([...NEEDS, ...offers.map((o) => o.id)])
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
  for (const s of SORTS) expect(offers.filter((o) => o.by.includes(s)).length, s).toBeGreaterThan(0)
  for (const p of PEOPLE) {
    const own = offers.filter((o) => may(o, p))
    // (sleep is the night's alone: by day nobody is tired enough for a second row of it to be picked)
    for (const need of NEEDS) expect(own.filter((o) => o.need === need).length, `${p.id}: ${need}`).toBeGreaterThanOrEqual(need === 'sleep' ? 1 : 3)
    expect(own.filter((o) => o.life).length, p.id).toBeGreaterThanOrEqual(3)
    // (one knows them by it: they can do what each trait is known by)
    for (const t of p.traits) expect(own.map((o) => o.id)).toContain(byId(traits, t)!.offer)
  }
  expect(traits.length).toBe(12)
  // (a child's hands: no axe, saw, hammer or ladder)
  for (const o of offers.filter((q) => q.who !== 'grown' && !q.life)) expect(['axe', 'saw', 'hammer', 'shears', 'pan'], o.id).not.toContain(o.sign.hand)
  for (const s of scenes) expect(s.lines!.length, s.id).toBeGreaterThanOrEqual(3)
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
  for (const t of texts) for (const she of [true, false]) expect(said(t, she, ['דליה', 'אורי'], 'בחוץ'), t).not.toMatch(/[{}[\]|@#&]| {2}/)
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
  expect(tell(sample, STOPPED.state, 'beekeeper', 0)).toContain('באמצע הדרך עצר לדבר איתך.')
  expect(line(DAY_ONE.lists.baker[3], people[0])).toMatch(/^משה האופה מוכר לחם בדוכן\. .+/)
  // a wish: passed over, it hurt nobody; given, it is told
  const with_ = (...more: State['notes']): State => ({ ...DAY_ONE, notes: [...DAY_ONE.notes, ...more] })
  const wish = { t: 9 * HOUR, who: 'baker', did: 'no-flour', why: 'לאופה נגמר הקמח' }
  expect(tell(sample, with_(wish), 'baker', 0).join(' ')).toContain('נגמר לו הקמח. אז אפה')
  expect(tell(sample, with_(wish, { t: 10 * HOUR, who: 'baker', did: 'give', why: 'תודה' }), 'baker', 0).join(' ')).toContain('הבאת קמח')
  if (process.env.TELL) writeFileSync(process.env.TELL, people.map((p) => `${p.name}\n${day[p.id].join('\n')}\n`).join('\n'))
})

test('days that are written of these rows: every need answered, never an empty square, and told as days', () => {
  const s = write(world, begin(world), 3 * DAY)
  for (const p of people) {
    const l = s.lists[p.id]
    for (let d = 0; d < 3; d++) {
      const of = l.filter((m) => m.to > d * DAY && m.from < (d + 1) * DAY)
      const needs = new Set(of.map((m) => byId(offers, m.offer)?.need ?? byId(scenes, m.scene)?.need))
      for (const need of NEEDS) expect(needs.has(need), `${p.id}, day ${d}: ${need}`).toBe(true)
      reads(tell(world, s, p.id, d), `${p.id}, day ${d}`)
    }
    // (an ending in the wrong gender is the first thing one hears)
    expect(
      line(
        l.find((m) => byId(offers, m.offer)?.need === 'sleep')!,
        p,
      ),
    ).toMatch(p.she ? /ישנה/ : /ישן(?!ה)/)
    // what is told to have been said is what the page shows them say
    for (const m of l.filter((q) => q.scene)) {
      const scene = byId(scenes, m.scene)!
      const t = Math.max(arrives(m), m.since!) + 2
      const heads = [p.id, ...m.with!].map((id) => sayAt(world.n, id, m.with!.includes(id) ? { ...m, with: [p.id] } : m, scene, t, 1))
      if (t < m.to) expect(heads).toContain(heard(world.n, scene, m))
    }
  }
  for (let d = 0; d < 3; d++)
    for (let h = 7; h < 20; h++) {
      const seen = [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => people.some((p) => !hiddenAt(s.lists[p.id], (d * 24 + h + k) * HOUR)))
      expect(seen, `day ${d}, from ${h}`).toBe(true)
    }
})
