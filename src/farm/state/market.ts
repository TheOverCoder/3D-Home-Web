import { farmSound } from '../../audio/sound'
import { rewardSound } from '../../audio/rewardSound'
import { coinsFx } from '../../fx/fx'
import { count, LADDERS, MANAGER, SELLABLE, SHED, SHOP, TRACTOR, VISITOR, WALK_Z, type LadderId, type ProduceId } from '../data'
import { priceOf } from '../prices'
import { clerkEvery, clerkPlace, managerPay, managerPct, placeHolds, placesOpen, rollShopper, SHOP_LADDERS, shopperEvery, shoppersAtOnce, snapPct } from '../market'
import { dailyOffers, offersPerDay } from '../contractor'
import { rollLook } from '../../models/look'
import { personLook } from '../../data/people'
import { BROWSE_SPOTS, CAFE_SEATS, checkoutsOpen, CLERK_POST, LOT, MANAGER_SPOT, SCREEN, TILL } from '../../data/market'
import {
  clerkRound,
  endUnseen,
  hallStands,
  laneEnd,
  managerLeaves,
  payPlace,
  scriptSeconds,
  secondsLeft,
  shopperIn,
  shopperOut,
  shopperPay,
  shopperSit,
  stepScript,
  walker,
  type Pose,
} from '../script'
import { randomItem } from '../storage'
import { needsMet } from '../tools'
import { bump, farm, isSellable, levelOpen, putBack, random, save, toast, type At, type Person, type Place, type Walking } from './core'
import { DRIVE_OPENS } from '../special'
import { WILDS } from '../wildsNumbers'
import { gainXp } from './levels'
import { ladderMaxed, ladderNextPrice } from './ladders'
import { rewarded } from './rewards'
import { wanted } from './stores'
import { toolBought } from './producers'
import { AT_CONTRACTOR, contractorDay, contractorHere, forgetContractorWalk } from './contractor'
import { AT_ESTATE, chestAdded, chestStepOpen } from './chests'
import { endRun, houseBought, patienceBought } from './wilds'
import { setLastPhase } from './day'
import { shelfSales, sold } from './ledger'
import { fillPark } from '../parkFill'
import { coinSum } from '../../ui/coinSum'

// The supermarket: selling to the manager, buying his shop, the ladders, your shelves and till, and its people (the
// shoppers, the manager walking out).

/** Where the crystals and the coins fly from: the farm shop's shed, the manager, the computer, the till, the
 *  contractor. */
const AT_SHED: At = { x: SHED.x, y: 1.6, z: SHED.z }
/** The tractor's yard, where the garage's upgrades are bought. */
const AT_YARD: At = { x: TRACTOR.park, y: 1.6, z: TRACTOR.z }
const AT_MANAGER: At = { x: MANAGER_SPOT.x, y: 1.6, z: MANAGER_SPOT.z }
const AT_SCREEN: At = { x: SCREEN.x, y: SCREEN.y, z: SCREEN.z }
const AT_TILL: At = { x: TILL.x, y: TILL.y, z: TILL.z }

/** What the manager pays for the whole stack of a good now (0: he does not buy it, or it comes to nothing). */
export function managerPays(item: ProduceId): number {
  if (farm.market.owned || !isSellable(item)) return 0
  return managerPay(priceOf(item), farm.inv[item], managerPct(farm.ladders.rate))
}

/** Sells him a good's whole stack, without a word: the coins (0: nothing sold). */
function sellManager(item: ProduceId): number {
  const coins = managerPays(item)
  if (!(coins > 0)) return 0
  const qty = farm.inv[item]
  farm.inv[item] = 0
  farm.coins = Math.min(Number.MAX_SAFE_INTEGER, farm.coins + coins)
  farm.stats.sold += qty
  farm.stats.earned += coins
  gainXp('sale', coins, AT_MANAGER)
  sold('manager', item, qty, coins)
  return coins
}

