import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dayNumber } from '../calendar'
import { CHANNELS } from '../ledger'
import { CHANNEL_WORDS, STILL_PCT, biggerText, coinsText, goodsText, lengthText, moveText, oddsText, timesText, waitText, weekday } from './words'

// How the house's computer writes its numbers (./words.ts; its apps, ./MarketApp.tsx and ./BookApp.tsx, write every
// number through it): coins to a tenth where they are small, a move as an arrow and a percent (or "Same" within half a
// percent), a factor as a percent, a wait in the game's own clock, a chance as "1 in n", a day by its weekday. Numbers
// are written in the device's own way: the exact text is checked where the device writes English, as Node does here.

const EN = new Intl.NumberFormat().resolvedOptions().locale.startsWith('en')

describe('where a good is sold', () => {
  it('has words for every place the sales book keeps, each its own', () => {
    expect(Object.keys(CHANNEL_WORDS).sort()).toEqual([...CHANNELS].sort())
    expect(new Set(Object.values(CHANNEL_WORDS).map((w) => w.name)).size).toBe(CHANNELS.length)
    expect(CHANNEL_WORDS.order).toEqual({ name: 'Orders', at: 'in an order' })
    expect(CHANNEL_WORDS.contractor.at).toBe('to the contractor')
  })

  it('has a colour for every place, in the book’s bars and their key (a place with none is drawn in no colour at all)', () => {
    const css = readFileSync(new URL('./Computer.css', import.meta.url), 'utf8')
    for (const c of CHANNELS) expect(css, c).toMatch(new RegExp(`^\\.pc-ch-${c} \\{ fill: var\\(--[a-z0-9-]+\\); background: var\\(--[a-z0-9-]+\\); \\}$`, 'm'))
  })
})

describe('a move', () => {
  it('within half a percent either way (or not a number) is the same: no arrow, the still chip', () => {
    expect(STILL_PCT).toBe(0.5)
    for (const pct of [0, 0.49, -0.49, NaN, Infinity, -Infinity]) expect(moveText(pct), String(pct)).toEqual({ text: 'Same', tone: 'flat', chip: 'still', words: 'the same' })
  })

  it('at exactly half a percent either way, still the same: the edge where the Market’s trend is flat too (ISSUES.md I3)', () => {
    for (const pct of [STILL_PCT, -STILL_PCT]) expect(moveText(pct), String(pct)).toEqual({ text: 'Same', tone: 'flat', chip: 'still', words: 'the same' })
  })

  it("up is the arrow up on the game's ok chip, down the arrow down on its short chip", () => {
    expect(moveText(8)).toMatchObject({ tone: 'up', chip: 'ok' })
    expect(moveText(-4)).toMatchObject({ tone: 'down', chip: 'short' })
    // just past half a percent, an arrow
    expect([moveText(0.51).tone, moveText(-0.51).tone]).toEqual(['up', 'down'])
    expect(moveText(8).text.startsWith('▲')).toBe(true)
    expect(moveText(-4).text.startsWith('▼')).toBe(true)
  })

  it.runIf(EN)('its size in words, rounded to a whole percent', () => {
    expect(moveText(8)).toEqual({ text: '▲ 8%', tone: 'up', chip: 'ok', words: 'up 8%' })
    expect(moveText(-4.4)).toEqual({ text: '▼ 4%', tone: 'down', chip: 'short', words: 'down 4%' })
    expect(moveText(150).text).toBe('▲ 150%')
  })
})

describe('a factor on a price', () => {
  it('as a percent more or less, with a true minus sign', () => {
    expect([timesText(1.2), timesText(0.96), timesText(1), timesText(2), timesText(0.9)]).toEqual(['+20 %', '−4 %', '+0 %', '+100 %', '−10 %'])
  })
})

describe('coins', () => {
  it.runIf(EN)('to a tenth under a hundred (a unit), whole from a hundred, with the thousands marked', () => {
    expect([coinsText(3.24), coinsText(3), coinsText(-5.55), coinsText(99.94), coinsText(100.4), coinsText(1240.6)]).toEqual(['3.2', '3', '-5.6', '99.9', '100', '1,241'])
  })
})

describe('a wait', () => {
  it('nobody asks yet, at once, a clock under an hour, words from an hour', () => {
    expect(waitText(null)).toBe('Nobody asks yet')
    expect([waitText(0), waitText(-3)]).toEqual(['At once', 'At once'])
    expect([waitText(59.5), waitText(125), waitText(3599)]).toEqual(['In about 1:00', 'In about 2:05', 'In about 59:59'])
    expect([waitText(3600), waitText(5400), waitText(2 * 86_400)]).toEqual(['In about 1 h', 'In about 1 h 30 min', 'In about 2 days'])
  })

  it('a length as the game writes one', () => {
    expect([lengthText(45), lengthText(360), lengthText(8040), lengthText(0)]).toEqual(['45 s', '6 min', '2 h 14 min', '0 s'])
  })
})

describe('a chance of a gift', () => {
  it('none, every time, or one in so many, rounded', () => {
    expect([oddsText(0), oddsText(-1), oddsText(1), oddsText(1.5)]).toEqual(['No gift', 'No gift', 'A gift every time', 'A gift every time'])
    expect([oddsText(0.5), oddsText(0.3), oddsText(0.14), oddsText(0.25)]).toEqual(['1 in 2 a gift', '1 in 3 a gift', '1 in 7 a gift', '1 in 4 a gift'])
  })
})

describe('a day', () => {
  it("by its weekday on the device's calendar: a week of seven, each its own, the day a moment falls on", () => {
    const wednesday = new Date(2026, 10, 18, 10).getTime()
    const days = Array.from({ length: 7 }, (_, k) => weekday(dayNumber(wednesday) + k))
    expect(new Set(days).size).toBe(7)
    const short = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
    // a moment late in the evening and early in the morning: the day it falls on
    for (const h of [0, 10, 23]) {
      const at = new Date(2026, 10, 18, h, 30).getTime()
      expect(weekday(dayNumber(at))).toBe(short.format(at))
    }
    // across a change of the clocks in spring and autumn (where the device has one)
    for (const at of [new Date(2026, 2, 29, 12).getTime(), new Date(2026, 9, 25, 12).getTime()]) expect(weekday(dayNumber(at))).toBe(short.format(at))
  })

  it.runIf(EN)('its short name', () => {
    expect(weekday(dayNumber(new Date(2026, 10, 18, 10).getTime()))).toBe('Wed')
  })
})

describe('what Make room cleared, in words', () => {
  it('how many goods, one or many; and the bigger building that would have held them', () => {
    expect([goodsText(1), goodsText(24)]).toEqual(['1 good', '24 goods'])
    expect(biggerText(['silo'])).toBe('a bigger silo')
    expect(biggerText(['barn'])).toBe('a bigger barn')
    expect(biggerText(['barn', 'silo'])).toBe('a bigger barn or silo')
  })
})
