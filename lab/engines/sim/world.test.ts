import { beforeAll, describe, expect, it } from 'vitest'
import { DAY } from '../../../src/life/rows'
import { PARTS } from '../../people/engine/parts'
import type { Lived } from '../checks/lived'
import type { Cards } from '../checks/shape'
import { ACTS } from '../motion/acts'
import { clock, hitsOf, labelOf, lived, minutes, openAt, stripsOf, textOf, whyNot, worldOf } from './world'

const cards: Cards = new Map(PARTS.map((c) => [c.id, c]))
const v = worldOf({ from: 5, days: 2, places: 40 })
let q: Lived
beforeAll(() => {
  const g = lived(v, cards)
  for (;;) {
    const s = g.next()
    if (!s.done) continue
    q = s.value!
    break
  }
}, 60_000)

describe('a simulation of a few days', () => {
  it('is one place, by its number', () => {
    expect(v).toMatchObject({ from: 5, days: 2, places: 1 })
    expect(q.days).toBe(2)
    expect(worldOf(null)).toMatchObject({ places: 1 })
  })
  it('draws every second of every day once', () => {
    const strips = stripsOf(q, [...ACTS.keys()])
    expect(strips).toHaveLength(q.world.people.length * 2)
    for (const s of strips) {
      let t = 0
      for (const b of s.blocks) {
        expect(b.from, `${s.who} ${s.day}`).toBeCloseTo(t, 3)
        t = b.to
      }
      expect(t).toBeCloseTo(DAY, 3)
    }
  })
  it('tells when, who and where, and opens that moment', () => {
    const hits = hitsOf(stripsOf(q, [...ACTS.keys()]))
    expect(hits.length).toBeGreaterThan(20)
    for (const [k, h] of hits.entries()) {
      if (k) expect(h.t).toBeGreaterThanOrEqual(hits[k - 1].t)
      expect(q.lists[h.who].some((m) => m.from <= h.t && h.t < m.to)).toBe(true)
    }
    const [h] = hits
    expect(openAt(v, q, h.t, h.who)).toMatchObject({ tab: 'life', n: q.n, t: h.t, who: h.who })
    // (only what was asked about)
    expect(new Set(hitsOf(stripsOf(q, [h.act])).map((o) => o.act))).toEqual(new Set([h.act]))
    expect(hitsOf(stripsOf(q, []))).toEqual([])
  })
  it('says of whatever never came why, and all of it as text', () => {
    const came = new Set(hitsOf(stripsOf(q, [...ACTS.keys()])).map((h) => h.act))
    const none = [...ACTS.keys()].filter((a) => !came.has(a))
    expect(none.length).toBeGreaterThan(0)
    for (const a of none) expect(whyNot(q, a)).toMatch(/[א-ת]/)
    const [yes, no] = [[...came][0], none[0]]
    const text = textOf(v, q, [yes, no], stripsOf(q, [yes, no]))
    expect(text).toContain(`✓ ${labelOf(yes)}`)
    expect(text).toContain(`✗ ${labelOf(no)}`)
  })
  it('reads the time of a day', () => {
    expect(clock(0)).toBe('00:00')
    expect(clock(DAY / 2)).toBe('12:00')
    expect(clock(DAY * 0.75)).toBe('18:00')
    expect(minutes(DAY / 24)).toBe(60)
  })
})
