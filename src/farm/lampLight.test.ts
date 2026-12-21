import { describe, expect, it } from 'vitest'
import { DECOR, SHOP } from './decor'
import {
  DECOR_LIGHT,
  LAMP_COLOUR,
  LAMP_LIGHT,
  assignLights,
  emptySlots,
  fadeLights,
  flicker,
  lightTint,
  litLamps,
  nearestLamps,
  onWorldLamps,
  publishLit,
  setWorldLamps,
  worldLamps,
  worldLampsLit,
  worldLightsWanted,
  type LampSpot,
} from './lampLight'

// The farm's lamps that give real light (src/farm/lampLight.ts): which are lit for an eye, and the lights handed from
// one lamp to another as you walk. Pure.

const lamp = (id: number, x: number, z = 0, kind: LampSpot['kind'] = 'lamp'): LampSpot => ({ id, x, z, kind })
const NONE = new Set<number>()
const ids = (l: LampSpot[]) => l.map((s) => s.id)
/** Frames of a sixtieth of a second, `seconds` long. */
const run = (slots: ReturnType<typeof emptySlots>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) fadeLights(slots, 1 / 60)
}

describe('which lamps are lit', () => {
  const row = [lamp(1, 2), lamp(2, 6), lamp(3, 12), lamp(4, 30)]

  it('the nearest, as many as the graphics give; none where they give none', () => {
    expect(ids(nearestLamps(row, 0, 0, 2, NONE))).toEqual([1, 2])
    expect(ids(nearestLamps(row, 28, 0, 2, NONE))).toEqual([4, 3])
    expect(ids(nearestLamps(row, 0, 0, 8, NONE))).toEqual([1, 2, 3, 4])
    expect(nearestLamps(row, 0, 0, 0, NONE)).toEqual([])
  })

  it('a path lantern counts as twice as far as a yard lamp: the bigger light is lit first', () => {
    const spots = [lamp(1, 5, 0, 'lantern'), lamp(2, 8)]
    expect(ids(nearestLamps(spots, 0, 0, 1, NONE))).toEqual([2])
    expect(ids(nearestLamps([lamp(1, 3, 0, 'lantern'), lamp(2, 8)], 0, 0, 1, NONE))).toEqual([1])
    expect(LAMP_LIGHT.lantern.intensity).toBeLessThan(LAMP_LIGHT.lamp.intensity)
  })

  it('a lamp already lit is kept over one only a step nearer: two as far as each other do not swap as you turn', () => {
    const two = [lamp(1, -5), lamp(2, 5)]
    // standing a little towards 2, with 1 lit: 1 stays; well towards 2: it goes over
    expect(ids(nearestLamps(two, 0.5, 0, 1, new Set([1])))).toEqual([1])
    expect(ids(nearestLamps(two, 0.5, 0, 1, NONE))).toEqual([2])
    expect(ids(nearestLamps(two, 2, 0, 1, new Set([1])))).toEqual([2])
  })
})

describe('the lights handed from lamp to lamp', () => {
  it('a light comes on in its lamp and fades in', () => {
    const slots = emptySlots(2)
    expect(assignLights(slots, [lamp(1, 0), lamp(2, 5)])).toBe(true)
    expect(slots.map((s) => s.spot?.id)).toEqual([1, 2])
    expect(slots.every((s) => s.k === 0)).toBe(true)
    run(slots, 1)
    for (const s of slots) expect(s.k).toBeGreaterThan(0.99)
    // the same lamps wanted again: nothing changes
    expect(assignLights(slots, [lamp(2, 5), lamp(1, 0)])).toBe(false)
  })

  it('a light leaves a lamp only once it has faded out there, then comes on in the next', () => {
    const slots = emptySlots(1)
    assignLights(slots, [lamp(1, 0)])
    run(slots, 1)
    expect(assignLights(slots, [lamp(2, 9)])).toBe(true)
    // still in lamp 1, on its way out: lamp 2 waits for it
    expect(slots[0]).toMatchObject({ on: false })
    expect(slots[0].spot?.id).toBe(1)
    run(slots, 1)
    expect(slots[0].spot).toBe(null)
    expect(assignLights(slots, [lamp(2, 9)])).toBe(true)
    expect(slots[0]).toMatchObject({ on: true, k: 0 })
    expect(slots[0].spot?.id).toBe(2)
  })

  it('wanted again while fading out, it comes back in where it is', () => {
    const slots = emptySlots(1)
    assignLights(slots, [lamp(1, 0)])
    run(slots, 1)
    assignLights(slots, [lamp(2, 9)])
    run(slots, 0.05)
    const k = slots[0].k
    expect(k).toBeGreaterThan(0.1)
    expect(assignLights(slots, [lamp(1, 0)])).toBe(true)
    expect(slots[0]).toMatchObject({ on: true, k })
    expect(slots[0].spot?.id).toBe(1)
  })

  it('a lamp dragged a little keeps its light and is followed', () => {
    const slots = emptySlots(1)
    assignLights(slots, [lamp(1, 0)])
    run(slots, 1)
    expect(assignLights(slots, [lamp(1, 1.5)])).toBe(false)
    expect(slots[0].spot).toMatchObject({ x: 1.5 })
    expect(slots[0].k).toBeGreaterThan(0.99)
  })

  it('never more lights than there are, however many lamps are wanted', () => {
    const slots = emptySlots(2)
    assignLights(slots, [lamp(1, 0), lamp(2, 1), lamp(3, 2)])
    expect(slots.filter((s) => s.on).map((s) => s.spot?.id)).toEqual([1, 2])
  })
})

