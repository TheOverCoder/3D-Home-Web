// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import { row as appleJuiceRow } from './apple_juice/row'
import { row as bloomingGramophoneRow } from './blooming-gramophone/row'
import { row as cheesecakeRow } from './cheesecake/row'
import { row as clayRoosterRow } from './clay-rooster/row'
import { row as clubSandwichRow } from './club_sandwich/row'
import { row as cornBreadRow } from './corn_bread/row'
import { row as farmPaintingRow } from './farm-painting/row'
import { row as feastTableRow } from './feast-table/row'
import { row as fountainRow } from './fountain/row'
import { row as fruitSaladRow } from './fruit_salad/row'
import { row as gardenSwingRow } from './garden-swing/row'
import { row as gazeboRow } from './gazebo/row'
import { row as hammockRow } from './hammock/row'
import { row as hayWagonRow } from './hay-wagon/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as melonRow } from './melon/row'
import { row as orangeJuiceRow } from './orange_juice/row'
import { row as scarfRow } from './scarf/row'
import { row as sundialRow } from './sundial/row'
import { row as topiaryRow } from './topiary/row'
import { row as goldenHenRow } from './golden-hen/row'
import { row as harvestCakeRow } from './harvest_cake/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as melonRow } from './melon/row'
import { row as rosePergolaRow } from './rose-pergola/row'
import { row as tapestryRow } from './tapestry/row'
import { row as torchRow } from './torch/row'
import { row as weatherVaneRow } from './weather-vane/row'

/** The goods with a recipe. */
export const GOOD_ROWS = {
  apple_juice: appleJuiceRow,
  cheesecake: cheesecakeRow,
  club_sandwich: clubSandwichRow,
  corn_bread: cornBreadRow,
  fruit_salad: fruitSaladRow,
  orange_juice: orangeJuiceRow,
  scarf: scarfRow,
  harvest_cake: harvestCakeRow,
  tapestry: tapestryRow,
}

/** The crops. */
export const CROP_ROWS = {
  melon: melonRow,
}

/** The decoration. */
export const DECOR_ROWS = {
  'blooming-gramophone': bloomingGramophoneRow,
  'clay-rooster': clayRoosterRow,
  'farm-painting': farmPaintingRow,
  'feast-table': feastTableRow,
  fountain: fountainRow,
  'garden-swing': gardenSwingRow,
  gazebo: gazeboRow,
  hammock: hammockRow,
  'hay-wagon': hayWagonRow,
  'herb-spiral': herbSpiralRow,
  sundial: sundialRow,
  topiary: topiaryRow,
  'golden-hen': goldenHenRow,
  'herb-spiral': herbSpiralRow,
  'rose-pergola': rosePergolaRow,
  torch: torchRow,
  'weather-vane': weatherVaneRow,
}

export type ContentGoodId = keyof typeof GOOD_ROWS
export type ContentCropId = keyof typeof CROP_ROWS
export type ContentDecorId = keyof typeof DECOR_ROWS
