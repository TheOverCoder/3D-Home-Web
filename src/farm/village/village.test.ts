import { describe, expect, it } from 'vitest'
import { VILLAGER_IDS } from '../../data/people'
import { unkind } from '../../talk/kind'
import { SELLABLE } from '../data'
import { SHOP } from '../decor'
import { savedPrize } from '../prize'
import { VILLAGERS } from '.'

// Every villager's file holds to what a villager is: goods that are sold, kind and short words, and wishes that can be
// granted. A new line, like or wish needs nothing here.

describe.each(VILLAGER_IDS.map((who) => [who] as const))('%s', (who) => {
  const v = VILLAGERS[who]

  it('likes goods a farm sells, none twice', () => {
    expect(v.likes.length).toBeGreaterThanOrEqual(2)
    expect(v.likes.every((g) => SELLABLE.includes(g))).toBe(true)
    expect(new Set(v.likes).size).toBe(v.likes.length)
  })

  it('says kind, short things', () => {
    const said = [...v.asks, ...v.quiet, ...v.thanks, ...v.wishes.flatMap((w) => [w.title, w.say, w.thanks])]
    for (const line of said) {
      expect(unkind(line), line).toBeNull()
      expect(line.length, line).toBeLessThanOrEqual(64)
    }
    expect(new Set(said).size).toBe(said.length)
    for (const w of v.wishes) expect(w.title.length, w.title).toBeLessThanOrEqual(22)
  })

  it('wishes for one to three goods a farm can hold, and gives a thing the save can read', () => {
    for (const w of v.wishes) {
      expect(w.lines.length >= 1 && w.lines.length <= 3, w.title).toBe(true)
      expect(new Set(w.lines.map((l) => l.good)).size, w.title).toBe(w.lines.length)
      for (const l of w.lines) expect(SELLABLE.includes(l.good) && Number.isInteger(l.want) && l.want >= 1 && l.want <= 20, `${w.title}: ${l.good}`).toBe(true)
      expect(savedPrize(w.thing), w.title).toEqual(w.thing)
      // (its own piece: given, never sold)
      if ('decor' in w.thing) expect(SHOP[w.thing.decor].given, `${w.title}: a villager's piece is \`given\``).toBe(true)
    }
    const pieces = v.wishes.flatMap((w) => ('decor' in w.thing ? [w.thing.decor] : []))
    expect(new Set(pieces).size).toBe(pieces.length)
  })
})

it('no two villagers give the same piece', () => {
  const pieces = VILLAGER_IDS.flatMap((who) => VILLAGERS[who].wishes.flatMap((w) => ('decor' in w.thing ? [w.thing.decor] : [])))
  expect(new Set(pieces).size).toBe(pieces.length)
})
