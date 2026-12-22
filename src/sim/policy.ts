// The "good player" of the pace simulation (./play.ts): each time it is free, it does the first thing on a list of
// priorities that it can do now, with the game's own functions (the ones the action button and the panels call). A
// trip costs time (./play.ts walks it): what fills up slowly is fetched once there is a good share of it, as a player
// would, not one egg at a time. Nothing here is a rule of the game: change the list to play another way.

import {
  BEDS,
  BOUGHT_MACHINES,
  CROPS,
  ESTATE,
  EXPANSION_IDS,
  GATE_SPOT,
  LADDERS,
  LADDER_IDS,
  MACHINES,
  MACHINE_IDS,
  MANAGER,
  OFFICE_STAND,
  PRODUCERS,
  PRODUCER_IDS,
  SHED,
  SHOP as SHOP_ROW,
  STORES,
  TOOLS,
  TOOL_KINDS,
  UPGRADES,
  cropById,
  produceById,
  storeOf,
  type CropId,
  type MachineId,
  type ProduceId,
  type ProducerId,
  type StoreId,
} from '../farm/data'
import { MANAGER_STAND } from '../data/market'
import { AGENT_STAND } from '../data/estate'
import { jobAdds } from '../farm/economy'
import { recipeUnlock } from '../farm/unlocks'
import { goalsNow } from '../farm/goals'
import { PARCEL_IDS, PARCELS, canBuyParcel, toWorld } from '../farm/layout'
import { STORE_GOODS } from '../farm/storage'
import { SHOP_LADDERS } from '../farm/market'
import { SKINS, SKIN_STYLES, skinPrice } from '../farm/skins'
import {
  addJob,
  agentHere,
  bedSpot,
  bedStage,
  buildBed,
  buy,
  buyLadder,
  buyApartment,
  buyLand,
  buyMachine,
  buyMarket,
  buyOffice,
  buySkin,
  buySlot,
  calendarTime,
  canAddJob,
  canUpgradeStore,
  capacity,
  fillPlace,
  nextStoreLevel,
  placesNow,
  holdsNow,
  setPlacePrice,
  takeTill,
  tillReady,
  claimDaily,
  claimGoal,
  collect,
  collectMachine,
  collectable,
  dailyWaiting,
  declineOffer,
  eventSpeed,
  farm,
  fillOrder,
  fillRequest,
  fullWater,
  giftsWaiting,
  harvestBeds,
  harvestFits,
  inLine,
  isUnlocked,
  ladderMaxed,
  ladderNextPrice,
  ladderOpen,
  machineCollectable,
  machineLock,
  machineOwned,
  machinePoint,
  machineProblem,
  machineSecondsLeft,
  machineStage,
  makeRoom,
  makeRoomPreview,
  marketForSale,
  officeMaxed,
  officePrice,
  openGifts,
  orderAt,
  owned,
  landFirst,
  upgradeLock,
  placesInLine,
  plantBeds,
  room,
  sellAll,
  sellAllPreview,
  sellToManager,
  managerPays,
  maxOf,
  sendOrder,
  sendRequest,
  lettersWaiting,
  readLetter,
  skinOwned,
  slotPrice,
  toolOwned,
  toolTake,
  upgradePrice,
  upgradeStore,
  waiting,
  waitingFor,
  waterBeds,
  bedYield,
  chestsStanding,
  openChest,
  bagHome,
  bagRoom,
  bagUsed,
  driveTo,
  endRun,
  findInRun,
  giveAsk,
  harvestWild,
  houseNow,
  pickWild,
  plantWild,
  startRun,
  wildsOpen,
  wildSpotNow,
} from '../farm/state'
import { isRipe, nextRun, WILDS } from '../farm/wilds'
import { cellId, forageAt, gladesNear } from '../wilds/places'

/** A place on the farm, to walk to. */
export interface Spot {
  x: number
  z: number
}

/** One thing the player does. */
export interface Move {
  /** in a few words, for the report: "harvest 4 beds" */
  what: string
  /** where it is done (null: a tap on a panel or the dashboard, wherever the player stands) */
  at: Spot | null
  /** does it, with the game's own function */
  run: () => unknown
  /** the taps it took on a panel, once it has run (an animal's tool: one a tap; ./play.ts gives each its time) */
  taps?: () => number
  /** what the report counts it as, when not its priority's name (a full store's way out: the manager, or Make room) */
  kind?: string
}

/** Coins kept back from buying, for the next seeds. */
export const RESERVE = 10

/** Whether the farm shop's tools, their upgrades, their skins and the two remotes are for sale (plans/animal-tools.md):
 *  on, as in play; off, to play the farm as it was before them and compare (`npm run sim` with SIM_TOOLS=off). */
let toolsForSale = true
export function sellTools(on: boolean) {
  toolsForSale = on
}

/** Whether the player plans for the jam kettle once it is open (`npm run sim` with SIM_JAM=on): grows its strawberries,
 *  keeps a sugar for its next jam and makes room in the barn when it or the mill stands full, buys it and makes jam. Off
 *  by default, as PACE was tuned: measured on 24.11, a good player has its 2,500 coins minutes after level 25, but its
 *  jam (125 coins, 30 minutes) earns less in play than the cakes the same sugar makes (levels 28–30: 175 coins a minute
 *  where 184; PACE's "play pays more" 1.34× under its 1.4×), and more while away (the night before day 14 at 46 to 50
 *  minutes of play, over its 40): the jam's numbers are a decision to take first (update-v1/NEXT.md). */
let jamPlanned = false
export function planJam(on: boolean) {
  jamPlanned = on
}

/** Whether the player saves for the shop's late upgrades as soon as each is open (`npm run sim` with SIM_SHOP=on):
 *  deeper shelves, a name in town, the shop assistant, before anything else for sale. Off by default, as PACE was tuned:
 *  the player who buys whatever is cheapest never comes to them before PACE's last level (they cost thousands). */
let shopPlanned = false
export function planShop(on: boolean) {
  shopPlanned = on
}
/** Whether the player goes through the old gates once they open (`npm run sim` with SIM_WILDS=on): helps the village,
 *  plants and gathers glades, takes the caravan's challenges, and buys the wilds' ladders with everything else. Off by
 *  default, as PACE was tuned: its last level is the one the gates open at. */
