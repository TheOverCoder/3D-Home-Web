import { mayEnter } from '../../../src/life/areas'
import { expect, test } from 'vitest'
import { settled, surprise } from '../base/engine'
import { ROOMS } from '../furniture/groups'
import { furnish } from '../furniture/room'
import place from '../place/engine'
import { THEMES } from '../place/themes'
import { fromBox, ground } from '../../../src/life/ground'
import { DAY, INSIDE, type Box, type P, type Sort } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, write } from '../../../src/life/write'
import { PEOPLE } from './lives'
import { worldOf } from './of-place'
import { judged, live } from './people.hunt'
import { landOf, livedIn, otherOf, outside, roomFor, T, within } from './rooms'
import { ALL as ROWS } from './events'
import { LIVED } from './sites'

// A home's room in the place's ground: made to its house's measure, open to whoever walks, the same world twice; and the
// days written in such places hold, by the judge and by the hunter's own.

const ROOM_TAGS = Object.fromEntries(ROOMS.map((r) => [r.id, r.tags]))
const TOWN = { life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }
/** Thirty places: towns, and two of every other kind. */
const PLACES = [...Array.from({ length: 6 }, (_, k): [string, number] => ['town', k + 1]), ...THEMES.filter((t) => t.id !== 'town').flatMap((t, k): [string, number][] => [[t.id, 40 + k], [t.id, 80 + k]])].slice(0, 30) // prettier-ignore
const planOf = (style: string, n: number) => place.make(settled(place, { ...surprise(place, n, { style }).values, ...TOWN, where: style }), n)
const cornersOf = (b: Box): P[] => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]): P => [b.at[0] + i * b.half[0] * Math.cos(b.yaw) + j * b.half[1] * Math.sin(b.yaw), b.at[1] - i * b.half[0] * Math.sin(b.yaw) + j * b.half[1] * Math.cos(b.yaw)]) // prettier-ignore

