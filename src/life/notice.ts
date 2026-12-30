import { dice, type Dice } from '../lib/dice'
import { fromBox, inRing } from './ground'
import type { Track } from './read'
import type { Box, P, World } from './rows'

// The player comes near and people notice: who looks, when and for how long, who nods or raises a hand, and who steps
// aside. Plain numbers in and out, so that any body may follow it (the lab's, the game's lighter ones). It keeps a few
// numbers for each person and makes nothing while nobody begins to look.

/** Someone as they are this moment; whoever calls keeps one for each and writes into it. */
export type Seen = {
  x: number
  z: number
  yaw: number
  /** metres a second, on their way */
  speed: number
  /** not to be seen, or asleep */
  away: boolean
  /** no hand to raise: a thing in it, or they are in the middle of something with somebody */
  full: boolean
  /** the player speaks to them now: that was the greeting */
  spoken: boolean
}
export const seen = (): Seen => ({ x: 0, z: 0, yaw: 0, speed: 0, away: true, full: false, spoken: false })
/** What someone does about the player: looks at them from `from` until `until`, with a nod or a hand raised; `side`: how far
 *  they wish to be beside their written way (metres, + to their left). */
export type Gaze = { from: number; until: number; does: 'look' | 'nod' | 'wave'; side: number }

/** so near they notice (metres), and so far the meeting is over */
export const NEAR = 4.5
export const PARTED = 6.5
/** nobody looks at what is farther round than this (radians) */
export const ROUND = 1.92
/** this many look at once at most, none of them longer than this, and then not for so long (seconds) */
export const AT_ONCE = 2
export const LONGEST = 2.4
export const REST = [20, 45] as const
/** the least between two greetings of one person */
export const AGAIN = 180
/** how near they would pass before they make way, how far off they pass then, from how far they see it coming */
export const CLOSE = 0.6
export const BESIDE = 0.7
const AHEAD = 2.6
/** a hand is raised only to who is before them */
const BEFORE = 1.1
/** what has both sides wider than this is a house: nobody looks through it */
const WALL = 1.2
/** by trait (the first that is here; a child without one: `kid`; nobody's: `''`): how readily they look, nod, raise a hand */
const WAYS: Readonly<Record<string, readonly [looks: number, nods: number, waves: number]>> = {
  warm: [0.95, 0.3, 0.65],
  quiet: [0.55, 0.4, 0],
  kid: [0.9, 0.1, 0.6],
  '': [0.75, 0.4, 0.25],
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Does the straight line from one place to another go through this box? */
function across(b: Box, x0: number, z0: number, x1: number, z1: number): boolean {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)]
  const [ax, az, dx, dz] = [x0 - b.at[0], z0 - b.at[1], x1 - x0, z1 - z0]
  let [from, to] = [0, 1]
  for (let k = 0; k < 2; k++) {
    const p = k ? ax * s + az * c : ax * c - az * s
    const d = k ? dx * s + dz * c : dx * c - dz * s
    const h = b.half[k]
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p) > h) return false
      continue
    }
    const [u, v] = [(-h - p) / d, (h - p) / d]
    from = Math.max(from, Math.min(u, v))
    to = Math.min(to, Math.max(u, v))
  }
  return from < to
}

type Mind = Gaze & {
  d: Dice
  ways: readonly [number, number, number]
  /** no look before this */ rest: number
  /** when it will have dawned on them that somebody is here; null: nobody is */ due: number | null
  /** they looked already since the player came */ met: boolean
  /** when they last greeted */ hi: number
}

