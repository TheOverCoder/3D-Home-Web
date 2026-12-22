// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { registerInteractable } from '../lib/interaction'
import { BEDS, MACHINES, MACHINE_IDS, PRODUCE, PRODUCERS, PRODUCER_IDS, STORES, type ProduceId, type ProducerId } from './data'
import { CAR_ID, GOALS, GOAL_IDS, MOST_STEPS, boardGoals, goalById, goalNear, goalReward, goalTarget, goalsNow, goalsReady, nearestGoal, startStep, type GoalId } from './goals'
import { DRIVE_OPENS, RACE } from './special'
import { bedSpot, capacity, claimGoal, collect, farm, finishRace, resetFarm, room, type FarmData } from './state'
import { walkTarget } from './walkTargets'
import { OLD_SAVE, OLD_SAVE_2, playedSave, savedNow, seeded, startFrom } from './testSaves'

// The goals board (src/farm/goals.ts, GoalsPanel.tsx): ladders of counts that never end, each count reached claimed
// once for coins and the building material the silo or the barn is shortest of.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
})

describe('the goals', () => {
  it('each ladder climbs: every count higher than the one before, twice the last past its list, for as many steps as a save keeps', () => {
    for (const def of GOALS) {
      let last = 0
      for (let step = 0; step < MOST_STEPS; step++) {
        const t = goalTarget(def, step)
        expect(Number.isFinite(t) && t > last, `${def.id} step ${step}: ${t}`).toBe(true)
        last = t
      }
      expect(goalTarget(def, def.steps.length)).toBe(def.steps[def.steps.length - 1] * 2)
    }
  })

  it('a new farm starts every goal at its first count; a reached one is claimed once, for its coins and a material, and moves on', () => {
    expect(Object.values(farm.goals).every((s) => s === 0)).toBe(true)
    expect(claimGoal('eggs'), 'not reached yet').toBeNull()
    const def = goalById('eggs')
    farm.got.egg = goalTarget(def, 0)
    expect(goalsReady(farm)).toBe(1)
    const coins = farm.coins
    const reward = goalReward(def, 0, farm)
    const before = farm.inv[reward.item]
    expect(claimGoal('eggs')).toEqual(reward)
    expect(farm.coins).toBe(coins + reward.coins)
    expect(farm.inv[reward.item]).toBe(before + reward.count)
    expect(farm.goals.eggs).toBe(1)
    expect(claimGoal('eggs'), 'claimed: the next count is higher').toBeNull()
    expect(goalsReady(farm)).toBe(0)
  })

  it('the reward is the material the next level of the silo or the barn is shortest of, and goes in even past full', () => {
    // the barn's next level wants a brick, a plank and a nail: with planks and nails, bricks are short
    for (const m of [...STORES.barn.materials, ...STORES.silo.materials]) farm.inv[m] = 5
    farm.inv.brick = 0
    expect(goalReward(goalById('harvest'), 0, farm).item).toBe('brick')
    // the barn full: the material still goes in
    farm.inv.egg = capacity('barn')
    expect(room('barn')).toBeLessThanOrEqual(0)
    farm.got.lettuce = goalTarget(goalById('harvest'), 0)
    const r = claimGoal('harvest')!
    expect(r.item).toBe('brick')
    expect(farm.inv.brick).toBe(r.count)
    // higher steps give more of it
    expect(goalReward(goalById('harvest'), 4, farm).count).toBeGreaterThan(goalReward(goalById('harvest'), 0, farm).count)
  })

  it('a farm from before the goals starts each at the first count it has not reached: what it did before is not paid again', () => {
    startFrom({ ...OLD_SAVE, stats: { harvested: 500, sold: 130, earned: 2200, declined: 1, baked: 3 }, time: Date.now() })
    expect(farm.goals.sell).toBe(startStep(goalById('sell'), farm))
    expect(goalTarget(goalById('sell'), farm.goals.sell)).toBeGreaterThan(130)
    expect(goalTarget(goalById('earn'), farm.goals.earn)).toBeGreaterThan(2200)
    expect(goalsReady(farm)).toBe(0)
    // and kept as saved from then on
    farm.goals.sell = 0
    startFrom({ ...savedNow(), time: Date.now() })
    expect(farm.goals.sell).toBe(0)
  })

  it('the counts follow the farm: a harvest, what an animal gives, a surprise', () => {
    const p = farm.producers.hens
    p.stock = p.stock.map(() => 3)
    const n = collect('hens')
    expect(n).toBeGreaterThan(0)
    expect(farm.got[PRODUCERS.hens.good]).toBe(n)
    expect(goalById('eggs').measure(farm)).toBe(n)
  })

  it('the board shows the goals reached first, then those nearest to done, at most six', () => {
    farm.got.egg = goalTarget(goalById('eggs'), 0)
    farm.got.milk = goalTarget(goalById('milk'), 0) - 1
    const board = boardGoals(farm)
    expect(board.length).toBeLessThanOrEqual(6)
    expect(board[0].def.id).toBe('eggs')
    expect(board[0].done).toBe(true)
    expect(board[1].def.id).toBe('milk')
    expect(new Set(board.map((g) => g.def.id)).size).toBe(board.length)
    expect(board.every((g) => GOAL_IDS.includes(g.def.id))).toBe(true)
  })
})

