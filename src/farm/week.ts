// The farm's week as the page shell needs it (src/ui/Loading.tsx tells what is on before any of the farm's code is
// there): each event's row and the times it falls on, by the device's own calendar, and the words its hours are said in.
// ./events.ts hands them on with what the farm does with them (the record, the lucky draw, what each rule asks). Light:
// nothing of the farm's tables. The rows can be changed within bounds (the admin dashboard, `?admin`: an event turned
// off, its weekdays, its hours, its strength; `setEvent`, `applyEvents`, `eventChanges`): every reader asks EVENTS, so
// the loading screen, the news and the farm's rules follow the same rows, and a row's words are written for its strength.

import type { ArtId } from '../ui/art'
import { isRecord } from '../lib/saved'
import { dateKey } from './calendar'

export type EventId = 'market' | 'delivery' | 'harvest' | 'gifts' | 'rush' | 'lucky'
/** What an event changes: the drawn goods' price, the gifts a sale brings, how often buyers come, how fast crops grow,
 *  how fast machines work, a special order's tip. */
export type Boost = 'draw' | 'gifts' | 'buyers' | 'crops' | 'machines' | 'tips'

export interface EventDef {
  name: string
  /** what it does, in one line (written for its strength: "twice as fast") */
  say: string
  /** the same in a few words, on a chip ("×2 growth") */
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
  /** turned off (the admin dashboard): it never falls, and nothing tells of it */
  off: boolean
}

/** A strength as words: 2 "twice", 3 "three times", 1.5 "1.5 times". */
const TIMES_WORDS: Record<number, string> = { 2: 'twice', 3: 'three times', 4: 'four times', 5: 'five times' }
export const timesWords = (times: number) => TIMES_WORDS[times] ?? `${times} times`
/** A price so many times over: 2 "double", 3 "triple", 2.5 "×2.5". */
const foldWords = (times: number) => (times === 2 ? 'double' : times === 3 ? 'triple' : `×${times}`)

/** A row as the game has it: its words written for whatever strength it has (`say`), its chip's noun (`what`). */
interface EventRow extends Omit<EventDef, 'say' | 'chip' | 'off'> {
  say: (times: number) => string
  what: string
}

/** The week as the game has it: Monday's and Sunday's market, Tuesday's delivery day, Wednesday's harvest festival,
 *  Thursday's gifts, Friday evening's machine rush, Saturday's lucky draw. */
const ROWS = {
  market: { name: 'Market day', say: (t) => `Buyers come to the gate ${timesWords(t)} as often.`, what: 'buyers', art: 'people-queue', days: [1, 0], from: 8, to: 20, boost: 'buyers', times: 2 },
  delivery: { name: 'Delivery day', say: (t) => `A special order's tip is paid ${timesWords(t)} over.`, what: 'tips', art: 'tractor', days: [2], from: 0, to: 24, boost: 'tips', times: 2 },
  harvest: { name: 'Harvest festival', say: (t) => `Every crop grows ${timesWords(t)} as fast.`, what: 'growth', art: 'ear-of-corn', days: [3], from: 0, to: 24, boost: 'crops', times: 2 },
  gifts: { name: 'Gift day', say: (t) => `Every gift a buyer or an order brings comes ${timesWords(t)}.`, what: 'gifts', art: 'wrapped-gift', days: [4], from: 0, to: 24, boost: 'gifts', times: 2 },
  rush: { name: 'Machine rush', say: (t) => `Every machine works ${timesWords(t)} as fast.`, what: 'machines', art: 'high-voltage', days: [5], from: 16, to: 24, boost: 'machines', times: 2 },
  lucky: { name: 'Lucky draw', say: (t) => `Draw two goods: they sell for ${foldWords(t)} all day.`, what: 'prices', art: 'four-leaf-clover', days: [6], from: 0, to: 24, boost: 'draw', times: 2 },
} as const satisfies Record<EventId, EventRow>
export const EVENT_IDS = Object.keys(ROWS) as EventId[]

// ───────────────────────────── a row changed (the admin dashboard) ─────────────────────────────

/** What may be changed of a row: turned off, its weekdays, its hours, its strength. */
export interface EventChange {
  off?: boolean
  days?: number[]
  from?: number
  to?: number
  times?: number
}
export type EventChanges = Partial<Record<EventId, EventChange>>

/** A strength's bounds: from one step over nothing (an event that changes nothing is turned off instead) to `most`,
 *  in halves; the gifts in whole numbers (a gift comes a whole number of times). */
export const TIMES_MOST = 5
export const timesStep = (boost: Boost) => (boost === 'gifts' ? 1 : 0.5)
export const timesLeast = (boost: Boost) => 1 + timesStep(boost)

const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

/** The row of `id` as the game has it with a change put in, each part within its bounds; a part that cannot be read is
 *  the game's own: weekdays 0–6, each once and at least one; whole hours from 0–23 to 1–24, the end after the start
 *  (else the game's hours, both); a strength between its bounds, on its step. */
