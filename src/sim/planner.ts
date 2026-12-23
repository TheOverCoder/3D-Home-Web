// The good player once the farm is grown (from PLANS_FROM): not a list of what comes first (./policy.ts), but a plan. It
// knows what each good is wanted for (who asks for it, what the machines would make of it), sows, collects and queues
// for that, keeps the price of the next big thing aside, and of all it could do now does what brings the most coins for
// the time it takes: the way there, the presses, a trip through an old gate. A new row of the game's tables (a crop, a
// recipe, a machine, an animal, a fruit tree, a ladder) is in its plan by being a row. Nothing here is a rule of the
// game.

import {
  BOUGHT_MACHINES,
  CONTRACTOR,
  ITEMS,
  upgradeCost,
  CROPS,
  MACHINES,
  MACHINE_IDS,
  OFFICE_STAND,
  ORDERS,
  PRODUCERS,
  PRODUCER_IDS,
  SELLABLE,
  SHOP as SHOP_ROW,
  STORES,
  cropById,
  storeOf,
  type CropId,
  type MachineId,
  type ProduceId,
  type ProducerId,
  type Recipe,
  type StoreId,
} from '../farm/data'
import { CONTRACTOR_STAND } from '../data/market'
import { BEARER_KINDS, SHOP as DECOR_SHOP } from '../farm/decor'
import { incomeAt } from '../farm/economy'
import { priceOf } from '../farm/prices'
import { WILDS } from '../farm/wildsNumbers'
import { recipeOf } from '../farm/machines'
import { levelOf } from '../farm/xp'
import {
  addJob,
  bedStage,
  bedYield,
  buyDecor,
  buyMachine,
  capacity,
  chestsStanding,
  collect,
  collectMachine,
  collectable,
  contractorHere,
  sellToContractor,
  decorForSale,
  decorOwned,
  decorPrice,
  declineOffer,
  declineOrder,
  eventSpeed,
  farm,
  fillPlace,
  fillRequest,
  freeDecorSpot,
  harvestBeds,
  harvestFits,
  holdsNow,
  inLine,
  isUnlocked,
  lettersWaiting,
  machineCollectable,
  machineLock,
  machineOwned,
  machineSecondsLeft,
  machineTakes,
  makeRoom,
  makeRoomPreview,
  managerPays,
  sellToManager,
  nextStoreLevel,
  canUpgradeStore,
  openChest,
  orderAt,
  perTap,
  placeDecor,
  placesInLine,
  placesNow,
  plantBeds,
  readLetter,
  room,
  sellAll,
  sellAllPreview,
  sendRequest,
  setPlacePrice,
  tillReady,
  takeTill,
  toolOwned,
  toolTake,
  upgradeStore,
  waiting,
  waterBeds,
  wildsOpen,
  yieldNow,
} from '../farm/state'
import { recipeUnlock } from '../farm/unlocks'
import {
  GATE,
  LEAVING,
  MARKET,
  PATCHES,
  PRIORITIES,
  RESERVE,
  STATIONS,
  STATION_STEP,
  forSale,
  growing,
  leaving,
  listMove,
  longCrop,
  machineAt,
  machineMaking,
  middleOf,
  producerAt,
  sendAnOrder,
  stageIn,
  toolAt,
  untilLeaving,
  wildsPlanned,
  type Move,
  type Purchase,
  type Spot,
  type Wish,
} from './policy'
import { TRIPS } from './trips'

/** The farm's level from which the player plans; before it the list of ./policy.ts plays, as PACE was tuned (and INCOME,
 *  src/farm/economy.ts, which says what a night is worth: a planner from level 16 earns 241 coins a minute over levels 15
 *  to 30 where it says 137; from 25, 164, within the band pace.test.ts holds). */
export const PLANS_FROM = 25
let plansFrom: number = PLANS_FROM
/** what perSecond has seen: the farm's clock and what it had earned, a minute apart */
let looks: { t: number; earned: number }[] = []
/** For comparing: the level to plan from (Infinity: never), or as in the game's pace again (null). */
export function planFrom(level: number | null) {
  plansFrom = level ?? PLANS_FROM
  looks = []
}

/** How the player gets about (./play.ts, WALK): what a move takes is told by it. */
export interface Gait {
  speed: number
  detour: number
  press: number
  tap: number
}

type Counts = Partial<Record<ProduceId, number>>
const needsOf = (r: Recipe) => Object.entries(r.needs) as [ProduceId, number][]
const CROP_IDS = new Set<string>(CROPS.map((c) => c.id))
const isCrop = (g: ProduceId): g is CropId => CROP_IDS.has(g)

// ───────────────────────────── what a minute is worth ─────────────────────────────

/** What a minute of this farm's play has earned lately (sales and orders, the last LATELY seconds of play): what the
 *  player weighs a trip or a cheap crop against. Until it has played as long, what a farm of its level earns. */
