import { farmSound } from '../../audio/sound'
import { rewardSound } from '../../audio/rewardSound'
import { debugSet } from '../../lib/debug'
import { onHere } from '../../lib/quiet'
import { int, isObject, num, seconds } from '../../lib/saved'
import { type ItemId } from '../data'
import { isComplete, makeOrder, orderKey, type Order } from '../orders'
import type { Prize } from '../prize'
import { sized } from '../prize'
import { DRIVE_OPENS, RACE, SPECIAL, medalFor, tipFor, type Medal } from '../special'
import { randomItem } from '../storage'
import { TIMES_MOST } from '../week'
import { levelOf } from '../xp'
import { knownGoods } from './buyers'
import { bump, calendarDay, eventSpeed, farm, levelOpen, putBack, random, save, toast } from './core'
import { orderShares, sold } from './ledger'
import { gainXp } from './levels'
import { foundPrizes, give, rewarded } from './rewards'
import { UNDO_SECONDS, takeAgain } from './orders'
import { gainItems } from './stores'

// Driving, in the save (src/farm/special.ts has the numbers, src/drive the driving): the special order — one on the
// orders board at a time, which only the tractor driven by you delivers — and the race's record. The drive itself is
// the scene's: it tells the farm how it ended (`deliverSpecial` with the seconds it took and the knocks, `failSpecial`,
// `finishRace` with the time), and the farm pays.

/** The special order on the board (null: none now) and the seconds until the next comes (0: one is ready, and comes the
 *  moment the board's place is free); how many were delivered; and how many times over the order on the board pays its
 *  tip (1 with none: delivery day's strength, the most it was while the order waited). */
export interface SpecialState {
  next: number
  order: Order | null
  sent: number
  tips: number
}

/** The race's record: the best time (ms; 0: never finished), the best medal won, how many races were finished, and
 *  the finishes paid on the last day one was (the day's number, and how many). */
export interface RaceState {
  best: number
  medal: Medal
  runs: number
  paidDay: number
  paidN: number
}

declare module './core' {
  interface FarmData {
    /** the special order and its clock (src/farm/special.ts) */
    special: SpecialState
    /** the race's record */
    race: RaceState
  }
}

export const specialFresh = (): SpecialState => ({ next: SPECIAL.every, order: null, sent: 0, tips: 1 })
export const raceFresh = (): RaceState => ({ best: 0, medal: 0, runs: 0, paidDay: 0, paidN: 0 })

/** The special order as saved (a farm from before it: none, the first a whole wait away); its order read as the board's
 *  are (`readOrder`: src/farm/state/save.ts), paid at least once; its tip paid once over unless the save says more (a
 *  save from before delivery day: once), within what an event can be worth. */
export function savedSpecial(raw: unknown, readOrder: (raw: unknown) => Order | null): SpecialState {
  if (!isObject(raw)) return specialFresh()
  const order = raw.order ? readOrder(raw.order) : null
  const tips = order ? Math.min(TIMES_MOST, Math.max(1, num(raw.tips, 1))) : 1
  return { next: seconds(raw.next, SPECIAL.every), order: order ? { ...order, surprise: false } : null, sent: int(raw.sent, 0, 0, Number.MAX_SAFE_INTEGER), tips }
}

/** The race's record as saved (a farm from before it: no race yet). The medal is what the best time earns today. */
export function savedRace(raw: unknown): RaceState {
  if (!isObject(raw)) return raceFresh()
  const best = int(raw.best, 0, 0, 3_600_000)
  const time = best >= RACE.floor ? best : 0
  return { best: time, medal: medalFor(time), runs: int(raw.runs, 0, 0, Number.MAX_SAFE_INTEGER), paidDay: int(raw.paidDay, 0, 0, Number.MAX_SAFE_INTEGER), paidN: int(raw.paidN, 0, 0, RACE.paid) }
}

// ───────────────────────────── the special order ─────────────────────────────

// The special order comes by itself, so it is quiet where the game is tested (src/lib/quiet.ts: under Vitest and in the
// simulation, whose player does not drive, and on a ?debug page unless it says `&special=on`): no clock, no order. A
// test turns it on with `quietSpecial(false)`. What the farm has — an order on the board, the garage — is never hidden.
let quiet = !onHere('special')

/** For the tests: the special orders quiet (true: none comes by itself), or coming as in play (false). */
export function quietSpecial(on: boolean) {
  quiet = on
  bump()
}

/** The special orders have opened (their level, or everything open). */
export const specialOpen = () => levelOpen(DRIVE_OPENS.special)

/** The most an order's coins are ever (the save's limit for one). */
const MOST_PAY = 99_999

/** A new special order: what an order asks at the farm's level, paid `SPECIAL.pay` times over; its materials come with
 *  the delivery, not as an order's surprise. */
function newSpecial(): Order {
  const o = makeOrder(knownGoods(), random, levelOf(farm.xp.points))
  return { id: orderKey(), lines: o.lines, coins: Math.min(MOST_PAY, o.coins * SPECIAL.pay), surprise: false }
}

