// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRODUCE, SLOT_LEVELS, WAIT_LEVELS, type ProduceId } from '../data'
import type { Order } from '../orders'
import { buyOffice, canFill, farm, fillOrder, fillRequest, nextChapterNow, orderAt, orderPlaces, orderWaitSeconds, resetFarm, setRandom } from '../state'
import { levelPay, playedSave, seeded, startFrom } from '../testSaves'
import { SPECIAL_KEY, canPut, clock, goingIn, nameOf, officeRows, requestKey, requestOf, specialPlank } from './view'

// What the order board draws (./view.ts; ./OrdersBoard.tsx draws it, src/farm/OrdersPanel.tsx feeds it the farm's): a
// good's name for its count, the office's two upgrades (now → after the next step, at the price the step takes), what
// Put in would move into an order before it is pressed (the same as the press moves), and the keys of the requests
// pinned above the board.

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  setRandom(seeded(3))
})
afterEach(() => {
  setRandom(null)
  vi.restoreAllMocks()
})

/** An order of these lines (good, wanted, in already). */
const order = (...lines: [ProduceId, number, number][]): Order => ({ id: 1, lines: lines.map(([good, want, have]) => ({ good, want, have })), coins: 10, surprise: false })

describe("a good's name", () => {
  it('one is its name, any other count its plural', () => {
    expect([nameOf('egg', 1), nameOf('egg', 2), nameOf('wool', 1), nameOf('wool', 3), nameOf('lemon_cake', 1), nameOf('lemon_cake', 0)]).toEqual([
      'egg',
      'eggs',
      'fleece',
      'fleeces',
      'lemon cake',
      'lemon cakes',
    ])
    for (const p of PRODUCE) expect([nameOf(p.id, 1), nameOf(p.id, 5)]).toEqual([p.name, p.plural])
  })

  it('a wait as the clock writes it, rounded up', () => {
    expect([clock(600), clock(598.2), clock(59.1), clock(0)]).toEqual(['10:00', '9:59', '1:00', '0:00'])
  })
})

describe("the office's upgrades", () => {
  it("a new farm's: three orders at a time and a new one every ten minutes, each step at what buying it costs, up to its top", () => {
    farm.coins = 1_000_000
    const rows = () => Object.fromEntries(officeRows(farm.office).map((r) => [r.id, r]))
    expect(rows().slots).toMatchObject({ pic: 'clipboard', level: 0, max: false, now: '3 at a time', next: '4 at a time', price: 80 })
    expect(rows().wait).toMatchObject({ pic: 'hourglass-done', level: 0, max: false, now: '10:00', next: '9:00', price: 60 })
    for (const [id, steps] of [
      ['slots', SLOT_LEVELS],
      ['wait', WAIT_LEVELS],
    ] as const) {
      for (let k = 0; k < steps; k++) {
        const before = rows()[id]
        expect(before.max).toBe(false)
        const coins = farm.coins
        const paid = farm.xp.paid
        expect(buyOffice(id)).toBe(true)
        // the price shown is what it took (a level its XP reached brought coins of its own)
        expect(coins - (farm.coins - levelPay(paid))).toBe(before.price)
        // what the row said comes next is what the board has now
        expect(rows()[id]).toMatchObject({ level: k + 1, now: before.next })
      }
      expect(rows()[id].max).toBe(true)
      const coins = farm.coins
      expect(buyOffice(id)).toBe(false)
      expect(farm.coins).toBe(coins)
    }
    // at the top: nine at a time, one every five minutes, as the board runs
    expect([rows().slots.now, rows().wait.now]).toEqual(['9 at a time', '5:00'])
    expect([rows().slots.now, rows().wait.now]).toEqual([`${orderPlaces()} at a time`, clock(orderWaitSeconds())])
  })

  it('a step dearer than the one before, from the levels it is given (the design lab gives its own)', () => {
    const r = officeRows({ slots: 2, wait: 4 })
    expect(r.map((x) => [x.id, x.level, x.max, x.now, x.next, x.price])).toEqual([
      ['slots', 2, false, '5 at a time', '6 at a time', 80 + 40 * 2],
      ['wait', 4, false, '6:00', '5:00', 60 + 30 * 4],
    ])
    expect(officeRows({ slots: SLOT_LEVELS, wait: WAIT_LEVELS }).map((x) => x.max)).toEqual([true, true])
  })
})

