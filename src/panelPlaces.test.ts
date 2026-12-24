import { describe, expect, it } from 'vitest'
import { DEBTS, PARTS, PLACES, placeOf, placesOf } from '../tests/e2e/39-places'
import { PANEL_KINDS } from './store'

// The panels' spec (tests/e2e/39-panels) comes in three parts, each opening its share of the places: together they open
// every place once, and every debt belongs to a place some part measures.

describe("the panels' spec in its parts", () => {
  it('opens every kind of panel, the top, the modes and the sheets, each in one part', () => {
    expect(PLACES).toEqual(expect.arrayContaining([...Object.keys(PANEL_KINDS), 'top', 'edit mode', 'decorating', 'settings', 'house screen']))
    expect(new Set(PLACES).size).toBe(PLACES.length)
    const dealt = PARTS.map(placesOf)
    expect(dealt.flat().sort()).toEqual([...PLACES].sort())
    // evenly: none has two more than another
    const sizes = dealt.map((p) => p.length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
  })

  it('has debts only for places that are there', () => {
    expect(Object.keys(DEBTS).filter((row) => !(PLACES as string[]).includes(placeOf(row)))).toEqual([])
  })
})
