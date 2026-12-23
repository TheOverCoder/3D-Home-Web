// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as cheesecakeModel from './cheesecake/model'
import * as clayRoosterModel from './clay-rooster/model'
import * as farmPaintingModel from './farm-painting/model'
import * as feastTableModel from './feast-table/model'
import * as gardenSwingModel from './garden-swing/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as lavenderModel from './lavender/model'
import * as melonModel from './melon/model'
import * as pepperModel from './pepper/model'
import * as pepperRelishModel from './pepper_relish/model'
import * as torchModel from './torch/model'
import * as windChimeModel from './wind-chime/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  cheesecake: cheesecakeModel,
  pepper_relish: pepperRelishModel,
}

/** The crops’: the good each harvest is, its plant’s own parts and how it grows. */
export const CROP_MODELS = {
  lavender: lavenderModel,
  melon: melonModel,
  pepper: pepperModel,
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
  'wind-chime': windChimeModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...lavenderModel.parts,
  ...melonModel.parts,
  ...pepperModel.parts,
}
