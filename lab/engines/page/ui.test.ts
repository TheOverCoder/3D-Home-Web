import { afterEach, describe, expect, it, vi } from 'vitest'
import { keep, kept } from './ui'

afterEach(() => vi.unstubAllGlobals())
const box = (o: { full?: boolean } = {}) => {
  const all = new Map<string, string>()
  return {
    o,
    getItem: (k: string) => all.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (o.full) throw new Error('QuotaExceededError')
      all.set(k, v)
    },
  }
}
describe('what the page keeps', () => {
  it('is there while the page is open, though the browser keeps nothing', () => {
    vi.stubGlobal('localStorage', undefined)
    keep('checks:last:x', { sum: 'a report' })
    expect(kept('checks:last:x')).toEqual({ sum: 'a report' })
    expect(kept('checks:last:other')).toBeNull()
  })
  it('is the newest, also when the browser has no more room', () => {
    const b = box()
    vi.stubGlobal('localStorage', b)
    keep('k', 1)
    b.o.full = true
    keep('k', 2)
    expect(kept('k')).toBe(2)
    b.o.full = false
    keep('k', 3)
    expect(kept('k')).toBe(3)
  })
})