let wildsPlanned = false
export function planWilds(on: boolean) {
  wildsPlanned = on
}
/** The shop's late upgrades (LADDERS rows with a level). */
const LATE_SHOP = SHOP_LADDERS.filter((id) => LADDERS[id].level)

// ───────────────────────────── where things are ─────────────────────────────

const GATE: Spot = { x: GATE_SPOT.x, z: GATE_SPOT.z - 1.5 }
const SHOP: Spot = { x: SHED.x + 1.15, z: SHED.z }
/** Where you stand to talk to the manager (and to buy his shop): in front of his desk. */
const MARKET: Spot = { x: MANAGER_STAND.x, z: MANAGER_STAND.z }

/** The beds in patches a press reaches together: the first six, and each field of beds (EXPANSIONS). */
const PATCHES = (['main', ...EXPANSION_IDS] as const).map((name) => ({ name, beds: BEDS.filter((b) => (b.expansion ?? 'main') === name).map((b) => b.index) }))
const middleOf = (beds: number[]): Spot => ({ x: beds.reduce((s, i) => s + bedSpot(i).x, 0) / beds.length, z: beds.reduce((s, i) => s + bedSpot(i).z, 0) / beds.length })
/** Where a producer is collected from: its place, or a fruit plant's (a hive's) the first of its kind standing. */
const producerAt = (id: (typeof PRODUCER_IDS)[number]): Spot => {
  const plant = PRODUCERS[id].plant
  return plant ? (farm.layout.decor.find((d) => d.kind === plant) ?? farm.layout.places.lemon) : farm.layout.places[PRODUCERS[id].place!]
}

/** Where an animal's tool is used: its place at the fence, where its pen stands now. */
function toolAt(id: ProducerId): Spot {
  const [x, , z] = TOOLS[toolOwned(id)!].stand
  const [wx, wz] = toWorld(farm.layout.places[PRODUCERS[id].place!], x, z)
  return { x: wx, z: wz }
}
const machineAt = (id: MachineId): Spot => machinePoint(id, MACHINES[id].stand)

// ───────────────────────────── what is worth doing ─────────────────────────────

const stageIn = (beds: number[], stage: ReturnType<typeof bedStage>) => beds.filter((i) => bedStage(i) === stage)
/** Of each crop, what is in the beds now. */
const growing = (crop: CropId) => farm.beds.reduce((n, b, i) => n + (b.crop === crop ? bedYield(i) : 0), 0)
/** What the line and the orders ask for that the silo and the beds will not cover: the crop most short first. */
function shortCrop(): CropId | null {
  const asked = new Map<ProduceId, number>()
  const add = (good: ProduceId, n: number) => n > 0 && asked.set(good, (asked.get(good) ?? 0) + n)
  for (const v of waiting()) add(v.want, v.qty)
  for (let k = 0; k < farm.orders.length; k++) for (const l of orderAt(k)?.lines ?? []) add(l.good, l.want - l.have)
  // (and a neighbour's request, pinned above the board: src/farm/people)
  for (const o of farm.requests) for (const l of o.lines) add(l.good, l.want - l.have)
  let best: CropId | null = null
  let most = 0
  for (const c of CROPS) {
    const short = (asked.get(c.id) ?? 0) - farm.inv[c.id] - growing(c.id)
    if (short > most) [best, most] = [c.id, short]
  }
  return best
}
/** The mill's crops are kept in stock (its flour and sugar go into cakes). */
const MILL_STOCK = 6
const CROP_IDS = new Set<string>(CROPS.map((c) => c.id))
/** The jam kettle's first jam open at the farm's level whose fruit grows in a bed (its strawberry jam), and how many of
 *  the fruit one takes: null while the kettle is not open. */
function jamCrop(): { crop: CropId; per: number } | null {
  if (!jamPlanned || !isUnlocked('machine:kettle')) return null
  for (const r of MACHINES.kettle.recipes) {
    if (!isUnlocked(recipeUnlock('kettle', r.id))) continue
    const crop = (Object.entries(r.needs) as [string, number][]).find(([good]) => CROP_IDS.has(good))
    if (crop) return { crop: crop[0] as CropId, per: crop[1] }
  }
  return null
}
// The kitchen lane's stations (every machine after the first five: the salad bar and what follows it) are planned for,
// each from the level it opens at, bought or still for sale, as a player who means to have it would: what its next job
// takes is grown and kept back (from the shelves, and from the other machines' jobs), the machine that makes one of its
// ingredients is asked for it, the barn is given room when it stands full of what it made, and it is bought as soon as
// the coins run to it with work for it in store. Before the first of them opens (level 16) the player is as it was.
const FIRST_FIVE = new Set<MachineId>(['mill', 'loom', 'oven', 'dairy', 'kettle'])
/** The way from one station of the lane to the next and the press there, counted in taps (about 2.5 m and a press). */
const STATION_STEP = 8
const STATIONS = MACHINE_IDS.filter((id) => !FIRST_FIVE.has(id))
/** The stations open at the farm's level, each with its recipes open there. */
const stationJobs = () =>
  STATIONS.filter((id) => isUnlocked(`machine:${id}`)).flatMap((id) =>
    MACHINES[id].recipes.filter((r) => isUnlocked(recipeUnlock(id, r.id))).map((r) => ({ id, needs: r.needs as Partial<Record<ProduceId, number>> })),
  )
/** What a player keeps of a good for the stations' next jobs: one job's worth, the most any open recipe of theirs takes
 *  (`but`: not counting that station's own, which may take it). */
function stationKeeps(good: ProduceId, but?: MachineId): number {
  let n = 0
  for (const j of stationJobs()) if (j.id !== but) n = Math.max(n, j.needs[good] ?? 0)
  return n
}
/** A crop a station's next job is short of, in the silo and the beds together (null: none). */
function stationCrop(can: (c: CropId) => boolean): CropId | null {
  for (const j of stationJobs())
    for (const [good, per] of Object.entries(j.needs) as [ProduceId, number][]) if (CROP_IDS.has(good) && farm.inv[good] + growing(good as CropId) < per && can(good as CropId)) return good as CropId
  return null
}

/**
 * Which seeds go in: what the line and the orders are short of; else wheat or sugar cane while the mill would run
 * short; else what the jam kettle or a station is short of for its next job; else the quickest crop. Only seeds open
 * at the farm's level that the player can pay for.
 */
