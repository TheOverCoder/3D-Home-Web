// The supermarket's rules (MANAGER, SHOP and LADDERS in ./data; state in src/farm/state.ts): what the manager pays,
// what a place on your shelves sells for, how likely a shopper is to take each unit, and the saved market read back.
// Pure: nothing here changes the farm.

import { MOST, isObject, num } from '../lib/saved'
import { LADDERS, LADDER_IDS, MANAGER, SELLABLE, SHOP, type LadderId, type ProduceId } from './data'
import { priceOf } from './prices'

/** One place on the shelves: its good (kept when it sells out, as a bed keeps its crop), how many units, its price in
 *  percent of the good's fair price. */
export interface Shelf {
  good: ProduceId | null
  units: number
  pct: number
}
/** The market in the save: whether the shop is yours, its shelves (every place there can be; those past the places
 *  open hold nothing), the till (what shoppers paid, waiting at the counter), the seconds to the next visit, and the
 *  seconds until the shop assistant fills another place (0 while he is not hired, and while he waits for work). */
export interface Market {
  owned: boolean
  shelves: Shelf[]
  till: { coins: number; goods: number }
  nextIn: number
  clerkIn: number
}
export const MAX_PLACES = SHOP.places + LADDERS.places.levels

/** What the manager pays, in percent, after `rate` steps of his ladder. */
export const managerPct = (rate: number) => MANAGER.pct + MANAGER.pctStep * rate
/** What he pays for `qty` of a good worth `price` each, at `pct`%: rounded down (a sale of nothing is not offered). */
export const managerPay = (price: number, qty: number, pct: number) => Math.floor((price * qty * pct) / 100)

/** What step `k` of a ladder costs (the first step is k = 0). */
export const ladderPrice = (id: LadderId, k: number) => LADDERS[id].price[0] + LADDERS[id].price[1] * k
/** The ladders of your own shop: none can be climbed before the shop is yours. */
export const SHOP_LADDERS: readonly LadderId[] = ['places', 'group', 'pace', 'depth', 'fame', 'clerk']
/** Saved ladder levels read back: whole numbers from 0 to each ladder's top. Given `owned: false` (the shop is not
 *  yours), the shop's own ladders are 0 too; and a ladder that needs another at its top (a tool's upgrades, the tool)
 *  is 0 while that one is not. */
export function clampLevels(raw: unknown, owned?: boolean): Record<LadderId, number> {
  const r = isObject(raw) ? raw : {}
  const out = {} as Record<LadderId, number>
  for (const id of LADDER_IDS) {
    const v = r[id]
    out[id] = owned === false && SHOP_LADDERS.includes(id) ? 0 : Math.max(0, Math.min(LADDERS[id].levels, Math.floor(num(v, 0))))
  }
  for (const id of LADDER_IDS) {
    const need = LADDERS[id].needs?.ladder
    if (need && out[need] < LADDERS[need].levels) out[id] = 0
  }
  return out
}

/** How many places are open, after `places` steps of that ladder. */
export const placesOpen = (places: number) => SHOP.places + places
/** How many units a place holds, after `depth` steps of that ladder. */
export const placeHolds = (depth: number) => SHOP.units + SHOP.deeper * depth
/** A unit's price on the shelf, at `pct`% of its fair price `price` (at least one coin). */
export const unitPrice = (price: number, pct: number) => Math.max(1, Math.round((price * pct) / 100))
/** A shopper's chance to take a unit priced at `pct`%: SHOP.chance.atMin at the lowest price, falling the same share
 *  for every step up, to SHOP.chance.atMax at the highest. After `fame` steps of that ladder a price is judged as if it
 *  stood SHOP.fame points lower for each (never better than the lowest price's chance). */
export const buyChance = (pct: number, fame = 0) => {
  const { min, max } = SHOP.pct
  const { atMin, atMax } = SHOP.chance
  const s = Math.max(0, Math.min(1, (pct - SHOP.fame * fame - min) / (max - min))) || 0
  return atMin * (atMax / atMin) ** s
}
/** A price in words, by the chance a shopper takes a unit at it: what the place's card and the shop's rows say. */
export type Selling = 'fast' | 'well' | 'slowly' | 'rarely'
export const SELLING: Record<Selling, { from: number; words: string }> = {
  fast: { from: 0.6, words: 'Sells fast' },
  well: { from: 0.35, words: 'Sells well' },
  slowly: { from: 0.15, words: 'Sells slowly' },
  rarely: { from: 0, words: 'Rarely sells' },
}
export const sellingAt = (chance: number): Selling => (chance >= SELLING.fast.from ? 'fast' : chance >= SELLING.well.from ? 'well' : chance >= SELLING.slowly.from ? 'slowly' : 'rarely')
/** Seconds between two places the shop assistant fills, after `clerk` steps of his ladder (0: he is not hired). */
export const clerkEvery = (clerk: number) => (clerk > 0 ? SHOP.clerk.every - SHOP.clerk.faster * (clerk - 1) : 0)
/** The place the shop assistant fills next: of the open places whose good is set, short of `holds` and to spare in the
 *  stores (`spare`: what is there less what the orders want), the emptiest — a sold-out place before one half full —
 *  and of two alike the first. Null: nothing for him to do. */
