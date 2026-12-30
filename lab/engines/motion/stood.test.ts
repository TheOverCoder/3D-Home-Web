import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { ACTS } from './acts'
import motion from './engine'
import { mannequin } from './figure'
import { shapeOf } from '../../people/engine/people'
import { pieceFor } from './needs'
import { pieceBefore } from './stood'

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
  const { reach } = mover
  mover.reach = (hand, at, ...how) => {
    held.push(at)
    reach.call(mover, hand, at, ...how)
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
