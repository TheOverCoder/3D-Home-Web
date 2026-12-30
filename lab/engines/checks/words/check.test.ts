import { expect, test } from 'vitest'
import { TAGS } from '../../../../src/life/tags'
import { ALL } from '../../life/events'
import type { Tally } from '../places/check'
import { Finds } from '../shape'
import check, { LEAST, nobody, tagged, thin, worded, type Rows } from './check'

const said = (rows: Rows) => {
  const finds = new Finds(check.kinds)
  for (const w of [...tagged(rows), ...worded(rows)]) thin(finds, w)
  return finds.list()
}
const offer = (id: string, more: object = {}) => ({ ...ALL.offers[0], id, why: id, in: undefined, ...more }) as Rows['offers'][number]

test('a tag with one act less than it needs is thin, and with none it is empty', () => {
  const tag = TAGS[0].id
  const with_ = (n: number): Rows => ({ scenes: [], offers: Array.from({ length: n }, (_, k) => offer(`a${k}`, { tags: [tag] })) })
  const of = (n: number) => said(with_(n)).filter((f) => f.what === TAGS[0].label).map((f) => [f.kind, f.note]) // prettier-ignore
  expect(of(LEAST.tag)).toEqual([])
  expect(of(LEAST.tag - 1)).toEqual([['thin', `יש ${LEAST.tag - 1}, צריך ${LEAST.tag}`]])
  expect(of(0).map(([k]) => k)).toEqual(['none'])
}, 60_000)

test('a bar with nothing of its own but what its counter gives is thinner than the whole table’s', () => {
  const n = (rows: Rows) => Object.fromEntries([...worded(rows)].map((w) => [w.what, w]))
  const [all, less] = [n(ALL), n({ scenes: [], offers: ALL.offers.filter((o) => !(o.in as readonly string[] | undefined)?.includes('bar')) })]
  expect(less['#בר'].n).toBeLessThan(all['#בר'].n)
  // (nobody too young is let in)
  expect(all['#בר'].kids).toBe(0)
}, 60_000)

test('what could be done in twenty places and never was; done once, or in nineteen, it is not said', () => {
  const row = offer('never')
  const t = (n: number, did: string[] = []) => {
    const finds = new Finds(check.kinds)
    nobody(finds, { could: new Map([['a', { row, place: '#bar', n }]]), done: new Map(did.map((id) => [id, { row: offer(id) }])) } as unknown as Tally)
    return finds.list().map((f) => [f.kind, f.what, f.count])
  }
  expect(t(20)).toEqual([['nobody', 'never', 20]])
  expect([t(19), t(30, ['never'])]).toEqual([[], []])
})
