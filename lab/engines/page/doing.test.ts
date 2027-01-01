import { expect, test } from 'vitest'
import { TAGS } from '../../../src/life/tags'
import { wordsOf, type Hand } from '../../../src/life/who'
import { read } from '../../people/engine/dress'
import { PARTS } from '../../people/engine/parts'
import type { Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { sheetIn, someone } from '../life/who'
import { ACTS } from '../motion/acts'
import type { Act } from '../motion/act'
import { FAMILIES, isOf, kindIn, needsOf, type Refs } from '../motion/needs'
import { thingName } from '../motion/any'
import * as D from './doing'

// The behaviour tab without a page: what is shown and counted, what a hand sets, who is too young, the choices as a text.

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const grown = (TAGS as readonly { id: string; from?: number }[]).filter((t) => t.from).map((t) => t.id)
/** A hand on somebody, as the page lays it. */
const by = (seed: number, hand: Hand): Wish => {
  const w = someone(cards, seed)
  return { ...w, figure: D.bodyBy(w, seed, hand), who: { seed, hand } }
}

test('nobody under 18 is shown, given or left with what is from 18, whatever a hand set', () => {
  const smoke: Act = { ...ACTS.get('drink')!, id: 'test-smoke', tags: ['smoke', 'rest'], from: 18 }
  ;(ACTS as Map<string, Act>).set(smoke.id, smoke)
  try {
    for (let age = 7; age < 18; age++) {
      const s = sheetIn(by(age, { body: { age }, tags: Object.fromEntries(grown.map((t) => [t, 1])) }))
      const { habits, hobbies, not } = D.likesOf(s)
      const seen = [...[...habits, ...hobbies, ...not].map((l) => l.tag.id), ...D.chips(s).map((c) => c.tag.id), ...D.chips(s, ['rest']).map((c) => c.tag.id), ...D.likable(age).map((t) => t.id)]
      expect(seen.filter((id) => grown.includes(id))).toEqual([])
      expect([...D.listOf(['rest'], age), ...D.listOf(['smoke'], age)]).not.toContain(smoke)
      expect(D.settle({ view: 'act', tags: ['smoke'], act: smoke.id, need: null }, age)).toEqual({ view: 'who', tags: [], act: null, need: null })
    }
    expect(D.listOf(['smoke'], 18)).toContain(smoke)
    expect(D.settle({ view: 'act', tags: ['smoke'], act: smoke.id, need: null }, 18).act).toBe(smoke.id)
  } finally {
    ;(ACTS as Map<string, Act>).delete(smoke.id)
  }
})
test('the number on a tag is the length of its list; two together narrow it; one with nothing yet stays, last', () => {
  const s = sheetIn(someone(cards, 5, { body: { age: 40 } }))
  const all = D.chips(s)
  expect(all.map((c) => c.tag.id).toSorted()).toEqual(TAGS.map((t) => t.id).toSorted())
  expect(all[0].tag.id).toBe('all')
  const empty = all.findIndex((c) => !c.count)
  if (empty >= 0) expect(all.slice(empty).every((c) => !c.count)).toBe(true)
  for (const c of all.filter((q) => q.count)) {
    const one = D.listOf([c.tag.id], 40)
    expect(one).toHaveLength(c.count)
    for (const two of D.chips(s, [c.tag.id])) {
      const both = D.listOf([c.tag.id, two.tag.id], 40)
      expect(both).toHaveLength(two.count)
      expect(both.length).toBeGreaterThan(0)
      expect(both.every((a) => one.includes(a))).toBe(true)
    }
  }
})
test('what a hand took off stays off through any throw, and "only what I chose" leaves only that', () => {
  let hand: Hand = D.like(D.like({}, 'food', false), 'music', true)
  for (let n = 0; n < 40; n++) {
    const { habits, hobbies } = D.likesOf(sheetIn(someone(cards, n, { ...hand, body: { weight: 1 } })))
    expect(habits.map((l) => l.tag.id)).not.toContain('food')
    expect(hobbies.find((l) => l.tag.id === 'music')?.from).toBe('hand')
  }
  hand = D.onlyMine(hand)
  expect(sheetIn(someone(cards, 3, hand)).likes.map((l) => l.tag)).toEqual(['music'])
  expect(D.onlyMine(D.like(hand, 'food', true)).off).not.toContain('food')
})
test("the user's own example, line by line: smokes, strength 3, 1.75 m, 65, singing and television", () => {
  let hand: Hand = {}
  for (const id of ['smoke', 'music', 'tv']) hand = D.like(hand, id, true)
  hand = D.setBody(D.setBody({ ...hand, strength: 3 }, { height: 1.75 }), { age: 65 })
  hand = D.onlyMine(hand)
  for (let n = 0; n < 30; n++) {
    for (const w of [by(n, hand), someone(cards, n, hand)]) {
      const s = sheetIn(w)
      expect([s.body.age, +w.figure.height.toFixed(3), s.strength]).toEqual([65, 1.75, 3])
      expect(D.strongWords(s)).toBe(`3 מתוך 10 · ${s.body.she ? 'חלשה' : 'חלש'} מאוד`)
      const { habits, hobbies, not } = D.likesOf(s)
      expect([...habits, ...hobbies].map((l) => l.tag.id).toSorted()).toEqual(['music', 'smoke', 'tv'])
      expect(not).toEqual([])
    }
  }
})
test('a line that goes back to the dice is as it was thrown, and the others stay as the hand has them', () => {
  const w = someone(cards, 11)
  const hand: Hand = { body: { age: 70, weight: 1 }, strength: 2, character: 'grump' }
  for (const line of ['age', 'height', 'strength', 'build', 'character'] as const) expect(D.byHand(D.free(hand, line), line)).toBe(false)
  expect(D.free(hand, 'age')).toEqual({ body: { weight: 1 }, strength: 2, character: 'grump' })
  expect(D.bodyBy(w, 11, D.free(D.free(D.free(hand, 'age'), 'strength'), 'build'))).toEqual(w.figure)
  expect(D.anyHand(D.free({ body: { age: 70 } }, 'age'))).toBe(false)
  // (changed in another tab meanwhile: as it is now)
  const left = by(11, hand)
  const now = read(cards, JSON.stringify(left))!
  expect(D.met(hand, w, left, now)).toEqual({
    hand,
    thrown: { figure: { ...now.figure, age: w.figure.age, height: w.figure.height, weight: w.figure.weight, muscle: w.figure.muscle }, moves: w.moves },
  })
  const other = D.met(hand, w, left, { ...now, figure: { ...now.figure, age: 50, muscle: 0.9 } })
  expect(other.hand).toEqual({ body: { age: 50, weight: 1 }, character: 'grump' })
  expect(D.bodyBy(other.thrown, 11, other.hand)).toMatchObject({ age: 50, muscle: 0.9, weight: 1 })
  expect(wordsOf(sheetIn(by(11, hand))).strength).toMatch(/^חלש/)
})
test('who they are, set by hand: it is said, seen in the body, and taken back; from 18 only, and a throw may turn out so', () => {
  const at = [...Array(40).keys()].find((n) => !someone(cards, n).figure.went && someone(cards, n).figure.age > 25)!
  const w = someone(cards, at)
  const now = sheetIn(w).self
  const h = D.setSelf({}, now, { turns: true })
  const s = sheetIn(by(at, h))
  expect(D.selfWords(s.self)).toBe(s.body.she ? 'אישה טרנסית' : 'גבר טרנסי')
  expect([s.self.is, s.self.born === now.born, D.whyOf('self', s)]).toEqual([now.is, false, 'בגלל ההורמונים'])
  const far = sheetIn(by(at, D.setSelf(h, s.self, { turned: 0.45 })))
  expect([far.self.turned, D.farWords(far.self)]).toEqual([0.45, '45% מהדרך'])
  const full = sheetIn(by(at, D.setSelf(h, s.self, { full: true })))
  expect([full.self.full, D.farWords(full.self), D.whyOf('self', full)]).toEqual([true, 'עד הסוף', 'הורמונים וניתוחים'])
  expect(sheetIn(by(at, D.setSelf(h, full.self, { full: false }))).self.full).toBeFalsy()
  expect(sheetIn(by(at, { ...h, body: { age: 15 } })).self.turned).toBe(0)
  expect(sheetIn(by(at, D.setSelf(h, s.self, { turns: false }))).self).toEqual({ born: now.is, is: now.is, turned: 0 })
  expect(D.bodyBy(w, at, D.free(h, 'self'))).toEqual(w.figure)
  // (somebody made before is who they were made, of whatever age a hand makes them; one thrown here may turn out)
  let turns = 0
  for (let n = 0; n < 300; n++) {
    const q = someone(cards, n)
    if (q.figure.age >= 18) continue
    expect(D.bodyBy(q, n, { body: { age: 40 } }).went).toBeUndefined()
    if (D.bodyBy({ ...q, dice: true }, n, { body: { age: 40 } }).went) turns++
  }
  expect(turns).toBeGreaterThan(0)
})
test('each line of the base says why, and each of taste has its words and its way back', () => {
  for (let n = 0; n < 60; n++) {
    const s = sheetIn(someone(cards, n))
    for (const l of D.BASE) expect(D.whyOf(l, s).length).toBeGreaterThan(3)
    for (const l of ['colour', 'neat', 'surprise'] as const) expect(D.tasteWords(l, s)!.text.length).toBeGreaterThan(3)
  }
  expect(D.whyOf('strength', sheetIn(by(5, { body: { age: 30, muscle: 0.9 } })))).toBe('בגלל השרירים')
  const hand: Hand = { taste: { neat: 1, colour: { id: 'blue', often: 0.4 } } }
  expect(D.tasteWords('colour', sheetIn(by(5, hand)))!.text).toContain('כחול')
  expect([D.byHand(hand, 'neat'), D.byHand(hand, 'mark'), D.free(D.free(hand, 'neat'), 'colour')]).toEqual([true, false, {}])
})
test('a thing chosen is kept for all acts or for one, goes through a text, and rubbish in a text is left out', () => {
  let refs: Refs = {}
  let seen = 0
  for (const a of ACTS.values())
    for (const need of needsOf(a)) {
      const now = D.thingsOf(a, refs).find((q) => q.need.key === need.key)!
      const all = D.members(need.fam, now.ref)
      expect(all.map(kindIn)).toEqual(FAMILIES[need.fam].kinds)
      const six = D.sixMore(need.fam, kindIn(all[0]), 2)
      expect(six).toHaveLength(6)
      expect([...all, ...six].every((r) => isOf(need.fam, r) && !!thingName(r))).toBe(true)
      refs = D.choose(refs, a, need, six[seen % 6], seen % 2 === 0)
      expect(D.sameThing(D.thingsOf(a, refs).find((q) => q.need.key === need.key)!.ref, six[seen % 6])).toBe(true)
      expect(D.fourThings(a, refs)).toHaveLength(4)
      expect(D.thingsOf(a, D.refsFor(a, refs)).map((q) => q.ref)).toEqual(D.thingsOf(a, refs).map((q) => q.ref))
      seen++
    }
  expect(seen).toBeGreaterThan(20)
  const text = D.refsText(refs)
  expect(D.refsText(D.readRefs(text)!)).toBe(text)
  expect([D.readRefs('אבג'), D.readRefs('null'), D.readRefs('{"refs":[1]}')]).toEqual([null, null, null])
  const one = Object.values(refs)[0]
  expect(D.readRefs(JSON.stringify({ refs: { 'fam:nothing': one, 'act:drink/none': one, 'fam:sink': 7, x: one } }))).toEqual({})
})
test('what is done behind a door that shuts is not shown', () => {
  const wash = ACTS.get('wash')!
  expect(D.hidden(wash)).toBe(false)
  expect(D.hidden({ ...wash, needs: { fam: 'sink', at: 'behind' } })).toBe(true)
})
test('the time of an act: slower, stopped, a picture on, a picture back', () => {
  const c = new D.Clock()
  c.rate = 0.25
  for (let n = 0; n < 60; n++) c.take(1 / 60)
  expect(c.at).toBeCloseTo(0.25)
  c.on()
  for (let n = 0; n < 60; n++) c.take(1 / 60)
  expect(c.at).toBeCloseTo(0.25 + D.STEP)
  expect(c.before(2)).toBeCloseTo(0.25)
  expect(c.take(1)).toBe(0)
  // (after an hour, the same place in the round)
  expect(D.soon(3600.5, 7)).toBeLessThanOrEqual(12)
  expect((3600.5 - D.soon(3600.5, 7)) / 7).toBeCloseTo(Math.round((3600.5 - D.soon(3600.5, 7)) / 7))
})
