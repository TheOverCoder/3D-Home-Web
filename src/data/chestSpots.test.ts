import { describe, expect, it } from 'vitest'
import { CABIN, CONTRACTOR_STAND, MARKET_PATH } from './market'
import { DEALER_FORECOURT, DEALER_PATH, DISPLAY_BAYS } from './dealer'
import { ESTATE_PATH, PARKING, PARKING_SIGN } from './estate'
import { WALK_INS, bounds, type Rect as LotRect } from './buildings'
import { LOT_ROWS, onLot } from './lot'
import { CHEST_CLEAR, CHEST_FOOT, CHEST_SPOTS, STAND_ROOM, chestFoot, chestGround, chestSpot, chestStand } from './chestSpots'
import { HIDING_SPOTS, strollGap } from './stroll'
import { GATE_SPOT, LANE_ENDS, QUEUE, WALK_Z, queueSpot } from '../farm/data'
import { HOME_LAND, defaultLayout, groundFree } from '../farm/layout'
import { PARK_BAYS } from '../farm/park'
import { MAILBOX } from '../farm/people/mailbox'
import { contractorComes, contractorLeaves } from '../farm/script'
import { walks } from '../farm/life/world'
import { PARK_LAMPS, PARK_PLANTERS, PARK_SHELTER, PARK_SIGN } from '../models/park'

// Where a treasure chest may hide (src/data/chestSpots.ts): every row stands on ground a player can walk to, with room
// round it, in nobody's way. The rows are read against the same data the game builds its ground from, so a building, a
// bay or a way moved onto a spot fails here in seconds (`49-chests` asks the physics world the same of what is drawn).

/** A chest's box at a lot spot and a hand's width round it, in the lot's own kind of rectangle (the forecourt is a
 *  strip a chest's depth wide: there it stands against the wall). */
const MARGIN = 0.08
const ground = (s: { x: number; z: number; heading: number }): LotRect => {
  const f = chestFoot(s, MARGIN)
  return { x0: f.minX, x1: f.maxX, z0: f.minZ, z1: f.maxZ }
}
const EPS = 1e-6
const overlaps = (a: LotRect, b: LotRect, gap = 0) => a.x0 < b.x1 + gap - EPS && a.x1 > b.x0 - gap + EPS && a.z0 < b.z1 + gap - EPS && a.z1 > b.z0 - gap + EPS
const inside = (a: LotRect, b: LotRect) => a.x0 >= b.x0 - EPS && a.x1 <= b.x1 + EPS && a.z0 >= b.z0 - EPS && a.z1 <= b.z1 + EPS
/** How far a point is from a stretch of a way, on the ground. */
function fromStretch(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t))
}
const fromWay = (p: { x: number; z: number }, way: readonly { x: number; z: number }[]) => Math.min(...way.slice(1).map((b, k) => fromStretch(p, way[k], b)))

/** The hedge's body along the land's north and west edges: this deep each way of the edge (src/farm/Land.tsx). */
const HEDGE = 0.5

const LOT = CHEST_SPOTS.filter((s) => s.ground === 'lot')
const GARDEN = CHEST_SPOTS.filter((s) => s.ground === 'garden')
/** The points a script walks through, in order (its steps that go somewhere). */
const wayOf = (steps: readonly object[]) => steps.flatMap((s) => ('to' in s ? [s.to as { x: number; z: number }] : []))

