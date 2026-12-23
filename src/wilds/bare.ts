import type { Site } from './generate'
import { MILL, OAK } from './sightPlans'
import type { Sight } from './sights'
import { COTTAGES, COTTAGE_HALF } from './village'
import { WORLDS, type WorldId } from './worlds'

/** Whether nothing covers the ground at a point of a world (./Cover.tsx): before the gate, under the desert's camp, on
 *  the village's paving and in its cottages, on a glade's dug ground, in the water, in the hollow oak and on the fallen mill's floor. */
export function bare(world: WorldId, x: number, z: number, sites: readonly Site[], sights: readonly Sight[] = []): boolean {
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
  for (const s of sights) {
    if (Math.hypot(x - s.x, z - s.z) > s.r) continue
    // (the point about the sight's middle, as its plan has it)
    const [dx, dz, c, n] = [x - s.x, z - s.z, Math.cos(s.turn), Math.sin(s.turn)]
    const [px, pz] = [dx * c - dz * n, dx * n + dz * c]
    if (s.kind === 'hollow-oak' && Math.hypot(px, pz) < OAK.hollow + 0.3) return true
    if (s.kind === 'old-mill') {
      const { house: h, pond } = MILL
      if ((px > h.x0 - 0.1 && px < h.x1 + 0.1 && pz > h.z0 - 0.1 && pz < h.z1 + 0.1) || Math.hypot(px - pond.x, pz - pond.z) < 3.3 * pond.scale) return true
    }
  }
  return false
}
