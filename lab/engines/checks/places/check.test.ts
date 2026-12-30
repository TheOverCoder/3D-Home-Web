import { expect, test } from 'vitest'
import { DAY, HOUR, type Move, type World } from '../../../../src/life/rows'
import { DAY_ONE, WORLD } from '../../life/sample'
import type { RoomIn } from '../../life/rooms'
import type { Lived } from '../lived'
import { Tally } from './check'

// The frozen day (life/sample.ts), whole, and broken in one way each.

const lived = (more: Partial<World> = {}, lists: Lived['lists'] = DAY_ONE.lists, rooms: Partial<RoomIn>[] = []): Lived => ({
  n: 7,
  world: { ...WORLD, ...more },
  rooms: rooms as RoomIn[],
  days: 1,
  lists,
  faults: [],
})
const found = (...all: Lived[]) => {
  const t = new Tally('all', (n, t, who) => ({ tab: 'life', n, month: 4, folk: false, t, who }))
  all.forEach((q) => t.add(q))
  return t.report()
}
const kinds = (...all: Lived[]) => found(...all).finds.map((f) => f.kind)
const offers = (id: string, more: object) => ({ rows: { ...WORLD.rows, offers: WORLD.rows.offers.map((o) => (o.id === id ? { ...o, ...more } : o)) } })
const doer = (id: string) => Object.entries(DAY_ONE.lists).find(([, l]) => l.some((m) => m.offer === id && m.site !== undefined))!
/** The seats of the bench as a room of somebody's. */
const inside = (home: string) => ({ sites: WORLD.sites.map((s) => (s.thing === 'bench' ? { ...s, of: home } : s)) })
const room = (home: string, tags: string[]) => ({ house: 'house', home, tags }) as Partial<RoomIn>

test('a whole day: nothing wrong and nothing odd, and each thing that was done is told once, where it was done', () => {
  const { finds, tables } = found(lived())
  expect(finds).toEqual([])
  const reads = Object.values(DAY_ONE.lists).flat().filter((m) => m.offer === 'read') // prettier-ignore
  const seat = tables.find((t) => t.title === 'על ספסל')!
  expect(seat.rows.find((r) => r[0] === 'קורא על הספסל')![1]).toBe(reads.length)
  // (two who eat together: once)
  expect(seat.rows.find((r) => String(r[0]).startsWith('אוכלים'))![1]).toBe(new Set(Object.values(DAY_ONE.lists).flat().filter((m) => m.scene === 'share').map((m) => m.since)).size) // prettier-ignore
  expect(tables.some((t) => t.title === 'בתוך הבית, לא נראה')).toBe(true)
})

test('an act that names its places, done in another: said once, with where and when', () => {
  const [who, l] = doer('read')
  const m = l.find((q) => q.offer === 'read')!
  const { finds } = found(lived(offers('read', { in: ['kitchen', 'study'] })))
  expect(finds.map((f) => [f.kind, f.what])).toEqual([['outside', 'קורא על הספסל (מקומה: #מטבח או #קריאה ולימוד)']])
  expect(finds[0].note).toContain('על ספסל')
  expect(finds[0].show).toMatchObject({ tab: 'life', n: 7, who })
  const t = (finds[0].show as { t: number }).t
  expect([t >= m.from, t < m.to]).toEqual([true, true])
  // in a room of that word it is at home
  expect(kinds(lived({ ...offers('read', { in: ['study'] }), ...inside('home:b') }, undefined, [room('home:b', ['study'])]))).not.toContain('outside')
  expect(kinds(lived(offers('eat', { in: ['kitchen'] })))).toEqual([])
})