/** The special order's clock, on the farm's time (a tick, a time away): it counts down while they are open and waits
 *  at nothing; with the board's place free and nothing left on it, the next order comes and the clock starts again. */
export function growSpecial(dt: number) {
  hook()
  raiseTip()
  if (quiet || !specialOpen()) return
  const s = farm.special
  s.next = Math.max(0, s.next - dt)
  if (s.next > 0 || s.order) return
  s.order = newSpecial()
  s.tips = eventSpeed('tips')
  s.next = SPECIAL.every
  bump()
}

/** Delivery day (the week's events: `tips`), judged as every event is (a time away's step at its own time): the order
 *  on the board pays its tip that many times over from then on. It is fixed on the order, never in the drive: it is
 *  raised while the order waits on such a day and never lowered again — a deal made is kept, as the lucky draw's — so
 *  what the plank, the card and the run's chip show is what the delivery pays, whenever it is driven (after a time
 *  away, across midnight). */
function raiseTip() {
  const s = farm.special
  if (!s.order) return
  const now = eventSpeed('tips')
  if (now <= s.tips) return
  s.tips = now
  bump()
}

/** ?debug: `window.__home.special` — the special order now, the tests' switch, Put in, and one put on the board at once (as
 *  its clock would, whatever the switch says). Made on the farm's first frame: the page's hooks are made after this
 *  module loads. */
let hooked = false
function hook() {
  if (hooked || typeof window === 'undefined' || !('__home' in window)) return
  hooked = true
  debugSet('special', {
    now: specialNow,
    quiet: quietSpecial,
    fill: fillSpecial,
    come: () => {
      const was = quiet
      quiet = false
      farm.special.next = 0
      growSpecial(0)
      quiet = was
      return farm.special.order
    },
  })
}

/** The tractor is at home with nothing to load: only then can you take it out (its own trips are never held up). */
export const tractorHome = () => farm.dispatch.trip < 0 && farm.dispatch.waiting === 0

/** An ordinary order's pay for the special order's goods: what its tip is counted from. */
const basePay = (o: Order) => Math.max(1, Math.round(o.coins / SPECIAL.pay))

/** The tip the order on the board pays for a drive of `seconds` (0: the most it can be; no order: nothing), its
 *  delivery day's strength in it. The one sum every place that shows the tip reads — the board's plank and the drive's
 *  card (`specialNow().tip`), the run's chip as it falls — and the one the delivery pays. */
export function specialTip(time: number): number {
  const o = farm.special.order
  return o ? tipFor(basePay(o), time, farm.special.tips) : 0
}

/** The special order as the board draws it: the order (null: none), the seconds to the next, the most its tip can be
 *  (and how many times over it is paid), and whether you can drive it now — or why not. */
export function specialNow(): { open: boolean; order: Order | null; next: number; tip: number; tips: number; full: boolean; drive: 'go' | 'fill' | 'tractor' | null } {
  const o = farm.special.order
  const full = !!o && isComplete(o)
  return { open: specialOpen(), order: o, next: farm.special.next, tip: specialTip(0), tips: farm.special.tips, full, drive: !o ? null : !full ? 'fill' : tractorHome() ? 'go' : 'tractor' }
}

/** Puts into the special order what the silo and the barn have of what it asks for. How many went in. */
export function fillSpecial(): number {
  const o = farm.special.order
  if (!o) return 0
  let n = 0
  for (const l of o.lines) {
    const put = Math.min(l.want - l.have, farm.inv[l.good])
    if (put <= 0) continue
    farm.inv[l.good] -= put
    l.have += put
    n += put
  }
  if (!n) return 0
  bump()
  save()
  return n
}

/** The special order declined last, while it can be had back (as an order of the board: ./orders.ts). */
let declined: { state: SpecialState; next: number; tips: number; order: Order } | null = null

export const canUndoSpecial = () => !!declined && declined.state === farm.special && !farm.special.order && declined.next - farm.special.next < UNDO_SECONDS

/** Puts the special order just declined back on the board, with its tip and what was in it. */
export function undoSpecial(): boolean {
  if (!canUndoSpecial()) return false
  const { order, tips } = declined!
  declined = null
  takeAgain(order)
  farm.special.order = order
  farm.special.tips = tips
  toast('Special order back on the board')
  bump()
  save()
  return true
}

/** Declines the special order: what was put into it goes back to the silo and the barn (even past full), and the next
 *  comes when its clock says. */
export function declineSpecial(): boolean {
  const o = farm.special.order
  if (!o) return false
  const back = o.lines.reduce((n, l) => n + l.have, 0)
  for (const l of o.lines) if (l.have) putBack(l.good, l.have)
  declined = { state: farm.special, next: farm.special.next, tips: farm.special.tips, order: o }
  farm.special.order = null
  farm.special.tips = 1
  toast(back ? `Special order declined · ${back} back in store` : 'Special order declined', back ? o.lines.find((l) => l.have)!.good : undefined)
  farmSound('decline')
  bump()
  save()
  return true
}

