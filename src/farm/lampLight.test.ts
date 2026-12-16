import { describe, expect, it } from 'vitest'
import { LAMP_LIGHT, assignLights, emptySlots, fadeLights, nearestLamps, type LampSpot } from './lampLight'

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
