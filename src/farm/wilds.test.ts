import { describe, expect, it, vi } from 'vitest'
import { CROPS, LADDERS, ORDERS, SELLABLE, cropById, type ProduceId } from './data'
import { DECOR_KINDS } from './decor'
import { isMade } from './economy'
import { orderPay } from './orders'
import { priceOf } from './prices'
import { sized, type Prize } from './prize'
import { seeded } from './testSaves'
import { VILLAGERS } from './village'
import { CAMELS, LANDMARKS, forageAt, gladeAt, type CellId } from '../wilds/places'
import * as places from '../wilds/places'
import { sightAt } from '../wilds/sights'
import {
  DESERT_PIECES,
  LANDMARK_NAMES,
  WILDS,
  bagCount,
  bagHolds,
  bagLadder,
  canFillAsk,
  freshWilds,
  gathered,
  housesOpen,
  isRipe,
  askOf,
  makeAsk,
  wishAsk,
  wishOf,
  type Ask,
  type Tie,
  lampGives,
  nextRun,
  RUN_KINDS,
  runClock,
  runMost,
  quietFor,
  runPrizes,
  runSize,
  runWhole,
  sanitizeWilds,
  standsFor,
  statusOf,
  wildCount,
  wildSeconds,
  wildsLine,
  type Run,
} from './wilds'

// (the world's own answer, counted)
vi.mock('../wilds/places', { spy: true })
const asked = vi.mocked(places.forageAt)

// The wilds' rules (src/farm/wilds.ts): the bag, the glades' time, what a villager asks and pays, what the desert's
// challenges pay, and the save made safe.

const none = { bag: 0, 'bag-big': 0, village: 0, patience: 0 }
const top = { bag: 6, 'bag-big': 5, village: 5, patience: 4 }
const farm = { level: 30, made: ['egg', 'flour', 'cloth'] as ProduceId[], decorOpen: () => true }
const cells = Array.from({ length: 441 }, (_, k): CellId => `${(k % 21) - 10},${Math.floor(k / 21) - 10}`)
const glades = cells.filter((c) => gladeAt(c))
const forage = cells.filter((c) => forageAt(c))
const sights = cells.filter((c) => sightAt(c))

describe('the numbers', () => {
  it('the bag, the houses and the patience grow with their ladders, as the ladders say', () => {
    expect([bagHolds(none), bagHolds({ ...none, bag: 6 }), bagHolds(top)]).toEqual([20, 50, 100])
    expect(LADDERS.bag.say(6)).toBe('50 places')
    expect(LADDERS['bag-big'].say(5)).toBe('100 places')
    expect([housesOpen(none), housesOpen(top)]).toEqual([1, WILDS.houses])
    expect(LADDERS.village.say(5)).toBe('6 houses')
    expect([standsFor(none), standsFor(top)]).toEqual([7200, 43_200])
    expect(LADDERS.patience.say(4)).toBe('12 hours')
    expect([bagLadder(none), bagLadder(top)]).toEqual(['bag', 'bag-big'])
    expect([quietFor(0), quietFor(1)]).toEqual([...WILDS.quiet])
  })

  it('nothing planted out there is ripe before two hours, and nothing takes longer than in a bed that does', () => {
    for (const c of CROPS) expect(wildSeconds(c.id), c.id).toBe(Math.max(7200, c.growSeconds))
    expect(isRipe({ at: '0,0', crop: 'corn', n: 4, t: 7199 })).toBe(false)
    expect(isRipe({ at: '0,0', crop: 'corn', n: 4, t: 7200 })).toBe(true)
  })

  it('the caravan begins with the camel train and then goes round all three', () => {
    expect([nextRun(null), nextRun('train'), nextRun('map'), nextRun('lamps')]).toEqual(['train', 'map', 'lamps', 'train'])
    expect([runSize('train'), runSize('map'), runSize('lamps')]).toEqual([CAMELS, 3, 7])
    // (the lamps' clock: a minute, and what every lamp but the last gives back)
    expect(RUN_KINDS.map((k) => [runClock(k), runMost(k)])).toEqual([
      [240, 240],
      [0, 0],
      [60, 150],
    ])
    expect([lampGives(0), lampGives(5), lampGives(6)]).toEqual([15, 15, 0])
  })
})

