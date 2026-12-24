import { vi } from 'vitest'
import {
  acceptOffer,
  addJob,
  buildBed,
  buy,
  buyLand,
  buyFromContractor,
  buyLadder,
  buyMarket,
  buyDecor,
  buyOffice,
  buyPiece,
  buySkin,
  buySlot,
  claimDaily,
  claimLevel,
  giftsWaiting,
  openGifts,
  sawLevel,
  collect,
  collectMachine,
  currentSlot,
  declineOffer,
  declineOrder,
  farm,
  fillOrder,
  fillPlace,
  fixBed,
  freeSpotFor,
  harvestBeds,
  moveBed,
  moveJob,
  movePiece,
  offerDaily,
  movePlace,
  orderAt,
  placeDecor,
  placeStored,
  plant,
  removeJob,
  resetFarm,
  saveFarm,
  sellToContractor,
  sellToManager,
  sendOrder,
  setDailyClock,
  setPlacePrice,
  spawnVisitor,
  storeDecor,
  storePiece,
  switchSlot,
  tick,
  upgradeStore,
  water,
  wearSkin,
} from './state'
import { unpaidCoins, xpAt } from './xp'
import { gladeAt, type CellId } from '../wilds/places'

/** The coins the levels reached since the level `paid` brought by themselves (src/farm/state.ts, arrive): what a count
 *  of coins leaves out to show what an action itself cost or paid (the XP it gave can reach a level). */
export const levelPay = (paid: number) => unpaidCoins({ points: xpAt(farm.xp.paid), paid })

// Saves for the unit tests (never part of the game): two written by the code before the tables, one played to, and the
// way the game starts from a save.

/** A farm as the code before the tables (PRODUCERS and MACHINES in src/farm/data.ts) saved it: the lemon tree, the nest,
 *  the cows and the sheep in fields of their own, the mill at work, the loom and the oven done. Written by that code;
 *  all of it but the house's furniture, which this does not touch. */
export const OLD_SAVE = {
  coins: 321,
  inv: {
    lettuce: 0,
    carrot: 0,
    strawberry: 0,
    tomato: 0,
    corn: 0,
    pumpkin: 0,
    wheat: 2,
    sugarcane: 0,
    lemon: 4,
    egg: 3,
    milk: 2,
    wool: 1,
    sugar: 1,
    flour: 1,
    cloth: 0,
    lemon_cake: 0,
    strawberry_cake: 0,
    carrot_cake: 0,
    pumpkin_pie: 0,
  },
  beds: [
    { built: true, crop: 'lettuce', growth: 20, water: 4.5, fixed: null },
    { built: true, crop: null, growth: 0, water: 0, fixed: null },
    { built: true, crop: null, growth: 0, water: 0, fixed: null },
    { built: true, crop: null, growth: 0, water: 0, fixed: null },
    ...Array.from({ length: 9 }, () => ({ built: false, crop: null, growth: 0, water: 0, fixed: null })),
  ],
  lemons: 5,
  lemonTimer: 12.5,
  eggs: 4,
  eggTimer: 17.25,
  hens: 4,
  cows: 3,
  milk: [2, 0, 3],
  milkTimer: [10.5, 44, 0.75],
  sheep: 3,
  wool: [1, 2, 0],
  woolTimer: [30.5, 0, 59],
  mill: { input: 'wheat', count: 5, progress: 7.5, output: null, ready: 0 },
  oven: { baking: null, progress: 0, ready: 'strawberry_cake' },
  loom: { count: 0, progress: 0, ready: 3 },
  sprinkler: false,
  compost: false,
  expansions: { east: false, west: false },
  queueLevel: 0,
  paceLevel: 0,
  started: true,
  planted: ['lettuce'],
  made: ['lettuce', 'egg', 'milk', 'flour'],
  stats: { harvested: 40, sold: 12, earned: 99, declined: 1, baked: 2 },
  layout: {
    places: {
      hens: { x: 11.6, z: 6.7, rot: 0 },
      cows: { x: 11.35, z: -2.9, rot: 0 },
      sheep: { x: -2.1, z: -10.45, rot: 0 },
      lemon: { x: -6.1, z: 10.3, rot: 0 },
      tree0: { x: -11.2, z: -10.2, rot: 0 },
      tree1: { x: 10.8, z: -10.6, rot: 0 },
      tree2: { x: -11.6, z: 9.6, rot: 0 },
    },
    land: [],
  },
  nextVisitorIn: 20,
  queue: [{ name: 'Omer', look: { shirt: '#5c8a4a', trousers: '#5a4636', skin: '#f1c7a5', hair: '#b9b2a8', hairStyle: 0, hat: false, height: 1.027828637076638 }, want: 'egg', qty: 2, offer: 5 }],
  time: 1794336190566,
}