/** What each goal counted before its rows said it as data (the closures it had), to hold the counts the same. */
// (a mushroom is picked in the wild country, never grown in a bed)
const CROP_IDS = PRODUCE.filter(
  (p) => !p.material && p.id !== 'mushroom' && !Object.values(PRODUCERS).some((d) => d.good === p.id) && !Object.values(MACHINES).some((m) => m.recipes.some((r) => r.makes === p.id)),
).map((p) => p.id)
const MATERIALS = PRODUCE.filter((p) => p.material).map((p) => p.id)
const madeBy = (machine: keyof typeof MACHINES) => [...new Set(MACHINES[machine].recipes.map((r) => r.makes))]
const sum = (f: FarmData, ids: readonly ProduceId[]) => ids.reduce((n, id) => n + (f.got[id] ?? 0), 0)
const fromAnimal = (id: ProducerId) => (f: FarmData) => f.got[PRODUCERS[id].good] ?? 0
const BEFORE: Record<Exclude<GoalId, 'fruit' | 'special' | 'races'>, (f: FarmData) => number> = {
  harvest: (f) => sum(f, CROP_IDS),
  eggs: fromAnimal('hens'),
  milk: fromAnimal('cows'),
  wool: fromAnimal('sheep'),
  lemons: fromAnimal('tree'),
  mill: (f) => sum(f, madeBy('mill')),
  cloth: (f) => sum(f, madeBy('loom')),
  cakes: (f) => sum(f, madeBy('oven')),
  sell: (f) => f.stats.sold,
  earn: (f) => f.stats.earned,
  orders: (f) => f.stats.sent,
  surprises: (f) => sum(f, MATERIALS),
}

describe('the goals as rows', () => {
  it('each counts what it always did: the same numbers on today’s farms', () => {
    const random = seeded(3)
    const farms: [string, () => void][] = [
      ['new', () => resetFarm()],
      ['played', () => startFrom({ ...playedSave(), time: Date.now() })],
      ['old', () => startFrom({ ...OLD_SAVE, time: Date.now() })],
      ['old 2', () => startFrom({ ...OLD_SAVE_2, time: Date.now() })],
      [
        'every good got',
        () => {
          resetFarm()
          for (const id of Object.keys(farm.got) as ProduceId[]) farm.got[id] = Math.floor(random() * 500)
          for (const k of Object.keys(farm.stats) as (keyof FarmData['stats'])[]) farm.stats[k] = Math.floor(random() * 5000)
        },
      ],
    ]
    for (const [name, start] of farms) {
      start()
      for (const [id, before] of Object.entries(BEFORE)) expect(goalById(id as GoalId).measure(farm), `${id} on ${name}`).toBe(before(farm))
      // and the first steps' reading of a goal is the same count
      for (const g of goalsNow(farm)) expect(g.have).toBe(g.def.measure(farm))
    }
  })

  it('Pick fruit: the fruit of the trees and bushes bought, never the lemons', () => {
    Object.assign(farm.got, { apple: 4, cherry: 3, raspberry: 2, lemon: 30 })
    expect(goalById('fruit').measure(farm)).toBe(9)
    farm.got.apple = goalTarget(goalById('fruit'), 0)
    expect(goalsNow(farm).find((g) => g.def.id === 'fruit')!.done).toBe(true)
    expect(claimGoal('fruit')).not.toBeNull()
    expect(farm.goals.fruit).toBe(1)
  })

  it('a new farm’s board shows what it can do first: the fruit and the driving come last of the rows', () => {
    expect(GOAL_IDS.slice(-3)).toEqual(['fruit', 'special', 'races'])
    const board = boardGoals(farm).map((g) => g.def.id)
    for (const id of ['fruit', 'special', 'races']) expect(board).not.toContain(id)
  })

  it('driving: special orders delivered and races finished are counted from the save’s own record, at the levels they open', () => {
    const [special, races] = [goalById('special'), goalById('races')]
    expect([special.from, races.from]).toEqual([DRIVE_OPENS.special, DRIVE_OPENS.track])
    // every other ladder is open from the start
    expect(GOALS.filter((g) => g.from !== undefined).map((g) => g.id)).toEqual(['special', 'races'])
    expect([special.measure(farm), races.measure(farm)]).toEqual([0, 0])
    expect(claimGoal('races'), 'no race yet').toBeNull()
    // a race finished, whatever its time, is one more; the first is a count reached
    expect(finishRace(RACE.times[0] + 10_000)?.medal).toBe(0)
    expect(races.measure(farm)).toBe(1)
    const coins = farm.coins
    expect(claimGoal('races')).toMatchObject({ coins: 5 })
    expect(farm.coins).toBe(coins + 5)
    expect(farm.goals.races).toBe(1)
    farm.special.sent = 3
    expect(special.measure(farm)).toBe(3)
    expect(goalsNow(farm).find((g) => g.def.id === 'special')).toMatchObject({ have: 3, target: 1, done: true })
    expect(special.say(1)).toBe('Deliver 1 special order')
    expect(races.say(3)).toBe('Finish 3 races')
  })

  it('driving pays as the other ladders do: its counts’ coins stand among theirs', () => {
    const coins = (id: GoalId) => goalById(id).steps.map((_, k) => goalReward(goalById(id), k, farm).coins)
    expect(coins('special')).toEqual([12, 36, 72, 144])
    expect(coins('races')).toEqual([5, 15, 40, 100])
    const others = GOALS.filter((g) => g.from === undefined).map((g) => coins(g.id))
    const firsts = others.map((c) => c[0])
    const lasts = others.map((c) => c[c.length - 1])
    for (const id of ['special', 'races'] as const) {
      const c = coins(id)
      // a first count: no less than the least of the others, no more than half as much again as the most
      expect(c[0], id).toBeGreaterThanOrEqual(Math.min(...firsts))
      expect(c[0], id).toBeLessThanOrEqual(Math.max(...firsts) * 1.5)
      // a last listed count: among the others'
      expect(c[c.length - 1], id).toBeGreaterThanOrEqual(Math.min(...lasts))
      expect(c[c.length - 1], id).toBeLessThanOrEqual(Math.max(...lasts))
    }
    // a race pays less a count than an order sent, a special order more
    expect(goalById('races').coinsPer).toBeLessThan(goalById('orders').coinsPer)
    expect(goalById('special').coinsPer).toBeGreaterThan(goalById('orders').coinsPer)
  })

  it('a farm that drove before the goals knew of it starts each where its count is: not paid again', () => {
    farm.special.sent = 5
    farm.race.runs = 9
    const { special: _s, races: _r, ...before } = farm.goals
    startFrom({ ...savedNow(), goals: before, time: Date.now() })
    expect([farm.special.sent, farm.race.runs]).toEqual([5, 9])
    // five delivered: past 1 and 3, on the way to 6; nine races: past 1, 3 and 8, on the way to 20
    expect([farm.goals.special, farm.goals.races]).toEqual([2, 3])
    expect(goalsReady(farm)).toBe(0)
  })
})

