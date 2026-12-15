// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cropById, LADDERS, MACHINES } from './data'
import {
  addJob,
  bedProgress,
  buyDecor,
  buyLadder,
  decorLanding,
  eventsNow,
  farm,
  freezeDay,
  ladderLevel,
  lineShort,
  machineDone,
  machineProgress,
  machineRecipe,
  moveDecor,
  neighboursQuiet,
  passedWaiting,
  placeDecor,
  plant,
  quietNeighbours,
  quietSteps,
  resetFarm,
  setEventClock,
  setRandom,
  spawnVisitor,
  takePassed,
  tick,
  waiting,
} from './state'

// What the panels and the hint read of the farm (src/farm/state): each read gives what the farm holds, as it changes.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setRandom(() => 0.5)
})
afterEach(() => {
  setRandom(null)
  setEventClock(null)
  quietSteps(true)
  takePassed()
})

describe('what the farm shows of itself', () => {
  it("a bed's progress: none while empty, its share of the crop's time, whole once ripe", () => {
    expect(bedProgress(0)).toBe(0)
    const grow = cropById('lettuce').growSeconds
    farm.beds[0].crop = 'lettuce'
    farm.beds[0].growth = grow / 4
    expect(bedProgress(0)).toBeCloseTo(0.25, 9)
    farm.beds[0].growth = grow * 3
    expect(bedProgress(0)).toBe(1)
  })

  it('what the line wants that the basket cannot give: per good the fewest more, the fewest first; nothing once there is enough', () => {
    for (const id of Object.keys(farm.inv)) farm.inv[id as keyof typeof farm.inv] = 0
    farm.inv.egg = 1
    spawnVisitor({ want: 'egg', qty: 4, offer: 9, queued: true })
    spawnVisitor({ want: 'egg', qty: 3, offer: 9, queued: true })
    spawnVisitor({ want: 'lettuce', qty: 1, offer: 9, queued: true })
    expect(waiting()).toHaveLength(3)
    expect(lineShort()).toEqual([
      { item: 'lettuce', count: 1 },
      { item: 'egg', count: 2 },
    ])
    farm.inv.egg = 4
    farm.inv.lettuce = 1
    expect(lineShort()).toEqual([])
  })

  it('the events on now: none while they are off; on a Wednesday the harvest festival', () => {
    expect(eventsNow()).toEqual([])
    setEventClock(new Date(2026, 10, 18, 10).getTime())
    expect(eventsNow().map((o) => o.id)).toEqual(['harvest'])
    // (Monday before the market opens: a quiet hour)
    setEventClock(new Date(2026, 10, 16, 7).getTime())
    expect(eventsNow()).toEqual([])
  })

  it("where a piece dragged would land is where it is put down: on the grid, a quarter turn, the farm's rules", () => {
    farm.coins = 1000
    expect(buyDecor('bush')).toBe(true)
    const placed = placeDecor('bush', { x: 2, z: 0, rot: 0 })
    expect(placed.ok).toBe(true)
    const id = placed.id!
    const to = { x: 3.13, z: 1.38, rot: 5 }
    const land = decorLanding(id, to)
    expect(moveDecor(id, to).ok).toBe(true)
    const d = farm.layout.decor.find((x) => x.id === id)!
    expect({ x: d.x, z: d.z, rot: d.rot }).toEqual(land)
    // a piece the farm does not have lands where it is dragged
    expect(decorLanding(-1, to)).toEqual(to)
  })

  it("a ladder's step is the farm's, and goes up with each bought", () => {
    farm.coins = 100_000
    expect(ladderLevel('rate')).toBe(0)
    expect(buyLadder('rate')).toBe(true)
    expect(ladderLevel('rate')).toBe(1)
    expect(ladderLevel('rate')).toBe(farm.ladders.rate)
    expect(LADDERS.rate.levels).toBeGreaterThan(1)
  })

  it('a machine: what it works on and how far, then the first thing done; nothing with an empty queue', () => {
    const recipe = MACHINES.loom.recipes[0]
    expect([machineRecipe('loom'), machineProgress('loom')]).toEqual([null, 0])
    for (const [item, n] of Object.entries(recipe.needs)) farm.inv[item as keyof typeof farm.inv] = (n ?? 0) * 2
    expect(addJob('loom', recipe.id)).toBe(true)
    expect(machineRecipe('loom')).toBe(recipe)
    // a second into the job: under way, not done
    const before = farm.machines.loom.progress
    tick(1)
    const p = machineProgress('loom')
    expect(p).toBeGreaterThan(0)
    expect(p).toBeLessThan(1)
    expect(farm.machines.loom.progress).toBeGreaterThan(before)
    for (let k = 0; k < 2000 && !machineDone('loom').length; k++) tick(1)
    expect(machineDone('loom')).toHaveLength(1)
    expect([machineRecipe('loom'), machineProgress('loom')]).toEqual([recipe, 0])
  })

  it('the neighbours: quiet where the game is tested, and as set', () => {
    expect(neighboursQuiet()).toBe(true)
    quietNeighbours(false)
    expect(neighboursQuiet()).toBe(false)
    quietNeighbours(true)
    expect(neighboursQuiet()).toBe(true)
  })

  it('the steps passed wait where they are until the hint takes them', () => {
    quietSteps(false)
    takePassed()
    expect(passedWaiting()).toEqual([])
    // the first step is to plant: a bed sown passes it a frame later
    tick(0.1)
    farm.coins = 1000
    expect(plant(0, 'lettuce')).toBe(true)
    tick(0.1)
    const waitingNow = [...passedWaiting()]
    expect(waitingNow.length).toBeGreaterThan(0)
    expect(passedWaiting()).toEqual(waitingNow)
    expect(takePassed()).toEqual(waitingNow)
    expect(passedWaiting()).toEqual([])
  })
})
