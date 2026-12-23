import type { ArtId } from '../ui/art'
import { CROPS, ESTATE, MACHINES, MACHINE_IDS, MANAGER, produceById, type CropDef, type ProduceId, type Recipe } from './data'
import type { FarmData } from './state/core'

// The farm's laws of worth (update-v1/missions/01-loop-economy.md, Foundation 1). One law for what a bed of a crop
// should net for the time it grows, one for what a machine's job should add for the time it takes: both grow slower
// than the time, so a long timer pays more a press and less a minute (a long crop is for the night, a short one for
// while you play). The making formula on top of the job's law: what a made good is worth, from what goes into it, its
// time and how many stages of making it has gone through (STAGES), and how wanted it is for that. What a minute of play
// earns at a level, fitted to the pace simulation's good player: the yardstick of a time away, of a night's return and
// of what comes next, in minutes of play — never the size of a prize (a prize is sized from the next level's coins:
// `sized`, `rewardTier`; update-v1/CONTRACTS.md B6). And the next thing the coins are saved for, as the level's card
// shows it. Pure: it reads a farm, never changes one (`follow` alone writes: the made goods' prices, for the price
// book).

/** A crop's law: the coins a bed should net (its harvest at fair price, less its seeds) for `s` seconds of growing. */
export const CROP_LAW = { k: 2.25, power: 0.4 } as const
/** A job's law: the coins a machine's job is worth (what it adds to what goes in) for `s` seconds of work. */
export const JOB_LAW = { k: 5.4, power: 0.4 } as const
/** How far a crop may stray from its law (economy.test.ts holds every row to it; a made good's price is its formula's
 *  to the coin: `madePrice`, below). */
export const LAW_SLACK = 0.3

export const cropWorth = (seconds: number) => CROP_LAW.k * Math.max(0, seconds) ** CROP_LAW.power
export const jobWorth = (seconds: number) => JOB_LAW.k * Math.max(0, seconds) ** JOB_LAW.power

/** What a bed of a crop nets: its harvest at fair price, less its seeds. */
export const cropNet = (c: CropDef) => c.yield * c.price - c.seedCost
/** What goes into a recipe, at fair price. */
export const recipeCost = (r: Recipe) => (Object.entries(r.needs) as [ProduceId, number][]).reduce((sum, [good, n]) => sum + produceById(good).price * n, 0)
/** What a job adds: what it makes, less what goes in, at fair price. */
export const jobAdds = (r: Recipe) => produceById(r.makes).price - recipeCost(r)

/** The mill's crops (wheat, sugar cane): a converter's inputs, judged by what they make, not by the crop law. */
export const MILL_CROPS: readonly ProduceId[] = MACHINE_IDS.filter((id) => MACHINES[id].converter).flatMap((id) => MACHINES[id].recipes.flatMap((r) => Object.keys(r.needs) as ProduceId[]))
/** The machines whose jobs the job law holds: all but a converter (the mill: it only turns one good into another; its
 *  row says so). */
export const LAW_MACHINES = MACHINE_IDS.filter((id) => !MACHINES[id].converter)

// ───────────────────────────── the making formula ─────────────────────────────
//
// What a made good is worth, in three lines:
//   1. what goes into it, at each thing's own price (recipeCost);
//   2. and what its time is worth (the job's law, jobWorth);
//   3. raised by its stage's share (STAGES): nothing for a first making, more for a second, a third and a fourth.
// A raw good (a crop, an animal's, a tree's) is priced by hand (the crop's law), and so is what a quick turn gives (the
// mill's flour and sugar, the loom's cloth: `isTurn`). Every made good's price in PRODUCE (./data) is this formula's,
// to the coin (economy.test.ts prints the number a row should have): a new good is priced by writing its recipe and
// reading its price off the test.

/**
 * The stages' table. A good's stage is how many makings it has gone through (`stages`): row k is the k-th (a good
 * deeper than the table reads its last row).
 * - `raise`: the percent its worth is raised by, over what goes in and its time (a first making: none, the job's law
 *   alone; each stage further, more: the deeper a good, the dearer);
 * - `wanted`: how often it is asked for, against a raw good's 100 (the buyers at the gate and the orders draw by it:
 *   a deep good is a rare ask, the goods on the way to it stay wanted).
 * Rows of the price book (`making`, ./priceBook.ts): set on a device, the made goods' prices follow (`follow`).
 */
