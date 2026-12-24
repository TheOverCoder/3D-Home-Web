// The farm around the house: what grows, what it makes, what it sells for, and where everything stands.
// Units are metres and seconds (real time: crops keep growing while you are inside or away).
import type { FarmSound } from '../audio/sound'
import type { KeyNote } from '../audio/palette'
import type { ArtId } from '../ui/art'
import { GATE, GARDEN, LANE } from '../data/layout'
import { DECOR, FRUIT, FRUIT_KINDS, type BearerKind, type FruitId, type FruitKind } from './decor'
import type { ParcelId, PlaceId } from './layout'
import { coinWords } from '../ui/coinSum'
import { CONTENT_CROPS, CONTENT_GOODS, placed } from '../content/lists'
import type { ContentCropId, ContentGoodId } from '../content/rows'
import { WILDS } from './wildsNumbers'

/** The crops: these, and those with a folder of their own (src/content, where a new one goes: its README.md). */
export type CropId = 'lettuce' | 'carrot' | 'strawberry' | 'tomato' | 'corn' | 'pumpkin' | 'wheat' | 'sugarcane' | 'sunflower' | 'potato' | 'cotton' | 'cucumber' | ContentCropId
export type CakeId = 'lemon_cake' | 'strawberry_cake' | 'carrot_cake' | 'pumpkin_pie'
/** What the oven bakes from the fruit trees and bushes, and more (update-v1/missions/01-loop-economy.md c7, c8): longer
 *  jobs, worth more a press and less a minute (src/farm/economy.ts, jobWorth). */
export type BakeId = 'apple_pie' | 'blueberry_muffins' | 'cherry_tart' | 'bread' | 'honey_cake'
/** Whatever comes out of the oven, a cake or a bake (the content's folders' too: src/content). */
export type OvenId = CakeId | BakeId | ContentGoodId
/** What the dairy makes from the cows' milk (update v1, wave 2). */
export type DairyId = 'butter' | 'cheese' | 'ice_cream' | 'yogurt'
/** What the jam kettle cooks from the fruit (update v1, wave 2): a jar each. */
export type JamId = 'strawberry_jam' | 'cherry_jam' | 'blueberry_jam' | 'marmalade' | 'raspberry_jam' | 'apple_butter'
/** What the stations of the kitchen lane make (MACHINES, below: the salad bar and what follows it): small dishes, and
 *  what goes into the next station's. */
export type StationGoodId = 'egg_salad' | 'garden_salad' | 'juice' | 'yeast' | 'vinegar' | 'pickles' | 'tomato_pickle' | 'egg_sandwich'
/** The building materials: what the silo and the barn are made bigger with (STORES, below). Never asked for, and sold
 *  only to the contractor behind the market (CONTRACTOR); they come as surprises (ITEM_ODDS) and are kept in the barn. */
export type WildGoodId = 'mushroom'
export type ItemId = 'brick' | 'plank' | 'nail' | 'iron' | 'bolt' | 'log'
export type ProduceId =
  | CropId
  | 'lemon'
  | FruitId
  | 'egg'
  | 'milk'
  | 'wool'
  | 'sugar'
  | 'flour'
  | 'cornmeal'
  | 'cloth'
  | CakeId
  | ItemId
  | BakeId
  | 'quilt'
  | DairyId
  | 'honey'
  | JamId
  | 'blanket'
  | StationGoodId
  | WildGoodId
  | ContentGoodId

export interface CropDef {
  id: CropId
  name: string // singular, for "1 tomato"
  plural: string
  seedCost: number
  growSeconds: number
  yield: number // produce per harvest
  price: number // a fair price per piece; buyers offer around it
  /** the share of its growing time one watering lasts (WATER_SHARE unless given): a long crop's soak lasts it all */
  water?: number
}

const CROPS_HERE: CropDef[] = [
  { id: 'lettuce', name: 'lettuce', plural: 'lettuces', seedCost: 2, growSeconds: 45, yield: 4, price: 3 },
  { id: 'carrot', name: 'carrot', plural: 'carrots', seedCost: 2, growSeconds: 70, yield: 6, price: 2 },
  { id: 'strawberry', name: 'strawberry', plural: 'strawberries', seedCost: 4, growSeconds: 90, yield: 8, price: 2 },
  { id: 'tomato', name: 'tomato', plural: 'tomatoes', seedCost: 5, growSeconds: 120, yield: 8, price: 3 },
  { id: 'corn', name: 'corn cob', plural: 'corn cobs', seedCost: 5, growSeconds: 150, yield: 4, price: 6 },
  { id: 'pumpkin', name: 'pumpkin', plural: 'pumpkins', seedCost: 8, growSeconds: 200, yield: 2, price: 16 },
  { id: 'wheat', name: 'sheaf of wheat', plural: 'sheaves of wheat', seedCost: 2, growSeconds: 80, yield: 5, price: 2 },
  { id: 'sugarcane', name: 'sugar cane', plural: 'sugar canes', seedCost: 4, growSeconds: 140, yield: 6, price: 2 },
  // the long crops (update-v1/missions/01-loop-economy.md): for while you are away, more a press and less a minute (their
  // law: src/farm/economy.ts, cropWorth); paid in price, not count, so a night's harvest fits the silo (JOURNEY.md fix
  // 5); one soak of their seeds lasts their whole growing
  { id: 'sunflower', name: 'sunflower', plural: 'sunflowers', seedCost: 10, growSeconds: 3600, yield: 2, price: 34, water: 1 },
  { id: 'potato', name: 'potato', plural: 'potatoes', seedCost: 5, growSeconds: 1200, yield: 3, price: 14, water: 1 },
  { id: 'cotton', name: 'cotton boll', plural: 'cotton bolls', seedCost: 16, growSeconds: 8 * 3600, yield: 2, price: 75, water: 1 },
  // for the pickling bench (the kitchen lane): a quick crop of the beds, six to a jar
  { id: 'cucumber', name: 'cucumber', plural: 'cucumbers', seedCost: 4, growSeconds: 100, yield: 6, price: 3 },
]
/** Every crop: these, and the content's folders' (src/content), each in its place. */
export const CROPS: CropDef[] = placed(CROPS_HERE, CONTENT_CROPS, (id) => {
  const c = CONTENT_CROPS.find((x) => x.id === id)!
  return { id: c.id, name: c.name, plural: c.plural, seedCost: c.seedCost, growSeconds: c.growSeconds, yield: c.yield, price: c.price, ...(c.water === undefined ? {} : { water: c.water }) }
})
export const cropById = (id: CropId) => CROPS.find((c) => c.id === id)!

export interface ProduceDef {
  id: ProduceId
  name: string
  plural: string
  /** its fair price. A raw good's (a crop's, an animal's, a tree's) and a quick turn's (flour, sugar, cloth) are set by
   *  hand; a made good's is the making formula's, to the coin (src/farm/economy.ts, `madePrice`: what goes in, its
   *  time, its stage's raise; economy.test.ts prints the number a row should have) */
  price: number
  /** the most a single buyer asks for (a made good's: the same file's rule, `madeAsk`) */
  maxAsk: number
  /** a building material: kept in the barn, spent on the silo and the barn; buyers never ask for it, only the
   *  contractor behind the market buys it (CONTRACTOR) */
  material?: true
}

