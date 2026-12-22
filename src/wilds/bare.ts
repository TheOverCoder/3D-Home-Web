import type { Site } from './generate'
import { COTTAGES, COTTAGE_HALF } from './village'
import { WORLDS, type WorldId } from './worlds'

/** Whether nothing covers the ground at a point of a world (./Cover.tsx): before the gate, under the desert's camp, on
 *  the village's paving and in its cottages, on a glade's dug ground and in the water. */
export function bare(world: WorldId, x: number, z: number, sites: readonly Site[]): boolean {
  const { gate } = WORLDS[world]
  if (Math.hypot(x - gate.x, z - gate.z) < 2.6) return true
  if (world === 'desert' && Math.hypot(x - 6, z) < 7) return true
  if (world === 'village') {
    if (Math.hypot(x, z) < 8.8) return true
    for (const c of COTTAGES) {
      const dx = x - c.x
      const dz = z - c.z
      if (Math.abs(dx * Math.cos(c.turn) - dz * Math.sin(c.turn)) < COTTAGE_HALF.x + 0.4 && Math.abs(dx * Math.sin(c.turn) + dz * Math.cos(c.turn)) < COTTAGE_HALF.z + 0.4) return true
    }
  }
  for (const s of sites) {
    const r = { glade: 2, pond: 5, oasis: 4.4, camp: 6, hamlet: 8, grove: 0 }[s.kind]
    if (Math.hypot(x - s.x, z - s.z) < r) return true
  }
  return false
}
