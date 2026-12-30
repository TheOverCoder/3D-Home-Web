import { beforeAll, describe, expect, it } from 'vitest'
import { CORNER_TREES } from '../data/garden'
import { COUNTRY_TREES, GARDEN_TREE } from '../data/home'
import { GATES_WOOD } from '../data/gates'
import { CORNER_WHOLE } from '../data/corner'
import { bankRocks, flowerSpots, pondPlants, STREET, STROLL_BENCHES, STROLL_LAMPS, STROLL_TREES } from '../data/stroll'
import { DECOR_KINDS, FRUIT_KINDS, type ShopKind } from '../farm/decor'
import { treeSpots } from '../farm/landGeometry'
import { defaultLayout } from '../farm/layout'
import { CONTENT_CROPS, CONTENT_DECOR, CONTENT_GOODS, tableOf } from '../content/lists'
import { loadSolids } from '../lib/sculpt'
import { decorModel } from './decor'
import { fruitPlantModel } from './fruit'
import { GOODS, type GoodsId } from './goods'
import type { Structure } from './structures'
import { cornerModel } from './corner'
import { bankRock, fallsRock, lilyPad, reedModel, streetPiece, strollGround, strollWood, waterGeometry, wildflower } from './stroll'
import { bigTreeModel, cornerTree, countryTree, gardenTree } from './trees'
import { TOOL_LOOKS, TOOL_STYLES, TOOL_WEIGHT, toolModel } from './tools'
import { chestModel, glintGeometry } from './chest'

// The budget engine's first guard: the triangles each good's model draws, and the most it may (its weight). A good
// stands on the market's shelves up to thirty times in one view, so a model that grows past its weight fails here,
// in seconds, instead of in the budget walk (tests/e2e/05) twenty minutes later. A weight changes only with the model,
// measured again: lower it when a model gets lighter. The heaviest good is the one the budget fills the shelves with.

const WEIGHT: Record<GoodsId, number> = {
  // the content's folders' (src/content): each says its own
  ...tableOf([...CONTENT_GOODS, ...CONTENT_CROPS], (r) => r.weight),
  lettuce: 3040,
  carrot: 1592,
  strawberry: 1328,
  tomato: 1564,
  corn: 7240,
  pumpkin: 2486,
  wheat: 2876,
  sugarcane: 4044,
  lemon: 1364,
  mushroom: 1064,
  egg: 2176,
  milk: 1080,
  wool: 2444,
  sugar: 1416,
  flour: 2358,
  cornmeal: 2358,
  cloth: 144,
  lemon_cake: 1208,
  strawberry_cake: 1760,
  carrot_cake: 1082,
  pumpkin_pie: 1616,
  brick: 480,
  plank: 528,
  nail: 438,
  iron: 320,
  bolt: 166,
  log: 120,
  apple: 1168,
  orange: 998,
  cherry: 1188,
  blueberry: 1360,
  raspberry: 1572,
  sunflower: 1664,
  potato: 1024,
  cotton: 2330,
  apple_pie: 1568,
  blueberry_muffins: 1584,
  cherry_tart: 1970,
  quilt: 1680,
  butter: 392,
  cheese: 300,
  bread: 704,
  honey: 844,
  strawberry_jam: 720,
  cherry_jam: 720,
  honey_cake: 1088,
  blueberry_jam: 720,
  ice_cream: 432,
  marmalade: 720,
  yogurt: 720,
  blanket: 1680,
  apple_butter: 720,
  raspberry_jam: 720,
  cucumber: 1224,
  egg_salad: 1816,
  garden_salad: 1824,
  juice: 720,
  yeast: 2040,
  vinegar: 720,
  pickles: 2744,
  tomato_pickle: 2744,
  egg_sandwich: 1408,
}

/** The good the budget measures the market full of (marketFill's default and tests/e2e/05's `fillShelves`). */
const MEASURED_FULL_OF: GoodsId = 'corn'

describe("the goods' weights", () => {
  beforeAll(async () => {
    await loadSolids()
  })

  const drawn = (id: GoodsId) => Object.values(GOODS[id]()).reduce((n, p) => n + p.shape.i.length / 3, 0)

  it('every good has a weight, and only goods do', () => {
    expect(Object.keys(WEIGHT).sort()).toEqual(Object.keys(GOODS).sort())
  })

  it.each(Object.keys(GOODS) as GoodsId[])('%s draws no more triangles than its weight', (id) => {
    expect(drawn(id), `${id}: grown past its weight — measure the budget (tests/e2e/05) and set its weight here`).toBeLessThanOrEqual(WEIGHT[id])
  })

  it('the budget fills the shelves with the heaviest good', () => {
    const heaviest = (Object.keys(WEIGHT) as GoodsId[]).reduce((a, b) => (WEIGHT[b] > WEIGHT[a] ? b : a))
    expect(heaviest, 'the heaviest good changed: fill the shelves with it in marketFill and tests/e2e/05').toBe(MEASURED_FULL_OF)
  })
})

