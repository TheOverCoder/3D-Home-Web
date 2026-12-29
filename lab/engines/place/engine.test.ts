import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { OCCASIONS } from '../cloth/outfit'
import { KINDS as OUT, yard } from '../buildings/yard'
import furniture, { KINDS } from '../furniture/engine'
import { ROOMS } from '../furniture/groups'
import { ACTS } from '../motion/acts'
import nature from '../nature/engine'
import place, { apart, IDLE, KIDS, MOST, WEARS, WHERE_OUT, type Place } from './engine'
import { THEMES } from './themes'

test('a place names only what the other engines have', () => {
  const has = (list: readonly { id: string }[], ids: readonly string[], what: string) => {
    for (const id of ids)
      expect(
        list.some((q) => q.id === id),
        `${what} ${id}`,
      ).toBe(true)
  }
  for (const t of THEMES) {
    has(buildings.styles, t.houses, `${t.id}: a house`)
    has(buildings.styles, [...(t.guest ?? []), ...(t.first ? [t.first] : [])], `${t.id}: a guest`)
    has(yard.styles, t.yard, `${t.id}: a yard`)
    for (const k of t.heart ?? []) expect(Object.keys(OUT), `${t.id}: its heart`).toContain(k)
    has(lines.styles, t.lines, `${t.id}: a line`)
    has(nature.styles, [...t.trees, ...t.bushes, ...t.flowers, ...t.low, ...t.stones], `${t.id}: nature`)
    has(furniture.styles, t.look, `${t.id}: a look`)
    has(KINDS, [...t.seats, ...t.things], `${t.id}: furniture`)
    has(OCCASIONS, t.dress, `${t.id}: an occasion`)
    has([...ACTS.values()], t.doing.map((q) => q.act), `${t.id}: an act`) // prettier-ignore
  }
})
test('a place in the yard is said for kinds there are', () => {
  for (const k of Object.keys(WHERE_OUT)) expect(Object.keys(OUT)).toContain(k)
})
/** Every two things that are hard in one another: a trunk in a wall, a bench in a fence. (Leaves are in anything, and stones
 *  lie on stones.) */
function pairs(p: Place): string[] {
  const soft = ['bush', 'flower', 'low', 'plant', 'pads']
  const stones = ['stone', 'shore']
  const all = p.items
    .filter((i) => !soft.includes(i.what))
    .flatMap((i, a) =>
      i.spots.flatMap((s, b) =>
        (i.thing.solids ?? []).map((q) => {
          const [k, y, c, e] = [s.scale ?? 1, s.y ?? 0, Math.cos(s.yaw), Math.sin(s.yaw)]
          const [x, z] = [q.at[0] * k, q.at[2] * k]
          const box = { at: [s.at[0] + x * c + z * e, s.at[1] - x * e + z * c] as [number, number], half: [q.half[0] * k, q.half[2] * k] as [number, number], yaw: s.yaw }
          return { ...box, id: `${a}.${b}`, what: i.what, name: `${i.what} ${i.recipe.values.kind}`, low: y + (q.at[1] - q.half[1]) * k, high: y + (q.at[1] + q.half[1]) * k }
        }),
      ),
    )
  return all.flatMap((q, k) =>
    all
      .slice(k + 1)
      .filter((o) => o.id !== q.id && !(stones.includes(o.what) && stones.includes(q.what)) && q.low < o.high - 0.04 && o.low < q.high - 0.04 && !apart(q, o, -0.04))
      .map((o) => `a ${q.name} in a ${o.name}`),
  )
}
/** What stands stands apart, and nobody stands in anything. */
function well(p: Place, name: string) {
  expect(p.tris, name).toBeLessThan(MOST * 1.15)
  if (p.ground) expect(pairs(p), name).toEqual([])
  const homes = p.items.filter((i) => i.what === 'house').flatMap((i) => i.spots.map((s) => ({ i, s })))
  for (const [k, a] of homes.entries())
    for (const b of homes.slice(k + 1))
      expect(apart({ ...a.s, half: [a.i.thing.size[0], a.i.thing.size[2]] }, { ...b.s, half: [b.i.thing.size[0], b.i.thing.size[2]] }), `${name}: two houses in one another`).toBe(true)
  const box = (i: Place['items'][number]) => ({ ...i.spots[0], half: [i.thing.size[0], i.thing.size[2]].map((h) => h * (i.spots[0].scale ?? 1)) as [number, number] })
  const outside = p.items.filter((i) => i.what === 'yard' && i.recipe.values.kind !== 'arch')
  for (const [k, i] of outside.entries())
    for (const o of [...p.items.filter((q) => q.what === 'house'), ...outside.slice(k + 1)])
      expect(apart(box(i), box(o), -0.15), `${name}: a ${i.recipe.values.kind} in a ${o.recipe.values.kind}`).toBe(true)
  for (const w of p.people)
    if (!w.rest)
      for (const { i, s } of homes) {
        const [dx, dz] = [w.at[0] - s.at[0], w.at[1] - s.at[1]]
        const [x, z] = [dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)]
        expect(Math.abs(x) > i.thing.size[0] || Math.abs(z) > i.thing.size[2], `${name}: someone in a wall`).toBe(true)
      }
  for (const i of p.items) for (const s of i.spots) expect([...s.at, s.yaw, s.scale ?? 1].every(Number.isFinite), name).toBe(true)
}
for (const t of [...THEMES, { id: 'inside' }])
  test(`${t.id}: three of it stand well, and the same number is the same place`, () => {
    for (const seed of [1, 2, 3]) {
      const r = surprise(place, seed * 71, { style: t.id })
      const p = place.make(r.values, r.seed)
      well(p, `${t.id} ${seed}`)
      if (seed === 1) {
        const q = place.make(r.values, r.seed)
        expect(q.items.map((i) => [i.recipe.seed, i.spots])).toEqual(p.items.map((i) => [i.recipe.seed, i.spots]))
        expect(q.people).toEqual(p.people)
      }
    }
  })

