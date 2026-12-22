import { Color } from 'three'
import { decorModel } from '../farm/decorModels'
import { acacia, datePalm, dune, jar, mudHouse, nomadTent, tuft } from '../models/desert'
import { stillCamel } from '../models/camel'
import { bigTreeModel, type TreeKind } from '../models/trees'
import { bankRock, reedModel, wildflower } from '../models/stroll'
import type { Structure } from '../models/structures'
import { cypress, lavender, olive } from '../models/villageHouse'
import { boulder, fallenLog, fern, pool, wildMushrooms } from '../models/wildwood'
import type { KindId } from './worlds'

// Each kind's model (src/models), and how many of it there may ever be round a player: its crowd is made for that many.

export interface KindModel {
  /** its parts, drawn together at the kind's place */
  model: () => Structure
  /** the most of it within the haze's reach (over ten thousand places, and a third more: kinds.test.ts) */
  most: number
  /** the parts that take a colour of these by the thing's `hue`; none: the model's own */
  tint?: { part: string; colours: readonly Color[] }
}

const tree = (kind: TreeKind, height: number, seed: number) => () => bigTreeModel({ height, seed, index: 0, corner: false }, kind)
const colours = (list: number[]) => list.map((c) => new Color(c))

export const KIND_MODELS: Record<KindId, KindModel> = {
  dune: { model: () => dune('large'), most: 40 },
  'dune-small': { model: () => dune('small'), most: 32 },
  acacia: { model: acacia, most: 32 },
  palm: { model: datePalm, most: 36 },
  tuft: { model: tuft, most: 96 },
  jar: { model: jar, most: 20 },
  tent: { model: nomadTent, most: 12 },
  'house-flat': { model: () => mudHouse('flat'), most: 9 },
  'house-dome': { model: () => mudHouse('dome'), most: 9 },
  'house-two': { model: () => mudHouse('two'), most: 6 },
  camel: { model: stillCamel, most: 14 },
  well: { model: () => decorModel('well'), most: 5 },
  fire: { model: () => decorModel('firepit'), most: 5 },
  rock: { model: boulder, most: 66 },
  'rock-flat': { model: () => bankRock(1), most: 88 },
  oak: { model: tree('oak', 6.6, 131), most: 48 },
  birch: { model: tree('birch', 6.2, 137), most: 66 },
  pine: { model: tree('pine', 7.4, 139), most: 126 },
  poplar: { model: tree('poplar', 8.6, 149), most: 26 },
  bush: { model: () => decorModel('bush'), most: 58 },
  flowers: { model: wildflower, most: 460, tint: { part: 'petals', colours: colours([0xffffff, 0xe6482e, 0xf5c430, 0x4f74dc, 0xee7fb0]) } },
  reeds: { model: reedModel, most: 100 },
  fern: { model: fern, most: 300 },
  mushrooms: { model: wildMushrooms, most: 120 },
  log: { model: fallenLog, most: 32 },
  olive: { model: olive, most: 114 },
  cypress: { model: cypress, most: 54 },
  lavender: { model: lavender, most: 600 },
  pool: { model: pool, most: 7 },
}
