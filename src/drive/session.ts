import { create } from 'zustand'
import { ARRIVE, type Spot } from '../data/maps'
import { OFFICE_STAND } from '../farm/data'
import { farm, type Place } from '../farm/state'
import { travel } from '../scene/travel'

// A visit to the track: what you went there for (a race in your car, or a special order's delivery in the tractor) and
// the map you came from, where you go back. Kept here, not in the save: a page closed on the track opens on the farm
// (src/farm/state/save.ts), with nothing of the visit left but what the farm was paid.

export type DriveKind = 'race' | 'delivery'

export const useDrive = create<{ kind: DriveKind; from: Exclude<Place, 'track'> }>(() => ({ kind: 'race', from: 'farm' }))

/** Where a delivery's driver gets out, back on the farm: by the order office's door, facing its computer. */
const AT_OFFICE: Spot = { x: OFFICE_STAND.x, z: OFFICE_STAND.z, heading: Math.PI / 2 }

/** Drives to the track for `kind`; whether you went. */
export function toTrack(kind: DriveKind): boolean {
  const from = farm.place === 'track' ? useDrive.getState().from : farm.place
  if (!travel('track')) return false
  useDrive.setState({ kind, from })
  return true
}

/** Drives back from the track to where you came from (a delivery: to the office); whether you went. */
export function leaveTrack(): boolean {
  const { kind, from } = useDrive.getState()
  return travel(from, kind === 'delivery' ? AT_OFFICE : ARRIVE[from])
}
