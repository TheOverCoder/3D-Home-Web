import type { InHands } from '../../people/engine/hands'
import { ACTS, actOf, carryOf, type Mover, type Rest, type Ways } from '../motion/engine'
import { B, type Mannequin, type V3 } from '../motion/figure'
import { TOOL_NAMES } from '../tools/engine'
import { arrives, moveAt, read, track, type Here } from '../../../src/life/read'
import type { Move, P, State, World } from '../../../src/life/rows'
import { Hauls, haulAt, heftOf, liftFor } from './bear'

// The bodies follow the written lists: where, which way and how fast is read.ts's; here is only what a body needs besides.
// It sits down on the seat and is up before its way begins, it gives way when it is stopped in the middle of a step, it
// looks at whom it talks to. What a body does is worked out anew each moment from its list alone; the few numbers it
// keeps (`Kept`) are what is still on its way: a step back to the seat, the last of a stopped walk.

/** What is needed of a guest of ../place/stage.ts (its `Actor`). */
export type Body = { p: Mannequin; mover: Mover; hands: Pick<InHands, 'ask'>; moves?: Ways; values?: { readonly age?: unknown } }

/** the longest step of a body (seconds of the world), and from what on nothing between is played: they are put there */
const STEP = 0.04
const JUMP = 1
/** put somewhere, they come into what they do by so much of it before */
const WARM = 0.6
/** how long it takes to be up again and ready to walk */
const UP: Record<Rest, number> = { stand: 0.4, chair: 1.7, saddle: 1.7, kneel: 1.5, squat: 1.3, floor: 2.6, lie: 3 }
/** how fast they turn (radians a second) */
const SPIN = 3.6
/** who had to get up first goes so much faster until they are where their list is */
const HURRY = 1.2
/** how fast they step back to a seat and off it (m/s) */
const STEPS = 0.4
/** how long it takes to rise from a seat */
const RISE = 0.7
/** a walk that is cut short ends in this (m/s²) */
const BRAKE = 3.2
/** so far behind a door's leaf they are gone, and how fast one goes in, on the whole (m/s) */
const BEHIND = 0.55
const GOES_IN = 0.85
/** how long one talks before the other does */
const TURN = 6