/** Sells the whole stack of a good to the manager (before the shop is yours); the coins paid, 0 when it pays nothing. */
export function sellToManager(item: ProduceId): number {
  const qty = farm.inv[item] ?? 0
  const coins = sellManager(item)
  if (!coins) return 0
  const tier = rewarded('sale', [{ coins }], AT_MANAGER)
  coinsFx(AT_MANAGER.x, AT_MANAGER.z, coins)
  toast(`+ ${coinSum(coins)} coins · ${count(item, qty)}`, item)
  rewardSound('sale', tier)
  bump()
  save()
  return coins
}

/** Sells him every good he pays for; the coins. */
export function sellAllToManager(): number {
  let coins = 0
  let goods = 0
  for (const id of SELLABLE) {
    const qty = farm.inv[id]
    const c = sellManager(id)
    if (c) goods += qty
    coins += c
  }
  if (!coins) return 0
  const tier = rewarded('sale', [{ coins }], AT_MANAGER)
  coinsFx(AT_MANAGER.x, AT_MANAGER.z, coins)
  toast(`+ ${coinSum(coins)} coins · ${goods} ${goods === 1 ? 'good' : 'goods'} to the manager`, 'coin')
  rewardSound('sale', tier)
  bump()
  save()
  return coins
}

/** The shop is for sale: the manager's rate is at its top and it is not yours yet. */
export const marketForSale = () => !farm.market.owned && ladderMaxed('rate')

/** Moves to another map (the farm, the house once it is yours, the track from its level, the worlds behind the old
 *  gates from theirs, and only from the farm: src/wilds); whether you went. The scene follows
 *  `farm.place`: it shows that map and puts you out of the car there (src/data/maps.ts, ARRIVE). */
export function driveTo(to: Place): boolean {
  if (to === farm.place || (to === 'home' && !farm.apartment.owned) || (to === 'track' && !levelOpen(DRIVE_OPENS.track)) || (to === 'wilds' && (farm.place !== 'farm' || !levelOpen(WILDS.opens))))
    return false
  // (leaving the desert in the middle of a challenge: what was found is paid)
  if (farm.wilds.desert.run) endRun()
  farm.place = to
  bump()
  save()
  return true
}

/** Buys the shop from the manager (his rate at its top, MANAGER.shopPrice); whether it was bought. He waves and walks
 *  out, and the computer is yours: the shelves, the till and the shop's own ladders. */
export function buyMarket(): boolean {
  if (!marketForSale() || farm.coins < MANAGER.shopPrice) return false
  farm.coins -= MANAGER.shopPrice
  farm.market.owned = true
  farm.market.nextIn = Math.min(farm.market.nextIn, shopperEvery(farm.ladders.pace))
  leaving = { ...managerStanding(), ...walker(MANAGER_SPOT.x, MANAGER_SPOT.z, MANAGER_SPOT.heading, managerLeaves()), id: MANAGER_ID }
  gainXp('shop', 1, AT_SCREEN)
  toast('The shop is yours', 'convenience-store')
  farmSound('pay')
  bump()
  save()
  return true
}

/** Whether a ladder's next step can be bought now (its place is open, not at its top): the farm shop's once what it
 *  waits for is there (a tool its herd full, a tool's upgrades the tool, the animals' remote a tool; src/farm/tools.ts),
 *  the manager's rate while the shop is not yours, the shop's own once it is (deeper shelves, the shop's name and the
 *  assistant each from the level on its row), the contractor's while he is there. */
export function ladderOpen(id: LadderId): boolean {
  if (ladderMaxed(id)) return false
  if (LADDERS[id].at === 'shop') return needsMet(LADDERS[id].needs, farm)
  // the garage's: from the level the special orders open at
  if (LADDERS[id].at === 'garage') return levelOpen(DRIVE_OPENS.special)
  // the estate agent's (the treasure map): at his desk, each step from its own level
  if (LADDERS[id].at === 'estate') return chestStepOpen()
  // the wilds': once the old gates are open (the big bag, once the first is at its top)
  if (LADDERS[id].at === 'wilds') return levelOpen(WILDS.opens) && needsMet(LADDERS[id].needs, farm)
  if (id === 'rate') return !farm.market.owned
  // the shop's own: once it is yours, the late ones from their level
  if (SHOP_LADDERS.includes(id)) return farm.market.owned && levelOpen(LADDERS[id].level ?? 0)
  return contractorHere()
}

