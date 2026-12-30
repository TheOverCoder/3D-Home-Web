import { FACES, GRIPS } from '../motion/act'
import type { Pack } from './pack'
import { PACK as care } from './care/acts'
import { PACK as everyday } from './everyday/acts'
import { PACK as food } from './food/acts'
import { PACK as funny } from './funny/acts'
import { PACK as home } from './home/acts'
import { PACK as more } from './more/acts'
import { PACK as party } from './party/acts'
import { PACK as smoke } from './smoke/acts'
import { PACK as sport } from './sport/acts'
import { PACK as together } from './together/acts'
import { PACK as toilet } from './toilet/acts'
import { PACK as tv } from './tv/acts'

// The packs' movements, joined after all that was before them (../motion/acts.ts), and what they say in the shared tables. A
// pack is written in its own folder alone; nothing here changes for it.

/** All of them, by their names, in the plan's order (the newest last: what was before keeps its place). */
export const PACKS = { smoke, tv, toilet, care, sport, food, funny, everyday, home, together, party, more } satisfies Record<string, Pack>
export type PackName = keyof typeof PACKS
const all: readonly Pack[] = Object.values(PACKS)
export const PACK_ACTS = all.flatMap((p) => p.acts)
/** One table of theirs, of all of them (each thing and act is one pack's: pack.test.ts). */
export const packed = <K extends Exclude<keyof Pack, 'acts' | 'also'>>(key: K): NonNullable<Pack[K]> => Object.assign({}, ...all.map((p) => p[key]))
/** Ways of the acts that were, each list with the packs' own after it. */
export const waysWith = (were: Readonly<Record<string, readonly string[]>>): Record<string, readonly string[]> => {
  const out = { ...were }
  for (const p of all) for (const [id, l] of Object.entries(p.also ?? {})) out[id] = [...(out[id] ?? [id]), ...l]
  return out
}
// (these two stand in the file that says what an act is, which the packs themselves read: they are filled from here)
Object.assign(GRIPS, packed('grips'))
Object.assign(FACES, packed('faces'))
