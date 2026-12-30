import { useEffect } from 'react'
import { NEIGHBOUR_IDS, personLook, talkerOf, type NeighbourId } from '../../data/people'
import { debugSet } from '../../lib/debug'
import { playerState } from '../../lib/playerState'
import { onHere } from '../../lib/quiet'
import type { Parts } from '../../lib/sculpt'
import { useHome } from '../../store'
import type { Move } from '../../life/rows'
import type { TalkMoment } from '../../talk/lines'
import { lineAt } from '../../talk/rules'
import { heard, talk } from '../../talk/speech'
import { showWords, wordsOf } from '../../talk/words'
import { DAY } from '../data'
import { gateComers } from '../GardenGate'
import { bodyAt, type Out } from '../life/bodies'
import { LifeCrowd } from '../life/crowd'
import { LiveDays } from '../life/live'
import { farm, metNeighbours, placesAway, stepsBusy, weatherNow } from '../state'
import { crowdGuests, crowdHolds, crowdSpeakers } from '../Visitors'
import { wets } from '../weather'
import { NEIGHBOUR_CHARACTERS, VISITS, dayOf, farmPlan, visitShows } from './day'
import { visitTimes, walksOn, type FarmPlan } from './dayWorld'
import { heartsOf } from './friends'

// The neighbours on a visit in the garden (./day.ts), drawn: a rig each from their own look, living the day the
// brain wrote for them on the farm as it stands (src/farm/life, as the strollers), copied into the buyers' crowd (no
// draw of their own, nothing in their hands). The gate opens for them. Once a visit, when you come within a few steps,
// they turn to you, wave and say one of their greetings over their head (their `-arrive` lines, said aloud only as
// the talk's rules allow). They read the farm and change nothing: no coin, good, XP or save moves. Not while a new
// farm's first steps run, not in the edit mode (their day is written anew for the farm as it is left), and never
// while they stand in the line as a buyer: called to it in your sight, they walk out through the gate and become that
// buyer (who is not drawn until they are), never cut and never two of them. Quiet where the game is tested (a ?debug page unless `&visits=on`;
// `__home.visits.on`).

/** How near you come before they greet you (m), and how often the farm is looked at for a change (s). */
const GREET = 2.5
const LOOKS = 1

/** How far off you still see them go (the haze hides people past it), how fast they walk out to the line, and the
 *  longest that takes (s). */
const IN_SIGHT = 40
const OUT_PACE = 1.5
const OUT_MOST = 60

/** One on their way out to the line: where they are, the corners still to pass, and what they were at. */
interface Leaving {
  x: number
  z: number
  yaw: number
  path: [number, number][]
  age: number
  here: Out['here']
}
/** The way out for one called to the line at `t`: back along the way they came, from the first corner of it they can
 *  walk straight to, out through the gate. */
function wayOut(was: Out, list: readonly Move[], t: number, plan: FarmPlan, walks: (x: number, z: number) => boolean): Leaving {
  const came = list.filter((m) => m.from <= t).flatMap((m) => [...(m.way ?? []), m.at])
  const outside = (q: readonly [number, number]) => q[1] >= plan.gate.z
  /** nothing in the way on a straight line (the first step is off a seat) */
  const straight = (q: readonly [number, number]) => {
    const far = Math.hypot(q[0] - was.x, q[1] - was.z)
    for (let d = 0.8; d < far; d += 0.15) if (!walks(was.x + ((q[0] - was.x) * d) / far, was.z + ((q[1] - was.z) * d) / far)) return false
    return true
  }
  const path: [number, number][] = []
  if (!outside([was.x, was.z])) {
    const first = came.findIndex((q) => !outside(q) && straight(q))
    for (let k = first < 0 ? came.length - 1 : first; k >= 0; k--) {
      path.push([came[k][0], came[k][1]])
      if (outside(came[k])) break
    }
  }
  path.push([plan.gate.x - 0.3, plan.lane.z])
  const { act: _act, seat: _seat, scene: _scene, ...move } = was.here.move
  return { x: was.x, z: was.z, yaw: was.here.yaw, path, age: 0, here: { ...was.here, move } }
}
/** A step of the way out: to the lane before the gate, then over to the buyer they become (`buyer`: where that one is
 *  now; gone from the line: on down the lane). Null once they are that buyer, or out of sight. */
