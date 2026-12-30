import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { STEPS } from '../base/keep'
import { thingTris, type Thing } from '../base/thing'
import { wrong } from '../base/trial'
import { later, wear } from '../base/wear'
import buildings, { grow } from './engine'

// The far copy of a house (far.ts) is let go as the near one is: what falls from the one is gone from the other.

const houses = Array.from({ length: 14 }, (_, k) => k + 1).map((k) => {
  const r = surprise(buildings, k)
  return { k, name: `seed ${k} (${r.style})`, near: buildings.make(r.values, k), far: grow(r.values, k, 0.3) }
})
const lives = (t: Thing) => Object.values(t.parts).map((p) => later(p.shape))
const gone = (t: Thing) =>
  lives(t)
    .flatMap((l) => l.falls.map((f) => f.gone))
    .filter((g): g is number => g !== undefined && g <= 1)
/** all that is there, its corners to the millimetre */
const print = (t: Thing) => JSON.stringify(Object.entries(t.parts).map(([k, p]) => [k, p.shape.i.length, p.shape.p.reduce((n, v) => n + v, 0).toFixed(3)]))

test('from afar it is whole at every stage, and the way back is exact', () => {
  for (const { k, name, far } of houses) {
    const [n, was] = [thingTris(far), print(far)]
    const before = wrong(name, far, 1e9)
    for (const left of [0.25, 0.5, 0.75, 1]) {
      const w = wear(far, 1, left, k)
      // (what is wrong with it as it was made is as it was: a far copy is made of flat faces, and is not whole by the kit's rules)
      const kinds = (l: string[]) => new Set(l.map((x) => x.split(' ')[0]))
      const now = wrong(name, w, n + 24)
      expect([...kinds(now)].filter((x) => !kinds(before).has(x)), `${name} at ${left}: ${now.slice(0, 4).join(', ')}`).toEqual([]) // prettier-ignore
    }
    expect(print(wear(far, 1, Object.fromEntries(STEPS.map((s) => [s, 0])), k))).toBe(was)
  }
})
test('what falls from the near one falls from the far one, at the same moment', () => {
  let [some, tiles] = [0, 0]
  for (const { name, near, far } of houses) {
    const [a, b] = [new Set(gone(near)), gone(far)]
    expect(b.filter((g) => !a.has(g)), name).toEqual([]) // prettier-ignore
    some += b.length
    const from = (t: Thing) => lives(t).flatMap((l) => l.comes.map((c) => c.at))
    const all = new Set(from(near))
    expect(from(far).filter((g) => !all.has(g)).length, name).toBeLessThanOrEqual(1)
    for (const [k, p] of Object.entries(far.parts)) if (k.startsWith('roof')) tiles += later(p.shape).comes.length
  }
  expect(some).toBeGreaterThan(20)
  expect(tiles).toBeGreaterThan(20)
})
test('nothing left undone, it is the far copy it always was', () => {
  for (const { k, far } of houses) expect(wear(far, 0, 0, k)).toBe(far)
})
