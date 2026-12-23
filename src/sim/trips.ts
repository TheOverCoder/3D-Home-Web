// A trip behind the old gates as the good player makes it (./planner.ts): what it is worth, and what it really takes —
// through the gate and back, the way between the doors, the glades or the camels at a player's run, a card read and a
// press at each. The farm goes on meanwhile (./play.ts passes the same seconds at home).

import { GATE_SPOTS } from '../data/gates'
import { CONTRACTOR, CROPS, cropById, isItem, type CropId, type ProduceId } from '../farm/data'
import { cropNet } from '../farm/economy'
import { priceOf } from '../farm/prices'
import { sized } from '../farm/prize'
import { isRipe, lampGives, nextRun, wildSeconds, WILDS } from '../farm/wilds'
import { levelOf } from '../farm/xp'
import {
  bagHome,
  bagRoom,
  bagUsed,
  driveTo,
  endRun,
  farm,
  findInRun,
  findThere,
  giveAsk,
  harvestWild,
  houseNow,
  isUnlocked,
  pickWild,
  plantWild,
  room,
  startRun,
  takeFind,
  wildSpotNow,
} from '../farm/state'
import { desertSites, forageAt, gladeAt, gladesNear, cellId, trailLamps, type CellId } from '../wilds/places'
import { findOf, sightsNear } from '../wilds/sights'
import { COTTAGES } from '../wilds/village'
import { WORLDS } from '../wilds/worlds'
import type { Spot } from './policy'

/** How a player gets about out there: running (walking to a mark runs too: src/lib/route/walker.ts, RUN_SPEED), a little
 *  round what stands in the way; the curtain at a gate or a door, with the map coming in behind it on a phone; a card
 *  read and pressed; a press on something underfoot. Metres, seconds. */
export const OUT = { speed: 4.6, detour: 1.15, gate: 4, door: 1.5, card: 6, press: 2 } as const
const way = (points: readonly Spot[]) => points.slice(1).reduce((s, p, k) => s + Math.hypot(p.x - points[k].x, p.z - points[k].z), 0)
const walked = (points: readonly Spot[]) => (way(points) * OUT.detour) / OUT.speed

/** The nearest first from where one stands, and so on, back to where one began. */
function round(start: Spot, stops: readonly Spot[]): Spot[] {
  const left = [...stops]
  const out: Spot[] = [start]
  while (left.length) {
    const at = out[out.length - 1]
    left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))
    out.push(left.shift()!)
  }
  return [...out, start]
}

export interface Trip {
  what: string
  /** what it brings, in coins, over what the same goods would fetch at home */
  worth: number
  /** what it takes from the gate and back to it */
  seconds: number
  run: () => void
}

/** Out, what is done there, home (the bag into the stores). */
const trip = (what: string, worth: number, seconds: number, act: () => void): Trip => ({
  what,
  worth,
  seconds: 2 * OUT.gate + seconds,
  run: () => {
    driveTo('wilds')
    act()
    driveTo('farm')
    bagHome()
  },
})

/** What a building material is worth: what the contractor gives. */
const MATERIAL = CONTRACTOR.buys

/** What a door brings the player: the village's coins and its thing, less what the goods fetch at home. */
function doorWorth(k: number): number {
  const { ask, canGive } = houseNow(k)
  if (!ask || !canGive) return 0
  const thing = 'item' in ask.thing ? ask.thing.n * (isItem(ask.thing.item) ? MATERIAL : priceOf(ask.thing.item)) : 0
  return ask.coins + thing - ask.lines.reduce((s, l) => s + l.want * priceOf(l.good), 0)
}

/** The village: every door that asks for what the stores have. The gate says so on the farm (src/farm/Gates.tsx). */
export function villageTrip(): Trip | null {
  const doors = farm.wilds.houses.flatMap((_, k) => (doorWorth(k) > 0 ? [k] : []))
  if (!doors.length) return null
  const seconds = walked(
    round(
      WORLDS.village.start,
      doors.map((k) => COTTAGES[k].door),
    ),
  )
  return trip(
    `help ${doors.length} villagers`,
    doors.reduce((s, k) => s + doorWorth(k), 0),
    seconds + doors.length * (2 * OUT.door + OUT.card),
    () => doors.forEach(giveAsk),
  )
}

