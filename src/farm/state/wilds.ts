import { farmSound } from '../../audio/sound'
import { rewardSound } from '../../audio/rewardSound'
import { debugSet } from '../../lib/debug'
import { onHere } from '../../lib/quiet'
import { coinSum } from '../../ui/coinSum'
import { forageAt, gladeAt, type CellId, type LandmarkId } from '../../wilds/places'
import { SIGHTS, sightAt } from '../../wilds/sights'
import type { ChestFarm } from '../chests'
import { count, cropById, isItem, STORE_IDS, storeOf, STORES, type CropId, type ProduceId, type StoreId } from '../data'
import { shareOut } from '../ledger'
import { prizeWords, type Prize } from '../prize'
import { priceOf } from '../prices'
import {
  bagCount,
  bagHolds,
  canFillAsk,
  DESERT_PIECES,
  housesOpen,
  isRipe,
  lampGives,
  LANDMARK_NAMES,
  askOf,
  nextRun,
  noRoomWords,
  placesSown,
  quietFor,
  runClock,
  runPrizes,
  runSize,
  runWhole,
  standsFor,
  statusOf,
  WILDS as N,
  wildSeconds,
  type Ask,
  type Run,
  type Wilds,
  type WildsStatus,
} from '../wilds'
import { levelOf } from '../xp'
import { knownGoods } from './buyers'
import { bump, cropOpen, eventSpeed, farm, isUnlocked, levelOpen, random, save, toast, type At } from './core'
import { sold } from './ledger'
import { gainXp } from './levels'
import { give, rewarded } from './rewards'
import { store } from './stores'

// The wilds, in the save (src/farm/wilds.ts has the rules, src/wilds the worlds): what you plant and pick in the wild
// country and carry home in your bag, what the village's houses ask for, the desert's challenges. A place out there is
// named by its cell (src/wilds/places.ts), so nothing here knows how a world is made or where you stand in it.

declare module './core' {
  interface FarmData {
    /** what the farm has behind the old gates (src/farm/wilds.ts) */
    wilds: Wilds
  }
}

/** The old gates are open (their level, or everything open). */
export const wildsOpen = () => levelOpen(N.opens)

// The village asks by itself, on the farm's dice, so it is quiet where the game is tested (src/lib/quiet.ts: under
// Vitest and in the simulation, and on a ?debug page unless it says `&wilds=on`): no house asks, none stops asking. What
// grows, the bag and the caravan's rest roll no dice and always go on. A test turns the village on with
// `quietWilds(false)`.
let quiet = !onHere('wilds')

/** For the tests: the village quiet (true: no house asks by itself), or asking as in play (false). */
export function quietWilds(on: boolean) {
  quiet = on
  bump()
}

/** What the farm is, for what is rolled out there. */
const chestFarm = (): ChestFarm => ({ level: levelOf(farm.xp.points), made: farm.made, decorOpen: (kind) => isUnlocked(`decor:${kind}`) })

let hooked = false
/** ?debug: the village's switch and the wilds as they stand, for the tests and the scene (`__home.wilds`). */
function hook() {
  if (hooked || typeof window === 'undefined' || !('__home' in window)) return
  hooked = true
  debugSet('wilds', { now: () => farm.wilds, status: wildsStatus, house: houseNow, spot: wildSpotNow, quiet: quietWilds, start: startRun, find: findInRun, take: takeFind, end: endRun })
}

/** What house `k` asks for now. */
const newAsk = (k: number): Ask => askOf(k, farm.wilds.ties[k], chestFarm(), knownGoods(), farm.inv, random)

/** The wilds go on for `dt` seconds (the farm's time: in play and while away): the glades grow (the harvest festival's
 *  too), what was picked or found comes back, the caravan rests; the village's houses ask, and stop asking; and at home the bag
 *  is put away as room comes. */
export function growWilds(dt: number) {
  hook()
  const w = farm.wilds
  const crops = eventSpeed('crops')
  for (const s of w.spots) s.t = Math.min(wildSeconds(s.crop), s.t + dt * crops)
  if (w.picked.length) {
    for (const p of w.picked) p.left -= dt
    if (w.picked.some((p) => p.left <= 0)) w.picked = w.picked.filter((p) => p.left > 0)
  }
  if (w.taken.length) {
    for (const p of w.taken) p.left -= dt
    if (w.taken.some((p) => p.left <= 0)) {
      w.taken = w.taken.filter((p) => p.left > 0)
      bump()
    }
  }
  w.desert.wait = Math.max(0, w.desert.wait - dt)
  bagHome()
  if (quiet || !wildsOpen()) return
  for (let k = 0; k < housesOpen(farm.ladders); k++) {
    const h = w.houses[k]
    h.left = Math.max(0, h.left - dt)
    if (h.left > 0) continue
    // a request's time is over, or a quiet while is: mostly it asks then (a farm that has helped nobody yet: always,
    // or its first look at the village could find no one at the door)
    if (h.ask || (w.done.helped > 0 && random() >= N.asks)) w.houses[k] = { ask: null, left: quietFor(random()) }
    else w.houses[k] = { ask: newAsk(k), left: standsFor(farm.ladders) }
    bump()
  }
}

