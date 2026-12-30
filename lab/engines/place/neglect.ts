import type { Item, Place } from './engine'

// What takes a place over once nobody looks after it: weeds at the walls' feet, climbers, a sapling in the yard.

/** What has grown over a place as it is kept now (`plan.kept`). It is scenery: nobody bumps into it, sits on it or works at it, and
 *  it is not in `plan.items`. It is made a thing at a time, so that a page may rest between two. */
// eslint-disable-next-line require-yield
export function* overgrown(_plan: Place, _seed: number): Generator<void, Item[]> {
  return []
}
