// What each level opens (plans/first-hour.md, Part B): one row for each thing a farm buys, plants or puts into a
// machine, and the level it opens at. The farm asks it wherever that is done (src/farm/state.ts: `lockOf`, `isUnlocked`)
// and every shop, card and price tag shows a locked thing with a lock and its level; the level-up show tells what a
// level opened. A new crop, upgrade, recipe, decoration or field is a row here: the unit test fails until it has one.
// Pure: levels in, answers out (the switch that opens everything for the tests is the farm's: state.ts, unlockAll).
//
// Not here, on purpose: what a new farm stands with (the lemon tree, the hens, the cow, the sheep), and what is held
// back by something else already — the
// silo's and the barn's levels (materials), a machine's queue places (open with the machine), the office's upgrades,
// the market's and the contractor's ladders, the shop and the house (prices, the rate ladder, the house's own price).
//
// Driving is here too, though nothing of it is bought: the race and the special orders are rows at the levels
// ./special.ts keeps (DRIVE_OPENS, the one place the two numbers are written), so a level reached deals their cards and
// the level's card lists them like anything else it opens.

import { personById, type NeighbourId } from '../data/people'
import { MACHINES, PRODUCERS, UPGRADES, fullHerd, type CropId, type MachineId, type ProducerId, type UpgradeId } from './data'
import { SHOP, type ShopKind } from './decor'
import { PARCELS, type ParcelId } from './layout'
import { CONTENT_CROPS, CONTENT_DECOR, CONTENT_GOODS } from '../content/lists'
import type { ContentCropId, ContentDecorId, ContentGoodId } from '../content/rows'
import { CAR_PAINTS, type PaintId } from './carPaints'
import { DRIVE_OPENS } from './special'
import { WILDS } from './wildsNumbers'

/** A recipe of a machine, as `machine:recipe` (MACHINES in ./data): a recipe is a row there and its level a row here,
 *  nothing more (the unit test holds the two tables to each other: every recipe has its row, and every row a recipe). */
export type RecipeKey = `${MachineId}:${string}`

/** Everything a level opens: building a staked bed, a crop's seeds, an upgrade of the farm shop (the fields of beds
 *  among them), a recipe, a kind of the edit mode's shop (decoration, fruit trees and bushes), a machine of its
 *  Machines tab (one with a `price` in ./data, at its first recipe's level; the loom, never sold, at 1), a field, an
 *  animal past a herd full (`herd:cows:4`, the fourth cow: PRODUCERS' `herd.full` in ./data); a neighbour moving in
 *  (src/farm/people: the level their first chapter comes at — nothing to buy: met with its letter); and driving
 *  (`drive:track`: the car drives to the track for the race; `drive:special`: the orders board's special orders, which
 *  you deliver yourself, and the garage at the tractor's yard with them — nothing to buy either); and one more treasure
 *  chest on the farm's map at a time (`chests:2`: a step of the estate agent's ladder, LADDERS.chests in ./data); and
 *  the old gates (`gate:desert`: the worlds behind them, src/farm/wilds.ts — nothing to buy). */
export type UnlockId =
  | 'bed'
  | `crop:${CropId}`
  | `upgrade:${UpgradeId}`
  | `recipe:${RecipeKey}`
  | `decor:${ShopKind}`
  | `machine:${MachineId}`
  | `parcel:${ParcelId}`
  | `herd:${ProducerId}:${number}`
  | `person:${NeighbourId}`
  | `paint:${PaintId}`
  | `drive:${DriveId}`
  | `chests:${ChestCount}`
  | `gate:${GateId}`

/** The treasure chests the estate agent's ladder adds (LADDERS.chests in ./data, src/farm/chests.ts): the second, the
 *  third and the fourth on the farm's map at once, each step of the ladder open from its row's level. */
export type ChestCount = 2 | 3 | 4
export const CHEST_COUNTS: readonly ChestCount[] = [2, 3, 4]
const CHEST_NAMES: Record<ChestCount, string> = { 2: 'A second treasure chest', 3: 'A third treasure chest', 4: 'A fourth treasure chest' }

/** The old gates, each to a world of its own (src/wilds/worlds.ts), and each one's name on its card. */
export type GateId = 'desert' | 'nature' | 'village'
const GATE_NAMES: Record<GateId, string> = { desert: 'The desert gate', nature: 'The wild country gate', village: 'The village gate' }

