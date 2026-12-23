import { farmSound } from '../../audio/sound'
import { rewardSound } from '../../audio/rewardSound'
import { goodsFx, itemFx } from '../../fx/fx'
import { count, isItem, MAKE_ROOM, storeCapacity, storeOf, STORES, type ItemId, type ProduceId, type StoreId } from '../data'
import { priceOf } from '../prices'
import { canUpgrade, nextLevel, randomItem, roomIn, STORE_GOODS, usedIn } from '../storage'
import { bump, eventSpeed, farm, isSellable, putBack, random, save, toast, type At } from './core'
import { gainXp } from './levels'
import { sold } from './ledger'
import { rewarded } from './rewards'
import { waitingFor } from './ready'
import { coinSum } from '../../ui/coinSum'

// The silo and the barn: how full each is, goods going in while there is room, surprises (always taken in), and
// making a building bigger.

/** A building's level (1: 50 goods). */
export const storeLevel = (id: StoreId) => farm.storage[id]
/** How many goods a building holds at its level. */
export const capacity = (id: StoreId) => storeCapacity(farm.storage[id])
/** How many it holds now. */
export const used = (id: StoreId) => usedIn(farm.inv, id)
/** How many more it takes (none once full). */
export const room = (id: StoreId) => roomIn(farm.inv, farm.storage, id)
/** Room for a good where it is kept. */
export const roomFor = (good: ProduceId) => room(storeOf(good))
/** A building is full. */
export const isFull = (id: StoreId) => room(id) <= 0

const remember = (id: ProduceId) => {
  if (!farm.made.includes(id) && !isItem(id)) farm.made.push(id)
}

/**
 * Puts goods that were collected into their building, as many as it has room for: how many went in. What does not
 * fit is never thrown away: the caller leaves it where it was (on the animal, in the bed, in the machine). Collected
 * at a place in the world (`at`), what went in flies from there to its building's chip, one picture with how many
 * (src/fx/fx.ts, goodsFx).
 */
export function store(id: ProduceId, n: number, at?: At) {
  const k = Math.max(0, Math.min(n, roomFor(id)))
  farm.inv[id] += k
  if (k) remember(id)
  if (k && at) goodsFx(at.x, at.y, at.z, id, k)
  return k
}

/** What the toast says about surprises, after what else it says ("· Surprise: a brick"). */
export const surpriseWords = (items: ItemId[]) => (items.length ? ` · Surprise: ${[...new Set(items)].map((i) => count(i, items.filter((x) => x === i).length)).join(', ')}` : '')

/** Surprises into the barn (always: they are what makes it bigger), each flying up from where it was found to the
 *  barn's chip at the top. */
export function gainItems(items: ItemId[], at?: { x: number; y: number; z: number }) {
  for (const item of items) {
    putBack(item, 1)
    farm.got[item] += 1
  }
  if (!items.length) return
  if (at) items.forEach((item, k) => itemFx(at.x, at.y, at.z, item, k))
  farmSound('surprise')
}

/** The gifts a buyer or an order brings with it, each a building material on the farm's dice: one, two on gift day. */
export const rollGifts = () => Array.from({ length: eventSpeed('gifts') }, () => randomItem(random))

/** The next level of a building: as many of each of its three materials as its level now, and its coins, for 50
 *  more goods. */
export const nextStoreLevel = (id: StoreId) => nextLevel(id, farm.storage[id])
/** The farm has every material and the coins for a building's next level. */
export const canUpgradeStore = (id: StoreId) => canUpgrade(farm.inv, farm.coins, id, farm.storage[id])

/** Makes a building bigger with its materials and its coins (its card asked first): true when it was. */
export function upgradeStore(id: StoreId) {
  if (!canUpgradeStore(id)) return false
  const next = nextStoreLevel(id)
  for (const n of next.needs) farm.inv[n.item] -= n.count
  farm.coins -= next.coins
  farm.storage[id] = next.level
  const place = farm.layout.places[STORES[id].place]
  gainXp('build', 1, { x: place.x, y: 3, z: place.z })
  toast(`${STORES[id].name}: level ${next.level} · room for ${next.capacity}`)
  bump()
  save()
  return true
}

// ───────────────────────────── Make room ─────────────────────────────
// A full silo or barn never stands between the player and what waits (update-v1/JOURNEY.md fix 5, farm-games.md P7):
// one press sells the surplus no buyer in the line and no order wants, just as much as lets what waits go in. It is the
// way out, not the way to sell (the user's decision of 2026-12-14: a full store is meant to bite until it is made
// bigger): it pays MAKE_ROOM.pct of the fair price, the worst price on the farm, and gives no XP. Nothing is lost for
// being away, and the first press of a morning is never a refusal.

