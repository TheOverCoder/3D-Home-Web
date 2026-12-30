import { readFileSync } from 'node:fs'
import { beforeAll, expect, test, vi } from 'vitest'
import { TOOL_NAMES } from '../tools/engine'
import { dice } from '../base/dice'
import { read, surprise } from '../base/engine'
import { anyMix } from '../base/trial'
import { shapeOf } from '../../people/engine/people'
import { ACTS } from './acts'
import { readClips } from './clips'
import engine, { WAYS_OF } from './engine'
import { mannequin } from './figure'
import { bad, watch } from './watch.check'

// What movement owes, whoever moves and however: feet that stand do not slide and are not under the ground, joints go
// where joints go, nothing jumps, and the same recipe is the same movement.

// (whole crowds, frame by frame: some 10 s each alone, 40 s where CI measures what the tests run)
vi.setConfig({ testTimeout: 120_000 })

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
/** Anyone: small and tall, young and old, thin and heavy, in a skirt or not. */
const anyBody = (k: number) => {
  const d = dice(k).of('body')
  const age = d.pick([7, 9, 14, 25, 40, 60, 80])
  const height = age < 10 ? d.in(1.15, 1.35) : age < 16 ? d.in(1.45, 1.7) : d.in(1.5, 1.95)
  return mannequin(shapeOf({ height, age, frame: d(), weight: d.in(-0.6, 1), muscle: d.in(-0.3, 1) }), d.pick([0.1, 0.16, 0.24]), {})
}
test('anyone, however they walk', () => {
  const out: string[] = []
  for (let k = 1; k <= 120; k++) {
    const v = { ...(k % 2 ? surprise(engine, k).values : anyMix(engine, k)), act: 'none', rest: 'stand' }
    const d = dice(k).of('way')
    const mv = engine.make(v, k)
    const out1 = watch(anyBody(k), mv, 6, (t) => {
      // off, faster, round, and to a stop
      if (t === 0) mv.go(d.in(0.5, 1.4))
      if (t === 2) mv.go(d.in(0.8, 3.6), d.in(-1.2, 1.2))
      if (t === 4) mv.go(0)
    })
    out.push(...bad(`walk ${k}`, out1, 0.6))
  }
  expect(out).toEqual([])
})

test.each(['walk', 'run', 'stand', 'sit', 'floor', 'hand'] as const)('every way, by several bodies: %s', (kind) => {
  const out: string[] = []
  let k = 0
  for (const id of Object.keys(WAYS_OF[kind]))
    for (const n of [1, 2]) {
      k++
      const d = dice(k).of(kind)
      const rest = kind === 'sit' ? 'chair' : kind === 'floor' ? 'floor' : 'stand'
      const v = {
        ...anyMix(engine, k * 31 + n),
        walk: 'plain',
        run: 'plain',
        arms: 'free',
        [kind]: id,
        act: kind === 'hand' ? d.pick(['explain', 'wave', 'groove', 'hoe']) : 'none',
        rest,
        speed: 0,
        limp: 'no',
      }
      const mv = engine.make(engine.settle!(v), k)
      const fast = kind === 'run' ? d.in(2.6, 4) : d.in(0.7, 1.7)
      const w = watch(anyBody(k), mv, 4.5, (t) => {
        if (rest !== 'stand' || kind === 'hand') return
        // (up from standing, round a bend, and to a stop)
        if (t === 0.5) mv.go(fast)
        if (t === 2) mv.go(fast * 0.8, d.in(-1, 1))
        if (t === 3) mv.go(0)
      })
      out.push(...bad(`${kind} ${id} ${n}`, w, kind === 'hand' ? 0.75 : 0.6))
    }
  expect(out).toEqual([])
})
test('every act, by three bodies', () => {
  const out: string[] = []
  let k = 0
  for (const a of ACTS.values()) {
    k++
    const v = { ...anyMix(engine, k), act: a.id, rest: 'stand', speed: 0, limp: 'no' }
    const mv = engine.make(engine.settle!(v), k)
    const w = watch(anyBody(k), mv, Math.min(5, a.long + 1))
    // (a clip's own feet, as they were recorded: on the toes of a press-up they turn, ISSUES.md)
    out.push(...bad(a.id, w, 0.75, a.id === 'press' ? 0.03 : a.clip ? 0.015 : 0.01))
  }
  expect(out).toEqual([])
})