/** What waits behind the gates now (src/farm/wilds.ts, WildsStatus). */
export const wildsStatus = (): WildsStatus => statusOf(farm.wilds, farm.inv)

// ───────────────────────────── the bag ─────────────────────────────

/** How many goods are in the bag, and how many more it takes. */
export const bagUsed = () => bagCount(farm.wilds.bag)
export const bagRoom = () => Math.max(0, bagHolds(farm.ladders) - bagUsed())

function intoBag(id: ProduceId, n: number) {
  farm.wilds.bag[id] = (farm.wilds.bag[id] ?? 0) + n
}

/** The bag into the silo and the barn, as far as they have room (what does not fit stays in it, and goes in by itself as
 *  room comes): how many went in (none while you are still out there). `at`: where you stand, for the pictures to fly from. */
export function bagHome(at?: At): number {
  const bag = farm.wilds.bag
  const goods = Object.keys(bag) as ProduceId[]
  if (!goods.length || farm.place === 'wilds') return 0
  const went: string[] = []
  let first: ProduceId | undefined
  let n = 0
  for (const id of goods) {
    const have = bag[id] ?? 0
    const k = store(id, have, at)
    if (k <= 0) continue
    if (k >= have) delete bag[id]
    else bag[id] = have - k
    went.push(count(id, k))
    first ??= id
    n += k
  }
  if (!n) return 0
  // (which building is full, and how many of its goods wait for it)
  const waits = STORE_IDS.map((s) => ({ s, n: (Object.keys(bag) as ProduceId[]).reduce((sum, id) => sum + (storeOf(id) === s ? (bag[id] ?? 0) : 0), 0) })).find((x) => x.n > 0)
  toast(waits ? `The ${STORES[waits.s].name.toLowerCase()} is full · ${waits.n} ${waits.n === 1 ? 'stays' : 'stay'} in your bag` : `+ ${went.join(', ')} from your bag`, first)
  bump()
  save()
  return n
}

// ───────────────────────────── the wild country ─────────────────────────────

const spotAt = (at: CellId) => farm.wilds.spots.find((s) => s.at === at)

/** A glade as it stands: empty, growing (its crop, the seconds left at the pace now) or ripe; `n`: how many of its
 *  places hold the crop. */
export function wildSpotNow(at: CellId): { stage: 'empty' | 'growing' | 'ripe'; crop?: CropId; n: number; seconds: number } {
  const s = spotAt(at)
  if (!s) return { stage: 'empty', n: 0, seconds: 0 }
  return isRipe(s) ? { stage: 'ripe', crop: s.crop, n: s.n, seconds: 0 } : { stage: 'growing', crop: s.crop, n: s.n, seconds: (wildSeconds(s.crop) - s.t) / eventSpeed('crops') }
}

/** Plants a crop in every place of a glade, or in as many as the coins allow, its seeds bought as they go in: how many
 *  places (0: no glade there, one planted already, all the farm may have growing, the crop not open, no coins). */
export function plantWild(at: CellId, crop: CropId): number {
  const w = farm.wilds
  if (!wildsOpen() || !gladeAt(at) || spotAt(at) || w.spots.length >= N.spots || !cropOpen(crop)) return 0
  const { seedCost } = cropById(crop)
  const n = placesSown(farm.coins, seedCost)
  if (n <= 0) return 0
  farm.coins -= seedCost * n
  w.spots.push({ at, crop, n, t: 0 })
  w.done.planted += 1
  farm.started = true
  if (!farm.planted.includes(crop)) farm.planted.push(crop)
  gainXp('plant', n)
  bump()
  save()
  return n
}

/** Gathers a ripe glade into the bag, place by place, as many places as the bag has room for (a place goes in whole or
 *  stays): how many goods. The last place gathered, the glade is empty again. */
