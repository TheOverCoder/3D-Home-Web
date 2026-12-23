// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as appleJuiceModel from './apple_juice/model'
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as cheesecakeModel from './cheesecake/model'
import * as clayRoosterModel from './clay-rooster/model'
import * as clubSandwichModel from './club_sandwich/model'
import * as cornBreadModel from './corn_bread/model'
import * as farmPaintingModel from './farm-painting/model'
import * as feastTableModel from './feast-table/model'
import * as fountainModel from './fountain/model'
import * as fruitSaladModel from './fruit_salad/model'
import * as gardenSwingModel from './garden-swing/model'
import * as gazeboModel from './gazebo/model'
import * as hammockModel from './hammock/model'
import * as hayWagonModel from './hay-wagon/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as melonModel from './melon/model'
import * as scarfModel from './scarf/model'
import * as topiaryModel from './topiary/model'
import * as orangeJuiceModel from './orange_juice/model'
import * as sundialModel from './sundial/model'
import * as torchModel from './torch/model'
import * as weatherVaneModel from './weather-vane/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  apple_juice: appleJuiceModel,
  cheesecake: cheesecakeModel,
  club_sandwich: clubSandwichModel,
  corn_bread: cornBreadModel,
  scarf: scarfModel,
  fruit_salad: fruitSaladModel,
  orange_juice: orangeJuiceModel,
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
  fountain: fountainModel,
  'garden-swing': gardenSwingModel,
  gazebo: gazeboModel,
  hammock: hammockModel,
  'hay-wagon': hayWagonModel,
  'herb-spiral': herbSpiralModel,
  topiary: topiaryModel,
  sundial: sundialModel,
  torch: torchModel,
  'weather-vane': weatherVaneModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...melonModel.parts,
}
