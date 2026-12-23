// The wilds' rules (update-v1/WILDS-PLAN.md): what is behind the old gates, and what a player does there. The worlds
// themselves are src/wilds (the same for everyone, never saved); here is what a farm has of them: the glades it planted
// in the wild country and the bag it carries home, what the village's houses ask for, and the desert's challenges.
// Pure: the farm's side is src/farm/state/wilds.ts, where a thing lies src/wilds/places.ts. The numbers are WILDS
// (./wildsNumbers.ts, a file of its own: the farm's tables read them too).

import { span } from '../lib/time'
import { floorCount, int, intIn, isObject, isRecord, list, seconds } from '../lib/saved'
import { LANDMARKS, cellFrom, forageAt, gladeAt, type CellId, type LandmarkId } from '../wilds/places'
import { sightAt } from '../wilds/sights'
import { VILLAGER_IDS } from '../data/people'
import { chestDecor, chestGoods, rollChest, type ChestFarm } from './chests'
import { CROPS, LADDERS, ORDERS, PRODUCE, SELLABLE, cropById, type CropId, type LadderId, type ProduceId } from './data'
import type { ShopKind } from './decor'
import { orderPay } from './orders'
import { priceOf } from './prices'
import { savedPrize, sized, type Prize } from './prize'
import { randomItem } from './storage'
import { VILLAGERS, type Wish } from './village'
import { WILDS } from './wildsNumbers'

export { WILDS }

/** The three challenges of the desert, in the order they come round: the camel train that strayed, the old map's buried
 *  chest, the caravan's lamps to light one after another. */
export type RunKind = 'train' | 'map' | 'lamps'
export const RUN_KINDS: readonly RunKind[] = ['train', 'map', 'lamps']

/** A glade planted: where, its crop, how many of its places still hold it, and the seconds it has grown. */
export interface WildSpot {
  at: CellId
  crop: CropId
  n: number
  t: number
}

/** What a villager asks for: the goods (all at once: none is put in by parts), what they pay, and the thing that comes
 *  with it. Fixed when it is made. */
export interface Ask {
  lines: { good: ProduceId; want: number }[]
  coins: number
  thing: Prize
  /** it is one of the villager's wishes: which (src/farm/village); a plain favour has none */
  wish?: number
}

/** What stands between the farm and a villager: the favours done them since their last wish, and the wishes granted. */
export interface Tie {
  favours: number
  wishes: number
}

/** A house of the village: what it asks for (null: nothing now), and the seconds that stands, or it stays quiet. */
export interface House {
  ask: Ask | null
  left: number
}

/** A challenge under way: which, the seed its places come from (src/wilds/places.ts, `desertSites`), what was found (a
 *  camel's number; a dig's; a lamp's, always in their order), and the seconds left (the map has no clock: 0). */
export interface Run {
  kind: RunKind
  seed: number
  found: number[]
  left: number
}

export interface Wilds {
  /** what you carry out of the wild country, on its way to the silo and the barn */
  bag: Partial<Record<ProduceId, number>>
  spots: WildSpot[]
  /** the small things picked, each with the seconds until it is there again; the oldest first */
  picked: { at: CellId; left: number }[]
  /** the finds of the wild country's sights taken (each by the sight's own cell), kept the same way */
  taken: { at: CellId; left: number }[]
  /** always WILDS.houses of them; those not bought are empty */
  houses: House[]
  /** always WILDS.houses of them too: the people of those houses */
  ties: Tie[]
  /** the desert: the seconds until the caravan has another challenge, the last one it had, the one under way */
  desert: { wait: number; last: RunKind | null; run: Run | null }
  /** the landmarks seen, for the album */
  seen: LandmarkId[]
  /** what was done, for the album: glades planted, goods picked, villagers helped, each challenge finished whole */
  done: { planted: number; foraged: number; helped: number; train: number; map: number; lamps: number }
}

const emptyHouses = (): House[] => Array.from({ length: WILDS.houses }, () => ({ ask: null, left: 0 }))

const emptyTies = (): Tie[] => Array.from({ length: WILDS.houses }, () => ({ favours: 0, wishes: 0 }))

export const freshWilds = (): Wilds => ({
  bag: {},
  spots: [],
  picked: [],
  taken: [],
  houses: emptyHouses(),
  ties: emptyTies(),
  desert: { wait: 0, last: null, run: null },
  seen: [],
  done: { planted: 0, foraged: 0, helped: 0, train: 0, map: 0, lamps: 0 },
})

// ───────────────────────────── numbers ─────────────────────────────

