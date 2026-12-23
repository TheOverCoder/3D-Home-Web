// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LADDERS, SELLABLE, XP_FOR, cropById } from './data'
import { ladderPrice } from './market'
import { sized } from './prize'
import { farmProblems } from './rules.check'
import { resetPrices, setPrice } from './priceBook'
import {
  bagHome,
  bagRoom,
  bagUsed,
  bagWaits,
  buyLadder,
  cameBack,
  capacity,
  driveTo,
  endRun,
  farm,
  findInRun,
  findThere,
  gainXp,
  giveAsk,
  grow,
  harvestWild,
  houseNow,
  knownGoods,
  ladderOpen,
  makeRoomPreview,
  passAsk,
  pickWild,
  plantWild,
  quietWilds,
  resetFarm,
  sawLandmark,
  setEventClock,
  setRandom,
  startRun,
  takeFind,
  tick,
  tickRun,
  unlockAll,
  waitingFor,
  wanted,
  wildSpotNow,
  wildsOpen,
  wildsStatus,
} from './state'
import { savedNow, seeded, startFrom } from './testSaves'
import { WILDS, wishAsk, wishOf } from './wilds'
import { forageAt, gladeAt, type CellId } from '../wilds/places'
import { SIGHTS, sightAt } from '../wilds/sights'
import { levelOf, xpAt } from './xp'
import { useHome } from '../store'

// The wilds, in the save (src/farm/state/wilds.ts): planting and gathering in the wild country, the bag home, the
// village's requests, the desert's challenges, the time away, and what a save left in the middle of one comes back to.

const cells = Array.from({ length: 441 }, (_, k): CellId => `${(k % 21) - 10},${Math.floor(k / 21) - 10}`)
const glades = cells.filter((c) => gladeAt(c))
const forage = cells.filter((c) => forageAt(c)?.good === 'mushroom')

function atLevel(level: number) {
  const need = xpAt(level) - farm.xp.points
  if (need > 0) gainXp('goal', Math.ceil(need / XP_FOR.goal))
}

beforeEach(() => {
  setRandom(seeded(4))
  resetFarm()
  unlockAll(false)
  atLevel(WILDS.opens)
  farm.coins = 1_000_000
  farm.storage = { silo: 10, barn: 10 }
})
afterEach(() => {
  expect(farmProblems()).toEqual([])
  setRandom(null)
  unlockAll(true)
  quietWilds(true)
  setEventClock(null)
})

/** Yosef's door with his next wish at it. */
function houseWish() {
  const { wish, at } = wishOf(0, farm.wilds.ties[0])!
  farm.wilds.houses[0] = { ask: wishAsk(wish, at), left: 5000 }
  return houseNow(0)
}

describe('the old gates', () => {
  it('open at their level, and nothing is done behind them before it', () => {
    expect(wildsOpen()).toBe(true)
    resetFarm()
    expect(wildsOpen()).toBe(false)
    expect([plantWild(glades[0], 'corn'), pickWild(forage[0]), takeFind('0,0'), startRun(), ladderOpen('bag')]).toEqual([0, 0, 0, null, false])
  })
})

