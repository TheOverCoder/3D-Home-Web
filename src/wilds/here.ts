import type { FloorKind } from '../data/layout'
import type { Rect } from '../farm/layout'
import { CHUNK, cellOf } from './cells'
import { moodAt } from './generate'
import { WORLDS, type WorldId } from './worlds'

// Where you are behind the old gates, for whatever asks where you are (src/lib/world.ts, the interface, the farm's
// rules). The scene is always near its own origin: a point of the world is the scene's point and `origin` (whole
// chunks: ./stream.ts, `originFor`). Not saved: a page closed here opens on the farm, before the gates.

export const wilds = {
  /** the world the gate you went through leads to */
  world: 'desert' as WorldId,
  /** the scene's origin in that world (m) */
  origin: { x: 0, z: 0 },
  /** the village's cottage you are in (its number), or null out of doors */
  inside: null as number | null,
  /** the middle of what is made round you, in the scene's metres (by whole chunks) */
  at: { x: 0, z: 0 },
}
export const wildsNow = () => wilds

/** A point of the scene in the world, and back. */
export const toWorld = (x: number, z: number) => ({ x: x + wilds.origin.x, z: z + wilds.origin.z })
export const toScene = (x: number, z: number) => ({ x: x - wilds.origin.x, z: z - wilds.origin.z })

/** The room behind every cottage's door (one, furnished for whoever lives in it: ./Cottage.tsx), in the scene's metres:
 *  far enough off that the haze hides it from the village and the village from it. */
export const COTTAGE: Rect = { minX: -2.9, maxX: 2.9, minZ: -302.4, maxZ: -297.6 }
export const wildsRoom = (x: number, z: number) => wilds.inside !== null && x >= COTTAGE.minX && x <= COTTAGE.maxX && z >= COTTAGE.minZ && z <= COTTAGE.maxZ

/** The ground you may be on now: the cottage's floor, or two chunks each way of the one you stand in. */
export function wildsGround(): Rect {
  if (wilds.inside !== null) return { ...COTTAGE }
  const { x, z } = wilds.at
  return { minX: x - 1.5 * CHUNK, maxX: x + 1.5 * CHUNK, minZ: z - 1.5 * CHUNK, maxZ: z + 1.5 * CHUNK }
}
export const wildsKey = () => `wilds|${wilds.world}|${wilds.inside}|${wilds.origin.x},${wilds.origin.z}|${wilds.at.x},${wilds.at.z}`

/** Follows you: the middle of the chunk you stand in. Whether it changed. */
export function follow(x: number, z: number): boolean {
  const nx = (cellOf(x, CHUNK) + 0.5) * CHUNK
  const nz = (cellOf(z, CHUNK) + 0.5) * CHUNK
  if (nx === wilds.at.x && nz === wilds.at.z) return false
  wilds.at.x = nx
  wilds.at.z = nz
  return true
}

export const wildsHaze = () => WORLDS[wilds.world].haze
export const wildsAir = () => WORLDS[wilds.world].air

/** What is underfoot: sand and stones are soft like the grass, the cottage's boards are boards. */
export function wildsFloor(x: number, z: number): FloorKind {
  if (wildsRoom(x, z)) return 'wood'
  const w = WORLDS[wilds.world]
  const p = toWorld(x, z)
  // (the desert's stony flats sound like paving)
  return w.ground.surface === 'stone' && moodAt(w, p.x, p.z) > 1.5 ? 'tile' : 'grass'
}
