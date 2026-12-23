// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BEDS, LADDERS, SELLABLE, XP_FOR, cropById, storeOf } from './data'
import { RACE, SPECIAL, tipFor } from './special'
import { sized } from './prize'
import { levelOf, xpAt } from './xp'
import { EVENTS, TIMES_MOST, resetEvents, setEvent } from './week'
import {
  buyLadder,
  cameBack,
  capacity,
  declineSpecial,
  deliverSpecial,
  driveTo,
  failSpecial,
  farm,
  fillSpecial,
  finishRace,
  gainXp,
  grow,
  ladderLevel,
  ladderOpen,
  makeRoomPreview,
  quietSpecial,
  plant,
  raceNow,
  resetFarm,
  setCalendarStep,
  setEventClock,
  setRandom,
  specialNow,
  specialOpen,
  specialTip,
  tractorHome,
  unlockAll,
  undoSpecial,
} from './state'
import { savedNow, seeded, startFrom } from './testSaves'
import { farmProblems } from './rules.check'

// Driving, in the save (src/farm/state/special.ts): the special order's clock, its filling, its delivery and its
// failure; the race's record and what it pays; the garage's ladders.

/** XP up to a level (the level's own coins and gift come in as it is reached, as in play). */
function atLevel(level: number) {
  const need = xpAt(level) - farm.xp.points
  if (need > 0) gainXp('goal', Math.ceil(need / XP_FOR.goal))
}
/** Brings the special order onto the board: its level, and its wait run out. */
function withSpecial() {
  atLevel(8)
  grow(SPECIAL.every)
  return farm.special.order!
}
/** Fills the special order from stores that hold all it asks. */
function filled() {
  const o = withSpecial()
  for (const l of o.lines) farm.inv[l.good] += l.want
  fillSpecial()
  return o
}

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  farm.visitors.length = 0
  setRandom(seeded(7))
  // locked by the level and the special orders coming, as in play
  unlockAll(false)
  quietSpecial(false)
})
afterEach(() => {
  setRandom(null)
  setCalendarStep(null)
  setEventClock(null)
  resetEvents()
  unlockAll(true)
  quietSpecial(true)
})

describe('the special order’s clock', () => {
  it('does not run before its level, and opens the garage with it', () => {
    atLevel(7)
    expect(specialOpen()).toBe(false)
    grow(5 * SPECIAL.every)
    expect(farm.special).toEqual({ next: SPECIAL.every, order: null, sent: 0, tips: 1 })
    expect(ladderOpen('tractor-speed')).toBe(false)
    atLevel(8)
    expect(specialOpen()).toBe(true)
    expect(ladderOpen('tractor-speed')).toBe(true)
  })

  it('is quiet where the game is tested: none comes by itself until a test asks', () => {
    atLevel(8)
    quietSpecial(true)
    grow(3 * SPECIAL.every)
    expect(farm.special).toEqual({ next: SPECIAL.every, order: null, sent: 0, tips: 1 })
    quietSpecial(false)
    grow(SPECIAL.every)
    expect(farm.special.order).not.toBeNull()
  })

  it('brings one after its wait, paid three times an order, and starts again', () => {
    atLevel(8)
    grow(SPECIAL.every - 1)
    expect(farm.special.order).toBeNull()
    expect(farm.special.next).toBeCloseTo(1)
    grow(1)
    const o = farm.special.order!
    expect(o.lines.length).toBeGreaterThanOrEqual(1)
    for (const l of o.lines) expect(SELLABLE).toContain(l.good)
    expect(o.coins % SPECIAL.pay).toBe(0)
    expect(o.surprise).toBe(false)
    expect(farm.special.next).toBe(SPECIAL.every)
    expect(specialNow()).toMatchObject({ open: true, order: o, full: false, drive: 'fill', tip: tipFor(o.coins / SPECIAL.pay, 0) })
    expect(farmProblems()).toEqual([])
  })

  it('holds one more ready while one waits, and never a pile: a night away brings two', () => {
    const first = withSpecial()
    grow(10 * SPECIAL.every)
    expect(farm.special.order).toBe(first)
    expect(farm.special.next).toBe(0)
    // the board's place freed: the next comes with the farm's next moment, and the one after only a whole wait later
    declineSpecial()
    expect(farm.special.order).toBeNull()
    grow(0.1)
    const second = farm.special.order!
    expect(second).not.toBe(first)
    expect(farm.special.next).toBe(SPECIAL.every)
    // (a slip of the finger is had back for a few seconds, its tip with it)
    farm.special.tips = 2
    declineSpecial()
    grow(5)
    expect(undoSpecial()).toBe(true)
    expect([farm.special.order, farm.special.tips, undoSpecial()]).toEqual([second, 2, false])
    declineSpecial()
    grow(11)
    expect(undoSpecial()).toBe(false)
    grow(SPECIAL.every - 17)
    expect(farm.special.order).toBeNull()
  })
})