export const STAGES: { raise: number; wanted: number }[] = [
  { raise: 0, wanted: 100 },
  { raise: 10, wanted: 70 },
  { raise: 20, wanted: 40 },
  { raise: 30, wanted: 25 },
]

/** A quick turn of one good into another lasts at most this many seconds. */
export const TURN_SECONDS = 10
/** A quick turn: one of one good into another in a few seconds (the mill's wheat into flour and cane into sugar, the
 *  loom's fleece into cloth). No making of the formula: it adds no stage (flour is wheat in another form), and what it
 *  gives is priced by hand, like a raw good. */
export const isTurn = (r: Recipe) => r.seconds <= TURN_SECONDS && Object.values(r.needs).length === 1 && Object.values(r.needs)[0] === 1

/** The recipe that makes each good. */
const RECIPE_OF = new Map<ProduceId, Recipe>(MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.map((r) => [r.makes, r] as const)))

/** The recipe that makes a good (null: it is grown, or an animal's or a tree's). */
export const recipeMaking = (good: ProduceId): Recipe | null => RECIPE_OF.get(good) ?? null

const DEPTH = new Map<ProduceId, number>()
/**
 * How many stages of making a good has gone through, from the recipes alone. A raw good (a crop, an animal's, a
 * tree's): 0. A made good: one more than the deepest thing that goes into it, so a good of things of different depths
 * counts the longest way to it (an egg sandwich of a loaf, 2, and an egg salad, 1: 3). A quick turn (`isTurn`) adds no
 * stage: flour is as deep as its wheat, so a cake is a first making, and a quilt of cloth too.
 */
export function stages(good: ProduceId): number {
  const known = DEPTH.get(good)
  if (known !== undefined) return known
  const r = RECIPE_OF.get(good)
  const depth = r ? Math.max(0, ...(Object.keys(r.needs) as ProduceId[]).map(stages)) + (isTurn(r) ? 0 : 1) : 0
  DEPTH.set(good, depth)
  return depth
}

/** The goods the formula prices: what every recipe but a quick turn makes, the shallow before the deep (a good after
 *  everything that goes into it). */
export const MADE: readonly ProduceId[] = MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.filter((r) => !isTurn(r)).map((r) => r.makes)).sort((a, b) => stages(a) - stages(b))
const IS_MADE = new Set(MADE)
/** Whether the formula prices a good (false: priced by hand, a raw good or a quick turn's). */
export const isMade = (good: ProduceId) => IS_MADE.has(good)

/** A stage's row of the table (a stage past its end: the last). */
const stageRow = (stage: number) => STAGES[Math.min(stage, STAGES.length) - 1]

/** What the formula gives a made good, in whole coins: what goes into it and what its time is worth, raised by its
 *  stage's share. A good priced by hand: its price as it is. */
export function madePrice(good: ProduceId): number {
  const r = recipeMaking(good)
  if (!r || !isMade(good)) return produceById(good).price
  return Math.round((recipeCost(r) + jobWorth(r.seconds)) * (1 + stageRow(stages(good)).raise / 100))
}

/** The made goods' prices follow the formula through a change to what it reads (an ingredient's price, a stage's
 *  raise: the price book's rows): every made good that was the formula's before `change` is the formula's after it,
 *  the shallow first, so a deeper good is priced from its parts' new prices. One set by hand (`but`: the good the
 *  change itself sets) stays as it was set. */
export function follow(change: () => void, but?: ProduceId) {
  const on = MADE.filter((g) => g !== but && produceById(g).price === madePrice(g))
  change()
  for (const g of on) produceById(g).price = madePrice(g)
}

/** How often a good is asked for, against a raw good's 100: its stage's `wanted` (a raw good and a quick turn's: 100). */
export const wantedOf = (good: ProduceId) => (stages(good) < 1 ? 100 : stageRow(stages(good)).wanted)

/** Which of `goods` is asked for, for a roll from 0 to under 1: each by how wanted it is (`wantedOf`), so with nothing
 *  deep among them every one is as likely as another. Its place in the list (−1: the list is empty). */
