import { expect, test } from 'vitest'
import { COUPLES, WIDE } from '../../engines/motion/touches'
import type { Person } from '../engine/assemble'
import { PARTS } from '../engine/parts'
import type { Card } from '../engine/rules'
import { WISHES, type Wish } from '../engine/people'
import { offered, otherFor, suit } from './meet'
import { Stage } from './stage'

// The page's button for two: what is a couple's is for the grown, whoever presses it and whatever is changed while it goes on.

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const me = (age: number, height = 1.75, hat?: string) => ({ figure: { ...WISHES.farmer.figure, age, height }, parts: hat ? { hat: { id: hat } } : {} }) as Pick<Wish, 'figure' | 'parts'>

test('a couple’s acts are offered from 18; the other one is out of the dice, grown, and about as tall', () => {
  const [young, grown] = [17, 18].map((age) => offered(me(age)).map(([what]) => what))
  expect(young).toEqual(['shake', 'five', 'hug', 'walk', 'give', 'dance'])
  expect(grown).toEqual([...young, 'slow-dance', 'couple-kiss', 'couple-hug'])
  for (const what of COUPLES)
    for (const height of [1.5, 1.7, 1.95])
      for (let n = 1; n <= 60; n++) {
        const { figure, parts } = otherFor(cards, what, me(40, height), n * 7919)!
        expect(WIDE.has(parts.hat?.id ?? '')).toBe(false)
        expect(figure.age).toBeGreaterThanOrEqual(22)
        expect(Math.max(figure.height, height) / Math.min(figure.height, height), `${height} and ${figure.height}`).toBeLessThanOrEqual(1.151)
      }
  // (nor with a brim between their faces)
  expect(offered(me(40, 1.75, 'cowboy-hat')).map(([what]) => what)).toEqual(young)
  expect(suit('couple-kiss', me(40, 1.75, 'cowboy-hat'), me(40))).toBe(false)
  // (pressed all the same, or the other one stays from a hug before)
  expect(otherFor(cards, 'couple-kiss', me(16), 5)).toBeNull()
  expect(suit('couple-hug', me(40), me(12, 1.7))).toBe(false)
  expect(suit('hug', me(40), me(8, 1.2))).toBe(true)
})
test('it does not begin on the stage with anybody younger, and stops when one of them is made younger', () => {
  const on = (mine: number, theirs: number) => {
    const guest = {} as Person
    let left = 0
    const stage = Object.assign(Object.create(Stage.prototype), { ages: [mine, undefined], guest: { person: guest }, doing: null, person: {}, leave: () => left++ })
    stage.with(guest, { age: theirs }, 'couple-kiss')
    return { stage, left: () => left }
  }
  for (const [mine, theirs] of [
    [17, 30],
    [30, 17],
    [9, 9],
  ]) {
    const { stage, left } = on(mine, theirs)
    expect([stage.doing, left()], `${mine} and ${theirs}`).toEqual([null, 1])
  }
  const { stage, left } = on(17, 30)
  Object.assign(stage, { doing: 'couple-kiss', ages: [17, 30] })
  stage.begin()
  expect(left()).toBe(2)
})
