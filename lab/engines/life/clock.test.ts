import { expect, test } from 'vitest'
import { faults } from '../../../src/life/rules'
import { DAY, HOUR, byId, type Move, type Offer, type Person, type State, type World } from '../../../src/life/rows'
import { arrives } from '../../../src/life/read'
import { begin, write } from '../../../src/life/write'
import { ALL } from './events'
import { OFFERS } from './offers'
import { SCENES } from './scenes'
import { townOf } from './people.hunt'

// What is not chosen by need: what everybody does now and then (a clock), a habit (the same clock, only for who has it), the
// one rare thing of a day, what only one who is tipsy does, and what follows at once. With rows of these tests' own.

const own = (o: Partial<Offer> & Pick<Offer, 'id' | 'act' | 'by'>): Offer => ({ need: 'rest', gives: 0.05, secs: [4, 8], sign: { picture: 'look' }, why: 'בדיקה', ...o })
const ROWS: readonly Offer[] = [
  own({ id: 'yawns', act: 'belly', by: [], here: true, every: [5, 9] }),
  own({ id: 'errand', act: 'count', by: ['step', 'wall', 'lamp', 'road'], every: [4, 7], leads: { offer: 'sighs', odds: 1 } }),
  own({ id: 'errand-too', act: 'count', by: ['tree', 'road'], every: [4, 7] }),
  own({ id: 'sighs', act: 'sigh', by: [], here: true, odds: 0 }),
  // (two ways of one habit; not beside the young)
  own({ id: 'habit', act: 'behind', by: ['lamp', 'wall', 'tree'], tags: ['smoke'], from: 18, only: ['smoke'], every: [3, 4], clearOf: { under: 18, m: 6 } }),
  own({ id: 'habit-too', act: 'think', by: ['grass', 'square', 'wall'], tags: ['smoke'], from: 18, only: ['smoke'], every: [3, 4], clearOf: { under: 18, m: 6 } }),
  own({ id: 'glass', act: 'drink', by: ['seat', 'table', 'square'], tags: ['tipsy', 'drink'], from: 18, every: [20, 28], secs: [15, 25] }),
  own({ id: 'sway', act: 'heels', by: ['grass', 'square', 'lamp', 'wall'], tags: ['tipsy'], from: 18, every: [1, 2] }),
]
const rares = (n: number) => Array.from({ length: n }, (_, k) => own({ id: `odd${k}`, act: 'handstand', by: ['grass', 'square', 'wall'], tags: ['wild'], odds: 1 }))
const DAYS = 4
/** Towns of random people with these rows beside the first ones (no pack's, so that nothing here hangs on what a pack brings; but for
 *  those that come by a clock, and real habits; none given: all as they are), and the days that are written there. */
const lived = (more: readonly Offer[], as: (p: Person) => Person = (p) => p, days = DAYS): { w: World; s: State }[] =>
  [3, 5, 9].map((n) => {
    const t = townOf(n, 'town', 5)
    if (typeof t === 'string') throw new Error(t)
    const w: World = { ...t, people: t.people.map(as), rows: more.length ? { ...t.rows, offers: [...OFFERS.filter((o) => !o.every && !o.only), ...more], scenes: SCENES } : t.rows }
    // (day by day, as a list lets go of what is long over)
    let s = begin(w)
    const lists = Object.fromEntries(w.people.map((p) => [p.id, [] as Move[]]))
    for (let d = 1; d <= days; d++) {
      s = write(w, s, d * DAY)
      // (a hand may write a child any tag: the judge says so, and here it is what they do that counts)
      expect(
        faults(w, s).filter((f) => !f.what.startsWith('too young to like')),
        `town ${n}`,
      ).toEqual([])
      for (const p of w.people) lists[p.id].push(...s.lists[p.id].filter((m) => m.from >= (d - 1) * DAY && m.from < d * DAY))
    }
    return { w, s: { ...s, lists } }
  })
const each = (l: { w: World; s: State }[]) => l.flatMap(({ w, s }) => w.people.map((p) => ({ w, p, l: s.lists[p.id] })))
const did = (l: readonly Move[], ...ids: string[]) => l.filter((m) => m.offer && ids.includes(m.offer) && arrives(m) < m.to)

test('by the clock: everybody, as often as it says, two rows of one act together, what follows it at once, and no meal is missed', () => {
  const all = each(lived(ROWS))
  // (two and nearly three times a day in the mean of them all; one alone may have a day with no room for it)
  for (const [ids, mean] of [[['yawns'], 1.7], [['errand', 'errand-too'], 2.4]] as const) expect(all.reduce((n, { l }) => n + did(l, ...ids).length, 0) / all.length / DAYS, ids[0]).toBeGreaterThan(mean) // prettier-ignore
  for (const { w, p, l } of all) {
    for (const [ids, from, least] of [
      [['yawns'], 5, 1],
      [['errand', 'errand-too'], 4, 1.5],
    ] as const) {
      const of = did(l, ...ids)
      expect(of.length / DAYS, `${p.id} ${ids[0]}`).toBeGreaterThanOrEqual(least)
      expect(of.length / DAYS, `${p.id} ${ids[0]}`).toBeLessThanOrEqual(24 / from)
      for (const [k, m] of of.entries()) if (k) expect(m.from - of[k - 1].to, `${p.id} ${ids[0]}`).toBeGreaterThanOrEqual(from * HOUR - 1)
    }
    // (what is on the spot is where they were, and never one after another)
    for (const [k, m] of l.entries()) if (m.offer === 'yawns') expect([m.way, m.at, l[k - 1].offer === 'sighs']).toEqual([undefined, l[k - 1].at, false])
    for (const [k, m] of l.entries()) if (m.offer === 'errand' && byId(w.sites, m.site)!.sort !== 'road' && l[k + 1]) expect(l[k + 1].offer, `${p.id} at ${m.from}`).toBe('sighs')
    for (let d = 1; d < DAYS; d++) {
      const ate = l.filter((m) => m.from >= d * DAY && m.from < (d + 1) * DAY && (byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene))?.need === 'food')
      expect(ate.length, `${p.id}, day ${d}`).toBeGreaterThanOrEqual(3)
    }
  }
}, 60_000)

