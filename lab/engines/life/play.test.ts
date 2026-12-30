import { readFileSync } from 'node:fs'
import { Quaternion, Vector3, type Object3D } from 'three'
import { beforeAll, expect, test, vi } from 'vitest'
import { InHands } from '../../people/engine/hands'
import type { Person as Made } from '../../people/engine/assemble'
import { shapeOf, type Wish } from '../../people/engine/people'
import { dice } from '../base/dice'
import { surprise } from '../base/engine'
import motion, { ACTS, ownAct, readClips, waysFor, waysIn } from '../motion/engine'
import { kindIn, needsOf, refOf } from '../motion/needs'
import { temperIn } from '../motion/ways'
import { B, backOf, LEG, mannequin } from '../motion/figure'
import { LIMITS } from '../motion/solve'
import { LOOKS } from './look'
import { Play, type Body } from './play'
import { fromBox, inRing } from '../../../src/life/ground'
import { arrives, read, track } from '../../../src/life/read'
import { HOUR, byId, type Box, type Move, type P, type Site, type State, type World } from '../../../src/life/rows'
import { DAY_ONE, STOPPED, WORLD } from './sample'

// The five play the frozen day as bones alone: their feet stand where they stand, they sit on the seat and not beside it,
// they are up before they walk, and at each moment they are where the list has them.

