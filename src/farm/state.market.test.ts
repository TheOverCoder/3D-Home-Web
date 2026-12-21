// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { insideWalkIn } from '../data/buildings'
import { BAYS, BROWSE_SPOTS, CLERK_POST, GONDOLAS, HALL, LOT, MANAGER_SPOT, PAY_SPOT } from '../data/market'
import { useHome } from '../store'
import { LADDERS, MANAGER, SELLABLE, SHOP, WALK_Z, XP_FOR, produceById } from './data'
import { MAX_PLACES, buyChance, clerkEvery, ladderPrice, managerPay, managerPct, shopperEvery, shoppersAtOnce, unitPrice } from './market'
import {
  MOST_INSIDE,
  MOST_SHOPPERS,
  awayNews,
  buyLadder,
  buyMarket,
  cameBack,
  clerkNow,
  emptyPlace,
  farm,
  fillFree,
  fillPlace,
  freePlaces,
  freePlan,
  holdsNow,
  ladderOpen,
  managerNow,
  managerPays,
  marketFill,
  resetFarm,
  restockPlaces,
  sellAllToManager,
  sellToManager,
  setPlaceGood,
  setPlacePrice,
  setRandom,
  shoppersNow,
  spareOf,
  stockShelves,
  stockShort,
  switchSlot,
  takeTill,
  tick,
  tillReady,
  unlockAll,
  wanted,
  weighGoods,
} from './state'
import { levelPay, savedNow, seeded, startFrom } from './testSaves'
import { xpForSale } from './xp'

// The supermarket in play (src/farm/state.ts; its rules in src/farm/market.ts): the manager buys what you sell him at
// his rate until you buy the shop from him; then your shelves, the shoppers who come and buy on the farm's dice, and the
// till you take.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  setRandom(() => 0.99)
})
afterEach(() => setRandom(null))

/** The manager's rate to its top and the shop bought. */
function ownShop() {
  farm.coins = 100_000
  for (let k = 0; k < LADDERS.rate.levels; k++) expect(buyLadder('rate')).toBe(true)
  expect(buyMarket()).toBe(true)
}
/** Plays on in frames of a quarter second. */
const play = (seconds: number) => {
  for (let t = 0; t < seconds; t += 0.25) tick(0.25)
}

