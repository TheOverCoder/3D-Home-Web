import { expect, test } from 'vitest'
import { AGAIN, AT_ONCE, BESIDE, clear, LONGEST, NEAR, Notice, REST, roomBeside, ROUND, seen, type Seen } from './notice'
import type { Box, P } from './rows'

const HOUSE: Box = { at: [0, 0], half: [2, 2], yaw: 0.3 }
const FPS = 20
const crowd = (n: number, traits: readonly string[] = []) => Array.from({ length: n }, (_, k) => ({ id: `p${k}`, traits }))
/** Someone who stands at a place and looks to the player's. */
const at = (x: number, z: number, more: Partial<Seen> = {}): Seen => ({ ...seen(), away: false, x, z, yaw: Math.atan2(-x, 20 - z), ...more })
type Look = { k: number; from: number; long: number; does: string }
/** What came of so many seconds beside them. The player stands at (0, 20), or goes as `me` says. */
function watch(w: Notice, people: Seen[], secs: number, me: (t: number) => P | null = () => [0, 20], each?: (t: number) => void): Look[] {
  const out: Look[] = []
  const open: (Look | null)[] = people.map(() => null)
  for (let i = 0; i < secs * FPS; i++) {
    const t = i / FPS
    each?.(t)
    w.step(t, me(t), people)
    let now = 0
    people.forEach((_, k) => {
      const g = w.of(k)
      const on = t < g.until
      if (on) now++
      if (on && !open[k]) out.push((open[k] = { k, from: t, long: 0, does: g.does }))
      if (on) open[k]!.long = t + 1 / FPS - open[k]!.from
      else open[k] = null
    })
    expect(now, `at once, at ${t}`).toBeLessThanOrEqual(AT_ONCE)
  }
  return out
}
const ring = (n: number, more: Partial<Seen> = {}) => Array.from({ length: n }, (_, k) => at(Math.sin(k) * 3, 20 - Math.abs(Math.cos(k) * 3), more))

