// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CHEST_SPOTS, chestGround, chestSpot } from '../data/chestSpots'
import { useHome } from '../store'
import { CHEST, chestsMost, rollChest } from './chests'
import { LADDERS, XP_FOR } from './data'
import { canPlaceNew, defaultLayout, sanitizeLayout } from './layout'
import { ladderPrice } from './market'
import { UNLOCKS } from './unlocks'
import { xpAt } from './xp'
import {
  buyDecor,
  buyLadder,
  cameBack,
  chestHint,
  chestStepLock,
  chestStepOpen,
  chestStepUnlock,
  chestsGround,
  chestsOpened,
  chestsStanding,
  farm,
  freezeDay,
  grow,
  ladderOpen,
  openChest,
  placeDecor,
  resetFarm,
  resetRewardCounts,
  rewardCounts,
  setHour,
  setRandom,
  tick,
  unlockAll,
  xpEventCount,
} from './state'
import { OLD_SAVE, justSaved, savedNow, startFrom } from './testSaves'

// The treasure chests on the farm (src/farm/state/chests.ts): one stands on a new farm; opened beside it, it gives its
// prize through `give` and its place stays empty for the wait; the next appears at another spot, in play and while
// away; the estate agent sells the ladder to four, a step from its level; nothing is put down on one; the save keeps
// them, and a farm from before them gets its first.

const FIRST = CHEST_SPOTS[0]
/** Dice that give these numbers in turn (then the last again). */
const dice = (...rolls: number[]) => {
  let k = 0
  return () => rolls[Math.min(k++, rolls.length - 1)]
}

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  freezeDay(true)
  setHour(12)
  resetRewardCounts()
})
afterEach(() => {
  setRandom(null)
  freezeDay(false)
  unlockAll(true)
})

