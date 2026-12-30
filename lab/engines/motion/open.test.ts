import { readFileSync } from 'node:fs'
import { Vector3, type Object3D } from 'three'
import { beforeAll, expect, test } from 'vitest'
import { fist } from '../../people/engine/hold'
import { shapeOf } from '../../people/engine/people'
import type { Person } from '../../people/engine/assemble'
import { usual } from '../base/rows'
import type { Mark } from '../base/thing'
import { surprise } from '../base/engine'
import furniture, { kindOf } from '../furniture/engine'
import { ajar } from '../furniture/doors'
import { readClips } from './clips'
import engine from './engine'
import { mannequin } from './figure'
import { ACTS } from './acts'
import { pieceFor } from './needs'
import { CLEAR, clearOf, handleAt, handleOf, Opener, Swung, type Handle } from './open'

// Whoever opens a door has the hand on its handle all the way it goes, and stands out of the door's way.

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const WHO = {
  'a tall man': { height: 1.92, age: 35, frame: 0.95, weight: 0.1, muscle: 0.6 },
  'a small woman': { height: 1.5, age: 30, frame: 0.05, weight: -0.3, muscle: 0 },
  'a child': { height: 1.15, age: 7, frame: 0.4, weight: 0, muscle: 0 },
}
/** The handle of a piece's handiest door, the piece standing at the middle of the floor (a wall's cupboards hang). */
function handleFor(kind: string, look: string): Handle {
  // (the first of these with a drawer, where a drawer is asked for: a kitchen's units are thrown)
  for (let seed = 5; ; seed++) {
    const v = { ...surprise(furniture, seed, { style: look }).values, kind, wide: 0.5, deep: 0.5, tall: 0.5 }
    const all = (furniture.make(v, seed).marks ?? []).filter((q) => q.kind === 'handle' && q.moves && (kind !== 'counter' || 'slide' in q.moves))
    const m = all.sort((p, q) => Math.abs(p.at[1] - 0.95) - Math.abs(q.at[1] - 0.95))[0]
    if (m) return lifted(kind, ajar(v, seed, m.opens)!.handle)
  }
}
function lifted(kind: string, mark: Mark): Handle {
  const made = { handle: mark }
  const up = kindOf(kind).hang ?? 0
  const h = handleOf(made.handle)!
  const lift = (v: [number, number, number]): [number, number, number] => [v[0], v[1] + up, v[2]]
  return { ...h, at: lift(h.at), inside: h.inside && lift(h.inside), moves: 'hinge' in h.moves ? { ...h.moves, hinge: lift(h.moves.hinge) } : h.moves }
}
const CASES = (Object.keys(WHO) as (keyof typeof WHO)[]).flatMap((who) => ['fridge', 'counter', 'cupboards', 'chest'].map((kind) => [who, kind] as const))
test.each(CASES)('%s opens the %s with the hand on its handle, out of its way', (who, kind) => {
  const h0 = handleFor(kind, 'rustic')
  const m = mannequin(shapeOf(WHO[who]), 0.12, {})
  const mv = engine.make({ ...usual(engine.rows), age: WHO[who].age, act: 'none', rest: 'stand', speed: 0 }, 3)
  mv.meet(m)
  const o = new Opener(mv, h0)
  // (a child does not get to a cupboard on the wall, and does not try)
  const h = o.handle
  mv.put(o.at.x, o.at.z, o.at.yaw)
  let [off, near, open, took, held] = [0, Infinity, 0, 0, 0]
  const at = new Vector3()
  for (let i = 0; i < 60 * 12; i++) {
    o.tick(1 / 60)
    mv.step(m, i / 60, 1 / 60)
    m.root.updateWorldMatrix(true, true)
    open = Math.max(open, o.k)
    if (o.has) took = 1
    if (o.holds && (o.step === 'pull' || o.step === 'push')) {
      held++
      const f = fist(m as unknown as Person, o.at.hand, { thick: h.thick })
      at.copy(f.at).applyMatrix4((m.bones[`wrist${o.at.hand}`] as unknown as Object3D).matrixWorld)
      const to = handleAt(h, o.k)
      const d = Math.hypot(at.x - to[0], at.y - to[1], at.z - to[2])
      off = Math.max(off, d)
    }
    ;(m.bones.hips as unknown as Object3D).getWorldPosition(at)
    near = Math.min(near, clearOf(h, at.x, at.z), clearOf(h, mv.place.x, mv.place.z))
  }
  // (a wall's cupboards are too high for the small woman and the child, who do not try; the rest all can)
  expect(o.can).toBe(kind !== 'cupboards' || who === 'a tall man')
  if (!o.can) return expect(open).toBe(0)
  expect(open).toBe(1)
  expect(took).toBe(1)
  // (the hand was on it all the way out and all the way back: 1 s and 0.9 s of it)
  expect(held).toBeGreaterThan(110)
  expect(off).toBeLessThan(0.02)
  expect(near).toBeGreaterThan((CLEAR - 0.07) * Math.min(1, m.info.tall))
})
test.each(Object.keys(WHO) as (keyof typeof WHO)[])('an act opens and shuts a fridge by its own time, the hand on the handle while it moves: %s', (who) => {
  const act = ACTS.get('fridge')!
  const m = mannequin(shapeOf(WHO[who]))
  const mv = engine.make({ ...usual(engine.rows), act: 'none', rest: 'stand', speed: 0 }, 3)
  mv.meet(m)
  const leaf = pieceFor(act)!.leaf!
  const door = new Swung(mv, leaf.handle)
  mv.do(act.id)
  let [far, most, was] = [0, 0, 0]
  for (let i = 0; i < act.long * 60 * 1.3; i++) {
    door.tick()
    mv.step(m, i / 60, 1 / 60)
    const { k, hand } = act.opens!(mv.through)
    most = Math.max(most, k)
    // (once the door moves, for as long as the hand has it)
    if (hand && k !== was) far = Math.max(far, mv.miss(0), mv.miss(1))
    was = k
  }
  expect(most).toBe(1)
  expect(far * 100).toBeLessThan(2)
})
