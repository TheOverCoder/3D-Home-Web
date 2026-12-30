import type { Mark, Moves } from '../base/thing'
import type { Figure, V3 } from './figure'
import type { Mover } from './mover'

// Opening a door or a drawer with the hand on its handle. One stands on the handle's side, outside the way the door
// comes; a hand goes to the handle and closes on it; then the door moves and takes the hand with it (where the handle is
// is worked out anew each frame); partway the hand lets go and the door goes on by itself. The other hand takes something
// from behind it, or puts it back, and the first one pushes the door shut the same way. A handle is a mark of the thing
// (base/thing.ts: `at`, `along`, `thick`, `moves`), in the world's own metres.

export type Handle = { at: V3; along: V3; thick: number; moves: Moves; inside?: V3; turn?: number; /** how far it runs each way from `at` */ half?: number }
export const handleOf = (m: Mark): Handle | null =>
  m.kind === 'handle' && m.moves ? { at: m.at, along: m.along ?? [0, 1, 0], thick: m.thick ?? 0, moves: m.moves, inside: m.inside, turn: m.turn, half: m.wide } : null

/** how far the door is when the hand lets go of it (of the way it is opened), and where it takes it again to shut it */
const LET = 0.58
/** how far round a door is opened to take something from behind it (radians: it can go on to its `swing`) */
const WIDE = 0.9
/** and a drawer drawn out (metres) */
const DRAWN = 0.22
/** How far it goes when someone opens it: the angle about its hinge, or the metres along its slide. */
export const reachOf = (m: Moves) => ('hinge' in m ? Math.sign(m.swing) * Math.min(Math.abs(m.swing), WIDE) : Math.min(m.long, DRAWN))
/** The handle as someone of this size takes it: a long upright one as near as it has to where their hand comes easily,
 *  and a drawer drawn only as far as a small one's arm goes with it. */