describe('what a villager asks for', () => {
  const inv = { egg: 9, flour: 5 }
  const known: ProduceId[] = ['egg', 'flour', 'cloth', 'lemon', 'corn']
  const asks = Array.from({ length: 400 }, (_, k) => makeAsk(farm, known, inv, seeded(k)))

  it('one to three goods the farm knows, for twice what an order would pay', () => {
    for (const a of asks) {
      expect(a.lines.length).toBeGreaterThanOrEqual(1)
      expect(a.lines.length).toBeLessThanOrEqual(3)
      expect(a.lines.every((l) => known.includes(l.good) && l.want >= 1)).toBe(true)
      expect(a.coins).toBe(orderPay(a.lines.map((l) => ({ ...l, have: 0 }))) * WILDS.pay)
    }
    // (half at least can be given at once: what the stores hold)
    expect(asks.filter((a) => canFillAsk(a, inv)).length).toBeGreaterThanOrEqual(200)
  })

  it('goods worth a walk through the gate: about WILDS.favour, one dear good more, a dozen of a cheap one at most', () => {
    const [from, to] = WILDS.favour
    // (a farm with something of everything)
    const many = Object.fromEntries(SELLABLE.map((g) => [g, 20]))
    const all = Array.from({ length: 600 }, (_, k) => makeAsk(farm, SELLABLE, many, seeded(k)))
    const worth = (a: Ask) => a.lines.reduce((s, l) => s + priceOf(l.good) * l.want, 0)
    const poor = all.filter((a) => a.lines.length < 3 && worth(a) < from * 0.5)
    expect(poor).toEqual([])
    for (const a of all) for (const l of a.lines) expect(l.want === 1 || (l.want <= WILDS.favourMost && l.want * priceOf(l.good) <= to * 1.5), `${l.want} ${l.good}`).toBe(true)
    // what the machines make is in most of them, the raw goods still in many
    const has = (made: boolean) => all.filter((a) => a.lines.some((l) => isMade(l.good) === made)).length / all.length
    expect(has(true)).toBeGreaterThan(0.6)
    expect(has(false)).toBeGreaterThan(0.25)
  })

  it('a farm with little in store is asked for what it knows, and never for more than it has when it is asked for that', () => {
    const few = Array.from({ length: 200 }, (_, k) => makeAsk(farm, ['cloth'], { egg: 3 }, seeded(k)))
    for (const a of few) expect(a.lines.length === 1 && (a.lines[0].good === 'cloth' || (a.lines[0].good === 'egg' && a.lines[0].want <= 3)), JSON.stringify(a.lines)).toBe(true)
    expect(new Set(few.map((a) => a.lines[0].good)).size).toBe(2)
    expect(makeAsk(farm, ['cloth'], {}, seeded(1)).lines[0].good).toBe('cloth')
  })

  it('and a thing with it: mostly building materials, never a good that is asked for', () => {
    const items = asks.filter((a) => 'item' in a.thing)
    const materials = items.filter((a) => 'item' in a.thing && !SELLABLE.includes(a.thing.item))
    const decor = asks.filter((a) => 'decor' in a.thing)
    expect(materials.length / asks.length).toBeGreaterThan(0.45)
    expect(decor.length / asks.length).toBeGreaterThan(0.12)
    for (const a of items) if ('item' in a.thing) expect(a.lines.map((l) => l.good)).not.toContain(a.thing.item)
    // (the desert's pieces are its own: no villager gives one)
    for (const a of decor) if ('decor' in a.thing) expect(DESERT_PIECES as readonly string[]).not.toContain(a.thing.decor)
    // a farm with no good and no decoration yet still gets a thing
    const bare = { level: 30, made: [], decorOpen: () => false }
    for (let k = 0; k < 50; k++) expect('item' in makeAsk(bare, known, {}, seeded(k)).thing).toBe(true)
  })
})