/** The same code's save of a farm where everything else is the other way: the mill done, the oven baking, the loom at
 *  work, the tree and the nest full, two of four sheep with a full fleece. */
export const OLD_SAVE_2 = {
  ...OLD_SAVE,
  lemons: 8,
  lemonTimer: 29.5,
  eggs: 6,
  eggTimer: 39.5,
  hens: 6,
  cows: 1,
  milk: [0],
  milkTimer: [3],
  sheep: 4,
  wool: [2, 2, 1, 0],
  woolTimer: [0, 0, 12, 1.5],
  mill: { input: null, count: 0, progress: 0, output: 'sugar', ready: 4 },
  oven: { baking: 'carrot_cake', progress: 12.25, ready: null },
  loom: { count: 2, progress: 5.5, ready: 0 },
}

/** Saved just now: nothing grows on while it was away. */
export const justSaved = (save: object) => ({ ...save, time: Date.now() })

const slotKey = (n: number) => (n === 1 ? '3d-home:farm:v1' : `3d-home:farm:v1:slot${n}`)

/** Starts the farm from a save the way the page does: read from the browser's storage, then grown on for the time it
 *  was away. Switching to a slot loads it just so (slots 2 and 3 in turn: switching to the one being played does
 *  nothing). */
export function startFrom(save: string | object) {
  const n = currentSlot() === 2 ? 3 : 2
  localStorage.setItem(slotKey(n), typeof save === 'string' ? save : JSON.stringify(save))
  switchSlot(n)
}

/** The farm as the game saves it now. */
export function savedNow(): Record<string, unknown> {
  saveFarm()
  return JSON.parse(localStorage.getItem(slotKey(currentSlot()))!) as Record<string, unknown>
}

/** Math.random from a seed (mulberry32), for a farm played the same way every time. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A farm played for a while, as the game saves it: something in every part of the save. The east beds, the west field
 *  and two meadows bought, the lemon tree moved out onto one; three cows, three sheep, four hens; beds growing (two
 *  watered, the rest dry), two set to a crop, a staked-out one built; things sold, declined, harvested and baked; the
 *  machines' queues (the mill and the oven bought, the dairy and the kettle not): the oven's second cake done (the first
 *  collected), the loom's three rolls done, the mill a place bigger, a bag of flour done, wheat under way and cane
 *  waiting (a sheaf taken out again, the cane moved down); five
 *  buyers in a line of seven; the barn made bigger once, a building material or two kept; four orders on the board, one half filled, one sent (its crates out on the tractor) and one
 *  declined (a new one on its way); the pouf moved, a plant put away, a stool bought and stood in the kitchen, a plant
 *  bought and waiting in storage; XP from all of it, a level's coins claimed and more waiting; the manager's rate at its
 *  top and the shop bought, a place and a quicker pace more, four places stocked (one dearer), a shopper's coins in the
 *  till; the contractor's day: a log stack sold to him, one of his pieces bought, his price a step lower; the farm's
 *  decoration standing and in the store, a fruit tree and bush with fruit on them, the oven and a bed moved; a lucky draw
 *  kept and two events shown. The same every time (its buyers' looks and names, its orders, the contractor's pieces come from a seed). */