describe('filling a special order', () => {
  it('takes what the stores have of what it asks, and is full when all is in', () => {
    const o = withSpecial()
    const [first] = o.lines
    farm.inv[first.good] += first.want - (first.want > 1 ? 1 : 0)
    const before = farm.inv[first.good]
    const put = fillSpecial()
    expect(put).toBe(Math.min(before, first.want))
    expect(first.have).toBe(put)
    expect(fillSpecial()).toBe(0)
    for (const l of o.lines) farm.inv[l.good] += l.want
    fillSpecial()
    expect(specialNow()).toMatchObject({ full: true, drive: 'go' })
    expect(farmProblems()).toEqual([])
  })

  it('counts as wanted goods: Make room never sells what it still asks for', () => {
    atLevel(8)
    // the silo full of lettuce, more of it ripe and waiting, and all of it asked for by the special order
    const i = farm.beds.findIndex((b, k) => b.built && !BEDS[k].expansion)
    farm.coins += 100
    plant(i, 'lettuce')
    farm.beds[i].growth = cropById('lettuce').growSeconds
    for (const g of SELLABLE) if (storeOf(g) === 'silo') farm.inv[g] = 0
    farm.inv.lettuce = capacity('silo')
    expect(makeRoomPreview('silo').goods.map((g) => g.item)).toEqual(['lettuce'])
    farm.special.order = { id: 1, lines: [{ good: 'lettuce', want: capacity('silo'), have: 0 }], coins: 30, surprise: false }
    expect(makeRoomPreview('silo').goods).toEqual([])
  })

  it('waits for the tractor: with crates to carry or a trip under way, you cannot take it out', () => {
    filled()
    expect(tractorHome()).toBe(true)
    farm.dispatch.waiting = 2
    expect(tractorHome()).toBe(false)
    expect(specialNow().drive).toBe('tractor')
  })

  it('gives everything back when declined, even past full', () => {
    const o = filled()
    const l = o.lines[0]
    const store = storeOf(l.good)
    const had = farm.inv[l.good]
    for (const g of SELLABLE) if (storeOf(g) === store && g !== l.good) farm.inv[g] = capacity(store)
    expect(declineSpecial()).toBe(true)
    expect(farm.inv[l.good]).toBe(had + l.want)
    expect(farm.special.order).toBeNull()
    expect(declineSpecial()).toBe(false)
  })
})

