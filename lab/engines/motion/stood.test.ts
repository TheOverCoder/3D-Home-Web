import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { ACTS } from './acts'
import motion from './engine'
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