describe('the nearest goal', () => {
  it('the one most of the way to its next count, not reached; how near it is, and almost there in its last stretch', () => {
    farm.got.egg = 9
    farm.got.milk = 3
    expect(nearestGoal(farm)?.def.id).toBe('eggs')
    const eggs = goalsNow(farm).find((g) => g.def.id === 'eggs')!
    expect(goalNear(eggs)).toEqual({ stop: 1, at: 10, left: 1, share: 0.9, almost: true })
    // reached, it waits to be claimed: the next nearest
    farm.got.egg = 10
    expect(goalNear(goalsNow(farm).find((g) => g.def.id === 'eggs')!)).toBeNull()
    expect(nearestGoal(farm)?.def.id).toBe('milk')
    // claimed, it is on its next count, from the one before
    claimGoal('eggs')
    const next = goalsNow(farm).find((g) => g.def.id === 'eggs')!
    expect(goalNear(next)).toMatchObject({ stop: 2, at: 30, left: 20, share: 0, almost: false })
  })
})

describe('the way to each goal', () => {
  it('every goal with a place resolves to one on a new farm, its places on the map (the welcome back’s Go there)', () => {
    const off: (() => void)[] = []
    const put = (id: string, x = 0, z = 0) => off.push(registerInteractable({ id, label: id, position: { x, y: 0, z }, radius: 1, run: () => {} }))
    try {
      BEDS.forEach((_, i) => put(`farm-bed-${i}`, bedSpot(i).x, bedSpot(i).z))
      for (const p of PRODUCER_IDS) put(PRODUCERS[p].action)
      for (const m of MACHINE_IDS) put(`farm-${m}`)
      put('farm-queue')
      put('farm-office')
      put(CAR_ID)
      const ways = GOALS.filter((g) => g.go).map((g) => [g.id, walkTarget(g.go!)] as const)
      expect(ways.filter(([, at]) => at === null).map(([id]) => id)).toEqual([])
      // only the goals with no one place have none: coins, surprises, the bought trees' fruit
      expect(GOALS.filter((g) => !g.go).map((g) => g.id)).toEqual(['earn', 'surprises', 'fruit'])
    } finally {
      off.forEach((f) => f())
    }
  })
})
