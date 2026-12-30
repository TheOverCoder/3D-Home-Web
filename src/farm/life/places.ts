import type { World } from '../../life/rows'
import { farmWorld, type FarmPlan } from '../people/dayWorld'
import { strollWorld } from './world'

// The places that live by the brain, as plain data a worker can be told: the street and the brook's park (its rows are
// the game's own), and the farm as its visiting neighbours find it (a picture of it: src/farm/people/dayWorld.ts).

export type PlaceSpec = { kind: 'stroll'; /** the park's old corner is mended (src/farm/corner.ts) */ corner: boolean } | { kind: 'farm'; plan: FarmPlan }

/** A place as a world of the brain's, its chances out of a number (the farm's day). */
export const worldOf = (spec: PlaceSpec): ((n: number) => World) => (spec.kind === 'farm' ? farmWorld(spec.plan) : (n) => strollWorld(n, spec.corner))
