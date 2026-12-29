import { expect, test } from 'vitest'
import { Shape } from '../../../src/lib/sculpt'
import { box, cuboid } from '../../../src/models/boxes'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import type { Engine } from './engine'
import { thingTris, type Thing } from './thing'
import { worn } from './trial'
import { later, wear } from './wear'

// Things nobody looks after (wear.ts): whole at every stage, less of them each time, and the way back exact.

const wide = !!process.env.WIDE
const engines: [Engine<Thing>, number][] = [
  [buildings, 2],
  [yard, 8],
  [lines, 3],
  [furniture, 10],
]
for (const [e, few] of engines) test(`${e.id}: whole at every stage, and back the same way`, () => expect(worn(e, wide ? 200 : few)).toEqual([]), wide ? 3_600_000 : 60_000)

/** A fence of two posts, two rails and pickets: the bottom of each at `foot`. */
const fence = (foot = 0.1): Thing => {
  const c = { color: [1, 1, 1] as [number, number, number] }
  const wood = new Shape()
  for (const x of [-1, 1]) wood.add(cuboid(box(x - 0.06, x + 0.06, 0, 1.1, -0.06, 0.06), c))
  for (const y of [0.3, 0.8]) wood.add(cuboid(box(-1, 1, y, y + 0.07, -0.02, 0.02), c))
  for (let k = 0; k < 9; k++) wood.add(cuboid(box(-0.83 + k * 0.2, -0.77 + k * 0.2, foot, 1, 0.015, 0.035), c))
  return { parts: { wood: { shape: wood, is: 'wood' } }, size: [1, 1.1, 0.1] }
}
const at = (t: Thing) => t.parts.wood.shape

test('years alone move nothing, and nothing at all is the thing itself', () => {
  const t = fence()
  expect(wear(t, 0, 0, 1)).toBe(t)
  expect(at(wear(t, 1, 0, 1))).toBe(at(t))
})
test('a fence loses pickets and never its posts', () => {
  let some = 0
  for (let seed = 1; seed <= 20; seed++) {
    const t = fence()
    const w = wear(t, 1, 1, seed)
    if (thingTris(w) < thingTris(t)) some++
    const left = new Set(at(w).i)
    for (let v = 0; v < at(t).count; v++) if (Math.abs(at(t).p[v * 3]) > 0.93 && Math.abs(at(t).p[v * 3 + 2]) > 0.05) expect(left.has(v)).toBe(true)
    // (each corner has its piece's own neglect and number)
    expect(w.wear!.own!.wood.length).toBe(at(w).count * 2)
    expect(new Set(w.wear!.own!.wood.filter((_, k) => k % 2 === 1)).size).toBeGreaterThan(8)
  }
  expect(some).toBeGreaterThan(15)
})
test('what is not told what it is made of is left as it is', () => {
  const t = fence()
  delete t.parts.wood.is
  expect(at(wear(t, 1, 1, 3))).toBe(at(t))
})
test('what is told to fall falls whole, and what comes with neglect goes with it', () => {
  const t = fence()
  const s = at(t)
  const from = s.count
  s.add(cuboid(box(-0.2, 0.2, 0.5, 0.7, 0.03, 0.05), { color: [1, 0, 0] }))
  const l = later(s)
  l.falls.push({ bits: [{ shape: s, from, to: s.count }], gone: 0.5 })
  l.shape.add(cuboid(box(-0.5, 0.5, 0.4, 0.5, 0.03, 0.05), { color: [0, 0, 1] }))
  l.comes.push({ from: 0, to: l.shape.count, at: 0.3, until: 0.6 })
  const has = (n: number, blue: number) => {
    const q = at(wear(t, 0, n, 1))
    return q.i.some((v) => q.c[v * 3 + (blue ? 2 : 0)] === 1 && q.c[v * 3 + 1] === 0)
  }
  expect([0, 0.4, 0.55].map((n) => has(n, 0))).toEqual([true, true, false])
  expect([0, 0.4, 0.55, 0.7].map((n) => has(n, 1))).toEqual([false, true, true, false])
})
