import { afterEach, describe, expect, it } from 'vitest'
import {
  EVENTS,
  EVENT_IDS,
  EVENT_LEVEL,
  TIMES_MOST,
  activeAt,
  applyEvents,
  dayNote,
  dayWords,
  eventById,
  eventChanges,
  eventStart,
  hoursOf,
  occurrenceOn,
  readEventChanges,
  resetEvents,
  setEvent,
  timesLeast,
  timesStep,
  timesWords,
  upcoming,
} from './week'
import { DRIVE_OPENS } from './special'

// The week as the page shell tells it (./week.ts): what a calendar's page says of a day, before the farm's code is there
// (src/ui/Loading.tsx). Times are local: each moment is made from a local date, as the device's clock gives it.

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime()

describe("the calendar page's day", () => {
  it('tells the event on now, until when', () => {
    // Wednesday 25 November 2026: the harvest festival, all day
    expect(dayNote(at(2026, 11, 25, 9))).toEqual({ id: 'harvest', on: true, when: 'Today', hours: 'Until midnight' })
    // Monday at noon: market day, until 20:00
    expect(dayNote(at(2026, 11, 30, 12))).toEqual({ id: 'market', on: true, when: 'Today', hours: 'Until 20:00' })
    // Tuesday: delivery day
    expect(dayNote(at(2026, 11, 24, 8, 10))).toEqual({ id: 'delivery', on: true, when: 'Today', hours: 'Until midnight' })
  })

  it('tells a farm only of what it has opened: delivery day from the level of special orders', () => {
    expect(EVENT_LEVEL.delivery).toBe(DRIVE_OPENS.special)
    // Tuesday: delivery day is on, and the harvest festival comes tomorrow
    const tuesday = at(2026, 11, 24, 8, 10)
    expect(dayNote(tuesday, DRIVE_OPENS.special)?.id).toBe('delivery')
    expect(dayNote(tuesday, DRIVE_OPENS.special - 1)).toEqual({ id: 'harvest', on: false, when: 'Tomorrow', hours: 'All day' })
    // Monday evening: a new farm is told of Wednesday's festival, not of tomorrow's delivery day
    expect(dayNote(at(2026, 11, 23, 21), 1)).toEqual({ id: 'harvest', on: false, when: 'In 2 days', hours: 'All day' })
  })

  it('on a quiet moment, tells what comes next and on which day', () => {
    // Monday evening, the market shut: delivery day tomorrow
    expect(dayNote(at(2026, 11, 23, 21))).toEqual({ id: 'delivery', on: false, when: 'Tomorrow', hours: 'All day' })
    // Monday before the market opens: today, at its hours
    expect(dayNote(at(2026, 11, 30, 7))).toEqual({ id: 'market', on: false, when: 'Today', hours: '8:00 – 20:00' })
    // Friday afternoon: the machine rush this evening
    expect(dayNote(at(2026, 11, 27, 15))).toEqual({ id: 'rush', on: false, when: 'Today', hours: '16:00 – midnight' })
  })

  it('says days and hours as the farm news does', () => {
    expect(dayWords(at(2026, 11, 24, 23), at(2026, 11, 25, 0))).toBe('Tomorrow')
    expect(dayWords(at(2026, 11, 24, 9), at(2026, 11, 27, 16))).toBe('In 3 days')
    expect(hoursOf('lucky')).toBe('All day')
    expect(hoursOf('market')).toBe(`${EVENTS.market.from}:00 – ${EVENTS.market.to}:00`)
  })
})

