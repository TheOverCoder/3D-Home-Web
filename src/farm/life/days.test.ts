import { beforeAll, describe, expect, it } from 'vitest'
import { PARK_AREA } from '../../data/lot'
import { benchGap, STREET, STROLL_BENCHES, STROLL_POSTS, wet } from '../../data/stroll'
import { ground } from '../../life/ground'
import { DAY, HOUR } from '../../life/rows'
import { faults } from '../../life/rules'
import { TRACTOR } from '../data'
import { STROLLERS, strollerAt } from '../strollers'
import type { Out } from './bodies'
import { LifeClock } from './clock'
import { FAR_NORTH, strollWorld, walks } from './world'

// The strollers' days (src/farm/life): three farm days are written as the game writes them, a few seconds at a call,
// and everyone is looked at every two seconds of them. They are where a person may be (on the paving, dry, clear of
// posts and benches, on the roadway only at the crossing, never near the farm), the brain's own rules find no fault,
// and the street is as full as the hour says: at least as many as walked there before by day, nearly nobody at night.

const DAYS = 3
/** In the picture: out, and nearer than the stretch where they come out of the haze. */
const near = (o: Out | null): o is Out => !!o && o.z > FAR_NORTH + 12
type Look = { t: number; hour: number; out: (Out | null)[] }

function live(clock: LifeClock, from: number, to: number, wet: (t: number) => boolean = () => false): Look[] {
  const looks: Look[] = []
  // (the first moment waits until the day is written to it, as a page does; from then on a piece at a call is enough)
  clock.settle(from)
  for (let t = from; t <= to; t += 2) {
    clock.step(t, wet(t))
    expect(clock.until, 'written past the present at every call').toBeGreaterThanOrEqual(t)
    looks.push({ t, hour: (t / HOUR) % 24, out: STROLLERS.map((s) => strollerAt(s, clock.lists, t - clock.origin)) })
  }
  return looks
}

describe('the strollers’ days', () => {
  const clock = new LifeClock(strollWorld)
  let looks: Look[] = []
  beforeAll(() => {
    looks = live(clock, 0, DAYS * DAY)
  }, 120_000)

  it('every place to stand is on the paving, where the ground search can reach it', () => {
    const w = strollWorld(0)
    const land = ground(w)
    for (const s of w.sites) {
      if (s.seat !== undefined) continue
      expect(walks(...s.foot) && land.free(s.foot) && land.clear(s.foot), s.id).toBe(true)
    }
  })

  it('the brain’s own rules find no fault in them, and they were begun once', () => {
    expect(faults(clock.place!, clock.state!).map((f) => `${f.rule} ${f.who}: ${f.what}`)).toEqual([])
    expect(clock.begun).toBe(1)
  })

  it('everyone is always where a person may be: on dry paving, clear of posts and benches, never near the farm', () => {
    const c = STREET.crossing
    const seats = strollWorld(0).sites.flatMap((s) => (s.seat === undefined ? [] : [s.foot]))
    for (const { t, out } of looks)
      out.forEach((o, k) => {
        if (!o) return
        const where = `${STROLLERS[k].id} at ${t} s (${o.x.toFixed(2)}, ${o.z.toFixed(2)})`
        expect(wet(o.x, o.z, 0.05), `${where}: in the water or the rock`).toBe(false)
        for (const post of STROLL_POSTS) expect(Math.hypot(o.x - post.x, o.z - post.z) - post.r, `${where}: at a post`).toBeGreaterThan(0.12)
        // (the bench they sit on, or step up to from the front)
        if (!seats.some((f) => Math.hypot(o.x - f[0], o.z - f[1]) < 0.75)) for (const b of STROLL_BENCHES) expect(benchGap(b, o.x, o.z), `${where}: at the ${b.id} bench`).toBeGreaterThan(0.1)
        // on the roadway only at the crossing
        if (o.x > STREET.road.x0 + 0.4 && o.x < STREET.road.x1 - 0.4) expect(o.z > c.z0 - 0.4 && o.z < c.z1 + 0.4, `${where}: on the roadway`).toBe(true)
        // west of the car park's bays' far end, clear of the tractor's track, the gate and the buyers' line
        expect(o.x, where).toBeLessThan(PARK_AREA.x0 + 11)
        // (the far sidewalk runs on north into the haze, the street between it and the farm)
        if (o.x > STREET.road.x1) expect(o.z, `${where}: by the tractor's track`).toBeGreaterThan(TRACTOR.z + 2)
      })
  })

  it('by day at least seven are in the picture, at night one or two, and in the small hours nobody', () => {
    const count = (l: Look) => l.out.filter(near).length
    const by = (from: number, to: number) => looks.filter((l) => l.t > DAY && l.hour >= from && l.hour < to).map(count)
    expect(Math.min(...by(7, 19))).toBeGreaterThanOrEqual(7)
    expect(Math.max(...by(22, 24))).toBeLessThanOrEqual(3)
    expect(Math.max(...by(22, 24))).toBeGreaterThanOrEqual(1)
    expect(Math.max(...by(0, 3))).toBeLessThanOrEqual(2)
    expect(Math.max(...by(3, 4.2))).toBe(0)
  })

  it('they do what their rows say: sit, read, eat, feed the birds, look at the water, talk in twos, run', () => {
    const acts = new Set<string>()
    let runs = false
    for (const { out } of looks)
      for (const o of out) {
        if (!o) continue
        if (o.here.walks) runs ||= o.here.speed > 2
        else if (o.here.move.act) acts.add(o.here.move.act)
      }
    for (const act of ['sit', 'read', 'eat', 'drink', 'phone', 'feed', 'look', 'talk', 'wave', 'warm-up']) expect([...acts], act).toContain(act)
    expect(runs).toBe(true)
  })

  it('the couple are side by side wherever they are', () => {
    const [a, b] = [STROLLERS.findIndex((s) => s.id === 'couple-a'), STROLLERS.findIndex((s) => s.id === 'couple-b')]
    for (const { out } of looks) {
      expect(!!out[a]).toBe(!!out[b])
      if (out[a] && out[b]) expect(Math.hypot(out[a].x - out[b].x, out[a].z - out[b].z)).toBeCloseTo(0.66, 5)
      if (out[a]) expect(Math.hypot(out[a].x - out[a].here.x, out[a].z - out[a].here.z), 'no further from their way than a step').toBeLessThan(0.75)
    }
  })
})

