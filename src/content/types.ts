// What a new thing of the farm is written as (src/content/README.md): a folder of its own, its `row.ts` one of the rows
// here. Types only: a row is plain data the rules, the simulation and the page's first chunk read, so neither this file
// nor a row imports anything that runs.

import type { CropId, MachineId, ProduceId, Recipe } from '../farm/data'
import type { DecorKind, SetId } from '../farm/decor'
import type { LightDef } from '../farm/lampLight'
import type { DecorFoot } from '../farm/layout'
import type { SeasonId } from '../farm/season'
import type { CropPartDef } from '../models/crops'
import type { Grower } from '../models/plants'
import type { Structure } from '../models/structures'

/** What every row says. */
interface Row {
  /** the level it opens at (src/farm/unlocks.ts) */
  level: number
  /** the most triangles its model may draw: the number the test prints (src/content/content.test.ts) */
  weight: number
}

/** How the oven's cake looks in its mouth and on its shelf: the icing's colour, the dots' on it, a pie or a round cake. */
export interface CakeLook {
  top: string
  dots: string
  pie?: boolean
}

interface GoodBase extends Row {
  kind: 'good'
  /** "a cheesecake", "two cheesecakes": the words of a sale, in lower case */
  name: string
  plural: string
  /** the making formula's price and the most a buyer asks for (the test prints both) */
  price: number
  maxAsk: number
  /** what goes in, and the seconds it takes */
  needs: Recipe['needs']
  seconds: number
  /** the colour of its sparkles, `#rrggbb`: its picture's main colour */
  colour: string
  /** the good it is listed after (none: at the list's end) */
  after?: ProduceId
}
/** A good and the recipe that makes it on a machine that is there (one of the oven's says how its cake looks). */
export type GoodRow = GoodBase & ({ machine: 'oven'; cake: CakeLook } | { machine: Exclude<MachineId, 'oven'>; cake?: undefined })

/** A crop of the beds, and the good its harvest is. */
export interface CropRow extends Row {
  kind: 'crop'
  /** "a melon", "two melons": the words of a sale, in lower case */
  name: string
  plural: string
  seedCost: number
  growSeconds: number
  /** how many a harvest gives, and the price of one (what a bed nets keeps the crop's law: the test says how far off) */
  yield: number
  price: number
  /** the share of its growing one watering lasts (none: src/farm/data.ts, WATER_SHARE; 1 for a crop of an hour or more) */
  water?: number
  /** the season it is in */
  season: SeasonId
  /** how its plants stand in a bed: so many along it and across it, so many metres apart */
  bed: { cols: number; rows: number; dx: number; dz: number }
  /** the colour of its sparkles, `#rrggbb` */
  colour: string
  /** the crop it is listed after (none: at the list's end) */
  after?: CropId
}

/** What you bump into, in its own frame round its middle: a box's half sizes, or a post's half height and radius. */
export type Body = { box: [number, number, number] } | { post: [number, number] }

/** A piece of the farm's decoration, sold in the edit mode's shop. */
export interface DecorationRow extends Row {
  kind: 'decoration'
  /** its name on its card, in sentence case */
  name: string
  /** the set the shop shows it in (`lights`: it must give light) */
  set: Exclude<SetId, 'orchard'>
  /** the first one's price; each next one costs more */
  price: number
  /** the part of its model a paint covers (none: it is not painted) */
  paint?: string
  /** sold only in this season */
  season?: SeasonId
  /** never sold: it is given (a villager's last wish, src/farm/village); its level is then 1, and it deals no card */
  given?: true
  /** its ground: half its size across (x) and along (z), and how it lies (src/farm/layout.ts) */
  feet: DecorFoot
  /** what is solid of it (none: you walk through it, or over it) */
  body?: Body
  /** the light it gives at night, from its model's part `glass` (src/farm/lampLight.ts) */
  light?: LightDef
  /** it counts as a tree for the farm's charm */
  tree?: true
  /** the kind it is listed after (none: at the list's end) */
  after?: DecorKind
}

export type ContentRow = GoodRow | CropRow | DecorationRow

/** Where a model's picture is taken from (src/models/itemArt.ts): degrees round from the front (negative: from the left;
 *  none: −30) and up (none: 24). */
export interface PictureView {
  az?: number
  el?: number
}
/** What a folder's `model.ts` gives. */
export interface ContentModel {
  make: () => Structure
  view?: PictureView
}
/** And a crop's: its plant's own parts, and how it grows from them. */
export interface CropModel extends ContentModel {
  parts: Record<string, CropPartDef>
  grow: Grower
}
