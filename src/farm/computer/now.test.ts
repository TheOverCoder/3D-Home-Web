// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PRODUCE, SELLABLE } from '../data'
import { dayNumber } from '../calendar'
import { dateKey } from '../events'
import { moodOf, setMood } from '../mood'
import { priceOf } from '../prices'
import { calendarDay, farm, setDailyClock, setEventClock, setStepAt, unlockAll } from '../state'
import { playedSave, startFrom } from '../testSaves'
import { marketView, pricesNow } from './marketView'
import { computerNow, moodDayNow } from './now'

// The moment the house's computer works its views out at (./now.ts; ./ComputerPanel.tsx gives it to every app, and
// src/home/Computer.tsx draws its screen's index on `moodDayNow`): the farm's own, so that every price it shows is the
// one a sale would take now — with the events off, on another day than the calendar's, or a time away's step.

/** A Wednesday and a Saturday morning (the lucky draw's day), on the device's clock. */
const WEDNESDAY = new Date(2026, 10, 18, 10).getTime()
const SATURDAY = new Date(2026, 10, 21, 10).getTime()
const DAY = 86_400_000

let today: Record<string, unknown>
beforeAll(() => {
  today = playedSave()
})
beforeEach(() => {
  localStorage.clear()
  startFrom(today)
  setDailyClock(() => WEDNESDAY)
})
afterEach(() => {
  setMood(false)
  setEventClock(null)
  setStepAt(null)
  setDailyClock(null)
  unlockAll(true)
})

/** Every good's price on the computer is the one a sale takes now. */
function agrees() {
  const now = computerNow()
  const prices = pricesNow(farm, now)
  for (const p of PRODUCE) expect(prices[p.id], p.id).toBe(priceOf(p.id))
  const v = marketView(farm, now)
  for (const id of SELLABLE) expect(v.goods.find((g) => g.id === id)!.now, id).toBe(priceOf(id))
}

describe("the computer's moment", () => {
  it("with the events off and the mood quiet: today is the calendar's, no events' moment, every mood 1", () => {
    const now = computerNow()
    expect(now.at).toBeNull()
    expect(now.day).toBe(dayNumber(WEDNESDAY))
    expect(now.day).toBe(calendarDay())
    expect(moodDayNow()).toBe(now.day)
    for (const p of PRODUCE) expect(now.mood!(p.id, now.day), p.id).toBe(1)
    agrees()
  })

  it("with the mood on: today's mood and tomorrow's are the calendar's days', and the prices are a sale's", () => {
    setMood(true)
    const now = computerNow()
    for (const id of SELLABLE) {
      expect(now.mood!(id, now.day), id).toBe(moodOf(id, dayNumber(WEDNESDAY)))
      expect(now.mood!(id, now.day + 1), id).toBe(moodOf(id, dayNumber(WEDNESDAY) + 1))
    }
    agrees()
  })

  it("with the events on another day than the calendar's: the mood is the events' day's, shifted to the computer's today; the draw is in", () => {
    setMood(true)
    setEventClock(SATURDAY)
    farm.events = { ...farm.events, draw: { day: dateKey(SATURDAY), goods: ['tomato', 'egg'] } }
    const now = computerNow()
    expect([now.at, now.day, moodDayNow()]).toEqual([SATURDAY, dayNumber(WEDNESDAY), dayNumber(SATURDAY)])
    for (const id of SELLABLE) expect(now.mood!(id, now.day), id).toBe(moodOf(id, dayNumber(SATURDAY)))
    agrees()
    // a time away's step, two days before: that day's mood
    setStepAt(SATURDAY - 2 * DAY)
    expect(moodDayNow()).toBe(dayNumber(SATURDAY) - 2)
    expect(computerNow().mood!('carrot', dayNumber(WEDNESDAY))).toBe(moodOf('carrot', dayNumber(SATURDAY) - 2))
    agrees()
  })

  it('says whether everything is open whatever the level (a ?debug page, the tests): then no good shows a level; locked, those past the level do', () => {
    expect(computerNow().allOpen).toBe(true)
    expect(marketView(farm, computerNow()).goods.every((g) => g.locked === null)).toBe(true)
    unlockAll(false)
    expect(computerNow().allOpen).toBe(false)
    expect(marketView(farm, computerNow()).goods.some((g) => g.locked !== null)).toBe(true)
  })
})