/** The glades nearest the gate (their middles), the small things to pick near it, and the four sights round it (where
 *  each one's find lies). */
const places = lazy(() => ({
  glades: gladesNear(0, 0, 900).slice(0, WILDS.spots),
  forage: Array.from({ length: 81 }, (_, i) => forageAt(cellId((i % 9) - 4, Math.floor(i / 9) - 4)))
    .filter((f) => f !== null)
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)),
  finds: sightsNear(0, 0, 200).map((s) => ({ ...findOf(s), id: s.id })),
}))
function lazy<T>(make: () => T): () => T {
  let made: T | undefined
  return () => (made ??= make())
}

/** What a round of the `n` nearest glades takes: the way, and at each the ripe crop gathered and the next one sown. */
const roundSeconds = (n: number) => 2 * OUT.gate + walked(round(WORLDS.nature.start, places().glades.slice(0, n))) + n * (2 * OUT.press + OUT.card / 2)

/** A round of planted glades, for the table (./late.ts): as many as fill a bag of `bag` places, all of one crop,
 *  gathered and sown again. What they bring less their seeds, at fair price, and the time from the gate and back to it. */
export function plantedRound(crop: CropId, bag: number): { glades: number; worth: number; seconds: number } {
  const c = cropById(crop)
  const glades = Math.min(WILDS.spots, Math.floor(bag / (WILDS.places * c.yield)))
  return { glades, worth: glades * WILDS.places * cropNet(c), seconds: roundSeconds(glades) }
}

/** The wild country: the ripe glades gathered as far as the bag goes, as many sown again with the crop that pays best a
 *  trip, and the finds of the nearest sights and the small things by the way taken into what room is left. */
export function natureTrip(rate: number): Trip | null {
  const { spots } = farm.wilds
  // (what is planted waits for ever once ripe: one trip for all of it)
  if (bagUsed() > 0 || spots.some((s) => !isRipe(s))) return null
  const each = Math.floor(bagRoom() / WILDS.places)
  // sown now, and gathered by the trip after: this many glades fill the bag
  const glades = (crop: (typeof CROPS)[number]) => Math.max(1, Math.min(WILDS.spots, Math.floor(each / crop.yield)))
  const net = (c: (typeof CROPS)[number]) => glades(c) * WILDS.places * (c.yield * priceOf(c.id) - c.seedCost)
  const pays = (c: (typeof CROPS)[number]) => (net(c) - rate * roundSeconds(glades(c))) / wildSeconds(c.id)
  const crop = CROPS.filter((c) => isUnlocked(`crop:${c.id}`)).sort((a, b) => pays(b) - pays(a))[0]
  const n = glades(crop)
  if (farm.coins < n * WILDS.places * crop.seedCost) return null
  const ripe = spots.map((s) => s.at)
  const gathered: { good: ProduceId; n: number }[] = spots.map((s) => ({ good: s.crop, n: s.n * cropById(s.crop).yield }))
  const { glades: all, forage, finds } = places()
  const ripeSites = ripe.map((at) => gladeAt(at)!)
  const sown = [...ripeSites, ...all.filter((g) => !ripe.includes(g.id) && wildSpotNow(g.id).stage === 'empty')].slice(0, n)
  const picks = forage.filter((f) => !farm.wilds.picked.some((p) => p.at === f.id)).slice(0, 2)
  const goods = gathered.reduce((s, g) => s + g.n, 0)
  let left = bagRoom() - goods
  const taken = finds.filter((f) => findThere(f.id) && f.n <= left && (left -= f.n) >= 0).slice(0, 2)
  const stops = [...new Map([...ripeSites, ...sown, ...picks].map((s) => [s.id, s])).values(), ...taken]
  if (room('silo') < goods) return null
  const seconds = walked(round(WORLDS.nature.start, stops)) + ripe.length * OUT.press + sown.length * (OUT.press + OUT.card / 2) + (picks.length + taken.length) * OUT.press
  // a round is worth what it gathers, less the seeds of the next one. A glade sown that gathered nothing (the first
  // trip's, or one more for a bigger bag) is worth what it sows: every round after it gathers and sows on one walk
  // (counted for half, no first trip was ever made, and the table said nothing of a planted glade)
  const more = Math.max(0, n - ripe.length) * WILDS.places * crop.yield * priceOf(crop.id)
  const worth =
    gathered.reduce((s, g) => s + g.n * priceOf(g.good), 0) +
    more -
    n * WILDS.places * crop.seedCost +
    [...picks, ...taken].reduce((s, f) => s + f.n * (isItem(f.good) ? MATERIAL : priceOf(f.good)), 0)
  return trip(`gather ${ripe.length} glades and sow ${sown.length}`, worth, seconds, () => {
    ripe.forEach(harvestWild)
    sown.forEach((g) => plantWild(g.id as CellId, crop.id))
    taken.forEach((f) => takeFind(f.id))
    picks.forEach((f) => bagRoom() >= f.n && pickWild(f.id))
  })
}