describe('where a treasure chest may hide', () => {
  it('there are enough spots, each with an id of its own, words for the hint, and a chest fits its clear ground', () => {
    expect(CHEST_SPOTS.length).toBeGreaterThanOrEqual(28)
    expect(new Set(CHEST_SPOTS.map((s) => s.id)).size).toBe(CHEST_SPOTS.length)
    for (const s of CHEST_SPOTS) {
      expect(s.id, s.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
      expect(chestSpot(s.id)).toBe(s)
      expect(s.where.length, s.id).toBeGreaterThan(8)
      // the hint reads "A chest is hidden <where>.": words that begin small and end without a stop
      expect(s.where, s.id).toMatch(/^[a-z].*[a-z]$/)
      expect([s.x, s.z, s.heading].every(Number.isFinite), s.id).toBe(true)
      // it faces a quarter turn
      expect(Math.abs(Math.sin(2 * s.heading)), s.id).toBeLessThan(1e-9)
    }
    // whichever way it faces, its box lies inside the ground it keeps
    expect(Math.hypot(CHEST_FOOT.hx, CHEST_FOOT.hz)).toBeLessThanOrEqual(CHEST_CLEAR)
    expect(chestGround({ x: 1, z: 2 })).toEqual({ minX: 1 - CHEST_CLEAR, maxX: 1 + CHEST_CLEAR, minZ: 2 - CHEST_CLEAR, maxZ: 2 + CHEST_CLEAR })
    // its own box: its long side across the way it faces
    const south = chestFoot({ x: 1, z: 2, heading: 0 })
    expect(south.maxX - south.minX).toBeCloseTo(2 * CHEST_FOOT.hx, 9)
    expect(south.maxZ - south.minZ).toBeCloseTo(2 * CHEST_FOOT.hz, 9)
    const east = chestFoot({ x: 1, z: 2, heading: Math.PI / 2 }, 0.1)
    expect(east.maxX - east.minX).toBeCloseTo(2 * CHEST_FOOT.hz + 0.2, 9)
    expect(east.maxZ - east.minZ).toBeCloseTo(2 * CHEST_FOOT.hx + 0.2, 9)
    expect((east.minX + east.maxX) / 2).toBeCloseTo(1, 9)
    expect(chestSpot('nowhere')).toBeUndefined()
    // both grounds are there: the land owned from the start, and the lot past it
    expect(GARDEN.length).toBeGreaterThanOrEqual(4)
    expect(LOT.length).toBeGreaterThanOrEqual(10)
    // a new farm's first chest stands in its own garden
    expect(CHEST_SPOTS[0].ground).toBe('garden')
  })

  it('no two spots are near each other: two chests never stand side by side', () => {
    for (const a of CHEST_SPOTS) for (const b of CHEST_SPOTS) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} and ${b.id}`).toBeGreaterThanOrEqual(4)
  })

  it('a garden spot lies on the land owned from the start, free on a new farm of every place, bed, piece, path and way in', () => {
    const layout = defaultLayout()
    for (const s of GARDEN) {
      const r = chestGround(s)
      expect(r.minX >= HOME_LAND.minX && r.maxX <= HOME_LAND.maxX && r.minZ >= HOME_LAND.minZ && r.maxZ <= HOME_LAND.maxZ, s.id).toBe(true)
      expect(groundFree(layout, r), s.id).toBe(true)
    }
    // the hedge along the land's north and west edges is a body half a metre deep each way of the edge
    // (src/farm/Land.tsx), and the fence along the south and east stands on the edge: the chest's own box, and the
    // player before its lock, keep off both; and where the player stands is free ground too (no shrub, no place)
    for (const s of GARDEN) {
      const box = chestFoot(s, 0.1)
      expect(box.minX >= HOME_LAND.minX + HEDGE && box.minZ >= HOME_LAND.minZ + HEDGE, `${s.id} in the hedge`).toBe(true)
      const p = chestStand(s)
      const room = { minX: p.x - STAND_ROOM, maxX: p.x + STAND_ROOM, minZ: p.z - STAND_ROOM, maxZ: p.z + STAND_ROOM }
      expect(room.minX >= HOME_LAND.minX + HEDGE && room.minZ >= HOME_LAND.minZ + HEDGE && room.maxX <= HOME_LAND.maxX && room.maxZ <= HOME_LAND.maxZ, `${s.id}: room before its lock`).toBe(true)
      expect(groundFree(layout, room), `${s.id}: free ground before its lock`).toBe(true)
    }
    // and the check bites: ground under the barn, on a path, off the land
    expect(groundFree(layout, chestGround({ x: -11.4, z: -5.4 }))).toBe(false)
    expect(groundFree(layout, chestGround({ x: -1.2, z: 10 }))).toBe(false)
    expect(groundFree(layout, chestGround({ x: 14.2, z: 0 }))).toBe(false)
    expect(groundFree(layout, chestGround({ x: 0, z: 0 }))).toBe(true)
  })

  it('a lot spot lies wholly on one row of the lot, clear of the buildings, their doors and the ways to them', () => {
    const rows = Object.values(LOT_ROWS)
    for (const s of LOT) {
      const r = ground(s)
      expect(
        rows.some((row) => inside(r, row)),
        `${s.id} on a row`,
      ).toBe(true)
      expect(onLot(s.x, s.z), s.id).toBe(true)
      for (const w of WALK_INS) {
        expect(overlaps(r, bounds(w)), `${s.id} in ${w.id}`).toBe(false)
        // a door's doorstep: two metres out from it, the door's width and a step either side
        for (const d of w.doors) expect(overlaps(r, { x0: d.x0 - 0.5, x1: d.x1 + 0.5, z0: d.z0 - 2, z1: d.z1 + 2 }), `${s.id} at a door of ${w.id}`).toBe(false)
      }
      for (const way of [MARKET_PATH, ESTATE_PATH, DEALER_PATH]) expect(fromWay(s, way), `${s.id} on a way in`).toBeGreaterThan(1.2)
      // before its lock a player has room: on the lot, outside every building, off every bay a car may stand in
      const p = chestStand(s)
      const room: LotRect = { x0: p.x - STAND_ROOM, x1: p.x + STAND_ROOM, z0: p.z - STAND_ROOM, z1: p.z + STAND_ROOM }
      for (const [x, z] of [
        [room.x0, room.z0],
        [room.x1, room.z0],
        [room.x0, room.z1],
        [room.x1, room.z1],
      ])
        expect(onLot(x, z), `${s.id}: room before its lock`).toBe(true)
      for (const w of WALK_INS) expect(overlaps(room, bounds(w)), `${s.id}: its lock faces ${w.id}`).toBe(false)
      for (const bay of [...PARK_BAYS, PARKING, DEALER_FORECOURT, ...DISPLAY_BAYS, PARK_SHELTER, CABIN]) expect(overlaps(room, bay), `${s.id}: its lock faces a bay`).toBe(false)
    }
  })

  it('clear of every parking bay, the car dealer’s forecourt, the car park’s things and the mailbox', () => {
    for (const s of LOT) {
      const r = ground(s)
      for (const bay of [...PARK_BAYS, PARKING, DEALER_FORECOURT, ...DISPLAY_BAYS, PARK_SHELTER]) expect(overlaps(r, bay), `${s.id} on a bay`).toBe(false)
      for (const p of [PARK_SIGN, PARKING_SIGN, ...PARK_LAMPS, ...PARK_PLANTERS, MAILBOX]) expect(Math.hypot(s.x - p.x, s.z - p.z), `${s.id} by a post`).toBeGreaterThan(1)
    }
  })

  it('in nobody’s way: clear of the buyers’ line, the far side of the lane where people walk, and the contractor’s ways and window', () => {
    const line = Array.from({ length: QUEUE.maxPlaces }, (_, k) => queueSpot(k))
    const ways = [contractorComes(), contractorLeaves()].map(wayOf)
    for (const s of LOT) {
      const r = ground(s)
      for (const q of line) expect(Math.hypot(s.x - q.x, s.z - q.z), `${s.id} in the line`).toBeGreaterThan(1.5)
      expect(Math.hypot(s.x - GATE_SPOT.x, s.z - GATE_SPOT.z), `${s.id} at the gate`).toBeGreaterThan(3)
      // people walk the lane along WALK_Z, a few steps either side of it, from where they come out of the haze on
      // the street (LANE_ENDS) the whole length of the lot
      if (s.x > LANE_ENDS[0] - 1) expect(r.z1 < WALK_Z - 0.6 || r.z0 > WALK_Z + 0.75, `${s.id} where people walk`).toBe(true)
      expect(overlaps(r, CABIN, 0.05), `${s.id} in the cabin`).toBe(false)
      for (const way of ways) expect(fromWay(s, way), `${s.id} on the contractor's way`).toBeGreaterThan(0.75)
      expect(Math.hypot(s.x - CONTRACTOR_STAND.x, s.z - CONTRACTOR_STAND.z), `${s.id} where you stand at his window`).toBeGreaterThan(0.7)
      // the people out walking (the street's sidewalks, the park's round) pass a chest by: none walks through one
      for (const [x, z] of [
        [r.x0, r.z0],
        [r.x1, r.z0],
        [r.x0, r.z1],
        [r.x1, r.z1],
        [s.x, s.z],
      ])
        expect(walks(x, z), `${s.id} on the strollers' ground`).toBe(false)
    }
  })

  it('across the street: every hiding place of the park is a spot, its box clear of the water, the rock, the trees, the benches and the posts, with room before its lock', () => {
    const park = LOT.filter((s) => HIDING_SPOTS.some((h) => h.id === s.id))
    expect(park.map((s) => s.id)).toEqual(HIDING_SPOTS.map((h) => h.id))
    expect(park.length).toBeGreaterThanOrEqual(10)
    for (const s of park) {
      const f = chestFoot(s)
      for (const [x, z] of [
        [f.minX, f.minZ],
        [f.maxX, f.minZ],
        [f.minX, f.maxZ],
        [f.maxX, f.maxZ],
      ])
        expect(strollGap(x, z), `${s.id}: its box`).toBeGreaterThanOrEqual(0.2)
      // where a player stands to open it: the room a player takes, clear of everything in the way there
      const p = chestStand(s)
      expect(strollGap(p.x, p.z), `${s.id}: room before its lock`).toBeGreaterThanOrEqual(STAND_ROOM + 0.2)
    }
    // and the check bites: in the pond, against the waterfall's rock
    expect(strollGap(-45.2, 33.8)).toBeLessThanOrEqual(0)
    expect(strollGap(-50.5, 12.1)).toBeLessThanOrEqual(0)
  })
})
