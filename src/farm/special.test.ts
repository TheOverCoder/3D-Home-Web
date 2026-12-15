import { describe, expect, it } from 'vitest'
import { LADDERS, GARAGE_LADDERS, TRACTOR_DRIVE, tractorKnocks, tractorTop } from './data'
import { DRIVE_OPENS, MEDAL_NAMES, RACE, SPECIAL, backWords, knocksWords, medalCoins, medalFor, medalTime, raceClock, tipFor, tipWords } from './special'
import { sized } from './prize'

// Driving's numbers (src/farm/special.ts; the tractor's own in src/farm/data.ts): the tip a special order's drive
// earns, the race's medals, and the garage's ladders.

describe('a special order', () => {
  it('pays three times an order, and comes every twenty minutes of the farm', () => {
    expect(SPECIAL.pay).toBe(3)
    expect(SPECIAL.every).toBe(1200)
    expect(DRIVE_OPENS.special).toBeGreaterThan(DRIVE_OPENS.track)
  })

  it('says a tip paid twice over as one: the plank and the card would else show a doubled sum as any other', () => {
    expect(tipWords()).toBe('Tip up to')
    expect(tipWords(1)).toBe('Tip up to')
    expect(tipWords(2)).toBe('×2 tip up to')
    expect(tipWords(2.5)).toBe('×2.5 tip up to')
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
    // paid so many times over (delivery day's strength, kept with the order): the same fall, whole coins, never less
    // than once
    expect(tipFor(100, 0, 2)).toBe(200)
    expect(tipFor(100, (SPECIAL.fast + SPECIAL.slow) / 2, 2)).toBe(100)
    expect(tipFor(100, SPECIAL.slow, 2)).toBe(0)
    expect(tipFor(33, 0, 1.5)).toBe(50)
    expect(tipFor(100, 0, 0)).toBe(100)
    expect(tipFor(100, 0, 1)).toBe(tipFor(100, 0))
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
    expect(raceClock(83_400)).toBe('1:23.4')
    expect(raceClock(59_960)).toBe('1:00.0')
    expect(raceClock(-3)).toBe('0:00.0')
  })

  it('never show a time as a medal’s own when it missed it: the clock rounds up', () => {
    expect(raceClock(83_449)).toBe('1:23.5')
    for (const medal of [1, 2, 3] as const) {
      const asks = medalTime(medal)
      expect(medalFor(asks)).toBe(medal)
      // one and two physics steps over (src/drive/run.ts: sixty a second)
      for (const over of [17, 33]) {
        expect(medalFor(asks + over)).toBe(medal - 1)
        expect(raceClock(asks + over)).not.toBe(raceClock(asks))
      }
    }
  })

  it('count one good and one knock as one', () => {
    expect([backWords(1), backWords(4)]).toEqual(['1 good back in store', '4 goods back in store'])
    expect([knocksWords(1), knocksWords(0), knocksWords(3)]).toEqual(['1 knock left', '0 knocks left', '3 knocks left'])
  })
})

describe('the garage', () => {
  it('makes the tractor faster and stronger a level at a time', () => {
    expect(tractorTop(0)).toBe(TRACTOR_DRIVE.top)
    expect(tractorTop(LADDERS['tractor-speed'].levels)).toBe(TRACTOR_DRIVE.top + LADDERS['tractor-speed'].levels * TRACTOR_DRIVE.topStep)
    expect(tractorKnocks(0)).toBe(TRACTOR_DRIVE.knocks)
    expect(tractorKnocks(LADDERS['tractor-strength'].levels)).toBe(TRACTOR_DRIVE.knocks + LADDERS['tractor-strength'].levels * TRACTOR_DRIVE.knockStep)
  })

  it('sells its ladders at the garage only', () => {
    for (const id of GARAGE_LADDERS) expect(LADDERS[id].at, id).toBe('garage')
  })
})
