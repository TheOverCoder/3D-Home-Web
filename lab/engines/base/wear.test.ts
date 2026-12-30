import { expect, test } from 'vitest'
import { Shape } from '../../../src/lib/sculpt'
import { box, cuboid } from '../../../src/models/boxes'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import type { Engine } from './engine'
import { thingTris, type Thing } from './thing'
import { STEPS, type Step } from './keep'
import { stepped, worn } from './trial'
import { later, piecesOf, shown, stepOf, stepsOf, wear } from './wear'

// Things nobody looks after (wear.ts): whole at every stage, less of them each time, and the way back exact.

const wide = !!process.env.WIDE
const engines: [Engine<Thing>, number][] = [
  [buildings, 2],
  [yard, 8],
  [lines, 3],
  [furniture, 10],
]
for (const [e, few] of engines) test(`${e.id}: whole at every stage, and back the same way`, () => expect(worn(e, wide ? 200 : few)).toEqual([]), wide ? 3_600_000 : 60_000)
for (const [e, few] of engines)
  test(`${e.id}: whole with single steps done or left, and a step done only takes back`, () => expect(stepped(e, wide ? 200 : few)).toEqual([]), wide ? 7_200_000 : 120_000)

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

// ── what is left, step by step ──
const only = (s: Step, n = 1) => ({ [s]: n })
const but = (s: Step, n = 1) => Object.fromEntries(STEPS.map((q) => [q, q === s ? 0 : n]))
const sum = (t: Thing) => Object.values(t.wear?.own ?? {}).map((b) => b.reduce((n, v, k) => n + (k % 2 ? 0 : v), 0))
test('left alike by step is the plain number, and what is cleared changes no thing', () => {
  const t = fence()
  const plain = wear(t, 1, 0.7, 4)
  for (const left of [but('clear', 0.7), Object.fromEntries(STEPS.map((s) => [s, 0.7]))]) {
    const w = wear(t, 1, left, 4)
    expect(at(w).i).toEqual(at(plain).i)
    expect(at(w).p).toEqual(at(plain).p)
    expect(w.wear).toEqual(plain.wear)
  }
  expect(wear(t, 0, Object.fromEntries(STEPS.map((s) => [s, 0])), 4)).toBe(t)
  expect(wear(t, 0, only('clear'), 4)).toBe(t)
})
test('boards done brings every picket back and leaves the dirt; washed, the pickets stay gone', () => {
  let some = 0
  for (let seed = 1; seed <= 12; seed++) {
    const t = fence()
    const [all, mended, washed] = [wear(t, 1, 1, seed), wear(t, 1, but('boards'), seed), wear(t, 1, but('wash'), seed)]
    if (thingTris(all) < thingTris(t)) some++
    expect(at(mended).i).toEqual(at(t).i)
    expect(at(mended).p).toEqual(at(t).p)
    expect(at(washed).i).toEqual(at(all).i)
    expect(at(washed).p).toEqual(at(all).p)
    // (bare wood: still dirty with its boards mended, and cleaner than it was either way)
    expect(sum(mended)[0]).toBeGreaterThan(0)
    expect(sum(mended)[0]).toBeLessThan(sum(all)[0])
    expect(sum(washed)[0]).toBeLessThan(sum(mended)[0])
  }
  expect(some).toBeGreaterThan(8)
})
test('what a part shows: the step that owns it nearly all, the rest the faint end, never more than all left', () => {
  expect(shown('wood', 'paint', 0.6)).toBe(0.6)
  expect(shown('wood', 'paint', but('paint'))).toBeCloseTo(0.45)
  expect(shown('wood', 'paint', but('wash'))).toBeCloseTo(0.8)
  expect(shown('roof', 'iron', but('roof'))).toBeCloseTo(0.5)
  expect(shown('metal', 'iron', but('roof'))).toBe(1)
  expect(shown('glass', 'glass', but('wash'))).toBe(0)
  expect(shown('glass', 'glass', only('wash', 0.4))).toBeCloseTo(0.4)
  for (const is of ['wood', 'paint', 'iron', 'plaster', 'stone', 'brick', 'clay', 'thatch', 'leaf', 'cloth', undefined] as const)
    for (const n of [0.25, 0.6, 1]) {
      expect(shown('part', is, Object.fromEntries(STEPS.map((s) => [s, n])))).toBeCloseTo(n, 12)
      expect(shown('part', is, Object.fromEntries(STEPS.map((s) => [s, 0])))).toBe(0)
      for (const s of STEPS) expect(shown('part', is, but(s, n))).toBeLessThanOrEqual(n)
    }
})
test('which work puts a piece back, and which steps a thing has', () => {
  expect([stepOf('roof', 'iron'), stepOf('trim-clay', 'clay'), stepOf('trim', 'paint'), stepOf('glass', 'glass'), stepOf('leaf', 'leaf'), stepOf('glass-cloth', 'cloth')]).toEqual(['roof', 'roof', 'boards', 'boards', 'plant', 'plant']) // prettier-ignore
  expect(stepsOf(fence())).toEqual(['wash', 'boards'])
  const t = fence()
  t.parts.roof = { shape: cuboid(box(-1, 1, 1.1, 1.2, -0.3, 0.3), { color: [1, 0, 0] }), is: 'iron' }
  t.parts.pot = { shape: cuboid(box(0, 0.2, 0, 0.2, 0.3, 0.5), { color: [0, 1, 0] }), is: 'leaf' }
  expect(stepsOf(t)).toEqual(['wash', 'roof', 'boards', 'plant'])
})
test('a thing with nothing that comes off still shows each step, by part', () => {
  const t: Thing = {
    parts: { leaf: { shape: cuboid(box(0, 1, 0, 1, 0, 1), { color: [0, 1, 0] }), is: 'leaf' }, soft: { shape: cuboid(box(2, 3, 0, 1, 0, 1), { color: [1, 1, 1] }), is: 'cloth' } },
    size: [1, 1, 1],
  }
  expect(wear(t, 1, 0.5, 1).wear).toEqual({ years: 1, neglect: 0.5 })
  const w = wear(t, 1, but('plant'), 1).wear!
  expect(w.parts!.leaf).toBeCloseTo(0.4)
  expect(w.parts!.soft).toBe(1)
})
test('a step said on what is told wins, and what comes clean shows no neglect of its own', () => {
  const t = fence()
  const s = at(t)
  const from = s.count
  s.add(cuboid(box(-0.2, 0.2, 0.5, 0.7, 0.03, 0.05), { color: [1, 0, 0] }))
  const l = later(s)
  l.falls.push({ bits: [{ shape: s, from, to: s.count }], gone: 0.5, step: 'plant' })
  l.shape.add(cuboid(box(-0.5, 0.5, 0.4, 0.5, 0.03, 0.05), { color: [0, 0, 1] }))
  l.comes.push({ from: 0, to: l.shape.count, at: 0.3, step: 'roof', clean: true })
  const red = (w: Thing) => at(w).i.some((v) => at(w).c[v * 3] === 1 && at(w).c[v * 3 + 1] === 0)
  const blue = (w: Thing) => at(w).i.filter((v) => at(w).c[v * 3 + 2] === 1 && at(w).c[v * 3 + 1] === 0)
  expect([red(wear(t, 0, 1, 1)), red(wear(t, 0, but('plant'), 1)), red(wear(t, 0, but('boards'), 1))]).toEqual([false, true, false])
  expect([blue(wear(t, 0, 1, 1)).length > 0, blue(wear(t, 0, but('roof'), 1)).length > 0]).toEqual([true, false])
  const w = wear(t, 0, 1, 1)
  for (const v of blue(w)) expect(w.wear!.own!.wood[v * 2]).toBe(0)
  expect(stepsOf(t)).toEqual(['wash', 'roof', 'boards', 'plant'])
})
test("a thing's pieces are found once, and whoever asks again gets them unmoved", () => {
  const t = fence()
  const a = piecesOf(t)
  const lo = a.lo.slice()
  a.put(3, null)
  a.gone[3] = 1
  const b = piecesOf(t)
  expect(b.of).toBe(a.of)
  expect(b.gone[3]).toBe(0)
  expect(b.lo).toEqual(lo)
  // (more said of it later: found again)
  later(at(t)).falls.push({ bits: [{ shape: at(t), from: 0, to: 8 }], gone: 0.5 })
  expect(piecesOf(t).of).not.toBe(a.of)
})
