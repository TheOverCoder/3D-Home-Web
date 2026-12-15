import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SELLABLE } from '../data'
import { EVENTS, EVENT_IDS, freshEvents } from '../events'
import { DRIVE_OPENS } from '../special'
import { seasonView } from '../season'
import { backWords, luckyOdds, newsView } from './view'

// The farm news's words (src/farm/news/view.ts): an event on now says until when and when it comes back — never a
// clock running out or a word of loss (update-v1/missions/02-meta-collections.md, change 3) — and the lucky draw says
// what it can pick and how likely (change 2).

/** A moment of a day in November 2026 (the 16th is a Monday), local time. */
const at = (date: number, hour: number) => new Date(2026, 10, date, hour).getTime()

describe('kind words', () => {
  it('an event on now: until when, and when it comes back (a week on: next; sooner: its day; the next day: tomorrow)', () => {
    // Wednesday's harvest festival: next Wednesday
    expect(backWords('harvest', at(18, 13))).toBe('Back next Wednesday')
    // Monday's market: back on Sunday; Sunday's: back tomorrow (Monday)
    expect(backWords('market', at(16, 10))).toBe('Back on Sunday')
    expect(backWords('market', at(22, 10))).toBe('Back tomorrow')
    const v = newsView(at(18, 13), freshEvents(), [])
    expect(v.now).toHaveLength(1)
    expect(v.now[0]).toMatchObject({ id: 'harvest', until: 'Until midnight', back: 'Back next Wednesday' })
  })

  it('delivery day tells a farm under special orders’ level when they open, and a farm that has them only the day', () => {
    // Tuesday 17 November
    const day = (level?: number) => newsView(at(17, 12), freshEvents(), [], [], null, level).now.find((e) => e.id === 'delivery')!.say
    expect(day(DRIVE_OPENS.special - 1)).toBe(`${EVENTS.delivery.say} Special orders open at level ${DRIVE_OPENS.special}.`)
    expect(day(DRIVE_OPENS.special)).toBe(EVENTS.delivery.say)
    expect(day()).toBe(EVENTS.delivery.say)
    // no other day's words change with the level
    for (const e of newsView(at(18, 12), freshEvents(), [], [], null, 1).now) expect(e.say).toBe(EVENTS[e.id].say)
  })

  it('no word of loss or hurry anywhere in a week’s news', () => {
    for (let date = 16; date <= 22; date++)
      for (const hour of [9, 13, 18]) {
        const words = JSON.stringify(newsView(at(date, hour), freshEvents(), ['lettuce', 'egg']))
        expect(words, `${date} at ${hour}`).not.toMatch(/\bleft\b|\blost\b|\bmiss|hurry|don.t|only \d|last chance/i)
      }
  })
})

describe('the lucky draw’s odds', () => {
  it('two of the goods a buyer asks for that the farm knows, each alike', () => {
    expect(luckyOdds(['lettuce', 'egg', 'flour', 'tomato'])).toEqual([
      { what: '2 of the 4 goods a buyer asks for', share: 1 },
      { what: 'Each good', share: 0.5 },
    ])
    // a building material is never drawn; nothing known: no odds to show
    expect(luckyOdds(['lettuce', 'brick'])).toEqual([
      { what: '1 of the 1 goods a buyer asks for', share: 1 },
      { what: 'Each good', share: 1 },
    ])
    expect(luckyOdds([])).toEqual([])
    expect(luckyOdds(SELLABLE)[1].share).toBeCloseTo(2 / SELLABLE.length, 9)
  })

  it('on its day the news carries them', () => {
    expect(newsView(at(21, 10), freshEvents(), ['lettuce', 'egg', 'flour']).lucky?.odds).toEqual(luckyOdds(['lettuce', 'egg', 'flour']))
  })
})

describe('the season in the news (mission 10 c7)', () => {
  it('carries the season the farm is in, and names an event as the season does (the harvest festival is the Harvest fair in autumn)', () => {
    const autumn = seasonView({ id: 'autumn', day: 3, next: 'winter' })
    expect(autumn).toMatchObject({ name: 'Autumn', day: 3, days: 7, next: { name: 'Winter' } })
    for (let date = 1; date <= 14; date++) {
      const v = newsView(at(date, 12), freshEvents(), [], [], autumn)
      expect(v.season).toBe(autumn)
      for (const e of [...v.now, ...v.soon]) if (e.id === 'harvest') expect(e.name).toBe('Harvest fair')
    }
    // with no season (quiet): every event its own name
    for (const e of newsView(at(18, 12), freshEvents(), []).soon) if (e.id === 'harvest') expect(e.name).not.toBe('Harvest fair')
  })
})

describe('the news card', () => {
  it('every event has its tone there: its chip, its calendar leaf and the glow round its picture are drawn in it', () => {
    const css = readFileSync(new URL('./NewsCard.css', import.meta.url), 'utf8')
    for (const id of EVENT_IDS) expect(css, id).toContain(`.news-card .${id} { --tone: `)
  })
})
