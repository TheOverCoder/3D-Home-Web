import { expect, test } from 'vitest'
import { areaOf, belongs, isOpen, isOut, type Area } from '../../../src/life/areas'
import { arrives } from '../../../src/life/read'
import { DAY, HOUR, byId, type Move, type Offer, type Person, type Scene, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, write } from '../../../src/life/write'
import { townOf } from './people.hunt'

// Going out: a house that holds a party, a house that is a bar. Whoever comes behaves as one does there, stays a while and
// goes home; nobody young goes into a bar. (Which act belongs to which place is the rows' to say; the rule is src/life/areas.ts.)

// (a list keeps the last two days and a half)
const DAYS = 3
/** Places with a party in one of their houses, and with a bar. */
const PARTIES: [string, number][] = [['town', 1], ['town', 13], ['island', 7]] // prettier-ignore
const BARS: [string, number][] = [['town', 36], ['alps', 6], ['today', 6]] // prettier-ignore
type Stay = { p: Person; l: Move[]; from: number; to: number }
type Out = { w: World; a: Area; stays: Stay[]; lists: Readonly<Record<string, readonly Move[]>>; was: string }
const kept = new Map<string, Out>()
/** So many days lived there, and every evening of everybody in it: from their coming until they are at another place. */
function lived([style, n]: [string, number]): Out {
  const was = `${style} ${n}`
  if (kept.has(was)) return kept.get(was)!
  const w = townOf(n, style, 10, true)
  if (typeof w === 'string') throw new Error(w)
  const a = w.areas!.find(isOut)
  if (!a) throw new Error(`no such house in ${was}`)
  const s = write(w, begin(w), DAYS * DAY)
  expect(faults(w, s), was).toEqual([])
  const stays: Stay[] = []
  for (const p of w.people) {
    let now: Stay | null = null
    for (const m of s.lists[p.id]) {
      const site = byId(w.sites, m.site)
      const at = areaOf(w, site) === a && site!.sort !== 'toilet' && site!.sort !== 'wait' && arrives(m) < m.to
      if (at && !now) stays.push((now = { p, l: [], from: arrives(m), to: m.to }))
      if (at) now!.l.push(m)
      if (at) now!.to = m.to
      // (a yawn on the spot, and the way to the toilet and back, are of the evening)
      else if (site && site.sort !== 'toilet' && site.sort !== 'wait') now = null
    }
  }
  const out = { w, a, stays, lists: s.lists, was }
  kept.set(was, out)
  return out
}
const rowOf = (w: World, m: Move): Offer | Scene | undefined => byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene)

test('nobody under eighteen is ever in a bar, and children are at a party', () => {
  let [young, kids] = [0, 0]
  for (const at of BARS) {
    const { w, a, lists, was } = lived(at)
    for (const p of w.people.filter((q) => q.age! < 18)) {
      young++
      // (who lives over the bar has the toilet of their own home there)
      for (const m of lists[p.id])
        if (areaOf(w, byId(w.sites, m.site)) === a) expect([p.home, byId(w.sites, m.site)!.sort], `${was} ${p.id}, ${p.age}`).toEqual([a.of, expect.stringMatching(/toilet|wait/)])
    }
  }
  for (const at of PARTIES) kids += lived(at).stays.filter((q) => q.p.age! < 18).length
  expect([young > 2, kids > 2], `${young} young, ${kids} at parties`).toEqual([true, true])
}, 300_000)

test('there one does what is done there, and small things; and what is for such a place alone is done nowhere else', () => {
  let its = 0
  for (const at of [...PARTIES, ...BARS]) {
    const { w, a, stays, lists, was } = lived(at)
    for (const m of stays.flatMap((q) => q.l)) {
      const row = rowOf(w, m)
      if (!row) continue
      const own = !!row.in?.some((id) => a.tags.includes(id))
      if (own) its++
      expect(own || row.tags!.every((id) => ['all', 'friends', 'feel', 'love'].includes(id)), `${was}: ${row.id}`).toBe(true)
      expect(isOpen(a, m.from) || isOpen(a, m.from - 0.8 * HOUR), `${was}: ${row.id} at ${(m.from % DAY) / HOUR}`).toBe(true)
    }
    for (const m of Object.values(lists).flat()) if (rowOf(w, m)?.in?.every((id) => id === 'party' || id === 'bar')) expect(areaOf(w, byId(w.sites, m.site)), `${was}: ${m.offer ?? m.scene}`).toBe(a)
  }
  expect(its).toBeGreaterThan(50)
}, 300_000)

test('they come, stay for several things, and go home; a child before the grown', () => {
  const all = [...PARTIES, ...BARS].flatMap((at) => lived(at).stays.map((q) => ({ ...q, v: lived(at) }))).filter((q) => q.to < DAYS * DAY - 1)
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
  const [grown, kids] = [all.filter((q) => q.p.age! >= 18), all.filter((q) => q.p.age! < 18)]
  const hours = (l: typeof all) => mean(l.map((q) => (q.to - q.from) / HOUR))
  const said = `${all.length} evenings, ${mean(grown.map((q) => q.l.length)).toFixed(1)} things in ${hours(grown).toFixed(2)} h; a child ${hours(kids).toFixed(2)} h`
  if (process.env.WIDE) console.log(said)
  expect(mean(grown.map((q) => q.l.length)), said).toBeGreaterThan(3)
  expect([hours(grown) > 1, hours(kids) < hours(grown)], said).toEqual([true, true])
  for (const q of all) expect((q.to - q.from) / HOUR, `${q.v.was} ${q.p.id} at ${q.from}`).toBeLessThan(5)
  // (one evening of it a day: whoever went home does not come back)
  const days = all.map((q) => `${q.v.was} ${q.p.id} ${Math.floor((q.from - 6 * HOUR) / DAY)}`)
  expect(days.length - new Set(days).size, said).toBeLessThan(all.length * 0.1)
}, 300_000)

