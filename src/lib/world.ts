import { APRON, HOUSE, insideHouse, roomAt, type FloorKind, type RoomId } from '../data/layout'
import { floorOf, wallSegments, type HomeShell } from '../home/shell'
import { DRIVE, PLOT } from '../data/home'
import { spaceAt, walkInRoomAt, WALK_INS, type WalkIn, type WalkInRoom } from '../data/buildings'
import { reachRects, type Rect } from '../farm/layout'
import { strollFloor } from '../data/stroll'
import { farm, type Place } from '../farm/state/core'
import { useHome } from '../store'
import { CIRCUIT, GROUND, ROAD } from '../drive/circuit'
import { nearest } from '../drive/path'
import { wildsFloor, wildsGround, wildsHaze, wildsKey, wildsRoom } from '../wilds/here'

// The map in the scene and what only one of the two has (src/scene/Maps.tsx shows one at a time, src/data/maps.ts): the
// house — its rooms, its walls, the plot round it — is on the home map only; the walk-in buildings, the lot and the land
// you own on the farm only. Anything that asks where you are (a room, outdoors, the space the action button reaches in,
// what is underfoot, the ground the camera and the walk-to keep to) asks here.

/** The map in the scene now (the farm until the scene has started: a new farm starts there). */
export const mapNow = (): Place => useHome.getState().map ?? 'farm'

/** The house is in the scene (the home map). */
export const houseHere = () => mapNow() === 'home'

/** The track is in the scene: flat ground and a road, no rooms, no walls, nothing to press (src/drive). */
export const trackHere = () => mapNow() === 'track'

/** One of the worlds behind the old gates is in the scene (src/wilds): open ground without an end. */
export const wildsHere = () => mapNow() === 'wilds'

/** Inside the house's walls (with `margin` metres round them), on the home map; never on the farm. */
export const inHouse = (x: number, z: number, margin = 0) => houseHere() && insideHouse(x, z, margin)

/** The house's room at a point, on the home map; never one on the farm. */
export const roomHere = (x: number, z: number): RoomId | null => (houseHere() ? roomAt(x, z) : null)

/** The house's wall pieces as boxes (min x, y, z, max x, y, z), each drawn in a little so that a thing on a wall's face
 *  is not behind its own wall; made once a shell. Its glass is no wall: a thing is seen through a window. */
const wallBoxes = new WeakMap<HomeShell, number[][]>()
const IN = 0.02
function wallsOf(shell: HomeShell): number[][] {
  let out = wallBoxes.get(shell)
  if (!out) {
    out = wallSegments(shell)
      .filter((s) => s.kind === 'wall')
      .map((s) => [0, 1, 2].map((k) => s.center[k] - s.size[k] / 2 + IN).concat([0, 1, 2].map((k) => s.center[k] + s.size[k] / 2 - IN)))
    wallBoxes.set(shell, out)
  }
  return out
}

/** Whether the straight line from `a` to `b` is clear of the house's walls (on the home map; anywhere else it always
 *  is): through a doorway under its lintel or a window it is, through a wall it is not. What the action button asks
 *  before it takes a thing in another room as the one you look at (src/lib/interaction.ts). A door standing shut in
 *  its doorway is not asked about. */
export function clearOfWalls(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
  if (!houseHere()) return true
  const from = [a.x, a.y, a.z]
  const d = [b.x - a.x, b.y - a.y, b.z - a.z]
  for (const box of wallsOf(farm.home.shell)) {
    // the part of the line inside the box, axis by axis (the slab test)
    let t0 = 0
    let t1 = 1
    for (let k = 0; k < 3 && t0 <= t1; k++) {
      if (Math.abs(d[k]) < 1e-9) {
        if (from[k] < box[k] || from[k] > box[k + 3]) t0 = 2
        continue
      }
      const u = (box[k] - from[k]) / d[k]
      const v = (box[k + 3] - from[k]) / d[k]
      t0 = Math.max(t0, Math.min(u, v))
      t1 = Math.min(t1, Math.max(u, v))
    }
    if (t0 <= t1) return false
  }
  return true
}

/** Which space a point is in, for the action button (src/lib/interaction.ts): at home a room of the house ('house' in
 *  its walls) or 'out' (its garden); on the farm a walk-in's room, the lane, or 'out' (the garden and the farm). */
export function spaceHere(x: number, z: number): string {
  if (houseHere()) return insideHouse(x, z) ? (roomAt(x, z) ?? 'house') : 'out'
  if (trackHere()) return 'out'
  if (wildsHere()) return wildsRoom(x, z) ? 'cottage' : 'out'
  // (on the farm the house's ground is lawn like the rest)
  return insideHouse(x, z) ? 'out' : spaceAt(x, z)
}

