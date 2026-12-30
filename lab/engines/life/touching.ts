import type { Object3D } from 'three'
import { ACTS, type Mover, type Rest } from '../motion/engine'
import type { Act } from '../motion/act'
import { B, type Mannequin, type V3 } from '../motion/figure'
import { mix, smooth } from '../motion/math'
import { pair, type Together } from '../motion/pair'
import { toolOf } from '../tools/engine'
import { build } from '../base/thing'
import { hatsLet, mayTouch, TOUCHES, touchOf, type Touch, type TouchName } from '../motion/touches'
import { mightOf } from '../../../src/life/load'
import { clear } from '../../../src/life/notice'
import { arrives, track, type Here } from '../../../src/life/read'
import { byId, type Move, type P, type State, type World } from '../../../src/life/rows'

// Two of the living world whose bodies touch (../motion/touches.ts): the list has them near each other, and here they come the
// last step to where their own two bodies meet, begin in one moment, keep one clock, and part. What a list cannot know is
// asked here: whether these two are dear enough to each other, a hat's brim, seats that are not opposite. Where it cannot be,
// they talk, or just walk.

type Body = { p: Mannequin; mover: Mover }
type Told = { here: Here; yaw: number; act: string | null; rest: Rest; long?: number }
type One = { id: string; body: Body; told: Told | null; yaw: number; /** what is made up on their next way (./play.ts) */ off: P; /** how far from where the list has them their seat is */ back: P }
type Two = {
  what: TouchName
  row: Touch
  /** in the order of the row's acts */
  who: readonly [One, One]
  move: readonly [Move, Move]
  now: Together
  /** where each stands now, from where their list has them, and where they are to; which way they look */
  off: [P, P]
  to: [P, P]
  yaw: [number | null, number | null]
  /** how high their hips were a moment ago: they begin when both are down on their seats */
  hips: [number, number]
  /** the moment they began, and the one they let go */
  from: number | null
  out: number | null
  t: number
  /** opposite each other: the middle of their seats, and which way the first one looks */
  mid: { x: number; z: number; yaw: number } | null
  /** a walk: the way they go together, and since when */
  way: Move | null
  /** and how far to their left of it, every STEP of it: round what one alone passes close by */
  beside: readonly number[]
}
/** hearts, from the one to the other and back, for what is only between two who are dear to each other */
const DEAR = 0.5
/** a walk side by side keeps so far from what is hard (metres) */
const AIR = 0.1
const STEP = 0.2
/** how fast they come nearer and go back (m/s), how long the hands take to come and to let go (s) */
const COMES = 0.5
const HANDS = 0.6
/** two on a bench move up to each other, no more than this (metres) */
const UP_TO = 0.22
/** chairs round a table stand aslant: so far each turns on theirs to the other, and moves on it (radians, metres) */
const TURNS = 0.65
const MOVES = 0.17
/** a table's top is so much higher than its seats (metres) */
const TOP = 0.29
/** so long before their list has them go, the hands let go: time to be up again and turned to the way (./play.ts) */
const UPS = { chair: 3.4, stand: 2.2 }
/** what they do when it cannot be: on their feet, on a seat */
const ELSE = { stand: ['talk', 'listen'], chair: ['sit-talk', 'listen-chin'] } as const
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Touching {
  private readonly twos = new Map<string, Two | null>()
  private readonly of = new Map<string, { two: Two | null; i: 0 | 1; row: Touch }>()
  private readonly props = new Map<Two, Object3D>()

  /** Before the bodies are moved: who is in it now, where to, and where their hands meet. */
  step(w: World, all: readonly One[], lists: State['lists'], t: number, h: number) {
    const seen = new Set<string>()
    this.of.clear()
    for (const q of all) {
      const m = q.told?.here.move
      if (!m?.scene || m.since === undefined || m.with?.length !== 1 || q.told!.here.hidden) continue
      const other = all.find((o) => o.id === m.with![0])
      const n = other?.told?.here.move
      const it = touchOf(m.act, partOf(w, lists, m, other?.id))
      if (!it) continue
      // (of two who do the same, always the same one)
      const first = TOUCHES[it.what].acts[0] === TOUCHES[it.what].acts[1] ? q.id < m.with[0] : it.first === 0
      const row: Touch = TOUCHES[it.what]
      const key = `${[q.id, m.with[0]].toSorted().join(' ')} ${m.scene} ${m.since}`
      // (both are on the same move of it, and neither is hidden)
      const both = !!n && n.scene === m.scene && n.since === m.since && !other!.told!.here.hidden
      let two = this.twos.get(key)
      if (two === undefined && both && t >= m.since && arrives(m) <= t && arrives(n) <= t) {
        const [a, b, ma, mb] = first ? [q, other!, m, n] : [other!, q, n, m]
        this.twos.set(key, (two = this.meet(w, it.what, row, [a, b], [ma, mb], lists)))
      }
      this.of.set(q.id, { two: two ?? null, i: first ? 0 : 1, row })
      if (!two) {
        if (two === null) seen.add(key)
        continue
      }
      if (seen.has(key)) continue
      seen.add(key)
      this.goes(two, both, t, h)
    }
    for (const [key, two] of this.twos)
      if (!seen.has(key)) {
        if (two) this.drop(two)
        this.twos.delete(key)
      }
  }
  /** Two who are there: is it for them, and how do they stand for it? */
  private meet(w: World, what: TouchName, row: Touch, who: [One, One], move: [Move, Move], lists: State['lists']): Two | null {
    const [a, b] = who
    const [p, q] = who.map((o) => byId(w.people, o.id))
    if (!mayTouch(what, [p?.age, q?.age])) return null
    if (row.couple && Math.min(p?.friends[b.id] ?? 0, q?.friends[a.id] ?? 0) < DEAR) return null
    if (
      !hatsLet(
        what,
        who.map((o) => o.body.p.recipe?.parts?.hat?.id),
      )
    )
      return null
    const turned = Math.abs(wrap(move[1].yaw - move[0].yaw))
    const seats = who.map((_, i) => (move[i].seat === undefined ? null : (w.sites.find((s) => s.id === move[i].site)?.at ?? null)))
    let side: 1 | -1 = 1
    let way: Move | null = null
    let mid: Two['mid'] = null
    if (row.seat) {
      const [s, o] = seats
      if (!s || !o) return null
      const [x, z] = [o[0] - s[0], o[1] - s[1]]
      const [sn, cs] = [Math.sin(move[0].yaw), Math.cos(move[0].yaw)]
      const [on, by] = [x * sn + z * cs, x * cs - z * sn]
      if (row.as === 'front') {
        // (across a table from each other, near enough)
        mid = { x: (s[0] + o[0]) / 2, z: (s[1] + o[1]) / 2, yaw: Math.atan2(x, z) }
        if (move.some((m, i) => Math.abs(wrap(mid!.yaw + (i ? Math.PI : 0) - m.yaw)) > TURNS)) return null
      } else if (turned > 0.2 || Math.abs(on) > 0.12 || Math.abs(by) > 0.9) return null
      if (by < 0 && !mid) side = -1
    } else if (row.as === 'side') {
      // (not the way they came by: the one that begins when both are there)
      way = lists[a.id].find((o) => o.scene === move[0].scene && o.since === move[0].since && o.way && o.from > o.since!) ?? null
      if (!way) return null
    }
    const now = pair({ mover: a.body.mover, person: a.body.p }, { mover: b.body.mover, person: b.body.p }, what, null, 0.1, {
      placed: true,
      side,
      ages: [p?.age, q?.age],
      strong: [mightOf(p!), mightOf(q!)],
      table: mid ? (move[0].seat! + move[1].seat!) / 2 + TOP : undefined,
    })
    if (mid && Math.abs(Math.hypot(seats[1]![0] - seats[0]![0], seats[1]![1] - seats[0]![1]) - now.apart) / 2 > MOVES) return null
    const beside = way ? swings(w, way, now.apart / 2) : []
    if (!beside) return null
    return { what, row, who, move, now, t: 0, way, beside, mid, off: [[0, 0], [0, 0]], to: [[0, 0], [0, 0]], yaw: [null, null], hips: [9, 9], from: null, out: null } // prettier-ignore
  }
  /** The place of both between where their lists have them, the clock, and the hands. */
  private goes(two: Two, both: boolean, t: number, h: number) {
    const { now, row, who, way } = two
    two.t = t
    const here = who.map((o) => o.told!.here)
    const ends = Math.min(...two.move.map((m) => (row.walks ? Infinity : m.to)))
    // (a walk together is over when it has come to its place)
    const there = !!way && t >= arrives(way)
    const once = !now.acts[0].loop
    const u = two.from === null ? 0 : (t - two.from) / now.long
    if (two.out === null && (!both || there || (row.seat && two.from !== null && who.some((o) => o.told!.rest === 'stand')) || t > ends - (row.seat ? UPS.chair : UPS.stand) || (once && u >= 1)))
      two.out = t
    const [a, b] = here
    const mid = two.mid ?? {
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      yaw: way ? track(way.way!, way.walk ?? 1.1).heads(Math.max(0, Math.min(arrives(way), t) - way.from)) : Math.atan2(b.x - a.x, b.z - a.z),
    }
    if (way) {
      const k = Math.max(0, Math.min(two.beside.length - 1, (t - way.from) / STEP))
      const by = mix(two.beside[Math.floor(k)], two.beside[Math.ceil(k)], k % 1)
      mid.x += Math.cos(mid.yaw) * by
      mid.z -= Math.sin(mid.yaw) * by
    }
    const spots = now.spots(mid)
    for (const i of [0, 1] as const) {
      const [s, q] = [spots[i], here[i]]
      if (two.out !== null) {
        // (after a walk they let go, turn each to their own side, and only then step back)
        const gone = t - two.out >= HANDS
        two.yaw[i] = two.mid ? two.yaw[i] : way && !gone ? mid.yaw : null
        two.to[i] = way && (!gone || Math.abs(wrap(who[i].told!.yaw - who[i].yaw)) > 0.1) ? two.off[i] : [0, 0]
      } else if (!row.seat) [two.to[i], two.yaw[i]] = [[s.x - q.x, s.z - q.z], s.yaw]
      else if (two.mid) [two.to[i], two.yaw[i]] = [[s.x - q.x - who[i].back[0], s.z - q.z - who[i].back[1]], s.yaw]
      else {
        // (up to each other on a bench)
        const m = q.move
        const l = Math.hypot(b.x - a.x, b.z - a.z)
        const by = Math.max(-UP_TO, Math.min(UP_TO, (l - now.apart) / 2)) * now.side * (i ? -1 : 1)
        two.to[i] = [Math.cos(m.yaw) * by, -Math.sin(m.yaw) * by]
      }
      const [o, to] = [two.off[i], two.to[i]]
      const far = Math.hypot(to[0] - o[0], to[1] - o[1])
      const k = far > 1e-6 ? Math.min(1 - Math.exp(-h / 0.18), (COMES * h) / far) : 1
      two.off[i] = [o[0] + (to[0] - o[0]) * k, o[1] + (to[1] - o[1]) * k]
    }
    let still = true
    for (const i of [0, 1] as const) {
      const y = who[i].body.mover.body.p[B.hips * 3 + 1]
      if (Math.abs(y - two.hips[i]) > 0.03 * h) still = false
      two.hips[i] = y
    }
    if (two.from === null && two.out === null && this.ready(two) && (still || !row.seat)) two.from = t
    if (two.from === null) return
    const on = (once ? 1 : smooth(0, HANDS, t - two.from)) * (two.out === null ? 1 : 1 - smooth(0, HANDS, t - two.out))
    if (on > 0) {
      const v = (t - two.from) / now.long
      now.along(once ? Math.min(1, v) : v - Math.floor(v), on, h)
    } else for (const { body } of who) body.mover.meets[0] = body.mover.meets[1] = null
    this.board(two, on)
  }
  /** Both where they are to be, turned to it, and down on their seats. */
  private ready({ who, off, to, yaw, row }: Two) {
    return ([0, 1] as const).every(
      (i) =>
        Math.hypot(to[i][0] - off[i][0], to[i][1] - off[i][1]) < (row.walks ? 0.12 : 0.02) &&
        (yaw[i] === null || Math.abs(wrap(yaw[i]! - who[i].yaw)) < 0.06) &&
        (!row.seat || who[i].told!.rest === 'chair'),
    )
  }
  /** What lies between them on the table. */
  private board(two: Two, on: number) {
    const what = two.row.prop
    const parent = two.who[0].body.p.root?.parent
    if (!what || !parent || !two.mid) return
    let has = this.props.get(two)
    if (!has) {
      this.props.set(two, (has = build(toolOf(what, 1)).root))
      parent.add(has)
      has.position.set(two.mid!.x, two.now.table, two.mid!.z)
      has.rotation.y = two.mid!.yaw
    }
    has.visible = on > 0
  }
  /** They are put somewhere else: nothing of it goes on. */
  clear() {
    for (const two of this.twos.values())
      if (two) {
        two.off = [[0, 0], [0, 0]] // prettier-ignore
        this.drop(two)
      }
    this.twos.clear()
    this.of.clear()
  }
  private drop(two: Two) {
    for (const [i, o] of two.who.entries()) {
      o.body.mover.meets[0] = o.body.mover.meets[1] = null
      // (cut in the middle: they are where they are, and it is made up on the way)
      o.off = [o.off[0] + two.off[i][0], o.off[1] + two.off[i][1]]
    }
    this.props.get(two)?.removeFromParent()
    this.props.delete(two)
  }

  /** What one of them is told, for what the list alone would have told them. */
  told<T extends Told>(id: string, told: T): T {
    const has = this.of.get(id)
    if (!has || told.here.hidden) return told
    const { two, i, row } = has
    if (!two) {
      // (it is not for them, or the other one is not here yet)
      if (!told.act || !row.acts.includes(told.act)) return told
      return { ...told, act: row.walks ? null : ELSE[row.seat ? 'chair' : 'stand'][i] }
    }
    const yaw = two.yaw[i] ?? told.yaw
    const on = two.from !== null && (two.out === null || (!!two.now.acts[0].loop && two.t - two.out < HANDS))
    // (who is told to get up, or to go, does that)
    const free = two.out !== null && (!told.act || (!on && !row.acts.includes(told.act)))
    if (free) return told
    const then = two.out !== null && !two.now.acts[0].loop ? (ACTS.get(row.acts[i])?.next ?? null) : null
    return { ...told, yaw, act: on ? row.acts[i] : then, long: on ? two.now.long : undefined }
  }
  /** The act as these two do it together. */
  act(id: string, act: string | null): { act: Act; long: number; mirrored: boolean } | null {
    const has = this.of.get(id)
    if (!has?.two || act !== has.row.acts[has.i] || has.two.from === null) return null
    const { now } = has.two
    return { act: now.acts[has.i], long: now.long, mirrored: now.mirrored[has.i] }
  }
  /** How far they are from where the list has them; what they look at (undefined: as the list has it). */
  off = (id: string): P => {
    const has = this.of.get(id)
    return has?.two ? has.two.off[has.i] : [0, 0]
  }
  /** Which way they look, if not as the list has it: turned on their seats to each other. */
  yaw(id: string): number | null {
    const has = this.of.get(id)
    return has?.two?.mid ? has.two.yaw[has.i] : null
  }
  eyes(id: string): V3 | null | undefined {
    const has = this.of.get(id)
    return has?.two && has.two.from !== null && has.two.out === null ? has.two.now.eyes[has.i] : undefined
  }
}
/** Two abreast need more room than one: how far to a side they go along a way, `half` of them on each side of it, for both to
 *  pass; null: there is no room for two. */
