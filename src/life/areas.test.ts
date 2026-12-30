import { expect, test } from 'vitest'
import { AREA_TAGS, mayEnter } from './areas'

test('each word of a place is one of its own, by name, by picture and by colour', () => {
  for (const of of ['id', 'label', 'emoji', 'colour'] as const) expect(new Set(AREA_TAGS.map((t) => t[of])).size, of).toBe(AREA_TAGS.length)
})
test('nobody under eighteen goes into a bar, a party is for all', () => {
  expect([mayEnter({ age: 17 }, ['bar']), mayEnter({ age: 18 }, ['bar']), mayEnter({ age: 8 }, ['party'])]).toEqual([false, true, true])
  expect(mayEnter({ age: 17 }, ['party', 'bar'])).toBe(false)
})
