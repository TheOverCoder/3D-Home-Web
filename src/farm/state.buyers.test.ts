// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PACE_LEVELS, QUEUE, QUEUE_LEVELS, SELLABLE, arrivalEvery, queuePlaces } from './data'
import { arrivalSeconds, buy, declineOffer, farm, inLine, owned, placesInLine, resetFarm, sellAll, sellAllPreview, setRandom, spawnVisitor, tick, upgradePrice, waiting } from './state'
import { levelPay, savedNow, seeded, startFrom } from './testSaves'
import { wantedOf } from './economy'

// The line at the gate (src/farm/state/buyers.ts; its upgrades in src/farm/state/shop.ts): five places and a buyer
// every two minutes on a new farm, a buyer coming as the countdown ends, never more in line than its places; "a longer
// queue" and "a busier lane" bought step by step, each at the price the shop shows; the line kept in the save; Sell to
// all sells to everyone the basket can serve; and a buyer turned away is taken kindly, someone else coming soon.

const NOW = Date.UTC(2026, 10, 18, 12)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.spyOn(Math, 'random').mockImplementation(seeded(11))
  setRandom(seeded(12))
  localStorage.clear()
  resetFarm()
  farm.visitors.length = 0
  farm.started = true
  farm.coins = 5000
  for (const id of SELLABLE) farm.inv[id] = 100
})
afterEach(() => {
  setRandom(null)
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** The farm run on in small steps (buyers walk to their places), the line never past its places at any step. */
function run(seconds: number) {
  for (let t = 0; t < seconds; t += 0.25) {
    tick(0.25)
    expect(inLine().length).toBeLessThanOrEqual(placesInLine())
  }
}

describe('the line at the gate', () => {
  it('a new farm: five places, a buyer every two minutes, the first as the countdown ends; then nobody past five, however long', () => {
    expect([placesInLine(), arrivalSeconds()]).toEqual([QUEUE.places, QUEUE.every])
    farm.nextVisitorIn = 0.1
    run(1)
    expect(inLine()).toHaveLength(1)
    // the countdown starts again at once: the next in two minutes
    expect(farm.nextVisitorIn).toBeGreaterThan(QUEUE.every - 2)
    expect(farm.nextVisitorIn).toBeLessThanOrEqual(QUEUE.every)
    // one second short of it, nobody new; at it, the next
    run(farm.nextVisitorIn - 0.5)
    expect(inLine()).toHaveLength(1)
    run(1)
    expect(inLine()).toHaveLength(2)
    run(3 * QUEUE.every)
    expect(inLine()).toHaveLength(5)
    run(300)
    // all standing in line, and the countdown waits at zero while it is full
    expect([inLine().length, waiting().length, farm.nextVisitorIn]).toEqual([5, 5, 0])
  })

  it('nobody comes before the first planting', () => {
    farm.started = false
    farm.nextVisitorIn = 0.1
    run(QUEUE.every * 2)
    expect(inLine()).toHaveLength(0)
  })

  it('"a longer queue" and "a busier lane": each step at the price the shop shows, up to fifteen places and a buyer every thirty seconds', () => {
    const bought = { queue: 0, pace: 0 }
    for (const id of ['queue', 'pace'] as const)
      for (let i = 0; i < 12; i++) {
        const price = upgradePrice(id)
        const coins = farm.coins
        const paid = farm.xp.paid
        if (!buy(id)) continue
        bought[id]++
        expect(coins - (farm.coins - levelPay(paid))).toBe(price)
        expect([placesInLine(), arrivalSeconds()]).toEqual([queuePlaces(bought.queue), arrivalEvery(bought.pace)])
      }
    expect(bought).toEqual({ queue: QUEUE_LEVELS, pace: PACE_LEVELS })
    expect([owned('queue'), owned('pace'), placesInLine(), arrivalSeconds()]).toEqual([true, true, 15, 30])
  })

  it('a busier lane brings the next buyer no later than its new wait', () => {
    farm.nextVisitorIn = QUEUE.every
    buy('pace')
    expect(farm.nextVisitorIn).toBe(arrivalEvery(1))
  })

  it('at fifteen places and every thirty seconds the line fills to fifteen, and is kept in the save as it stands', () => {
    for (let i = 0; i < QUEUE_LEVELS; i++) buy('queue')
    for (let i = 0; i < PACE_LEVELS; i++) buy('pace')
    farm.nextVisitorIn = 0.1
    run(14 * 30 + 60)
    expect([inLine().length, waiting().length]).toEqual([15, 15])
    const line = waiting().map((v) => [v.name, v.want, v.qty, v.offer])
    const save = savedNow()
    expect((save.queue as unknown[]).length).toBe(15)
    // loaded: the same buyers, standing in line in the same order
    startFrom(save)
    expect(waiting().map((v) => [v.name, v.want, v.qty, v.offer])).toEqual(line)
    expect(placesInLine()).toBe(15)
  })

  it('a save with more buyers than the line has places loads only as many as it has', () => {
    for (let k = 0; k < 7; k++) spawnVisitor({ want: 'egg', qty: 1, offer: 2 + k, queued: true })
    const save = savedNow()
    expect((save.queue as unknown[]).length).toBe(7)
    startFrom(save)
    expect(waiting().map((v) => v.offer)).toEqual([2, 3, 4, 5, 6])
  })
})

describe('what a buyer asks for', () => {
  it('a deep good is a rarer ask than a raw one beside it in the store: the sandwich against the lettuce, by how wanted each is', () => {
    for (const id of SELLABLE) farm.inv[id] = 0
    farm.inv.lettuce = 50
    farm.inv.egg_sandwich = 50
    const asked = { lettuce: 0, egg_sandwich: 0 }
    for (let k = 0; k < 4000; k++) {
      const { want } = spawnVisitor()
      if (want === 'lettuce' || want === 'egg_sandwich') asked[want]++
      farm.visitors.length = 0
    }
    // (most asks are for what the store holds: these two)
    expect(asked.lettuce + asked.egg_sandwich).toBeGreaterThan(2400)
    const share = asked.egg_sandwich / (asked.lettuce + asked.egg_sandwich)
    expect(Math.abs(share - wantedOf('egg_sandwich') / (wantedOf('lettuce') + wantedOf('egg_sandwich'))), `${asked.egg_sandwich} sandwiches, ${asked.lettuce} lettuces`).toBeLessThan(0.03)
    // two raw goods: one as often as the other
    farm.inv.egg_sandwich = 0
    farm.inv.carrot = 50
    const plain = { lettuce: 0, carrot: 0 }
    for (let k = 0; k < 4000; k++) {
      const { want } = spawnVisitor()
      if (want === 'lettuce' || want === 'carrot') plain[want]++
      farm.visitors.length = 0
    }
    expect(Math.abs(plain.carrot / (plain.lettuce + plain.carrot) - 0.5)).toBeLessThan(0.03)
  })
})

describe('Sell to all', () => {
  it('sells to everyone the basket can serve, front to back, for their offers; those it cannot serve wait on', () => {
    farm.inv.tomato = 4
    const buyers = [
      spawnVisitor({ want: 'egg', qty: 2, offer: 5, gift: false, queued: true }),
      spawnVisitor({ want: 'tomato', qty: 3, offer: 12, gift: false, queued: true }),
      // (the first tomatoes leave one: not enough for these, and the line goes on past them)
      spawnVisitor({ want: 'tomato', qty: 2, offer: 7, gift: false, queued: true }),
      spawnVisitor({ want: 'milk', qty: 1, offer: 4, gift: false, queued: true }),
      // (on their way: not standing in line yet)
      spawnVisitor({ want: 'egg', qty: 1, offer: 3, gift: false }),
    ]
    expect(sellAllPreview()).toEqual({ buyers: 3, coins: 21 })
    const coins = farm.coins
    const paid = farm.xp.paid
    const sold = farm.stats.sold
    expect(sellAll()).toBe(3)
    expect(farm.coins - levelPay(paid) - coins).toBe(21)
    expect(farm.stats.sold - sold).toBe(6)
    expect([farm.inv.egg, farm.inv.tomato, farm.inv.milk]).toEqual([98, 1, 99])
    expect(buyers.map((v) => v.phase)).toEqual(['leaving', 'leaving', 'queued', 'leaving', 'arriving'])
    // nobody left that the basket can serve: nothing sold, nothing paid
    expect(sellAll()).toBe(0)
    expect(farm.coins - levelPay(paid) - coins).toBe(21)
  })
})

describe('a buyer turned away', () => {
  it('is counted, leaves with a wave, and the next one comes within eight seconds (no later than it would have)', () => {
    const v = spawnVisitor({ want: 'egg', qty: 2, offer: 5, queued: true })
    farm.nextVisitorIn = 100
    const declined = farm.stats.declined
    expect(declineOffer(v.id)).toBe(true)
    expect(farm.stats.declined).toBe(declined + 1)
    expect([v.phase, v.mood]).toEqual(['leaving', 'sad'])
    expect(farm.nextVisitorIn).toBe(8)
    // and someone new comes along: not before the eight seconds, then at once
    expect(inLine()).toHaveLength(0)
    run(7.5)
    expect(inLine()).toHaveLength(0)
    run(0.75)
    expect(inLine()).toHaveLength(1)
  })

  it('a countdown already shorter is kept; only someone standing in line can be turned away', () => {
    const v = spawnVisitor({ want: 'egg', qty: 2, offer: 5, queued: true })
    farm.nextVisitorIn = 3
    expect(declineOffer(v.id)).toBe(true)
    expect(farm.nextVisitorIn).toBe(3)
    // again, now that they are leaving; or one still walking up; or nobody
    const walking = spawnVisitor({ want: 'egg', qty: 1, offer: 2 })
    const declined = farm.stats.declined
    expect([declineOffer(v.id), declineOffer(walking.id), declineOffer(9999)]).toEqual([false, false, false])
    expect(farm.stats.declined).toBe(declined)
  })
})
