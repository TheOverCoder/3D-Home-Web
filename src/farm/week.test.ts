import { describe, expect, it } from 'vitest'
import { EVENTS, dayNote, dayWords, hoursOf } from './week'

// The week as the page shell tells it (./week.ts): what a calendar's page says of a day, before the farm's code is there
// (src/ui/Loading.tsx). Times are local: each moment is made from a local date, as the device's clock gives it.

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime()

describe("the calendar page's day", () => {
  it('tells the event on now, until when', () => {
    // Wednesday 25 November 2026: the harvest festival, all day
    expect(dayNote(at(2026, 11, 25, 9))).toEqual({ id: 'harvest', on: true, when: 'Today', hours: 'Until midnight' })
    // Monday at noon: market day, until 20:00
    expect(dayNote(at(2026, 11, 30, 12))).toEqual({ id: 'market', on: true, when: 'Today', hours: 'Until 20:00' })
  })

  it('on a quiet moment, tells what comes next and on which day', () => {
    // Tuesday: the quiet day, the festival tomorrow
    expect(dayNote(at(2026, 11, 24, 8, 10))).toEqual({ id: 'harvest', on: false, when: 'Tomorrow', hours: 'All day' })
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