/** What driving opens: the track (the race), and the special orders with the garage (DRIVE_OPENS in ./special.ts). */
export type DriveId = keyof typeof DRIVE_OPENS
export const DRIVE_IDS = Object.keys(DRIVE_OPENS) as DriveId[]
/** Each one's name on its card. */
const DRIVE_NAMES: Record<DriveId, string> = { track: 'The race', special: 'Special orders, garage' }

/** The content's rows of the table (src/content), each folder's by its kind. */
const CONTENT = Object.fromEntries([
  ...CONTENT_CROPS.map((c) => [`crop:${c.id}`, c.level]),
  ...CONTENT_GOODS.map((g) => [`recipe:${g.machine}:${g.id}`, g.level]),
  ...CONTENT_DECOR.map((d) => [`decor:${d.id}`, d.level]),
]) as Record<`crop:${ContentCropId}` | `decor:${ContentDecorId}` | `recipe:${MachineId}:${ContentGoodId}`, number>

/** The level each opens at (1: from the start). By theme, something every level from 2 to 13, and held to the pace a
 *  new farm is held to: the pace simulation plays with these locks on (src/sim/pace.test.ts, `npm run sim`; a number
 *  moved is checked there). What a recipe needs opens no later than it (the test). */
const TABLE = {
  // a new farm: two crops for the seeds it can buy, the beds staked out, and the loom (the sheep come with fleeces; it
  // is every farm's, never sold: the first steps weave at it)
  bed: 1,
  'crop:lettuce': 1,
  'crop:carrot': 1,
  'machine:loom': 1,
  'recipe:loom:wool': 1,
  // flour, and the first upgrade
  'crop:wheat': 2,
  'machine:mill': 2,
  'recipe:mill:wheat': 2,
  'upgrade:hen': 2,
  // a fruit, a longer line, the first decoration
  'crop:strawberry': 3,
  'upgrade:queue': 3,
  'decor:path': 3,
  'decor:fence': 3,
  'decor:stones': 3,
  // sugar, sprinklers
  'crop:sugarcane': 4,
  'recipe:mill:sugarcane': 4,
  'upgrade:sprinkler': 4,
  'decor:flowers': 4,
  'decor:bush': 4,
  // the first long crop: an hour (update-v1/missions/01-loop-economy.md)
  'crop:sunflower': 4,
  // the oven and its first cakes, more beds
  'machine:oven': 5,
  'recipe:oven:carrot_cake': 5,
  'recipe:oven:lemon_cake': 5,
  'upgrade:east': 5,
  'upgrade:compost': 5,
  // more land, a second cow, a busier lane
  'crop:tomato': 6,
  'upgrade:cow': 6,
  'upgrade:pace': 6,
  'parcel:north': 6,
  'decor:planter': 6,
  'decor:hedge': 6,
  'recipe:oven:strawberry_cake': 7,
  'upgrade:sheep': 7,
  'decor:lantern': 7,
  'decor:bench': 7,
  'decor:blueberry-bush': 7,
  // the first night's crop: eight hours (decision 1, JOURNEY.md fix 1: a daily player's first bedtime is at level 8)
  'crop:cotton': 7,
  'crop:corn': 8,
  'parcel:east': 8,
  'parcel:west': 8,
  'decor:roses': 8,
  'decor:scarecrow-farmer': 8,
  'upgrade:west': 9,
  'decor:birdbath': 9,
  'decor:scarecrow-haymaker': 9,
  'decor:scarecrow-pumpkin': 9,
  'decor:raspberry-bush': 9,
  'crop:pumpkin': 10,
  'recipe:oven:pumpkin_pie': 10,
  'decor:tree': 10,
  'decor:pine': 10,
  'decor:scarecrow-sunflower': 10,
  'decor:apple-tree': 11,
  'decor:scarecrow-witch': 11,
  'decor:scarecrow-ribbons': 11,
  'decor:lamp': 11,
  'decor:orange-tree': 12,
  'parcel:northEast': 12,
  'parcel:northWest': 12,
  'decor:scarecrow-crows': 12,
  'decor:scarecrow-pinwheel': 12,
  'crop:potato': 12,
  'decor:cherry-tree': 13,
  'decor:well': 13,
  'decor:scarecrow-jingle': 13,
  'decor:paper-lantern': 13,
  'decor:festoon': 14,
  'decor:firepit': 15,
  // update v1's first wave (update-v1/missions/01-loop-economy.md c7): the fruit into the oven, the cotton onto the loom
  'recipe:oven:apple_pie': 14,
  'upgrade:north': 15,
  'recipe:oven:blueberry_muffins': 16,
  // the kitchen lane's stations (MACHINES in src/farm/data.ts), each with its first dish: the salad bar
  'machine:salads': 16,
  'recipe:salads:egg_salad': 16,
  'herd:cows:4': 17,
  'recipe:oven:cherry_tart': 18,
  'recipe:salads:garden_salad': 18,
  'machine:juicer': 19,
  'recipe:juicer:lemon': 19,
  'recipe:loom:quilt': 19,
  'herd:sheep:5': 20,
  // (the yeast shelf: its jar goes into the oven's bread, two levels on)
  'machine:starter': 20,
  'recipe:starter:yeast': 20,
  // the second wave (c8): the dairy and what it makes; and bread, which rises with the yeast shelf's jar
  'machine:dairy': 21,
  // (the kitchen lane's crop, for the pickling bench that opens at 24)
  'crop:cucumber': 21,
  'recipe:dairy:butter': 21,
  'recipe:oven:bread': 22,
  // (the vinegar cask: the juicer's bottle turned into vinegar, for the pickling bench at 24)
  'machine:cask': 22,
  'recipe:cask:vinegar': 22,
  'recipe:dairy:cheese': 23,
  'decor:beehive': 24,
  // (the pickling bench: the cucumbers and the cask's vinegar into a jar; its tomato pickle three levels on)
  'machine:pickler': 24,
  'recipe:pickler:pickles': 24,
  'recipe:pickler:tomato_pickle': 27,
  // (the sandwich bar: the oven's bread and the salad bar's egg salad)
  'machine:sandwiches': 28,
  'recipe:sandwiches:egg_sandwich': 28,
  // (the soup pot and the pizza oven: their dishes are the content's, just below)
  'machine:soups': 36,
  'machine:pizzas': 44,
  // (the nut roaster, and a level on the snack maker with the mill's corn flour it puffs)
  'machine:roaster': 14,
  'machine:snacks': 15,
  'recipe:mill:corn': 15,
  // what has a folder of its own (src/content): each at its row's level
  ...CONTENT,
  // the seasons' pieces (mission 10 c8: levels 6–14), each sold in its season (the arch at 3: level 5 opens the oven,
  // and a level's cards are six at most, one row on a phone held sideways)
  'decor:flower-arch': 3,
  'decor:parasol': 10,
  'decor:hay-bales': 11,
  'decor:snowman': 14,
  // (given by the season road, never sold: open from the start)
  'decor:banner': 1,
  // the car's paints at the dealer (mission 11 c10): one every six levels from 16 (red is the car's own: open from the start)
  'paint:red': 1,
  'paint:sky': 16,
  'paint:mint': 22,
  'paint:sunflower': 28,
  'paint:navy': 34,
  'paint:plum': 40,
  'machine:kettle': 25,
  'recipe:kettle:strawberry_jam': 25,
  'upgrade:meadow': 26,
  'recipe:kettle:cherry_jam': 27,
  'recipe:oven:honey_cake': 28,
  'recipe:kettle:blueberry_jam': 29,
  'herd:cows:5': 30,
  // past 30, a row every two levels to 45 (update-v1/JOURNEY.md fix 8; the neighbours' and the sets' rows come between)
  'recipe:dairy:ice_cream': 31,
  'recipe:kettle:marmalade': 33,
  'recipe:dairy:yogurt': 35,
  'upgrade:far': 37,
  'herd:sheep:6': 39,
  'recipe:loom:blanket': 41,
  'recipe:kettle:apple_butter': 43,
  'recipe:kettle:raspberry_jam': 45,
  // the neighbours, each at their first chapter's level (src/farm/people/chapters.ts; act 1, JOURNEY.md fix 6)
  'person:baker': 5,
  'person:teacher': 8,
  'person:knitter': 13,
  'person:beekeeper': 17,
  'person:child': 23,
  // driving, at the levels ./special.ts keeps: the race from the car, the special orders (and the garage) on the board.
  // Each is its level's seventh card: the most a level deals (Unlocked.test.ts holds the rows that fit a phone)
  'drive:track': DRIVE_OPENS.track,
  'drive:special': DRIVE_OPENS.special,
  // one more treasure chest on the farm's map at a time, a step of the estate agent's ladder each (levels with room
  // for a card)
  'chests:2': 14,
  'chests:3': 20,
  'chests:4': 26,
  // the old gates, all three at one level (./wildsNumbers.ts keeps it); the desert's first four pieces of decoration, given by
  // its challenges and never sold: open from the start, as the banner is
  'gate:nature': WILDS.opens,
  'gate:village': WILDS.opens,
  'gate:desert': WILDS.opens,
  'decor:clay-jar': 1,
  'decor:potted-palm': 1,
  'decor:tent-canopy': 1,
  'decor:camel-statue': 1,
} as const satisfies Record<UnlockId, number>
export const UNLOCKS: Readonly<Record<UnlockId, number>> = TABLE

