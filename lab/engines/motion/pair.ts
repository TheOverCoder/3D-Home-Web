import { act, type Act } from './act'
import { B, type Mannequin, type V3 } from './figure'
import { clamp, mix, smooth, TAU, wrap } from './math'
import type { Meet, Mover } from './mover'
import { IN } from './pose'

// Two who do one thing: a handshake, a high five, a hug, a walk hand in hand, something given, a slow dance. It puts them
// as far apart as their own arms ask, starts both together, and tells each hand where the other one is, so they meet
// whatever the two sizes are: between a child and a grown-up the child reaches up and the grown-up bends.

export type What = 'shake' | 'five' | 'hug' | 'walk' | 'give' | 'dance'
export const PAIRS: Record<What, string> = { shake: 'לוחצים ידיים', five: 'כיף', hug: 'מתחבקים', walk: 'הולכים יד ביד', give: 'נותנים ומקבלים', dance: 'רוקדים ביחד' }
export type One = { mover: Mover; person: Mannequin }

/** What the rest of the body does meanwhile: the same clock for both, no hands (they are told apart). */
const BODY: Record<What, Act> = {
  shake: act('pair-shake', PAIRS.shake, 'together', 2.8, {
    loop: false,
    mood: 'happy',
    keys: [
      [0, { bx: 0, nx: 0, by: 0, Rfi: 0.35, px: 0 }],
      [0.26, { bx: 0.1, nx: 0.02, by: 0.1, px: 0.04, Rfi: 0.2 }],
      [0.4, { nx: 0.1 }],
      [0.52, { nx: 0 }],
      [0.64, { nx: 0.08 }],
      [0.78, { bx: 0.08, by: 0.1, px: 0.04 }],
      [1, { bx: 0, nx: 0, by: 0, px: 0, Rfi: 0.35 }],
    ],
  }),
  five: act('pair-five', PAIRS.five, 'together', 1.9, {
    loop: false,
    mood: 'laugh',
    hits: [0.46],
    keys: [
      [0, { by: 0, bx: 0, Rfw: 0, Rout: 0.1, Rel: 0.2, Rfi: 0.35, Rwt: 0.25 }],
      [0.26, { by: -0.28, bx: -0.05, Rfw: 0.7, Rout: 1.1, Rel: 1.5, Rfi: 0.05, Rwt: -0.6, hy: -0.02 }],
      [0.46, { by: 0.16, bx: 0.05, Rfw: 1.6, Rout: 0.6, Rel: 0.6, hy: 0.01 }],
      [0.62, { by: 0.02, bx: -0.04, Rfw: 1.3, Rout: 0.8, Rel: 1.1, hy: 0 }],
      [1, { by: 0, bx: 0, Rfw: 0, Rout: 0.1, Rel: 0.2, Rfi: 0.35, Rwt: 0.25 }],
    ],
  }),
  hug: act('pair-hug', PAIRS.hug, 'together', 3.8, {
    mood: 'happy',
    base: { bx: 0.06, px: 0.02, nx: 0.04, nz: -0.2, ny: 0.1 },
    play: (p, c) => {
      p.bz = 0.035 * Math.sin(c.u * TAU)
      p.hx = 0.012 * Math.sin(c.u * TAU)
    },
  }),
  walk: act('pair-walk', PAIRS.walk, 'together', 5, {
    upper: { arms: 'none', back: 1 },
    play: (p, c) => {
      // (a word and a look at each other now and then)
      p.nz = 0.03 * Math.sin(c.u * TAU)
    },
  }),
  give: act('pair-give', PAIRS.give, 'together', 3.4, {
    loop: false,
    mood: 'happy',
    keys: [
      [0, { bx: 0, nx: 0.1, px: 0 }],
      [0.4, { bx: 0.1, nx: 0.06, px: 0.03 }],
      [0.62, { bx: 0.1, nx: 0.12, px: 0.03 }],
      [0.8, { bx: 0.02, nx: -0.04, px: 0 }],
      [1, { bx: 0, nx: 0.06, px: 0 }],
    ],
  }),
  dance: act('pair-dance', PAIRS.dance, 'together', 3.2, {
    mood: 'happy',
    steps: true,
    play: (p, c) => {
      // to a side and back, a small step on each beat
      const s = Math.sin(c.u * TAU)
      p.hx += 0.045 * s
      p.pz += 0.07 * s
      p.bz -= 0.09 * s
      p.hy -= 0.01 + 0.01 * Math.cos(c.u * TAU * 2)
      p.nz = 0.05 * Math.sin(c.u * TAU - 0.6)
      const up = Math.max(0, Math.abs(s) - 0.72) / 0.28
      if (s > 0) [p.FRy, p.FRp] = [0.03 * up, 0.3 * up]
      else [p.FLy, p.FLp] = [0.03 * up, 0.3 * up]
    },
  }),
}
/** The same for the taller one of two sizes, who comes down to the other: 1 is as low as anyone does. */
function bowed(a: Act, much: number): Act {
  if (much < 0.02) return a
  const play = a.play
  return {
    ...a,
    play: (p, c) => {
      play?.(p, c)
      const k = much * (a.loop ? smooth(0, 0.8, c.t) : smooth(0, 0.3, c.u) * (1 - smooth(0.75, 1, c.u)))
      p.bx += 0.5 * k
      p.px += 0.3 * k
      p.hz -= 0.05 * k
      p.hy -= 0.16 * k
      p.nx -= 0.25 * k
    },
  }
}
/** How low the taller one comes, by what they do. */
const LOW: Record<What, number> = { shake: 0.55, five: 0.25, hug: 1, walk: 0, give: 0.6, dance: 0.35 }
const LOOPS: What[] = ['hug', 'walk', 'dance']

