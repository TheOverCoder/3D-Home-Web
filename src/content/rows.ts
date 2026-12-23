// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import { row as appleJuiceRow } from './apple_juice/row'
import { row as bloomingGramophoneRow } from './blooming-gramophone/row'
import { row as brassLanternRow } from './brass-lantern/row'
import { row as cheesePizzaRow } from './cheese_pizza/row'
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
import { row as goldenHenRow } from './golden-hen/row'
import { row as hammockRow } from './hammock/row'
import { row as harvestCakeRow } from './harvest_cake/row'
import { row as hayWagonRow } from './hay-wagon/row'
import { row as harvestPizzaRow } from './harvest_pizza/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as lavenderRow } from './lavender/row'
import { row as melonRow } from './melon/row'
import { row as orangeJuiceRow } from './orange_juice/row'
import { row as pepperRow } from './pepper/row'
import { row as pepperRelishRow } from './pepper_relish/row'
import { row as rosePergolaRow } from './rose-pergola/row'
import { row as scarfRow } from './scarf/row'
import { row as sundialRow } from './sundial/row'
import { row as tapestryRow } from './tapestry/row'
import { row as topiaryRow } from './topiary/row'
import { row as mushroomPizzaRow } from './mushroom_pizza/row'
import { row as mushroomSoupRow } from './mushroom_soup/row'
import { row as pumpkinSoupRow } from './pumpkin_soup/row'
import { row as tomatoSoupRow } from './tomato_soup/row'
import { row as torchRow } from './torch/row'
import { row as weatherVaneRow } from './weather-vane/row'
import { row as windChimeRow } from './wind-chime/row'

/** The goods with a recipe. */
export const GOOD_ROWS = {
  apple_juice: appleJuiceRow,
  cheesecake: cheesecakeRow,
  club_sandwich: clubSandwichRow,
  corn_bread: cornBreadRow,
  fruit_salad: fruitSaladRow,
  harvest_cake: harvestCakeRow,
  orange_juice: orangeJuiceRow,
  pepper_relish: pepperRelishRow,
  scarf: scarfRow,
  tapestry: tapestryRow,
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
  lavender: lavenderRow,
  melon: melonRow,
  pepper: pepperRow,
}

/** The decoration. */
export const DECOR_ROWS = {
  'blooming-gramophone': bloomingGramophoneRow,
  'brass-lantern': brassLanternRow,
  'clay-rooster': clayRoosterRow,
  'farm-painting': farmPaintingRow,
  'feast-table': feastTableRow,
  fountain: fountainRow,
  'garden-swing': gardenSwingRow,
  gazebo: gazeboRow,
  'golden-hen': goldenHenRow,
  hammock: hammockRow,
  'hay-wagon': hayWagonRow,
  'herb-spiral': herbSpiralRow,
  'rose-pergola': rosePergolaRow,
  sundial: sundialRow,
  topiary: topiaryRow,
  torch: torchRow,
  'weather-vane': weatherVaneRow,
  'wind-chime': windChimeRow,
}

export type ContentGoodId = keyof typeof GOOD_ROWS
export type ContentCropId = keyof typeof CROP_ROWS
export type ContentDecorId = keyof typeof DECOR_ROWS
