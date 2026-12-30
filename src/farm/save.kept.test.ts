// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHEST_SPOTS } from '../data/chestSpots'
import { NEIGHBOUR_IDS } from '../data/people'
import { PIECE_TYPES } from '../home/catalogue'
import { FLOORS, OPENINGS, PAINTS } from '../home/shell'
import { PAGE_IDS, TILE_IDS } from './album'
import { PAINT_IDS } from './carPaints'
import { BEDS, CROPS, EXPANSION_IDS, LADDERS, MACHINE_IDS, MACHINES, PRODUCE, PRODUCER_IDS, PRODUCERS, QUEUE_LEVELS, PACE_LEVELS, RECIPES_BEFORE, SLOT_LEVELS, START_COINS, WAIT_LEVELS } from './data'
import { DECOR_PAINTS, SHOP } from './decor'
import { EVENT_IDS } from './week'
import { GOAL_IDS } from './goals'
import { PARCEL_IDS, PLACE_IDS } from './layout'
import { QUEUE } from './machineView'
import { GARMENTS } from './outfit'
import { CHAPTER_IDS } from './people/chapters'
import { SKINS } from './skins'
import { currentSlot, deleteSlot, exportSlot, farm, importSlot, lookAgain, resetFarm, restoreCopy, SAVE_SHAPE, saveFarm, saveState, saveWords, slotSummary, switchSlot } from './state'
import { OLD_SAVE, playedSave, savedNow, startFrom } from './testSaves'
import { LANDMARK_NAMES, RUN_KINDS } from './wilds'

// A game a player keeps installed can be older than the one that saved the farm last (a tab on today's beside it): what
// the older one does not know it would drop as it reads, and lose as it saves. So a save says the shape it was written
// in (`v`: SAVE_SHAPE in src/farm/state/save.ts) and a higher one than the game's own is never opened, nor written over.
// That holds only if the number is raised with everything new a save can hold: every id and field is listed here under
// the number it came with, and a new one fails until it is.

/** What a save can hold, by the shape it came with. Something new: raise SAVE_SHAPE, and write it here under the new
 *  number (never under one that players have: their games would drop it). What the game no longer has stays listed. */
