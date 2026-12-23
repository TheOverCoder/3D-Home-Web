// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as cheesecakeModel from './cheesecake/model'
import * as melonModel from './melon/model'
import * as torchModel from './torch/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  cheesecake: cheesecakeModel,
}

/** The crops’: the good each harvest is, its plant’s own parts and how it grows. */
export const CROP_MODELS = {
  melon: melonModel,
}

/** The decoration’s. */
export const DECOR_MODELS = {
  torch: torchModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...melonModel.parts,
}