type Levels = Pick<Record<LadderId, number>, 'bag' | 'bag-big' | 'village' | 'patience'>

/** How many goods the bag holds at these ladders. */
export const bagHolds = (l: Levels) => WILDS.bag + WILDS.bagStep * l.bag + WILDS.bagBigStep * l['bag-big']
/** How many goods are in a bag. */
export const bagCount = (bag: Wilds['bag']) => Object.values(bag).reduce((n, k) => n + (k ?? 0), 0)
/** Why a thing does not go into the bag, which has `room` for that many more (a thing goes in whole or stays). */
export const noRoomWords = (room: number) => (room > 0 ? `Your bag has room for only ${room}. This stays right here.` : 'Your bag is full. This stays right here.')
/** How many of a glade's places these coins sow with a crop (seeds that cost nothing, by the prices page: all). */
export const placesSown = (coins: number, seedCost: number) => (seedCost > 0 ? Math.min(WILDS.places, Math.floor(coins / seedCost)) : WILDS.places)
/** How long a crop takes in a glade: as long as in a bed, never under two hours. */
export const wildSeconds = (crop: CropId) => Math.max(WILDS.growLeast, cropById(crop).growSeconds)
/** How many of the village's houses are open: the first, and those bought. */
export const housesOpen = (l: Levels) => Math.min(WILDS.houses, 1 + l.village)
/** How long a request stands (seconds). */
export const standsFor = (l: Levels) => WILDS.stands[Math.min(WILDS.stands.length - 1, l.patience)]
/** How long a house stays quiet, by a roll of the dice. */
export const quietFor = (roll: number) => Math.round(WILDS.quiet[0] + (WILDS.quiet[1] - WILDS.quiet[0]) * roll)
/** A glade's crop is ripe (it waits for ever). */
export const isRipe = (s: WildSpot) => s.t >= wildSeconds(s.crop)
/** The bag's ladder whose step comes next: the first bag's, then the big one's (what the player sees as one bag). */
export const bagLadder = (l: Levels): 'bag' | 'bag-big' => (l.bag < LADDERS.bag.levels ? 'bag' : 'bag-big')
/** How many there are to find in a challenge: its camels, the digs over the chest, or its lamps. */
export const runSize = (kind: RunKind): number => ({ train: WILDS.camels, map: WILDS.digs, lamps: WILDS.lamps })[kind]
/** The clock a challenge sets out with (seconds; 0: it has none), and the most its clock can ever show. */
export const runClock = (kind: RunKind): number => ({ train: WILDS.train, map: 0, lamps: WILDS.lampsClock })[kind]
export const runMost = (kind: RunKind): number => runClock(kind) + (kind === 'lamps' ? WILDS.lampGives * (WILDS.lamps - 1) : 0)
/** What lighting the lamp after `lit` others gives back of the clock (seconds): the last one nothing, the trail is lit. */
export const lampGives = (lit: number): number => (lit < WILDS.lamps - 1 ? WILDS.lampGives : 0)
/** Everything of a challenge found. */
export const runWhole = (run: Run) => run.found.length >= runSize(run.kind)
/** The challenge the caravan has next: the camel train first, then all of them in turns. */
export const nextRun = (last: RunKind | null): RunKind => RUN_KINDS[last === null ? 0 : (RUN_KINDS.indexOf(last) + 1) % RUN_KINDS.length]

/** Every line of a request is in these stores. */
export const canFillAsk = (ask: Ask, inv: Partial<Record<ProduceId, number>>) => ask.lines.every((l) => (inv[l.good] ?? 0) >= l.want)

/** The landmarks' names, as the album and a first look at one say them. */
export const LANDMARK_NAMES: Readonly<Record<LandmarkId, string>> = { oasis: 'The oasis', camp: 'The tent camp', hamlet: 'The mud-brick hamlet', pond: 'The pond', grove: 'The mushroom grove' }

// ───────────────────────────── the village's requests ─────────────────────────────

const pick = <T>(rows: readonly T[], random: () => number): T => rows[Math.min(rows.length - 1, Math.floor(random() * rows.length))]

/** The thing that comes with a request: mostly two of a building material, a quarter of the time a few of a good the
 *  farm makes (never one asked for), a fifth a piece of decoration; the materials when it has none of those. */
function askThing(f: ChestFarm, asked: readonly ProduceId[], random: () => number): Prize {
  const r = random()
  if (r >= 0.55 && r < 0.8) {
    const goods = f.made.filter((g) => SELLABLE.includes(g) && !asked.includes(g))
    if (goods.length) {
      const item = pick(goods, random)
      return { item, n: chestGoods(f.level, item) }
    }
  } else if (r >= 0.8) {
    const kinds = chestDecor(f.decorOpen)
    if (kinds.length) return { decor: pick(kinds, random) }
  }
  return { item: randomItem(random), n: 2 }
}

