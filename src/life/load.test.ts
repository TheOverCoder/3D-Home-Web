import { expect, it } from 'vitest'
import { STRONG, loadOf, mightOf, paceWith, shareFor, shareOf, strongOf, together } from './load'

const man = strongOf({ kg: 80, age: 30 })
const woman = strongOf({ kg: 65, age: 30, she: true })
const kid = strongOf({ kg: 27, age: 8 })
const old = strongOf({ kg: 75, age: 80 })
const lifter = strongOf({ kg: 105, age: 30, trained: 1 })

it('a thing is as heavy as whoever carries it is strong', () => {
  const step = (kg: number, strong: number) => loadOf(shareOf(kg, strong))
  expect([step(8, man), step(25, man), step(40, man), step(60, man), step(90, man)]).toEqual(['light', 'two', 'heavy', 'strain', 'no'])
  expect(step(25, woman)).toBe('heavy')
  expect(step(5, kid)).toBe('heavy')
  expect(step(25, kid)).toBe('no')
  expect(old).toBeLessThan(man * 0.65)
  // (240 kilos: one very strong man only just, two ordinary ones not)
  expect(step(240, lifter)).toBe('strain')
  expect(step(240, together(man, man))).toBe('no')
  expect(step(90, together(man, man))).not.toBe('no')
})

it('two are held back by the weaker one, and whoever is tired has less', () => {
  expect(together(man, kid)).toBe(2 * kid)
  expect(shareOf(40, man, 1)).toBeGreaterThan(shareOf(40, man) * 1.3)
})

it('the heavier the slower, with no leap on the way', () => {
  let was = paceWith(0)
  expect(was).toBe(1)
  for (let s = 0; s <= 1.4; s += 0.01) {
    const now = paceWith(s)
    expect(now).toBeLessThanOrEqual(was)
    expect(was - now).toBeLessThan(0.02)
    was = now
  }
  expect(was).toBeGreaterThan(0.4)
})

it('someone of a list is as strong as it says, or as their kind is; without kilos nothing weighs', () => {
  expect(mightOf({ strong: 33 })).toBe(33)
  expect([mightOf({}), mightOf({ kid: true })]).toEqual([STRONG.grown, STRONG.kid])
  expect(shareFor({ strong: 50 }, 25)).toBe(0.5)
  expect(shareFor({ strong: 50 })).toBe(0)
})
