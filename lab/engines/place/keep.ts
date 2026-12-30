import { fitted } from '../base/joins'
import { leftOf, sameState, type State } from '../base/keep'
import { wear } from '../base/wear'
import type { Item, Place } from './engine'
import { overgrown } from './neglect'

// A place is always made as new, and kept afterwards: so the same number stands the same however old it is, and one house is
// put right while the one beside it is not.

/** How a place is kept: all of it, and single things by their place in `items` (what is not here is as `all`). */
export type Kept = { all: State; own?: Readonly<Record<number, State>> }
export const NEW: State = { years: 0, left: 0 }
export const stateOf = (k: Kept, item: number): State => k.own?.[item] ?? k.all

/** The place kept so, a thing at a time. `plan` may be kept already: only what changes is made again, and all of it comes out
 *  as if it had never been kept otherwise. What it is given is not changed. */
export function* keep(plan: Place, k: Kept, seed: number): Generator<Item, Place> {
  const fresh = plan.fresh ?? plan.items.map((i) => ({ ...i, thing: fitted(i.thing, i.recipe.seed) }))
  const items: Item[] = []
  for (const [n, i] of fresh.entries()) {
    const s = stateOf(k, n)
    const was = plan.fresh && plan.kept && sameState(stateOf(plan.kept, n), s) ? plan.items[n] : null
    if (was) {
      items.push(was)
      continue
    }
    const thing = wear(i.thing, s.years, s.left, i.recipe.seed)
    if (i.what === 'room' && thing.wear) thing.wear.inside = true
    const one = { ...i, thing }
    items.push(one)
    yield one
  }
  const wild = leftOf(k.all.left, 'clear')
  const { wild: _, ...ground } = plan.ground ?? { wild: 0 }
  const now: Place = { ...plan, items, fresh, kept: k, ground: plan.ground && ({ ...ground, ...(wild ? { wild } : {}) } as Place['ground']) }
  delete now.grown
  const g = overgrown(now, seed)
  for (;;) {
    const r = g.next()
    if (r.done) return r.value.length ? { ...now, grown: r.value } : now
    yield items[0]
  }
}
/** The same in one go. */
export function keepNow(plan: Place, k: Kept, seed: number): Place {
  const g = keep(plan, k, seed)
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
  }
}
