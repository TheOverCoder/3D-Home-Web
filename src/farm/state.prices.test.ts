// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MACHINES, MACHINE_IDS, ORDERS, PRODUCE, SELLABLE, isItem, produceById, type MachineId, type ProduceId } from './data'
import { dayNumber } from './calendar'
import { dateKey, priceFactor } from './events'
import { MACHINE_LEVELS, machineLevel } from './machineView'
import { managerPay, managerPct, unitPrice } from './market'
import { moodOf, setMood } from './mood'
import { orderPay } from './orders'
import { priceOf } from './prices'
import { drawLucky, eventTime, fairPrice, farm, fillOrder, managerPays, orderAt, sellToManager, sendOrder, setEventClock, setRandom, spawnVisitor, tick } from './state'
import { levelPay, playedSave, seeded, startFrom } from './testSaves'

// No price a player sees changed when every price went through priceAt and the gate's offers through BUYER_OFFERS
// (update v1): priceOf and priceFor as they were written before (2026-11-18), word for word, against the game's own on
// today's farm — every good, each machine at every level, with the lucky draw on and off — and so every price made
// from them (a buyer's offer on the same dice, an order's pay, the manager's, a unit on your shelves).

const MAKER_BEFORE = new Map<ProduceId, MachineId>(MACHINE_IDS.flatMap((id) => MACHINES[id].recipes.map((r) => [r.makes, id] as const)))

/** priceOf as it was, with the parts the farm gave it then (start() in src/farm/state.ts): each machine's level's coins
 *  boost and the events' factor. */
function priceBefore(good: ProduceId): number {
  const base = produceById(good).price
  const maker = MAKER_BEFORE.get(good)
  const more = maker ? machineLevel(farm.machines[maker].worked).boost.coins : 0
  const price = more > 0 ? base * (1 + more) : base
  const k = priceFactor(good, farm.events, eventTime())
  return k !== 1 ? price * k : price
}

/** priceFor's offer as it was, for its roll `r`. */
function offerBefore(want: ProduceId, qty: number, r: number) {
  const factor = r < 0.15 ? 0.6 : r < 0.38 ? 0.85 : r < 0.66 ? 1 : r < 0.86 ? 1.25 : 1.6
  return Math.max(1, Math.round(priceBefore(want) * qty * factor))
}

/** A Saturday morning: the lucky draw's day. */
const SATURDAY = new Date(2026, 10, 21, 10).getTime()
let today: Record<string, unknown>

beforeAll(() => {
  today = playedSave()
})
beforeEach(() => {
  localStorage.clear()
  startFrom(today)
})
afterEach(() => {
  setEventClock(null)
  setMood(false)
  setRandom(null)
  vi.restoreAllMocks()
})

/** Every machine at the start of level n (1: new). */
const machinesAt = (n: number) => {
  for (const id of MACHINE_IDS) farm.machines[id].worked = MACHINE_LEVELS[n - 1].minutes * 60
}

/** Each way the farm can stand: every machine level, with the events off, and on the draw's day with each good drawn. */
function* everyDay(): Generator<string> {
  for (let n = 1; n <= MACHINE_LEVELS.length; n++) {
    machinesAt(n)
    setEventClock(null)
    yield `machines at level ${n}, no events`
    setEventClock(SATURDAY)
    for (const good of SELLABLE) {
      farm.events = { ...farm.events, draw: { day: dateKey(SATURDAY), goods: [good] } }
      yield `machines at level ${n}, ${good} drawn`
    }
  }
}

describe("today's prices, unchanged", () => {
  it('every good is worth what it was, to the last bit, at every machine level, with the lucky draw on and off', () => {
    let seen = 0
    for (const how of everyDay())
      for (const p of PRODUCE) {
        expect(priceOf(p.id), `${p.id}, ${how}`).toBe(priceBefore(p.id))
        seen++
      }
    expect(seen).toBe(MACHINE_LEVELS.length * (1 + SELLABLE.length) * PRODUCE.length)
    // (a lemon cake from a level-2 oven on the draw: a fifth more, and double)
    machinesAt(2)
    setEventClock(SATURDAY)
    farm.events = { ...farm.events, draw: { day: dateKey(SATURDAY), goods: ['lemon_cake'] } }
    expect(priceOf('lemon_cake')).toBeCloseTo(42 * 1.2 * 2, 10)
  })

  it('so is every price made from it: what goods are worth to a buyer, an order, the manager and your shelves', () => {
    // (the manager's, while the shop is his)
    farm.market.owned = false
    for (const how of everyDay())
      for (const good of SELLABLE) {
        const was = priceBefore(good)
        expect(fairPrice(good, 3), `${good}, ${how}`).toBe(Math.round(was * 3))
        expect(orderPay([{ good, want: 3 }])).toBe(Math.max(1, Math.round(was * 3 * ORDERS.markup)))
        farm.inv[good] = 7
        expect(managerPays(good)).toBe(managerPay(was, 7, managerPct(farm.ladders.rate)))
        expect(unitPrice(priceOf(good), 150)).toBe(unitPrice(was, 150))
      }
  })

  it("a buyer at the gate offers what they did on the same roll of the dice, at every step of the offers' odds", () => {
    const rolls = [0, 0.1, 0.15, 0.2, 0.38, 0.5, 0.66, 0.7, 0.86, 0.9, 0.999]
    for (const how of everyDay())
      for (const good of ['tomato', 'egg', 'cloth', 'lemon_cake', 'pumpkin'] as const)
        for (const r of rolls) {
          // the first roll the buyer takes is their offer's (one coming from a side given, and not a request rolled)
          vi.spyOn(Math, 'random').mockReturnValueOnce(r)
          const v = spawnVisitor({ want: good, qty: 3, from: 1 })
          expect(v.offer, `${good} at ${r}, ${how}`).toBe(offerBefore(good, 3, r))
          farm.visitors.length = 0
          vi.restoreAllMocks()
        }
  })
})

