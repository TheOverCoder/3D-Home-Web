import { describe, expect, it } from 'vitest'
import { beamLook, trail, warmth } from './chase'

describe('the camels that follow', () => {
  it('come up from where they were found, walk behind you in a line, and stop when you do', () => {
    const way = trail()
    const from = { x: 6, z: 0 }
    let z = 0
    const all = () => [0, 1, 2].map((k) => way.follower(k, k, from, 1 / 30))
    for (let f = 0; f < 600; f++) {
      z -= 3 / 30
      way.walk(0, z)
      all()
    }
    const now = all()
    // behind you, one after another, a camel's length apart, and never past you
    now.forEach((c, k) => {
      expect(Math.abs(c.x)).toBeLessThan(0.5)
      expect(c.z - z).toBeGreaterThan(2.5 + k * 2)
      expect(c.z - z).toBeLessThan(6 + k * 3.4)
      expect(c.stride).toBeGreaterThan(0.3)
      // facing the way they go (north: half a turn from +z)
      expect(Math.abs(Math.cos(c.turn) + 1)).toBeLessThan(0.05)
    })
    for (let f = 0; f < 300; f++) all()
    for (const c of all()) expect(c.stride).toBeLessThan(0.05)
  })

  it('never jump, however the frames fall', () => {
    const way = trail()
    let last = { x: 0, z: 40 }
    for (let f = 0; f < 200; f++) {
      way.walk(Math.sin(f / 9) * 6, -f * 0.4)
      const c = way.follower(0, 0, { x: 0, z: 40 }, 0.1)
      expect(Math.hypot(c.x - last.x, c.z - last.z)).toBeLessThan(0.6)
      last = { x: c.x, z: c.z }
    }
  })
})

describe('the search', () => {
  it('says nothing in the first minute, then how warm you are, and marks the cross after three', () => {
    expect(warmth(5, 10)).toMatchObject({ level: 0, marked: false })
    expect([90, 69, 39, 17].map((d) => warmth(d, 61).level)).toEqual([0, 1, 2, 3])
    expect(warmth(200, 179).marked).toBe(false)
    expect(warmth(200, 180).marked).toBe(true)
  })
})

describe("the caravan's next lamp", () => {
  it('calls the wider the farther it is, rises as it begins, and thins away as you come up to it', () => {
    const at = [1, 10, 30, 80].map((d) => beamLook(d, 5, 0))
    for (let k = 1; k < at.length; k++) {
      expect(at[k].solid).toBeGreaterThanOrEqual(at[k - 1].solid)
      expect(at[k].wide).toBeGreaterThanOrEqual(at[k - 1].wide)
      expect(at[k].glow).toBeGreaterThanOrEqual(at[k - 1].glow)
    }
    expect(at[0].solid).toBeLessThan(0.2)
    expect(at[3].solid).toBeGreaterThan(0.7)
    expect([0, 0.6, 5].map((s) => beamLook(50, s, 0).rise > 0.5)).toEqual([false, true, true])
  })
})
