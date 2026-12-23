// The farm's counts as data (update-v1/missions/02-meta-collections.md F2): what a goal's ladder, an album's tile or any
// other row counts — goods got by the farm's work, one of its stats, what a machine made, a herd, pieces of decoration
// or furniture, a skin, a garment, the level, what was driven — written as a row's field and read by one function,
// `countOf`. A new ladder or tile is a row, never a closure. Pure: it reads the farm, never changes it.

import type { PieceType } from '../home/catalogue'
import { CROPS, MACHINES, MACHINE_IDS, PLANT_PRODUCERS, PRODUCE, PRODUCERS, type MachineId, type ProduceId, type ProducerId, type ToolKind } from './data'
import type { ShopKind } from './decor'
import { garmentById } from './outfit'
import type { SkinStyle } from './skins'
import type { FarmData } from './state'
import { recipeUnlock, unlockLevel } from './unlocks'
import { wildCount, type WildCount } from './wilds'
import { levelOf } from './xp'

/** Goods counted together by name: what the beds grow, the fruit of the trees and bushes, the building materials, what
 *  the late game's recipes make (LATE_LEVEL). */
export type GoodsGroup = 'crops' | 'fruit' | 'materials' | 'late'

/** The late game's goods are those whose recipe opens at this level or later. */
export const LATE_LEVEL = 40

/** Something the farm can count. */
export type Count =
  /** goods the farm has got by its work (harvested, collected, made, found as a surprise), these together */
  | { got: readonly ProduceId[] | GoodsGroup }
  /** one of the farm's counts of what the player has done (sold, earned, orders sent…) */
  | { stat: keyof FarmData['stats'] }
  /** everything a machine has made */
  | { made: MachineId }
  /** the animals of a herd (a fruit kind: its plants standing) */
  | { herd: ProducerId }
  /** pieces of a kind of the farm's decoration, standing and in its store; with a look, those standing in it */
  | { decor: ShopKind; look?: string }
  /** pieces of a kind of the house's furniture, standing and put away */
  | { piece: PieceType }
  /** a skin of an animal's tool: 1 once the farm owns it */
  | { skin: readonly [ToolKind, SkinStyle] }
  /** a garment: 1 once it is in the wardrobe */
  | { garment: string }
  /** the farm's level */
  | { level: true }
  /** what the player has driven (src/farm/state/special.ts): special orders delivered, races finished, or a medal of
   *  the race (1 once it is won: a higher one brings the lower ones with it) */
  | { drove: Drove }
  /** what the player has done behind the old gates (src/farm/wilds.ts): glades planted, goods picked, villagers helped,
   *  a challenge finished whole, or a landmark seen (1 once it is) */
  | { wilds: WildCount }

/** What driving counts: special orders delivered, races finished, each medal of the race. */
export type Drove = 'orders' | 'races' | 'bronze' | 'silver' | 'gold'
/** The medals as counted, the least first (the race's medal 1, 2, 3: src/farm/special.ts). */
const MEDALS: readonly Drove[] = ['bronze', 'silver', 'gold']

/** The goods of each group. */
export const GOODS: Record<GoodsGroup, readonly ProduceId[]> = {
  crops: CROPS.map((c) => c.id),
  fruit: PLANT_PRODUCERS.map((id) => PRODUCERS[id].good),
  materials: PRODUCE.filter((p) => p.material).map((p) => p.id),
  late: [...new Set(MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.filter((r) => unlockLevel(recipeUnlock(id, r.id)) >= LATE_LEVEL).map((r) => r.makes)))],
}

/** What a machine makes: each good once, whatever recipe makes it. */
export const madeBy = (id: MachineId): ProduceId[] => [...new Set(MACHINES[id].recipes.map((r) => r.makes))]

const sum = (f: FarmData, ids: readonly ProduceId[]) => ids.reduce((n, id) => n + (f.got[id] ?? 0), 0)

/** How many of something the farm has now. */
export function countOf(f: FarmData, c: Count): number {
  if ('got' in c) return sum(f, typeof c.got === 'string' ? GOODS[c.got] : c.got)
  if ('stat' in c) return f.stats[c.stat]
  if ('made' in c) return sum(f, madeBy(c.made))
  if ('herd' in c) return f.producers[c.herd].animals
  if ('decor' in c) {
    const standing = f.layout.decor.filter((d) => d.kind === c.decor && (c.look === undefined || ('look' in d && d.look === c.look))).length
    return c.look === undefined ? standing + f.layout.stored[c.decor] : standing
  }
  if ('piece' in c) return f.home.pieces.filter((p) => p.type === c.piece).length + f.home.stored.filter((t) => t === c.piece).length
  if ('skin' in c) return f.skins[c.skin[0]].owned.includes(c.skin[1]) ? 1 : 0
  if ('garment' in c) return (garmentById(c.garment)?.level ?? Infinity) <= levelOf(f.xp.points) ? 1 : 0
  if ('drove' in c) return c.drove === 'orders' ? f.special.sent : c.drove === 'races' ? f.race.runs : f.race.medal > MEDALS.indexOf(c.drove) ? 1 : 0
  if ('wilds' in c) return wildCount(f.wilds, c.wilds)
  return levelOf(f.xp.points)
}
