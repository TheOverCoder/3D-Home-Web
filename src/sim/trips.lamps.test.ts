import { describe, expect, it } from 'vitest'
import { WILDS } from '../farm/wilds'
import { lampsLit, OUT } from './trips'

// The caravan's lamps against their clock, for players of every pace (./trips.ts, `lampsLit`; where they stand:
// src/wilds/places.ts): on every trail one who runs, a third farther than straight, lights them all; one who dawdles
// nearly does.

const seeds = Array.from({ length: 400 }, (_, k) => k * 5_368_709)

describe("the caravan's lamps", () => {
  it('can all be lit at a run, whatever trail the seed lays', () => {
    for (const seed of seeds) {
      const { lit, left } = lampsLit(seed, 1.3, 1.5)
      expect(lit, `seed ${seed}`).toBe(WILDS.lamps)
      expect(left, `seed ${seed}`).toBeGreaterThan(10)
      expect(lampsLit(seed).lit, `seed ${seed}`).toBe(WILDS.lamps)
    }
  })

  it('a dawdler lights most of them, a walker about half: the clock is there to be felt', () => {
    const mean = (detour: number, press: number = OUT.press) => seeds.reduce((n, s) => n + lampsLit(s, detour, press).lit, 0) / seeds.length
    expect(mean(1.7)).toBeGreaterThan(5.5)
    expect(mean(1.7)).toBeLessThan(WILDS.lamps)
    // (walking, not running: 2.3 m a second)
    expect(mean(2.3)).toBeGreaterThan(3)
    expect(mean(2.3)).toBeLessThan(5)
  })
})