describe('a chest on the farm', () => {
  it('a new farm has one, standing at the first spot; none was opened', () => {
    expect(farm.chests).toEqual({ at: [FIRST.id], wait: [], last: null, opened: 0 })
    expect(chestsStanding()).toEqual([FIRST])
    expect(chestsOpened()).toBe(0)
    expect(chestHint()).toBe(`A chest is hidden ${FIRST.where}.`)
  })

  it('opened, it gives its prize as one reward of its own kind, with a toast, for no XP; its place stays empty for the wait', () => {
    // the kind's roll (coins), then how many
    setRandom(dice(0.1, 0.5))
    const coins = farm.coins
    const xp = xpEventCount()
    const prize = rollChest({ level: 1, made: [], decorOpen: () => true }, dice(0.1, 0.5)) as { coins: number }
    expect(openChest(FIRST.id)).toBe(true)
    expect(farm.coins).toBe(coins + prize.coins)
    expect(farm.chests).toEqual({ at: [], wait: [CHEST.wait], last: FIRST.id, opened: 1 })
    expect(chestsOpened()).toBe(1)
    expect(xpEventCount()).toBe(xp)
    const counts = rewardCounts().chest
    expect(counts.small).toBe(0)
    expect(counts.medium + counts.big + counts.huge).toBe(1)
    expect(useHome.getState().toast?.text).toBe(`Treasure: ${prize.coins} coins`)
    expect(useHome.getState().toast?.item).toBe('coin')
    // no chest there any more: nothing to open, at that spot or at one that never had any
    expect(openChest(FIRST.id)).toBe(false)
    expect(openChest('nowhere')).toBe(false)
    expect(openChest(CHEST_SPOTS[5].id)).toBe(false)
    expect(farm.chests.opened).toBe(1)
    expect(chestHint()).toBe('The next chest is hidden in about 45 min.')
  })

  it('goods go in past full, a piece of decoration into the farm’s store, a piece of furniture into the house’s', () => {
    farm.made = ['egg']
    setRandom(dice(0.5, 0))
    const eggs = farm.inv.egg
    openChest(FIRST.id)
    expect(farm.inv.egg).toBeGreaterThan(eggs)
    expect(useHome.getState().toast).toMatchObject({ item: 'egg' })
    // the farm's decoration (the kind's roll, then which)
    farm.chests = { at: [FIRST.id], wait: [], last: null, opened: 0 }
    setRandom(dice(0.85, 0))
    const stored = Object.values(farm.layout.stored).reduce((a, b) => a + b, 0)
    openChest(FIRST.id)
    expect(Object.values(farm.layout.stored).reduce((a, b) => a + b, 0)).toBe(stored + 1)
    expect(useHome.getState().toast).toMatchObject({ item: 'wrapped-gift' })
    // the house's furniture: into its store, though the house is not yours yet
    farm.chests = { at: [FIRST.id], wait: [], last: null, opened: 0 }
    expect(farm.apartment.owned).toBe(false)
    setRandom(dice(0.93, 0))
    const kept = farm.home.stored.length
    openChest(FIRST.id)
    expect(farm.home.stored.length).toBe(kept + 1)
    expect(useHome.getState().toast?.text).toMatch(/^Treasure: an? /)
  })

  it('the next one appears when the wait is over, at another spot, never the one just emptied; in play and while away', () => {
    setRandom(dice(0.1, 0.5, 0))
    openChest(FIRST.id)
    grow(CHEST.wait - 1)
    expect(farm.chests.at).toEqual([])
    expect(farm.chests.wait[0]).toBeCloseTo(1, 6)
    // the roll 0 is the first open spot: the first row is the one just emptied, so the second
    grow(1)
    expect(farm.chests).toEqual({ at: [CHEST_SPOTS[1].id], wait: [], last: FIRST.id, opened: 1 })
    // every roll lands on a spot that is not the one emptied
    for (const r of [0, 0.3, 0.6, 0.999]) {
      const here = farm.chests.at[0]
      setRandom(dice(0.1, 0.5, r))
      openChest(here)
      tick(CHEST.wait + 1)
      expect(farm.chests.at.length, `${r}`).toBe(1)
      expect(farm.chests.at[0], `${r}`).not.toBe(here)
      expect(farm.chests.last).toBe(here)
    }
    // while away the farm goes on: a chest opened before leaving is there on coming back
    const before = farm.chests.at[0]
    setRandom(dice(0.1, 0.5, 0.4))
    openChest(before)
    cameBack(CHEST.wait + 60)
    expect(farm.chests.at.length).toBe(1)
    expect(farm.chests.at[0]).not.toBe(before)
    // and a short time away only brings it nearer
    const now = farm.chests.at[0]
    openChest(now)
    cameBack(600)
    expect(farm.chests.at).toEqual([])
    expect(farm.chests.wait[0]).toBeLessThanOrEqual(CHEST.wait - 600)
    expect(farm.chests.wait[0]).toBeGreaterThan(CHEST.wait - 700)
  })

  it('a garden spot the farm’s own layout covers is no spot: the chest appears somewhere free', () => {
    // a lantern on the second row's ground (a garden corner), put there while no chest stands on it
    const second = CHEST_SPOTS[1]
    expect(second.ground).toBe('garden')
    farm.coins = 5000
    expect(buyDecor('lantern')).toBe(true)
    expect(placeDecor('lantern', { x: second.x, z: second.z, rot: 0 }).ok).toBe(true)
    setRandom(dice(0.1, 0.5, 0))
    openChest(FIRST.id)
    grow(CHEST.wait)
    // the first row was just emptied, the second is covered: the third
    expect(farm.chests.at).toEqual([CHEST_SPOTS[2].id])
  })

  it('nothing is put down on a chest where it hides; once it is opened the ground is free again', () => {
    expect(chestsGround()).toEqual([chestGround(FIRST)])
    farm.coins = 5000
    buyDecor('lantern')
    expect(placeDecor('lantern', { x: FIRST.x, z: FIRST.z, rot: 0 })).toEqual({ ok: false, reason: 'On a treasure chest' })
    expect(canPlaceNew(farm.layout, 'lantern', { x: FIRST.x, z: FIRST.z, rot: 0 }).ok).toBe(false)
    // a save's layout is read without the page's chests: a piece saved there stays (the save's own chest gives way)
    const saved = { ...defaultLayout(), decor: [{ id: 1, kind: 'lantern', x: FIRST.x, z: FIRST.z, rot: 0 }], next: 2 }
    expect(sanitizeLayout(saved).decor.length).toBe(1)
    setRandom(dice(0.1, 0.5))
    openChest(FIRST.id)
    expect(chestsGround()).toEqual([])
    expect(placeDecor('lantern', { x: FIRST.x, z: FIRST.z, rot: 0 }).ok).toBe(true)
  })
})

