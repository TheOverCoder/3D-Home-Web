import { describe, expect, it } from 'vitest'
import { LADDERS, GARAGE_LADDERS, TRACTOR_DRIVE, tractorKnocks, tractorTop } from './data'
import { DRIVE_OPENS, MEDAL_NAMES, RACE, SPECIAL, medalCoins, medalFor, medalTime, raceClock, tipFor } from './special'
import { sized } from './prize'

// Driving's numbers (src/farm/special.ts; the tractor's own in src/farm/data.ts): the tip a special order's drive
// earns, the race's medals, and the garage's ladders.

describe('a special order', () => {
  it('pays three times an order, and comes every twenty minutes of the farm', () => {
    expect(SPECIAL.pay).toBe(3)
    expect(SPECIAL.every).toBe(1200)
    expect(DRIVE_OPENS.special).toBeGreaterThan(DRIVE_OPENS.track)
  })

  it('tips the whole of an order’s pay for a fast drive, nothing for a slow one, and evenly less between', () => {
    expect(tipFor(100, 0)).toBe(100)
    expect(tipFor(100, SPECIAL.fast)).toBe(100)
    expect(tipFor(100, SPECIAL.slow)).toBe(0)
    expect(tipFor(100, SPECIAL.slow + 500)).toBe(0)
    expect(tipFor(100, (SPECIAL.fast + SPECIAL.slow) / 2)).toBe(50)
    // never under nothing, always whole coins, never rising with the time
    let last = Infinity
    for (let s = 0; s <= SPECIAL.slow + 10; s += 0.5) {
      const tip = tipFor(137, s)
      expect(Number.isInteger(tip) && tip >= 0).toBe(true)
      expect(tip).toBeLessThanOrEqual(last)
      last = tip
    }
    expect(tipFor(-5, 0)).toBe(0)
  })

  it('brings more building materials when the tractor took no knock', () => {
    expect(SPECIAL.clean).toBeGreaterThan(SPECIAL.knocked)
    expect(SPECIAL.knocked).toBeGreaterThanOrEqual(1)
  })
})

describe('the race’s medals', () => {
  it('ask less time the better they are, and none is under the floor', () => {
    const [bronze, silver, gold] = RACE.times
    expect(bronze).toBeGreaterThan(silver)
    expect(silver).toBeGreaterThan(gold)
    expect(gold).toBeGreaterThan(RACE.floor)
    expect([medalTime(1), medalTime(2), medalTime(3)]).toEqual([bronze, silver, gold])
  })

  it('go to a time at or under theirs', () => {
    const [bronze, silver, gold] = RACE.times
    expect(medalFor(0)).toBe(0)
    expect(medalFor(bronze + 1)).toBe(0)
    expect(medalFor(bronze)).toBe(1)
    expect(medalFor(silver)).toBe(2)
    expect(medalFor(gold)).toBe(3)
    expect(medalFor(gold - 5000)).toBe(3)
    expect(MEDAL_NAMES[medalFor(silver)]).toBe('Silver')
  })

  it('pay more the better they are, as a share of the next level’s coins', () => {
    for (const level of [5, 12, 30]) {
      expect(medalCoins(1, level)).toBe(sized(RACE.first[0].share, level))
      expect(medalCoins(2, level)).toBeGreaterThan(medalCoins(1, level))
      expect(medalCoins(3, level)).toBeGreaterThan(medalCoins(2, level))
    }
    // a finish after the medals is small beside the bronze
    expect(RACE.again.share).toBeLessThan(RACE.first[0].share)
  })

  it('show a time to the tenth', () => {
    expect(raceClock(0)).toBe('0:00.0')
    expect(raceClock(83_449)).toBe('1:23.4')
    expect(raceClock(59_960)).toBe('1:00.0')
    expect(raceClock(-3)).toBe('0:00.0')
  })
})

describe('the garage', () => {
  it('makes the tractor faster and stronger a level at a time', () => {
    expect(tractorTop(0)).toBe(TRACTOR_DRIVE.top)
    expect(tractorTop(LADDERS['tractor-speed'].levels)).toBe(TRACTOR_DRIVE.top + LADDERS['tractor-speed'].levels * TRACTOR_DRIVE.topStep)
    expect(tractorKnocks(0)).toBe(TRACTOR_DRIVE.knocks)
    expect(tractorKnocks(LADDERS['tractor-strength'].levels)).toBe(TRACTOR_DRIVE.knocks + LADDERS['tractor-strength'].levels * TRACTOR_DRIVE.knockStep)
  })

  it('sells its ladders at the garage only, and has a name for every set of tyres', () => {
    for (const id of GARAGE_LADDERS) expect(LADDERS[id].at, id).toBe('garage')
    expect(TRACTOR_DRIVE.tyres.length).toBe(LADDERS['tractor-tyres'].levels + 1)
  })
})
