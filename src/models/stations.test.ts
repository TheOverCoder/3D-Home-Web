import { describe, expect, it } from 'vitest'
import { MACHINES, MACHINE_IDS } from '../farm/data'
import { STATIONS, STATION_IDS, bench } from './stations'

// What a station may draw. Six of them stand on one lawn, in the farm's heaviest view (tests/e2e/05: "yard, over the
// farm", a debt with under two thousand triangles of room) and in the sun's map: so each is held to a weight here, in
// seconds, long before the budget's walk would find it. A station grown past its weight fails; raise a number only
// with the walk measured again.

const triangles = (s: { triangles(): number }) => s.triangles()

/** The most a station's frame may draw (the bench and its awning: what casts into the sun's map). */
const FRAME_MOST = 120
/** The most the things set out on a bench may draw, and its moving part. */
const THINGS_MOST = 300
const MOVER_MOST = 60

describe('the stations', () => {
  it('are the machines with no model of their own, each a row', () => {
    const own = ['mill', 'loom', 'oven', 'dairy', 'kettle']
    expect([...STATION_IDS].sort()).toEqual(MACHINE_IDS.filter((id) => !own.includes(id)).sort())
  })

  it('share one frame of 116 triangles', () => {
    expect(triangles(bench([1, 0, 0], 1))).toBe(116)
  })

  it.each(STATION_IDS)('%s is light: its frame casts, what is on it does not', (id) => {
    const look = STATIONS[id]
    const still = look.still()
    expect(triangles(still.frame.shape), 'frame').toBeLessThanOrEqual(FRAME_MOST)
    expect(still.frame.castShadow, 'the frame casts').not.toBe(false)
    expect(triangles(still.things.shape), 'things').toBeLessThanOrEqual(THINGS_MOST)
    expect(still.things.castShadow, 'the things cast nothing').toBe(false)
    expect(triangles(look.mover()), 'mover').toBeLessThanOrEqual(MOVER_MOST)
    // its solid body stands inside the ground the row keeps for it
    const [x0, x1, z0, z1] = MACHINES[id].place.local
    for (const b of look.body) {
      expect(b.at[0] - b.half[0], 'body west').toBeGreaterThanOrEqual(x0)
      expect(b.at[0] + b.half[0], 'body east').toBeLessThanOrEqual(x1)
      expect(b.at[2] - b.half[2], 'body north').toBeGreaterThanOrEqual(z0)
      expect(b.at[2] + b.half[2], 'body south').toBeLessThanOrEqual(z1)
    }
  })

  it('weigh what they weigh', () => {
    const weights = Object.fromEntries(STATION_IDS.map((id) => [id, [triangles(STATIONS[id].still().things.shape), triangles(STATIONS[id].mover())]]))
    expect(weights).toMatchInlineSnapshot(`
      {
        "cask": [
          260,
          24,
        ],
        "juicer": [
          220,
          24,
        ],
        "pickler": [
          241,
          48,
        ],
        "pizzas": [
          214,
          48,
        ],
        "roaster": [
          160,
          60,
        ],
        "salads": [
          254,
          24,
        ],
        "sandwiches": [
          234,
          24,
        ],
        "snacks": [
          298,
          36,
        ],
        "soups": [
          270,
          24,
        ],
        "starter": [
          228,
          48,
        ],
      }
    `)
  })
})