const PRODUCE_HERE: ProduceDef[] = [
  ...CROPS.map((c) => ({ id: c.id, name: c.name, plural: c.plural, price: c.price, maxAsk: Math.max(2, Math.min(6, c.yield)) })),
  { id: 'lemon', name: 'lemon', plural: 'lemons', price: 2, maxAsk: 6 },
  // the fruit of the trees and bushes bought in the edit mode (src/farm/decor.ts): each plant pays for itself in about
  // an hour and a half of play (FRUIT_PRODUCERS, below)
  { id: 'apple', name: 'apple', plural: 'apples', price: 4, maxAsk: 6 },
  { id: 'orange', name: 'orange', plural: 'oranges', price: 5, maxAsk: 6 },
  { id: 'cherry', name: 'cherry', plural: 'cherries', price: 3, maxAsk: 6 },
  { id: 'blueberry', name: 'blueberry', plural: 'blueberries', price: 3, maxAsk: 6 },
  { id: 'raspberry', name: 'raspberry', plural: 'raspberries', price: 3, maxAsk: 6 },
  // picked in the wild country behind the old gates (src/wilds/places.ts), nowhere else
  { id: 'mushroom', name: 'mushroom', plural: 'mushrooms', price: 12, maxAsk: 4 },
  { id: 'egg', name: 'egg', plural: 'eggs', price: 2, maxAsk: 6 },
  { id: 'milk', name: 'bottle of milk', plural: 'bottles of milk', price: 4, maxAsk: 4 },
  { id: 'wool', name: 'fleece', plural: 'fleeces', price: 5, maxAsk: 3 },
  { id: 'sugar', name: 'bag of sugar', plural: 'bags of sugar', price: 5, maxAsk: 4 },
  { id: 'flour', name: 'bag of flour', plural: 'bags of flour', price: 4, maxAsk: 4 },
  // corn flour, the mill's third: what the snack maker puffs
  { id: 'cornmeal', name: 'bag of cornmeal', plural: 'bags of cornmeal', price: 8, maxAsk: 3 },
  { id: 'cloth', name: 'roll of cloth', plural: 'rolls of cloth', price: 15, maxAsk: 2 },
  { id: 'lemon_cake', name: 'lemon cake', plural: 'lemon cakes', price: 42, maxAsk: 1 },
  { id: 'strawberry_cake', name: 'strawberry cake', plural: 'strawberry cakes', price: 47, maxAsk: 1 },
  { id: 'carrot_cake', name: 'carrot cake', plural: 'carrot cakes', price: 41, maxAsk: 1 },
  { id: 'pumpkin_pie', name: 'pumpkin pie', plural: 'pumpkin pies', price: 55, maxAsk: 1 },
  // the building materials (no price: no buyer asks for them; the contractor pays CONTRACTOR.buys each)
  { id: 'brick', name: 'brick', plural: 'bricks', price: 0, maxAsk: 0, material: true },
  { id: 'plank', name: 'plank', plural: 'planks', price: 0, maxAsk: 0, material: true },
  { id: 'nail', name: 'nail', plural: 'nails', price: 0, maxAsk: 0, material: true },
  { id: 'iron', name: 'iron bar', plural: 'iron bars', price: 0, maxAsk: 0, material: true },
  { id: 'bolt', name: 'bolt', plural: 'bolts', price: 0, maxAsk: 0, material: true },
  { id: 'log', name: 'log', plural: 'logs', price: 0, maxAsk: 0, material: true },
  // what the waves of update v1 make (update-v1/missions/01-loop-economy.md c7, c8): each priced by the making formula
  // (src/farm/economy.ts, madePrice: what goes in, at fair price, what its time is worth by the job's law, and its
  // stage's raise; economy.test.ts holds every row to it)
  { id: 'apple_pie', name: 'apple pie', plural: 'apple pies', price: 119, maxAsk: 1 },
  { id: 'blueberry_muffins', name: 'tray of muffins', plural: 'trays of muffins', price: 121, maxAsk: 1 },
  { id: 'cherry_tart', name: 'cherry tart', plural: 'cherry tarts', price: 137, maxAsk: 1 },
  { id: 'quilt', name: 'quilt', plural: 'quilts', price: 369, maxAsk: 1 },
  { id: 'butter', name: 'pat of butter', plural: 'pats of butter', price: 78, maxAsk: 2 },
  { id: 'cheese', name: 'cheese', plural: 'cheeses', price: 159, maxAsk: 1 },
  { id: 'bread', name: 'loaf of bread', plural: 'loaves of bread', price: 264, maxAsk: 1 },
  // the beehive's (decor.ts, a producing piece of the edit mode's shop): a jar of honey every twenty minutes, kept in the
  // barn
  { id: 'honey', name: 'jar of honey', plural: 'jars of honey', price: 32, maxAsk: 3 },
  { id: 'strawberry_jam', name: 'strawberry jam', plural: 'strawberry jams', price: 125, maxAsk: 1 },
  { id: 'cherry_jam', name: 'cherry jam', plural: 'cherry jams', price: 131, maxAsk: 1 },
  { id: 'honey_cake', name: 'honey cake', plural: 'honey cakes', price: 235, maxAsk: 1 },
  { id: 'blueberry_jam', name: 'blueberry jam', plural: 'blueberry jams', price: 76, maxAsk: 2 },
  { id: 'ice_cream', name: 'ice cream', plural: 'ice creams', price: 260, maxAsk: 1 },
  { id: 'marmalade', name: 'marmalade', plural: 'marmalades', price: 178, maxAsk: 1 },
  { id: 'yogurt', name: 'yogurt', plural: 'yogurts', price: 65, maxAsk: 2 },
  { id: 'blanket', name: 'woollen blanket', plural: 'woollen blankets', price: 224, maxAsk: 1 },
  { id: 'apple_butter', name: 'apple butter', plural: 'apple butters', price: 172, maxAsk: 1 },
  { id: 'raspberry_jam', name: 'raspberry jam', plural: 'raspberry jams', price: 71, maxAsk: 2 },
  // the kitchen lane's stations (each priced by the making formula: src/farm/economy.ts): the salad bar's bowls
  { id: 'egg_salad', name: 'egg salad', plural: 'egg salads', price: 65, maxAsk: 2 },
  { id: 'garden_salad', name: 'garden salad', plural: 'garden salads', price: 72, maxAsk: 2 },
  // the juicer's bottle (and what the vinegar cask starts from)
  { id: 'juice', name: 'bottle of juice', plural: 'bottles of juice', price: 56, maxAsk: 2 },
  // the yeast shelf's jar (what the oven's bread rises with)
  { id: 'yeast', name: 'jar of yeast', plural: 'jars of yeast', price: 83, maxAsk: 2 },
  // the cask's vinegar (what the pickling bench pickles in)
  { id: 'vinegar', name: 'jug of vinegar', plural: 'jugs of vinegar', price: 174, maxAsk: 1 },
  // the pickling bench's jars
  { id: 'pickles', name: 'jar of pickles', plural: 'jars of pickles', price: 360, maxAsk: 1 },
  { id: 'tomato_pickle', name: 'tomato pickle', plural: 'tomato pickles', price: 376, maxAsk: 1 },
  // the sandwich bar's sandwich
  { id: 'egg_sandwich', name: 'egg sandwich', plural: 'egg sandwiches', price: 479, maxAsk: 1 },
]
/** Every good: these, and the content's folders' (src/content), each in its place. */
export const PRODUCE: ProduceDef[] = placed(PRODUCE_HERE, CONTENT_GOODS, (id) => {
  const g = CONTENT_GOODS.find((x) => x.id === id)!
  return { id: g.id, name: g.name, plural: g.plural, price: g.price, maxAsk: g.maxAsk }
})
export const produceById = (id: ProduceId) => PRODUCE.find((p) => p.id === id)!
/** The six building materials, in the order the silo and the barn list them. */
export const ITEMS: ItemId[] = ['brick', 'plank', 'nail', 'iron', 'bolt', 'log']
export const isItem = (id: string): id is ItemId => (ITEMS as string[]).includes(id)
/** What buyers and orders can ask for: every good but the building materials. */
export const SELLABLE: ProduceId[] = PRODUCE.filter((p) => !p.material).map((p) => p.id)
export const count = (id: ProduceId, n: number) => `${n} ${n === 1 ? produceById(id).name : produceById(id).plural}`

// ───────────────────────────── the silo and the barn ─────────────────────────────

export type StoreId = 'silo' | 'barn'

/** Where the farm keeps its goods: the silo what grows in the ground, on a tree or on a bush (every crop, the lemons, the wild country's mushrooms);
 *  the barn what comes from the animals and the machines (eggs, milk, wool, sugar, flour, cloth, cakes) and the
 *  building materials. Each holds `step` goods a level, from level 1; the next level costs as many of each of its
 *  three materials as the level it is at (1, 1, 1 from level 1 to 2; then 2, 2, 2; and so on, with no end), and coins
 *  (STORE_COINS), dearer each level. */
export interface StoreDef {
  id: StoreId
  name: string
  /** what it is made bigger with */
  materials: [ItemId, ItemId, ItemId]
  /** the movable place it stands in (src/farm/layout.ts) */
  place: PlaceId
}

export const STORES: Record<StoreId, StoreDef> = {
  silo: { id: 'silo', name: 'Silo', materials: ['iron', 'bolt', 'log'], place: 'silo' },
  barn: { id: 'barn', name: 'Barn', materials: ['brick', 'plank', 'nail'], place: 'barn' },
}
export const STORE_IDS = Object.keys(STORES) as StoreId[]
/** Goods a level holds: 50 at level 1, 100 at level 2, … */
export const STORE_STEP = 50
export const storeCapacity = (level: number) => STORE_STEP * level
/** How many of each of its three materials the next level costs, from `level`. */
export const upgradeCost = (level: number) => level
/** The coins a store's next level costs as well as its materials (the user's decision of 2026-12-14: a full store is
 *  meant to bite until it is made bigger, and difficulty is many small prices that rise). `byLevel[k]` is the price
 *  from level k + 1 to k + 2 (from 1 to 2 first); past the table each level costs `step` more than the one before.
 *  Cheap while a new farm's first hour is played (its pace held as it was), then from about level 15 of the farm a
 *  quarter to half an hour of that stage's play: one of several things worth saving for, never a wall (tuned with
 *  `npm run sim`; update-v1/DECISIONS.md, *Difficulty*). Rows of the price book (`stores`). */
export const STORE_COINS: { byLevel: number[]; step: number } = {
  byLevel: [1, 2, 3, 5, 8, 12, 18, 25, 35, 50, 250, 600, 1200, 2000, 2800, 3500, 4200, 5000, 5800, 6600],
  step: 800,
}
/** The coins a store's next level costs, from `level`. */
export function upgradeCoins(level: number): number {
  const { byLevel, step } = STORE_COINS
  const k = Math.max(1, Math.floor(level))
  return k <= byLevel.length ? byLevel[k - 1] : byLevel[byLevel.length - 1] + step * (k - byLevel.length)
}
/** The fruit of the trees and bushes (apples, cherries, …): goods that grow, kept in the silo. */
const FRUIT_GOODS: readonly string[] = FRUIT_KINDS.map((k) => FRUIT[k].fruit)
/** Where a good is kept: the silo for what grows (a crop, a lemon, the fruit of the trees and bushes), the barn for
 *  the rest. */
/** What the producing pieces that are no plants give, kept where their row says (the beehive's honey: the barn). */
const BORN_IN_SILO: readonly string[] = Object.values(DECOR).flatMap((d) => (d.bears?.store === 'silo' ? [d.bears.good] : []))
export const storeOf = (id: ProduceId): StoreId => (CROPS.some((c) => c.id === id) || id === 'lemon' || id === 'mushroom' || FRUIT_GOODS.includes(id) || BORN_IN_SILO.includes(id) ? 'silo' : 'barn')

/** The odds of a surprise, a building material (any of the six alike): a buyer in two comes with one, given as you
 *  sell to them; each egg, bottle of milk and fleece collected; each bed harvested and each picking of the lemon
 *  tree; an order in two at the office. */
export const ITEM_ODDS = { buyer: 0.5, unit: 0.05, harvest: 0.05, order: 0.5 } as const

/** Water lasts this share of a crop's growing time: plant (and water) once, water once more halfway (a crop of its own
 *  `water` share: as long as that). */
export const WATER_SHARE = 0.55

// ───────────────────────────── the kitchen of the farm ─────────────────────────────

/** What a machine makes (MACHINES, below): one batch takes `needs` and makes one `makes`, in `seconds`. */
export interface Recipe {
  /** its key: in the save, and in the id of its own offer on the button (farm-mill-wheat, farm-oven-lemon_cake) */
  id: string
  needs: Partial<Record<ProduceId, number>>
  makes: ProduceId
  seconds: number
}

/** What the oven bakes, one at a time: worth about twice what goes into it. */
export const RECIPES: Recipe[] = [
  { id: 'lemon_cake', needs: { flour: 1, sugar: 1, egg: 2, milk: 1, lemon: 2 }, makes: 'lemon_cake', seconds: 30 },
  { id: 'strawberry_cake', needs: { flour: 1, sugar: 1, egg: 2, milk: 1, strawberry: 4 }, makes: 'strawberry_cake', seconds: 35 },
  { id: 'carrot_cake', needs: { flour: 1, sugar: 1, egg: 2, carrot: 3 }, makes: 'carrot_cake', seconds: 35 },
  { id: 'pumpkin_pie', needs: { flour: 1, sugar: 1, egg: 1, milk: 1, pumpkin: 1 }, makes: 'pumpkin_pie', seconds: 40 },
  // the fruit trees and bushes into the oven (update v1, wave 1): twenty minutes and more, for while you are away
  { id: 'apple_pie', needs: { apple: 4, flour: 1, sugar: 1, egg: 1 }, makes: 'apple_pie', seconds: 20 * 60 },
  { id: 'blueberry_muffins', needs: { blueberry: 6, flour: 1, sugar: 1, egg: 1 }, makes: 'blueberry_muffins', seconds: 20 * 60 },
  { id: 'cherry_tart', needs: { cherry: 6, flour: 1, sugar: 1, egg: 1 }, makes: 'cherry_tart', seconds: 30 * 60 },
  // bread, an hour: it rises with the yeast shelf's jar (it took the dairy's butter before the kitchen lane; a loaf
  // already in the oven's queue then is baked as it was queued, and gives its butter back: RECIPES_BEFORE)
  { id: 'bread', needs: { flour: 3, yeast: 1, egg: 1 }, makes: 'bread', seconds: 3600 },
  // the hive's honey and the dairy's butter: eight minutes, for while you play (10 coins and more a minute of the oven)
  { id: 'honey_cake', needs: { honey: 2, flour: 1, egg: 2, butter: 1 }, makes: 'honey_cake', seconds: 8 * 60 },
]
/** What a recipe takes, when it takes one good (the mill's wheat, the loom's fleece). */
export const inputOf = (r: Recipe) => Object.keys(r.needs)[0] as ProduceId

