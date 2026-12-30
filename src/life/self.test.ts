import { expect, test } from 'vitest'
import { changed, chanceOf, partsOf, selfOf, TASTE, tasteIn, TURNS, type Self } from './self'

const N = 20000
const many = Array.from({ length: N }, (_, k) => k * 7919 + 13)
const share = (n: number) => n / N
const as = (is: Self['is'], born = is): Self => ({ born, is, turned: born === is ? 0 : 0.6 })
const plain = { muscle: 0, weight: 0 }

test('of a hundred grown people of the dice three became a man and nine a woman, and one in ten of them all the way', () => {
  const all = many.map((n, k) => selfOf(n, k % 2 ? 'man' : 'woman', 30))
  const turned = all.filter(changed)
  expect(share(turned.filter((s) => s.is === 'man').length)).toBeCloseTo(TURNS.toMan, 2)
  expect(share(turned.filter((s) => s.is === 'woman').length)).toBeCloseTo(TURNS.toWoman, 2)
  expect(turned.filter((s) => s.full).length / turned.length).toBeCloseTo(TURNS.full, 1)
  for (const s of turned) expect(s.full ? s.turned === 1 : s.turned >= 0.3 && s.turned <= 0.9).toBe(true)
  for (const s of all) if (!changed(s)) expect(s.turned).toBe(0)
})

test('nobody under eighteen, whatever a hand set', () => {
  for (const n of many.slice(0, 3000)) expect(changed(selfOf(n, 'man', 17, { is: 'woman', full: true }))).toBe(false)
})

test('each part goes its own way about the whole; something of what they were stays, but for those who went all the way', () => {
  const s = as('woman', 'man')
  const seen = new Set<string>()
  for (const n of many.slice(0, 500)) {
    const p = partsOf(n, s)
    seen.add(JSON.stringify(p))
    expect(p.apple).toBeLessThanOrEqual(0.1)
    expect(Math.abs(p.face - 0.6)).toBeLessThanOrEqual(0.3)
  }
  expect(seen.size).toBe(500)
  expect(new Set(Object.values(partsOf(5, { ...s, turned: 1, full: true })))).toEqual(new Set([1]))
  expect(new Set(Object.values(partsOf(5, as('man'))))).toEqual(new Set([0]))
})

test('a body leans how tight one dresses and forbids nothing; a skirt on a man is rare, and is there', () => {
  expect(chanceOf('tight', { muscle: 0.8, weight: 0 }, as('man'))).toBeCloseTo(0.85)
  expect(chanceOf('tight', { muscle: 0, weight: 0.8 }, as('man'))).toBeCloseTo(0.15)
  expect(chanceOf('tight', plain, as('man'))).toBeCloseTo(0.35)
  expect(chanceOf('crossed', plain, as('man'))).toBeCloseTo(0.03)
  expect(chanceOf('crossed', plain, as('woman'))).toBeCloseTo(0.25)
  expect(chanceOf('crossed', plain, as('woman', 'man'))).toBeCloseTo(0.3)
  for (const n of many.slice(0, 2000)) {
    const t = tasteIn(n, { muscle: (n % 3) - 1, weight: (n % 5) / 2 - 1 }, as(n % 2 ? 'man' : 'woman'))
    for (const v of [t.tight, t.crossed]) expect(v > 0 && v < 1).toBe(true)
  }
})

test('four in a hundred keep to one colour nearly always; a hand has the last word and moves nothing else', () => {
  const all = many.map((n) => tasteIn(n, plain, as('man')))
  expect(share(all.filter((t) => t.colour.often === TASTE.always).length)).toBeCloseTo(TASTE.loyal, 2)
  expect(tasteIn(9, plain, as('man'), { tight: 0.9 })).toEqual({ ...tasteIn(9, plain, as('man')), tight: 0.9 })
})
