import { expect, test, vi } from 'vitest'
import { PARTS } from '../../people/engine/parts'
import type { Recipe } from '../../people/engine/recipe'
import type { Card } from '../../people/engine/rules'
import type { Ready } from '../../people/engine/cut'
import { DAY, HOUR, type Move, type Person, type World } from '../../../src/life/rows'
import { CHANGE, SWAP } from '../../../src/life/wears'
import { Dresses, leaning } from './dresses'
import { LOOKS } from './look'
import type { Taste } from '../../../src/life/self'

// Clothes while a day is played: the body in the next outfit is made ahead, one at a time, and put on only where nobody sees.

// (the mesh itself needs the baked parts: here it is only that it is there)
vi.mock('../../people/engine/cut', () => ({ dressing: function* () { yield; return { p: null, at: () => {} } } })) // prettier-ignore
const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const who = { id: 'teacher', home: 'h', life: 'teacher', friends: {} } as unknown as Person
const world = { n: 3, month: 6, people: [who], sites: [], rows: { offers: [{ id: 'dance', act: 'dance', need: 'fun', by: [], in: ['party'] }], scenes: [] } } as unknown as World
const move = (from: number, to: number, more: Partial<Move>): Move => ({ from: from * HOUR, to: to * HOUR, at: [0, 0], yaw: 0, why: '', ...more })
/** a day in the open room: something, the change behind the screen, something */
const l = [move(8, 12, { offer: 'sit' }), move(12, 12.4, { act: CHANGE }), move(12.4, 20, { offer: 'sit' })]
const at = (u: number) => (12 + 0.4 * u) * HOUR
const tick = () => new Promise((ok) => setImmediate(ok))

/** The day played from an hour to another, a tenth of a second at a time: what was made, and when each was put on. */
async function played(seen: boolean, till: number) {
  const made: Recipe[] = []
  const on: number[] = []
  let t = 0
  const d = new Dresses(world, LOOKS, cards, {
    make: async (r) => (made.push(r), { recipe: r } as unknown as Ready),
    redress: () => on.push(t),
    seen: () => seen,
  })
  const step = async (now: number) => {
    d.step({ teacher: l }, (t = now))
    await tick()
  }
  for (let k = 0; k < 60 && !d.settled; k++) await step(11 * HOUR)
  const before = on.length
  const first = d.now('teacher', { teacher: l }, t)!.on
  const early = made.length
  for (let s = 11 * HOUR; s < till; s += 0.1) {
    await step(s)
    if (s < at(0) - 50) expect(made.length, 'nothing is made long before').toBe(early)
  }
  return { on: on.slice(before), changed: d.now('teacher', { teacher: l }, t)!.on !== first, made: made.length - early }
}

test('in an open room the clothes change behind the screen alone, in the middle of it, in one made for it just before', async () => {
  const q = await played(true, 13 * HOUR)
  expect(q.changed).toBe(true)
  expect(q.made).toBe(1)
  expect(q.on.length).toBe(1)
  expect(q.on[0]).toBeGreaterThanOrEqual(at(SWAP))
  expect(q.on[0]).toBeLessThan(at(SWAP + 0.05) + 0.2)
})
test('who is seen all the time and is at no screen keeps on what they have', async () => {
  expect((await played(true, 11.9 * HOUR)).on).toEqual([])
})
test('behind a door that is not their home they stay in what they came in', async () => {
  const on: string[] = []
  const d = new Dresses(world, LOOKS, cards, { make: async (r) => ({ recipe: r }) as unknown as Ready, redress: (id) => on.push(id), seen: () => false })
  const lists = { teacher: [move(8, 9, { offer: 'sit' }), move(9, 12, { site: 'school', hides: true }), move(12, 13, { site: 'h', hides: true }), move(13, 20, { offer: 'dance' })] }
  for (let k = 0; k < 60 && !d.settled; k++) {
    d.step(lists, 8.5 * HOUR)
    await tick()
  }
  const { on: was } = d.now('teacher', lists, 8.5 * HOUR)!
  on.length = 0
  for (let s = 8.5 * HOUR; s < 11.9 * HOUR; s += 0.5) {
    d.step(lists, s)
    await tick()
  }
  expect(on).toEqual([])
  expect(d.now('teacher', lists, 11.8 * HOUR)!.on).toBe(was)
})
test('what the player puts on is on at once, and what they praise is taken more often after', async () => {
  const on: string[] = []
  const d = new Dresses(world, LOOKS, cards, { make: async (r) => ({ recipe: r }) as unknown as Ready, redress: (id) => on.push(id), seen: () => true })
  const lists = { teacher: [move(8, 20, { offer: 'sit' })] }
  const run = async (t: number) => {
    for (let k = 0; k < 60; k++) {
      d.step(lists, t + k * 0.01)
      await tick()
    }
  }
  await run(9 * HOUR)
  const { closet } = d.now('teacher', lists, 9 * HOUR)!
  const out = closet.outfits.findIndex((o) => o.for === 'out')
  on.length = 0
  d.wear('teacher', out, lists, 9 * HOUR)
  await run(9 * HOUR + 1)
  expect(on).toEqual(['teacher'])
  expect(d.now('teacher', lists, 9 * HOUR + 2)).toMatchObject({ on: out, mine: true, liked: false })
  d.praise('teacher')
  expect(d.now('teacher', lists, 9 * HOUR + 2)!.liked).toBe(true)
  // (forty plain days: never this one before it was praised, for it is for going out; about half of them after)
  let times = 0
  for (let day = 1; day <= 40; day++) {
    const l = { teacher: [{ ...move(8, 20, { offer: 'sit' }), from: day * DAY + 8 * HOUR, to: day * DAY + 20 * HOUR }] }
    for (let k = 0; k < 4; k++) {
      d.step(l, day * DAY + 9 * HOUR + k * 0.01)
      await tick()
    }
    if (d.now('teacher', l, day * DAY + 9 * HOUR)!.on === out) times++
  }
  expect(times).toBeGreaterThan(8)
  expect(times).toBeLessThan(34)
})
test('a good friend sways the colour and the style; never a style of their own, and no friend changes nothing', () => {
  const taste = (colour: string, style: string | null) =>
    ({ tight: 0.3, crossed: 0, colour: { id: colour, often: 0.3 }, style: style && { id: style, often: 0.8 }, neat: 0.5, surprise: 0.1, mark: null }) as unknown as Taste
  const near = { id: 'a', friends: { b: 0.8 } } as unknown as Person
  const count = (own: string | null, friends = near) => {
    const tastes = new Map([['a', taste('red', own)], ['b', taste('blue', 'folk')]]) // prettier-ignore
    const all = Array.from({ length: 1000 }, (_, n) => leaning(friends, tastes, n))
    return {
      colour: all.filter((q) => q.colour.id === 'blue').length,
      style: all.filter((q) => q.style?.id === 'folk').length,
      less: all.every((q) => !q.style || q.style.id !== 'folk' || q.style.often < 0.8),
    }
  }
  const q = count(null)
  expect(q.colour).toBeGreaterThan(250)
  expect(q.colour).toBeLessThan(350)
  expect(q.style).toBeGreaterThan(550)
  expect(q.style).toBeLessThan(650)
  expect(q.less, 'less often than the friend').toBe(true)
  expect(count('city').style).toBe(0)
  expect(count(null, { id: 'a', friends: { b: 0.2 } } as unknown as Person)).toMatchObject({ colour: 0, style: 0 })
})
