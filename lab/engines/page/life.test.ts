import { describe, expect, it } from 'vitest'
import { OFFERS } from '../life/offers'
import { arrives } from '../../../src/life/read'
import { HOUR, PICTURES, type Move, type Scene } from '../../../src/life/rows'
import { DAY_ONE, STOPPED, WORLD } from '../life/sample'
import { SCENES } from '../life/scenes'
import { begins, clearSide, digits, FIRST, ICONS, pictureOf, sayAt, sift, signAt, touched, words, type Spot } from './signs'

// What the living world's page says and when, without a page.

const at = (h: number, m = 0) => (h + m / 60) * HOUR
const spot = (x: number, y: number, rank: number): Spot => ({ x, y, w: 40, h: 46, rank, on: true })

describe('the clock', () => {
  it('says the hour in numbers and as one says it', () => {
    const said = [at(0), at(0, 15), at(4), at(7, 45), at(8, 20), at(11, 58), at(12, 30), at(16), at(18, 47), at(23, 55), at(24), at(24 + 13)]
    expect(said.map((t) => [digits(t), words(t)])).toEqual([
      ['00:00', 'חצות'],
      ['00:15', 'שתים עשרה ורבע בלילה'],
      ['04:00', 'ארבע לפנות בוקר'],
      ['07:45', 'רבע לשמונה בבוקר'],
      ['08:20', 'שמונה ורבע בבוקר'],
      ['11:58', 'שתים עשרה בצהריים'],
      ['12:30', 'שתים עשרה וחצי בצהריים'],
      ['16:00', 'ארבע אחר הצהריים'],
      ['18:47', 'רבע לשבע בערב'],
      ['23:55', 'חצות'],
      ['00:00', 'חצות'],
      ['13:00', 'אחת בצהריים'],
    ])
  })
  it('has a word for every minute of the day', () => {
    for (let m = 0; m < 24 * 60; m++) expect(words(at(0, m))).toMatch(/^(חצות|[א-ת]+( [א-ת]+)* (בלילה|לפנות בוקר|בבוקר|לפני הצהריים|בצהריים|אחר הצהריים|בערב))$/)
  })
})

describe('the sign over a head', () => {
  const l = DAY_ONE.lists.knitter
  const sit = l.find((m) => m.offer === 'sit')!
  const there = arrives(sit)
  it('shows for the first seconds of an act, by the pace', () => {
    expect(signAt(l, there - 1, 1, false)).toBeNull()
    expect(signAt(l, there + 1, 1, false)).toBe(sit.sign)
    expect(signAt(l, there + FIRST + 1, 1, false)).toBeNull()
    expect(signAt(l, there + FIRST + 1, 4, false)).toBe(sit.sign)
  })
  it('stays for whoever is followed, on the way too', () => {
    expect(signAt(l, there - 1, 1, true)).toBe(sit.sign)
    expect(signAt(l, sit.to - 1, 1, true)).toBe(sit.sign)
  })
  it('is never over someone who is not seen', () => {
    for (const [who, list] of Object.entries(DAY_ONE.lists))
      for (const m of list) if (m.hides) for (const t of [arrives(m), arrives(m) + 1, m.to - 0.1]) expect(signAt(list, t, 1, true), `${who} ${t}`).toBeNull()
  })
  it('waits in a scene for the last one', () => {
    const m = DAY_ONE.lists.baker.find((q) => q.scene === 'chat')!
    expect(begins(m)).toBe(m.since)
    expect(signAt(DAY_ONE.lists.baker, m.since! - 0.5, 1, false)).toBeNull()
    expect(signAt(DAY_ONE.lists.baker, m.since! + 0.5, 1, false)?.picture).toBe('talk')
  })
  it('shows the answer of whoever was stopped', () => expect(signAt(STOPPED.state.lists.beekeeper, STOPPED.at + 1, 1, false)?.line).toBe('הדבורים רגועות היום.'))
})

