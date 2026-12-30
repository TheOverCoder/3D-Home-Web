import { Group, Quaternion, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { InHands } from '../../people/engine/hands'
import type { Person as Made } from '../../people/engine/assemble'
import { shapeOf } from '../../people/engine/people'
import { surprise } from '../base/engine'
import motion from '../motion/engine'
import { B, mannequin } from '../motion/figure'
import { TOUCHES, type Touch, type TouchName } from '../motion/touches'
import { DAY, byId, type Move, type P, type Person, type Site, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, write } from '../../../src/life/write'
import { ALL } from './events'
import { Play, type Body } from './play'
import { WORLD } from './sample'
import { swings } from './touching'

// Two whose bodies touch, in the living world: the list only has them near each other, and their hands meet all the same.

const FIGURES = { a: { height: 1.88, age: 36, frame: 0.9, weight: 0.1, muscle: 0.4 }, b: { height: 1.58, age: 29, frame: 0.1, weight: -0.1, muscle: 0 } } // prettier-ignore
const person = (id: 'a' | 'b', heart: number): Person => ({
  ...WORLD.people[0],
  id,
  name: id,
  friends: { [id === 'a' ? 'b' : 'a']: heart },
  ...(heart > 0.5 && { couple: id === 'a' ? 'b' : 'a' }),
  age: FIGURES[id].age,
  walk: 1.1,
})
const body = (id: 'a' | 'b', parts: Record<string, { id: string }> = {}): Body => {
  const p = mannequin(shapeOf(FIGURES[id]), 0.12, parts)
  new Group().add(p.root!)
  p.recipe = { ...p.recipe, parts }
  const values = { ...surprise(motion, id === 'a' ? 3 : 8, { style: 'easy' }).values, age: FIGURES[id].age, act: 'none', rest: 'stand', speed: 0, turn: 0, limp: 'no' }
  const mover = motion.make(values as never, id === 'a' ? 3 : 8)
  return { p, mover, hands: new InHands(p as unknown as Made, mover), values }
}
/** (chairs round a table: they stand aslant) */
const ASLANT = 0.4
const table: Site[] = [-1, 1].map((k) => ({ id: `t${k}`, sort: 'table', thing: 'table', foot: [8 + k * 0.95, 9], at: [8 + k * 0.56, 9], yaw: (-k * Math.PI) / 2 + ASLANT, many: 1, seat: 0.45 }))
/** `a` and `b` at a scene's place from its first moment on, by hand; `far` apart as its row says. */
function staged(what: TouchName, { heart = 0.8, hat = '', secs = 24, ages = [36, 29] as (number | undefined)[] } = {}) {
  const row = byId(ALL.scenes, what)!
  const world: World = {
    ...WORLD,
    n: 3,
    rows: ALL,
    people: [
      { ...person('a', heart), age: ages[0] },
      { ...person('b', heart), age: ages[1] },
    ],
    sites: [...WORLD.sites, ...table],
  }
  const seats = !(TOUCHES[what] as Touch).seat ? null : TOUCHES[what].as === 'front' ? table : ['seat:0', 'seat:1'].map((id) => byId(WORLD.sites, id)!)
  const list = (i: 0 | 1): Move[] => {
    const s = seats?.[i]
    const at: P = s?.foot ?? [3 + (i ? 1 : -1) * (row.apart / 2), 8]
    const yaw = s?.yaw ?? (i ? -Math.PI / 2 : Math.PI / 2)
    const place = { at, yaw, site: s?.id ?? 'square', seat: s?.seat }
    return [
      { from: 0, to: 2, at, yaw, why: '' },
      { from: 2, to: 2 + secs, ...place, act: row.roles[i].act, scene: what, with: [i ? 'a' : 'b'], since: 3, sign: row.sign, why: row.why },
      { from: 2 + secs, to: 60, way: [at, [at[0], at[1] + 3]], walk: 1, at: [at[0], at[1] + 3], yaw, why: '' },
    ]
  }
  const bodies = new Map<string, Body>([['a', body('a', hat ? { hat: { id: hat } } : {})], ['b', body('b')]]) // prettier-ignore
  const play = new Play(world, bodies)
  play.show({ ...begin(world), lists: { a: list(0), b: list(1) } })
  return { play, bodies }
}
type Seen = { met: number; far: number; jump: number; hop: number; acts: Set<string> }
/** Played from one moment to another: how far a hand is from where it is to meet, and the worst jump of a bone and of a body. */
function watch({ play, bodies }: { play: Play; bodies: Map<string, Body> }, from: number, to: number, seen = {} as Record<string, Seen>) {
  const was = new Map<string, { q: Quaternion[]; at: Vector3 }>()
  for (let t = from; t < to; t += 1 / 60) {
    play.step(t, 1 / 60)
    for (const [id, { p, mover }] of bodies) {
      const s = (seen[id] ??= { met: 0, far: 0, jump: 0, hop: 0, acts: new Set() })
      if (mover.act) s.acts.add(mover.act.id)
      p.root!.updateMatrixWorld(true)
      for (const k of [0, 1] as const) {
        const m = mover.meets[k]
        if (!m || m.w < 0.995) continue
        s.met++
        const { palm } = mover.body
        const at = p.root!.localToWorld(new Vector3(palm[k * 3], palm[k * 3 + 1], palm[k * 3 + 2]).multiplyScalar(mover.figure.tall))
        s.far = Math.max(s.far, at.distanceTo(new Vector3(...m.at)))
      }
      const q = (Object.keys(B) as (keyof typeof B)[]).map((b) => p.bones[b].quaternion.clone())
      const old = was.get(id)
      if (old) {
        s.jump = Math.max(s.jump, ...q.map((v, k) => v.angleTo(old.q[k])))
        s.hop = Math.max(s.hop, old.at.distanceTo(p.root!.position))
      }
      was.set(id, { q, at: p.root!.position.clone() })
    }
  }
  return seen
}

test.each(['clink', 'secret-shake', 'slow-dance', 'couple-hug', 'couple-kiss', 'comfort', 'arm-wrestle', 'chess', 'shoulder-rest'] as const)(
  'they come the last step, and their hands meet: %s',
  (what) => {
    const seen = watch(staged(what), 0.5, 34)
    const [a, b] = TOUCHES[what].acts
    expect(seen.a.acts).toContain(a)
    expect(seen.b.acts).toContain(b)
    expect(seen.a.met + seen.b.met).toBeGreaterThan(40)
    for (const s of [seen.a, seen.b]) {
      expect(s.far, 'a hand from where it meets').toBeLessThan(0.05)
      expect(s.jump, 'a bone in one frame').toBeLessThan(0.75)
      expect(s.hop, 'a body in one frame').toBeLessThan(0.04)
    }
  },
)
test('two abreast go round what one alone passes close by, and not where there is room for one only', () => {
  const way = {
    from: 0,
    to: 20,
    way: [
      [0, 0],
      [0, 10],
    ],
    walk: 1,
    at: [0, 10],
    yaw: 0,
    why: '',
  } satisfies Move as Move
  const box = (x: number) => ({ at: [x, 5] as P, half: [0.3, 0.3] as P, yaw: 0 })
  const world = (...xs: number[]) => ({ ...WORLD, boxes: xs.map(box), pond: null, r: 40 })
  expect(Math.max(...swings(world(), way, 0.28)!.map(Math.abs))).toBe(0)
  const by = swings(world(0.5), way, 0.28)!
  expect(Math.min(...by)).toBeLessThan(-0.1)
  expect([by[0], by[by.length - 1]]).toEqual([0, 0])
  expect(swings(world(0.6, -0.6), way, 0.28)).toBeNull()
})
test('it is for two who are dear to each other, with no brim between them: the others stand and talk', () => {
  const none = (o: Parameters<typeof staged>[1]) => {
    const seen = watch(staged('couple-kiss', o), 0.5, 12)
    expect([seen.a.met, seen.b.met]).toEqual([0, 0])
    expect(seen.a.acts).toEqual(new Set(['talk']))
    expect(seen.b.acts).toEqual(new Set(['listen']))
  }
  none({ heart: 0.3 })
  none({ hat: 'cowboy-hat' })
  // (a list that should never have been written: the bodies do not do it either)
  none({ ages: [36, 17] })
  none({ ages: [undefined, 36] })
})
test('a couple’s scene is written only for a couple, both of 18 and over and no family, and the judge says so of any other', () => {
  const home = { ...WORLD.sites.find((s) => s.sort === 'home')! }
  const spots: Site[] = (['step', 'tree', 'lamp'] as const).map((sort, k) => ({ id: sort, sort, thing: k ? sort : home.thing, foot: [3 - k * 3, 9.5], at: [3 - k * 3, 9.5], yaw: 0, many: 2 }))
  for (const what of ['shoulder-rest', 'slow-dance', 'hand-walk', 'couple-kiss', 'couple-hug'] as const) {
    const { hours: _, ...any } = byId(ALL.scenes, what)!
    const world = (b: Partial<Person>): World => ({
      ...WORLD,
      n: 5,
      people: [person('a', 0.8), { ...person('b', 0.8), ...b }],
      sites: [...WORLD.sites, ...spots],
      rows: { ...ALL, offers: WORLD.rows.offers, scenes: [{ ...any, odds: 9 }], events: [] },
      ...(any.in && { areas: [{ id: 'here', tags: any.in, at: [0, 0], r: 60 }] }),
    })
    const day = (b: Partial<Person>) => write(world(b), begin(world(b)), 2 * DAY)
    const did = (b: Partial<Person>) => day(b).lists.b.filter((m) => m.scene === what).length
    const two = day({ age: 18 })
    expect(did({ age: 18 }), what).toBeGreaterThan(0)
    expect(faults(world({ age: 18 }), two), what).toEqual([])
    for (const [why, b] of [
      ['at 17', { age: 17 }],
      ['mother and child', { kin: ['a'] }],
      ['friends', { couple: undefined }],
      ['another’s', { couple: 'c' }],
    ] as const) {
      expect(did(b), `${what}, ${why}`).toBe(0)
      expect(faults(world(b), two).filter((f) => f.who === 'b' && f.rule === 'couple').length, `${what}: the judge, ${why}`).toBeGreaterThan(0)
    }
  }
})
test('two walk one way side by side, hand in hand or an arm round a shoulder, by the writer’s own lists', () => {
  const room = (id: string, x: number, z: number, sort: Site['sort']): Site => ({ id, sort, thing: id, foot: [x, z], at: [x, z], yaw: 0, many: 2 })
  for (const what of ['hand-walk', 'walk-home'] as const) {
    const row = byId(ALL.scenes, what)!
    // (at any hour, and without the glass before it)
    const { hours: _, tags: __, ...any } = row
    const world: World = {
      ...WORLD,
      n: 5,
      people: [person('a', 0.8), person('b', 0.8)],
      sites: [...WORLD.sites.filter((s) => s.sort === 'home' || s.sort === 'road'), room('lamp', 3, 9, 'lamp'), room('wall', -3, 6.5, 'square')],
      rows: { ...ALL, offers: WORLD.rows.offers, scenes: [{ ...any, odds: 9 }], events: [] },
    }
    // (a few days of it: on some of them they never meet)
    const days = [5, 6, 7, 8].map((n) => write({ ...world, n }, begin({ ...world, n }), DAY))
    for (const [k, d] of days.entries()) expect(faults({ ...world, n: 5 + k }, d)).toEqual([])
    const walks = (d: (typeof days)[number]) => d.lists.a.find((o) => o.scene === what && o.way && o.from > o.since!)
    const s = days.find(walks) ?? days[0]
    const m = walks(s)
    expect(m, `${what} is never written`).toBeTruthy()
    const bodies = new Map([['a', body('a')], ['b', body('b')]]) // prettier-ignore
    const play = new Play(world, bodies)
    play.show(s)
    const seen = watch({ play, bodies }, m!.since! - 1, m!.to + 1)
    expect(seen.a.met + seen.b.met, what).toBeGreaterThan(200)
    for (const [id, o] of Object.entries(seen)) {
      expect(o.far, `${what}, ${id}: a hand from where it meets`).toBeLessThan(0.06)
      expect(o.hop, `${what}, ${id}: a body in one frame`).toBeLessThan(0.05)
      expect(o.jump, `${what}, ${id}: a bone in one frame`).toBeLessThan(0.75)
    }
  }
})
