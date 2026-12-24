// Treasure chests on the farm's map: the rules. A chest hides at one of the spots of src/data/chestSpots.ts and waits
// there until it is opened (the action button, beside it); opened, it gives one prize rolled on the farm's dice, and
// another chest appears a while later at a different spot. The farm holds one chest, and one more for each step of the
// `chests` ladder (LADDERS in ./data: bought from the estate agent, four at most). The save keeps where each stands
// (`farm.chests`): a chest never moves until it is opened. Pure: the farm's side is src/farm/state/chests.ts, the chest
// in the world src/farm/Chests.tsx.
//
// Not a coin machine: an opened chest's place stays empty for CHEST.wait seconds of the farm going on (in play and
// while away, as every timer of the farm), so one chest is worth about a minute of a farm's income every three
// quarters of an hour, and all four about a tenth of it (measured with `npm run sim`).

import { CHEST_SPOTS, chestSpot, type ChestSpot } from '../data/chestSpots'
import { PIECES, PIECE_TYPES, type PieceType } from '../home/catalogue'
import { floorCount, isObject, list, num } from '../lib/saved'
import { LADDERS, SELLABLE, produceById, type ProduceId } from './data'
import { SHOP, type ShopKind } from './decor'
import { sized, type Prize } from './prize'
import { randomItem } from './storage'

export const CHEST = {
  /** the seconds from a chest opened to another appearing: three quarters of an hour of the farm going on */
  wait: 2700,
  /** how near (metres, on the ground) a chest starts to glint and can be heard */
  near: 7,
  /** how far from its box the action button offers it */
  reach: 1.1,
  /** how long its opening plays before it is gone (seconds) */
  opening: 2.2,
  /** the dearest piece of the farm's decoration, and of the house's furniture, a chest holds as its everyday piece
   *  (a dearer one is its rare special) */
  decorMost: 260,
  pieceMost: 90,
} as const

/** The chests as saved. */
export interface Chests {
  /** the spots chests stand at now (ids of CHEST_SPOTS), no spot twice */
  at: string[]
  /** the chests on their way: the seconds until each appears (0: at the next moment a spot is free) */
  wait: number[]
  /** the spot emptied last: the next chest never appears there */
  last: string | null
  /** how many were ever opened */
  opened: number
}

/** How many chests the farm holds (standing and on their way) at a level of the `chests` ladder. */
export const chestsMost = (ladder: number) => 1 + Math.max(0, Math.min(LADDERS.chests.levels, Math.floor(ladder) || 0))

/** A new farm's: one chest, at the first spot (no dice: a new farm is the same farm every time). */
export const freshChests = (): Chests => ({ at: [CHEST_SPOTS[0].id], wait: [], last: null, opened: 0 })

/**
 * The chests as saved, for a farm at this level of the ladder: every chest at a spot there is, once, and only where
 * `free` says the ground is still free (a farm's own layout may cover a garden spot: that chest is on its way again,
 * at once); as many as the ladder gives, the missing ones on their way; the waits within the rule's. A save from
 * before the chests gets its first one standing, at the first free spot (no dice).
 */
export function sanitizeChests(raw: unknown, ladder: number, free: (s: ChestSpot) => boolean): Chests {
  const most = chestsMost(ladder)
  if (!isObject(raw)) {
    const first = CHEST_SPOTS.find(free)
    return first ? { at: [first.id], wait: Array(most - 1).fill(0), last: null, opened: 0 } : { at: [], wait: Array(most).fill(0), last: null, opened: 0 }
  }
  const at: string[] = []
  for (const id of list(raw.at)) {
    const s = typeof id === 'string' ? chestSpot(id) : undefined
    if (s && free(s) && !at.includes(s.id) && at.length < most) at.push(s.id)
  }
  const wait = list(raw.wait)
    .slice(0, most - at.length)
    .map((w) => Math.min(CHEST.wait, Math.max(0, num(w, 0))))
  while (at.length + wait.length < most) wait.push(0)
  const last = typeof raw.last === 'string' && chestSpot(raw.last) && !at.includes(raw.last) ? raw.last : null
  // (a chest just emptied was opened)
  return { at, wait, last, opened: Math.max(last === null ? 0 : 1, floorCount(raw.opened)) }
}

/** The spots a new chest may appear at: no chest there, not the one just emptied, its ground free. */
export const openSpots = (c: Chests, free: (s: ChestSpot) => boolean): ChestSpot[] => CHEST_SPOTS.filter((s) => !c.at.includes(s.id) && s.id !== c.last && free(s))

const pick = <T>(rows: readonly T[], random: () => number): T => rows[Math.min(rows.length - 1, Math.floor(random() * rows.length))]

/** Where the next chest appears, on `random` (the farm's dice): any open spot alike; null while there is none. */
export function pickSpot(c: Chests, free: (s: ChestSpot) => boolean, random: () => number): ChestSpot | null {
  const open = openSpots(c, free)
  return open.length ? pick(open, random) : null
}