describe('the manager', () => {
  it('buys the whole stack of a good at his rate, rounded down, as a sale (coins, the stats, XP)', () => {
    farm.inv.lettuce = 5
    const before = { ...farm.stats, coins: farm.coins, xp: farm.xp.points }
    const pay = managerPay(produceById('lettuce').price, 5, MANAGER.pct)
    expect(pay).toBe(3)
    expect(managerPays('lettuce')).toBe(3)
    expect(sellToManager('lettuce')).toBe(3)
    expect([farm.inv.lettuce, farm.coins, farm.stats.sold, farm.stats.earned, farm.xp.points]).toEqual([0, before.coins + 3, before.sold + 5, before.earned + 3, before.xp + xpForSale(3)])
    // a sale that would pay nothing is no sale; a building material is not his
    farm.inv.carrot = 1
    expect(sellToManager('carrot')).toBe(0)
    expect(farm.inv.carrot).toBe(1)
    farm.inv.brick = 9
    expect([managerPays('brick'), sellToManager('brick'), farm.inv.brick]).toEqual([0, 0, 9])
  })

  it('sells him everything he pays for at a press: one word, each good its own sale', () => {
    Object.assign(farm.inv, { lettuce: 5, pumpkin: 3, carrot: 1, brick: 4 })
    const xp = farm.xp.points
    const each = [managerPays('lettuce'), managerPays('pumpkin')]
    const coins = each[0] + each[1]
    expect(sellAllToManager()).toBe(coins)
    expect([farm.inv.lettuce, farm.inv.pumpkin, farm.inv.carrot, farm.inv.brick]).toEqual([0, 0, 1, 4])
    expect(farm.xp.points - xp).toBe(xpForSale(each[0]) + xpForSale(each[1]))
    expect(useHome.getState().toast?.text).toBe(`+ ${coins} coins · 8 goods to the manager`)
    expect(sellAllToManager()).toBe(0)
  })

  it('his rate climbs in steps of its ladder; at its top the shop is for sale, and he walks out once it is yours', () => {
    farm.coins = 100_000
    expect(buyMarket()).toBe(false) // not for sale below his top rate
    for (let k = 0; k < LADDERS.rate.levels; k++) {
      expect(ladderOpen('rate')).toBe(true)
      const coins = farm.coins
      const paid = farm.xp.paid
      expect(buyLadder('rate')).toBe(true)
      // (what it cost: a level its XP reached brought coins of its own)
      expect(coins - (farm.coins - levelPay(paid))).toBe(ladderPrice('rate', k))
    }
    expect([ladderOpen('rate'), buyLadder('rate'), managerPct(farm.ladders.rate)]).toEqual([false, false, 40])
    // the shop's own ladders wait for the shop
    expect(['places', 'group', 'pace'].map((id) => ladderOpen(id as 'places'))).toEqual([false, false, false])
    expect(managerNow()).toMatchObject({ x: MANAGER_SPOT.x, z: MANAGER_SPOT.z, walking: false })
    const xp = farm.xp.points
    const coins = farm.coins
    const paid = farm.xp.paid
    expect(buyMarket()).toBe(true)
    // (what it cost: the level its XP reached brought coins of its own)
    expect([farm.market.owned, coins - (farm.coins - levelPay(paid)), farm.xp.points - xp]).toEqual([true, MANAGER.shopPrice, XP_FOR.shop])
    expect(buyMarket()).toBe(false)
    // he waves, then goes; he buys no more
    expect(managerNow()).toMatchObject({ pose: 'stand' })
    tick(0.5)
    expect(managerNow()?.pose).toBe('wave')
    play(4)
    expect(managerNow()?.walking).toBe(true)
    play(60)
    expect(managerNow()).toBeNull()
    farm.inv.pumpkin = 3
    expect(sellToManager('pumpkin')).toBe(0)
    expect(['places', 'group', 'pace', 'rate'].map((id) => ladderOpen(id as 'places'))).toEqual([true, true, true, false])
  })

  it('a shop bought is yours on a reload: he is gone, nobody walks', () => {
    ownShop()
    startFrom(savedNow())
    expect([farm.market.owned, managerNow(), shoppersNow().length]).toEqual([true, null, 0])
    switchSlot(1)
  })
})

describe('your shelves', () => {
  beforeEach(ownShop)

  it('a place takes up to three of one good from the silo or the barn; its good changes only once it is empty; only open places', () => {
    farm.inv.lettuce = 5
    expect(fillPlace(0, 'lettuce', 2)).toBe(2)
    expect(fillPlace(0, 'lettuce', 3)).toBe(1) // three at most
    expect(farm.inv.lettuce).toBe(2)
    farm.inv.carrot = 4
    expect(fillPlace(0, 'carrot', 1)).toBe(0)
    expect(fillPlace(SHOP.places, 'carrot', 1)).toBe(0) // not open yet
    expect(fillPlace(1, 'brick' as 'carrot', 1)).toBe(0) // not a good that sells
    expect(fillPlace(1, 'carrot', 9)).toBe(3)
    expect(farm.market.shelves.slice(0, 2)).toEqual([
      { good: 'lettuce', units: 3, pct: SHOP.pct.start },
      { good: 'carrot', units: 3, pct: SHOP.pct.start },
    ])
    expect(buyLadder('places')).toBe(true)
    expect(fillPlace(SHOP.places, 'carrot', 1)).toBe(1)
  })

  it('emptying puts the units back even past full and frees the place; a price snaps to its range and step', () => {
    farm.inv.egg = 3
    fillPlace(0, 'egg', 3)
    farm.inv.milk = 200 // the barn full
    expect(emptyPlace(0)).toBe(3)
    expect([farm.inv.egg, farm.market.shelves[0].good, farm.market.shelves[0].units]).toEqual([3, null, 0])
    for (const [pct, set] of [
      [147, 150],
      [5, SHOP.pct.min],
      [1e9, SHOP.pct.max],
      [NaN, SHOP.pct.start],
    ]) {
      setPlacePrice(0, pct)
      expect(farm.market.shelves[0].pct, String(pct)).toBe(set)
    }
  })

  it('restocking: five lettuces over three sold-out places fill three and two', () => {
    for (let k = 0; k < 3; k++) Object.assign(farm.market.shelves[k], { good: 'lettuce', units: 0 })
    farm.inv.lettuce = 5
    expect(restockPlaces([0, 1, 2])).toBe(5)
    expect(farm.market.shelves.slice(0, 3).map((s) => s.units)).toEqual([3, 2, 0])
    expect(farm.inv.lettuce).toBe(0)
    // a place never set is not restocked
    expect(restockPlaces([3, 4])).toBe(0)
  })
})