const LATELY = 3600
export function perSecond(): number {
  const now = { t: farm.clock, earned: farm.stats.earned }
  const last = looks[looks.length - 1]
  // (another farm, or this one begun again)
  if (last && (now.t < last.t || now.earned < last.earned)) looks = []
  if (!looks.length || now.t - looks[looks.length - 1].t >= 60) looks.push(now)
  while (looks.length > 1 && now.t - looks[1].t >= LATELY) looks.shift()
  const since = now.t - looks[0].t
  return since >= LATELY / 2 ? (now.earned - looks[0].earned) / since : incomeAt(levelOf(farm.xp.points)) / 60
}

// ───────────────────────────── what is wanted, and what for ─────────────────────────────

/** The recipes a machine could work on now: the farm's, open at its level. */
const openRecipes = (id: MachineId) => MACHINES[id].recipes.filter((r) => isUnlocked(recipeUnlock(id, r.id)))
const MAKER = new Map<ProduceId, { id: MachineId; r: Recipe }>(MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.map((r) => [r.makes, { id, r }] as const)))
const GIVER = new Map<ProduceId, ProducerId>(PRODUCER_IDS.map((id) => [PRODUCERS[id].good, id]))

/** The farm can get a good by itself now: its seeds are open, its animal or tree is there, or its machine is and every
 *  thing that goes in can be got. (`with`: as if the farm had this machine too.) */
function canGet(g: ProduceId, also?: MachineId): boolean {
  if (isCrop(g)) return isUnlocked(`crop:${g}`)
  const giver = GIVER.get(g)
  if (giver && (!PRODUCERS[giver].herd || farm.producers[giver].animals > 0)) return true
  const m = MAKER.get(g)
  return !!m && (m.id === also || machineLock(m.id) === null) && isUnlocked(recipeUnlock(m.id, m.r.id)) && needsOf(m.r).every(([x]) => farm.inv[x] > 0 || canGet(x, also))
}

/** What a job adds: what it makes at the farm's price less what goes in, a little more for what someone waits for. */
const costOf = (r: Recipe) => needsOf(r).reduce((sum, [g, n]) => sum + priceOf(g) * n, 0)
const ASKED_MORE = 0.25
/** What the village asks for now, and how much more than the price it gives for it (src/farm/wilds.ts, makeAsk). */
let village = new Set<ProduceId>()
const VILLAGE_MORE = ORDERS.markup * WILDS.pay - 1
const adds = (r: Recipe, asked: Counts) => priceOf(r.makes) * (asked[r.makes] ? 1 + (village.has(r.makes) ? VILLAGE_MORE : ASKED_MORE) : 1) - costOf(r)

/** A job is worth its machine's time while the farm is played, beside the machine's quickest earner: hands keep a quick
 *  job going about BUSY of the time, so an hour-long job that adds less than that share of the hour would earn waits
 *  for a night (./policy.ts, LEAVING, sets those). */
const BUSY = 0.2
const quickest = new Map<MachineId, number>()
/** (asked for every good of every plan, and the prices hardly move: worked out once a plan) */
const judged = new Map<string, boolean>()
export function worthIt(id: MachineId, r: Recipe): boolean {
  if (MACHINES[id].converter) return true
  const key = `${id}:${r.id}`
  const known = judged.get(key)
  if (known !== undefined) return known
  const best = Math.max(...openRecipes(id).map((x) => adds(x, {}) / x.seconds))
  quickest.set(id, best)
  const worth = adds(r, { [r.makes]: 1 }) >= r.seconds * best * BUSY
  judged.set(key, worth)
  return worth
}
/** The first of a good opens it to the buyers and shows the player what it is: made once if the wait does not cost more
 *  than this many minutes of play. */
const NEWS = 15
const fresh = (id: MachineId, r: Recipe, rate: number) => !farm.made.includes(r.makes) && r.seconds * (quickest.get(id) ?? 0) * BUSY <= NEWS * 60 * rate
/** A good someone asks for that this player would bring: got already, or made in play. */
function brings(g: ProduceId): boolean {
  const m = MAKER.get(g)
  return farm.inv[g] > 0 || (canGet(g) && (!m || (worthIt(m.id, m.r) && needsOf(m.r).every(([x]) => brings(x)))))
}

export interface Plan {
  /** what the line, the board, the neighbours and the village ask for */
  asked: Counts
  /** how much of each good the farm means to have in store: what is asked for, and what its next jobs take */
  want: Counts
  /** what a unit of a good brings past its own price while it is short: its share of what the job it goes into adds,
   *  and of the job that one's good goes into (a coin of flour is worth a loaf) */
  helps: Counts
  /** each machine's recipes it could get everything for, the best first: something never made yet, then the most coins a
   *  minute of its work */
  jobs: Map<MachineId, Recipe[]>
  rate: number
  /** for each good, how many as dear or dearer wait in the stores to be sold (worked out as asked) */
  waits: Counts
}

const KEPT = 0.5
/** An hour's job is a night's making: while the player is there it goes in only where nothing quicker can. */
const LONG = 3600
/** Of a machine's jobs made before, the one that adds the most (an hour's aside): one of it goes in as soon as what it
 *  takes is there, and that is seen to, whatever quicker job fills the rest of the line. */
const dearest = (can: readonly Recipe[], asked: Counts) =>
  can.filter((r) => farm.made.includes(r.makes) && r.seconds < LONG).reduce<Recipe | undefined>((a, r) => (a && adds(a, asked) >= adds(r, asked) ? a : r), undefined)
