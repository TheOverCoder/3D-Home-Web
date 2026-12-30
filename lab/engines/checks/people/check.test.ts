import { expect, test } from 'vitest'
import { sheetIn, someone } from '../../life/who'
import { cardsIn } from '../print'
import { Crowd, type One } from './check'

const cards = cardsIn()
const all: One[] = Array.from({ length: 300 }, (_, k) => {
  const w = someone(cards, k + 1)
  return { seed: k + 1, w, s: sheetIn(w) }
})
const found = (is: (q: One, k: number) => One = (q) => q) => {
  const c = new Crowd(cards)
  all.forEach((q, k) => c.add(is(q, k)))
  return c.report().finds.map((f) => [f.kind, f.what, f.count])
}
const self = (q: One, more: object): One => ({ ...q, s: { ...q.s, self: { ...q.s.self, ...more } } })

test('three hundred of the dice: nothing wrong with them', () => expect(found()).toEqual([]))

test('who has no shirt or no trousers, and a bare chest that is not a grown man’s', () => {
  const off = (slot: 'top' | 'bottom') => (q: One, k: number) =>
    k === 0 ? { ...q, w: { ...q.w, parts: Object.fromEntries(Object.entries(q.w.parts).filter(([s]) => s !== slot && s !== 'over')) } } : q
  // (one whose shirt is not a whole dress)
  const plain = all.findIndex((q) => q.w.parts.top && q.w.parts.bottom)
  ;[all[0], all[plain]] = [all[plain], all[0]]
  expect(found(off('top'))).toEqual([['bare', 'חולצה', 1]])
  expect(found(off('bottom'))).toEqual([['bare', 'מכנסיים או חצאית', 1]])
  const bare = (who: (q: One) => boolean) => {
    const one = all.find((q) => who(q) && q.w.parts.bottom)!
    return found((q) => (q === one ? { ...q, w: { ...q.w, parts: { ...q.w.parts, top: { id: 'bare-torso' } } } } : q)).filter(([kind]) => kind === 'bare').length
  }
  expect([bare((q) => q.s.body.age < 18), bare((q) => q.s.body.she && q.s.body.age > 18), bare((q) => !q.s.body.she && q.s.body.age > 18)]).toEqual([1, 1, 0])
})

test('two alike; a child who changed; and shares that are not the table’s', () => {
  expect(found((q, k) => (k === 5 ? { ...q, w: all[4].w } : q))).toEqual([['alike', 'נראים זהים', 1]])
  const kid = all.find((q) => q.s.body.age < 18)!
  expect(found((q) => (q === kid ? self(q, { is: q.s.self.is === 'man' ? 'woman' : 'man' }) : q))).toEqual([['child', 'מתחת לגיל 18', 1]])
  // nobody changes at all: the nine in a hundred are missed
  expect(found((q) => self(q, { is: q.s.self.born })).map(([, what]) => what)).toContain('נולדו גברים והן נשים')
  // everybody in a wide shirt
  const wide = found((q) => ({ ...q, s: { ...q.s, taste: { ...q.s.taste, tight: 0.95 } } })).map(([, what]) => what)
  expect(wide).toEqual(expect.arrayContaining(['חולצה צמודה, כולם', 'אוהבים צמוד, מול הטבלה']))
})