/** Where the crystals of a ladder's step fly from: the one you bought it from (the farm shop's: its shed; the wilds':
 *  no place of the farm's — a card's, from low in the middle). */
function ladderAt(id: LadderId): At | undefined {
  const at = LADDERS[id].at
  if (at === 'wilds') return undefined
  if (at === 'estate') return AT_ESTATE
  if (at === 'garage') return AT_YARD
  if (at === 'shop') return AT_SHED
  return id === 'rate' ? AT_MANAGER : SHOP_LADDERS.includes(id) ? AT_SCREEN : AT_CONTRACTOR
}

/** Buys a ladder's next step (its card asked first); whether it was bought. It works at once: a busier shop's next
 *  visit comes no later than the new wait, more pieces bring one more today, a better deal is the price from now on. */
export function buyLadder(id: LadderId): boolean {
  const price = ladderNextPrice(id)
  if (!ladderOpen(id) || farm.coins < price) return false
  // today's pieces as they were before this step (one more is added to them below)
  if (id === 'stock') contractorDay()
  farm.coins -= price
  farm.ladders[id] += 1
  if (LADDERS[id].tool?.part === 'tool') toolBought(LADDERS[id].tool.kind)
  if (id === 'pace') farm.market.nextIn = Math.min(farm.market.nextIn, shopperEvery(farm.ladders.pace))
  // the assistant starts at once, and a quicker one never waits longer than his new round
  if (id === 'clerk') farm.market.clerkIn = farm.ladders.clerk === 1 ? 0 : Math.min(farm.market.clerkIn, clerkEvery(farm.ladders.clerk))
  if (id === 'chests') chestAdded()
  if (id === 'village') houseBought()
  if (id === 'patience') patienceBought()
  if (id === 'stock') {
    // the piece most wanted that he has not brought today (or any)
    const offered = farm.contractor.offers.map((o) => o.item)
    farm.contractor.offers.push({ item: dailyOffers(farm, offersPerDay(farm.ladders.stock), random).find((m) => !offered.includes(m)) ?? randomItem(random), sold: false })
  }
  gainXp('build', 1, ladderAt(id))
  toast(`${LADDERS[id].name}: ${LADDERS[id].say(farm.ladders[id])}`)
  bump()
  save()
  return true
}

/** How many places on the shelves are open now, and how many units each holds. */
export const placesNow = () => placesOpen(farm.ladders.places)
export const holdsNow = () => placeHolds(farm.ladders.depth)
/** How many open places have no good set yet. */
export const freePlaces = () => (farm.market.owned ? farm.market.shelves.slice(0, placesNow()).filter((s) => !s.good).length : 0)
/** A place of your shop that is open (the shop yours, the place one of those its ladder opened). */
const openPlace = (k: number) => farm.market.owned && Number.isInteger(k) && k >= 0 && k < placesNow()
/** Nothing on any shelf. */
export const shelvesEmpty = () => farm.market.shelves.every((s) => s.units <= 0)

/** Puts up to `units` of a good from the silo or the barn on a place (a place's good changes only when it is empty;
 *  a place holds holdsNow() at most); how many went up. */
export function fillPlace(k: number, item: ProduceId, units: number): number {
  if (!openPlace(k) || !isSellable(item)) return 0
  const s = farm.market.shelves[k]
  if (s.units > 0 && s.good !== item) return 0
  const n = Math.min(Math.floor(units) || 0, holdsNow() - s.units, farm.inv[item])
  if (!(n > 0)) return 0
  farm.inv[item] -= n
  s.good = item
  s.units += n
  bump()
  save()
  return n
}

/** Refills the given places that are not full (sold out, or partly) with their own good, from the silo or the barn,
 *  in turn as far as it goes; how many units went up. */
export function restockPlaces(ks: number[]): number {
  let n = 0
  for (const k of new Set(ks)) {
    const s = openPlace(k) ? farm.market.shelves[k] : null
    if (s?.good) n += fillPlace(k, s.good, holdsNow() - s.units)
  }
  return n
}

