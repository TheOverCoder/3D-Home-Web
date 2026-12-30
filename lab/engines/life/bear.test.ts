import { Group, Vector3, type Object3D } from 'three'
import { expect, test } from 'vitest'
import { InHands } from '../../people/engine/hands'
import type { Person as Made } from '../../people/engine/assemble'
import { shapeOf } from '../../people/engine/people'
import { surprise } from '../base/engine'
import { waysIn } from '../motion/engine'
import { mannequin } from '../motion/figure'
import { apartFor } from '../motion/two'
import { Play, type Body } from './play'
import { ACTS, carryOf } from '../motion/engine'
import { laden, liftSecs, marks, strongIn } from '../motion/load'
import { usual } from '../base/rows'
import motion from '../motion/engine'
import { HAUL, loadOf, paceWith, shareFor } from '../../../src/life/load'
import { endsOf, standing } from '../../../src/life/loose'
import { arrives } from '../../../src/life/read'
import { DAY, byId, type Move, type Person, type Site, type Sort, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, write } from '../../../src/life/write'
import { BENCH } from '../tools/heavy'
import { haulAt, heftOf, liftFor } from './bear'
import { ALL } from './events'
import { PEOPLE } from './lives'
import { LOOKS } from './look'
import { AT_ONCE, live, townOf } from './people.hunt'
import { WORLD } from './sample'

// Weight in the living world: the writer, the judge and the body read one number, a thing's kilos against whoever has it.

const people: readonly Person[] = PEOPLE.map((p) => ({ ...p, home: byId(WORLD.people, p.id)!.home }))
/** The sample's place with the real rows and people, with something to carry things to, and a bench with two stands. */
const world = (n: number): World => {
  const room = (sort: Sort, x: number, many: number): Site => ({ id: sort, sort, thing: sort, foot: [x, 9], at: [x, 9], yaw: 0, many })
  const stand = (id: string, x: number, yaw: number): Site[] => {
    const at: [number, number] = [x, 10.5]
    const seats = endsOf({ at, yaw }, 0.62)
    const base = { thing: id, yaw, many: 1 }
    return [
      { ...base, id, sort: 'stand', foot: endsOf({ at, yaw }, apartFor(BENCH))[0], at, many: 2 },
      ...seats.map(([a, b], k): Site => ({ ...base, id: `${id}:sit${k}`, sort: 'seat', foot: [a + Math.sin(yaw) / 2, b + Math.cos(yaw) / 2], at: [a, b], seat: 0.44, on: id })),
    ]
  }
  const sites = [...WORLD.sites, room('crates', 8, 1), room('wood', 3.6, 1), ...stand('by-wall', 6, Math.PI), ...stand('shade', -1, 2.4)]
  return { ...WORLD, n, people, rows: ALL, sites, loose: [{ what: 'bench', half: [BENCH / 2, 0.15], stands: ['by-wall', 'shade'] }] }
}
/** Only the bench is carried, out and home again, whenever they like. */
const carries = (n: number): World => {
  const w = world(n)
  const scenes = ['bench-move', 'bench-back'].map((id) => ({ ...byId(w.rows.scenes, id)!, odds: 9, hours: undefined }))
  return { ...w, rows: { ...w.rows, scenes, events: [], goals: [] } }
}
/** Three days with nothing to do but eat, sleep and what is heavy, so that how much is carried hangs on no other row. */
const days = (n: number) => {
  const all = world(n)
  const w = { ...all, rows: { ...ALL, offers: ALL.offers.filter((o) => o.kg || o.need === 'food' || o.need === 'sleep') } }
  return { w, s: write(w, begin(w), 3 * DAY) }
}
const heavy = (w: World) => (m: Move) => !!byId(w.rows.offers, m.offer)?.kg

test('each is as strong as their own figure, and the body bears what the list weighs', () => {
  for (const p of people) expect(p.strong).toBe(strongIn(LOOKS[p.id].figure))
  const [baker, child] = [byId(people, 'baker')!, byId(people, 'child')!]
  expect(baker.strong!).toBeGreaterThan(byId(people, 'knitter')!.strong! * 2)
  expect(loadOf(shareFor(child, 18))).toBe('no')
  expect(loadOf(shareFor(child, 2.5))).not.toBe('no')
  // (the heavier, the longer the lift and the shorter the step; nothing at all for what is light)
  expect([liftSecs(0.1), marks(0.1)]).toEqual([0, 0])
  for (let s = 0.16; s < 1; s += 0.02) {
    expect(liftSecs(s + 0.02)).toBeGreaterThan(liftSecs(s))
    expect(marks(s + 0.02)).toBeGreaterThanOrEqual(marks(s))
  }
  const way = motion.make({ ...usual(motion.rows) }, 1).manner
  expect(laden(way, 1).stride).toBeLessThan(way.stride * 0.75)
  expect(laden(way, 0)).toEqual(way)
})

