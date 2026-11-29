// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { awayWords, slipsFor } from './Loading'

// The loading screen's pad of slips (./Loading.tsx): the tips, each with its place in the pad, and for a farm left a
// while a first slip saying so, in kind words (never what was lost: the farm kept going).

const MIN = 60_000
const HOUR = 60 * MIN

describe("the loading screen's slips", () => {
  it('are the tips, each counted in the pad', () => {
    const tips = slipsFor(null)
    expect(tips.length).toBeGreaterThanOrEqual(4)
    tips.forEach((t, i) => {
      expect(t.count).toBe(`Tip ${i + 1} of ${tips.length}`)
      expect(t.title.length).toBeGreaterThan(0)
      expect(t.text.length).toBeGreaterThan(0)
    })
    expect(new Set(tips.map((t) => t.key)).size).toBe(tips.length)
  })

  it('begin with a welcome back for a farm left a while, and only then', () => {
    expect(slipsFor(30_000)[0].key).not.toBe('back')
    const back = slipsFor(3 * HOUR)
    expect(back[0]).toMatchObject({ key: 'back', count: 'Away 3 hours', title: 'Welcome back!' })
    expect(back.slice(1)).toEqual(slipsFor(null))
  })

  it('say how long in plain words', () => {
    expect(awayWords(20_000)).toBe('1 minute')
    expect(awayWords(25 * MIN)).toBe('25 minutes')
    expect(awayWords(HOUR)).toBe('1 hour')
    expect(awayWords(5 * HOUR + 10 * MIN)).toBe('5 hours')
    expect(awayWords(26 * HOUR)).toBe('a day')
    expect(awayWords(80 * HOUR)).toBe('3 days')
  })
})