describe('the words of a scene', () => {
  const scene: Scene = { ...WORLD.rows.scenes.find((s) => s.id === 'chat')!, lines: ['א', 'ב', 'ג'] }
  const [baker, teacher] = ['baker', 'teacher'].map((who) => DAY_ONE.lists[who].find((q) => q.scene === 'chat')!)
  const said = (pace: number) => {
    const out: string[] = []
    for (let t = baker.from; t < baker.to; t += 0.25) {
      const two = [sayAt(7, 'baker', baker, scene, t, pace), sayAt(7, 'teacher', teacher, scene, t, pace)]
      expect(two[0] && two[1]).toBeFalsy()
      if (t < begins(baker)) expect(two).toEqual([null, null])
      for (const [k, s] of two.entries()) if (s && out[out.length - 1] !== `${k}${s}`) out.push(`${k}${s}`)
    }
    return out
  }
  it('are said by one at a time, in turn, none twice before all were', () => {
    const out = said(1)
    expect(out.length).toBeGreaterThanOrEqual(3)
    expect(out.map((s) => s[0]).slice(0, 3)).toEqual(['0', '1', '0'])
    expect(new Set(out.slice(0, 3).map((s) => s[1])).size).toBe(3)
  })
  it('are left out when nobody could read them', () => expect(said(20)).toEqual([]))
})

describe('room on the screen', () => {
  it('shows what matters more, and nothing over it', () => {
    const l = [spot(100, 100, 1), spot(120, 110, 5), spot(200, 100, 2), spot(300, 100, 0)]
    sift(l, 5)
    expect(l.map((s) => s.on)).toEqual([false, true, true, false])
  })
  it('shows no more than it is told', () => {
    const l = [spot(100, 100, 1), spot(200, 100, 3), spot(300, 100, 2)]
    sift(l, 2)
    expect(l.map((s) => s.on)).toEqual([false, true, true])
  })
  it('lifts what is said off another face, and leaves it out where it would be too far', () => {
    const l = [{ ...spot(100, 100, 5), w: 160, h: 30 }]
    sift(l, 5, [{ x: 140, y: 80, r: 12 }])
    expect([l[0].on, l[0].y]).toEqual([true, 68])
    const far = [{ ...spot(100, 300, 5), w: 160, h: 60 }]
    sift(
      far,
      5,
      [0, 1, 2, 3].map((k) => ({ x: 140, y: 280 - k * 25, r: 12 })),
    )
    expect(far[0].on).toBe(false)
    // (their own head is under it)
    const own = [spot(100, 100, 5)]
    sift(own, 5, [{ x: 100, y: 125, r: 12 }])
    expect([own[0].on, own[0].y]).toEqual([true, 100])
  })
  it('knows whom a finger meant', () => {
    const l = [{ x: 100, y: 100 }, { x: 130, y: 100 }] // prettier-ignore
    expect([touched(l, 119, 100), touched(l, 104, 90), touched(l, 200, 100)]).toEqual([1, 0, -1])
  })
  it('looks from a side that no house stands in', () => {
    const m = { at: [2, -7] } as unknown as Move
    // (straight north of the door is the house itself)
    const [side, far] = clearSide(WORLD.boxes, m.at, 10, Math.PI)
    expect(far).toBe(10)
    expect(Math.cos(side)).toBeGreaterThan(-0.3)
    expect(clearSide(WORLD.boxes, m.at, 10, 0.2)).toEqual([0.2, 10])
    // (the eye itself is not in a house either; between four houses it comes nearer)
    const house = (x: number, z: number) => ({ at: [x, z] as [number, number], half: [3, 3] as [number, number], yaw: 0 })
    expect(Math.abs(clearSide([house(0, 10)], [0, 0], 8, 0)[0])).toBeGreaterThan(0.4)
    expect(clearSide([house(0, 8), house(0, -8), house(8, 0), house(-8, 0), house(6, 6), house(-6, 6), house(6, -6), house(-6, -6)], [0, 0], 10, 0)[1]).toBeLessThan(6)
  })
})

it('every picture has an icon of its own', () => {
  expect(Object.keys(ICONS).toSorted()).toEqual([...PICTURES].toSorted())
  for (const p of PICTURES) {
    expect(ICONS[p], p).toMatch(/^(<(path|circle|ellipse) [^<>]*\/>)+$/)
    expect(ICONS[p], p).not.toMatch(/NaN|undefined/)
  }
  expect(new Set(Object.values(ICONS)).size).toBe(PICTURES.length)
})

it('whatever is done has a picture, though its sign is only a thing in the hand', () => {
  for (const o of [...OFFERS, ...SCENES]) expect(pictureOf(o.sign), o.id).not.toBeNull()
})
