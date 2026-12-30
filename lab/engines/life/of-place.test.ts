import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import place from '../place/engine'
import { doorsOf } from '../place/doors'
import { THEMES } from '../place/themes'
import { ground, inRing } from '../../../src/life/ground'
import { sortsFor, worldIn, worldOf } from './of-place'
import { LIVES } from './lives'
import { OFFERS } from './offers'
import { INSIDE, NEEDS, SORTS, type P, type Sort, type World } from '../../../src/life/rows'
import { SCENES } from './scenes'
import { WORLD } from './sample'
import { AT, gap, LIVED, SHOPS, THINGS, YARD } from './sites'
import { KINDS } from '../buildings/yard'
import { KINDS as FURNITURE } from '../furniture/engine'
import buildings from '../buildings/engine'

/** How many places: one of each kind; `WIDE=100` for a hundred. */
const MANY = Math.max(THEMES.length, Number(process.env.WIDE ?? 0))
const PEOPLE = WORLD.people
const ROWS = { ...WORLD.rows, offers: OFFERS, scenes: SCENES, lives: LIVES }
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** A place of each kind as a world: made once, for whoever only looks at it. */
const kept = new Map<number, ReturnType<typeof worldOf>>()
const placed = (k: number) => kept.get(k) ?? kept.set(k, worldOf(k, made(k), ROWS, PEOPLE)).get(k)!
const made = (k: number, life = true) => {
  const r = surprise(place, 11 + k * 37, { style: THEMES[k % THEMES.length].id })
  return place.make({ ...r.values, life }, r.seed)
}

test('the tables name only what there is', () => {
  expect(Object.keys(KINDS)).toEqual(expect.arrayContaining(Object.keys(YARD)))
  expect(FURNITURE.map((k) => k.id)).toEqual(expect.arrayContaining(Object.keys(THINGS)))
  const kind = buildings.rows.find((r) => r.key === 'kind')
  expect(kind?.kind === 'choice' && kind.options.map((o) => o[0])).toEqual(expect.arrayContaining([...LIVED, ...SHOPS]))
  for (const r of [...Object.values(YARD), ...Object.values(THINGS)].flat()) expect(SORTS).toContain(r.sort)
})
test('what is done beside a thing in a place is offered at things only, never on open ground', () => {
  for (const { act, by } of THEMES.flatMap((t) => t.doing))
    for (const o of OFFERS)
      // (autumn leaves lie on the grass: another job than raking a bed)
      if (by && o.act === act && o.id !== 'leaves') for (const open of ['square', 'grass'] as const) expect(o.by, `${o.id}, done by ${by}`).not.toContain(open)
  const real = Object.values(AT).filter((s) => s !== null)
  expect(SORTS).toEqual(expect.arrayContaining(real))
})

/** All that a world owes whoever lives in it. */
function owes(w: World): string[] {
  const out: string[] = []
  const land = ground(w)
  const seen = w.sites.filter((s) => !INSIDE.has(s.sort))
  if (seen.length < 15 || seen.length < w.people.length * 3) out.push(`${seen.length} spots`)
  if (new Set(w.sites.map((s) => s.id)).size !== w.sites.length) out.push('two of one name')
  const start = w.sites.find((s) => s.id === w.people[0].home)
  for (const s of w.sites) {
    if (!land.free(s.foot)) out.push(`${s.id}: shut in`)
    if (w.boxes.some((b) => gap(b, s.foot) < 0.15)) out.push(`${s.id}: in a thing`)
    if (w.pond && inRing(w.pond, ...s.foot)) out.push(`${s.id}: in the water`)
    if (s.seat && far(s.foot, s.at) > 0.8) out.push(`${s.id}: ${far(s.foot, s.at)} from its seat`)
    if (start && s !== start && !land.way(start.foot, s.foot)) out.push(`${s.id}: no way to it`)
  }
  w.sites.forEach((a, k) =>
    w.sites.slice(k + 1).forEach((b) => {
      if (far(a.foot, b.foot) < 0.44 && !(a.thing === b.thing && a.seat && b.seat)) out.push(`${a.id} and ${b.id}: one on another`)
    }),
  )
  for (const need of NEEDS) if (!w.sites.some((s) => sortsFor(w.rows, need).has(s.sort))) out.push(`nowhere for ${need}`)
  const has = (...l: string[]) => w.sites.some((s) => l.includes(s.sort))
  const lives = { baker: has('stall') && has('counter'), beekeeper: has('hives'), knitter: has('seat'), teacher: has('board', 'table'), child: has('square', 'grass') }
  for (const [who, ok] of Object.entries(lives)) if (!ok) out.push(`nothing for the ${who}`)
  for (const p of w.people) {
    const home = w.sites.find((s) => s.id === p.home)
    if (!home || !INSIDE.has(home.sort)) out.push(`${p.id}: no home`)
    if (p.kid && home?.sort !== 'home') out.push(`${p.id}: a child with no house`)
  }
  return out
}
/** (in four parts, each with a time of its own) */
const PARTS = [0, 1, 2, 3]
test.each(PARTS)(
  'a place made to live in has all its people need, for every kind of place (part %i of 4, from 0)',
  (part) => {
    const wrong: string[] = []
    const [counts, mends]: number[][] = [[], []]
    for (let k = part; k < MANY; k += PARTS.length) {
      const got = placed(k)
      const name = `${THEMES[k % THEMES.length].id} ${k}`
      if (!got.world) wrong.push(`${name}: ${got.why}`)
      else {
        wrong.push(...owes(got.world).map((q) => `${name}: ${q}`))
        counts.push(got.world.sites.filter((s) => !INSIDE.has(s.sort)).length)
        mends.push(got.mended.length)
      }
    }
    const mean = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)
    if (process.env.WIDE) console.log(`${counts.length} places; spots ${Math.min(...counts)} to ${Math.max(...counts)}, mean ${mean(counts)}; mends ${mean(mends)} a place, most ${Math.max(...mends)}`)
    expect(wrong).toEqual([])
  },
  30_000 + MANY * 1000,
)
/** Where one stands with one's back to the thing or sits on it, at an end of what is carried, and the open ground, where there is
 *  nothing to look at. */
