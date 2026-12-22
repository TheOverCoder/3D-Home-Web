import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CHUNK, SITE, cellOf, field, roll } from './cells'
import { blocksOf, chunkOf, moodAt, siteIn, siteOfChunk, sitesNear, type Thing } from './generate'
import { RECENTRE, RING, Stream, originFor } from './stream'
import { CHUNK_MOST, KINDS, WORLDS, WORLD_IDS, type KindId, type WorldId } from './worlds'

// The endless worlds, held over thousands of chunks near and very far: a chunk is the same whenever it is asked for,
// everything in it is its own, nothing stands in the gate's ground, in a site or in another thing, no chunk holds more
// than the crowds are made for, and there is always something to find within a walk.

const world = fc.constantFrom(...WORLD_IDS)
const cell = fc.oneof(fc.integer({ min: -40, max: 40 }), fc.integer({ min: -3_000_000, max: 3_000_000 }))

describe('a chunk of a world', () => {
  it('is the same however often and in whatever order it is asked for, and holds only its own ground', () => {
    fc.assert(
      fc.property(world, cell, cell, (id, cx, cz) => {
        const c = chunkOf(id, cx, cz)
        chunkOf(id, cz, cx)
        expect(chunkOf(id, cx, cz)).toEqual(c)
        expect(c.things.length).toBeLessThanOrEqual(CHUNK_MOST)
        for (const t of c.things) {
          expect([cellOf(t.x, CHUNK), cellOf(t.z, CHUNK)]).toEqual([cx, cz])
          expect(t.scale).toBeGreaterThan(0.6)
          expect(t.scale).toBeLessThan(2)
        }
      }),
    )
  })

  it('stands nothing in the middle, and nothing of the scatter in a site', () => {
    fc.assert(
      fc.property(world, fc.integer({ min: -30, max: 30 }), fc.integer({ min: -30, max: 30 }), (id, cx, cz) => {
        const site = siteOfChunk(id, cx, cz)
        const own = new Set(site?.things.map((t) => `${t.x},${t.z}`))
        for (const t of chunkOf(id, cx, cz).things) {
          expect(Math.hypot(t.x, t.z)).toBeGreaterThan(WORLDS[id].clear)
          if (site && !own.has(`${t.x},${t.z}`)) expect(Math.hypot(t.x - site.x, t.z - site.z)).toBeGreaterThan(site.r)
        }
      }),
    )
  })

  it('leaves room to walk between what you bump into, over borders too', () => {
    // (two of them may touch, as trees do; none may stand in another's middle)
    for (const id of WORLD_IDS) {
      const all: { t: Thing; x: number; z: number; r: number }[] = []
      for (let cx = 1; cx < 9; cx++) for (let cz = -4; cz < 4; cz++) for (const t of chunkOf(id, cx, cz).things) for (const b of blocksOf(t)) all.push({ t, ...b })
      expect(all.length).toBeGreaterThan(40)
      for (const a of all) for (const b of all) if (a.t !== b.t) expect(Math.hypot(a.x - b.x, a.z - b.z), `${id}: ${a.t.kind} in ${b.t.kind}`).toBeGreaterThan(Math.max(a.r, b.r) * 0.8)
    }
  })
})

describe('the sites', () => {
  it('lie wholly inside their cell, each chunk of it saying the same one, whole between them', () => {
    fc.assert(
      fc.property(world, fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 }), (id, sx, sz) => {
        const s = siteIn(id, sx, sz)
        if (!s) return
        expect(s.x - s.r).toBeGreaterThanOrEqual(sx * SITE)
        expect(s.x + s.r).toBeLessThanOrEqual((sx + 1) * SITE)
        expect(s.z - s.r).toBeGreaterThanOrEqual(sz * SITE)
        expect(s.z + s.r).toBeLessThanOrEqual((sz + 1) * SITE)
        for (const t of s.things) expect(Math.hypot(t.x - s.x, t.z - s.z), `${s.kind}: ${t.kind}`).toBeLessThanOrEqual(s.r)
        const n = SITE / CHUNK
        let held = 0
        let heart = 0
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const c = chunkOf(id, sx * n + i, sz * n + j)
            held += c.things.filter((t) => s.things.some((q) => q.x === t.x && q.z === t.z && q.kind === t.kind)).length
            if (c.site) heart++
          }
        expect(heart).toBe(1)
        expect(held).toBe(s.things.length)
      }),
      { numRuns: 60 },
    )
  })

  it('are never far: something within 200 m of anywhere, a place to plant within 300 m, and the first straight out of the gate', () => {
    fc.assert(
      fc.property(world, fc.integer({ min: -90_000, max: 90_000 }), fc.integer({ min: -90_000, max: 90_000 }), (id, x, z) => {
        expect(sitesNear(id, x, z, id === 'village' ? 400 : 230).length).toBeGreaterThan(0)
        if (id === 'nature') expect(sitesNear(id, x, z, 320).some((s) => s.kind === 'glade')).toBe(true)
      }),
      { numRuns: 200 },
    )
    expect(siteIn('nature', 0, 1)?.kind).toBe('glade')
    expect(siteIn('desert', 0, 1)?.kind).toBe('oasis')
  })

  it('and now and then, not everywhere: less than half the cells have a place to plant', () => {
    let glades = 0
    for (let i = 5; i < 45; i++) for (let j = 5; j < 45; j++) if (siteIn('nature', i, j)?.kind === 'glade') glades++
    expect(glades / 1600).toBeGreaterThan(0.33)
    expect(glades / 1600).toBeLessThan(0.47)
  })
})

