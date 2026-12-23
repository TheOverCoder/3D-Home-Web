// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CROPS, SELLABLE, produceById } from '../farm/data'
import { stages } from '../farm/economy'
import { VILLAGER_IDS } from '../data/people'
import { VILLAGERS } from '../farm/village'
import { WILDS, makeAsk, wildSeconds } from '../farm/wilds'
import { farm, quietWilds, resetFarm, setRandom, unlockAll } from '../farm/state'
import { xpAt } from '../farm/xp'
import { seeded } from './play'
import { natureTrip, plantedRound, villageTrip } from './trips'

// What a trip behind the old gates brings a minute (./trips.ts), held to what a minute at home does as the gates open
// (HOME: `SIM_LATE=on npm run sim`, levels 30 and 31, by a farm that never leaves).

const HOME = 290
const perMinute = (t: { worth: number; seconds: number }) => (t.worth / t.seconds) * 60

beforeEach(() => {
  setRandom(seeded(4))
  quietWilds(true)
  resetFarm()
  unlockAll(false)
  farm.xp.points = xpAt(30)
  farm.coins = 100_000
  farm.ladders.village = WILDS.houses - 1
  for (const s of ['silo', 'barn'] as const) farm.storage[s] = 40
})
afterEach(() => {
  setRandom(null)
  quietWilds(true)
  resetFarm()
})

describe('the village', () => {
  /** What a farm of level 30 mostly has: what it grows and gathers, and the first makings (a jar of pickles or a loaf now
   *  and then is a better day). */
  const has = SELLABLE.filter((g) => stages(g) <= 1 && produceById(g).price < 150)
  /** What a visit to so many doors brings a minute, over many visits with some of each of those in the stores. */
  const visit = (doors: number) => {
    const all = { worth: 0, seconds: 0 }
    for (let k = 0; k < 300; k++) {
      for (const g of has) farm.inv[g] = 15
      farm.wilds.houses.forEach((h, i) => {
        h.ask = i < doors ? makeAsk({ level: 30, made: farm.made, decorOpen: () => true }, has, farm.inv, seeded(k * 10 + i), VILLAGERS[VILLAGER_IDS[i]].likes) : null
        h.left = h.ask ? 5000 : 0
      })
      const t = villageTrip()!
      all.worth += t.worth
      all.seconds += t.seconds
    }
    return perMinute(all)
  }

  it('one door brings about what a minute at home does, and each door more on the same walk a little more', () => {
    const [one, two, three] = [1, 2, 3].map(visit)
    expect(one).toBeGreaterThan(HOME * 0.75)
    expect(one).toBeLessThan(HOME * 1.6)
    expect(two).toBeGreaterThan(one)
    expect(three).toBeGreaterThan(two)
  })
})

describe('the wild country', () => {
  const bags = [WILDS.bag, WILDS.bag + 6 * WILDS.bagStep, WILDS.bag + 6 * WILDS.bagStep + 5 * WILDS.bagBigStep]

  it('a round of planted glades is worth a minute at home’s rate from the first bag on, sown for the night', () => {
    expect(perMinute(plantedRound('melon', WILDS.bag))).toBeGreaterThan(HOME * 0.9)
    expect(perMinute(plantedRound('cotton', WILDS.bag))).toBeGreaterThan(HOME)
  })

  it('and a bigger bag makes every long crop’s round worth more, in all and a minute', () => {
    for (const c of CROPS.filter((x) => wildSeconds(x.id) === x.growSeconds || x.growSeconds >= 3600)) {
      const rounds = bags.map((b) => plantedRound(c.id, b))
      expect(rounds[1].worth, c.id).toBeGreaterThan(rounds[0].worth)
      expect(rounds[2].worth, c.id).toBeGreaterThan(rounds[1].worth)
      expect(perMinute(rounds[1]), c.id).toBeGreaterThan(perMinute(rounds[0]))
      expect(perMinute(rounds[2]), c.id).toBeGreaterThan(perMinute(rounds[1]))
    }
  })

  it('the first trip is worth what it sows, the next one what is ripe, less the seeds of the one after', () => {
    const first = natureTrip(HOME / 60)!
    const sown = plantedRound('cotton', WILDS.bag)
    // (and the two small things picked by the way, and two finds of the sights round the gate, about a hundred coins each)
    const byTheWay = 270
    expect(first.worth - sown.worth).toBeGreaterThan(0)
    expect(first.worth - sown.worth).toBeLessThan(byTheWay)
    first.run()
    expect(farm.wilds.spots.map((s) => s.crop)).toEqual(Array(sown.glades).fill('cotton'))
    expect(natureTrip(HOME / 60)).toBeNull()
    for (const s of farm.wilds.spots) s.t = wildSeconds(s.crop)
    const coins = farm.coins
    const next = natureTrip(HOME / 60)!
    expect(Math.abs(next.worth - sown.worth)).toBeLessThan(byTheWay)
    next.run()
    expect(farm.inv.cotton).toBe(sown.glades * WILDS.places * 2)
    expect(farm.coins).toBeLessThan(coins)
  })
})
