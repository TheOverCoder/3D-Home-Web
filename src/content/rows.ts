// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import { row as bloomingGramophoneRow } from './blooming-gramophone/row'
import { row as cheesePizzaRow } from './cheese_pizza/row'
import { row as cheesecakeRow } from './cheesecake/row'
import { row as clayRoosterRow } from './clay-rooster/row'
import { row as farmPaintingRow } from './farm-painting/row'
import { row as feastTableRow } from './feast-table/row'
import { row as gardenSwingRow } from './garden-swing/row'
import { row as harvestPizzaRow } from './harvest_pizza/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as melonRow } from './melon/row'
import { row as mushroomPizzaRow } from './mushroom_pizza/row'
import { row as mushroomSoupRow } from './mushroom_soup/row'
import { row as pumpkinSoupRow } from './pumpkin_soup/row'
import { row as tomatoSoupRow } from './tomato_soup/row'
import { row as torchRow } from './torch/row'

/** The goods with a recipe. */
export const GOOD_ROWS = {
  cheese_pizza: cheesePizzaRow,
  cheesecake: cheesecakeRow,
  harvest_pizza: harvestPizzaRow,
  mushroom_pizza: mushroomPizzaRow,
  mushroom_soup: mushroomSoupRow,
  pumpkin_soup: pumpkinSoupRow,
  tomato_soup: tomatoSoupRow,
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
  'garden-swing': gardenSwingRow,
  'herb-spiral': herbSpiralRow,
  torch: torchRow,
}

export type ContentGoodId = keyof typeof GOOD_ROWS
export type ContentCropId = keyof typeof CROP_ROWS
export type ContentDecorId = keyof typeof DECOR_ROWS