describe("a villager's wishes", () => {
  const YOSEF = 0
  const [first] = VILLAGERS.yosef.wishes
  const knows: ProduceId[] = [...first.lines.map((l) => l.good), 'corn']
  const ask = (tie: Tie, known = knows, seed = 1) => askOf(YOSEF, tie, farm, known, {}, seeded(seed))

  it('one is asked for once enough favours are done, for more than a favour pays, with its own thing', () => {
    expect(ask({ favours: WILDS.wishEvery - 1, wishes: 0 }).wish).toBeUndefined()
    const due = ask({ favours: WILDS.wishEvery, wishes: 0 })
    expect(due).toEqual({ lines: first.lines, coins: Math.round(WILDS.wishLeast * ORDERS.markup) * WILDS.wishPay, thing: first.thing, wish: 0 })
    expect(WILDS.wishPay).toBeGreaterThan(WILDS.pay)
  })

  it('every wish of everyone brings far more than a favour does: its coins, less what its goods fetch at home', () => {
    const net = (a: Ask) => a.coins - a.lines.reduce((s, l) => s + priceOf(l.good) * l.want, 0)
    const favours = Array.from({ length: 400 }, (_, k) => net(makeAsk(farm, SELLABLE, {}, seeded(k)))).sort((a, b) => a - b)
    const wishes = Object.values(VILLAGERS).flatMap((v) => v.wishes.map((w, k) => ({ title: w.title, net: net(wishAsk(w, k)) })))
    // more than nine favours in ten, the dearest goods asked for as they are, and twice the middle one
    for (const w of wishes) {
      expect(w.net, w.title).toBeGreaterThan(favours[Math.floor(favours.length * 0.9)])
      expect(w.net, w.title).toBeGreaterThan(2 * favours[favours.length / 2])
    }
    // (a wish of dear goods pays by them, past the least)
    const dear = VILLAGERS.yosef.wishes.at(-1)!
    expect(wishAsk(dear, 3).coins).toBe(orderPay(dear.lines) * WILDS.wishPay)
  })

  it('never for a good the farm does not know, and none after the last', () => {
    expect(ask({ favours: 9, wishes: 0 }, ['corn']).wish).toBeUndefined()
    const all = VILLAGERS.yosef.wishes.length
    expect([wishOf(YOSEF, { favours: 9, wishes: all }), ask({ favours: 9, wishes: all }).wish]).toEqual([null, undefined])
  })

  it('a favour is mostly of what they like, where the farm has it', () => {
    const likes = VILLAGERS.yosef.likes
    const asks = Array.from({ length: 300 }, (_, k) => ask({ favours: 0, wishes: 0 }, [...likes, 'corn', 'lemon', 'pumpkin', 'cloth'], k))
    expect(asks.filter((a) => a.lines.every((l) => likes.includes(l.good))).length).toBeGreaterThan(200)
  })

  it('is read back as it was; one the farm has not come to is a favour', () => {
    const w = freshWilds()
    w.ties[YOSEF] = { favours: WILDS.wishEvery, wishes: 0 }
    w.houses[YOSEF] = { ask: ask(w.ties[YOSEF]), left: 100 }
    const raw = JSON.parse(JSON.stringify(w))
    expect(sanitizeWilds(raw, none)).toEqual(w)
    raw.houses[YOSEF].ask.wish = 1
    raw.ties[YOSEF] = { favours: -4, wishes: 99 }
    const back = sanitizeWilds(raw, none)
    expect(back.ties[YOSEF]).toEqual({ favours: 0, wishes: VILLAGERS.yosef.wishes.length })
    expect(back.houses[YOSEF].ask?.wish).toBeUndefined()
    // (a farm from before the wishes)
    delete raw.ties
    expect(sanitizeWilds(raw, none).ties).toEqual(freshWilds().ties)
  })
})