describe('running your shop in few presses', () => {
  beforeEach(ownShop)

  it('choosing a good sets the place and stocks it at once; another good sends the old units back first; the price stays', () => {
    farm.inv.lettuce = 5
    farm.inv.carrot = 2
    setPlacePrice(0, 150)
    expect(setPlaceGood(0, 'lettuce')).toBe(3)
    expect(farm.market.shelves[0]).toEqual({ good: 'lettuce', units: 3, pct: 150 })
    expect(farm.inv.lettuce).toBe(2)
    // the same good again tops it up (here: full already)
    expect(setPlaceGood(0, 'lettuce')).toBe(0)
    // another good: the three lettuces go back, the two carrots go up
    expect(setPlaceGood(0, 'carrot')).toBe(2)
    expect(farm.market.shelves[0]).toEqual({ good: 'carrot', units: 2, pct: 150 })
    expect([farm.inv.lettuce, farm.inv.carrot]).toEqual([5, 0])
    // none in the stores: the place is set and waits for its good
    expect(setPlaceGood(1, 'milk')).toBe(0)
    expect(farm.market.shelves[1]).toMatchObject({ good: 'milk', units: 0 })
    // not an open place, not a good that sells
    expect(setPlaceGood(SHOP.places, 'lettuce')).toBe(0)
    expect(setPlaceGood(2, 'brick' as 'carrot')).toBe(0)
    expect(farm.market.shelves[2].good).toBeNull()
    expect(freePlaces()).toBe(1)
  })

  it('stock the shelves: every place short of its own good, in one press, as far as the stores go; its count is told first', () => {
    farm.ladders.places = 2
    const set = (k: number, good: 'lettuce' | 'egg' | 'milk', units: number) => Object.assign(farm.market.shelves[k], { good, units })
    set(0, 'lettuce', 0)
    set(1, 'egg', 2)
    set(2, 'lettuce', 1)
    set(3, 'milk', 0)
    farm.inv.lettuce = 4
    farm.inv.egg = 9
    expect(stockShort()).toEqual({ places: 3, units: 5 })
    expect(stockShelves()).toBe(5)
    expect(farm.market.shelves.slice(0, 5).map((s) => s.units)).toEqual([3, 3, 2, 0, 0])
    expect([farm.inv.lettuce, farm.inv.egg]).toEqual([0, 8])
    expect(stockShort()).toEqual({ places: 0, units: 0 })
    expect(stockShelves()).toBe(0)
  })

  it('fill the free places: each takes the good the farm can spare most of, what the orders and the buyers want stays', () => {
    farm.ladders.places = 2
    farm.visitors.length = 0
    for (const g of SELLABLE) farm.inv[g] = 0
    Object.assign(farm.market.shelves[1], { good: 'egg', units: 0 })
    farm.inv.lettuce = 7
    farm.inv.carrot = 3
    farm.inv.milk = 2
    // a buyer at the gate wants two of the carrots
    farm.visitors.push({ phase: 'queued', want: 'carrot', qty: 2 } as unknown as (typeof farm.visitors)[number])
    expect(spareOf('carrot')).toBe(1)
    expect(freePlan()).toEqual([
      { place: 0, good: 'lettuce', units: 3 },
      { place: 2, good: 'lettuce', units: 3 },
      { place: 3, good: 'milk', units: 2 },
      { place: 4, good: 'lettuce', units: 1 },
    ])
    expect(fillFree()).toBe(4)
    expect(farm.market.shelves.slice(0, 5).map((s) => [s.good, s.units])).toEqual([
      ['lettuce', 3],
      ['egg', 0],
      ['lettuce', 3],
      ['milk', 2],
      ['lettuce', 1],
    ])
    // the carrots: one to spare, and no free place left for it
    expect([farm.inv.lettuce, farm.inv.carrot, farm.inv.milk]).toEqual([0, 3, 0])
    expect(freePlan()).toEqual([])
    expect(fillFree()).toBe(0)
    farm.visitors.length = 0
  })
})

