import { expect, it } from 'vitest'
import { HAIR, standsTo, twistOf, weighs } from './strand'
import { BOUND, dries, holds, isWhite, setOf, thirst, wetHair, whiteShare } from './water'

const near = (got: number, book: number, by: number) => expect(Math.abs(got / book - 1), `${got}, the book ${book}`).toBeLessThan(by)

it('the air holds what the steam tables say', () => {
  // (0, 10, 20, 30, 40, 60 degrees)
  for (const [c, pa] of [[0, 611], [10, 1228], [20, 2339], [30, 4246], [40, 7384], [60, 19946]]) near(holds(c), pa, 0.006) // prettier-ignore
})
it('it dries evenly, and then slower and slower: 0.110 after its time, 0.021 after half as much again', () => {
  near(dries(1, 3600, 3600), 0.11, 0.01)
  near(dries(1, 5400, 3600), 0.3 * Math.exp(-0.8 / 0.3), 1e-9)
  near(dries(1, 1800, 3600), 0.5, 1e-9)
  // (in one go or in a thousand, the same)
  let w = 1
  for (let i = 0; i < 1000; i++) w = dries(w, 5.4, 3600)
  near(w, dries(1, 5400, 3600), 1e-6)
  // (warm and dry: sooner. In air that is full of water: never)
  expect(thirst(30, 0.3)).toBeGreaterThan(2)
  expect(dries(1, 1e6, 3600, 20, 1)).toBe(1)
})
it('wet hair hangs from shorter, and its curl opens: ℓ is 0.66 of the dry, the curl gives 3.5 times as much', () => {
  const bound = wetHair(HAIR, BOUND)
  near(standsTo(bound) / standsTo(HAIR), (1 / (2.7 * 1.3)) ** (1 / 3), 1e-6)
  near(weighs(bound) / twistOf(bound) / (weighs(HAIR) / twistOf(HAIR)), 2.7 * 1.3, 1e-6)
  expect(wetHair(HAIR, 0)).toEqual(HAIR)
})
it('hair keeps the shape it dried in, and water takes it away', () => {
  // wound on a roller of 2 cm (50 each metre) and dried, straight by itself
  const dry = (bend: number) => {
    let [set, wet] = [0, 1]
    for (let i = 0; i < 400; i++) {
      const now = dries(wet, 60, 3600)
      set = setOf(bend, 0, set, wet, now)
      wet = now
    }
    return { set, wet }
  }
  const { set, wet } = dry(50)
  near(set, 50, 0.01)
  // (dry, bending it does nothing; wet, all of it goes)
  expect(setOf(200, 0, set, wet, wet * 0.999) / set).toBeLessThan(1.001)
  expect(setOf(0, 0, set, 0, 0.6)).toBe(0)
  // (taken off half dry it keeps a part)
  let [half, w] = [0, BOUND]
  for (const bend of [50, 0]) {
    half = setOf(bend, 0, half, w, w / 2 - (bend ? 0 : w / 2))
    w /= 2
  }
  near(half, 25, 0.01)
})
it('white hairs come one by one among the dark, the temples first, and stay: never a stripe', () => {
  let n = 7
  const die = () => (n = (n * 48271) % 2147483647) / 2147483647
  const head = Array.from({ length: 10000 }, die)
  const mid = head.filter((o) => isWhite(o, 55, 0.5)).length / 10000
  near(mid, 0.27, 0.04)
  expect(head.every((o) => !isWhite(o, 29, 1))).toBe(true)
  expect(whiteShare(50, 1)).toBeGreaterThan(1.5 * whiteShare(50, 0))
  expect(head.every((o) => !isWhite(o, 48, 0.5) || isWhite(o, 60, 0.5))).toBe(true)
  // (in a ring of 32 wisps, seven white ones side by side: in less than one head of a hundred)
  let runs = 0
  for (let h = 0; h < 2000; h++) {
    const ring = Array.from({ length: 32 }, () => isWhite(die(), 55, 0.5))
    if (ring.some((_, i) => [0, 1, 2, 3, 4, 5, 6].every((k) => ring[(i + k) % 32]))) runs++
  }
  expect(runs / 2000).toBeLessThan(0.01)
})