/** Every open place short of its own good, refilled in one press (the first places first, as far as the stores go);
 *  how many units went up. */
export const stockShelves = () => restockPlaces(farm.market.shelves.map((_, k) => k))

/** What all the open places short of their own good would take now, as stockShelves puts it up: how many places get
 *  any, and how many units. */
export function stockShort(): { places: number; units: number } {
  const left = new Map<ProduceId, number>()
  let places = 0
  let units = 0
  if (farm.market.owned)
    for (const s of farm.market.shelves.slice(0, placesNow())) {
      if (!s.good) continue
      const have = left.get(s.good) ?? farm.inv[s.good]
      const n = Math.max(0, Math.min(holdsNow() - s.units, have))
      left.set(s.good, have - n)
      if (n) places++
      units += n
    }
  return { places, units }
}

/** Sets what a place sells and stocks it at once, in one press: units of another good on it go back into the silo or
 *  the barn first (even past full: they were the farm's), then the place takes as many of `item` as it holds and the
 *  stores have. The place keeps its price. How many went up (the good is set even when none did). */
export function setPlaceGood(k: number, item: ProduceId): number {
  if (!openPlace(k) || !isSellable(item)) return 0
  const s = farm.market.shelves[k]
  if (s.good && s.good !== item && s.units > 0) putBack(s.good, s.units)
  if (s.good !== item) s.units = 0
  s.good = item
  const n = Math.max(0, Math.min(holdsNow() - s.units, farm.inv[item]))
  farm.inv[item] -= n
  s.units += n
  bump()
  save()
  return n
}

/** What the farm can spare of a good: what is in the silo or the barn less what the line at the gate, the orders and
 *  the neighbours' requests still want (never below 0). */
export const spareOf = (good: ProduceId) => Math.max(0, farm.inv[good] - wanted(good))

/** The goods the free places would take, in the places' order (fillFree's plan): each free place the good the farm
 *  can spare most of at that moment — so different goods come first, and one there is plenty of takes a second place
 *  — as many units as a place holds. Empty: no free place, or nothing to spare. */
export function freePlan(): { place: number; good: ProduceId; units: number }[] {
  const out: { place: number; good: ProduceId; units: number }[] = []
  if (!farm.market.owned) return out
  const left = new Map<ProduceId, number>(SELLABLE.map((g) => [g, spareOf(g)]))
  for (let k = 0; k < placesNow(); k++) {
    if (farm.market.shelves[k].good) continue
    let best: ProduceId | null = null
    for (const g of SELLABLE) if (left.get(g)! > (best ? left.get(best)! : 0)) best = g
    if (!best) break
    const units = Math.min(holdsNow(), left.get(best)!)
    left.set(best, left.get(best)! - units)
    out.push({ place: k, good: best, units })
  }
  return out
}

/** Sets up every free place in one press, by freePlan: what the orders and the buyers want stays in the stores. How
 *  many places were set. */
export function fillFree(): number {
  const plan = freePlan()
  for (const p of plan) {
    const s = farm.market.shelves[p.place]
    s.good = p.good
    s.units = p.units
    farm.inv[p.good] -= p.units
  }
  if (!plan.length) return 0
  bump()
  save()
  return plan.length
}

/** Takes a place's units back into the silo or the barn (even past full: they were the farm's), and leaves the place
 *  free for another good; how many. */
export function emptyPlace(k: number): number {
  if (!openPlace(k)) return 0
  const s = farm.market.shelves[k]
  const n = s.good ? s.units : 0
  if (s.good && n) putBack(s.good, n)
  if (!s.good && !s.units) return 0
  s.good = null
  s.units = 0
  bump()
  save()
  return n
}

/** Sets a place's price (percent of the fair price, snapped to its range and step). */
export function setPlacePrice(k: number, pct: number) {
  if (!openPlace(k)) return
  farm.market.shelves[k].pct = snapPct(pct)
  bump()
  save()
}