const AWAY: ReadonlySet<Sort> = new Set<Sort>(['tree', 'step', 'seat', 'table', 'rock', 'stand', 'square', 'grass'])
test('whoever looks after a thing looks at it', () => {
  // (a tree is leant on with the back: what is done to it is done from the other spot)
  for (const o of OFFERS) if (o.care) expect(o.by, o.id).not.toContain('tree')
  const wrong: string[] = []
  const seen = new Set<Sort>()
  for (let k = 0; k < THEMES.length; k++) {
    const w = placed(k).world!
    for (const s of w.sites) {
      if (INSIDE.has(s.sort) || AWAY.has(s.sort)) continue
      seen.add(s.sort)
      const off = Math.atan2(s.at[0] - s.foot[0], s.at[1] - s.foot[1]) - s.yaw
      const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * (180 / Math.PI)
      if (turned > 70) wrong.push(`${THEMES[k].id} ${s.id}: ${turned.toFixed(0)} degrees off`)
    }
  }
  expect(wrong).toEqual([])
  for (const s of ['trunk', 'beside', 'flowers', 'wall', 'well'] as const) expect(seen, s).toContain(s)
}, 60_000)
/** One place, made once for the two tests that ask of it */
let sixth: { plan: ReturnType<typeof made>; world: ReturnType<typeof worldOf> } | null = null
const six = () => (sixth ??= ((plan) => ({ plan, world: worldOf(3, plan, ROWS, PEOPLE) }))(made(6)))
test('the same place is the same world, plain data', () => {
  const [a, b] = [six().world, worldOf(3, made(6), ROWS, PEOPLE)]
  expect(a).toEqual(b)
  expect(JSON.parse(JSON.stringify(a))).toEqual(a)
}, 60_000)
test('a little at a time it is the same world, and what a place lacks is said', () => {
  const g = worldIn(3, six().plan, ROWS, PEOPLE)
  let [r, rests] = [g.next(), 0]
  for (; !r.done; r = g.next()) rests++
  expect(rests).toBeGreaterThan(20)
  expect(r.value).toEqual(six().world)
  // (a farm of today has no stall)
  expect(worldOf(3, made(0, false), ROWS, PEOPLE)).toMatchObject({ world: null, why: expect.stringContaining('no ') })
  const room = surprise(place, 5, { style: 'inside' })
  expect(worldOf(3, place.make(room.values, room.seed), ROWS, PEOPLE).world).toBeNull()
}, 60_000)
test('where many come together there is a booth: its door, two who wait beside it and a basin, with nobody in the way of the door; on a farm there is none', () => {
  const of = (style: string, n: number) => {
    const r = surprise(place, n, { style })
    const plan = place.make({ ...r.values, life: true }, r.seed)
    return { plan, w: worldOf(n, plan, ROWS, PEOPLE).world }
  }
  let have = 0
  for (const style of ['town', 'south', 'camp', 'park'])
    for (const n of [1, 2, 3]) {
      const { plan, w } = of(style, n)
      const door = w?.sites.find((s) => s.sort === 'toilet')
      if (!w || !door) continue
      have++
      const own = w.sites.filter((s) => s.thing === door.thing)
      expect(own.map((s) => s.sort).toSorted(), `${style} ${n}`).toEqual(['basin', 'toilet', 'wait', 'wait'])
      // (the name of its spot is the name of its leaf, which turns out of everybody's way)
      const leaf = doorsOf(plan).get(door.id)!
      expect([leaf.wide > 0.6, !!leaf.hangs, far(leaf.at, door.foot) > leaf.wide], `${style} ${n}`).toEqual([true, true, true])
      const hinge: P = [leaf.at[0] - (Math.cos(leaf.yaw) * leaf.wide) / 2, leaf.at[1] + (Math.sin(leaf.yaw) * leaf.wide) / 2]
      for (const s of own) expect(far(hinge, s.foot), `${style} ${n}: ${s.id}`).toBeGreaterThan(leaf.wide + 0.1)
    }
  expect(have).toBeGreaterThan(5)
  for (const n of [1, 2, 3]) expect(of('farm', n).w?.sites.some((s) => s.sort === 'toilet')).toBeFalsy()
}, 60_000)