function cropToPlant(): CropId | null {
  const can = (c: CropId) => isUnlocked(`crop:${c}`) && farm.coins >= cropById(c).seedCost
  const short = shortCrop()
  if (short && can(short)) return short
  for (const c of ['wheat', 'sugarcane'] as const) if (farm.inv[c] + growing(c) < MILL_STOCK && can(c)) return c
  // once the jam kettle is open (bought or for sale), the fruit of a jam that grows in a bed, kept for a jam as the
  // mill's crops are: a player who means to buy it grows what it needs first
  const jam = jamCrop()
  if (jam && farm.inv[jam.crop] + growing(jam.crop) < jam.per && can(jam.crop)) return jam.crop
  const station = stationCrop(can)
  if (station) return station
  const quick = [...CROPS].sort((a, b) => a.growSeconds - b.growSeconds).find((c) => can(c.id))
  return quick?.id ?? null
}

/** A producer is worth the trip once half of what it holds at most is waiting (every animal of a herd together; with
 *  its tool, as much as the tool lets wait). */
function worthCollecting(id: (typeof PRODUCER_IDS)[number]) {
  const p = farm.producers[id]
  const most = maxOf(id) * p.stock.length
  const has = p.stock.reduce((a, b) => a + b, 0)
  return p.stock.length > 0 && has > 0 && has >= Math.ceil(most / 2) && p.stock.some((_, i) => collectable(id, i) > 0)
}

/** A machine is worth emptying once it has stopped (all done), or has no place left for another job. */
const worthTakingOut = (id: MachineId) => {
  const m = farm.machines[id]
  return m.done > 0 && (machineStage(id) !== 'working' || m.jobs.length >= m.capacity) && machineCollectable(id) > 0
}

/** The recipe to queue next at a machine: the dearest whose ingredients are in store (and open at the farm's level:
 *  canAddJob asks). */
const nextJob = (id: MachineId) =>
  [...MACHINES[id].recipes]
    .sort((a, b) => Number(lacks(b.makes) > 0) - Number(lacks(a.makes) > 0) || produceById(b.makes).price - produceById(a.makes).price)
    .find((r) => canAddJob(id, r) && spares(r.needs, id))

/** What the neighbours' requests still want of a good (src/farm/people: the chapter's, pinned above the board): what
 *  they ask for, and what goes into what they ask for that the store and the machines do not have yet (a cake's flour
 *  and sugar). */
function wanted(good: ProduceId, depth = 0): number {
  let n = asked(good)
  if (depth < 2)
    for (const id of MACHINE_IDS)
      for (const r of MACHINES[id].recipes) {
        const per = (r.needs as Partial<Record<ProduceId, number>>)[good]
        if (per) n += per * Math.max(0, lacks(r.makes, depth + 1) - machineMaking(id, r.makes))
      }
  return n
}
/** How many the store is short of it for them: a player makes that first, */
// (what a station keeps counts down the line too: the sandwich bar's loaf asks the oven for bread, and the bread asks
// the yeast shelf for its jar)
const lacks = (good: ProduceId, depth = 0) => Math.max(0, wanted(good, depth) + (depth === 0 ? jamKeeps(good) : 0) + stationKeeps(good) - farm.inv[good])
/** (how many of a good a machine has queued or done and not taken out yet) */
const machineMaking = (id: MachineId, good: ProduceId) => farm.machines[id].jobs.filter((j) => MACHINES[id].recipes.find((r) => r.id === j)?.makes === good).length
/** What they ask for of a good, still to go in. */
const asked = (good: ProduceId) => farm.requests.reduce((sum, o) => sum + o.lines.reduce((m, l) => m + (l.good === good ? l.want - l.have : 0), 0), 0)
/** and a job takes none of what they ask for (nor, at another machine, what the jam kettle keeps for its next jam or a
 *  station for its next job). */
const spares = (needs: Partial<Record<ProduceId, number>>, at?: MachineId) =>
  (Object.entries(needs) as [ProduceId, number][]).every(([good, n]) => farm.inv[good] - n >= asked(good) + (at === 'kettle' ? 0 : jamKeeps(good)) + stationKeeps(good, at))
/** What a player keeps for the jam kettle's next jam once it is open (./jamCrop): its fruit, grown for it, and, once the
 *  fruit is in, one sugar, milled for it before the oven and the dairy take it. */
function jamKeeps(good: ProduceId): number {
  const jam = jamCrop()
  if (!jam) return 0
  if (good === jam.crop) return jam.per
  return good === 'sugar' && farm.inv[jam.crop] >= jam.per ? 1 : 0
}

/** An order whose every line the silo and the barn can fill now. */
function orderToSend(): number {
  return farm.orders.findIndex((_, k) => {
    const o = orderAt(k)
    return !!o && o.lines.every((l) => farm.inv[l.good] >= l.want - l.have)
  })
}

// ───────────────────────────── what to buy ─────────────────────────────

interface Purchase {
  what: string
  at: Spot | null
  price: number
  buy: () => boolean
}

/** Everything there is to buy, each with its price now: the beds to build, the farm shop's upgrades and animals (and,
 *  once their herds are full, the animals' tools, their upgrades and their skins, and the two remotes), the order
 *  office's upgrades,
 *  the machines' queues, land, the manager's better price. Only what is open at the farm's level (src/farm/unlocks.ts)
 *  and what a ladder waits for is there (ladderOpen): the player sees the rest locked, and does not try it. */
