// What is next for this farm, in one line (update-v1/missions/04-first-session.md, Foundation 4; JOURNEY.md fix 7): the
// welcome back's Next row and its button, and the trophy's bubble at the top (./NextRow.tsx, ./nextPress.ts).
// Never empty. Each kind of thing that can be next is a row of NEXT_SOURCES (a mission's new kind is a row): the step a
// new farm is on comes first, then a request that can be filled now, an order packed and ready to send, a goal reached
// and waiting to be claimed;
// else, of the rest, the nearest in minutes of play left (src/farm/economy.ts, incomeAt: coins a minute at the farm's
// level): the goal nearest its count, the next level that opens something, the next big thing to save for. Pure: it
// reads the farm it is given.

import { incomeAt, nextSaving } from './economy'
import { personById } from '../data/people'
import { LADDERS, LEVELS, produceById, type ProduceId } from './data'
import { untilOpen } from './day'
import { currentStep, lineFor, type Pic } from './firstSteps'
import { goalNear, goalsNow, type GoalDef } from './goals'
import { isPlant } from './layout'
import { GOODS, madeBy, type Count } from './measure'
import { canGoNow, isComplete } from './orders'
import { SPECIAL } from './special'
import type { FarmData } from './state'
import { opensAt, unlockName } from './unlocks'
import type { Target } from './walkTargets'
import { statusOf, WILDS } from './wilds'
import { levelOf, xpAt } from './xp'

export type { Pic }

/** What is next: its picture, its words, how far along (have of of), where Go there takes you (a walk; the goals
 *  board; 02's album or season road), and how many minutes of play it is away (0: now). */
export interface NextItem {
  pic: Pic
  words: string
  have?: number
  of?: number
  go?: Target | 'goals' | 'album' | 'road'
  minutes: number
}

export type NextSourceId = 'step' | 'request' | 'order' | 'claim' | 'goal' | 'road' | 'album' | 'unlock' | 'saving' | 'wilds'

/** The kinds that come first whenever they have something, in this order (the step, a request to fill, an order to send, a
 *  goal to claim: each a press away); the rest are ranked by their minutes. */
const FIRST: readonly NextSourceId[] = ['step', 'request', 'order', 'claim']

/** A goal's unit in coins, to tell its minutes of play: a good counted is worth its price (a group, their mean), a sale
 *  a few coins, an order sent a few dozen, a coin itself, a special order delivered or a villager
 *  helped a few orders, a race its time. */
function unitCoins(c: Count): number {
  const mean = (ids: readonly ProduceId[]) => ids.reduce((n, id) => n + produceById(id).price, 0) / Math.max(1, ids.length)
  // (a surprise has no price of its own: it comes with a few sales or orders)
  if ('got' in c && c.got === 'materials') return SURPRISE_COINS
  if ('got' in c) return Math.max(1, mean(typeof c.got === 'string' ? GOODS[c.got] : c.got))
  if ('made' in c) return Math.max(1, mean(madeBy(c.made)))
  if ('stat' in c) return c.stat === 'earned' ? 1 : c.stat === 'sent' ? ORDER_COINS : SALE_COINS
  // (a special order pays as many orders' worth as its row says; a race is a drive of about a minute and a half)
  if ('drove' in c) return c.drove === 'orders' ? ORDER_COINS * SPECIAL.pay : RACE_COINS
  // (a villager pays this many times what an order would)
  if ('wilds' in c && c.wilds === 'helped') return ORDER_COINS * WILDS.pay
  return SALE_COINS
}
/** About what one sale brings, and one order sent (for a goal's minutes only: never a price). */
const SALE_COINS = 3
const ORDER_COINS = 30
/** About the sales it takes for one of them to bring a surprise, in coins (one buyer in a few brings one). */
const SURPRISE_COINS = 24
/** About what the time of one race is worth in coins (for a goal's minutes only: a race pays no such thing). */
const RACE_COINS = 45
/** About how many minutes the way behind an old gate and back takes (what waits there, ranked as a next thing). */
const GATE_MINUTES = 4
/** About how many minutes the walk to what is sold and the card that asks take, once the coins are there: something you
 *  can do now, but not before a goal a moment away. */
