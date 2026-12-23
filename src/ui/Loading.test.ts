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

  // A slip shows two lines of a tip; a third was lost under its edge ("…are away" on a 360 px phone, and every tip with
  // Settings → Interface size at Larger). A unit test has no fonts, so this is a rough ruler: a letter counts 1, a thin
  // one under a half, a wide one one and a half, and a line holds 19¼ of them. Set against the browser on 08.12, at the
  // 350 px of design a phone at Larger was left with (320 now, its slip made roomier: every tip measured on two lines
  // again on 23.12): it tells the six tips that took three lines there from the four
  // that took two. A tip near the line is measured in a browser before it is kept.
  it('fit a slip’s two lines on the smallest phone', () => {
    const wide = (ch: string) => (/[iljI.,'!:;]/.test(ch) ? 0.45 : /[ ftr]/.test(ch) ? 0.6 : /[mw]/.test(ch) ? 1.5 : /[MW]/.test(ch) ? 1.7 : /[A-Z]/.test(ch) ? 1.2 : 1)
    const lines = (text: string) => {
      let [n, at] = [1, 0]
      for (const word of text.split(' ')) {
        const w = word.split('').reduce((sum, ch) => sum + wide(ch), 0)
        if (at === 0) at = w
        else if (at + wide(' ') + w <= 19.25) at += wide(' ') + w
        else [n, at] = [n + 1, w]
      }
      return n
    }
    // (the ruler itself: a tip of before, three lines in the browser, and one that took two)
    expect(lines('Your farm keeps growing while you are away.')).toBe(3)
    expect(lines('Every fifth level brings new clothes to wear.')).toBe(2)
    for (const slip of slipsFor(3 * HOUR)) expect(lines(slip.text), slip.text).toBeLessThanOrEqual(2)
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
