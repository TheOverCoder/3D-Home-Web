import { expect, test } from 'vitest'
import { TAGS, likingOf, oldEnough, oneOf } from './tags'

test('each tag has a name, a picture and a meaning of its own; smoking and drink are for 18', () => {
  for (const k of ['id', 'label', 'emoji', 'means'] as const) expect(new Set(TAGS.map((t) => t[k])).size, k).toBe(28)
  expect(TAGS.flatMap((t) => ('from' in t ? [t.id, t.from] : []))).toEqual(['smoke', 18, 'tipsy', 18])
  expect(TAGS.filter((t) => t.on === 'act').map((t) => t.id)).toEqual(['all', 'toilet', 'wash', 'feel'])
})
test('one function says who is old enough, whatever a hand wrote', () => {
  const smoking = { tags: ['rest', 'smoke'] }
  for (let age = 7; age <= 80; age++) for (const row of [{ from: 18 }, smoking, { from: 13, tags: ['tipsy'] }]) expect(oldEnough({ age }, row), `${age}`).toBe(age >= 18)
  // (of no known age: a child is a child, and nobody is taken for 18)
  expect([oldEnough({}, smoking), oldEnough({}, { from: 13 }), oldEnough({ kid: true }, { from: 13 }), oldEnough({ kid: true }, {})]).toEqual([false, true, false, true])
  expect(oldEnough({ kid: true, age: 40 }, smoking)).toBe(false)
  expect([likingOf({ age: 17, tags: { smoke: 1 } }, 'smoke'), likingOf({ age: 18, tags: { smoke: 1 } }, 'smoke')]).toEqual([0, 1])
  expect([oneOf({ age: 17, tags: { smoke: 1 } }, ['smoke']), oneOf({ tags: { wild: 0.6 } }, ['wild', 'tipsy']), oneOf({ tags: { wild: -0.5 } }, ['wild']), oneOf({}, undefined)]).toEqual([
    false,
    true,
    false,
    true,
  ])
})