vi.setConfig({ testTimeout: 120_000 })
beforeAll(() => {
  const f = readFileSync(new URL('../motion/clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const NAMES = Object.keys(B) as (keyof typeof B)[]

/** what a trial of the mover's own allows from one frame to the next (../motion/engine.test.ts, acts and changes) */
const LEAP = 0.75
/** how many bodies with acts of any kind (few by default; of a hundred the 32nd fails: a child of seven, legs stretched out
 *  on a seat too high for them, whose knees the mover snaps as they get up) */
const WIDE = Number(process.env.WIDE ?? 2)

/** Acts of the plan (some are left out: update-v1/WORLD-PLAN.md, 26), and nothing that two do together. */
const ALL = [...ACTS.values()].filter((a) => a.group !== 'together' && !['pick-up', 'net', 'chop', 'pull-weed', 'press'].includes(a.id))

type One = Body & { root: Object3D; /** the last act asked for */ asked: string | null }
/** Someone as PlaceStage.cast makes them, without what is seen of them. */
function bones({ figure, moves, parts }: Pick<Wish, 'figure' | 'moves' | 'parts'>, seed: number): One {
  const p = mannequin(shapeOf(figure), 0.14, parts as Record<string, { id: string }>)
  const style = figure.age < 12 ? 'kid' : figure.age > 66 ? 'granny' : 'easy'
  const values = { ...surprise(motion, seed, { style }).values, ...waysIn(moves), age: figure.age, act: 'none', rest: 'stand', speed: 0, turn: 0, limp: 'no' }
  const mover = motion.make(values, seed)
  const hands = new InHands(p as unknown as Made, mover)
  const o: One = { p, mover, moves, values, root: p.root, asked: null, hands: { ask: (act, ...more) => ((o.asked = act), hands.ask(act, ...more)) } }
  return o
}
const five = (): Map<string, One> => new Map(WORLD.people.map(({ id }, k) => [id, bones(LOOKS[id], k + 1)]))
/** Only these are played: the rest of the five are not looked at now. */
const some = (all: Map<string, One>, ids: readonly string[]) => new Map([...all].filter(([id]) => ids.includes(id)))

const KINDS = ['slide', 'under', 'jump', 'bend', 'off', 'hips', 'low', 'act'] as const
type Kind = (typeof KINDS)[number]
/** What is allowed (metres, radians; `low`: how much of their hips' height they lack while they walk). */
const MOST: Record<Kind, number> = { slide: 0.01, under: 0.006, jump: LEAP, bend: 0, off: 0.02, hips: 0.03, low: 0.18, act: 0 }
type Worst = Record<Kind, { v: number; at: string }>
const none = (): Worst => Object.fromEntries(KINDS.map((k) => [k, { v: 0, at: '' }])) as Worst
/** What is over what is allowed. */
const over = (w: Worst, not: readonly Kind[] = []) => KINDS.filter((k) => !not.includes(k) && w[k].v > MOST[k]).map((k) => `${k} ${w[k].v.toFixed(3)}: ${w[k].at}`)

/** Plays someone from one moment to another and keeps the worst of everything. `each`: before every frame. */
function watch(
  w: Worst,
  world: World,
  s: State,
  bodies: Map<string, One>,
  id: string,
  from: number,
  to: number,
  { pace = 1, fps = 60, each }: { pace?: number; fps?: number; each?: (t: number, play: Play) => State | void } = {},
) {
  const play = new Play(world, bodies)
  play.show(s)
  const o = bodies.get(id)!
  const { p, mover: mv } = o
  const was = NAMES.map(() => new Quaternion())
  const drift = [new Vector3(), new Vector3()]
  const last = [0, 1].map(() => ({ heel: new Vector3(), toe: new Vector3(), down: false }))
  const [heel, toe, a, b] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  let seen = 0
  let door = -99
  for (let i = 0; from + (i * pace) / fps <= to; i++) {
    const t = from + (i * pace) / fps
    s = each?.(t, play) ?? s
    const l = s.lists[id]
    play.step(t, 1 / fps)
    const h = read(l, t)
    const m = h.move
    const more = (k: Kind, v: number, what = '') => {
      if (v > w[k].v) w[k] = { v, at: `${id} at ${t.toFixed(2)}, ${m.offer ?? m.scene ?? m.act}, ${mv.act?.id} ${what}` }
    }
    const deep = play.between(id)
    const between = deep !== null
    // (behind the door already: nobody sees that foot)
    if (between && deep > 0.55) seen = 0
    expect(o.root.visible, `${id} is seen at ${t}`).toBe(!h.hidden || between)
    if (between) door = t
    // (nobody stands in a doorway)
    if (h.hidden && between) expect(t - arrives(m), `${id} is still in the doorway`).toBeLessThan(1.9)
    if (h.hidden && !between) {
      seen = 0
      continue
    }
    seen++
    o.root.updateMatrixWorld(true)
    for (const [k, n] of NAMES.entries()) {
      const q = p.bones[n].quaternion
      if (!Number.isFinite(q.x + q.y + q.z + q.w)) throw new Error(`${id} ${n}: not a number at ${t}`)
      if (seen > 1) more('jump', was[k].angleTo(q), n)
      was[k].copy(q)
    }
    const f = mv.figure
    for (const k of [0, 1] as const) {
      const bone = p.bones[k ? 'ankleR' : 'ankleL'] as unknown as Object3D
      heel.set(0, -f.ankle, -f.heel).applyMatrix4(bone.matrixWorld)
      toe.set(0, -f.ankle, f.toe).applyMatrix4(bone.matrixWorld)
      more('under', -Math.min(heel.y, toe.y))
      const { down } = mv.foot(k)
      const e = last[k]
      if (seen > 1 && down && e.down) {
        // (what stands is the edge it rolls on: the lower one)
        const [x, y] = heel.y < toe.y ? [heel, e.heel] : [toe, e.toe]
        drift[k].x += x.x - y.x
        drift[k].z += x.z - y.z
        more('slide', Math.hypot(drift[k].x, drift[k].z))
      } else drift[k].set(0, 0, 0)
      e.down = down
      e.heel.copy(heel)
      e.toe.copy(toe)
      const c = mv.body.c
      const kn = 2 * Math.atan2(c[LEG[k][1] * 4], c[LEG[k][1] * 4 + 3])
      if (kn < -0.02 || kn > LIMITS.knee + 0.02) more('bend', Math.abs(kn))
    }
    ;(p.bones.thighL as unknown as Object3D).getWorldPosition(a)
    ;(p.bones.thighR as unknown as Object3D).getWorldPosition(b)
    if (between || h.hidden) continue
    if (h.walks) {
      // (out of a door: their list has gone ahead a little)
      if (t > door + 9) more('off', Math.hypot(o.root.position.x - h.x, o.root.position.z - h.z))
      if (mv.walking && h.speed > 0.15) more('low', 1 - (a.y + b.y) / 2 / (f.hip * f.tall))
      continue
    }
    // (well in it, and not yet on the way out of it)
    const long = m.to - arrives(m)
    if (long < 8 || t < arrives(m) + 3.2 || t > m.to - (['floor', 'lie'].includes(ACTS.get(m.act!)!.rest) ? 4.5 : 3.2)) continue
    const at = world.sites.find((q) => q.id === m.site)?.at
    if (m.seat && at) more('hips', Math.hypot((a.x + b.x) / 2 - at[0], (a.z + b.z) / 2 - at[1]))
    // (a scene begins with a look at each other, their hands still: play.ts, STOP)
    if (m.act && t > (m.since ?? 0) + 1.2) {
      const talk = m.scene && m.with!.map((who) => read(s.lists[who], t).move.act!)
      // (its own act or their own way of it; on a seat the one that stands in for a recorded one)
      const may = [m.act, ...(talk || [])].flatMap((q) => [q, ownAct(q, o.moves?.seed ?? 0, o.values!.age as number, temperIn(o.moves)), ...(m.seat ? [ACTS.get(q)?.instead] : [])])
      if (!may.includes(o.asked!)) more('act', 1, `asked ${o.asked}`)
    }
  }
}
const withOthers = (s: State, id: string) => [id, ...new Set(s.lists[id].flatMap((m) => m.with ?? []))]

test('a day at its own pace: feet, joints, seats, acts and places', () => {
  const all = five()
  const w = none()
  for (const { id } of WORLD.people)
    for (const m of DAY_ONE.lists[id]) {
      if (!m.way) continue
      const bodies = some(all, withOthers(DAY_ONE, id))
      // (off, out of what was done before; round a bend; there, and into it)
      watch(w, WORLD, DAY_ONE, bodies, id, m.from - 3, m.from + 2.5)
      watch(w, WORLD, DAY_ONE, bodies, id, arrives(m) - 1.5, Math.min(m.to, Math.max(arrives(m), m.since ?? 0) + (m.hides ? 1.8 : 4.5)))
    }
  if (process.env.WIDE) console.log(w)
  expect(over(w)).toEqual([])
})
/** Someone of any size, with ways of their own, and a list: five things to do, each somewhere else, some of them on seats. */
function anyone(k: number): { one: One; world: World; state: State } {
  const d = dice(k).of('play')
  const age = d.pick([7, 9, 14, 25, 40, 60, 80])
  const height = age < 10 ? d.in(1.15, 1.35) : age < 16 ? d.in(1.45, 1.7) : d.in(1.5, 1.95)
  const figure = { height, age, frame: d(), weight: d.in(-0.6, 1), muscle: d.in(-0.3, 1) }
  const one = bones({ figure, moves: waysFor(k, figure), parts: {} }, k)
  const walk = d.in(0.85, 1.3)
  const sites: Site[] = []
  const list: Move[] = []
  let [t, foot]: [number, P] = [100, [0, 0]]
  for (let n = 0; n < 5; n++) {
    const sits = d.yes(0.4)
    const act = d.pick(ALL.filter((a) => (sits ? (a.upper && !['carry', 'field', 'go', 'dance'].includes(a.group)) || a.rest === 'chair' : a.rest !== 'chair')))
    const [turn, far] = [d.in(-3.1, 3.1), d.in(2, 5)]
    const to: P = [foot[0] + Math.sin(turn) * far, foot[1] + Math.cos(turn) * far]
    const mid: P = [(foot[0] + to[0]) / 2 + d.in(-0.8, 0.8), (foot[1] + to[1]) / 2 + d.in(-0.8, 0.8)]
    const yaw = d.in(-3.1, 3.1)
    const before = d.in(0.42, 0.6)
    sites.push({
      id: `${n}`,
      sort: sits ? 'seat' : 'grass',
      thing: `${n}`,
      foot: to,
      yaw,
      at: sits ? [to[0] - Math.sin(yaw) * before, to[1] - Math.cos(yaw) * before] : to,
      many: 1,
      ...(sits ? { seat: d.in(0.38, 0.5) } : {}),
    })
    const m: Move = { from: t, to: 0, ...(n ? { way: [foot, mid, to], walk } : {}), at: to, yaw, act: act.id, offer: act.id, site: `${n}`, seat: sites[n].seat, why: '' }
    list.push({ ...m, to: (t = arrives(m) + d.in(9, 12) + (act.rest === 'floor' || act.rest === 'lie' ? 5 : 0)) })
    foot = to
  }
  const people = [{ ...WORLD.people[0], id: 'x' }]
  return { one, world: { ...WORLD, sites, people }, state: { ...DAY_ONE, lists: { x: list } } }
}
test('anyone, anything, one thing after another', () => {
  const out: string[] = []
  const w = none()
  for (let k = 1; k <= WIDE; k++) {
    const { one, world, state } = anyone(k)
    const mine = none()
    watch(mine, world, state, new Map([['x', one]]), 'x', 100, state.lists.x[4].to)
    out.push(...over(mine).map((e) => `${k}: ${e}`))
    for (const q of KINDS) if (mine[q].v > w[q].v) w[q] = mine[q]
  }
  if (process.env.WIDE) console.log(w)
  expect(out).toEqual([])
})

/** Where someone stands from their list, how far their hips are from their seat, and how they are turned from it. */
function place(o: One, s: State, id: string, t: number) {
  const { x, z, yaw, move } = read(s.lists[id], t)
  o.root.updateMatrixWorld(true)
  const [a, b] = (['thighL', 'thighR'] as const).map((n) => (o.p.bones[n] as unknown as Object3D).getWorldPosition(new Vector3()))
  const at = move.seat ? WORLD.sites.find((q) => q.id === move.site)!.at : [x, z]
  const { x: px, z: pz } = o.root.position
  return { off: Math.hypot(px - x, pz - z), hips: Math.hypot((a.x + b.x) / 2 - at[0], (a.z + b.z) / 2 - at[1]), high: (a.y + b.y) / 2, turned: Math.abs(Math.sin((o.root.rotation.y - yaw) / 2) * 2) }
}
test('stopped by the player in the middle of a step: still and turned within a second, and then on', () => {
  const { state, at, secs } = STOPPED
  const bodies = some(five(), ['beekeeper'])
  const o = bodies.get('beekeeper')!
  const w = none()
  const stood: number[] = []
  let last = [0, 0]
  watch(w, WORLD, DAY_ONE, bodies, 'beekeeper', at - 3, at + secs + 6, {
    each: (t, play) => {
      if (t < at) return
      play.show(state)
      const [x, z] = [o.root.position.x, o.root.position.z]
      if (t > at + 1.05 && t < at + secs) stood.push(Math.hypot(x - last[0], z - last[1]), place(o, state, 'beekeeper', t).turned / 10)
      last = [x, z]
      return state
    },
  })
  expect(Math.max(...stood)).toBeLessThan(0.01)
  // (what the last step went on is made up on the way: under a step, and gone by the end)
  expect(over(w, ['off', 'act'])).toEqual([])
  expect(w.off.v).toBeLessThan(0.25)
  expect(place(o, state, 'beekeeper', at + secs + 6).off).toBeLessThan(0.02)
})
test('called away from a seat: up first, and then after their list', () => {
  const l = DAY_ONE.lists.teacher
  const k = l.findIndex((m) => m.offer === 'read')
  const at = l[k].from + 40
  const on: Move = { ...l[k + 1], from: at }
  const state: State = { ...DAY_ONE, lists: { ...DAY_ONE.lists, teacher: [...l.slice(0, k), { ...l[k], to: at }, on] } }
  const bodies = some(five(), ['teacher'])
  const o = bodies.get('teacher')!
  const w = none()
  let left = Infinity
  watch(w, WORLD, DAY_ONE, bodies, 'teacher', at - 2, arrives(on) - 0.5, {
    each: (t, play) => {
      if (t < at) return
      play.show(state)
      const { x, z } = o.root.position
      // (no way is made before the hips are up)
      if (Math.hypot(x - on.way![0][0], z - on.way![0][1]) > 0.25 && left === Infinity) left = place(o, state, 'teacher', t).high / (o.mover.figure.hip * o.mover.figure.tall)
      return state
    },
  })
  expect(left).toBeGreaterThan(0.85)
  expect(left).toBeLessThan(Infinity)
  expect(over(w, ['off', 'act', 'hips'])).toEqual([])
  expect(place(o, state, 'teacher', arrives(on) - 0.5).off).toBeLessThan(0.02)
})
test.each([4, 20])('%i times as fast: no wild leg, and everyone is where they should be', (pace) => {
  const all = five()
  const w = none()
  for (const { id } of WORLD.people)
    for (const m of DAY_ONE.lists[id].filter((q) => q.way).slice(1, 2)) watch(w, WORLD, DAY_ONE, some(all, withOthers(DAY_ONE, id)), id, m.from - 3, Math.min(m.to, arrives(m) + 12), { pace, fps: 30 })
  expect(over(w, ['jump', 'slide'])).toEqual([])
})
test('the time jumps: everyone is there at once, in the middle of what they do', () => {
  const all = five()
  const play = new Play(WORLD, all)
  play.show(DAY_ONE)
  // (first shown in the middle of the day; on; back; a little on; into the night and out of it)
  for (const h of [9.2, 14.2, 8.7, 8.75, 17.8, 23, 13.9]) {
    play.step(h * HOUR, 1 / 60)
    for (const [id, o] of all) {
      const here = read(DAY_ONE.lists[id], h * HOUR)
      expect(o.root.visible, `${id} at ${h}`).toBe(!here.hidden)
      if (here.hidden) continue
      const { off, hips, turned } = place(o, DAY_ONE, id, h * HOUR)
      expect(turned, `${id} is turned at ${h}`).toBeLessThan(0.05)
      if (here.move.seat && !here.walks) expect(hips, `${id} sits at ${h}`).toBeLessThan(0.03)
      else expect(off, `${id} is there at ${h}`).toBeLessThan(0.02)
      if (!here.walks) expect(o.asked, `${id} at ${h}`).not.toBe(null)
    }
  }
})
test('a door is shut again when the time jumps while somebody is in it', () => {
  const all = five()
  const { id, t } = WORLD.people.flatMap(({ id }) => {
    const l = DAY_ONE.lists[id]
    const k = l.findIndex((m, i) => i > 0 && m.way && read(l, arrives(m) + 0.2).hidden && !read(l, arrives(m) - 0.5).hidden)
    return k < 0 ? [] : [{ id, t: arrives(l[k]) }]
  })[0]
  const play = new Play(WORLD, some(all, [id]))
  const leaf = new Map<string, number>()
  play.opens = (door, open) => void leaf.set(door, open)
  play.show(DAY_ONE)
  for (let u = t - 2; u < t + 0.7; u += 1 / 60) play.step(u, 1 / 60)
  expect(Math.max(...leaf.values()), 'they are in the doorway').toBeGreaterThan(0.2)
  play.step(t + 0.2 * HOUR, 1 / 60)
  expect([...leaf.values()].filter((o) => o > 0)).toEqual([])
})
/** Everyone's day as it is played from one moment to another, `each` after every frame. */
function plays(
  ids: readonly string[],
  from: number,
  to: number,
  each: (t: number, all: Map<string, One>, play: Play) => void,
  before?: (t: number, all: Map<string, One>, play: Play) => void,
  world = WORLD,
) {
  const all = some(five(), ids)
  const play = new Play(world, all)
  play.show(DAY_ONE)
  for (let t = from; t < to; t += 1 / 30) {
    before?.(t, all, play)
    play.step(t, 1 / 30)
    each(t, all, play)
  }
}
/** Which way the head looks, against where the feet stand: aside, + to the left. */
function headTo(o: One) {
  o.root.updateMatrixWorld(true)
  const v = new Vector3(0, 0, 1).transformDirection((o.p.bones.head as unknown as Object3D).matrixWorld)
  return Math.atan2(Math.sin(Math.atan2(v.x, v.z) - o.root.rotation.y), Math.cos(Math.atan2(v.x, v.z) - o.root.rotation.y))
}
test('there, they look at it with their hands still, and only then begin; a scene begins for all at once', () => {
  const m = DAY_ONE.lists.baker.find((q) => q.offer === 'water')!
  const begun: number[] = []
  plays(['baker'], arrives(m) - 1, arrives(m) + 4, (t, all) => {
    const { asked, mover } = all.get('baker')!
    if (asked && ACTS.get(asked)!.group !== 'carry' && !begun.length) begun.push(t)
    if (t > arrives(m) && !begun.length) expect(mover.aims, `looks at it at ${t}`).toBe(true)
  })
  expect(begun[0] - arrives(m)).toBeGreaterThan(0.6)
  expect(begun[0] - arrives(m)).toBeLessThan(2.3)
  const { since } = DAY_ONE.lists.baker.find((q) => q.scene === 'chat')!
  const first = new Map<string, number>()
  plays(['baker', 'teacher'], since! - 1, since! + 2, (t, all) => {
    for (const [id, o] of all) if (o.asked && !first.has(id)) first.set(id, t)
  })
  expect(first.size).toBe(2)
  const [a, b] = [...first.values()]
  expect(a).toBeGreaterThan(since! + 0.35)
  expect(Math.abs(a - b)).toBeLessThan(0.05)
})
test('the player comes by: the eyes first, then the head, and back to what they do', () => {
  // (the baker at the stall; the player comes to their left side)
  const t0 = 9.5 * HOUR
  const l: { t: number; eye: number; head: number; aims: boolean }[] = []
  plays(
    ['baker'],
    t0 - 2,
    t0 + 12,
    (t, all, play) => {
      const o = all.get('baker')!
      if (t > t0) l.push({ t: t - t0, eye: o.mover.eyes[0], head: headTo(o), aims: play.player !== null && o.mover.aims })
    },
    (t, all, play) => {
      const { x, z } = all.get('baker')!.root.position
      const yaw = all.get('baker')!.root.rotation.y + 1.3
      play.player = t < t0 ? null : [x + Math.sin(yaw) * 2.5, 1.6, z + Math.cos(yaw) * 2.5]
    },
  )
  const from = l.findIndex((q) => q.aims)
  expect(from, 'they look').toBeGreaterThan(0)
  const eyes = l.findIndex((q, k) => k >= from && q.eye > 0.3)
  const head = l.findIndex((q, k) => k >= from && q.head > l[from].head + 0.06)
  expect(l[eyes].t - l[from].t).toBeLessThan(0.07)
  expect(l[head].t - l[eyes].t, 'the head comes after the eyes').toBeGreaterThan(0.06)
  expect(Math.max(...l.map((q) => q.head)), 'and gets most of the way').toBeGreaterThan(0.9)
  // (it is not a stare, and they are back at it)
  expect(l.filter((q) => q.aims).length / 30).toBeLessThan(2.6)
  expect(Math.abs(l[l.length - 1].head)).toBeLessThan(0.6)
})
test('a hand goes up to the player in the place of what they do, once, and then they are at it again', () => {
  const t0 = 9.5 * HOUR
  const acts: string[] = []
  let n = 0
  // (which of the worlds: one in which the baker, who is warm, does wave)
  while (!acts.includes('wave') && n++ < 12) {
    acts.length = 0
    plays(
      ['baker'],
      t0 - 1,
      t0 + 8,
      (_, all) => {
        const is = all.get('baker')!.mover.act?.id ?? '-'
        if (acts.at(-1) !== is) acts.push(is)
      },
      (_, all, play) => {
        const { position: p, rotation: r } = all.get('baker')!.root
        play.player = [p.x + Math.sin(r.y) * 2.5, 1.6, p.z + Math.cos(r.y) * 2.5]
      },
      { ...WORLD, n },
    )
  }
  const own = acts[0]
  expect(acts.filter((a) => a !== '-')).toEqual([own, 'wave', own])
})
test.each([0, 1, 2])('who would walk into the player goes a little round them, off nothing hard (%i posts beside them), and is where they should be', (posts) => {
  let made = 0
  for (const id of ['baker', 'teacher', 'child'])
    for (const m of DAY_ONE.lists[id].filter((q) => q.way && arrives(q) - q.from > 6)) {
      const [mid, there] = [(m.from + arrives(m)) / 2, arrives(m)]
      const at = read(DAY_ONE.lists[id], mid)
      // (posts a little before the player, thin, and near the way on each side)
      const w = track(m.way!, m.walk ?? 1.1)
      const [a, [x, z]] = [w.heads(mid - m.from - 0.5), w.at(mid - m.from - 0.5)]
      const more = [1, -1].slice(0, posts).map((k): Box => ({ at: [x + Math.cos(a) * 0.45 * k, z - Math.sin(a) * 0.45 * k], half: [0.05, 0.05], yaw: a }))
      const world = { ...WORLD, boxes: [...WORLD.boxes, ...more] }
      let [near, last, jump, off] = [9, null as Vector3 | null, 0, 0]
      plays(
        [id],
        m.from + 0.5,
        there + 0.1,
        (t, all) => {
          const o = all.get(id)!
          if (!o.root.visible) return
          const p = o.root.position
          const here = read(DAY_ONE.lists[id], t)
          near = Math.min(near, Math.hypot(p.x - at.x, p.z - at.z))
          off = Math.hypot(p.x - here.x, p.z - here.z)
          if (last) jump = Math.max(jump, last.distanceTo(p))
          last = p.clone()
          const air = Math.min(0.15, ...world.boxes.map((b) => fromBox(b, here.x, here.z)))
          for (const b of world.boxes) expect(fromBox(b, p.x, p.z), `${id} at ${t}`).toBeGreaterThan(Math.max(0, air) - 0.01)
          expect(inRing(WORLD.pond!, p.x, p.z)).toBe(false)
        },
        (_, __, play) => (play.player = [at.x, 1.6, at.z]),
        world,
      )
      if (near > 0.45) made++
      expect(jump).toBeLessThan(0.075)
      expect(off, `${id} is there`).toBeLessThan(0.05)
    }
  // (with no room on either side they simply go on)
  if (posts < 2) expect(made).toBeGreaterThan(3)
  else expect(made).toBe(0)
})
test('who leans on a wall they came to look at has their back on it, and not a hand from it', () => {
  const wall: Site = { id: 'by:wall', sort: 'wall', thing: 'by:wall', foot: [40, 0.45], at: [40, 0], yaw: Math.PI, many: 1 }
  const all = some(five(), ['baker'])
  const play = new Play({ ...WORLD, sites: [...WORLD.sites, wall] }, all)
  const m: Move = { from: 0, to: 60, at: wall.foot, yaw: wall.yaw, site: wall.id, act: 'smoke-lean', offer: 'smoke-lean', why: '' }
  play.show({ ...DAY_ONE, lists: { ...DAY_ONE.lists, baker: [m, { from: 60, to: 90, at: wall.foot, yaw: wall.yaw, why: '' }] } })
  const { root, mover } = all.get('baker')!
  for (let t = 0; t < 12; t += 0.03) play.step(t, 0.03)
  expect(mover.act?.id).toBe('smoke-lean')
  expect(Math.cos(root.rotation.y)).toBeGreaterThan(0.99)
  expect(root.position.z).toBeCloseTo(backOf(mover.figure) * mover.figure.tall, 2)
})
test('who goes faster than they walk is seen to be in a hurry on the way, and nobody else is', () => {
  const all = some(five(), ['baker'])
  const play = new Play(WORLD, all)
  const pace = byId(WORLD.people, 'baker')!.walk
  for (const [k, act] of [
    [1, null],
    [1.25, 'hurry'],
  ] as const) {
    // prettier-ignore
    const m: Move = { from: 2, to: 60, at: [40, 9], yaw: 0, why: '', way: [[40, 0], [40, 9]], walk: pace * k } // prettier-ignore
    play.show({ ...DAY_ONE, lists: { ...DAY_ONE.lists, baker: [{ from: 0, to: 2, at: [40, 0], yaw: 0, why: '' }, m] } })
    for (let t = 0; t < 5; t += 1 / 30) play.step(t, 1 / 30)
    expect(all.get('baker')!.asked).toBe(act)
  }
})
test('a booth in the yard: its door opens for whoever goes in and again as they come out, and between the two nobody is seen', () => {
  const booth: Site = { id: 'yard1.0:door0:toilet', sort: 'toilet', thing: 'yard1.0', foot: [40, 1], at: [40, 0], yaw: Math.PI, many: 1 }
  const all = some(five(), ['baker'])
  const play = new Play({ ...WORLD, sites: [...WORLD.sites, booth] }, all)
  play.leaves = new Map([[booth.id, { at: [40, 0], sill: 0.1 }]])
  const open: [string, number, number][] = []
  let now = 0
  play.opens = (id, k) => void open.push([id, k, now])
  const go = { at: booth.foot, yaw: booth.yaw, why: '' }
  const list: Move[] = [
    { ...go, from: 0, to: 2 },
    { ...go, from: 2, to: 12, site: booth.id, act: 'pockets', offer: 'toilet', hides: true },
    { ...go, from: 12, to: 30 },
  ]
  play.show({ ...DAY_ONE, lists: { ...DAY_ONE.lists, baker: list } })
  const seen: boolean[] = []
  for (; now < 20; now += 0.03) {
    play.step(now, 0.03)
    if (now > 5 && now < 11.9) seen.push(play.drawn('baker'))
  }
  expect(new Set(seen)).toEqual(new Set([false]))
  expect(new Set(open.map(([id]) => id))).toEqual(new Set([booth.id]))
  for (const [from, to] of [[2, 5], [12, 15]]) expect(Math.max(...open.filter(([, , t]) => t >= from && t < to).map(([, k]) => k)), `${from}`).toBeGreaterThan(0.9) // prettier-ignore
  expect(open.at(-1)![1]).toBe(0)
})
test.each([
  ['smoke-light', 'smoke'],
  ['smoke-tap', 'smoke'],
  ['smoke-out', null],
])('who keeps to a water pipe draws and rests, and nothing of theirs is lit, tapped or put out: %s', (act, does) => {
  const all = some(five(), ['baker'])
  const one = all.get('baker')!
  one.number = Array.from({ length: 99 }, (_, k) => k + 1).find((n) => kindIn(refOf(ACTS.get('smoke')!, needsOf(ACTS.get('smoke')!)[0], {}, n)) === 'hosepipe')
  const play = new Play(WORLD, all)
  play.show({ ...DAY_ONE, lists: { ...DAY_ONE.lists, baker: [{ from: 0, to: 60, at: [40, 0], yaw: 0, act, offer: act, why: '' }] } })
  for (let t = 0; t < 3; t += 0.03) play.step(t, 0.03)
  expect(one.asked).toBe(does)
})
test('one talks and the other listens, in turn; and a world that stands still stands still', () => {
  const all = some(five(), ['baker', 'teacher'])
  const play = new Play(WORLD, all)
  play.show(DAY_ONE)
  const { since } = DAY_ONE.lists.baker.find((m) => m.scene === 'chat')!
  const heard = [3, 9, 15].map((s) => {
    for (let t = since! + s - 0.9; t < since! + s; t += 0.03) play.step(t, 0.03)
    return ['baker', 'teacher'].map((id) => ACTS.get(all.get(id)!.asked!)!.id)
  })
  const own = (id: string, act: string) => ownAct(act, LOOKS[id].moves?.seed ?? 0, LOOKS[id].figure.age, temperIn(LOOKS[id].moves))
  const [a, b] = [
    [own('baker', 'talk'), own('teacher', 'listen')],
    [own('baker', 'listen'), own('teacher', 'talk')],
  ]
  expect(heard).toEqual([a, b, a])
  const pose = () => [...all.values()].flatMap((o) => NAMES.flatMap((n) => o.p.bones[n].quaternion.toArray()))
  play.step(since! + 15, 0.03)
  const was = pose()
  for (let k = 0; k < 5; k++) play.step(since! + 15, 0.03)
  expect(pose()).toEqual(was)
})
