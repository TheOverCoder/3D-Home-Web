import { expect, it } from 'vitest'
import { trial } from '../base/trial'
import furniture from './engine'

it('makes a whole thing under its ceiling out of any mix', () => {
  expect(trial(furniture, 12)).toEqual([])
})