// The farm's decoration and fruit plants (src/farm/decor.ts): each kind stands as many times as a farm buys it, one
// crowd of its model, and the budget walk (tests/e2e/05) measures the farm decorated with every kind. The same guard: a
// model grown past its weight fails here first.
const DECOR_WEIGHT: Record<ShopKind, number> = {
  ...tableOf(CONTENT_DECOR, (r) => r.weight),
  lamp: 706,
  lantern: 566,
  // three more lights: string lights (two posts, a wire, seven bulbs), a fire pit, a paper lantern
  festoon: 888,
  firepit: 948,
  'paper-lantern': 570,
  fence: 512,
  hedge: 408,
  path: 240,
  stones: 180,
  bench: 676,
  tree: 1328,
  pine: 840,
  bush: 384,
  roses: 944,
  flowers: 634,
  planter: 768,
  birdbath: 566,
  well: 948,
  'scarecrow-farmer': 1714,
  'scarecrow-haymaker': 1748,
  'scarecrow-sunflower': 1747,
  'scarecrow-pumpkin': 1319,
  'scarecrow-witch': 1620,
  'scarecrow-crows': 1624,
  'scarecrow-ribbons': 1682,
  'scarecrow-pinwheel': 1542,
  'scarecrow-jingle': 1704,
  'apple-tree': 1188,
  'orange-tree': 946,
  'cherry-tree': 1188,
  'blueberry-bush': 647,
  'raspberry-bush': 869,
  beehive: 400,
  // the seasons' pieces (mission 10 c8: each under 600)
  'flower-arch': 546,
  parasol: 264,
  'hay-bales': 312,
  snowman: 588,
  // the season banner (mission 02 c8: under 300)
  banner: 217,
  // the desert's pieces, given by its challenges (update-v1/WILDS-PLAN.md)
  'clay-jar': 600,
  'potted-palm': 600,
  'tent-canopy': 600,
  'camel-statue': 900,
}

/** The big trees (src/models/trees.ts): on the farm, the woods' fourteen as a new farm has them and the garden's three
 *  corner oaks (the trees before them drew 23,956); round the house, its garden's corner oak and the countryside's
 *  twelve (before: 17,504). */
const BIG_TREES_WEIGHT = { farm: 9197, house: 6621 }

const triangles = (s: Structure) => Object.values(s).reduce((n, p) => n + p.shape.i.length / 3, 0)

describe("the farm's decoration and big trees: their weights", () => {
  const kinds = [...DECOR_KINDS, ...FRUIT_KINDS] as ShopKind[]
  const model = (kind: ShopKind) => ((FRUIT_KINDS as string[]).includes(kind) ? fruitPlantModel(kind as (typeof FRUIT_KINDS)[number]) : decorModel(kind as (typeof DECOR_KINDS)[number]))

  it('every kind of the shop has a weight, and only they do', () => {
    expect(Object.keys(DECOR_WEIGHT).sort()).toEqual([...kinds].sort())
  })

  it.each(kinds)('%s draws no more triangles than its weight', (kind) => {
    expect(triangles(model(kind)), `${kind}: grown past its weight — measure the budget (tests/e2e/05) and set its weight here`).toBeLessThanOrEqual(DECOR_WEIGHT[kind])
  })

  it("the farm's woods and its garden's corner trees draw no more than their weight", () => {
    const woods = treeSpots(defaultLayout()).map((t, index) => bigTreeModel({ height: t.height, seed: t.seed, index, corner: false }))
    const corners = CORNER_TREES.map(([, , height], index) => bigTreeModel(cornerTree(index, height)))
    expect([...woods, ...corners].reduce((n, t) => n + triangles(t), 0)).toBeLessThanOrEqual(BIG_TREES_WEIGHT.farm)
  })

  it("the house's garden tree and its countryside draw no more than their weight", () => {
    const garden = bigTreeModel(gardenTree(GARDEN_TREE[2]))
    const country = COUNTRY_TREES.map(([, , height], index) => bigTreeModel(countryTree(index, height)))
    expect([garden, ...country].reduce((n, t) => n + triangles(t), 0)).toBeLessThanOrEqual(BIG_TREES_WEIGHT.house)
  })
})

