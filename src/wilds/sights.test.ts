import { describe, expect, it } from 'vitest'
import { WILDS } from '../farm/wildsNumbers'
import { produceById } from '../farm/data'
import { bare } from './bare'
import { CHUNK, SITE, cellOf } from './cells'
import { blocksOf, chunkOf, sitesNear, type Thing } from './generate'
import { cellId, forageAt, openGround } from './places'
import { BEES, LYING, MILL, OAK, RING_STONES } from './sightPlans'
import { SIGHTS, SIGHT_CELL, SIGHT_IDS, chunkWithSights, findOf, inSight, sightAt, sightIn, sightsNear, type Sight } from './sights'
import { KINDS, WORLDS, WORLD_IDS, type KindId } from './worlds'

// The wild country's sights: where they stand (they may never move: a farm remembers its finds by their cells), that
// nothing a player knew has moved for them, and that you can walk up to each one's find.

const cells = (from: number, half: number) => Array.from({ length: (half * 2) ** 2 }, (_, k) => sightIn(from + (k % (half * 2)) - half, Math.floor(k / (half * 2)) - half))
const NEAR = cells(0, 9)
const FAR = cells(9000, 6)
const ALL = [...NEAR, ...FAR].filter((s): s is Sight => !!s)
/** What may give way to a sight. */
const SMALL: KindId[] = ['flowers', 'fern', 'mushrooms', 'bush']

describe('where the sights stand', () => {
  it('is where they are, for good', () => {
    expect(sightsNear(0, 0, 400).map((s) => `${s.id} ${s.kind} at ${s.x.toFixed(1)},${s.z.toFixed(1)} turned ${s.turn.toFixed(2)}`)).toMatchInlineSnapshot(`
      [
        "0,0 bee-tree at 32.1,26.6 turned -1.73",
        "-1,0 hollow-oak at -35.2,48.4 turned 2.22",
        "-1,-1 stone-ring at -121.3,-30.5 turned 1.14",
        "0,-1 old-mill at 116.3,-120.4 turned -0.21",
        "-2,0 hollow-oak at -197.0,84.6 turned 2.41",
        "0,-2 hollow-oak at 126.7,-199.6 turned -0.97",
        "1,0 stone-ring at 228.4,69.5 turned -2.46",
        "-1,-2 old-mill at -62.8,-259.9 turned 0.24",
        "1,-1 bee-tree at 283.7,-65.5 turned -1.37",
        "0,1 old-mill at 71.2,283.2 turned -2.60",
        "-1,1 stone-ring at -113.8,279.9 turned 3.03",
        "1,-2 old-mill at 191.4,-234.4 turned -0.80",
        "1,1 hollow-oak at 186.0,255.2 turned -2.42",
        "-2,-2 bee-tree at -192.5,-289.5 turned 0.23",
        "-1,-3 bee-tree at -67.1,-350.6 turned 0.50",
        "2,0 old-mill at 356.6,113.9 turned -2.40",
        "0,2 bee-tree at 78.8,369.0 turned -2.67",
        "-3,-1 bee-tree at -366.5,-95.2 turned 0.80",
      ]
    `)
  })

  it('never on what the wild country had: clear of every site, of every small thing to pick, of every tree, rock and log, and of the gate', () => {
    for (const s of ALL) {
      expect(Math.hypot(s.x, s.z), s.id).toBeGreaterThan(WORLDS.nature.clear + s.r + 20)
      for (const site of sitesNear('nature', s.x, s.z, 40)) expect(Math.hypot(site.x - s.x, site.z - s.z), `${s.id}, ${site.kind}`).toBeGreaterThan(site.r + s.r + 4.9)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const [cx, cz] = [cellOf(s.x, CHUNK) + i, cellOf(s.z, CHUNK) + j]
          const f = forageAt(cellId(cx, cz))
          if (f) expect(Math.hypot(f.x - s.x, f.z - s.z), `${s.id}, ${f.good}`).toBeGreaterThan(s.r + 1)
          for (const t of chunkOf('nature', cx, cz).things) if (!SMALL.includes(t.kind)) expect(Math.hypot(t.x - s.x, t.z - s.z), `${s.id}, ${t.kind}`).toBeGreaterThan(s.r)
        }
    }
  })

  it('and all else stays: a chunk is what it was, less the small growth on a sight’s ground, and the sight', () => {
    const key = (t: Thing) => JSON.stringify(t)
    let gone = 0
    let come = 0
    for (let cx = -30; cx < 30; cx++)
      for (let cz = -30; cz < 30; cz++) {
        const was = chunkOf('nature', cx, cz).things
        const now = new Set(chunkWithSights('nature', cx, cz).things.map(key))
        const s = sightIn(cellOf(cx * CHUNK, SIGHT_CELL), cellOf(cz * CHUNK, SIGHT_CELL))
        const lost = was.filter((t) => !now.has(key(t)))
        for (const t of lost) expect(SMALL.includes(t.kind) && Math.hypot(t.x - s!.x, t.z - s!.z) < s!.r, t.kind).toBe(true)
        gone += lost.length
        come += now.size - (was.length - lost.length)
      }
    expect(gone).toBeGreaterThan(50)
    // (144 cells: each sight's own thing, and the stone rings' sixteen flowers)
    const whole = cells(0, 6).filter((s): s is Sight => !!s)
    expect(come).toBe(whole.reduce((n, s) => n + s.things.length, 0))
    for (const w of WORLD_IDS) if (w !== 'nature') expect(chunkWithSights(w, 5, -7)).toEqual(chunkOf(w, 5, -7))
  })
})

