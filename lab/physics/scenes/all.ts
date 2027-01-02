import { BENCH } from './bench'
import { BREEZE, HAIRS, HANDS, LOADS, SKIRTS, WALKS, type PeopleScene } from './body'
import { GIRTH } from './girth'
import { HIT } from './hit'
import { PLACE_SCENES } from './place'
import { PUSH } from './push'
import type { Scene } from './shape'

export const PEOPLE_SCENES: readonly PeopleScene[] = [...PUSH, ...HIT, ...SKIRTS, ...BREEZE, ...HANDS, ...HAIRS, ...WALKS, ...LOADS, ...GIRTH]
/** Every scene there is, in the order the page shows them. */
export const SCENES: readonly Scene[] = [...BENCH, ...PEOPLE_SCENES, ...PLACE_SCENES]