/** The seconds of a machine's work the player keeps the ingredients for. */
const AHEAD = 900
/** The goods from the deepest made to what is grown, so what a good takes is counted before the good it takes is. */
const DEEP_FIRST = [...SELLABLE].sort((a, b) => depth(b) - depth(a))
/** The machines, the one whose goods go into nothing else first. */
const DEEP_MACHINES = [...MACHINE_IDS].sort((a, b) => deepest(b) - deepest(a))
function deepest(id: MachineId): number {
  return Math.max(...MACHINES[id].recipes.map((r) => depth(r.makes)))
}
function depth(g: ProduceId): number {
  const m = MAKER.get(g)
  return m ? 1 + Math.max(...needsOf(m.r).map(([x]) => depth(x))) : 0
}

/** The next thing the coins are kept aside for (./policy.ts, forSale: `wish`), in this order; of two alike the cheaper. */
export const WISHES: readonly Wish[] = ['shop', 'machine', 'farm', 'plant', 'queue', 'late', 'nice']

/** What the farm is after now. */
export function makePlan(): Plan {
  judged.clear()
  village = new Set(wildsPlanned && wildsOpen() ? farm.wilds.houses.flatMap((h) => h.ask?.lines.map((l) => l.good) ?? []) : [])
  const rate = perSecond()
  const asked: Counts = {}
  const ask = (g: ProduceId, n: number) => n > 0 && (asked[g] = (asked[g] ?? 0) + n)
  for (const v of waiting()) if (brings(v.want)) ask(v.want, v.qty)
  for (let k = 0; k < farm.orders.length; k++) {
    const o = orderAt(k)
    if (o && sendable(k)) for (const l of o.lines) ask(l.good, l.want - l.have)
  }
  for (const o of farm.requests) for (const l of o.lines) ask(l.good, l.want - l.have)
  if (wildsPlanned && wildsOpen()) for (const h of farm.wilds.houses) if (h.ask?.lines.every((l) => brings(l.good))) for (const l of h.ask.lines) ask(l.good, l.want)

  const want: Counts = { ...asked }
  const more = (g: ProduceId, n: number) => (want[g] = (want[g] ?? 0) + n)
  const jobs = new Map<MachineId, Recipe[]>()
  const helps: Counts = {}
  const help = (r: Recipe) => {
    const each = (Math.max(0, adds(r, asked)) + (helps[r.makes] ?? 0)) / needsOf(r).length
    for (const [g, n] of needsOf(r)) helps[g] = Math.max(helps[g] ?? 0, each / n)
  }
  for (const id of DEEP_MACHINES) {
    const owned = machineLock(id) === null
    if (!owned && !(isUnlocked(`machine:${id}`) && !machineOwned(id))) continue
    // (a slow job whose good goes into something better is worth the machine's time for its share of that)
    const parts = (r: Recipe) => !worthIt(id, r) && adds(r, asked) + (helps[r.makes] ?? 0) >= r.seconds * (quickest.get(id) ?? 0) * BUSY
    const can = openRecipes(id).filter((r) => (worthIt(id, r) || fresh(id, r, rate) || parts(r)) && needsOf(r).every(([g]) => canGet(g, id)))
    const score = (r: Recipe) => (farm.made.includes(r.makes) ? 0 : 1e6) + adds(r, asked) / r.seconds
    can.sort((a, b) => score(b) - score(a))
    // a machine still for sale: what its first job takes, so it has work as it comes
    if (!owned) {
      if (can[0]) for (const [g, n] of needsOf(can[0])) more(g, n)
      continue
    }
    jobs.set(id, can)
    // (a machine that only turns one good into another works for the others, not for itself)
    if (MACHINES[id].converter) continue
    const news = can.filter((r) => !farm.made.includes(r.makes))
    const best = can.find((r) => farm.made.includes(r.makes))
    const dear = dearest(can, asked)
    const once = dear && dear !== best ? [...news, dear] : news
    for (const r of best ? [...once, best] : once) help(r)
    for (const r of once) for (const [g, n] of needsOf(r)) more(g, n)
    if (best) for (const [g, n] of needsOf(best)) more(g, n * Math.max(1, Math.min(farm.machines[id].capacity, Math.ceil(AHEAD / best.seconds))))
  }
  // what is wanted of a made good and is not in store or on its way asks for what goes into it
  for (const g of DEEP_FIRST) {
    const m = MAKER.get(g)
    if (!m || machineLock(m.id) !== null || !isUnlocked(recipeUnlock(m.id, m.r.id))) continue
    const short = (want[g] ?? 0) - farm.inv[g] - machineMaking(m.id, g)
    if (short <= 0) continue
    for (const [x, n] of needsOf(m.r)) more(x, n * short)
    if (helps[g] || asked[g]) help(m.r)
  }
  // no more than half a store is kept for the jobs: the rest is for what is made and what is sold
  for (const store of ['silo', 'barn'] as const) {
    const goods = SELLABLE.filter((g) => storeOf(g) === store)
    const over = goods.reduce((s, g) => s + (want[g] ?? 0), 0) / (capacity(store) * KEPT)
    if (over > 1) for (const g of goods) if (want[g]) want[g] = Math.max(asked[g] ?? 0, Math.ceil(want[g] / over))
  }
  return { asked, want, helps, jobs, rate, waits: {} }
}

