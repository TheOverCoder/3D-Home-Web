import { driveTo } from '../farm/state'
import { wilds } from './here'
import type { WorldId } from './worlds'

// The way through the old gates and back, as the cards call it (src/farm/wildscards). A stand-in for the scene's own:
// here it is only the move in the save; the curtain, the world made and where you stand are the scene's to add.

/** Goes through a gate, from the farm: whether you went. */
export function enterWilds(world: WorldId): boolean {
  if (!driveTo('wilds')) return false
  wilds.world = world
  return true
}
/** Back to the farm from any world: whether you went. */
export const leaveWilds = (): boolean => driveTo('farm')