const KEPT: Record<number, Record<string, string>> = {
  1: {
    fields: `
      album.done[] album.seen[] apartment.owned beds[] beds[].built beds[].crop beds[].fixed beds[].growth beds[].inSeason beds[].water car.owned[] car.worn charm.told
      chests.at[] chests.last chests.opened chests.wait[] coins compost contractor.day contractor.offers[] contractor.offers[].item contractor.offers[].sold daily.at
      daily.back daily.last daily.offered daily.week[] daily.week[][] daily.week[][].coins day.t dispatch.aboard dispatch.trip dispatch.waiting events.draw.day
      events.draw.goods[] events.seen[] expansions.* firstSteps.over firstSteps.step friends.*.points friends.*.told gifts.also[] gifts.came[] gifts.came[].coins
      gifts.came[].level gifts.came[].prize.item gifts.came[].prize.n gifts.gave[] gifts.open gifts.seen goals.* got.* home.next home.pieces[] home.pieces[].id
      home.pieces[].rot home.pieces[].type home.pieces[].x home.pieces[].z home.shell.floors.* home.shell.openings.*.centre home.shell.openings.*.closed
      home.shell.openings.*.run home.shell.paint.* home.stored[] inv.* ladders.* layout.beds[] layout.beds[].rot layout.beds[].x layout.beds[].z layout.decor[]
      layout.decor[].id layout.decor[].kind layout.decor[].look layout.decor[].rot layout.decor[].x layout.decor[].z layout.land[] layout.next layout.places.*.rot
      layout.places.*.x layout.places.*.z layout.stored.* layout.storedLooks.*[] ledger.days[] ledger.days[].day ledger.days[].sold.*.contractor[]
      ledger.days[].sold.*.gate[] ledger.days[].sold.*.manager[] ledger.days[].sold.*.order[] machines.*.capacity machines.*.done machines.*.jobs[] machines.*.owned
      machines.*.progress machines.*.worked made[] mail.read[] mail.read[].from mail.read[].id mail.waiting[] mail.waiting[].from mail.waiting[].id
      mail.waiting[].prize.item mail.waiting[].prize.n market.clerkIn market.nextIn market.owned market.shelves[] market.shelves[].good market.shelves[].pct
      market.shelves[].units market.till.coins market.till.goods nextVisitorIn office.slots office.wait orders[] orders[].coins orders[].from orders[].lines[]
      orders[].lines[].good orders[].lines[].have orders[].lines[].want orders[].surprise orders[].wait outfit.hat outfit.owned[] outfit.seen outfit.shirt outfit.trousers
      paceLevel place planted[] played.days played.last producers.*.animals producers.*.stock[] producers.*.timer[] queueLevel queue[] queue[].gift queue[].look.eyes
      queue[].look.hair queue[].look.hairStyle queue[].look.hat queue[].look.hatBand queue[].look.head queue[].look.height queue[].look.hips queue[].look.sex
      queue[].look.shirt queue[].look.shoulders queue[].look.skin queue[].look.trousers queue[].name queue[].offer queue[].qty queue[].want queue[].who race.best
      race.medal race.paidDay race.paidN race.runs requests[] requests[].chapter requests[].coins requests[].from requests[].lines[] requests[].lines[].good
      requests[].lines[].have requests[].lines[].want requests[].surprise season.from season.told seasonRoad.on seasonRoad.paid seasonRoad.xp skins.*.owned[] skins.*.worn
      special.next special.order special.order.coins special.order.id special.order.lines[] special.order.lines[].good special.order.lines[].have
      special.order.lines[].want special.order.surprise special.sent special.tips sprinkler started stats.baked stats.declined stats.earned stats.harvested stats.sent
      stats.sold stats.watered storage.* story.done[] story.on story.sent time v wilds.bag.* wilds.desert.last wilds.desert.run wilds.desert.run.found[]
      wilds.desert.run.kind wilds.desert.run.left wilds.desert.run.seed wilds.desert.wait wilds.done.foraged wilds.done.helped wilds.done.lamps wilds.done.map
      wilds.done.planted wilds.done.train wilds.houses[] wilds.houses[].ask wilds.houses[].ask.coins wilds.houses[].ask.lines[] wilds.houses[].ask.lines[].good
      wilds.houses[].ask.lines[].want wilds.houses[].ask.thing.item wilds.houses[].ask.thing.n wilds.houses[].ask.wish wilds.houses[].left wilds.picked[]
      wilds.picked[].at wilds.picked[].left wilds.seen[] wilds.spots[] wilds.spots[].at wilds.spots[].crop wilds.spots[].n wilds.spots[].t wilds.taken[] wilds.taken[].at
      wilds.taken[].left wilds.ties[] wilds.ties[].favours wilds.ties[].wishes xp.curve xp.paid xp.points
    `,
    goods: `
      lettuce carrot strawberry tomato corn pumpkin wheat sugarcane sunflower potato melon cotton cucumber pepper lavender lemon apple orange cherry blueberry raspberry
      mushroom egg milk wool sugar flour cloth lemon_cake strawberry_cake carrot_cake pumpkin_pie brick plank nail iron bolt log apple_pie blueberry_muffins cherry_tart
      quilt butter cheese bread honey strawberry_jam cherry_jam honey_cake blueberry_jam ice_cream marmalade yogurt blanket scarf apple_butter raspberry_jam cheesecake
      egg_salad garden_salad juice yeast vinegar pickles tomato_pickle egg_sandwich fruit_salad orange_juice corn_bread tomato_soup club_sandwich mushroom_soup
      pepper_relish pumpkin_soup apple_juice cheese_pizza mushroom_pizza harvest_pizza tapestry harvest_cake
    `,
    crops: `
      lettuce carrot strawberry tomato corn pumpkin wheat sugarcane sunflower potato melon cotton cucumber pepper lavender
    `,
    producers: `
      tree hens cows sheep apple-tree orange-tree cherry-tree blueberry-bush raspberry-bush beehive
    `,
    jobs: `
      mill:sugarcane mill:wheat loom:wool loom:quilt loom:blanket loom:scarf loom:tapestry oven:lemon_cake oven:strawberry_cake oven:carrot_cake oven:pumpkin_pie
      oven:apple_pie oven:blueberry_muffins oven:cherry_tart oven:bread oven:honey_cake oven:cheesecake oven:corn_bread oven:harvest_cake oven:bread:butter dairy:butter
      dairy:cheese dairy:ice_cream dairy:yogurt kettle:strawberry_jam kettle:cherry_jam kettle:blueberry_jam kettle:marmalade kettle:apple_butter kettle:raspberry_jam
      salads:egg_salad salads:garden_salad salads:fruit_salad juicer:lemon juicer:orange_juice juicer:apple_juice starter:yeast cask:vinegar pickler:pickles
      pickler:tomato_pickle pickler:pepper_relish sandwiches:egg_sandwich sandwiches:club_sandwich soups:tomato_soup soups:mushroom_soup soups:pumpkin_soup
      pizzas:cheese_pizza pizzas:mushroom_pizza pizzas:harvest_pizza
    `,
    expansions: `
      east west north meadow far
    `,
    goals: `
      harvest eggs milk wool lemons mill cloth cakes sell earn orders surprises fruit special races favours late
    `,
    places: `
      hens cows sheep silo barn lemon tree0 tree1 tree2 mill loom oven dairy kettle salads juicer starter cask pickler sandwiches soups pizzas
    `,
    land: `
      north east west northEast northWest
    `,
    decor: `
      lamp lantern festoon torch firepit paper-lantern fence hedge path stones bench tree pine bush roses flowers planter birdbath well scarecrow-farmer
      scarecrow-haymaker scarecrow-sunflower scarecrow-pumpkin scarecrow-witch scarecrow-crows scarecrow-ribbons scarecrow-pinwheel scarecrow-jingle beehive flower-arch
      parasol hay-bales snowman banner clay-jar potted-palm tent-canopy camel-statue blooming-gramophone brass-lantern clay-rooster farm-painting feast-table garden-swing
      herb-spiral sundial hay-wagon hammock fountain weather-vane gazebo wind-chime topiary rose-pergola golden-hen apple-tree orange-tree cherry-tree blueberry-bush
      raspberry-bush
    `,
    looks: `
      chalk butter sky mint sage clay slate barn navy meadow
    `,
    garments: `
      shirt-blue shirt-rust trousers-charcoal trousers-denim straw-brown cap-navy shirt-cobalt straw-navy trousers-brown shirt-leaf cap-brown shirt-mustard beanie-rust
      trousers-forest shirt-violet straw-green shirt-teal cap-green trousers-khaki shirt-coral beanie-navy shirt-slate straw-wine trousers-navy shirt-cherry cap-wine
      shirt-sand beanie-green trousers-suit shirt-white straw-gold shirt-work-orange cap-mustard trousers-sand shirt-sky beanie-wine shirt-mint cap-yellow trousers-olive
      shirt-lemon beanie-mustard shirt-lilac straw-red trousers-grey shirt-peach cap-red shirt-rose beanie-red trousers-black shirt-olive straw-sky shirt-plum cap-sky
      trousers-rust shirt-ocean beanie-sky shirt-moss straw-teal trousers-wine shirt-brick cap-teal shirt-ink beanie-teal trousers-teal shirt-pine straw-violet
      shirt-lavender cap-black trousers-stone shirt-apricot beanie-black shirt-berry straw-white trousers-chocolate shirt-cream cap-white shirt-graphite beanie-white
      trousers-indigo shirt-ruby straw-black shirt-jade cap-orange trousers-moss shirt-saffron beanie-orange shirt-cornflower straw-orange trousers-steel shirt-sage
      cap-purple shirt-tangerine beanie-pink trousers-burgundy shirt-grape straw-rose shirt-cocoa beanie-lime trousers-cream shirt-ice cap-lime shirt-flamingo
      beanie-golden trousers-golden shirt-golden cap-golden straw-sunflower shirt-barn-red beanie-woolly cap-timber shirt-rosebud straw-patchwork shirt-orchard
      trousers-overall beanie-four-season trousers-harvest cap-racing straw-wanderer shirt-blossom straw-sunny beanie-maple beanie-frost cap-meadow shirt-lagoon
      trousers-corduroy shirt-snowfall
    `,
    skins: `
      hens:a hens:b hens:c cows:a cows:b cows:c sheep:a sheep:b sheep:c
    `,
    paints: `
      red sky mint sunflower navy plum
    `,
    album: `
      grown barn herd materials garden scarecrows orchard skins seasons year race wilds grown:lettuce grown:carrot grown:strawberry grown:tomato grown:corn grown:pumpkin
      grown:wheat grown:sugarcane grown:sunflower grown:potato grown:melon grown:cotton grown:cucumber grown:pepper grown:lavender grown:lemon grown:apple grown:orange
      grown:cherry grown:blueberry grown:raspberry barn:egg barn:milk barn:wool barn:honey barn:sugar barn:flour barn:cloth barn:quilt barn:blanket barn:scarf
      barn:tapestry barn:lemon_cake barn:strawberry_cake barn:carrot_cake barn:pumpkin_pie barn:apple_pie barn:blueberry_muffins barn:cherry_tart barn:bread
      barn:honey_cake barn:cheesecake barn:corn_bread barn:harvest_cake barn:butter barn:cheese barn:ice_cream barn:yogurt barn:strawberry_jam barn:cherry_jam
      barn:blueberry_jam barn:marmalade barn:apple_butter barn:raspberry_jam barn:egg_salad barn:garden_salad barn:fruit_salad barn:juice barn:orange_juice
      barn:apple_juice barn:yeast barn:vinegar barn:pickles barn:tomato_pickle barn:pepper_relish barn:egg_sandwich barn:club_sandwich barn:tomato_soup barn:mushroom_soup
      barn:pumpkin_soup barn:cheese_pizza barn:mushroom_pizza barn:harvest_pizza herd:hens-1 herd:hens-2 herd:hens-3 herd:hens-4 herd:hens-5 herd:hens-6 herd:cows-1
      herd:cows-2 herd:cows-3 herd:cows-4 herd:cows-5 herd:sheep-1 herd:sheep-2 herd:sheep-3 herd:sheep-4 herd:sheep-5 herd:sheep-6 materials:brick materials:plank
      materials:nail materials:iron materials:bolt materials:log garden:lamp garden:lantern garden:festoon garden:torch garden:firepit garden:paper-lantern garden:fence
      garden:hedge garden:path garden:stones garden:bench garden:tree garden:pine garden:bush garden:roses garden:flowers garden:planter garden:birdbath garden:well
      garden:beehive garden:banner garden:sundial garden:hay-wagon garden:hammock garden:fountain garden:weather-vane garden:gazebo garden:wind-chime garden:topiary
      garden:rose-pergola garden:golden-hen scarecrows:scarecrow-farmer scarecrows:scarecrow-haymaker scarecrows:scarecrow-sunflower scarecrows:scarecrow-pumpkin
      scarecrows:scarecrow-witch scarecrows:scarecrow-crows scarecrows:scarecrow-ribbons scarecrows:scarecrow-pinwheel scarecrows:scarecrow-jingle orchard:apple-tree
      orchard:orange-tree orchard:cherry-tree orchard:blueberry-bush orchard:raspberry-bush skins:hens-a skins:hens-b skins:hens-c skins:cows-a skins:cows-b skins:cows-c
      skins:sheep-a skins:sheep-b skins:sheep-c seasons:spring seasons:summer seasons:autumn seasons:winter year:flower-arch year:parasol year:hay-bales year:snowman
      race:best race:bronze race:silver race:gold wilds:glade wilds:glades wilds:mushroom wilds:pond wilds:grove wilds:oasis wilds:camp wilds:hamlet wilds:favour
      wilds:favours wilds:train wilds:map wilds:lamps wilds:clay-jar wilds:potted-palm wilds:tent-canopy wilds:camel-statue wilds:brass-lantern wilds:clay-rooster
      wilds:feast-table wilds:garden-swing wilds:farm-painting wilds:blooming-gramophone wilds:herb-spiral
    `,
    people: `
      baker teacher knitter beekeeper child bread class scarves honey picnic birthday-cake school-garden long-scarf honey-fair little-farm
    `,
    furniture: `
      sofa coffee-table tv-console plant-tall plant armchair accent-chair pouf desk chair bookshelf counter fridge island stool bed nightstand wardrobe rug-living
      rug-studio rug-bedroom floor-lamp picture-wide picture-tall picture-small mirror wall-clock radiator switch outlet screen computer
    `,
    house: `
      livingOffice kitchenBedroom officeKitchen livingBedroom garden-door win-living-west win-bedroom-south win-bedroom-east win-kitchen-east win-kitchen-north
      win-office-north win-office-west linen chalk oat mist butter apricot blush lavender sky mint sage clay slate oak honey ash walnut pale-tile terracotta grey-carpet
      blue-carpet rose-carpet limestone slate-stone
    `,
    events: `
      market delivery harvest gifts rush lucky
    `,
    chests: `
      garden-south-east garden-south-west garden-north-west garden-north-east garden-north lane-west-end lane-west lane-fence lane-parking forecourt-west forecourt-east
      contractor-corner park-walkway park-far-end park-west-end park-middle park-east brook-rock brook-pool brook-bridge brook-bank meadow-west meadow-corner pond-reeds
      pond-jetty brook-far-corner brook-oak pond-bench street-north street-verge
    `,
    wilds: `
      oasis camp hamlet pond grove train map lamps
    `,
    mosts: `
      rate:4 places:13 group:3 pace:4 stock:2 discount:5 hens-tool:1 hens-hold:7 hens-tap:9 cows-tool:1 cows-hold:7 cows-tap:9 sheep-tool:1 sheep-hold:7 sheep-tap:9
      machine-remote:1 animal-remote:1 tractor-speed:4 tractor-strength:3 depth:3 fame:4 clerk:3 chests:3 bag:6 bag-big:5 village:5 patience:4 hens:6 cows:5 sheep:6
      apple-tree:99 orange-tree:99 cherry-tree:99 blueberry-bush:99 raspberry-bush:99 beehive:3 beds:25 queue:12 line:10 pace-of-the-lane:6 slots:6 wait:5
    `,
  },
  // cornmeal, peanuts, the nut roaster and the snack maker, a baked potato, eight pieces for the yard
  2: {
    album: `
      grown:peanut barn:cornmeal barn:baked_potato barn:roasted_seeds barn:roasted_peanuts barn:roasted_corn barn:nut_mix barn:corn_puffs barn:peanut_puffs
      barn:cheese_rings garden:snack-cart garden:flower-barrow garden:bird-house garden:picnic-table garden:garden-gnome garden:lily-pond garden:garden-windmill
      garden:jar-lights
    `,
    crops: `
      peanut
    `,
    decor: `
      snack-cart flower-barrow bird-house picnic-table garden-gnome lily-pond garden-windmill jar-lights
    `,
    goods: `
      peanut cornmeal baked_potato roasted_seeds corn_puffs peanut_puffs roasted_peanuts roasted_corn cheese_rings nut_mix
    `,
    jobs: `
      mill:corn oven:baked_potato roaster:roasted_seeds roaster:roasted_peanuts roaster:roasted_corn roaster:nut_mix snacks:corn_puffs snacks:peanut_puffs
      snacks:cheese_rings
    `,
    places: `
      roaster snacks
    `,
  },
  // the old corner of the park (src/farm/corner.ts)
  3: {
    fields: `
      corner
    `,
  },
}