/** What a body is told at a moment. */
type Told = {
  here: Here
  /** which way they turn */ yaw: number
  act: string | null
  rest: Rest
  /** the turns of a talk so far */ round: number
  /** a lift (./bear.ts): what is lifted, in how long, and how heavy it is for them */ hand?: string
  long?: number
  heft?: number
}
type Kept = {
  id: string
  body: Body
  /** the moment of the list that they show: behind the world's when they had to get up first */
  at: number
  told: Told | null
  /** what was last asked of the mover */
  doing: string
  rest: Rest
  /** seconds on their feet */
  stood: number
  yaw: number
  /** from where the list has them to where they are: before a seat, and what a stopped walk went on */
  back: P
  off: P
  /** the speed that a stopped walk still has, and the list's own a moment ago */
  push: P
  was: P
  /** on their way through a door: how far in (0 to 1), and which way */
  door: { in: number; to: 0 | 1; at: P; yaw: number; long: number; sill: number } | null
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Play {
  /** Someone goes through a door (its spot's name), and how far it stands open for them (0 to 1). */
  opens: ((door: string, open: number) => void) | null = null
  private lists: State['lists'] = {}
  private readonly all: Kept[]
  private last: number | null = null
  constructor(
    readonly world: World,
    bodies: ReadonlyMap<string, Body>,
  ) {
    this.doors = new Set(world.sites.filter((o) => o.sort === 'home').map((o) => o.id))
    this.who = new Map(world.people.map((p) => [p.id, p]))
    this.all = world.people.flatMap(({ id }) => {
      const body = bodies.get(id)
      if (!body) return []
      body.mover.ground = 'follows'
      body.mover.meet(body.p)
      return [{ id, body, at: 0, told: null, doing: '', rest: 'stand', stood: 9, yaw: 0, back: [0, 0], off: [0, 0], push: [0, 0], was: [0, 0], door: null } satisfies Kept]
    })
  }
  /** The lists from now on. A list that is changed under someone changes nothing but what comes. */
  show(s: State) {
    this.lists = s.lists
  }
  /** One frame: `t` the world's seconds, `dt` real ones. The world may run faster than the frames, stand still or jump. */
  step(t: number, dt: number) {
    const by = this.last === null ? Infinity : t - this.last
    const from = this.last ?? t
    this.last = t
    // (a paused world: nothing moves)
    if (by === 0 || dt < 0) return
    if (by < 0 || by > JUMP) {
      for (const q of this.all) if (this.lists[q.id]?.length) this.begin(q, t)
      return
    }
    const n = Math.ceil(by / STEP - 1e-6)
    for (let k = 1; k <= n; k++) {
      const at = k === n ? t : from + (by * k) / n
      this.hauls.step(this.world, this.all, this.lists, at)
      for (const q of this.all) if (this.lists[q.id]?.length) this.one(q, at, by / n)
    }
  }
  /** what two carry together (./bear.ts) */
  private readonly hauls = new Hauls()

  /** Straight to where the list has them, in the middle of what they do. */
  private begin(q: Kept, t: number) {
    const l = this.lists[q.id]
    let from = t - WARM
    // (whoever is not seen comes out now)
    if (read(l, from).hidden || read(l, t).hidden) from = t
    q.yaw = read(l, from).yaw
    // (nobody is in the doorway any more: it is shut behind them)
    if (q.door) this.opens?.(q.told?.here.move.site ?? '', 0)
    const told = this.tell(q, from)
    Object.assign(q, { at: from, told, door: null, rest: told.rest, stood: 9, yaw: told.yaw, off: [0, 0], push: [0, 0], was: [0, 0], back: this.seatBack(q, told) })
    this.ask(q, told, true)
    this.put(q)
    const { x, z } = q.body.p.root!.position
    q.body.mover.put(x, z, q.yaw)
    if (told.here.hidden) return
    q.body.mover.step(q.body.p, from, 0)
    const n = Math.round((t - from) / 0.05)
    for (let k = 1; k <= n; k++) this.one(q, from + ((t - from) * k) / n, (t - from) / n)
  }

  /** One body, `h` seconds on, to the world's moment `to`. */
  private one(q: Kept, to: number, h: number) {
    if (q.door && this.through(q, to, h)) return
    if (!q.told || q.told.here.hidden) {
      const now = read(this.lists[q.id], to)
      if (now.hidden) q.at = to
      else this.comes(q, to)
      return
    }
    const { mover, p } = q.body
    const t = Math.min(to, q.at + h * HURRY)
    let told = this.tell(q, t)
    const { here } = told
    const was = q.told.here
    const goes = here.walks || Math.hypot(here.x - was.x, here.z - was.z) > 0.01 || Math.abs(wrap(here.yaw - was.yaw)) > 0.01
    // (first up, and then away: until then their list waits for them)
    if (goes && !this.isUp(q)) told = { ...q.told, act: null, rest: 'stand' }
    else {
      const [vx, vz] = [(here.x - was.x) / (t - q.at || h), (here.z - was.z) / (t - q.at || h)]
      // (cut in the middle of a step: the body cannot stand still at once)
      if (Math.hypot(...q.was) - Math.hypot(vx, vz) > 0.3) q.push = [q.was[0] - vx, q.was[1] - vz]
      q.was = [vx, vz]
      q.at = t
    }
    q.told = told
    this.ease(q, h)
    this.ask(q, told)
    this.put(q)
    if (told.here.hidden) {
      if (this.isDoor(told.here)) {
        const { x, z } = p.root!.position
        q.door = { in: 0, to: 1, at: [x, z], yaw: told.here.move.yaw, ...this.wayIn(told.here.move.site!, [x, z]) }
        p.root!.visible = true
      }
      return
    }
    mover.look(this.sees(q))
    mover.step(p, t, h)
  }
  /** How far in a doorway they are now (0 to 1: seen, though their list has them in, or not yet on its way); null: in none. */
  between = (id: string) => this.all.find((q) => q.id === id)?.door?.in ?? null
  /** Where the leaf of each door is that people go in by (by its spot's name), and how high its sill (../place/doors.ts). */
  leaves: ReadonlyMap<string, { at: P; sill: number }> = new Map()
  /** The way in from where they stand at a door. */
  private wayIn(site: string, at: P) {
    const leaf = this.leaves.get(site)
    return { long: (leaf ? Math.hypot(leaf.at[0] - at[0], leaf.at[1] - at[1]) : 0.6) + BEHIND, sill: leaf?.sill ?? 0 }
  }
  /** Is it a house that they are at (a road's end has no door)? */
  private isDoor = ({ move }: Here) => this.doors.has(move.site ?? '')
  private readonly doors: ReadonlySet<string>
  private readonly who: ReadonlyMap<string, World['people'][number]>
  /** Out of a house: first through its door, and their list waits for them. */
  private comes(q: Kept, to: number) {
    const from = q.told?.here
    const was = from && this.isDoor(from) ? from : null
    this.begin(q, to)
    if (!was) return
    const { x, z, move } = was
    q.door = { in: 1, to: 0, at: [x, z], yaw: move.yaw, ...this.wayIn(move.site!, [x, z]) }
    this.inDoor(q, 0)
    q.body.mover.put(q.body.p.root!.position.x, q.body.p.root!.position.z, q.yaw)
  }
  /** A step through the door; false: they are through, and out. */
  private through(q: Kept, to: number, h: number): boolean {
    const d = q.door!
    const hidden = read(this.lists[q.id], to).hidden
    // (turned round in the doorway: whoever comes out again at once)
    if (d.to === 1 && !hidden) Object.assign(d, { to: 0 })
    d.in = Math.max(0, Math.min(1, d.in + ((d.to ? 1 : -1) * h * GOES_IN) / d.long))
    const over = d.in === d.to
    this.opens?.(q.told!.here.move.site ?? '', over ? 0 : Math.sin(Math.PI * Math.min(1, 0.15 + d.in * 0.85)))
    if (over && d.to === 1) {
      q.door = null
      q.at = to
      q.body.p.root!.visible = false
      return true
    }
    if (over) {
      q.door = null
      return false
    }
    this.inDoor(q, h)
    q.body.mover.step(q.body.p, to, h)
    return true
  }
  private inDoor(q: Kept, h: number) {
    const d = q.door!
    const root = q.body.p.root!
    // (from standing, and to standing)
    const far = d.in ** 1.8 * d.long
    const look = wrap(d.yaw + (d.to ? 0 : Math.PI) - q.yaw)
    q.yaw = h ? q.yaw + Math.max(-SPIN * h, Math.min(SPIN * h, look)) : d.yaw + Math.PI
    root.visible = true
    // (up its steps, the last of them at the leaf)
    const up = Math.min(1, Math.max(0, (far - 0.15) / Math.max(0.3, d.long - BEHIND - 0.3)))
    root.position.set(d.at[0] + Math.sin(d.yaw) * far, up * d.sill, d.at[1] + Math.cos(d.yaw) * far)
    root.rotation.y = q.yaw
  }
  private risen(q: Kept) {
    // (the time too: on a high seat a child's hips are hardly under where they stand)
    const { figure: f, body } = q.body.mover
    return q.stood >= RISE && f.hip + body.hip[1] > 0.88 * f.hip
  }
  /** On their feet, where their way begins, and with nothing to finish. */
  private isUp(q: Kept) {
    const { act, walking } = q.body.mover
    return walking || (q.rest === 'stand' && (!act || !!act.upper) && this.risen(q) && Math.hypot(...q.back) < 0.02)
  }

  /** What someone does at a moment of their list. */
  private tell(q: Kept, t: number): Told {
    const l = this.lists[q.id]
    const here = read(l, t)
    const m = here.move
    const told: Told = { here, yaw: here.yaw, act: null, rest: 'stand', round: 0 }
    if (here.hidden) return told
    // (what they work with they bring)
    const hand = m.sign?.hand
    if (hand && TOOL_NAMES.includes(hand)) told.act = carryOf(hand)
    // (two with one thing between them: ./bear.ts says what each does, and the first of them goes backwards)
    const two = haulAt(this.world, m, t)
    if (two) return { ...told, yaw: here.walks ? track(m.way!, m.walk ?? 1.1).heads(t - m.from) + (two.back ? Math.PI : 0) : m.yaw, act: two.act, long: two.long }
    if (here.walks) return { ...told, yaw: track(m.way!, m.walk ?? 1.1).heads(t - m.from) }
    const there = arrives(m)
    const begins = Math.max(there, m.since ?? there)
    const round = Math.max(0, Math.floor((t - begins) / TURN))
    const id = t >= begins ? this.role(q.id, m, t, round) : undefined
    let act = id ? actOf(id, q.body.moves, Number(q.body.values?.age ?? 30), m.seat ? 'chair' : 'stand') : null
    // (a recorded act of the arms stands up from a seat: ../motion/clips.ts gives it no hips)
    if (act && m.seat && ACTS.get(act)?.clip) act = ACTS.get(act)!.instead ?? null
    const a = act ? ACTS.get(act) : undefined
    let rest: Rest = a && !a.upper ? a.rest : m.seat ? 'chair' : 'stand'
    const next = l[here.k + 1]
    if (next?.way || (next && rest !== 'stand' && !next.seat)) {
      const ahead = next.way ? track(next.way, next.walk ?? 1.1).heads(0) : next.yaw
      const turn = Math.abs(wrap(ahead - m.yaw)) / SPIN + 0.2
      // (no time to get down and up again: on their feet, then)
      if (rest !== 'stand' && m.to - there < 2 * UP[rest] + turn + 1) {
        rest = 'stand'
        if (!a?.upper) act = null
      }
      const up = a?.steps ? Math.max(1.2, UP[rest]) : UP[rest]
      // (what is heavy for them is lifted before they go, turned to where they go: the longer the heavier)
      const lift = liftFor(this.world, this.who.get(q.id), next)
      const pre = lift && m.to - there > lift.secs + turn + up + 1 ? lift.secs : 0
      if (lift && pre && t > m.to - pre && this.isUp(q)) return { ...told, yaw: ahead, act: lift.act, hand: lift.hand, long: pre, heft: lift.heft }
      // (up first, whoever jumps down first; and then turned to where they go)
      if (t > m.to - pre - turn - up) return { ...told, yaw: this.isUp(q) ? ahead : m.yaw, act: null }
    }
    // (turned to it, and then into it)
    return Math.abs(wrap(q.yaw - m.yaw)) > 0.05 ? told : { ...told, act: act ?? (t < begins ? told.act : null), rest, round }
  }
  /** The act of someone's move; those who talk change parts: one tells and the others listen, in turn. */
  private role(id: string, m: Move, t: number, round: number): string | undefined {
    if (!m.scene || !m.with) return m.act
    const acts = [id, ...m.with].toSorted().map((who) => {
      const l = this.lists[who]
      const o = who === id ? m : l?.[moveAt(l, t)]
      return { who, act: o?.scene === m.scene ? o.act : undefined }
    })
    if (acts.some((o) => !o.act || ACTS.get(o.act)?.group !== 'talk')) return m.act
    return acts[(acts.findIndex((o) => o.who === id) + round) % acts.length].act
  }
  /** Whom or what they look at (null: about them). */
  private sees(q: Kept): V3 | null {
    const { here, round } = q.told!
    const m = here.move
    if (here.walks) return null
    if (m.with?.length) {
      const o = this.all.find((k) => k.id === m.with![round % m.with!.length])
      if (!o?.told || o.told.here.hidden) return null
      const at = headOf(o.body.mover)
      const { x, z } = q.body.mover.place
      return Math.hypot(at[0] - x, at[2] - z) < 4 ? at : null
    }
    // (stopped by the player: they look before them, where the player is)
    if (m.offer || m.scene || !m.act) return null
    const [x, y, z] = headOf(q.body.mover)
    return [x + Math.sin(m.yaw) * 1.2, y, z + Math.cos(m.yaw) * 1.2]
  }

  /** From the feet's place in the list to where this body's feet stand, for its hips to be on the seat. */
  private seatBack(q: Kept, { here, rest }: Told): P {
    const s = rest === 'chair' && here.move.seat ? this.world.sites.find((o) => o.id === here.move.site) : undefined
    if (!s) return [0, 0]
    // (each sits a little otherwise: by where the hips are, once they are nearly down)
    const { mover } = q.body
    const { p } = mover.body
    const hip = (a: 0 | 2) => (-(p[B.thighL * 3 + a] + p[B.thighR * 3 + a]) / 2) * mover.figure.tall
    const near = (v: number, to: number) => Math.max(to - 0.06, Math.min(to + 0.06, v))
    const [side, by] = [near(hip(0), 0), near(hip(2), mover.sitBack())]
    const [sn, cs] = [Math.sin(here.move.yaw), Math.cos(here.move.yaw)]
    return [s.at[0] + sn * by + cs * side - here.x, s.at[1] + cs * by - sn * side - here.z]
  }
  private ease(q: Kept, h: number) {
    const turn = wrap(q.told!.yaw - q.yaw)
    q.yaw += Math.max(-SPIN * h, Math.min(SPIN * h, turn * (1 - Math.exp(-h / 0.1))))
    // (off the seat only once they are up: a step from it while they still sit would be a walk)
    q.stood = q.rest === 'stand' ? q.stood + h : 0
    const to = q.told!.rest === 'stand' && !this.risen(q) ? q.back : this.seatBack(q, q.told!)
    // (a small slow step, not a walk)
    const d = Math.hypot(to[0] - q.back[0], to[1] - q.back[1])
    const k = Math.min(1 - Math.exp(-h / 0.22), (STEPS * h) / Math.max(d, 1e-6))
    q.back = [q.back[0] + (to[0] - q.back[0]) * k, q.back[1] + (to[1] - q.back[1]) * k]
    const v = Math.hypot(...q.push)
    if (v > 0) {
      const left = Math.max(0, v - BRAKE * h) / v
      q.off = [q.off[0] + (q.push[0] * (1 + left) * h) / 2, q.off[1] + (q.push[1] * (1 + left) * h) / 2]
      q.push = [q.push[0] * left, q.push[1] * left]
    }
    // (what a stopped walk went on is made up on the next one)
    const far = Math.hypot(...q.off)
    if (far > 0 && v === 0) {
      const left = Math.max(0, far - 0.25 * q.told!.here.speed * h) / far
      q.off = [q.off[0] * left, q.off[1] * left]
    }
  }
  private put(q: Kept) {
    const { here } = q.told!
    const root = q.body.p.root!
    root.visible = !here.hidden
    root.position.set(here.x + q.back[0] + q.off[0], 0, here.z + q.back[1] + q.off[1])
    root.rotation.y = q.yaw
  }
  /** The mover and the hands, told only what is new. */
  private ask(q: Kept, { here, act, rest, hand: lifted, long, heft }: Told, anew = false) {
    const { mover, hands } = q.body
    const hand = act ? (lifted ?? here.move.sign?.hand) : undefined
    const doing = `${act}/${hand}`
    // (how heavy what they have is for them: the body shows it, ../motion/load.ts)
    mover.heft = act ? (heft ?? heftOf(this.world, this.who.get(q.id), here.move)) : 0
    if (anew || doing !== q.doing) {
      q.doing = doing
      if (act && long) mover.join(ACTS.get(act) ?? null, long)
      else mover.do(act, { again: true })
      hands.ask(act, mover.seed, hand ? { what: hand, seed: mover.seed } : null)
    }
    q.rest = rest
    mover.rest(rest, here.move.seat)
  }
}
/** Where someone's head is, in the world. */
function headOf(m: Mover): V3 {
  const { place, body, figure: f } = m
  const [x, y, z] = [0, 1, 2].map((k) => body.p[B.head * 3 + k] * f.tall)
  const [s, c] = [Math.sin(place.yaw), Math.cos(place.yaw)]
  return [place.x + x * c + z * s, place.y + y + 0.06, place.z + z * c - x * s]
}