/** An order the farm can fill by itself in time: every good of it can be got. */
const sendable = (k: number) => {
  const o = orderAt(k)
  return !!o && o.lines.every((l) => l.have >= l.want || farm.inv[l.good] >= l.want - l.have || brings(l.good))
}

/** How many of a good are to spare: past what is wanted of it. */
const spare = (p: Plan, g: ProduceId) => Math.max(0, farm.inv[g] - Math.ceil(p.want[g] ?? 0))
/** What `n` more of a good are worth in the player's hands: its price where your shop will sell it, little where dearer
 *  goods already wait for more than the shelves take, less before the shop is yours; and for as many as are short,
 *  what they help to make besides. */
function value(p: Plan, g: ProduceId, n = 1): number {
  const short = Math.min(n, Math.max(0, (p.want[g] ?? 0) - farm.inv[g]))
  const sells = !farm.market.owned ? 0.4 : waitsToSell(p, g) < placesNow() * holdsNow() * ROUNDS ? 1 : 0.15
  return priceOf(g) * (short + (n - short) * sells) + HELPS * short * (p.helps[g] ?? 0)
}
/** How many rounds of the shelves are kept waiting in the stores before more of a cheaper good is worth nothing. */
const ROUNDS = 1.5
/** A thing that goes into a job brings this share of what the job adds: the job itself brings the rest as it is set. */
const HELPS = 0.5
const waitsToSell = (p: Plan, g: ProduceId) => (p.waits[g] ??= SELLABLE.reduce((s, x) => s + (priceOf(x) >= priceOf(g) ? spare(p, x) : 0), 0))
/** Of what a good is worth, the share that getting it in is, and the share that selling it is. */
const GET = 0.5

/** What a job brings: what it adds, and the first of its good made (FIRST). */
const gains = (p: Plan, r: Recipe) => adds(r, p.asked) + (farm.made.includes(r.makes) ? 0 : FIRST * 60 * p.rate)
/** Machines that want the same good keep it for the job that adds the most, never each for its own: two that both kept
 *  the apples back from the other made neither thing. (A machine with no free place keeps nothing, nor for
 *  an hour's job while it has others: it would not set it.) */
const freePlaces = (id: MachineId) => farm.machines[id].capacity - farm.machines[id].jobs.length + machineCollectable(id)
const nextJob = (p: Plan, id: MachineId) => p.jobs.get(id)!.find((r) => r.seconds < LONG || !farm.machines[id].jobs.length)
const goesFirst = (p: Plan, a: MachineId, ra: Recipe, b: MachineId, rb: Recipe) => gains(p, ra) - gains(p, rb) || MACHINE_IDS.indexOf(b) - MACHINE_IDS.indexOf(a)

/** While the player is there, nothing is queued behind more work than this (seconds): what it takes would lie in line
 *  while something quicker, or a part someone waits for, wants it or the place. (What is left for a time away is queued
 *  as the visit ends: ./policy.ts, LEAVING.) A quick job (QUICK, seconds) waits only for as
 *  many seconds of other quick ones: behind an hour's marmalade the player still sets a few four-minute jams. */
const IN_LINE = 900
const QUICK = 300
const isQuick = (r: Recipe | undefined) => !!r && r.seconds <= QUICK

/** The jobs to queue at a machine now, best first, with what is in store and not kept for something better: those of
 *  what is short, no more than that; then its best, and while that waits for what goes into it, the next best, one place
 *  left free for it. Never a long line (IN_LINE). */
