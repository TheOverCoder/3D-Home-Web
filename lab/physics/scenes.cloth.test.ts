import { expect, it } from 'vitest'
import { proves } from './proof'
import { BREEZE, HANDS, SKIRTS } from './scenes/body'
import { played } from './scenes/shape'

proves([...SKIRTS, ...BREEZE, ...HANDS])

it.each([['child'], ['slim'], ['heavy']] as const)('a hand on the skirt of a %s body: it rests on the leg, and the cloth stays between them', (body) => {
  expect(played(HANDS[0].on(body)).filter((c) => !c.ok)).toEqual([])
  expect(played(SKIRTS[0].on(body)).filter((c) => !c.ok)).toEqual([])
})