/** How many of a good the line at the gate, the orders on the board (the special one too), the neighbours' requests
 *  pinned above it and the village's houses still want. */
export function wanted(good: ProduceId): number {
  let n = 0
  for (const v of farm.visitors) if (v.phase !== 'leaving' && v.want === good) n += v.qty
  for (const slot of farm.orders) if ('order' in slot) for (const l of slot.order.lines) if (l.good === good) n += l.want - l.have
  for (const o of farm.requests) for (const l of o.lines) if (l.good === good) n += l.want - l.have
  for (const l of farm.special.order?.lines ?? []) if (l.good === good) n += l.want - l.have
  for (const h of farm.wilds.houses) for (const l of h.ask?.lines ?? []) if (l.good === good) n += l.want
  return n
}

/** How many of a good the open orders (the special one too) still want, what is not in yet: the sign on whatever sells
 *  that good to someone else (the manager's rows, a place of your shop, a buyer at the gate). */
export function ordersWant(good: ProduceId): number {
  let n = 0
  for (const slot of farm.orders) if ('order' in slot) for (const l of slot.order.lines) if (l.good === good) n += Math.max(0, l.want - l.have)
  for (const l of farm.special.order?.lines ?? []) if (l.good === good) n += Math.max(0, l.want - l.have)
  return n
}

/** What Make room pays for `k` of a good worth `price` each: MAKE_ROOM.pct of it, rounded down to whole coins (as the
 *  manager rounds). */
export const makeRoomPay = (price: number, k: number) => Math.floor((price * k * MAKE_ROOM.pct) / 100)

/** What Make room would sell now in a building: the surplus nobody wants, the biggest first, as much as lets what waits
 *  go in (none while it fits already: ./ready.ts, waitingFor). Each good with how many and what it pays, and the coins:
 *  whole coins, each good's line rounded down (a price may carry a share more: a machine's level, the day's factor);
 *  a few cheap goods may come to nothing. `worth`: what the same goods fetch at their fair price, so the offer can say
 *  what is given up. A building past full (goods back from an order and surprises always go in) sells what it is over
 *  by as well: `room` stops at none, and a press that sold only what waits would leave it as full as it was. */
export function makeRoomPreview(id: StoreId): { goods: { item: ProduceId; count: number; coins: number }[]; coins: number; worth: number } {
  let need = waitingFor(id) - (capacity(id) - used(id))
  const goods: { item: ProduceId; count: number; coins: number }[] = []
  if (need <= 0) return { goods, coins: 0, worth: 0 }
  const spare = STORE_GOODS[id]
    .filter((g) => isSellable(g))
    .map((g) => ({ g, n: farm.inv[g] - wanted(g) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
  let worth = 0
  for (const { g, n } of spare) {
    if (need <= 0) break
    const k = Math.min(n, need)
    goods.push({ item: g, count: k, coins: makeRoomPay(priceOf(g), k) })
    worth += Math.round(k * priceOf(g))
    need -= k
  }
  return { goods, coins: goods.reduce((sum, x) => sum + x.coins, 0), worth }
}

/** Make room: sells, in one press, the surplus of a building that no buyer or order wants, until what waits fits
 *  (makeRoomPreview), at MAKE_ROOM.pct of its fair price. Counted as sold and in the sales book (at its own place
 *  there, never as the manager's), but worth no XP: it is the way out of a full store, not a way to play. The coins (0
 *  too when the goods came to nothing); whether it sold anything is the preview's. */
export function makeRoom(id: StoreId, at?: At): number {
  const { goods, coins } = makeRoomPreview(id)
  if (!goods.length) return 0
  for (const g of goods) farm.inv[g.item] -= g.count
  const units = goods.reduce((n, g) => n + g.count, 0)
  farm.coins = Math.min(Number.MAX_SAFE_INTEGER, farm.coins + coins)
  farm.stats.sold += units
  farm.stats.earned += coins
  const tier = coins > 0 ? rewarded('sale', [{ coins }], at) : null
  for (const g of goods) sold('room', g.item, g.count, g.coins)
  const went = goods.map((g) => count(g.item, g.count)).join(', ')
  toast(`${STORES[id].name}: cleared ${went}${coins > 0 ? ` at ${MAKE_ROOM.pct}% · +${coinSum(coins)} coins` : ''}`, goods[0].item)
  if (tier) rewardSound('sale', tier)
  bump()
  save()
  return coins
}
