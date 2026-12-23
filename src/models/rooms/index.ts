import type { VillagerId } from '../../data/people'
import { room as yosef } from './yosef'
import { room as esther } from './esther'
import { room as shimon } from './shimon'
import { room as carmela } from './carmela'
import { room as amnon } from './amnon'
import { room as naomi } from './naomi'
import type { RoomDef } from './kit'

/** Every villager's own room, behind their door. */
export const ROOMS: Record<VillagerId, RoomDef> = { yosef, esther, shimon, carmela, amnon, naomi }
