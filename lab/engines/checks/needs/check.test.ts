import { expect, test } from 'vitest'
import { DAY, type Move } from '../../../../src/life/rows'
import { DAY_ONE, WORLD } from '../../life/sample'
import type { RoomIn } from '../../life/rooms'
import type { Lived } from '../lived'
import { Finds } from '../shape'
import { rowOf } from '../where'
import check, { daily, under } from './check'

// Days of one person written by hand, out of the frozen world's own rows and one toilet: each need, and each missing.
const p = WORLD.people[0]
const need = (n: string) => WORLD.rows.offers.find((o) => o.need === n && !o.tags?.includes('toilet'))!.id
const rows = {
  ...WORLD.rows,
  offers: [...WORLD.rows.offers, { ...WORLD.rows.offers[0], id: 'loo', need: 'rest', by: ['toilet' as const], tags: ['toilet'] }, { ...WORLD.rows.offers[0], id: 'tub', need: 'rest', tags: ['wash'] }],
} as unknown as typeof WORLD.rows
type Bit = [offer: string, from: number, to: number]
const usual: Bit[] = [[need('sleep'), 0, 7], [need('food'), 7, 8], ['loo', 8, 8.1], ['tub', 8.1, 8.5], [need('food'), 13, 14]] // prettier-ignore
const lived = (day: Bit[], days = 1): Lived => ({
  n: 3,
  world: { ...WORLD, rows, people: [p] },
  rooms: [{ home: p.home, tags: ['bath'] } as unknown as RoomIn],
  days,
  lists: {
    [p.id]: Array.from({ length: days }, (_, d) =>
      day.map(([offer, a, b], k) => ({ offer, site: `s${k}`, at: [0, 0], from: d * DAY + (a * DAY) / 24, to: d * DAY + (b * DAY) / 24 }) as unknown as Move),
    ).flat(),
  },
  faults: [],
})
const kinds = (q: Lived) => {
  const finds = new Finds(check.kinds)
  under(finds, q, daily(q), (n, t, who) => ({ tab: 'life', n, month: 4, folk: false, t, who }))
  return finds.list().map((f) => [f.kind, f.count])
}
const without = (...ids: string[]) => usual.filter(([id]) => !ids.includes(id))

test('a day with all of it: nothing is said, and it is counted right', () => {
  expect(kinds(lived(usual, 3))).toEqual([])
  expect(daily(lived(usual))[0]).toMatchObject({ food: 2, toilet: 1, wash: 1 })
  expect(daily(lived(usual))[0].sleep).toBeCloseTo(7)
  // (the frozen day of the five neighbours: they eat and sleep, as the file says)
  const q: Lived = { n: 1, world: WORLD, rooms: [], days: 1, lists: DAY_ONE.lists, faults: [] }
  for (const d of daily(q)) expect(d.food, d.p.id).toBe(new Set(DAY_ONE.lists[d.p.id].filter((m) => m.from < DAY && rowOf(WORLD, m)?.need === 'food').map((m) => m.since ?? m.from)).size)
})

test('each that is missing is said, once with its days', () => {
  expect(kinds(lived(without(need('food')), 2))).toEqual([['hungry', 2]])
  expect(kinds(lived([[need('sleep'), 0, 3.9], ...without(need('sleep'))]))).toEqual([['tired', 1]])
  expect(kinds(lived([[need('sleep'), 0, 4.1], ...without(need('sleep'))]))).toEqual([])
  expect(kinds(lived(without('loo')))).toEqual([['held', 1]])
  expect(kinds(lived([...without('loo'), ...Array.from({ length: 9 }, (_, k): Bit => ['loo', 14 + k, 14.1 + k])]))).toEqual([['often', 1]])
  // (not washed: only of three days, and of whoever has where)
  expect(kinds(lived(without('tub'), 2))).toEqual([])
  expect(kinds(lived(without('tub'), 3))).toEqual([['unwashed', 1]])
  expect(kinds({ ...lived(without('tub'), 3), rooms: [] })).toEqual([])
})
