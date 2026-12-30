import { expect, test } from 'vitest'
import { STEPS } from '../base/keep'
import { surprise } from '../base/engine'
import place, { type Place } from './engine'
import { keepNow, NEW, type Kept } from './keep'

// How a place is kept never moves it, and mending is exactly the way back.

const r = surprise(place, 5, { style: 'farm' })
const at = (years: number, neglect: number) => place.make({ ...r.values, years, neglect }, r.seed)
const where = (p: Place) => p.items.map((i) => [i.what, i.recipe.seed, i.spots])
/** a print of all that is drawn */
const drawn = (p: Place) =>
  p.items.map((i) => Object.entries(i.thing.parts).map(([k, q]) => [k, q.shape.i.length, q.shape.p.reduce((n, v) => n + v, 0), i.thing.wear?.own?.[k]?.reduce((n, v) => n + v, 0)]))

test('however it is kept, the same number stands the same', () => {
  const p = at(0, 0)
  expect(where(at(1, 1))).toEqual(where(p))
  expect(drawn(at(1, 1))).not.toEqual(drawn(p))
})
test('kept another way it is as if it had always been, and back again it is as new', () => {
  const [fresh, left] = [at(0, 0), at(1, 1)]
  expect(drawn(keepNow(fresh, { all: { years: 1, left: 1 } }, r.seed))).toEqual(drawn(left))
  const back = keepNow(left, { all: NEW }, r.seed)
  expect(drawn(back)).toEqual(drawn(fresh))
  expect(back.ground).toEqual(fresh.ground)
  expect(back.grown).toBeUndefined()
})
test('one thing is put right and the rest stay, untouched', () => {
  const left = at(1, 1)
  const k: Kept = { ...left.kept!, own: { 0: { years: 1, left: Object.fromEntries(STEPS.map((s) => [s, 0])) } } }
  const p = keepNow(left, k, r.seed)
  expect(p.items.slice(1).every((i, n) => i === left.items[n + 1])).toBe(true)
  expect(drawn(p)[0]).not.toEqual(drawn(left)[0])
})
