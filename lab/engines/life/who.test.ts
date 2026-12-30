import { expect, test } from 'vitest'
import { mightOf } from '../../../src/life/load'
import { chanceOf, strengthOf, tagsIn, wordsOf, type Hand, type Sheet } from '../../../src/life/who'
import { TAGS } from '../../../src/life/tags'
import { read } from '../../people/engine/dress'
import { diceOf, figureBy, rootsOf } from '../../people/engine/looks'
import { PARTS } from '../../people/engine/parts'
import { heights } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { strongIn } from '../motion/load'
import { faults } from '../../../src/life/rules'
import { coupled } from '../../../src/life/tags'
import { DAY, byId } from '../../../src/life/rows'
import { begin, write } from '../../../src/life/write'
import { townOf } from './people.hunt'
import { tell } from './tell'
import { folk, personOf, sheetIn, someone } from './who'

// A random person whole: a number and a hand make a body, the body a sheet, the sheet a person of a living world.

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const positive = (s: Sheet) => s.likes.filter((l) => l.how > 0).map((l) => l.tag).toSorted() // prettier-ignore

test('the one who was asked for: smokes, strength 3 (very weak), 1.75 m, 65, likes singing and television', () => {
  const hand: Hand = { body: { age: 65, height: 1.75 }, strength: 3, tags: { smoke: 1, music: 1, tv: 1 } }
  hand.off = TAGS.map((t) => t.id).filter((id) => !hand.tags![id])
  let men = 0
  for (let n = 0; n < 60; n++) {
    const w = someone(cards, n, hand)
    const s = sheetIn(w)
    expect([s.body.age, +s.body.height.toFixed(3), s.strength], `${n}`).toEqual([65, 1.75, 3])
    expect(positive(s)).toEqual(['music', 'smoke', 'tv'])
    const { strength, tall } = wordsOf(s)
    expect(strength).toBe(s.body.she ? 'חלשה מאוד' : 'חלש מאוד')
    if (!s.body.she && w.figure.frame > 0.8) {
      men++
      expect(tall).toBe('גובה ממוצע')
    }
    const p = personOf(s, 'חיים')
    expect([p.age, p.kid, mightOf(p) >= 28 && mightOf(p) < 37]).toEqual([65, undefined, true])
    expect(p.tags).toEqual({ smoke: 1, music: 1, tv: 1 })
    expect(chanceOf(s, { id: 'smoke-sit', tags: ['smoke', 'rest'], from: 18 }).share).toBe(2.5)
    // (kept as text, and read again: the same person)
    expect(sheetIn(read(cards, JSON.stringify(w))!)).toEqual(s)
  }
  expect(men).toBeGreaterThan(15)
})
test('the level asked is the level got, from 7 to 80, with a muscle set by hand too; a weaker body never looks the stronger', () => {
  for (let age = 7; age <= 80; age += 3) {
    let last = -1
    for (let strength = 1; strength <= 10; strength++) {
      const w = someone(cards, age * 5, { body: { age }, strength })
      expect(sheetIn(w).strength, `${age}: ${strength}`).toBe(strength)
      expect(w.figure.muscle).toBeGreaterThanOrEqual(last)
      last = w.figure.muscle
    }
    const set = someone(cards, age, { body: { age, muscle: 0.5 }, strength: 2 })
    expect([set.figure.muscle, sheetIn(set).strength]).toEqual([0.5, 2])
  }
})
test('a new throw keeps what the hand set, and a character set is in how they move as on the sheet', () => {
  for (let n = 0; n < 40; n++) {
    const w = someone(cards, n, { body: { age: 40, weight: 0.9 }, character: n % 2 ? 'showman' : null })
    const s = sheetIn(w)
    expect([w.figure.age, w.figure.weight, w.moves?.temper, s.character]).toEqual([40, 0.9, ...(n % 2 ? ['showman', 'showman'] : [undefined, null])])
    expect(tagsIn(s).food).toBe(1)
    const free = someone(cards, n)
    expect(sheetIn(free).character).toBe(free.moves?.temper ?? null)
  }
})
test('of five thousand thrown: who likes what, and how strong they are', () => {
  const all = Array.from({ length: 5000 }, (_, n) => {
    const d = diceOf(n * 31 + 7)
    const figure = figureBy(d, rootsOf(d), n % 2 === 0)
    return { figure, s: sheetIn({ figure, who: { seed: n, hand: {} }, skin: '', eye: '', hair: '', parts: {} }) }
  })
  const share = (id: string, of: (q: (typeof all)[number]) => boolean) => {
    const l = all.filter(of)
    return l.filter((q) => positive(q.s).includes(id as never)).length / l.length
  }
  const grown = (q: (typeof all)[number]) => q.figure.age >= 18
  expect([share('smoke', grown), share('smoke', (q) => !grown(q)), share('tipsy', (q) => !grown(q))].map((v) => Math.round(v * 20) / 20)).toEqual([0.2, 0, 0])
  // (thin people love food too, and weak ones sport)
  expect(share('food', (q) => q.figure.weight < 0.3)).toBeGreaterThan(0.2)
  expect(share('sport', (q) => q.figure.muscle < 0.3)).toBeGreaterThan(0.1)
  expect(share('garden', (q) => q.figure.age >= 70)).toBeGreaterThan(1.5 * share('garden', (q) => q.figure.age < 50))
  const many = all.map((q) => positive(q.s).length)
  expect(Math.min(...many)).toBe(2)
  expect(many.filter((n) => n > 5).length / 5000).toBeLessThan(0.2)
  // (every level is somebody's, and how fit they are never makes a wonder of anyone)
  const levels = new Set(all.filter(grown).map((q) => q.s.strength))
  expect([...levels].toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  for (const q of all) {
    const k = q.s.body.strong / strongIn(q.figure)
    expect(k > 0.5 && k < 1.25, `${k}`).toBe(true)
    expect(strengthOf(q.s.body.strong)).toBe(q.s.strength)
    expect(q.s.body.heights).toEqual(heights(q.figure.age, q.figure.frame))
  }
})
/** `WIDE=100` for so many towns. */
const TOWNS = Number(process.env.WIDE) || 6
test('random people live in a place: days without a fault, each told, and a child at home with a parent', () => {
  const lives = new Set<string>()
  for (let n = 1; n <= TOWNS; n++) {
    const w = townOf(n, 'town', 3 + (n % 6))
    if (typeof w === 'string') throw new Error(`town ${n}: ${w}`)
    const s = write(w, begin(w), 2 * DAY)
    expect(faults(w, s), `town ${n}`).toEqual([])
    expect(new Set(w.people.map((p) => p.name)).size).toBe(w.people.length)
    for (const p of w.people) {
      lives.add(p.life)
      expect(tell(w, s, p.id, 0).length, `town ${n}, ${p.name}`).toBeGreaterThanOrEqual(5)
      if (p.age! < 18) expect(w.people.some((q) => q.age! >= 18 && q.home === p.home && q.friends[p.id] === 1), `town ${n}, ${p.name}`).toBe(true) // prettier-ignore
      if (p.kid) expect(byId(w.sites, p.home)!.sort).toBe('home')
      if (p.couple) expect(byId(w.people, p.couple)!.home, `town ${n}, ${p.name}`).toBe(p.home)
    }
  }
  if (TOWNS >= 6) expect([...lives].toSorted()).toEqual(['late', 'pupil', 'retired', 'student', 'worker'])
}, 60_000 + TOWNS * 12_000) // prettier-ignore
test('who is given lives there with the others, and the same number is the same people', () => {
  const child = someone(cards, 4, { body: { age: 9 }, tags: { animals: 1 } })
  const { people, looks } = folk(cards, 7, 3, [child, child])
  expect(people.map((p) => p.age! >= 18)).toEqual([false, false, true])
  expect([looks.who4, people[0].tags!.animals, Object.keys(looks).length]).toEqual([child, 1, 3])
  expect(folk(cards, 7, 3, [child, child])).toEqual({ people, looks })
  // (a hat is on the head and a beard on the chin of whoever wears one, and of nobody else)
  const all = folk(cards, 3, 40)
  for (const p of all.people) expect([!!p.covers?.includes('head'), !!p.covers?.includes('chin')], p.id).toEqual([!!all.looks[p.id].parts.hat, !!all.looks[p.id].parts.beard])
  for (const q of ['head', 'chin'] as const) expect(all.people.filter((p) => p.covers?.includes(q)).length, q).toBeGreaterThan(1)
})
test('some are a couple, each of the other, grown and near in years, never of one family; and they and their children are one home', () => {
  let [couples, single, kids] = [0, 0, 0]
  for (let n = 1; n <= 200; n++) {
    const { people } = folk(cards, n, 10)
    for (const p of people) {
      const at = `${n} ${p.id}`
      for (const k of p.kin ?? []) expect(byId(people, k)!.kin, at).toContain(p.id)
      if (p.age! < 18) {
        kids++
        const parents = people.filter((q) => q.age! >= 18 && q.friends[p.id] === 1)
        expect([p.couple, parents.some((q) => p.kin!.includes(q.id))], at).toEqual([undefined, true])
      }
      const q = byId(people, p.couple)
      if (!q) {
        if (p.age! >= 22) single++
        continue
      }
      couples++
      expect([coupled(p, q), p.age! >= 22, Math.abs(p.age! - q.age!) <= 15, !!p.kin?.includes(q.id)], at).toEqual([true, true, true, false])
    }
  }
  expect([couples > 200, single > 200, kids > 200], `${couples} in a couple, ${single} single, ${kids} children`).toEqual([true, true, true])
})
