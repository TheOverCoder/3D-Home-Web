import type { PackRows } from './pack'
import { ROWS as care } from './care/rows'
import { ROWS as everyday } from './everyday/rows'
import { ROWS as food } from './food/rows'
import { ROWS as funny } from './funny/rows'
import { ROWS as home } from './home/rows'
import { ROWS as more } from './more/rows'
import { ROWS as party } from './party/rows'
import { ROWS as smoke } from './smoke/rows'
import { ROWS as sport } from './sport/rows'
import { ROWS as together } from './together/rows'
import { ROWS as toilet } from './toilet/rows'
import { ROWS as tv } from './tv/rows'

// The packs' things to do and scenes, joined after the others in `ALL` (../life/events.ts).

const all: readonly PackRows[] = [smoke, tv, toilet, care, sport, food, funny, everyday, home, together, party, more]
export const PACK_ROWS: PackRows = { offers: all.flatMap((p) => p.offers), scenes: all.flatMap((p) => p.scenes) }