// The animals' tools (src/models/tools.ts): each stands once at its animal's fence, and the films raise it piece by
// piece; each family's three are proposals for the design lab, every one within the tool's weight.
describe("the animals' tools: their weight", () => {
  beforeAll(async () => {
    await loadSolids()
  })

  it.each(TOOL_STYLES.flatMap((style) => TOOL_LOOKS.map((look) => [style, look] as const)))('%s · %s draws no more triangles than a tool may', (style, look) => {
    expect(triangles(toolModel(look, style)), `${style} ${look}: grown past the tool's weight`).toBeLessThanOrEqual(TOOL_WEIGHT)
  })
})

// The treasure chest (src/models/chest.ts): up to four stand shut on the farm's map (one mesh each, one draw for all),
// and one at a time is its box and its lid as it opens. Lean on purpose: four must not move the budget.
const CHEST_WEIGHT = { closed: 520, base: 340, lid: 340, glint: 8 }

describe("the treasure chest's weight", () => {
  it('shut, and its box and its lid apart, draw no more triangles than their weight', () => {
    const model = chestModel()
    for (const part of ['closed', 'base', 'lid'] as const) expect(model[part].shape.i.length / 3, part).toBeLessThanOrEqual(CHEST_WEIGHT[part])
    expect(glintGeometry().getAttribute('position').count / 3).toBe(CHEST_WEIGHT.glint)
    // four shut and one opening: about a hundredth of the camera's budget of triangles (250,000: tests/e2e/05)
    expect(4 * CHEST_WEIGHT.closed + CHEST_WEIGHT.base + CHEST_WEIGHT.lid).toBeLessThanOrEqual(2800)
  })
})

// The street and the brook's park (src/models/stroll.ts, drawn by src/farm/Stroll.tsx): they stand where the farm's
// own views look out to the west, so each model is kept lean, and the whole of them drawn whole (every flower, stone
// and lamp post in view at once, no far copies: more than any view holds) stays a small share of a frame's 250,000.
describe("the street and the brook's park: their weights", () => {
  const STROLL_WEIGHT = { street: 84, ground: 1380, rock: 1728, wood: 864, bank: 32, flower: 150, reed: 110, pad: 50, water: 460 }
  const CORNER_WEIGHT = 8600
  const WHOLE = 60_000

  it('each model draws no more triangles than its weight', () => {
    expect(triangles(streetPiece())).toBeLessThanOrEqual(STROLL_WEIGHT.street)
    expect(triangles(strollGround())).toBeLessThanOrEqual(STROLL_WEIGHT.ground)
    expect(triangles(fallsRock())).toBeLessThanOrEqual(STROLL_WEIGHT.rock)
    expect(triangles(strollWood())).toBeLessThanOrEqual(STROLL_WEIGHT.wood)
    for (const kind of [0, 1] as const) expect(triangles(bankRock(kind))).toBeLessThanOrEqual(STROLL_WEIGHT.bank)
    expect(triangles(wildflower())).toBeLessThanOrEqual(STROLL_WEIGHT.flower)
    expect(triangles(reedModel())).toBeLessThanOrEqual(STROLL_WEIGHT.reed)
    for (const flower of [false, true]) expect(triangles(lilyPad(flower))).toBeLessThanOrEqual(STROLL_WEIGHT.pad)
    expect(waterGeometry().index!.count / 3).toBeLessThanOrEqual(STROLL_WEIGHT.water)
  })

  it("the park's old corner, at every press, stays light", () => {
    const heavy = Array.from({ length: CORNER_WHOLE + 1 }, (_, n) => Object.values(cornerModel(n)).reduce((sum, p) => sum + p.geometry.index!.count / 3, 0))
    expect(Math.max(...heavy)).toBeLessThanOrEqual(CORNER_WEIGHT)
  })

  it('all of it at once, whole, stays under its share', () => {
    const plants = pondPlants()
    const trees = [...STROLL_TREES, ...GATES_WOOD].reduce((n, t) => n + triangles(bigTreeModel({ height: 8.6, seed: 131, index: 0, corner: false }, t.kind)), 0)
    const whole =
      triangles(streetPiece()) * ((STREET.to - STREET.from) / STREET.piece) +
      triangles(strollGround()) +
      triangles(fallsRock()) +
      triangles(strollWood()) +
      bankRocks().length * STROLL_WEIGHT.bank +
      flowerSpots().length * triangles(wildflower()) +
      plants.reeds.length * triangles(reedModel()) +
      plants.pads.length * STROLL_WEIGHT.pad +
      trees +
      STROLL_LAMPS.length * triangles(decorModel('lamp')) +
      STROLL_BENCHES.length * triangles(decorModel('bench')) +
      waterGeometry().index!.count / 3
    expect(whole, 'the new places grew: measure the budget (tests/e2e/05, the street and the park) before raising this').toBeLessThanOrEqual(WHOLE)
  })
})
