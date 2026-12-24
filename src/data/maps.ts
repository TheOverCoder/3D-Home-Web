import type { Place } from '../farm/state'
import { BAYS } from './estate'

// The farm (the land, the beds, the animals, the lane and the market) and the house you buy, two of the game's maps (the
// track and the wilds are the others), each a world of its own round the origin; only the one you are on is in the scene. The car takes you from one to the other:
// it is parked at its spot on each map, and you get out where `ARRIVE` says (heading in radians, as the player's yaw:
// 0 looks along −z, north). The car's spot on the farm is in the market's parking lot, past the fence.

export interface Spot {
  x: number
  z: number
  heading: number
  /** how far the view looks down (radians, negative down; as the player's pitch): level when left out */
  pitch?: number
}

/** The parking lot's east bay on the farm (src/data/estate.ts), where the car stands. */
const BAY = BAYS[1]

/** Where the car stands on each map: the middle of its footprint, and the way its bonnet points (on the farm west,
 *  along the fence: it pulled in from the market's side; at home on the driveway, src/data/home.ts, facing the gate in
 *  the east fence). */
export const CAR_SPOT: Record<Place, Spot> = {
  farm: { x: (BAY.x0 + BAY.x1) / 2, z: (BAY.z0 + BAY.z1) / 2, heading: Math.PI / 2 },
  home: { x: 2.6, z: 10.2, heading: -Math.PI / 2 },
  // (on the track you sit in it: src/drive/Track.tsx puts it on the grid)
  track: { x: 0, z: 0, heading: Math.PI / 2 },
  // (no car goes through the old gates: src/wilds)
  wilds: { x: 0, z: 0, heading: 0 },
}

/** Where you stand when a drive ends, beside the car. */
export const ARRIVE: Record<Place, Spot> = {
  // on the lane by the driver's door, looking past the car's boot to the garden's gate
  farm: { x: (BAY.x0 + BAY.x1) / 2 - 0.4, z: 15.8, heading: -0.9 },
  home: { x: -1.2, z: 10.2, heading: 0 },
  // on the track you never stand: the walking body waits here, out of the world, while you drive (src/drive/seat.ts)
  track: { x: 0, z: -12, heading: 0 },
  // before the gate you came through (each world's own spot: src/wilds/worlds.ts)
  wilds: { x: 0, z: -3, heading: Math.PI },
}

/** Two small things of the physics world that never leave it, far under every map (src/scene/Maps.tsx mounts them as
 *  sensors: nothing touches them, and the route's grid does not read them). The physics (Rapier 0.19.2) stops for good
 *  — it fails inside its own step, and every call into it throws from then on — when a map has gone, your body is the
 *  one thing left in its tree of colliders, a step runs, and the next map's colliders come in after it: a map whose
 *  code is downloaded as it is asked for (the track), with a frame drawn meanwhile (a phone turned behind the curtain).
 *  With these the tree is never left with one leaf. Held on the physics itself in ./maps.anchors.test.ts. */
export const WORLD_ANCHORS: { at: [number, number, number]; radius: number }[] = [
  { at: [-20, -900, 0], radius: 0.5 },
  { at: [20, -900, 0], radius: 0.5 },
]

/** Each map's name, as the car's sheet, the drive's film and its Skip button say it. */
export const PLACE_NAMES: Record<Place, string> = { farm: 'The farm', home: 'The house', track: 'The track', wilds: 'The wilds' }

/** Where a new farm starts (decision 14): on the path among the beds, facing the two east beds, which fill the view —
 *  the first task, the round button already saying Plant — with the market and the estate agent behind them, the long
 *  goals in sight from the first second. A farm loaded on the farm starts there too, facing beds that are usually ripe. */
export const FARM_START: Spot = { x: -1.2, z: 7.4, heading: Math.PI + 0.7, pitch: -0.38 }
