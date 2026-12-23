// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import { row as bloomingGramophoneRow } from './blooming-gramophone/row'
import { row as cheesecakeRow } from './cheesecake/row'
import { row as clayRoosterRow } from './clay-rooster/row'
import { row as farmPaintingRow } from './farm-painting/row'
import { row as feastTableRow } from './feast-table/row'
import { row as gardenSwingRow } from './garden-swing/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as lavenderRow } from './lavender/row'
import { row as melonRow } from './melon/row'
import { row as pepperRow } from './pepper/row'
import { row as pepperRelishRow } from './pepper_relish/row'
import { row as torchRow } from './torch/row'
import { row as windChimeRow } from './wind-chime/row'

/** The goods with a recipe. */
export const GOOD_ROWS = {
  cheesecake: cheesecakeRow,
  pepper_relish: pepperRelishRow,
}

/** The crops. */
export const CROP_ROWS = {
  lavender: lavenderRow,
  melon: melonRow,
  pepper: pepperRow,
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
  'wind-chime': windChimeRow,
}

export type ContentGoodId = keyof typeof GOOD_ROWS
export type ContentCropId = keyof typeof CROP_ROWS
export type ContentDecorId = keyof typeof DECOR_ROWS
