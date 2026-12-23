import { describe, expect, it } from 'vitest'
import { gladeAt, gladesNear } from '../../wilds/places'
import { WORLD_IDS } from '../../wilds/worlds'
import { PRODUCE, cropById } from '../data'
import { resetPrices, setPrice } from '../priceBook'
import { freshWilds, WILDS, type Run } from '../wilds'
import {
  bagChip,
  bagView,
  endWords,
  farWords,
  favourXp,
  fitsWords,
  gateChips,
  GATES,
  hintOf,
  LEAVE_LINE,
  leaveWords,
  restWords,
  runTimed,
  runWords,
  spotChoices,
  spotFull,
  startWords,
  wishSoon,
  wishWords,
} from './view'

// What the wilds' cards and the chip at the top say (./view.ts).

const none = { bag: 0, 'bag-big': 0, village: 0, patience: 0 }
const glades = gladesNear(0, 0, 500)
const train = (found: number[], left = 100): Run => ({ kind: 'train', seed: 1, found, left })
const lamps = (n: number): Run => ({ kind: 'lamps', seed: 1, found: Array.from({ length: n }, (_, k) => k), left: 40 })
const map = (found: number[]): Run => ({ kind: 'map', seed: 1, found, left: 0 })
const calm = { ripe: 0, asks: 0, canGive: 0, wait: 0, run: null }

describe('the bag', () => {
  it('holds what it holds, its goods with how many, and the glades planted: ripe first, then the soonest', () => {
    const [a, b, c] = glades
    const w = {
      bag: { corn: 8, mushroom: 4 },
      spots: [
        { at: a.id, crop: 'corn' as const, n: 4, t: 0 },
        { at: b.id, crop: 'corn' as const, n: 2, t: 7200 },
        { at: c.id, crop: 'corn' as const, n: 4, t: 3600 },
      ],
    }
    const v = bagView(w, { ...none, bag: 1 }, null, 2)
    expect([v.held, v.holds]).toEqual([12, 25])
    expect(v.goods.map((g) => `${g.good} ${g.n}`).sort()).toEqual(['corn 8', 'mushroom 4'])
    expect(v.planted.map((p) => [p.at, p.ripe, p.seconds])).toEqual([
      [b.id, true, 0],
      [c.id, false, 1800],
      [a.id, false, 3600],
    ])
    // (how far: from the gate, or from where you stand)
    expect(v.planted[2].far).toBeCloseTo(Math.hypot(a.x, a.z), 5)
    const here = gladeAt(a.id)!
    expect(bagView(w, none, { x: here.x, z: here.z }).planted[2].far).toBe(0)
  })

  it('says a walk in tens of metres, and past a kilometre in kilometres', () => {
    expect([3, 124, 126, 990, 996, 1840].map(farWords)).toEqual(['10 m', '120 m', '130 m', '990 m', '1.0 km', '1.8 km'])
  })

  it('has its chip in the wild country, on the farm only with something left in it, never in the village or the desert', () => {
    expect([bagChip('nature', 0), bagChip('farm', 0), bagChip('farm', 3), bagChip('village', 3), bagChip('desert', 3), bagChip(null, 3)]).toEqual([true, false, true, false, false, false])
  })
})

describe('a glade to plant', () => {
  it('offers the crops open, for the whole glade or as much of it as the coins sow', () => {
    const corn = cropById('corn')
    const rich = spotChoices((id) => id === 'corn', 1e6, 2)
    expect(rich).toEqual([{ crop: corn, seconds: 3600, places: 4, price: 4 * corn.seedCost, brings: 4 * corn.yield }])
    expect(spotChoices((id) => id === 'corn', corn.seedCost * 2 + 1)[0]).toMatchObject({ places: 2, price: 2 * corn.seedCost, brings: 2 * corn.yield })
    // (no coins for one place: it says what a whole glade costs, and cannot be planted)
    expect(spotChoices((id) => id === 'corn', 0)[0]).toMatchObject({ places: 0, price: 4 * corn.seedCost })
    expect(spotChoices(() => false, 1e6)).toEqual([])
    // (seeds that cost nothing, by the prices page, go in with no coins at all)
    setPrice('seeds:corn', 0)
    expect(spotChoices((id) => id === 'corn', 0)[0]).toMatchObject({ places: 4, price: 0 })
    resetPrices()
  })

  it('says whether it goes home in one bag, and when twelve are growing already', () => {
    expect(fitsWords(8, 20)).toBe('Fits your bag: 8 of 20')
    expect(fitsWords(24, 20)).toBe('Brings 24, your bag holds 20')
    expect([spotFull(WILDS.spots - 1), spotFull(WILDS.spots)]).toEqual([null, 'Twelve spots are growing. Gather one to plant here.'])
  })
})

