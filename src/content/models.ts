// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as cheesePizzaModel from './cheese_pizza/model'
import * as cheesecakeModel from './cheesecake/model'
import * as clayRoosterModel from './clay-rooster/model'
import * as farmPaintingModel from './farm-painting/model'
import * as feastTableModel from './feast-table/model'
import * as gardenSwingModel from './garden-swing/model'
import * as harvestPizzaModel from './harvest_pizza/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as melonModel from './melon/model'
import * as mushroomPizzaModel from './mushroom_pizza/model'
import * as mushroomSoupModel from './mushroom_soup/model'
import * as pumpkinSoupModel from './pumpkin_soup/model'
import * as tomatoSoupModel from './tomato_soup/model'
import * as torchModel from './torch/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  cheese_pizza: cheesePizzaModel,
  cheesecake: cheesecakeModel,
  harvest_pizza: harvestPizzaModel,
  mushroom_pizza: mushroomPizzaModel,
  mushroom_soup: mushroomSoupModel,
  pumpkin_soup: pumpkinSoupModel,
  tomato_soup: tomatoSoupModel,
}

/** The crops’: the good each harvest is, its plant’s own parts and how it grows. */
export const CROP_MODELS = {
  melon: melonModel,
}

/** The decoration’s. */
export const DECOR_MODELS = {
  'blooming-gramophone': bloomingGramophoneModel,
  'clay-rooster': clayRoosterModel,
  'farm-painting': farmPaintingModel,
  'feast-table': feastTableModel,
  'garden-swing': gardenSwingModel,
  'herb-spiral': herbSpiralModel,
  torch: torchModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...melonModel.parts,
}