export function queueOf(p: Plan, id: MachineId): Recipe[] {
  const m = farm.machines[id]
  const free = freePlaces(id)
  const out: Recipe[] = []
  const can = p.jobs.get(id)
  if (!can?.length || free <= 0) return out
  const left: Counts = {}
  const has = (g: ProduceId) => left[g] ?? farm.inv[g]
  // what another machine's next job takes is left for it, and what is asked for as it is, where that pays more than the job
  const kept = (g: ProduceId, r: Recipe) => {
    const more = (r.needs[g] ?? 0) * priceOf(g) * (village.has(g) ? VILLAGE_MORE : ASKED_MORE)
    let n = p.asked[r.makes] || more < gains(p, r) ? 0 : (p.asked[g] ?? 0)
    for (const other of p.jobs.keys()) {
      const next = other === id || MACHINES[other].converter || freePlaces(other) <= 0 ? undefined : nextJob(p, other)
      if (next?.needs[g] && goesFirst(p, other, next, id, r) > 0) n += next.needs[g]
    }
    return n
  }
  let line = machineSecondsLeft(id)
  let quicks = m.jobs.slice(m.done).reduce((s, j) => s + ((r) => (isQuick(r) ? r!.seconds : 0))(recipeOf(id, j)), 0)
  let quick = true
  const go = (r: Recipe, most: number, places = free) => {
    let n = 0
    while (n < most && out.length < places && (isQuick(r) ? quicks : line) <= IN_LINE && (r.seconds < LONG || !quick) && needsOf(r).every(([g, k]) => has(g) - k >= kept(g, r))) {
      for (const [g, k] of needsOf(r)) left[g] = has(g) - k
      out.push(r)
      line += r.seconds
      if (isQuick(r)) quicks += r.seconds
      n++
    }
  }
  const short = (r: Recipe) => Math.ceil((p.want[r.makes] ?? 0) - farm.inv[r.makes] - machineMaking(id, r.makes))
  if (MACHINES[id].converter) {
    for (const r of can) go(r, short(r))
    return out
  }
  const best = can.find((r) => farm.made.includes(r.makes))
  const dear = dearest(can, p.asked)
  if (dear && dear !== best) go(dear, machineMaking(id, dear.makes) ? 0 : 1)
  for (const r of can) {
    if (r === best) continue
    if (!farm.made.includes(r.makes)) go(r, machineMaking(id, r.makes) ? 0 : 1)
    else go(r, short(r))
  }
  if (best) go(best, free)
  for (const r of can) if (r !== best && farm.made.includes(r.makes)) go(r, free, free - 1)
  // (whatever it is, one job keeps the machine going)
  quick = false
  for (const r of can) if (!m.jobs.length && !out.length) go(r, 1)
  return out
}

// ───────────────────────────── what goes into the beds ─────────────────────────────

/** The time a bed waits for its player once it is ripe, and what a bed takes of them (its share of two presses and the
 *  way), in seconds; and what a good takes on its way to a buyer (its share of a round of the shelves). */
const BED = { waits: 60, hands: 2.5, shelf: 16 } as const
const shelfShare = () => (farm.market.owned ? BED.shelf / Math.max(1, placesNow() * holdsNow()) : 1)

/** The crop that pays best for the bed's time and the player's, for what no one waits for: what it nets, less the
 *  player's own time at what a minute earns, for each second its bed is taken. */
function cashCrop(p: Plan): CropId | null {
  const score = (c: CropId) => {
    const n = yieldNow(c)
    return (n * priceOf(c) - cropById(c).seedCost - p.rate * (BED.hands + n * shelfShare())) / (cropById(c).growSeconds / eventSpeed('crops') + BED.waits)
  }
  return (
    CROPS.map((c) => c.id)
      .filter((c) => isUnlocked(`crop:${c}`) && farm.coins >= cropById(c).seedCost)
      .sort((a, b) => score(b) - score(a))[0] ?? null
  )
}

/** What goes into these empty beds, and how many of them: the crop most short of what is wanted (in beds), as many as
 *  that takes; else the one that pays best. */
export function toSow(p: Plan, empty: number): { crop: CropId; beds: number } | null {
  let best: { crop: CropId; beds: number } | null = null
  for (const { id, seedCost, growSeconds } of CROPS) {
    if (!isUnlocked(`crop:${id}`) || farm.coins < seedCost) continue
    const beds = Math.ceil(((p.want[id] ?? 0) - farm.inv[id] - growing(id)) / yieldNow(id))
    // (nothing long for the player's own jobs while the quick ones wait: a bed or two of it at a time)
    const most = growSeconds > AHEAD ? Math.min(beds, 2) : beds
    if (most > 0 && (!best || most > best.beds)) best = { crop: id, beds: most }
  }
  const pick = best ?? (() => ((c) => (c ? { crop: c, beds: empty } : null))(cashCrop(p)))()
  if (!pick) return null
  // seeds that would not be ripe before the player leaves: the longest that is ripe as they are back
  const crop = cropById(pick.crop).growSeconds / eventSpeed('crops') <= untilLeaving() ? pick.crop : (longCrop() ?? pick.crop)
  return { crop, beds: Math.min(empty, pick.beds, Math.floor(farm.coins / Math.max(1, cropById(crop).seedCost))) }
}

// ───────────────────────────── what to buy ─────────────────────────────

/** The machines still for sale, and a plant for each fruit (a hive for the honey) an open recipe of the farm's machines
 *  takes, put down at the nearest free spot: the first of a kind as soon as it can be, more (PLANTS) with the late things. */
function morePurchases(): Purchase[] {
  const out: Purchase[] = []
  for (const id of BOUGHT_MACHINES)
    if (!machineOwned(id) && isUnlocked(`machine:${id}`) && openRecipes(id).some((r) => needsOf(r).every(([g]) => canGet(g, id))))
      out.push({ what: `the ${id}`, at: null, price: MACHINES[id].price!, buy: () => buyMachine(id), wish: 'machine' })
  const taken = new Set(MACHINE_IDS.filter((id) => machineLock(id) === null).flatMap((id) => openRecipes(id).flatMap((r) => needsOf(r).map(([g]) => g))))
  for (const kind of BEARER_KINDS) {
    if (!taken.has(PRODUCERS[kind].good)) continue
    // (one a chest gave lies in the store until it is put out: nothing to pay)
    const stored = farm.layout.stored[kind] > 0
    const standing = decorOwned(kind) - farm.layout.stored[kind]
    if (standing >= PLANTS || !(stored || decorForSale(kind))) continue
    out.push({
      what: DECOR_SHOP[kind].name.toLowerCase(),
      at: null,
      price: stored ? 0 : decorPrice(kind),
      buy: () => {
        const spot = freeDecorSpot(kind, ORCHARD.x, ORCHARD.z)
        return !!spot && (stored || buyDecor(kind)) && placeDecor(kind, spot).ok
      },
      wish: stored || !standing ? 'plant' : 'late',
    })
  }
  return out
}
/** How many of a fruit's plants (or hives) the player has in the end: one bush is a jar of jam in four minutes, and by
 *  the late levels the jams, the juices, the salads and the village all want the same few berries. */
