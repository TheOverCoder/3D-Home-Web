import { describe, expect, it } from 'vitest'
import { CHEST_SPOTS, type ChestSpot } from '../data/chestSpots'
import { PIECES } from '../home/catalogue'
import { rewardKind } from '../lib/tier'
import {
  CHEST,
  CHEST_ODDS,
  chestCoins,
  chestDecor,
  chestGoods,
  chestKind,
  chestPieces,
  chestPlants,
  chestPurse,
  chestsMost,
  freshChests,
  openSpots,
  pickSpot,
  rollChest,
  sanitizeChests,
  type ChestFarm,
  type ChestKind,
} from './chests'
import { DAY, ITEMS, LADDERS, SELLABLE, isItem, produceById } from './data'
import { SHOP, type ShopKind } from './decor'
import { prizeKind, prizeWords, savedPrize, sized, type Prize } from './prize'
import { TIER_AT, rewardTier, worthOf } from './worth'
import { levelReward } from './xp'

// Treasure chests (src/farm/chests.ts): how many the farm holds, where the next one appears, what one holds and how
// often, and the record the save keeps.

const anywhere = () => true
/** Dice that give these numbers in turn (then the last again). */
const dice = (...rolls: number[]) => {
  let k = 0
  return () => rolls[Math.min(k++, rolls.length - 1)]
}
/** A steady stream of numbers in [0, 1), the same every run. */
function stream(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const FARM: ChestFarm = { level: 20, made: ['lettuce', 'carrot', 'egg', 'plank' as never], decorOpen: () => true }

describe('how many chests, and where the next one appears', () => {
  it('one on a farm, and one more for each step of the ladder: four at most', () => {
    expect(LADDERS.chests.levels).toBe(3)
    expect([0, 1, 2, 3, 9, -1, NaN].map(chestsMost)).toEqual([1, 2, 3, 4, 4, 1, 1])
    expect([0, 1, 2, 3].map((k) => LADDERS.chests.say(k))).toEqual(['1 chest', '2 chests', '3 chests', '4 chests'])
    expect(LADDERS.chests.at).toBe('estate')
  })

  it('a new farm has its one chest standing at the first spot, with no dice', () => {
    expect(freshChests()).toEqual({ at: [CHEST_SPOTS[0].id], wait: [], last: null, opened: 0 })
    expect(freshChests().at).not.toBe(freshChests().at)
  })

  it('the next chest appears at a free spot no chest stands at, never the one just emptied', () => {
    const c = { at: [CHEST_SPOTS[0].id, CHEST_SPOTS[3].id], wait: [0], last: CHEST_SPOTS[5].id, opened: 4 }
    const open = openSpots(c, anywhere)
    expect(open.length).toBe(CHEST_SPOTS.length - 3)
    for (const id of [...c.at, c.last]) expect(open.map((s) => s.id)).not.toContain(id)
    // any of them alike, by the roll: the first, the last, and never past the end
    expect(pickSpot(c, anywhere, dice(0))).toBe(open[0])
    expect(pickSpot(c, anywhere, dice(0.999999))).toBe(open[open.length - 1])
    expect(pickSpot(c, anywhere, dice(1))).toBe(open[open.length - 1])
    // ground the farm's layout covers is no spot; with none left, the chest waits
    const lot = (s: ChestSpot) => s.ground === 'lot'
    expect(openSpots(c, lot).every(lot)).toBe(true)
    expect(pickSpot(c, () => false, dice(0.5))).toBeNull()
    // over many rolls every open spot gets its turn
    const roll = stream(7)
    const seen = new Set(Array.from({ length: 2000 }, () => pickSpot(c, anywhere, roll)!.id))
    expect(seen.size).toBe(open.length)
  })

  it('the wait is long: three quarters of an hour, so a chest is no coin machine', () => {
    expect(CHEST.wait).toBe(2700)
    expect(CHEST.wait).toBeGreaterThan(2 * DAY.length)
    expect(CHEST.near).toBeGreaterThan(CHEST.reach * 3)
  })
})

describe('the chests as saved', () => {
  it('a save from before them gets its first chest standing, at the first free spot, and the rest on their way', () => {
    expect(sanitizeChests(undefined, 0, anywhere)).toEqual(freshChests())
    expect(sanitizeChests(null, 2, anywhere)).toEqual({ at: [CHEST_SPOTS[0].id], wait: [0, 0], last: null, opened: 0 })
    // the first spot covered by the farm's own layout: the next free one
    expect(sanitizeChests('x', 0, (s) => s !== CHEST_SPOTS[0]).at).toEqual([CHEST_SPOTS[1].id])
    expect(sanitizeChests(7, 0, () => false)).toEqual({ at: [], wait: [0], last: null, opened: 0 })
  })

  it('reads back what it wrote', () => {
    const c = { at: [CHEST_SPOTS[2].id, CHEST_SPOTS[9].id], wait: [1200.5, 0], last: CHEST_SPOTS[4].id, opened: 31 }
    expect(sanitizeChests(JSON.parse(JSON.stringify(c)), 3, anywhere)).toEqual(c)
  })

  it('a bad record is made safe: known spots once, as many as the ladder gives, waits in bounds', () => {
    const [a, b, c] = CHEST_SPOTS.map((s) => s.id)
    // an unknown spot, a spot twice, more than the ladder gives
    expect(sanitizeChests({ at: ['nowhere', a, a, b, c], wait: [], last: a, opened: 2.9 }, 1, anywhere)).toEqual({ at: [a, b], wait: [], last: null, opened: 2 })
    // waits: never under 0 nor over the rule's, never more than the places left; missing places wait from 0
    expect(sanitizeChests({ at: [a], wait: [-5, 1e9, 'soon', 30], last: 'nowhere', opened: -1 }, 2, anywhere)).toEqual({ at: [a], wait: [0, CHEST.wait], last: null, opened: 0 })
    expect(sanitizeChests({ at: [], wait: [] }, 3, anywhere)).toEqual({ at: [], wait: [0, 0, 0, 0], last: null, opened: 0 })
    expect(sanitizeChests({ at: 'x', wait: 5, last: 3, opened: 'many' }, 0, anywhere)).toEqual({ at: [], wait: [0], last: null, opened: 0 })
    // a chest on ground the layout covers now is on its way again; the spot emptied last is kept while no chest stands there
    expect(sanitizeChests({ at: [a, b], wait: [], last: c, opened: 1 }, 1, (s) => s.id !== a)).toEqual({ at: [b], wait: [0], last: c, opened: 1 })
    // the ladder fell (a save edited): the chests past it go
    expect(sanitizeChests({ at: [a, b, c], wait: [10], last: null, opened: 0 }, 0, anywhere)).toEqual({ at: [a], wait: [], last: null, opened: 0 })
  })
})

describe('what a chest holds', () => {
  it('the kinds’ shares sum to a hundred, and a roll gives each its share: mostly modest, a piece now and then, rarely special', () => {
    expect(CHEST_ODDS.reduce((n, o) => n + o.share, 0)).toBe(100)
    expect(CHEST_ODDS.map((o) => o.kind)).toEqual(['coins', 'goods', 'materials', 'decor', 'piece', 'special'])
    // the edges of each share
    expect([0, 0.3999, 0.4, 0.6499, 0.65, 0.7999, 0.8, 0.8999, 0.9, 0.9699, 0.97, 0.9999].map(chestKind)).toEqual([
      'coins',
      'coins',
      'goods',
      'goods',
      'materials',
      'materials',
      'decor',
      'decor',
      'piece',
      'piece',
      'special',
      'special',
    ])
    expect(chestKind(1)).toBe('coins')
    const share = (k: ChestKind) => CHEST_ODDS.find((o) => o.kind === k)!.share
    const modest = share('coins') + share('goods') + share('materials')
    expect(modest).toBeGreaterThanOrEqual(75)
    expect(share('decor') + share('piece')).toBeGreaterThanOrEqual(10)
    expect(share('special')).toBeLessThanOrEqual(5)
    // rolled many times, each kind comes about as often as its share
    const roll = stream(3)
    const n = 20000
    const got: Record<string, number> = {}
    for (let k = 0; k < n; k++) {
      const kind = chestKind(roll())
      got[kind] = (got[kind] ?? 0) + 1
    }
    for (const o of CHEST_ODDS) expect(Math.abs((got[o.kind] / n) * 100 - o.share), o.kind).toBeLessThan(1.5)
  })

  it('coins are sized from the next level’s own: 0.4 to 0.9 of them', () => {
    for (const level of [1, 10, 30, 200]) {
      expect(chestCoins(level, 0)).toBe(sized(0.4, level, 5))
      expect(chestCoins(level, 1)).toBe(sized(0.9, level, 5))
      expect(chestCoins(level, 0.5)).toBeLessThan(levelReward(level + 1))
    }
    expect(chestCoins(1, 0)).toBeGreaterThanOrEqual(5)
    expect(chestPurse(20)).toBe(2 * levelReward(21))
    expect(rollChest(FARM, dice(0.1, 0.5))).toEqual({ coins: chestCoins(20, 0.5) })
  })

  it('goods are a few of one the farm has made, about half the next level’s coins’ worth, never a building material', () => {
    // (the kind's roll, then which good)
    expect(rollChest(FARM, dice(0.5, 0))).toEqual({ item: 'lettuce', n: chestGoods(20, 'lettuce') })
    expect(rollChest(FARM, dice(0.5, 0.99))).toEqual({ item: 'egg', n: chestGoods(20, 'egg') })
    for (const good of SELLABLE) {
      const n = chestGoods(20, good)
      expect(n >= 1 && n <= 8 && Number.isInteger(n), good).toBe(true)
      if (n > 1 && n < 8) expect(Math.abs(n * produceById(good).price - sized(0.5, 20)), good).toBeLessThanOrEqual(produceById(good).price / 2 + 1)
    }
    // a farm that has made nothing yet: coins instead
    expect(rollChest({ ...FARM, made: [] }, dice(0.5, 0.2))).toEqual({ coins: chestCoins(20, 0.2) })
  })

  it('building materials: one to three of any one of them', () => {
    const counts = new Set<number>()
    for (const r of [0, 0.34, 0.67, 0.999]) {
      const p = rollChest(FARM, dice(0.7, 0, r)) as { item: string; n: number }
      expect(isItem(p.item)).toBe(true)
      expect(p.item).toBe(ITEMS[0])
      counts.add(p.n)
    }
    expect([...counts].sort((a, b) => a - b)).toEqual([1, 2, 3])
  })

  it('a piece of the farm’s decoration: one the shop sells all year, open at the farm’s level, modest', () => {
    const all = chestDecor(() => true)
    expect(all.length).toBeGreaterThan(10)
    for (const k of all) {
      const row = SHOP[k]
      expect(row.tab === 'decor' && !row.given && !row.season && !row.bears && row.price > 0 && row.price <= CHEST.decorMost, k).toBe(true)
    }
    expect(all).not.toContain('banner')
    expect(all).not.toContain('beehive')
    expect(rollChest(FARM, dice(0.85, 0))).toEqual({ decor: all[0] })
    // only what is open at the farm's level; with nothing open, coins
    const open = (k: ShopKind) => k === 'bench'
    expect(chestDecor(open)).toEqual(['bench'])
    expect(rollChest({ ...FARM, decorOpen: open }, dice(0.85, 0.7))).toEqual({ decor: 'bench' })
    expect(rollChest({ ...FARM, decorOpen: () => false }, dice(0.85, 0.3))).toEqual({ coins: chestCoins(20, 0.3) })
  })

  it('a piece of the house’s furniture: one the catalogue sells that stands anywhere, modest', () => {
    const modest = chestPieces()
    const dear = chestPieces(true)
    expect(modest.length).toBeGreaterThan(5)
    expect(dear.length).toBeGreaterThan(3)
    for (const t of modest) expect(PIECES[t].price > 0 && PIECES[t].price <= CHEST.pieceMost && !PIECES[t].fitted && !PIECES[t].keep, t).toBe(true)
    for (const t of dear) expect(PIECES[t].price > CHEST.pieceMost && !PIECES[t].fitted && !PIECES[t].keep, t).toBe(true)
    expect(modest).not.toContain('counter')
    expect(rollChest(FARM, dice(0.93, 0))).toEqual({ piece: modest[0] })
  })

  it('rarely something special: a fat purse, a fruit tree or bush, or a dear piece of furniture', () => {
    expect(rollChest(FARM, dice(0.98, 0.1))).toEqual({ coins: chestPurse(20) })
    const plants = chestPlants(() => true)
    expect(plants.length).toBeGreaterThan(3)
    for (const k of plants) expect(SHOP[k].tab, k).toBe('fruit')
    expect(rollChest(FARM, dice(0.98, 0.5, 0))).toEqual({ decor: plants[0] })
    expect(rollChest(FARM, dice(0.98, 0.9, 0))).toEqual({ piece: chestPieces(true)[0] })
    // no fruit plant open yet: the purse in its place
    expect(rollChest({ ...FARM, decorOpen: () => false }, dice(0.98, 0.5))).toEqual({ coins: chestPurse(20) })
    expect(rewardTier([{ coins: chestPurse(20) }], 20)).toBe('big')
  })

  it('whatever it holds is a prize the game knows: saved, worded, worth something, never a small find', () => {
    const roll = stream(11)
    const kinds = new Set<string>()
    let worth = 0
    const n = 4000
    for (let k = 0; k < n; k++) {
      const p: Prize = rollChest(FARM, roll)
      kinds.add(prizeKind(p))
      expect(savedPrize(JSON.parse(JSON.stringify(p)))).toEqual(p)
      expect(prizeWords(p).length).toBeGreaterThan(3)
      expect(worthOf([p])).toBeGreaterThan(0)
      worth += worthOf([p])
    }
    expect([...kinds].sort()).toEqual(['coins', 'decor', 'item', 'piece'])
    // a chest's worth on average: between a quarter of the next level's coins and all of them (a modest find)
    const mean = worth / n / levelReward(21)
    expect(mean).toBeGreaterThan(TIER_AT.medium)
    expect(mean).toBeLessThan(TIER_AT.big)
    // and a chest is its own kind of reward, a gift never shown small
    expect(rewardKind('chest')).toEqual({ family: 'gift', least: 'medium' })
  })
})