const words = (text = '') => text.split(/\s+/).filter(Boolean)

/** The records of a save that hold one entry for each id of a table: the ids are listed by their table. */
const BY_ID =
  /^(inv|got|goals|producers|machines|ladders|expansions|storage|skins|friends|layout\.places|layout\.stored|layout\.storedLooks|home\.shell\.(floors|paint|openings)|ledger\.days\[\]\.sold|wilds\.bag)\.[^.]+/

/** Every field of a save by its path: a list's items as one (`beds[].crop`), a record of ids as one (`inv.*`). */
function fieldsOf(v: unknown, at = ''): string[] {
  if (Array.isArray(v)) return [`${at}[]`, ...v.flatMap((x) => fieldsOf(x, `${at}[]`))]
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => fieldsOf(x, (at ? `${at}.${k}` : k).replace(BY_ID, '$1.*')))
  return [at]
}

/** A farm with something in every part a save writes only when there is something: friends, letters, a chapter's
 *  request, a neighbour in line, a race run. */
function fullSave(): unknown[] {
  const played = playedSave()
  const lines = [{ good: 'wool' as const, want: 4, have: 1 }]
  farm.story = { done: ['bread'], on: 'class', sent: false }
  farm.friends = { baker: { points: 9, told: 2 } }
  farm.mail = { waiting: [{ id: 'heart:baker:2', from: 'baker', prize: { item: 'log', n: 3 } }], read: [{ id: 'chapter:bread', from: 'baker' }] }
  farm.requests = [{ id: 1, lines, coins: 40, surprise: false, from: 'teacher', chapter: 'class' }]
  farm.orders[0] = { order: { id: 2, lines, coins: 40, surprise: false, from: 'baker' } }
  farm.special = { ...farm.special, order: { id: 3, lines, coins: 40, surprise: false } } as typeof farm.special
  farm.wilds.desert.run = { kind: 'train', seed: 5, found: [1], left: 20 }
  farm.wilds.bag = { mushroom: 2 }
  farm.wilds.spots = [{ at: '1,1' as never, crop: 'wheat', n: 2, t: 5 }]
  farm.wilds.picked = [{ at: '1,2' as never, left: 5 }]
  farm.wilds.taken = [{ at: '1,3' as never, left: 5 }]
  farm.wilds.houses[0] = { ask: { lines: [{ good: 'egg', want: 2 }], coins: 5, thing: { item: 'log', n: 1 }, wish: 0 }, left: 9 }
  farm.layout.decor[0].look = DECOR_PAINTS[0].id
  farm.layout.storedLooks = { lamp: [DECOR_PAINTS[0].id] }
  if (farm.visitors[0]) farm.visitors[0].who = 'baker'
  return [played, savedNow()]
}

