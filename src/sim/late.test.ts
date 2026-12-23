// @vitest-environment happy-dom
import { beforeAll, describe, expect, it } from 'vitest'
import { MACHINES } from '../farm/data'
import { jobAdds } from '../farm/economy'
import { lateReport, levelRows, nightAdds, recipeRows } from './late'
import { simulate, type SimRun } from './play'

// The late game's table (./late.ts), read from a short run of a new farm: the sums are the same at any level.

const SPAN = { from: 6, to: 10 }
let run: SimRun
beforeAll(() => {
  run = simulate({ minutes: 0, until: 10, most: 90, seed: 1, wilds: true })
}, 60_000)

describe('the late table', () => {
  it('has a row a level, whose minutes and coins are what the run played', () => {
    const rows = levelRows([run], SPAN)
    expect(rows.map((r) => r.level)).toEqual([6, 7, 8, 9])
    expect(rows.reduce((s, r) => s + r.minutes, 0)).toBeCloseTo(run.levelAt[10]! - run.levelAt[6]!)
    expect(rows.reduce((s, r) => s + r.coins * r.minutes, 0)).toBeCloseTo(run.earnedAt[10]! - run.earnedAt[6]!)
  })

  it('stops at the last level a run finished', () => {
    expect(levelRows([run], { from: 8, to: 40 }).map((r) => r.level)).toEqual([8, 9])
  })

  it('counts what each recipe made and what it brought', () => {
    const cloth = recipeRows([run], SPAN).find((r) => r.recipe.makes === 'cloth')!
    expect(cloth.made).toBe((run.marks[10]!.got.cloth ?? 0) - (run.marks[6]!.got.cloth ?? 0))
    expect(cloth.made).toBeGreaterThan(0)
    expect(cloth.brings).toBeCloseTo((cloth.made * jobAdds(cloth.recipe)) / (run.levelAt[10]! - run.levelAt[6]!))
  })

  it('a night holds no more jobs than a full queue, nor than its hours', () => {
    const [wool, quilt] = ['wool', 'quilt'].map((id) => MACHINES.loom.recipes.find((r) => r.id === id)!)
    expect(nightAdds(wool)).toBe(12 * jobAdds(wool))
    expect(nightAdds(quilt)).toBe(4 * jobAdds(quilt))
  })

  it('tells one row by its unlock first, and refuses one there is not', () => {
    expect(lateReport([run], SPAN, 'recipe:loom:wool').split('\n')[0]).toMatch(/^recipe:loom:wool, level \d+: /)
    expect(() => lateReport([run], SPAN, 'recipe:loom:silk')).toThrow(/no row of UNLOCKS/)
  })
})