test('every lived house of thirty places: its room stands inside its boxes and is open from the door to every spot, or it has none', () => {
  const sum = { frames: 0, houses: 0, lived: 0, rooms: 0, spots: 0, marks: 0, toilets: 0, waits: 0, basins: 0, tvs: 0, tvWished: 0, screens: 0, kinds: {} as Record<string, number> }
  const wrong: string[] = []
  for (const [style, n] of PLACES) {
    const plan = planOf(style, n)
    const got = worldOf(n, plan, ROWS, PEOPLE, true)
    const plain = worldOf(n, plan, ROWS, PEOPLE)
    if (!got.world || !plain.world) {
      wrong.push(`${style} ${n}: ${got.world ? '' : got.why} ${plain.world ? '' : plain.why}`)
      continue
    }
    const grid = { mid: plan.ground!.mid, r: plan.ground!.r }
    const land = ground(got.world)
    const road = got.world.sites.find((s) => s.sort === 'road') ?? got.world.sites.find((s) => !INSIDE.has(s.sort))!
    const other = otherOf(
      n,
      plan.items.flatMap((i, a) => i.spots.flatMap((s, b) => (livedIn(i, s) ? [`${i.what}${a}.${b}`] : []))),
    )
    for (const [a, i] of plan.items.entries())
      for (const [b, s] of i.spots.entries()) {
        if (i.what !== 'house') continue
        sum.houses++
        if (LIVED.has(i.recipe.values.kind as string)) sum.lived++
        const id = `${i.what}${a}.${b}`
        const f = roomFor(i, s, id, n, grid, other?.house === id ? other.kind : undefined)
        if (f) expect(f.room.tags, id).toEqual(ROOM_TAGS[f.room.kind])
        expect(!!f, id).toBe(!!got.rooms!.find((r) => r.house === id))
        if (!f) continue
        sum.rooms++
        sum.kinds[f.room.kind] = (sum.kinds[f.room.kind] ?? 0) + 1
        // inside the house's boxes as they were: every corner of its walls and pieces
        const walls = f.boxes.filter(
          (q) => fromBox(q, ...f.room.at) < Math.hypot(...f.room.half) + 0.5 && Math.hypot(q.at[0] - f.room.at[0], q.at[1] - f.room.at[1]) < Math.hypot(...f.room.half) + 0.6,
        )
        for (const q of walls)
          for (const c of cornersOf(q))
            if (!plain.world.boxes.some((o) => fromBox(o, ...c) < 0.011)) wrong.push(`${style} ${n} ${id}: a ${f.room.kind} stands out of its house at ${c.map((v) => v.toFixed(1)).join()}`)
        // open: from before the door to every spot it has, in its own ground and in the place's
        const own = landOf(f, grid)
        const mine = got.world.sites.filter((q) => q.id.startsWith(`${id}:in:`) || q.id === f.room.home)
        sum.spots += mine.length
        sum.marks += f.wants.length
        if (f.room.kind === 'living') sum.tvWished += f.wants.some((q) => q.sort === 'tv') ? 1 : 0
        for (const q of mine) {
          if (!own.way(outside(f.room), q.foot)) wrong.push(`${style} ${n} ${q.id}: no way from the door, in the room's own ground`)
          if (!land.way(road.foot, q.foot)) wrong.push(`${style} ${n} ${q.id}: no way from the road`)
        }
        const has = (sort: Sort) => mine.filter((q) => q.sort === sort).length
        expect(has('home'), `${id} home`).toBe(1)
        // (whoever goes home is seen no more inside a wall: in the inner door, or in the frame of the front door)
        const gone = within(f.room, ...mine.find((q) => q.sort === 'home')!.at)
        const [hx, hz] = f.room.half
        const inner = gone[0] > hx && gone[0] < hx + T && Math.abs(gone[1]) < hz
        const frame = gone[1] < -hz && gone[1] > -hz - T && Math.abs(gone[0]) < hx
        expect(inner || frame, `${id}: home is at ${gone.map((v) => v.toFixed(2)).join()} of ${f.room.half.join()}`).toBe(true)
        sum.frames += frame ? 1 : 0
        sum.toilets += has('toilet')
        sum.waits += has('wait')
        sum.basins += Math.min(1, has('basin'))
        sum.tvs += Math.min(1, has('tv'))
        // (whoever stands at a sink or a stove is told its real edge: a counter's height, a step before the feet)
        for (const q of mine.filter((o) => o.sort === 'basin' || o.sort === 'stove')) {
          const e = f.room.edges.find((o) => Math.hypot(o.at[0] - q.foot[0], o.at[1] - q.foot[1]) < 0.15)
          expect(e, q.id).toBeDefined()
          expect(e!.rim, q.id).toBeGreaterThan(0.45)
          expect(e!.rim, q.id).toBeLessThanOrEqual(1.2)
          expect(e!.front, q.id).toBeLessThan(0.6)
        }
        // (free floor before the screen: 1.2 to 2 m from it and turned to it)
        for (const q of mine.filter((o) => o.sort === 'screen')) {
          sum.screens++
          const [dx, dz] = [q.at[0] - q.foot[0], q.at[1] - q.foot[1]]
          expect(Math.hypot(dx, dz), q.id).toBeGreaterThan(1.15)
          expect(Math.hypot(dx, dz), q.id).toBeLessThan(2.3)
          expect(Math.cos(Math.atan2(dx, dz) - q.yaw), q.id).toBeGreaterThan(0.9)
        }
        // (a wait is beside a toilet, never without one)
        expect(has('wait')).toBeLessThanOrEqual(has('toilet'))
      }
    // a house without a room is as it was: the same home spot
    for (const q of plain.world.sites.filter((s) => s.sort === 'home'))
      if (!got.rooms!.some((r) => r.home === q.id))
        expect(
          got.world.sites.find((s) => s.id === q.id),
          q.id,
        ).toEqual(q)
  }
  console.log(sum)
  expect(wrong).toEqual([])
  expect(sum.rooms).toBeGreaterThan(20)
  expect(sum.toilets).toBeGreaterThan(sum.rooms / 2)
}, 600_000)
test('the same place is the same world with its rooms, plain data; without them nothing is said of rooms', () => {
  const plan = planOf('town', 1)
  const [a, b] = [worldOf(1, plan, ROWS, PEOPLE, true), worldOf(1, plan, ROWS, PEOPLE, true)]
  expect(a).toEqual(b)
  expect(JSON.parse(JSON.stringify(a))).toEqual(a)
  expect(worldOf(1, plan, ROWS, PEOPLE)).not.toHaveProperty('rooms')
  // a room is made again from what the world keeps of it, with its walls apart and the television it was asked for
  const r = a.world && a.rooms!.find((q) => q.kind === 'living')
  if (r) {
    const made = furnish(r.values, r.seed, undefined, r.ask)
    expect(Object.keys(made.walls ?? {})).toEqual(['back', 'right'])
    expect(made.L.items.some((i) => i.kind === 'television')).toBe(true)
    expect([made.hx, made.hz]).toEqual(r.half)
  }
})
test('one house of a place at most has a room of another kind, and every third place none', () => {
  const houses = ['a', 'b', 'c']
  const got = Array.from({ length: 12 }, (_, n) => otherOf(n, houses))
  expect(got.filter(Boolean).length).toBe(8)
  // (the bedroom came last: the places that had a room of another kind before have the same one)
  expect(got.slice(0, 3).map((o) => o?.kind)).toEqual(['bar', 'party', 'bathroom'])
  expect(new Set(got.flatMap((o) => (o ? [o.kind] : [])))).toEqual(new Set(['bar', 'party', 'bathroom', 'bedroom']))
  for (const o of got) if (o) expect(houses).toContain(o.house)
  expect(otherOf(0, [])).toBeNull()
})
test('nobody lives behind a door they may not enter: a house with a bar is no home of a child, and the days still hold', () => {
  let bars = 0
  for (const [style, n] of [
    ['island', 0],
    ['sea', 0],
    ['desert', 6],
  ] as const) {
    const w = worldOf(n, planOf(style, n), ROWS, PEOPLE, true)
    if (!w.world) throw new Error(w.why)
    const bar = w.rooms!.filter((r) => r.kind === 'bar')
    bars += bar.length
    for (const r of bar) {
      expect(r.tags).toEqual(['bar'])
      for (const p of w.world.people) if (p.home.startsWith(`${r.house}:`)) expect(mayEnter(p, r.tags), `${style} ${n} ${p.id}`).toBe(true)
    }
    expect(faults(w.world, write(w.world, begin(w.world), DAY)).map((f) => `${style} ${n}: ${f.rule} ${f.who} ${f.what}`)).toEqual([])
  }
  expect(bars).toBe(3)
})
/** What is done at a home's stove, bed and sink. */
const HOME = ['soup', 'oven', 'nap', 'toilet', 'wash-soap', 'dishes']
test('days in places with rooms hold: by the judge, and by the hunter in a few towns', () => {
  let [inside, tv] = [0, 0]
  const seen: Record<string, number> = {}
  for (const [style, n] of PLACES.slice(0, 12)) {
    const got = worldOf(n, planOf(style, n), ROWS, PEOPLE, true)
    if (!got.world) continue
    const s = write(got.world, begin(got.world), 2 * DAY)
    expect(faults(got.world, s).map((f) => `${style} ${n}: ${f.rule} ${f.who} ${f.what}`)).toEqual([])
    for (const l of Object.values(s.lists))
      for (const m of l) {
        if (m.site?.includes(':in:')) inside++
        if (m.site?.includes(':in:')) expect(got.world.sites.find((q) => q.id === m.site)).toMatchObject({ of: expect.any(String), roof: true })
      }
    // (the same homes with little else to do than what is done in rooms, so that whether it is seen hangs on no other row)
    const only = { ...got.world, rows: { ...ROWS, scenes: [], goals: [], offers: ROWS.offers.filter((o) => HOME.includes(o.id) || o.by.includes('tv') || o.need === 'sleep' || (o.need === 'food' && !o.by.includes('stove'))) } } // prettier-ignore
    for (const l of Object.values(write(only, begin(only), DAY).lists))
      for (const m of l) {
        if (m.site?.includes(':in:') && HOME.includes(m.offer ?? '')) seen[m.offer!] = (seen[m.offer!] ?? 0) + 1
        if (m.offer?.startsWith('tv')) tv++
      }
  }
  console.log(`done inside: ${inside}, of them before a television: ${tv}`)
  expect(tv).toBeGreaterThan(0)
  // (the soup, the nap and the washing are seen where a home has a stove, a bed, a sink)
  console.log(seen)
  for (const o of ['soup', 'nap', 'wash-soap', 'dishes']) expect(seen[o] ?? 0, o).toBeGreaterThan(0)
  for (const n of [1, 2, 3]) {
    const w = worldOf(n, planOf('town', n), ROWS, PEOPLE, true).world!
    const v = live(w, 4, [{ at: 0.2, does: 'rain', secs: 300 }, { at: 0.5, does: 'stop', who: 1, secs: 4, side: 0.3 }, { at: 0.7, does: 'box', turn: 0.3, far: 0.4, half: [0.4, 0.4], yaw: 0.2 }]) // prettier-ignore
    expect([...v.wrong, ...v.ruled, ...judged(v).map((f) => `${f.rule} ${f.who} ${f.what}`)], `town ${n}`).toEqual([])
  }
}, 600_000)
