import { expect, test } from 'vitest'
import { settled, surprise } from '../base/engine'
import { FOLD } from './folding'
import room, { furnish } from './room'

// The folding screen of a bedroom: shut on every side round whoever changes and higher than their shoulders, with its way
// in and the wardrobe's doors free; and none where nobody lives.

/** how high the shoulders are of the tallest there are (metres) */
const SHOULDERS = 1.55
const made = (seed: number, home: boolean) => {
  const v = settled(room, { ...surprise(room, seed).values, room: 'bedroom' })
  return furnish(v, seed, undefined, home ? { fit: [5.4, 4.4], body: 0.3, home: true, apart: true } : {})
}

test('a screen has three leaves round its floor, its open side to the room, and a wardrobe to take from', () => {
  expect(FOLD.h).toBeGreaterThan(SHOULDERS)
  let seen = 0
  for (let seed = 1; seed <= 16; seed++) {
    const { L } = made(seed, true)
    const at = L.keep.filter((k) => k.of === 'change')
    const leaves = L.items.filter((i) => i.kind === 'folding')
    expect(leaves.length, `seed ${seed}`).toBe(at.length * 3)
    if (!at.length) continue
    seen++
    expect(L.items.some((i) => i.kind === 'wardrobe')).toBe(true)
    const [x, z, turn] = at[0].at!
    // (from its middle out to each side: the back and the two sides meet a leaf, the front does not)
    const meets = (a: number, b: number) =>
      [-0.9, -0.5, 0, 0.5, 0.9].every((k) => {
        const [p, q] = [a * (FOLD.x + 0.015) + (a ? 0 : k * FOLD.x), b * (FOLD.z + 0.015) + (b ? 0 : k * FOLD.z)]
        const [px, pz] = [x + p * Math.cos(turn) + q * Math.sin(turn), z - p * Math.sin(turn) + q * Math.cos(turn)]
        return leaves.some((i) => px >= i.x0 - 0.02 && px <= i.x1 + 0.02 && pz >= i.z0 - 0.02 && pz <= i.z1 + 0.02)
      })
    expect([meets(0, -1), meets(-1, 0), meets(1, 0), meets(0, 1)], `seed ${seed}`).toEqual([true, true, true, false])
  }
  expect(seen).toBeGreaterThan(5)
})
test('a bedroom that nobody lives in has none', () => {
  for (let seed = 1; seed <= 6; seed++) expect(made(seed, false).L.items.some((i) => i.kind === 'folding')).toBe(false)
})
