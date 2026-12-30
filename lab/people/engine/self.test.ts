import { expect, test } from 'vitest'
import { partsOf, selfOf, TURNS, type Self } from '../../../src/life/self'
import { sheetIn, someone } from '../../engines/life/who'
import { strongIn } from '../../engines/motion/load'
import { anyone, read } from './dress'
import { PARTS } from './parts'
import { heights, person, shapeOf, type Wish } from './people'
import type { Card } from './rules'
import { turned } from './self'
import { FIELDS, fieldsAt, type Follow } from './shape'
import { frameAt, isWoman } from './touches'

// Whoever changed, on a body: how many there are, each part its own way, and nobody a caricature or without a shirt.

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
/** (what is worn moves none of it, and few parts are thrown far faster) */
const few = new Map([...cards].filter(([, c]) => !(['over', 'hat', 'neck', 'back', 'hand', 'socks'] as string[]).includes(c.slot)))
const all = Array.from({ length: 600 }, (_, n) => anyone(cards, n))
const changed = all.filter((w) => w.figure.went)

test('through the dice of a whole person: twelve of a hundred grown ones changed, three and nine, and one in ten all the way', () => {
  const N = 6000
  const got = { grown: 0, man: 0, woman: 0, full: 0 }
  for (let n = 0; n < N; n++) {
    const s = sheetIn(someone(few, n * 7919 + 5))
    if (s.body.age < 18) {
      expect(s.self.turned).toBe(0)
      continue
    }
    got.grown++
    if (s.self.is === s.self.born) continue
    got[s.self.is]++
    if (s.self.full) got.full++
    expect(s.body.she).toBe(s.self.is === 'woman')
  }
  expect(Math.abs(got.man / got.grown - TURNS.toMan)).toBeLessThan(0.01)
  expect(Math.abs(got.woman / got.grown - TURNS.toWoman)).toBeLessThan(0.015)
  expect(Math.abs(got.full / (got.man + got.woman) - TURNS.full)).toBeLessThan(0.04)
}, 120_000)

