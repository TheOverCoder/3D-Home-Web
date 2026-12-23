import { VILLAGER_IDS, personById } from '../../data/people'
import { span } from '../../lib/time'
import { gladeAt, type CellId } from '../../wilds/places'
import type { WorldId } from '../../wilds/worlds'
import { CROPS, PRODUCE, XP_FOR, produceById, type CropDef, type CropId, type LadderId, type ProduceId } from '../data'
import {
  bagCount,
  bagHolds,
  housesOpen,
  isRipe,
  nextRun,
  placesSown,
  runClock,
  runSize,
  runWhole,
  WILDS,
  wishOf,
  wildSeconds,
  type Ask,
  type Run,
  type RunKind,
  type Tie,
  type Wilds,
  type WildsStatus,
} from '../wilds'
import { VILLAGERS } from '../village'
import { xpForSale } from '../xp'

// What the wilds' cards and their chip at the top say (./Cards.tsx, ./WildsHud.tsx draw them), worked out from the farm
// they are given: nothing here reads the farm or the screen, so every word of them is held by ./view.test.ts.

type Levels = Pick<Record<LadderId, number>, 'bag' | 'bag-big' | 'village' | 'patience'>

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`

/** A walk in words: to the ten metres, and past a kilometre in kilometres. */
export function farWords(m: number): string {
  if (m >= 995) return `${(m / 1000).toFixed(1)} km`
  return `${Math.max(10, Math.round(m / 10) * 10)} m`
}

// ───────────────────────────── a villager at their table ─────────────────────────────

/** A villager's wish as their card says it: its name, their words as they ask and as they get it; null for a favour. */
export function wishWords(house: number, ask: Pick<Ask, 'wish'> | null): { title: string; say: string; thanks: string } | null {
  return ask?.wish === undefined ? null : (VILLAGERS[VILLAGER_IDS[house]]?.wishes[ask.wish] ?? null)
}

/** How far a villager's next wish is, for the card that asks for nothing or says thanks; null: there is none left. A wish
 *  that is due waits until the farm knows all its goods (`askOf`): the card names what it waits for. */
export function wishSoon(house: number, tie: Tie, known: readonly ProduceId[]): string | null {
  const next = wishOf(house, tie)
  if (!next) return null
  const name = personById(VILLAGER_IDS[house]).name
  if (next.favours) return `${many(next.favours, 'more favour', 'more favours')} and ${name} has a wish`
  const lacks = next.wish.lines.find((l) => !known.includes(l.good))?.good
  if (!lacks) return `${name} has a wish for you soon`
  return `${name} has a wish, once you can ${CROPS.some((c) => c.id === lacks) ? 'grow' : 'make'} ${produceById(lacks).plural}`
}

// ───────────────────────────── the bag ─────────────────────────────

export interface PlantedRow {
  at: CellId
  crop: CropId
  /** ripe, or the real seconds until it is */
  ripe: boolean
  seconds: number
  /** metres away */
  far: number
}
export interface BagView {
  held: number
  holds: number
  goods: { good: ProduceId; n: number }[]
  planted: PlantedRow[]
}

/** The bag's card: what is in it, and every glade planted, the ripe ones first and then the soonest; how far each is
 *  from `you` (a point of the wild country; null: from the gate). `speed`: how fast crops grow now. */
export function bagView(w: Pick<Wilds, 'bag' | 'spots'>, ladders: Levels, you: { x: number; z: number } | null, speed = 1): BagView {
  const from = you ?? { x: 0, z: 0 }
  return {
    held: bagCount(w.bag),
    holds: bagHolds(ladders),
    goods: PRODUCE.flatMap(({ id }) => ((w.bag[id] ?? 0) > 0 ? [{ good: id, n: w.bag[id] ?? 0 }] : [])),
    planted: w.spots
      .map((s) => {
        const g = gladeAt(s.at)
        return { at: s.at, crop: s.crop, ripe: isRipe(s), seconds: (wildSeconds(s.crop) - s.t) / speed, far: g ? Math.hypot(g.x - from.x, g.z - from.z) : 0 }
      })
      .sort((a, b) => a.seconds - b.seconds || a.far - b.far),
  }
}

// ───────────────────────────── a glade to plant ─────────────────────────────

export interface SpotChoice {
  crop: CropDef
  /** how long it grows there now (real seconds) */
  seconds: number
  /** how many of the glade's places the coins sow (0: none), and what they cost (a whole glade's when none) */
  places: number
  price: number
  /** what the places sown bring (a whole glade's when none) */
  brings: number
}

/** What a glade can be planted with: the crops the farm has open, each for as many of its places as the coins sow. */
export const spotChoices = (open: (id: CropId) => boolean, coins: number, speed = 1): SpotChoice[] =>
  CROPS.filter((c) => open(c.id)).map((crop) => {
    const places = placesSown(coins, crop.seedCost)
    const sown = places || WILDS.places
    return { crop, seconds: wildSeconds(crop.id) / speed, places, price: crop.seedCost * sown, brings: crop.yield * sown }
  })

/** Whether what a planting brings goes home in one bag. */
export const fitsWords = (brings: number, holds: number) => (brings <= holds ? `Fits your bag: ${brings} of ${holds}` : `Brings ${brings}, your bag holds ${holds}`)

/** Why a glade cannot be planted now, or null. */
export const spotFull = (spots: number) => (spots >= WILDS.spots ? 'Twelve spots are growing. Gather one to plant here.' : null)

// ───────────────────────────── the village ─────────────────────────────

/** The XP a request is worth once given (state/wilds.ts, giveAsk: a kindness, and a sale's). */
export const favourXp = (ask: Ask) => XP_FOR.favour + xpForSale(ask.coins)

// ───────────────────────────── the gates ─────────────────────────────

/** What each gate's card says of the world behind it. */
export const GATES: Record<WorldId, { title: string; line: string }> = {
  desert: { title: 'The desert', line: 'A caravan rests by the oasis. Every few hours it has a challenge.' },
  nature: { title: 'The wild country', line: 'Plant the clearings, pick what grows, and carry it home.' },
  village: { title: 'The village', line: 'Neighbours who would love what your farm makes.' },
}

/** What waits behind a gate now, as its card's chips: a short word each, `good` when there is something to do. */
export function gateChips(world: WorldId, s: WildsStatus, w: Pick<Wilds, 'spots'>, ladders: Levels): { words: string; good: boolean }[] {
  if (world === 'desert') return [s.wait > 0 ? { words: restWords(s.wait), good: false } : { words: 'A challenge is ready', good: true }]
  if (world === 'nature') return [...(s.ripe ? [{ words: `${many(s.ripe, 'glade', 'glades')} ripe`, good: true }] : []), { words: `${w.spots.length} of ${WILDS.spots} planted`, good: false }]
  return [...(s.asks ? [{ words: `${s.asks} asking`, good: s.canGive > 0 }] : [{ words: 'All calm', good: false }]), { words: many(housesOpen(ladders), 'open house', 'open houses'), good: false }]
}

// ───────────────────────────── the desert ─────────────────────────────

/** The caravan's rest, as the leader's card and the gate say it. */
export const restWords = (wait: number) => `The caravan rests · ${span(Math.max(60, wait))}`

/** What the caravan's leader says of the challenge it has next. */
export const RUN_START: Record<RunKind, { title: string; art: 'sun' | 'crescent-moon'; line: string; chips: string[]; go: string }> = {
  train: {
    title: 'The camel train',
    art: 'sun',
    line: 'Five camels wandered off. Walk them home, and keep what they carry.',
    chips: [`${WILDS.camels} camels`, `${WILDS.train / 60} minutes`],
    go: 'Go find them',
  },
  map: { title: 'The old map', art: 'sun', line: 'I have an old map. X marks something nice.', chips: ['One chest', 'No clock'], go: 'Go find it' },
  lamps: {
    title: "The caravan's lamps",
    art: 'crescent-moon',
    line: 'We come home after dark, and the lamps on the trail are out. Light one, and you will see the next!',
    chips: [`${WILDS.lamps} lamps`, 'Each one adds time'],
    go: 'Go light them',
  },
}
export const startWords = (last: RunKind | null) => RUN_START[nextRun(last)]

/** A challenge's count at the top: the camels walking with you, the lamps lit, or what to do with the map. */
export const runWords = (run: Run) => (run.kind === 'map' ? 'The map' : `${run.found.length} of ${runSize(run.kind)}`)
/** A challenge with a clock to show beside its count. */
export const runTimed = (run: Run | null) => !!run && runClock(run.kind) > 0

/** How a challenge ended, as its card's title and line (`found`: camels home, digs done, or lamps lit). */
export function endWords(kind: RunKind, found: number, prizes: number): { title: string; line: string | null } {
  if (!prizes) return { title: 'Nothing this time', line: 'The caravan will wait for you.' }
  if (kind === 'map') return { title: 'X marked the spot!', line: null }
  if (kind === 'lamps')
    return found >= runSize('lamps')
      ? { title: 'The whole trail is lit!', line: 'The caravan is home, lamp by lamp. Thank you!' }
      : { title: `${many(found, 'lamp', 'lamps')} lit`, line: 'The caravan thanks you for every one of them.' }
  return { title: found >= runSize('train') ? 'All five are home!' : `Home with ${found} of ${runSize('train')}`, line: null }
}

/** What Home asks during a challenge (once, on a card), or null: nothing was found yet, or all of it, so it just goes. */
export function leaveWords(run: Run | null): string | null {
  if (!run || !run.found.length || runWhole(run)) return null
  if (run.kind === 'lamps') return `Head home with ${many(run.found.length, 'lamp', 'lamps')} lit?`
  return run.kind === 'train' ? `Head home with ${many(run.found.length, 'camel', 'camels')}?` : 'Head home without the chest?'
}
/** And the line under it: what becomes of the challenge. */
export const LEAVE_LINE: Record<RunKind, string> = {
  train: 'What they carry is yours, and the caravan takes a rest.',
  map: 'The caravan keeps the map for next time.',
  lamps: 'The caravan thanks you for those, and takes a rest.',
}

// ───────────────────────────── the chip at the top ─────────────────────────────

/** The bag's chip: in the wild country always; on the farm only while something waits in it for room; nowhere else. */
export const bagChip = (where: WorldId | 'farm' | null, held: number) => where === 'nature' || (where === 'farm' && held > 0)

/** What to do in a world you have done nothing in yet, or null. */
export function hintOf(world: WorldId, w: Wilds): string | null {
  if (world === 'nature') return w.done.planted || w.spots.length ? null : 'Look for soil in the clearings'
  // (only while someone asks: with no "!" over any door there is nowhere to knock)
  if (world === 'village') return w.done.helped || !w.houses.some((h) => h.ask) ? null : 'Knock where you see a !'
  return w.desert.last || w.desert.run || w.desert.wait > 0 ? null : 'Talk to the caravan leader'
}
