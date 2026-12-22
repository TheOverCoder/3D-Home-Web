import { Color } from 'three'
import { decorModel } from '../farm/decorModels'
import { Shape, blob, rgb } from '../lib/sculpt'
import { bigTreeModel, type TreeKind } from '../models/trees'
import { bankRock, reedModel, wildflower } from '../models/stroll'
import type { Structure } from '../models/structures'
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
const box = (hx: number, h: number, hz: number, colour: number) => (): Structure => ({
  body: {
    shape: blob(1, 2)
      .place([0, h * 0.4, 0], [0, 0, 0], [hx, h * 0.6, hz])
      .fill(rgb(colour), 0) as Shape,
  },
})
const colours = (list: number[]) => list.map((c) => new Color(c))

export const KIND_MODELS: Record<KindId, KindModel> = {
  dune: { model: box(4.8, 1.7, 2, 0xdfbb84), most: 40 },
  'dune-small': { model: box(2.2, 0.8, 1.1, 0xdfbb84), most: 32 },
  acacia: { model: box(2, 4.6, 2, 0x7c8a4a), most: 32 },
  palm: { model: box(1, 5.6, 1, 0x5f8a45), most: 36 },
  tuft: { model: box(0.25, 0.4, 0.25, 0xb9a15c), most: 96 },
  jar: { model: box(0.25, 0.6, 0.25, 0xb86b43), most: 20 },
  tent: { model: box(2.2, 2.2, 1.3, 0x5a4636), most: 12 },
  'house-flat': { model: box(2.3, 3, 1.6, 0xc99a68), most: 9 },
  'house-dome': { model: box(2, 3, 2, 0xc99a68), most: 9 },
  'house-two': { model: box(3.3, 4.4, 1.8, 0xc99a68), most: 6 },
  camel: { model: box(0.4, 2, 1, 0xc49a62), most: 14 },
  well: { model: () => decorModel('well'), most: 5 },
  fire: { model: () => decorModel('firepit'), most: 5 },
  rock: { model: box(0.6, 0.9, 0.6, 0x9c958a), most: 66 },
  'rock-flat': { model: () => bankRock(1), most: 88 },
  oak: { model: tree('oak', 6.6, 131), most: 48 },
  birch: { model: tree('birch', 6.2, 137), most: 66 },
  pine: { model: tree('pine', 7.4, 139), most: 126 },
  poplar: { model: tree('poplar', 8.6, 149), most: 26 },
  bush: { model: () => decorModel('bush'), most: 58 },
  flowers: { model: wildflower, most: 460, tint: { part: 'petals', colours: colours([0xffffff, 0xe6482e, 0xf5c430, 0x4f74dc, 0xee7fb0]) } },
  reeds: { model: reedModel, most: 100 },
  fern: { model: box(0.35, 0.4, 0.35, 0x4f7a3a), most: 300 },
  mushrooms: { model: box(0.2, 0.2, 0.2, 0xb0703f), most: 120 },
  log: { model: box(0.95, 0.4, 0.26, 0x6b523c), most: 32 },
  olive: { model: box(1.4, 3.4, 1.4, 0x8a9a6a), most: 114 },
  cypress: { model: box(0.6, 5.4, 0.6, 0x3f5f38), most: 54 },
  lavender: { model: box(0.3, 0.45, 0.3, 0x8d78c2), most: 600 },
  pool: { model: box(3.2, 0.03, 3.2, 0x5d9bb0), most: 7 },
}