export type MachineId = 'mill' | 'loom' | 'oven' | 'dairy' | 'kettle' | 'salads' | 'juicer' | 'starter' | 'cask' | 'pickler' | 'sandwiches' | 'soups' | 'pizzas' | 'roaster' | 'snacks'
/** A rectangle of ground in a thing's own frame: [minX, maxX, minZ, maxZ]. */
export type Span = readonly [number, number, number, number]
/** A machine's picture: one of the interface's (src/ui/art.ts), or the picture of a good it makes. */
export type MachinePic = { art: ArtId } | { item: ProduceId }

/** What a machine's button says, about `n` jobs of a recipe (`left`: the time to go, as 1:05). */
export interface MachineWords {
  /** the word on the button that opens its queue, and on the queue's buttons that add a job (Bake, Mill, Weave) */
  word: string
  /** `n` jobs under way or waiting, all done in `left` */
  working: (r: Recipe, n: number, left: string) => string
  /** `n` jobs done, to collect */
  done: (r: Recipe, n: number) => string
  /** with nothing to work on (`nearest`: the recipe nearest to ready) */
  idle: (nearest: Recipe) => string
}

/** Something that takes ingredients, works on them a while, then has what it made to take out: the mill, the loom and
 *  the oven. Each works through a queue of jobs, one good each (src/farm/machines.ts); src/farm/state.ts runs them all
 *  the same way and src/farm/useMachine.ts puts them on the action button; everything that differs between them is
 *  here. */
export interface MachineDef {
  /** what it is called, on its panel (Mill, Loom, Oven) */
  name: string
  /** where it stands on a new farm: it is a movable place of the edit mode (src/farm/layout.ts, PLACES), and where it
   *  stands now is the farm's layout's */
  x: number
  z: number
  /** in its own frame (it turns with its place), round where it stands: where you stand near to use it, what you look
   *  at, and where the sparkles pop as you take out what it made; and how far off it is still in reach */
  stand: [number, number, number]
  aim: [number, number, number]
  sparkle: [number, number, number]
  reach: number
  /** what it makes, each a job of its own in the queue (a cake, flour from wheat, sugar from cane) */
  recipes: Recipe[]
  words: MachineWords
  /** with nothing to load, its status shows this good and what it makes from what (the mill: flour from wheat, sugar
   *  from cane); without one, the recipe nearest to ready and what it still needs (the oven) */
  picture?: ProduceId
  /** as a job goes into its queue (`load`), and now and then while it works (every `every` seconds and up to `spread`
   *  more, the first one that long after it starts) if you are near; the ding as each job is done, at its own note of
   *  the key (`done`), and what it sounds like as you take out what it made (`collect`). Every row has both
   *  (src/audio/sounds.test.ts). */
  sounds: { load: FarmSound; done: KeyNote; collect: FarmSound; work?: { sound: FarmSound; every: number; spread: number } }
  /** what the farm's stats count of it, one for each job taken out (the cakes baked) */
  counts?: 'baked'
  /** its ground as a movable place of the edit mode (src/farm/layout.ts builds its PLACES row from this): its footprint
   *  in its own frame, and the ground in front of it kept walkable (where you stand to use it), each as
   *  [minX, maxX, minZ, maxZ]; `rot`: the quarter turns it stands turned on a new farm (none: 0) */
  place: { local: Span; door: Span; rot?: number }
  /** its picture (its card in the edit mode's shop, its panel's top, the bubble's "Open the mill", "Made at the
   *  mill"): one of the interface's pictures, or the picture of one of its goods (src/farm/icons.ts, machineArtUrl) */
  pic: MachinePic
  /** how a good's bubble says it is made here, before "the oven": "Baked in" (none: "Made at") */
  verb?: string
  /** it only turns one good into another in a few seconds (the mill): no job of the law (src/farm/economy.ts) */
  converter?: true
  /** what it costs in the edit mode's shop (its Machines tab), where it is bought once its level opens it (`machine:`
   *  in src/farm/unlocks.ts): a good share of what a player has as the level comes, never the cheapest thing then
   *  (measured with `npm run sim`); until bought it is not on the farm. None: every farm's from the start (the loom: the
   *  first steps weave at it) */
  price?: number
}

/** "a loaf of bread", "an egg salad": a good's name with its article. */
const a = (id: ProduceId) => `${/^[aeiou]/.test(produceById(id).name) ? 'an' : 'a'} ${produceById(id).name}`

/** A station of the kitchen lane (the lawn where the house stood: two rows facing each other across a walk): a bench
 *  1.8 m wide under an awning (src/models/stations.ts), you standing in front of it. Where it stands on a new farm and
 *  which way it faces there (`rot`, quarter turns: 0 its front to the south, 2 to the north) are all a new one says. */
const station = (x: number, z: number, rot: 0 | 2): Pick<MachineDef, 'x' | 'z' | 'place' | 'stand' | 'aim' | 'sparkle' | 'reach'> => ({
  x,
  z,
  place: { local: [-0.9, 0.9, -0.7, 0.7], door: [-0.6, 0.6, 0.7, 1.5], rot },
  stand: [0, 1.0, 1.15],
  aim: [0, 0.95, 0],
  sparkle: [0, 1.15, 0],
  reach: 2.4,
})

/** A station's words: its `name`, the `word` on its button, and what it is doing to a job ("Tossing"). */
const stationWords = (name: string, word: string, doing: string): MachineWords => ({
  word,
  working: (r, n, left) => `${doing} ${n === 1 ? a(r.makes) : count(r.makes, n)} · ready in ${left}`,
  done: (r, n) => `Take ${n === 1 ? `the ${produceById(r.makes).name}` : count(r.makes, n)}`,
  idle: (nearest) => `${name} · ${a(nearest.makes)} needs`,
})

