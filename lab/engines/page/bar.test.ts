import { expect, it } from 'vitest'
import { barOf } from './checks'

it('gives a bar to the last column of numbers that differ, and to none where there is none', () => {
  expect(barOf({ rows: [['a', 3, 'x'], ['b', 6, 'y']] })).toEqual({ col: 1, most: 6 }) // prettier-ignore
  expect(barOf({ rows: [['a', 1, 2], ['b', 4, 2]] })).toEqual({ col: 1, most: 4 }) // prettier-ignore
  for (const rows of [[], [['a', 3]], [['a', '3'], ['b', 4]], [['a', 0], ['b', 0]]]) expect(barOf({ rows })).toBeNull() // prettier-ignore
})
