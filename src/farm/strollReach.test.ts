import { describe, expect, it } from 'vitest'
import { hazeReach, showsNow, SHOWS } from './strollReach'

// the game's haze on the farm with the player's haze on, and with it off (src/scene/Lighting.tsx)
const HAZE = 0.04
const CLEAR = 0.0006

describe('what the haze hides in the street and the park', () => {
  it('reaches as far as the fog leaves that share of a thing', () => {
    for (const shows of Object.values(SHOWS)) {
      const d = hazeReach(HAZE, shows)
      // (the scene's fog: e^−(density·d)²)
      expect(Math.exp(-((HAZE * d) ** 2))).toBeCloseTo(shows, 9)
    }
  })

  it('hides the small things first and the tall ones last', () => {
    const reach = (k: keyof typeof SHOWS) => hazeReach(HAZE, SHOWS[k])
    expect(reach('small')).toBeLessThan(reach('bench'))
    expect(reach('bench')).toBeLessThan(reach('people'))
    expect(reach('people')).toBeLessThan(reach('lamp'))
    expect(reach('lamp')).toBeLessThan(reach('tall'))
    // nothing goes while it is near: the nearest to go is still most of the park's width away
    expect(reach('small')).toBeGreaterThan(30)
    expect(reach('tall')).toBeLessThan(55)
  })

  it('hides less in thinner air and nothing with no fog', () => {
    expect(hazeReach(CLEAR, SHOWS.small)).toBeGreaterThan(2000)
    expect(hazeReach(0, SHOWS.small)).toBe(Infinity)
    // rain's thicker air hides sooner
    expect(hazeReach(HAZE * 1.5, SHOWS.tall)).toBeLessThan(hazeReach(HAZE, SHOWS.tall))
  })

  it('shows a thing within its reach of the eye, counting the eye’s height and the thing’s size', () => {
    const eye = { x: 0, y: 1.6, z: 0, density: HAZE }
    const reach = hazeReach(HAZE, SHOWS.small)
    expect(showsNow(reach - 0.5, 0, SHOWS.small, 0, eye)).toBe(true)
    expect(showsNow(reach + 0.5, 0, SHOWS.small, 0, eye)).toBe(false)
    expect(showsNow(reach + 0.5, 0, SHOWS.small, 1, eye)).toBe(true)
    // from high over the farm (the edit mode's camera) the same ground is further
    expect(showsNow(reach - 0.5, 0, SHOWS.small, 0, { ...eye, y: 20 })).toBe(false)
    // clear air: everything, however far
    expect(showsNow(900, 900, SHOWS.small, 0, { ...eye, density: CLEAR })).toBe(true)
    expect(showsNow(9000, 0, SHOWS.small, 0, { ...eye, density: 0 })).toBe(true)
  })
})
