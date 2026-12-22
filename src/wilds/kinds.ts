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

/** How far a kind is put from the eye through haze this thick (m), `more` metres past where the last of it shows. */
export const reachOfKind = (kind: KindId, density: number, more = 0) => hazeReach(density, SHOWS[KINDS[kind].shows]) + more