export const MACHINES: Record<MachineId, MachineDef> = {
  // the farm kitchen is in the yard's south-east corner, facing the yard: the mill presses sugar cane into sugar and
  // grinds wheat into flour (each of the two is in reach on its own side: a little short of the 2.57 m between where
  // you stand at the mill and at the oven)
  mill: {
    name: 'Mill',
    x: 12.3,
    z: 10.6,
    // (its feed on the west side: the way kept open is the north end of that side, clear of the oven's table beside it)
    place: { local: [-0.85, 0.9, -0.75, 0.9], door: [-1.55, -0.85, -0.75, -0.3] },
    pic: { art: 'sheaf-of-rice' },
    converter: true,
    stand: [-1.25, 1.0, 0],
    aim: [-0.15, 0.95, 0],
    sparkle: [-0.15, 1.07, 0],
    reach: 2.5,
    recipes: [
      { id: 'sugarcane', needs: { sugarcane: 1 }, makes: 'sugar', seconds: 4 },
      { id: 'wheat', needs: { wheat: 1 }, makes: 'flour', seconds: 4 },
      { id: 'corn', needs: { corn: 1 }, makes: 'cornmeal', seconds: 4 },
    ],
    picture: 'flour',
    price: 50,
    words: {
      word: 'Mill',
      working: (r, n, left) => `Milling ${count(inputOf(r), n)} · ${left}`,
      done: (r, n) => `Collect ${count(r.makes, n)}`,
      idle: () => 'Mill · bring wheat or corn for flour, sugar cane for sugar',
    },
    sounds: { load: 'creak', done: 'E6', collect: 'sack', work: { sound: 'creak', every: 1.1, spread: 0.6 } },
  },
  // the loom stands beside the sheep fold, facing the house: fleeces go in, cloth comes out
  loom: {
    name: 'Loom',
    x: 4.9,
    z: -10.3,
    // (the weaver's bench on its south side)
    place: { local: [-1.0, 1.3, -0.6, 1.15], door: [-0.6, 0.6, 1.15, 1.8] },
    pic: { art: 'yarn' },
    verb: 'Woven at',
    stand: [0, 1.0, 1.25],
    aim: [0, 0.95, 0.2],
    sparkle: [0, 1.05, 0.2],
    reach: 2.5,
    recipes: [
      { id: 'wool', needs: { wool: 1 }, makes: 'cloth', seconds: 6 },
      // the cotton bolls and the cloth into a quilt: two hours on the loom (update v1, wave 1)
      { id: 'quilt', needs: { cloth: 2, cotton: 2 }, makes: 'quilt', seconds: 2 * 3600 },
      // a blanket of fleeces and a roll of cloth: two hours, a night's making (update v1, wave 2)
      { id: 'blanket', needs: { wool: 4, cloth: 1 }, makes: 'blanket', seconds: 2 * 3600 },
    ],
    picture: 'cloth',
    words: {
      word: 'Weave',
      working: (r, n, left) => `Weaving ${count(r.makes, n)} · ${left}`,
      done: (r, n) => `Take ${count(r.makes, n)} off the loom`,
      idle: () => 'Loom · shear the sheep for fleeces to weave',
    },
    sounds: { load: 'loom', done: 'A6', collect: 'bolt', work: { sound: 'loom', every: 1.4, spread: 0.5 } },
  },
  // beside the mill, the clay oven bakes one cake at a time from the farm's flour, sugar, eggs, milk and fruit
  oven: {
    name: 'Oven',
    x: 9.9,
    z: 11.75,
    // (its mouth facing west, its table to the north, the firewood behind it)
    place: { local: [-0.75, 1.2, -1.4, 0.7], door: [-1.5, -0.75, -0.5, 0.5] },
    pic: { art: 'shortcake' },
    verb: 'Baked in',
    stand: [-1.15, 1.0, 0],
    aim: [-0.72, 0.92, 0],
    sparkle: [-0.72, 1.04, 0],
    reach: 2.4,
    recipes: RECIPES,
    price: 80,
    words: {
      word: 'Bake',
      working: (r, n, left) => `Baking ${n === 1 ? a(r.makes) : count(r.makes, n)} · ready in ${left}`,
      done: (r, n) => `Take out ${n === 1 ? `the ${produceById(r.makes).name}` : count(r.makes, n)}`,
      idle: (nearest) => `Oven · ${a(nearest.makes)} needs`,
    },
    sounds: { load: 'oven', done: 'G6', collect: 'tray' },
    counts: 'baked',
  },
  // update v1 (update-v1/missions/01-loop-economy.md c8): the dairy, a lean-to west of the cows' pasture, its open front
  // facing west into the yard; the churn by its front post, where you stand. The cows' milk into butter and cheese:
  // longer jobs, for while you are away
  dairy: {
    name: 'Dairy',
    x: 6.5,
    z: -6.6,
    // (open to the west, where you stand by its churn)
    place: { local: [-1.1, 1.1, -0.95, 0.95], door: [-1.9, -1.1, -0.4, 0.9] },
    pic: { art: 'cheese-wedge' },
    stand: [-1.55, 1.0, 0.3],
    aim: [-0.42, 0.95, 0.42],
    sparkle: [-0.42, 1.2, 0.42],
    reach: 2.4,
    recipes: [
      { id: 'butter', needs: { milk: 2 }, makes: 'butter', seconds: 10 * 60 },
      { id: 'cheese', needs: { milk: 4 }, makes: 'cheese', seconds: 3600 },
      // two hours: a night's making
      { id: 'ice_cream', needs: { milk: 2, sugar: 1, melon: 1 }, makes: 'ice_cream', seconds: 2 * 3600 },
      // five minutes: for while you play
      { id: 'yogurt', needs: { milk: 3 }, makes: 'yogurt', seconds: 5 * 60 },
    ],
    price: 1200,
    words: {
      word: 'Churn',
      working: (r, n, left) => `Making ${n === 1 ? a(r.makes) : count(r.makes, n)} · ready in ${left}`,
      done: (r, n) => `Take out ${n === 1 ? `the ${produceById(r.makes).name}` : count(r.makes, n)}`,
      idle: (nearest) => `Dairy · ${a(nearest.makes)} needs`,
    },
    sounds: { load: 'churn', done: 'C7', collect: 'crock', work: { sound: 'churn', every: 2.2, spread: 1.2 } },
  },
  // the jam kettle, by the farm's kitchen between the east beds and the oven: fruit and sugar cooked into jam over a
  // fire, a jar a job (some in minutes, for while you play; some in half an hour and more, for while you are away); you stand on its west side, the table of jars to
  // the north
  kettle: {
    name: 'Jam kettle',
    x: 7.0,
    z: 9.6,
    // (its hearth and tripod, the table of jars to its north; you stand on its west side)
    place: { local: [-0.75, 0.75, -1.3, 0.75], door: [-1.6, -0.75, -0.5, 0.5] },
    pic: { art: 'pot-of-food' },
    verb: 'Cooked in',
    stand: [-1.25, 1.0, 0],
    aim: [0, 0.85, 0],
    sparkle: [0, 1.1, 0],
    reach: 2.4,
    recipes: [
      { id: 'strawberry_jam', needs: { strawberry: 6, sugar: 1 }, makes: 'strawberry_jam', seconds: 30 * 60 },
      { id: 'cherry_jam', needs: { cherry: 6, sugar: 1 }, makes: 'cherry_jam', seconds: 30 * 60 },
      // five minutes: for while you play
      { id: 'blueberry_jam', needs: { blueberry: 6, sugar: 1 }, makes: 'blueberry_jam', seconds: 5 * 60 },
      // an hour each: a night's making
      { id: 'marmalade', needs: { orange: 6, sugar: 1 }, makes: 'marmalade', seconds: 3600 },
      { id: 'apple_butter', needs: { apple: 6, sugar: 1 }, makes: 'apple_butter', seconds: 3600 },
      // the kettle's quickest, four minutes: for while you play
      { id: 'raspberry_jam', needs: { raspberry: 6, sugar: 1 }, makes: 'raspberry_jam', seconds: 4 * 60 },
    ],
    price: 2500,
    words: {
      word: 'Cook',
      working: (r, n, left) => `Cooking ${n === 1 ? a(r.makes) : count(r.makes, n)} · ready in ${left}`,
      done: (r, n) => `Take ${n === 1 ? `the ${produceById(r.makes).name}` : count(r.makes, n)} off the fire`,
      idle: (nearest) => `Jam kettle · ${a(nearest.makes)} needs`,
    },
    sounds: { load: 'bubble', done: 'D7', collect: 'jar', work: { sound: 'bubble', every: 2.6, spread: 1.4 } },
  },
  // the kitchen lane, on the lawn where the house stood: stations in two rows that face each other across a walk,
  // each a bench under a striped awning (src/models/stations.ts), bought one by one as its level comes. Small dishes
  // from what the farm already grows and makes, and a chain of their own: juice into vinegar into pickles.
  // The salad bar: eggs and what grows in the beds tossed into a bowl, a few minutes each
  salads: {
    name: 'Salad bar',
    ...station(-4.5, -0.5, 2),
    pic: { item: 'egg_salad' },
    verb: 'Tossed at',
    recipes: [
      { id: 'egg_salad', needs: { egg: 8, lettuce: 2 }, makes: 'egg_salad', seconds: 3 * 60 },
      { id: 'garden_salad', needs: { lettuce: 4, tomato: 4 }, makes: 'garden_salad', seconds: 4 * 60 },
    ],
    price: 400,
    words: stationWords('Salad bar', 'Toss', 'Tossing'),
    sounds: { load: 'chop', done: 'C6', collect: 'plate', work: { sound: 'chop', every: 1.8, spread: 0.9 } },
  },
  // The juicer: the tree's lemons squeezed into a bottle of juice (what the vinegar cask starts from)
  juicer: {
    name: 'Juicer',
    ...station(-7, -4.5, 0),
    pic: { item: 'juice' },
    verb: 'Squeezed at',
    recipes: [{ id: 'lemon', needs: { lemon: 8 }, makes: 'juice', seconds: 150 }],
    price: 700,
    words: stationWords('Juicer', 'Squeeze', 'Squeezing'),
    sounds: { load: 'squeeze', done: 'D6', collect: 'jar', work: { sound: 'squeeze', every: 2.4, spread: 1.0 } },
  },
  // The yeast shelf: a starter fed with strawberries and sugar until it rises, a jar of yeast for the oven's bread
  starter: {
    name: 'Yeast shelf',
    ...station(-7, -0.5, 2),
    pic: { item: 'yeast' },
    verb: 'Raised on',
    recipes: [{ id: 'yeast', needs: { strawberry: 4, sugar: 1 }, makes: 'yeast', seconds: 10 * 60 }],
    price: 900,
    words: stationWords('Yeast shelf', 'Feed', 'Raising'),
    sounds: { load: 'bubble', done: 'G5', collect: 'jar', work: { sound: 'bubble', every: 3.2, spread: 1.6 } },
  },
  // The vinegar cask: a bottle of juice and sugar left to turn in an oak cask, vinegar for the pickling bench
  cask: {
    name: 'Vinegar cask',
    ...station(-4.5, -4.5, 0),
    pic: { item: 'vinegar' },
    verb: 'Fermented in',
    recipes: [{ id: 'vinegar', needs: { juice: 1, sugar: 2 }, makes: 'vinegar', seconds: 20 * 60 }],
    price: 1500,
    words: stationWords('Vinegar cask', 'Fill', 'Fermenting'),
    sounds: { load: 'bubble', done: 'A5', collect: 'jar', work: { sound: 'bubble', every: 4, spread: 2 } },
  },
  // The pickling bench: cucumbers, and later tomatoes, packed into a jar with the cask's vinegar: half an hour and more
  pickler: {
    name: 'Pickling bench',
    ...station(-2, -4.5, 0),
    pic: { item: 'pickles' },
    verb: 'Pickled at',
    recipes: [
      { id: 'pickles', needs: { cucumber: 6, vinegar: 1 }, makes: 'pickles', seconds: 30 * 60 },
      { id: 'tomato_pickle', needs: { tomato: 6, vinegar: 1 }, makes: 'tomato_pickle', seconds: 40 * 60 },
    ],
    price: 2200,
    words: stationWords('Pickling bench', 'Pickle', 'Pickling'),
    sounds: { load: 'chop', done: 'E7', collect: 'jar', work: { sound: 'bubble', every: 5, spread: 2.5 } },
  },
  // The sandwich bar: a loaf from the oven and a bowl from the salad bar put together, the lane's last and dearest dish
  sandwiches: {
    name: 'Sandwich bar',
    ...station(-2, -0.5, 2),
    pic: { item: 'egg_sandwich' },
    verb: 'Made at',
    recipes: [{ id: 'egg_sandwich', needs: { bread: 1, egg_salad: 1 }, makes: 'egg_sandwich', seconds: 10 * 60 }],
    price: 3500,
    words: stationWords('Sandwich bar', 'Make', 'Making'),
    sounds: { load: 'chop', done: 'G7', collect: 'plate', work: { sound: 'chop', every: 2.2, spread: 1.1 } },
  },
  // the lane's two for the late game: their dishes are folders of src/content (taken in just below), each a
  // few minutes' work of the older machines' goods. The soup pot: tomatoes, the wild country's mushrooms, pumpkins
  soups: {
    name: 'Soup pot',
    ...station(0.5, -4.5, 0),
    pic: { item: 'tomato_soup' },
    verb: 'Simmered in',
    recipes: [],
    price: 4500,
    words: stationWords('Soup pot', 'Simmer', 'Simmering'),
    sounds: { load: 'bubble', done: 'E5', collect: 'plate', work: { sound: 'bubble', every: 2.8, spread: 1.4 } },
  },
  // The pizza oven: a small clay oven on its bench, dough risen with the yeast shelf's jar, tomato and melted milk on it
  pizzas: {
    name: 'Pizza oven',
    // (back to back with the salad bar, its front to the beds: the open lawn east of the lane stays the player's)
    ...station(-4.5, 1, 0),
    pic: { item: 'cheese_pizza' },
    verb: 'Baked in',
    recipes: [],
    price: 7500,
    words: stationWords('Pizza oven', 'Bake', 'Baking'),
    sounds: { load: 'oven', done: 'A7', collect: 'tray' },
  },
  // the lane's two of the middle game, what they make folders of src/content as well. The nut roaster: a drum turning
  // over its embers, for what the beds gave with nowhere to go: sunflower seeds, corn, peanuts
  roaster: {
    name: 'Nut roaster',
    ...station(-2, 1, 0),
    pic: { item: 'roasted_seeds' },
    verb: 'Roasted in',
    recipes: [],
    price: 240,
    words: stationWords('Nut roaster', 'Roast', 'Roasting'),
    sounds: { load: 'pick', done: 'D5', collect: 'sack', work: { sound: 'pick', every: 1.9, spread: 0.9 } },
  },
  // The snack maker: an extruder. The mill's cornmeal is heated and pressed out of a narrow mouth, where it puffs up; the
  // plate on the mouth gives it its shape (a ball, a stick, a ring)
  snacks: {
    name: 'Snack maker',
    ...station(-7, 1, 0),
    pic: { item: 'corn_puffs' },
    verb: 'Puffed in',
    recipes: [],
    price: 320,
    words: stationWords('Snack maker', 'Puff', 'Puffing'),
    sounds: { load: 'chug', done: 'C5', collect: 'sack', work: { sound: 'chug', every: 2.4, spread: 1.0 } },
  },
}
// the content's recipes (src/content), each on its machine after the machine's own
for (const g of CONTENT_GOODS) MACHINES[g.machine].recipes.push({ id: g.id, needs: g.needs, makes: g.id, seconds: g.seconds })
export const MACHINE_IDS = Object.keys(MACHINES) as MachineId[]

/** A recipe as it was before its needs changed (`now`: the recipe it is today). A job queued then is in players'
 *  saves: it keeps this name in its machine's queue (the save's reader gives it, src/farm/state/save.ts: a save with no
 *  word of `since`, the machine that came with the change, is from before it), so it is made as it was queued and,
 *  taken out, gives back what went in, not today's needs. Never offered: no card, no unlock, no offer.
 *  src/farm/recipes.kept.test.ts fails when a recipe's needs change with no row here. */
export interface RecipeBefore extends Recipe {
  now: string
  since: MachineId
}
export const RECIPES_BEFORE: Partial<Record<MachineId, readonly RecipeBefore[]>> = {
  // bread took the dairy's butter before the kitchen lane's yeast
  oven: [{ id: 'bread:butter', now: 'bread', since: 'starter', needs: { flour: 3, butter: 1, egg: 1 }, makes: 'bread', seconds: 3600 }],
}
/** The machines bought in the edit mode's shop, in its order (each with a `price`). */
export const BOUGHT_MACHINES = MACHINE_IDS.filter((id) => MACHINES[id].price !== undefined)