// ───────────────────────────── what a chest holds ─────────────────────────────

/** What a chest may hold: mostly something modest (coins, a few of a good the farm makes, building materials),
 *  sometimes a piece of decoration for the farm or of furniture for the house, rarely something special. */
export type ChestKind = 'coins' | 'goods' | 'materials' | 'decor' | 'piece' | 'special'
/** Each kind's share, in hundredths (they sum to 100; the unit test rolls them). */
export const CHEST_ODDS: readonly { kind: ChestKind; share: number }[] = [
  { kind: 'coins', share: 40 },
  { kind: 'goods', share: 25 },
  { kind: 'materials', share: 15 },
  { kind: 'decor', share: 10 },
  { kind: 'piece', share: 7 },
  { kind: 'special', share: 3 },
]

/** The kind a roll in [0, 1) gives. */
export function chestKind(r: number): ChestKind {
  let upTo = 0
  for (const o of CHEST_ODDS) {
    upTo += o.share / 100
    if (r < upTo) return o.kind
  }
  return CHEST_ODDS[0].kind
}

/** The coins of a chest of coins: 0.4 to 0.9 of the next level's own (src/farm/prize.ts, `sized`), by a roll. */
export const chestCoins = (level: number, r: number) => sized(0.4 + 0.5 * r, level, 5)
/** How many of a good a chest holds: about half the next level's coins' worth at its fair price, from 1 to 8. */
export const chestGoods = (level: number, good: ProduceId) => Math.min(8, Math.max(1, Math.round(sized(0.5, level) / produceById(good).price)))
/** A special chest's purse: twice the next level's coins. */
export const chestPurse = (level: number) => sized(2, level)

/** What the farm is, for a chest: its level, the goods it has made, and which kinds of its decoration are open. */
export interface ChestFarm {
  level: number
  made: readonly ProduceId[]
  decorOpen: (kind: ShopKind) => boolean
}

const SHOP_KINDS = Object.keys(SHOP) as ShopKind[]
/** The farm's decoration a chest may hold: sold in the edit mode's shop all year (never the season's pieces nor one
 *  only given), no plant and nothing that bears (those are income: the special's), not past CHEST.decorMost. */
export const chestDecor = (open: (kind: ShopKind) => boolean): ShopKind[] =>
  SHOP_KINDS.filter((k) => SHOP[k].tab === 'decor' && !SHOP[k].given && !SHOP[k].season && !SHOP[k].bears && SHOP[k].price <= CHEST.decorMost && open(k))
/** The fruit trees and bushes a special chest may hold: those open at the farm's level. */
export const chestPlants = (open: (kind: ShopKind) => boolean): ShopKind[] => SHOP_KINDS.filter((k) => SHOP[k].tab === 'fruit' && !SHOP[k].given && open(k))
/** The house's pieces a chest may hold: sold in its catalogue, free to stand anywhere (never a fitted one, nor one the
 *  house keeps); `dear`: those past CHEST.pieceMost, the special's. */
export const chestPieces = (dear = false): PieceType[] => PIECE_TYPES.filter((t) => PIECES[t].price > 0 && !PIECES[t].fitted && !PIECES[t].keep && PIECES[t].price > CHEST.pieceMost === dear)

/**
 * What a chest holds, rolled on `random` (the farm's dice) as it opens: its kind by CHEST_ODDS, then what of that
 * kind. A kind the farm has nothing for yet (no good made, no decoration open) is coins instead, so a chest is never
 * empty.
 */
export function rollChest(f: ChestFarm, random: () => number): Prize {
  const kind = chestKind(random())
  const coins = (): Prize => ({ coins: chestCoins(f.level, random()) })
  if (kind === 'goods') {
    const goods = f.made.filter((id) => SELLABLE.includes(id))
    if (!goods.length) return coins()
    const item = pick(goods, random)
    return { item, n: chestGoods(f.level, item) }
  }
  if (kind === 'materials') return { item: randomItem(random), n: 1 + Math.min(2, Math.floor(random() * 3)) }
  if (kind === 'decor') {
    const kinds = chestDecor(f.decorOpen)
    return kinds.length ? { decor: pick(kinds, random) } : coins()
  }
  if (kind === 'piece') return { piece: pick(chestPieces(), random) }
  if (kind === 'special') {
    // a fat purse, a fruit tree or bush for the farm, or a dear piece of furniture for the house: a third each
    const r = random()
    const plants = chestPlants(f.decorOpen)
    if (r < 1 / 3 || (r < 2 / 3 && !plants.length)) return { coins: chestPurse(f.level) }
    return r < 2 / 3 ? { decor: pick(plants, random) } : { piece: pick(chestPieces(true), random) }
  }
  return coins()
}
