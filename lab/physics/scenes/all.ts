import { BENCH } from './bench'
import { PEOPLE_SCENES } from './body'
import { PLACE_SCENES } from './place'
import type { Scene } from './shape'

/** Every scene there is, in the order the page shows them. */
export const SCENES: readonly Scene[] = [...BENCH, ...PEOPLE_SCENES, ...PLACE_SCENES]
