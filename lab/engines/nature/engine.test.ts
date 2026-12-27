import { describe, expect, it } from 'vitest'
import { checkPieces } from '../../../src/lib/sculpt'
import { structurePieces } from '../../../src/models/structures'
import { read, surprise } from '../base/engine'
import { thingTris } from '../base/thing'
import { anyMix, trial, wrong } from '../base/trial'
import nature, { grow } from './engine'
import { fromKeep, HEADROOM, land, landGround, planLand, stageLand, type Keep, type LandPlan } from './land'
import { HEROES, LAND_STYLES, LOWS, WOODS } from './land.rows'
import { KINDS, STYLES, kindOf } from './rows'

const CEILING: Record<string, number> = { tree: 3500, bush: 900, flower: 500, rock: 500 }

describe('one plant or stone', () => {
  it('makes whole things, any of them', () => {
    expect(trial(nature, 44)).toEqual([])
  })
  it('keeps every kind under its own ceiling and in three draws', () => {
    const over: string[] = []
    for (let k = 1000; k < 1160; k++)
      for (const v of [surprise(nature, k).values, anyMix(nature, k)]) {
        const t = nature.make(v, k)
        const n = thingTris(t)
        if (n > (CEILING[v.kind as string] ?? nature.most) || Object.keys(t.parts).length > 3) over.push(`${v.kind as string} ${k}: ${n} in ${Object.keys(t.parts).length}`)
      }
    expect(over).toEqual([])
  })
  it('has styles of every kind', () => {
    for (const [kind] of KINDS) expect(STYLES.filter((s) => kindOf(s) === kind).length, kind).toBeGreaterThanOrEqual(2)
  })
  it('has no bough that ends in the air without leaves, unless it is a bare or a dead one', () => {
    for (let k = 1; k < 26; k++) {
      const r = surprise(nature, k, { style: ['oak', 'maple', 'sycamore', 'olive', 'birch'][k % 5] })
      const t = grow({ ...r.values, dead: 0, bare: false }, r.seed)
      const [wood, leaves] = [t.parts.wood.shape, t.parts.leaves.shape]
      // the wood stays inside the box of the leaves above where they begin, and never goes over their top
      const box = (p: ArrayLike<number>, from = -Infinity) => {
        const b = [Infinity, -Infinity, -Infinity, Infinity, -Infinity]
        for (let i = 0; i < p.length; i += 3)
          if (p[i + 1] >= from) [b[0], b[1], b[2], b[3], b[4]] = [Math.min(b[0], p[i]), Math.max(b[1], p[i]), Math.max(b[2], p[i + 1]), Math.min(b[3], p[i + 2]), Math.max(b[4], p[i + 2])]
        return b
      }
      const l = box(leaves.p)
      const w = box(wood.p, t.size[1] * 0.45)
      expect([w[0] >= l[0], w[1] <= l[1], w[2] <= l[2], w[3] >= l[3], w[4] <= l[4]], `${r.style} ${k}`).toEqual([true, true, true, true, true])
    }
  })
  it('has a season and an age, and is whole in every one', () => {
    for (const style of ['oak', 'cherry', 'apple', 'birch']) {
      const r = surprise(nature, 7, { style })
      const as = (set: object) => grow({ ...r.values, season: 'usual', life: 'grown', fallen: 0, ...set }, r.seed)
      const usual = as({})
      // (no leaves: the wood is most of it)
      const winter = as({ season: 'bare' })
      const share = (t: typeof usual) => (t.parts.leaves?.shape.triangles() ?? 0) / thingTris(t)
      expect(share(winter), style).toBeLessThan(share(usual))
      expect(as({ life: 'sapling' }).size[1], style).toBeLessThan(usual.size[1] * 0.8)
      for (const season of ['spring', 'summer', 'autumn', 'bare', 'snow'])
        for (const life of ['sapling', 'old']) expect(wrong(`${style} ${season} ${life}`, as({ season, life, fallen: 0.6 }), nature.most)).toEqual([])
    }
  })
  it('is the same plant with less in it when it is seen from far', () => {
    for (let k = 1; k < 60; k++) {
      const r = surprise(nature, k)
      const [near, far] = [grow(r.values, r.seed), grow(r.values, r.seed, 0.2)]
      expect(thingTris(far), r.style).toBeLessThanOrEqual(thingTris(near))
      expect(Math.abs(far.size[1] / near.size[1] - 1), `${r.style} ${k}`).toBeLessThan(0.3)
      expect(wrong(`${r.style} ${k}`, far, nature.most)).toEqual([])
    }
  })
})