export function playedSave(): Record<string, unknown> {
  const random = vi.spyOn(Math, 'random').mockImplementation(seeded(7))
  try {
    resetFarm()
    farm.coins = 9000
    for (const u of ['east', 'west', 'cow', 'cow', 'sheep', 'hen', 'hen', 'compost', 'queue', 'queue', 'pace'] as const) buy(u)
    claimLevel()
    // the cows' tool (their herd is full), two of its skins bought and the first put on again (src/farm/skins.ts)
    buyLadder('cows-tool')
    buySkin('cows', 'b')
    buySkin('cows', 'c')
    wearSkin('cows', 'b')
    buildBed(4)
    buyLand('north')
    buyLand('east')
    movePlace('lemon', { x: 0, z: -19, rot: 1 })
    plant(0, 'lettuce')
    plant(1, 'carrot')
    plant(4, 'corn')
    plant(6, 'wheat')
    plant(9, 'strawberry')
    plant(10, 'pumpkin')
    fixBed(2, 'tomato')
    fixBed(7, 'sugarcane')
    tick(25)
    water(0)
    water(1)
    tick(25)
    harvestBeds([0])
    plant(0, 'tomato')
    collect('tree')
    collect('cows', 1)
    collect('sheep', 0)
    acceptOffer(spawnVisitor({ want: 'lettuce', qty: 2, offer: 9, queued: true }).id)
    declineOffer(spawnVisitor({ want: 'cloth', qty: 2, offer: 40, queued: true }).id)
    Object.assign(farm.inv, { flour: 3, sugar: 3, egg: 6, milk: 3, strawberry: 8, lemon: 4, wool: 3, wheat: 9, sugarcane: 2 })
    // the mill and the oven the farm's (bought in the edit mode's shop, as if long ago: nothing spent here); the dairy and
    // the jam kettle not bought
    farm.machines.mill.owned = true
    farm.machines.oven.owned = true
    addJob('oven', 'strawberry_cake')
    addJob('oven', 'lemon_cake')
    for (let k = 0; k < 3; k++) addJob('loom', 'wool')
    tick(36)
    collectMachine('oven')
    tick(31)
    buySlot('mill')
    addJob('mill', 'wheat')
    addJob('mill', 'wheat')
    addJob('mill', 'sugarcane')
    addJob('mill', 'wheat')
    removeJob('mill', 1)
    moveJob('mill', 2, 1)
    tick(5)
    water(1)
    water(9)
    spawnVisitor({ want: 'egg', qty: 2, offer: 5, queued: true })
    spawnVisitor({ want: 'milk', qty: 1, offer: 4, queued: true })
    spawnVisitor({ want: 'lemon_cake', qty: 1, offer: 60, queued: true })
    // the barn a level bigger, a material or two left; a fourth place on the order board; an order half filled, one
    // sent and one declined; the tractor out on its trip
    Object.assign(farm.inv, { brick: 2, plank: 1, nail: 1, iron: 1, log: 2 })
    upgradeStore('barn')
    buyOffice('slots')
    const half = orderAt(0)!
    farm.inv[half.lines[0].good] += 1
    fillOrder(0)
    for (const l of orderAt(1)!.lines) farm.inv[l.good] += l.want - l.have
    fillOrder(1)
    sendOrder(1)
    declineOrder(2)
    tick(6)
    // the manager: a sale, his rate to its top, the shop bought; two of the shop's ladders; four places stocked, a
    // shopper's two lettuces paid for in the till
    farm.inv.pumpkin = 3
    sellToManager('pumpkin')
    for (let k = 0; k < 4; k++) buyLadder('rate')
    buyMarket()
    buyLadder('places')
    buyLadder('pace')
    Object.assign(farm.inv, { lettuce: 9, carrot: 5, pumpkin: 2 })
    fillPlace(0, 'lettuce', 3)
    fillPlace(1, 'carrot', 2)
    fillPlace(2, 'pumpkin', 1)
    fillPlace(3, 'lettuce', 3)
    setPlacePrice(1, 150)
    farm.market.shelves[0].units -= 2
    farm.market.till = { coins: 6, goods: 2 }
    // the contractor's day: logs sold to him, a piece bought, a better deal
    sellToContractor('log')
    buyFromContractor(0)
    buyLadder('discount')
    movePiece('pouf', { x: -1.5, z: 1.5, rot: 0 })
    storePiece('plant-studio')
    buyPiece('stool')
    placeStored('stool', freeSpotFor('stool', 'kitchen')!)
    buyPiece('plant')
    // the farm's decoration: a fence of two sections and a lamp standing, a lamp put away into the store and a path
    // bought and waiting there; an apple tree with apples on it and a raspberry bush (both off the lawn the kitchen
    // lane's stations stand on: where the game is tested every machine stands); the oven moved out onto the free
    // land where the house stood, turned; a bed moved with its corn
    for (const kind of ['fence', 'fence', 'lamp', 'lamp', 'path', 'apple-tree', 'raspberry-bush'] as const) buyDecor(kind)
    placeDecor('fence', { x: 2, z: -3, rot: 0 })
    placeDecor('fence', { x: 4, z: -3, rot: 0 })
    storeDecor(placeDecor('lamp', { x: 1, z: -1, rot: 0 }).id!)
    placeDecor('lamp', { x: 5.5, z: -1, rot: 0 })
    placeDecor('apple-tree', { x: 3, z: 5, rot: 1 })
    placeDecor('raspberry-bush', { x: 6.5, z: -4.5, rot: 0 })
    tick(85)
    movePlace('oven', { x: 2, z: 2, rot: 1 })
    moveBed(4, { x: 6, z: 3, rot: 1 })
    // the level's gifts: the newest box of the level opened out of turn, the older ones left waiting, the level's
    // arrival told (src/farm/gifts.ts)
    const waiting = giftsWaiting()
    openGifts(waiting.slice(-1))
    sawLevel()
    // the daily gift: claimed two days in a row (the second day's opened by itself), a streak of two
    setDailyClock(() => Date.UTC(2026, 10, 8, 12))
    claimDaily()
    setDailyClock(() => Date.UTC(2026, 10, 9, 12))
    offerDaily()
    claimDaily()
    setDailyClock(null)
    // the house bought, and the player back on the farm (the two maps)
    farm.apartment.owned = true
    farm.place = 'farm'
    // the week's events: last Saturday's lucky draw, and two events the news has shown (src/farm/events.ts)
    farm.events = { draw: { day: '2026-11-14', goods: ['tomato', 'lemon_cake'] }, seen: ['lucky@2026-11-14', 'market@2026-11-16'] }
    return savedNow()
  } finally {
    random.mockRestore()
    setDailyClock(null)
  }
}

