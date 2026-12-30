import { readFileSync } from 'node:fs'
import { Box3, Vector3, type Object3D } from 'three'
import { beforeAll, expect, test } from 'vitest'
import type { Recipe } from '../../engines/base/engine'
import { ACTS } from '../../engines/motion/acts'
import { readClips } from '../../engines/motion/clips'
import { mannequin } from '../../engines/motion/figure'
import { Mover } from '../../engines/motion/mover'
import { FAMILIES, memberOf, seatFor, thingOf, type Refs } from '../../engines/motion/needs'
import { offSeat } from '../../engines/motion/touch'
import type { Person } from './assemble'
import { InHands, type Own } from './hands'
import { shapeOf } from './people'

beforeAll(() => {
  const f = readFileSync(new URL('../../engines/motion/clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const body = () => mannequin(shapeOf({ height: 1.7, age: 30, frame: 0.6, weight: 0, muscle: 0.2 }))
const APPLE = memberOf('bite', 'apple')
const BREAD = memberOf('bite', 'bread')
const has = (h: InHands) => (h as unknown as { things: { what: string }[] }).things.map((t) => t.what)

test('another thing of the family while the act goes on: the act does not begin again, and the hand is where it is with that thing', () => {
  // (side by side: one has a bread from the start, the other an apple first, and a bread as it is at the mouth or away from it)
  for (const swap of [30, 45, 60]) {
    const [bread, apple] = [BREAD, APPLE].map((r) => {
      const m = body()
      const mv = new Mover({}, 2)
      mv.meet(m)
      mv.do('bite', { left: false, at: 0 })
      const hands = new InHands(m as unknown as Person, mv)
      hands.ask('bite', 2, null, { refs: { 'fam:bite': r } })
      const wrist = () => (m as unknown as Person).bones.wristR.getWorldPosition(new Vector3())
      return { m, mv, hands, wrist }
    })
    expect([has(bread.hands), has(apple.hands)]).toEqual([['bread'], ['apple']])
    let off = 0
    for (let i = 0; i < 120; i++) {
      if (i === swap) apple.hands.ask('bite', 2, null, { refs: { 'fam:bite': BREAD } })
      for (const q of [bread, apple]) {
        q.mv.step(q.m, i / 30, 1 / 30)
        q.m.root.updateWorldMatrix(true, true)
        q.hands.step()
      }
      expect(apple.mv.act?.id).toBe('bite')
      expect(apple.mv.holdsIn).toBe('R')
      expect(apple.mv.through).toBe(bread.mv.through)
      if (i > swap + 15) off = Math.max(off, apple.wrist().distanceTo(bread.wrist()))
    }
    expect(has(apple.hands)).toEqual(['bread'])
    expect(off, `at ${swap}`).toBeLessThan(0.01)
  }
})
test('what is in the hand: what was chosen, or a thing of theirs that is one like it, or the act its own', () => {
  const m = body()
  const mv = new Mover({}, 2)
  mv.meet(m)
  const hands = new InHands(m as unknown as Person, mv)
  const of = (act: string | null, own: Own | Recipe | null = null, refs: Refs = {}) => (hands.ask(act, 1, own, { refs }), has(hands))
  expect(of('bite')).toEqual([ACTS.get('bite')!.holds![0].what])
  expect(of('bite', { what: 'bread', seed: 3 })).toEqual(['bread'])
  expect(of('bite', BREAD)).toEqual(['bread'])
  expect(of('bite', BREAD, { 'fam:bite': APPLE })).toEqual(['apple'])
  expect(of('bite', { what: 'hoe', seed: 3 })).toEqual([ACTS.get('bite')!.holds![0].what])
  expect(of(null, BREAD)).toEqual([])
})
test('what is for grown people is in no other hand, whatever was chosen', () => {
  const m = body()
  const mv = new Mover({}, 2)
  mv.meet(m)
  const hands = new InHands(m as unknown as Person, mv)
  // (nothing of the kind is made yet: the apple is, for this once)
  const was = FAMILIES.bite.from
  FAMILIES.bite.from = 18
  try {
    for (const [age, n] of [
      [undefined, 0],
      [17, 0],
      [18, 1],
    ] as const) {
      hands.ask('bite', 1, APPLE, { refs: { 'fam:bite': APPLE }, age }) // prettier-ignore
      expect(has(hands).length, `${age}`).toBe(n)
    }
  } finally {
    FAMILIES.bite.from = was
  }
})
test('the seat of an act is the one chosen for it, and one sits as high as it is, also when it is another one meanwhile', () => {
  const sit = ACTS.get('sit')!
  for (const [id, fam, kinds] of [
    ['sit', 'seat', ['chair', 'pouf']],
    ['write', 'seat', ['bench', 'sofa']],
    ['swing-legs', 'high-seat', ['barstool', 'barstool']],
  ] as const) {
    const seats = kinds.map((kind, k) => memberOf(fam, kind, k + 1)).map((r) => ({ r, to: seatFor(ACTS.get(id), sit, { [`fam:${fam}`]: r }) }))
    const m = body()
    const mv = new Mover({}, 2)
    mv.meet(m)
    // (as the page asks it: it is the act that sits)
    mv.rest('stand', seats[0].to.at[1])
    mv.do(id, { at: 0 })
    for (const [k, { r, to }] of seats.entries()) {
      expect(to.recipe, id).toEqual(r)
      expect(to.at[1], id).toBe(thingOf(r).marks!.find((q) => q.kind === 'sit')!.at[1])
      if (k) mv.reseat(to.at[1])
      for (let i = 0; i < 40; i++) mv.step(m, k * 4 + i / 12, 1 / 12)
      expect(mv.act?.id).toBe(id)
      expect(Math.abs(offSeat(mv, m, to.at[1])), `${id}, ${kinds[k]}`).toBeLessThan(0.02)
    }
  }
  expect(FAMILIES['high-seat'].kinds).toContain(seatFor(ACTS.get('swing-legs'), sit).recipe.values.kind)
  expect(FAMILIES.seat.kinds).toContain(seatFor(undefined, sit).recipe.values.kind)
})
test('who has a seat of the act its own sits on it: it is as high as they sit', () => {
  const m = body()
  const mv = new Mover({}, 2)
  mv.meet(m)
  mv.do('milk', { at: 0 })
  const hands = new InHands(m as unknown as Person, mv)
  hands.ask('milk')
  for (let i = 0; i < 40; i++) mv.step(m, i / 12, 1 / 12)
  m.root.updateWorldMatrix(true, true)
  const under = (hands as unknown as { under: { root: Object3D } }).under.root
  expect(Math.abs(offSeat(mv, m, new Box3().setFromObject(under).max.y))).toBeLessThan(0.02)
})