describe("the desert's prizes", () => {
  const run = (kind: Run['kind'], n: number): Run => ({ kind, seed: 1, found: Array.from({ length: n }, (_, k) => k), left: 0 })
  const coins = (p: Prize[]) => p.reduce((n, x) => n + ('coins' in x ? x.coins : 0), 0)

  it('a purse for each camel home; the chest pays only once it is up; nothing found, nothing paid', () => {
    expect(runPrizes(run('train', 0), farm, [], seeded(1))).toEqual([])
    expect(runPrizes(run('map', 2), farm, [], seeded(1))).toEqual([])
    for (let n = 1; n <= 4; n++) expect(coins(runPrizes(run('train', n), farm, [], seeded(n)))).toBeGreaterThanOrEqual(n * sized(0.5, 30))
    expect(coins(runPrizes(run('map', 3), farm, [], seeded(3)))).toBeGreaterThanOrEqual(sized(3, 30))
  })

  it('a purse for each lamp lit and a treasure for every second: all seven are worth about what the others are', () => {
    expect(runPrizes(run('lamps', 0), farm, [], seeded(1))).toEqual([])
    const mean = (kind: Run['kind'], n: number) => Array.from({ length: 300 }, (_, k) => coins(runPrizes(run(kind, n), farm, [], seeded(k)))).reduce((a, b) => a + b, 0) / 300
    const pays = Array.from({ length: 7 }, (_, k) => mean('lamps', k + 1))
    pays.forEach((p, k) => expect(p).toBeGreaterThanOrEqual((k + 1) * sized(0.4, 30)))
    for (let k = 1; k < 7; k++) expect(pays[k]).toBeGreaterThan(pays[k - 1])
    for (const other of [mean('train', 5), mean('map', 3)]) {
      expect(pays[6] / other).toBeGreaterThan(0.8)
      expect(pays[6] / other).toBeLessThan(1.25)
    }
  })

  it("finished whole it brings the desert's next piece not owned, and coins once all of them are", () => {
    const pieces = (p: Prize[]) => p.flatMap((x) => ('decor' in x && (DESERT_PIECES as readonly string[]).includes(x.decor) ? [x.decor] : []))
    expect(pieces(runPrizes(run('train', 4), farm, [], seeded(2)))).toEqual([])
    expect(pieces(runPrizes(run('train', 5), farm, [], seeded(2)))).toEqual(['clay-jar'])
    expect(pieces(runPrizes(run('map', 3), farm, ['clay-jar', 'tent-canopy'], seeded(2)))).toEqual(['potted-palm'])
    const old = ['clay-jar', 'potted-palm', 'tent-canopy', 'camel-statue'] as const
    expect(pieces(runPrizes(run('lamps', 7), farm, old, seeded(2)))).toEqual(['brass-lantern'])
    expect(pieces(runPrizes(run('lamps', 6), farm, old, seeded(2)))).toEqual([])
    const all = runPrizes(run('map', 3), farm, [...DESERT_PIECES], seeded(2))
    expect(pieces(all)).toEqual([])
    expect(coins(all)).toBe(coins(runPrizes(run('map', 3), farm, [], seeded(2))) + sized(1, 30))
  })

  it('the coins come as one sum and each good once', () => {
    expect(gathered([{ coins: 5 }, { item: 'egg', n: 2 }, { decor: 'lamp' }, { coins: 7 }, { item: 'egg', n: 1 }])).toEqual([{ coins: 12 }, { item: 'egg', n: 3 }, { decor: 'lamp' }])
  })
})

describe('what waits, counted and said', () => {
  it('counts what was done and the landmarks seen', () => {
    const w = { ...freshWilds(), seen: ['pond' as const], done: { planted: 3, foraged: 0, helped: 2, train: 1, map: 0, lamps: 0 } }
    expect([wildCount(w, 'planted'), wildCount(w, 'helped'), wildCount(w, 'pond'), wildCount(w, 'camp')]).toEqual([3, 2, 1, 0])
    expect(Object.keys(LANDMARK_NAMES).sort()).toEqual([...LANDMARKS].sort())
  })

  it('and says it as an invitation', () => {
    const w = freshWilds()
    expect(statusOf(w, {})).toEqual({ ripe: 0, asks: 0, canGive: 0, wait: 0, run: null })
    w.spots.push({ at: '0,0', crop: 'corn', n: 4, t: 7200 }, { at: '1,0', crop: 'corn', n: 4, t: 0 })
    w.houses[0] = { ask: { lines: [{ good: 'egg', want: 2 }], coins: 10, thing: { item: 'brick', n: 2 } }, left: 100 }
    w.desert.wait = 3 * 3600
    expect(statusOf(w, { egg: 1 })).toMatchObject({ ripe: 1, asks: 1, canGive: 0 })
    expect(statusOf(w, { egg: 2 }).canGive).toBe(1)
    expect(wildsLine(statusOf(w, {}))).toBe('One villager would like something, a glade is ripe.')
    expect(wildsLine({ ripe: 2, asks: 3, canGive: 0, wait: 0, run: null })).toBe('3 villagers would like something, 2 glades are ripe, the caravan has a challenge.')
    expect(wildsLine({ ripe: 0, asks: 0, canGive: 0, wait: 3 * 3600, run: null })).toBe('All is calm. The caravan sets out again in 3 h.')
  })
})

