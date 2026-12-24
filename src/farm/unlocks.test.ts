import { describe, expect, it } from 'vitest'
import { PAINT_IDS } from './carPaints'
import { NEIGHBOUR_IDS } from '../data/people'
import { BOUGHT_MACHINES, CROPS, LADDERS, LEVELS, MACHINES, MACHINE_IDS, PRODUCERS, PRODUCER_IDS, START_COINS, UPGRADES, fullHerd, type ProduceId } from './data'
import { movesInAt } from './people/chapters'
import { SHOP } from './decor'
import { WORLD_IDS } from '../wilds/worlds'
import { PARCELS, PARCEL_IDS } from './layout'
import { DRIVE_OPENS } from './special'
import { CHEST_COUNTS, DRIVE_IDS, UNLOCKS, UNLOCK_IDS, herdSteps, herdUnlock, lockedAt, machineOpensAt, openedBetween, opensAt, recipeUnlock, unlockLevel, unlockName, type UnlockId } from './unlocks'

// What each level opens (src/farm/unlocks.ts): one row for every thing a farm buys, plants or puts into a machine,
// nothing open before what it needs, and the first hour opening something at every level.

/** Every thing the table must hold, from the tables it comes from: a new row there needs a row in UNLOCKS. */
const EVERY: string[] = [
  'bed',
  ...CROPS.map((c) => `crop:${c.id}`),
  ...UPGRADES.map((u) => `upgrade:${u.id}`),
  ...MACHINE_IDS.flatMap((m) => MACHINES[m].recipes.map((r) => `recipe:${m}:${r.id}`)),
  ...Object.keys(SHOP).map((k) => `decor:${k}`),
  ...MACHINE_IDS.map((m) => `machine:${m}`),
  ...PARCEL_IDS.map((p) => `parcel:${p}`),
  ...NEIGHBOUR_IDS.map((who) => `person:${who}`),
  ...PRODUCER_IDS.flatMap((p) => herdSteps(p).map((n) => herdUnlock(p, n))),
  ...PAINT_IDS.map((id) => `paint:${id}`),
  ...DRIVE_IDS.map((id) => `drive:${id}`),
  ...CHEST_COUNTS.map((n) => `chests:${n}`),
  ...WORLD_IDS.map((id) => `gate:${id}`),
]

/** The level a good can first be had at: a crop's seeds, what a machine makes (its first recipe that makes it), what a
 *  new farm's tree and animals give (from the start). */
function goodOpensAt(good: ProduceId): number {
  if (CROPS.some((c) => c.id === good)) return unlockLevel(`crop:${good}` as UnlockId)
  const made = MACHINE_IDS.flatMap((m) => MACHINES[m].recipes.filter((r) => r.makes === good).map((r) => unlockLevel(recipeUnlock(m, r.id))))
  if (made.length) return Math.min(...made)
  if (Object.values(PRODUCERS).some((p) => p.good === good && !p.plant)) return 1
  // a fruit tree's or bush's (or the hive's): as its kind opens in the edit mode's shop
  const plants = Object.values(PRODUCERS).filter((p) => p.good === good && p.plant)
  if (plants.length) return Math.min(...plants.map((p) => unlockLevel(`decor:${p.plant!}`)))
  // what only grows wild: as the gate to its country opens
  if (good === 'mushroom') return unlockLevel('gate:nature')
  throw new Error(`${good}: nowhere to get it`)
}

/** A crop or a fruit has something to be made into within this many levels of opening; until then it is only sold. */
const USED_WITHIN = 15
/** The ones that do not, each with what is missing (ISSUES.md, B6): a debt of the balance. One that is mended leaves. */
const DEAD_ENDS: Partial<Record<ProduceId, string>> = {
  sunflower: 'nothing is made of it',
  potato: 'nothing is made of it',
  lavender: 'nothing is made of it',
  corn: 'opens at 8, its first recipe (corn bread) at 34',
  melon: 'opens at 9, its first recipe (ice cream) at 31',
  raspberry: 'opens at 9, its first recipe (fruit salad) at 31',
  orange: 'opens at 12, its first recipe (fruit salad) at 31',
}

