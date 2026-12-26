import { expect, it } from 'vitest'
import { trial } from '../base/trial'
import tools from './engine'

it('makes a whole tool under its ceiling out of any mix', () => {
  expect(trial(tools, 40)).toEqual([])
})