export const UNLOCK_IDS = Object.keys(UNLOCKS) as UnlockId[]

/** The level a thing opens at (one not in the table: open from the start; the test keeps the table whole). */
export const unlockLevel = (id: UnlockId): number => (UNLOCKS as Record<string, number>)[id] ?? 1

/** At this level: the level it opens at while it is locked, null once it is open. */
export const lockedAt = (id: UnlockId, level: number): number | null => (unlockLevel(id) > level ? unlockLevel(id) : null)

/** What reaching a level opens, in the table's order (none past the last row). */
export const opensAt = (level: number): UnlockId[] => UNLOCK_IDS.filter((id) => UNLOCKS[id] === level)

/** What the levels from `from` (not counted) up to `to` opened, level by level, those that opened nothing left out:
 *  the "Unlocked!" reveals after a level's show (one for each). `at`: what a level opens (the farm's own answer, which
 *  is nothing while everything is open). */
export function openedBetween(from: number, to: number, at: (level: number) => UnlockId[] = opensAt): { level: number; opens: UnlockId[] }[] {
  const out: { level: number; opens: UnlockId[] }[] = []
  for (let level = from + 1; level <= to; level++) {
    const opens = at(level)
    if (opens.length) out.push({ level, opens })
  }
  return out
}

/** The animal past a herd full in the table: the n-th of a producer's herd (`herd:cows:4`). */
export const herdUnlock = (producer: ProducerId, n: number) => `herd:${producer}:${n}` as UnlockId
/** The animals past each herd full the table opens, one a row: the n-th's key, while n is past its herd full and no more
 *  than its most (unlocks.test.ts holds each such animal to a row). */
