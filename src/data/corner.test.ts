import { describe, expect, it } from 'vitest'
import { STROLLERS } from '../farm/strollers'
import { CHEST_SPOTS, chestStand } from './chestSpots'
import { CORNER, CORNER_BENCHES, CORNER_EACH, CORNER_FLOWERS, CORNER_SEATS, CORNER_SOLIDS, CORNER_STEPS, CORNER_WEEDS, cornerGap } from './corner'
import { BROOK_AREA } from './lot'
import { onWay, strollGap } from './stroll'

// Where the old corner stands (src/data/corner.ts): on the park's own grass, in nobody's way.

/** Points all over a body's box, corners and edges too. */
const over = (b: (typeof CORNER_SOLIDS)[number]) =>
  [-1, -0.5, 0, 0.5, 1].flatMap((u) =>
    [-1, 0, 1].map((v) => ({
      x: b.x + Math.cos(b.heading) * u * b.long + Math.sin(b.heading) * v * b.deep,
      z: b.z - Math.sin(b.heading) * u * b.long + Math.cos(b.heading) * v * b.deep,
    })),
  )
const inPark = (p: { x: number; z: number }) => p.x >= BROOK_AREA.x0 && p.x <= BROOK_AREA.x1 && p.z >= BROOK_AREA.z0 && p.z <= BROOK_AREA.z1

describe('the old corner of the park', () => {
  it('stands inside the park (ground no farm can buy), off every path, clear of the water, the trunks, the lamps and the benches there are', () => {
    for (const b of CORNER_SOLIDS)
      for (const p of over(b)) {
        expect(inPark(p), JSON.stringify(p)).toBe(true)
        expect(onWay(p.x, p.z, 0.3), `on a path: ${JSON.stringify(p)}`).toBe(false)
        expect(strollGap(p.x, p.z), `in something: ${JSON.stringify(p)}`).toBeGreaterThan(0.1)
      }
    for (const p of [...CORNER_WEEDS, ...CORNER_FLOWERS]) expect(inPark(p) && strollGap(p.x, p.z) > 0, JSON.stringify(p)).toBe(true)
  })

  it("leaves the strollers' ways, the hiding places and whoever opens a chest there their room", () => {
    for (const s of STROLLERS) {
      let from: { x: number; z: number } = s.start
      for (const step of s.steps) {
        if (!('to' in step) || !step.to) continue
        const to = step.to as { x: number; z: number }
        const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.2))
        for (let k = 0; k <= n; k++) expect(cornerGap(from.x + ((to.x - from.x) * k) / n, from.z + ((to.z - from.z) * k) / n), s.id).toBeGreaterThan(0.45)
        from = to
      }
    }
    for (const c of CHEST_SPOTS) {
      const stand = chestStand(c)
      expect(cornerGap(c.x, c.z), c.id).toBeGreaterThan(0.6)
      expect(cornerGap(stand.x, stand.z), c.id).toBeGreaterThan(0.5)
    }
  })

  it('has room to stand among its stones, and a way in from the path', () => {
    // from the path's middle (its bend) to the stones' middle: a body's width free all the way
    const from = { x: -39.4, z: 36.2 }
    for (let k = 0; k <= 20; k++) expect(cornerGap(from.x + ((CORNER.x - from.x) * k) / 20, from.z + ((CORNER.z - from.z) * k) / 20)).toBeGreaterThan(0.4)
  })

  it('has two seats a bench, on the bench and looking its way; and each step its presses', () => {
    expect(CORNER_SEATS).toHaveLength(4)
    expect(new Set(CORNER_SEATS.map((s) => s.id)).size).toBe(4)
    for (const s of CORNER_SEATS) {
      expect(cornerGap(s.x, s.z)).toBe(0)
      expect(CORNER_BENCHES.map((b) => b.heading)).toContain(s.heading)
    }
    for (const s of CORNER_STEPS) expect(s.at, s.id).toHaveLength(CORNER_EACH)
  })
})
