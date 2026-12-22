import { create } from 'zustand'
import { farmSound, impactSound, uiClick } from '../audio/sound'
import { ARRIVE, type Spot } from '../data/maps'
import { OFFICE_STAND, tractorKnocks } from '../farm/data'
import { RACE } from '../farm/special'
import { deliverSpecial, failSpecial, farm, finishRace, ladderLevel, specialNow, type Place } from '../farm/state'
import { travel } from '../scene/travel'
import { useHome } from '../store'
import { countLeft, newRun, runMs, startRun, type Run, type RunEvent, type RunPhase, type RunSpec } from './run'
import { seat } from './seat'

// A visit to the track: what you went there for (a race in your car, or a special order's delivery in the tractor), the
// map you came from, where you go back, and the run as the interface draws it (its phase, lap, count and knocks; its
// clock is read from the run itself, every frame: `live.run`). Kept here, not in the save: a page closed on the track
// opens on the farm (src/farm/state/save.ts), with nothing of the visit left but what the farm was paid.

export type DriveKind = 'race' | 'delivery'

interface Drive {
  kind: DriveKind
  from: Exclude<Place, 'track' | 'wilds'>
  phase: RunPhase
  /** laps finished, the seconds of the count still to go, the knocks taken */
  lap: number
  count: number
  knocks: number
  /** what opens once you are back from the track (the failed delivery's way to the garage) */
  after: 'garage' | null
}

const AT_REST = { phase: 'ready', lap: 0, count: 0, knocks: 0 } as const
export const useDrive = create<Drive>(() => ({ kind: 'race', from: 'farm', after: null, ...AT_REST }))

/** The run the track steps now (src/drive/Track.tsx makes it as the map comes in); null off the track. */
export const live: { run: Run | null } = { run: null }

/** What a visit's run asks: the race's laps with no knock counted; a delivery's one lap, its load lost after as many
 *  knocks as the tractor's frame takes (the garage's ladder). */
export const runSpecOf = (kind: DriveKind): RunSpec => (kind === 'race' ? { laps: RACE.laps, knocks: null } : { laps: 1, knocks: tractorKnocks(ladderLevel('tractor-strength')) })

/** Where a delivery's driver gets out, back on the farm: by the order office's door, facing its computer. */
const AT_OFFICE: Spot = { x: OFFICE_STAND.x, z: OFFICE_STAND.z, heading: Math.PI / 2 }

/** Drives to the track for `kind`; whether you went. */
export function toTrack(kind: DriveKind): boolean {
  const from = farm.place === 'track' ? useDrive.getState().from : farm.place === 'wilds' ? 'farm' : farm.place
  if (!travel('track')) return false
  useDrive.setState({ kind, from, after: null, ...AT_REST })
  return true
}

/** Drives back from the track to where you came from (a delivery: to the office); whether you went. `after`: what
 *  opens there. */
export function leaveTrack(after: Drive['after'] = null): boolean {
  const { kind, from } = useDrive.getState()
  if (!travel(from, kind === 'delivery' ? AT_OFFICE : ARRIVE[from])) return false
  useDrive.setState({ after })
  return true
}

/** Whether a run can start now: a race always, a delivery with its order aboard (full, not yet delivered or lost). */
export const canStart = () => useDrive.getState().kind === 'race' || specialNow().full

/** Starts the run: the vehicle onto the grid, the card away, the count begun. Whether it started. */
export function startDrive(): boolean {
  const run = live.run
  if (!run || !canStart()) return false
  useHome.getState().closePanel()
  // (the spec read again: the garage may have changed since the map came in)
  run.spec = runSpecOf(useDrive.getState().kind)
  startRun(run)
  seat.input.reset = true
  useDrive.setState({ phase: 'count', lap: 0, count: countLeft(run), knocks: 0 })
  return true
}

/** Stops a run under way: back on the grid, waiting (a race given up; nothing is kept of it). */
export function stopDrive() {
  const run = live.run
  if (!run) return
  Object.assign(run, newRun(run.spec))
  seat.input.reset = true
  useDrive.setState({ ...AT_REST })
}

/** What a step of the run brought (src/drive/Track.tsx hands each event over): its sounds, what the interface draws,
 *  and at its end what the farm is paid and the card that says so. */
export function runEvent(run: Run, e: RunEvent) {
  const { kind } = useDrive.getState()
  const open = useHome.getState().openPanel
  if (e === 'count') {
    uiClick(false)
    useDrive.setState({ count: countLeft(run) })
  } else if (e === 'go') {
    uiClick()
    farmSound('bell')
    useDrive.setState({ phase: 'go', count: 0 })
  } else if (e === 'gate') uiClick(false)
  else if (e === 'lap') {
    farmSound('bell')
    useDrive.setState({ lap: run.lap })
  } else if (e === 'knock') {
    impactSound('book', 1)
    useDrive.setState({ knocks: run.knocks })
  } else if (e === 'back') seat.input.reset = true
  else if (e === 'done') {
    useDrive.setState({ phase: 'done', lap: run.lap })
    if (kind === 'race') {
      const r = finishRace(runMs(run))
      if (r) open({ kind: 'drive-result', result: { what: 'race', ...r } })
    } else {
      const paid = deliverSpecial(runMs(run) / 1000, run.knocks)
      if (paid) open({ kind: 'drive-result', result: { what: 'delivered', ...paid } })
    }
  } else if (e === 'failed') {
    useDrive.setState({ phase: 'failed', knocks: run.knocks })
    open({ kind: 'drive-result', result: { what: 'failed', knocks: run.knocks, back: failSpecial() } })
  }
}

// back from the track: what was asked to open there opens once the map is in
useHome.subscribe((s, was) => {
  const { after, from } = useDrive.getState()
  if (!after || s.map !== from || !s.mapReady || (was.map === s.map && was.mapReady)) return
  useDrive.setState({ after: null })
  s.openPanel({ kind: after })
})