describe("the market's mood, with the lucky draw, and the next day", () => {
  const DAY = 86_400_000
  /** Every good's price with the day's factor at 1 (the machines' levels only), as a quiet day has it. */
  const quiet = () => Object.fromEntries(PRODUCE.map((p) => [p.id, priceOf(p.id)])) as Record<ProduceId, number>

  it("every good is worth its price × the day's mood, a drawn one double; a material never moves; the next day its own mood and no draw; quiet again, as before", () => {
    const fair = quiet()
    setEventClock(SATURDAY)
    setRandom(seeded(4))
    const drawn = drawLucky()!
    expect(drawn).toHaveLength(2)
    setMood(true)
    const day = dayNumber(SATURDAY)
    let moved = 0
    for (const p of PRODUCE) {
      if (isItem(p.id)) {
        expect(priceOf(p.id), p.id).toBe(fair[p.id])
        continue
      }
      expect(priceOf(p.id), p.id).toBeCloseTo(fair[p.id] * moodOf(p.id, day) * (drawn.includes(p.id) ? 2 : 1), 9)
      if (priceOf(p.id) !== fair[p.id]) moved++
    }
    expect(moved).toBe(SELLABLE.length)
    // Sunday: Sunday's mood, and the draw was Saturday's alone
    setEventClock(SATURDAY + DAY)
    for (const id of SELLABLE) expect(priceOf(id), id).toBeCloseTo(fair[id] * moodOf(id, day + 1), 9)
    // the mood quiet and the events off again: every price as it was
    setMood(false)
    setEventClock(null)
    expect(quiet()).toEqual(fair)
  })

  it("a sale pays through it: the manager pays for a drawn stack at its mood and double; an order made that day is priced at its goods' prices, and Send pays it", () => {
    setEventClock(SATURDAY)
    farm.events = { ...farm.events, draw: { day: dateKey(SATURDAY), goods: ['tomato', 'egg'] } }
    setMood(true)
    const day = dayNumber(SATURDAY)
    const fairOf = (good: ProduceId) => {
      const maker = MAKER_BEFORE.get(good)
      return produceById(good).price * (1 + (maker ? machineLevel(farm.machines[maker].worked).boost.coins : 0))
    }
    // the manager (while the shop is his): his rate of the tomatoes' price today, double and the day's mood
    farm.market.owned = false
    farm.inv.tomato = 7
    expect(priceOf('tomato')).toBeCloseTo(fairOf('tomato') * moodOf('tomato', day) * 2, 9)
    const pays = managerPay(priceOf('tomato'), 7, managerPct(farm.ladders.rate))
    expect(pays).toBeGreaterThan(managerPay(fairOf('tomato'), 7, managerPct(farm.ladders.rate)))
    let coins = farm.coins
    let paid = farm.xp.paid
    expect(sellToManager('tomato')).toBe(pays)
    expect(farm.coins - levelPay(paid) - coins).toBe(pays)
    // a new order made today (a place emptied and filled again as the farm runs): its pay is its goods at today's prices
    setRandom(seeded(9))
    farm.orders[0] = { wait: 0 }
    tick(0.01)
    const o = orderAt(0)!
    const today = o.lines.reduce((n, l) => n + fairOf(l.good) * moodOf(l.good, day) * (['tomato', 'egg'].includes(l.good) ? 2 : 1) * l.want, 0)
    expect(o.coins).toBe(Math.max(1, Math.round(today * ORDERS.markup)))
    expect(o.coins).toBe(orderPay(o.lines))
    for (const l of o.lines) farm.inv[l.good] = Math.max(farm.inv[l.good], l.want)
    fillOrder(0)
    coins = farm.coins
    paid = farm.xp.paid
    expect(sendOrder(0)).toBe(true)
    expect(farm.coins - levelPay(paid) - coins).toBe(o.coins)
  })
})