function forSale(): Purchase[] {
  const out: Purchase[] = []
  BEDS.forEach((b, i) => {
    if (b.price > 0 && !b.expansion && !farm.beds[i].built && isUnlocked('bed')) out.push({ what: `build bed ${i}`, at: bedSpot(i), price: b.price, buy: () => buildBed(i) })
  })
  for (const u of UPGRADES) if (!owned(u.id) && upgradeLock(u.id) === null && !landFirst(u.id)) out.push({ what: u.name.toLowerCase(), at: SHOP, price: upgradePrice(u.id), buy: () => buy(u.id) })
  for (const id of ['slots', 'wait'] as const) if (!officeMaxed(id)) out.push({ what: `office: ${id}`, at: OFFICE_STAND, price: officePrice(id), buy: () => buyOffice(id) })
  for (const id of MACHINE_IDS) {
    const price = slotPrice(id)
    // (a station's next place only once its queue stands full: six more machines' ladders bought whether used or not
    // took the coins of everything else, the market's first)
    if (price !== null && machineLock(id) === null && (FIRST_FIVE.has(id) || farm.machines[id].jobs.length >= farm.machines[id].capacity))
      out.push({ what: `${id}: a place in its queue`, at: machineAt(id), price, buy: () => buySlot(id) })
  }
  // land is bought in the edit mode, from wherever the player stands
  for (const id of PARCEL_IDS)
    if (canBuyParcel(farm.layout, id) && isUnlocked(`parcel:${id}`)) out.push({ what: PARCELS[id].name.toLowerCase(), at: null, price: PARCELS[id].price, buy: () => buyLand(id) })
  if (ladderOpen('rate')) out.push({ what: 'a better price from the manager', at: MARKET, price: ladderNextPrice('rate'), buy: () => buyLadder('rate') })
  // the big things saved for (src/farm/economy.ts, SAVINGS): the shop, once the manager's rate is at its top; the house,
  // from the estate agent in his hours
  if (marketForSale()) out.push({ what: 'the market', at: MARKET, price: MANAGER.shopPrice, buy: () => buyMarket() })
  if (!farm.apartment.owned && agentHere()) out.push({ what: 'the house', at: AGENT_STAND, price: ESTATE.price, buy: () => buyApartment() })
  // the agent's treasure map (one more treasure chest on the farm a step: src/farm/chests.ts), in his hours
  if (ladderOpen('chests')) out.push({ what: 'the treasure map', at: AGENT_STAND, price: ladderNextPrice('chests'), buy: () => buyLadder('chests') })
  // your shop's own ladders, at its computer, once it is yours: more places, more shoppers, shoppers more often
  for (const id of SHOP_LADDERS) if (ladderOpen(id)) out.push({ what: LADDERS[id].name.toLowerCase(), at: MARKET, price: ladderNextPrice(id), buy: () => buyLadder(id) })
  if (wildsPlanned) for (const id of WILD_LADDERS) if (ladderOpen(id)) out.push({ what: LADDERS[id].name.toLowerCase(), at: null, price: ladderNextPrice(id), buy: () => buyLadder(id) })
  // the farm shop's ladders: the tools, their upgrades, the remotes
  if (toolsForSale)
    for (const id of LADDER_IDS) if (LADDERS[id].at === 'shop' && ladderOpen(id)) out.push({ what: LADDERS[id].name.toLowerCase(), at: SHOP, price: ladderNextPrice(id), buy: () => buyLadder(id) })
  // a tool's skins (src/farm/skins.ts), in its skins shop at its place: the player who buys whatever is cheapest buys
  // them too, so their prices are held to the pace as everything else's
  if (toolsForSale)
    for (const kind of TOOL_KINDS)
      if (toolOwned(kind))
        for (const style of SKIN_STYLES)
          if (!skinOwned(kind, style)) out.push({ what: `skin ${SKINS[kind][style].name.toLowerCase()}`, at: toolAt(kind), price: skinPrice(kind, style), buy: () => buySkin(kind, style) })
  return out
}

/** The cheapest thing for sale, once the coins run to it with a few left for seeds. */
function purchase(): Purchase | null {
  const sale = forSale()
  // (SIM_SHOP=on) one of the shop's late upgrades open, and its first ladders all at their top (a shop of three places
  // sells less than the manager bought): saved for, and nothing else bought meanwhile
  const grown = SHOP_LADDERS.every((id) => LADDERS[id].level || ladderMaxed(id))
  const late = shopPlanned && grown ? LATE_SHOP.filter((id) => ladderOpen(id)).sort((a, b) => ladderNextPrice(a) - ladderNextPrice(b))[0] : undefined
  if (late) {
    // bought at the shop's computer, a step from the till: its coins count, and are taken on the way
    const p = sale.find((x) => x.what === LADDERS[late].name.toLowerCase())
    return p && farm.coins + farm.market.till.coins - p.price >= RESERVE ? { ...p, buy: () => (takeTill(), p.buy()) } : null
  }
  const cheapest = sale.sort((a, b) => a.price - b.price)[0]
  return cheapest && farm.coins - cheapest.price >= RESERVE ? cheapest : null
}

// ───────────────────────────── a full store ─────────────────────────────

// What a player sells first when a store is full, in the order a player would, the best paid first: the line at the
// gate, the orders and the neighbours' requests (earlier in the list); then the shelves of your shop, once it is yours;
// then the manager, while he buys; and only then the game's own Make room, the worst price on the farm.

/** The share of the shelves' places bare before a trip to stock them is worth it (sooner while a store is full). */
const SHELF_LEAST = 0.5

/** The surplus of a store nobody wants (the line, the orders: what Make room would sell first), the biggest first. */
const surplus = (store: StoreId) => makeRoomPreview(store).goods.map((g) => g.item)

/** How many of a good the line at the gate and the orders on the board still want. */
function inDemand(good: ProduceId): number {
  let n = asked(good)
  for (const v of waiting()) if (v.want === good) n += v.qty
  for (let k = 0; k < farm.orders.length; k++) for (const l of orderAt(k)?.lines ?? []) if (l.good === good) n += l.want - l.have
  return n
}
/** A good of the silo or the barn your shop may sell (not a building material), with how many are spare (what the
 *  line, the orders and the neighbours' requests want kept back, and what a station's next job takes). */
const spareOf = (g: ProduceId) => (produceById(g).material ? 0 : Math.max(0, farm.inv[g] - inDemand(g) - stationKeeps(g)))
const SELLS = (['silo', 'barn'] as const).flatMap((st) => STORE_GOODS[st])

/** The shelves of your shop, kept stocked: each place not full topped up with its own good, an empty one given the
 *  dearest good the silo and the barn have to spare (a good may stand on several places); once at least half the
 *  shelves are bare, or a store is full, so a trip is worth it. */
