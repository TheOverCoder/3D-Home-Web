// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import { row as appleJuiceRow } from './apple_juice/row'
import { row as bakedPotatoRow } from './baked_potato/row'
import { row as birdHouseRow } from './bird-house/row'
import { row as bloomingGramophoneRow } from './blooming-gramophone/row'
import { row as brassLanternRow } from './brass-lantern/row'
import { row as cheesePizzaRow } from './cheese_pizza/row'
import { row as cheeseRingsRow } from './cheese_rings/row'
import { row as cheesecakeRow } from './cheesecake/row'
import { row as clayRoosterRow } from './clay-rooster/row'
import { row as clubSandwichRow } from './club_sandwich/row'
import { row as cornBreadRow } from './corn_bread/row'
import { row as cornPuffsRow } from './corn_puffs/row'
import { row as farmPaintingRow } from './farm-painting/row'
import { row as feastTableRow } from './feast-table/row'
import { row as flowerBarrowRow } from './flower-barrow/row'
import { row as fountainRow } from './fountain/row'
import { row as fruitSaladRow } from './fruit_salad/row'
import { row as gardenGnomeRow } from './garden-gnome/row'
import { row as gardenSwingRow } from './garden-swing/row'
import { row as gardenWindmillRow } from './garden-windmill/row'
import { row as gazeboRow } from './gazebo/row'
import { row as goldenHenRow } from './golden-hen/row'
import { row as hammockRow } from './hammock/row'
import { row as harvestCakeRow } from './harvest_cake/row'
import { row as harvestPizzaRow } from './harvest_pizza/row'
import { row as hayWagonRow } from './hay-wagon/row'
import { row as herbSpiralRow } from './herb-spiral/row'
import { row as jarLightsRow } from './jar-lights/row'
import { row as lavenderRow } from './lavender/row'
import { row as lilyPondRow } from './lily-pond/row'
import { row as melonRow } from './melon/row'
import { row as mushroomPizzaRow } from './mushroom_pizza/row'
import { row as mushroomSoupRow } from './mushroom_soup/row'
import { row as nutMixRow } from './nut_mix/row'
import { row as orangeJuiceRow } from './orange_juice/row'
import { row as peanutRow } from './peanut/row'
import { row as peanutPuffsRow } from './peanut_puffs/row'
import { row as pepperRow } from './pepper/row'
import { row as pepperRelishRow } from './pepper_relish/row'
import { row as picnicTableRow } from './picnic-table/row'
import { row as pumpkinSoupRow } from './pumpkin_soup/row'
import { row as roastedCornRow } from './roasted_corn/row'
import { row as roastedPeanutsRow } from './roasted_peanuts/row'
import { row as roastedSeedsRow } from './roasted_seeds/row'
import { row as rosePergolaRow } from './rose-pergola/row'
import { row as scarfRow } from './scarf/row'
import { row as snackCartRow } from './snack-cart/row'
import { row as sundialRow } from './sundial/row'
import { row as tapestryRow } from './tapestry/row'
import { row as tomatoSoupRow } from './tomato_soup/row'
import { row as topiaryRow } from './topiary/row'
import { row as torchRow } from './torch/row'
import { row as weatherVaneRow } from './weather-vane/row'
import { row as windChimeRow } from './wind-chime/row'

/** The goods with a recipe. */
export const GOOD_ROWS = {
  apple_juice: appleJuiceRow,
  baked_potato: bakedPotatoRow,
  cheese_pizza: cheesePizzaRow,
  cheese_rings: cheeseRingsRow,
  cheesecake: cheesecakeRow,
  club_sandwich: clubSandwichRow,
  corn_bread: cornBreadRow,
  corn_puffs: cornPuffsRow,
  fruit_salad: fruitSaladRow,
  harvest_cake: harvestCakeRow,
  harvest_pizza: harvestPizzaRow,
  mushroom_pizza: mushroomPizzaRow,
  mushroom_soup: mushroomSoupRow,
  nut_mix: nutMixRow,
  orange_juice: orangeJuiceRow,
  peanut_puffs: peanutPuffsRow,
  pepper_relish: pepperRelishRow,
  pumpkin_soup: pumpkinSoupRow,
  roasted_corn: roastedCornRow,
  roasted_peanuts: roastedPeanutsRow,
  roasted_seeds: roastedSeedsRow,
  scarf: scarfRow,
  tapestry: tapestryRow,
  tomato_soup: tomatoSoupRow,
}

/** The crops. */
export const CROP_ROWS = {
  lavender: lavenderRow,
  melon: melonRow,
  peanut: peanutRow,
  pepper: pepperRow,
}

/** The decoration. */
export const DECOR_ROWS = {
  'bird-house': birdHouseRow,
  'blooming-gramophone': bloomingGramophoneRow,
  'brass-lantern': brassLanternRow,
  'clay-rooster': clayRoosterRow,
  'farm-painting': farmPaintingRow,
  'feast-table': feastTableRow,
  'flower-barrow': flowerBarrowRow,
  fountain: fountainRow,
  'garden-gnome': gardenGnomeRow,
  'garden-swing': gardenSwingRow,
  'garden-windmill': gardenWindmillRow,
  gazebo: gazeboRow,
  'golden-hen': goldenHenRow,
  hammock: hammockRow,
  'hay-wagon': hayWagonRow,
  'herb-spiral': herbSpiralRow,
  'jar-lights': jarLightsRow,
  'lily-pond': lilyPondRow,
  'picnic-table': picnicTableRow,
  'rose-pergola': rosePergolaRow,
  'snack-cart': snackCartRow,
  sundial: sundialRow,
  topiary: topiaryRow,
  torch: torchRow,
  'weather-vane': weatherVaneRow,
  'wind-chime': windChimeRow,
}

export type ContentGoodId = keyof typeof GOOD_ROWS
export type ContentCropId = keyof typeof CROP_ROWS
export type ContentDecorId = keyof typeof DECOR_ROWS
