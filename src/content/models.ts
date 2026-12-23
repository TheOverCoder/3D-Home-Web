// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as appleJuiceModel from './apple_juice/model'
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as cheesecakeModel from './cheesecake/model'
import * as clayRoosterModel from './clay-rooster/model'
import * as farmPaintingModel from './farm-painting/model'
import * as feastTableModel from './feast-table/model'
import * as gardenSwingModel from './garden-swing/model'
import * as gazeboModel from './gazebo/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as melonModel from './melon/model'
import * as topiaryModel from './topiary/model'
import * as torchModel from './torch/model'
import * as weatherVaneModel from './weather-vane/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  apple_juice: appleJuiceModel,
  cheesecake: cheesecakeModel,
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
  gazebo: gazeboModel,
  'herb-spiral': herbSpiralModel,
  topiary: topiaryModel,
  torch: torchModel,
  'weather-vane': weatherVaneModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...melonModel.parts,
}
