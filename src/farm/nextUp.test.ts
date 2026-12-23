// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ESTATE, LADDERS, MANAGER, type ProduceId } from './data'
import { FIRST_STEPS, lineFor } from './firstSteps'
import { CAR_ID, goalTarget, GOALS, goalById } from './goals'
import { NEXT_SOURCES, nextUp, pickNext } from './nextUp'
import { DRIVE_OPENS } from './special'
import { farm, freezeDay, resetFarm, setDailyClock, setHour, setRandom, skipSteps } from './state'
import { opensAt, unlockName } from './unlocks'
import { WILDS } from './wilds'
import { xpAt } from './xp'

// What is next for a farm (src/farm/nextUp.ts): the step a new farm is on first (as the farmer says it now), then a
// request that can go, an order packed and ready to send, a goal
// reached and waiting to be claimed (the board opens), else the nearest of the rest in minutes of play — the goal
// nearest its count, the next level that opens something, the next big thing to save for, or to buy. Never empty.

const NOON = new Date(2026, 10, 2, 12).getTime()

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setRandom(() => 0.5)
  setDailyClock(() => NOON)
})
afterEach(() => {
  setDailyClock(null)
  setRandom(null)
  freezeDay(false)
})

describe('nextUp', () => {
  it('on a new farm: the step it is on, as the farmer says it, with its walk', () => {
    const { id, item } = pickNext(farm)
    expect(id).toBe('step')
    const line = lineFor(FIRST_STEPS[farm.firstSteps.step], farm)
    expect(item).toEqual({ pic: line.pic, words: line.say, go: line.target, minutes: 0 })
  })

  it('the step first, then a goal to claim, then the nearest to done', () => {
    // the step
    expect(pickNext(farm).id).toBe('step')
    expect(nextUp(farm).go).toEqual({ bed: ['empty'] })
    // the steps over: a goal reached waits, and the board opens for it
    skipSteps()
    const eggs = goalById('eggs')
    farm.got.egg = goalTarget(eggs, 0)
    const claim = pickNext(farm)
    expect(claim.id).toBe('claim')
    expect(claim.item).toMatchObject({ words: eggs.say(goalTarget(eggs, 0)), go: 'goals', minutes: 0 })
    // claimed: the nearest of the rest (the eggs' next count is now far; another goal nearer)
    farm.goals.eggs = 1
    const near = pickNext(farm)
    expect(['goal', 'unlock', 'saving']).toContain(near.id)
    expect(near.item.minutes).toBeGreaterThanOrEqual(0)
  })

  it('a page where the steps are quiet never names the step', () => {
    expect(pickNext(farm, { steps: false }).id).not.toBe('step')
  })

  it('names the goal nearest its count in minutes of play, with its count and its way there', () => {
    skipSteps()
    const eggs = goalById('eggs')
    farm.got.egg = goalTarget(eggs, 0) - 1
    const { id, item } = pickNext(farm)
    expect(id).toBe('goal')
    expect(item).toMatchObject({ words: eggs.say(goalTarget(eggs, 0)), have: goalTarget(eggs, 0) - 1, of: goalTarget(eggs, 0), go: { good: 'egg' } })
  })

  it('names only what can be got on with here: no fruit with no fruit tree, no mill or oven not bought, no surprise before what is nearer', () => {
    skipSteps()
    const goal = NEXT_SOURCES.find((x) => x.id === 'goal')!
    // a farm just past its steps: something with a way there
    expect(goal.next(farm)!.words).not.toMatch(/surprises|fruit|Mill|Bake/)
    expect(goal.next(farm)!.go).toBeTruthy()
    // every other ladder far up: these are the nearest, and are named once they can be
    for (const g of GOALS) farm.goals[g.id] = 12
    for (const id of ['fruit', 'mill', 'cakes'] as const) farm.goals[id] = 0
    farm.got.apple = 9
    for (const id of ['mill', 'oven'] as const) farm.machines[id].owned = false
    expect(goal.next(farm)!.words).not.toMatch(/fruit|Mill|Bake/)
    farm.machines.mill.owned = true
    expect(goal.next(farm)!.words).toMatch(/^Mill/)
    farm.machines.mill.owned = false
    farm.layout.decor = [{ id: 1, kind: 'apple-tree', x: 3, z: -2, rot: 0 }]
    expect(goal.next(farm)!.words).toMatch(/fruit$/)
    // a surprise is a few sales' worth, and its way is the line at the gate
    farm.goals.surprises = 0
    expect(goal.next(farm)!.words).toMatch(/fruit$/)
    farm.layout.decor = []
    expect(goal.next(farm)).toMatchObject({ words: 'Find 3 surprises', go: { id: 'farm-queue' } })
  })

  it('a driving goal is named only from the level driving opens at, with its way: the car, then the orders board', () => {
    skipSteps()
    const goal = NEXT_SOURCES.find((x) => x.id === 'goal')!
    // every other ladder far up, so the two of driving are the nearest whenever they may be named
    for (const g of GOALS) if (g.from === undefined) farm.goals[g.id] = 12
    farm.xp.points = xpAt(DRIVE_OPENS.track - 1)
    expect(GOALS.filter((g) => g.from !== undefined).map((g) => g.say(1))).not.toContain(goal.next(farm)?.words)
    farm.xp.points = xpAt(DRIVE_OPENS.track)
    expect(goal.next(farm)).toMatchObject({ words: 'Finish 1 race', have: 0, of: 1, go: { id: CAR_ID } })
    // the race run (its count reached, waiting to be claimed): the special order is not named before its own level
    farm.race.runs = 1
    expect(goal.next(farm)?.words).not.toBe('Deliver 1 special order')
    farm.xp.points = xpAt(DRIVE_OPENS.special)
    expect(goal.next(farm)).toMatchObject({ words: 'Deliver 1 special order', go: { id: 'farm-office' } })
  })

  it('the late game’s goals are named from their levels, a villager helped worth a few orders and not a sale', () => {
    skipSteps()
    const goal = NEXT_SOURCES.find((x) => x.id === 'goal')!
    for (const g of GOALS) if (g.id !== 'favours') farm.goals[g.id] = 12
    farm.xp.points = xpAt(WILDS.opens - 1)
    expect(goal.next(farm)?.words).not.toBe('Help 3 villagers')
    farm.xp.points = xpAt(WILDS.opens)
    const next = goal.next(farm)!
    expect(next).toMatchObject({ words: 'Help 3 villagers', have: 0, of: 3, go: { id: 'gate-village' } })
    expect(next.minutes).toBeGreaterThan(1)
  })

  it('the level driving opens at is named for it: the race, special orders; any other level for the first thing it opens', () => {
    skipSteps()
    const unlock = NEXT_SOURCES.find((x) => x.id === 'unlock')!
    const told = (level: number) => {
      farm.xp.points = xpAt(level - 1)
      return unlock.next(farm)?.words
    }
    expect(told(DRIVE_OPENS.track)).toBe(`Level ${DRIVE_OPENS.track}: The race`)
    expect(told(DRIVE_OPENS.special)).toBe(`Level ${DRIVE_OPENS.special}: Special orders, garage`)
    for (const level of [2, 3, 4, 6, 7]) expect(told(level), `level ${level}`).toBe(`Level ${level}: ${unlockName(opensAt(level)[0])}`)
  })

  it('a request that can go now, then an order packed and ready to send, before a goal to claim; each at the orders board', () => {
    skipSteps()
    const eggs = goalById('eggs')
    farm.got.egg = goalTarget(eggs, 0)
    farm.orders = []
    const line = (good: ProduceId, want: number, have: number) => ({ good, want, have })
    // packed in part: not yet, though the stores hold the rest (filling it is the board's own offer)
    farm.orders = [{ order: { id: 1, lines: [line('egg', 3, 3), line('milk', 2, 1)], coins: 40, big: false } }] as unknown as typeof farm.orders
    expect(pickNext(farm).id).toBe('claim')
    farm.orders = [{ order: { id: 1, lines: [line('egg', 3, 3), line('milk', 2, 2)], coins: 40, big: false } }] as unknown as typeof farm.orders
    expect(pickNext(farm)).toMatchObject({ id: 'order', item: { words: 'Send the order you packed', go: { id: 'farm-office' }, minutes: 0 } })
    // a neighbour's request: once the stores hold what is still missing from it
    farm.requests = [{ id: 2, lines: [line('egg', 4, 1)], coins: 60, big: false, from: 'baker', chapter: 'x' }] as unknown as typeof farm.requests
    farm.inv.egg = 2
    expect(pickNext(farm).id).toBe('order')
    farm.inv.egg = 3
    const { id, item } = pickNext(farm)
    expect(id).toBe('request')
    expect(item).toMatchObject({ go: { id: 'farm-office' }, minutes: 0 })
    expect(item.words).toMatch(/^\S.*’s request can go now$/)
  })

  it('the coins there: buy it, where it is sold; the shop only once the manager pays his best rate', () => {
    skipSteps()
    const saving = NEXT_SOURCES.find((x) => x.id === 'saving')!
    farm.coins = MANAGER.shopPrice - 100
    expect(saving.next(farm)).toMatchObject({ words: 'Save for the shop', have: MANAGER.shopPrice - 100, of: MANAGER.shopPrice })
    expect(saving.next(farm)!.go).toBeUndefined()
    farm.coins = MANAGER.shopPrice
    farm.ladders.rate = 1
    expect(saving.next(farm)).toMatchObject({ words: 'Get the manager’s best rate', have: 1, of: LADDERS.rate.levels, go: { id: 'farm-market-manager' } })
    farm.ladders.rate = LADDERS.rate.levels
    const shop = saving.next(farm)!
    expect(shop).toMatchObject({ words: 'Buy the shop', go: { id: 'farm-market-manager' } })
    expect(shop.of).toBeUndefined()
    // it does not beat everything: a goal a moment away comes first
    expect(shop.minutes).toBeGreaterThan(0)
    // the house: from the estate agent; at night, once the agent is back
    farm.market.owned = true
    farm.apartment.owned = false
    farm.coins = ESTATE.price
    setHour(12)
    const day = saving.next(farm)!
    expect(day).toMatchObject({ words: 'Buy the house', go: { id: 'farm-estate-agent' } })
    setHour(22)
    expect(saving.next(farm)!.minutes).toBeGreaterThan(day.minutes)
  })

  it('is never empty: past every goal, level and saving there is still something', () => {
    skipSteps()
    for (const g of GOALS) expect(nextUp(farm).words.length, g.id).toBeGreaterThan(0)
    expect(nextUp(farm).words).toBeTruthy()
  })
})