/** What house `k`'s villager wishes for next, and how many favours it still takes to be told of it; null: every wish of
 *  theirs is granted. */
export function wishOf(k: number, tie: Tie): { wish: Wish; at: number; favours: number } | null {
  const wish = VILLAGERS[VILLAGER_IDS[k]]?.wishes[tie.wishes]
  return wish ? { wish, at: tie.wishes, favours: Math.max(0, WILDS.wishEvery - tie.favours) } : null
}

/** A villager's wish as they ask it: its goods counted as worth WILDS.wishLeast at least. */
export const wishAsk = (wish: Wish, at: number): Ask => ({
  lines: wish.lines.map((l) => ({ ...l })),
  coins: Math.min(WILDS.payMost, Math.max(orderPay(wish.lines), Math.round(WILDS.wishLeast * ORDERS.markup)) * WILDS.wishPay),
  thing: wish.thing,
  wish: at,
})

/** What house `k` asks for now: their wish, once it is due and the farm knows all its goods; else a favour. */
export function askOf(k: number, tie: Tie, f: ChestFarm, known: ProduceId[], inv: Partial<Record<ProduceId, number>>, random: () => number): Ask {
  const next = wishOf(k, tie)
  if (next && next.favours === 0 && next.wish.lines.every((l) => known.includes(l.good))) return wishAsk(next.wish, next.at)
  return makeAsk(f, known, inv, random, VILLAGERS[VILLAGER_IDS[k]]?.likes)
}

/** The goods of a favour, out of `pool` (how many of each it may ask for: `most`): one to three kinds, one after another
 *  until they are worth what a favour is (WILDS.favour). Each is drawn by how much of that it could fill, so what the
 *  machines make is asked for more than a few eggs, and what is cheap by the dozen. */
function favourLines(pool: readonly ProduceId[], most: (good: ProduceId) => number, random: () => number): Ask['lines'] {
  const [from, to] = WILDS.favour
  const worth = from + (to - from) * random()
  const left = pool.filter((g) => most(g) > 0)
  const lines: Ask['lines'] = []
  let short = worth
  while (left.length && lines.length < 3 && short > worth * FAVOUR_NEAR) {
    const fills = left.map((g) => Math.min(worth, priceOf(g) * most(g)))
    let r = random() * fills.reduce((s, w) => s + w, 0)
    const k = fills.findIndex((w) => (r -= w) < 0)
    const good = left.splice(k < 0 ? left.length - 1 : k, 1)[0]
    const want = Math.max(1, Math.min(most(good), Math.round((short * (0.5 + 0.5 * random())) / priceOf(good))))
    lines.push({ good, want })
    short -= want * priceOf(good)
  }
  return lines
}
/** A favour is worth what it should be with no more than this share of it missing. */
const FAVOUR_NEAR = 0.25

/** A favour a villager asks for: half the time what the stores could give now, else what the farm knows (of what they
 *  like, `likes`, three times in four), for WILDS.pay times what an order would pay. */
export function makeAsk(f: ChestFarm, known: ProduceId[], inv: Partial<Record<ProduceId, number>>, random: () => number, likes: readonly ProduceId[] = []): Ask {
  const liked = known.filter((g) => likes.includes(g))
  const stored = random() < 0.5 ? favourLines(SELLABLE, (g) => Math.min(WILDS.favourMost, inv[g] ?? 0), random) : []
  const lines = stored.length ? stored : favourLines(liked.length && random() < 0.75 ? liked : known, () => WILDS.favourMost, random)
  return {
    lines,
    coins: Math.min(WILDS.payMost, orderPay(lines) * WILDS.pay),
    thing: askThing(
      f,
      lines.map((l) => l.good),
      random,
    ),
  }
}

// ───────────────────────────── the desert's prizes ─────────────────────────────

/** The desert's own decoration, in the order its challenges give it: each finished whole brings the next not owned. */
export const DESERT_PIECES = ['clay-jar', 'potted-palm', 'tent-canopy', 'camel-statue', 'brass-lantern'] as const satisfies readonly ShopKind[]

/** Prizes with their coins as one sum and each good once, in the order they came (a card shows few pictures). */
export function gathered(prizes: readonly Prize[]): Prize[] {
  const coins = prizes.reduce((n, p) => n + ('coins' in p ? p.coins : 0), 0)
  const goods = new Map<ProduceId, number>()
  for (const p of prizes) if ('item' in p) goods.set(p.item, (goods.get(p.item) ?? 0) + p.n)
  return [...(coins > 0 ? [{ coins }] : []), ...[...goods].map(([item, n]) => ({ item, n })), ...prizes.filter((p) => !('coins' in p) && !('item' in p))]
}

