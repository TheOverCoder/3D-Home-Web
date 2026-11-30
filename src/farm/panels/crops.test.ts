// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BEDS, CROPS } from '../data'
import { farm, harvestBeds, plant, resetFarm, unlockAll } from '../state'
import { levelPay } from '../testSaves'
import { openFirst } from '../unlockArt'
import { unlockLevel } from '../unlocks'
import { xpAt } from '../xp'
import { cap, cropLock } from './crops'

// What the seed packets and a bed's gear share (./crops.ts; ./Seeds.tsx and ./Bed.tsx draw them): a crop's name as a
// title, and whether its seeds are open — a locked packet shows the level it opens at, and only an open one plants.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
})
afterEach(() => unlockAll(true))

/** The farm at the start of a level, its coins for it already in. */
function reach(level: number) {
  farm.xp.points = xpAt(level)
  farm.xp.paid = level
}
/** The first bed a new farm has built. */
const firstBed = () => farm.beds.findIndex((b, i) => b.built && !BEDS[i].expansion)

describe("a crop's name as a title", () => {
  it('its first letter up, the rest as it is', () => {
    expect([cap('carrots'), cap('sugar cane'), cap('x')]).toEqual(['Carrots', 'Sugar cane', 'X'])
    for (const c of CROPS) expect(cap(c.plural)).toBe(c.plural[0].toUpperCase() + c.plural.slice(1))
  })
})

describe("a crop's seeds", () => {
  it('with everything open (a ?debug page, the tests): every packet is open', () => {
    for (const c of CROPS) expect(cropLock(c), c.id).toBeNull()
  })

  it('with the locks on: a packet not open shows the level it opens at, and only an open one plants, for the price on its packet', () => {
    unlockAll(false)
    farm.coins = 100_000
    const bed = firstBed()
    for (const level of [1, 4, 9, 20]) {
      reach(level)
      for (const c of CROPS) {
        const at = unlockLevel(`crop:${c.id}`)
        expect(cropLock(c), `${c.id} at level ${level}`).toBe(at > level ? at : null)
        const coins = farm.coins
        const paid = farm.xp.paid
        const planted = plant(bed, c.id)
        expect(planted, `${c.id} at level ${level}`).toBe(cropLock(c) === null)
        expect(coins - (farm.coins - levelPay(paid))).toBe(planted ? c.seedCost : 0)
        if (planted) {
          farm.beds[bed].growth = c.growSeconds
          harvestBeds([bed])
          farm.beds[bed].crop = null
        }
      }
    }
  })

  it("the bed's gear lists the open crops first, then the rest by the level they open at", () => {
    unlockAll(false)
    reach(3)
    const shown = openFirst(CROPS, cropLock)
    const locks = shown.map((c) => cropLock(c) ?? 0)
    expect(locks).toEqual([...locks].sort((a, b) => a - b))
    expect(shown.filter((c) => cropLock(c) === null).map((c) => c.id)).toEqual(CROPS.filter((c) => unlockLevel(`crop:${c.id}`) <= 3).map((c) => c.id))
  })
})
