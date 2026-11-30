// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SELLER_SPOT } from '../data/dealer'
import { CAR_PAINTS, PAINT_IDS, freshCar, sanitizeCar } from './carPaints'
import { DAY } from './data'
import { buyPaint, carPaintNow, dealerOpen, dealerOpensIn, farm, paintProblem, resetFarm, sellerNow, setHour, unlockAll, wearPaint, xpNow } from './state'
import { savedNow, startFrom } from './testSaves'
import { unlockLevel } from './unlocks'

// Your car's paints (src/farm/carPaints.ts, src/farm/state/car.ts; mission 11 c10): red free and yours; five more at
// 300 to 1,200, opening at levels 16 to 40, bought once (with `build` XP), worn for free; kept in the save.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
})
// (everything is open under Vitest: a test that locks puts it back)
afterEach(() => unlockAll(true))

describe("the car's paints", () => {
  it('red is free and yours; five more at 300 to 1,200, each opening at a level from 16 to 40, dearer each time', () => {
    expect(freshCar()).toEqual({ owned: ['red'], worn: 'red' })
    expect(CAR_PAINTS.red.price).toBe(0)
    const rest = PAINT_IDS.filter((id) => id !== 'red')
    expect(rest.map((id) => CAR_PAINTS[id].price)).toEqual([300, 450, 650, 900, 1200])
    expect(rest.map((id) => unlockLevel(`paint:${id}`))).toEqual([16, 22, 28, 34, 40])
  })

  it('bought once at its price (with XP) and put on; worn again for free; locked or short, nothing changes', () => {
    unlockAll(true)
    farm.coins = 1000
    const xp = xpNow().points
    expect(buyPaint('sky')).toBe(true)
    expect(farm.car).toEqual({ owned: ['red', 'sky'], worn: 'sky' })
    expect(xpNow().points).toBeGreaterThan(xp)
    expect(paintProblem('sky')).toBe('owned')
    expect(buyPaint('sky')).toBe(false)
    const coins = farm.coins
    expect(wearPaint('red')).toBe(true)
    expect(wearPaint('red')).toBe(false)
    expect(wearPaint('plum')).toBe(false)
    expect(farm.coins).toBe(coins)
    farm.coins = 100
    expect(paintProblem('mint')).toBe('coins')
    unlockAll(false)
    expect(paintProblem('plum')).toBe('locked')
  })

  it('kept in the save; a save without it, or a broken one, reads back red, owned and worn', () => {
    unlockAll(true)
    farm.coins = 1000
    buyPaint('mint')
    startFrom(savedNow())
    expect(farm.car).toEqual({ owned: ['red', 'mint'], worn: 'mint' })
    for (const raw of [undefined, null, 'red', { owned: 'all' }, { owned: ['gold', 'mint'], worn: 'gold' }, { owned: [], worn: 'navy' }])
      expect(sanitizeCar(raw).owned[0], JSON.stringify(raw)).toBe('red')
    expect(sanitizeCar({ owned: ['gold', 'mint'], worn: 'gold' })).toEqual({ owned: ['red', 'mint'], worn: 'red' })
    expect(sanitizeCar({ owned: [], worn: 'navy' })).toEqual({ owned: ['red'], worn: 'red' })
  })
})

describe('the paint the car wears', () => {
  it('red on a new farm; a paint bought is worn at once; one owned put on again; kept in the save', () => {
    expect(carPaintNow()).toBe('red')
    farm.coins = 1000
    buyPaint('sky')
    expect(carPaintNow()).toBe('sky')
    wearPaint('red')
    expect(carPaintNow()).toBe('red')
    wearPaint('sky')
    startFrom(savedNow())
    expect(carPaintNow()).toBe('sky')
  })
})

describe("the car dealer's hours", () => {
  const HOUR = DAY.length / 24

  it("open from nine to five, its seller behind the desk; shut, the seconds until it opens on the farm's clock", () => {
    for (const [h, open, until] of [
      [8, false, 1],
      [8.5, false, 0.5],
      [9, true, 0],
      [12, true, 0],
      [16.75, true, 0],
      [17, false, 16],
      [22, false, 11],
      // the small hours: tomorrow's nine
      [24 + 3, false, 6],
    ] as const) {
      setHour(h)
      expect(dealerOpen(), `${h}:00`).toBe(open)
      expect(dealerOpensIn(), `${h}:00`).toBeCloseTo(until * HOUR, 6)
      if (open) expect(sellerNow(), `${h}:00`).toMatchObject({ x: SELLER_SPOT.x, z: SELLER_SPOT.z })
      else expect(sellerNow(), `${h}:00`).toBeNull()
    }
  })
})