const PLANTS = 3
/** Where the plants go: the free ground nearest this. */
const ORCHARD: Spot = { x: 3, z: 0 }

/** What is for sale and worth something to this farm: a place in a queue only where the queue stands full. */
const wishes = (): Purchase[] =>
  [...morePurchases(), ...forSale()].filter((x) => x.wish !== 'queue' || MACHINE_IDS.some((id) => x.what.startsWith(`${id}:`) && farm.machines[id].jobs.length >= farm.machines[id].capacity))

/** What the player saves for: the first of WISHES with anything for sale, its cheapest. */
export function savingFor(sale = wishes()): Purchase | null {
  return [...sale].sort((a, b) => WISHES.indexOf(a.wish) - WISHES.indexOf(b.wish) || a.price - b.price)[0] ?? null
}
/** Something else is bought meanwhile when the coins run to both, or it is this small beside it. */
const SMALL = 0.05

function toBuy(): Purchase | null {
  const sale = wishes()
  const goal = savingFor(sale)
  if (!goal) return null
  if (farm.coins - goal.price >= RESERVE) return goal
  // (only what the farm earns by: what looks nice waits for the end of the list)
  return sale.filter((x) => x !== goal && x.wish !== 'nice' && x.price <= goal.price * SMALL && farm.coins - x.price >= RESERVE).sort((a, b) => a.price - b.price)[0] ?? null
}

/** A bigger store once it stands this full (its materials and coins there). */
const STORE_FULL = 0.8
const storeToGrow = (): StoreId | undefined =>
  (['silo', 'barn'] as const).find((s) => canUpgradeStore(s) && room(s) <= capacity(s) * (1 - STORE_FULL) && farm.coins - nextStoreLevel(s).coins >= RESERVE)

// ───────────────────────────── what could be done now ─────────────────────────────

/** A move and what it brings, in coins, for its time. */
interface Choice extends Move {
  rule: string
  worth: number
  /** the seconds of its taps (told before it runs) */
  taking?: number
}

/** What goes on the shelves now: each place not full, its own good; a bare one the dearest there is to spare. */
function shelfPlan(p: Plan): { k: number; good: ProduceId; n: number }[] {
  const left: Counts = {}
  const has = (g: ProduceId) => left[g] ?? (left[g] = spare(p, g))
  const out: { k: number; good: ProduceId; n: number }[] = []
  const holds = holdsNow()
  const goods = SELLABLE.filter((g) => has(g) > 0).sort((a, b) => priceOf(b) - priceOf(a))
  for (let k = 0; k < placesNow(); k++) {
    const sh = farm.market.shelves[k]
    const good = sh.units > 0 && sh.good ? sh.good : goods.find((g) => has(g) > 0)
    const n = good ? Math.min(holds - sh.units, has(good)) : 0
    if (!good || n <= 0) continue
    left[good] = has(good) - n
    out.push({ k, good, n })
  }
  return out
}

/** Room made in a full store: the manager buys the most of a good the farm has no use for while he buys, else the
 *  game's own Make room. */
function sellSurplus(p: Plan, store: StoreId): Move | null {
  const good = SELLABLE.filter((g) => storeOf(g) === store && managerPays(g) > 0 && spare(p, g) >= farm.inv[g] * 0.7).sort((a, b) => spare(p, b) - spare(p, a))[0]
  if (good) return { what: `sell ${good} to the manager (full)`, at: MARKET, run: () => sellToManager(good), kind: 'manager' }
  return { what: `make room in the ${store} (full)`, at: null, run: () => makeRoom(store), kind: 'make room' }
}

