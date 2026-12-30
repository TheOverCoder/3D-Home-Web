import { describe, expect, it } from 'vitest'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import { IRON } from '../buildings/yard-kit'
import furniture from '../furniture/engine'
import { surprise, settled, type Engine } from './engine'
import { fitted, fittings } from './joins'
import { fitAll, usual, type Values } from './rows'
import { build, thingTris, type Thing } from './thing'
import { stepped, trial, worn } from './trial'
import { later, wear } from './wear'

// What is fitted where parts meet (joins.ts): whole things with it on, as made and years after, and nothing else changed.
// WIDE=1 looks at four times as many.

const WIDE = !!process.env.WIDE
const N = WIDE ? 160 : 40
const engines: Engine<Thing>[] = [buildings, yard, lines, furniture]
/** The same engine, all it makes fitted: no thing here gets more than this many triangles of it. */
const MOST = 1600
const dressed = (e: Engine<Thing>): Engine<Thing> => ({ ...e, most: e.most + MOST, make: (v, k) => fitted(e.make(v, k), k) })
/** What a check finds in the fitted things that it does not find in the bare ones (that is their own tests' to tell). */
const added = (e: Engine<Thing>, check: typeof worn, n: number) =>
  Array.from({ length: n }, (_, k) => check(dressed(e), 1, k + 1)).flatMap((bad, k) => {
    const was = bad.length ? new Set(check(e, 1, k + 1)) : null
    return bad.filter((x) => !was!.has(x))
  })
const one = (e: Engine<Thing>, set: Values, seed = 2) => e.make(settled(e, fitAll(e.rows, { ...usual(e.rows), ...set })), seed)
const all = (t: Thing) => JSON.stringify([t.size, t.solids, t.marks, t.sway, Object.entries(t.parts).map(([k, p]) => [k, p.is, p.shape, later(p.shape).falls.length])])
/** The boxes of what is fitted, a closed piece at a time (each is made of corners one after the other). */
const irons = (t: Thing) =>
  fittings(t)
    .filter((k) => k.endsWith('irons'))
    .map((k) => t.parts[k])

describe('what is fitted where parts meet', () => {
  for (const e of engines) {
    it(`${e.id}: whole with it on`, () => expect(added(e, trial, N)).toEqual([]), 240_000)
    it(`${e.id}: whole years after`, () => expect(added(e, worn, N / 2)).toEqual([]), 240_000)
    it(`${e.id}: whole with single steps done`, () => expect(added(e, stepped, WIDE ? 20 : 4)).toEqual([]), 240_000)
    it(`${e.id}: nothing else of it changes, and no draw is added`, () => {
      for (let k = 1; k <= N / 2; k++) {
        const t = e.make(surprise(e, k).values, k)
        const was = all(t)
        const f = fitted(t, k)
        expect(all(t), `${e.id} ${k}: what was given`).toBe(was)
        expect(fitted(f, k), `${e.id} ${k}: fitted once`).toBe(f)
        const own = Object.fromEntries(Object.entries(f.parts).filter(([n]) => !fittings(f).includes(n)))
        expect(all({ ...f, parts: own }), `${e.id} ${k}: its own`).toBe(was)
        if (f === t) continue
        expect(build(f).draws, `${e.id} ${k}: draws`).toBe(build(t).draws)
      }
    }, 240_000)
  }
  it('a thing with nothing to fit is itself', () => {
    for (let k = 1; k <= 20; k++) {
      const t = furniture.make(surprise(furniture, k).values, k)
      expect(fitted(t, k)).toBe(t)
    }
    const stone = one(yard, { kind: 'trough', form: '1', made: 'stone' })
    expect(fitted(stone, 1)).toBe(stone)
  })
  it('gates, troughs, carts and barn doors get iron, of the one iron there is; a beam on posts gets a knee', () => {
    for (const [e, set] of [
      [lines, { kind: 'picket', gate: 'small' }],
      [lines, { kind: 'ranch', gate: 'big' }],
      [yard, { kind: 'cart', form: 1 }],
      [yard, { kind: 'trough', form: 3, made: 'wood' }],
    ] as [Engine<Thing>, Values][]) {
      const got = irons(fitted(one(e, set), 1))
      expect(got.length, JSON.stringify(set)).toBe(1)
      const c = got[0].shape.c
      for (let v = 0; v < c.length; v += 3) expect(c[v] / c[v + 2]).toBeCloseTo(IRON[0] / IRON[2], 1)
    }
    expect(fittings(fitted(one(yard, { kind: 'pergola', form: 2 }), 1))).toContain('wood-knees')
  })
  it('what has iron or a post at its corner already gets no more', () => {
    expect(fittings(fitted(one(yard, { kind: 'compost', form: 1 }), 1))).toEqual([])
    expect(fittings(fitted(one(yard, { kind: 'planter', form: 1, made: 'wood' }), 1))).toEqual([])
    // (a planked door is made with its two straps)
    for (let k = 1; k <= 60; k++) {
      const { values } = surprise(buildings, k)
      if (values.door !== 'planks' || values.shutters !== 'none' || values.kind !== 'house') continue
      expect(fittings(fitted(buildings.make(values, k), k)), `house ${k}`).toEqual([])
    }
  })
  it('a strap goes where its shutter goes, and not before', () => {
    let seen = 0
    for (let k = 1; k <= 60 && seen < 4; k++) {
      const { values } = surprise(buildings, k)
      if (values.shutters === 'none') continue
      const t = buildings.make(values, k)
      const f = fitted(t, k)
      const [iron] = irons(f)
      if (!iron || iron.shape.i.length < 300) continue
      seen++
      // (as many falls as before, some with iron in them; the thing given knows of none of it)
      const falls = (q: Thing) => Object.values(q.parts).flatMap((p) => later(p.shape).falls.filter((l) => l.gone !== undefined))
      const mine = falls(f).filter((l) => l.bits.some((b) => b.shape === iron.shape))
      expect(mine.length).toBeGreaterThan(1)
      expect(falls(f).length).toBe(falls(t).length)
      expect(falls(t).some((l) => l.bits.some((b) => b.shape === iron.shape))).toBe(false)
      const last = Math.min(...mine.map((q) => q.gone!))
      if (last < 0.95) {
        const w = wear(f, 1, 1, k)
        expect(
          irons(w).reduce((n, p) => n + p.shape.i.length, 0),
          `house ${k}: some went with their shutters`,
        ).toBeLessThan(iron.shape.i.length)
      }
    }
    expect(seen).toBeGreaterThan(1)
  })
  it('it is little: under a twentieth of a house, a yard or a fence', () => {
    for (const e of [buildings, yard, lines]) {
      let [was, now] = [0, 0]
      for (let k = 1; k <= N; k++) {
        const t = e.make(surprise(e, k).values, k)
        was += thingTris(t)
        now += thingTris(fitted(t, k))
      }
      expect(now / was, e.id).toBeLessThan(1.05)
    }
  })
})