function stockShelves(): Move | null {
  if (!farm.market.owned) return null
  const open = placesNow()
  const shelves = farm.market.shelves.slice(0, open)
  const bare = shelves.reduce((n, sh) => n + holdsNow() - sh.units, 0)
  const full = (['silo', 'barn'] as const).some((st) => room(st) <= 0 || waitingFor(st) > room(st))
  if (!bare || (bare < SHELF_LEAST * open * holdsNow() && !full)) return null
  const fillable = shelves.some((sh) => (sh.units === 0 ? SELLS.some((g) => spareOf(g) > 0) : sh.units < holdsNow() && sh.good !== null && spareOf(sh.good) > 0))
  if (!fillable) return null
  return {
    what: 'stock the shelves',
    at: MARKET,
    run: () => {
      for (let k = 0; k < open; k++) {
        const sh = farm.market.shelves[k]
        // the fair price, and as much over it as the shop's name carries at the same chance (LADDERS.fame)
        setPlacePrice(k, SHOP_ROW.pct.start + SHOP_ROW.fame * farm.ladders.fame)
        if (sh.units > 0 && sh.good) fillPlace(k, sh.good, Math.min(holdsNow() - sh.units, spareOf(sh.good)))
        else {
          // the dearest good to spare (a place sells as many units whatever they are worth); a place sold out keeps
          // its good, and takes another while it holds none
          const g = SELLS.filter((x) => spareOf(x) > 0).sort((x, y) => produceById(y).price - produceById(x).price)[0]
          if (g && spareOf(g) > 0) fillPlace(k, g, Math.min(holdsNow(), spareOf(g)))
        }
      }
    },
  }
}

/** Room made in a full store, the best way there is now: the manager buys its biggest surplus while he buys, else the
 *  game's own Make room. */
function clearRoom(store: StoreId, what: string): Move | null {
  const good = surplus(store).find((g) => managerPays(g) > 0)
  if (good) return { what: `sell ${good} to the manager (${what})`, at: MARKET, run: () => sellToManager(good), kind: 'manager' }
  return makeRoomPreview(store).goods.length ? { what: `make room in the ${store} (${what})`, at: null, run: () => makeRoom(store), kind: 'make room' } : null
}

/** It would have work now: a recipe of it open at the farm's level, with all it needs in store (the mill: wheat or cane). */
const workFor = (id: MachineId) => MACHINES[id].recipes.some((r) => isUnlocked(recipeUnlock(id, r.id)) && (Object.entries(r.needs) as [ProduceId, number][]).every(([good, n]) => farm.inv[good] >= n))

/** A machine the edit mode's shop sells that a player would buy: open at the farm's level, not the farm's yet, and
 *  with work for it in store; of several, the cheapest (of the first five that is the first, as it was). */
const machineWanted = (): MachineId | null =>
  BOUGHT_MACHINES.filter((id) => !machineOwned(id) && machineProblem(id) === null && workFor(id)).sort((a, b) => MACHINES[a].price! - MACHINES[b].price!)[0] ?? null
/** and the one bought now: the coins for it with a few left for seeds (null: none). */
const machineToBuy = (): MachineId | null => {
  const id = machineWanted()
  return id && farm.coins - MACHINES[id].price! >= RESERVE ? id : null
}

/** An order that can go, sent from the board. */
function sendAnOrder(): Move | null {
  const k = orderToSend()
  return k >= 0 ? { what: 'send an order', at: OFFICE_STAND, run: () => fillOrder(k) + Number(sendOrder(k)) } : null
}
/** Your shop's till, emptied once it is worth the trip. */
const takeTheTill = (): Move | null => (tillReady() ? { what: 'take the till', at: MARKET, run: () => takeTill() } : null)
/** Everyone in the line at the gate the basket can serve, sold to. */
function sellToTheLine(): Move | null {
  const n = sellAllPreview().buyers
  return n ? { what: `sell to ${n} ${n === 1 ? 'buyer' : 'buyers'}`, at: GATE, run: () => sellAll() } : null
}

// ───────────────────────────── the list ─────────────────────────────

