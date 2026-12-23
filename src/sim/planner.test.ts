// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MACHINES, MACHINE_IDS } from '../farm/data'
import { WILDS } from '../farm/wilds'
import { farm, houseNow, machineOwned, quietWilds, resetFarm, setRandom, unlockAll } from '../farm/state'
import { xpAt } from '../farm/xp'
import { GATE_SPOTS } from '../data/gates'
import { WISHES, makePlan, nextMove, planFrom, savingFor, toSow, worthIt } from './planner'
import { WALK, seeded, simulate } from './play'
import { forSale, planWilds, type Purchase } from './policy'
import { OUT, TRIPS, villageTrip } from './trips'

// The good player's plans past level 25 (./planner.ts): what it saves for, what it sows, what it makes, and when it goes
// through an old gate.

beforeEach(() => {
  setRandom(seeded(4))
  quietWilds(true)
  resetFarm()
  unlockAll(false)
  farm.xp.points = xpAt(30)
  farm.coins = 100_000
})
afterEach(() => {
  planWilds(false)
  planFrom(null)
  setRandom(null)
  quietWilds(true)
  resetFarm()
})

/** Every machine the farm's, as a farm of level 30 has them. */
const ownAll = () => MACHINE_IDS.forEach((id) => (farm.machines[id].owned = true))

describe('saving for the next big thing', () => {
  const thing = (wish: Purchase['wish'], price: number): Purchase => ({ what: `${wish} ${price}`, at: null, price, buy: () => true, wish })

  it('takes the kinds in the order of WISHES, and of one kind the cheapest', () => {
    expect(savingFor([thing('nice', 5), thing('farm', 60), thing('machine', 3500), thing('machine', 700)])?.price).toBe(700)
    expect(savingFor([thing('late', 90), thing('queue', 6500)])?.price).toBe(6500)
    expect(savingFor([])).toBeNull()
    expect(new Set(WISHES).size).toBe(WISHES.length)
  })

  it('keeps its price aside: nothing else of any size is bought while the coins do not run to it', () => {
    farm.coins = 100
    const goal = savingFor()!
    expect(goal.price).toBeGreaterThan(100)
    // (what the coins do run to is there, and left)
    expect(forSale().some((x) => x.price <= 80 && x.price > goal.price * 0.05)).toBe(true)
    let others = 0
    for (let k = 0; k < 60; k++) {
      farm.coins = 100
      const move = nextMove({ x: 0, z: 0 }, WALK)
      // (nothing left to do but wait)
      if (!move) break
      if (move.rule === 'buy') expect(Number(move.what.match(/\((\d+)\)$/)![1]), move.what).toBeLessThanOrEqual(goal.price * 0.05)
      else others++
      move.run()
    }
    expect(others).toBeGreaterThan(0)
  })

  it('buys it as soon as they do', () => {
    const goal = savingFor()!
    let move = nextMove({ x: 0, z: 0 }, WALK)!
    for (let k = 0; k < 20 && move.rule !== 'buy'; k++) {
      move.run()
      move = nextMove({ x: 0, z: 0 }, WALK)!
    }
    expect(move.what).toBe(`buy ${goal.what} (${goal.price})`)
  })
})

describe('what is wanted is grown and made', () => {
  it('sows the crop the jobs and the buyers are short of, not the quickest', () => {
    ownAll()
    const plan = makePlan()
    const sow = toSow(plan, 6)!
    expect(plan.want[sow.crop]! - farm.inv[sow.crop]).toBeGreaterThan(0)
  })

  it('leaves a job far slower than the machine’s best for the night, and takes it once it is quick', () => {
    const quilt = MACHINES.loom.recipes.find((r) => r.id === 'quilt')!
    ownAll()
    makePlan()
    expect(worthIt('loom', quilt)).toBe(false)
    const was = quilt.seconds
    quilt.seconds = 60
    try {
      makePlan()
      expect(worthIt('loom', quilt)).toBe(true)
    } finally {
      quilt.seconds = was
    }
  })
})

describe('a trip through an old gate', () => {
  /** The village asks one thing the stores have, for `coins`. */
  const asks = (coins: number) => {
    farm.inv.cloth = 10
    farm.wilds.houses[0] = { ask: { lines: [{ good: 'cloth', want: 2 }], coins, thing: { item: 'brick', n: 1 } }, left: 5000 }
  }

  it('is worth what the village pays over what the goods fetch at home, and takes the gate both ways, the door and the card', () => {
    asks(130)
    expect(houseNow(0).canGive).toBe(true)
    const trip = villageTrip()!
    // 130 coins and a brick (10) for two rolls of cloth (15 each)
    expect(trip.worth).toBeCloseTo(110, 0)
    expect(trip.seconds).toBeGreaterThan(2 * OUT.gate + 2 * OUT.door + OUT.card)
    const coins = farm.coins
    trip.run()
    expect(farm.coins).toBe(coins + 130)
    expect(farm.inv.cloth).toBe(8)
    expect(farm.place).toBe('farm')
    expect(villageTrip()).toBeNull()
  })

  it('is made when it pays more than staying, and not when it does not', () => {
    planWilds(true)
    ownAll()
    const goes = (coins: number) => {
      asks(coins)
      farm.coins = 0
      // (what is done at once, wherever the player stands, first: the gifts and the goals)
      for (let k = 0; k < 200; k++) {
        const move = nextMove(GATE_SPOTS.village.arrive, WALK)
        if (!move || !['gifts', 'daily', 'goals', 'buy', 'storage'].includes(move.rule)) return move?.rule === 'the village'
        move.run()
      }
      return false
    }
    expect(goes(40)).toBe(false)
    expect(goes(20_000)).toBe(true)
  })

  it('there is none before the gates open', () => {
    planWilds(true)
    farm.xp.points = xpAt(WILDS.opens - 1)
    asks(20_000)
    expect(TRIPS.map((t) => t.name)).not.toContain(nextMove(GATE_SPOTS.village.arrive, WALK)?.rule)
  })
})

it('before level 25 the list plays as it did: the same farm with the plan and without', () => {
  const [a, b] = [undefined, Infinity].map((plans) => simulate({ minutes: 40, seed: 2, plans }))
  expect(a.moves).toEqual(b.moves)
  expect(machineOwned('loom')).toBe(true)
})