test('from anything to anything it glides', () => {
  const out: string[] = []
  const all = [...ACTS.keys()]
  for (let k = 1; k <= 90; k++) {
    const d = dice(k).of('from to')
    const mv = engine.make({ ...surprise(engine, k).values, act: 'none', rest: 'stand', speed: 0 }, k)
    const w = watch(anyBody(k + 100), mv, 6, (t) => {
      if (t > 0 && Math.abs(t * 1.25 - Math.round(t * 1.25)) < 1e-6) {
        mv.do(d.yes(0.8) ? d.pick(all) : null, { left: d.yes() })
        mv.go(d.yes() ? d.in(0.6, 1.6) : 0)
      }
    })
    // (going down to the floor in the middle of a step a foot may be let go of a moment late)
    out.push(...bad(`change ${k}`, w, 0.8, 0.025))
  }
  expect(out).toEqual([])
})

test('feet stand on uneven ground', () => {
  const out: string[] = []
  const floor = (x: number, z: number) => 0.06 * Math.sin(x * 2.1) + 0.07 * Math.sin(z * 1.7 + 1)
  for (let k = 1; k <= 8; k++) {
    const mv = engine.make({ ...surprise(engine, k).values, act: 'none', rest: 'stand', speed: 1.2 }, k)
    mv.floor = floor
    const w = watch(anyBody(k), mv, 5, undefined, floor)
    // (a sole is flat and the ground is not)
    if (w.under > 0.035) out.push(`ground ${k}: ${(w.under * 100).toFixed(1)} cm in`)
    if (w.slide > 0.02) out.push(`ground ${k}: slid ${(w.slide * 100).toFixed(1)}`)
  }
  expect(out).toEqual([])
})

test('the same recipe is the same movement, and goes to text and back', () => {
  for (let k = 1; k <= 12; k++) {
    const r = surprise(engine, k)
    const run = () => {
      const m = anyBody(k)
      const mv = engine.make(r.values, r.seed)
      for (let i = 0; i < 90; i++) mv.step(m, i / 60, 1 / 60)
      return [...mv.body.c, mv.place.x, mv.place.z]
    }
    expect(run()).toEqual(run())
    expect(read(engine, JSON.stringify(r))?.values).toEqual(r.values)
  }
})

test('what acts hold can be held', () => {
  for (const a of ACTS.values()) {
    expect(a.label, a.id).toMatch(/[א-ת]/)
    for (const h of a.holds ?? []) expect(TOOL_NAMES, a.id).toContain(h.what)
    if (a.instead) expect(ACTS.get(a.instead)?.clip, a.id).toBeUndefined()
    if (a.instead) expect(ACTS.has(a.instead), a.id).toBe(true)
    if (a.next) expect(ACTS.has(a.next), a.id).toBe(true)
  }
  expect(ACTS.size).toBeGreaterThan(120)
})

test('hands go where they are sent', () => {
  for (let k = 1; k <= 10; k++) {
    const m = anyBody(k)
    const mv = engine.make({ ...surprise(engine, k).values, act: 'none', rest: 'stand', speed: 0 }, k)
    const t = m.info.tall
    const to: [number, number, number] = [-0.12 * t, 0.95 * t, 0.42 * t]
    mv.reach('R', to)
    for (let i = 0; i < 90; i++) mv.step(m, i / 60, 1 / 60)
    const p = mv.body.palm
    expect(Math.hypot(p[3] * t - to[0], p[4] * t - to[1], p[5] * t - to[2])).toBeLessThan(0.03)
  }
})