test('what is heavy is walked slower, by whoever can lift it, and the judge holds them to it', () => {
  let [seen, slow] = [0, 0]
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const { w, s } = days(n)
    expect(faults(w, s)).toEqual([])
    for (const p of people)
      for (const m of s.lists[p.id].filter(heavy(w))) {
        const share = shareFor(p, byId(w.rows.offers, m.offer)!.kg)
        expect(loadOf(share), `${p.id} ${m.offer}`).not.toBe('no')
        seen++
        if (!m.way) continue
        expect(m.walk).toBeCloseTo(p.walk * paceWith(share), 9)
        if (m.walk! < p.walk * 0.9) slow++
        // (and the body lifts it before the way, as long as it is heavy for them)
        const lift = liftFor(w, p, m)
        expect(lift === null).toBe(share <= 0.15 || !m.sign?.hand)
        if (lift) expect(ACTS.has(lift.act) && lift.heft === share && heftOf(w, p, m) === share).toBe(true)
      }
    // (the same days with the beekeeper weak: every move of what he carried is found, and nobody else's)
    const weak = { ...w, people: people.map((p) => (p.id === 'beekeeper' ? { ...p, strong: 4 } : p)) }
    const found = faults(weak, s).filter((f) => f.rule === 'heavy' && !f.what.startsWith('bench-'))
    expect(found.every((f) => f.who === 'beekeeper')).toBe(true)
    expect(found.length).toBe(s.lists.beekeeper.filter(heavy(w)).length)
  }
  // (a place of the frail: nobody sets out with what they cannot lift)
  const frail = { ...world(3), people: people.map((p) => ({ ...p, strong: 10 })) }
  const s = write(frail, begin(frail), 3 * DAY)
  expect(faults(frail, s)).toEqual([])
  expect(people.flatMap((p) => s.lists[p.id].filter((m) => (byId(ALL.offers, m.offer)?.kg ?? 0) >= 10 || m.scene === 'bench-move'))).toEqual([])
  expect(seen).toBeGreaterThan(6)
  expect(slow).toBeGreaterThan(2)
})

test('two carry one thing: they come to it, lift it together, and walk its way at one pace, the first one backwards', () => {
  const row = byId(ALL.scenes, 'bench-move')!
  expect(ACTS.has(carryOf(row.haul!.what))).toBe(true)
  let hauls = 0
  for (const n of [1, 2, 3]) {
    const only = carries(n)
    const s = write(only, begin(only), DAY)
    expect(faults(only, s)).toEqual([])
    for (const p of people) {
      const l = s.lists[p.id]
      for (const [k, m] of l.entries()) {
        if (m.scene !== row.id || !(m.from > m.since!)) continue
        hauls++
        const [came, other] = [l[k - 1], s.lists[m.with![0]].find((o) => o.scene === row.id && o.since === m.since && o.from === m.from)!]
        expect([came.scene, came.since, came.to]).toEqual([row.id, m.since, m.since! + HAUL.lift])
        expect(arrives(other)).toBeCloseTo(arrives(m), 6)
        expect(Math.abs(other.walk! - m.walk!)).toBeLessThan(0.1)
        expect(m.walk!).toBeLessThan(Math.min(p.walk, byId(people, m.with![0])!.walk) * HAUL.slow + 1e-9)
        // (what each body does, moment by moment)
        const front = m.act === row.roles[0].act
        expect(haulAt(only, came, m.since! + 1)).toMatchObject({ act: 'end-lift', long: expect.closeTo(HAUL.lift, 6) })
        expect(haulAt(only, m, m.from + 1)).toEqual({ act: m.act, back: front, on: true })
        expect(haulAt(only, m, arrives(m) + 1)).toMatchObject({ act: 'end-down', on: true })
        expect(m.to).toBeGreaterThanOrEqual(arrives(m) + HAUL.down - 1e-6)
      }
    }
  }
  expect(hauls).toBeGreaterThan(3)
  expect(haulAt(world(1), { from: 0, to: 9, at: [0, 0], yaw: 0, offer: 'logs', why: '' }, 3)).toBeNull()
})