// Delivery day (the week's events, Tuesday: src/farm/week.ts): a special order's tip is paid twice over. The strength is
// fixed on the order (`farm.special.tips`), raised while it waits on such a day and kept: every place that shows the
// tip reads the one sum the delivery pays (`specialTip`). The week of 16 November 2026: Monday 16, Tuesday 17.
describe('delivery day: a special order’s tip is paid twice over', () => {
  const at = (day: number, hour: number, minute = 0, second = 0) => new Date(2026, 10, day, hour, minute, second).getTime()
  const base = () => farm.special.order!.coins / SPECIAL.pay

  it('an order that comes on delivery day shows a doubled tip, and is paid it', () => {
    setEventClock(at(17, 10))
    const o = filled()
    expect(farm.special.tips).toBe(2)
    expect(specialNow()).toMatchObject({ tips: 2, tip: 2 * tipFor(base(), 0) })
    expect(specialTip(0)).toBe(specialNow().tip)
    // the run's chip, half way down the fall: the same sum the delivery pays for that time
    const half = (SPECIAL.fast + SPECIAL.slow) / 2
    const shown = specialTip(half)
    expect(shown).toBe(tipFor(base(), half, 2))
    const coins = farm.coins
    const paid = deliverSpecial(half, 0)!
    expect(paid.tip).toBe(shown)
    expect(farm.coins).toBe(coins + o.coins + shown)
    // delivered: the next order starts again from what its own day is worth
    expect(farm.special.tips).toBe(1)
    expect(specialTip(0)).toBe(0)
    expect(farmProblems()).toEqual([])
  })

  it('on any other day, and with the events off, the tip is paid once', () => {
    filled()
    expect(farm.special.tips).toBe(1)
    expect(specialNow().tip).toBe(tipFor(base(), 0))
    setEventClock(at(18, 10))
    grow(1)
    expect(farm.special.tips).toBe(1)
    const once = Math.round(base())
    expect(deliverSpecial(0)!.tip).toBe(once)
  })

  it('an order that waited from the day before is raised as the day begins, on the farm’s next step', () => {
    setEventClock(at(16, 23, 59))
    filled()
    expect(specialNow().tips).toBe(1)
    const once = specialNow().tip
    setEventClock(at(17, 0))
    grow(0.016)
    expect(specialNow()).toMatchObject({ tips: 2, tip: 2 * once })
  })

  it('a deal made is kept: raised on delivery day, a drive across midnight or the day after pays what was shown', () => {
    setEventClock(at(17, 23, 59))
    filled()
    const shown = specialNow().tip
    expect(shown).toBe(2 * tipFor(base(), 0))
    // the run starts on Tuesday and ends on Wednesday
    setEventClock(at(18, 0, 1))
    grow(60)
    expect(specialNow().tip).toBe(shown)
    expect(specialTip(SPECIAL.fast)).toBe(shown)
    expect(deliverSpecial(SPECIAL.fast, 0)!.tip).toBe(shown)
  })

  it('a time away judges each step at its own time: back after midnight, the order that waited is raised; and kept through one', () => {
    setEventClock(at(16, 23, 0))
    filled()
    expect(farm.special.tips).toBe(1)
    // back at 00:01 on Tuesday after two minutes away
    setEventClock(at(17, 0, 1))
    cameBack(120)
    expect(farm.special.tips).toBe(2)
    const shown = specialNow().tip
    // away again, into Wednesday: still what was shown
    setEventClock(at(18, 0, 1))
    cameBack(120)
    expect(specialNow()).toMatchObject({ tips: 2, tip: shown })
    expect(deliverSpecial(0)!.tip).toBe(shown)
  })

  it('declined, or its load lost: a declined order takes its strength with it, a lost load keeps the order’s', () => {
    setEventClock(at(17, 10))
    filled()
    expect(failSpecial()).toBeGreaterThan(0)
    expect(farm.special.tips).toBe(2)
    expect(declineSpecial()).toBe(true)
    expect(farm.special).toMatchObject({ order: null, tips: 1 })
    expect(farmProblems()).toEqual([])
  })

  it('follows the row: its strength changed, or the event turned off (the admin dashboard)', () => {
    setEvent('delivery', { times: 3 })
    setEventClock(at(17, 10))
    filled()
    expect(specialNow()).toMatchObject({ tips: 3, tip: 3 * tipFor(base(), 0) })
    expect(declineSpecial()).toBe(true)
    setEvent('delivery', { off: true })
    grow(SPECIAL.every)
    expect(farm.special.order).not.toBeNull()
    expect(farm.special.tips).toBe(1)
    expect(EVENTS.delivery.off).toBe(true)
  })

  it('is kept in the save with the order, within what an event can be worth', () => {
    setEventClock(at(17, 10))
    filled()
    const shown = specialNow().tip
    const save = savedNow()
    expect(save.special).toMatchObject({ tips: 2 })
    setEventClock(null)
    startFrom({ ...save, time: Date.now() })
    expect(specialNow()).toMatchObject({ tips: 2, tip: shown })
    expect(farmProblems()).toEqual([])
    // a save that says more than any event gives, less than once, or rubbish
    for (const [tips, want] of [
      [99, TIMES_MOST],
      [0.2, 1],
      [-3, 1],
      ['double', 1],
      [undefined, 1],
    ] as const) {
      startFrom({ ...save, time: Date.now(), special: { ...(save.special as object), tips } })
      expect(farm.special.tips, String(tips)).toBe(want)
      expect(farmProblems()).toEqual([])
    }
    // and none without an order
    startFrom({ ...save, time: Date.now(), special: { next: 5, order: null, sent: 1, tips: 4 } })
    expect(farm.special.tips).toBe(1)
  })
})