function stepOut(l: Leaving, dt: number, buyer: { x: number; z: number } | undefined, plan: FarmPlan, seen: boolean): Out | null {
  l.age += dt
  if (!seen || l.age > OUT_MOST) return null
  const far = (q: readonly [number, number]) => Math.hypot(q[0] - l.x, q[1] - l.z)
  let to: readonly [number, number] | null = l.path[0] ?? null
  if (!to && buyer) {
    if (far([buyer.x, buyer.z]) < 0.6) return null
    // (waiting on the lane until that one is near)
    to = far([buyer.x, buyer.z]) < 9 ? [buyer.x, buyer.z] : null
  } else if (!to) {
    to = [plan.lane.x0 + 0.4, plan.lane.z]
    if (far(to) < 0.5) return null
  }
  const walks = !!to && far(to) > 0.02
  if (to && walks) {
    const step = Math.min(far(to), OUT_PACE * dt)
    l.yaw = Math.atan2(to[0] - l.x, to[1] - l.z)
    ;[l.x, l.z] = [l.x + Math.sin(l.yaw) * step, l.z + Math.cos(l.yaw) * step]
  }
  if (l.path[0] && far(l.path[0]) < 0.05) l.path.shift()
  return { x: l.x, z: l.z, here: { ...l.here, x: l.x, z: l.z, yaw: l.yaw, walks, speed: walks ? OUT_PACE : 0, hidden: false } }
}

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
      VISITS.who.map((id) => ({
        id,
        who: id,
        side: 0,
        look: { ...personLook(id)!, seated: true, basket: false },
        traits: ['neighbour'],
        character: NEIGHBOUR_CHARACTERS[id],
        ...(id === 'child' ? { kid: true as const } : {}),
      })),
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
    /** who is on their way out to the line */
    const leaving = new Map<string, Leaving>()
    let greetings = 0
    const number = (who: string) => -1 - NEIGHBOUR_IDS.indexOf(who as NeighbourId)
    const stop = () => {
      days?.end()
      days = null
      key = ''
      crowd.place(null, 0)
      leaving.clear()
      crowdHolds.clear()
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
      const [lists, at] = [got?.lists ?? null, t - (got?.origin ?? 0)]
      crowd.place(lists, at, ({ who }) => visitShows(who, inLine, gone.has(who)))
      const p = playerState.position
      // the line comes first: who is called to it leaves the garden, for this visit — where you could see them go,
      // on their own feet out through the gate to become the buyer (who is not drawn meanwhile); else at once
      for (const b of crowd.bodies) {
        const { who } = b.row
        let l = leaving.get(who)
        if (!l && inLine.includes(who) && !gone.has(who)) {
          const was = lists && bodyAt(b.row, lists, at)
          if (was && Math.hypot(was.x - p.x, was.z - p.z) < IN_SIGHT) leaving.set(who, (l = wayOut(was, lists[who], at, plan!, walks)))
          else gone.add(who)
        }
        if (!l) continue
        const buyer = farm.visitors.find((v) => v.who === who)
        b.out = stepOut(l, dt, buyer, plan!, Math.hypot(l.x - p.x, l.z - p.z) < IN_SIGHT)
        if (b.out && buyer) crowdHolds.add(who as NeighbourId)
        else crowdHolds.delete(who as NeighbourId)
        if (b.out) continue
        leaving.delete(who)
        gone.add(who)
      }
      crowd.bodies.forEach((b, k) => {
        const { who } = b.row
        if (!b.out) {
          // (at home again: the next visit is a new one)
          if (lists && !inLine.includes(who) && !bodyAt(b.row, lists, at)) gone.delete(who)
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
      /** who is walking out to the line as a buyer (that buyer is not drawn meanwhile) */
      leaving: () => [...leaving.keys()],
      held: () => [...crowdHolds],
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