describe('the wild country', () => {
  it('one press plants the four places at the farm’s seed price; it is ripe in two hours and waits', () => {
    const coins = farm.coins
    const xp = farm.xp.points
    expect(plantWild(glades[0], 'corn')).toBe(4)
    expect(coins - farm.coins).toBe(4 * cropById('corn').seedCost)
    expect(farm.xp.points - xp).toBe(4 * XP_FOR.plant)
    expect(wildSpotNow(glades[0])).toEqual({ stage: 'growing', crop: 'corn', n: 4, seconds: 7200 })
    // (planted already; no glade there)
    expect([
      plantWild(glades[0], 'corn'),
      plantWild(
        cells.find((c) => !gladeAt(c))!,
        'corn',
      ),
    ]).toEqual([0, 0])
    grow(7199)
    expect(harvestWild(glades[0])).toBe(0)
    grow(1)
    grow(40_000)
    expect(wildSpotNow(glades[0])).toMatchObject({ stage: 'ripe', n: 4 })
    expect(harvestWild(glades[0])).toBe(4 * cropById('corn').yield)
    expect([wildSpotNow(glades[0]).stage, bagUsed(), farm.wilds.done.planted]).toEqual(['empty', 16, 1])
  })

  it('plants as many places as the coins allow, a crop that is open, twelve glades at most', () => {
    farm.coins = 2 * cropById('corn').seedCost
    expect(plantWild(glades[0], 'corn')).toBe(2)
    expect(plantWild(glades[1], 'corn')).toBe(0)
    farm.coins = 9999
    for (const g of glades.slice(1, 14)) plantWild(g, 'lettuce')
    expect(farm.wilds.spots).toHaveLength(WILDS.spots)
    expect(plantWild(glades[13], 'lettuce')).toBe(0)
    resetFarm()
    expect(plantWild(glades[0], 'melon')).toBe(0)
  })

  it('the harvest festival ripens them twice as fast', () => {
    // (a Wednesday)
    setEventClock(new Date(2026, 10, 18, 12).getTime())
    plantWild(glades[0], 'corn')
    expect(wildSpotNow(glades[0]).seconds).toBe(3600)
    grow(3600)
    expect(wildSpotNow(glades[0]).stage).toBe('ripe')
  })

  it('a place goes whole into the bag or stays where it is', () => {
    driveTo('wilds')
    farm.wilds.bag = { corn: 9 }
    plantWild(glades[0], 'corn')
    grow(7200)
    // (room for eleven: two places of four)
    expect(harvestWild(glades[0])).toBe(8)
    expect([wildSpotNow(glades[0]).n, bagRoom()]).toEqual([2, 3])
    // (three places are left in it, and it is not called full)
    expect(useHome.getState().toast?.text).toBe('+ 8 corn cobs · the rest stays right here')
    expect(harvestWild(glades[0])).toBe(0)
    expect(useHome.getState().toast?.text).toBe('Your bag has room for only 3. This stays right here.')
    expect(wildSpotNow(glades[0]).n).toBe(2)
  })

  it('seeds that cost nothing (the prices page may say so) are sown with an empty purse, and the coins stay a number', () => {
    setPrice('seeds:corn', 0)
    try {
      farm.coins = 0
      expect(plantWild(glades[0], 'corn')).toBe(4)
      expect(farm.coins).toBe(0)
    } finally {
      resetPrices()
    }
  })

  it('a small thing is picked whole, and is there again after its while; the oldest is forgotten past 64', () => {
    const f = forageAt(forage[0])!
    expect(pickWild(forage[0])).toBe(f.n)
    expect(farm.got.mushroom).toBe(f.n)
    expect(pickWild(forage[0])).toBe(0)
    grow(WILDS.regrow - 1)
    expect(pickWild(forage[0])).toBe(0)
    grow(1)
    farm.wilds.bag = { corn: 20 }
    expect(pickWild(forage[0])).toBe(0)
    farm.wilds.bag = {}
    expect(pickWild(forage[0])).toBe(f.n)
    const all = cells.filter((c) => forageAt(c))
    for (const c of all.slice(0, 80)) {
      farm.wilds.bag = {}
      pickWild(c)
    }
    expect(farm.wilds.picked.length).toBe(Math.min(64, all.length))
  })

  it('a sight’s find is taken whole, is there again after five hours, and is remembered in the save; the oldest is forgotten past forty', () => {
    const of = (kind: string) => cells.filter((c) => sightAt(c)?.kind === kind)
    const [bees] = of('bee-tree')
    driveTo('wilds')
    expect(findThere(bees)).toBe(true)
    expect(takeFind(bees)).toBe(3)
    expect([farm.wilds.bag.honey, farm.got.honey, farm.wilds.done.foraged, findThere(bees), takeFind(bees)]).toEqual([3, 3, 3, false, 0])
    expect(useHome.getState().toast?.text).toBe('+ 3 jars of honey from the bee tree')
    // (a load keeps what is gone, and for how long)
    expect((savedNow().wilds as typeof farm.wilds).taken).toEqual([{ at: bees, left: WILDS.refind }])
    grow(WILDS.refind - 1)
    expect(findThere(bees)).toBe(false)
    grow(1)
    expect(findThere(bees)).toBe(true)
    // no room for all of it: it stays
    farm.wilds.bag = { corn: bagRoom() + bagUsed() - 2 }
    expect(takeFind(bees)).toBe(0)
    expect([findThere(bees), useHome.getState().toast?.text]).toEqual([true, 'Your bag has room for only 2. This stays right here.'])
    // each kind has its own find; where there is no sight, nothing
    for (const kind of Object.keys(SIGHTS) as (keyof typeof SIGHTS)[]) {
      farm.wilds.bag = {}
      expect(takeFind(of(kind)[2])).toBe(SIGHTS[kind].find.n)
      expect(farm.wilds.bag).toEqual({ [SIGHTS[kind].find.good]: SIGHTS[kind].find.n })
    }
    expect(takeFind('9999999,0')).toBe(0)
    farm.wilds.taken = []
    const all = cells.filter((c) => sightAt(c)).slice(0, WILDS.takenKept + 5)
    for (const c of all) {
      farm.wilds.bag = {}
      expect(takeFind(c)).toBeGreaterThan(0)
    }
    expect([farm.wilds.taken.length, findThere(all[4]), findThere(all[5])]).toEqual([WILDS.takenKept, true, false])
  })

  it('a landmark is found once', () => {
    expect([sawLandmark('pond'), sawLandmark('pond'), sawLandmark('nowhere' as never)]).toEqual([true, false, false])
    expect(farm.wilds.seen).toEqual(['pond'])
  })
})

