import { BENCH } from './bench'
import { HAIR, HAND, LOAD, SKIRT, WALK, type PeopleScene } from './body'
import { HIT } from './hit'
import { PLACE_SCENES } from './place'
import type { Scene } from './shape'

export const PEOPLE_SCENES: readonly PeopleScene[] = [...HIT, SKIRT, HAND, HAIR, WALK, LOAD]
/** Every scene there is, in the order the page shows them. */
export const SCENES: readonly Scene[] = [...BENCH, ...PEOPLE_SCENES, ...PLACE_SCENES]
