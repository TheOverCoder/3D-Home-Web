import { expect, test } from 'vitest'
import type { Slot } from '../../people/engine/kit'
import { read } from '../../people/engine/dress'
import { PARTS } from '../../people/engine/parts'
import { heights } from '../../people/engine/people'
import { clash, type Card } from '../../people/engine/rules'
import { LOOKS } from './look'
import { WORLD } from './sample'

// The five: dressed in what there is, nothing over what it cannot be worn with, and each told from the others.

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const all = Object.entries(LOOKS)

test('they are the five of the place', () => {
  expect(Object.keys(LOOKS).toSorted()).toEqual(WORLD.people.map((p) => p.id).toSorted())
})
test.each(all)('%s is dressed, in parts that there are and that go together', (_, w) => {
  const on = Object.entries(w.parts).map(([slot, p]) => {
    const c = cards.get(p.id)
    expect(c?.slot, p.id).toBe(slot)
    return c!
  })
  const has = (s: Slot) => on.some((c) => c.slot === s || c.instead?.includes(s))
  expect((['top', 'bottom', 'shoes', 'hair'] as const).filter((s) => !has(s))).toEqual([])
  expect(on.flatMap((a) => on.filter((b) => a.id < b.id && clash(a, b)).map((b) => `${a.id} with ${b.id}`))).toEqual([])
  // (as it is written, so it is kept: no number is out of what a person may be)
  expect(read(cards, JSON.stringify(w))).toMatchObject(w)
  const [lo, , hi] = heights(w.figure.age, w.figure.frame)
  expect(w.figure.height).toBeGreaterThanOrEqual(lo)
  expect(w.figure.height).toBeLessThanOrEqual(hi)
})
test('one is told from another by outline, colour and age', () => {
  const { baker, teacher, knitter, beekeeper, child } = LOOKS
  const tall = (w: (typeof LOOKS)[string]) => w.figure.height
  expect([child, knitter, teacher, baker, beekeeper].map(tall)).toEqual(all.map(([, w]) => tall(w)).toSorted((a, b) => a - b))
  expect(knitter.figure.age).toBeGreaterThan(66)
  expect(child.figure.age).toBe(9)
  expect(beekeeper.parts.hat?.id).toBe('straw-hat')
  expect(new Set(all.map(([, w]) => w.parts.top!.colors![0])).size).toBe(5)
  expect(new Set(all.map(([, w]) => `${w.parts.hair!.id} ${w.parts.hat?.id}`)).size).toBe(5)
})
