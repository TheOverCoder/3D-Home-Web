import { useEffect } from 'react'
import { MathUtils, type Group } from 'three'
import { steadyLook } from '../data/people'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { onHere } from '../lib/quiet'
import type { Parts } from '../lib/sculpt'
import { seen, type Gaze } from '../life/notice'
import type { Here } from '../life/read'
import { PersonRig, SITTING, type PersonLook } from '../models/person'
import { DAY } from './data'
import { LiveDays } from './life/live'
import { STROLL_PEOPLE } from './life/rows'
import { BENCH_SEAT, REACH, walks } from './life/world'
import { farm, weatherNow } from './state'
import { showsNow, SHOWS } from './strollReach'
import { seenAs, STROLLERS, strollNotice, strollerAt, type Out, type Stroller } from './strollers'
import { crowdGuests } from './Visitors'
import { wets } from './weather'

// The people out on the street and in the brook's park (their bodies: src/farm/strollers.ts; their days:
// src/farm/life), drawn: each on a rig of their own, posed by what their day has them at — walking, running, sitting
// on a bench with a book or a sandwich, feeding the birds, talking with their hands — and copied into the buyers'
// crowd (crowdGuests in src/farm/Visitors.tsx), so none costs a draw of their own, and nothing is put in their hands.
// They live by the farm's own hour and rain. Where the game is tested (a ?debug page unless `&stroll=on`) the hour
// they live by stands still at one moment of a morning, so every picture and count is the same each time;
// `__home.strollers` lets it run (`walk`), puts it on by hand (`run`) and says where each is (`now`).

/** What a rig keeps between two frames. */
export interface Posed {
  /** the hips' height standing still */
  hips: number
  /** the stride's phase, from the ground covered */
  phase: number
  x: number
  z: number
  /** how far to their left of their way they are now, making way (m) */
  aside: number
}
export const posed = (rig: PersonRig): Posed => ({ hips: rig.hips.position.y, phase: 0, x: NaN, z: NaN, aside: 0 })