/** The till on the compass: its coins, once it holds SHOP.readyAt or the shelves are empty (nothing more comes in). */
export function tillReady(): { item: 'coin'; count: number } | null {
  const coins = farm.market.till.coins
  return farm.market.owned && coins > 0 && (coins >= SHOP.readyAt || shelvesEmpty()) ? { item: 'coin', count: coins } : null
}

/** Takes the coins in the till; how many. They count as sold and earned, as at the gate. */
export function takeTill(): number {
  const { coins, goods } = farm.market.till
  if (!farm.market.owned || !(coins > 0)) return 0
  farm.coins = Math.min(Number.MAX_SAFE_INTEGER, farm.coins + coins)
  farm.stats.sold += goods
  farm.stats.earned += coins
  farm.market.till = { coins: 0, goods: 0 }
  gainXp('sale', coins, AT_TILL)
  rewarded('till', [{ coins }], AT_TILL)
  coinsFx(AT_TILL.x, AT_TILL.z, coins)
  toast(`+ ${coinSum(coins)} coins from the till`, 'coin')
  farmSound('till')
  bump()
  save()
  return coins
}

/** Weighs goods for drawing (triangles of one unit each): set by the scene (goodsTriangles, registered in
 *  src/farm/Market.tsx), asked only by marketFill's `mixed`, once; with none set, `mixed` takes the first ten goods
 *  that sell. */
let weigher: ((ids: readonly ProduceId[]) => Record<string, number>) | null = null
let heaviest: ProduceId[] | null = null
export function weighGoods(fn: (ids: readonly ProduceId[]) => Record<string, number>) {
  weigher = fn
  heaviest = null
}
/** The goods that sell, the heaviest to draw first (as they are when nothing weighs them). */
function heaviestGoods(): ProduceId[] {
  if (heaviest) return heaviest
  if (!weigher) return SELLABLE
  const w = weigher(SELLABLE)
  heaviest = SELLABLE.map((id, k) => ({ id, k, n: w[id] ?? 0 }))
    .sort((a, b) => b.n - a.n || a.k - b.k)
    .map((g) => g.id)
  return heaviest
}

/** Tests: the shop yours, every place open and full of `item` (the heaviest good to draw by default). `mixed`: each
 *  place a different good instead, the heaviest ten. `shoppers`: MOST_SHOPPERS people standing still, as many inside
 *  as ever are in play (MOST_INSIDE: at the browse spots, at the counter and in its line, then on the ways in) and the
 *  rest on the lane in front, until a marketFill without it (the market at its fullest, for measuring what it draws).
 *  `quiet`: nobody about and no visit coming, until a marketFill without it (views elsewhere, measured the same every
 *  time: a shopper in the doorway would let what is inside be seen). */
export function marketFill(item: ProduceId = 'corn', opts: { shoppers?: boolean; mixed?: boolean; quiet?: boolean } = {}) {
  if (!isSellable(item)) return
  farm.market.owned = true
  farm.ladders.places = LADDERS.places.levels
  // the fullest the shop is drawn: the assistant hired too, at his post
  if (opts.shoppers) {
    farm.ladders.clerk = LADDERS.clerk.levels
    clerk = null
  }
  const goods = opts.mixed ? heaviestGoods() : []
  farm.market.shelves.forEach((s, k) => Object.assign(s, { good: goods[k] ?? item, units: holdsNow() }))
  // the car park with the most cars there ever are, while the shoppers stand (src/farm/Park.tsx)
  fillPark(!!opts.shoppers)
  if (opts.shoppers) standShoppers()
  else if (opts.quiet) {
    // nobody about and nobody coming: a view of the farm is the same however long it is measured
    shoppers = []
    standing = true
  } else if (standing) {
    shoppers = []
    standing = false
  }
  bump()
  save()
}

/** The most shoppers about at a time, in the shop and on the lane (the crowd's guest places: GUEST_SLOTS in
 *  src/farm/Visitors.tsx, less the contractor's, the estate agent's, the tractor driver's, the car dealer's seller's
 *  and the shop assistant's; the manager walks out in one of these). As
 *  many as the top of both ladders has about at once (group 3, pace 4: up to 14), so the shop keeps the ladders' pace. */
