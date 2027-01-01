import { expect, it } from 'vitest'
import { ANY, anyOf, boxOf, FALLS, heldOf, matterIn, thingName } from './any'

it('makes any thing one for two hands: on the ground, held by its two sides, with its weight and its name', () => {
  for (const k of FALLS) {
    const r = anyOf(k, 7)
    const h = heldOf(r)
    expect(h.kg, k).toBeGreaterThan(0)
    expect(thingName(r), k).toMatch(/[א-ת]/)
    expect(matterIn(r), k).toBeTruthy()
    if (!ANY.includes(k)) continue
    expect(h.both, k).toBeGreaterThan(0.1)
    const { at, half } = boxOf(h)
    expect(Math.abs(h.grip.at[1] - at[1]), k).toBeLessThanOrEqual(half[1])
  }
})
it('takes a cupboard’s door by itself, thin and not the whole cupboard', () => {
  const { half } = boxOf(heldOf(anyOf('door', 3)))
  expect(Math.min(...half)).toBeLessThan(0.05)
  expect(half[1]).toBeGreaterThan(0.4)
})