describe('what the crowds are made for', () => {
  it('every kind a world names is used, every mood has ground of its own, and moods change by degrees', () => {
    for (const id of WORLD_IDS) {
      const w = WORLDS[id]
      const seen = new Set<KindId>()
      const moods = w.ground.moods.map(() => 0)
      for (let cx = -24; cx < 24; cx++)
        for (let cz = -24; cz < 24; cz++) {
          for (const t of chunkOf(id, cx, cz).things) seen.add(t.kind)
          moods[Math.round(moodAt(w, cx * CHUNK, cz * CHUNK))]++
        }
      const named = new Set(w.layers.flatMap((l) => l.of.flatMap((o) => Object.keys(o) as KindId[])))
      for (const k of named) expect(seen.has(k), `${id}: ${k}`).toBe(true)
      for (const m of moods) expect(m / 48 ** 2, id).toBeGreaterThan(0.12)
      for (const l of w.layers) {
        expect(CHUNK % l.every).toBe(0)
        for (const o of l.of) expect(Object.values(o).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(1)
      }
      for (let k = 0; k < 400; k++) expect(Math.abs(moodAt(w, k * 7, -k * 3) - moodAt(w, k * 7 + 1, -k * 3))).toBeLessThan(0.2)
    }
  })

  it('the dice are even, and a field runs smoothly from 0 to 1', () => {
    let sum = 0
    for (let i = 0; i < 4000; i++) sum += roll(7, i - 2000, i * 3, 5)
    expect(sum / 4000).toBeCloseTo(0.5, 1)
    fc.assert(
      fc.property(fc.double({ min: -1e6, max: 1e6, noNaN: true }), fc.double({ min: -1e6, max: 1e6, noNaN: true }), (x, z) => {
        const v = field(3, x, z, 50, 1)
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
        expect(Math.abs(v - field(3, x + 0.5, z, 50, 1))).toBeLessThan(0.05)
      }),
    )
    for (const [k, row] of Object.entries(KINDS)) for (const b of row.blocks ?? []) expect(Math.hypot(b[0], b[1]) + b[2], k).toBeLessThanOrEqual(row.room + 0.1)
  })
})

describe('the chunks round you', () => {
  const made: string[] = []
  const counted = (id: WorldId, cx: number, cz: number) => {
    made.push(`${cx},${cz}`)
    return chunkOf(id, cx, cz)
  }

  it('are made one a frame, nearest first, all of them in the end; a walk over a border and back makes none twice', () => {
    made.length = 0
    const s = new Stream('nature', counted)
    s.update(5, 5)
    expect(made).toEqual(['0,0'])
    for (let i = 0; i < 60; i++) s.update(5, 5)
    expect(made.length).toBe((RING * 2 + 1) ** 2)
    expect(s.alive.length).toBe(made.length)
    expect(s.near().length).toBe(9)
    const v = s.version
    expect(s.update(6, 6)).toBe(false)
    expect(s.version).toBe(v)
    const side = RING * 2 + 1
    for (let i = 0; i < side + 2; i++) s.update(40, 5)
    expect(made.length).toBe(side ** 2 + side)
    s.update(5, 5)
    s.update(40, 5)
    expect(made.length).toBe(side ** 2 + side)
    // a long walk keeps no more than its share
    for (let x = 0; x < 3000; x += 4) s.update(x, 5)
    expect(s.kept).toBeLessThanOrEqual(110)
    // whatever stands within 96 m of you is there
    const [x, z] = [2990, 5]
    s.settle(x, z)
    for (let a = 0; a < 6.28; a += 0.1) expect(s.alive.some((c) => c.cx === cellOf(x + Math.cos(a) * 95, CHUNK) && c.cz === cellOf(z + Math.sin(a) * 95, CHUNK))).toBe(true)
  })

  it("the scene's origin follows you by whole chunks once you are far from it, and not before", () => {
    const o = { x: 0, z: 0 }
    expect(originFor(o, 900, -1200)).toBe(o)
    const next = originFor(o, RECENTRE + 5, 40)
    expect(next).toEqual({ x: RECENTRE, z: 32 })
    expect(originFor(next, RECENTRE + 5, 40)).toBe(next)
  })
})
