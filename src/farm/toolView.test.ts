// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LADDERS, PRODUCERS, TOOLS, TOOL_KINDS, fullHerd, toolLadder, type ToolKind } from './data'
import { animalName, animals, buy, buyLadder, capacity, farm, freezeDay, resetFarm, room, setRandom, tick, toolTake, toolView, used } from './state'
import { levelPay } from './testSaves'

// What an animal's tool panel shows (./toolView.ts; the farm makes it in src/farm/state/producers.ts, toolView, and
// ./tool/ToolPanelView.tsx draws it): each place with what waits there and the time to the next one, how many a tap
// takes, the room in the barn, and its two upgrades as chips — each chip's price what buying its step takes, its "next"
// what the step gives, nothing after its top.

const HERD = { hens: 'hen', cows: 'cow', sheep: 'sheep' } as const

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setRandom(() => 0.99)
  farm.coins = 1_000_000
})
afterEach(() => {
  freezeDay(false)
  setRandom(null)
})

/** The herd full and its tool bought. */
function ownTool(kind: ToolKind) {
  while (animals(kind) < fullHerd(kind)) expect(buy(HERD[kind])).toBe(true)
  expect(buyLadder(toolLadder(kind, 'tool'))).toBe(true)
}

describe("an animal's tool panel", () => {
  it('a place for each animal (the hens a nest each, the cows and the sheep by their names), with what waits there', () => {
    for (const kind of TOOL_KINDS) {
      ownTool(kind)
      const v = toolView(kind)
      expect([v.kind, v.name, v.good, v.look, v.art]).toEqual([kind, TOOLS[kind].name, PRODUCERS[kind].good, TOOLS[kind].look, TOOLS[kind].art])
      expect(v.spots).toHaveLength(animals(kind))
      expect(v.spots.map((s) => s.name)).toEqual(v.spots.map((_, i) => animalName(kind, i) || `Nest ${i + 1}`))
      expect(v.spots.map((s) => s.has)).toEqual(farm.producers[kind].stock)
    }
    expect(toolView('cows').spots[0].name).toBe('Bella')
    expect(toolView('hens').spots[0].name).toBe('Nest 1')
  })

  it("a place's countdown is the time its next one takes: one second short, none; at it, one more", () => {
    for (const kind of TOOL_KINDS) {
      ownTool(kind)
      farm.producers[kind].stock = farm.producers[kind].stock.map(() => 0)
      farm.producers[kind].timer = farm.producers[kind].timer.map((_, i) => 3 + i)
      const spot = toolView(kind).spots[1]
      expect(spot.seconds).toBe(Math.ceil(PRODUCERS[kind].every - 4))
      expect(spot.next).toBeCloseTo(4 / PRODUCERS[kind].every)
      tick(spot.seconds - 1)
      expect(toolView(kind).spots[1].has, kind).toBe(0)
      tick(1)
      expect(toolView(kind).spots[1].has, kind).toBe(1)
      // a full place waits for nothing: no countdown
      farm.producers[kind].stock[0] = toolView(kind).spots[0].most
      expect(toolView(kind).spots[0]).toMatchObject({ next: 0, seconds: 0 })
    }
  })

  it('a tap takes what the panel says a tap takes, into the barn whose room and count it shows', () => {
    ownTool('sheep')
    farm.producers.sheep.stock = farm.producers.sheep.stock.map(() => 3)
    const v = toolView('sheep')
    expect([v.store, v.room, v.stored, v.capacity]).toEqual(['barn', room('barn'), used('barn'), capacity('barn')])
    expect(toolTake('sheep', 0)).toBe(v.perTap)
    expect(toolView('sheep')).toMatchObject({ room: v.room - v.perTap, stored: v.stored + v.perTap })
    // a step of "more a tap": the panel says two, and a tap takes two
    buyLadder('sheep-tap')
    expect(toolView('sheep').perTap).toBe(2)
    expect(toolTake('sheep', 1)).toBe(2)
  })

  it('each upgrade chip: its price is what the step takes, its "next" what the step gives; at its top no next, and nothing more to buy', () => {
    for (const kind of TOOL_KINDS) {
      ownTool(kind)
      for (const part of ['hold', 'tap'] as const) {
        const id = toolLadder(kind, part)
        const chip = () => toolView(kind).ladders.find((l) => l.id === id)!
        expect(chip()).toMatchObject({ part, k: 0, steps: LADDERS[id].levels })
        for (let k = 0; k < LADDERS[id].levels; k++) {
          const before = chip()
          const coins = farm.coins
          const paid = farm.xp.paid
          expect(buyLadder(id)).toBe(true)
          expect(coins - (farm.coins - levelPay(paid)), `${id} step ${k + 1}`).toBe(before.price)
          expect(chip()).toMatchObject({ k: k + 1, now: before.next })
        }
        expect(chip().next).toBeNull()
        const coins = farm.coins
        expect(buyLadder(id)).toBe(false)
        expect(farm.coins).toBe(coins)
      }
      // the places hold as the top step says: ten
      expect(toolView(kind).spots.every((s) => s.most === 10)).toBe(true)
    }
  })
})