/** What a delivery paid: the order's own coins, the tip over them, and the building materials that came with it. */
export interface SpecialPaid {
  coins: number
  tip: number
  items: ItemId[]
  seconds: number
  knocks: number
}

/** The special order delivered, the drive having taken `seconds` with `knocks` on the way: it pays its coins and the
 *  tip the time earned (`specialTip`: what was shown), with building materials (more for a drive with no knock), and XP as any order sent. Null:
 *  there was nothing full to deliver. */
export function deliverSpecial(time: number, knocks = 0): SpecialPaid | null {
  const o = farm.special.order
  if (!o || !isComplete(o) || !Number.isFinite(time) || time < 0) return null
  const tip = specialTip(time)
  const coins = o.coins + tip
  farm.coins += coins
  farm.stats.earned += coins
  farm.stats.sold += o.lines.reduce((n, l) => n + l.want, 0)
  farm.stats.sent += 1
  const items = Array.from({ length: knocks > 0 ? SPECIAL.knocked : SPECIAL.clean }, () => randomItem(random))
  gainItems(items)
  gainXp('order', 1)
  gainXp('sale', coins)
  farm.special.order = null
  farm.special.tips = 1
  farm.special.sent += 1
  const tier = rewarded('order', [{ coins }, ...foundPrizes(items)])
  for (const l of orderShares({ ...o, coins })) sold('order', l.good, l.units, l.coins)
  rewardSound('order', tier)
  bump()
  save()
  return { coins: o.coins, tip, items, seconds: time, knocks }
}

/** The delivery failed (the tractor took too many knocks, or you gave up): the goods are back in the silo and the barn,
 *  even past full, the order stays on the board to fill again, and nothing is paid. How many goods came back (0: there
 *  was no load). */
export function failSpecial(): number {
  const o = farm.special.order
  if (!o) return 0
  let back = 0
  for (const l of o.lines) {
    if (!l.have) continue
    putBack(l.good, l.have)
    back += l.have
    l.have = 0
  }
  if (!back) return 0
  bump()
  save()
  return back
}

// ───────────────────────────── the race ─────────────────────────────

/** The race's record now. */
export const raceNow = (): Readonly<RaceState> => farm.race

/** How a race ended: its time and the medal it earns, the medals won for the first time with it, what it paid, and
 *  whether it is the best time yet. */
export interface RaceResult {
  ms: number
  medal: Medal
  won: Medal[]
  prizes: Prize[]
  xp: number
  best: boolean
}

/** A race finished in `ms`: the record kept, and what it pays — each medal won for the first time (a higher one
 *  brings the lower ones with it), or, for a time inside the bronze, a small prize a few times a day. Null: no race
 *  takes so little. */
export function finishRace(ms: number): RaceResult | null {
  if (!Number.isFinite(ms) || ms < RACE.floor) return null
  // (an hour at most, as the save keeps it: the clock of a race left standing never stops)
  const t = Math.min(3_600_000, Math.round(ms))
  const r = farm.race
  const medal = medalFor(t)
  const level = levelOf(farm.xp.points)
  const today = calendarDay()
  if (r.paidDay !== today) {
    r.paidDay = today
    r.paidN = 0
  }
  const won: Medal[] = []
  for (let m = r.medal + 1; m <= medal; m++) won.push(m as Medal)
  let coins = 0
  let xp = 0
  const items: ItemId[] = []
  for (const m of won) {
    const first = RACE.first[m - 1]
    coins += sized(first.share, level)
    for (let k = 0; k < first.items; k++) items.push(randomItem(random))
    xp += first.xp
  }
  if (!won.length && medal >= 1 && r.paidN < RACE.paid) {
    coins += sized(RACE.again.share, level)
    if (random() < RACE.again.odds) items.push(randomItem(random))
    xp += RACE.again.xp
    r.paidN += 1
  }
  const best = r.best === 0 || t < r.best
  if (best) r.best = t
  r.medal = Math.max(r.medal, medal) as Medal
  r.runs += 1
  const prizes: Prize[] = [...(coins ? [{ coins }] : []), ...foundPrizes(items)]
  for (const item of items) farm.got[item] += 1
  if (prizes.length) rewardSound('race', give(prizes, 'race'))
  const gained = xp ? gainXp('goal', xp) : 0
  bump()
  save()
  return { ms: t, medal, won, prizes, xp: gained, best }
}

/** How a drive ended, as its card tells it (src/farm/drive): a race finished, a special order delivered, or its load
 *  lost (the knocks it took, and how many goods went back to the stores). */
export type DriveResult = ({ what: 'race' } & RaceResult) | ({ what: 'delivered' } & SpecialPaid) | { what: 'failed'; knocks: number; back: number }
