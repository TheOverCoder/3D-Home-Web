import { sized } from './prize'

// Driving, as the farm's rules have it (src/farm/state/special.ts runs them, src/drive is the driving itself): the levels
// the track and the special orders open at, what a special order pays and how its tip falls with the drive's time, and
// the race's medals and prizes. Pure numbers.

/** The level the car drives to the track from, and the level the orders board's special orders come from (and the
 *  garage opens with them). The one place the two numbers are written: the rules ask them here (`levelOpen`), and
 *  src/farm/unlocks.ts has a row for each at this level, so a level reached deals its card and the level's card lists
 *  it. */
export const DRIVE_OPENS = { track: 5, special: 8 } as const

/**
 * A special order: one comes every `every` seconds of the farm's time (the time away too, as every wait), and waits on
 * the board until it is delivered or declined; the clock goes on meanwhile and stops at nothing, so one more is ready
 * the moment the board's is done — never more: a night away brings two, not a pile. It pays `pay` times an order's pay
 * for the same goods, and a tip of up to `tip` times that pay again: all of it for a drive of `fast` seconds or less,
 * none from `slow` seconds on, falling evenly between (on delivery day, the week's event, the tip is paid twice over). A delivery brings `clean` building materials when the tractor
 * took no knock, `knocked` otherwise.
 */
export const SPECIAL = { every: 1200, pay: 3, tip: 1, fast: 50, slow: 90, clean: 2, knocked: 1 } as const

/** The tip for a drive of `seconds`, on an order whose ordinary pay is `base`: whole coins. `times`: how many times
 *  over the order pays it (delivery day's, kept with the order: src/farm/state/special.ts). */
export function tipFor(base: number, seconds: number, times = 1): number {
  const share = Math.min(1, Math.max(0, (SPECIAL.slow - seconds) / (SPECIAL.slow - SPECIAL.fast)))
  return Math.round(Math.max(0, base) * SPECIAL.tip * share * Math.max(1, times))
}

/** The words before the most a tip can be, on the board's plank and the drive's card: on delivery day (an order whose
 *  tip is paid `times` over) they say so, or a doubled tip would look like any other. */
export const tipWords = (times = 1) => (times > 1 ? `×${times} tip up to` : 'Tip up to')

// ───────────────────────────── the race ─────────────────────────────

export type Medal = 0 | 1 | 2 | 3
export const MEDAL_NAMES = ['No medal', 'Bronze', 'Silver', 'Gold'] as const

/**
 * The race: `laps` of the track against the clock, in your own car (which nothing upgrades: a medal's time is the same
 * for everyone). `times`: the time (ms) each medal asks, bronze, silver, gold; no race counts under `floor` (nobody
 * drives it that fast). A medal won for the first time pays `first`: coins as a share of the next level's own
 * (`sized`), building materials, and XP as so many goals' worth; winning a higher one first pays the lower ones with
 * it. After that a finish inside the bronze time pays `again`, at most `paid` times a day: a race is for the medal and
 * the time, never a way to farm coins.
 */
export const RACE = {
  laps: 2,
  times: [84_000, 72_000, 65_000],
  floor: 45_000,
  paid: 3,
  first: [
    { share: 1, items: 1, xp: 2 },
    { share: 2, items: 2, xp: 3 },
    { share: 4, items: 3, xp: 5 },
  ],
  again: { share: 0.25, odds: 0.5, xp: 1 },
} as const

/** The medal a time earns (ms; 0: none). */
export const medalFor = (ms: number): Medal => (ms <= 0 ? 0 : ms <= RACE.times[2] ? 3 : ms <= RACE.times[1] ? 2 : ms <= RACE.times[0] ? 1 : 0)

/** The time a medal asks (ms). */
export const medalTime = (medal: Exclude<Medal, 0>) => RACE.times[medal - 1]

/** A medal's coins when first won, at a level. */
export const medalCoins = (medal: Exclude<Medal, 0>, level: number) => sized(RACE.first[medal - 1].share, level)

/** A time on the clock, to the tenth: "1:23.4". Rounded up: a step over a medal's time never reads as that time (it
 *  read "Silver!" 1:05.0 over "Gold asks 1:05.0"). */
export function raceClock(ms: number): string {
  const tenths = Math.max(0, Math.ceil(ms / 100))
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`
}

/** A lost load's goods, back in their buildings: "1 good back in store", "4 goods back in store". */
export const backWords = (n: number) => `${n} ${n === 1 ? 'good' : 'goods'} back in store`

/** The knocks a load can still take: "1 knock left", "3 knocks left". */
export const knocksWords = (n: number) => `${n} ${n === 1 ? 'knock' : 'knocks'} left`