test('a room asked for three people holds more than one, all of them inside it', () => {
  let most = 0
  for (let seed = 1; seed <= 12; seed++) {
    const r = surprise(place, seed * 53, { style: 'inside' })
    const p = place.make({ ...r.values, people: 3 }, r.seed)
    const [hx, , hz] = p.items[0].thing.size
    for (const w of p.people) expect(Math.abs(w.at[0]) < hx && Math.abs(w.at[1]) < hz, `room ${seed}: someone outside`).toBe(true)
    if (p.people.length > 1) most++
  }
  expect(most).toBeGreaterThan(7)
})

test('what is done, worn and by whom in a room names what there is', () => {
  const rooms: string[] = ROOMS.map((r) => r.id)
  for (const id of [...Object.keys(IDLE), ...Object.keys(WEARS), ...Object.keys(KIDS)]) expect(rooms, id).toContain(id)
  // (on their feet: they stand in the middle of the floor)
  for (const id of Object.values(IDLE).flat()) expect(ACTS.get(id)?.rest, id).toBe('stand')
  for (const id of Object.values(WEARS).flat())
    expect(
      OCCASIONS.map((o) => o.id),
      id,
    ).toContain(id)
})
test('every room can be asked for, and a class has its teacher', () => {
  for (const { id } of ROOMS) {
    const r = surprise(place, 9, { style: 'inside' })
    const p = place.make({ ...r.values, room: id, people: 4 }, r.seed)
    expect(p.items[0].recipe.values.room).toBe(id)
    expect(p.people.length, id).toBeGreaterThan(0)
    if (id === 'classroom') expect(p.people[0]).toMatchObject({ act: 'explain', kid: false })
  }
})

/** Places as they are made since 29.12.2026: a number that someone keeps is still the same place. (All but the last are as they
 *  were before `life`. On that day hard things were taken out of one another, and one number in four became a slightly other
 *  place: farm 1 is one of them.) */
const PINS: [style: string, seed: number, items: number, spots: number, print: string][] = [
  ['farm', 2, 26, 99, 'f151105fa71d'],
  ['south', 1, 29, 210, '3ea2f51f29d4'],
  ['cottage', 1, 28, 227, 'd9a36dd991b0'],
  ['town', 1, 27, 207, '28aefbb9d24c'],
  ['desert', 3, 25, 116, 'b180e038aafa'],
  ['castle', 2, 23, 151, 'b90fec6eb677'],
  ['inside', 1, 1, 1, 'b82ae30ae6ba'],
  ['farm', 1, 30, 199, 'f25e5ab5b804'],
]
test('an old number is the old place, thing by thing', () => {
  for (const [style, seed, items, spots, print] of PINS) {
    const r = surprise(place, seed * 71, { style })
    const p = place.make(r.values, r.seed)
    expect([p.items.length, p.items.flatMap((i) => i.spots).length], style).toEqual([items, spots])
    // (to the millimetre)
    const plan = { items: p.items.map((i) => [i.what, i.recipe.values.kind, i.recipe.seed, i.spots]), people: p.people, ground: p.ground }
    const text = JSON.stringify(plan, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))
    expect(createHash('sha256').update(text).digest('hex').slice(0, 12), style).toBe(print)
    expect(p.mended, style).toBeUndefined()
  }
})
test('a place made to live in has a stall, bees, something to read and a bench, and stands as well as any', () => {
  for (const [k, t] of [THEMES[0], THEMES[6], THEMES[10]].entries()) {
    const r = surprise(place, 5 + k, { style: t.id })
    const p = place.make({ ...r.values, life: true }, r.seed)
    well(p, t.id)
    const kinds = p.items.map((i) => i.recipe.values.kind)
    expect(kinds, t.id).toEqual(expect.arrayContaining(['stall', 'hives', 'bench']))
    expect(p.mended, t.id).toBeDefined()
  }
})
