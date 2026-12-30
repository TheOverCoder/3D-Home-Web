import { expect, test } from 'vitest'
import { faults } from '../../../../src/life/rules'
import type { Move, State } from '../../../../src/life/rows'
import { DAY_ONE, WORLD } from '../../life/sample'
import type { Lived } from '../lived'
import { Finds } from '../shape'
import check, { told } from './check'

// The frozen day as the judge sees it: whole, and broken.
const found = (s: State) => {
  const q: Lived = { n: 7, world: WORLD, rooms: [], days: 1, lists: s.lists, faults: faults(WORLD, s) }
  const finds = new Finds(check.kinds)
  told(finds, q, (n, t, who) => ({ tab: 'life', n, month: 4, folk: false, t, who }))
  return finds.list()
}
const broken = (is: (m: Move, k: number) => Partial<Move> | undefined): State => ({
  ...DAY_ONE,
  lists: Object.fromEntries(Object.entries(DAY_ONE.lists).map(([id, l]) => [id, l.map((m, k) => ({ ...m, ...is(m, k) }))])),
})

test('a whole day has no fault', () => expect(found(DAY_ONE)).toEqual([]))

test('an act that is not there, or is done with another movement: in words, with the moment and the person', () => {
  const [one] = found(broken((m) => (m.offer === 'read' ? { act: 'dig' } : undefined))).filter((f) => f.kind === 'act')
  const reads = Object.entries(DAY_ONE.lists).flatMap(([who, l]) => l.filter((m) => m.offer === 'read').map((m) => ({ who, m })))
  expect([one.what, one.count]).toEqual(['קורא על הספסל', reads.length])
  expect(reads.some((r) => r.who === (one.show as { who: string }).who)).toBe(true)
  // (the judge's own words are kept for whoever mends it)
  expect(one.raw).toBeTruthy()
})

test('a rule that has no name here yet is shown all the same', () => {
  const finds = new Finds(check.kinds)
  told(finds, { n: 1, world: WORLD, rooms: [], days: 1, lists: DAY_ONE.lists, faults: [{ rule: 'new-one' as never, who: WORLD.people[0].id, t: 10, what: 'x' }] }, (n, t) => ({
    tab: 'life',
    n,
    month: 4,
    folk: false,
    t,
  }))
  expect(finds.list()[0]).toMatchObject({ kind: 'other', count: 1, raw: 'x' })
  expect(finds.list()[0].what).toContain('new-one')
})
