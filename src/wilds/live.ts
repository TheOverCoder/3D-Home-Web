import { create } from 'zustand'
import { playerState } from '../lib/playerState'
import { follow, toWorld, wilds } from './here'
import { Stream, originFor } from './stream'

// The world round you as the scene has it now (./Wilds.tsx and its pieces): the chunks alive, brought up to date with
// where you stand, once a frame. What must be placed again — the crowds, the blocks, what can be pressed — watches `rev`.

export const useWildsRev = create<{ rev: number }>(() => ({ rev: 0 }))
export const bumpWilds = () => useWildsRev.setState((s) => ({ rev: s.rev + 1 }))

export const live = { stream: null as Stream | null }

/** The world of the gate you went through, made round where you will stand (scene metres), behind the curtain. */
export function openWorld(x: number, z: number) {
  follow(x, z)
  const at = toWorld(x, z)
  live.stream = new Stream(wilds.world).settle(at.x, at.z)
  bumpWilds()
}
export function closeWorld() {
  live.stream = null
  wilds.inside = null
}

/** Once a frame: the chunks round you, at most one made; the scene's origin moved under you when you have gone far.
 *  In a cottage the world outside waits as it was. */
export function followWorld() {
  const { stream } = live
  if (!stream || wilds.inside !== null || playerState.hold || playerState.moveTo) return
  const p = playerState.position
  const at = toWorld(p.x, p.z)
  let changed = stream.update(at.x, at.z)
  const to = originFor(wilds.origin, at.x, at.z)
  if (to !== wilds.origin) {
    wilds.origin = to
    playerState.moveTo = { x: at.x - to.x, y: p.y, z: at.z - to.z }
    changed = true
    follow(at.x - to.x, at.z - to.z)
  } else if (follow(p.x, p.z)) changed = true
  if (changed) bumpWilds()
}