/** The search for the buried chest: a sketch and a warm hint after a minute, a mark after three. */
const SEARCH = 150

/** How many of the caravan's lamps a player lights before their clock runs out, and the seconds left then: each next one
 *  walked to from the last, `detour` times as far as it is, `press` seconds at it (finding the next one too). */
export function lampsLit(seed: number, detour: number = OUT.detour, press: number = OUT.press): { lit: number; left: number } {
  let left: number = WILDS.lampsClock
  let at: Spot = WORLDS.desert.start
  let lit = 0
  for (const l of trailLamps(seed)) {
    left -= (way([at, l]) * detour) / OUT.speed + press
    if (left <= 0) return { lit, left: 0 }
    left += lampGives(lit)
    lit++
    at = l
  }
  return { lit, left }
}
/** About what the whole trail takes (its ring is some 390 m round). */
const TRAIL = 115

/** The desert: the caravan's challenge, once it has one: the nearest camels first, as many as the clock allows; the
 *  buried chest found and dug up; or the lamps of the trail lit in their order while the clock lasts. */
export function desertTrip(): Trip | null {
  if (farm.wilds.desert.wait > 0) return null
  const kind = nextRun(farm.wilds.desert.last)
  const level = levelOf(farm.xp.points)
  // about what it pays (src/farm/wilds.ts, runPrizes: a purse and a chest's roll each, about a minute's coins)
  const roll = sized(0.5, level) * 0.6
  const worth = { train: WILDS.camels * (sized(0.5, level) + roll), map: sized(3, level) + 4 * roll, lamps: WILDS.lamps * sized(0.4, level) + 4 * roll }[kind]
  const takes = { train: WILDS.train * 0.9, map: SEARCH + WILDS.digs * OUT.press, lamps: TRAIL }[kind]
  return trip(`the desert's ${kind}`, worth, 2 * OUT.card + takes, () => {
    const run = startRun()
    if (!run) return
    if (kind === 'map') for (let k = 0; k < WILDS.digs; k++) findInRun(k)
    else if (kind === 'lamps') for (let k = 0, n = lampsLit(run.seed).lit; k < n; k++) findInRun(k)
    else {
      const camels = desertSites(run.seed).camels.map((c, k) => ({ ...c, k }))
      let at: Spot = WORLDS.desert.start
      let t = 0
      while (camels.length) {
        camels.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))
        const c = camels.shift()!
        t += walked([at, c]) + OUT.press
        // (the train is walked home to the fire within its clock)
        if (t + walked([c, WORLDS.desert.start]) > WILDS.train) break
        findInRun(c.k)
        at = c
      }
    }
    endRun()
  })
}

/** The trips there are, each with its gate on the farm's plaza. */
export const TRIPS: { name: string; gate: Spot; trip: (rate: number) => Trip | null }[] = [
  { name: 'the village', gate: GATE_SPOTS.village.arrive, trip: villageTrip },
  { name: 'the wild country', gate: GATE_SPOTS.nature.arrive, trip: natureTrip },
  { name: 'the desert', gate: GATE_SPOTS.desert.arrive, trip: desertTrip },
]