describe('Put in, before it is pressed', () => {
  it('only what an order still lacks, as much as the silo and the barn hold of it; a line all in, or a good not held, moves nothing', () => {
    const o = order(['egg', 3, 1], ['milk', 2, 2], ['cloth', 1, 0], ['tomato', 4, 0])
    expect(goingIn({ egg: 5, milk: 9, tomato: 1 }, o)).toEqual([
      ['egg', 2],
      ['tomato', 1],
    ])
    expect(canPut({ egg: 5, milk: 9, tomato: 1 }, o)).toBe(3)
    expect(goingIn({ egg: 1 }, o)).toEqual([['egg', 1]])
    expect([goingIn({}, o), canPut({}, o), canPut({ milk: 9 }, o)]).toEqual([[], 0, 0])
  })

  it('on a farm played a while, every order: the press moves exactly what the board said it would, and canFill agrees', () => {
    startFrom(playedSave())
    Object.assign(farm.inv, { egg: 2, milk: 1, wool: 5, flour: 1, tomato: 3, lettuce: 9, carrot: 1 })
    let seen = 0
    for (let k = 0; k < farm.orders.length; k++) {
      const o = orderAt(k)
      if (!o) continue
      seen++
      const want = goingIn(farm.inv, o)
      const n = canPut(farm.inv, o)
      expect(canFill(k), `order ${k}`).toBe(n > 0)
      const inv = { ...farm.inv }
      const have = o.lines.map((l) => l.have)
      expect(fillOrder(k)).toBe(n)
      // each good left the silo or the barn by as much as the board showed, and went into its line
      for (const [good, m] of want) expect(inv[good] - farm.inv[good], good).toBe(m)
      expect(o.lines.map((l, j) => l.have - have[j])).toEqual(o.lines.map((l) => want.find(([g]) => g === l.good)?.[1] ?? 0))
      // and now nothing more of it can go in
      expect(canPut(farm.inv, o)).toBe(0)
    }
    expect(seen).toBeGreaterThanOrEqual(2)
  })
})

describe('a request pinned above the board', () => {
  it('goes by a key below every place of the board: −1 the first, −2 the next, and back to its place among the requests', () => {
    expect([requestKey(0), requestKey(1), requestKey(2)]).toEqual([-1, -2, -3])
    for (let i = 0; i < 6; i++) {
      expect(requestOf(requestKey(i))).toBe(i)
      expect(requestKey(i)).toBeLessThan(0)
    }
  })

  it("the board's Put in for a request's key fills that request, as much as the board said", () => {
    expect(nextChapterNow()).toBe(true)
    const r = farm.requests[0]
    const [first] = r.lines
    farm.inv[first.good] = first.want + 5
    const n = canPut(farm.inv, r)
    expect(n).toBe(r.lines.reduce((sum, l) => sum + Math.min(l.want - l.have, farm.inv[l.good]), 0))
    expect(fillRequest(requestOf(requestKey(0)))).toBe(n)
    expect(first.have).toBe(first.want)
  })
})

describe("the special order's plank", () => {
  const full = order(['lettuce', 2, 2])
  const now = { open: true, order: null as Order | null, next: 400, tip: 0, drive: null as 'go' | 'fill' | 'tractor' | null }

  it('not open yet: the level it opens at', () => {
    expect(specialPlank({ ...now, open: false }, 8, 1200)).toEqual({ kind: 'locked', level: 8 })
  })

  it('none on the board: the wait for the next, of how long', () => {
    expect(specialPlank(now, 8, 1200)).toEqual({ kind: 'wait', left: 400, every: 1200 })
  })

  it('an order: its tip, and what its button does — fill, drive, or wait for the tractor', () => {
    const half = order(['lettuce', 2, 1])
    expect(specialPlank({ ...now, order: half, tip: 10, drive: 'fill' }, 8, 1200)).toEqual({ kind: 'order', order: half, tip: 10, tips: 1, drive: 'fill' })
    expect(specialPlank({ ...now, order: full, tip: 10, drive: 'go' }, 8, 1200)).toMatchObject({ drive: 'go' })
    expect(specialPlank({ ...now, order: full, tip: 10, drive: 'tractor' }, 8, 1200)).toMatchObject({ drive: 'tractor' })
  })

  it("the plank's order is a copy: the board holds it while the goods fly", () => {
    const plank = specialPlank({ ...now, order: full, tip: 10, drive: 'go' }, 8, 1200)
    expect(plank.kind === 'order' && plank.order).not.toBe(full)
    expect(plank.kind === 'order' && plank.order.lines[0]).not.toBe(full.lines[0])
  })

  it('its key is no place of the board and no request', () => {
    expect(SPECIAL_KEY).toBeGreaterThan(orderPlaces() + 100)
    expect(requestOf(requestKey(0))).not.toBe(SPECIAL_KEY)
  })
})
