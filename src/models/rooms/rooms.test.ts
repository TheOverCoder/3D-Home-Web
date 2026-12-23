import { describe, expect, it } from 'vitest'
import { VILLAGER_IDS } from '../../data/people'
import { ROOMS } from '.'
import { COTTAGE_ROOM, HX, HZ, ROOM_MOST } from './kit'

// Each villager's room holds together as a place: what it draws, and that whoever comes in can walk to the table and
// out again. (Loose pieces and holes: src/models/checks.ts goes over every room as over any model.)

/** Half the player's body, with a little air (src/lib/playerState.ts, BODY). */
const ROUND = 0.3

describe.each(VILLAGER_IDS.map((who) => [who] as const))('the room of %s', (who) => {
  const room = ROOMS[who]
  it('draws what its row says, and no more than a room may', () => {
    const drawn = Object.values(room.make()).reduce((n, p) => n + p.shape.triangles(), 0)
    expect(drawn, `src/models/rooms/${who}.ts: write weight: ${drawn}`).toBe(room.weight)
    expect(drawn).toBeLessThanOrEqual(ROOM_MOST)
  })

  it('has what is solid inside its walls, and nothing solid on the way from the door to the table and along its front', () => {
    const { table } = COTTAGE_ROOM
    const front = table.z + table.hz
    for (const [x, y, z, hx, hy, hz] of room.solids) {
      const at = `a solid at ${x}, ${z}`
      expect(Math.abs(x) - hx < HX && Math.abs(z) - hz < HZ && y - hy > -0.1, `${at}: inside the room`).toBe(true)
      // the doorway and the strip from it to the table, wide enough for two; and the table's whole front
      const inStrip = Math.abs(x) - hx < 0.5 + ROUND && z + hz > front
      const inFront = Math.abs(x) - hx < table.hx + ROUND && z + hz > front && z - hz < front + 2 * ROUND
      expect(inStrip || inFront, `${at}: on the way in`).toBe(false)
    }
  })
})