const BUY_MINUTES = 1
/** Who sells each of the big things (src/farm/Market.tsx, src/farm/Estate.tsx: their interactables), where the walk goes. */
const SELLER: Record<string, Target> = { market: { id: 'farm-market-manager' }, house: { id: 'farm-estate-agent' } }
/** The orders board (the office's computer): where an order and a request are filled and sent. */
const BOARD: Target = { id: 'farm-office' }
/** XP a minute of play at a level, about (a sale's XP is a fifth of its coins, and the work round it as much again):
 *  for the next level's minutes only. */
const xpPerMinute = (level: number) => incomeAt(level) / 2.5

/** Minutes of play to earn `coins` at the farm's level. */
const minutesFor = (f: FarmData, coins: number) => Math.max(0, coins) / Math.max(1, incomeAt(levelOf(f.xp.points)))

/** Whether a goal can be got on with on this farm: not the bought trees' fruit with none standing, nor what a machine
 *  makes while it is not the farm's (both still stand on the goals board). */
const canStart = (f: FarmData, { count: c }: GoalDef) => ('made' in c ? f.machines[c.made].owned : !('got' in c && c.got === 'fruit') || f.layout.decor.some((d) => isPlant(d.kind)))

/** A goal as a Next row: its picture and words, how far along, and its way there. */
const goalItem = (def: GoalDef & { go?: Target }, have: number, of: number, minutes: number, go?: NextItem['go']): NextItem => ({
  pic: def.pic,
  words: def.say(of),
  have: Math.min(have, of),
  of,
  go: go ?? def.go,
  minutes,
})