/** Everything a save can hold now, from the game's own tables and the saves it writes. */
const now = (): Record<string, string[]> => ({
  fields: [...new Set(fullSave().flatMap((s) => fieldsOf(s)))],
  goods: PRODUCE.map((p) => p.id),
  crops: CROPS.map((c) => c.id),
  producers: [...PRODUCER_IDS],
  jobs: MACHINE_IDS.flatMap((m) => [...MACHINES[m].recipes, ...(RECIPES_BEFORE[m] ?? [])].map((r) => `${m}:${r.id}`)),
  expansions: [...EXPANSION_IDS],
  goals: [...GOAL_IDS],
  places: [...PLACE_IDS],
  land: [...PARCEL_IDS],
  decor: Object.keys(SHOP),
  looks: DECOR_PAINTS.map((p) => p.id),
  garments: GARMENTS.map((g) => g.id),
  skins: Object.entries(SKINS).flatMap(([tool, styles]) => Object.keys(styles).map((s) => `${tool}:${s}`)),
  paints: [...PAINT_IDS],
  album: [...PAGE_IDS, ...TILE_IDS],
  people: [...NEIGHBOUR_IDS, ...CHAPTER_IDS],
  furniture: [...PIECE_TYPES],
  house: [...OPENINGS.map((o) => o.id), ...PAINTS.map((p) => p.id), ...FLOORS.map((f) => f.id)],
  events: [...EVENT_IDS],
  chests: CHEST_SPOTS.map((s) => s.id),
  wilds: [...Object.keys(LANDMARK_NAMES), ...RUN_KINDS],
  // the most a save's number can be: an older game reads a higher one as its own most
  mosts: [
    ...Object.entries(LADDERS).map(([id, l]) => `${id}:${l.levels}`),
    ...PRODUCER_IDS.flatMap((id) => (PRODUCERS[id].herd ? [`${id}:${PRODUCERS[id].herd!.max}`] : [])),
    `beds:${BEDS.length}`,
    `queue:${QUEUE.max}`,
    `line:${QUEUE_LEVELS}`,
    `pace-of-the-lane:${PACE_LEVELS}`,
    `slots:${SLOT_LEVELS}`,
    `wait:${WAIT_LEVELS}`,
  ],
})

