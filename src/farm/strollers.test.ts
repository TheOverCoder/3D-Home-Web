import { describe, expect, it } from 'vitest'
import { BROOK_AREA, PARK_AREA, STREET_AREA } from '../data/lot'
import { benchGap, STREET, STROLL_BENCHES, STROLL_POSTS, wet } from '../data/stroll'
import { TRACTOR } from './data'
import { roundSeconds, seatOf, STROLLERS, strollerAt, strollOn, type Stroller } from './strollers'

// The people out walking (src/farm/strollers.ts): each round is walked here a quarter of a second at a time, and at
// every step of it the stroller is where a person may be: on dry ground, out of every post and bench but the one they
// sit on, on the roadway only at the zebra crossing, and never near the farm's gate, the buyers' line or the market.

/** Every place a stroller is over one whole round, a quarter of a second apart. */
function round(s: Stroller) {
  const w = strollerAt(s, 0)
  const seconds = roundSeconds(s)
  const out: { x: number; z: number; pose: string; walking: boolean; t: number }[] = []
  for (let t = 0; t < seconds - 0.25; t += 0.25) {
    out.push({ x: w.x, z: w.z, pose: w.pose, walking: w.walking, t })
    strollOn(s, w, 0.25)
  }
  return out
}

describe('the strollers', () => {
  it('each has a name of their own and dice of their own', () => {
    expect(new Set(STROLLERS.map((s) => s.id)).size).toBe(STROLLERS.length)
    expect(new Set(STROLLERS.map((s) => s.seed)).size).toBe(STROLLERS.length)
  })

  it.each(STROLLERS.map((s) => [s.id, s] as const))('%s: the round ends where it begins, and takes a while', (_id, s) => {
    const last = [...s.steps].reverse().find((step) => 'to' in step)
    expect(last && 'to' in last && Math.hypot(last.to.x - s.start.x, last.to.z - s.start.z)).toBeLessThan(1e-6)
    expect(roundSeconds(s)).toBeGreaterThan(40)
    expect(roundSeconds(s)).toBeLessThan(600)
    // (they are somewhere on it when the map opens)
    expect(s.from).toBeLessThan(roundSeconds(s))
  })

  it.each(STROLLERS.map((s) => [s.id, s] as const))('%s: on dry ground all the way, clear of every post and bench', (_id, s) => {
    const seats = STROLL_BENCHES.map((b) => seatOf(b.id))
    for (const p of round(s)) {
      const where = `${s.id} at ${p.t} s (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`
      expect(wet(p.x, p.z, 0.2), `${where}: in the water or the rock`).toBe(false)
      for (const post of STROLL_POSTS) expect(Math.hypot(p.x - post.x, p.z - post.z) - post.r, `${where}: at a post`).toBeGreaterThan(0.25)
      STROLL_BENCHES.forEach((b, k) => {
        // (the bench they sit on: they step up to its seat from the front)
        if (Math.hypot(p.x - seats[k].x, p.z - seats[k].z) < 0.62) return
        expect(benchGap(b, p.x, p.z), `${where}: at the ${b.id} bench`).toBeGreaterThan(0.2)
      })
    }
  })

  it.each(STROLLERS.map((s) => [s.id, s] as const))('%s: on the roadway only at the crossing', (_id, s) => {
    const c = STREET.crossing
    for (const p of round(s)) {
      if (p.x <= STREET.road.x0 + 0.05 || p.x >= STREET.road.x1 - 0.05) continue
      expect(p.z, `${s.id} at ${p.t} s is on the roadway at z ${p.z.toFixed(2)}`).toBeGreaterThanOrEqual(c.z0)
      expect(p.z).toBeLessThanOrEqual(c.z1)
    }
  })

  it('none comes near the gate, the line, the market or the tractor’s track', () => {
    for (const s of STROLLERS)
      for (const p of round(s)) {
        // west of the car park's bays' far end, on the lane's north half or the street and the park
        expect(p.x, `${s.id} at ${p.t} s`).toBeLessThan(PARK_AREA.x0 + 11)
        expect(p.x).toBeGreaterThan(BROOK_AREA.x0 + 0.5)
        expect(p.z, `${s.id} at ${p.t} s: by the tractor's track`).toBeGreaterThan(TRACTOR.z + 2)
        // off the street they are inside the walkable rows (the street itself goes on past them, into the haze)
        if (p.x < STREET_AREA.x0) expect(p.z).toBeLessThan(BROOK_AREA.z1 - 0.3)
      }
  })

  it('those who sit do it on a bench, facing the way it faces', () => {
    const sitters = STROLLERS.filter((s) => s.steps.some((step) => 'wait' in step && step.pose === 'sit'))
    expect(sitters.map((s) => s.id).sort()).toEqual(['sitter', 'visitor', 'walker'])
    for (const s of sitters) {
      // (the look that sits well: no basket on the arm)
      expect(s.over.seated).toBe(true)
      const sat = round(s).filter((p) => p.pose === 'sit' && !p.walking)
      expect(sat.length).toBeGreaterThan(40)
      for (const p of sat) expect(Math.min(...STROLL_BENCHES.map((b) => Math.hypot(p.x - seatOf(b.id).x, p.z - seatOf(b.id).z)))).toBeLessThan(1e-6)
    }
  })

  it('a round done begins again', () => {
    for (const s of STROLLERS) {
      const w = strollerAt(s, 0)
      strollOn(s, w, roundSeconds(s) + 1)
      expect(w.at).toBe(0)
      expect(Math.hypot(w.x - s.start.x, w.z - s.start.z)).toBeLessThan(1e-6)
      strollOn(s, w, 3)
      expect(w.at).toBeGreaterThanOrEqual(0)
    }
  })

  it('the same seconds in one step or in many end in the same place', () => {
    for (const s of STROLLERS) {
      const a = strollerAt(s, 37.5)
      const b = strollerAt(s, 0)
      for (let k = 0; k < 150; k++) strollOn(s, b, 0.25)
      expect(Math.hypot(a.x - b.x, a.z - b.z), s.id).toBeLessThan(1e-6)
    }
  })

  it('the couple walk side by side, two thirds of a metre apart', () => {
    const [a, b] = [round(STROLLERS[0]), round(STROLLERS[1])]
    // (round a bend the inner one is ahead a moment: never more than a step and a half between them)
    for (let k = 0; k < Math.min(a.length, b.length); k += 8) expect(Math.hypot(a[k].x - b[k].x, a[k].z - b[k].z), `at ${a[k].t} s`).toBeLessThan(2.2)
    // (and the two rounds take the same seconds: they never drift apart)
    expect(roundSeconds(STROLLERS[0])).toBeCloseTo(roundSeconds(STROLLERS[1]), 6)
  })
})