/** Everything there is to do now, each with what it is worth. */
function choices(p: Plan): Choice[] {
  const out: Choice[] = []
  const add = (c: Choice | null | false | undefined) => c && c.worth > 0 && out.push(c)
  const perMinute = p.rate * 60

  // the beds
  for (const { beds } of PATCHES) {
    const at = middleOf(beds)
    const ripe = stageIn(beds, 'ripe').filter(harvestFits)
    if (ripe.length)
      add({ rule: 'harvest', what: `harvest ${ripe.length} beds`, at, run: () => harvestBeds(ripe), worth: GET * ripe.reduce((s, i) => s + value(p, farm.beds[i].crop!, bedYield(i)), 0) })
    const dry = stageIn(beds, 'thirsty')
    if (dry.length) add({ rule: 'water', what: `water ${dry.length} beds`, at, run: () => waterBeds(dry), worth: GET * dry.reduce((s, i) => s + value(p, farm.beds[i].crop!, bedYield(i)), 0) })
    const empty = stageIn(beds, 'empty')
    const sow = empty.length ? toSow(p, empty.length) : null
    if (sow && sow.beds > 0) {
      const into = empty.slice(0, sow.beds)
      add({
        rule: 'plant',
        what: `plant ${sow.crop} in ${into.length} beds`,
        at,
        run: () => plantBeds(into, sow.crop),
        worth: GET * into.length * Math.max(1, value(p, sow.crop, yieldNow(sow.crop)) - cropById(sow.crop).seedCost),
      })
    }
  }

  // the animals and the trees
  for (const id of PRODUCER_IDS) {
    const stock = farm.producers[id].stock
    const n = Math.min(
      room(storeOf(PRODUCERS[id].good)),
      stock.reduce((s, _, i) => s + collectable(id, i), 0),
    )
    if (n <= 0) continue
    const kind = toolOwned(id)
    const worth = GET * value(p, PRODUCERS[id].good, n)
    if (!kind) {
      // (each further tree or hive is a few steps and a press on)
      const taps = PRODUCERS[id].plant ? (stock.length - 1) * STATION_STEP : 0
      add({ rule: 'collect', what: `collect ${PRODUCERS[id].good}`, at: producerAt(id), run: () => stock.forEach((_, i) => collect(id, i)), taps: () => taps, taking: taps, worth })
      continue
    }
    let taps = 0
    add({
      rule: 'collect',
      what: `${PRODUCERS[id].good} with the tool`,
      at: toolAt(id),
      run: () => {
        while (toolTake(kind) > 0) taps++
      },
      taps: () => taps,
      taking: Math.ceil(n / perTap(kind)),
      worth,
    })
  }

  // the machines: emptied and queued in one press of the panel each, the kitchen lane's all in one round
  const work = (ids: readonly MachineId[]) => {
    let worth = 0
    let taps = 0
    const each = ids.flatMap((id) => {
      if (machineLock(id) !== null) return []
      const takes = machineTakes(id)
      const jobs = queueOf(p, id)
      if (!takes.length && !jobs.length) return []
      worth +=
        takes.reduce((s, g) => s + GET * value(p, g.item, g.count), 0) +
        jobs.reduce(
          (s, r) =>
            s + GET * Math.max(1, adds(r, p.asked) + ((p.want[r.makes] ?? 0) > farm.inv[r.makes] ? HELPS * (p.helps[r.makes] ?? 0) : 0)) + (farm.made.includes(r.makes) ? 0 : FIRST * perMinute),
          0,
        )
      taps += 1 + jobs.length
      return [id]
    })
    return { each, worth, taps: taps + Math.max(0, each.length - 1) * STATION_STEP }
  }
  const tend = (id: MachineId) => {
    let taps = 0
    if (machineCollectable(id) > 0 && collectMachine(id)) taps++
    // (worked out again: what came out may be what the next takes)
    for (const r of queueOf(makePlan(), id)) if (addJob(id, r.id)) taps++
    return taps
  }
  const round = (ids: readonly MachineId[], rule: string, what: string) => {
    const w = work(ids)
    if (!w.each.length) return
    let taps = 0
    add({
      rule,
      what,
      at: machineAt(w.each[0]),
      run: () => {
        for (const [k, id] of w.each.entries()) taps += tend(id) + (k ? STATION_STEP : 0)
      },
      taps: () => taps,
      taking: w.taps,
      worth: w.worth,
    })
  }
  for (const id of MACHINE_IDS) if (!STATIONS.includes(id)) round([id], 'machine', `tend the ${id}`)
  round(STATIONS, 'kitchen round', 'a round of the kitchen lane')

  // selling
  const sale = sellAllPreview()
  if (sale.buyers) add({ rule: 'sell', what: `sell to ${sale.buyers} at the gate`, at: GATE, run: () => sellAll(), worth: sale.coins })
  const order = sendAnOrder()
  if (order) add({ ...order, rule: 'order', worth: Math.max(...farm.orders.map((_, k) => (orderAt(k)?.lines.every((l) => farm.inv[l.good] >= l.want - l.have) ? orderAt(k)!.coins : 0))) })
  farm.requests.forEach((o, k) => {
    const all = o.lines.every((l) => farm.inv[l.good] >= l.want - l.have)
    if (all) add({ rule: 'request', what: "send a neighbour's request", at: OFFICE_STAND, run: () => fillRequest(k) + Number(sendRequest(k)), worth: 2 * o.coins })
  })
  // an order for something the farm cannot get stands in the way of the next
  const stuck = farm.orders.findIndex((_, k) => orderAt(k) && !sendable(k))
  if (stuck >= 0) add({ rule: 'decline', what: 'decline an order', at: OFFICE_STAND, run: () => declineOrder(stuck), worth: perMinute / 6 })
  if (inLine().length >= placesInLine()) {
    const v = waiting().find((w) => farm.inv[w.want] < w.qty)
    if (v) add({ rule: 'decline', what: `decline a buyer (${v.want})`, at: GATE, run: () => declineOffer(v.id), worth: perMinute / 6 })
  }
  if (farm.market.owned) {
    const fill = shelfPlan(p)
    if (fill.length)
      add({
        rule: 'shelves',
        what: 'stock the shelves',
        at: MARKET,
        run: () => {
          for (const { k, good, n } of fill) {
            // the fair price, and as much over it as the shop's name carries at the same chance (LADDERS.fame)
            setPlacePrice(k, SHOP_ROW.pct.start + SHOP_ROW.fame * farm.ladders.fame)
            fillPlace(k, good, n)
          }
        },
        worth: (1 - GET) * fill.reduce((s, f) => s + f.n * priceOf(f.good), 0),
      })
    // (its coins are the farm's already: worth the trip for what waits to be bought)
    if (tillReady()) add({ rule: 'till', what: 'take the till', at: MARKET, run: () => takeTill(), worth: 0.2 * farm.market.till.coins })
  }

  // the building materials past what the stores' next levels take, to the contractor while he is at his window: he buys
  // a kind's whole pile
  if (contractorHere()) {
    const pile = ITEMS.filter((i) => farm.inv[i] >= PILE * upgradeCost(farm.storage.barn))
    if (pile.length)
      add({
        rule: 'contractor',
        what: `sell ${pile.length} piles to the contractor`,
        at: CONTRACTOR_STAND,
        run: () => pile.forEach((i) => sellToContractor(i)),
        taps: () => pile.length,
        taking: pile.length,
        worth: pile.reduce((n, i) => n + farm.inv[i], 0) * CONTRACTOR.buys,
      })
  }

  // a full store that something ready waits for
  for (const store of ['silo', 'barn'] as const) {
    const waits = makeRoomPreview(store).goods
    const blocked =
      store === 'silo'
        ? farm.beds.reduce((s, b, i) => s + (bedStage(i) === 'ripe' && !harvestFits(i) ? value(p, b.crop!, bedYield(i)) : 0), 0)
        : MACHINE_IDS.reduce((s, id) => s + (farm.machines[id].done > 0 && !machineCollectable(id) ? perMinute : 0), 0)
    const m = waits.length && blocked > 0 ? sellSurplus(p, store) : null
    if (m) add({ ...m, rule: m.kind ?? 'make room', worth: GET * blocked })
  }

  // the small things of a farm: a letter, a treasure chest (about a minute's coins each: src/farm/chests.ts)
  if (lettersWaiting().length)
    add({
      rule: 'mail',
      what: 'read the letters',
      at: GATE,
      run: () => {
        for (const l of lettersWaiting()) readLetter(l.id)
      },
      taps: () => 4,
      taking: 4,
      worth: perMinute / 2,
    })
  const chest = chestsStanding()[0]
  if (chest) add({ rule: 'chest', what: 'open a treasure chest', at: { x: chest.x, z: chest.z }, run: () => openChest(chest.id), worth: perMinute })

  // through the old gates, for what a minute there brings against a minute at home
  if (wildsPlanned && wildsOpen())
    for (const t of TRIPS) {
      const trip = t.trip(p.rate)
      if (trip && trip.worth >= p.rate * trip.seconds) add({ rule: t.name, what: trip.what, at: t.gate, run: trip.run, taps: () => trip.seconds / 0.3, taking: trip.seconds / 0.3, worth: trip.worth })
    }
  return out
}
/** A pile of a building material is sold once it is this many times what the next level of a store takes of it. */
const PILE = 3
/** What trying something new is worth (in minutes of play): the first of a good opens it to the buyers. */
const FIRST = 0.5

