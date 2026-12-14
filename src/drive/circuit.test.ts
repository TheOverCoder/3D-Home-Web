import { describe, expect, it } from 'vitest'
import { CIRCUIT, GATES, GRID, GROUND, LINE, ROAD } from './circuit'
import { along, nearest, tightest, wrap } from './path'

// The track's road as numbers: long enough for a lap of most of a minute, no bend a car cannot take, never near
// itself or the walls, and a point of it found again from where it is.

describe('the circuit', () => {
  it('is a lap of 500 to 620 m with no bend tighter than 12 m', () => {
    expect(CIRCUIT.length).toBeGreaterThan(500)
    expect(CIRCUIT.length).toBeLessThan(620)
    expect(tightest(CIRCUIT)).toBeGreaterThan(12)
  })

  it('finds a point of the road again: how far along, and how far to its right', () => {
    for (let s = 0; s < CIRCUIT.length; s += 7.3) {
      const p = along(CIRCUIT, s)
      const on = nearest(CIRCUIT, p.x, p.z)
      expect(Math.abs(wrap(CIRCUIT, on.s - s + CIRCUIT.length / 2) - CIRCUIT.length / 2)).toBeLessThan(0.05)
      expect(Math.abs(on.off)).toBeLessThan(0.01)
      // three metres to its right (a heading turns from +z towards +x, so its right is the way −z turns to… −x at 0)
      const right = nearest(CIRCUIT, p.x - Math.cos(p.heading) * 3, p.z + Math.sin(p.heading) * 3)
      expect(right.off).toBeCloseTo(3, 1)
    }
  })

  it('never comes near itself or the walls: two road widths between any two parts of it', () => {
    for (let s = 0; s < CIRCUIT.length; s += 3) {
      const a = along(CIRCUIT, s)
      expect(Math.abs(a.x - GROUND.x) + ROAD.width, `x at ${s}`).toBeLessThan(GROUND.wall - 15)
      expect(Math.abs(a.z - GROUND.z) + ROAD.width, `z at ${s}`).toBeLessThan(GROUND.wall - 15)
      for (let t = s + 45; t < s + CIRCUIT.length - 45; t += 3) {
        const b = along(CIRCUIT, t)
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${s} and ${t}`).toBeGreaterThan(ROAD.width * 3)
      }
    }
  })

  it('has its line at the map’s middle, the grid just short of it, and eight gates in turn, the last the line', () => {
    const line = along(CIRCUIT, LINE)
    expect(Math.hypot(line.x, line.z)).toBeLessThan(0.5)
    expect(line.heading).toBeCloseTo(Math.PI / 2, 1)
    expect(nearest(CIRCUIT, GRID.x, GRID.z).s).toBeCloseTo(LINE - 6, 1)
    expect(GATES).toHaveLength(8)
    expect(GATES[7]).toBeCloseTo(LINE, 6)
    const ahead = GATES.map((g) => wrap(CIRCUIT, g - LINE - 1e-6))
    expect([...ahead].sort((a, b) => a - b)).toEqual(ahead)
  })
})
