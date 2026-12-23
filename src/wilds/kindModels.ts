import { Color, type BufferGeometry } from 'three'
import { decorModel } from '../farm/decorModels'
import { acacia, datePalm, dune, jar, mudHouse, nomadTent, tuft } from '../models/desert'
import { stillCamel } from '../models/camel'
import { bigTreeModel, type TreeKind } from '../models/trees'
import { bankRock, reedModel, wildflower } from '../models/stroll'
import type { Structure } from '../models/structures'
import { cypress, lavender, olive } from '../models/villageHouse'
import { beeTree, hollowOak, millWater, oldMill, stoneRing } from '../models/wildSights'
import { boulder, fallenLog, fern, pool, poolWater, wildMushrooms } from '../models/wildwood'
import type { KindId } from './worlds'

// Each kind's model (src/models), and how many of it there may ever be round a player: its crowd is made for that many.

export interface KindModel {
  /** its parts, drawn together at the kind's place */
  model: () => Structure
  /** the most of it within the haze's reach (over ten thousand places, and a third more: kinds.test.ts) */
  most: number
  /** the parts that take a colour of these by the thing's `hue`; none: the model's own */
  tint?: { part: string; colours: readonly Color[] }
  /** the water in it, drawn with the park's water material */
  water?: () => BufferGeometry
}

const tree = (kind: TreeKind, height: number, seed: number) => () => bigTreeModel({ height, seed, index: 0, corner: false }, kind)
const colours = (list: number[]) => list.map((c) => new Color(c))

export const KIND_MODELS: Record<KindId, KindModel> = {
  dune: { model: () => dune('large'), most: 50 },
  'dune-small': { model: () => dune('small'), most: 39 },
  acacia: { model: acacia, most: 62 },
  palm: { model: datePalm, most: 38 },
  tuft: { model: tuft, most: 56 },
  jar: { model: jar, most: 11 },
  tent: { model: nomadTent, most: 16 },
  'house-flat': { model: () => mudHouse('flat'), most: 9 },
  'house-dome': { model: () => mudHouse('dome'), most: 10 },
  'house-two': { model: () => mudHouse('two'), most: 7 },
  camel: { model: stillCamel, most: 14 },
  well: { model: () => decorModel('well'), most: 7 },
  fire: { model: () => decorModel('firepit'), most: 6 },
  rock: { model: boulder, most: 84 },
  'rock-flat': { model: () => bankRock(1), most: 50 },
  oak: { model: tree('oak', 6.6, 131), most: 99 },
  birch: { model: tree('birch', 6.2, 137), most: 103 },
  pine: { model: tree('pine', 7.4, 139), most: 248 },
  poplar: { model: tree('poplar', 8.6, 149), most: 32 },
  bush: { model: () => decorModel('bush'), most: 50 },
  flowers: { model: wildflower, most: 196, tint: { part: 'petals', colours: colours([0xffffff, 0xe6482e, 0xf5c430, 0x4f74dc, 0xee7fb0]) } },
  reeds: { model: reedModel, most: 48 },
  fern: { model: fern, most: 115 },
  mushrooms: { model: wildMushrooms, most: 43 },
  log: { model: fallenLog, most: 27 },
  olive: { model: olive, most: 235 },
  cypress: { model: cypress, most: 83 },
  lavender: { model: lavender, most: 318 },
  pool: { model: pool, most: 7, water: poolWater },
  'hollow-oak': { model: hollowOak, most: 3 },
  'old-mill': { model: oldMill, most: 3, water: millWater },
  'stone-ring': { model: stoneRing, most: 3 },
  'bee-tree': { model: beeTree, most: 3 },
}