describe('what each level opens', () => {
  it('the treasure map has a row for each of its steps, a later chest never before an earlier one', () => {
    // (step k of the ladder buys chest k + 2: src/farm/state/chests.ts, chestStepUnlock)
    expect(CHEST_COUNTS.length).toBe(LADDERS.chests.levels)
    expect(CHEST_COUNTS.map((n) => n - 2)).toEqual(Array.from({ length: LADDERS.chests.levels }, (_, k) => k))
    const levels = CHEST_COUNTS.map((n) => unlockLevel(`chests:${n}`))
    expect([...levels].sort((a, b) => a - b)).toEqual(levels)
    for (const n of CHEST_COUNTS) expect(unlockName(`chests:${n}`)).toMatch(/treasure chest$/)
  })

  it('holds every thing bought, planted or put into a machine, once, each at a whole level from 1 to the top', () => {
    expect([...UNLOCK_IDS].sort()).toEqual([...EVERY].sort())
    for (const id of UNLOCK_IDS) expect(Number.isInteger(UNLOCKS[id]) && UNLOCKS[id] >= 1 && UNLOCKS[id] <= LEVELS.max, id).toBe(true)
  })

  it('opens nothing before what it needs: a recipe after its ingredients, a field after the land it lies beyond', () => {
    for (const m of MACHINE_IDS)
      for (const r of MACHINES[m].recipes)
        for (const good of Object.keys(r.needs) as ProduceId[]) expect(goodOpensAt(good), `${m}:${r.id} needs ${good}`).toBeLessThanOrEqual(unlockLevel(recipeUnlock(m, r.id)))
    for (const p of PARCEL_IDS) {
      const after = PARCELS[p].after
      if (after) expect(Math.min(...after.map((a) => unlockLevel(`parcel:${a}`))), p).toBeLessThanOrEqual(unlockLevel(`parcel:${p}`))
    }
    // the west field comes after the east beds (the shop lists them so)
    expect(unlockLevel('upgrade:east')).toBeLessThanOrEqual(unlockLevel('upgrade:west'))
    // an animal past the herd full after the one before it, and after its herd's upgrade
    for (const p of PRODUCER_IDS) {
      const up = UPGRADES.find((u) => u.herd === p)
      let before = up ? unlockLevel(`upgrade:${up.id}`) : 1
      for (const n of herdSteps(p)) {
        expect(unlockLevel(herdUnlock(p, n)), `${p}'s ${n}`).toBeGreaterThan(before)
        before = unlockLevel(herdUnlock(p, n))
      }
      expect(herdSteps(p).length, p).toBe(PRODUCERS[p].herd ? PRODUCERS[p].herd!.max - fullHerd(p) : 0)
    }
  })

  it('every crop and fruit is of use at a machine soon after it opens, or is a listed debt', () => {
    // (what grows: the crops, and what stands planted — the lemon tree, the shop's trees and bushes, its hive)
    const grown = [...CROPS.map((c) => c.id), ...PRODUCER_IDS.filter((p) => p === 'tree' || PRODUCERS[p].plant).map((p) => PRODUCERS[p].good)]
    const waits = (good: ProduceId) => {
      const used = MACHINE_IDS.flatMap((m) => MACHINES[m].recipes.filter((r) => good in r.needs).map((r) => unlockLevel(recipeUnlock(m, r.id))))
      return Math.min(...used) - goodOpensAt(good)
    }
    const dead = grown.filter((good) => waits(good) > USED_WITHIN)
    expect(dead.sort(), `a recipe within ${USED_WITHIN} levels, or a row of DEAD_ENDS (one that is mended leaves it)`).toEqual(Object.keys(DEAD_ENDS).sort())
  })

  it('a new farm can start: seeds it can pay for and a bed to build open at level 1', () => {
    const crops = CROPS.filter((c) => lockedAt(`crop:${c.id}`, 1) === null)
    expect(crops.length).toBeGreaterThan(0)
    expect(Math.min(...crops.map((c) => c.seedCost))).toBeLessThanOrEqual(START_COINS)
    expect(lockedAt('bed', 1)).toBeNull()
  })

  // the cadence (update-v1/missions/01-loop-economy.md, Foundation 6; JOURNEY.md fix 8): something new at every level
  // from 2 to 30, then at least every second level up to 45, and past it no gap over three levels
  it('every level from 2 to 30 opens something, then every second level at least to 45, then every third; each thing at exactly one level', () => {
    const top = Math.max(...Object.values(UNLOCKS))
    expect(top, 'the rows reach 45').toBeGreaterThanOrEqual(45)
    for (let level = 2; level <= 30; level++) expect(opensAt(level).length, `level ${level}`).toBeGreaterThan(0)
    const rows = Array.from({ length: top - 29 }, (_, k) => 30 + k).filter((level) => opensAt(level).length > 0)
    for (let k = 1; k < rows.length; k++) expect(rows[k] - rows[k - 1], `from level ${rows[k - 1]} to ${rows[k]}`).toBeLessThanOrEqual(rows[k] <= 45 ? 2 : 3)
    const all = Array.from({ length: top }, (_, k) => opensAt(k + 1)).flat()
    expect(all.length).toBe(UNLOCK_IDS.length)
    expect(new Set(all).size).toBe(UNLOCK_IDS.length)
  })

  it('locked says the level it opens at, until that level; a machine opens with its first recipe', () => {
    expect(lockedAt('crop:wheat', 1)).toBe(UNLOCKS['crop:wheat'])
    expect(lockedAt('crop:wheat', UNLOCKS['crop:wheat'])).toBeNull()
    expect(lockedAt('crop:lettuce', 1)).toBeNull()
    for (const m of MACHINE_IDS) expect(machineOpensAt(m)).toBe(Math.min(...MACHINES[m].recipes.map((r) => UNLOCKS[recipeUnlock(m, r.id)])))
    // a machine bought in the edit mode's shop is sold from the level its first recipe opens at; the loom is a new
    // farm's, never sold (its row and its first recipe at level 1: the first steps weave at it)
    for (const m of MACHINE_IDS) expect(UNLOCKS[`machine:${m}`], m).toBe(machineOpensAt(m))
    expect(MACHINE_IDS.filter((m) => !BOUGHT_MACHINES.includes(m))).toEqual(['loom'])
    expect(UNLOCKS['machine:loom']).toBe(1)
  })

  it('what levels reached together opened, one reveal for each level that opened something', () => {
    expect(openedBetween(1, 2)).toEqual([{ level: 2, opens: opensAt(2) }])
    expect(openedBetween(1, 4).map((o) => o.level)).toEqual([2, 3, 4])
    expect(openedBetween(3, 3)).toEqual([])
    // past the table's last row nothing more; and with everything open (the farm's answer then), nothing at all
    const last = Math.max(...Object.values(UNLOCKS))
    expect(openedBetween(last, last + 5)).toEqual([])
    expect(openedBetween(1, 6, () => [])).toEqual([])
  })

  it('a neighbour moves in at the level of the first chapter they write (src/farm/people/chapters.ts)', () => {
    for (const who of NEIGHBOUR_IDS) expect(UNLOCKS[`person:${who}`], who).toBe(movesInAt(who))
    expect(unlockName('person:baker')).toBe('Moshe')
  })

  it('driving opens at the levels the drive’s own numbers keep: the race, then the special orders (src/farm/special.ts)', () => {
    expect(DRIVE_IDS).toEqual(['track', 'special'])
    for (const id of DRIVE_IDS) expect(UNLOCKS[`drive:${id}`], id).toBe(DRIVE_OPENS[id])
    expect(opensAt(DRIVE_OPENS.track)).toContain('drive:track')
    expect(opensAt(DRIVE_OPENS.special)).toContain('drive:special')
    expect(lockedAt('drive:special', DRIVE_OPENS.special - 1)).toBe(DRIVE_OPENS.special)
    expect(lockedAt('drive:special', DRIVE_OPENS.special)).toBeNull()
    expect([unlockName('drive:track'), unlockName('drive:special')]).toEqual(['The race', 'Special orders, garage'])
  })

  it('names each thing in a few words', () => {
    for (const id of UNLOCK_IDS) expect(unlockName(id).length, id).toBeGreaterThan(0)
    expect(unlockName('crop:wheat')).toBe('Wheat')
    expect(unlockName('recipe:mill:wheat')).toBe('Flour')
    expect(unlockName('recipe:oven:lemon_cake')).toBe('Lemon cake')
    expect(unlockName('upgrade:cow')).toBe('Another cow')
    expect(unlockName('decor:path')).toBe('Stone path')
    expect(unlockName('parcel:north')).toBe('North meadow')
    expect(unlockName('herd:cows:4')).toBe('Another cow')
    expect(unlockName('upgrade:north')).toBe('North beds')
    expect(unlockName('machine:oven')).toBe('Oven')
  })
})
