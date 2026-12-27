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
/** What stands stands apart, and nobody stands in anything. */
function well(p: Place, name: string) {
  expect(p.tris, name).toBeLessThan(MOST * 1.15)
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
