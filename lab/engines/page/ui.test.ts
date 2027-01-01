import { readdirSync, readFileSync } from 'node:fs'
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
it('no handler answers `false` by the way: that would hold the press or the key from whatever it was for', () => {
  const at = 'lab/engines/page/'
  const bad = readdirSync(at)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .flatMap((f) =>
      readFileSync(at + f, 'utf8')
        .split('\n')
        .flatMap((l, k) => (/\bon(click|key\w+|pointer\w+|touch\w+|wheel|submit)(:| =) \(?\w*\)? => [^({,]*(&&|===)/.test(l) ? [`${f}:${k + 1}${l.trim()}`] : [])),
    )
  expect(bad).toEqual([])
})
