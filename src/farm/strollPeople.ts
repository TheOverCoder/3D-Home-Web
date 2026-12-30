import { useEffect } from 'react'
import { MathUtils } from 'three'
import { steadyLook } from '../data/people'
import { wet } from '../data/stroll'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { onHere } from '../lib/quiet'
import type { Parts } from '../lib/sculpt'
import { DAY } from './data'
import { LifeCrowd } from './life/crowd'
import { LiveDays } from './life/live'
import { STROLL_CHARACTERS, STROLL_PEOPLE } from './life/rows'
import { REACH, walks } from './life/world'
import { cornerDone, farm, weatherNow } from './state'
import { showsNow, SHOWS } from './strollReach'
import { STROLLERS } from './strollers'
import { crowdGuests } from './Visitors'
import { wets } from './weather'

// The people out on the street and in the brook's park (their bodies: src/farm/strollers.ts; their days:
// src/farm/life), drawn: each on a rig of their own (src/farm/life/crowd.ts), posed by what their day has them at — walking, running, sitting
// on a bench with a book or a sandwich, feeding the birds, talking with their hands — and copied into the buyers'
// crowd (crowdGuests in src/farm/Visitors.tsx), so none costs a draw of their own, and nothing is put in their hands.
// They live by the farm's own hour and rain. Where the game is tested (a ?debug page unless `&stroll=on`) the hour
// they live by stands still at one moment of a morning, so every picture and count is the same each time;
// `__home.strollers` lets it run (`walk`), puts it on by hand (`run`) and says where each is (`now`).

/** The farm's seconds from a midnight (the brain's hours are the farm's own). */
const farmSeconds = () => farm.day.t + (DAY.start * DAY.length) / 24
/** Where the game is tested: this moment of the first morning (half past ten). */
const HELD = (10.5 * DAY.length) / 24

/** The hour they live by: the farm's in play; where the game is tested it stands at `HELD` until a spec moves it. */
const clock = { follows: onHere('stroll'), runs: onHere('stroll'), t: HELD }
const state = { crowd: null as LifeCrowd | null, drawn: { all: 0, bare: 0, seated: 0 } }

/** Where each stroller who is out is now (for the soft shadows under them, and the specs). */
export const strollersNow = () => state.crowd?.now() ?? []

/** Draws the strollers with the buyers' crowd, every frame, while mounted. */
export function useStrollers() {
  useEffect(() => {
    // (the park's old corner, as they found it this morning: whoever mends it by day finds people in it from the next)
    let corner = cornerDone()
    const crowd = new LifeCrowd(
      STROLLERS.map((row) => ({ ...row, look: steadyLook(row.seed, row.over), traits: STROLL_PEOPLE.find((p) => p.id === row.who)?.traits ?? [], character: STROLL_CHARACTERS[row.who] })),
      (x, z) => walks(x, z, corner),
      (x, z) => !wet(x, z, 0.08),
    )
    state.crowd = crowd
    // (in play their days are written off the page's thread; where tested, here and at once)
    let days = new LiveDays({ kind: 'stroll', corner }, 0, !clock.follows)
    let last = performance.now()
    /** Everyone where the hour has them (none while their day is not written yet). */
    const place = () => {
      const got = days.days(clock.t)
      crowd.place(got?.lists ?? null, clock.t - (got?.origin ?? 0))
    }
    /** The corner as it is now, taken in the small hours: nobody is out then, so nobody is seen to change their mind
     *  (another save's park, not mended yet: at once). */
    const looksAtCorner = () => {
      if (cornerDone() === corner || !(corner || (days.days(clock.t) && crowd.bodies.every((b) => !b.out)))) return
      corner = !corner
      days.end()
      days = new LiveDays({ kind: 'stroll', corner }, 0, !clock.follows)
    }
    const guest = (parts: Parts) => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (clock.runs) clock.t = clock.follows ? farmSeconds() : clock.t + dt
      // (where tested their day is written on the page: only once the eye is where any of them could show)
      const { position: p } = playerState
      const near = showsNow(MathUtils.clamp(p.x, REACH.x0, REACH.x1), MathUtils.clamp(p.z, REACH.z0, REACH.z1), SHOWS.people)
      if (clock.follows || near || days.ahead(clock.t) >= 0) {
        days.tell(clock.t, clock.follows && wets(weatherNow()), now / 1000)
        place()
        looksAtCorner()
      }
      // (living on whether seen or not; posed and drawn only while the haze still shows them)
      state.drawn = crowd.step(parts, clock.t, dt, p, (o) => showsNow(o.x, o.z, SHOWS.people))
    }
    crowdGuests.add(guest)
    /** Their day written to the hour and everyone put there, at once (the specs ask between two frames). */
    const settle = () => {
      days.tell(clock.t, false, performance.now() / 1000)
      place()
      looksAtCorner()
      crowd.settle(clock.t)
    }
    debugSet('strollers', {
      /** their hour runs (true) or stands where it is */
      walk: (on: boolean) => {
        clock.runs = on
      },
      /** their hour put on `seconds` at once (it stands still from then on) */
      run: (seconds: number) => {
        Object.assign(clock, { follows: false, runs: false, t: clock.t + seconds })
        settle()
      },
      /** their hour put to an hour of the first day (it stands still from then on) */
      hour: (h: number) => {
        Object.assign(clock, { follows: false, runs: false, t: (h * DAY.length) / 24 })
        settle()
      },
      now: () => {
        if (!clock.follows) settle()
        return strollersNow()
      },
      /** what each does about the player now (src/life/notice.ts): who looks, nods or waves */
      gaze: () => crowd.gaze(clock.t),
      /** how many of them were put into the crowd in the last frame (those the haze shows from where the eye is),
       *  and of those how many carry no basket and how many have the seated legs */
      drawn: () => state.drawn,
    })
    return () => {
      crowdGuests.delete(guest)
      days.end()
      state.crowd = null
    }
  }, [])
}