export function swings(w: World, way: Move, half: number): number[] | null {
  const go = track(way.way!, way.walk ?? 1.1)
  const pass = (s: number, by: number, air: number) => {
    const [[x, z], yaw] = [go.at(s), go.heads(s)]
    return [by - half, by + half].every((v) => clear(w, x + Math.cos(yaw) * v, z - Math.sin(yaw) * v, air))
  }
  const need: number[] = []
  for (let s = 0; s < go.secs + STEP; s += STEP) {
    let by = 0
    for (let k = 1; !pass(s, by, AIR); k++) {
      if (k > 20) return null
      by = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.05
    }
    need.push(by)
  }
  // (out in good time and back in slowly, and still past everything)
  const around = (l: readonly number[], k: number) => l.slice(Math.max(0, k - 4), k + 5)
  const wide = need.map((_, k) => around(need, k).reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0))
  const soft = wide.map((_, k) => around(wide, k).reduce((a, v) => a + v, 0) / around(wide, k).length)
  return soft.every((by, k) => pass(k * STEP, by, 0)) ? soft : null
}
/** The other one's part of it, by their own list: they may be on their way still. */
const partOf = (w: World, lists: State['lists'], m: Move, id: string | undefined) => {
  const l = id ? lists[id] : undefined
  return (l?.find((o) => o.scene === m.scene && o.since === m.since) ?? undefined)?.act ?? byId(w.rows.scenes, m.scene)?.roles.find((r) => r.act !== m.act)?.act
}
