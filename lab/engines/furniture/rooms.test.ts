import { expect, test } from 'vitest'
import { AREA_TAGS, areaTag } from '../../../src/life/areas'
import { surprise } from '../base/engine'
import { wrong } from '../base/trial'
import { ACTS } from '../motion/acts'
import { ROOMS } from './groups'
import { laid, room } from './room'

// What a room is for, and the three that came with those words: the bar, the party's room, the bathroom's shower.

const made = (kind: string, seed: number) => {
  const r = surprise(room, seed)
  return laid(room.settle!({ ...r.values, room: kind, season: 'none', shape: 'plain' }), r.seed)
}
const SEEDS = [1, 2, 3, 5, 8, 11, 13, 20]

test('every kind of room says what it is for, in words there are', () => {
  for (const r of ROOMS) {
    expect(r.tags.length, r.id).toBeGreaterThan(0)
    expect(
      r.tags.filter((t) => !areaTag(t)),
      r.id,
    ).toEqual([])
    expect(new Set(r.tags).size, r.id).toBe(r.tags.length)
  }
  // (and every word has a room: a # that offers nothing is not shown)
  expect(AREA_TAGS.filter((t) => !ROOMS.some((r) => (r.tags as string[]).includes(t.id))).map((t) => t.id)).toEqual([])
  expect(ROOMS.find((r) => r.id === 'bar')!.tags).toEqual(['bar'])
  expect(ROOMS.find((r) => r.id === 'party')!.tags).toEqual(['party'])
})
test('a bar: stools one sits on before the counter, bottles behind it, and a place to stand and pour', () => {
  for (const seed of SEEDS) {
    const R = made('bar', seed)
    const counter = R.L.items.find((i) => i.kind === 'cafebar')!
    expect(counter, `${seed}`).toBeDefined()
    const stools = R.L.items.filter((i) => i.kind === 'barstool')
    expect(stools.length, `${seed}`).toBeGreaterThanOrEqual(3)
    for (const s of stools) {
      const sit = s.marks.find((m) => m.kind === 'sit')!
      expect(ACTS.has(sit.act!), `${seed} ${sit.act}`).toBe(true)
      expect(s.z, `${seed}`).toBeGreaterThan(counter.z1)
    }
    expect(
      R.L.items.some((i) => i.kind === 'goods'),
      `${seed}`,
    ).toBe(true)
    // behind the counter, turned to the room
    const behind = R.stands.filter((m) => m.at[2] < counter.z0 && m.at[0] > counter.x0 && m.at[0] < counter.x1)
    expect(
      behind.map((m) => m.act),
      `${seed}: ${R.stands.map((m) => m.act).join()}`,
    ).toContain('tap-pour')
    // (at the taps, and nobody's knees in the counter)
    expect(Math.abs(behind.find((m) => m.act === 'tap-pour')!.at[0] - counter.x0 - 0.42), `${seed}`).toBeLessThan(0.05)
    for (const s of stools) expect(s.z - counter.z1, `${seed}`).toBeGreaterThan(0.45)
  }
})
test('a party: a floor left free with dancers on it, the music, a table with the cake, chairs by the walls', () => {
  for (const seed of SEEDS) {
    const R = made('party', seed)
    const has = (k: string) => R.L.items.filter((i) => i.kind === k).length
    expect([has('music'), has('dining'), has('cake')], `${seed}`).toEqual([1, 1, 1])
    expect(has('chair'), `${seed}`).toBeGreaterThanOrEqual(2)
    const floor = R.L.keep.find((k) => k.of === 'dance')!
    // nothing stands on it but who dances
    for (const i of R.L.items) if (!i.soft && i.y0 < 1.5) expect(i.x1 < floor.x0 || i.x0 > floor.x1 || i.z1 < floor.z0 || i.z0 > floor.z1, `${seed} ${i.kind}`).toBe(true)
    const on = R.stands.filter((m) => m.at[0] > floor.x0 && m.at[0] < floor.x1 && m.at[2] > floor.z0 && m.at[2] < floor.z1)
    expect(on.length, `${seed}`).toBeGreaterThanOrEqual(3)
    for (const m of on) expect(ACTS.get(m.act!)?.tags, `${seed} ${m.act}`).toContain('dance')
    for (const [k, m] of on.entries()) for (const o of on.slice(k + 1)) expect(Math.hypot(m.at[0] - o.at[0], m.at[2] - o.at[2]), `${seed}`).toBeGreaterThan(0.8)
  }
})
test('a bathroom: nobody is put on the toilet, in the bath or in the shower', () => {
  let showers = 0
  for (const seed of SEEDS) {
    const R = made('bathroom', seed)
    const hidden = R.L.items.filter((i) => ['toilet', 'bath', 'shower'].includes(i.kind))
    showers += hidden.filter((i) => i.kind === 'shower').length
    for (const i of hidden) {
      expect(
        i.marks.filter((m) => m.kind === 'sit' || m.kind === 'lie' || m.kind === 'stand'),
        `${seed} ${i.kind}`,
      ).toEqual([])
      for (const m of R.stands) expect(m.at[0] > i.x0 && m.at[0] < i.x1 && m.at[2] > i.z0 && m.at[2] < i.z1, `${seed} ${i.kind} ${m.act}`).toBe(false)
    }
  }
  expect(showers).toBeGreaterThanOrEqual(SEEDS.length - 2)
})
test("the three are whole: nothing loose, nothing in the air, under the room's ceiling", () => {
  const out: string[] = []
  for (const kind of ['bar', 'party', 'bathroom'])
    for (const seed of [3, 8, 13, 20]) {
      const r = surprise(room, seed)
      const v = room.settle!({ ...r.values, room: kind, season: 'none' })
      out.push(...wrong(`${kind} ${seed}`, room.make(v, r.seed), room.most).map((w) => `${kind} ${seed}: ${w}`))
    }
  expect(out).toEqual([])
}, 60_000)