export const herdSteps = (producer: ProducerId): number[] => {
  const h = PRODUCERS[producer].herd
  if (!h) return []
  return Array.from({ length: h.max - fullHerd(producer) }, (_, k) => fullHerd(producer) + k + 1)
}

/** A machine's recipe in the table. */
export const recipeUnlock = (machine: MachineId, recipe: string) => `recipe:${machine}:${recipe}` as UnlockId

/** The level a machine opens at: its first recipe's (while all of them are locked, it offers nothing); one bought in the
 *  edit mode's shop is sold from then (its `machine:` row, the same level: the unit test holds them to each other). */
export const machineOpensAt = (machine: MachineId) => Math.min(...MACHINES[machine].recipes.map((r) => unlockLevel(recipeUnlock(machine, r.id))))

/** A good's id as a name: "wheat" → "Wheat", "lemon_cake" → "Lemon cake" (shorter than a sale's words for it, "sheaf
 *  of wheat", "bag of flour"). */
const named = (good: string) => {
  const name = OWN_NAMES.get(good) ?? good.replace(/_/g, ' ')
  return name[0].toUpperCase() + name.slice(1)
}
/** What has a folder of its own (src/content) goes by its row's name everywhere: "sweet pepper", never "pepper". */
const OWN_NAMES = new Map<string, string>([...CONTENT_CROPS, ...CONTENT_GOODS].map((r) => [r.id, r.name]))

/** A thing's name, for the "Unlocked!" card, a lock's words and screen readers: "Wheat", "Flour" (the mill's wheat
 *  recipe: what it makes), "Another cow", "Stone path", "North meadow", "A new bed", "The race". */
export function unlockName(id: UnlockId): string {
  const [kind, rest = '', more = ''] = id.split(':')
  if (kind === 'bed') return 'A new bed'
  if (kind === 'crop') return named(rest)
  if (kind === 'upgrade') return UPGRADES.find((u) => u.id === rest)!.name
  if (kind === 'recipe') return named(MACHINES[rest as MachineId].recipes.find((r) => r.id === more)!.makes)
  if (kind === 'decor') return SHOP[rest as ShopKind].name
  if (kind === 'machine') return MACHINES[rest as MachineId].name
  if (kind === 'herd') return UPGRADES.find((u) => u.herd === rest)!.name
  if (kind === 'person') return personById(rest as NeighbourId).name
  if (kind === 'paint') return `${CAR_PAINTS[rest as PaintId].name} paint for your car`
  if (kind === 'drive') return DRIVE_NAMES[rest as DriveId]
  if (kind === 'chests') return CHEST_NAMES[Number(rest) as ChestCount]
  if (kind === 'gate') return GATE_NAMES[rest as GateId]
  return PARCELS[rest as ParcelId].name
}
