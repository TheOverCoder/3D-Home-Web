// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CORNER_EACH, CORNER_STEPS, CORNER_WHOLE } from '../data/corner'
import { useHome } from '../store'
import { sanitizeCorner } from './corner'
import { cornerDone, farm, freezeDay, resetFarm, resetRewardCounts, rewardCounts, setHour, tendCorner, xpEventCount } from './state'
import { OLD_SAVE, justSaved, savedNow, startFrom } from './testSaves'

// The old corner of the park (src/farm/corner.ts, state/corner.ts): fifteen presses, each forwards; nothing spent, nothing paid.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setHour(12)
  resetRewardCounts()
})
afterEach(() => freezeDay(false))

describe('the old corner', () => {
  it('fifteen presses finish it, a line at the end of each step, and the sixteenth does nothing', () => {
    expect([farm.corner, cornerDone()]).toEqual([0, false])
    for (let k = 1; k <= CORNER_WHOLE; k++) {
      useHome.setState({ toast: null })
      expect(tendCorner()).toBe(true)
      expect(farm.corner).toBe(k)
      expect(useHome.getState().toast?.text).toBe(k % CORNER_EACH ? undefined : CORNER_STEPS[k / CORNER_EACH - 1].done)
    }
    expect(cornerDone()).toBe(true)
    expect(tendCorner()).toBe(false)
    expect(farm.corner).toBe(CORNER_WHOLE)
  })

  it('moves nothing else of the farm: no coins, no XP, no goods, no reward, no count', () => {
    const rest = () => {
      const { corner: _, time: __, ...all } = savedNow()
      return all
    }
    const was = rest()
    const [xp, rewards] = [xpEventCount(), JSON.stringify(rewardCounts())]
    while (tendCorner());
    expect(rest()).toEqual(was)
    expect(xpEventCount()).toBe(xp)
    expect(JSON.stringify(rewardCounts())).toBe(rewards)
  })

  it('the save keeps it; a farm from before it starts at the weeds; what is no count is made one', () => {
    for (let k = 0; k < 7; k++) tendCorner()
    startFrom(justSaved(savedNow()))
    expect(farm.corner).toBe(7)
    startFrom(justSaved(OLD_SAVE))
    expect(farm.corner).toBe(0)
    expect([undefined, null, 'x', NaN, Infinity, -4, 3.9, 99].map(sanitizeCorner)).toEqual([0, 0, 0, 0, 0, 0, 3, CORNER_WHOLE])
  })
})
