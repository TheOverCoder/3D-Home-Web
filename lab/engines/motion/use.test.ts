import { readFileSync } from 'node:fs'
import { Quaternion } from 'three'
import { beforeAll, expect, test, vi } from 'vitest'
import { TOOL_NAMES, toolOf } from '../tools/engine'
import { surprise } from '../base/engine'
import { shapeOf } from '../../people/engine/people'
import { forHand } from '../../people/engine/hold'
import { ACTS } from './acts'
import { readClips } from './clips'
import engine, { carryOf, mannerOf, pair, PAIRS, workOf, type What } from './engine'
import { B, mannequin, type Mannequin } from './figure'
import { Mover } from './mover'

// What people do with things and with each other: every tool has a way to be carried, hands are where the work is, two who
// meet do meet, and ten who do one thing do it each in their own way.

// (whole crowds, frame by frame: some 10 s each alone, 40 s where CI measures what the tests run)
vi.setConfig({ testTimeout: 120_000 })

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const SIZES = {
  man: { height: 1.78, age: 30, frame: 1, weight: 0, muscle: 0.2 },
  woman: { height: 1.62, age: 30, frame: 0.2, weight: 0, muscle: 0 },
  child: { height: 1.15, age: 7, frame: 0.5, weight: 0, muscle: 0 },
  big: { height: 1.95, age: 40, frame: 1, weight: 1, muscle: 0.4 },
}
type Size = keyof typeof SIZES
const body = (s: Size) => mannequin(shapeOf(SIZES[s]), 0.1, {})
const NAMES = Object.keys(B) as (keyof typeof B)[]

test('every tool is carried, and what works with it is an act', () => {
  for (const what of TOOL_NAMES) {
    const c = ACTS.get(carryOf(what))
    expect(c?.upper, `${what} is carried by ${carryOf(what)}`).toBeTruthy()
    expect(c?.stays, what).toBeFalsy()
    const u = workOf(what)
    if (u) expect(ACTS.has(u), `${what} is used by ${u}`).toBe(true)
    // (its two hands are as far apart as it is wide, and one hand is not asked for two)
    const held = toolOf(what, 2)
    if (held.both) expect(c?.holds?.[0].hand, what).toBe('both')
  }
  expect(TOOL_NAMES.filter((w) => workOf(w) === null).length).toBeLessThan(10)
})

test.each(['man', 'child', 'big'] as const)('hands are where the work is: %s', (s) => {
  const out: string[] = []
  const m = body(s)
  const tools = new Map(TOOL_NAMES.map((w) => [w, forHand(toolOf(w, 2), m.info.tall)]))
  for (const a of ACTS.values()) {
    const mv = new Mover({}, 2)
    mv.meet(m)
    // (what is nearer to them than a basin is as near as they have it: a counter over the knees of who sits at it)
    if (a.needs?.far && a.needs.far < 0.3) mv.before(undefined, a.needs.far)
    const what = a.holds?.[0].what
    if (what) mv.has(tools.get(what)!, what)
    mv.do(a.id, { left: false })
    let [far, at] = [0, 0]
    const n = 45 + Math.min(80, a.long * 30)
    for (let i = 0; i < n; i++) {
      mv.step(m, i / 30, 1 / 30)
      if (mv.act !== a) break
      for (const h of [0, 1] as const) if (mv.miss(h) > far) [far, at] = [mv.miss(h), mv.through]
    }
    if (far > 0.06) out.push(`${a.id}: a hand ${(far * 100).toFixed(1)} cm off at ${at.toFixed(2)}`)
  }
  expect(out).toEqual([])
})

/** Where a hand is, in the world. */
const palm = (mv: Mover, s: number) => {
  const { palm: p } = mv.body
  const { x, y, z, yaw } = mv.place
  const [sn, k, t] = [Math.sin(yaw), Math.cos(yaw), mv.figure.tall]
  return [x + (p[s * 3] * k + p[s * 3 + 2] * sn) * t, y + p[s * 3 + 1] * t, z + (p[s * 3 + 2] * k - p[s * 3] * sn) * t]
}
test('two who meet do meet, whatever their sizes', () => {
  const out: string[] = []
  const pairs: [Size, Size][] = [['man', 'woman'], ['man', 'child'], ['child', 'big'], ['child', 'child'], ['big', 'big']] // prettier-ignore
  for (const what of Object.keys(PAIRS) as What[])
    for (const [x, y] of pairs) {
      const one = (s: Size, k: number) => ({ person: body(s), mover: new Mover(mannerOf(surprise(engine, k).values), k) })
      const [a, b] = [one(x, 1), one(y, 2)]
      const p = pair(a, b, what, { x: 1, z: 2, yaw: 0.4 })
      if (what === 'walk') a.mover.go(1.1)
      let [far, met] = [0, 0]
      for (let i = 0; i < 400 && !p.done; i++) {
        if (i === 150 && what === 'walk') a.mover.go(1.2, 0.5)
        if (i === 300) p.end()
        p.step(i / 60, 1 / 60)
        if (p.done) break
        for (const o of [a, b])
          for (const s of [0, 1]) {
            const h = o.mover.meets[s]
            if (!h || h.w < 0.995) continue
            met++
            const q = palm(o.mover, s)
            far = Math.max(far, Math.hypot(h.at[0] - q[0], h.at[1] - q[1], h.at[2] - q[2]))
          }
      }
      if (far > 0.04 || met < 8 || !p.done) out.push(`${what}, ${x} and ${y}: ${(far * 100).toFixed(1)} cm, met ${met}, ${p.done}`)
      if (what === 'walk' && Math.hypot(a.mover.place.x - 1, a.mover.place.z - 2) < 3) out.push('they did not walk')
    }
  expect(out).toEqual([])
})

/** All the turns of a body, as one list. */
const pose = (m: Mannequin) => NAMES.map((b) => m.bones[b].quaternion.clone())
const apart = (a: Quaternion[], b: Quaternion[]) => Math.max(...a.map((q, i) => q.angleTo(b[i])))
test('ten people who do one thing do it each in their own way', () => {
  for (const id of ['hoe', 'clap', 'knead', 'phone', 'sit', 'wave', 'eat', 'sweep']) {
    if (!ACTS.has(id)) continue
    const shown = Array.from({ length: 10 }, (_, k) => {
      const m = body('man')
      const mv = new Mover({}, k + 1)
      mv.do(id)
      const seen: Quaternion[][] = []
      for (let i = 0; i < 240; i++) {
        mv.step(m, i / 60, 1 / 60)
        if (i > 120 && i % 12 === 0) seen.push(pose(m))
      }
      return seen
    })
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < i; j++) {
        const far = shown[i].reduce((s, p, n) => s + apart(p, shown[j][n]), 0) / shown[i].length
        expect(far, `${id}: ${i} and ${j}`).toBeGreaterThan(0.09)
      }
  }
})

test('a manner that is changed on the way is glided to', () => {
  const [a, b] = [mannerOf(surprise(engine, 3).values), mannerOf(surprise(engine, 11).values)]
  for (const go of [0, 1.3]) {
    const m = body('woman')
    const mv = new Mover({ ...a }, 4)
    mv.go(go)
    let [was, far] = [pose(m), 0]
    for (let i = 0; i < 300; i++) {
      // (a slider that runs from end to end and back)
      if (i > 60 && i % 20 === 0) Object.assign(mv.manner, i % 40 ? b : a)
      mv.step(m, i / 60, 1 / 60)
      const now = pose(m)
      if (i > 1) far = Math.max(far, apart(now, was))
      was = now
    }
    expect(far).toBeLessThan(0.35)
  }
})