describe('the gates and the village', () => {
  it('say what waits behind each', () => {
    const say = (world: (typeof WORLD_IDS)[number], s = calm) => gateChips(world, s, { spots: [] }, { ...none, village: 1 }).map((c) => `${c.words}${c.good ? ' ✓' : ''}`)
    expect(say('desert')).toEqual(['A challenge is ready ✓'])
    expect(say('desert', { ...calm, wait: 11_520 })).toEqual(['The caravan rests · 3 h 12 min'])
    expect(say('nature', { ...calm, ripe: 1 })).toEqual(['1 glade ripe ✓', '0 of 12 planted'])
    expect(say('village')).toEqual(['All calm', '2 open houses'])
    expect(say('village', { ...calm, asks: 2, canGive: 1 })).toEqual(['2 asking ✓', '2 open houses'])
    for (const id of WORLD_IDS) expect(GATES[id].title && GATES[id].line).toBeTruthy()
    // (its chip says how long the caravan rests: the line under it promises nothing it has not)
    expect(GATES.desert.line).not.toContain('always')
  })

  it('a request is worth its coins as a sale and a kindness more', () => {
    expect(favourXp({ lines: [{ good: 'corn', want: 2 }], coins: 100, thing: { coins: 1 } })).toBe(40)
  })
})

describe('a wish', () => {
  it('has its own name and words, and the card says how far the next is', () => {
    const all = PRODUCE.map((p) => p.id)
    expect([wishWords(0, null), wishWords(0, {})]).toEqual([null, null])
    expect(wishWords(0, { wish: 0 })?.title).toBe('The big kiln')
    expect([0, 2, 5].map((favours) => wishSoon(0, { favours, wishes: 0 }, all))).toEqual(['3 more favours and Yosef has a wish', '1 more favour and Yosef has a wish', 'Yosef has a wish for you soon'])
    expect(wishSoon(0, { favours: 0, wishes: 99 }, all)).toBeNull()
    // due, and the farm cannot make what it asks yet: the card says what it waits for
    expect(
      wishSoon(
        3,
        { favours: 5, wishes: 3 },
        all.filter((g) => g !== 'blanket'),
      ),
    ).toBe('Carmela has a wish, once you can make woollen blankets')
  })
})

describe('the desert', () => {
  it('the leader has the camels first, then the map, then the lamps, and rests a minute at least in words', () => {
    expect([startWords(null).title, startWords('train').title, startWords('map').title, startWords('lamps').title]).toEqual([
      'The camel train',
      'The old map',
      "The caravan's lamps",
      'The camel train',
    ])
    expect(startWords('map').chips[0]).toBe('7 lamps')
    expect(startWords(null).chips).toEqual(['5 camels', '4 minutes'])
    expect(restWords(3)).toBe('The caravan rests · 1 min')
  })

  it('counts the camels and the lamps, and says how it ended', () => {
    expect([runWords(train([0, 3, 4])), runWords(map([0])), runWords(lamps(2))]).toEqual(['3 of 5', 'The map', '2 of 7'])
    expect([train([]), map([]), lamps(0), null].map(runTimed)).toEqual([true, false, true, false])
    expect([1, 5, 7].map((n) => endWords('lamps', n, 3).title)).toEqual(['1 lamp lit', '5 lamps lit', 'The whole trail is lit!'])
    // (out of time it is a thank-you, never a loss)
    expect(endWords('lamps', 5, 3).line).toMatch(/thanks you/)
    expect([endWords('train', 4, 3).title, endWords('train', 5, 3).title, endWords('map', 3, 3).title]).toEqual(['Home with 4 of 5', 'All five are home!', 'X marked the spot!'])
    expect(endWords('train', 0, 0)).toEqual({ title: 'Nothing this time', line: 'The caravan will wait for you.' })
  })

  it('Home asks only with something found and more to find', () => {
    expect([null, train([]), train([0, 1, 2, 3, 4]), map([])].map(leaveWords)).toEqual([null, null, null, null])
    expect([train([2]), train([0, 1, 2]), map([1])].map(leaveWords)).toEqual(['Head home with 1 camel?', 'Head home with 3 camels?', 'Head home without the chest?'])
    expect([lamps(0), lamps(1), lamps(3), lamps(7)].map(leaveWords)).toEqual([null, 'Head home with 1 lamp lit?', 'Head home with 3 lamps lit?', null])
    expect(Object.values(LEAVE_LINE).every((l) => l.endsWith('.'))).toBe(true)
  })
})

describe('the first word of a world', () => {
  it('says where to begin until you have', () => {
    const w = freshWilds()
    w.houses[0] = { ask: { lines: [{ good: 'corn', want: 2 }], coins: 100, thing: { coins: 1 } }, left: 60 }
    expect(WORLD_IDS.map((id) => hintOf(id, w))).toEqual(['Talk to the caravan leader', 'Look for soil in the clearings', 'Knock where you see a !'])
    // (nobody asks now: there is no "!" to be sent to)
    expect(hintOf('village', freshWilds())).toBeNull()
    w.done.planted = 1
    w.done.helped = 1
    w.desert.run = train([])
    expect(WORLD_IDS.map((id) => hintOf(id, w))).toEqual([null, null, null])
  })
})
