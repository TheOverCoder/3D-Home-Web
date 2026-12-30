import { expect, test } from 'vitest'
import { CHARACTERS, PLAIN_TEMPER, type Character } from '../../life/temper'
import { NEIGHBOUR_CHARACTERS } from '../people/day'
import { mannerOf } from './pose'
import { STROLL_CHARACTERS, STROLL_PEOPLE } from './rows'

const all = Object.keys(CHARACTERS) as Character[]

test('everyone out on the street and every neighbour is somebody', () => {
  expect(Object.keys(STROLL_CHARACTERS).toSorted()).toEqual(STROLL_PEOPLE.map((p) => p.id).toSorted())
  for (const c of [...Object.values(STROLL_CHARACTERS), ...Object.values(NEIGHBOUR_CHARACTERS)]) expect(all).toContain(c)
})

test('a character is seen in the walk, and never breaks the body', () => {
  const plain = mannerOf(PLAIN_TEMPER)
  expect(plain).toMatchObject({ pace: 1, arms: 1, beat: 1, lean: 0, bow: 0, tilt: 0 })
  const ways = all.map((c) => mannerOf(CHARACTERS[c].temper))
  for (const m of ways) {
    expect(m.pace).toBeGreaterThan(0.7)
    expect(m.pace).toBeLessThan(1.35)
    expect(m.beat).toBeGreaterThan(0.6)
    expect(m.beat).toBeLessThan(1.5)
    for (const v of [m.out, m.lean, m.bow, m.tilt, m.sway]) expect(Math.abs(v)).toBeLessThan(0.3)
  }
  // (no two of them alike: something of it is farther apart than an eye passes over)
  for (const [k, a] of ways.entries())
    for (const [j, b] of ways.entries()) {
      if (j <= k) continue
      const apart = Math.max(
        Math.abs(a.arms - b.arms) / 0.15,
        Math.abs(a.lean - b.lean) / 0.05,
        Math.abs(a.bow - b.bow) / 0.06,
        Math.abs(a.beat - b.beat) / 0.12,
        Math.abs(a.sway - b.sway) / 0.015,
        Math.abs(a.out - b.out) / 0.08,
      )
      expect(apart, `${all[k]} ${all[j]}`).toBeGreaterThan(1)
    }
})
