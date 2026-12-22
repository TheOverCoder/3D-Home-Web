import { describe, expect, it } from 'vitest'
import { PARCELS, PARCEL_IDS, defaultLayout, ownedRects } from '../farm/layout'
import { PARK_BAYS } from '../farm/park'
import { WALK_INS, bounds, type Rect } from './buildings'
import { ARCH, GATE_SPOTS, GATES_WOOD, PLAZA } from './gates'
import { GATES_AREA, LOT_ROWS, onLot } from './lot'
import { strollFloor } from './stroll'
import { FARM_SUN_BOX, inBox } from './sunBox'

// The old gates' plaza held to the ground, as the street and the park are (./stroll.test.ts).

const G = LOT_ROWS.gates
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-9 && a.x1 > b.x0 + 1e-9 && a.z0 < b.z1 - 1e-9 && a.z1 > b.z0 + 1e-9

describe('the old gates', () => {
  it('stand on no land a farm can buy, in no building, on no bay, and outside the sun’s box', () => {
    const land = [...ownedRects(defaultLayout()), ...PARCEL_IDS.map((id) => PARCELS[id].rect)].map((r) => ({ x0: r.minX, x1: r.maxX, z0: r.minZ, z1: r.maxZ }))
    for (const r of [...land, ...WALK_INS.map(bounds), ...PARK_BAYS]) expect(overlaps(G, r), JSON.stringify(r)).toBe(false)
    for (const [id, row] of Object.entries(LOT_ROWS)) if (id !== 'gates') expect(overlaps(G, row), id).toBe(false)
    for (const x of [G.x0, G.x1]) for (const z of [G.z0, G.z1]) expect(inBox(x, 0, z, FARM_SUN_BOX)).toBe(false)
  })

  it('are reached from the street’s end, and every arch stands on the ground you walk on, clear of the next', () => {
    const S = LOT_ROWS.street
    expect(G.z0).toBe(S.z1)
    expect(Math.min(G.x1, S.x1) - Math.max(G.x0, S.x0)).toBeGreaterThan(3)
    const spots = Object.values(GATE_SPOTS)
    for (const g of spots) {
      const along = { x: Math.cos(g.turn), z: -Math.sin(g.turn) }
      for (const s of [-1, 1]) expect(onLot(g.x + along.x * ARCH.half * s, g.z + along.z * ARCH.half * s)).toBe(true)
      // coming back you stand on the paving, nearer its middle than the arch, looking across it
      const d = (p: { x: number; z: number }) => Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z)
      expect(d(g.arrive)).toBeLessThan(d(g) - 1)
      expect(strollFloor(g.arrive.x, g.arrive.z)).toBe('tile')
      const ahead = { x: g.arrive.x - Math.sin(g.arrive.heading), z: g.arrive.z - Math.cos(g.arrive.heading) }
      expect(d(ahead)).toBeLessThan(d(g.arrive))
      for (const other of spots) if (other !== g) expect(Math.hypot(other.x - g.x, other.z - g.z)).toBeGreaterThan(ARCH.half * 2)
    }
  })
})

describe('the wood behind the gates', () => {
  it('stands past the paving and off the street, no trunk where anyone walks or in another', () => {
    GATES_WOOD.forEach((t, i) => {
      expect(Math.hypot(t.x - PLAZA.x, t.z - PLAZA.z), `${t.x}, ${t.z}`).toBeGreaterThan(PLAZA.r + 2)
      expect(t.x > GATES_AREA.x0 && t.x < GATES_AREA.x1 && t.z > GATES_AREA.z0 && t.z < GATES_AREA.z1).toBe(false)
      for (const o of GATES_WOOD.slice(i + 1)) expect(Math.hypot(t.x - o.x, t.z - o.z)).toBeGreaterThan(3)
    })
  })
})