export function clerkPlace(shelves: readonly Shelf[], open: number, holds: number, spare: (good: ProduceId) => number): number | null {
  let best: number | null = null
  for (let k = 0; k < Math.min(open, shelves.length); k++) {
    const s = shelves[k]
    if (!s.good || s.units >= holds || !(spare(s.good) > 0)) continue
    if (best === null || s.units < shelves[best].units) best = k
  }
  return best
}
/** Seconds between visits after `pace` steps; how many shoppers a visit brings after `group` steps. */
export const shopperEvery = (pace: number) => SHOP.every - SHOP.faster * pace
export const shoppersAtOnce = (group: number) => 1 + group
/** A price in range, on its step. */
export const snapPct = (pct: number) => {
  const { min, max, step, start } = SHOP.pct
  if (!Number.isFinite(pct)) return start
  return Math.max(min, Math.min(max, min + Math.round((pct - min) / step) * step))
}

/** What one shopper buys: every unit on the open places is looked at once and taken with its chance (the farm's dice,
 *  so tests can decide). Returns each place's units taken and the coins they pay. The shelves are not changed here. */
export function rollShopper(shelves: readonly Shelf[], open: number, rand: () => number, fame = 0): { taken: number[]; coins: number; units: number } {
  const taken = shelves.map(() => 0)
  let coins = 0
  let units = 0
  for (let k = 0; k < Math.min(open, shelves.length); k++) {
    const s = shelves[k]
    if (!s.good || s.units <= 0) continue
    const p = buyChance(s.pct, fame)
    for (let u = 0; u < s.units; u++)
      if (rand() < p) {
        taken[k]++
        units++
        coins += unitPrice(priceOf(s.good), s.pct)
      }
  }
  return { taken, coins, units }
}

const emptyShelf = (): Shelf => ({ good: null, units: 0, pct: SHOP.pct.start })
export const freshMarket = (): Market => ({ owned: false, shelves: Array.from({ length: MAX_PLACES }, emptyShelf), till: { coins: 0, goods: 0 }, nextIn: SHOP.every, clerkIn: 0 })

/** The saved market read back: every count whole and every number in range (the two waits as they stood, to the
 *  fraction: cut to whole seconds, each load took up to a second off them); every shelf there can be; a closed place holds
 *  nothing; a shop not yours has empty shelves and an empty till; only goods that sell go on a shelf, no more than a
 *  place holds now; an open place keeps its good and price when sold out; the assistant's wait is no longer than his
 *  round (a save from before him: 0). */
export function sanitizeMarket(raw: unknown, ladders: Record<LadderId, number>): Market {
  const r = (isObject(raw) ? raw : {}) as Partial<Market>
  // a count from 0, its whole part (not a number, or below 0: `d`)
  const int = (v: unknown, d = 0) => (num(v, -1) >= 0 ? Math.min(Math.floor(v as number), MOST) : d)
  // a wait's seconds from 0 (not a number, or below 0: `d`)
  const wait = (v: unknown, d = 0) => (num(v, -1) >= 0 ? (v as number) : d)
  const owned = r.owned === true
  const levels = clampLevels(ladders)
  const open = owned ? placesOpen(levels.places) : 0
  const saved = Array.isArray(r.shelves) ? r.shelves : []
  const shelves = Array.from({ length: MAX_PLACES }, (_, k): Shelf => {
    const s = (saved[k] ?? {}) as Partial<Shelf>
    if (k >= open) return emptyShelf()
    const good = typeof s.good === 'string' && SELLABLE.includes(s.good) ? s.good : null
    return { good, units: good ? Math.min(placeHolds(levels.depth), int(s.units)) : 0, pct: snapPct(typeof s.pct === 'number' ? s.pct : SHOP.pct.start) }
  })
  const till = owned ? { coins: int(r.till?.coins), goods: int(r.till?.goods) } : { coins: 0, goods: 0 }
  const every = shopperEvery(levels.pace)
  return { owned, shelves, till, nextIn: Math.min(every, wait(r.nextIn, every)), clerkIn: owned ? Math.min(clerkEvery(levels.clerk), wait(r.clerkIn)) : 0 }
}