describe('the save, made safe', () => {
  const good = {
    bag: { corn: 12, mushroom: 3 },
    spots: [{ at: glades[0], crop: 'melon', n: 3, t: 100 }],
    picked: [{ at: forage[0], left: 50 }],
    taken: [{ at: sights[3], left: 70 }],
    houses: [{ ask: { lines: [{ good: 'egg', want: 2 }], coins: 30, thing: { item: 'brick', n: 2 } }, left: 60 }, ...Array.from({ length: 5 }, () => ({ ask: null, left: 0 }))],
    ties: [{ favours: 2, wishes: 0 }, ...freshWilds().ties.slice(1)],
    desert: { wait: 10, last: 'train', run: { kind: 'map', seed: 9, found: [0, 2], left: 0 } },
    seen: ['oasis', 'grove'],
    done: { planted: 1, foraged: 2, helped: 3, train: 4, map: 5, lamps: 6 },
  }

  it('a good one comes back as it was; none, or one that is not one, is nothing yet', () => {
    expect(sanitizeWilds(good, none)).toEqual(good)
    for (const raw of [undefined, null, 4, 'x', []]) expect(sanitizeWilds(raw, none)).toEqual(freshWilds())
  })

  it('the bag holds known goods, no more than its places', () => {
    const w = sanitizeWilds({ bag: { corn: 15, gold: 4, egg: 9.7, wheat: -3, milk: 'x' } }, none)
    expect(bagCount(w.bag)).toBe(20)
    expect(Object.keys(w.bag).sort()).toEqual(['corn', 'egg'])
  })

  it('glades: real ones, once each, at most twelve, no riper than ripe; picked things the same', () => {
    const spot = { crop: 'corn', n: 4, t: 9e9 }
    const w = sanitizeWilds({ spots: [...glades.slice(0, 14).map((at) => ({ at, ...spot })), { at: glades[0], ...spot }] }, none)
    expect(w.spots).toHaveLength(12)
    expect(w.spots.every((s) => s.t === wildSeconds('corn'))).toBe(true)
    const bare = cells.find((c) => !gladeAt(c))!
    const bad = [{ at: bare, ...spot }, { at: '1e9,0', ...spot }, { at: '9999999,0', ...spot }, { at: glades[0], crop: 'gold', n: 1, t: 0 }, { at: 3 }, null]
    expect(sanitizeWilds({ spots: bad }, none).spots).toEqual([])
    expect(sanitizeWilds({ spots: [{ at: glades[0], crop: 'corn', n: 40, t: -5 }] }, none).spots).toEqual([{ at: glades[0], crop: 'corn', n: 4, t: 0 }])
    const p = sanitizeWilds(
      {
        picked: [
          { at: forage[0], left: 9e9 },
          { at: forage[0], left: 5 },
          { at: forage[1], left: 0 },
          { at: '0.5,1', left: 5 },
        ],
      },
      none,
    ).picked
    expect(p).toEqual([{ at: forage[0], left: WILDS.regrow }])
  })

  it('the finds taken: of real sights, once each, no longer gone than they are, the newest kept; a farm from before them has none', () => {
    const read = (taken: unknown) => sanitizeWilds({ ...good, taken }, none).taken
    const all = sights.slice(0, WILDS.takenKept + 10).map((at) => ({ at, left: 100 }))
    expect(read(all)).toEqual(all.slice(-WILDS.takenKept))
    expect(read([{ at: sights[0], left: 9e9 }, { at: sights[0], left: 5 }, { at: sights[1], left: 0 }, { at: sights[2], left: 'x' }])).toEqual([{ at: sights[0], left: WILDS.refind }]) // prettier-ignore
    expect(read([{ at: '9999999,0', left: 5 }, { at: '0.5,1', left: 5 }, { at: 3, left: 5 }, null, 'x'])).toEqual([]) // prettier-ignore
    for (const raw of [undefined, null, 'x', { at: sights[0] }]) expect(read(raw)).toEqual([])
  })

  it('the world is asked once for each picked cell, however often a save is read (the list of farms reads each again as it is drawn)', () => {
    const far = Array.from({ length: 400 }, (_, k): CellId => `${40 + (k % 20)},${40 + Math.floor(k / 20)}`)
      .filter((c) => forageAt(c))
      .slice(0, 20)
    const raw = { picked: far.map((at) => ({ at, left: 100 })) }
    expect(sanitizeWilds(raw, none).picked).toHaveLength(20)
    asked.mockClear()
    expect(sanitizeWilds(raw, none).picked).toHaveLength(20)
    expect(asked).not.toHaveBeenCalled()
  })

  it('a house not bought asks for nothing, and none asks past its time or for what is no good', () => {
    const ask = good.houses[0].ask
    const raw = { houses: Array.from({ length: 9 }, () => ({ ask, left: 9e9 })) }
    const one = sanitizeWilds(raw, none).houses
    expect(one).toHaveLength(6)
    expect(one.map((h) => !!h.ask)).toEqual([true, false, false, false, false, false])
    expect(one[0].left).toBe(7200)
    expect(sanitizeWilds(raw, top).houses.every((h) => h.ask && h.left === 43_200)).toBe(true)
    const first = (a: unknown) => sanitizeWilds({ houses: [{ ask: a, left: 9e9 }] }, none).houses[0]
    for (const a of [{ ...ask, lines: [] }, { ...ask, lines: [{ good: 'brick', want: 1 }] }, { ...ask, coins: 0 }, { ...ask, coins: 1e9 }, { ...ask, thing: { item: 'gold', n: 1 } }, 7])
      expect(first(a), JSON.stringify(a)).toEqual({ ask: null, left: WILDS.quiet[1] })
  })

  it('a run keeps what was really found', () => {
    const run = (r: unknown) => sanitizeWilds({ desert: { wait: 9e9, last: 'boat', run: r } }, none).desert
    expect(run({ kind: 'train', seed: 5, found: [0, 0, 4, 5, -1, 'x'], left: 9e9 })).toEqual({ wait: WILDS.wait, last: null, run: { kind: 'train', seed: 5, found: [0, 4], left: WILDS.train } })
    expect(run({ kind: 'map', seed: 5, found: [0, 1, 2, 3], left: 50 }).run).toEqual({ kind: 'map', seed: 5, found: [0, 1, 2], left: 0 })
    // (the lamps are lit in their order: past one that is not, none is)
    expect(run({ kind: 'lamps', seed: 5, found: [1, 0, 3, 4, 7], left: 9e9 }).run).toEqual({ kind: 'lamps', seed: 5, found: [0, 1], left: 150 })
    expect(sanitizeWilds({ desert: { wait: 0, last: 'lamps', run: null }, done: { train: 2, map: 1 } }, none)).toMatchObject({ desert: { last: 'lamps' }, done: { train: 2, map: 1, lamps: 0 } })
    for (const r of [{ kind: 'boat', seed: 1, found: [], left: 1 }, { kind: 'train', seed: 0.5, found: [], left: 1 }, 'x']) expect(run(r).run).toBeNull()
    expect(runWhole({ kind: 'map', seed: 5, found: [0, 1, 2], left: 0 })).toBe(true)
  })

  it('every desert piece is a kind there is, and none is asked a crop it does not know', () => {
    for (const k of DESERT_PIECES) expect(DECOR_KINDS).toContain(k)
    expect(cropById('corn').yield).toBeGreaterThan(0)
  })
})