describe('the bag home', () => {
  it('goes into the stores as far as they have room; the rest waits in it and goes in as room comes', () => {
    farm.storage.silo = 1
    farm.inv.corn = capacity('silo') - 5
    farm.wilds.bag = { corn: 8, mushroom: 3 }
    expect(knownGoods()).not.toContain('mushroom')
    expect(bagHome()).toBe(5)
    expect(farm.wilds.bag).toEqual({ corn: 3, mushroom: 3 })
    // (the tree's lemons wait for the silo too)
    expect([bagWaits('silo'), waitingFor('silo') - farm.producers.tree.stock[0]]).toEqual([6, 6])
    // (what waits can be made room for: the way out of a full store)
    expect(makeRoomPreview('silo').goods).toHaveLength(1)
    farm.inv.corn -= 10
    tick(1)
    expect([bagUsed(), farm.inv.mushroom]).toEqual([0, 3])
    // a good the farm has had: from now on it is asked for
    expect(knownGoods()).toContain('mushroom')
  })

  it('stays in the bag while you are out there, and gives no XP', () => {
    driveTo('wilds')
    farm.wilds.bag = { corn: 8 }
    tick(5)
    expect([bagUsed(), bagHome(), bagWaits('silo')]).toEqual([8, 0, 0])
    driveTo('farm')
    const xp = farm.xp.points
    tick(1)
    expect([bagUsed(), farm.xp.points]).toEqual([0, xp])
  })
})

describe("the wilds' ladders", () => {
  it('the bag grows by fives, then by tens; the big one waits for the first', () => {
    expect([bagRoom(), buyLadder('bag-big')]).toEqual([20, false])
    for (let k = 0; k < LADDERS.bag.levels; k++) {
      const coins = farm.coins
      expect(buyLadder('bag')).toBe(true)
      expect(coins - farm.coins).toBe(ladderPrice('bag', k))
    }
    expect([bagRoom(), buyLadder('bag'), buyLadder('bag-big'), bagRoom()]).toEqual([50, false, true, 60])
  })

  it('a house bought asks at once; patience lets what is asked stand longer', () => {
    expect(houseNow(1).open).toBe(false)
    buyLadder('village')
    expect(houseNow(1)).toMatchObject({ open: true, left: 7200 })
    expect(houseNow(1).ask).not.toBeNull()
    grow(0)
    buyLadder('patience')
    expect(houseNow(1).left).toBe(14_400)
    expect(houseNow(0).left).toBe(0)
  })
})

