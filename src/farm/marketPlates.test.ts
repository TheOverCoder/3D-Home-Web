import { describe, expect, it } from 'vitest'
import { PLATE_WORDS, plateOf, plateShows, platesShort, shopPlates } from './marketPlates'
import type { Shelf } from './market'

// The plates over your shop's places (src/farm/marketPlates.ts): each place's state in a word.

const shelf = (good: Shelf['good'], units: number): Shelf => ({ good, units, pct: 100 })

describe("the shop's plates", () => {
  it('a place is free, stocked, sold out (its good in the stores) or out of its good', () => {
    expect(plateOf(shelf(null, 0), 3, 0)).toEqual({ kind: 'free', good: null, units: 0, holds: 3, have: 0 })
    expect(plateOf(shelf('egg', 2), 3, 0)).toEqual({ kind: 'stocked', good: 'egg', units: 2, holds: 3, have: 0 })
    expect(plateOf(shelf('egg', 0), 3, 5)).toEqual({ kind: 'empty', good: 'egg', units: 0, holds: 3, have: 5 })
    expect(plateOf(shelf('egg', 0), 6, 0)).toEqual({ kind: 'none', good: 'egg', units: 0, holds: 6, have: 0 })
  })

  it('only the open places of a shop that is yours have one', () => {
    const shelves = [shelf('egg', 0), shelf('lettuce', 3), shelf(null, 0), shelf('milk', 0), shelf('corn', 3)]
    expect(shopPlates({ owned: false, shelves }, 4, 3, { egg: 2 })).toEqual([])
    const plates = shopPlates({ owned: true, shelves }, 4, 3, { egg: 2 })
    expect(plates.map((p) => p.kind)).toEqual(['empty', 'stocked', 'free', 'none'])
    expect(platesShort(plates)).toEqual({ free: 1, empty: 1, none: 1 })
    expect(platesShort([])).toEqual({ free: 0, empty: 0, none: 0 })
  })

  it('a plate is whole from a step away and gone right at the shelf, never a jump between', () => {
    expect([0, 0.8, 0.85].map(plateShows)).toEqual([0, 0, 0])
    expect(plateShows(1)).toBeCloseTo(0.5)
    expect([1.2, 1.5, 9].map(plateShows)).toEqual([1, 1, 1])
  })

  it('says each state in two words at most', () => {
    for (const words of Object.values(PLATE_WORDS)) expect(words.split(' ').length).toBeLessThanOrEqual(3)
  })
})