describe('what gives light', () => {
  it("every piece of the shop's lights gives real light, and only kinds of the shop are named", () => {
    const lights = Object.values(DECOR).filter((d) => d.set === 'lights')
    expect(lights.length).toBeGreaterThanOrEqual(2)
    for (const d of lights) expect(DECOR_LIGHT[d.id], d.id).toBeDefined()
    for (const kind of Object.keys(DECOR_LIGHT)) expect(Object.keys(SHOP), kind).toContain(kind)
  })

  it('each light reaches somewhere, and a painted pool is never wider than its light', () => {
    for (const [kind, d] of Object.entries(LAMP_LIGHT)) {
      expect(d.intensity, kind).toBeGreaterThan(0)
      expect(d.distance, kind).toBeGreaterThan(2)
      expect(d.pool ?? 0, kind).toBeLessThan(d.distance)
      expect(d.flicker ?? 0, kind).toBeLessThan(0.5)
    }
  })

  it('a flame wavers round its brightness by no more than its share, each on its own beat; a glass is steady', () => {
    let low = 1
    let high = 1
    for (let t = 0; t < 20; t += 0.013) {
      const f = flicker(t, 7, 0.3)
      low = Math.min(low, f)
      high = Math.max(high, f)
    }
    expect(low).toBeGreaterThanOrEqual(0.7)
    expect(high).toBeLessThanOrEqual(1.3)
    expect(high - low).toBeGreaterThan(0.3)
    expect(flicker(3.1, 7, 0.3)).not.toBeCloseTo(flicker(3.1, 8, 0.3), 3)
    expect(flicker(3.1, 7, 0)).toBe(1)
  })

  it('a painted paper lantern gives light of its paint, bright whatever the paint: navy is blue light, not dim', () => {
    const rgb = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
    const [r, , b] = rgb(lightTint(0x3b5f8a))
    expect(b).toBeGreaterThan(r)
    expect(b).toBeGreaterThan(200)
    const [r2, , b2] = rgb(lightTint(0xa5523a))
    expect(r2).toBeGreaterThan(b2)
    expect(r2).toBeGreaterThan(230)
    // white paper: the lamps' warm glass, lightened
    expect(rgb(lightTint(0xffffff))[0]).toBe(255)
    expect(rgb(lightTint(0xffffff))[2]).toBeGreaterThan(rgb(LAMP_COLOUR)[2])
  })
})

describe('the pool painted on the ground gives way to the real light', () => {
  it("how far each lamp's light has come in is told as it moves, and nothing is told while nothing moves", () => {
    const slots = emptySlots(2)
    publishLit(slots)
    const rev = litLamps.rev
    assignLights(slots, [lamp(1, 0), lamp(2, 3)])
    expect(publishLit(slots)).toBe(false)
    fadeLights(slots, 1 / 60)
    expect(publishLit(slots)).toBe(true)
    expect(litLamps.rev).toBe(rev + 1)
    expect(litLamps.k.get(1)).toBeGreaterThan(0)
    expect(litLamps.k.get(1)).toBeLessThan(0.2)
    expect(publishLit(slots)).toBe(false)
    // all the way in: exactly 1 (the pool is gone), and then still
    run(slots, 2)
    publishLit(slots)
    expect(litLamps.k.get(1)).toBe(1)
    expect(litLamps.k.get(2)).toBe(1)
    run(slots, 1)
    expect(publishLit(slots)).toBe(false)
    // its light taken away: back to none, and the lamp leaves the list
    assignLights(slots, [lamp(2, 3)])
    run(slots, 2)
    publishLit(slots)
    expect(litLamps.k.has(1)).toBe(false)
    expect(litLamps.k.get(2)).toBe(1)
  })
})

describe("the world's own lamps (the street's, the park's)", () => {
  it('give real light only while you are out among them, stay in the scene while they fade, and tell whoever listens once a change', () => {
    const street = [lamp(-101, -28), lamp(-102, -34)]
    let told = 0
    const stop = onWorldLamps(() => told++)
    expect(worldLampsLit()).toBe(false)
    expect(worldLightsWanted()).toBe(false)
    // inside the farm: they are known, and no light is asked for (a farm with no lamp keeps the day's programs)
    setWorldLamps(street, false)
    expect(worldLamps.spots).toBe(street)
    expect(worldLampsLit()).toBe(false)
    expect(worldLightsWanted()).toBe(false)
    expect(told).toBe(1)
    setWorldLamps(street, true)
    expect(worldLampsLit()).toBe(true)
    expect(worldLightsWanted()).toBe(true)
    expect(told).toBe(2)
    // the same again is no change
    setWorldLamps(street, true)
    expect(told).toBe(2)
    // among them, they are chosen from like the farm's own: the nearest first
    expect(ids(nearestLamps([lamp(1, 0), ...worldLamps.spots], -30, 0, 2, NONE))).toEqual([-101, -102])
    // left: no longer chosen (their lights fade), the lights still in the scene a moment, then gone
    setWorldLamps(street, false, true)
    expect(worldLampsLit()).toBe(false)
    expect(worldLightsWanted()).toBe(true)
    setWorldLamps(street, false, false)
    expect(worldLightsWanted()).toBe(false)
    expect(told).toBe(4)
    stop()
    setWorldLamps([], false)
    expect(told).toBe(4)
  })
})