describe('delivering a special order', () => {
  it('pays its coins and the tip its time earned, with two building materials for a clean drive', () => {
    const o = filled()
    const coins = farm.coins
    const sent = farm.stats.sent
    const xp = farm.xp.points
    const base = o.coins / SPECIAL.pay
    const paid = deliverSpecial(SPECIAL.fast, 0)!
    expect(paid).toMatchObject({ coins: o.coins, tip: tipFor(base, SPECIAL.fast), knocks: 0 })
    expect(paid.tip).toBe(Math.round(base))
    expect(paid.items).toHaveLength(SPECIAL.clean)
    expect(farm.coins).toBe(coins + o.coins + paid.tip)
    expect(farm.stats.sent).toBe(sent + 1)
    expect(farm.xp.points).toBeGreaterThan(xp)
    expect(farm.special).toMatchObject({ order: null, sent: 1 })
    expect(farmProblems()).toEqual([])
  })

  it('pays no tip for a slow drive, and one material less after a knock', () => {
    const o = filled()
    const coins = farm.coins
    const paid = deliverSpecial(SPECIAL.slow + 30, 2)!
    expect(paid.tip).toBe(0)
    expect(paid.items).toHaveLength(SPECIAL.knocked)
    expect(farm.coins).toBe(coins + o.coins)
  })

  it('needs a full order, and a time', () => {
    expect(deliverSpecial(60)).toBeNull()
    withSpecial()
    expect(deliverSpecial(60)).toBeNull()
    filled()
    expect(deliverSpecial(Number.NaN)).toBeNull()
    expect(deliverSpecial(-1)).toBeNull()
  })

  it('failed, puts the goods back even past full and keeps the order on the board, unpaid', () => {
    const o = filled()
    const l = o.lines[0]
    const store = storeOf(l.good)
    for (const g of SELLABLE) if (storeOf(g) === store && g !== l.good) farm.inv[g] = capacity(store)
    const coins = farm.coins
    const had = farm.inv[l.good]
    const all = o.lines.reduce((n, x) => n + x.want, 0)
    expect(failSpecial()).toBe(all)
    expect(farm.inv[l.good]).toBe(had + l.want)
    expect(farm.coins).toBe(coins)
    expect(farm.special.order).toBe(o)
    expect(o.lines.every((x) => x.have === 0)).toBe(true)
    expect(specialNow().drive).toBe('fill')
    // nothing aboard: nothing comes back twice
    expect(failSpecial()).toBe(0)
    expect(farmProblems()).toEqual([])
  })
})