describe('the village', () => {
  /** The first house asking, the stores holding all of it. */
  function asked() {
    quietWilds(false)
    grow(1)
    const ask = houseNow(0).ask!
    for (const l of ask.lines) farm.inv[l.good] += l.want
    return ask
  }

  it('is quiet where the game is tested, and its first house asks as soon as it is not', () => {
    grow(100_000)
    expect(houseNow(0).ask).toBeNull()
    quietWilds(false)
    grow(1)
    expect(houseNow(0)).toMatchObject({ open: true, left: 7200 })
    expect(farm.wilds.houses.slice(1).every((h) => !h.ask)).toBe(true)
  })

  it('giving it all pays its coins and its thing, counts as sold, and the house rests', () => {
    const ask = asked()
    const spareBefore = ask.lines.map((l) => farm.inv[l.good])
    const want = wanted(ask.lines[0].good)
    const { coins, stats, xp } = structuredClone({ coins: farm.coins, stats: farm.stats, xp: farm.xp })
    const level = levelOf(xp.points)
    expect(giveAsk(0)).toBe(true)
    // (no level on the way: its coins would be counted)
    expect(levelOf(farm.xp.points)).toBe(level)
    expect(farm.coins - coins).toBe(ask.coins + ('coins' in ask.thing ? ask.thing.coins : 0))
    expect(farm.stats.earned - stats.earned).toBe(ask.coins)
    expect(farm.stats.sold - stats.sold).toBe(ask.lines.reduce((n, l) => n + l.want, 0))
    expect(farm.xp.points - xp.points).toBeGreaterThanOrEqual(XP_FOR.favour + Math.floor(ask.coins / 5))
    ask.lines.forEach((l, i) => {
      const back = 'item' in ask.thing && ask.thing.item === l.good ? ask.thing.n : 0
      expect(farm.inv[l.good]).toBe(spareBefore[i] - l.want + back)
    })
    const h = houseNow(0)
    expect([h.ask, farm.wilds.done.helped, want - wanted(ask.lines[0].good), giveAsk(0)]).toEqual([null, 1, ask.lines[0].want, false])
    expect(h.left).toBeGreaterThanOrEqual(WILDS.quiet[0])
    expect(h.left).toBeLessThanOrEqual(WILDS.quiet[1])
  })

  it('nothing is given by halves; something else can be asked, and a request that stood its time goes', () => {
    const ask = asked()
    for (const l of ask.lines) farm.inv[l.good] = 0
    expect([houseNow(0).canGive, giveAsk(0)]).toEqual([false, false])
    expect([passAsk(0), passAsk(0), houseNow(0).ask]).toEqual([true, false, null])
    grow(WILDS.quiet[1])
    expect(houseNow(0).ask).not.toBeNull()
    grow(7200)
    expect(houseNow(0).ask).toBeNull()
    expect(farm.stats.declined).toBe(0)
  })

  it('favours lead to a wish: granted, the next begins; asked for something else, it comes after one more', () => {
    const tie = () => farm.wilds.ties[0]
    asked()
    expect(giveAsk(0)).toBe(true)
    expect(tie()).toEqual({ favours: 1, wishes: 0 })
    const { ask } = houseWish()
    expect(ask?.wish).toBe(0)
    expect(passAsk(0)).toBe(true)
    expect(tie()).toEqual({ favours: WILDS.wishEvery - 1, wishes: 0 })
    const again = houseWish()
    for (const l of again.ask!.lines) farm.inv[l.good] = l.want
    expect(giveAsk(0)).toBe(true)
    expect(tie()).toEqual({ favours: 0, wishes: 1 })
  })

  it('closed doors and houses that are not there answer nothing', () => {
    asked()
    for (const k of [-1, 1, 6, 0.5]) expect([houseNow(k).open, giveAsk(k), passAsk(k)], String(k)).toEqual([false, false, false])
  })
})