// The week's rows changed (the admin dashboard, `?admin`): an event turned off, its weekdays, its hours, its strength —
// put in, kept within their bounds, and put back. Every reader asks the same rows: what is on, what is coming, the
// calendar's page and the words.
describe('the week changed by the admin dashboard', () => {
  afterEach(() => resetEvents())
  /** The week as the game has it, row by row (a copy: the rows change in place). */
  const week = () => JSON.parse(JSON.stringify(EVENTS))
  const own = week()

  it("the game's own week: a row each day, Tuesday the delivery day, and each row's words say its strength", () => {
    expect(EVENT_IDS).toEqual(['market', 'delivery', 'harvest', 'gifts', 'rush', 'lucky'])
    expect(EVENTS.delivery).toMatchObject({ name: 'Delivery day', days: [2], from: 0, to: 24, boost: 'tips', times: 2, off: false, chip: '×2 tips' })
    expect(EVENTS.delivery.say).toBe("A special order's tip is paid twice over.")
    // every weekday has its event
    for (let day = 0; day <= 6; day++)
      expect(
        EVENT_IDS.some((id) => EVENTS[id].days.includes(day)),
        `day ${day}`,
      ).toBe(true)
    // the machine rush speeds every machine (src/farm/state/tick.ts: the kitchen's stations too), and says so
    expect(EVENTS.rush.say).toBe('Every machine works twice as fast.')
    for (const id of EVENT_IDS) {
      expect(EVENTS[id].chip, id).toMatch(/^×2 \w+$/)
      expect(EVENTS[id].say, id).toMatch(/twice|double/)
      // short enough for the news's line and the loading calendar's
      expect(EVENTS[id].say.length, id).toBeLessThanOrEqual(52)
      expect(eventById(id)).toBe(EVENTS[id])
      expect(eventStart(id)).toEqual(EVENTS[id])
    }
    expect(eventChanges()).toEqual({})
  })

  it('a change is put in: its days and hours move when it is on and what the calendar tells, its strength the words', () => {
    setEvent('harvest', { days: [3, 6], times: 3 })
    setEvent('rush', { from: 18 })
    expect(EVENTS.harvest).toMatchObject({ days: [3, 6], times: 3, chip: '×3 growth', say: 'Every crop grows three times as fast.' })
    // Saturday 28 November 2026: the festival with the lucky draw
    expect(activeAt(at(2026, 11, 28, 9)).map((o) => o.id)).toEqual(['harvest', 'lucky'])
    // Friday 17:00: the rush not yet on, and told with its new hours
    expect(activeAt(at(2026, 11, 27, 17))).toEqual([])
    expect(hoursOf('rush')).toBe('18:00 – midnight')
    expect(dayNote(at(2026, 11, 27, 17))).toEqual({ id: 'rush', on: false, when: 'Today', hours: '18:00 – midnight' })
    expect(occurrenceOn('rush', at(2026, 11, 27, 12))).toMatchObject({ start: at(2026, 11, 27, 18), end: at(2026, 11, 28, 0) })
    // what differs, as the document keeps it (days in order, hours as a pair)
    expect(eventChanges()).toEqual({ harvest: { days: [3, 6], times: 3 }, rush: { from: 18, to: 24 } })
    // a second change of a row goes over the first, part by part
    setEvent('harvest', { times: 2.5 })
    expect(EVENTS.harvest).toMatchObject({ days: [3, 6], times: 2.5, chip: '×2.5 growth', say: 'Every crop grows 2.5 times as fast.' })
    setEvent('lucky', { times: 3 })
    expect(EVENTS.lucky.say).toBe('Draw two goods: they sell for triple all day.')
    setEvent('lucky', { times: 1.5 })
    expect(EVENTS.lucky.say).toBe('Draw two goods: they sell for ×1.5 all day.')
    expect(timesWords(2)).toBe('twice')
    expect(timesWords(4.5)).toBe('4.5 times')
  })

  it('an event turned off never falls: not on, not coming, not on the calendar; turned on again it is as it was', () => {
    const tuesday = at(2026, 11, 24, 10)
    expect(activeAt(tuesday).map((o) => o.id)).toEqual(['delivery'])
    setEvent('delivery', { off: true })
    expect(EVENTS.delivery.off).toBe(true)
    expect(occurrenceOn('delivery', tuesday)).toBeNull()
    expect(activeAt(tuesday)).toEqual([])
    expect(upcoming(tuesday).map((o) => o.id)).toEqual(['harvest', 'gifts', 'rush', 'lucky', 'market'])
    expect(dayNote(tuesday)).toEqual({ id: 'harvest', on: false, when: 'Tomorrow', hours: 'All day' })
    expect(eventChanges()).toEqual({ delivery: { off: true } })
    setEvent('delivery', { off: false })
    expect(activeAt(tuesday).map((o) => o.id)).toEqual(['delivery'])
    expect(eventChanges()).toEqual({})
    // every one off: nothing to tell
    for (const id of EVENT_IDS) setEvent(id, { off: true })
    expect(dayNote(tuesday)).toBeNull()
  })

  it("every part is kept within its bounds, and what cannot be read is the game's own", () => {
    // a strength: from one step over nothing to the most, on its step (the gifts whole)
    expect(timesLeast('crops')).toBe(1.5)
    expect(timesLeast('gifts')).toBe(2)
    expect(timesStep('gifts')).toBe(1)
    setEvent('harvest', { times: 99 })
    expect(EVENTS.harvest.times).toBe(TIMES_MOST)
    setEvent('harvest', { times: 0 })
    expect(EVENTS.harvest.times).toBe(1.5)
    setEvent('harvest', { times: -4 })
    expect(EVENTS.harvest.times).toBe(1.5)
    setEvent('harvest', { times: 2.74 })
    expect(EVENTS.harvest.times).toBe(2.5)
    setEvent('gifts', { times: 2.6 })
    expect(EVENTS.gifts.times).toBe(3)
    setEvent('gifts', { times: 1 })
    expect(EVENTS.gifts.times).toBe(2)
    for (const bad of [Number.NaN, Infinity, '3' as never, null as never]) {
      setEvent('market', { times: bad })
      expect(EVENTS.market.times).toBe(2)
    }
    // weekdays: 0–6, whole, each once, at least one
    setEvent('market', { days: [1, 1, 5, 7, -1, 2.5, 'x' as never] })
    expect(EVENTS.market.days).toEqual([1, 5])
    setEvent('market', { days: [] })
    expect(EVENTS.market.days).toEqual([1, 0])
    setEvent('market', { days: 'monday' as never })
    expect(EVENTS.market.days).toEqual([1, 0])
    // hours: whole, from 0–23 to 1–24, the end after the start — or the game's hours, both
    setEvent('market', { from: -3, to: 99 })
    expect(EVENTS.market).toMatchObject({ from: 0, to: 24 })
    setEvent('market', { from: 30, to: 24 })
    expect(EVENTS.market).toMatchObject({ from: 23, to: 24 })
    setEvent('market', { from: 12, to: 12 })
    expect(EVENTS.market).toMatchObject({ from: 8, to: 20 })
    setEvent('market', { from: 9.5, to: 21.2 })
    expect(EVENTS.market).toMatchObject({ from: 8, to: 20 })
    // off only by a true
    setEvent('market', { off: 'yes' as never })
    expect(EVENTS.market.off).toBe(false)
    // a row's name, picture and what it changes are never a change's to set
    setEvent('market', { name: 'Free coins', boost: 'draw', art: 'coin' } as never)
    expect(EVENTS.market).toEqual(own.market)
  })

  it("a set of changes from anywhere is read safely: only the game's events, only what may change, nothing that says nothing new", () => {
    expect(readEventChanges(null)).toEqual({})
    expect(readEventChanges([{ off: true }])).toEqual({})
    expect(readEventChanges('harvest')).toEqual({})
    const read = readEventChanges({
      harvest: { times: 40, days: [3], colour: 'red' },
      rush: { from: 16, to: 24, times: 2 },
      gifts: 'off',
      parade: { off: true },
      lucky: { off: true, to: 'late' },
      __proto__: { off: true },
    })
    expect(read).toEqual({ harvest: { times: TIMES_MOST }, lucky: { off: true } })
    // put in whole: a row not named is the game's own again
    setEvent('market', { off: true })
    expect(applyEvents(read)).toBe(2)
    expect(EVENTS.market).toEqual(own.market)
    expect(EVENTS.harvest.times).toBe(TIMES_MOST)
    expect(eventChanges()).toEqual(read)
    // through JSON, as the document keeps it
    const json = JSON.stringify(eventChanges())
    resetEvents()
    expect(applyEvents(JSON.parse(json))).toBe(2)
    expect(eventChanges()).toEqual(read)
    expect(applyEvents('rubbish')).toBe(0)
    expect(week()).toEqual(own)
  })

  it('is put back: one row, or the whole week, exactly as the game has it', () => {
    setEvent('harvest', { days: [0, 1, 2], from: 6, to: 9, times: 4, off: true })
    setEvent('rush', { times: 5 })
    resetEvents('harvest')
    expect(EVENTS.harvest).toEqual(own.harvest)
    expect(eventChanges()).toEqual({ rush: { times: 5 } })
    resetEvents()
    expect(week()).toEqual(own)
    expect(eventChanges()).toEqual({})
    // what is on follows at once (asked every frame: nothing remembered from before the change)
    const friday = at(2026, 11, 27, 17)
    expect(activeAt(friday).map((o) => o.id)).toEqual(['rush'])
    setEvent('rush', { off: true })
    expect(activeAt(friday)).toEqual([])
    resetEvents()
    expect(activeAt(friday).map((o) => o.id)).toEqual(['rush'])
  })
})