/** A walk-in building's room at a point: on the farm only (the home map has none). */
export const walkInHere = (x: number, z: number): { walkIn: WalkIn; room: WalkInRoom } | null => (mapNow() === 'farm' ? walkInRoomAt(x, z) : null)

const inArea = (a: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number) => x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ

/** What a walk-in building's floor sounds like underfoot. */
const WALK_IN_FLOOR: Record<WalkIn['floor'], FloorKind> = { tile: 'tile', boards: 'wood' }

/** What is underfoot: a room's floor, the paving round the house and the driveway, a walk-in's floor, or grass. */
export function floorHere(x: number, z: number): FloorKind {
  if (houseHere()) {
    const room = roomAt(x, z)
    if (room) return floorOf(farm.home.shell, room).kind
    return insideHouse(x, z, APRON) || inArea(DRIVE, x, z) ? 'tile' : 'grass'
  }
  if (trackHere()) return Math.abs(nearest(CIRCUIT, x, z).off) <= ROAD.width / 2 ? 'tile' : 'grass'
  if (wildsHere()) return wildsFloor(x, z)
  const inside = walkInRoomAt(x, z)
  // (the street's paving, the park's gravel and its decks: src/data/stroll.ts)
  return inside ? WALK_IN_FLOOR[inside.walkIn.floor] : (strollFloor(x, z) ?? 'grass')
}

/** The ground you can be on, on the map in the scene: at home the plot inside its fence (the house on it); on the farm
 *  the land you own, the lot beyond the gate and the walk-in buildings (src/farm/layout.ts, reachRects); on the track
 *  its whole square; in the wilds what is made round you (src/wilds/here.ts). For the camera,
 *  the safety net and walking to a mark (src/scene/Player.tsx, src/lib/route). */
export const groundRects = (): Rect[] => (houseHere() ? [{ ...PLOT }] : trackHere() ? [TRACK_GROUND] : wildsHere() ? [wildsGround()] : reachRects(farm.layout))

/** How much of the haze there is on this map: the track is ten times the farm across, so what makes the garden feel
 *  deep would hide the next bend (src/scene/Lighting.tsx: the fog's density is multiplied by it). */
export const hazeShare = () => (trackHere() ? 0.15 : wildsHere() ? wildsHaze() : 1)

/** The track's ground: all of its square. */
const TRACK_GROUND: Rect = { minX: GROUND.x - GROUND.half, maxX: GROUND.x + GROUND.half, minZ: GROUND.z - GROUND.half, maxZ: GROUND.z + GROUND.half }

/** All of it as one box. */
export function groundBounds(): Rect {
  const rs = groundRects()
  return { minX: Math.min(...rs.map((r) => r.minX)), maxX: Math.max(...rs.map((r) => r.maxX)), minZ: Math.min(...rs.map((r) => r.minZ)), maxZ: Math.max(...rs.map((r) => r.maxZ)) }
}

/** A key for the ground of the map in the scene: it changes when the map or the land you own does. */
export const groundKey = () => (houseHere() ? 'home' : trackHere() ? 'track' : wildsHere() ? wildsKey() : `farm|${farm.layout.land.join(',')}`)

/** A room with a roof over it, on the ground: up to `top` (its roof's top), nothing falls in it and no snow lies there. */
export interface Shelter {
  x0: number
  x1: number
  z0: number
  z1: number
  top: number
}

/** The house's ceilings' top (src/scene/Ceilings.tsx: slabs 0.3 m thick on the walls). */
const HOUSE_ROOF = HOUSE.wallHeight + 0.3

const HOME_SHELTERS: readonly Shelter[] = [{ x0: HOUSE.minX, x1: HOUSE.maxX, z0: HOUSE.minZ, z1: HOUSE.maxZ, top: HOUSE_ROOF }]
const NO_SHELTERS: readonly Shelter[] = []
const FARM_SHELTERS: readonly Shelter[] = WALK_INS.flatMap((w) => w.rooms.map((r) => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, top: w.roof.y + w.roof.thick })))

/** What has a roof over it on the map in the scene, where the weather never reaches (the rain and snow end at it, and no
 *  snow lies on a floor, a table or a shelf there: src/fx/quarks.ts, src/lib/sculpt/material.ts): at home the house, on
 *  the farm each room of each walk-in building, under its roof. */
export const shelters = (): readonly Shelter[] => (houseHere() ? HOME_SHELTERS : trackHere() || wildsHere() ? NO_SHELTERS : FARM_SHELTERS)

/** Under a roof here (with `margin` metres round its rooms): the weather does not reach the point. */
export function sheltered(x: number, y: number, z: number, margin = 0): boolean {
  for (const s of shelters()) if (y < s.top && x > s.x0 - margin && x < s.x1 + margin && z > s.z0 - margin && z < s.z1 + margin) return true
  return false
}