export function fitted(h: Handle, f: Figure): Handle {
  const moves = 'slide' in h.moves ? { ...h.moves, long: Math.min(h.moves.long, DRAWN * Math.min(1, f.tall)) } : h.moves
  if (!h.half || Math.abs(h.along[1]) < 0.7) return { ...h, moves }
  const by = Math.min(h.half, Math.max(-h.half, (f.shoulder - f.arm * 0.45) * f.tall - h.at[1])) * Math.sign(h.along[1])
  return { ...h, moves, at: [h.at[0] + h.along[0] * by, h.at[1] + h.along[1] * by, h.at[2] + h.along[2] * by] }
}
/** A place of the door when it is open by `k` (0 shut, 1 as far as it is opened). */
export function movedBy(m: Moves, k: number, p: V3): V3 {
  const by = reachOf(m) * k
  if (!('hinge' in m)) return [p[0] + m.slide[0] * by, p[1] + m.slide[1] * by, p[2] + m.slide[2] * by]
  const [x, z] = [p[0] - m.hinge[0], p[2] - m.hinge[2]]
  const [c, s] = [Math.cos(by), Math.sin(by)]
  return [m.hinge[0] + x * c + z * s, p[1], m.hinge[2] - x * s + z * c]
}
/** Where the handle is then. */
export const handleAt = (h: Handle, k: number): V3 => movedBy(h.moves, k, h.at)
/** Where the door itself is then, for what was made shut where it stands: moved by `at`, turned about y by `turn`. */
export function leafAt(m: Moves, k: number): { at: V3; turn: number } {
  const at = movedBy(m, k, [0, 0, 0])
  return { at, turn: 'hinge' in m ? reachOf(m) * k : 0 }
}
/** how far the middle of a body keeps from what a door sweeps (metres) */
export const CLEAR = 0.2
/** The door's way: the upright line it turns about and how far its edge is from it, or nothing for a drawer. */
const arc = (h: Handle) => ('hinge' in h.moves ? { x: h.moves.hinge[0], z: h.moves.hinge[2], r: Math.hypot(h.at[0] - h.moves.hinge[0], h.at[2] - h.moves.hinge[2]) + 0.04 } : null)
/** How near a place on the floor comes to what the door's leaf (or the drawer's handle) sweeps as it opens (metres). */
export function clearOf(h: Handle, x: number, z: number): number {
  const a = arc(h)
  if (a) {
    // (the slice of a round between the door shut and the door open)
    let near = Infinity
    for (let k = 0; k <= 1.0001; k += 0.05) {
      const e = movedBy(h.moves, k, [a.x + ((h.at[0] - a.x) * a.r) / (a.r - 0.04), 0, a.z + ((h.at[2] - a.z) * a.r) / (a.r - 0.04)])
      // the nearest place of the line from the hinge to the door's edge
      const [dx, dz] = [e[0] - a.x, e[2] - a.z]
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
      near = Math.min(near, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
    }
    return near
  }
  const e = handleAt(h, 1)
  const [dx, dz] = [e[0] - h.at[0], e[2] - h.at[2]]
  const t = Math.min(1, Math.max(0, ((x - h.at[0]) * dx + (z - h.at[2]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - h.at[0] - dx * t, z - h.at[2] - dz * t)
}
export type Stand = { x: number; z: number; yaw: number; /** the hand that has the handle; the other one takes */ hand: 'L' | 'R' }
/** Where one stands to open it: before it on the handle's side, outside the door's way, turned to what is behind it
 *  (`size`: a small one's body against a grown one's: it stands nearer). `way` 1 is the next best place, for where the
 *  first is taken: straight before the handle, back by as far as the door comes. */
export function standAt(h: Handle, size = 1, way = 0): Stand {
  const n: V3 = [Math.sin(h.turn ?? 0), 0, Math.cos(h.turn ?? 0)]
  const a = arc(h)
  let [x, z] = [0, 0]
  let hand: 'L' | 'R' = 'R'
  if (a) {
    // (along the door's face, away from its hinge)
    const d = [h.at[0] - a.x, h.at[2] - a.z]
    const along = d[0] * n[0] + d[1] * n[2]
    const side = [d[0] - n[0] * along, d[1] - n[2] * along]
    const w = Math.hypot(side[0], side[1]) || 1
    const far = a.r + CLEAR * size + 0.03
    const out = way ? Math.sqrt(Math.max(0.16 * size * size, far * far - w * w)) : 0.4 * size
    const more = way ? 0 : Math.max(0.1 * size, Math.sqrt(Math.max(0, far * far - out * out)) - w)
    x = h.at[0] + (side[0] / w) * more + n[0] * out
    z = h.at[2] + (side[1] / w) * more + n[2] * out
    // (the hand on the door's side has the handle: who looks at the thing has their left at its front turned a quarter)
    hand = -n[2] * -side[0] + n[0] * -side[1] > 0 ? 'L' : 'R'
  } else {
    // before a drawer, back by as far as it comes out, a little to the left: the right shoulder is before the handle
    // (or to the right, and the left one)
    const out = Math.abs(reachOf(h.moves)) + CLEAR * size
    const by = way ? -0.13 : 0.13
    x = h.at[0] + n[0] * out - n[2] * by
    z = h.at[2] + n[2] * out + n[0] * by
    hand = way ? 'L' : 'R'
  }
  const to = h.inside ?? h.at
  const [fx, fz] = a ? [(to[0] + h.at[0]) / 2 - x, (to[2] + h.at[2]) / 2 - z] : [-n[0], -n[2]]
  return { x, z, yaw: Math.atan2(fx, fz), hand }
}
/** Does a hand of theirs get to the handle from there, when it is open by `q`? */
/** how far a back that bends a little brings the shoulder (of a body's height): to a handle before them, and to one
 *  that went off to their side with its door */
const LEAN = 0.2
const ASIDE = 0.05
function within(h: Handle, f: Figure, s: Stand, q: number, lean = LEAN): boolean {
  const [c, n] = [Math.cos(s.yaw), Math.sin(s.yaw)]
  const k = s.hand === 'L' ? 1 : -1
  // (the shoulder of that hand, and how far it comes with a back that bends a little)
  const [sx, sz, sy] = [s.x + c * k * f.hipX * 1.9 * f.tall, s.z - n * k * f.hipX * 1.9 * f.tall, f.shoulder * f.tall]
  const can = (f.arm + 0.03) * f.tall
  const p = handleAt(h, q)
  const flat = Math.max(0, Math.hypot(p[0] - sx, p[2] - sz) - lean * f.tall)
  return p[1] <= sy + can * 0.8 && Math.hypot(flat, Math.max(0, p[1] - sy)) <= can
}
/** Can a hand of theirs get to the handle from there, as far as it goes with it? One who cannot does not try. */
export function reaches(h: Handle, f: Figure, s: Stand = standAt(h)): boolean {
  for (let q = 0; q <= LET + 0.001; q += LET / 4) if (!within(h, f, s, q)) return false
  return true
}

/** A door is opened only as far as the hand that shuts it again gets to its handle. */
function shuttable(h: Handle, f: Figure, s: Stand): Handle {
  for (let wide = WIDE; 'hinge' in h.moves && wide > 0.55 && !within(h, f, s, 1, ASIDE); wide -= 0.1) h = { ...h, moves: { ...h.moves, swing: Math.sign(h.moves.swing) * wide } }
  return h
}

/** One round of it, as moments (seconds): each begins where the last ended. */
const STEPS = [
  ['wait', 1.6],
  ['reach', 0.75],
  ['pull', 1.0],
  ['coast', 0.7],
  ['in', 0.8],
  ['take', 0.25],
  ['back', 0.7],
  ['reach2', 0.75],
  ['push', 0.9],
  ['shut', 0.5],
  ['after', 3.4],
] as const
type Step = (typeof STEPS)[number][0]
/** how near the handle the hand is before the door moves (metres), and how long the door waits for it (seconds) */
const NEAR = 0.008
/** and how near is near enough when it waited that long */
const ABOUT = 0.018
const PATIENT = 2.5
export class Opener {
  /** how far open it is now (0 to 1) */
  k = 0
  step: Step = 'wait'
  /** the hand is on the handle, or on its way to it */
  holds = false
  /** they have what they took in the other hand */
  has = false
  readonly at: Stand
  /** the handle where their hand takes it */
  readonly handle: Handle
  readonly can: boolean
  private t = 0
  /** the hand did not get to the handle this time */
  private free = false
  private readonly other: 'L' | 'R'
  constructor(
    readonly mover: Mover,
    handle: Handle,
    /** told when the door has moved, and in the moment something is taken (true) or put back */
    readonly on: { door?: (k: number) => void; took?: (has: boolean) => void } = {},
    readonly wait = 0,
    /** which of the places to stand (`standAt`) */
    way = 0,
  ) {
    const h = fitted(handle, mover.figure)
    this.at = standAt(h, Math.min(1, mover.figure.tall), way)
    this.handle = shuttable(h, mover.figure, this.at)
    this.other = this.at.hand === 'L' ? 'R' : 'L'
    this.can = reaches(this.handle, mover.figure, this.at)
    this.t = -wait
  }
  /** One frame of it, before the mover's own step. */
  tick(dt: number) {
    if (!this.can) return
    const { mover: m, handle: h } = this
    this.t += dt
    let i = STEPS.findIndex(([s]) => s === this.step)
    const side = this.at.hand === 'L' ? 0 : 1
    while (this.t >= STEPS[i][1]) {
      // (the door waits for the hand: a back that bends to a low handle takes its time; a hand that never gets there
      // lets it be, and an open door is then shut by a push of nothing)
      const taking = this.step === 'reach' || this.step === 'reach2'
      if (taking && m.miss(side) > NEAR && this.t < STEPS[i][1] + PATIENT) break
      this.free = taking && m.miss(side) > ABOUT
      this.t -= taking ? this.t : STEPS[i][1]
      i = this.free && this.step === 'reach' ? STEPS.length - 1 : (i + 1) % STEPS.length
      this.step = STEPS[i][0]
      if (this.step === 'take') {
        this.has = !this.has
        this.on.took?.(this.has)
      }
    }
    const u = Math.min(1, Math.max(0, this.t) / STEPS[i][1])
    const was = this.k
    const s = this.step
    // the door: with the hand as far as `LET`, then by itself; and back the same way
    if (s === 'pull') this.k = LET * u * u
    else if (s === 'coast') this.k = LET + (1 - LET) * (1 - (1 - u) ** 2)
    else if (s === 'push') this.k = 1 - 0.7 * u * u
    else if (s === 'shut') this.k = 0.3 * (1 - u) ** 2
    else if (s === 'after' || s === 'wait' || s === 'reach') this.k = 0
    else this.k = 1
    if (this.k !== was) this.on.door?.(this.k)
    // the hand that has the handle: on it from before the door moves until it lets go
    const holds = (this.holds = s === 'reach' || s === 'reach2' || (!this.free && (s === 'pull' || s === 'push')))
    m.reach(this.at.hand, holds ? handleAt(h, this.k) : null, h.thick ? 1 : 2, h.thick, h.along)
    // the other one: in to what is behind it, and out with it
    m.reach(this.other, (s === 'in' || s === 'take') && h.inside ? h.inside : null, 2)
    if (s !== 'wait' && s !== 'after') m.look(s === 'in' || s === 'take' || s === 'back' ? (h.inside ?? h.at) : handleAt(h, this.k))
    else m.look(null)
  }
}

/** A door that an act opens and shuts by its own time (`Act.opens`), whoever does it at the middle of the room, looking to
 *  +z. The piece stands where its handle comes to their hand; `tick` before each step of the mover, then `leaf` is where
 *  the door is, in the piece. */
export class Swung {
  /** where the piece stands, turned about y by `turn` */
  readonly at: { x: number; z: number; turn: number }
  leaf = { at: [0, 0, 0] as V3, turn: 0 }
  private readonly handle: Handle
  private readonly hand: 'L' | 'R'
  constructor(
    readonly mover: Mover,
    mark: Mark,
  ) {
    const h = fitted(handleOf(mark)!, mover.figure)
    const s = standAt(h, Math.min(1, mover.figure.tall))
    this.handle = shuttable(h, mover.figure, s)
    this.hand = s.hand
    const [x, , z] = turned([-s.x, 0, -s.z], -s.yaw)
    this.at = { x, z, turn: -s.yaw }
  }
  tick() {
    const { mover: m, handle: h, at } = this
    const o = m.act?.opens?.(m.through) ?? { k: 0, hand: false }
    this.leaf = leafAt(h.moves, o.k)
    const p = turned(handleAt(h, o.k), at.turn)
    m.reach(this.hand, o.hand ? [p[0] + at.x, p[1], p[2] + at.z] : null, h.thick ? 1 : 2, h.thick, turned(h.along, at.turn))
  }
}
const turned = ([x, y, z]: V3, a: number): V3 => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)]
