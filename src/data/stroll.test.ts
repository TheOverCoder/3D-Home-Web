import { describe, expect, it } from 'vitest'
import { WALK_INS, bounds, type Rect } from './buildings'
import { LANE_NORTH, LANE_SOUTH, LOT_ROWS, PARK_AREA, onLot } from './lot'
import { CABIN } from './market'
import {
  BRIDGE,
  DECKS,
  DECK_TOP,
  DRIFTS,
  FALL,
  HIDING_SPOTS,
  JETTY,
  PLAZA,
  POND,
  RAMP_LONG,
  POOL,
  ROCK,
  STREET,
  STROLL_BENCHES,
  STROLL_LAMPS,
  STROLL_POSTS,
  STROLL_TREES,
  VIEWPOINT,
  WAYS,
  bankRocks,
  benchGap,
  deckRamps,
  flowerSpots,
  inWater,
  onWay,
  pondPlants,
  strollFloor,
  strollGap,
  wet,
  wetBlocks,
} from './stroll'
import { FARM_SUN_BOX, inBox } from './sunBox'
import { TRACTOR } from '../farm/data'
import { PARCELS, PARCEL_IDS, defaultLayout, ownedRects } from '../farm/layout'
import { PARK_BAYS } from '../farm/park'

// The street and the brook's park (./stroll.ts) held to the ground: on no land a farm can buy and in no building or
// bay, wholly outside the sun's shadow box, clear of the tractor's track; every path can be walked from end to end
// (the bridge crosses the brook, the jetty reaches out over the pond), nothing stands in the water or in anything
// else, and every hiding place handed to the treasure's maker is on ground you can reach with room round it.

const S = LOT_ROWS.street
const B = LOT_ROWS.brook
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-9 && a.x1 > b.x0 + 1e-9 && a.z0 < b.z1 - 1e-9 && a.z1 > b.z0 + 1e-9
const inRect = (r: Rect, x: number, z: number, margin = 0) => x >= r.x0 - margin && x <= r.x1 + margin && z >= r.z0 - margin && z <= r.z1 + margin
function grid(r: Rect, step = 0.5): [number, number][] {
  const out: [number, number][] = []
  const nx = Math.ceil((r.x1 - r.x0) / step)
  const nz = Math.ceil((r.z1 - r.z0) / step)
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) out.push([r.x0 + ((r.x1 - r.x0) * i) / nx, r.z0 + ((r.z1 - r.z0) * j) / nz])
  return out
}
/** Points along a line of points, every `step` metres. */
function along(points: readonly { x: number; z: number }[], step = 0.25): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = []
  for (let k = 0; k + 1 < points.length; k++) {
    const [a, b] = [points[k], points[k + 1]]
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step)
    for (let i = 0; i <= n; i++) out.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })
  }
  return out
}

