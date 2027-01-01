import { expect, it } from 'vitest'
import { proves } from './proof'
import { HIT } from './scenes/hit'
import { played } from './scenes/shape'

proves(HIT)

it.each(HIT.map((s) => [s.id, s] as const))('%s: a heavy body is hit on its own skin too', (_, s) => {
  expect(played(s.on('heavy')).filter((c) => !c.ok)).toEqual([])
})