test('a habit: only who has it, 18 and over whatever a hand set, both its ways on one clock, and not beside the young', () => {
  const all = each(lived(ROWS, (p) => ({ ...p, tags: { ...p.tags, smoke: p.name.length % 2 ? 1 : 0 } }))) // prettier-ignore
  const has = all.filter(({ p }) => p.tags!.smoke && p.age! >= 18)
  expect(has.length).toBeGreaterThan(2)
  for (const { p, l } of all) {
    const of = did(l, 'habit', 'habit-too')
    if (!has.some((q) => q.p === p)) expect(of).toEqual([])
    else expect(of.length / DAYS, p.id).toBeGreaterThan(1.5)
    for (const [k, m] of of.entries()) if (k) expect(m.from - of[k - 1].to).toBeGreaterThanOrEqual(3 * HOUR - 1)
  }
}, 60_000)

test('a rare thing: seldom for anyone, often for the playful, and as often of fifty rows as of two', () => {
  const days = (many: number, wild: number) => {
    const all = each(lived(rares(many), (p) => ({ ...p, tags: { ...p.tags, tipsy: 0, wild } }), 10)) // prettier-ignore
    const on = all.map(({ l }) => l.filter((m) => m.offer?.startsWith('odd')).map((m) => [Math.floor(m.from / DAY), (m.from % DAY) / HOUR]))
    for (const l of on) for (const [k, [day, h]] of l.entries()) expect([k > 0 && l[k - 1][0] === day, h >= 8]).toEqual([false, true])
    return on.flat().length / all.length / 10
  }
  const [two, fifty] = [days(2, 1), days(50, 1)]
  for (const k of [two, fifty]) expect(Math.abs(k - 0.35), `${k}`).toBeLessThan(0.12)
  expect(Math.abs(two - fifty)).toBeLessThan(0.05)
  expect(days(2, 0)).toBeLessThan(0.08)
}, 120_000)

test('tipsy passes: who had a drink sways for a while, who likes one in the evening, nobody else, and nobody young', () => {
  // (the judge holds each of them to it; here: that it does happen, and to whom)
  const sways = (tipsy: number, rows = ROWS) => each(lived(rows, (p) => ({ ...p, tags: { ...p.tags, tipsy } }))).map(({ p, l }) => ({ p, n: did(l, 'sway').length })) // prettier-ignore
  const dry = ROWS.filter((o) => o.id !== 'glass')
  expect(sways(0, dry).filter((q) => q.n)).toEqual([])
  const [some, likes] = [sways(0), sways(1, dry)]
  for (const l of [some, likes]) {
    expect(l.filter((q) => q.n).length).toBeGreaterThan(2)
    expect(l.filter((q) => q.n && q.p.age! < 18)).toEqual([])
  }
}, 120_000)

test('one call or many, and through text: the same days', () => {
  const [{ w }] = lived([...ROWS, ...rares(3)], (p) => ({ ...p, tags: { ...p.tags, wild: 1, smoke: 1, tipsy: 1 } }), 1) // prettier-ignore
  // (longer than a list keeps)
  const at = 5 * DAY
  const one = write(w, begin(w), at)
  let many = begin(w)
  for (let t = 0; t <= at; t += 0.37 * HOUR) many = JSON.parse(JSON.stringify(write(w, many, Math.min(t, at))))
  many = write(w, many, at)
  for (const p of w.people) {
    const from = Math.max(one.lists[p.id][0].from, many.lists[p.id][0].from)
    const l = (s: State) => s.lists[p.id].filter((m) => m.from > from && m.to < at)
    expect(l(many), p.id).toEqual(l(one))
  }
}, 60_000)

test('the small things everybody does: each now and then, a handful a day and never the whole of it, and never told', () => {
  const small = new Set(ALL.offers.filter((o) => o.here).map((o) => o.id))
  const seen = new Set<string>()
  for (const { p, l } of each(lived([]))) {
    const of = l.filter((m) => m.offer && small.has(m.offer))
    for (const m of of) seen.add(m.offer!)
    if (process.env.WIDE) console.log(p.id, p.age, (of.length / DAYS).toFixed(1), (of.reduce((n, m) => n + m.to - m.from, 0) / DAYS).toFixed(0), 's a day of', (l.length / DAYS).toFixed(1), 'moves')
    expect(of.length / DAYS, p.id).toBeGreaterThan(2)
    expect(of.reduce((n, m) => n + m.to - m.from, 0) / DAYS, p.id).toBeLessThan(0.08 * DAY)
  }
  // (those of the summer and of the winter are not in one month, and a place that says none has both)
  expect([...small].filter((id) => !seen.has(id))).toEqual([])
}, 60_000)
