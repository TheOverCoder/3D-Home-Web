import { expect, test } from 'vitest'
import { ACTS } from './acts'
import { actOf, idles, readWays, waysFor, waysIn, WAY_KINDS, WAYS_OF } from './engine'
import { ALSO, ownAct, type Way } from './ways'
import engine from './engine'
import { usual } from '../base/rows'
import { surprise } from '../base/engine'

const SEEDS = Array.from({ length: 1500 }, (_, k) => k * 7919 + 3)

test('everything a way is made of is there', () => {
  for (const [id, l] of Object.entries(ALSO)) for (const a of [id, ...l]) expect(ACTS.has(a), a).toBe(true)
  for (const l of [WAYS_OF.stand, WAYS_OF.sit]) for (const [id, w] of Object.entries(l)) if ('as' in w && w.as) expect(ACTS.has(w.as), `${id}: ${w.as}`).toBe(true)
  for (const w of Object.values(WAYS_OF.hand)) if (w.free) expect(ACTS.has(w.free), w.free).toBe(true)
  // (and every row of the engine offers them all)
  for (const k of WAY_KINDS) expect((engine.rows.find((r) => r.key === k) as { options: [string, string][] }).options.map(([id]) => id)).toEqual(Object.keys(WAYS_OF[k]))
})
test('each has their own, always the same, fit for their age, and no way is everyone’s', () => {
  for (const age of [8, 30, 75]) {
    const count = Object.fromEntries(WAY_KINDS.map((k) => [k, {} as Record<string, number>]))
    for (const s of SEEDS) {
      const w = waysFor(s, { age, frame: s % 2 })
      expect(waysFor(s, { age, frame: s % 2 })).toEqual(w)
      for (const k of WAY_KINDS) {
        const id = w[k] ?? 'plain'
        const row = (WAYS_OF[k] as Record<string, Way>)[id]
        expect(row && age >= (row.from ?? 0) && age <= (row.to ?? 200), `${age}: ${k} ${id}`).toBe(true)
        count[k][id] = (count[k][id] ?? 0) + 1
      }
      // (what they do is by their age too)
      for (const a of Object.keys(ALSO)) expect(ACTS.has(ownAct(a, w.seed!, age))).toBe(true)
    }
    for (const k of WAY_KINDS) {
      expect(Object.keys(count[k]).length, `${age}: ${k}`).toBeGreaterThan(k === 'floor' ? 2 : k === 'walk' || k === 'run' ? 6 : 3)
      expect(Math.max(...Object.values(count[k])) / SEEDS.length, `${age}: ${k}`).toBeLessThan(k === 'walk' || k === 'run' ? 0.4 : 0.6)
    }
  }
})
test('one thing asked of many is done in several ways, and only where it can be', () => {
  const done = new Set(SEEDS.slice(0, 200).map((s) => actOf('wave', { seed: (s % 9999) + 1 })))
  expect(done.size).toBeGreaterThan(5)
  for (const id of Object.keys(ALSO))
    for (const rest of ['stand', 'chair', 'floor', 'lie'] as const)
      for (let seed = 1; seed < 60; seed++) {
        const own = ACTS.get(actOf(id, { seed }, 30, rest))!
        expect([!!own.upper, own.rest]).toEqual([!!ACTS.get(id)!.upper, ACTS.get(id)!.rest])
      }
  expect(actOf('wave', undefined)).toBe('wave')
})
test('as text and back, and nothing that is not known', () => {
  const w = waysFor(77, { age: 40 })
  expect(readWays(JSON.parse(JSON.stringify(w)))).toEqual(w)
  expect(readWays({ walk: 'constructor', run: 3, sit: 'back', seed: 1e9 })).toEqual({ sit: 'back', seed: 9999 })
  expect(readWays('x')).toBeUndefined()
  expect(readWays({ walk: 'no such' })).toBeUndefined()
})
test('styles walk and run as they are', () => {
  for (const s of engine.styles) {
    const went = new Set<string>()
    for (let k = 0; k < 40; k++) {
      const { values } = surprise(engine, k, { style: s.id })
      expect((s.set.walk as { any: string[] }).any).toContain(values.walk)
      expect((s.set.run as { any: string[] }).any).toContain(values.run)
      went.add(`${values.walk} ${values.run}`)
    }
    expect(went.size, s.id).toBeGreaterThan(3)
  }
})
test('the small things one does are their own', () => {
  const v = { ...usual(engine.rows), ...waysIn() }
  const tops = [1, 2, 3, 4, 5, 6].map((seed) => {
    const n: Record<string, number> = {}
    for (let k = 0; k < 300; k++) {
      const a = idles(v, seed, k)
      if (a) n[a] = (n[a] ?? 0) + 1
    }
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]
  })
  expect(new Set(tops).size).toBeGreaterThan(2)
})
