import { PACK_ACTS } from '../packs/index.acts'
import type { Act } from './act'
import { CARRY, TOGETHER } from './acts/carry'
import { DANCE } from './acts/dance'
import { MORE } from './acts/more'
import { RECORDED } from './acts/recorded'
import { SIT } from './acts/sit'
import { STAND } from './acts/stand'
import { FEEL, TALK } from './acts/talk'
import { WORK } from './acts/work'

/** Everything people know how to do, by its name. (The packs' last: those before them keep their place.) */
export const ACTS = new Map<string, Act>([...STAND, ...TALK, ...FEEL, ...SIT, ...WORK, ...CARRY, ...TOGETHER, ...DANCE, ...MORE, ...RECORDED, ...PACK_ACTS].map((a) => [a.id, a]))
