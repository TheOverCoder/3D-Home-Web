import { beforeAll, expect, test } from 'vitest'
import { act, type Act } from '../../motion/act'
import { ACTS } from '../../motion/acts'
import { clips } from '../../motion/watch.check'
import { Finds } from '../shape'
import check, { drawn, played } from './check'

beforeAll(() => clips())
const found = (a: Act, look?: Parameters<typeof played>[4]) => {
  const finds = new Finds(check.kinds)
  played(finds, new Map(), a, 'strong', look)
  return finds.list()
}
const bad = (o: object) => act('bad', 'x', 'stand', 3, o)

test('an act that is well is silent; one broken on purpose is said by what is wrong with it', () => {
  expect(found(ACTS.get('drink')!)).toEqual([])
  expect(found(bad({ steps: true, play: (p: { FLy: number }) => void (p.FLy = -0.05) })).map((f) => f.kind)).toContain('under')
  expect(found(bad({ base: { R: ['chest', 0.3, 0.4, 1.6] } })).map((f) => f.kind)).toContain('reach')
  const [jump] = found(bad({ play: (p: { by: number }, c: { u: number }) => void (p.by += 2 * Math.sin(c.u * 126)) }))
  expect([jump.kind, jump.show]).toEqual(['jump', { tab: 'doing', act: 'bad' }])
}, 60_000)

test('one line for an act however many bodies and ways, with the worst of it', () => {
  let n = 0
  const [one, ...more] = found(bad({ upper: { arms: 'R', back: 0.6 } }), () => ({ faults: [`bad, strong: the cup floats ${(4 + n++).toFixed(1)} cm from the palm, at 0.1`], worst: {} }))
  expect(more).toEqual([])
  expect([one.kind, one.count > 1, one.note]).toEqual(['floats', true, `עד ${(3 + one.count).toFixed(1)} ס״מ`])
  // (a thing it cannot say in Hebrew is not lost, nor an act that falls)
  expect(found(bad({}), () => ({ faults: ['bad, strong: something new'], worst: {} }))[0].kind).toBe('other')
  expect(found(bad({}), () => { throw new Error('no') })[0].kind).toBe('broken') // prettier-ignore
})

test('the same number draws the same acts, and one more in the table moves none of them', () => {
  const ids = (l: Act[]) => l.map((a) => a.id)
  expect(ids(drawn(10, 3))).toEqual(ids(drawn(10, 3)))
  expect(ids(drawn(10, 4))).not.toEqual(ids(drawn(10, 3)))
  expect(drawn(1e4, 1).length).toBe(ACTS.size)
  const more = ids(drawn(ACTS.size, 3, [...ACTS.values(), bad({})])).filter((id) => id !== 'bad')
  expect(more.slice(0, 200)).toEqual(ids(drawn(ACTS.size, 3)).slice(0, 200))
})
