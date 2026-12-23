// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { BEDS, BUYER_OFFERS, MAKE_ROOM, MANAGER, SHOP, cropById } from './data'
import { setMood } from './mood'
import { priceOf } from './prices'
import {
  capacity,
  farm,
  harvestFits,
  isFull,
  ledgerNow,
  makeRoom,
  makeRoomPay,
  makeRoomPreview,
  nextStoreLevel,
  ordersWant,
  plant,
  resetFarm,
  room,
  spawnVisitor,
  storeLevel,
  upgradeStore,
  used,
  waitingFor,
  wanted,
} from './state'

// Make room (src/farm/state/stores.ts; update-v1/JOURNEY.md fix 5): one press sells the surplus of a full silo or barn
// that no buyer in line and no order wants, just as much as lets what waits go in — at the worst price on the farm
// (MAKE_ROOM.pct of its fair price) and for no XP (update-v1/DECISIONS.md, Difficulty). A store's next level costs its
// materials and its coins.

/** The first bed built from the start, its crop ripe. */
function ripeBed(crop: 'lettuce' | 'cotton') {
  const i = farm.beds.findIndex((b, k) => b.built && !BEDS[k].expansion)
  farm.coins += 100
  plant(i, crop)
  farm.beds[i].growth = cropById(crop).growSeconds
  return i
}

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  farm.visitors.length = 0
  farm.orders = farm.orders.map(() => ({ wait: 600 }))
})

describe('what the open orders want of a good', () => {
  it('what is not in yet, of every open order and the special one; no buyer in line counts', () => {
    expect(ordersWant('carrot')).toBe(0)
    farm.orders[0] = { order: { id: 1, lines: [{ good: 'carrot', want: 5, have: 2 }], coins: 9, surprise: false } }
    farm.orders[1] = { order: { id: 2, lines: [{ good: 'carrot', want: 4, have: 4 }], coins: 9, surprise: false } }
    spawnVisitor({ want: 'carrot', qty: 7, offer: 99, queued: true })
    expect(ordersWant('carrot')).toBe(3)
    // (what Make room and the seed packets keep in mind: the buyer's too)
    expect(wanted('carrot')).toBe(10)
    expect(ordersWant('wheat')).toBe(0)
  })
})