describe('the race', () => {
  const [bronze, silver, gold] = RACE.times

  it('opens the track from its level', () => {
    atLevel(4)
    expect(driveTo('track')).toBe(false)
    atLevel(5)
    expect(driveTo('track')).toBe(true)
    expect(farm.place).toBe('track')
    expect(driveTo('farm')).toBe(true)
  })

  it('keeps the best time, and pays a medal once: coins by the level, building materials and XP', () => {
    atLevel(6)
    const level = levelOf(farm.xp.points)
    const coins = farm.coins
    const first = finishRace(bronze - 10)!
    expect(first).toMatchObject({ medal: 1, won: [1], best: true })
    expect(farm.coins).toBe(coins + sized(RACE.first[0].share, level))
    expect(first.prizes.filter((p) => 'item' in p)).toHaveLength(RACE.first[0].items)
    expect(first.xp).toBeGreaterThan(0)
    expect(raceNow()).toMatchObject({ best: bronze - 10, medal: 1, runs: 1 })
    // a slower finish changes no record
    expect(finishRace(bronze + 5000)).toMatchObject({ medal: 0, won: [], best: false, prizes: [] })
    expect(raceNow()).toMatchObject({ best: bronze - 10, medal: 1, runs: 2 })
    expect(farmProblems()).toEqual([])
  })

  it('pays the lower medals with a higher one won first', () => {
    atLevel(6)
    const level = levelOf(farm.xp.points)
    const coins = farm.coins
    const r = finishRace(gold - 100)!
    expect(r.won).toEqual([1, 2, 3])
    expect(farm.coins).toBe(coins + RACE.first.reduce((n, f) => n + sized(f.share, level), 0))
    expect(r.prizes.filter((p) => 'item' in p)).toHaveLength(RACE.first.reduce((n, f) => n + f.items, 0))
    expect(raceNow().medal).toBe(3)
  })

  it('pays a finish inside the bronze a little, three times a day and no more', () => {
    atLevel(6)
    const day = 86_400_000
    setCalendarStep(400 * day)
    finishRace(silver - 100)
    const level = levelOf(farm.xp.points)
    const small = sized(RACE.again.share, level)
    for (let k = 0; k < RACE.paid; k++) {
      const coins = farm.coins
      expect(finishRace(bronze - 100)!.won).toEqual([])
      expect(farm.coins, `finish ${k + 1}`).toBe(coins + small)
    }
    const coins = farm.coins
    expect(finishRace(bronze - 100)!.prizes).toEqual([])
    expect(farm.coins).toBe(coins)
    // and outside the bronze, nothing at all
    expect(finishRace(bronze + 1)!.prizes).toEqual([])
    // the next day pays again
    setCalendarStep(401 * day)
    expect(finishRace(bronze - 100)!.prizes.length).toBeGreaterThan(0)
    expect(farmProblems()).toEqual([])
  })

  it('counts no race that nobody could drive', () => {
    expect(finishRace(RACE.floor - 1)).toBeNull()
    expect(finishRace(Number.NaN)).toBeNull()
    expect(raceNow().runs).toBe(0)
  })

  it('keeps a race left standing for over an hour as an hour: the record holds its rule and comes back from a save', () => {
    expect(finishRace(3_700_000)).toMatchObject({ medal: 0, best: true })
    expect(raceNow().best).toBe(3_600_000)
    expect(farmProblems()).toEqual([])
  })
})

describe('the garage’s ladders', () => {
  it('are bought with coins, a level at a time, from the special orders’ level', () => {
    atLevel(7)
    farm.coins = 100_000
    expect(buyLadder('tractor-speed')).toBe(false)
    atLevel(8)
    farm.coins = 100_000
    expect(buyLadder('tractor-speed')).toBe(true)
    expect(ladderLevel('tractor-speed')).toBe(1)
    expect(farm.coins).toBe(100_000 - LADDERS['tractor-speed'].price[0])
    expect(buyLadder('tractor-strength')).toBe(true)
    expect(farmProblems()).toEqual([])
  })
})

describe('driving in a save', () => {
  it('keeps the special order, its clock and the race’s record', () => {
    const o = filled()
    finishRace(RACE.times[1] - 1)
    const save = savedNow()
    const lines = o.lines.map((l) => ({ ...l }))
    startFrom({ ...save, time: Date.now() })
    expect(farm.special.order!.lines).toEqual(lines)
    expect(farm.special.order!.coins).toBe(o.coins)
    expect(raceNow()).toMatchObject({ best: RACE.times[1] - 1, medal: 2, runs: 1 })
    expect(farmProblems()).toEqual([])
  })

  it('opens on the farm a save made on the track: the drive is not kept', () => {
    atLevel(5)
    driveTo('track')
    const save = savedNow()
    expect(save.place).toBe('track')
    startFrom({ ...save, time: Date.now() })
    expect(farm.place).toBe('farm')
  })

  it('reads a farm from before driving as one with no special order and no race yet', () => {
    const save = savedNow()
    delete save.special
    delete save.race
    startFrom({ ...save, time: Date.now() })
    expect(farm.special).toEqual({ next: SPECIAL.every, order: null, sent: 0, tips: 1 })
    expect(raceNow()).toEqual({ best: 0, medal: 0, runs: 0, paidDay: 0, paidN: 0 })
    // and rubbish as nothing
    startFrom({ ...save, time: Date.now(), special: { next: -9, order: { lines: 'x' }, sent: 'many' }, race: { best: 12, medal: 3, runs: -1 } })
    expect(farm.special).toEqual({ next: 0, order: null, sent: 0, tips: 1 })
    expect(raceNow()).toEqual({ best: 0, medal: 0, runs: 0, paidDay: 0, paidN: 0 })
    expect(farmProblems()).toEqual([])
  })
})