describe('the park’s old corner, once it is as good as new', () => {
  it('is walked to and sat in, with no fault in the days', () => {
    const w = strollWorld(0, true)
    const land = ground(w)
    const seats = w.sites.filter((s) => s.id.startsWith('bench:corner'))
    expect(seats).toHaveLength(3)
    const clock = new LifeClock((n) => strollWorld(n, true))
    live(clock, 6 * HOUR, 20 * HOUR)
    expect(faults(clock.place!, clock.state!).map((f) => `${f.rule} ${f.who}: ${f.what}`)).toEqual([])
    const sat = Object.values(clock.lists)
      .flat()
      .filter((m) => m.site?.startsWith('bench:corner'))
    expect(sat.length).toBeGreaterThan(6)
    // (nobody comes through the fence or the lantern: by the path's bend alone)
    expect(land.way([-39.4, 36.2], seats[0].foot)).not.toBeNull()
  }, 120_000)
})

describe('the strollers’ clock', () => {
  it('has an hour in the night when nobody is out: then they learn that the corner is mended', () => {
    const night = live(new LifeClock(strollWorld), 2 * HOUR, 5 * HOUR)
    expect(night.some((l) => l.out.every((o) => !o))).toBe(true)
  }, 120_000)
  it('rain: who is out goes home or under a tree, and fewer are out than on a dry day', () => {
    const [from, to] = [9 * HOUR, 12 * HOUR]
    const rains = (t: number) => t >= 9.5 * HOUR
    const clock = new LifeClock(strollWorld)
    const wetDay = live(clock, from, to, rains)
    const dryDay = live(new LifeClock(strollWorld), from, to)
    const last = (l: Look[]) => l[l.length - 1].out.filter(near)
    expect(last(wetDay).length).toBeLessThan(last(dryDay).length)
    // (an hour and a half into it nobody is at anything but waiting for it to pass)
    for (const o of last(wetDay)) if (!o.here.walks) expect(o.here.move.act).toBe('shelter')
    expect(wetDay.some((l) => l.out.some((o) => near(o) && !o.here.walks && o.here.move.act === 'shelter'))).toBe(true)
    expect(faults(clock.place!, clock.state!, { stirs: clock.told }).map((f) => `${f.rule} ${f.who}: ${f.what}`)).toEqual([])
  }, 120_000)

  it('a jump of the hour begins at that moment: nobody plays the days between', () => {
    const clock = new LifeClock(strollWorld)
    clock.settle(14 * HOUR)
    expect(clock.begun).toBe(1)
    const people = () => STROLLERS.map((s) => strollerAt(s, clock.lists, clock.until - 30 - clock.origin)).filter(near).length
    expect(people()).toBeGreaterThanOrEqual(7)
    // a night slept through, then a save from days later, then one from before
    for (const [now, begun] of [
      [DAY + 8 * HOUR, 2],
      [9 * DAY + 15 * HOUR, 3],
      [2 * DAY + 10 * HOUR, 4],
    ] as const) {
      clock.settle(now)
      expect(clock.begun).toBe(begun)
      expect(clock.origin).toBe(Math.floor(now / DAY) * DAY)
      expect(clock.until).toBeLessThan(now + 60)
      expect(people()).toBeGreaterThanOrEqual(7)
    }
    // (and the small hours belong to the night before: whoever is still out came out then)
    clock.settle(20 * DAY + 1 * HOUR)
    expect(clock.origin).toBe(19 * DAY)
  }, 120_000)
})