describe('the street and the brook’s park: where they lie', () => {
  it('on no land a farm can buy, in no building, on no bay of the car park', () => {
    const farmLand = [...ownedRects(defaultLayout()), ...PARCEL_IDS.map((id) => PARCELS[id].rect)].map((r) => ({ x0: r.minX, x1: r.maxX, z0: r.minZ, z1: r.maxZ }))
    for (const row of [S, B]) {
      for (const land of farmLand) expect(overlaps(row, land), JSON.stringify(land)).toBe(false)
      for (const w of WALK_INS) expect(overlaps(row, bounds(w)), w.id).toBe(false)
      expect(overlaps(row, CABIN)).toBe(false)
      expect(overlaps(row, PARK_AREA)).toBe(false)
      for (const bay of PARK_BAYS) expect(overlaps(row, bay)).toBe(false)
    }
    // one piece with the lot: the street meets the lane's west end and the car park's, the park the street
    expect(S.x1).toBe(LOT_ROWS.lane.x0)
    expect(S.z0).toBeLessThan(LANE_NORTH)
    expect(S.z1).toBeGreaterThan(LANE_SOUTH)
    expect(B.x1).toBe(S.x0)
    // the lane's own surface ends at the east sidewalk, and the crossing lies on the lane's axis
    expect(STREET.laneEnd).toBe(STREET.east.x1)
    expect(STREET.crossing.z0).toBeGreaterThanOrEqual(LANE_NORTH + 0.7)
    expect(STREET.crossing.z1).toBeLessThanOrEqual(LANE_SOUTH)
    expect(STREET.west.x0).toBe(S.x0)
    expect(STREET.east.x1).toBeLessThan(S.x1)
  })

  it('wholly outside the sun’s shadow box, half a metre clear, from the ground to the tallest tree’s top', () => {
    for (const row of [S, B]) for (const [x, z] of grid(row, 1)) for (const y of [0, 10]) expect(inBox(x, y, z, FARM_SUN_BOX, -0.5), `${x}, ${y}, ${z}`).toBe(false)
    // (north of the walk the street is only drawn: flat ground that casts nothing; whatever stands is outside the box)
    for (const l of STROLL_LAMPS) expect(inBox(l.x, 2.6, l.z, FARM_SUN_BOX, -0.3), `${l.x}, ${l.z}`).toBe(false)
  })

  it('clear of the tractor’s track: the walk stops short of it, and nothing stands on it or where it turns', () => {
    expect(S.z0).toBeGreaterThanOrEqual(TRACTOR.z + 1.6)
    expect(B.z0).toBeGreaterThanOrEqual(TRACTOR.z + 1.6)
    // (its turn outside the gate: three metres either side of eight metres past the gate, north of its track — for the
    // gate at the garden's west edge and at the west meadow's)
    for (const p of [...STROLL_POSTS, ...STROLL_BENCHES]) {
      expect(Math.abs(p.z - TRACTOR.z), `${p.x}, ${p.z}`).toBeGreaterThan(1.6)
      for (const gate of [-14, -26]) expect(p.x > gate - 12.5 && p.x < gate - 3.5 && p.z > TRACTOR.z - 7.5 && p.z < TRACTOR.z + 1.6, `${p.x}, ${p.z}`).toBe(false)
    }
  })
})

