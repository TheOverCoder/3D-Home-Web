import { expect, test } from 'vitest'
import { dice } from './dice'
import { leftOf, STEPS, type Step } from './keep'
import { after, deeds, done, groups, needs, next, through, undone, type Keeping, type Part } from './restore'

// Putting a place right (restore.ts): few deeds, each takes back only its own, any order ends as never neglected.

const house = (x: number, z: number): Part => ({ at: [x, z], steps: ['wash', 'roof', 'boards', 'paint', 'plant'], weight: 8, home: true })
const small = (x: number, z: number, ...steps: Step[]): Part => ({ at: [x, z], steps, weight: 1 })
/** three houses, each with a fence, a bench and a tree by it */
const village: Part[] = [
  house(0, 0),
  house(12, 0),
  house(0, 14),
  small(1, 2, 'wash', 'boards'),
  small(11, 2, 'wash', 'boards', 'paint'),
  small(2, 13, 'wash', 'plant'),
  small(13, 1, 'wash', 'plant'),
  small(-1, 1, 'wash'),
]
const left: Keeping = { all: { years: 1, left: 1 } }
const leftAt = (k: Keeping, n: number, s: Step) => leftOf((k.own?.[n] ?? k.all).left, s)

test('a house by itself is put right in three to five deeds, a small thing in as many as it has steps', () => {
  expect(through(left, [{ at: [0, 0], steps: ['wash', 'roof', 'boards', 'paint', 'plant'] }]).length).toBe(6)
  expect(through(left, [{ at: [0, 0], steps: ['wash', 'boards', 'paint'] }]).map((x) => x.deed.step)).toEqual(['clear', 'wash', 'boards', 'paint'])
  expect(through({ all: { years: 1, left: { wash: 1, roof: 0.6, paint: 1 } } }, [house(0, 0)]).map((x) => x.deed.step)).toEqual(['wash', 'roof', 'paint'])
})
test('a place goes house by house, the nearest first, each step a few deeds', () => {
  expect(groups(village, [10, -3]).map((g) => g[0])).toEqual([1, 0, 2])
  const all = deeds(left, village, [10, -3])
  for (const s of STEPS) expect(all.filter((d) => d.step === s).length).toBeLessThanOrEqual(4)
  expect(all.filter((d) => d.step === 'roof').map((d) => d.things)).toEqual([[1], [0], [2]])
  expect(all.map((d) => d.step)).toEqual(all.map((d) => d.step).sort((a, b) => STEPS.indexOf(a) - STEPS.indexOf(b)))
  for (const s of STEPS) expect(all.filter((d) => d.step === s).map((d) => d.last)).toEqual(all.filter((d) => d.step === s).map((_, i, l) => i === l.length - 1))
})
test('a deed takes back its own step at its own things and nothing else', () => {
  const d = next(left, village, [0, 0], 'paint')!
  const k = done(left, village, d)
  village.forEach((_, n) => {
    for (const s of STEPS) expect(leftAt(k, n, s)).toBe(s === 'paint' && d.things.includes(n) ? 0 : 1)
  })
  expect(k.all.years).toBe(1)
  expect(left).toEqual({ all: { years: 1, left: 1 } })
})
test('the last deed of a step takes all that is left of it: nothing small is hunted for', () => {
  // a bench far from every house, barely dirty
  const k: Keeping = { all: { years: 1, left: { wash: 0 } }, own: { 7: { years: 1, left: { wash: 0.3 } }, 0: { years: 1, left: { wash: 1 } } } }
  const all = deeds(k, village)
  expect(all.length).toBe(1)
  expect(needs(done(k, village, all[0]), village).every((n) => n.left === 0)).toBe(true)
  // a group with little left of a step goes with the one before it
  const little: Keeping = { all: { years: 1, left: 0 }, own: { 0: { years: 1, left: { roof: 1 } }, 1: { years: 1, left: { roof: 1 } }, 2: { years: 1, left: { roof: 0.1 } } } }
  expect(deeds(little, village).map((d) => d.things)).toEqual([[0], [1, 2]])
})
test('the weeds of the ground are cleared a share with each deed, and gone with the last', () => {
  let k = left
  const wild: number[] = []
  for (let d = next(k, village, [0, 0], 'clear'); d; d = next(k, village, d.at, 'clear')) {
    k = done(k, village, d)
    wild.push(leftOf(k.all.left, 'clear'))
  }
  expect(wild.length).toBe(3)
  expect(wild[0]).toBeGreaterThan(wild[1])
  expect(wild[2]).toBe(0)
  expect(needs(k, village).find((n) => n.step === 'clear')!.left).toBe(0)
})
test('any order of deeds only takes back, and ends as a place never neglected at those years', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const d = dice(seed)
    const parts = Array.from({ length: 1 + Math.floor(d() * 14) }, (_, n): Part =>
      n < 4 && d.yes(0.5) ? house(d.in(-20, 20), d.in(-20, 20)) : small(d.in(-20, 20), d.in(-20, 20), ...STEPS.filter((s) => s !== 'clear' && d.yes(0.5))),
    )
    let k: Keeping = { all: { years: d(), left: d.yes(0.3) ? d() : Object.fromEntries(STEPS.map((s) => [s, d.yes(0.7) ? d() : 0])) } }
    const years = k.all.years
    let much = undone(k, parts)
    for (let n = 0; n < 100; n++) {
      const open = needs(k, parts).filter((x) => x.deeds)
      if (!open.length) break
      const deed = next(k, parts, [d.in(-20, 20), d.in(-20, 20)], d.pick(open).step)!
      const then = done(k, parts, deed)
      parts.forEach((_, i) => {
        for (const s of STEPS) expect(leftAt(then, i, s)).toBeLessThanOrEqual(leftAt(k, i, s))
      })
      expect(undone(then, parts)).toBeLessThan(much)
      ;[k, much] = [then, undone(then, parts)]
    }
    expect(k).toEqual({ all: { years, left: 0 } })
  }
})
test('needs say how far each step is, and what a place has none of', () => {
  const n = needs({ all: { years: 0, left: { wash: 0.5 } } }, [small(0, 0, 'wash', 'boards')])
  expect(n.map((x) => [x.step, x.left, x.deeds, x.any])).toEqual([['clear', 0, 0, true], ['wash', 0.5, 1, true], ['roof', 0, 0, false], ['boards', 0, 0, true], ['paint', 0, 0, false], ['plant', 0, 0, false]]) // prettier-ignore
  expect(after(0.7, ['wash', 'paint'])).toEqual({ clear: 0.7, wash: 0, roof: 0.7, boards: 0.7, paint: 0, plant: 0.7 })
})
