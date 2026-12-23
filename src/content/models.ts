// Written by scripts/content-index.mjs from the folders here: never by hand (run it again instead, after a merge too).
import * as appleJuiceModel from './apple_juice/model'
import * as bloomingGramophoneModel from './blooming-gramophone/model'
import * as brassLanternModel from './brass-lantern/model'
import * as cheesePizzaModel from './cheese_pizza/model'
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
import * as goldenHenModel from './golden-hen/model'
import * as hammockModel from './hammock/model'
import * as harvestCakeModel from './harvest_cake/model'
import * as hayWagonModel from './hay-wagon/model'
import * as harvestPizzaModel from './harvest_pizza/model'
import * as herbSpiralModel from './herb-spiral/model'
import * as lavenderModel from './lavender/model'
import * as melonModel from './melon/model'
import * as orangeJuiceModel from './orange_juice/model'
import * as pepperModel from './pepper/model'
import * as pepperRelishModel from './pepper_relish/model'
import * as rosePergolaModel from './rose-pergola/model'
import * as scarfModel from './scarf/model'
import * as sundialModel from './sundial/model'
import * as tapestryModel from './tapestry/model'
import * as topiaryModel from './topiary/model'
import * as mushroomPizzaModel from './mushroom_pizza/model'
import * as mushroomSoupModel from './mushroom_soup/model'
import * as pumpkinSoupModel from './pumpkin_soup/model'
import * as tomatoSoupModel from './tomato_soup/model'
import * as torchModel from './torch/model'
import * as weatherVaneModel from './weather-vane/model'
import * as windChimeModel from './wind-chime/model'

/** The goods’ models. */
export const GOOD_MODELS = {
  apple_juice: appleJuiceModel,
  cheesecake: cheesecakeModel,
  club_sandwich: clubSandwichModel,
  corn_bread: cornBreadModel,
  fruit_salad: fruitSaladModel,
  harvest_cake: harvestCakeModel,
  orange_juice: orangeJuiceModel,
  pepper_relish: pepperRelishModel,
  scarf: scarfModel,
  tapestry: tapestryModel,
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
  lavender: lavenderModel,
  melon: melonModel,
  pepper: pepperModel,
}

/** The decoration’s. */
export const DECOR_MODELS = {
  'blooming-gramophone': bloomingGramophoneModel,
  'brass-lantern': brassLanternModel,
  'clay-rooster': clayRoosterModel,
  'farm-painting': farmPaintingModel,
  'feast-table': feastTableModel,
  fountain: fountainModel,
  'garden-swing': gardenSwingModel,
  gazebo: gazeboModel,
  'golden-hen': goldenHenModel,
  hammock: hammockModel,
  'hay-wagon': hayWagonModel,
  'herb-spiral': herbSpiralModel,
  'rose-pergola': rosePergolaModel,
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
  ...pepperModel.parts,
}
