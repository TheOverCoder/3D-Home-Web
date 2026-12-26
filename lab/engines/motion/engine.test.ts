import { readFileSync } from 'node:fs'
import { Quaternion, Vector3 } from 'three'
import { beforeAll, expect, test } from 'vitest'
import { TOOL_NAMES } from '../tools/engine'
import { dice } from '../base/dice'
import { read, surprise } from '../base/engine'
import { anyMix } from '../base/trial'
import { shapeOf } from '../../people/engine/people'
import { ACTS } from './acts'
import { readClips } from './clips'
import engine from './engine'
import { B, LEG, mannequin, type Mannequin } from './figure'
import { LIMITS } from './solve'
import type { Mover } from './mover'
import { strands, Swinging, type Bump } from './swing'

// What movement owes, whoever moves and however: feet that stand do not slide and are not under the ground, joints go
// where joints go, nothing jumps, and the same recipe is the same movement.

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
const NAMES = Object.keys(B) as (keyof typeof B)[]
type Seen = { slide: number; under: number; jump: number; where: string; bend: number }
/** Runs it and finds the worst of everything. `each`: called before every frame. */
function watch(m: Mannequin, mv: Mover, seconds: number, each?: (t: number) => void, floor?: (x: number, z: number) => number): Seen {
  const worst: Seen = { slide: 0, under: 0, jump: 0, where: '', bend: 0 }
  const was = NAMES.map(() => new Quaternion())
  const drift = [new Vector3(), new Vector3()]
  const last = [0, 1].map(() => ({ heel: new Vector3(), toe: new Vector3(), down: false }))
  const [heel, toe] = [new Vector3(), new Vector3()]
  const n = Math.round(seconds * 60)
  for (let i = 0; i < n; i++) {
    each?.(i / 60)
    mv.step(m, i / 60, 1 / 60)
    m.root!.updateMatrixWorld(true)
    for (const [k, b] of NAMES.entries()) {
      const q = m.bones[b].quaternion
      const sum = q.x + q.y + q.z + q.w
      if (!Number.isFinite(sum)) throw new Error(`${b}: not a number at ${(i / 60).toFixed(2)}`)
      const an = was[k].angleTo(q)
      if (i > 1 && an > worst.jump) [worst.jump, worst.where] = [an, `${b} at ${(i / 60).toFixed(2)} of ${mv.act?.id}`]
      was[k].copy(q)
    }
    const f = mv.figure
    for (const s of [0, 1] as const) {
      const bone = m.bones[s ? 'ankleR' : 'ankleL'] as unknown as { matrixWorld: never }
      heel.set(0, -f.ankle, -f.heel).applyMatrix4(bone.matrixWorld)
      toe.set(0, -f.ankle, f.toe).applyMatrix4(bone.matrixWorld)
      const g = (p: Vector3) => (floor ? floor(p.x, p.z) : 0)
      worst.under = Math.max(worst.under, g(heel) - heel.y, g(toe) - toe.y)
      const at = mv.foot(s)
      const l = last[s]
      if (at.down && l.down) {
        // (what stands is the edge it rolls on: the lower one)
        const [a, b] = heel.y < toe.y ? [heel, l.heel] : [toe, l.toe]
        drift[s].x += a.x - b.x
        drift[s].z += a.z - b.z
        worst.slide = Math.max(worst.slide, Math.hypot(drift[s].x, drift[s].z))
      } else drift[s].set(0, 0, 0)
      l.down = at.down
      l.heel.copy(heel)
      l.toe.copy(toe)
      // a knee bends back and only back
      const c = mv.body.c
      const kn = 2 * Math.atan2(c[LEG[s][1] * 4], c[LEG[s][1] * 4 + 3])
      if (kn < -0.02 || kn > LIMITS.knee + 0.02) worst.bend = Math.max(worst.bend, Math.abs(kn))
    }
  }
  return worst
}
const bad = (name: string, w: Seen, jump: number, slide = 0.01) => [
  ...(w.slide > slide ? [`${name}: a standing foot slid ${(w.slide * 100).toFixed(1)} cm`] : []),
  ...(w.under > 0.006 ? [`${name}: a foot ${(w.under * 100).toFixed(1)} cm under the ground`] : []),
  ...(w.jump > jump ? [`${name}: jumped ${w.jump.toFixed(2)} (${w.where})`] : []),
  ...(w.bend ? [`${name}: a knee at ${w.bend.toFixed(2)}`] : []),
]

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

test('every act, by three bodies', () => {
  const out: string[] = []
  let k = 0
  for (const a of ACTS.values()) {
    k++
    const v = { ...anyMix(engine, k), act: a.id, rest: 'stand', speed: 0, limp: 'no' }
    const mv = engine.make(engine.settle!(v), k)
    const w = watch(anyBody(k), mv, Math.min(5, a.long + 1))
    // (a clip's own feet, as they were recorded)
    out.push(...bad(a.id, w, 0.75, a.clip ? 0.015 : 0.01))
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

test('what swings is steady at any frame rate, and stays out of the body', () => {
  const list = [0, 1, 2].map((s) => ({ bone: 0, stiff: 0.15 + 0.3 * s, points: [0, 1, 2, 3, 4].map((i) => [0.05 * (s - 1), 0.1 - i * 0.09, -0.1] as [number, number, number]) }))
  const bump: Bump = { bone: 0, a: [0, -0.1, 0], b: [0, -0.4, 0], r: 0.09 }
  const ends: number[][] = []
  for (const fps of [20, 30, 60, 120]) {
    const w = new Swinging(strands(list, { ring: true }), [bump])
    const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    let far = 0
    for (let i = 0; i <= fps * 6; i++) {
      const t = i / fps
      // running, shaking the head, and then still
      const on = t < 3 ? 1 : 0
      const a = on * 0.6 * Math.sin(t * 9)
      ;[m[0], m[2], m[8], m[10]] = [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)]
      m[13] = 1.5 + on * 0.05 * Math.abs(Math.sin(t * 11))
      m[14] = Math.min(t, 3) * 3
      w.step([m], 1 / fps)
      for (let p = 0; p < w.at.length; p += 3) {
        const [x, y, z] = [w.at[p] - m[12], w.at[p + 1] - m[13], w.at[p + 2] - m[14]]
        if (!Number.isFinite(x + y + z)) throw new Error('not a number')
        far = Math.max(far, Math.hypot(x, y, z))
        if (i % 7 === 0 && y < -0.1 && y > -0.4) expect(Math.hypot(x, z)).toBeGreaterThan(0.06)
      }
    }
    expect(far).toBeLessThan(0.75)
    ends.push([...w.at].map((x, i) => x - m[12 + (i % 3)]))
    const before = [...w.at]
    for (let i = 0; i < fps; i++) w.step([m], 1 / fps)
    expect(Math.max(...before.map((x, i) => Math.abs(x - w.at[i])))).toBeLessThan(0.004)
  }
  // it comes to rest in the same place whatever the frames were
  for (const e of ends) expect(Math.max(...e.map((x, i) => Math.abs(x - ends[0][i])))).toBeLessThan(0.01)
})