export class Notice {
  private readonly all: Mind[]
  private readonly walls: readonly Box[]
  private last = -Infinity
  /** `room`: may someone (their place in the list) go so far to the side for the next steps? */
  constructor(
    w: Pick<World, 'n' | 'boxes'>,
    people: readonly { id: string; traits: readonly string[]; kid?: true }[],
    private readonly room: (k: number, side: number) => boolean = () => false,
  ) {
    this.walls = w.boxes.filter((b) => Math.min(...b.half) > WALL)
    this.all = people.map((p) => {
      const ways = WAYS[p.traits.find((t) => t && t in WAYS) ?? (p.kid ? 'kid' : '')]
      return { d: dice(w.n).of('notice').of(p.id), ways, from: 0, until: -Infinity, does: 'look', side: 0, rest: -Infinity, due: null, met: false, hi: -Infinity }
    })
  }
  /** What someone does about the player now. They look while `t < until`. */
  of(k: number): Readonly<Gaze> {
    return this.all[k]
  }
  /** One moment: the player's place (null: not here), and everyone in the order they were given in. */
  step(t: number, me: Readonly<P> | null, people: readonly Seen[]) {
    // (the clock was turned: what was going on is over)
    if (t < this.last || t > this.last + 5)
      for (const s of this.all) {
        s.until = Math.min(s.until, t)
        if (t < this.last) s.rest = s.hi = -Infinity
      }
    this.last = t
    let looking = 0
    for (const s of this.all) if (t < s.until) looking++
    for (let k = 0; k < this.all.length; k++) {
      const [s, o] = [this.all[k], people[k]]
      const looks = t < s.until
      const [dx, dz] = me ? [me[0] - o.x, me[1] - o.z] : [Infinity, Infinity]
      const far = Math.hypot(dx, dz)
      if (!(far < PARTED)) [s.due, s.met] = [null, false]
      if (o.spoken) [s.hi, s.met, s.rest] = [t, true, t + REST[0]]
      const round = me ? Math.abs(wrap(Math.atan2(dx, dz) - o.yaw)) : Math.PI
      if (!(far < PARTED) || o.away || o.spoken || (looks && round > ROUND)) {
        if (looks) looking--
        s.until = Math.min(s.until, t)
        s.side = 0
        continue
      }
      s.side = this.aside(k, dx, dz, me!, people)
      if (looks || far > NEAR || t < s.rest) continue
      // (not all in one moment: it dawns on one sooner than on another; who has to make way sees it at once)
      s.due ??= t + s.d.in(0.1, 0.8)
      if ((t < s.due && !s.side) || looking >= AT_ONCE || round > ROUND || this.walled(o, me!)) continue
      const [eager, nods, waves] = s.ways
      const first = !s.met
      s.due = null
      s.rest = t + s.d.in(...REST)
      if (!s.side && !s.d.yes(first ? eager : eager * 0.4)) continue
      const roll = s.d()
      const greets = first && t - s.hi > AGAIN && roll < nods + waves
      s.does = !greets ? 'look' : roll < waves && !o.full && round < BEFORE ? 'wave' : 'nod'
      if (greets) s.hi = t
      s.met = true
      s.from = t
      s.until = t + (s.does === 'wave' ? LONGEST : s.does === 'nod' ? s.d.in(1.3, 2) : s.d.in(0.9, 1.8))
      s.rest += s.until - t
      looking++
    }
  }
  private walled(o: Seen, me: Readonly<P>) {
    for (const b of this.walls) if (across(b, o.x, o.z, me[0], me[1])) return true
    return false
  }
  /** How far to the side someone goes for the player, who is so far from them. */
  private aside(k: number, dx: number, dz: number, me: Readonly<P>, people: readonly Seen[]): number {
    const { yaw, speed } = people[k]
    const was = this.all[k].side
    if (speed < 0.3) return 0
    const [sn, cs] = [Math.sin(yaw), Math.cos(yaw)]
    const ahead = dx * sn + dz * cs
    const left = dx * cs - dz * sn
    // (once begun, until they are past)
    if (was ? ahead < -0.4 || ahead > AHEAD + 1 || Math.abs(left) > BESIDE : ahead < 0 || ahead > AHEAD || Math.abs(left) > CLOSE) return 0
    const by = (sign: number) => left + sign * BESIDE
    if (was) return Math.sign(was) * Math.max(0, Math.sign(was) * by(Math.sign(was)))
    const fits = (side: number) => {
      const [x, z] = [me[0] + (side - left) * cs, me[1] - (side - left) * sn]
      return people.every((o, j) => j === k || o.away || Math.hypot(o.x - x, o.z - z) > 0.5) && this.room(k, side)
    }
    // (away from them; right before them the other side will do as well)
    const best = left > 0 ? -1 : 1
    if (fits(by(best))) return by(best)
    return Math.abs(left) < 0.25 && fits(by(-best)) ? by(-best) : 0
  }
}

/** a step aside keeps so far from what is hard and from the water */
const AIR = 0.2
/** Can one stand there? */
export function clear(w: Pick<World, 'boxes' | 'pond' | 'mid' | 'r'>, x: number, z: number, air = AIR): boolean {
  if (Math.hypot(x - w.mid[0], z - w.mid[1]) > w.r - 0.3) return false
  for (const b of w.boxes) if (Math.hypot(b.at[0] - x, b.at[1] - z) < b.half[0] + b.half[1] + air && fromBox(b, x, z) < air) return false
  if (!w.pond) return true
  return !inRing(w.pond, x, z) && !inRing(w.pond, x + air, z) && !inRing(w.pond, x - air, z) && !inRing(w.pond, x, z + air) && !inRing(w.pond, x, z - air)
}
/** How much of a step to the side there is room for along the next bit of a way, `secs` after they set off on it (they are
 *  back on it before they are there). */
export function roomBeside(w: Pick<World, 'boxes' | 'pond' | 'mid' | 'r'>, way: Track, secs: number, side: number): number {
  if (!side || way.secs - secs < 2.2) return 0
  const parts = Math.ceil(Math.abs(side) / 0.12)
  // (from their way outwards: what is thin may stand between it and a free line beyond)
  for (let k = 1; k <= parts; k++)
    for (let u = secs; u <= secs + 1.6; u += 0.2) {
      const [x, z] = way.at(u)
      const a = way.heads(u)
      const by = (side * k) / parts
      if (!clear(w, x + Math.cos(a) * by, z - Math.sin(a) * by)) return (side * (k - 1)) / parts
    }
  return side
}