/** The priorities, first first: each gives the move it would make now, or null. */
export const PRIORITIES: { name: string; move: () => Move | null }[] = [
  // taps on the dashboard and its panels: the level's gift boxes, the daily gift, the goals, a bigger silo or barn
  { name: 'gifts', move: () => (giftsWaiting().length ? { what: 'open the level gifts', at: null, run: () => openGifts() } : null) },
  { name: 'daily', move: () => (dailyWaiting() ? { what: 'claim the daily gift', at: null, run: () => claimDaily() } : null) },
  {
    name: 'goals',
    move: () => {
      const g = goalsNow(farm).find((x) => x.done)
      return g ? { what: `claim a goal (${g.def.id})`, at: null, run: () => claimGoal(g.def.id) } : null
    },
  },
  {
    name: 'storage',
    move: () => {
      // (with its materials in and the coins for it, a few kept for seeds)
      const id = (['silo', 'barn'] as const).find((s) => canUpgradeStore(s) && farm.coins - nextStoreLevel(s).coins >= RESERVE)
      return id ? { what: `a bigger ${STORES[id].name.toLowerCase()} (${nextStoreLevel(id).coins})`, at: null, run: () => upgradeStore(id) } : null
    },
  },
  // the beds first: a ripe or dry bed stands still, an empty one grows nothing
  {
    name: 'harvest',
    move: () => {
      for (const p of PATCHES) {
        const ripe = stageIn(p.beds, 'ripe').filter(harvestFits)
        if (ripe.length) return { what: `harvest ${ripe.length} beds`, at: middleOf(p.beds), run: () => harvestBeds(ripe) }
      }
      return null
    },
  },
  {
    name: 'water',
    move: () => {
      for (const p of PATCHES) {
        const dry = stageIn(p.beds, 'thirsty')
        if (dry.length) return { what: `water ${dry.length} beds`, at: middleOf(p.beds), run: () => waterBeds(dry) }
      }
      return null
    },
  },
  {
    name: 'plant',
    move: () => {
      for (const p of PATCHES) {
        const empty = stageIn(p.beds, 'empty')
        const crop = empty.length ? plantNow() : null
        if (crop) return { what: `plant ${crop} in ${empty.length} beds`, at: middleOf(p.beds), run: () => plantBeds(empty, crop) }
      }
      return null
    },
  },
  // the jam kettle, once open, kept going: when it, or the mill with the sugar its next jam waits for, stands with goods
  // done that the barn has no room for, the game's own Make room at once, as a player who bought it for its jam would
  // (before the kettle opens the barn is left to the end of the list, as before)
  {
    name: 'unblock',
    move: () => {
      const blocked = (m: MachineId) => farm.machines[m].done > 0 && machineCollectable(m) === 0
      const id = !jamCrop() ? undefined : (['kettle', 'mill'] as const).find((m) => blocked(m) && (m === 'kettle' || lacks('sugar') > 0))
      if (!id) return null
      const store = storeOf(MACHINES[id].recipes.find((r) => r.id === farm.machines[id].jobs[0])?.makes ?? MACHINES[id].recipes[0].makes)
      return clearRoom(store, `for the ${id}`)
    },
  },
  // a machine open and not the farm's yet, before anything cheaper, as soon as the coins run to it and there is work for
  // it in store (the mill once there is wheat to grind: it opens a whole line of goods; bought in the edit mode, from
  // wherever the player stands)
  {
    name: 'buy machine',
    move: () => {
      const id = machineToBuy()
      return id ? { what: `buy the ${id} (${MACHINES[id].price})`, at: null, run: () => buyMachine(id) } : null
    },
  },
  // spending, as soon as the coins run to it: the cheapest thing for sale (and open at the farm's level)
  {
    name: 'buy',
    move: () => {
      const p = purchase()
      return p ? { what: `buy ${p.what} (${p.price})`, at: p.at, run: () => p.buy() } : null
    },
  },
  // what is ready at the animals, the tree and the machines
  {
    name: 'collect',
    move: () => {
      const id = PRODUCER_IDS.find(worthCollecting)
      if (!id) return null
      const kind = toolOwned(id)
      if (!kind) return { what: `collect ${PRODUCERS[id].good}`, at: producerAt(id), run: () => farm.producers[id].stock.forEach((_, i) => collect(id, i)) }
      // with its tool: at the fence, its panel open, a tap at a time (each from the fullest) until all is in or the
      // barn is full
      let taps = 0
      return {
        what: `${PRODUCERS[id].good} with the ${TOOLS[kind].name.toLowerCase()}`,
        at: toolAt(id),
        run: () => {
          while (toolTake(kind) > 0) taps++
        },
        taps: () => taps,
      }
    },
  },
  {
    name: 'take out',
    move: () => {
      // (the stations have their own round, below)
      const id = MACHINE_IDS.find((m) => FIRST_FIVE.has(m) && worthTakingOut(m))
      return id ? { what: `take out of the ${id}`, at: machineAt(id), run: () => collectMachine(id) } : null
    },
  },
  // the kitchen lane's round: its stations stand side by side on one lawn, so a player goes down the row once — takes
  // out what is done and queues what each can make from the store — and does not come back for each. Worth the walk
  // once one of them stands still with a job it could do, or has stopped full
  {
    name: 'kitchen round',
    move: () => {
      const mine = STATIONS.filter((m) => machineOwned(m))
      const first = mine.find((m) => worthTakingOut(m) || (machineStage(m) !== 'working' && nextJob(m)))
      if (!first) return null
      let taps = 0
      return {
        what: 'a round of the kitchen lane',
        at: machineAt(first),
        run: () => {
          for (const id of mine) {
            const before = taps
            if (farm.machines[id].done > 0 && machineCollectable(id) > 0 && collectMachine(id)) taps++
            for (let r = nextJob(id); r && addJob(id, r.id); r = nextJob(id)) taps++
            // (the few steps to it and its button, in taps' time)
            if (taps > before && id !== first) taps += STATION_STEP
          }
        },
        taps: () => taps,
      }
    },
  },
  // selling: a neighbour's request that can go (src/farm/people: the chapter's, pinned above the board), an order that
  // can go, then the line at the gate
  {
    name: 'request',
    move: () => {
      // all of it in store: in it goes, and off; else a good of it with half its share in store (or what is left of
      // it) goes in now, set aside for it as a player would, before the line, the board and the oven take it
      const all = farm.requests.findIndex((o) => o.lines.every((l) => farm.inv[l.good] >= l.want - l.have))
      if (all >= 0) return { what: "send a neighbour's request", at: OFFICE_STAND, run: () => fillRequest(all) + Number(sendRequest(all)) }
      const some = farm.requests.findIndex((o) => o.lines.some((l) => l.have < l.want && farm.inv[l.good] >= Math.min(l.want - l.have, Math.ceil(l.want / 2))))
      return some >= 0 ? { what: "put into a neighbour's request", at: OFFICE_STAND, run: () => fillRequest(some) } : null
    },
  },
  // what a neighbour's request lacks that a machine makes: queued at once, as a player would for a friend
  {
    name: 'request job',
    move: () => {
      const id = MACHINE_IDS.find((m) => MACHINES[m].recipes.some((r) => lacks(r.makes) > machineMaking(m, r.makes) && canAddJob(m, r) && spares(r.needs, m)))
      if (!id) return null
      return {
        what: `queue jobs at the ${id} for a request`,
        at: machineAt(id),
        run: () => {
          for (const r of MACHINES[id].recipes) while (lacks(r.makes) > machineMaking(id, r.makes) && canAddJob(id, r) && spares(r.needs, id) && addJob(id, r.id));
        },
      }
    },
  },
  { name: 'order', move: sendAnOrder },
  { name: 'sell', move: sellToTheLine },
  // the neighbours' letters in the mailbox by the gate, each read to its end, its gift claimed (src/farm/people)
  {
    name: 'mail',
    move: () =>
      lettersWaiting().length
        ? {
            what: `read ${lettersWaiting().length} letters`,
            at: GATE,
            run: () => {
              for (const l of lettersWaiting()) readLetter(l.id)
            },
            taps: () => 4,
          }
        : null,
  },
  // a treasure chest standing somewhere on the map: walked to and opened as soon as nothing dearer waits (a player
  // who knows every hiding spot: the most the chests can pay, which is what the pace must hold against)
  {
    name: 'chest',
    move: () => {
      const spot = chestsStanding()[0]
      return spot ? { what: 'open a treasure chest', at: { x: spot.x, z: spot.z }, run: () => openChest(spot.id) } : null
    },
  },
  // your shop's shelves kept stocked, and its till emptied (once the shop is yours)
  { name: 'shelves', move: stockShelves },
  { name: 'till', move: takeTheTill },
  // keeping the machines busy
  {
    name: 'load',
    move: () => {
      const id = MACHINE_IDS.find((m) => nextJob(m))
      if (!id) return null
      return {
        what: `queue jobs at the ${id}`,
        at: machineAt(id),
        run: () => {
          for (let r = nextJob(id); r && addJob(id, r.id); r = nextJob(id));
        },
      }
    },
  },
  // unsticking: a full line that waits for what the farm has none of and is not growing; a full store
  {
    name: 'decline',
    move: () => {
      if (inLine().length < placesInLine()) return null
      const v = waiting().find((w) => farm.inv[w.want] < w.qty && !farm.beds.some((b) => b.crop === w.want))
      return v ? { what: `decline a buyer (${v.want})`, at: GATE, run: () => declineOffer(v.id) } : null
    },
  },
  {
    name: 'make room',
    move: () => {
      for (const store of ['silo', 'barn'] as const) {
        // what waits and does not fit, once the line, the orders and the shelves have had theirs: the manager's price
        // while he buys, else the game's own Make room (its worst price)
        if (makeRoomPreview(store).goods.length) return clearRoom(store, 'full')
        if (room(store) > 0) continue
        const good = STORE_GOODS[store].filter((g) => managerPays(g) > 0).sort((a, b) => farm.inv[b] - farm.inv[a])[0]
        if (good) return { what: `sell ${good} to the manager`, at: MARKET, run: () => sellToManager(good), kind: 'manager' }
      }
      return null
    },
  },
]

