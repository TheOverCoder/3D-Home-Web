import { existsSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import { DAY, HOUR } from '../../../src/life/rows'
import { folk } from '../life/who'
import { begin, livesIn, town, write } from '../page/joins'
import { linkOf, readLink, sliced } from '../page/checks'
import { CHECKS } from './index'
import { places, type Lived } from './lived'
import { cardsIn, text } from './print'
import { Finds, moment, settled, times, whole, type Check, type Kind } from './shape'

const by = { cards: cardsIn() }
const KINDS = { bad: { label: 'רע', weight: 3, says: '' }, odd: { label: 'מוזר', weight: 2, says: '', counts: 'places' } } as const satisfies Record<string, Kind>

test('every check is a folder and a line, and says all that is shown of it', () => {
  const folders = readdirSync(new URL('.', import.meta.url), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? [d.name] : []))
  expect(CHECKS.map((c) => c.id).sort()).toEqual(folders.sort())
  for (const c of CHECKS) {
    expect(existsSync(new URL(`${c.id}/check.ts`, import.meta.url)), c.id).toBe(true)
    expect(c.title && c.says && !/[A-Za-z]{3}/.test(c.title + c.says), c.id).toBe(true)
    for (const k of Object.values(c.kinds)) expect(k.label && k.says, c.id).toBeTruthy()
    // (the usual settings are themselves allowed)
    expect(settled(c, settled(c)), c.id).toEqual(settled(c))
    expect(settled(c, settled(c, {}, true)), c.id).toEqual(settled(c, {}, true))
  }
})

test('settings: only its own, each in its bounds, and a link says them there and back', () => {
  const c = CHECKS[0]
  expect(settled(c, { places: '7', days: 99, from: 'x', who: 'nobody', more: 1 })).toEqual({ ...settled(c), places: 7, days: 14 })
  const v = settled(c, { places: 7, who: 'home' })
  expect(linkOf(c, v)).toBe('#checks/places?places=7&who=home')
  const back = readLink(linkOf(c, v))!
  expect([back.check, settled(c, back.asked!)]).toEqual([c, v])
  expect(linkOf(c, settled(c))).toBe('#checks/places')
  expect([readLink('#life'), readLink('#checks/none')]).toEqual([null, null])
})

test('the same trouble is one line with its count, the weightiest first', () => {
  const f = new Finds(KINDS)
  f.add('odd', 'a', 'first', undefined, 5)
  f.add('bad', 'b', 'one')
  f.add('bad', 'b', 'two', undefined, 1, 'more')
  f.add('bad', 'c', 'x')
  expect(f.list().map((q) => [q.kind, q.what, q.count, q.first, q.note])).toEqual([['bad', 'b', 2, 'one', 'more'], ['bad', 'c', 1, 'x', undefined], ['odd', 'a', 5, 'first', undefined]]) // prettier-ignore
  expect(() => f.add('none', 'a', '')).toThrow()
  expect([times(KINDS.bad, 1), times(KINDS.bad, 2), times(KINDS.odd, 3)]).toEqual(['פעם אחת', '2 פעמים', 'ב־3 מקומות'])
  expect(moment(DAY + 14.5 * HOUR)).toBe('יום 2, 14:30')
})

test('on the page, in slices, it is the report of the terminal; and it can be stopped', async () => {
  const c = CHECKS.find((q) => q.id === 'places')!
  const v = settled(c, { places: 1, days: 1, from: 3 })
  const here = whole(c, v, by)
  let [clock, steps] = [0, 0]
  const page = await sliced(c, v, by, { step: () => steps++, rest: async () => {}, go: () => true, now: () => (clock += 5), ms: 4 })
  expect(page).toEqual(here)
  expect(steps).toBeGreaterThan(0)
  // (what is kept in the browser is text)
  expect(JSON.parse(JSON.stringify(page))).toEqual(here)
  expect(text(c, v, here)).toContain(here.sum)
  const g: Check = { ...c, *run(q, w) { yield { done: 0, says: '' }; yield { done: 0.5, says: '' }; return yield* c.run(q, w) } } // prettier-ignore
  expect(await sliced(g, v, by, { step: () => {}, rest: async () => {}, go: () => false, ms: 0 })).toBeNull()
}, 120_000)

test('a find opens where it was found: the living world writes the same days, a quarter of an hour at a time', () => {
  const v = { places: 1, days: 2, from: 5, who: 'folk', month: '7' }
  let q: Lived | undefined
  for (const s of places(v, by)) q = s.place ?? q
  const done = <T>(g: Generator<unknown, T>): T => {
    for (;;) {
      const r = g.next()
      if (r.done) return r.value
    }
  }
  const w = done(livesIn(q!.n, done(town(q!.n)), 7, true, folk(by.cards, q!.n, 5).people))
  if (typeof w === 'string') throw new Error(w)
  let s = begin(w)
  while (s.until < 2 * DAY + 2 * HOUR) s = write(w, s, s.until + HOUR / 4)
  for (const p of w.people) {
    const l = q!.lists[p.id]
    expect(l.length).toBeGreaterThan(10)
    // (the last one may go on)
    expect(JSON.stringify(l.slice(0, -1))).toBe(JSON.stringify(s.lists[p.id].slice(0, l.length - 1)))
  }
}, 120_000)
