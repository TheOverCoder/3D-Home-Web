import { hazeReach, SHOWS } from '../farm/strollReach'
import { furnish } from './generate'
import { KINDS, WORLDS, type KindId, type SiteId, type WorldId } from './worlds'

// Which kinds a world has, and how far each is drawn.

/** Every kind that can stand in a world: its scatter's, and its sites' (whatever their dice say). */
export function kindsOf(id: WorldId): KindId[] {
  const out = new Set<KindId>()
  for (const l of WORLDS[id].layers) for (const m of l.of) for (const k of Object.keys(m) as KindId[]) out.add(k)
  for (const s of Object.keys(WORLDS[id].sites) as SiteId[]) for (const t of furnish(s, 0, 0, () => 0.99)) out.add(t.kind)
  return [...out]
}

/** The small things low on the ground are put no farther than this whatever the air (m): over the last `GROWS` metres
 *  of it they come up out of the ground as you walk, so none appears at once. */
export const SMALL_REACH = 42
export const GROWS = 9

/** How far a kind is put from the eye through haze this thick (m), `more` metres past where the last of it shows. */
export function reachOfKind(kind: KindId, density: number, more = 0): number {
  const { shows } = KINDS[kind]
  const reach = hazeReach(density, SHOWS[shows]) + more
  return shows === 'small' ? Math.min(SMALL_REACH, reach) : reach
}
