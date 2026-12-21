import { useEffect } from 'react'
import { MathUtils, type Group } from 'three'
import { steadyLook } from '../data/people'
import { debugSet } from '../lib/debug'
import { onHere } from '../lib/quiet'
import type { Parts } from '../lib/sculpt'
import { PersonRig, SITTING, type PersonLook } from '../models/person'
import type { Walker } from './script'
import { showsNow, SHOWS } from './strollReach'
import { STROLLERS, strollOn, strollerAt, type Stroller } from './strollers'
import { crowdGuests } from './Visitors'

// The people out walking on the street and in the brook's park (their rows and rounds: src/farm/strollers.ts), drawn:
// each on a rig of their own, posed as their script leaves them — walking, jogging, standing to look, sitting on a
// bench — and copied into the buyers' crowd (crowdGuests in src/farm/Visitors.tsx), so none costs a draw of their own.
// Where the game is tested (a ?debug page unless `&stroll=on`) they stand where their rounds begin, so every picture
// and count is the same each time; `__home.stroll.people` walks them (`walk`), runs their rounds on by hand (`run`)
// and says where each is (`now`).

interface Body {
  row: Stroller
  rig: PersonRig
  look: PersonLook
  walker: Walker
  /** the hips' height standing still */
  hips: number
  /** the stride's phase, from the ground covered */
  phase: number
  lastX: number
  lastZ: number
}

/** How high a bench's seat is (the decoration's bench: its slats, src/models/decor.ts). */
const BENCH_SEAT = 0.46

const damp = (o: Group, axis: 'x' | 'y' | 'z', to: number, dt: number, k = 10) => {
  o.rotation[axis] = MathUtils.damp(o.rotation[axis], to, k, dt)
}

/** One stroller posed: the legs and arms swing with the ground covered (wider and with bent elbows for a runner),
 *  sitting they are on the bench with their hands in their lap, standing they breathe and look about. */
function pose(b: Body, t: number, dt: number, seed: number) {
  const r = b.rig
  const w = b.walker
  r.root.position.set(w.x, 0, w.z)
  r.root.rotation.y = w.heading
  const moved = Math.hypot(w.x - b.lastX, w.z - b.lastZ)
  b.lastX = w.x
  b.lastZ = w.z
  const runs = !!b.row.runs
  b.phase += moved * (runs ? 3.4 : 5.2)
  const walking = w.walking && moved > 1e-5
  const f = b.phase
  const amp = walking ? (runs ? 0.95 : 0.55) : 0
  const sit = !walking && w.pose === 'sit'
  const S = SITTING
  damp(r.thighL, 'x', sit ? S.thigh : -Math.sin(f) * amp, dt, 12)
  damp(r.thighR, 'x', sit ? S.thigh : Math.sin(f) * amp, dt, 12)
  damp(r.thighL, 'z', sit ? S.thighOut : 0, dt, 12)
  damp(r.thighR, 'z', sit ? -S.thighOut : 0, dt, 12)
  damp(r.kneeL, 'x', sit ? S.knee : Math.max(0, Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(r.kneeR, 'x', sit ? S.knee : Math.max(0, -Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(r.armL, 'x', sit ? -0.32 : Math.sin(f) * amp * (runs ? 0.9 : 0.7), dt)
  damp(r.armR, 'x', sit ? -0.32 : -Math.sin(f) * amp * (runs ? 0.9 : 0.7), dt)
  damp(r.armL, 'z', sit ? 0.1 : 0.06, dt)
  damp(r.armR, 'z', sit ? -0.1 : -0.06, dt)
  damp(r.elbowL, 'x', sit ? -1.0 : runs && walking ? -1.45 : -0.12, dt)
  damp(r.elbowR, 'x', sit ? -1.0 : runs && walking ? -1.45 : -0.15, dt)
  // the head: looking about slowly while standing or sitting
  damp(r.head, 'y', walking ? 0 : Math.sin(t * 0.33 + seed) * 0.35, dt, 3)
  damp(r.head, 'x', sit ? 0.06 : 0, dt, 4)
  const bob = walking ? Math.abs(Math.cos(f)) * (runs ? 0.05 : 0.025) : 0
  const breathe = walking ? 0 : Math.sin(t * 1.6 + seed) * 0.004
  // sitting down and getting up: the hips go down onto the seat and up again, not at once
  const hipsY = sit ? BENCH_SEAT + S.hips + breathe : b.hips + bob + breathe
  r.hips.position.y = sit || r.hips.position.y < b.hips - 0.03 ? MathUtils.damp(r.hips.position.y, hipsY, 8, dt) : hipsY
  r.hips.position.z = MathUtils.damp(r.hips.position.z, sit ? S.forward : 0, 8, dt)
}

/** Whether the strollers walk: in play; standing still where the game is tested. */
const state = { walking: onHere('stroll'), bodies: [] as Body[], drawn: { all: 0, bare: 0, seated: 0 } }

/** Where each stroller is now (for the soft shadows under them, and the specs). */
export const strollersNow = (): readonly { id: string; x: number; z: number; heading: number; pose: string; walking: boolean }[] =>
  state.bodies.map((b) => ({ id: b.row.id, x: b.walker.x, z: b.walker.z, heading: b.walker.heading, pose: b.walker.pose, walking: b.walker.walking }))

/** Draws the strollers with the buyers' crowd, every frame, while mounted. */
export function useStrollers() {
  useEffect(() => {
    const bodies: Body[] = STROLLERS.map((row) => {
      const look = steadyLook(row.seed, row.over)
      const rig = new PersonRig(look)
      const w = strollerAt(row)
      return { row, rig, look, walker: w, hips: rig.hips.position.y, phase: 0, lastX: w.x, lastZ: w.z }
    })
    state.bodies = bodies
    let last = performance.now()
    const guest = (parts: Parts) => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = now / 1000
      const drawn = { all: 0, bare: 0, seated: 0 }
      bodies.forEach((b, k) => {
        if (state.walking) strollOn(b.row, b.walker, dt)
        // (walking on whether seen or not; posed and drawn only while the haze still shows them)
        if (!showsNow(b.walker.x, b.walker.z, SHOWS.people)) return
        pose(b, t, dt, k * 1.9)
        b.rig.write(parts)
        drawn.all++
        if (b.look.basket === false) drawn.bare++
        if (b.look.seated) drawn.seated++
      })
      state.drawn = drawn
    }
    crowdGuests.add(guest)
    debugSet('strollers', {
      /** walking (true) or standing where they are */
      walk: (on: boolean) => {
        state.walking = on
      },
      /** every round run on `seconds` at once */
      run: (seconds: number) => {
        for (const b of bodies) strollOn(b.row, b.walker, seconds)
      },
      now: strollersNow,
      /** how many of them were put into the crowd in the last frame (those the haze shows from where the eye is),
       *  and of those how many carry no basket and how many have the seated legs */
      drawn: () => state.drawn,
    })
    return () => {
      crowdGuests.delete(guest)
      state.bodies = []
    }
  }, [])
}
