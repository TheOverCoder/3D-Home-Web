// What the plate over each place of your shop says (./MarketPlates.tsx draws them, and the place's card and the
// shop's rows use the same words): so the shop reads at a glance from the door — which places sell, which ran out
// and can be stocked, which wait for a good you have none of, which are still free. Pure: a shelf and what the stores
// hold in, a plate out.

import type { ProduceId } from './data'
import type { Shelf } from './market'

/** A place's state: `free` (no good set yet), `stocked` (units on it), `empty` (sold out, and its good is in the
 *  stores: one press stocks it), `none` (sold out, and none of its good left). */
export type PlateKind = 'free' | 'stocked' | 'empty' | 'none'
export interface Plate {
  kind: PlateKind
  good: ProduceId | null
  units: number
  /** how many the place holds, and how many of its good the silo or the barn has */
  holds: number
  have: number
}

/** The few words each state says, on the plate and in the interface. */
export const PLATE_WORDS: Record<PlateKind, string> = { free: 'Free place', stocked: 'On the shelf', empty: 'Sold out', none: 'None left' }

/** A place's plate. */
export function plateOf(shelf: Shelf, holds: number, have: number): Plate {
  const kind: PlateKind = !shelf.good ? 'free' : shelf.units > 0 ? 'stocked' : have > 0 ? 'empty' : 'none'
  return { kind, good: shelf.good, units: shelf.good ? shelf.units : 0, holds, have: shelf.good ? have : 0 }
}

/** How much of a place's plate shows from `far` metres (its place on the floor to yours): whole from a step away, gone
 *  up close, where it would fill the top of the screen over the very shelf you look at (its card says the same). */
export const plateShows = (far: number) => Math.min(1, Math.max(0, (far - 0.85) / 0.3))

/** The plates of the open places, in their order (none for a shop not yours). */
export function shopPlates(m: { owned: boolean; shelves: readonly Shelf[] }, open: number, holds: number, inv: Partial<Record<ProduceId, number>>): Plate[] {
  if (!m.owned) return []
  return m.shelves.slice(0, open).map((s) => plateOf(s, holds, s.good ? (inv[s.good] ?? 0) : 0))
}

/** Places that need you, counted: sold out with their good in the stores, out of their good, and free. */
export function platesShort(plates: readonly Plate[]): Record<Exclude<PlateKind, 'stocked'>, number> {
  const n = { free: 0, empty: 0, none: 0 }
  for (const p of plates) if (p.kind !== 'stocked') n[p.kind]++
  return n
}
