import { expect, test } from 'vitest'
import { PARTS } from '../../people/engine/parts'
import type { Card } from '../../people/engine/rules'
import { someone } from '../life/who'
import { dayOf } from './day'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
test('somebody has a day in words, a child too (a grown one lives with them), and always the same one', () => {
  const day = (seed: number, age: number) => {
    const g = dayOf(cards, someone(cards, seed, { body: { age } }), seed)
    for (;;) {
      const r = g.next()
      if (r.done) return r.value!
    }
  }
  for (const [seed, age] of [[5, 9], [6, 65]] as const) expect(day(seed, age).lines.length).toBeGreaterThan(3) // prettier-ignore
  expect(day(5, 9)).toEqual(day(5, 9))
})