export function drawWanted(goods: readonly ProduceId[], roll: number): number {
  const weights = goods.map(wantedOf)
  let left = roll * weights.reduce((sum, w) => sum + w, 0)
  for (let k = 0; k < goods.length; k++) {
    left -= weights[k]
    if (left < 0) return k
  }
  // (nothing wanted at all, or a roll at the very end: the last)
  return goods.length - 1
}

/** How many of a made good are asked for at a time: `most`, or one at a time when it is dear (`dear` coins or more) or
 *  made of many things (`kinds` kinds of ingredients or more: a cake). */
export const ASK = { most: 2, dear: 100, kinds: 3 } as const
/** The most of a made good a buyer asks for (its `maxAsk` in PRODUCE: economy.test.ts holds every made row to it). A
 *  raw good's and a quick turn's are set by hand, by how the farm gets them: a bed's harvest, an animal's round. */
export function madeAsk(good: ProduceId): number {
  const r = recipeMaking(good)
  if (!r || !isMade(good)) return produceById(good).maxAsk
  return madePrice(good) >= ASK.dear || Object.keys(r.needs).length >= ASK.kinds ? 1 : ASK.most
}

/**
 * Coins a minute of play earns at a level (sales and orders), as the pace simulation's good player earns them (`npm
 * run sim`, seeds 1–3; src/sim/pace.test.ts holds the fit): a level and its coins a minute, straight between them, flat
 * past the last. It measures time in play — what a night is worth, what is nearest — and sizes no prize.
 */
export const INCOME: readonly (readonly [level: number, coins: number])[] = [
  [1, 2],
  [3.5, 10],
  [6, 18],
  [8.5, 61],
  [11.5, 87],
  [14, 96],
  [17.5, 123],
  [22.5, 140],
  [27.5, 147],
]
export function incomeAt(level: number): number {
  const k = INCOME.findIndex(([l]) => l > level)
  if (k === 0) return INCOME[0][1]
  if (k < 0) return INCOME[INCOME.length - 1][1]
  const [l0, c0] = INCOME[k - 1]
  const [l1, c1] = INCOME[k]
  return c0 + ((c1 - c0) * (level - l0)) / (l1 - l0)
}

/** Which kind of source a good comes from, for what it nets: a crop (less its seeds), a machine (less what goes in),
 *  or a producer (the animals, the trees: at full price, they need nothing). */
function netOne(item: ProduceId): number {
  const crop = CROPS.find((c) => c.id === item)
  if (crop) return cropNet(crop) / crop.yield
  for (const id of MACHINE_IDS) {
    const r = MACHINES[id].recipes.find((x) => x.makes === item)
    if (r) return jobAdds(r)
  }
  return produceById(item).price
}

/** What goods that came to be ready are worth, net of what was spent on them before (a harvest less its seeds, a job
 *  less what went in, the rest at full price), at fair price: the value a time away brought. */
export const returnWorth = (goods: readonly { item: ProduceId; count: number }[]) => goods.reduce((sum, g) => sum + g.count * netOne(g.item), 0)

/** Something big the coins are saved for, as the level's card shows it ("Shop 640 / 4000"). */
export interface Saving {
  id: string
  name: string
  art: ArtId
  /** the coins towards it (never more than its price), and its price */
  have: number
  of: number
}

/** The big things to save for, in order: the first not yet the farm's is the next (a mission's new one is a row);
 *  each by the name the card that sells it has ("Buy the shop"). */
export const SAVINGS: readonly { id: string; name: string; art: ArtId; price: number; owned: (f: FarmData) => boolean }[] = [
  { id: 'market', name: 'Shop', art: 'convenience-store', price: MANAGER.shopPrice, owned: (f) => f.market.owned },
  { id: 'house', name: 'House', art: 'house-with-garden', price: ESTATE.price, owned: (f) => f.apartment.owned },
]

/** The next big thing to save for, and the coins towards it; null once every one is the farm's. */
export function nextSaving(f: FarmData): Saving | null {
  const row = SAVINGS.find((s) => !s.owned(f))
  return row ? { id: row.id, name: row.name, art: row.art, have: Math.max(0, Math.min(row.price, Math.floor(f.coins))), of: row.price } : null
}