describe('the brook’s park: its water, paths and what stands there', () => {
  const blocks = wetBlocks()
  const blocked = (x: number, z: number, margin = 0) => blocks.some((r) => inRect(r, x, z, margin))

  it('the water lies inside the park with a bank round it, the rock at its north', () => {
    for (const [x, z] of grid(B, 0.25)) if (wet(x, z)) expect(inRect(B, x, z, -0.45), `${x}, ${z}`).toBe(true)
    expect(inWater(POND.x, POND.z)).toBe(true)
    expect(inWater(POOL.x, POOL.z)).toBe(true)
    expect(inWater(FALL.x, FALL.z + 0.3)).toBe(true)
    expect(ROCK.z + ROCK.rz).toBeGreaterThan(FALL.z)
    expect(blocked(POND.x, POND.z)).toBe(true)
    expect(blocked(ROCK.x, ROCK.z)).toBe(true)
    // a few dozen walls, not hundreds
    expect(blocks.length).toBeLessThan(90)
  })

  it('the decks are open: the bridge crosses the brook, the jetty stands in the pond', () => {
    const bridge = (BRIDGE.z0 + BRIDGE.z1) / 2
    for (let x = BRIDGE.x0 - 0.5; x <= BRIDGE.x1 + 0.5; x += 0.1) for (const dz of [-0.4, 0, 0.4]) expect(blocked(x, bridge + dz, 0.28), `${x}`).toBe(false)
    expect(inWater((BRIDGE.x0 + BRIDGE.x1) / 2, bridge)).toBe(true)
    const jetty = (JETTY.z0 + JETTY.z1) / 2
    for (let x = JETTY.x0 + 0.5; x <= JETTY.x1 + 0.5; x += 0.1) for (const dz of [-0.4, 0, 0.4]) expect(blocked(x, jetty + dz, 0.28), `${x}`).toBe(false)
    expect(inWater(JETTY.x0 + 0.5, jetty)).toBe(true)
    // (off the deck's end and sides is water: walled)
    expect(blocked(JETTY.x0 - 0.4, jetty)).toBe(true)
    expect(blocked((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.z0 - 0.6)).toBe(true)
    for (const d of DECKS) expect(inRect(B, d.x0, d.z0) && inRect(B, d.x1, d.z1)).toBe(true)
  })

  it('a ramp leads up to each deck’s end on land: the bridge’s two, the jetty’s one, none in the water', () => {
    const ramps = deckRamps()
    expect(ramps.map((r) => [r.x, r.out])).toEqual([
      [BRIDGE.x0, -1],
      [BRIDGE.x1, 1],
      [JETTY.x1, 1],
    ])
    for (const r of ramps) {
      // dry all the way down, and no post, bench or trunk on it
      for (let t = 0; t <= 1; t += 0.25) {
        const x = r.x + r.out * RAMP_LONG * t
        for (const z of [r.z - r.half, r.z, r.z + r.half]) expect(wet(x, z), `${x},${z}`).toBe(false)
        expect(strollGap(x, r.z)).toBeGreaterThan(0.3)
      }
    }
    // gentle: a few centimetres a stride
    expect(DECK_TOP / RAMP_LONG).toBeLessThan(0.1)
  })

  it('every path can be walked from end to end: its middle is free of walls, trunks, posts and benches', () => {
    const lines = [
      ...WAYS.map((w) => w.points),
      [WAYS[1].points[3], WAYS[2].points[0]],
      [
        { x: JETTY.x1 + 0.7, z: (JETTY.z0 + JETTY.z1) / 2 },
        { x: JETTY.x0 + 0.6, z: (JETTY.z0 + JETTY.z1) / 2 },
      ],
    ]
    for (const line of lines)
      for (const p of along(line)) {
        expect(inRect(B, p.x, p.z, 0.01), `${p.x}, ${p.z}`).toBe(true)
        expect(strollGap(p.x, p.z), `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBeGreaterThan(0.35)
      }
    // the paths are one net: each begins or ends on another, the square or the bridge
    for (const w of WAYS) for (const end of [w.points[0], w.points[w.points.length - 1]]) expect(onWay(end.x, end.z) || inRect(BRIDGE, end.x, end.z, 0.01)).toBe(true)
    expect(onWay(PLAZA.x, PLAZA.z)).toBe(true)
    expect(onWay(VIEWPOINT.x, VIEWPOINT.z)).toBe(true)
  })

  it('nothing stands in the water, on a path or in anything else', () => {
    for (const p of STROLL_POSTS) {
      const inPark = inRect(B, p.x, p.z, -0.3) || inRect(S, p.x, p.z, -0.05) || inRect(LOT_ROWS.lane, p.x, p.z, -0.3) || p.z < S.z0
      expect(inPark, `${p.x}, ${p.z}`).toBe(true)
      expect(wet(p.x, p.z, 0.35), `${p.x}, ${p.z} in the water`).toBe(false)
      expect(onWay(p.x, p.z), `${p.x}, ${p.z} on a path`).toBe(false)
      // (a lamp post on a sidewalk stands at its kerb: most of the sidewalk stays free)
      if (p.x > STREET.east.x0 && p.x < STREET.east.x1) expect(STREET.east.x1 - p.x).toBeGreaterThan(1.1)
      if (p.x > STREET.west.x0 && p.x < STREET.west.x1) expect(p.x - STREET.west.x0).toBeGreaterThan(1.1)
      // no post on the roadway or the crossing
      expect(p.x > STREET.road.x0 - 0.1 && p.x < STREET.road.x1 + 0.1, `${p.x}, ${p.z} on the road`).toBe(false)
    }
    for (const b of STROLL_BENCHES) {
      expect(inRect(B, b.x, b.z, -0.4) || inRect(S, b.x, b.z, -0.3), b.id).toBe(true)
      expect(wet(b.x, b.z, 0.8), b.id).toBe(false)
      for (const p of STROLL_POSTS) expect(benchGap(b, p.x, p.z), `${b.id} and the post at ${p.x}, ${p.z}`).toBeGreaterThan(p.r + 0.3)
    }
    const all = [...STROLL_POSTS]
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z)).toBeGreaterThan(0.9)
    expect(STROLL_TREES.length).toBeGreaterThanOrEqual(12)
    // lamps on the lane's part stand beside its surface, west of the car park's east end
    for (const l of STROLL_LAMPS) expect(l.x).toBeLessThan(PARK_AREA.x1 - 5)
  })

  it('the flowers, the banks’ stones and the pond’s plants are where they belong', () => {
    const flowers = flowerSpots()
    expect(flowers.length).toBeGreaterThan(160)
    expect(flowers.length).toBeLessThanOrEqual(DRIFTS.reduce((n, d) => n + d.n, 0))
    for (const f of flowers) {
      expect(inRect(B, f.x, f.z) || inRect(S, f.x, f.z), `${f.x}, ${f.z}`).toBe(true)
      expect(onWay(f.x, f.z, 0.2) || inWater(f.x, f.z, 0.2), `${f.x}, ${f.z}`).toBe(false)
      expect(f.x < STREET.road.x0 - 1.5 || f.x > STREET.east.x1, `${f.x}, ${f.z} on the street`).toBe(true)
    }
    // the same every time
    expect(flowerSpots()).toEqual(flowers)
    const rocks = bankRocks()
    expect(rocks.length).toBeGreaterThan(30)
    for (const r of rocks) expect(inWater(r.x, r.z, 0.5) && !inWater(r.x, r.z, -0.35), `${r.x}, ${r.z}`).toBe(true)
    const { reeds, pads } = pondPlants()
    expect(reeds.length).toBeGreaterThan(10)
    expect(pads.length).toBeGreaterThan(6)
    for (const p of [...reeds, ...pads]) {
      expect(inWater(p.x, p.z), `${p.x}, ${p.z}`).toBe(true)
      expect(inRect(JETTY, p.x, p.z, 0.3)).toBe(false)
    }
  })

  it('what is underfoot: planks on the decks, paving on the street, gravel on the paths, grass elsewhere', () => {
    expect(strollFloor((BRIDGE.x0 + BRIDGE.x1) / 2, (BRIDGE.z0 + BRIDGE.z1) / 2)).toBe('wood')
    expect(strollFloor(JETTY.x0 + 1, JETTY.z0 + 0.5)).toBe('wood')
    expect(strollFloor(-34.4, 20)).toBe('tile')
    expect(strollFloor(-31, 15)).toBe('tile')
    expect(strollFloor(-27.8, 30)).toBe('tile')
    expect(strollFloor(PLAZA.x, PLAZA.z)).toBe('stone')
    expect(strollFloor(-52.6, 29)).toBe('stone')
    expect(strollFloor(-55, 30)).toBeNull()
    expect(strollFloor(-26.5, 30)).toBeNull()
    expect(strollFloor(0, 0)).toBeNull()
    expect(strollFloor(-20, 15)).toBeNull()
  })
})

describe('the places to hide a find', () => {
  it('are a dozen or so, each on ground you can walk to with 0.6 m clear all round', () => {
    expect(HIDING_SPOTS.length).toBeGreaterThanOrEqual(10)
    expect(HIDING_SPOTS.length).toBeLessThanOrEqual(14)
    for (const h of HIDING_SPOTS) {
      const at = `${h.x}, ${h.z}`
      expect(inRect(S, h.x, h.z) || inRect(B, h.x, h.z), at).toBe(true)
      // clear of the water's walls, every trunk, post and bench
      expect(strollGap(h.x, h.z), at).toBeGreaterThanOrEqual(0.6)
      // of the ramps up to the decks
      for (const r of deckRamps()) {
        const x0 = Math.min(r.x, r.x + r.out * RAMP_LONG)
        expect(Math.hypot(Math.max(x0 - h.x, 0, h.x - (x0 + RAMP_LONG)), Math.max(r.z - r.half - h.z, 0, h.z - (r.z + r.half))), at).toBeGreaterThanOrEqual(0.6)
      }
      // and of the unseen walls round the lot: 0.6 m every way is still the lot
      for (const [dx, dz] of [
        [0.6, 0],
        [-0.6, 0],
        [0, 0.6],
        [0, -0.6],
      ])
        expect(onLot(h.x + dx, h.z + dz), `${at} towards ${dx}, ${dz}`).toBe(true)
      // (a hedge may stand along the farm's west edge, half a metre deep)
      expect(h.x, at).toBeLessThanOrEqual(PARK_AREA.x0 - 0.5 - 0.6 + 0.4 * Number(h.z > LANE_SOUTH))
      // not on the roadway, nor in the middle of a path
      expect(h.x > STREET.road.x0 - 0.3 && h.x < STREET.road.x1 + 0.3, at).toBe(false)
      expect(onWay(h.x, h.z, -0.3), at).toBe(false)
      expect(h.why.length, at).toBeGreaterThan(20)
    }
    // spread out: no two within three metres
    for (let i = 0; i < HIDING_SPOTS.length; i++)
      for (let j = i + 1; j < HIDING_SPOTS.length; j++) expect(Math.hypot(HIDING_SPOTS[i].x - HIDING_SPOTS[j].x, HIDING_SPOTS[i].z - HIDING_SPOTS[j].z)).toBeGreaterThan(3)
  })
})