// ───────────────────────────── the yard ─────────────────────────────

/** The path among the beds; they line both sides of it. (It ran straight out of the house's garden door when the house
 *  stood on the farm: the house has a map of its own now, and the path stays where it was.) */
export const PATH_X = -1.2
export const BED = { w: 1.7, d: 0.85, h: 0.36 } as const
/** A bed's frame on the ground, half its size each way: reach to a bed is measured from its edge. */
export const BED_BOX = { x: BED.w / 2 + 0.05, z: BED.d / 2 + 0.05 } as const
/** How far from a bed's edge you can work it (and every like bed this near is done in the same press): about a step
 *  and an arm. From its side as far as before (measured from its middle, its side was 1.57 m off); from its end
 *  0.35 m farther, and from a corner 0.5 m, where a reach round its middle fell short; from the path still the two
 *  rows either side of you. */
export const BED_REACH = 1.5
const COL_W = PATH_X - 0.75 - BED.w / 2 // west column
const COL_E = PATH_X + 0.75 + BED.w / 2 // east column
const COL_E2 = COL_E + BED.w + 0.9 // the east expansion, a narrow path further on
const ROWS = [9.0, 10.3, 11.6]
/** The path between the two columns of the Meadow beds on the west meadow (update v1; the Far beds' a little further). */
const MEADOW_PATH = -18.3

export type Expansion = 'east' | 'west' | 'north' | 'meadow' | 'far'

export interface BedDef {
  index: number
  x: number
  z: number
  side: -1 | 1 // which side of its path it is on (the path is where you stand)
  price: number // a staked-out plot you build for this much (0: ready from the start)
  expansion?: Expansion // part of a piece of land you buy first
}

export const BEDS: BedDef[] = [
  ...ROWS.flatMap((z, row) => [
    { index: row * 2, x: COL_W, z, side: -1 as const, price: row === 2 ? 30 : 0 },
    { index: row * 2 + 1, x: COL_E, z, side: 1 as const, price: row === 2 ? 30 : 0 },
  ]),
  // more land: three beds east of the first ones, and a field in the west yard (seen from the living room)
  ...ROWS.map((z, row) => ({ index: 6 + row, x: COL_E2, z, side: 1 as const, price: 0, expansion: 'east' as const })),
  ...[2.8, 4.4].flatMap((z, row) => [
    { index: 9 + row * 2, x: -12.3, z, side: -1 as const, price: 0, expansion: 'west' as const },
    { index: 10 + row * 2, x: -9.6, z, side: 1 as const, price: 0, expansion: 'west' as const },
  ]),
  // update v1 (update-v1/missions/01-loop-economy.md c7, c8): four beds a field on the meadows round the farm, laid out as
  // the first ones are (two columns either side of a path, a row every 1.3 m): the North beds behind the sheep fold, in
  // line with the path among the first beds
  ...[-15.6, -16.9].flatMap((z, row) => [
    { index: 13 + row * 2, x: COL_W, z, side: -1 as const, price: 0, expansion: 'north' as const },
    { index: 14 + row * 2, x: COL_E, z, side: 1 as const, price: 0, expansion: 'north' as const },
  ]),
  // the Meadow beds on the west meadow, west of the order office; the Far beds in its far corner, past the tractor's
  // track (both out of the yard's two wide views: what they grow is seen up close, or from the meadow)
  ...(
    [
      ['meadow', MEADOW_PATH, [3.6, 4.9]],
      ['far', MEADOW_PATH - 2.7, [10.6, 11.9]],
    ] as const
  ).flatMap(([expansion, path, rows], field) =>
    rows.flatMap((z, row) => [
      { index: 17 + field * 4 + row * 2, x: path - 0.75 - BED.w / 2, z, side: -1 as const, price: 0, expansion },
      { index: 18 + field * 4 + row * 2, x: path + 0.75 + BED.w / 2, z, side: 1 as const, price: 0, expansion },
    ]),
  ),
]

/** A piece of land with beds on it, bought whole: its name and words in the shop, its price, and the meadow its beds lie
 *  on (src/farm/layout.ts, PARCELS), bought first; without one, it lies in the home garden. */
export interface ExpansionDef {
  name: string
  blurb: string
  price: number
  land?: ParcelId
}

export const EXPANSIONS: Record<Expansion, ExpansionDef> = {
  east: { name: 'East beds', blurb: 'Three more raised beds beside the first ones.', price: 60 },
  west: { name: 'West field', blurb: 'Four beds in the west yard, by the living-room window.', price: 120 },
  north: { name: 'North beds', blurb: 'Four beds on the north meadow, behind the sheep fold.', price: 400, land: 'north' },
  meadow: { name: 'Meadow beds', blurb: 'Four beds on the west meadow, past the order office.', price: 900, land: 'west' },
  far: { name: 'Far beds', blurb: "Four beds in the west meadow's far corner, past the tractor's track.", price: 1800, land: 'west' },
}
export const EXPANSION_IDS = Object.keys(EXPANSIONS) as Expansion[]
/** Whether an upgrade is a piece of land with beds on it. */
export const isExpansion = (id: string): id is Expansion => Object.prototype.hasOwnProperty.call(EXPANSIONS, id)

export const START_COINS = 20

// The lemon tree, the hen run, the pasture and the sheep fold are movable (the edit mode): where each stands is
// in the farm's layout (src/farm/layout.ts), and what is inside them is given here in their own frame, round
// their middle (x across, z along; the frame turns with them). On a new farm they stand where they always have.

/** The coop sits in a fenced run (on a new farm, in the east yard); its nest box sticks out through the run's west fence. */
export const RUN = { minX: -1.8, maxX: 1.8, minZ: -2.3, maxZ: 2.3 } as const
export const COOP = { x: -1.0, z: -1.0 } as const
export const NEST = { x: RUN.minX - 0.12, z: COOP.z } as const

/** The cows' pasture (on a new farm along the east side of the house, north of the coop); its gate is on the west side. */
export const PASTURE = { minX: -2.15, maxX: 2.15, minZ: -6.5, maxZ: 6.5, gateZ: 2.5, gateWidth: 1.4 } as const
/** The pasture's water trough and hay rack, along its east side. */
export const TROUGH = { x: 1.65, z: 0.9 } as const
export const HAY_RACK = { x: 1.65, z: 4.5 } as const

/** The sheep fold (on a new farm in the north yard, behind the house, where the office and kitchen windows look out on
 *  it); its gate is in the south fence, facing the house. */
export const FOLD = { minX: -4.3, maxX: 4.3, minZ: -1.85, maxZ: 1.85, gateX: 0, gateWidth: 1.3 } as const

// ───────────────────────────── what fills up, and is collected ─────────────────────────────

export type ProducerId = 'tree' | 'hens' | 'cows' | 'sheep' | BearerKind

/** Something that fills up over time and is collected: the lemon tree, the hens' nest, each cow, each sheep, each fruit
 *  tree and bush bought in the edit mode.
 *  src/farm/state.ts runs them all the same way and src/farm/useProducer.ts puts them on the action button; everything
 *  that differs between them is here. */
export interface ProducerDef {
  /** what it gives */
  good: ProduceId
  /** one more every this many seconds */
  every: number
  /** the most that waits to be collected (on the tree, in the nest, on each animal): no more come until it is */
  max: number
  /** how many wait on a new farm (on each animal) */
  fresh: number
  /** collecting it leaves the clock running (the hens lay on); picking the lemons, milking a cow or shearing a sheep
   *  starts the wait for the next one again */
  keepsClock?: boolean
  /** a full one stops growing until it is taken: its clock holds at 0 (a full fleece) */
  holdsFull?: boolean
  /** its animals: how many on a new farm and at most. `shared`: they all lay into one nest, its clock running as many
   *  times as fast as there are hens; otherwise each animal has her own, and her name (on the button, and in the
   *  shop's note: "Bella joins the herd"). A fruit plant's "herd" is its kind's plants standing on the farm (`plant`).
   *  `full`: the herd full as its tool waits for (the shop sells the tool from then on), where the levels open more
   *  animals past it, one a level (`herd:<producer>:<n>` in src/farm/unlocks.ts: the cows' 4th and 5th, the sheep's 5th
   *  and 6th); without it, `max`. */
  herd?: { start: number; max: number; full?: number; shared?: boolean; names?: readonly string[]; joins?: string }
  /** the movable place it is in (src/farm/layout.ts); a fruit plant stands on its own (`plant`) */
  place?: PlaceId
  /** a fruit tree or bush of the edit mode's shop: one for each of its kind placed on the farm (src/farm/layout.ts,
   *  `decor`), each with its own fruit and clock, in the order they stand in the layout */
  plant?: BearerKind
  /** the button: its id (an animal's own ends in her number: farm-cow-0), its word and its verb's picture */
  action: string
  word: string
  verb: 'pick' | 'shear'
  /** where you stand near and what you look at, in its place's frame or round the animal; how far off it is in reach */
  stand: [number, number, number]
  aim: [number, number, number]
  reach: number
  /** the sound as it is taken, and how high its sparkles pop, over what you look at */
  sound: FarmSound
  sparkle: number
  /** its surprises (a building material, ITEM_ODDS): one chance for `each` good taken (every egg, bottle of milk,
   *  fleece), or `once` for each picking (the lemon tree, as a harvest) */
  surprise: 'each' | 'once'
}

/** The most plants of one kind the farm can have (each costs more than the one before: past this, more than any farm
 *  earns). */
export const MOST_PLANTS = 99

/** How each fruit tree and bush bears: one more every `every` seconds, up to `max` hanging; a tree is picked from a
 *  step round it, a bush from a little nearer. */
const BEARING: Record<FruitKind, { every: number; max: number; tree: boolean }> = {
  'apple-tree': { every: 40, max: 8, tree: true },
  'orange-tree': { every: 45, max: 8, tree: true },
  'cherry-tree': { every: 25, max: 12, tree: true },
  'blueberry-bush': { every: 35, max: 8, tree: false },
  'raspberry-bush': { every: 30, max: 8, tree: false },
}

/** The fruit trees and bushes as producers: each plant of a kind fills with its own fruit, picked with the action
 *  button as the lemons are (one chance of a surprise for each picking). */
function FRUIT_PRODUCERS(): Record<FruitKind, ProducerDef> {
  return Object.fromEntries(
    FRUIT_KINDS.map((k): [FruitKind, ProducerDef] => {
      const b = BEARING[k]
      return [
        k,
        {
          good: FRUIT[k].fruit,
          every: b.every,
          max: b.max,
          fresh: 0,
          herd: { start: 0, max: MOST_PLANTS },
          plant: k,
          action: `farm-${k}`,
          word: 'Pick',
          verb: 'pick',
          stand: [0, 1.0, 0],
          aim: b.tree ? [0, 1.7, 0] : [0, 0.55, 0],
          reach: b.tree ? 2.6 : 1.9,
          sound: 'pick',
          sparkle: b.tree ? 1.7 : 0.7,
          surprise: 'once',
        },
      ]
    }),
  ) as Record<FruitKind, ProducerDef>
}

