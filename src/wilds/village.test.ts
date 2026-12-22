import { describe, expect, it } from 'vitest'
import { COTTAGE } from './here'
import { COTTAGES, COTTAGE_HALF, ROOM, SQUARE } from './village'
import { WORLDS } from './worlds'

const HALF = Math.hypot(COTTAGE_HALF.x, COTTAGE_HALF.z)

describe('the village', () => {
  it('six cottages, each facing the square, none in another or in the way in', () => {
    expect(COTTAGES).toHaveLength(6)
    expect(new Set(COTTAGES.map((c) => c.who)).size).toBe(6)
    const { start, gate } = WORLDS.village
    for (const c of COTTAGES) {
      expect(Math.hypot(c.door.x, c.door.z)).toBeLessThan(Math.hypot(c.x, c.z))
      expect(Math.hypot(c.out.x, c.out.z)).toBeLessThan(Math.hypot(c.door.x, c.door.z))
      for (const p of [start, gate]) expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeGreaterThan(HALF + 1.5)
      for (const other of COTTAGES) if (other !== c) expect(Math.hypot(other.x - c.x, other.z - c.z)).toBeGreaterThan(HALF * 2)
    }
  })

  it('nothing of the square stands before a door or in a cottage', () => {
    const things = [SQUARE.well, SQUARE.board, ...SQUARE.lamps, ...SQUARE.benches, ...SQUARE.trees]
    for (const c of COTTAGES)
      for (const t of things) {
        expect(Math.hypot(t.x - c.out.x, t.z - c.out.z), `${c.k} ${t.x},${t.z}`).toBeGreaterThan(1.5)
        // in the cottage's own frame
        const dx = t.x - c.x
        const dz = t.z - c.z
        const across = Math.abs(dx * Math.cos(c.turn) - dz * Math.sin(c.turn))
        const deep = Math.abs(dx * Math.sin(c.turn) + dz * Math.cos(c.turn))
        expect(across > COTTAGE_HALF.x + 0.3 || deep > COTTAGE_HALF.z + 0.3, `${c.k} ${t.x},${t.z}`).toBe(true)
      }
  })

  it('in the room you come in clear of the table and look at whoever sits behind it', () => {
    expect(ROOM.in.z).toBeGreaterThan(ROOM.table.z + ROOM.table.hz + 0.6)
    expect(ROOM.in.z).toBeLessThan(COTTAGE.maxZ - 0.4)
    expect(ROOM.chair.z).toBeLessThan(ROOM.table.z)
    expect(ROOM.chair.z).toBeGreaterThan(COTTAGE.minZ + 0.3)
  })
})