/** What a challenge pays for what was found: a purse and a small treasure for each camel home; for the buried chest
 *  (its last dig), a fat purse and four treasures; for each lamp lit a smaller purse, and a treasure for every second one
 *  and for the last. Finished whole, the desert's next piece the farm does not own as well (`owned`), or, with all of
 *  them, coins. Nothing found: nothing. */
export function runPrizes(run: Run, f: ChestFarm, owned: readonly ShopKind[], random: () => number): Prize[] {
  const out: Prize[] = []
  if (run.kind === 'train') for (let k = 0; k < run.found.length; k++) out.push({ coins: sized(0.5, f.level) }, rollChest(f, random))
  else if (run.kind === 'lamps') for (let k = 1; k <= run.found.length; k++) out.push({ coins: sized(0.4, f.level) }, ...(k % 2 === 0 || k === WILDS.lamps ? [rollChest(f, random)] : []))
  else if (runWhole(run)) out.push({ coins: sized(3, f.level) }, ...Array.from({ length: 4 }, () => rollChest(f, random)))
  if (runWhole(run)) {
    const piece = DESERT_PIECES.find((k) => !owned.includes(k))
    out.push(piece ? { decor: piece } : { coins: sized(1, f.level) })
  }
  return gathered(out)
}

// ───────────────────────────── what a farm has out there, counted ─────────────────────────────

/** Something the wilds count, for the album (src/farm/measure.ts, `Count`): what was done, a landmark seen. */
export type WildCount = keyof Wilds['done'] | LandmarkId

export const wildCount = (w: Wilds, c: WildCount): number => (c in w.done ? w.done[c as keyof Wilds['done']] : w.seen.includes(c as LandmarkId) ? 1 : 0)

/** What waits behind the gates: the glades ripe, the houses asking and how many of those the stores can fill now, the
 *  seconds until the caravan has a challenge (0: it has one), and the challenge under way. */
export interface WildsStatus {
  ripe: number
  asks: number
  canGive: number
  wait: number
  run: Run | null
}

export const statusOf = (w: Wilds, inv: Partial<Record<ProduceId, number>>): WildsStatus => ({
  ripe: w.spots.filter(isRipe).length,
  asks: w.houses.filter((h) => h.ask).length,
  canGive: w.houses.filter((h) => h.ask && canFillAsk(h.ask, inv)).length,
  wait: w.desert.wait,
  run: w.desert.run,
})

/** What waits behind the gates in one line, for the farm news (an invitation, never a clock running out): who asks,
 *  what is ripe, the caravan; with nothing waiting, when the caravan is ready again. */
export function wildsLine(s: WildsStatus): string {
  const said = [
    ...(s.asks ? [s.asks === 1 ? 'one villager would like something' : `${s.asks} villagers would like something`] : []),
    ...(s.ripe ? [s.ripe === 1 ? 'a glade is ripe' : `${s.ripe} glades are ripe`] : []),
    ...(s.wait <= 0 && !s.run ? ['the caravan has a challenge'] : []),
  ]
  const line = said.length ? said.join(', ') : `all is calm. The caravan sets out again in ${span(Math.max(60, s.wait))}`
  return `${line[0].toUpperCase()}${line.slice(1)}.`
}

// ───────────────────────────── the save ─────────────────────────────

/** A cell as saved: whole, within WILDS.far of the gate either way; null: not one. */
function savedCell(raw: unknown): CellId | null {
  const c = cellFrom(raw)
  return c && Math.abs(c.x) <= WILDS.far && Math.abs(c.z) <= WILDS.far ? (raw as CellId) : null
}

/** Whether a cell has a small thing to pick, kept once asked: the world's answer costs a good half a millisecond a cell
 *  (what stands round it is worked out), a farm remembers up to 64 picked, and the list of saved farms reads every farm
 *  again each time it is drawn. */
const forageKnown = new Map<CellId, boolean>()
function hasForage(at: CellId): boolean {
  let has = forageKnown.get(at)
  if (has === undefined) {
    if (forageKnown.size >= 1000) forageKnown.clear()
    forageKnown.set(at, (has = !!forageAt(at)))
  }
  return has
}