// ───────────────────────────── the wilds ─────────────────────────────

/** What a trip behind the old gates takes (seconds): through the gate and back, a stop (a door knocked on, a glade
 *  gathered and sown, a small thing picked), and a challenge of the desert played. */
export const WILD_TIME = { gates: 20, stop: 12, train: 240, map: 150 } as const
const WILD_LADDERS = LADDER_IDS.filter((id) => LADDERS[id].at === 'wilds')
/** The glades nearest the gate, and the small things to pick on the way to them. */
const wildPlaces = lazy(() => ({
  glades: gladesNear(0, 0, 900)
    .slice(0, WILDS.spots)
    .map((g) => g.id),
  forage: Array.from({ length: 81 }, (_, i) => cellId((i % 9) - 4, Math.floor(i / 9) - 4)).filter((id) => forageAt(id)),
}))
function lazy<T>(make: () => T): () => T {
  let made: T | undefined
  return () => (made ??= make())
}
/** A trip behind the gates: out, what is done there, home (its bag into the stores); how long it took, as taps. */
function trip(what: string, seconds: number, act: () => void): Move {
  return {
    what,
    at: WILD_GATE,
    run: () => {
      driveTo('wilds')
      act()
      driveTo('farm')
      bagHome()
    },
    taps: () => seconds / 0.3,
  }
}
const WILD_GATE: Spot = { x: 0, z: -20 }

/** What the player does behind the gates, first first (`planWilds`): each trip once there is something to do there. */
export const WILD: { name: string; move: () => Move | null }[] = [
  {
    name: 'the village',
    move: () => {
      const doors = farm.wilds.houses.flatMap((_, k) => (houseNow(k).canGive ? [k] : []))
      return doors.length ? trip(`help ${doors.length} villagers`, WILD_TIME.gates + WILD_TIME.stop * doors.length, () => doors.forEach(giveAsk)) : null
    },
  },
  {
    name: 'the wild country',
    move: () => {
      // once all that was planted is ripe: the dearest crop a glade grows in its shortest time, in as many glades as one
      // bag brings home
      if (bagUsed() > 0 || room('silo') < 1 || farm.wilds.spots.some((s) => !isRipe(s))) return null
      const crop = CROPS.filter((c) => isUnlocked(`crop:${c.id}`) && c.growSeconds <= WILDS.growLeast).sort((a, b) => b.price - a.price)[0]
      const glades = Math.max(1, Math.min(WILDS.spots, Math.floor(bagRoom() / (WILDS.places * crop.yield))))
      if (farm.coins < glades * WILDS.places * crop.seedCost + RESERVE) return null
      const ripe = farm.wilds.spots.map((s) => s.at)
      const { glades: all, forage } = wildPlaces()
      return trip(`gather ${ripe.length} glades and sow ${glades}`, WILD_TIME.gates + WILD_TIME.stop * (Math.max(ripe.length, glades) + 2), () => {
        ripe.forEach(harvestWild)
        all
          .filter((at) => wildSpotNow(at).stage === 'empty')
          .slice(0, glades)
          .forEach((at) => plantWild(at, crop.id))
        // two small things on the way, while the bag has room for them
        let picked = 0
        for (const at of forage) if (picked < 2 && bagRoom() >= 3 && pickWild(at) > 0) picked++
      })
    },
  },
  {
    name: 'the desert',
    move: () => {
      if (!wildsOpen() || farm.wilds.desert.wait > 0) return null
      const kind = nextRun(farm.wilds.desert.last)
      // (four camels of the five: a good player's train; the chest up)
      return trip(`the desert's ${kind}`, WILD_TIME.gates + WILD_TIME[kind], () => {
        startRun()
        for (let k = 0; k < (kind === 'train' ? 4 : WILDS.digs); k++) findInRun(k)
        endRun()
      })
    },
  },
]

// ───────────────────────────── before leaving ─────────────────────────────

/** When the visit ends (ms, on the calendar's clock: src/farm/state.ts, calendarTime) and the seconds until the next
 *  one: told by the session runner's observer as each visit begins (./journey.ts). Null: the player plays on and never
 *  leaves (./play.ts). */
let leave: { at: number; gap: number } | null = null
export function planLeave(plan: { at: number; gap: number } | null) {
  leave = plan
}
/** Before leaving, room is made in a building for at least this many goods waiting (fewer: they wait, and the animals
 *  would fill it again as the player goes round), */
const MAKE_ROOM_LEAST = 5
/** and at least this share of what it holds: less waits for the next visit, on the animals and in the machines (a full
 *  store is meant to bite, update-v1/DECISIONS.md, *Difficulty*; nothing is lost). Measured on 14.12: at 0.1 a tenth of
 *  the daily player's returns from day 2 find a store full (8–13 % on seeds 1–3) and every night pays its minutes; at 0
 *  none does, at 0.2 a fifth, and the first evening's level comes out a level short on one seed. */
const LEAVE_SHARE = 0.1
/** The last seconds of a visit, when what is left to do before leaving comes first. */
export const LEAVE_BEFORE = 180
const leaving = () => leave !== null && calendarTime() >= leave.at - LEAVE_BEFORE * 1000