describe('make room', () => {
  it('does nothing while what waits fits', () => {
    ripeBed('lettuce')
    expect(harvestFits(0) || room('silo') >= waitingFor('silo')).toBe(true)
    expect(makeRoomPreview('silo').goods).toEqual([])
    expect(makeRoom('silo')).toBe(0)
  })

  it('pays less than every other way to sell: under the manager at his lowest, a buyer at the gate, your shop', () => {
    expect(MAKE_ROOM.pct).toBeLessThan(MANAGER.pct)
    expect(MAKE_ROOM.pct).toBeLessThan(100 * Math.min(...BUYER_OFFERS.map((o) => o.factor)))
    expect(MAKE_ROOM.pct).toBeLessThan(SHOP.pct.min)
    expect(MAKE_ROOM.pct).toBeGreaterThan(0)
    // whole coins, rounded down: ten sheaves worth 7 each at 10 % fetch 7; one lettuce worth 3, nothing
    expect(makeRoomPay(7, 10)).toBe(Math.floor((7 * 10 * MAKE_ROOM.pct) / 100))
    expect(makeRoomPay(3, 1)).toBe(Math.floor((3 * MAKE_ROOM.pct) / 100))
    for (const [p, k] of [
      [3.3, 7],
      [12, 5],
      [40.5, 3],
    ])
      expect(Number.isInteger(makeRoomPay(p, k))).toBe(true)
  })

  it('a full silo and a ripe bed: sells just the shortfall of the biggest surplus, at its Make room price, for no XP, and the harvest fits', () => {
    const i = ripeBed('cotton')
    farm.inv.wheat = capacity('silo') - 10
    farm.inv.carrot = 10
    expect(harvestFits(i)).toBe(false)
    const need = waitingFor('silo') - room('silo')
    const coins = farm.coins
    const earned = farm.stats.earned
    const xp = farm.xp.points
    const preview = makeRoomPreview('silo')
    const pays = makeRoomPay(priceOf('wheat'), need)
    expect(preview.goods).toEqual([{ item: 'wheat', count: need, coins: pays }])
    // the offer says what it pays, and what the same goods are worth at their fair price
    expect(preview.coins).toBe(pays)
    expect(preview.worth).toBe(need * priceOf('wheat'))
    expect(pays).toBeLessThan(preview.worth)
    expect(makeRoom('silo')).toBe(pays)
    expect(farm.inv.wheat).toBe(capacity('silo') - 10 - need)
    expect(farm.inv.carrot).toBe(10)
    expect(farm.coins - coins).toBe(pays)
    expect(farm.stats.earned - earned).toBe(pays)
    expect(farm.xp.points).toBe(xp)
    expect(harvestFits(i)).toBe(true)
    // room for all of what waits: the cotton, and the lemons on the tree
    expect(room('silo')).toBe(waitingFor('silo'))
    // in the sales book, at its own place: never as the manager's
    expect(ledgerNow().days.at(-1)!.sold.wheat).toEqual({ room: [need, pays] })
  })

  it("pays whole coins when a price carries a fraction (the day's mood), in the coins, the stats and the toast", () => {
    setMood(true)
    try {
      ripeBed('cotton')
      farm.inv.wheat = capacity('silo') - 10
      farm.inv.carrot = 10
      const coins = farm.coins
      const earned = farm.stats.earned
      const preview = makeRoomPreview('silo')
      expect(Number.isInteger(preview.coins)).toBe(true)
      for (const g of preview.goods) expect(Number.isInteger(g.coins)).toBe(true)
      const got = makeRoom('silo')
      expect(got).toBe(preview.coins)
      expect(farm.coins - coins).toBeGreaterThanOrEqual(got)
      expect(Number.isInteger(farm.coins)).toBe(true)
      expect(farm.stats.earned - earned).toBe(got)
      expect(Number.isInteger(farm.xp.points)).toBe(true)
    } finally {
      setMood(false)
    }
  })

  it('never sells what a buyer in line or an order still wants', () => {
    ripeBed('cotton')
    farm.inv.wheat = capacity('silo') - 3
    farm.inv.carrot = 3
    spawnVisitor({ want: 'wheat', qty: capacity('silo') - 4, offer: 99, queued: true })
    farm.orders[0] = { order: { id: 1, lines: [{ good: 'carrot', want: 3, have: 0 }], coins: 9, surprise: false } }
    // one spare sheaf of wheat is all that nobody wants: it goes, and nothing more
    expect(makeRoomPreview('silo').goods).toEqual([{ item: 'wheat', count: 1, coins: makeRoomPay(priceOf('wheat'), 1) }])
    makeRoom('silo')
    expect(farm.inv.wheat).toBe(capacity('silo') - 4)
    expect(farm.inv.carrot).toBe(3)
  })

  it("never sells what a neighbour's request pinned above the board still asks for", () => {
    ripeBed('cotton')
    farm.inv.wheat = capacity('silo') - 3
    farm.inv.carrot = 3
    spawnVisitor({ want: 'wheat', qty: capacity('silo') - 3, offer: 99, queued: true })
    // the carrots are all that no buyer wants, and a letter's request asks for two of them: one is spare
    farm.requests = [{ id: 1, lines: [{ good: 'carrot', want: 3, have: 1 }], coins: 9, surprise: false }]
    try {
      expect(makeRoomPreview('silo').goods).toEqual([{ item: 'carrot', count: 1, coins: makeRoomPay(priceOf('carrot'), 1) }])
      makeRoom('silo')
      expect(farm.inv.carrot).toBe(2)
      expect(farm.inv.wheat).toBe(capacity('silo') - 3)
    } finally {
      farm.requests = []
    }
  })

  it('past full (goods back from an order always go in): one press sells what it is over by too, and what waits fits', () => {
    const i = ripeBed('cotton')
    farm.inv.wheat = capacity('silo') + 10
    const waits = waitingFor('silo')
    expect(room('silo')).toBe(0)
    expect(makeRoomPreview('silo').goods).toEqual([{ item: 'wheat', count: waits + 10, coins: makeRoomPay(priceOf('wheat'), waits + 10) }])
    makeRoom('silo')
    expect(room('silo')).toBe(waits)
    expect(harvestFits(i)).toBe(true)
    // nothing more to sell: the press is not offered again
    expect(makeRoomPreview('silo').goods).toEqual([])
  })
})

describe("a building's level, and whether it is full", () => {
  it('a new farm: both at level 1, neither full; full at its capacity, not one short, and still full past it', () => {
    expect([storeLevel('silo'), storeLevel('barn')]).toEqual([1, 1])
    for (const [store, good] of [
      ['silo', 'wheat'],
      ['barn', 'egg'],
    ] as const) {
      expect(isFull(store)).toBe(false)
      farm.inv[good] += room(store) - 1
      expect([isFull(store), room(store)]).toEqual([false, 1])
      farm.inv[good] += 1
      expect([isFull(store), used(store)]).toEqual([true, capacity(store)])
      // (goods back from an order go in past full: it is still full, with no room at all)
      farm.inv[good] += 5
      expect([isFull(store), room(store)]).toEqual([true, 0])
    }
  })

  it('made bigger with its materials and its coins: one level up, more room, and a full building is no longer full', () => {
    farm.inv.egg += room('barn')
    expect(isFull('barn')).toBe(true)
    const next = nextStoreLevel('barn')
    for (const n of next.needs) farm.inv[n.item] += n.count
    const was = capacity('barn')
    // a coin short: nothing is taken, nothing changes
    farm.coins = next.coins - 1
    const inv = { ...farm.inv }
    expect(upgradeStore('barn')).toBe(false)
    expect([farm.inv, farm.coins, storeLevel('barn')]).toEqual([inv, next.coins - 1, 1])
    farm.coins = next.coins + 7
    expect(upgradeStore('barn')).toBe(true)
    expect(farm.coins).toBe(7)
    for (const n of next.needs) expect(farm.inv[n.item]).toBe(inv[n.item] - n.count)
    expect([storeLevel('barn'), capacity('barn'), storeLevel('silo')]).toEqual([2, next.capacity, 1])
    expect(capacity('barn')).toBeGreaterThan(was)
    expect(isFull('barn')).toBe(false)
  })
})
