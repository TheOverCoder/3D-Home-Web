import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { thingTris } from '../base/thing'
import { furnish, laid, room } from './room'

// What a home asks of a room (../life/rooms.ts): a measure, a door where the house has its own, a television, room for a
// wider body, and its walls as things of their own.

const values = (seed: number, kind = 'living') => room.settle!({ ...surprise(room, seed).values, room: kind, shape: 'plain', entry: 'back', season: 'none' })

test('a room is made to the measure asked, its door where it is asked, and a television is in it', () => {
  let screens = 0
  for (let seed = 1; seed <= 12; seed++) {
    const r = laid(values(seed), seed, { fit: [4.4, 3.5], door: 0.6, must: 'television', body: 0.3, home: true })
    expect([r.hx, r.hz]).toEqual([2.2, 1.75])
    const door = r.L.holes.back.find((q) => q.door)!
    expect((door.x0 + door.x1) / 2).toBeCloseTo(0.6)
    expect(door.wide).toBe(true)
    // (a home's second door, shut, in the right wall; nothing stands before either)
    expect(r.L.holes.right.filter((q) => q.door)).toHaveLength(1)
    expect(r.L.walkable()).toBe(true)
    for (const i of r.L.items) expect(i.x0 > -2.2 - 0.01 && i.x1 < 2.2 + 0.13 && i.z0 > -1.75 - 0.13 && i.z1 < 1.75 + 0.06, `${seed} ${i.kind}`).toBe(true)
    if (r.L.items.some((i) => i.kind === 'television')) screens++
  }
  expect(screens).toBe(12)
})
test('a wider body: a room that is open for it is open for the usual one, and its pieces are fewer or as many', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const [wide, usual] = [laid(values(seed), seed, { fit: [4.4, 3.6], body: 0.3 }), laid(values(seed), seed, { fit: [4.4, 3.6] })]
    wide.L.body = 0.19
    expect(wide.L.walkable()).toBe(true)
    expect(wide.L.items.filter((i) => !i.soft).length).toBeLessThanOrEqual(usual.L.items.filter((i) => !i.soft).length)
  }
})
test('walls apart: the same triangles in three things, and what hangs on a wall goes with it; nothing asked: the room as ever', () => {
  const v = values(4)
  const [whole, apart] = [furnish(v, 4), furnish(v, 4, undefined, { apart: true })]
  const all = thingTris(whole.b.done(6, false))
  const parts = [apart.b, ...Object.values(apart.walls!)].map((b) => thingTris(b.done(6, false)))
  expect(Object.keys(apart.walls!)).toEqual(['back', 'right'])
  expect(parts.reduce((a, b) => a + b, 0)).toBe(all)
  for (const n of parts) expect(n).toBeGreaterThan(100)
  // (there is something that hangs on a wall, and it went with its wall)
  expect(whole.L.items.some((i) => i.wall && !i.stands)).toBe(true)
  expect(whole.walls).toBeUndefined()
  expect(whole.L.holes.back.find((q) => q.door)!.wide).toBeUndefined()
})