/** Each kind of thing that can be next, and what it is for a farm now (null: nothing of that kind). */
export const NEXT_SOURCES: readonly { id: NextSourceId; next: (f: FarmData) => NextItem | null }[] = [
  {
    // the step a new farm is on, as the farmer says it now (its turns), and where a tap on him walks you
    id: 'step',
    next: (f) => {
      const step = currentStep(f.firstSteps)
      if (!step) return null
      const line = lineFor(step, f)
      return { pic: line.pic, words: line.say, go: line.target, minutes: 0 }
    },
  },
  {
    // a neighbour's request pinned above the orders board that can go now: all of it in, or in the stores
    id: 'request',
    next: (f) => {
      const o = f.requests.find((r) => canGoNow(r, f.inv))
      return o ? { pic: { art: 'clipboard' }, words: `${o.from ? `${personById(o.from).name}’s` : 'A neighbour’s'} request can go now`, go: BOARD, minutes: 0 } : null
    },
  },
  {
    // an order whose goods are all packed: only Send is left
    id: 'order',
    next: (f) => (f.orders.some((s) => 'order' in s && isComplete(s.order)) ? { pic: { art: 'tractor' }, words: 'Send the order you packed', go: BOARD, minutes: 0 } : null),
  },
  {
    // a goal reached and waiting: the board opens to claim it
    id: 'claim',
    next: (f) => {
      const g = goalsNow(f).find((x) => x.done)
      return g ? goalItem(g.def, g.target, g.target, 0, 'goals') : null
    },
  },
  {
    // the goal nearest its count, in minutes of play
    id: 'goal',
    next: (f) => {
      let best: NextItem | null = null
      const level = levelOf(f.xp.points)
      for (const g of goalsNow(f)) {
        // (never one whose thing has not opened yet: a special order before its level would be a dead end)
        if (!goalNear(g) || (g.def.from ?? 1) > level || !canStart(f, g.def)) continue
        const minutes = minutesFor(f, (g.target - g.have) * unitCoins(g.def.count))
        if (!best || minutes < best.minutes) best = goalItem(g.def, g.have, g.target, minutes)
      }
      return best
    },
  },
  {
    // the next level that opens something, and what it is named for: a new way to play (driving: the race, special
    // orders; the old gates) before a thing to buy, else the first thing it opens
    id: 'unlock',
    next: (f) => {
      const now = levelOf(f.xp.points)
      for (let level = now + 1; level <= LEVELS.max; level++) {
        const opens = opensAt(level)
        if (!opens.length) continue
        return {
          pic: { art: 'glowing-star' },
          words: `Level ${level}: ${unlockName(opens.find((id) => id.startsWith('drive:') || id.startsWith('gate:')) ?? opens[0])}`,
          minutes: Math.max(0, xpAt(level) - f.xp.points) / Math.max(1, xpPerMinute(now)),
        }
      }
      return null
    },
  },
  {
    // what waits behind the old gates: a villager whose request the stores can fill now, else the glades that are ripe
    // (no walk of its own: the gates are the scene's, the card behind each says the rest)
    id: 'wilds',
    next: (f) => {
      if (levelOf(f.xp.points) < WILDS.opens) return null
      const w = statusOf(f.wilds, f.inv)
      if (w.canGive) return { pic: { art: 'house' }, words: 'A villager asks for what you have', minutes: GATE_MINUTES }
      if (w.ripe) return { pic: { art: 'basket' }, words: 'Your wild glades are ripe', have: w.ripe, of: f.wilds.spots.length, minutes: GATE_MINUTES }
      return null
    },
  },
  {
    // the next big thing the coins are saved for (the shop, the house); the coins there, buying it, where it is sold: the
    // shop once the manager pays his best rate (its card says the same), the house once the agent is at his desk
    id: 'saving',
    next: (f) => {
      const s = nextSaving(f)
      if (s && s.have >= s.of) {
        const buy = { go: SELLER[s.id], minutes: BUY_MINUTES + (s.id === 'house' ? untilOpen('estate', f.day.t) / 60 : 0) }
        if (s.id === 'market' && f.ladders.rate < LADDERS.rate.levels)
          return { pic: { art: 'office-worker' }, words: 'Get the manager’s best rate', have: f.ladders.rate, of: LADDERS.rate.levels, ...buy }
        return { pic: { art: s.art }, words: `Buy the ${s.name.toLowerCase()}`, ...buy }
      }
      return s ? { pic: { art: s.art }, words: `Save for the ${s.name.toLowerCase()}`, have: s.have, of: s.of, minutes: minutesFor(f, s.of - s.have) } : null
    },
  },
]

/** When there is nothing at all (never, while goals' ladders never end): plant something. */
const ANYTHING: NextItem = { pic: { art: 'seedling' }, words: 'Plant something new', go: { bed: ['empty'] }, minutes: 0 }

/** What is next for a farm, and which kind of row it is (the welcome back's Go there follows the step's walk). */
export function pickNext(f: FarmData, o: { steps?: boolean } = {}): { id: NextSourceId | null; item: NextItem } {
  const steps = o.steps ?? true
  const found = NEXT_SOURCES.filter((s) => steps || s.id !== 'step').map((s) => ({ id: s.id, item: s.next(f) }))
  for (const id of FIRST) {
    const hit = found.find((x) => x.id === id && x.item)
    if (hit?.item) return { id, item: hit.item }
  }
  let best: { id: NextSourceId; item: NextItem } | null = null
  for (const x of found) if (x.item && !FIRST.includes(x.id) && (!best || x.item.minutes < best.item.minutes)) best = { id: x.id, item: x.item }
  return best ?? { id: null, item: ANYTHING }
}

/**
 * What is next for a farm: the step it is on (`steps`: whether they run on this page; quiet where the game is tested),
 * else a request that can be filled now, else a goal to claim; else the nearest of the rest in minutes of play. Never
 * empty.
 */
export const nextUp = (f: FarmData, o: { steps?: boolean } = {}): NextItem => pickNext(f, o).item