export const PRODUCERS: Record<ProducerId, ProducerDef> = {
  // the lemon tree keeps fruiting (the lemons hang in its crown, src/farm/Plants.tsx)
  tree: {
    good: 'lemon',
    every: 30,
    max: 8,
    fresh: 3,
    place: 'lemon',
    action: 'farm-lemon-tree',
    word: 'Pick',
    verb: 'pick',
    stand: [0, 1.0, 0],
    aim: [0, 1.6, 0],
    reach: 2.6,
    sound: 'pick',
    sparkle: 1.6,
    surprise: 'once',
  },
  // the hens lay into the nest box, collected from outside the run
  hens: {
    good: 'egg',
    every: 40,
    max: 6,
    fresh: 1,
    keepsClock: true,
    herd: { start: 2, max: 6, shared: true },
    place: 'hens',
    action: 'farm-nest',
    word: 'Collect',
    verb: 'pick',
    stand: [NEST.x - 0.45, 0.9, NEST.z],
    aim: [NEST.x, 0.66, NEST.z],
    reach: 2.2,
    sound: 'cluck',
    sparkle: 0.78,
    surprise: 'each',
  },
  // each cow gives her own milk, wherever she has wandered to in the pasture
  cows: {
    good: 'milk',
    every: 45,
    max: 3,
    fresh: 1,
    herd: { start: 1, max: 5, full: 3, names: ['Bella', 'Mazal', 'Daisy', 'Clover', 'Hadas'], joins: 'the herd' },
    place: 'cows',
    action: 'farm-cow',
    word: 'Milk',
    verb: 'pick',
    stand: [0, 1, 0],
    aim: [0, 0.95, 0],
    reach: 2.7,
    sound: 'milk',
    sparkle: 1.55,
    surprise: 'each',
  },
  // and each sheep grows her own fleece, up to two before it stops
  sheep: {
    good: 'wool',
    every: 60,
    max: 2,
    fresh: 1,
    holdsFull: true,
    herd: { start: 2, max: 6, full: 4, names: ['Dolly', 'Pnina', 'Lulu', 'Tzipi', 'Bracha', 'Mitzi'], joins: 'the flock' },
    place: 'sheep',
    action: 'farm-sheep',
    word: 'Shear',
    verb: 'shear',
    stand: [0, 0.7, 0],
    aim: [0, 0.65, 0],
    reach: 2.4,
    sound: 'shear',
    sparkle: 1.0,
    surprise: 'each',
  },
  ...FRUIT_PRODUCERS(),
  // update v1 (update-v1/missions/01-loop-economy.md c8): each beehive standing fills with honey on its own clock, a jar
  // every twenty minutes, up to six (two hours to full); collected with the action button from a step in front of it
  beehive: {
    good: DECOR.beehive.bears!.good,
    every: 20 * 60,
    max: 6,
    fresh: 0,
    herd: { start: 0, max: DECOR.beehive.bears!.most },
    plant: 'beehive',
    action: 'farm-beehive',
    word: 'Collect',
    verb: 'pick',
    stand: [0, 1.0, 0],
    aim: [0, 0.7, 0],
    reach: 1.9,
    sound: 'pick',
    sparkle: 1.0,
    surprise: 'once',
  },
}
export const PRODUCER_IDS = Object.keys(PRODUCERS) as ProducerId[]
/** The fruit trees and bushes, each kind a producer (not the beehive: what it gives is no fruit). */
export const PLANT_PRODUCERS = PRODUCER_IDS.filter((id) => (FRUIT_KINDS as readonly string[]).includes(PRODUCERS[id].plant ?? ''))
/** The most animals a producer can have (none for the tree). */
export const mostAnimals = (id: ProducerId) => PRODUCERS[id].herd?.max ?? 0
/** A producer's herd full, as its tool waits for (src/farm/tools.ts): the animals past it open with the levels. */
export const fullHerd = (id: ProducerId) => PRODUCERS[id].herd?.full ?? mostAnimals(id)

export const SHED = { x: -9.0, z: 11.3 } as const
export const STAND = { x: GATE.x + 1.7, z: GARDEN.maxZ - 0.75 } as const

/** Buyers walk the lane and queue along the fence outside the gate; the first in line stands just east of the gate,
 *  turned towards it (the gate itself stays clear: it opens, and the way to the market goes through it). */
export const GATE_SPOT = { x: GATE.x + 1.0, z: GARDEN.maxZ + 0.75, heading: -2.2 } as const
export const LANE_Z = LANE.z
export const WALK_Z = LANE.z + 0.45 // the far side of the lane, where people walk past the queue
export const LANE_ENDS = [-34, 34] as const
export const VISITOR = { firstAfter: 20, speed: 1.25 } as const

/** What a buyer at the gate offers against what the goods are worth (priceOf, src/farm/prices.ts): mostly fair, now
 *  and then generous, sometimes cheeky. Each factor with its odds; the odds sum to 1. `priceFor` in
 *  src/farm/state/buyers.ts draws from this table (`offerFactor`), and the house computer's Market shows it. */
export const BUYER_OFFERS = [
  { factor: 0.6, odds: 0.15 },
  { factor: 0.85, odds: 0.23 },
  { factor: 1, odds: 0.28 },
  { factor: 1.25, odds: 0.2 },
  { factor: 1.6, odds: 0.14 },
] as const
/** What a buyer offers on average, against what the goods are worth (1.0395: a little over). */
export const buyerMean = () => BUYER_OFFERS.reduce((sum, o) => sum + o.factor * o.odds, 0)

/** The queue: five places and a new buyer every two minutes to begin with; up to fifteen places, and one every thirty seconds. */
export const QUEUE = { places: 5, maxPlaces: 15, every: 120, fastest: 30, step: 15, spacing: 0.85 } as const
export const QUEUE_LEVELS = QUEUE.maxPlaces - QUEUE.places
export const PACE_LEVELS = (QUEUE.every - QUEUE.fastest) / QUEUE.step
export const queuePlaces = (level: number) => QUEUE.places + level
export const arrivalEvery = (level: number) => QUEUE.every - QUEUE.step * level
/** Where the k-th in line stands, and which way they face (the first faces the gate, the rest look up the line). */
export function queueSpot(k: number) {
  return k === 0 ? { x: GATE_SPOT.x, z: GATE_SPOT.z, heading: GATE_SPOT.heading } : { x: GATE_SPOT.x + 0.25 + k * QUEUE.spacing, z: GATE_SPOT.z + 0.1, heading: -Math.PI / 2 - 0.35 }
}

export type UpgradeId = 'sprinkler' | 'compost' | 'hen' | 'cow' | 'sheep' | 'queue' | 'pace' | Expansion

export interface Upgrade {
  id: UpgradeId
  name: string
  blurb: string
  price: number // the first step, for upgrades bought one step at a time
  levels?: number // bought one step at a time, this many steps
  priceStep?: number // each step costs this much more than the one before
  herd?: ProducerId // one more animal for this producer's herd, up to its most
}

export const UPGRADES: Upgrade[] = [
  { id: 'east', name: EXPANSIONS.east.name, blurb: EXPANSIONS.east.blurb, price: EXPANSIONS.east.price },
  { id: 'west', name: EXPANSIONS.west.name, blurb: EXPANSIONS.west.blurb, price: EXPANSIONS.west.price },
  { id: 'north', name: EXPANSIONS.north.name, blurb: EXPANSIONS.north.blurb, price: EXPANSIONS.north.price },
  { id: 'meadow', name: EXPANSIONS.meadow.name, blurb: EXPANSIONS.meadow.blurb, price: EXPANSIONS.meadow.price },
  { id: 'far', name: EXPANSIONS.far.name, blurb: EXPANSIONS.far.blurb, price: EXPANSIONS.far.price },
  { id: 'queue', name: 'A longer queue', blurb: 'One more place in the line at the gate.', price: 30, levels: QUEUE_LEVELS, priceStep: 12 },
  { id: 'pace', name: 'A busier lane', blurb: 'Buyers come by more often.', price: 50, levels: PACE_LEVELS, priceStep: 25 },
  { id: 'cow', name: 'Another cow', blurb: 'More milk (up to five cows).', price: 70, herd: 'cows' },
  { id: 'sheep', name: 'Another sheep', blurb: 'More wool (up to six sheep).', price: 55, herd: 'sheep' },
  { id: 'hen', name: 'Another hen', blurb: 'More eggs (up to six hens).', price: 25, herd: 'hens' },
  { id: 'sprinkler', name: 'Sprinklers', blurb: 'Every bed waters itself.', price: 60 },
  { id: 'compost', name: 'Compost bin', blurb: 'Half as much again from every harvest.', price: 45 },
]

// ───────────────────────────── orders: the office and the tractor ─────────────────────────────

/** The order board on the office's computer: three orders at a time to begin with, and after one is declined a new one
 *  takes ten minutes to come in; the office's upgrades take it up to nine at a time and the wait down to five minutes.
 *  An order asks for one to nine kinds of goods, pays a quarter over their fair price, and one in two brings a
 *  surprise (ITEM_ODDS.order). No time limit: it waits until it is sent or declined. `first` is a new farm's starter
 *  order, in the board's first place: what the first steps taught (eggs, and the cloth woven at the loom), paid as any
 *  order (src/farm/state/orders.ts, firstOrder). */
export const ORDERS = {
  slots: 3,
  maxSlots: 9,
  wait: 600,
  fastest: 300,
  step: 60,
  kinds: 9,
  markup: 1.25,
  first: [
    { good: 'egg', want: 3 },
    { good: 'cloth', want: 1 },
  ],
} as const
export const SLOT_LEVELS = ORDERS.maxSlots - ORDERS.slots
export const WAIT_LEVELS = (ORDERS.wait - ORDERS.fastest) / ORDERS.step
export const orderSlots = (level: number) => ORDERS.slots + level
export const orderWait = (level: number) => ORDERS.wait - ORDERS.step * level

export type OfficeUpgradeId = 'slots' | 'wait'

/** What the office's computer sells, one step at a time (like the shop's longer queue and busier lane). */
export const OFFICE_UPGRADES: Record<OfficeUpgradeId, { name: string; blurb: string; price: number; priceStep: number; levels: number }> = {
  slots: { name: 'More orders', blurb: 'One more order on the board at a time.', price: 80, priceStep: 40, levels: SLOT_LEVELS },
  wait: { name: 'Faster orders', blurb: 'A new order comes a minute sooner.', price: 60, priceStep: 30, levels: WAIT_LEVELS },
}

/** The order office in the west yard, south of the west field: a small timber office, its door facing the house, a
 *  desk with the computer inside (x, z: its middle; half: its size each way). It never moves: the tractor's yard and
 *  its track out through the west hedge start beside it. */
export const OFFICE = { x: -9.8, z: 6.3, half: { x: 1.1, z: 1.0 } } as const
/** Where you stand to use the computer (in the doorway, on the paving) and what you look at (its screen). */
export const OFFICE_STAND = { x: -8.0, z: 6.3 } as const
export const OFFICE_SCREEN = { x: -10.25, y: 1.12, z: 6.3 } as const

/** The tractor's yard: it stands at `park` facing west (the gate in the hedge, along `z`); the crates of the orders
 *  sent wait on the pallet behind it until it loads them (up to `load` at a time) and drives them off along the track
 *  out of the farm, then backs in again. */