test('a few look, for a moment, and then not for a good while; not everybody, and not in step', () => {
  const looks = watch(new Notice({ n: 3, boxes: [] }, crowd(8)), ring(8), 200)
  expect(looks.length).toBeGreaterThan(8)
  for (const q of looks) expect(q.long, `${q.k} at ${q.from}`).toBeLessThanOrEqual(LONGEST + 0.1)
  for (let k = 0; k < 8; k++) {
    const own = looks.filter((q) => q.k === k)
    for (let i = 1; i < own.length; i++) expect(own[i].from - own[i - 1].from - own[i - 1].long, `${k} rests`).toBeGreaterThan(REST[0] - 0.2)
  }
  // (somebody lets them be the first time, of so many)
  const soon = Array.from({ length: 40 }, (_, n) => watch(new Notice({ n, boxes: [] }, crowd(1)), ring(1), 5).length)
  expect(soon.filter((n) => n === 0).length).toBeGreaterThan(3)
  expect(soon.filter((n) => n === 1).length).toBeGreaterThan(20)
})
test('asleep, behind a house, their back turned, too far, or nobody there: nobody looks', () => {
  const none = (people: Seen[], boxes: Box[] = [], me?: () => P | null) => {
    for (let n = 0; n < 12; n++) expect(watch(new Notice({ n, boxes }, crowd(people.length, ['warm'])), people, 30, me)).toEqual([])
  }
  none([at(0, 17, { away: true })])
  none([at(0, 17, { yaw: Math.PI })])
  none([at(0, 17, { yaw: ROUND + 0.05 })])
  none([at(0, 20 - NEAR - 0.1)])
  none([at(0, 17)], [], () => null)
  const wall = { ...HOUSE, half: [1.3, 1.3] as P }
  none([at(0, -2.2)], [wall], () => [0, 2.2])
  // (over a bench they do)
  expect(watch(new Notice({ n: 1, boxes: [{ ...wall, half: [1.3, 0.3] }] }, crowd(1, ['warm'])), [{ ...at(0, -2.2), yaw: 0 }], 30, () => [0, 2.2]).length).toBeGreaterThan(0)
})
test('a greeting once a meeting and rarely again; a hand only from who has one free, and never from the quiet', () => {
  const all = (traits: string[], more: Partial<Seen> = {}) =>
    // (the player goes off and comes back every fifty seconds)
    Array.from({ length: 30 }, (_, n) => watch(new Notice({ n, boxes: [] }, crowd(1, traits)), [at(0, 17, more)], 400, (t) => (t % 50 < 40 ? [0, 20] : [0, 40])))
  const count = (l: Look[][], does: string) => l.flat().filter((q) => q.does === does).length
  const warm = all(['tidy', 'warm'])
  for (const l of warm) {
    const hi = l.filter((q) => q.does !== 'look')
    for (let i = 1; i < hi.length; i++) expect(hi[i].from - hi[i - 1].from).toBeGreaterThan(AGAIN)
  }
  expect(count(warm, 'wave')).toBeGreaterThan(20)
  const quiet = all(['quiet'])
  expect(count(quiet, 'wave')).toBe(0)
  expect(count(quiet, 'nod')).toBeGreaterThan(5)
  const full = all(['warm'], { full: true })
  expect(count(full, 'wave')).toBe(0)
  expect(count(full, 'nod')).toBeGreaterThan(20)
  // (who has just been spoken to does not greet as if for the first time)
  const w = new Notice({ n: 1, boxes: [] }, crowd(1, ['warm']))
  const one = at(0, 17)
  const after = watch(w, [one], 150, undefined, (t) => (one.spoken = t < 7))
  expect(after.filter((q) => q.from < 7 || q.does !== 'look')).toEqual([])
})
test('who would walk into the player wishes to be beside them until they are past, on the side there is room', () => {
  const walk = (x: number, room?: (k: number, side: number) => boolean) => {
    const w = new Notice({ n: 1, boxes: [] }, crowd(1), room)
    const one = at(x, 14, { yaw: 0, speed: 1.1 })
    let [side, past] = [0, 0]
    watch(w, [one], 10, undefined, (t) => {
      const s = w.of(0).side
      if (Math.abs(s) > Math.abs(side)) side = s
      if (one.z > 20.7 && s) past++
      one.z = 14 + t * 1.1
    })
    expect(past).toBe(0)
    return side
  }
  // (x is to the left of who looks to +z: the player is on their right, so they go left)
  expect(walk(0.3, () => true)).toBeCloseTo(BESIDE - 0.3)
  expect(walk(-0.3, () => true)).toBeCloseTo(0.3 - BESIDE)
  expect(walk(1, () => true)).toBe(0)
  expect(walk(0.3, () => false)).toBe(0)
  expect(walk(0.1, (_, side) => side < 0)).toBeCloseTo(-0.1 - BESIDE)
})
test('there is room beside a way only where nothing hard and no water is, and none at its end', () => {
  const pond: P[] = [[3, -2], [5, -2], [5, 2], [3, 2]] // prettier-ignore
  const w = { boxes: [HOUSE], pond, mid: [0, 0] as P, r: 30 }
  /** along z at this x, so far from its end; + is to larger x */
  const by = (x: number, side: number, left = 9) => roomBeside(w, { long: 9, secs: left, at: (s) => [x, -1 + s], heads: () => 0 }, 0, side)
  expect(by(9, 0.7)).toBe(0.7)
  expect(by(9, 0.7, 1.5)).toBe(0)
  expect(by(2.75, -0.7)).toBeGreaterThan(-0.3)
  expect(by(2.75, 0.7)).toBe(0)
  expect(clear(w, 4, 0)).toBe(false)
  expect(clear(w, 1.5, 0)).toBe(false)
  for (let x = -6; x < 6; x += 0.1) for (const side of [-0.7, 0.7]) for (let u = 0, k = by(x, side); k && u <= 1.6; u += 0.2) expect(clear(w, x + k, -1 + u)).toBe(true)
})
