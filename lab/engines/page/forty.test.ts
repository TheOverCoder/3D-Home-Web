import { expect, test } from 'vitest'
import { cardsIn } from '../checks/print'
import { COUNT, fortyOf, numberIn, textOf, type Marks } from './forty'

const cards = cardsIn()
const forty = (n: number) => [...fortyOf(cards, n)]
const [one, again, other] = [forty(7), forty(7), forty(8)]

test('the same number is the same forty, another number is another', () => {
  expect(one).toHaveLength(COUNT)
  expect(again).toEqual(one)
  expect(new Set([...one, ...other].map((q) => q.seed)).size).toBe(2 * COUNT)
})

test('each has two or three words, and no two women one name while there are names', () => {
  for (const q of one) {
    const words = q.words.split(' · ')
    expect(words.length === 2 || words.length === 3, q.words).toBe(true)
  }
  const she = one.filter((q) => q.s.body.she).map((q) => q.name)
  expect(new Set(she).size).toBe(Math.min(20, she.length))
})

test('what is copied says the number, and of each who was marked their place, number, mark and word', () => {
  const marks: Marks = { 3: { ok: true }, 5: { ok: false, word: 'צוואר ארוך' }, 9: { word: 'מוזר' } }
  const text = textOf(7, one, marks, 'abc')
  const lines = text.split('\n')
  expect(lines[0]).toBe('40 אנשים לשיפוט, מספר 7 (גרסה abc)')
  expect(lines[1]).toBe('✗ 1 · ✓ 1 · לא סומנו 38')
  expect(lines[3]).toBe(`✗ 5. ${one[4].name}, ${Math.round(one[4].s.body.age)} (אדם ${one[4].seed}): צוואר ארוך`)
  expect(text).toContain(`• 9. ${one[8].name}`)
  expect(text).toContain(`✓ 3. ${one[2].name}`)
  // (what is wrong comes with what they wear, for another page may dress them otherwise)
  for (const p of Object.values(one[4].w.parts)) expect(text).toContain(p!.id)
  expect(text).not.toContain(`(אדם ${one[0].seed})`)
})

test('the number is read from the link', () => {
  expect(['#checks/forty', '#checks/forty/12', '#checks/forty/0', '#checks/forty/x', '#checks/people'].map(numberIn)).toEqual([0, 12, null, null, null])
})
