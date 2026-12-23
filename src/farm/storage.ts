import { coinSum, coinWords } from '../ui/coinSum'
import { ITEMS, ITEM_ODDS, MAKE_ROOM, PRODUCE, STORES, storeCapacity, storeOf, upgradeCoins, upgradeCost, type ItemId, type ProduceId, type StoreId } from './data'

// The silo and the barn as numbers: what each holds, how much room is left, what its next level costs, and the
// surprises (a building material) a harvest, an animal, a buyer or an order brings. Plain arithmetic on the farm's
// goods (src/farm/state.ts keeps them in `farm.inv`, the one record of goods; this never changes them), so the
// tests reach it without a farm.

/** The goods each building keeps. */
export const STORE_GOODS: Record<StoreId, ProduceId[]> = {
  silo: PRODUCE.filter((p) => storeOf(p.id) === 'silo').map((p) => p.id),
  barn: PRODUCE.filter((p) => storeOf(p.id) === 'barn').map((p) => p.id),
}

/** How many goods a building holds now. */
export const usedIn = (inv: Record<ProduceId, number>, store: StoreId) => STORE_GOODS[store].reduce((n, id) => n + (inv[id] ?? 0), 0)

/** How many more it takes: none once it is full (an older save over the limit keeps what it has, and takes no more
 *  until there is room). */
export const roomIn = (inv: Record<ProduceId, number>, levels: Record<StoreId, number>, store: StoreId) => Math.max(0, storeCapacity(levels[store]) - usedIn(inv, store))

/** What the next level of a building costs: as many of each of its three materials as the level it is at, and its
 *  coins (upgradeCoins). */
export function nextLevel(store: StoreId, level: number) {
  const n = upgradeCost(level)
  return { level: level + 1, capacity: storeCapacity(level + 1), coins: upgradeCoins(level), needs: STORES[store].materials.map((item) => ({ item, count: n })) }
}

/** Whether there is enough of every material for the next level. */
export const hasMaterials = (inv: Record<ProduceId, number>, store: StoreId, level: number) => nextLevel(store, level).needs.every((n) => inv[n.item] >= n.count)

/** Whether there is enough of every material and the coins for the next level. */
export const canUpgrade = (inv: Record<ProduceId, number>, coins: number, store: StoreId, level: number) => coins >= upgradeCoins(level) && hasMaterials(inv, store, level)

/** One of the six materials, each as likely. */
export const randomItem = (random: () => number): ItemId => ITEMS[Math.min(ITEMS.length - 1, Math.floor(random() * ITEMS.length))]

/** The surprises from `chances` tries at `odds` each: a material for every one that comes up (five eggs, five tries:
 *  two can come up). */
export function rollItems(chances: number, odds: number, random: () => number): ItemId[] {
  const out: ItemId[] = []
  for (let k = 0; k < chances; k++) if (random() < odds) out.push(randomItem(random))
  return out
}

/** Does a buyer (or an order) come with a surprise: one in two. */
export const bringsSurprise = (random: () => number, odds: number = ITEM_ODDS.buyer) => random() < odds

/** What *Make room* says where its price would be when what it clears comes to nothing (a few cheap goods at
 *  MAKE_ROOM.pct): never a zero. */
export const CLEARS_WORDS = 'Clears space'

/** What *Make room* does, for a screen reader: what it sells for and what that is worth, or only that it clears. */
export const makeRoomWords = ({ coins, worth }: { coins: number; worth: number }) =>
  coins > 0 ? `sell what nobody wants for ${coinWords(coins)}, ${MAKE_ROOM.pct}% of the ${coinSum(worth)} it is worth` : 'clear what nobody wants, for no coins'