const plans = LAND_STYLES.map((s, i) => planLand(surprise(land, i + 60, { style: s.id }).values, i + 60))
const everyPlace = (p: LandPlan) => p.plants.flatMap((q) => q.places.map((e) => ({ q, e })))

describe('a piece of land', () => {
  it('knows every family of plants its rows name', () => {
    const ids = new Set(STYLES.map((s) => s.id))
    const named = [
      ...Object.values(WOODS).flat(),
      ...Object.values(HEROES).flatMap((h) => h.trees),
      ...Object.values(LOWS).flatMap((l) => Object.values(l).flatMap((q) => (Array.isArray(q) ? (q as unknown[]).filter((a) => typeof a === 'string') : []))),
    ] as string[]
    expect(named.length).toBeGreaterThan(40)
    expect(named.filter((n) => !ids.has(n))).toEqual([])
  })
  it('plants nothing on a path, and in the water only what lives there', () => {
    const bad: string[] = []
    for (const p of plans)
      for (const { q, e } of everyPlace(p)) {
        const [x, , z] = e.at
        const w = p.water(x, z)
        if (p.path(x, z) < 0) bad.push(`${q.recipe.style} on a path, land ${p.seed}`)
        if (q.layer === 'water' ? !w || w.d > 0 : q.layer !== 'shore' && w && w.d < 0) bad.push(`${q.recipe.style} by the water's edge, land ${p.seed}`)
        if (Math.abs(x) > p.half[0] || Math.abs(z) > p.half[1]) bad.push(`${q.recipe.style} off land ${p.seed}`)
      }
    expect(bad).toEqual([])
    expect(plans.reduce((a, p) => a + everyPlace(p).length, 0)).toBeGreaterThan(plans.length * 40)
  })
  it('hangs no bough over a path lower than a head, but for what a keep brings its path to', () => {
    for (const p of plans)
      for (const { q, e } of everyPlace(p)) {
        if (q.layer !== 'tree') continue
        const gap = p.path(e.at[0], e.at[2])
        q.low.forEach((h, k) => expect(((k + 1) / 2) * e.size < gap || h * e.size > HEADROOM, `${q.recipe.style} over a path, land ${p.seed}`).toBe(true))
      }
  })
  it('has one thing the eye goes to in nearly every land', () => {
    const asked = plans.filter((p) => p.values.focus !== 'none')
    expect(asked.filter((p) => p.focus).length).toBeGreaterThanOrEqual(Math.floor(asked.length * 0.8))
    for (const p of asked) if (p.focus) expect(p.plants.some((q) => q.hero && q.places.some((e) => Math.hypot(e.at[0] - p.focus!.x, e.at[2] - p.focus!.z) < 0.01))).toBe(true)
  })
  it('is drawn to walk in under 90,000 triangles, every plant still there', () => {
    for (const k of [2, 11, 17]) {
      const p = planLand(surprise(land, k, { style: LAND_STYLES[k].id }).values, k)
      const s = stageLand(p, { eye: [0, p.half[1] * 0.8], most: 90000 })
      expect(s.tris, LAND_STYLES[k].id).toBeLessThanOrEqual(90000)
      const drawn = s.plants.reduce((a, q) => a + (q.meshes[0]?.count ?? 0), 0)
      expect(drawn).toBe(everyPlace(p).length)
    }
  })
  it('stands everything in its ground: at a corner of the mesh and between, `at` is the drawn height', () => {
    for (const p of plans.slice(0, 6)) {
      const g = landGround(p).ground.shape
      for (let k = 0; k < g.i.length; k += 3 * 37) {
        const c = [0, 1, 2].map((j) => (g.p[g.i[k] * 3 + j] + g.p[g.i[k + 1] * 3 + j] + g.p[g.i[k + 2] * 3 + j]) / 3)
        expect(Math.abs(p.at(c[0], c[2]) - c[1])).toBeLessThan(0.002)
      }
      for (const { q, e } of everyPlace(p)) if (q.layer !== 'water') expect(e.at[1]).toBeLessThanOrEqual(p.at(e.at[0], e.at[2]) + 0.001)
    }
  })
  it('plans the same land twice, and another from another seed', () => {
    const v = surprise(land, 5).values
    const flat = (p: LandPlan) => JSON.stringify([[...p.high], p.plants, p.paths, p.crossings])
    expect(flat(planLand(v, 5))).toBe(flat(planLand(v, 5)))
    expect(flat(planLand(v, 6))).not.toBe(flat(planLand(v, 5)))
  })
  it('keeps a place free: level, dry, with nothing in it and a path to its door', () => {
    for (let k = 0; k < LAND_STYLES.length; k += 2) {
      const v = { ...surprise(land, k + 9, { style: LAND_STYLES[k].id }).values, landWide: 34, landDeep: 34 }
      const keep: Keep = { x: 5, z: -4, half: [3.5, 2.5], turn: 0.4, door: [5, 1] }
      const p = planLand(v, k + 9, [keep])
      const mid = p.at(keep.x, keep.z)
      // (and no water stands over it)
      const wet = p.water(keep.x, keep.z)
      if (wet && wet.d < 6) expect(mid, `${LAND_STYLES[k].id} is under its water`).toBeGreaterThan(wet.level)
      for (let i = -3; i <= 3; i++)
        for (let j = -2; j <= 2; j++) {
          const [c, s] = [Math.cos(0.4), Math.sin(0.4)]
          const [x, z] = [keep.x + i * c + j * s, keep.z - i * s + j * c]
          expect(Math.abs(p.at(x, z) - mid), `${LAND_STYLES[k].id} is not level`).toBeLessThan(0.02)
          expect(p.underfoot(x, z)).toBe('kept')
          expect(p.free(x, z)).toBe(false)
        }
      for (const { q, e } of everyPlace(p)) expect(fromKeep(keep, e.at[0], e.at[2]), `${q.recipe.style} in a kept place`).toBeGreaterThan(0)
      expect(p.path(5, 1), `${LAND_STYLES[k].id} has no path to the door`).toBeLessThan(0.6)
    }
  })
  it('draws a whole ground: its sides closed, its bridges on both banks', () => {
    for (let k = 1; k < 9; k++) {
      const p = planLand(k % 2 ? anyMix(land, k) : surprise(land, k).values, k)
      const ground = Math.min(...p.high) - 1
      const parts = landGround(p, ground)
      const open = Object.entries(parts).flatMap(([n, p]) => (p.material?.doubleSided ? [n] : []))
      expect(checkPieces(`land ${k}`, structurePieces(parts), { ground, open }).map((i) => `${i.kind} ${i.where} ${i.gap.toFixed(3)}`)).toEqual([])
    }
  })
  it('makes one model of it under its ceiling, whole, and the same from its text', () => {
    for (let k = 1; k < 5; k++) {
      const r = surprise(land, k)
      expect(read(land, JSON.stringify(r))?.values).toEqual(r.values)
      const n = thingTris(land.make(r.values, k))
      expect(n).toBeGreaterThan(4000)
      expect(n).toBeLessThanOrEqual(land.most)
    }
    // (every piece of a small one: thousands of them, so one is enough here)
    const v = { ...surprise(land, 3, { style: 'stream' }).values, landWide: 12, landDeep: 12, trees: 0.3, bushes: 0.2, flowers: 0.15, tufts: 0.1 }
    expect(wrong('small', land.make(v, 3), land.most)).toEqual([])
  }, 20000)
})