test('each part of the body went its own way, the bones not at all, and the strength lies between', () => {
  expect(changed.length).toBeGreaterThan(30)
  for (const { figure: f } of changed) {
    expect(new Set(Object.values(f.went!).map((v) => v.toFixed(3))).size).toBeGreaterThan(Object.values(f.went!).every((v) => v === 1) ? 0 : 3)
    expect(frameAt(f, 'bones')).toBeCloseTo(1 - f.frame)
    const [lo, , hi] = heights(f.age, 1 - f.frame)
    expect(f.height >= lo - 1e-9 && f.height <= hi + 1e-9).toBe(true)
    const plain = { ...f, is: undefined, went: undefined }
    const [a, b] = [strongIn({ ...plain, frame: 0 }), strongIn({ ...plain, frame: 1 })]
    expect(strongIn(f)).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-9)
    expect(strongIn(f)).toBeLessThanOrEqual(Math.max(a, b) + 1e-9)
  }
})
test('a woman has a shadow at most, a man anything from nothing to a beard; nobody who changed goes without a shirt', () => {
  const her = changed.filter((w) => isWoman(w.figure))
  const him = changed.filter((w) => !isWoman(w.figure))
  expect([her.length > 0, him.length > 0]).toEqual([true, true])
  for (const w of her) {
    expect(w.parts.beard).toBeUndefined()
    expect(w.stubble ?? 0).toBeLessThan(0.35)
  }
  for (const w of him) if (w.figure.went!.stubble < 0.5) expect(w.parts.beard).toBeUndefined()
  for (const w of changed) {
    expect(w.parts.top?.id).not.toBe('bare-torso')
    expect(person('x', { ...w, parts: { ...w.parts, top: { id: 'bare-torso' } } }).parts.top!.id).not.toBe('bare-torso')
  }
})
test('all the way is seen: more was done to the face and the body than to most, and never to a child', () => {
  const made = (is: Self['is'], age = 30) => anyone(cards, 4, undefined, {}, { fixed: { age }, self: { born: is === 'man' ? 'woman' : 'man', is, full: true } })
  for (const is of ['woman', 'man'] as const) {
    const w = made(is)
    expect(Object.values(w.touches ?? {}).filter((v) => v! >= 0.8).length).toBeGreaterThanOrEqual(3)
    expect(sheetIn(someone(cards, 4, { body: { age: 30 }, self: { born: is === 'man' ? 'woman' : 'man', is, full: true } })).self).toMatchObject({ is, full: true, turned: 1 })
    expect(made(is, 12).figure.went).toBeUndefined()
  }
})
test('turned and turned back is who they were, and a text brings back the same body', () => {
  for (const [n, w] of all.entries()) {
    const born = isWoman(w.figure) ? 'woman' : 'man'
    if (w.figure.went || w.figure.age < 18 || Math.abs(w.figure.frame - 0.5) < 0.01) continue
    const self = selfOf(n, born, w.figure.age, { born, is: born === 'man' ? 'woman' : 'man' })
    const there = turned(w.figure, self, n)
    expect(there.went).toEqual(partsOf(n, self))
    const back = turned(there, { born, is: born, turned: 0 }, n)
    expect(back.frame).toBeCloseTo(w.figure.frame)
    expect(back.height).toBeCloseTo(w.figure.height)
    expect([back.is, back.went]).toEqual([undefined, undefined])
  }
  const same = (w: Wish) => read(cards, JSON.stringify(w))!.figure
  for (const w of changed) expect(same(w)).toEqual(w.figure)
  const odd = same({ ...changed[0], figure: { ...changed[0].figure, is: 'x' as never, went: { face: NaN } as never } })
  expect([odd.is, odd.went]).toEqual([undefined, undefined])
})
test('the apple of a throat: most men have one, a woman only who was born a man and not all the way; it moves nothing but the throat', () => {
  const grown = all.filter((w) => w.figure.age >= 20)
  const apple = (w: Wish) => shapeOf(w.figure).apple
  const share = (l: Wish[]) => l.filter((w) => apple(w) > 0.4).length / l.length
  const full = (w: Wish) => Object.values(w.figure.went!).every((v) => v === 1)
  expect(share(grown.filter((w) => !w.figure.went && !isWoman(w.figure)))).toBeGreaterThan(0.7)
  expect(share(grown.filter((w) => !w.figure.went && isWoman(w.figure)))).toBe(0)
  expect(share(changed.filter((w) => isWoman(w.figure) && !full(w)))).toBeGreaterThan(0.7)
  for (const w of changed) if (isWoman(w.figure) && full(w)) expect(apple(w)).toBeLessThan(0.2)
  const f = new Float32Array(FIELDS.length * 3)
  const out = (y: number, x: number, how: Follow) => (fieldsAt(x, y, 0.05, how, f), f[FIELDS.indexOf('apple') * 3 + 2])
  expect(out(1.452, 0, { apple: true })).toBeGreaterThan(0.01)
  expect([out(1.452, 0, { still: true }), out(1.452, 0.05, {}), out(1.4, 0, {}), out(1.5, 0, {})].every((v) => v < 1e-4)).toBe(true)
})
test('most who changed on the way keep at least two things that one sees', () => {
  const on = changed.filter((w) => !Object.values(w.figure.went!).every((v) => v === 1))
  const signs = ({ figure: f, stubble = 0, parts }: Wish) =>
    [
      ...(['jaw', 'hands', 'shoulders', 'brow'] as const).map((p) => Math.abs(frameAt(f, p) - f.frame) > 0.3),
      isWoman(f) ? shapeOf(f).apple > 0.4 : !parts.beard && stubble < 0.12,
      isWoman(f) && stubble > 0.08,
    ].filter(Boolean).length
  expect(on.filter((w) => signs(w) >= 2).length / on.length).toBeGreaterThan(0.8)
})
