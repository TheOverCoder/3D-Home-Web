import { GATE_SPOTS } from '../data/gates'
import { driveTo, farm } from '../farm/state'
import { changeMap, changingMap } from '../scene/maps'
import { toScene, wilds } from './here'
import { bumpWilds, openWorld } from './live'
import { COTTAGES, ROOM } from './village'
import { WORLDS, type WorldId } from './worlds'

// Through an old gate and back: a change of map behind the curtain (src/scene/maps.ts), no car and no film. You come
// out before the same gate, facing away from it.

/** Through a gate into its world; whether you went. */
export function enterWilds(world: WorldId): boolean {
  if (farm.place !== 'farm' || changingMap()) return false
  void changeMap('wilds', WORLDS[world].start, async () => {
    if (!driveTo('wilds')) return false
    wilds.world = world
    wilds.origin = { x: 0, z: 0 }
    wilds.inside = null
    openWorld(WORLDS[world].start.x, WORLDS[world].start.z)
    return true
  })
  return true
}

/** Back to the farm, before the gate you went through; whether you went. */
export function leaveWilds(): boolean {
  if (farm.place !== 'wilds' || changingMap()) return false
  void changeMap('farm', GATE_SPOTS[wilds.world].arrive, async () => driveTo('farm'))
  return true
}

/** Through a cottage's door into the room behind it; whether you went. */
export function enterCottage(k: number): boolean {
  if (farm.place !== 'wilds' || wilds.inside !== null || changingMap()) return false
  void changeMap('wilds', ROOM.in, async () => {
    wilds.inside = k
    bumpWilds()
    return true
  })
  return true
}

/** Out again, before its door. */
export function leaveCottage(): boolean {
  const k = wilds.inside
  if (k === null || changingMap()) return false
  const { out } = COTTAGES[k]
  void changeMap('wilds', { ...toScene(out.x, out.z), heading: out.heading }, async () => {
    wilds.inside = null
    bumpWilds()
    return true
  })
  return true
}