// ───────────────────────────── the next move ─────────────────────────────

/** The rules of the list done at once, wherever the player stands: a gift, the daily gift, a goal. */
const AT_ONCE = PRIORITIES.filter((r) => ['gifts', 'daily', 'goals'].includes(r.name))

const timeOf = (c: Choice, from: Spot, g: Gait) => (c.at ? (Math.hypot(c.at.x - from.x, c.at.z - from.z) * g.detour) / g.speed : 0) + g.press + (c.taking ?? 0) * g.tap

/** The move to make now from where the player stands (null: nothing useful to do). */
export function nextMove(from: Spot, gait: Gait): (Move & { rule: string }) | null {
  if (levelOf(farm.xp.points) < plansFrom) return listMove()
  for (const r of leaving() ? [...LEAVING, ...AT_ONCE] : AT_ONCE) {
    const m = r.move()
    if (m) return { ...m, rule: m.kind ?? r.name }
  }
  const store = storeToGrow()
  if (store) return { rule: 'storage', what: `a bigger ${STORES[store].name.toLowerCase()} (${nextStoreLevel(store).coins})`, at: null, run: () => upgradeStore(store) }
  const buy = toBuy()
  if (buy) return { rule: 'buy', what: `buy ${buy.what} (${buy.price})`, at: buy.at, run: buy.buy }
  let best: Choice | null = null
  let most = 0
  for (const c of choices(makePlan())) {
    const rate = c.worth / timeOf(c, from, gait)
    if (rate > most) [best, most] = [c, rate]
  }
  return best
}