export const MOST_SHOPPERS = 14
/** The most of them ever inside the market at once (its rooms and its doorway), at the top of both ladders: measured by
 *  playing the shop for hours (src/farm/state.market.test.ts); the rest of those about are on the lane. */
export const MOST_INSIDE = 7
/** The lane in front of the market, where those about but not inside stand when the shop is filled for measuring. */
const LANE_IN_FRONT = { x0: 0, x1: LOT[0].x1 } as const
/** Two shoppers never browse at one spot at once: the one coming is there this long after the one before has gone. */
const SPOT_GAP = 1
/** Ids of their own (the buyers at the gate count up from 1). */
const MANAGER_ID = -1

let shopperSeq = 0

/** A shopper: on their way in and browsing, on their way to pay and paying (at checkout `till`), sitting in the café
 *  (at `seat`) a while, or on their way out. */
interface Shopper extends Person {
  phase: 'in' | 'pay' | 'sit' | 'out'
  spot: number
  side: 0 | 1
  till: number
  seat: number | null
}
/** Not saved: on a reload the shoppers are gone (what they bought is in the till already). */
let shoppers: Shopper[] = []
/** The manager walking out of the shop you bought (gone once at the lane's end, and on a reload). */
let leaving: Person | null = null

const MANAGER_DRESS = personLook('manager')!

/** The shop assistant (PEOPLE.clerk): at his post by the shelves' south end while he waits, walking to the place he
 *  just filled and back (life only: the place is full the moment his round comes, seen or not; a reload finds him at
 *  his post). */
const CLERK_ID = -2
const CLERK_DRESS = personLook('clerk')!
const clerkStanding = (): Person => ({ id: CLERK_ID, ...walker(CLERK_POST.x, CLERK_POST.z, CLERK_POST.heading, []), look: CLERK_DRESS })
let clerk: Person | null = null
/** The shop assistant as the scene draws him: null until he is hired (the shop yours, a step of his ladder). */
export function clerkNow(): Walking | null {
  if (!farm.market.owned || farm.ladders.clerk <= 0) return null
  return (clerk ??= clerkStanding())
}

const managerStanding = (): Person => ({ id: MANAGER_ID, ...walker(MANAGER_SPOT.x, MANAGER_SPOT.z, MANAGER_SPOT.heading, []), look: MANAGER_DRESS })
const standingManager = managerStanding()

/** The shoppers in the shop and on their way, as the scene draws them. */
export function shoppersNow(): readonly Walking[] {
  return shoppers
}
/** The manager: behind his desk until the shop is yours, then walking out (null once he has gone). */
export function managerNow(): Walking | null {
  return farm.market.owned ? leaving : standingManager
}

/** The shoppers stand still where marketFill put them (they neither walk nor come). */
let standing = false
/** MOST_SHOPPERS people standing still, the fullest the shop ever is in play: MOST_INSIDE inside — one at each browse
 *  spot, browsing; one paying at the counter and the line behind; then on the ways in, facing the way they go — and the
 *  rest walking the lane in front of it. */
function standShoppers() {
  const at: { x: number; z: number; heading: number; pose: Pose; spot: number }[] = []
  BROWSE_SPOTS.forEach((b, spot) => at.push({ ...b, pose: 'browse', spot }))
  // one paying at each checkout and one behind, then the café's seats
  for (let k = 0; k < 2; k++) for (let till = 0; till < 2; till++) at.push({ ...payPlace(k, till), pose: k ? 'stand' : 'pay', spot: k })
  CAFE_SEATS.forEach((c, k) => at.push({ ...c, pose: 'sit', spot: k }))
  for (const p of hallStands(MOST_INSIDE - at.length, at)) at.push({ ...p, pose: 'stand', spot: 0 })
  const inside = at.slice(0, MOST_INSIDE)
  const lane = MOST_SHOPPERS - inside.length
  const { x0, x1 } = LANE_IN_FRONT
  for (let k = 0; k < lane; k++) inside.push({ x: x0 + ((x1 - x0) * (k + 0.5)) / lane, z: WALK_Z, heading: k % 2 ? -Math.PI / 2 : Math.PI / 2, pose: 'stand', spot: 0 })
  shoppers = inside.map((p) => ({
    ...walker(p.x, p.z, p.heading, []),
    pose: p.pose,
    id: -(100 + ++shopperSeq),
    look: rollLook(random),
    phase: 'in' as const,
    spot: p.spot,
    side: 1 as const,
    till: 0,
    seat: null,
  }))
  standing = true
}

