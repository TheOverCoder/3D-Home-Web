import { expect, test } from 'vitest'
import { forHand } from '../../people/engine/hold'
import { shapeOf } from '../../people/engine/people'
import { surprise } from '../base/engine'
import type { Held } from '../tools/kit'
import { ACTS } from './acts'
import motion from './engine'
import { mannequin } from './figure'
import { Mover } from './mover'
import { memberOf, pieceFor, thingOf } from './needs'
import { pieceBefore } from './stood'
import { BODIES, WHO } from './watch.check'

test('the piece an act needs stands before them, its edge where the mover is told it is; an act that needs none has none', () => {
  const mover = motion.make({ ...surprise(motion, 1).values, act: 'none', rest: 'stand', speed: 0, turn: 0 }, 1)
  const told: unknown[][] = []
  mover.before = (...a: unknown[]) => void told.push(a)
  const wash = ACTS.get('wash')!
  const b = pieceBefore(wash, mover)!
  const piece = pieceFor(wash)!
  expect(told.at(-1)).toEqual([piece.rim, piece.front])
  expect(piece.rim).toBeGreaterThan(0.6)
  // (turned to them, its front edge `front` before their feet)
  expect(b.root.position.z).toBeCloseTo(piece.front + piece.back)
  expect(b.root.rotation.y).toBeCloseTo(Math.PI)
  expect(pieceBefore(ACTS.get('wave-big'), mover)).toBeNull()
  expect(told.at(-1)).toEqual([undefined, undefined])
})

test('a fridge has its door: opened by the hand as the act goes on, and shut again; the hand lets go when the act is over', () => {
  const act = ACTS.get('fridge')!
  const mover = motion.make({ ...surprise(motion, 1).values, act: 'none', rest: 'stand', speed: 0, turn: 0 }, 1)
  const [held, seen]: [unknown[], number[]] = [[], []]
  // (nobody is there yet: it stands, and waits for whoever comes)
  const b = pieceBefore(act, mover)!
  const body = mannequin(shapeOf({ height: 1.7, age: 30, frame: 0.5, weight: 0, muscle: 0 }))
  mover.meet(body)
  const reach = mover.reach.bind(mover)
  mover.reach = (hand, at, ...how) => {
    held.push(at)
    reach(hand, at, ...how)
  }
  mover.do('fridge')
  const door = b.root.children[1].children[0]
  for (let i = 0; i < act.long * 60 * 1.3; i++) {
    b.tick()
    mover.step(body, i / 60, 1 / 60)
    seen.push(Math.abs(door.rotation.y))
  }
  expect(seen[0]).toBeCloseTo(0, 2)
  expect(Math.max(...seen)).toBeGreaterThan(0.8)
  expect(held.some(Boolean)).toBe(true)
  b.drop()
  expect(held.slice(-2)).toEqual([null, null])
})

/** One act played by one body at an edge so high: where its two palms are at their lowest and highest (metres). */
function palmsAt(id: string, who: (typeof WHO)[number], rim: number, thing?: string): [number, number] {
  const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
  const mv = new Mover({}, 2)
  mv.meet(m)
  if (thing) mv.has(forHand(thingOf(memberOf(thing, thing)) as Held, m.info.tall), thing)
  mv.before(rim)
  mv.do(id)
  const y: number[] = []
  for (let i = 0; i < 60; i++) {
    mv.step(m, i / 12, 1 / 12)
    if (i > 12) y.push(mv.body.palm[1] * mv.figure.tall, mv.body.palm[4] * mv.figure.tall)
  }
  return [Math.min(...y), Math.max(...y)]
}
test.each(WHO)('a body at a sink and at a stove: its hands are at the edge there is, a low one and a high one: %s', (who) => {
  const sink = pieceFor(ACTS.get('wash')!)!.rim
  const stove = pieceFor(ACTS.get('stir')!)!.rim
  expect(stove).toBeGreaterThan(0.5)
  for (const rim of [0.7, sink, 0.95]) {
    // (washed at the rim, a little over it; kneaded on the top, a hand's thickness over it and never under it)
    const [lo, hi] = palmsAt('wash', who, rim)
    expect(Math.max(Math.abs(lo - rim), Math.abs(hi - rim)), `wash at ${rim}`).toBeLessThan(0.08)
    expect(hi - rim, `wash at ${rim}`).toBeGreaterThan(0.01)
  }
  for (const rim of [0.7, stove, 0.95]) {
    const [lo, hi] = palmsAt('knead', who, rim)
    expect(lo - rim, `knead at ${rim}`).toBeGreaterThan(0)
    expect(hi - rim, `knead at ${rim}`).toBeLessThan(0.14)
  }
  // (the hand at the pot goes up with the stove, and the spoon's hand with it)
  const [low, high] = [palmsAt('stir', who, 0.7, 'spoon'), palmsAt('stir', who, 0.95, 'spoon')]
  expect(high[0] - low[0]).toBeCloseTo(0.25, 1)
  expect(high[1] - low[1]).toBeCloseTo(0.25, 1)
  expect(low[0] - 0.7).toBeGreaterThan(0)
})