test.each([
  [205, 1],
  [680, 2],
  [858, 2],
])('in town %i the way round to a near spot is too long for these two: carried elsewhere, or not at all, never past its time', (n, days) => {
  const w = townOf(n) as World
  expect(live(w, days, [], AT_ONCE).ruled).toEqual([])
})
test.each([1, 2, 3, 4, 5, 6])('played in world %i: the thing is between the two all its way, their hands on its ends, and the first one looks back at it', (n) => {
  const row = byId(ALL.scenes, 'bench-move')!
  const only = carries(n)
  const s = write(only, begin(only), DAY)
  const stage = new Group()
  const bodies = new Map(
    people.map(({ id }, k): [string, Body & { root: Object3D }] => {
      const { figure, moves, parts } = LOOKS[id]
      const p = mannequin(shapeOf(figure), 0.14, parts as Record<string, { id: string }>)
      stage.add(p.root!)
      const mover = motion.make({ ...surprise(motion, k + 1, { style: 'easy' }).values, ...waysIn(moves), age: figure.age, act: 'none', rest: 'stand', speed: 0, turn: 0, limp: 'no' }, k + 1)
      return [id, { p, mover, moves, values: {}, root: p.root!, hands: new InHands(p as unknown as Made, mover) }]
    }),
  )
  // (the first of them that walks in front, and its way)
  const front = people.find((p) => s.lists[p.id].some((m) => m.scene === row.id && m.act === row.roles[0].act && m.from > m.since!))!
  const m = s.lists[front.id].find((o) => o.scene === row.id && o.act === row.roles[0].act && o.from > o.since!)!
  const [a, b] = [bodies.get(front.id)!, bodies.get(m.with![0])!]
  const play = new Play(only, bodies)
  play.show(s)
  // (whose is its +x end: theirs who will stand at that end)
  const to = byId(only.sites, m.site)!
  const ahead = (m.at[0] - to.at[0]) * Math.cos(to.yaw) - (m.at[1] - to.at[1]) * Math.sin(to.yaw) > 0 ? 1 : -1
  const hand = (o: Body, side: 'L' | 'R') => (o.p.bones[`wrist${side}`] as unknown as Object3D).getWorldPosition(new Vector3())
  let [seen, high] = [0, 0]
  let last: Object3D | undefined
  let [both, one] = [0, 0]
  const down = (o: Body) => o.mover.act?.id === 'end-down' && o.mover.through > 0.3 && o.mover.through < 0.7
  for (let t = m.since! - 20; t < arrives(m) + 6; t += 1 / 30) {
    play.step(t, 1 / 30)
    stage.updateMatrixWorld(true)
    const thing = stage.getObjectByName('bench')
    if (t > arrives(m) && down(a) && down(b)) both++
    else if (t > arrives(m) && (down(a) || down(b))) one++
    if (t < m.from + 2 || t > arrives(m) - 1) continue
    seen++
    expect(thing, 'the thing is there').toBeTruthy()
    const [pa, pb] = [a.mover.place, b.mover.place]
    const gap = Math.hypot(pa.x - pb.x, pa.z - pb.z)
    // (round a bend the two are a little nearer than its length)
    expect(gap).toBeGreaterThan(apartFor(BENCH) - 0.45)
    expect(gap).toBeLessThan(apartFor(BENCH) + 0.25)
    expect(Math.hypot(thing!.position.x - (pa.x + pb.x) / 2, thing!.position.z - (pa.z + pb.z) / 2)).toBeLessThan(0.04)
    high = Math.max(high, thing!.position.y)
    last = thing
    // (the first one faces the other, the other one the way)
    expect(Math.cos(pa.yaw - Math.atan2(pb.x - pa.x, pb.z - pa.z))).toBeGreaterThan(0.7)
    expect(Math.cos(pb.yaw - Math.atan2(pa.x - pb.x, pa.z - pb.z))).toBeGreaterThan(0.7)
    for (const [o, end] of [[a, ahead], [b, -ahead]] as const)
      for (const side of ['L', 'R'] as const) expect(hand(o, side).distanceTo(thing!.localToWorld(new Vector3((end * BENCH) / 2, thing!.worldToLocal(hand(o, side)).y, 0))), `${t.toFixed(1)} ${side}`).toBeLessThan(0.3) // prettier-ignore
  }
  expect(seen).toBeGreaterThan(60)
  expect(high).toBeGreaterThan(0.2)
  // (they put it down together: most of the time that one is down at it, so is the other)
  expect(both).toBeGreaterThan(one * 2)
  // (and when it is over it stands there, on the ground, the same thing all along, until it is carried again)
  const next = Math.min(...people.flatMap((p) => s.lists[p.id].flatMap((o) => (o.sets && o.from > m.from ? [o.since! - 1] : []))), arrives(m) + 40)
  for (let t = arrives(m) + 6; t < next; t += 1 / 10) play.step(t, 1 / 10)
  expect(last!.parent).toBe(stage)
  const there = byId(only.sites, m.site)!
  expect([last!.position.x, last!.position.y, last!.position.z]).toEqual([expect.closeTo(there.at[0], 2), 0, expect.closeTo(there.at[1], 2)])
  expect(standing(only, s, 'bench', arrives(m) + 6).at).toBe(m.site)
})