const damp = (o: Group, axis: 'x' | 'y' | 'z', to: number, dt: number, k = 10) => {
  o.rotation[axis] = MathUtils.damp(o.rotation[axis], to, k, dt)
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** The arms and the head in what is played standing or sitting: the upper arms forward (−) and out, the elbows bent
 *  (−), the head down (+) — [left, right] — at `t`, so that the hands move. None: the arms hang, or lie in the lap. */
type Hands = { arm: [number, number]; out: [number, number]; elbow: [number, number]; head?: number; turn?: number }
const ACTS: Readonly<Record<string, (t: number) => Hands>> = {
  // a book held in both hands, the head down to it; a page is turned now and then
  read: (t) => ({ arm: [-0.62, -0.62 - Math.max(0, Math.sin(t * 0.5) - 0.9) * 2], out: [-0.12, 0.12], elbow: [-1.35, -1.35], head: 0.42, turn: 0 }),
  // a hand comes up to the mouth and goes down again
  eat: (t) => ({ arm: [-0.5, -0.55 - Math.max(0, Math.sin(t * 1.3)) * 0.35], out: [0.08, 0.1], elbow: [-1.0, -1.25 - Math.max(0, Math.sin(t * 1.3)) * 1.0], head: 0.1 }),
  // a long drink with the head back, then a rest
  drink: (t) => ({
    arm: [-0.3, -0.75 - Math.max(0, Math.sin(t * 0.9)) * 0.45],
    out: [0.08, 0.05],
    elbow: [-0.6, -1.5 - Math.max(0, Math.sin(t * 0.9)) * 0.8],
    head: -Math.max(0, Math.sin(t * 0.9)) * 0.3,
  }),
  // a hand before the face, the thumb at work, the head down
  phone: (t) => ({ arm: [-0.15, -0.55], out: [0.06, 0.16], elbow: [-0.3, -1.75 + Math.sin(t * 5) * 0.03], head: 0.36, turn: 0 }),
  // crumbs thrown out to the birds, a handful at a time
  feed: (t) => ({ arm: [-0.1, -0.5 - Math.max(0, Math.sin(t * 1.7)) * 0.7], out: [0.06, -0.1], elbow: [-0.2, -0.9 + Math.max(0, Math.sin(t * 1.7)) * 0.6], head: 0.16 }),
  // both hands speak, one more than the other; the head nods along
  talk: (t) => ({
    arm: [-0.3 + Math.sin(t * 1.9) * 0.08, -0.45 + Math.sin(t * 2.6 + 1) * 0.16],
    out: [0.1, -0.14],
    elbow: [-0.9 + Math.sin(t * 2.3) * 0.12, -1.2 + Math.sin(t * 3.1) * 0.3],
    head: Math.sin(t * 1.4) * 0.06,
    turn: 0,
  }),
  // a hand high, waving
  wave: (t) => ({ arm: [0, -2.7], out: [0.06, -0.25 + Math.sin(t * 9) * 0.22], elbow: [-0.12, -0.5], turn: 0 }),
  // the arms up over the head and down to the sides, in turn
  'warm-up': (t) => ({ arm: [-1.5 - Math.sin(t * 2.2) * 1.3, -1.5 + Math.sin(t * 2.2) * 1.3], out: [0.3, -0.3], elbow: [-0.15, -0.15], turn: 0 }),
  // an arm drawn across the chest, then the other
  stretch: (t) => ({ arm: [-1.3, -1.3], out: [Math.sin(t * 0.8) > 0 ? -0.9 : 0.25, Math.sin(t * 0.8) > 0 ? -0.25 : 0.9], elbow: [-0.3, -0.3], turn: 0 }),
  // the hands on the hips, getting the breath back
  breath: (t) => ({ arm: [0.25, 0.25], out: [0.55, -0.55], elbow: [-1.5, -1.5], head: 0.2 + Math.sin(t * 2.6) * 0.04, turn: 0 }),
  // the arms folded, waiting for the rain to pass
  shelter: () => ({ arm: [-0.35, -0.35], out: [-0.25, 0.25], elbow: [-1.7, -1.6], head: -0.12 }),
}
/** The hands in the lap, sitting; hanging, standing. */
const LAP: Hands = { arm: [-0.32, -0.32], out: [0.1, 0.1], elbow: [-1.0, -1.0], head: 0.06 }
const HANG: Hands = { arm: [0, 0], out: [0.06, 0.06], elbow: [-0.12, -0.15] }

/** The fastest walk: quicker than this they run (their elbows bent, a longer stride). */
const RUNS = 1.9
/** How far round the head turns to somebody (radians), and how quickly they step aside and back (1/s). */
const HEAD_ROUND = 1.15
const ASIDE = 5

/** One person posed by where the brain has them (`out`: their middle and src/life/read.ts's `Here`): the legs and arms
 *  swing with the ground covered (wider, with bent elbows, for a run); sitting they are on the seat; there, what is
 *  played moves their hands and head. `gaze`: what they do about somebody (src/life/notice.ts) who is at `at` — the
 *  head turns to them, with a nod or a hand raised, and they step `side` to their left of their way. `t`: seconds that
 *  run on (the hands' time), `seed`: their own beat in it. For any light body that lives by the brain. */
export function poseByLife(rig: PersonRig, b: Posed, out: Pick<Out, 'x' | 'z' | 'here'>, t: number, dt: number, seed = 0, gaze?: Readonly<Gaze> | null, at?: { x: number; z: number } | null) {
  const { here } = out
  const m = here.move
  const yaw = here.yaw
  const looks = !!gaze && !!at && t < gaze.until
  b.aside = MathUtils.damp(b.aside, gaze?.side ?? 0, ASIDE, dt)
  const [x, z] = [out.x + Math.cos(yaw) * b.aside, out.z - Math.sin(yaw) * b.aside]
  rig.root.position.set(x, 0, z)
  rig.root.rotation.y = yaw
  const moved = Number.isNaN(b.x) ? 0 : Math.hypot(out.x - b.x, out.z - b.z)
  b.x = out.x
  b.z = out.z
  const walking = here.walks
  const runs = walking && here.speed > RUNS
  // (a jump of the hour is no stride)
  if (moved < 2) b.phase += moved * (runs ? 3.4 : 5.2)
  const f = b.phase
  const amp = walking ? (runs ? 0.95 : Math.min(0.55, 0.2 + here.speed * 0.35)) : 0
  const sit = !walking && m.seat !== undefined
  const S = SITTING
  const u = t + seed
  const h = walking ? null : (ACTS[m.act ?? '']?.(u) ?? (sit ? LAP : HANG))
  const waves = looks && gaze.does === 'wave'
  const since = looks ? t - gaze.from : 0
  damp(rig.thighL, 'x', sit ? S.thigh : -Math.sin(f) * amp, dt, 12)
  damp(rig.thighR, 'x', sit ? S.thigh : Math.sin(f) * amp, dt, 12)
  damp(rig.thighL, 'z', sit ? S.thighOut : 0, dt, 12)
  damp(rig.thighR, 'z', sit ? -S.thighOut : 0, dt, 12)
  damp(rig.kneeL, 'x', sit ? S.knee : Math.max(0, Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(rig.kneeR, 'x', sit ? S.knee : Math.max(0, -Math.cos(f)) * amp * (runs ? 1.5 : 1.1) + 0.03, dt, 12)
  damp(rig.armL, 'x', h ? h.arm[0] : Math.sin(f) * amp * (runs ? 0.9 : 0.7), dt)
  damp(rig.armR, 'x', waves ? -2.7 : h ? h.arm[1] : -Math.sin(f) * amp * (runs ? 0.9 : 0.7), dt)
  damp(rig.armL, 'z', h ? h.out[0] : 0.06, dt)
  damp(rig.armR, 'z', waves ? -0.25 + Math.sin(since * 9) * 0.22 : h ? -h.out[1] : -0.06, dt)
  damp(rig.elbowL, 'x', h ? h.elbow[0] : runs ? -1.45 : -0.12, dt)
  damp(rig.elbowR, 'x', waves ? -0.5 : h ? h.elbow[1] : runs ? -1.45 : -0.15, dt)
  // the head: to whoever they look at; else as what is played has it, looking about slowly where nothing holds it
  const round = looks ? MathUtils.clamp(wrap(Math.atan2(at.x - x, at.z - z) - yaw), -HEAD_ROUND, HEAD_ROUND) : 0
  const about = walking ? 0 : (h?.turn ?? Math.sin(u * 0.33) * (m.act === 'look' ? 0.6 : 0.35))
  const nod = looks && gaze.does === 'nod' && since < 1.1 ? Math.sin(since * 5.7) * 0.2 : 0
  damp(rig.head, 'y', looks ? round : about, dt, looks ? 7 : 3)
  damp(rig.head, 'x', looks ? Math.max(0, nod) : (h?.head ?? 0), dt, looks ? 9 : 4)
  const bob = walking ? Math.abs(Math.cos(f)) * (runs ? 0.05 : 0.025) : 0
  const breathe = walking ? 0 : Math.sin(u * 1.6) * 0.004
  // sitting down and getting up: the hips go down onto the seat and up again, not at once
  const hipsY = sit ? (m.seat ?? BENCH_SEAT) + S.hips + breathe : b.hips + bob + breathe
  rig.hips.position.y = sit || rig.hips.position.y < b.hips - 0.03 ? MathUtils.damp(rig.hips.position.y, hipsY, 8, dt) : hipsY
  rig.hips.position.z = MathUtils.damp(rig.hips.position.z, sit ? S.forward : 0, 8, dt)
}

interface Body {
  row: Stroller
  rig: PersonRig
  look: PersonLook
  kept: Posed
  out: Out | null
}

/** The farm's seconds from a midnight (the brain's hours are the farm's own). */
const farmSeconds = () => farm.day.t + (DAY.start * DAY.length) / 24
/** Where the game is tested: this moment of the first morning (half past ten). */
const HELD = (10.5 * DAY.length) / 24

/** The hour they live by: the farm's in play; where the game is tested it stands at `HELD` until a spec moves it. */
const clock = { follows: onHere('stroll'), runs: onHere('stroll'), t: HELD }
const state = { bodies: [] as Body[], drawn: { all: 0, bare: 0, seated: 0 } }

/** Where each stroller who is out is now (for the soft shadows under them, and the specs). */
export const strollersNow = (): readonly { id: string; x: number; z: number; heading: number; pose: string; act: string; walking: boolean }[] =>
  state.bodies.flatMap((b) => {
    if (!b.out) return []
    const { here } = b.out
    return [
      {
        id: b.row.id,
        x: b.out.x,
        z: b.out.z,
        heading: here.yaw,
        pose: !here.walks && here.move.seat !== undefined ? 'sit' : 'stand',
        act: here.walks ? 'walk' : (here.move.act ?? 'stand'),
        walking: here.walks,
      },
    ]
  })

/** Where a step to the side of someone still lands on the paving, now and a metre on. */
const room = (o: { x: number; z: number; here: Here }, side: number) => {
  const [c, s] = [Math.cos(o.here.yaw), Math.sin(o.here.yaw)]
  const [x, z] = [o.x + c * side, o.z - s * side]
  return walks(x, z) && walks(x + s, z + c)
}

/** Draws the strollers with the buyers' crowd, every frame, while mounted. */
export function useStrollers() {
  useEffect(() => {
    const bodies: Body[] = STROLLERS.map((row) => {
      const look = steadyLook(row.seed, row.over)
      const rig = new PersonRig(look)
      return { row, rig, look, kept: posed(rig), out: null }
    })
    state.bodies = bodies
    // (in play their days are written off the page's thread; where tested, here and at once)
    const days = new LiveDays(0, !clock.follows)
    const notice = strollNotice(
      (who) => STROLL_PEOPLE.find((p) => p.id === who)?.traits ?? [],
      (k, side) => !!bodies[k].out && room(bodies[k].out!, side),
    )
    const sees = bodies.map(seen)
    const me: [number, number] = [0, 0]
    let last = performance.now()
    /** Everyone where the hour has them (none while their day is not written yet). */
    const place = () => {
      const got = days.days(clock.t)
      for (const b of bodies) b.out = got ? strollerAt(b.row, got.lists, clock.t - got.origin) : null
    }
    const guest = (parts: Parts) => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (clock.runs) clock.t = clock.follows ? farmSeconds() : clock.t + dt
      // (where tested their day is written on the page: only once the eye is where any of them could show)
      const { position: p } = playerState
      const near = showsNow(MathUtils.clamp(p.x, REACH.x0, REACH.x1), MathUtils.clamp(p.z, REACH.z0, REACH.z1), SHOWS.people)
      const drawn = { all: 0, bare: 0, seated: 0 }
      if (clock.follows || near || days.ahead(clock.t) >= 0) {
        days.tell(clock.t, clock.follows && wets(weatherNow()), now / 1000)
        place()
      }
      // who notices the player (quiet while the hour stands still: nothing begins)
      ;[me[0], me[1]] = [p.x, p.z]
      bodies.forEach((b, k) => seenAs(sees[k], b.out, b.out?.here.yaw ?? 0))
      notice.step(clock.t, me, sees)
      bodies.forEach((b, k) => {
        // (living on whether seen or not; posed and drawn only while the haze still shows them)
        if (!b.out || !showsNow(b.out.x, b.out.z, SHOWS.people)) return
        poseByLife(b.rig, b.kept, b.out, clock.t, dt, k * 1.9, notice.of(k), p)
        b.rig.write(parts)
        drawn.all++
        if (b.look.basket === false) drawn.bare++
        if (b.look.seated) drawn.seated++
      })
      state.drawn = drawn
    }
    crowdGuests.add(guest)
    /** Their day written to the hour and everyone put there, at once (the specs ask between two frames). */
    const settle = () => {
      days.tell(clock.t, false, performance.now() / 1000)
      place()
      for (const b of bodies) if (b.out) poseByLife(b.rig, b.kept, b.out, clock.t, 1, 0)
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
      gaze: () => bodies.flatMap((b, k) => (b.out && clock.t < notice.of(k).until ? [{ id: b.row.id, does: notice.of(k).does, side: notice.of(k).side }] : [])),
      /** how many of them were put into the crowd in the last frame (those the haze shows from where the eye is),
       *  and of those how many carry no basket and how many have the seated legs */
      drawn: () => state.drawn,
    })
    return () => {
      crowdGuests.delete(guest)
      days.end()
      state.bodies = []
    }
  }, [])
}
