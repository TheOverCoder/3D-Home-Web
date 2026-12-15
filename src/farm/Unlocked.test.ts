import { describe, expect, it } from 'vitest'
import { LEVELS } from './data'
import { levelView } from './levelView'
import { opensAt } from './unlocks'
import { DRIVE_OPENS } from './special'
import { SIDE_MOST, UP_MOST, colsSideways, colsUpright } from './Unlocked'
import { xpAt } from './xp'

// "Unlocked!" and the level card's row (src/farm/Unlocked.tsx, src/farm/levelView.ts): the cards' rows fit a phone,
// and the level card carries what the next level opens.

describe('what a level opens, shown', () => {
  it('rows of cards: three at most upright (four as two and two, seven in three rows), a level’s all in one row sideways', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(colsUpright)).toEqual([1, 2, 3, 2, 3, 3, 3])
    expect([1, 2, 6, 7, 9].map(colsSideways)).toEqual([1, 2, 6, 7, 7])
    // every level of the table fits a phone: rows of three at most and three rows at most upright, one row sideways;
    // and only the two levels driving opens at deal seven (a level's most: a row for an eighth card would not fit)
    const seven: number[] = []
    for (let level = 2; level <= LEVELS.max; level++) {
      const n = opensAt(level).length
      if (!n) continue
      expect(colsUpright(n), `level ${level}`).toBeLessThanOrEqual(UP_MOST)
      expect(Math.ceil(n / colsUpright(n)), `level ${level}`).toBeLessThanOrEqual(n > 6 ? 3 : 2)
      expect(Math.ceil(n / colsSideways(n)), `level ${level}`).toBe(1)
      expect(n, `level ${level}`).toBeLessThanOrEqual(SIDE_MOST)
      if (n > 6) seven.push(level)
    }
    expect(seven).toEqual([DRIVE_OPENS.track, DRIVE_OPENS.special])
  })

  it('the level card carries what the next level opens; none at the top', () => {
    expect(levelView(xpAt(2), 2, undefined, { opens: opensAt(3) }).opens).toEqual(opensAt(3))
    expect(levelView(xpAt(2), 2).opens).toEqual([])
    expect(levelView(xpAt(LEVELS.max), LEVELS.max, undefined, { opens: opensAt(3) }).opens).toEqual([])
  })
})