describe("the shop's late upgrades", () => {
  beforeEach(ownShop)
  afterEach(() => unlockAll(true))

  it('each waits for its level, then for its coins; none before the shop is yours', () => {
    unlockAll(false)
    for (const id of ['depth', 'fame', 'clerk'] as const) {
      expect(ladderOpen(id), id).toBe(false)
      expect(buyLadder(id), id).toBe(false)
    }
    // (the shop's first three ask no level)
    expect(ladderOpen('places')).toBe(true)
    unlockAll(true)
    for (const id of ['depth', 'fame', 'clerk'] as const) {
      expect(ladderOpen(id), id).toBe(true)
      farm.coins = ladderPrice(id, 0) - 1
      expect(buyLadder(id), id).toBe(false)
      farm.coins = ladderPrice(id, 0)
      expect(buyLadder(id), id).toBe(true)
      expect(farm.coins).toBe(0)
    }
    resetFarm()
    farm.coins = 1e6
    for (const id of ['depth', 'fame', 'clerk'] as const) expect(buyLadder(id), id).toBe(false)
  })

  it('deeper shelves: a place takes one more a step, by every way of stocking', () => {
    farm.inv.lettuce = 40
    expect(fillPlace(0, 'lettuce', 9)).toBe(3)
    expect(buyLadder('depth')).toBe(true)
    expect(holdsNow()).toBe(4)
    expect(restockPlaces([0])).toBe(1)
    expect(buyLadder('depth')).toBe(true)
    expect(buyLadder('depth')).toBe(true)
    expect(holdsNow()).toBe(6)
    expect(fillPlace(0, 'lettuce', 9)).toBe(2)
    expect(setPlaceGood(1, 'lettuce')).toBe(6)
    expect(fillFree()).toBe(1)
    expect(farm.market.shelves.slice(0, 3).map((s) => s.units)).toEqual([6, 6, 6])
    expect((savedNow().market as typeof farm.market).shelves[0].units).toBe(6)
  })

  it('a name in town: shoppers take a dearer unit they would have left', () => {
    farm.inv.lettuce = 3
    fillPlace(0, 'lettuce', 3)
    setPlacePrice(0, 150)
    // a roll between the chance without the name and with all of it
    setRandom(() => (buyChance(150) + buyChance(150, LADDERS.fame.levels)) / 2)
    farm.market.nextIn = 0
    play(60)
    expect(farm.market.shelves[0].units).toBe(3)
    farm.ladders.fame = LADDERS.fame.levels
    farm.market.nextIn = 0
    play(60)
    expect(farm.market.shelves[0].units).toBe(0)
    expect(farm.market.till).toEqual({ coins: 3 * unitPrice(produceById('lettuce').price, 150), goods: 3 })
  })

  it('the shop assistant fills the emptiest place from the stores, one a round, and leaves what the orders want; no XP', () => {
    farm.visitors.length = 0
    farm.ladders.places = 1
    Object.assign(farm.market.shelves[0], { good: 'lettuce', units: 1 })
    Object.assign(farm.market.shelves[1], { good: 'egg', units: 0 })
    Object.assign(farm.market.shelves[2], { good: 'milk', units: 0 })
    // plenty of lettuce and eggs (whatever the board's orders ask meanwhile); three milk, and a buyer who wants three
    farm.visitors.push({ phase: 'queued', want: 'milk', qty: 3 } as unknown as (typeof farm.visitors)[number])
    farm.inv.lettuce = 500
    farm.inv.egg = 500
    farm.inv.milk = 3
    expect(spareOf('milk')).toBe(0)
    // nobody buys meanwhile
    setRandom(() => 0.9999)
    expect(clerkNow()).toBeNull()
    expect(buyLadder('clerk')).toBe(true)
    const xp = farm.xp.points
    expect(clerkNow()).toMatchObject({ x: CLERK_POST.x, z: CLERK_POST.z, walking: false })
    // he starts at once: the sold-out eggs first
    tick(0.25)
    expect(farm.market.shelves.slice(0, 3).map((s) => s.units)).toEqual([1, 3, 0])
    expect(farm.market.clerkIn).toBe(clerkEvery(1))
    expect(farm.inv.egg).toBe(497)
    // a round later the lettuce; the milk stays for the buyer, and then he has nothing to do
    play(clerkEvery(1) - 1)
    expect(farm.market.shelves[0].units).toBe(1)
    play(2)
    expect(farm.market.shelves.slice(0, 3).map((s) => s.units)).toEqual([3, 3, 0])
    play(3 * clerkEvery(1))
    expect(farm.market.shelves.slice(0, 3).map((s) => s.units)).toEqual([3, 3, 0])
    expect([farm.inv.lettuce, farm.inv.milk, farm.market.clerkIn]).toEqual([498, 3, 0])
    expect(farm.xp.points).toBe(xp)
    // the buyer gone and milk to spare: he goes at once (he waited at 0)
    farm.visitors.length = 0
    farm.inv.milk = wanted('milk') + 3
    tick(0.25)
    expect(farm.market.shelves[2].units).toBe(3)
    // a quicker assistant never waits longer than his new round
    expect(buyLadder('clerk')).toBe(true)
    expect(farm.market.clerkIn).toBeLessThanOrEqual(clerkEvery(2))
  })

  it('he walks to the place he fills and back to his post, between the shelves, never through one', () => {
    farm.ladders.places = LADDERS.places.levels
    farm.ladders.clerk = 3
    setRandom(() => 0.9999)
    farm.inv.lettuce = 500
    for (let k = 0; k < BAYS.length; k++) {
      farm.market.shelves.forEach((s) => Object.assign(s, { good: 'lettuce', units: holdsNow() }))
      farm.market.shelves[k].units = 0
      farm.market.clerkIn = 0
      tick(0.25)
      expect(farm.market.shelves[k].units, `place ${k}`).toBe(holdsNow())
      let reached = false
      for (let t = 0; t < clerkEvery(3) - 1; t += 0.25) {
        tick(0.25)
        const c = clerkNow()!
        expect(c.x > HALL.x0 + 0.2 && c.x < HALL.x1 - 0.2 && c.z > HALL.z0 + 0.2 && c.z < HALL.z1 - 0.2, `place ${k}: in the hall`).toBe(true)
        for (const g of GONDOLAS)
          expect(c.x > g.x0 - 0.25 && c.x < g.x1 + 0.25 && c.z > g.z0 - 0.25 && c.z < g.z1 + 0.25, `place ${k}: clear of the shelves at ${c.x.toFixed(2)}, ${c.z.toFixed(2)}`).toBe(false)
        if (c.pose === 'browse' && !c.walking) {
          reached = true
          expect(Math.hypot(c.x - BAYS[k].x, c.z - BAYS[k].z), `place ${k}: at it`).toBeLessThan(0.7)
        }
      }
      expect(reached, `place ${k}: he got there`).toBe(true)
      expect(clerkNow(), `place ${k}: back`).toMatchObject({ x: CLERK_POST.x, z: CLERK_POST.z, walking: false })
    }
  })

  it('while you are away he keeps the shelves stocked: more sells than the shelves held, and the card counts it', () => {
    farm.ladders.clerk = 3
    farm.visitors.length = 0
    farm.inv.lettuce = wanted('lettuce') + 30
    fillPlace(0, 'lettuce', 3)
    // dice 0: every shopper takes everything
    setRandom(() => 0)
    const r = cameBack(3600)!
    // (a buyer or an order that came meanwhile may keep a lettuce or two back)
    expect(farm.market.till.goods).toBeGreaterThan(20)
    expect(r.shop?.goods).toBe(farm.market.till.goods)
  })
})