describe('the desert', () => {
  it('a challenge is taken only out there, the camel train first; leaving with nothing uses nothing up', () => {
    expect(startRun()).toBeNull()
    driveTo('wilds')
    expect(startRun()).toMatchObject({ kind: 'train', found: [], left: 240 })
    expect(startRun()).toBeNull()
    expect(endRun()).toEqual([])
    expect(farm.wilds.desert).toEqual({ wait: 0, last: null, run: null })
  })

  it('the camels brought home are paid, whole with the desert’s first piece; then the map, once the caravan has rested', () => {
    driveTo('wilds')
    startRun()
    expect([findInRun(2), findInRun(2), findInRun(5), findInRun(-1)]).toEqual([true, false, false, false])
    expect(farm.wilds.desert.wait).toBe(WILDS.wait)
    for (const k of [0, 1, 3, 4]) findInRun(k)
    const coins = farm.coins
    const xp = farm.xp.points
    const prizes = endRun()
    expect(prizes).toContainEqual({ decor: 'clay-jar' })
    expect(farm.coins - coins).toBeGreaterThanOrEqual(5 * sized(0.5, 30))
    expect([farm.layout.stored['clay-jar'], farm.wilds.done.train, farm.xp.points]).toEqual([1, 1, xp])
    expect(startRun()).toBeNull()
    grow(WILDS.wait)
    expect(startRun()).toMatchObject({ kind: 'map', left: 0 })
    expect([findInRun(0), findInRun(1), farm.wilds.desert.wait]).toEqual([true, true, 0])
    findInRun(2)
    expect(farm.wilds.desert.wait).toBe(WILDS.wait)
    expect(endRun()).toContainEqual({ decor: 'potted-palm' })
    expect([farm.wilds.desert.last, farm.wilds.done.map]).toEqual(['map', 1])
  })

  /** Out there, with the caravan's lamps to light. */
  const lamps = () => {
    driveTo('wilds')
    farm.wilds.desert.last = 'map'
    return startRun()
  }

  it('the lamps are lit in their order, each giving back some of the clock, the last none; whole, it is paid like the others', () => {
    expect(lamps()).toMatchObject({ kind: 'lamps', found: [], left: 60 })
    expect([findInRun(1), findInRun(6), farm.wilds.desert.wait]).toEqual([false, false, 0])
    tickRun(20)
    expect([findInRun(0), findInRun(0), farm.wilds.desert.run!.left, farm.wilds.desert.wait]).toEqual([true, false, 55, WILDS.wait])
    for (const k of [1, 2, 3, 4, 5]) expect(findInRun(k)).toBe(true)
    tickRun(100)
    expect([farm.wilds.desert.run!.left, findInRun(6), farm.wilds.desert.run!.left]).toEqual([30, true, 30])
    // (the trail lit, its clock stands)
    tickRun(100)
    expect(farm.wilds.desert.run!.left).toBe(30)
    const coins = farm.coins
    expect(endRun()).toContainEqual({ decor: 'clay-jar' })
    expect(farm.coins - coins).toBeGreaterThanOrEqual(7 * sized(0.4, 30))
    expect([farm.wilds.desert.last, farm.wilds.done.lamps]).toEqual(['lamps', 1])
    grow(WILDS.wait)
    expect(startRun()).toMatchObject({ kind: 'train' })
  })

  it('out of time, no more lamps: those lit are paid, and the trail is not counted as done', () => {
    lamps()
    for (const k of [0, 1, 2]) findInRun(k)
    tickRun(1000)
    expect([findInRun(3), farm.wilds.desert.run!.left]).toEqual([false, 0])
    const coins = farm.coins
    expect(endRun().some((p) => 'decor' in p && p.decor === 'clay-jar')).toBe(false)
    expect(farm.coins - coins).toBeGreaterThanOrEqual(3 * sized(0.4, 30))
    expect([farm.wilds.desert.last, farm.wilds.done.lamps]).toEqual(['lamps', 0])
  })

  it('its clock runs out, and nothing more is found; the farm’s own time does not run it', () => {
    driveTo('wilds')
    startRun()
    findInRun(0)
    grow(500)
    expect(farm.wilds.desert.run!.left).toBe(240)
    tickRun(200)
    tickRun(-5)
    expect(farm.wilds.desert.run!.left).toBe(40)
    tickRun(200)
    expect([farm.wilds.desert.run!.left, findInRun(1)]).toEqual([0, false])
    expect(endRun().length).toBeGreaterThan(0)
    // (four camels are no whole train)
    expect(farm.wilds.done.train).toBe(0)
  })

  it('leaving in the middle pays what was found, by the gate or by closing the page', () => {
    driveTo('wilds')
    startRun()
    findInRun(0)
    let coins = farm.coins
    driveTo('farm')
    expect([farm.wilds.desert.run, farm.coins > coins]).toEqual([null, true])
    grow(WILDS.wait)
    driveTo('wilds')
    startRun()
    for (const k of [0, 1, 2]) findInRun(k)
    coins = farm.coins
    startFrom(savedNow())
    expect([farm.wilds.desert.run, farm.wilds.desert.last, farm.wilds.done.map, farm.place]).toEqual([null, 'map', 1, 'farm'])
    expect(farm.coins).toBeGreaterThan(coins)
  })
})

describe('time away', () => {
  it('ripens the glades, brings the requests and the caravan, and says so', () => {
    quietWilds(false)
    plantWild(glades[0], 'corn')
    farm.wilds.desert.wait = 3600
    farm.wilds.done.helped = 1
    farm.wilds.houses[0] = { ask: null, left: 6000 }
    setRandom(() => 0.1)
    const r = cameBack(3 * 3600)!
    expect(r.wilds).toEqual({ ripe: 1, asks: 1, challenge: true })
    expect(wildsStatus()).toMatchObject({ ripe: 1, asks: 1, wait: 0, run: null })
    expect(cameBack(3 * 60)!.wilds).toEqual({ ripe: 0, asks: 0, challenge: false })
  })

  it('tells of a request that came in the place of one that went, not of one that still stands', () => {
    quietWilds(false)
    farm.wilds.done.helped = 1
    setRandom(() => 0.1)
    grow(1)
    const first = houseNow(0).ask
    expect(first).not.toBeNull()
    expect(cameBack(600)!.wilds.asks).toBe(0)
    // (it stands two hours, the house is quiet for about an hour, and it asks again)
    expect(cameBack(3 * 3600)!.wilds.asks).toBe(1)
    expect(houseNow(0).ask).not.toBeNull()
    expect(houseNow(0).ask).not.toBe(first)
  })

  it('a farm from before the wilds has nothing there yet, and plays on', () => {
    const old = savedNow()
    delete old.wilds
    startFrom(old)
    expect(farm.wilds.houses).toHaveLength(6)
    expect(SELLABLE).toContain('mushroom')
  })
})
