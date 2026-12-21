import { farmSound } from '../../audio/sound'
import { rewardSound } from '../../audio/rewardSound'
import { chestGround, chestSpot, type ChestSpot } from '../../data/chestSpots'
import { AGENT_SEAT } from '../../data/estate'
import { coinsFx, itemFx } from '../../fx/fx'
import { CHEST, chestsMost, freshChests, pickSpot, rollChest, sanitizeChests, type Chests } from '../chests'
import { LADDERS } from '../data'
import { groundFree, type FarmLayout, type Rect } from '../layout'
import { prizeWords, type Prize } from '../prize'
import type { UnlockId } from '../unlocks'
import { levelOf } from '../xp'
import { agentHere } from './contractor'
import { bump, farm, isUnlocked, lockOf, random, save, toast, type At } from './core'
import { give } from './rewards'

// The treasure chests on the farm (src/farm/chests.ts: the rules; src/data/chestSpots.ts: where one may hide). The
// farm keeps where each stands and how long until each one on its way appears (`farm.chests`); a chest is opened with
// the action button beside it (src/farm/Chests.tsx), its prize rolled on the farm's dice and given through `give`.

declare module './core' {
  interface FarmData {
    /** the treasure chests: where each stands, the waits of those on their way, the spot emptied last, how many were
     *  opened (src/farm/chests.ts) */
    chests: Chests
  }
}

/** A spot's ground is free in a layout: the lot's always, the garden's while nothing of the layout stands on it. */
const spotFree = (layout: FarmLayout) => (s: ChestSpot) => s.ground === 'lot' || groundFree(layout, chestGround(s))

export const chestsFresh = freshChests
/** The chests as saved, for the save's own ladder and layout (read after both). */
export const savedChests = (raw: unknown, ladder: number, layout: FarmLayout): Chests => sanitizeChests(raw, ladder, spotFree(layout))

/** The chests standing now, each at its spot. */
export const chestsStanding = (): ChestSpot[] => farm.chests.at.flatMap((id) => chestSpot(id) ?? [])
/** How many chests were ever opened on this farm. */
export const chestsOpened = () => farm.chests.opened

/** The ground the standing chests keep from the layout (src/farm/layout.ts, `groundKeptFrom`): nothing is put down on
 *  a chest. */
export const chestsGround = (): Rect[] => chestsStanding().map(chestGround)

/** Every chest on its way whose wait is over appears, each at a spot of its own rolled on the farm's dice; one that
 *  finds no open spot waits on. Whether any appeared. */
function appear(): boolean {
  const c = farm.chests
  let came = false
  for (let i = 0; i < c.wait.length;) {
    const spot = c.wait[i] <= 0 ? pickSpot(c, spotFree(farm.layout), random) : null
    if (!spot) {
      i++
      continue
    }
    c.wait.splice(i, 1)
    c.at.push(spot.id)
    came = true
  }
  return came
}

/** The chests on their way come `dt` seconds nearer, and those whose wait is over appear (the farm going on: in play
 *  and while away alike). */
export function growChests(dt: number) {
  const c = farm.chests
  if (!c.wait.length) return
  for (let i = 0; i < c.wait.length; i++) c.wait[i] = Math.max(0, c.wait[i] - dt)
  if (appear()) bump()
}

/** One more chest for a step of the ladder just bought: it appears at once. */
export function chestAdded() {
  const c = farm.chests
  if (c.at.length + c.wait.length >= chestsMost(farm.ladders.chests)) return
  c.wait.push(0)
  appear()
}

/** The picture a prize's toast wears: its good's, the coin, or a wrapped gift for a piece. */
const prizePic = (p: Prize) => ('coins' in p ? 'coin' : 'item' in p ? p.item : 'wrapped-gift')

/**
 * Opens the chest at a spot (the action button, beside it): whether there was one. Its prize is rolled on the farm's
 * dice and goes in through `give` (goods past full, as surprises go; a piece into the farm's or the house's store);
 * its place stays empty for CHEST.wait, and the next chest never appears where this one stood. No XP: a find is a
 * gift, not work.
 */
export function openChest(id: string): boolean {
  const c = farm.chests
  const spot = c.at.includes(id) ? chestSpot(id) : undefined
  if (!spot) return false
  const prize = rollChest({ level: levelOf(farm.xp.points), made: farm.made, decorOpen: (kind) => isUnlocked(`decor:${kind}`) }, random)
  farm.chests = { at: c.at.filter((s) => s !== id), wait: [...c.wait, CHEST.wait], last: id, opened: c.opened + 1 }
  const at: At = { x: spot.x, y: 0.9, z: spot.z }
  const tier = give([prize], 'chest', at)
  if ('coins' in prize) coinsFx(at.x, at.z, prize.coins)
  else if ('item' in prize) itemFx(at.x, at.y, at.z, prize.item)
  toast(`Treasure: ${prizeWords(prize)}`, prizePic(prize))
  farmSound('creak')
  rewardSound('chest', tier)
  bump()
  save()
  return true
}

// ───────────────────────────── the estate agent's: the ladder, and a hint ─────────────────────────────

/** Where the crystals of a step of the ladder fly up from: the agent's desk. */
export const AT_ESTATE: At = { x: AGENT_SEAT.x, y: 1.2, z: AGENT_SEAT.z - 0.4 }

/** The row of UNLOCKS the ladder's next step opens with: the n-th chest. */
export const chestStepUnlock = (step = farm.ladders.chests): UnlockId => `chests:${Math.min(LADDERS.chests.levels - 1, Math.max(0, step)) + 2}` as UnlockId
/** The level the ladder's next step is locked until (null: open, or the ladder is at its top). */
export const chestStepLock = (): number | null => (farm.ladders.chests >= LADDERS.chests.levels ? null : lockOf(chestStepUnlock()))
/** Whether the ladder's next step can be bought now: the agent at his desk, and the step open at the farm's level. */
export const chestStepOpen = (): boolean => agentHere() && chestStepLock() === null

/** The agent's hint, for a player who cannot find one: where a chest hides now ("One is hidden by the car park's
 *  walkway."), or, while none stands, about when the next comes. */
export function chestHint(): string {
  const standing = chestsStanding()
  if (standing.length) return `${standing.length > 1 ? 'One chest' : 'A chest'} is hidden ${standing[0].where}.`
  const next = Math.min(...farm.chests.wait)
  const minutes = Math.max(1, Math.ceil(next / 60))
  return Number.isFinite(next) ? `The next chest is hidden in about ${minutes} min.` : 'No chest is hidden now.'
}