export const TRACTOR = { z: 7.9, park: -11.95, pallet: { x: -9.45, z: 8.05 }, load: 4, gate: 2.2 } as const

/** The tractor as you drive it, on a special order's delivery (src/farm/special.ts, src/drive): its top speed (m/s) and
 *  the knocks that lose its load, each raised a step at a time in the garage (LADDERS: `tractor-speed`,
 *  `tractor-strength`). */
export const TRACTOR_DRIVE = { top: 9, topStep: 1, knocks: 3, knockStep: 1 } as const
export const tractorTop = (speed: number) => TRACTOR_DRIVE.top + TRACTOR_DRIVE.topStep * speed
export const tractorKnocks = (strength: number) => TRACTOR_DRIVE.knocks + TRACTOR_DRIVE.knockStep * strength

/** The strangers' names at the gate: none a neighbour's (src/data/people.ts), and more of them than the line has places,
 *  so no two in line share one (src/farm/state/buyers.ts). */
export const NAMES = ['Maya', 'Noa', 'Daniel', 'Yael', 'Omer', 'Tamar', 'Eitan', 'Shira', 'Avi', 'Lior', 'Ruth', 'Yoni', 'Michal', 'Gal', 'Ella', 'Ido']

/** How often a neighbour met comes instead of a stranger (src/farm/people/visits.ts): `visit`, of the buyers who come to
 *  the gate while one is free (in their hours, not in line already); `order`, of the new orders on the board that ask
 *  for a good one of them likes (src/farm/state/orders.ts). The line and the board come no faster for it. */
export const PEOPLE_ODDS = { visit: 0.3, order: 0.35 } as const

// ───────────────────────────── levels: what each thing you do is worth ─────────────────────────────

/** XP for each thing a player does (src/farm/state.ts, gainXp): for every bed, good or job it touched. A sale is
 *  worth its coins instead (`xpForSale`, src/farm/xp.ts: one for every five coins, at least one). Nothing that can be
 *  undone for free gives any (furniture, moving places, stocking shelves, prices, declining, a job put into a machine's
 *  queue: it can be taken out again with its ingredients; a machine's job gives its XP as it is collected, more at a
 *  higher level of the machine). */
export const XP_FOR = { plant: 1, water: 1, harvest: 2, collect: 1, make: 2, build: 5, goal: 5, shop: 25, order: 5, home: 40, favour: 20 } as const
export type XpAction = keyof typeof XP_FOR
/** From level L to the next takes `step · L` XP, so each level takes longer than the one before; reaching level L pays
 *  `reward · L` coins (claimed in the level's card). `max` is the top level: past it XP still counts, the level stays.
 *  `step` is set against the pace a new farm is held to (`npm run sim`, PACE in src/sim/targets.ts: at 15 a good
 *  player reached level 15 in about 34 minutes; at 30, in about 72). A save marks the step its XP was counted on, and
 *  one made under another is moved onto this one as it loads, at the same level (src/farm/xp.ts, savedOnToday). */
export const LEVELS = { step: 30, reward: 10, max: 500 } as const

// ───────────────────────────── the supermarket ─────────────────────────────

/** The manager buys anything the farm makes (not the building materials: those are the contractor's) at `pct`% of its
 *  price, `pctStep` more for every step of the `rate` ladder; at its top he sells you the shop for `shopPrice`. */
export const MANAGER = { pct: 20, pctStep: 5, shopPrice: 1500 } as const

/** *Make room* (src/farm/state/stores.ts, makeRoom): what a full store's surplus fetches when it is cleared in one
 *  press, in percent of its fair price — the worst price on the farm, under every other way to sell (the manager's
 *  MANAGER.pct at his lowest, a buyer's lowest offer in BUYER_OFFERS, your shop's SHOP.pct.min), and no XP: the way
 *  out is always there, and selling well is worth the walk. */
export const MAKE_ROOM = { pct: 10 } as const

/** Your shop: `places` to begin with (the `places` ladder adds more), up to `units` of one good on each, priced from
 *  `pct.min`% to `pct.max`% of its fair price; a shopper takes each unit they see with a chance falling from
 *  `chance.atMin` at the lowest price to `chance.atMax` at the highest (src/farm/market.ts, buyChance). A visit comes
 *  every `every` seconds, `faster` sooner for every step of the `pace` ladder (it waits while the shelves are empty);
 *  a shopper browses `browse` s and pays `pay` s; one in `cafe.every` who has paid sits `cafe.seconds` s in the café
 *  (life only: the till is the same). The till goes on the compass once it holds `readyAt` coins. The shop's three
 *  late upgrades (LADDERS: `depth`, `fame`, `clerk`): a place holds `deeper` more for every step of `depth`; a step of
 *  `fame` lets a price stand `fame` points higher for the same chance; the shop assistant fills one place that ran
 *  short every `clerk.every` seconds, `clerk.faster` sooner for every step after the first. */
export const SHOP = {
  places: 3,
  units: 3,
  deeper: 1,
  fame: 10,
  clerk: { every: 120, faster: 40 },
  pct: { min: 90, max: 300, step: 10, start: 100 },
  chance: { atMin: 0.9, atMax: 0.04 },
  every: 150,
  faster: 30,
  browse: 4,
  pay: 3,
  cafe: { every: 3, seconds: 12 },
  readyAt: 100,
} as const

/** The contractor behind the market: he buys building materials at `buys` coins each, and sells `offers` pieces a day
 *  (the `stock` ladder adds more) at `sells` coins each (the `discount` ladder takes 10 off a step). */
export const CONTRACTOR = { buys: 10, sells: 100, offers: 3, discountStep: 10 } as const

/** The estate office in the market's parking lot (src/data/estate.ts): its agent sells you the house for `price`, and
 *  then the car drives you there (src/farm/car). He keeps the office's hours (HOURS.estate). */
export const ESTATE = { price: 4000 } as const

// ───────────────────────────── the animals' tools ─────────────────────────────

/** The producers with a herd the shop sells, each with a tool once the herd is full: the hens a coop, the cows a milk
 *  bucket, the sheep shears (plans/animal-tools.md). */
export type ToolKind = 'hens' | 'cows' | 'sheep'
export const TOOL_KINDS: readonly ToolKind[] = ['hens', 'cows', 'sheep']
/** A tool's three ladders (LADDERS, below): the tool itself, how much each of its places holds, how many a tap takes. */
export type ToolPart = 'tool' | 'hold' | 'tap'

/** What every animal's tool shares: one change here changes them all. Step k of a ladder costs price[0] + price[1]·k.
 *  A tool changes how you take and how much waits, never what you get: the same goods, XP and surprises a good as
 *  collecting one by one, and nothing comes faster. Its price is set against the pace a new farm is held to (`npm run
 *  sim`, PACE in src/sim/targets.ts: each tool bought within 20 minutes of its herd full; at 400 the good player bought
 *  the coop an hour after its six hens, at 100 within 15–19 minutes; plans/animal-tools.md). */
export const TOOL = {
  price: 100,
  // the most each animal's place holds (a nest, a cow, a sheep)
  hold: { from: 3, to: 10, price: [150, 75] },
  // how many one tap takes
  tap: { from: 1, to: 10, price: [100, 50] },
} as const

/** What differs between the tools: only how each looks and where it stands. */
export interface ToolDef {
  /** 'Coop', 'Milk bucket', 'Shears' */
  name: string
  blurb: string
  /** its picture in the shop and on its card */
  art: ArtId
  /** the one word under the action button */
  word: string
  /** what one of its places is called, in "3 a nest" */
  spot: string
  /** what its panel draws where the goods wait */
  look: 'nests' | 'pail' | 'shears'
  /** its place at the fence, in its pen's frame (it moves with the pen): where you stand, what you look at, reach */
  stand: [number, number, number]
  aim: [number, number, number]
  reach: number
}

/** The coop where the nest box was, the bucket by the pasture's gate post outside the gate, the shears and their basket
 *  by the fold's gate post: the 3D designer placed each model (TOOL_PLACES in src/models/tools.ts) and these follow it:
 *  you stand a little more than half a metre in front of the deepest of its skins (src/farm/skins.ts), and look at its
 *  middle (src/models/toolPlaces.test.ts holds them to it). */
export const TOOLS: Record<ToolKind, ToolDef> = {
  hens: {
    name: 'Coop',
    blurb: 'A nest for every hen: collect the eggs a tap at a time.',
    art: 'nest-with-eggs',
    word: 'Collect',
    spot: 'nest',
    look: 'nests',
    stand: [RUN.minX - 0.95, 0.9, NEST.z],
    aim: [RUN.minX - 0.3, 0.62, NEST.z],
    reach: 2.2,
  },
  cows: {
    name: 'Milk bucket',
    blurb: 'Milk the whole herd from the gate, a tap at a time.',
    art: 'bucket',
    word: 'Milk',
    spot: 'cow',
    look: 'pail',
    stand: [PASTURE.minX - 1.15, 1.0, PASTURE.gateZ - PASTURE.gateWidth / 2 - 0.62],
    aim: [PASTURE.minX - 0.3, 0.75, PASTURE.gateZ - PASTURE.gateWidth / 2 - 0.62],
    reach: 2.2,
  },
  sheep: {
    name: 'Shears',
    blurb: 'Shear the whole flock from the gate, a tap at a time.',
    art: 'scissors',
    word: 'Shear',
    spot: 'sheep',
    look: 'shears',
    stand: [FOLD.gateX + FOLD.gateWidth / 2 + 0.71, 1.0, FOLD.maxZ + 1.2],
    aim: [FOLD.gateX + FOLD.gateWidth / 2 + 0.71, 0.6, FOLD.maxZ + 0.3],
    reach: 2.2,
  },
}

/** The two premium remotes' price (the user's: the simulation never tunes it). */
export const REMOTE_PRICE = 10_000

// ───────────────────────────── upgrade ladders ─────────────────────────────

export type ToolLadderId = `${ToolKind}-${ToolPart}`
/** The garage's: the tractor you drive (TRACTOR_DRIVE). */
export type GarageLadderId = 'tractor-speed' | 'tractor-strength'
export type LadderId =
  'rate' | 'places' | 'group' | 'pace' | 'depth' | 'fame' | 'clerk' | 'stock' | 'discount' | ToolLadderId | 'machine-remote' | 'animal-remote' | GarageLadderId | ChestLadderId | WildLadderId
/** The estate agent's: how many treasure chests hide on the farm's map at once (src/farm/chests.ts). */
export type ChestLadderId = 'chests'
/** The wilds': the bag you carry in the wild country (two rows, for its later places cost far more), the village's next
 *  house, and how long its people's requests stand (src/farm/wilds.ts). */