test('somebody too young in a bar; a room nobody comes into', () => {
  const bar = (age: number) => lived({ ...inside('home:b'), people: WORLD.people.map((p) => ({ ...p, age, kid: undefined })) }, undefined, [room('home:b', ['bar'])])
  expect(kinds(bar(17))).toContain('young')
  expect(kinds(bar(18))).not.toContain('young')
  const none = lived({}, undefined, [room('home:b', ['living'])])
  expect(found(none).finds).toMatchObject([{ kind: 'empty', what: '#סלון', count: 1 }])
  // (a house nobody lives in is shut; a bar is for all)
  expect(kinds(lived({}, undefined, [room('home:z', ['living'])]))).toEqual([])
  expect(kinds(lived({}, undefined, [room('home:z', ['bar'])]))).toEqual(['empty'])
  // reading is no party, till it says that it is
  const party = (more: object) => found(lived({ ...offers('read', more), ...inside('home:b') }, undefined, [room('home:b', ['party'])]))
  expect(party({}).finds).toContainEqual(expect.objectContaining({ kind: 'alien', what: '#מסיבה' }))
  // (three days of it, and none of a party's own was done, though there is one)
  const own = { rows: { ...WORLD.rows, offers: [...WORLD.rows.offers, { ...WORLD.rows.offers[0], id: 'toast', by: ['seat' as const], in: ['party' as const] }] } }
  const q = lived({ ...own, ...inside('home:b') }, undefined, [room('home:b', ['party'])])
  expect(found(...Array.from({ length: 3 }, () => q)).finds[0]).toMatchObject({ kind: 'own', what: '#מסיבה', count: 3 })
  expect(kinds(...Array.from({ length: 2 }, () => q))).not.toContain('own')
  expect(party({}).finds[0].count - 1).toBe(party({ in: ['party'] }).finds[0].count)
})

test('one act that takes a place over, and one hour that is like no other', () => {
  const at = (offer: string, h: number, secs: number): Move => ({ from: h * HOUR, to: h * HOUR + secs, at: [-4.4, 4.62], yaw: 0, seat: 0.45, site: 'seat:0', offer, act: 'read', why: 'x' }) as Move
  const rows = (more_ = ['d', 'e', 'f', 'g', 'h']) => ({
    rows: { ...WORLD.rows, offers: [...WORLD.rows.offers, ...['a', 'b', 'c', ...more_].map((id) => ({ ...WORLD.rows.offers.find((o) => o.id === 'read')!, id, why: id }))] },
  })
  const day = (reads: number, last: number, more = rows()) => {
    const l = Array.from({ length: 24 }, (_, k) => at(['read', 'a', 'b', 'c'][k % 4], 9 + k * 0.25, k % 4 ? 8 : reads))
    return lived(more, { ...Object.fromEntries(WORLD.people.map((p) => [p.id, []])), teacher: [...l, at('a', last, 8)] })
  }
  expect(kinds(day(8, 15.5))).toEqual([])
  expect(found(day(13, 15.5)).finds).toMatchObject([{ kind: 'most', what: 'על ספסל: קורא על הספסל', note: '34% מהזמן' }])
  // (where little can be done, much of it goes to each)
  expect(kinds(day(13, 15.5, rows([])))).toEqual([])
  // (three days of it: enough times to know its hours)
  const odd = (h: number) => found(day(8, 15.5), day(8, 15.5), day(8, h), day(8, 15.5)).finds
  expect(odd(15.5)).toEqual([])
  expect(odd(23)).toMatchObject([{ kind: 'hour', what: 'על ספסל: a', count: 1, show: { t: 23 * HOUR } }])
  expect(DAY).toBe(24 * HOUR)
})

test('what could happen in its own place and never did, in twenty places', () => {
  const q = lived({ ...offers('play', { in: ['study'], by: ['seat'], who: undefined }), ...inside('home:b') }, undefined, [room('home:b', ['study'])])
  const few = Array.from({ length: 19 }, () => q)
  expect(kinds(...few)).not.toContain('never')
  expect(found(...few, q).finds.find((f) => f.kind === 'never')).toMatchObject({ what: '#קריאה ולימוד: קופצת בחצר', count: 20 })
  expect(found(q).tables.find((t) => t.title.startsWith('#'))!.more!.items).toContain('קופצת בחצר')
})