describe('shoppers and the till', () => {
  beforeEach(ownShop)

  it('the countdown holds at 0 while the shelves are empty; stocked, a visit comes at once and buys (dice 0: everything)', () => {
    play(SHOP.every + 5)
    expect([farm.market.nextIn, shoppersNow().length]).toEqual([0, 0])
    farm.inv.lettuce = 3
    fillPlace(0, 'lettuce', 3)
    setPlacePrice(0, 150)
    setRandom(() => 0)
    tick(0.1)
    expect(shoppersNow().length).toBe(shoppersAtOnce(0))
    expect(farm.market.nextIn).toBeCloseTo(shopperEvery(0), 0)
    // they walk in from a lane end to a browse spot, browse, and only then buy; what they bought is in the till as they
    // set off to pay at the counter; then they leave
    expect(shoppersNow()[0].walking).toBe(true)
    const till = { coins: 3 * unitPrice(produceById('lettuce').price, 150), goods: 3 }
    const seen = new Set<string>()
    for (let t = 0; t < 200 && shoppersNow().length; t += 0.25) {
      tick(0.25)
      const p = shoppersNow()[0]
      if (!p) break
      if (p.pose === 'browse') expect(farm.market.till.coins).toBe(0)
      if (p.pose === 'pay') {
        expect([p.x, p.z]).toEqual([PAY_SPOT.x, PAY_SPOT.z])
        expect(farm.market.till).toEqual(till)
      }
      seen.add(p.pose)
    }
    expect([...seen].sort()).toEqual(['browse', 'pay', 'stand'])
    expect(shoppersNow().length).toBe(0)
    expect(farm.market.shelves[0]).toEqual({ good: 'lettuce', units: 0, pct: 150 })
  })

  /** A long run at these ladder steps (the dice seeded, the shelves kept full): how many shoppers came, against how
   *  many the ladders say; the most about at once; whether two ever browsed at one spot at once. */
  function longRun(group: number, pace: number, seconds = 3600) {
    resetFarm()
    ownShop()
    for (let k = 0; k < group; k++) buyLadder('group')
    for (let k = 0; k < pace; k++) buyLadder('pace')
    marketFill('lettuce')
    setRandom(seeded(group * 10 + pace + 1))
    const came = new Set<number>()
    let most = 0
    let shared = false
    const spots = new Set<number>()
    for (let t = 0; t < seconds; t += 0.25) {
      tick(0.25)
      const now = shoppersNow()
      most = Math.max(most, now.length)
      const browsing = now.filter((p) => p.pose === 'browse').map((p) => BROWSE_SPOTS.findIndex((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1e-6))
      if (new Set(browsing).size < browsing.length) shared = true
      for (const k of browsing) spots.add(k)
      for (const p of now) came.add(p.id)
      for (const sh of farm.market.shelves) sh.units = SHOP.units
    }
    const nominal = (seconds / shopperEvery(pace)) * shoppersAtOnce(group)
    return { share: came.size / nominal, most, shared, spots: spots.size }
  }

  it('shoppers come at the pace the ladders say, each browsing at a spot nobody else is at, never more about than the crowd has places for', () => {
    for (const [group, pace] of [
      [0, 0],
      [0, 4],
      [1, 4],
      [3, 0],
      [3, 3],
      [2, 4],
      [LADDERS.group.levels, LADDERS.pace.levels],
    ]) {
      const r = longRun(group, pace)
      const at = `group ${group}, pace ${pace}`
      expect(r.share, at).toBeGreaterThan(0.97)
      expect(r.share, at).toBeLessThan(1.03)
      expect(r.most, at).toBeLessThanOrEqual(MOST_SHOPPERS)
      expect(r.shared, at).toBe(false)
    }
  })

  it('a busier shop works at once: its next visit no later than its new wait', () => {
    farm.coins = 100_000
    expect(farm.market.nextIn).toBe(SHOP.every)
    expect(buyLadder('pace')).toBe(true)
    expect(farm.market.nextIn).toBe(shopperEvery(1))
  })

  it('the till: on the compass with its coins once it holds enough, or the shelves are empty; taking it is a sale', () => {
    expect(tillReady()).toBeNull()
    farm.inv.lettuce = 1
    fillPlace(0, 'lettuce', 1)
    farm.market.till = { coins: SHOP.readyAt - 1, goods: 20 }
    expect(tillReady()).toBeNull()
    farm.market.till.coins = SHOP.readyAt
    expect(tillReady()).toEqual({ item: 'coin', count: SHOP.readyAt })
    farm.market.till.coins = 7
    emptyPlace(0)
    expect(tillReady()).toEqual({ item: 'coin', count: 7 })
    const before = { coins: farm.coins, sold: farm.stats.sold, earned: farm.stats.earned, xp: farm.xp.points }
    expect(takeTill()).toBe(7)
    expect([farm.coins - before.coins, farm.stats.sold - before.sold, farm.stats.earned - before.earned, farm.xp.points - before.xp]).toEqual([7, 20, 7, xpForSale(7)])
    expect([farm.market.till, tillReady(), takeTill()]).toEqual([{ coins: 0, goods: 0 }, null, 0])
  })

  it('while you are away the visits go on with the same rolls: the card tells what sold and the coins in the till', () => {
    farm.coins = 100_000
    buyLadder('group')
    marketFill('pumpkin')
    farm.market.nextIn = 10
    setRandom(() => 0)
    const r = cameBack(15)!
    // one visit of two: the first takes everything
    expect(r.shop).toEqual({ goods: MAX_PLACES * SHOP.units, coins: MAX_PLACES * SHOP.units * produceById('pumpkin').price })
    expect(awayNews(r)).toBe(true)
    expect(shoppersNow().length).toBe(0)
    expect(farm.market.nextIn).toBe(shopperEvery(0) - 5)
    // nothing on the shelves: nothing sold, no line on the card, the countdown waits at 0
    const quiet = cameBack(3600)!
    expect([quiet.shop, farm.market.nextIn]).toEqual([null, 0])
  })

  it('shoppers inside are not kept: on a reload they are gone, what they bought already in the till', () => {
    marketFill('egg')
    farm.market.nextIn = 0
    setRandom(() => 0)
    tick(0.1)
    expect(shoppersNow().length).toBeGreaterThan(0)
    startFrom(savedNow())
    expect(shoppersNow().length).toBe(0)
    switchSlot(1)
  })

  it('goods on the shelves and coins in the till keep a farm from being stuck (no neighbour leaves coins)', () => {
    farm.coins = 0
    farm.inv.egg = 1
    fillPlace(0, 'egg', 1)
    tick(0.1)
    expect(farm.coins).toBe(0)
    emptyPlace(0)
    farm.inv.egg = 0
    farm.market.till = { coins: 3, goods: 1 }
    tick(0.1)
    expect(farm.coins).toBe(0)
    farm.market.till = { coins: 0, goods: 0 }
    tick(0.1)
    expect(farm.coins).toBe(6)
  })
})

describe('the market at its fullest, for measuring what it draws (marketFill)', () => {
  it('every place open and full of one good; or, mixed, a different good each, the heaviest to draw', () => {
    marketFill('corn')
    expect(farm.market.shelves.every((sh) => sh.good === 'corn' && sh.units === SHOP.units)).toBe(true)
    expect(farm.ladders.places).toBe(LADDERS.places.levels)
    // weighed by the scene: the heaviest, heaviest first (as many as there are places; past the goods there are, corn)
    weighGoods((ids) => Object.fromEntries(ids.map((id, k) => [id, k])))
    marketFill('corn', { mixed: true })
    expect(farm.market.shelves.map((sh) => sh.good)).toEqual(Array.from({ length: MAX_PLACES }, (_, k) => [...SELLABLE].reverse()[k] ?? 'corn'))
    expect(farm.market.shelves.every((sh) => sh.units === SHOP.units)).toBe(true)
  })

  it('with shoppers: as many as the crowd has places for, standing still — as many inside as ever are in play, the rest on the lane in front', () => {
    marketFill('corn', { shoppers: true })
    const people = shoppersNow()
    expect(people.length).toBe(MOST_SHOPPERS)
    const inside = people.filter((p) => insideWalkIn(p.x, p.z))
    expect(inside.length).toBe(MOST_INSIDE)
    // the browse spots first, then the counters
    BROWSE_SPOTS.slice(0, MOST_INSIDE).forEach((b) => expect(inside).toContainEqual(expect.objectContaining({ x: b.x, z: b.z, pose: 'browse' })))
    if (MOST_INSIDE > BROWSE_SPOTS.length) expect(inside).toContainEqual(expect.objectContaining({ x: PAY_SPOT.x, z: PAY_SPOT.z, pose: 'pay' }))
    // the rest walking the lane in front of the market
    for (const p of people.filter((q) => !insideWalkIn(q.x, q.z))) {
      expect(p.z).toBe(WALK_Z)
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(LOT[0].x1)
    }
    // nobody on top of anybody
    for (const a of people) for (const b of people) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(0.6 - 1e-9)
    const where = people.map((p) => [p.x, p.z, p.heading])
    // they stay put, and no visit comes past them
    setRandom(() => 0)
    for (let t = 0; t < 120; t += 0.5) tick(0.5)
    expect(shoppersNow().map((p) => [p.x, p.z, p.heading])).toEqual(where)
    // until the shop is filled without them
    marketFill('corn')
    expect(shoppersNow().length).toBe(0)
  })

  it('quiet: the shelves stocked, nobody about and no visit coming however long, until the shop is filled without it', () => {
    setRandom(() => 0)
    marketFill('corn')
    farm.market.nextIn = 0
    tick(0.1)
    expect(shoppersNow().length).toBeGreaterThan(0)
    marketFill('corn', { quiet: true })
    expect(shoppersNow().length).toBe(0)
    for (let t = 0; t < 600; t += 0.5) tick(0.5)
    expect(shoppersNow().length).toBe(0)
    expect(farm.market.shelves.every((sh) => sh.good === 'corn' && sh.units === SHOP.units)).toBe(true)
    expect(farm.market.till).toEqual({ coins: 0, goods: 0 })
    // filled again without it: shoppers come again
    marketFill('corn')
    for (let t = 0; t < 200 && !shoppersNow().length; t += 0.5) tick(0.5)
    expect(shoppersNow().length).toBeGreaterThan(0)
  })

  it('no more are ever inside the market at once than MOST_INSIDE: the top of both ladders played for hours, either lane end, buying or not', () => {
    let most = 0
    for (const [seed, pct] of [
      [1, 100],
      [2, 100],
      [3, 300],
      [4, 200],
    ]) {
      resetFarm()
      ownShop()
      for (let k = 0; k < LADDERS.group.levels; k++) buyLadder('group')
      for (let k = 0; k < LADDERS.pace.levels; k++) buyLadder('pace')
      marketFill('lettuce')
      for (const sh of farm.market.shelves) sh.pct = pct
      setRandom(seeded(seed))
      for (let t = 0; t < 3 * 3600; t += 0.25) {
        tick(0.25)
        most = Math.max(most, shoppersNow().filter((p) => insideWalkIn(p.x, p.z)).length)
        for (const sh of farm.market.shelves) sh.units = SHOP.units
      }
    }
    expect(most).toBe(MOST_INSIDE)
  }, 60_000)
})
