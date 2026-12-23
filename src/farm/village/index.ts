import type { VillagerId } from '../../data/people'
import { villager as yosef } from './yosef'
import { villager as esther } from './esther'
import { villager as shimon } from './shimon'
import { villager as carmela } from './carmela'
import { villager as amnon } from './amnon'
import { villager as naomi } from './naomi'
import type { VillagerRow } from './types'

export type { VillagerRow, Wish } from './types'

/** The village's people, as the farm deals with them (./types.ts). */
export const VILLAGERS: Record<VillagerId, VillagerRow> = { yosef, esther, shimon, carmela, amnon, naomi }
