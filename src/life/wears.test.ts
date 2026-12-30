import { expect, test } from 'vitest'
import { DAY, HOUR, type Move, type Offer, type Person, type Site, type World } from './rows'
import { CHANGE, LAZY, wears, wearsNext } from './wears'

// What one wears by what they set off to, and changed only where nobody sees it. A day by hand: home, out, home.

const site = (id: string, sort: string, more: Partial<Site> = {}) => ({ id, sort, thing: id, foot: [0, 0], at: [0, 0], yaw: 0, many: 1, ...more }) as unknown as Site
const row = (id: string, more: object) => ({ id, act: id, need: 'fun', by: [], ...more }) as unknown as Offer
const W = (month = 6, n = 1) =>
  ({
    n,
    month,
    sites: [site('h', 'home'), site('sq', 'square'), site('shower', 'basin', { roof: true }), site('room', 'seat', { roof: true })],
    rows: {
      scenes: [],
      offers: [
        row('nap', { need: 'sleep' }),
        row('run', { tags: ['sport'] }),
        row('sell', { need: 'work', life: ['baker'] }),
        row('sit', {}),
        row('dance', { in: ['party'] }),
        row('wash', { tags: ['wash'] }),
      ],
    },
  }) as unknown as World
const ann = { id: 'ann', home: 'h', life: 'baker' } as unknown as Person
/** a list of [what, hour it ends at] from five in the morning; `home`: inside, out of sight */
const day = (...l: [string, number][]): Move[] => {
  let from = 5 * HOUR
  return l.map(([what, h]) => {
    const m: Move = { from, to: (from = h * HOUR), at: [0, 0], yaw: 0, why: '' }
    if (what === 'home') return { ...m, site: 'h', hides: true }
    if (what === 'bed') return { ...m, site: 'h', hides: true, offer: 'nap' }
    if (what === 'wash') return { ...m, site: 'shower', hides: true, offer: 'wash' }
    if (what === CHANGE) return { ...m, site: 'room', act: CHANGE }
    return { ...m, site: what === 'in' ? 'room' : 'sq', offer: what === 'in' ? 'sit' : what }
  })
}
const at = (l: Move[], h: number, w = W(), rain?: (t: number) => boolean) => wears(w, ann, l, h * HOUR, { rain }).what

test('by what they set off to, from one shut door to the next', () => {
  const l = day(['bed', 7], ['sell', 11], ['sit', 13], ['home', 14], ['run', 16], ['home', 17], ['dance', 22], ['bed', 28])
  expect([6, 8, 12, 15, 18, 23].map((h) => at(l, h))).toEqual(['sleep', 'work', 'work', 'sport', 'out', 'sleep'])
  expect(wearsNext(W(), ann, l, 8 * HOUR)).toMatchObject({ what: 'sport', from: 13 * HOUR })
  // (one run in a long day out is no reason for shorts)
  expect(at(day(['bed', 7], ['sit', 13], ['run', 14], ['bed', 28]), 8, W(6, 3))).not.toBe('sport')
})
test('in a room open to view nothing changes but behind the screen, half way through it', () => {
  const l = day(['bed', 7], ['sit', 12], ['in', 13], [CHANGE, 14], ['dance', 20], ['bed', 28])
  expect([12.5, 13.4, 13.6, 19].map((h) => at(l, h, W(6, 3)))).toEqual(['plain', 'plain', 'out', 'out'])
  expect(wears(W(6, 3), ann, l, 19 * HOUR).seen).toBe(true)
})
test('a coat in the cold and the rain, over work too; a robe out of the shower, and none on whoever goes out from it', () => {
  const l = day(['bed', 7], ['sell', 13], ['bed', 28])
  expect(at(l, 8, W(1))).toBe('cold')
  expect(at(l, 8, W(6), () => true)).toBe('cold')
  expect(at(day(['bed', 18], ['wash', 19], ['in', 21], ['bed', 28]), 20)).toBe('robe')
  expect(at(day(['bed', 13], ['wash', 14], ['sit', 21], ['bed', 28]), 20)).toBe('plain')
})
test('one in ten stays in what they slept in, until noon at most', () => {
  const l = day(['bed', 8], ['sit', 13], ['home', 14], ['sit', 20], ['bed', 28])
  const lazy = Array.from({ length: 2000 }, (_, n) => at(l, 9, W(6, n))).filter((q) => q === 'sleep').length
  expect(lazy / 2000).toBeGreaterThan(LAZY - 0.03)
  expect(lazy / 2000).toBeLessThan(LAZY + 0.03)
  expect(Array.from({ length: 300 }, (_, n) => at(l, 15, W(6, n))).every((q) => q === 'plain')).toBe(true)
  expect(DAY).toBe(24 * HOUR)
})