/** Whether a shopper setting off now would find browse spot `spot` free when they get there (from the nearer lane
 *  end, the soonest they can): everyone on their way to it before them has browsed and gone by then. */
function spotFree(spot: number) {
  const there = Math.min(...([0, 1] as const).map((side) => scriptSeconds(laneEnd(side).x, laneEnd(side).z, shopperIn(spot), VISITOR.speed))) - SHOP.browse
  return shoppers.every((s) => s.phase !== 'in' || s.spot !== spot || secondsLeft(s, VISITOR.speed) + SPOT_GAP <= there)
}

/** A browse spot for each of a visit's group (null: no room for all of them yet): a spot nobody else will be browsing
 *  at when they get there, and a place among all about (the manager, while he walks out, takes one). */
function visitSpots(): number[] | null {
  const group = shoppersAtOnce(farm.ladders.group)
  if (shoppers.length + group + (leaving ? 1 : 0) > MOST_SHOPPERS) return null
  const spots = BROWSE_SPOTS.map((_, i) => i).filter(spotFree)
  return spots.length >= group ? spots.slice(0, group) : null
}

/** A visit: the group walks in from the lane ends (each rolled on the farm's dice), each to their browse spot. */
function visit(spots: number[]) {
  for (const spot of spots) {
    const side = endUnseen(random() < 0.5 ? 0 : 1)
    const end = laneEnd(side)
    shoppers.push({
      ...walker(end.x, end.z, side ? -Math.PI / 2 : Math.PI / 2, shopperIn(spot)),
      walking: true,
      id: -(100 + ++shopperSeq),
      look: rollLook(random),
      phase: 'in',
      spot,
      side,
      till: 0,
      seat: null,
    })
  }
}

/** What one shopper buys, on the farm's dice: the units off the shelves, their coins (and how many) into the till, in
 *  the same step. How many units. */
function shopperBuys(): number {
  const m = farm.market
  if (!m.owned) return 0
  const r = rollShopper(m.shelves, placesNow(), random, farm.ladders.fame)
  r.taken.forEach((n, k) => (m.shelves[k].units -= n))
  m.till.coins = Math.min(Number.MAX_SAFE_INTEGER, m.till.coins + r.coins)
  m.till.goods = Math.min(Number.MAX_SAFE_INTEGER, m.till.goods + r.units)
  for (const s of shelfSales(m.shelves, r.taken)) sold('shop', s.good, s.units, s.coins)
  return r.units
}

/** A walker setting off on new steps. */
const setOff = { at: 0, waited: 0, walking: true, pose: 'stand' } as const

/** The shoppers walk on: one who has browsed takes what they want (and goes to pay), or nothing (and goes); one who has
 *  paid goes; one at the lane's end is gone. */
