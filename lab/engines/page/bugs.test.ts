import { expect, test } from 'vitest'
import { usual, settled, type Check, type Find } from '../checks/shape'
import { beside, bugsOf, isBad, isNot, openIn, textOf, verdict, type Last, type Not } from './bugs'

// What stays of the runs, on a check of two kinds that never runs.
const c: Check = {
  id: 'toy',
  title: 'בדיקה',
  says: '',
  kinds: { bad: { label: 'רע', weight: 3, says: '' }, odd: { label: 'מוזר', weight: 2, says: '' }, fyi: { label: 'לידיעה', weight: 1, says: '' } },
  settings: [{ id: 'n', label: '', kind: 'number', min: 1, max: 99, usual: 4 }],
  *run() { yield { done: 1, says: '' }; return { sum: '', tables: [], finds: [] } }, // prettier-ignore
}
const f = (kind: string, what: string, count = 1): Find => ({ kind, what, count, first: 'מקום 1', raw: 'raw words' })
const last = (at: number, finds: Find[], n = 4): Last => ({ at, values: { n }, report: { sum: '', tables: [], finds }, build: `b${at}` })

test('a run beside the same one before: new, gone and the same, by their words and not their counts', () => {
  const one = beside(c, [], last(1, [f('bad', 'a'), f('odd', 'b')]))
  expect(one.last.since).toBeUndefined()
  const two = beside(c, one.past, last(2, [f('bad', 'a', 9), f('odd', 'c')]))
  expect(two.last.since).toEqual({ at: 1, build: 'b1', fresh: ['odd: c'], gone: [{ kind: 'odd', what: 'b' }], same: 1 })
  // (of other settings there is nothing to hold it to; and the first ones are still remembered after it)
  const other = beside(c, two.past, last(3, [f('bad', 'a')], 50))
  expect(other.last.since).toBeUndefined()
  expect(beside(c, other.past, last(4, [])).last.since).toMatchObject({ at: 2, fresh: [], same: 0 })
  let { past } = other
  for (let n = 5; n < 30; n++) past = beside(c, past, last(n, [], n)).past
  expect(past.length).toBe(6)
})

test('no bug: it leaves the list and the verdict, whatever its count, and only of its own check', () => {
  const l = last(1, [f('fyi', 'x'), f('odd', 'b'), f('bad', 'a', 3)])
  const nots: Not[] = [{ check: 'toy', kind: 'bad', what: 'a', why: 'כך צריך' }]
  expect(bugsOf(() => l, [], [c]).map((b) => [b.find.what, b.weight])).toEqual([['a', 3], ['b', 2], ['x', 1]]) // prettier-ignore
  expect(bugsOf(() => l, nots, [c]).map((b) => b.find.what)).toEqual(['b', 'x'])
  expect(isNot(nots, { id: 'other' }, f('bad', 'a'))).toBe(false)
  expect(verdict(c, l.report.finds)).toBe('טעות אחת, דבר מוזר אחד')
  expect(verdict(c, openIn(nots, c, l.report))).toBe('דבר מוזר אחד')
  expect([verdict(c, [f('fyi', 'x')]), isBad(c, [f('fyi', 'x')])]).toEqual(['הכול תקין', false])
})

test('the text to hand on says how each is seen again', () => {
  const l = last(1, [f('bad', 'a', 3)], 7)
  expect(usual(c, l.values)).toBe(false)
  const t = textOf(
    bugsOf(() => l, [], [c]),
    () => l,
  )
  for (const part of ['run.mjs toy --n 7', '#checks/toy?n=7', 'b1', 'רע: a', '3 פעמים', 'מקום 1', 'raw words']) expect(t).toContain(part)
  expect(
    textOf(
      bugsOf(() => ({ ...l, values: settled(c) }), [], [c]),
      () => ({ ...l, values: settled(c) }),
    ),
  ).not.toContain('--n')
})