describe('the treasure map: the estate agent’s ladder', () => {
  it('a step is one more chest, at once, for its price and a build’s XP; four at most', () => {
    farm.coins = 100_000
    expect([0, 1, 2].map((k) => ladderPrice('chests', k))).toEqual([2500, 6500, 10500])
    for (let step = 1; step <= LADDERS.chests.levels; step++) {
      const coins = farm.coins
      const xp = farm.xp.points
      setRandom(dice(0.5))
      expect(ladderOpen('chests'), `${step}`).toBe(true)
      expect(buyLadder('chests'), `${step}`).toBe(true)
      expect(farm.coins).toBe(coins - ladderPrice('chests', step - 1))
      expect(farm.xp.points).toBe(xp + XP_FOR.build)
      expect(farm.chests.at.length).toBe(1 + step)
      expect(new Set(farm.chests.at).size).toBe(1 + step)
      expect(farm.chests.wait).toEqual([])
    }
    expect(farm.chests.at.length).toBe(chestsMost(3))
    expect(chestHint()).toBe(`One chest is hidden ${FIRST.where}.`)
    expect(ladderOpen('chests')).toBe(false)
    expect(buyLadder('chests')).toBe(false)
    expect(chestStepLock()).toBeNull()
    // each opened leaves its own wait; they come back one by one, each at a spot of its own
    setRandom(dice(0.1, 0.5))
    const [a, b] = farm.chests.at
    openChest(a)
    grow(1000)
    openChest(b)
    expect(farm.chests.wait.map(Math.round)).toEqual([CHEST.wait - 1000, CHEST.wait])
    setRandom(dice(0))
    grow(CHEST.wait - 1000)
    expect(farm.chests.at.length).toBe(3)
    expect(farm.chests.wait.map(Math.round)).toEqual([1000])
    grow(1000)
    expect(farm.chests.at.length).toBe(4)
    expect(new Set(farm.chests.at).size).toBe(4)
    expect(farm.chests.at).not.toContain(b)
  })

  it('bought from the agent at his desk, in the office’s hours only', () => {
    farm.coins = 100_000
    setHour(20)
    expect([chestStepOpen(), ladderOpen('chests'), buyLadder('chests')]).toEqual([false, false, false])
    setHour(12)
    expect([chestStepOpen(), ladderOpen('chests')]).toEqual([true, true])
    farm.coins = ladderPrice('chests', 0) - 1
    expect(buyLadder('chests')).toBe(false)
    expect(farm.ladders.chests).toBe(0)
  })

  it('each step opens with its level: the second chest, the third, the fourth', () => {
    unlockAll(false)
    farm.coins = 100_000
    expect([0, 1, 2, 3].map((k) => chestStepUnlock(k))).toEqual(['chests:2', 'chests:3', 'chests:4', 'chests:4'])
    for (const n of [2, 3, 4] as const) {
      const level = UNLOCKS[`chests:${n}`]
      farm.xp.points = xpAt(level) - 1
      expect(chestStepLock(), `${n}`).toBe(level)
      expect([ladderOpen('chests'), buyLadder('chests')], `${n}`).toEqual([false, false])
      farm.xp.points = xpAt(level)
      expect(chestStepLock(), `${n}`).toBeNull()
      expect(buyLadder('chests'), `${n}`).toBe(true)
    }
    expect(farm.ladders.chests).toBe(3)
    expect(UNLOCKS['chests:2']).toBeLessThan(UNLOCKS['chests:3'])
    expect(UNLOCKS['chests:3']).toBeLessThan(UNLOCKS['chests:4'])
  })
})

describe('the chests in the save', () => {
  it('reads back what it wrote: where each stands, the waits, the spot emptied last, how many were opened', () => {
    farm.coins = 100_000
    setRandom(dice(0.5))
    buyLadder('chests')
    buyLadder('chests')
    setRandom(dice(0.1, 0.5))
    openChest(farm.chests.at[1])
    grow(700)
    const kept = JSON.parse(JSON.stringify(farm.chests))
    expect(kept.at.length).toBe(2)
    expect(savedNow().chests).toEqual(kept)
    startFrom(justSaved(savedNow()))
    expect(farm.chests.at).toEqual(kept.at)
    expect(farm.chests.last).toBe(kept.last)
    expect(farm.chests.opened).toBe(1)
    expect(farm.chests.wait.length).toBe(1)
    expect(Math.abs(farm.chests.wait[0] - kept.wait[0])).toBeLessThan(5)
  })

  it('a farm from before the chests gets its first, standing; a bad record is made safe against the save’s own ladder', () => {
    startFrom(justSaved(OLD_SAVE))
    expect(farm.chests.at.length).toBe(1)
    expect(chestSpot(farm.chests.at[0])).toBeDefined()
    expect(farm.chests).toMatchObject({ wait: [], last: null, opened: 0 })
    // more chests than the ladder gives, an unknown spot, a wait out of bounds
    const save = { ...savedNow(), chests: { at: ['nowhere', CHEST_SPOTS[3].id, CHEST_SPOTS[4].id], wait: [1e9], last: 7, opened: 4.5 } }
    startFrom(justSaved(save))
    expect(farm.ladders.chests).toBe(0)
    expect(farm.chests).toEqual({ at: [CHEST_SPOTS[3].id], wait: [], last: null, opened: 4 })
  })

  it('a chest whose garden spot the saved layout covers is on its way again, and appears somewhere free', () => {
    farm.coins = 5000
    buyDecor('lantern')
    const second = CHEST_SPOTS[1]
    placeDecor('lantern', { x: second.x, z: second.z, rot: 0 })
    const save = { ...savedNow(), chests: { at: [second.id], wait: [], last: null, opened: 2 } }
    setRandom(dice(0))
    startFrom(justSaved(save))
    expect(farm.layout.decor.length).toBe(1)
    expect(farm.chests.at).not.toContain(second.id)
    expect(farm.chests.at.length + farm.chests.wait.length).toBe(1)
    grow(1)
    expect(farm.chests.at).toEqual([FIRST.id])
  })
})