function savedAsk(raw: unknown, k: number, tie: Tie): Ask | null {
  if (!isObject(raw)) return null
  const lines: Ask['lines'] = []
  for (const l of list(raw.lines)) {
    if (lines.length >= 3) break
    if (!isObject(l) || !SELLABLE.includes(l.good as ProduceId) || lines.some((x) => x.good === l.good) || !intIn(l.want, 1, 99)) continue
    lines.push({ good: l.good as ProduceId, want: l.want })
  }
  const thing = savedPrize(raw.thing)
  if (!lines.length || !thing || !intIn(raw.coins, 1, WILDS.payMost)) return null
  // (a wish the farm has not come to, or has had, is a plain favour)
  return raw.wish === tie.wishes && wishOf(k, tie) ? { lines, coins: raw.coins, thing, wish: tie.wishes } : { lines, coins: raw.coins, thing }
}

function savedRun(raw: unknown): Run | null {
  if (!isObject(raw)) return null
  const kind = RUN_KINDS.find((k) => k === raw.kind)
  if (!kind || !intIn(raw.seed, 0, 2 ** 31)) return null
  const found = [...new Set(list(raw.found).filter((k): k is number => intIn(k, 0, runSize(kind) - 1)))]
  // (the lamps are lit in their order: those past a gap were not)
  const lit = kind === 'lamps' ? found.sort((a, b) => a - b).filter((k, i) => k === i) : found
  return { kind, seed: raw.seed, found: lit, left: seconds(raw.left, runMost(kind)) }
}

/** The wilds as saved, made safe, on a farm with these ladders (a farm from before them: nothing yet). The bag holds
 *  known goods, no more than it has places for; a glade is one the wild country has, once each, no riper than ripe; a
 *  house not bought asks for nothing, and one that asks stands no longer than its requests do. */
export function sanitizeWilds(raw: unknown, ladders: Levels): Wilds {
  const out = freshWilds()
  if (!isRecord(raw)) return out
  let left = bagHolds(ladders)
  const bag = isRecord(raw.bag) ? raw.bag : {}
  for (const { id } of PRODUCE) {
    const n = Math.min(left, Object.hasOwn(bag, id) ? floorCount(bag[id]) : 0)
    if (n <= 0) continue
    out.bag[id] = n
    left -= n
  }
  for (const s of list(raw.spots)) {
    if (out.spots.length >= WILDS.spots) break
    if (!isObject(s) || !CROPS.some((c) => c.id === s.crop)) continue
    const at = savedCell(s.at)
    if (at === null || out.spots.some((x) => x.at === at) || !gladeAt(at)) continue
    const crop = s.crop as CropId
    out.spots.push({ at, crop, n: int(s.n, 1, 1, WILDS.places), t: seconds(s.t, wildSeconds(crop)) })
  }
  // (the newest are kept, as in play)
  for (const p of list(raw.picked).slice(-WILDS.pickedKept)) {
    if (!isObject(p)) continue
    const at = savedCell(p.at)
    const wait = seconds(p.left, WILDS.regrow)
    if (at !== null && wait > 0 && hasForage(at) && !out.picked.some((x) => x.at === at)) out.picked.push({ at, left: wait })
  }
  for (const p of list(raw.taken).slice(-WILDS.takenKept)) {
    if (!isObject(p)) continue
    const at = savedCell(p.at)
    const wait = seconds(p.left, WILDS.refind)
    if (at !== null && wait > 0 && sightAt(at) && !out.taken.some((x) => x.at === at)) out.taken.push({ at, left: wait })
  }
  const ties = list(raw.ties)
  out.ties = emptyTies().map((none, k): Tie => {
    const t = ties[k]
    return isObject(t) ? { favours: floorCount(t.favours), wishes: int(t.wishes, 0, 0, VILLAGERS[VILLAGER_IDS[k]].wishes.length) } : none
  })
  const houses = list(raw.houses)
  out.houses = emptyHouses().map((none, k): House => {
    const h = houses[k]
    if (k >= housesOpen(ladders) || !isObject(h)) return none
    const ask = savedAsk(h.ask, k, out.ties[k])
    return { ask, left: seconds(h.left, ask ? standsFor(ladders) : WILDS.quiet[1]) }
  })
  if (isRecord(raw.desert)) {
    const d = raw.desert
    out.desert = { wait: seconds(d.wait, WILDS.wait), last: RUN_KINDS.find((k) => k === d.last) ?? null, run: savedRun(d.run) }
  }
  out.seen = LANDMARKS.filter((id) => list(raw.seen).includes(id))
  if (isRecord(raw.done)) for (const k of Object.keys(out.done) as (keyof Wilds['done'])[]) out.done[k] = floorCount(raw.done[k])
  return out
}
