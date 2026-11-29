// The farm's week as the page shell needs it (src/ui/Loading.tsx tells what is on before any of the farm's code is
// there): each event's row and the times it falls on, by the device's own calendar, and the words its hours are said in.
// ./events.ts hands them on with what the farm does with them (the record, the lucky draw, what each rule asks). Pure,
// and light: nothing of the farm's tables.

import type { ArtId } from '../ui/art'
import { dateKey } from './calendar'

export type EventId = 'market' | 'harvest' | 'gifts' | 'rush' | 'lucky'
/** What an event changes: the drawn goods' price, the gifts a sale brings, how often buyers come, how fast crops grow,
 *  how fast machines work. */
export type Boost = 'draw' | 'gifts' | 'buyers' | 'crops' | 'machines'

export interface EventDef {
  name: string
  /** what it does, in one line */
  say: string
  /** the same in a few words, on a chip */
  chip: string
  art: ArtId
  /** the weekdays it falls on, by the device's calendar: 0 Sunday … 6 Saturday */
  days: readonly number[]
  /** its hours on those days, local time, whole hours: from 0–23 to 1–24 (24: midnight), within the day */
  from: number
  to: number
  boost: Boost
  /** how much it multiplies */
  times: number
}

/** The week: Monday's and Sunday's market, Wednesday's harvest festival, Thursday's gifts, Friday evening's machine
 *  rush, Saturday's lucky draw (Tuesday is a quiet day: the news tells what is coming). */
export const EVENTS = {
  market: { name: 'Market day', say: 'Buyers come to the gate twice as often.', chip: '×2 buyers', art: 'people-queue', days: [1, 0], from: 8, to: 20, boost: 'buyers', times: 2 },
  harvest: { name: 'Harvest festival', say: 'Every crop grows twice as fast.', chip: '×2 growth', art: 'ear-of-corn', days: [3], from: 0, to: 24, boost: 'crops', times: 2 },
  gifts: { name: 'Gift day', say: 'Every gift a buyer or an order brings comes twice.', chip: '×2 gifts', art: 'wrapped-gift', days: [4], from: 0, to: 24, boost: 'gifts', times: 2 },
  rush: { name: 'Machine rush', say: 'The mill, the loom and the oven work twice as fast.', chip: '×2 machines', art: 'high-voltage', days: [5], from: 16, to: 24, boost: 'machines', times: 2 },
  lucky: { name: 'Lucky draw', say: 'Draw two goods: they sell for double all day.', chip: '×2 prices', art: 'four-leaf-clover', days: [6], from: 0, to: 24, boost: 'draw', times: 2 },
} as const satisfies Record<EventId, EventDef>
export const EVENT_IDS = Object.keys(EVENTS) as EventId[]
export const eventById = (id: EventId): EventDef => EVENTS[id]

/** One time an event is on: from `start` to `end` (ms), its key the event and the date it begins. */
export interface Occurrence {
  id: EventId
  key: string
  start: number
  end: number
}

/** The event's time on the local day `k` days after the one of `ms`, or null when it does not fall on that weekday. (The
 *  day is counted from its noon: a day of a clock change is still one day.) */
export function occurrenceOn(id: EventId, ms: number, k = 0): Occurrence | null {
  const base = new Date(ms)
  const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k, 12)
  const def = EVENTS[id]
  if (!(def.days as readonly number[]).includes(day.getDay())) return null
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), def.from).getTime()
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), def.to).getTime()
  return { id, key: `${id}@${dateKey(start)}`, start, end }
}

// the edges are on whole hours: what is on is the same for a whole minute (asked every frame)
let memo: { minute: number; list: Occurrence[] } | null = null

/** The events on at a moment (ms, the device's clock), in the order of EVENTS. */
export function activeAt(ms: number): Occurrence[] {
  const minute = Math.floor(ms / 60_000)
  if (memo?.minute === minute) return memo.list
  const list: Occurrence[] = []
  for (const id of EVENT_IDS) {
    const o = occurrenceOn(id, ms)
    if (o && ms >= o.start && ms < o.end) list.push(o)
  }
  memo = { minute, list }
  return list
}

/** The next time of each event that is not on now, within the week ahead, the soonest first. */
export function upcoming(ms: number): Occurrence[] {
  const out: Occurrence[] = []
  for (const id of EVENT_IDS) {
    for (let k = 0; k <= 7; k++) {
      const o = occurrenceOn(id, ms, k)
      if (o && o.start > ms) {
        out.push(o)
        break
      }
    }
  }
  return out.sort((a, b) => a.start - b.start)
}

/** An hour as a clock says it: 8 → "8:00", 24 → "midnight". */
export const hourWords = (h: number) => (h >= 24 ? 'midnight' : `${h}:00`)
/** An event's hours on its day: "All day", "16:00 – midnight". */
export const hoursOf = (id: EventId) => {
  const e = EVENTS[id]
  return e.from === 0 && e.to === 24 ? 'All day' : `${hourWords(e.from)} – ${hourWords(e.to)}`
}

/** Whole local days from the day of `a` to the day of `b`. */
const daysBetween = (a: number, b: number) => {
  const day = (ms: number) => {
    const d = new Date(ms)
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000
  }
  return Math.round(day(b) - day(a))
}
/** A day said from the day of `now`: "Today", "Tomorrow", "In 3 days". */
export const dayWords = (now: number, start: number) => {
  const n = daysBetween(now, start)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`
}

/** What a calendar's page tells of the day of `ms` (the loading screen's): the event on then, until when; else the next
 *  one, on which day and its hours; null with none in the week ahead. */
export function dayNote(ms: number): { id: EventId; on: boolean; when: string; hours: string } | null {
  const on = activeAt(ms)[0]
  if (on) return { id: on.id, on: true, when: 'Today', hours: `Until ${hourWords(EVENTS[on.id].to)}` }
  const next = upcoming(ms)[0]
  return next ? { id: next.id, on: false, when: dayWords(ms, next.start), hours: hoursOf(next.id) } : null
}
