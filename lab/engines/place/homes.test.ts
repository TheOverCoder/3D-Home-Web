import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { furnish, room } from '../furniture/room'
import { lamplit } from './homes'

test('an open room by its own lamps: its things glow their own colours, and the day in its windows does not shine', () => {
  const v = room.settle!({ ...surprise(room, 4).values, room: 'living', shape: 'plain', entry: 'back', season: 'none' })
  const r = furnish(v, 4, undefined, { fit: [5, 4], home: true, apart: true })
  const [inside, wall] = [r.b.done(6, false), r.walls!.back!.done(6, false)]
  // (there is a window's picture in the wall, glowing as the furniture engine makes it)
  expect(Object.values(wall.parts).some((p) => p.material?.glow)).toBe(true)
  expect(Object.values(lamplit(wall, true).parts).filter((p) => p.material?.glow === 1.5)).toEqual([])
  for (const p of Object.values(lamplit(inside, false).parts)) expect(p.material?.glow).toBeGreaterThan(0)
  // (and nothing but the materials is another: the same shapes)
  expect(Object.values(lamplit(inside, false).parts).map((p) => p.shape)).toEqual(Object.values(inside.parts).map((p) => p.shape))
})
