import { describe, expect, it } from 'vitest'
import { classOf, startFor } from './gpuProbe'

// What the graphics card says of itself (src/lib/gpuProbe.ts), and where Auto starts for it. Pure: the browser is not
// asked here.

describe("the graphics card's class", () => {
  it('software standing in for a card is weak, however it says so', () => {
    expect(classOf({ isFallbackAdapter: true, limits: { maxTextureDimension2D: 8192 } })).toBe('weak')
    expect(classOf({ info: { isFallbackAdapter: true }, limits: { maxTextureDimension2D: 16384 } })).toBe('weak')
  })

  it('a real card that holds 8k textures is strong; anything less, or no answer, says nothing', () => {
    expect(classOf({ limits: { maxTextureDimension2D: 8192 } })).toBe('strong')
    expect(classOf({ limits: { maxTextureDimension2D: 4096 } })).toBe('unknown')
    expect(classOf({})).toBe('unknown')
    expect(classOf(null)).toBe('unknown')
  })
})

describe('where Auto starts', () => {
  it('a tier up on a strong card with memory to spare', () => {
    expect(startFor('medium', 'strong', false, 8)).toBe('high')
    // (a browser that does not say how much memory: the card's word is taken)
    expect(startFor('medium', 'strong', false, undefined)).toBe('high')
    expect(startFor('low', 'strong', false, 8)).toBe('medium')
  })

  it('as the profile had it on little memory or an unknown card, and at the bottom on software', () => {
    expect(startFor('medium', 'strong', false, 4)).toBe('medium')
    expect(startFor('low', 'strong', true, 8)).toBe('low')
    expect(startFor('medium', 'unknown', false, 8)).toBe('medium')
    expect(startFor('high', 'weak', false, 8)).toBe('low')
  })
})
