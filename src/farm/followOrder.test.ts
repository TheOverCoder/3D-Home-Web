// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerInteractable } from '../lib/interaction'
import { useWalk } from '../lib/route/walking'
import { useHome } from '../store'
import { BEDS, type CropId, type ProduceId } from './data'
import { followOf, linkFor, orderOf } from './followOrder'
import { useFollowing, unfollow } from './following'
import { sourceOf } from './firstSteps'
import type { Order } from './orders'
import { orderWay } from './OrdersPanel'
import { bedSpot, farm, fillOrder, resetFarm, sendOrder } from './state'

// An order followed (./followOrder.ts): the next thing to do for it on this farm, down from what it asks for to what that
// is made from; what is said, how many there are, whether it can be done now; and the board's way there (orderWay in
// ./OrdersPanel.tsx), which starts the walk and follows the order.

const order = (id: number, ...lines: [ProduceId, number, number?][]): Order => ({ id, lines: lines.map(([good, want, have = 0]) => ({ good, want, have })), coins: 10, surprise: false })
/** The order on the board's first place, and what the chip says of it. */
const saysOf = (...lines: [ProduceId, number, number?][]) => {
  const o = order(9001, ...lines)
  farm.orders[0] = { order: o }
  const f = followOf(farm, o)
  return f && { of: f.good && `${f.good} ${f.have}/${f.want}`, do: f.link.do, good: f.link.good, now: f.link.now }
}
const says = (good: ProduceId, want: number, have = 0) => saysOf([good, want, have])
const sow = (i: number, crop: CropId, growth: number, water = 1000) => Object.assign(farm.beds[i], { crop, growth, water })
const built = () => farm.beds.flatMap((b, i) => (b.built ? [i] : []))
/** Every built bed with a crop still growing in it. */
const allTaken = (crop: CropId) => built().forEach((i) => sow(i, crop, 1))
const none = () => {
  for (const p of Object.values(farm.producers)) p.stock.fill(0)
  for (const g of Object.keys(farm.inv) as ProduceId[]) farm.inv[g] = 0
}

const off: (() => void)[] = []
beforeEach(() => {
  localStorage.clear()
  resetFarm()
  none()
  farm.coins = 100
  // (every machine bought, but where a test is about one that is not)
  for (const m of Object.values(farm.machines)) m.owned = true
  unfollow()
  useWalk.setState({ id: null, item: null, seq: 0, ended: null })
})
afterEach(() => {
  off.splice(0).forEach((f) => f())
  useHome.setState({ map: null, panel: null })
})

describe('the next thing to do for an order', () => {
  it('a good whose machine is not bought, or is made of one, is passed over for the others; alone, there is no way', () => {
    farm.machines.mill.owned = false
    expect(says('flour', 2)).toBe(null)
    // (the cake waits for flour there is no mill for)
    expect(says('lemon_cake', 1)).toBe(null)
    expect(saysOf(['lemon_cake', 1], ['carrot', 4])).toEqual({ of: 'carrot 0/4', do: 'plant', good: 'carrot', now: true })
    // what the mill makes in store, the cake can be got on with
    Object.assign(farm.inv, { flour: 5, sugar: 5 })
    expect(says('lemon_cake', 1)).toMatchObject({ of: 'lemon_cake 0/1' })
  })

  it('a crop: plant it, wait for it, water it, harvest it; with every bed taken, free one', () => {
    expect(says('carrot', 4)).toEqual({ of: 'carrot 0/4', do: 'plant', good: 'carrot', now: true })
    // (six carrots a bed: enough on their way)
    sow(0, 'carrot', 1)
    expect(says('carrot', 4)).toEqual({ of: 'carrot 0/4', do: 'grow', good: 'carrot', now: false })
    // more wanted than grows, and a bed free: plant more
    expect(says('carrot', 9)).toMatchObject({ do: 'plant', now: true })
    farm.beds[0].water = 0
    expect(says('carrot', 9)).toMatchObject({ do: 'water', good: 'carrot', now: true })
    farm.beds[0].growth = 1e6
    expect(says('carrot', 9)).toMatchObject({ do: 'harvest', good: 'carrot', now: true })
    allTaken('lettuce')
    expect(says('carrot', 4)).toEqual({ of: 'carrot 0/4', do: 'free', good: null, now: false })
    farm.beds[0].water = 0
    expect(says('carrot', 4)).toMatchObject({ do: 'free', now: true })
    expect(linkFor(farm, 'carrot', 4)!.target).toEqual({ bed: ['ripe', 'thirsty', 'growing'] })
  })

  it('no coins for the seeds: planting is still what is next, not something to do now', () => {
    farm.coins = 0
    expect(says('carrot', 4)).toEqual({ of: 'carrot 0/4', do: 'plant', good: 'carrot', now: false })
  })

  it('a made good: down to what is short for it, then the machine, then taking it out', () => {
    expect(says('cloth', 1)).toEqual({ of: 'cloth 0/1', do: 'soon', good: 'wool', now: false })
    farm.producers.sheep.stock[0] = 1
    expect(says('cloth', 1)).toEqual({ of: 'cloth 0/1', do: 'collect', good: 'wool', now: true })
    farm.inv.wool = 1
    expect(says('cloth', 1)).toMatchObject({ do: 'make', good: 'cloth', now: true })
    farm.machines.loom.jobs = ['wool']
    expect(says('cloth', 1)).toMatchObject({ do: 'work', good: 'cloth', now: false })
    // two wanted, one on the loom: one more can go in
    expect(says('cloth', 2)).toMatchObject({ of: 'cloth 0/2', do: 'make', now: true })
    farm.machines.loom.done = 1
    expect(says('cloth', 2)).toMatchObject({ do: 'collect', good: 'cloth', now: true })
    farm.inv.cloth = 1
    farm.machines.loom.jobs = []
    farm.machines.loom.done = 0
    expect(says('cloth', 2)).toMatchObject({ of: 'cloth 1/2', do: 'make' })
  })

  it('a machine full of other things done is emptied first', () => {
    farm.inv.wheat = 1
    farm.machines.mill.jobs = ['sugarcane', 'sugarcane', 'sugarcane']
    expect(says('flour', 1)).toMatchObject({ do: 'work', now: false })
    // (none of it is in there: never "Being made")
    expect(linkFor(farm, 'flour', 1)!.word).toBe('Machine busy')
    farm.machines.mill.done = 1
    expect(says('flour', 1)).toMatchObject({ do: 'collect', now: true })
    expect(linkFor(farm, 'flour', 1)!.say).toBe('Empty the mill for bags of flour')
  })

  it('of all it is short of, the first that can be done now — not the first on the order, nor the first ingredient', () => {
    // the cake is short of flour first (its wheat grows, enough of it), then of sugar (no cane), then eggs
    sow(0, 'wheat', 1)
    Object.assign(farm.inv, { sugar: 1, milk: 1, lemon: 2 })
    farm.producers.hens.stock[0] = 2
    expect(sourceOf(farm, 'lemon_cake')).toBe('wheat')
    expect(says('lemon_cake', 1)).toEqual({ of: 'lemon_cake 0/1', do: 'collect', good: 'egg', now: true })
    // nothing to do: what it waits for first
    farm.producers.hens.stock[0] = 0
    expect(says('lemon_cake', 1)).toEqual({ of: 'lemon_cake 0/1', do: 'grow', good: 'wheat', now: false })
    // the second good of the order, while the first grows
    farm.producers.cows.stock[0] = 1
    expect(says('wheat', 4), 'alone').toMatchObject({ do: 'grow' })
    expect(saysOf(['wheat', 4], ['milk', 3])).toEqual({ of: 'milk 1/3', do: 'collect', good: 'milk', now: true })
  })

  it('once the stores can fill it: send it, at the office; the special order is driven', () => {
    farm.inv.egg = 2
    expect(says('egg', 3, 1)).toEqual({ of: null, do: 'send', good: null, now: true })
    expect(followOf(farm, order(1, ['egg', 3, 3]))!.link).toMatchObject({ word: 'Send it', target: { id: 'farm-office' } })
    farm.special.order = order(7, ['egg', 1])
    expect(followOf(farm, farm.special.order)!.link).toMatchObject({ do: 'drive', word: 'Drive it' })
  })

  it('a good the farm has no place for: nothing to say', () => {
    expect(says('mushroom', 1)).toBeNull()
  })
})