/** The places of the wild country near its gate. */
export const WILD_CELLS = Array.from({ length: 441 }, (_, k): CellId => `${(k % 21) - 10},${Math.floor(k / 21) - 10}`)
/** The first of them that have a glade. */
export const GLADES = WILD_CELLS.filter((c) => gladeAt(c)).slice(0, 14)

/** The played farm (`playedSave`) with what came after it: a special order on the board, loaded and ready to drive; the
 *  treasure map at its top, all four chests a few seconds away (any time that passes makes them appear, each at a spot
 *  of its own); behind the old gates a ripe glade, a bag partly full, a villager asking for what the farm has, the
 *  caravan ready. */
export function richSave(): Record<string, unknown> {
  const played = playedSave()
  return {
    ...played,
    special: {
      next: 0,
      sent: 0,
      order: {
        coins: 90,
        surprise: false,
        lines: [
          { good: 'lettuce', want: 2, have: 2 },
          { good: 'wheat', want: 1, have: 1 },
        ],
      },
    },
    chests: { at: [], wait: [1, 2, 3, 4], last: null, opened: 0 },
    ladders: { ...(played.ladders as object), chests: 3, village: 2 },
    wilds: {
      bag: { carrot: 6, mushroom: 2 },
      spots: [{ at: GLADES[0], crop: 'tomato', n: 4, t: 7200 }],
      houses: [{ ask: { lines: [{ good: 'lettuce', want: 1 }], coins: 30, thing: { item: 'brick', n: 2 } }, left: 5000 }],
    },
  }
}
