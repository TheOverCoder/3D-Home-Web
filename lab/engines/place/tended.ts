import { dice } from '../base/dice'
import type { State } from '../base/keep'
import type { Cares } from '../../../src/life/care'
import type { Item, Place } from './engine'
import type { Kept } from './keep'

// A place that was left, and people who came to live in it: how neglected each thing is by their account (life/care.ts), told
// to the place that is drawn (keep.ts). What nobody looks after by name (a tree, a rock, the ground) is as the whole is.

/** A thing's name in the account, by its place in the plan (life/of-place.ts names them so). */
const nameOf = (i: Item, item: number, spot: number) => `${i.what}${item}.${spot}`

/** How a place that was left is found: every thing that can be looked after badly kept, each its own way (`World.left`). */
export function found(things: readonly string[], seed: number): Record<string, number> {
  const d = dice(seed).of('found')
  return Object.fromEntries(things.map((name) => [name, Math.round(d.of(name).in(0.55, 0.9) * 100) / 100]))
}
/** Steps of a tenth: a thing is made again when it shows, not for a hair. */
const tenth = (v: number) => Math.round(v * 10) / 10

/** All of the account as one number (0: all well). */
export const undone = (cares: Cares): number => {
  const all = Object.values(cares)
  return all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0
}
/** The place as the account has it. `years` stay: an old house that is looked after is still an old house. */
export function tended(plan: Place, cares: Cares, years: number): Kept {
  const own: Record<number, State> = {}
  for (const [a, i] of plan.items.entries()) {
    const mine = i.spots.map((_, b) => cares[nameOf(i, a, b)]).filter((v) => v !== undefined)
    // (of six chairs that are made once, one swept is a sixth)
    if (mine.length) own[a] = { years, left: tenth(mine.reduce((p, q) => p + q, 0) / mine.length) }
  }
  return { all: { years, left: tenth(undone(cares)) }, own }
}
/** Whether anything of it would be seen to change. */
export const sameKept = (a: Kept | undefined, b: Kept): boolean => !!a && JSON.stringify(a) === JSON.stringify(b)
