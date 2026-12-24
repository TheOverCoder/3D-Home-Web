// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as appleJuiceModel from './apple_juice/model'
import * as bakedPotatoModel from './baked_potato/model'
import * as birdHouseModel from './bird-house/model'
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as brassLanternModel from './brass-lantern/model'
import * as cheesePizzaModel from './cheese_pizza/model'
import * as cheeseRingsModel from './cheese_rings/model'
import * as cheesecakeModel from './cheesecake/model'
import * as clayRoosterModel from './clay-rooster/model'
import * as clubSandwichModel from './club_sandwich/model'
import * as cornBreadModel from './corn_bread/model'
import * as cornPuffsModel from './corn_puffs/model'
import * as farmPaintingModel from './farm-painting/model'
import * as feastTableModel from './feast-table/model'
import * as flowerBarrowModel from './flower-barrow/model'
import * as fountainModel from './fountain/model'
import * as fruitSaladModel from './fruit_salad/model'
import * as gardenGnomeModel from './garden-gnome/model'
import * as gardenSwingModel from './garden-swing/model'
import * as gardenWindmillModel from './garden-windmill/model'
import * as gazeboModel from './gazebo/model'
import * as goldenHenModel from './golden-hen/model'
import * as hammockModel from './hammock/model'
import * as harvestCakeModel from './harvest_cake/model'
import * as harvestPizzaModel from './harvest_pizza/model'
import * as hayWagonModel from './hay-wagon/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as jarLightsModel from './jar-lights/model'
import * as lavenderModel from './lavender/model'
import * as lilyPondModel from './lily-pond/model'
import * as melonModel from './melon/model'
import * as mushroomPizzaModel from './mushroom_pizza/model'
import * as mushroomSoupModel from './mushroom_soup/model'
import * as nutMixModel from './nut_mix/model'
import * as orangeJuiceModel from './orange_juice/model'
import * as peanutModel from './peanut/model'
import * as peanutPuffsModel from './peanut_puffs/model'
import * as pepperModel from './pepper/model'
import * as pepperRelishModel from './pepper_relish/model'
import * as picnicTableModel from './picnic-table/model'
import * as pumpkinSoupModel from './pumpkin_soup/model'
import * as roastedCornModel from './roasted_corn/model'
import * as roastedPeanutsModel from './roasted_peanuts/model'
import * as roastedSeedsModel from './roasted_seeds/model'
import * as rosePergolaModel from './rose-pergola/model'
import * as scarfModel from './scarf/model'
import * as snackCartModel from './snack-cart/model'
import * as sundialModel from './sundial/model'
import * as tapestryModel from './tapestry/model'
import * as tomatoSoupModel from './tomato_soup/model'
import * as topiaryModel from './topiary/model'
import * as torchModel from './torch/model'
import * as weatherVaneModel from './weather-vane/model'
import * as windChimeModel from './wind-chime/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  apple_juice: appleJuiceModel,
  baked_potato: bakedPotatoModel,
  cheese_pizza: cheesePizzaModel,
  cheese_rings: cheeseRingsModel,
  cheesecake: cheesecakeModel,
  club_sandwich: clubSandwichModel,
  corn_bread: cornBreadModel,
  corn_puffs: cornPuffsModel,
  fruit_salad: fruitSaladModel,
  harvest_cake: harvestCakeModel,
  harvest_pizza: harvestPizzaModel,
  mushroom_pizza: mushroomPizzaModel,
  mushroom_soup: mushroomSoupModel,
  nut_mix: nutMixModel,
  orange_juice: orangeJuiceModel,
  peanut_puffs: peanutPuffsModel,
  pepper_relish: pepperRelishModel,
  pumpkin_soup: pumpkinSoupModel,
  roasted_corn: roastedCornModel,
  roasted_peanuts: roastedPeanutsModel,
  roasted_seeds: roastedSeedsModel,
  scarf: scarfModel,
  tapestry: tapestryModel,
  tomato_soup: tomatoSoupModel,
}

/** The crops’: the good each harvest is, its plant’s own parts and how it grows. */
export const CROP_MODELS = {
  lavender: lavenderModel,
  melon: melonModel,
  peanut: peanutModel,
  pepper: pepperModel,
}

/** The decoration’s. */
export const DECOR_MODELS = {
  'bird-house': birdHouseModel,
  'blooming-gramophone': bloomingGramophoneModel,
  'brass-lantern': brassLanternModel,
  'clay-rooster': clayRoosterModel,
  'farm-painting': farmPaintingModel,
  'feast-table': feastTableModel,
  'flower-barrow': flowerBarrowModel,
  fountain: fountainModel,
  'garden-gnome': gardenGnomeModel,
  'garden-swing': gardenSwingModel,
  'garden-windmill': gardenWindmillModel,
  gazebo: gazeboModel,
  'golden-hen': goldenHenModel,
  hammock: hammockModel,
  'hay-wagon': hayWagonModel,
  'herb-spiral': herbSpiralModel,
  'jar-lights': jarLightsModel,
  'lily-pond': lilyPondModel,
  'picnic-table': picnicTableModel,
  'rose-pergola': rosePergolaModel,
  'snack-cart': snackCartModel,
  sundial: sundialModel,
  topiary: topiaryModel,
  torch: torchModel,
  'weather-vane': weatherVaneModel,
  'wind-chime': windChimeModel,
}

/** The crops’ own parts, together: the garden’s (src/models/crops.ts). */
export const CONTENT_CROP_PARTS = {
  ...lavenderModel.parts,
  ...melonModel.parts,
  ...peanutModel.parts,
  ...pepperModel.parts,
}