function rowWith(id: EventId, change: EventChange): EventDef {
  const row: EventRow = ROWS[id]
  const given = Array.isArray(change.days) ? [...new Set(change.days.filter((d) => whole(d) && d >= 0 && d <= 6))] : []
  const days = given.length ? given : [...row.days]
  let from = whole(change.from) ? Math.min(23, Math.max(0, change.from)) : row.from
  let to = whole(change.to) ? Math.min(24, Math.max(1, change.to)) : row.to
  if (to <= from) [from, to] = [row.from, row.to]
  const step = timesStep(row.boost)
  const asked = typeof change.times === 'number' && Number.isFinite(change.times) ? change.times : row.times
  const times = Math.min(TIMES_MOST, Math.max(timesLeast(row.boost), Math.round(asked / step) * step))
  return { name: row.name, say: row.say(times), chip: `×${times} ${row.what}`, art: row.art, days, from, to, boost: row.boost, times, off: change.off === true }
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((d) => b.includes(d))

/** What a row differs by from the game's own (nothing: an empty change). */
function changeOf(id: EventId, e: EventDef): EventChange {
  const row = ROWS[id]
  const out: EventChange = {}
  if (e.off) out.off = true
  if (!sameDays(e.days, row.days)) out.days = [...e.days].sort((a, b) => a - b)
  if (e.from !== row.from || e.to !== row.to) [out.from, out.to] = [e.from, e.to]
  if (e.times !== row.times) out.times = e.times
  return out
}

/** The week's rows as they are now: the game's own, with what the admin dashboard changed (every reader asks here). */
export const EVENTS = Object.fromEntries(EVENT_IDS.map((id) => [id, rowWith(id, {})])) as Record<EventId, EventDef>
export const eventById = (id: EventId): EventDef => EVENTS[id]
/** A row as the game has it, whatever was changed. */
export const eventStart = (id: EventId): EventDef => rowWith(id, {})

/** A set of changes read safely (a document from another version, a paste): only the game's events, only what may be
 *  changed, each part within its bounds; a row that says nothing new is left out. */
export function readEventChanges(raw: unknown): EventChanges {
  const out: EventChanges = {}
  if (!isRecord(raw)) return out
  for (const id of EVENT_IDS) {
    const r = raw[id]
    if (!isRecord(r)) continue
    const change = changeOf(id, rowWith(id, r as EventChange))
    if (Object.keys(change).length) out[id] = change
  }
  return out
}

// the edges are on whole hours: what is on is the same for a whole minute (asked every frame), until a row changes
let memo: { minute: number; list: Occurrence[] } | null = null

/** One row put as `row` says, in place: whoever holds it sees the change. */
function put(id: EventId, row: EventDef) {
  Object.assign(EVENTS[id], row)
  memo = null
}

/** The whole week from a set of changes: each row the game's own with its change (a row not named: the game's own
 *  again). How many rows differ now. */
export function applyEvents(changes: unknown): number {
  const safe = readEventChanges(changes)
  for (const id of EVENT_IDS) put(id, rowWith(id, safe[id] ?? {}))
  return Object.keys(safe).length
}

/** One row changed, over what was changed of it before (within the bounds, as every change). */
export function setEvent(id: EventId, change: EventChange) {
  put(id, rowWith(id, { ...changeOf(id, EVENTS[id]), ...change }))
}

/** What differs from the game's own week: event → its change (JSON, to keep). */
export function eventChanges(): EventChanges {
  const out: EventChanges = {}
  for (const id of EVENT_IDS) {
    const change = changeOf(id, EVENTS[id])
    if (Object.keys(change).length) out[id] = change
  }
  return out
}

/** Every row as the game has it (one row: only that one). */
export function resetEvents(id?: EventId) {
  for (const k of id ? [id] : EVENT_IDS) put(k, rowWith(k, {}))
}

/** One time an event is on: from `start` to `end` (ms), its key the event and the date it begins. */
export interface Occurrence {
  id: EventId
  key: string
  start: number
  end: number
}

/** The event's time on the local day `k` days after the one of `ms`, or null when it does not fall on that weekday (or
 *  is turned off). (The day is counted from its noon: a day of a clock change is still one day.) */
export function occurrenceOn(id: EventId, ms: number, k = 0): Occurrence | null {
  const base = new Date(ms)
  const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k, 12)
  const def = EVENTS[id]
  if (def.off || !def.days.includes(day.getDay())) return null
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), def.from).getTime()
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), def.to).getTime()
  return { id, key: `${id}@${dateKey(start)}`, start, end }
}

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

/** The level an event's own thing opens at, where a level opens it (delivery day's special orders: `DRIVE_OPENS.special`
 *  of ./special.ts, held to it by week.test.ts; written here so the page shell needs none of the farm's rows). */
export const EVENT_LEVEL: Partial<Record<EventId, number>> = { delivery: 8 }

/** What a calendar's page tells of the day of `ms` (the loading screen's): the event on then, until when; else the next
 *  one, on which day and its hours; null with none in the week ahead. A farm at `level` is not told of an event about
 *  what it has not opened yet (the news says when it opens: ./news/view.ts). */
export function dayNote(ms: number, level = Infinity): { id: EventId; on: boolean; when: string; hours: string } | null {
  const open = (o: Occurrence) => (EVENT_LEVEL[o.id] ?? 0) <= level
  const on = activeAt(ms).find(open)
  if (on) return { id: on.id, on: true, when: 'Today', hours: `Until ${hourWords(EVENTS[on.id].to)}` }
  const next = upcoming(ms).find(open)
  return next ? { id: next.id, on: false, when: dayWords(ms, next.start), hours: hoursOf(next.id) } : null
}
