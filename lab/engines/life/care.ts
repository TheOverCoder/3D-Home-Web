import type { State, World } from './rows'

// People look after things, and what nobody looks after goes down by itself. Pure, as all the rules are.

/** How neglected each thing is (0 to 1), by its name in the world (`Site.thing`). */
export type Cares = Readonly<Record<string, number>>
/** The same after what was done, and not done, from one moment to another (real seconds; both written already). */
export function cared(_w: World, _s: State, was: Cares, _from: number, _to: number): Cares {
  return was
}