/** How long a crop takes to ripen now (the week's events), and whether it ripens with no watering after its seeds'
 *  soak (sprinklers, or a crop whose soak lasts its whole growing). */
const ripensIn = (crop: CropId) => cropById(crop).growSeconds / eventSpeed('crops')
const ripensAlone = (crop: CropId) => farm.sprinkler || fullWater(crop) >= cropById(crop).growSeconds

/** The seconds until the visit ends, and then until the next one begins (Infinity: the player never leaves). */
const untilLeaving = () => (leave ? Math.max(0, (leave.at - calendarTime()) / 1000) : Infinity)
const untilBack = () => (leave ? untilLeaving() + leave.gap : Infinity)

/** The longest open crop the player can pay for that ripens by itself before the player is back (null: none). */
function longCrop(): CropId | null {
  const fits = CROPS.filter((c) => isUnlocked(`crop:${c.id}`) && farm.coins >= c.seedCost && ripensIn(c.id) <= untilBack() && ripensAlone(c.id))
  return fits.sort((a, b) => b.growSeconds - a.growSeconds)[0]?.id ?? null
}

/** The seeds that go in now: as `cropToPlant` chooses, unless they would not ripen before the visit ends; then the
 *  longest crop that ripens before the player is back (a player who leaves soon plants for the time away). */
function plantNow(): CropId | null {
  const crop = cropToPlant()
  if (!crop || ripensIn(crop) <= untilLeaving()) return crop
  return longCrop() ?? crop
}

/** The next job to queue at a machine before leaving: the dearest per press (what it adds) that is done before the
 *  player is back, with its ingredients in store. */
function jobForGap(id: MachineId) {
  const left = machineSecondsLeft(id)
  return [...MACHINES[id].recipes].sort((a, b) => jobAdds(b) - jobAdds(a)).find((r) => canAddJob(id, r) && left + r.seconds / eventSpeed('machines') <= untilBack())
}

/**
 * What a player does in a visit's last moments, before what they always do (update-v1/missions/01-loop-economy.md,
 * Foundation 5): harvest what is ripe (making room for it in the silo if it does not fit), then plant the longest open
 * crop that ripens within the time away in every empty bed, then queue each machine with the jobs that fit the time away, the dearest per press first. The farm then works
 * while they are gone, and a night pays.
 */
export const LEAVING: { name: string; move: () => Move | null }[] = [
  { name: 'harvest', move: () => PRIORITIES.find((p) => p.name === 'harvest')!.move() },
  {
    // a harvest that does not fit the silo: room made for it, so the bed can be sown for the time away; and a building
    // that cannot take what waits (a good share of it: the animals fill on as the player goes round), the best way there
    // is (./clearRoom: the manager while he buys, else Make room)
    name: 'make room',
    move: () => {
      const silo = farm.beds.some((_, i) => bedStage(i) === 'ripe' && !harvestFits(i)) && makeRoomPreview('silo').goods.length > 0
      const store = silo ? 'silo' : (['silo', 'barn'] as const).find((st) => makeRoomPreview(st).goods.reduce((n, g) => n + g.count, 0) >= Math.max(MAKE_ROOM_LEAST, capacity(st) * LEAVE_SHARE))
      return store ? clearRoom(store, 'before leaving') : null
    },
  },
  {
    name: 'plant long',
    move: () => {
      for (const p of PATCHES) {
        const empty = stageIn(p.beds, 'empty')
        const crop = empty.length ? longCrop() : null
        if (crop) return { what: `plant ${crop} in ${empty.length} beds before leaving`, at: middleOf(p.beds), run: () => plantBeds(empty, crop) }
      }
      return null
    },
  },
  {
    name: 'queue long',
    move: () => {
      const id = MACHINE_IDS.find((m) => jobForGap(m))
      if (!id) return null
      return {
        what: `queue the ${id} before leaving`,
        at: machineAt(id),
        run: () => {
          for (let r = jobForGap(id); r && addJob(id, r.id); r = jobForGap(id));
        },
      }
    },
  },
]

/** The move to make now: the first priority that has one (null: nothing useful to do); in a visit's last moments,
 *  what is left to do before leaving first. */
export function nextMove(): (Move & { rule: string }) | null {
  const list = wildsPlanned && wildsOpen() ? [...WILD, ...PRIORITIES] : PRIORITIES
  for (const p of leaving() ? [...LEAVING, ...list] : list) {
    const m = p.move()
    if (m) return { ...m, rule: m.kind ?? p.name }
  }
  return null
}

/** What is on its way while the player waits, the soonest first, in a few words: for the report's gaps. */
export function onTheWay(): string {
  const soon: { s: number; what: string }[] = []
  farm.beds.forEach((b, i) => {
    if (!b.crop || bedStage(i) === 'ripe') return
    const left = cropById(b.crop).growSeconds - b.growth
    soon.push({ s: farm.sprinkler ? left : Math.min(left, b.water), what: farm.sprinkler || left <= b.water ? `${b.crop} ripe` : `${b.crop} thirsty` })
  })
  for (const id of MACHINE_IDS) if (machineStage(id) === 'working') soon.push({ s: machineSecondsLeft(id), what: `the ${id} done` })
  if (inLine().length < placesInLine()) soon.push({ s: farm.nextVisitorIn, what: 'a buyer' })
  for (const id of PRODUCER_IDS) {
    const p = farm.producers[id]
    if (!p.stock.length) continue
    const def = PRODUCERS[id]
    const most = maxOf(id) * p.stock.length
    const need = Math.ceil(most / 2) - p.stock.reduce((a, b) => a + b, 0)
    const rate = (def.herd?.shared ? p.animals : p.stock.length) / def.every
    if (need > 0 && room(storeOf(def.good)) > 0) soon.push({ s: need / rate, what: `${def.good} to collect` })
  }
  const short = waiting().filter((v) => farm.inv[v.want] < v.qty)
  const line = short.length ? ` · line wants ${[...new Set(short.map((v) => v.want))].join(', ')}` : ''
  const first = soon.sort((a, b) => a.s - b.s)[0]
  const full = (['silo', 'barn'] as const).filter((s) => room(s) <= 0)
  return `${first ? `${first.what} in ${Math.ceil(first.s)} s` : 'nothing growing'}${line}${full.length ? ` · ${full.join(' and ')} full` : ''} · ${farm.coins} coins`
}
