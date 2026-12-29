import { describe, expect, it } from 'vitest'
import { AGEING, ageingBytes, MATTERS, type Matter } from './matter'

// The table of what things are made of, and the bytes the shader reads it by (src/lib/sculpt/material.ts).

const bytes = ageingBytes()
/** A matter's sixteen amounts, 0 to 1, as the shader takes them apart. */
const read = (m: Matter) => Array.from({ length: 16 }, (_, k) => ((bytes[MATTERS.indexOf(m) * 4 + (k >> 2)] >>> ((k & 3) * 8)) & 255) / 255)

describe('what things are made of', () => {
  it('a row for every matter, and its place fits the byte a vertex has for it', () => {
    expect(Object.keys(AGEING)).toEqual([...MATTERS])
    expect(bytes.length).toBe(MATTERS.length * 4)
    expect(MATTERS.length).toBeLessThan(256)
    // (the shader's word for what no weather touches)
    expect(MATTERS[0]).toBe('none')
  })

  it('every amount is from 0 to 1, and a colour is named where one is gone to', () => {
    for (const m of MATTERS)
      for (const [k, v] of Object.entries(AGEING[m])) {
        if (typeof v === 'number') expect(v >= 0 && v <= 1, `${m} ${k}`).toBe(true)
        if (k === 'fades') expect(AGEING[m].to, m).toMatch(/^#/)
        if (k === 'peels') expect(AGEING[m].under, m).toBeTruthy()
      }
  })

  it('what is not said to be made of anything never ages', () => {
    expect(AGEING.none).toEqual({})
    expect(read('none').slice(3)).toEqual(Array(13).fill(0))
  })

  it('the amounts come back out of the bytes in the shader’s order', () => {
    for (const m of MATTERS) {
      const a = AGEING[m]
      const got = read(m)
      const [r, g, b] = got.map((v) => v * 2)
      // (a colour is as light as any other: only its hue is told)
      expect(0.2126 * r + 0.7152 * g + 0.0722 * b, m).toBeCloseTo(1, 1)
      const want = [a.fades, a.chalks, a.streaks, a.dirt, a.moss, a.peels, a.under === 'brick' ? 1 : 0, a.rusts, a.opens, a.films, a.soaks, a.grain, a.spots]
      for (const [k, v] of want.entries()) expect(got[k + 3], `${m} ${k}`).toBeCloseTo(v ?? 0, 2)
    }
  })

  it('only iron rusts, only what has a coat loses it, and only stone, brick and plaster crack right across', () => {
    const those = (f: (a: (typeof AGEING)[Matter]) => unknown) => MATTERS.filter((m) => f(AGEING[m]))
    expect(those((a) => a.rusts)).toEqual(['iron'])
    expect(those((a) => a.peels)).toEqual(['paint', 'plaster'])
    // (the shader's own rule for the long line)
    expect(those((a) => !a.grain && (a.opens ?? 0) > 0.85)).toEqual(['stone', 'brick', 'plaster'])
  })
})
