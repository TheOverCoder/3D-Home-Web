import { findFar } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { useWalk, walkTo } from '../lib/route/walking'
import { travel } from '../scene/travel'
import { useHome } from '../store'
import { art } from '../ui/art'
import { iconUrl, type PictureId } from './icons'
import type { NextItem, NextSourceId } from './nextUp'
import { walkTarget } from './walkTargets'

// What the button beside "Next" does (src/farm/nextUp.ts names what is next; ./NextRow.tsx draws it): its words, its
// picture where it goes somewhere the row does not name, and the going itself. One answer for the welcome back's button
// and the trophy's bubble (./TopDash.tsx), so neither says one thing and walks to another.

export interface NextPress {
  label: string
  /** the picture of where it goes (none: the row beside it shows it) */
  pic?: string
  run: () => void
}

/** The walk there, as tapping its mark on the compass starts it; one there already goes on (a second tap would stop it). */
function walk(id: string, item: string | null = null) {
  const w = useWalk.getState()
  if (w.id && (w.id === id || (item !== null && w.item === item))) return
  walkTo(id, item)
}

/** Where what is next is: the goals board for a goal to claim, a walk to its place while it is on this map; null where
 *  it has none (a level, coins to earn, a place on the other map). */
export function nextPress(item: NextItem): NextPress | null {
  if (item.go === 'goals') return { label: 'Open goals', pic: art('trophy'), run: () => useHome.getState().openPanel({ kind: 'goals' }) }
  const to = typeof item.go === 'object' ? walkTarget(item.go) : null
  return to ? { label: 'Go there', run: () => walk(to) } : null
}

/** The nearest thing ready to take from where you stand (the morning round), with its own word and picture: never a
 *  store too full (an alert) nor what waits behind the old gates (a mark with a name). */
export function collectPress(): NextPress | null {
  const { x, y, z } = playerState.position
  const near = findFar({ x, y, z }).find((m) => !m.alert && !m.name)
  if (!near) return null
  // (the mailbox's letters are read, as its own button says)
  return { label: near.item === 'mailbox' ? 'Read' : 'Collect', pic: iconUrl(near.item as PictureId | 'coin' | 'mailbox'), run: () => walk(near.id, near.item) }
}

/** The welcome back's button: a new farm's step first, else what is ready to take, else what is next; in the house, the
 *  drive home. */
export function awayPress(next: { id: NextSourceId | null; item: NextItem }): NextPress | null {
  // (in the house none of the farm's places are here: the drive home to them)
  if (useHome.getState().map === 'home') return { label: 'Drive to the farm', pic: art('automobile'), run: () => void travel('farm') }
  const there = nextPress(next.item)
  return next.id === 'step' && there ? there : (collectPress() ?? there)
}