export type WildLadderId = 'bag' | 'bag-big' | 'village' | 'patience'
export interface Ladder {
  name: string
  blurb: string
  /** how many steps */
  levels: number
  /** step k costs price[0] + price[1] · k */
  price: readonly [number, number]
  /** what having k steps means, in a few words (the card shows now → next) */
  say: (k: number) => string
  /** bought in the farm shop (its crystals from the shed; its card goes back there), or in the garage at the tractor's
   *  yard (from the level the special orders open at) */
  at?: 'shop' | 'garage' | 'estate' | 'wilds'
  // ('estate': from the estate agent at his desk, each step as its level opens it: `chests:N` in ./unlocks.ts; 'wilds':
  // from the bag's card and in the village, once the old gates are open)
  /** what it waits for: a herd full (every animal the shop sells), another ladder at its top, or any one of these at
   *  theirs */
  needs?: { herd?: ProducerId; ladder?: LadderId; anyOf?: readonly LadderId[] }
  /** a tool's row: whose, and which of its three */
  tool?: { kind: ToolKind; part: ToolPart }
  /** the premium look (the remotes) */
  premium?: true
  /** the farm's level it opens at (the shop's late upgrades: until then its row shows the level, and nothing is bought) */
  level?: number
}

/** What a thing bought once says: yours, or not yet. */
const once = (k: number) => (k > 0 ? 'Yours' : 'In the shop')

/** Each tool's three ladders, from TOOL and TOOLS (as FRUIT_PRODUCERS makes the fruit plants' producers): the tool,
 *  once its herd is full; then, once it is yours, how much each of its places holds and how many a tap takes. */
function TOOL_LADDERS(): Record<ToolLadderId, Ladder> {
  return Object.fromEntries(
    TOOL_KINDS.flatMap((kind): [ToolLadderId, Ladder][] => {
      const t = TOOLS[kind]
      const tool: ToolLadderId = `${kind}-tool`
      return [
        [tool, { name: t.name, blurb: t.blurb, levels: 1, price: [TOOL.price, 0], say: once, at: 'shop', needs: { herd: kind }, tool: { kind, part: 'tool' } }],
        [
          `${kind}-hold`,
          {
            name: `${t.name}: holds more`,
            blurb: `Each ${t.spot} holds one more.`,
            levels: TOOL.hold.to - TOOL.hold.from,
            price: TOOL.hold.price,
            say: (k) => `${TOOL.hold.from + k} a ${t.spot}`,
            at: 'shop',
            needs: { ladder: tool },
            tool: { kind, part: 'hold' },
          },
        ],
        [
          `${kind}-tap`,
          {
            name: `${t.name}: more a tap`,
            blurb: 'Each tap takes one more.',
            levels: TOOL.tap.to - TOOL.tap.from,
            price: TOOL.tap.price,
            say: (k) => `${TOOL.tap.from + k} a tap`,
            at: 'shop',
            needs: { ladder: tool },
            tool: { kind, part: 'tap' },
          },
        ],
      ]
    }),
  ) as Record<ToolLadderId, Ladder>
}

/** Every upgrade bought one step at a time, as rows: one buy (src/farm/state.ts, buyLadder), one card
 *  (src/farm/Ladder.tsx), one place in the save (farm.ladders). When each may be bought: `ladderOpen` in state.ts. */
export const LADDERS: Record<LadderId, Ladder> = {
  rate: { name: 'A better price', blurb: 'The manager pays more for what you sell him.', levels: 4, price: [120, 80], say: (k) => `Pays ${MANAGER.pct + MANAGER.pctStep * k}%` },
  places: { name: 'Another shelf place', blurb: 'One more good on the shelves.', levels: 13, price: [80, 40], say: (k) => `${SHOP.places + k} places` },
  group: { name: 'More shoppers', blurb: 'More shoppers come at a time.', levels: 3, price: [150, 100], say: (k) => `${1 + k} at a time` },
  pace: { name: 'A busier shop', blurb: 'Shoppers come more often.', levels: 4, price: [100, 60], say: (k) => `Every ${SHOP.every - SHOP.faster * k} s` },
  stock: { name: 'More pieces', blurb: 'The contractor brings more pieces a day.', levels: 2, price: [250, 250], say: (k) => `${CONTRACTOR.offers + k} pieces a day` },
  discount: { name: 'A better deal', blurb: 'His pieces cost less.', levels: 5, price: [120, 60], say: (k) => `${coinWords(CONTRACTOR.sells - CONTRACTOR.discountStep * k)} a piece` },
  ...TOOL_LADDERS(),
  // the two premium remotes: a tap on a good in a panel opens the machine that makes it, or the tool of the animal that
  // gives it (only a tool you own: so the animals' remote waits for one)
  'machine-remote': {
    name: 'Machine remote',
    blurb: 'Tap a good in any panel to open the machine that makes it.',
    levels: 1,
    price: [REMOTE_PRICE, 0],
    say: once,
    at: 'shop',
    premium: true,
  },
  'animal-remote': {
    name: 'Animal remote',
    blurb: 'Tap a good in any panel to open the tool of the animals that give it.',
    levels: 1,
    price: [REMOTE_PRICE, 0],
    say: once,
    at: 'shop',
    needs: { anyOf: TOOL_KINDS.map((k): LadderId => `${k}-tool`) },
    premium: true,
  },
  // the garage: the tractor you drive on a special order's delivery (a faster one earns a bigger tip, a stronger one
  // takes more knocks before the load is lost)
  'tractor-speed': { name: 'A stronger engine', blurb: 'The tractor drives faster.', levels: 4, price: [300, 250], say: (k) => `${Math.round(tractorTop(k) * 3.6)} km/h`, at: 'garage' },
  'tractor-strength': { name: 'A tougher frame', blurb: 'The load holds through one more knock.', levels: 3, price: [250, 200], say: (k) => `${tractorKnocks(k)} knocks`, at: 'garage' },
  // the shop's late upgrades: each changes how the shop is run, opens at a level well after the shop is yours, and costs
  // a good while of the shop's income (`npm run sim`: a good player's farm earns about 110 coins a minute at level 22
  // and 150 at level 30)
  depth: {
    name: 'Deeper shelves',
    blurb: 'Every place holds one more of its good: fuller shelves, fewer trips.',
    levels: 3,
    price: [2500, 1500],
    say: (k) => `${SHOP.units + SHOP.deeper * k} a place`,
    level: 22,
  },
  fame: {
    name: 'A name in town',
    blurb: 'Shoppers pay more gladly: a price ten points higher sells as it did before.',
    levels: 4,
    price: [3000, 2000],
    say: (k) => (k ? `+${SHOP.fame * k} on a price` : 'Fair prices sell'),
    level: 25,
  },
  clerk: {
    name: 'A shop assistant',
    blurb: 'Fills the places that ran short from your stores, and leaves what your orders want.',
    levels: 3,
    price: [8000, 6000],
    say: (k) => (k ? `A place every ${SHOP.clerk.every - SHOP.clerk.faster * (k - 1)} s` : 'Not hired'),
    level: 28,
  },
  // the estate agent's treasure map: one more chest hides on the farm's map at a time (src/farm/chests.ts), four at most;
  // dear on purpose (a good half hour to more than an hour of a farm's whole income at the level each step opens at)
  chests: { name: 'Treasure map', blurb: 'One more treasure chest hides on the farm at a time.', levels: 3, price: [2500, 4000], say: (k) => `${1 + k} ${k ? 'chests' : 'chest'}`, at: 'estate' },
  // the wilds (src/farm/wilds.ts), dear on purpose: the first bag's six steps are about four hours of a level 30 farm's
  // income, the big one's five the better part of a day's; a player sees them as one bag that grows
  bag: { name: 'A bigger bag', blurb: 'Carry more out of the wild country.', levels: 6, price: [2500, 1500], say: (k) => `${WILDS.bag + WILDS.bagStep * k} places`, at: 'wilds' },
  'bag-big': {
    name: 'A bigger bag',
    blurb: 'Carry far more out of the wild country.',
    levels: 5,
    price: [20_000, 10_000],
    say: (k) => `${WILDS.bag + WILDS.bagStep * 6 + WILDS.bagBigStep * k} places`,
    at: 'wilds',
    needs: { ladder: 'bag' },
  },
  village: {
    name: 'Another house',
    blurb: 'One more door in the village opens, and asks at once.',
    levels: WILDS.houses - 1,
    price: [4000, 3000],
    say: (k) => `${1 + k} ${k ? 'houses' : 'house'}`,
    at: 'wilds',
  },
  patience: {
    name: 'Patient neighbours',
    blurb: 'What the village asks for stands longer.',
    levels: WILDS.stands.length - 1,
    price: [3000, 3000],
    say: (k) => `${WILDS.stands[k] / 3600} hours`,
    at: 'wilds',
  },
}
/** The village's two ladders, in its card's order. */
export const VILLAGE_LADDERS: readonly WildLadderId[] = ['village', 'patience']
/** The garage's ladders, in its panel's order. */
export const GARAGE_LADDERS: readonly GarageLadderId[] = ['tractor-speed', 'tractor-strength']
export const LADDER_IDS = Object.keys(LADDERS) as LadderId[]
/** A tool's ladder of one kind (its own, how much it holds, how many a tap takes). */
export const toolLadder = (kind: ToolKind, part: ToolPart): ToolLadderId => `${kind}-${part}`
/** Whether a producer has a tool the shop sells (the hens, the cows, the sheep). */
export const isToolKind = (id: string): id is ToolKind => (TOOL_KINDS as readonly string[]).includes(id)

// ───────────────────────────── the day ─────────────────────────────

export type DayPhase = 'morning' | 'noon' | 'evening' | 'night'
/** A farm day lasts `length` real seconds (24 farm hours); a new farm starts at `start` o'clock. Each phase runs from
 *  its hour to the next one's; its `mood` sets the light (src/scene/Lighting.tsx): `sun` the sun's and the sky's share,
 *  `warm` towards orange (or, below 0, blue), `sky` the sky and fog. Night is never darker than `minLight`. */
export const DAY = {
  length: 1200,
  start: 8,
  phases: [
    { id: 'morning', from: 5, art: 'sunrise', mood: { sun: 0.85, warm: 0.35, sky: 0.9 } },
    { id: 'noon', from: 11, art: 'sun', mood: { sun: 1, warm: 0, sky: 1 } },
    { id: 'evening', from: 17, art: 'sunset', mood: { sun: 0.7, warm: 0.6, sky: 0.75 } },
    { id: 'night', from: 21, art: 'crescent-moon', mood: { sun: 0.42, warm: -0.4, sky: 0.6 } },
  ],
  minLight: 0.42,
} as const satisfies { length: number; start: number; phases: readonly { id: DayPhase; from: number; art: ArtId; mood: { sun: number; warm: number; sky: number } }[]; minLight: number }
/** When someone keeps hours: in some of the day's phases (the contractor), or from one hour to another, farm hours
 *  from 0 to 24 (the estate office: 8:00 to 16:00; `to` before `from` runs past midnight). */
export type Hours = readonly DayPhase[] | { readonly from: number; readonly to: number }
/** Who keeps hours, and when they are there. */
export const HOURS = {
  contractor: ['morning', 'noon', 'evening'],
  estate: { from: 8, to: 16 },
  dealer: { from: 9, to: 17 },
  // the neighbours, when they come by the gate (src/farm/people/visits.ts): the baker after his early bake, the teacher
  // after school, the knitter in the day, the beekeeper while his bees fly, the child after school until supper
  baker: ['morning', 'noon'],
  teacher: { from: 13, to: 19 },
  knitter: { from: 9, to: 18 },
  beekeeper: ['morning', 'noon', 'evening'],
  child: { from: 14, to: 20 },
} as const satisfies Record<string, Hours>
export type Keeper = keyof typeof HOURS
