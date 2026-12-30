import { useEffect } from 'react'
import { NEIGHBOUR_IDS, personLook, talkerOf, type NeighbourId } from '../../data/people'
import { debugSet } from '../../lib/debug'
import { playerState } from '../../lib/playerState'
import { onHere } from '../../lib/quiet'
import type { Parts } from '../../lib/sculpt'
import { useHome } from '../../store'
import type { TalkMoment } from '../../talk/lines'
import { lineAt } from '../../talk/rules'
import { heard, talk } from '../../talk/speech'
import { showWords, wordsOf } from '../../talk/words'
import { DAY } from '../data'
import { gateComers } from '../GardenGate'
import { LifeCrowd } from '../life/crowd'
import { LiveDays } from '../life/live'
import { farm, metNeighbours, placesAway, stepsBusy, weatherNow } from '../state'
import { crowdGuests, crowdSpeakers } from '../Visitors'
import { wets } from '../weather'
import { VISITS, dayOf, farmPlan, visitShows } from './day'
import { visitTimes, walksOn, type FarmPlan } from './dayWorld'
import { heartsOf } from './friends'

// The neighbours on a visit in the garden (./day.ts), drawn: a rig each from their own look, living the day the
// brain wrote for them on the farm as it stands (src/farm/life, as the strollers), copied into the buyers' crowd (no
// draw of their own, nothing in their hands). The gate opens for them. Once a visit, when you come within a few steps,
// they turn to you, wave and say one of their greetings over their head (their `-arrive` lines, said aloud only as
// the talk's rules allow). They read the farm and change nothing: no coin, good, XP or save moves. Not while a new
// farm's first steps run, not in the edit mode (their day is written anew for the farm as it is left), and never
// while they stand in the line as a buyer. Quiet where the game is tested (a ?debug page unless `&visits=on`;
// `__home.visits.on`).

/** How near you come before they greet you (m), and how often the farm is looked at for a change (s). */
const GREET = 2.5
const LOOKS = 1

const farmSeconds = () => farm.day.t + (DAY.start * DAY.length) / 24
const state = { on: onHere('visits') }

/** The farm as their days need it, and a word that changes whenever it does. */
function planNow(): { plan: FarmPlan; key: string } {
  const { layout } = farm
  const plan = farmPlan(
    layout,
    farm.beds.map((b) => b.built),
    placesAway(),
    metNeighbours(),
  )
  // (and with each day of visits: its own windows)
  return { plan, key: JSON.stringify([dayOf(farmSeconds()), plan.land, plan.solid, plan.beds, plan.benches, plan.planters, plan.who]) }
}

/** Mounted with the farm's map (src/farm/Garden.tsx). */
export function DayPeople() {
  useEffect(() => {
    const crowd = new LifeCrowd(
      VISITS.who.map((id) => ({ id, who: id, side: 0, look: { ...personLook(id)!, seated: true, basket: false }, traits: ['neighbour'], ...(id === 'child' ? { kid: true as const } : {}) })),
      (x, z) => walks(x, z),
    )
    let walks: (x: number, z: number) => boolean = () => false
    let days: LiveDays | null = null
    let plan: FarmPlan | null = null
    let key = ''
    let looked = -Infinity
    let last = performance.now()
    /** who gave way to the line this visit, and who has greeted you in it */
    const gone = new Set<string>()
    const greeted = new Set<string>()
    let greetings = 0
    const number = (who: string) => -1 - NEIGHBOUR_IDS.indexOf(who as NeighbourId)
    const stop = () => {
      days?.end()
      days = null
      key = ''
      crowd.place(null, 0)
    }
    const guest = (parts: Parts) => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!state.on || useHome.getState().editing || stepsBusy()) return stop()
      // the farm as it stands: their days are written for it, and anew when it changes
      if (now / 1000 - looked >= LOOKS) {
        looked = now / 1000
        const fresh = planNow()
        if (fresh.key !== key) {
          days?.end()
          ;({ plan, key } = fresh)
          walks = walksOn(plan)
          // (in play off the page's thread; where the game is tested, here and at once)
          days = plan.who.length ? new LiveDays({ kind: 'farm', plan }, 0, !onHere('visits')) : null
        }
      }
      if (!days) return crowd.place(null, 0)
      const t = farmSeconds()
      days.tell(t, wets(weatherNow()), now / 1000)
      const got = days.days(t)
      const inLine: (string | undefined)[] = farm.visitors.map((v) => v.who)
      crowd.place(got?.lists ?? null, t - (got?.origin ?? 0), ({ who }) => {
        // (the line comes first: who is called to it leaves the garden, for this visit)
        if (inLine.includes(who)) gone.add(who)
        return visitShows(who, inLine, gone.has(who))
      })
      const p = playerState.position
      crowd.bodies.forEach((b, k) => {
        const { who } = b.row
        if (!b.out) {
          // (at home again: the next visit is a new one)
          if (got && !inLine.includes(who)) gone.delete(who)
          greeted.delete(who)
          return
        }
        if (greeted.has(who) || Math.hypot(b.out.x - p.x, b.out.z - p.z) > GREET) return
        greeted.add(who)
        greetings++
        crowd.hello(k, t)
        const hearts = heartsOf(farm.friends[who as NeighbourId]?.points ?? 0)
        const moment = `${who}-arrive` as TalkMoment
        const aloud = talk(moment, talkerOf(who as NeighbourId)!, b.out, hearts)
        showWords(number(who), aloud ? heard[heard.length - 1].text : lineAt(moment, Math.random(), hearts).say, farm.clock)
      })
      crowd.step(parts, t, dt, p, () => true)
    }
    const here = () => crowd.bodies.flatMap((b) => (b.out ? [{ id: number(b.row.who), x: b.out.x, z: b.out.z, height: b.row.look.height }] : []))
    crowdGuests.add(guest)
    crowdSpeakers.add(here)
    gateComers.add(here)
    debugSet('visits', {
      /** the visits on or off (off where the game is tested) */
      on: (on: boolean) => {
        state.on = on
        looked = -Infinity
      },
      /** who is in the garden or on the lane now, and what they are at */
      now: () => crowd.now(),
      /** when each comes today (farm hours), by the farm as it stands */
      times: () => visitTimes(planNow().plan, dayOf(farmSeconds())),
      gaze: () => crowd.gaze(farmSeconds()),
      /** how many greetings there have been */
      greetings: () => greetings,
      /** what each says over their head now */
      said: () => crowd.bodies.flatMap((b) => (b.out && wordsOf(number(b.row.who), farm.clock) ? [{ id: b.row.id, words: wordsOf(number(b.row.who), farm.clock) }] : [])),
    })
    return () => {
      stop()
      crowdGuests.delete(guest)
      crowdSpeakers.delete(here)
      gateComers.delete(here)
    }
  }, [])
  return null
}
