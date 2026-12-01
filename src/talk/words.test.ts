import { afterEach, describe, expect, it } from 'vitest'
import { TALK } from './lines'
import { freshMemory, lineAt } from './rules'
import { clearWords, showWords, WORDS_FOR, wordsOf } from './words'

// A buyer's words over their head (./words.ts, ./rules.ts lineAt; src/farm/Visitors.tsx draws them): the line their
// moment chose, shown for WORDS_FOR seconds of the farm's clock whether or not it was said out loud; a line to read is
// one of the moment's own that their hearts have opened, and picking it keeps nothing.

afterEach(() => clearWords())

describe("a buyer's words", () => {
  it('stay for WORDS_FOR seconds of the farm clock, then go; a new line takes the place of the last', () => {
    showWords(7, 'Hello!', 100)
    expect(wordsOf(7, 100)).toBe('Hello!')
    expect(wordsOf(7, 100 + WORDS_FOR)).toBe('Hello!')
    expect(wordsOf(7, 100 + WORDS_FOR + 0.01)).toBeNull()
    expect(wordsOf(7, 101)).toBeNull()
    showWords(7, 'Hi there!', 200)
    showWords(7, 'Thank you!', 201)
    expect(wordsOf(7, 202)).toBe('Thank you!')
    expect(wordsOf(8, 202)).toBeNull()
  })

  it('a clock set back (another farm loaded) shows nothing it said later', () => {
    showWords(3, 'Hello!', 500)
    expect(wordsOf(3, 10)).toBeNull()
  })

  it("a line to read is one of the moment's own, chosen by the roll over all of them", () => {
    const lines = TALK['buyer-arrive'].lines.map((l) => l.say)
    const seen = new Set<string>()
    for (let k = 0; k < 40; k++) seen.add(lineAt('buyer-arrive', k / 40).say)
    expect([...seen].sort()).toEqual([...lines].sort())
    expect(lineAt('buyer-arrive', 0.999999).say).toBe(lines[lines.length - 1])
  })

  it("a neighbour's: only the lines their hearts have opened", () => {
    const moment = (Object.keys(TALK) as (keyof typeof TALK)[]).find((m) => TALK[m].lines.some((l) => (('hearts' in l ? l.hearts : 0) ?? 0) > 0))!
    const shut = TALK[moment].lines.filter((l) => (('hearts' in l ? l.hearts : 0) ?? 0) > 0).map((l) => l.say)
    for (let k = 0; k < 40; k++) expect(shut).not.toContain(lineAt(moment, k / 40, 0).say)
  })

  it('picking a line to read keeps nothing (the voice takes its turns as before)', () => {
    const memory = freshMemory()
    const before = JSON.stringify(memory)
    lineAt('buyer-thanks', 0.3)
    expect(JSON.stringify(memory)).toBe(before)
  })
})