export class Together {
  /** where the hands meet now (left and right of the first one), for who looks or tests */
  readonly meet: V3 = [0, 0, 0]
  /** who has the thing that is given: 0 the first, 1 the other */
  thing: 0 | 1 = 0
  /** it is over: both are free again */
  done = false
  private t = 0
  private out = 0
  private readonly long: number
  private apart = 1
  private readonly both: [One, One]
  /** how high each one's shoulders are, and how far a hand goes from there */
  private readonly high: [number, number]
  private readonly far: [number, number]

  constructor(
    a: One,
    b: One,
    readonly what: What,
    at: { x: number; z: number; yaw: number } | null = null,
    /** half the width of what is given */
    private readonly half = 0.1,
  ) {
    this.both = [a, b]
    for (const o of this.both) o.mover.meet(o.person)
    const f = this.both.map((o) => o.mover.figure)
    this.high = [f[0].shoulder * f[0].tall, f[1].shoulder * f[1].tall]
    this.far = [(f[0].arm + 0.07 * f[0].hand) * f[0].tall, (f[1].arm + 0.07 * f[1].hand) * f[1].tall]
    this.long = BODY[what].long / clamp((a.mover.manner.pace + b.mover.manner.pace) / 2, 0.7, 1.4)
    this.apart = this.gap()
    // the first stays (or stands at `at`, half the way back), the other comes to stand before them, or beside
    const p = a.mover.place
    const c = at ?? (what === 'walk' ? { x: p.x, z: p.z, yaw: p.yaw } : { x: p.x + (Math.sin(p.yaw) * this.apart) / 2, z: p.z + (Math.cos(p.yaw) * this.apart) / 2, yaw: p.yaw })
    const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)]
    if (what === 'walk') {
      if (at) a.mover.put(c.x, c.z, c.yaw, p.y)
      b.mover.put(c.x + k * this.apart, c.z - s * this.apart, c.yaw, p.y)
    } else {
      if (at) a.mover.put(c.x - (s * this.apart) / 2, c.z - (k * this.apart) / 2, c.yaw, p.y)
      b.mover.put(c.x + (s * this.apart) / 2, c.z + (k * this.apart) / 2, c.yaw + Math.PI, p.y)
    }
    // (in a dance they step to the same side of the room: the one's left is the other's right)
    const low = (d: number) => clamp((d - 0.12) / 0.45) * LOW[what]
    a.mover.join(bowed(BODY[what], low(this.high[0] - this.high[1])), this.long)
    b.mover.join(bowed(BODY[what], low(this.high[1] - this.high[0])), this.long, what === 'dance')
    const [ha, hb] = this.both.map((o) => o.person.info.joints.head[1] * o.mover.figure.tall + 0.06)
    if (what !== 'walk' && what !== 'hug') {
      a.mover.look([b.mover.place.x, hb + p.y, b.mover.place.z])
      b.mover.look([a.mover.place.x, ha + p.y, a.mover.place.z])
    }
  }
  /** The height at which two hands meet easily. */
  private level(k: number) {
    const [a, b] = this.high
    return ((a + b) / 2) * k + 0.15 * Math.abs(a - b)
  }
  /** How far a hand is before the shoulder when it is at a height: an arm a little bent. */
  private ahead(i: 0 | 1, y: number, k: number) {
    return Math.max(0.16, Math.sqrt(Math.max(0, (k * this.far[i]) ** 2 - (this.high[i] - y) ** 2)))
  }
  /** Two sizes, or two children: they dance both hands in both hands, an arm away. */
  private loose() {
    const [a, b] = this.high
    return Math.abs(a - b) > 0.32 || Math.max(a, b) < 1
  }
  /** How far their belly or chest is before their middle. */
  private front(i: 0 | 1) {
    const { rings: r, tall } = this.both[i].mover.figure
    return Math.max(r[1], r[4], r[7], r[10]) * tall
  }
  private gap(): number {
    const f = this.both.map((o) => o.mover.figure)
    if (this.what === 'walk') return this.both.reduce((q, o, i) => q + o.mover.figure.off[B.armL * 3] * f[i].tall + 0.24 * this.far[i], 0)
    if (this.what === 'hug' || (this.what === 'dance' && !this.loose())) {
      // belly to belly, or a hand's width between them
      return this.front(0) + this.front(1) + (this.what === 'hug' ? 0.05 : 0.14)
    }
    const y = this.what === 'five' ? this.top() : this.level(this.what === 'give' ? 0.79 : 0.77)
    if (this.what === 'dance') return this.ahead(0, this.level(0.82), 0.86) + this.ahead(1, this.level(0.82), 0.86)
    const k = this.what === 'give' ? 0.82 : 0.88
    return this.ahead(0, y, k) + this.ahead(1, y, k)
  }
  /** a high five: over the head of the smaller one, and no higher than they reach */
  private top() {
    const s = this.high[0] <= this.high[1] ? 0 : 1
    return Math.min((this.high[0] + this.high[1]) / 2 + 0.24, this.high[s] + 0.72 * this.far[s])
  }
  /** Hands apart, and each goes on by itself. */
  end() {
    if (LOOPS.includes(this.what)) this.out = this.out || 1e-6
  }
  /** Both, one frame on: use it instead of each one's own `step`. */
  step(seconds: number, dt: number) {
    const [a, b] = this.both
    if (this.done) {
      a.mover.step(a.person, seconds, dt)
      b.mover.step(b.person, seconds, dt)
      return
    }
    this.t += dt
    if (this.out) this.out += dt
    const u = this.t / this.long
    const on = LOOPS.includes(this.what) ? smooth(0, 0.6, this.t) * (1 - smooth(0, 0.6, this.out)) : 1
    if (this.what === 'walk') this.beside(dt)
    if (this.what === 'dance') this.round(dt)
    this.hands(u, on)
    a.mover.step(a.person, seconds, dt)
    b.mover.step(b.person, seconds, dt)
    if (LOOPS.includes(this.what) ? this.out > 0.7 : u >= 1.05) this.free()
  }
  private free() {
    this.done = true
    for (const { mover } of this.both) {
      mover.meets[0] = mover.meets[1] = null
      mover.look(null)
      if (this.what === 'walk') mover.join(null)
      else mover.do(null)
      mover.alike = false
    }
  }
  /** The other one keeps beside the first: as fast, and a little more while behind. */
  private beside(dt: number) {
    const [{ mover: a }, { mover: b }] = this.both
    const [s, k] = [Math.sin(a.place.yaw), Math.cos(a.place.yaw)]
    const [dx, dz] = [a.place.x + k * this.apart - b.place.x, a.place.z - s * this.apart - b.place.z]
    const [bs, bk] = [Math.sin(b.place.yaw), Math.cos(b.place.yaw)]
    const turn = dt > 0 ? a.travel.yaw / dt : 0
    const v = a.speed - turn * this.apart
    const still = a.speed < 0.05
    b.go(still ? 0 : v + 2.2 * (dx * bs + dz * bk), turn + 3 * wrap(a.place.yaw - b.place.yaw), still ? 0 : clamp(2.2 * (dx * bk - dz * bs), -0.4, 0.4))
  }
  /** Slowly round their middle. */
  private round(dt: number) {
    const [{ mover: a }, { mover: b }] = this.both
    const by = -0.28 * smooth(0.5, 2, this.t) * (this.out ? 1 - smooth(0, 0.5, this.out) : 1) * dt
    const [x, z] = [(a.place.x + b.place.x) / 2, (a.place.z + b.place.z) / 2]
    const [s, k] = [Math.sin(by), Math.cos(by)]
    for (const m of [a, b]) {
      const [dx, dz] = [m.place.x - x, m.place.z - z]
      m.place.x = x + dx * k + dz * s
      m.place.z = z - dx * s + dz * k
      m.place.yaw += by
    }
  }
  /** Where one's shoulder is now, in the world. */
  private shoulder(i: 0 | 1, s: 0 | 1): V3 {
    const { figure: f, place, body } = this.both[i].mover
    const b = (s ? B.armR : B.armL) * 3
    const [x, y, z] = [body.p[b], body.p[b + 1], body.p[b + 2]]
    const [sn, k] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    return [place.x + (x * k + z * sn) * f.tall, place.y + y * f.tall, place.z + (z * k - x * sn) * f.tall]
  }
  /** As far round the other one as this arm goes: to the back if it can, else to the side. */
  private about(i: 0 | 1, s: 0 | 1, round: number, high: number, off: number): V3 {
    const o = (1 - i) as 0 | 1
    const from = this.shoulder(i, s)
    const goes = (p: V3) => Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) <= 0.9 * this.far[i]
    const best = this.onto(o, round, high, off)
    if (goes(best)) return best
    let [lo, hi] = [0.4, 1]
    for (let n = 0; n < 9; n++) {
      const k = (lo + hi) / 2
      if (goes(this.onto(o, round * k, high, off))) lo = k
      else hi = k
    }
    return this.onto(o, round * lo, high, off)
  }
  /** How high up the other one's trunk a part of one's own shoulder's height is (0 the hips, 1 the shoulders). */
  private up(i: 0 | 1, k: number) {
    const { figure: f, place } = this.both[1 - i].mover
    return clamp((((this.shoulder(i, 0)[1] - place.y) * k) / f.tall - f.hip) / (f.shoulder - f.hip), 0.02, 0.86)
  }
  /** A place on someone's trunk: how far round it (0 in front, + to their left), how high, how far off it. */
  private onto(i: 0 | 1, round: number, high: number, off: number): V3 {
    const { mover } = this.both[i]
    const { figure: f, place } = mover
    mover.body.spotOf(0, IN.body, round, high, off, 24)
    const [x, y, z] = mover.body.probe(24)
    const [s, k] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    return [place.x + (x * k + z * s) * f.tall, place.y + y * f.tall, place.z + (z * k - x * s) * f.tall]
  }
  private hands(u: number, on: number) {
    const [a, b] = [this.both[0].mover, this.both[1].mover]
    const [dx, dz] = [b.place.x - a.place.x, b.place.z - a.place.z]
    const l = Math.hypot(dx, dz) || 1
    // from the first to the other, and to the first one's left
    const [fx, fz] = [dx / l, dz / l]
    const y0 = (a.place.y + b.place.y) / 2
    const set = (m: Mover, s: 0 | 1, h: Meet | null) => (m.meets[s] = h)
    /** so far along from the first to the other, so far to the first one's left, so high */
    const spot = (z: number, x: number, y: number): V3 => [a.place.x + fx * z + fz * x, y0 + y, a.place.z + fz * z - fx * x]
    if (this.what === 'shake') {
      const w = smooth(0.06, 0.28, u) * (1 - smooth(0.78, 0.97, u))
      const y = this.level(0.77) + 0.035 * Math.sin((u - 0.3) * TAU * 6.2) * smooth(0.28, 0.36, u) * (1 - smooth(0.68, 0.76, u))
      const at = spot(this.ahead(0, y, 0.88), 0, y)
      this.meet.splice(0, 3, ...at)
      const fi = 0.2 + 0.75 * smooth(0.24, 0.3, u) * (1 - smooth(0.76, 0.82, u))
      for (const m of [a, b]) set(m, 1, { at, w, thumb: [0, 1, 0], fi })
    } else if (this.what === 'five') {
      // the hands come from behind the shoulders, clap, and fall back
      const w = smooth(0.3, 0.46, u) * (1 - smooth(0.5, 0.72, u))
      const y = this.top()
      const at = spot(this.ahead(0, y, 0.88), 0, y)
      this.meet.splice(0, 3, ...at)
      set(a, 1, { at, w, palm: [fx, 0.05, fz], fi: 0.02 })
      set(b, 1, { at, w, palm: [-fx, 0.05, -fz], fi: 0.02 })
    } else if (this.what === 'walk') {
      const low = [0, 1].map((i) => this.high[i] - 0.95 * this.far[i])
      const swing = Math.sin(a.beat * TAU)
      const go = Math.min(1, a.speed / 1.2)
      const y = Math.max(low[0], low[1]) + 0.03 + 0.02 * swing * swing * go
      const wa = a.figure.off[B.armL * 3] * a.figure.tall + 0.24 * this.far[0]
      const x = (l * wa) / this.apart
      const [s, k] = [Math.sin(a.place.yaw), Math.cos(a.place.yaw)]
      const z = 0.05 + 0.07 * swing * go
      const at: V3 = [a.place.x + fx * x + s * z, y0 + y, a.place.z + fz * x + k * z]
      this.meet.splice(0, 3, ...at)
      set(a, 0, { at, w: on, fi: 0.85, thumb: [s, 0.25, k] })
      set(b, 1, { at, w: on, fi: 0.85, thumb: [s, 0.25, k] })
    } else if (this.what === 'give') {
      const y = this.level(0.79)
      const m = this.ahead(0, y, 0.82)
      const go = smooth(0.08, 0.42, u)
      const back = smooth(0.62, 0.86, u)
      this.thing = u < 0.6 ? 0 : 1
      // from before the first one's chest to the middle, and on to the other's
      const near = (i: 0 | 1, d: number) => Math.min(d, Math.max(d * 0.55, this.front(i) + 0.1))
      const from = [near(0, m), this.high[0] * 0.76]
      const to = [l - near(1, l - m), this.high[1] * 0.76]
      const z = u < 0.55 ? mix(from[0], m, go) : mix(m, to[0], back)
      const h = u < 0.55 ? mix(from[1], y, go) : mix(y, to[1], back)
      this.meet.splice(0, 3, ...spot(z, 0, h))
      const w0 = smooth(0, 0.1, u) * (1 - smooth(0.6, 0.74, u))
      const w1 = smooth(0.24, 0.5, u) * (1 - smooth(0.93, 1.04, u))
      for (const s of [0, 1] as const) {
        const x = (s ? -1 : 1) * this.half
        const mid = spot(m, 0, y)
        const own = spot(z, x, h)
        // (the one lets go where it was given; the other takes it there)
        set(a, s, { at: u < 0.55 ? own : [mid[0] + fz * x, mid[1], mid[2] - fx * x], w: w0, thumb: [fx * 0.4, 0.9, fz * 0.4], fi: 0.75 - 0.5 * smooth(0.58, 0.64, u) })
        set(b, (1 - s) as 0 | 1, { at: u > 0.55 ? own : [mid[0] + fz * x, mid[1], mid[2] - fx * x], w: w1, thumb: [-fx * 0.4, 0.9, -fz * 0.4], fi: 0.2 + 0.55 * smooth(0.5, 0.58, u) })
      }
    } else if (this.what === 'hug') {
      for (const i of [0, 1] as const) {
        const o = (1 - i) as 0 | 1
        const m = this.both[i].mover
        // the taller one round the shoulders, the smaller one round what is before them
        const [hl, hr] = this.high[i] - this.high[o] > 0.02 ? [0.84, 0.62] : [this.up(i, 0.84), this.up(i, 0.95)]
        const pat = 0.02 * Math.max(0, Math.sin(this.t * 8 + i * 2)) * (Math.sin(this.t * 1.6 + i) > 0.3 ? 1 : 0)
        // (one's left is the other's right: over their spine from both sides)
        const face: V3 = i ? [fx, 0, fz] : [-fx, 0, -fz]
        const [pl, pr] = [this.about(i, 0, -2.25, hl, 0.045 + pat), this.about(i, 1, 2.3, hr, 0.045)]
        set(m, 0, { at: pl, w: on, palm: face, fi: 0.2, sw: 0.55, tip: 1 })
        set(m, 1, { at: pr, w: on, palm: face, fi: 0.2, sw: 0.45, tip: 1 })
        if (i === 0) this.meet.splice(0, 3, ...pl)
      }
    } else if (this.loose()) {
      const y = this.level(0.82)
      const wide = Math.min(a.figure.off[B.armL * 3] * a.figure.tall, b.figure.off[B.armL * 3] * b.figure.tall) + 0.05
      const m = this.ahead(0, y, 0.86)
      for (const s of [0, 1] as const) {
        // (up on the one side, down on the other, as they go to a side and back)
        const at = spot(m, (s ? -1 : 1) * wide, y + (s ? -1 : 1) * 0.035 * Math.sin(this.t * 2))
        if (!s) this.meet.splice(0, 3, ...at)
        set(a, s, { at, w: on, fi: 0.85, thumb: [0, 1, 0] })
        set(b, (1 - s) as 0 | 1, { at, w: on, fi: 0.85, thumb: [0, 1, 0] })
      }
    } else {
      // one hand in hand, out to the side; the other at the back, or on the shoulder
      const lead = this.high[0] >= this.high[1] ? 0 : 1
      const [m, q] = lead ? [b, a] : [a, b]
      const [mi, qi] = [lead as 0 | 1, (1 - lead) as 0 | 1]
      const side = lead ? -1 : 1
      const out = Math.min(0.36, 0.5 * Math.min(this.far[0], this.far[1]) + 0.05) + a.figure.off[B.armL * 3] * a.figure.tall
      const y = Math.min(this.level(0.9), this.high[qi] + 0.25 * this.far[qi]) + 0.012 * Math.sin(this.t * 1.7)
      const at = spot(l / 2, out * side, y)
      this.meet.splice(0, 3, ...at)
      set(m, 0, { at, w: on, fi: 0.8, thumb: [0, 1, 0], sw: 0.3 })
      set(q, 1, { at, w: on, fi: 0.8, thumb: [0, 1, 0], sw: 0.3 })
      const face: V3 = lead ? [fx, 0, fz] : [-fx, 0, -fz]
      set(m, 1, { at: this.about(mi, 1, 2.3, this.up(mi, 0.84), 0.045), w: on, palm: face, fi: 0.2, sw: 0.5 })
      const [ox, oy, oz] = this.shoulder(mi, 1)
      const top: V3 = [ox - fx * side * 0.02, oy + 0.075 * m.figure.tall, oz - fz * side * 0.02]
      set(q, 0, { at: top, w: on, palm: [0, -1, 0], fi: 0.3, sw: 0.4 })
    }
  }
}
/** Two people, one thing. Then `step` of what it gives instead of theirs, until it is `done` (a hug, a walk and a dance go
 *  on until `end()`). `at`: where between them, and which way the first looks; none: the other comes to the first. */
export const pair = (a: One, b: One, what: What, at?: { x: number; z: number; yaw: number } | null, half?: number) => new Together(a, b, what, at, half)