describe('everything a save can hold is listed with the shape it came with', () => {
  it('what is new raises SAVE_SHAPE, so no older game opens a farm that has it', () => {
    const listed = (group: string) => Object.values(KEPT).flatMap((row) => words(row[group]))
    const missing = Object.fromEntries(
      Object.entries(now())
        .map(([group, ids]) => [group, ids.filter((id) => !listed(group).includes(id)).join(' ')])
        .filter(([, ids]) => ids),
    )
    expect(missing, `new in the save: raise SAVE_SHAPE (src/farm/state/save.ts) to ${SAVE_SHAPE + 1} and list these in KEPT under ${SAVE_SHAPE + 1}`).toEqual({})
    expect(Math.max(...Object.keys(KEPT).map(Number)), 'the last number listed is the game’s own').toBe(SAVE_SHAPE)
  })
})

describe('a farm saved by a newer game', () => {
  const NOW = Date.UTC(2026, 11, 20, 12)
  const keyOf = (n: number) => (n === 1 ? '3d-home:farm:v1' : `3d-home:farm:v1:slot${n}`)
  /** Everything stored of a place: its farm, and what is kept beside it. */
  const stored = (n: number) => ['', ':prev', ':broken', ':stamp'].map((beside) => localStorage.getItem(keyOf(n) + beside))
  const newerSave = () => JSON.stringify({ ...OLD_SAVE, coins: 777, v: SAVE_SHAPE + 1, fromTomorrow: { gems: 3 }, time: NOW })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    localStorage.clear()
    switchSlot(1)
    resetFarm()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is never opened nor written over, with nothing beside it touched; the player is told to reload', () => {
    const text = newerSave()
    // (the newer game's own tab has it, and the copy of an older visit is beside it)
    localStorage.setItem(keyOf(2) + ':stamp', JSON.stringify({ by: 'a newer tab', n: 9, t: NOW }))
    localStorage.setItem(keyOf(2) + ':prev', JSON.stringify(OLD_SAVE))
    localStorage.setItem(keyOf(2), text)
    const as = stored(2)
    switchSlot(2)
    expect(saveState()).toMatchObject({ held: true, behind: false })
    // a new farm is played meanwhile, and not saved, however often the page is looked at again
    expect(farm.coins).toBe(START_COINS)
    farm.coins = 5
    saveFarm()
    lookAgain()
    saveFarm()
    expect(stored(2)).toEqual(as)
    expect([saveWords(), saveWords()]).toEqual(['Farm 2 was saved by a newer game: it is kept, reload to get it', null])
    // the saves list: a newer game's, with no older copy to put over it; its file is the farm as it is
    expect(slotSummary(2)).toMatchObject({ exists: true, broken: true, newer: true, copy: null })
    expect(restoreCopy(2).ok).toBe(false)
    expect(JSON.parse(exportSlot(2).text).save).toEqual(JSON.parse(text))
    // another farm played, and back: still as it was
    switchSlot(1)
    expect(saveState().held).toBe(false)
    switchSlot(2)
    saveFarm()
    expect(stored(2)).toEqual(as)
    // cleared by the player's own choice: the place is this game's again
    deleteSlot(2)
    expect(saveState().held).toBe(false)
    expect(JSON.parse(stored(2)[0]!)).toMatchObject({ v: SAVE_SHAPE, coins: START_COINS })
  })

  it('saved by another tab while this one plays it: this one stops, and shown again it holds the farm, not its own old one', async () => {
    startFrom({ ...OLD_SAVE, time: NOW })
    saveFarm()
    const n = currentSlot()
    localStorage.setItem(keyOf(n), newerSave())
    localStorage.setItem(keyOf(n) + ':stamp', JSON.stringify({ by: 'a newer tab', n: 99, t: NOW }))
    const as = stored(n)
    farm.coins = 5
    saveFarm()
    lookAgain()
    await vi.waitFor(() => expect(saveState()).toMatchObject({ held: true, behind: false }))
    lookAgain()
    saveFarm()
    expect(stored(n)).toEqual(as)
  })

  it('as a file is refused, the place it was meant for left as it is', () => {
    startFrom({ ...OLD_SAVE, time: NOW })
    saveFarm()
    const n = currentSlot()
    const as = stored(n)
    const got = importSlot(n, JSON.stringify({ kind: '3d-home-farm-save', version: 1, slot: 1, save: JSON.parse(newerSave()) }))
    expect(got).toEqual({ ok: false, error: 'That farm was saved by a newer game. Reload to get it, then load the file again.' })
    expect(stored(n)).toEqual(as)
    expect(farm.coins).toBe(OLD_SAVE.coins)
  })

  it('a save with no number, or one that is none, loads as ever, and is saved with this game’s', () => {
    for (const v of [undefined, SAVE_SHAPE, 0, -3, 'two', null, [9]]) {
      startFrom({ ...OLD_SAVE, v, time: NOW })
      expect([saveState().held, farm.coins], String(v)).toEqual([false, OLD_SAVE.coins])
      expect(savedNow().v).toBe(SAVE_SHAPE)
    }
  })
})
