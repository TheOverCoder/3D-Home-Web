// Where a treasure chest may hide on the farm's map (src/farm/chests.ts: the rules; src/farm/Chests.tsx: the chest):
// one row a hiding spot. A chest appears at a row no other chest stands at, never the one just emptied, and waits there
// until it is opened.
//
// Adding a spot is adding a row: an id that never changes (the save keeps it), where its middle stands, which way its
// lock faces (towards where a player comes from), a few words for the estate agent's hint ("One is hidden …"), and
// its ground:
//   `lot`    — the ground past the garden (src/data/lot.ts's rows: the lane, the forecourt, the corner, the car park,
//              the street and the brook's park), always there;
//   `garden` — the land a farm owns from the start: used only while the player's own layout leaves it free (a bed, a
//              pen, a machine or a piece standing there, and a chest never appears on it).
// src/data/chestSpots.test.ts holds every row to walkable ground with room round it and room to stand before its lock
// (clear of the buildings and their doors, the bays, the buyers' line, the people's ways, the mailbox, what the car
// park stands on it, the garden's hedge and shrubs, and of each other),
// and `49-chests` asks the physics world the same of the farm as it is drawn. A row that fails either is moved, never
// let through. The street's and the brook's park's spots are rows of that ground's own data (`HIDING_SPOTS`,
// src/data/stroll.ts, held there to its water, rock, trees, benches and paths too) and join the table below.

import { HIDING_SPOTS } from './stroll'

export interface ChestSpot {
  id: string
  x: number
  z: number
  /** which way its lock faces, a quarter turn (0: south, towards +z; π/2: east) */
  heading: number
  /** where it is, in the agent's words: "One is hidden …" */
  where: string
  ground: 'lot' | 'garden'
}

/** A chest's ground: half its size each way (as it faces south), and the clear ground a garden spot keeps round its
 *  middle from the layout (the same whichever way it faces). */
export const CHEST_FOOT = { hx: 0.36, hz: 0.26 } as const
export const CHEST_CLEAR = 0.45
/** How far before its lock a player stands to open it (from its front), and the room a player takes there (half a
 *  square on the ground): every spot keeps it free. */
export const CHEST_STAND = 0.6
export const STAND_ROOM = 0.4

const SOUTH = 0
const EAST = Math.PI / 2
const NORTH = Math.PI
const WEST = -Math.PI / 2

export const CHEST_SPOTS: readonly ChestSpot[] = [
  // the land owned from the start: its corners and its quiet edges (the first row is where a new farm's first chest stands)
  { id: 'garden-south-east', x: 13.25, z: 12.35, heading: WEST, where: 'in a corner of your garden', ground: 'garden' },
  // (the hedge along the north and west is half a metre deep into the land, and a shrub stands in the south-west corner)
  { id: 'garden-south-west', x: -12.9, z: 11.0, heading: EAST, where: 'in a corner of your garden', ground: 'garden' },
  { id: 'garden-north-west', x: -12.5, z: -12.0, heading: SOUTH, where: 'in a far corner of your garden', ground: 'garden' },
  { id: 'garden-north-east', x: 13.0, z: -12.0, heading: SOUTH, where: 'in a far corner of your garden', ground: 'garden' },
  { id: 'garden-north', x: 7.5, z: -12.0, heading: SOUTH, where: 'by the hedge at the back of your garden', ground: 'garden' },
  // the lane: its garden side (people walk along its far side, and the buyers' line stands east of the gate)
  { id: 'lane-west-end', x: -25.2, z: 13.5, heading: SOUTH, where: 'at the west end of the lane', ground: 'lot' },
  { id: 'lane-west', x: -18.6, z: 13.5, heading: SOUTH, where: 'on the lane, west of your garden', ground: 'lot' },
  { id: 'lane-fence', x: -9.2, z: 13.5, heading: SOUTH, where: 'on the lane, along the garden fence', ground: 'lot' },
  { id: 'lane-parking', x: -4.6, z: 13.55, heading: SOUTH, where: "by the estate office's parking", ground: 'lot' },
  // the supermarket's forecourt, against its front wall, and the contractor's corner
  { id: 'forecourt-west', x: 10.4, z: 16.64, heading: NORTH, where: 'in front of the supermarket', ground: 'lot' },
  { id: 'forecourt-east', x: 15.0, z: 16.64, heading: NORTH, where: 'in front of the supermarket', ground: 'lot' },
  { id: 'contractor-corner', x: 18.8, z: 18.62, heading: NORTH, where: "in the contractor's corner", ground: 'lot' },
  // the car park: its walkway, its far end and its aisle
  { id: 'park-walkway', x: -7.7, z: 19.4, heading: WEST, where: "by the car park's walkway", ground: 'lot' },
  { id: 'park-far-end', x: -8.2, z: 29.95, heading: NORTH, where: 'at the far end of the car park', ground: 'lot' },
  { id: 'park-west-end', x: -25.45, z: 22.0, heading: EAST, where: 'at the west end of the car park', ground: 'lot' },
  { id: 'park-middle', x: -18.9, z: 23.8, heading: NORTH, where: 'in the middle of the car park', ground: 'lot' },
  { id: 'park-east', x: -10.4, z: 25.5, heading: NORTH, where: 'in the car park, by its far row', ground: 'lot' },
  // across the street: the waterfall, the brook, the pond and the meadow, and the street's own ends
  ...HIDING_SPOTS.map(({ id, x, z, heading, where }): ChestSpot => ({ id, x, z, heading, where, ground: 'lot' })),
]

export const chestSpot = (id: string): ChestSpot | undefined => CHEST_SPOTS.find((s) => s.id === id)

/** A chest's own box on the ground at a spot (it faces a quarter turn: its long side across the way it faces), grown
 *  by `margin` each way. */
export function chestFoot(s: Pick<ChestSpot, 'x' | 'z' | 'heading'>, margin = 0) {
  const sideways = Math.abs(Math.sin(s.heading)) > 0.5
  const hx = (sideways ? CHEST_FOOT.hz : CHEST_FOOT.hx) + margin
  const hz = (sideways ? CHEST_FOOT.hx : CHEST_FOOT.hz) + margin
  return { minX: s.x - hx, maxX: s.x + hx, minZ: s.z - hz, maxZ: s.z + hz }
}

/** Where a player stands to open the chest at a spot: before its lock (it faces `heading`: 0 south, towards +z). */
export const chestStand = (s: Pick<ChestSpot, 'x' | 'z' | 'heading'>) => ({
  x: s.x + Math.sin(s.heading) * (CHEST_FOOT.hz + CHEST_STAND),
  z: s.z + Math.cos(s.heading) * (CHEST_FOOT.hz + CHEST_STAND),
})

/** The clear ground a garden spot keeps from the layout, as a rectangle on the ground. */
export const chestGround = (s: Pick<ChestSpot, 'x' | 'z'>) => ({ minX: s.x - CHEST_CLEAR, maxX: s.x + CHEST_CLEAR, minZ: s.z - CHEST_CLEAR, maxZ: s.z + CHEST_CLEAR })