test('in its hours there is somebody, most of the time more than one', () => {
  const full = (at: [string, number]) => {
    const { a, stays } = lived(at)
    const [from, to] = [18, 22.5]
    let [some, two, all] = [0, 0, 0]
    for (let d = 0; d < DAYS; d++)
      for (let h = from; h < to; h += 0.1) {
        const t = (d * 24 + h) * HOUR
        const n = stays.filter((q) => q.from <= t && t < q.to).length
        expect(isOpen(a, t)).toBe(true)
        all++
        if (n) some++
        if (n > 1) two++
      }
    return [some / all, two / all]
  }
  for (const [name, l, least] of [
    ['party', PARTIES, [0.75, 0.55]],
    ['bar', BARS, [0.4, 0.2]],
  ] as const) {
    // prettier-ignore
    const got = l.map(full)
    const said = `${name}: ${got.map((q) => q.map((k) => k.toFixed(2)).join('/')).join(' ')}`
    if (process.env.WIDE) console.log(said)
    for (const k of [0, 1]) expect(got.reduce((a, q) => a + q[k], 0) / got.length, said).toBeGreaterThan(least[k])
  }
}, 300_000)

test('a round piece of ground is a place too, and a place that says no such word changes nothing', () => {
  const w = townOf(3, 'town', 6) as World
  const s = w.sites.find((q) => q.sort === 'square')!
  const p = { ...w.people[0], age: 30 }
  const row = { ...w.rows.offers.find((o) => o.by.includes('square') && !o.in)!, tags: ['sport'] }
  const party = { ...w, areas: [{ id: 'yard', tags: ['party'], at: s.foot, r: 1 }] } as World
  const at = (h: number) => h * HOUR
  expect([belongs(w, p, row, s, at(19)), belongs(party, p, row, s, at(19)), belongs(party, p, { ...row, in: ['party'] }, s, at(19)), belongs(party, p, { ...row, in: ['party'] }, s, at(12))]).toEqual([
    true,
    false,
    true,
    false,
  ])
  expect(belongs(w, p, { ...row, in: ['party', 'bar'] }, s, at(19))).toBe(false)
  const bar = { ...w, areas: [{ id: 'yard', tags: ['bar'], at: s.foot, r: 1 }] } as World
  expect([17, 18].map((age) => belongs(bar, { ...p, age }, { ...row, in: ['bar'] }, s, at(20)))).toEqual([false, true])
  const kitchen = { ...w, areas: [{ id: 'yard', tags: ['kitchen'], at: s.foot, r: 1 }] } as World
  expect([belongs(kitchen, p, row, s, at(12)), belongs(kitchen, p, { ...row, in: ['kitchen'] }, s, at(12)), belongs(kitchen, p, { ...row, in: ['bath'] }, s, at(12))]).toEqual([true, true, false])
  // (the days of a world whose places say nothing are those of one without places)
  const plain = { ...w, areas: [] }
  expect(write(plain, begin(plain), DAY).lists).toEqual(write(w, begin(w), DAY).lists)
}, 120_000)

test('two grown ones are close at home, at a party, or on a bench with nobody by, and never one under eighteen', () => {
  // (the acts of a couple are the pack `together`'s; here is a row as it will write one)
  const hug: Scene = { id: 'couple-hug', from: 18, tags: ['love'], roles: [{ act: 'hug-child', who: 'grown' }, { act: 'hug-child', who: 'grown' }], by: ['square', 'seat', 'step', 'table', 'grass'], apart: 0.5, face: 'each', need: 'talk', gives: 0.5, secs: [6, 10], sign: { picture: 'heart' }, why: 'חיבוק', odds: 1.2 } // prettier-ignore
  const kept: number[] = []
  for (const [style, n] of [...PARTIES, ['town', 4]] as [string, number][]) {
    const plain = townOf(n, style, 10, true) as World
    const w = { ...plain, rows: { ...plain.rows, scenes: [...plain.rows.scenes, hug] } }
    const s = write(w, begin(w), DAYS * DAY)
    expect(faults(w, s)).toEqual([])
    for (const p of w.people)
      for (const m of s.lists[p.id].filter((q) => q.scene === hug.id)) {
        expect(p.age).toBeGreaterThanOrEqual(18)
        const site = byId(w.sites, m.site)!
        kept.push(site.of !== undefined || site.seat !== undefined || site.sort === 'step' ? 1 : 0)
      }
  }
  const share = kept.reduce((a, b) => a + b, 0) / kept.length
  if (process.env.WIDE) console.log(`couples: ${kept.length} times, ${share.toFixed(2)} at such a place`)
  expect(kept.length).toBeGreaterThan(10)
  expect(share).toBeGreaterThan(0.6)
}, 300_000)
