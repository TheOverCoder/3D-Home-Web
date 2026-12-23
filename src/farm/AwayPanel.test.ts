// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { AWAY_ROWS, awayRows, awayText } from './AwayPanel'
import type { AwayReport } from './state'

// The welcome back's pictures (src/farm/AwayPanel.tsx): at most AWAY_ROWS of what waited, the ones worth most: the
// goods ready first, then a building too full for them, always among them (its one press makes room), then the rest.

const report = (o: Partial<AwayReport>): AwayReport => ({
  seconds: 3600,
  counted: 3600,
  goods: [],
  buyers: 0,
  orders: 0,
  tractor: false,
  thirsty: 0,
  full: [],
  shop: null,
  pieces: false,
  rained: false,
  wilds: { ripe: 0, asks: 0, challenge: false },
  ...o,
})

describe('the welcome back', () => {
  it('shows at most AWAY_ROWS pictures, the ones worth most: the goods first, the most worth first in each', () => {
    const r = report({
      goods: [
        { item: 'egg', count: 5 },
        { item: 'cloth', count: 2 },
        { item: 'milk', count: 4 },
        { item: 'lettuce', count: 4 },
      ],
      buyers: 2,
      orders: 1,
      tractor: true,
      pieces: true,
      thirsty: 3,
    })
    const rows = awayRows(r)
    expect(rows.length).toBe(AWAY_ROWS)
    const goods = rows.filter((x) => x.key.startsWith('good:'))
    const rest = rows.filter((x) => !x.key.startsWith('good:'))
    expect(rows).toEqual([...goods, ...rest])
    expect(goods.length).toBeGreaterThan(0)
    for (const part of [goods, rest]) for (let k = 1; k < part.length; k++) expect(part[k - 1].worth).toBeGreaterThanOrEqual(part[k].worth)
    // the smallest things wait for a card with room for them
    expect(rows.map((x) => x.key)).not.toContain('tractor')
  })

  it('a building too full for what waits is always shown, after the goods ready (the good news first)', () => {
    const r = report({ goods: Array.from({ length: 6 }, (_, k) => ({ item: (['egg', 'milk', 'wool', 'cloth', 'flour', 'sugar'] as const)[k], count: 9 })), full: ['barn'] })
    const rows = awayRows(r)
    expect(rows.length).toBe(AWAY_ROWS)
    expect(rows.slice(0, 3).every((x) => x.key.startsWith('good:'))).toBe(true)
    expect(rows[3]).toMatchObject({ key: 'full:barn', needs: true })
    // before anything else that waited, whatever it is worth
    expect(awayRows(report({ full: ['silo'], orders: 3, buyers: 2 })).map((x) => x.key)).toEqual(['full:silo', 'orders', 'buyers'])
  })

  it('letters waiting in the mailbox are a picture with how many, worth as much as an order each', () => {
    expect(awayRows(report({ buyers: 1 })).map((x) => x.key)).toEqual(['buyers'])
    const rows = awayRows(report({ buyers: 1, thirsty: 2 }), AWAY_ROWS, [], 2)
    expect(rows.map((x) => x.key)).toEqual(['letters:2', 'buyers', 'water'])
    expect(rows[0].worth).toBe(awayRows(report({ orders: 2 }))[0].worth)
  })

  it('a special order waiting on the board is a picture, worth what it pays; none waiting, none', () => {
    expect(awayRows(report({ buyers: 1, orders: 1 }), AWAY_ROWS, [], 0, 0).map((x) => x.key)).toEqual(['orders', 'buyers'])
    const rows = awayRows(report({ buyers: 1, orders: 1 }), AWAY_ROWS, [], 0, 240)
    expect(rows.map((x) => x.key)).toEqual(['special:240', 'orders', 'buyers'])
    expect(rows[0].worth).toBe(240)
    // it is ranked like anything else: a building too full comes before it, and a small one waits behind a big harvest
    expect(awayRows(report({ full: ['silo'] }), AWAY_ROWS, ['silo'], 0, 240).map((x) => x.key)).toEqual(['full:silo', 'special:240'])
    expect(awayRows(report({ orders: 2 }), AWAY_ROWS, [], 0, 30).map((x) => x.key)).toEqual(['orders', 'special:30'])
  })

  it('the rain that watered the beds is a row, the farm’s own news (it needs nothing of you)', () => {
    expect(awayRows(report({ rained: true })).map((x) => x.key)).toEqual(['rained'])
    expect(awayRows(report({ rained: true, thirsty: 2 })).map((x) => x.key)).toEqual(['rained', 'water'])
  })

  it('says how long in the clock’s words, never less than a minute', () => {
    expect(awayText(130)).toBe('3 min')
    expect(awayText(20)).toBe('1 min')
    expect(awayText(3 * 3600 + 60 * 14)).toBe('3 h 14 min')
  })
})