export function harvestWild(at: CellId): number {
  const w = farm.wilds
  const s = spotAt(at)
  if (!s || !isRipe(s)) return 0
  const each = cropById(s.crop).yield
  const places = Math.min(s.n, Math.floor(bagRoom() / each))
  if (places <= 0) {
    toast(noRoomWords(bagRoom()), s.crop)
    return 0
  }
  const n = places * each
  intoBag(s.crop, n)
  s.n -= places
  if (s.n <= 0) w.spots = w.spots.filter((x) => x !== s)
  farm.stats.harvested += n
  farm.got[s.crop] += n
  gainXp('harvest', places)
  rewarded('harvest', [{ item: s.crop, n }])
  toast(`+ ${count(s.crop, n)}${s.n > 0 ? ' · the rest stays right here' : ''}`, s.crop)
  bump()
  save()
  return n
}

/** Picks the small thing in a chunk of the wild country, whole into the bag; it is there again for you after a while:
 *  how many goods (0: nothing there, or picked already, or the bag has no room for it). */
export function pickWild(at: CellId): number {
  const w = farm.wilds
  const f = wildsOpen() ? forageAt(at) : null
  if (!f || w.picked.some((p) => p.at === at)) return 0
  if (bagRoom() < f.n) {
    toast(noRoomWords(bagRoom()), f.good)
    return 0
  }
  intoBag(f.good, f.n)
  // (the oldest forgotten past WILDS.pickedKept: it is there again a little early)
  w.picked = [...w.picked, { at, left: N.regrow }].slice(-N.pickedKept)
  w.done.foraged += f.n
  farm.got[f.good] += f.n
  gainXp('collect', f.n)
  rewarded('collect', [{ item: f.good, n: f.n }])
  toast(`+ ${count(f.good, f.n)}`, f.good)
  bump()
  save()
  return f.n
}

/** Whether a sight of the wild country has its find: there is a sight in that cell, and what was in it was not taken of late. */
export const findThere = (at: CellId) => !!sightAt(at) && !farm.wilds.taken.some((p) => p.at === at)

/** Takes a sight's find, whole into the bag; there is another after WILDS.refind: how many goods (0: no sight there,
 *  or its find taken already, or the bag has no room for it). */
export function takeFind(at: CellId): number {
  const w = farm.wilds
  const s = wildsOpen() ? sightAt(at) : null
  if (!s || !findThere(at)) return 0
  const { good, n } = SIGHTS[s.kind].find
  if (bagRoom() < n) {
    toast(noRoomWords(bagRoom()), good)
    return 0
  }
  intoBag(good, n)
  // (the oldest forgotten past WILDS.takenKept)
  w.taken = [...w.taken, { at, left: N.refind }].slice(-N.takenKept)
  w.done.foraged += n
  farm.got[good] += n
  gainXp('collect', n)
  rewarded('collect', [{ item: good, n }])
  toast(`+ ${count(good, n)} from ${SIGHTS[s.kind].name}`, good)
  bump()
  save()
  return n
}

/** A landmark come upon: remembered for the album, said the first time; whether it was new. */
export function sawLandmark(id: LandmarkId): boolean {
  if (!(id in LANDMARK_NAMES) || farm.wilds.seen.includes(id)) return false
  farm.wilds.seen.push(id)
  toast(`You found it: ${LANDMARK_NAMES[id].toLowerCase()}`, 'sparkles')
  bump()
  save()
  return true
}

// ───────────────────────────── the village ─────────────────────────────

/** A house of the village as its card shows it: open or not, what it asks for and how long that stands (or the house
 *  stays quiet), how many of each good the stores have, and whether all of it is there. */
export function houseNow(k: number): { open: boolean; ask: Ask | null; left: number; have: number[]; canGive: boolean } {
  const open = Number.isInteger(k) && k >= 0 && k < housesOpen(farm.ladders)
  const h = open ? farm.wilds.houses[k] : { ask: null, left: 0 }
  return { open, ask: h.ask, left: h.left, have: h.ask ? h.ask.lines.map((l) => Math.min(l.want, farm.inv[l.good])) : [], canGive: !!h.ask && canFillAsk(h.ask, farm.inv) }
}

/** The house is quiet for a while. */
const hush = (k: number) => {
  farm.wilds.houses[k] = { ask: null, left: quietFor(random()) }
}

/** Gives a villager everything they ask for, straight out of the silo and the barn, for their coins and the thing with
 *  them: whether all of it was there. Counted as sold, in the sales book and as XP like any sale, and a kindness more. */
