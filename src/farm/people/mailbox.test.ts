import { describe, expect, it } from 'vitest'
import { spaceAt } from '../../data/buildings'
import { PARKING } from '../../data/estate'
import { GARDEN, GATE, LANE } from '../../data/layout'
import { groundDistance } from '../../lib/interaction'
import { GATE_SPOT, queueSpot } from '../data'
import { MAILBOX, MAILBOX_REACH, MAILBOX_TOP } from './mailbox'

// Where the mailbox stands (./mailbox.ts; src/farm/Mailbox.tsx draws it and offers its letters within MAILBOX_REACH, in
// the garden's space and the lane's): on the lane side of the garden's fence, between the gate's west post and the
// parking lot, its door to the lane — read over the fence from the garden as from the lane, and in nobody's way.

/** Half the post's collider across the lane (Mailbox.tsx: 0.12 m each way in x). */
const POST = 0.12
/** How near the fence a player stands (the player's capsule). */
const BODY = 0.35

describe('the mailbox', () => {
  it('stands between the gate and the parking lot, clear of both', () => {
    expect(MAILBOX.x - POST).toBeGreaterThan(PARKING.x1)
    expect(MAILBOX.x + POST).toBeLessThan(GATE.x - GATE.width / 2)
    // and clear of the buyers' line, which runs east from the gate
    expect(MAILBOX.x).toBeLessThan(Math.min(GATE_SPOT.x, queueSpot(0).x))
  })

  it("on the lane side of the garden's fence, its door to the lane", () => {
    expect(MAILBOX.z).toBeGreaterThan(GARDEN.maxZ)
    expect(MAILBOX.z).toBeLessThan(LANE.z)
    expect(spaceAt(MAILBOX.x, MAILBOX.z)).toBe('lane')
    // heading 0 faces +z, where the lane is
    expect(MAILBOX.heading).toBe(0)
    expect(MAILBOX_TOP).toBeGreaterThan(0.8)
  })

  it('is read from the garden over the fence and from the lane, but not from deep in the garden', () => {
    const fromGarden = { x: MAILBOX.x, z: GARDEN.maxZ - BODY }
    expect(spaceAt(fromGarden.x, fromGarden.z)).toBe('out')
    expect(groundDistance(fromGarden.x, fromGarden.z, MAILBOX)).toBeLessThanOrEqual(MAILBOX_REACH)
    expect(spaceAt(MAILBOX.x, LANE.z)).toBe('lane')
    expect(groundDistance(MAILBOX.x, LANE.z, MAILBOX)).toBeLessThanOrEqual(MAILBOX_REACH)
    // two metres into the garden it is out of reach: the letters are offered only near it
    expect(groundDistance(MAILBOX.x, GARDEN.maxZ - 2, MAILBOX)).toBeGreaterThan(MAILBOX_REACH)
  })
})