describe('how often they come', () => {
  it('nearly every cell has one, the four kinds as often, all four round the gate and in every block of four cells', () => {
    expect(ALL.length / (NEAR.length + FAR.length)).toBeGreaterThan(0.95)
    for (const k of SIGHT_IDS) expect(ALL.filter((s) => s.kind === k).length / ALL.length, k).toBeCloseTo(0.25, 1)
    expect(new Set([sightIn(-1, -1), sightIn(0, -1), sightIn(-1, 0), sightIn(0, 0)].map((s) => s?.kind)).size).toBe(4)
  })

  it('whichever way you set out one is near within 200 m, and then one every 150 to 250 m of the way; never two side by side', () => {
    /** near enough to stand out against the haze */
    const SEEN = 55
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2
      const passed = Array.from({ length: 21 }, (_, i) => sightsNear(Math.sin(a) * i * 10, Math.cos(a) * i * 10, SEEN).length)
      expect(
        passed.some((n) => n > 0),
        `heading ${k}`,
      ).toBe(true)
    }
    const met = new Set<string>()
    let way = 0
    for (let k = 0; k < 8; k++)
      for (let r = 0; r < 1400; r += 10) {
        way += 10
        for (const s of sightsNear(Math.sin(k * 0.785 + 0.2) * r, Math.cos(k * 0.785 + 0.2) * r, SEEN)) met.add(s.id)
      }
    expect(way / met.size).toBeGreaterThan(150)
    expect(way / met.size).toBeLessThan(250)
    for (const s of ALL) for (const o of sightsNear(s.x, s.z, 47)) expect(o.id).toBe(s.id)
  })
})