export function giveAsk(k: number): boolean {
  const { ask, canGive } = houseNow(k)
  if (!ask || !canGive) return false
  for (const l of ask.lines) farm.inv[l.good] -= l.want
  hush(k)
  // (a wish granted: the way to the next begins)
  const tie = farm.wilds.ties[k]
  if (ask.wish !== undefined) farm.wilds.ties[k] = { favours: 0, wishes: tie.wishes + 1 }
  else tie.favours += 1
  farm.wilds.done.helped += 1
  farm.stats.sold += ask.lines.reduce((n, l) => n + l.want, 0)
  farm.stats.earned += ask.coins
  const shares = shareOut(
    ask.coins,
    ask.lines.map((l) => priceOf(l.good) * l.want),
  )
  ask.lines.forEach((l, i) => sold('village', l.good, l.want, shares[i]))
  // (a building material is a surprise, counted as one is)
  if ('item' in ask.thing && isItem(ask.thing.item)) farm.got[ask.thing.item] += ask.thing.n
  const tier = give([{ coins: ask.coins }, ask.thing], 'favour')
  gainXp('favour')
  gainXp('sale', ask.coins)
  toast(`+ ${coinSum(ask.coins)} coins · ${prizeWords(ask.thing)}`, 'coin')
  rewardSound('favour', tier)
  bump()
  save()
  return true
}

/** Asks a villager for something else: the request goes, and the house is quiet for a while; whether it asked. A wish
 *  is never lost: it comes again after one more favour. */
export function passAsk(k: number): boolean {
  const { ask } = houseNow(k)
  if (!ask) return false
  if (ask.wish !== undefined) farm.wilds.ties[k].favours = N.wishEvery - 1
  hush(k)
  farmSound('decline')
  bump()
  save()
  return true
}

/** The village's next house has just been bought: it asks at once. */
export function houseBought() {
  const k = housesOpen(farm.ladders) - 1
  farm.wilds.houses[k] = { ask: newAsk(k), left: standsFor(farm.ladders) }
}

/** A step of patience has just been bought: what is asked for already stands longer too. */
export function patienceBought() {
  const more = standsFor(farm.ladders) - standsFor({ ...farm.ladders, patience: farm.ladders.patience - 1 })
  for (const h of farm.wilds.houses) if (h.ask) h.left += more
}

// ───────────────────────────── the desert ─────────────────────────────

/** Takes the caravan's challenge: the camel train first, then all in turns; null while it rests, while one is under way, or
 *  anywhere but behind the gates. */
export function startRun(): Run | null {
  const d = farm.wilds.desert
  if (!wildsOpen() || farm.place !== 'wilds' || d.run || d.wait > 0) return null
  const kind = nextRun(d.last)
  d.run = { kind, seed: Math.floor(random() * 2 ** 31), found: [], left: runClock(kind) }
  bump()
  save()
  return d.run
}

/** Something of the challenge found: camel `k` walks with you, dig `k` over the chest is done, or lamp `k` is lit (only
 *  the next in their order, and it gives back some of the clock); whether it was new. The caravan's rest begins as there
 *  is something to be paid for (the first camel or lamp; the chest up): leaving with nothing uses nothing up. */
export function findInRun(k: number): boolean {
  const d = farm.wilds.desert
  const run = d.run
  if (!run || !Number.isInteger(k) || k < 0 || k >= runSize(run.kind) || run.found.includes(k) || (runClock(run.kind) > 0 && run.left <= 0)) return false
  if (run.kind === 'lamps') {
    if (k !== run.found.length) return false
    run.left += lampGives(k)
  }
  run.found.push(k)
  if (d.wait <= 0 && (run.kind !== 'map' || runWhole(run))) d.wait = N.wait
  bump()
  save()
  return true
}

/** A challenge's clock (the map has none), on the scene's time (the scene stops it under a card and while the page is
 *  hidden); with the whole trail lit it stands. At 0 the scene ends the run (`endRun`). */
export function tickRun(dt: number) {
  const run = farm.wilds.desert.run
  if (run && runClock(run.kind) > 0 && dt > 0 && !(run.kind === 'lamps' && runWhole(run))) run.left = Math.max(0, run.left - dt)
}

/** The challenge is over — all found, its time up, or you left: what was found is paid at once. What it paid. */
export function endRun(): Prize[] {
  const d = farm.wilds.desert
  const run = d.run
  if (!run) return []
  d.run = null
  const owned = DESERT_PIECES.filter((k) => farm.layout.stored[k] > 0 || farm.layout.decor.some((p) => p.kind === k))
  const prizes = runPrizes(run, chestFarm(), owned, random)
  if (prizes.length) {
    d.last = run.kind
    if (runWhole(run)) farm.wilds.done[run.kind] += 1
    rewardSound('wilds', give(prizes, 'wilds'))
  }
  bump()
  save()
  return prizes
}

/** What the bag still has for a building while you are at home (./ready.ts: it waits for room there). */
export const bagWaits = (store: StoreId) =>
  farm.place === 'wilds' ? 0 : (Object.keys(farm.wilds.bag) as ProduceId[]).reduce((n, id) => n + (storeOf(id) === store ? (farm.wilds.bag[id] ?? 0) : 0), 0)
