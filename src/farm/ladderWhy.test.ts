// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LADDERS, LADDER_IDS } from './data'
import { BACK_WORDS, ladderWhy } from './ladderWhy'
import { SHOP_LADDERS } from './market'
import { farm, freezeDay, ladderOpen, resetFarm, setHour, unlockAll } from './state'

// Why a ladder's step cannot be bought, on its price button (./ladderWhy.ts): words for exactly the steps the farm's own
// rule (ladderOpen) refuses, never for one at its top or one that only waits for coins.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setHour(12)
})
afterEach(() => unlockAll(true))

describe('why a ladder is shut', () => {
  it('says something for every ladder the farm refuses, and nothing for one it would sell, by day and by night, locked or open', () => {
    for (const open of [true, false])
      for (const hour of [12, 23.5])
        for (const owned of [false, true]) {
          unlockAll(open)
          setHour(hour)
          farm.market.owned = owned
          for (const id of LADDER_IDS) {
            const why = ladderWhy(id)
            expect(why === null, `${id} at ${hour}`).toBe(ladderOpen(id))
            // (a few words: two short lines of a button)
            if (why) expect(why.length, why).toBeLessThanOrEqual(28)
          }
        }
  })

  it('the contractor and the agent by their hours, the manager and the shop by whose it is; coins are not its to say', () => {
    farm.coins = 0
    expect([ladderWhy('stock'), ladderWhy('chests'), ladderWhy('rate'), ladderWhy('group')]).toEqual([null, null, null, 'Buy the shop first'])
    setHour(23.5)
    expect([ladderWhy('stock'), ladderWhy('chests')]).toEqual([BACK_WORDS, 'Opens at 8:00'])
    farm.market.owned = true
    expect(ladderWhy('rate')).toBe('The shop is yours')
    expect(SHOP_LADDERS.map(ladderWhy)).toEqual(SHOP_LADDERS.map(() => null))
  })

  it('a tool waits for its herd, its upgrades for the tool; at its top a ladder says nothing', () => {
    expect(ladderWhy('hens-tool')).toBe('Fill the herd first')
    expect(ladderWhy('hens-hold')).toBe(`${LADDERS['hens-tool'].name} first`)
    expect(ladderWhy('animal-remote')).toBe('Buy a tool first')
    farm.ladders.stock = LADDERS.stock.levels
    setHour(23.5)
    expect(ladderWhy('stock')).toBeNull()
  })
})