function moveShoppers(dt: number) {
  for (const s of standing ? [] : shoppers.slice()) {
    if (!stepScript(s, dt, VISITOR.speed)) continue
    if (s.phase === 'in') {
      const bought = shopperBuys() > 0
      // the checkout with the fewest paying there (the second only once it is open)
      const paying = (till: number) => shoppers.filter((o) => o.phase === 'pay' && o.till === till).length
      const till = checkoutsOpen(farm.ladders.group) > 1 && paying(1) < paying(0) ? 1 : 0
      Object.assign(s, { phase: bought ? 'pay' : 'out', till, steps: bought ? shopperPay(s.spot, paying(till), till) : shopperOut(s.spot, false, endUnseen(s.side)), ...setOff })
    } else if (s.phase === 'pay') {
      // one in SHOP.cafe.every who paid sits a while in the café, at a seat nobody has (by their own number, not the
      // farm's dice: life only, the till already has their coins)
      const seat = Math.abs(s.id) % SHOP.cafe.every === 0 ? CAFE_SEATS.findIndex((_, k) => !shoppers.some((o) => o.seat === k)) : -1
      if (seat >= 0) Object.assign(s, { phase: 'sit', seat, steps: shopperSit(seat, s.till), ...setOff })
      else Object.assign(s, { phase: 'out', steps: shopperOut(s.spot, true, endUnseen(s.side), s.till), ...setOff })
    } else if (s.phase === 'sit') Object.assign(s, { phase: 'out', steps: shopperOut(s.spot, true, endUnseen(s.side), s.till, s.seat), seat: null, ...setOff })
    else shoppers.splice(shoppers.indexOf(s), 1)
  }
  if (leaving && stepScript(leaving, dt, VISITOR.speed)) leaving = null
  if (clerk && !standing) stepScript(clerk, dt, VISITOR.speed)
}

/** The shop assistant's round: his wait runs down (and holds at 0 while there is nothing for him to do), then he fills
 *  one place — the emptiest whose good the farm can spare (clerkPlace; what the orders, the buyers and the requests
 *  want stays in the stores) — as full as the stores go, and waits his round again. No XP: he is not the player. `seen`:
 *  he walks to the place and back (in play); away, the place is just full. */
function runClerk(dt: number, seen: boolean) {
  const m = farm.market
  const every = clerkEvery(farm.ladders.clerk)
  if (!m.owned || !every) return
  m.clerkIn = Math.max(0, Math.min(every, m.clerkIn) - dt)
  if (m.clerkIn > 0) return
  const k = clerkPlace(m.shelves, placesNow(), holdsNow(), spareOf)
  if (k === null) return
  const s = m.shelves[k]
  const n = Math.min(holdsNow() - s.units, spareOf(s.good!))
  farm.inv[s.good!] -= n
  s.units += n
  m.clerkIn = every
  if (seen) {
    const c = (clerk ??= clerkStanding())
    Object.assign(c, { steps: clerkRound(k, c), ...setOff })
  }
  bump()
}

/** Another farm (loaded, switched to, started again): no one of this one's is left walking, and its first frame tells
 *  no morning. */
export function forgetWalkers() {
  shoppers = []
  standing = false
  held = 0
  leaving = null
  clerk = null
  forgetContractorWalk()
  setLastPhase(null)
}

/** Your shop in play: the countdown to the next visit (it holds at 0 while the shelves are empty, and while the
 *  shop has no room for the whole group), the visits, and the shoppers walking. */
export function runShop(dt: number) {
  moveShoppers(dt)
  const m = farm.market
  // filled for measuring (marketFill): those standing stay as they are, and no one comes
  if (!m.owned || standing) return
  runClerk(dt, true)
  const late = Math.max(0, dt - m.nextIn)
  m.nextIn = Math.max(0, m.nextIn - dt)
  if (m.nextIn > 0 || shelvesEmpty()) {
    held = 0
    return
  }
  // due, but no room yet for the whole group: it comes as soon as there is, and the next one no later than it would
  // have (the shop keeps its pace)
  held += late
  const spots = visitSpots()
  if (!spots) return
  m.nextIn = Math.max(0, shopperEvery(farm.ladders.pace) - held)
  held = 0
  visit(spots)
}

/** Seconds a visit due has waited for room (not saved: a reload starts its count again). */
let held = 0

/** The shop while you are away: no one is seen, the visits come all the same and buy as they would have. */
export function shopAway(dt: number) {
  moveShoppers(dt)
  const m = farm.market
  if (!m.owned) return
  runClerk(dt, false)
  m.nextIn -= dt
  if (m.nextIn > 0) return
  if (shelvesEmpty()) {
    m.nextIn = 0
    return
  }
  for (let k = 0; k < shoppersAtOnce(farm.ladders.group); k++) shopperBuys()
  m.nextIn = Math.max(0, Math.min(shopperEvery(farm.ladders.pace), m.nextIn + shopperEvery(farm.ladders.pace)))
}