describe('a sight', () => {
  const at = (kind: string) => ALL.find((s) => s.kind === kind)!
  /** Whether somebody of a body's width can stand there (about the sight's own middle). */
  const stands = (s: Sight, x: number, z: number) => {
    const p = inSight(s, x, z)
    return s.things.flatMap(blocksOf).every((b) => Math.hypot(b.x - p.x, b.z - p.z) > b.r + 0.3)
  }

  it('is found again by its cell, and nothing else is', () => {
    for (const s of ALL.slice(0, 40)) expect(sightAt(s.id)).toEqual(s)
    for (const bad of ['', '01,2', 'x,y', null, 7, '9999999,0']) expect(sightAt(bad), String(bad)).toBe(null)
  })

  it('has its find within its reach, better than what lies about, on ground you can stand by', () => {
    for (const k of SIGHT_IDS) {
      const { find, r } = SIGHTS[k]
      expect(Math.hypot(find.x, find.z)).toBeLessThan(r)
      const def = produceById(find.good)
      // (what lies about: three berries, two mushrooms, a log)
      expect(def.material ? find.n > 1 : find.n * def.price > 24 * 2, k).toBe(true)
      expect(find.n).toBeLessThanOrEqual(WILDS.bag)
      const f = findOf(at(k))
      expect(Math.hypot(f.x - at(k).x, f.z - at(k).z)).toBeCloseTo(Math.hypot(find.x, find.z))
    }
  })

  it('lets you in where it should: into the oak by its cleft and round inside, through the mill’s door, between the stones', () => {
    const walk = (s: Sight, points: [number, number][]) => points.every(([x, z]) => stands(s, x, z))
    const line = (z0: number, z1: number, x: number): [number, number][] => Array.from({ length: 30 }, (_, k) => [x, z0 + ((z1 - z0) * k) / 29])
    const oak = at('hollow-oak')
    expect(walk(oak, line(5, -1, 0))).toBe(true)
    // (and nowhere else through its wall)
    for (let a = OAK.gap + 0.15; a < Math.PI * 2 - OAK.gap - 0.15; a += 0.03) expect(stands(oak, Math.sin(a) * OAK.wall, Math.cos(a) * OAK.wall), `the oak's wall at ${a}`).toBe(false)
    const mill = at('old-mill')
    expect(walk(mill, line(4, 0, (MILL.door.x0 + MILL.door.x1) / 2))).toBe(true)
    for (const [x0, z0, x1, z1] of MILL.walls) for (let t = 0; t <= 1; t += 0.05) expect(stands(mill, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)).toBe(false)
    expect(walk(at('stone-ring'), line(9, -1, 0))).toBe(true)
    expect(walk(at('bee-tree'), [[SIGHTS['bee-tree'].find.x + 0.4, SIGHTS['bee-tree'].find.z + 0.7]])).toBe(true)
    expect(RING_STONES.filter((s) => s.tall > 0)).toHaveLength(8)
    for (const k of SIGHT_IDS) expect(Math.max(...KINDS[k].blocks!.map(([x, z, r]) => Math.hypot(x, z) + r)), k).toBeLessThanOrEqual(SIGHTS[k].r)
    expect(LYING.every(([x, z]) => Math.hypot(x, z) > 4)).toBe(true)
    expect(BEES.ladder.foot.z).toBeGreaterThan(BEES.trunk)
  })

  it('grows no grass in the oak, on the mill’s floor or in its pond, and does all round them', () => {
    const covered = (s: Sight, x: number, z: number) => {
      const p = inSight(s, x, z)
      return !bare('nature', p.x, p.z, [], [s])
    }
    expect([covered(at('hollow-oak'), 0, 0), covered(at('hollow-oak'), 0, 3.5)]).toEqual([false, true])
    expect([covered(at('old-mill'), -4, 0), covered(at('old-mill'), MILL.pond.x, 0), covered(at('old-mill'), -4, 4)]).toEqual([false, false, true])
    expect(covered(at('stone-ring'), 0, 0)).toBe(true)
  })
})

it('a sight’s cell is whole chunks, and what may be picked is asked of the world as it was', () => {
  expect(SIGHT_CELL % CHUNK).toBe(0)
  expect(SIGHT_CELL).toBeGreaterThan(SITE)
  // (openGround knows of no sight: whether a small thing lies somewhere can never hang on one)
  const s = ALL.find((q) => q.kind === 'stone-ring')!
  expect(openGround('nature', s.x, s.z, 0.5)).toBe(true)
})