describe('the order followed', () => {
  it('is found on the board, among the requests or as the special order, until it is sent', () => {
    const o = order(9001, ['egg', 2])
    farm.orders[0] = { order: o }
    farm.requests = [order(9002, ['egg', 1])]
    farm.special.order = order(9003, ['egg', 1])
    expect([9001, 9002, 9003, 9004].map((id) => orderOf(farm, id)?.id ?? null)).toEqual([9001, 9002, 9003, null])
    farm.inv.egg = 2
    fillOrder(0)
    expect(sendOrder(0)).toBe(true)
    expect(orderOf(farm, 9001)).toBeNull()
  })
})

describe('Show me on the board (orderWay)', () => {
  const put = (id: string, x: number, z: number) => off.push(registerInteractable({ id, label: id, position: { x, y: 0, z }, radius: 1, run: () => {} }))
  const onMap = () => {
    useHome.setState({ map: 'farm', panel: { kind: 'orders' } })
    BEDS.forEach((_, i) => put(`farm-bed-${i}`, bedSpot(i).x, bedSpot(i).z))
    for (const id of ['farm-mill', 'farm-oven', 'farm-nest', 'farm-office']) put(id, 1, 1)
  }

  it('walks to the first thing that can be done, in its picture, and follows the order', () => {
    onMap()
    const o = order(9001, ['flour', 1])
    const way = orderWay(o)
    if (way.kind !== 'walk') throw new Error(way.kind)
    expect(way.say).toBe('Plant sheaves of wheat')
    expect(way.pic).toContain('wheat')
    way.run()
    expect(useWalk.getState().id).toMatch(/^farm-bed-/)
    expect(useHome.getState().panel).toBeNull()
    expect(useFollowing.getState()).toEqual({ id: 9001, to: useWalk.getState().id })
  })

  it('a crop with no bed growing it and none free: to a bed to free, never a dead press', () => {
    onMap()
    allTaken('lettuce')
    const way = orderWay(order(9001, ['carrot', 2]))
    expect(way).toMatchObject({ kind: 'walk', say: 'Free a bed' })
  })

  it('a remote opens the machine of the next thing, and follows the order; with nowhere to go it says where the good is from', () => {
    onMap()
    farm.ladders['machine-remote'] = 1
    farm.inv.wheat = 1
    const way = orderWay(order(9001, ['flour', 1]))
    expect(way).toMatchObject({ kind: 'open', words: 'Open the mill' })
    if (way.kind === 'open') way.run()
    expect(useHome.getState().panel).toMatchObject({ kind: 'machine', id: 'mill' })
    expect(useFollowing.getState().id).toBe(9001)
    expect(orderWay(order(9001, ['mushroom', 1]))).toEqual({ kind: 'none', why: 'Picked in the wild country' })
  })
})
