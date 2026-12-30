import { Quaternion, Vector3 } from 'three'
import { act, type Act } from './act'
import { ACTS } from './acts'
import { B, type Mannequin, type V3 } from './figure'
import { arr, clamp, mix, smooth, TAU, vTurn, wrap } from './math'
import type { Meet, Mover } from './mover'
import { IN } from './pose'
import { mayTouch, TOUCHES, type Touch, type TouchName } from './touches'

// Two who do one thing: a handshake, a high five, a hug, a walk hand in hand, something given, a slow dance. It puts them
// as far apart as their own arms ask, starts both together, and tells each hand where the other one is, so they meet
// whatever the two sizes are: between a child and a grown-up the child reaches up and the grown-up bends. What more two do
// together (a kiss, chess, an arm round a shoulder) is a row of ./touches.ts, played by the same class.

type Plain = 'shake' | 'five' | 'hug' | 'walk' | 'give' | 'dance'
export type What = Plain | TouchName
export const PAIRS: Record<Plain, string> = { shake: 'לוחצים ידיים', five: 'כיף', hug: 'מתחבקים', walk: 'הולכים יד ביד', give: 'נותנים ומקבלים', dance: 'רוקדים ביחד' }
export type One = { mover: Mover; person: Mannequin }

/** What the rest of the body does meanwhile: the same clock for both, no hands (they are told apart). */
const BODY: Record<Plain, Act> = {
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
const LOW: Record<Plain, number> = { shake: 0.55, five: 0.25, hug: 1, walk: 0, give: 0.6, dance: 0.35 }
const LOOPS: What[] = ['hug', 'walk', 'dance']
/** What two are to know of each other beside their bodies, by whoever has them in a place. */
export type Ways = {
  /** they stand or sit where the place has them, and it moves them (../life/touching.ts): here only what they do */ placed?: true
  /** side by side, the other one is at the first one's left (1) or right (−1) */ side?: 1 | -1
  /** what each lifts at most (kilos, src/life/load.ts) */ strong?: readonly [number, number]
  /** how high the table between them is (metres) */ table?: number
  /** how old they are: what is for the grown does not begin without it */ ages?: readonly [number | undefined, number | undefined]
}
/** how far the trunk goes for the head or a shoulder to be where it is to be: to the left, up, forward (own metres) */
const GOES = [[0.3, 0.3], [0.4, 0.07], [0.3, 0.45]] as const // prettier-ignore
/** and how fast (1/s) */
const COMES = 5
const AT = arr(3)

export class Together {
  /** where the hands meet now (left and right of the first one), for who looks or tests */
  readonly meet: V3 = [0, 0, 0]
  /** who has the thing that is given: 0 the first, 1 the other */
  thing: 0 | 1 = 0
  /** it is over: both are free again */
  done = false
  /** its row, when it is one of ./touches.ts */
  readonly row: Touch | undefined
  /** what each of them does, in how many seconds a round, and whether the other way round */
  readonly acts: readonly [Act, Act]
  readonly long: number
  readonly mirrored: readonly [boolean, boolean]
  readonly side: 1 | -1
  readonly strong: readonly [number, number]
  readonly table: number
  /** where the elbows are to stay, on a table */
  readonly elbows: [V3, V3] = [[0, 0, 0], [0, 0, 0]] // prettier-ignore
  /** what each looks at (null: about them) */
  readonly eyes: [V3 | null, V3 | null] = [null, null]
  /** how far they have turned round their middle */
  turned = 0
  /** how far their middles are, now; and as they are to be */
  l = 1
  readonly apart: number
  private f: [number, number] = [0, 1]
  private t = 0
  private out = 0
  private readonly both: [One, One]
  /** how high each one's shoulders are, and how far a hand goes from there */
  readonly high: readonly [number, number]
  readonly far: readonly [number, number]
  /** how far each one's trunk is gone from its act (own metres), and what is still missing */
  private readonly gone: [V3, V3] = [[0, 0, 0], [0, 0, 0]] // prettier-ignore
  /** how far to a side of each other they stand */
  aside = 0
  /** how far the elbow on the table hangs; how the necks are turned and tipped */
  private readonly sway = [0, 0]
  private readonly necks = [arr(4), arr(4)] as const
  private readonly lacks: [V3 | null, V3 | null] = [null, null]

  constructor(
    a: One,
    b: One,
    readonly what: What,
    at: { x: number; z: number; yaw: number } | null = null,
    /** half the width of what is given */
    private readonly half = 0.1,
    ways: Ways = {},
  ) {
    const row = (this.row = what in TOUCHES ? (TOUCHES as Record<string, Touch>)[what] : undefined)
    if (!mayTouch(what, ways.ages)) throw new Error(`${what}: both have to be grown`)
    this.side = ways.side ?? 1
    this.table = ways.table ?? 0.74
    this.both = [a, b]
    for (const o of this.both) o.mover.meet(o.person)
    const f = this.both.map((o) => o.mover.figure)
    this.high = [f[0].shoulder * f[0].tall, f[1].shoulder * f[1].tall]
    this.far = [(f[0].arm + 0.07 * f[0].hand) * f[0].tall, (f[1].arm + 0.07 * f[1].hand) * f[1].tall]
    this.strong = ways.strong ?? [f[0].limb * f[0].tall ** 2, f[1].limb * f[1].tall ** 2]
    const plain = row ? row.acts.map((id) => ACTS.get(id)!) : [BODY[what as Plain], BODY[what as Plain]]
    this.long = plain[0].long / clamp((a.mover.manner.pace + b.mover.manner.pace) / 2, 0.7, 1.4)
    const aside = row?.aside ?? 0
    this.aside = typeof aside === 'number' ? aside : aside(this)
    this.apart = this.gap()
    // (in a dance they step to the same side of the room: the one's left is the other's right)
    const low = (d: number) => clamp((d - 0.12) / 0.45) * (row ? (row.low ?? 0) : LOW[what as Plain])
    this.mirrored = [row?.as === 'side' && this.side < 0, (row?.as === 'side' && this.side < 0) || what === 'dance' || !!row?.turns]
    this.acts = [0, 1].map((i) => this.led(bowed(plain[i], low(this.high[i] - this.high[1 - i])), i as 0 | 1)) as [Act, Act]
    if (ways.placed) return
    // the first stays (or stands at `at`, half the way back), the other comes to stand before them, or beside
    const p = a.mover.place
    if (row) {
      const [s, k] = [Math.sin(p.yaw) / 2, Math.cos(p.yaw) / 2]
      const mid =
        at ?? (row.as === 'side' ? { x: p.x + k * this.side * this.apart, z: p.z - s * this.side * this.apart, yaw: p.yaw } : { x: p.x + s * this.apart, z: p.z + k * this.apart, yaw: p.yaw })
      for (const [i, q] of this.spots(mid).entries()) this.both[i].mover.put(q.x, q.z, q.yaw, p.y)
    } else {
      const c = at ?? (what === 'walk' ? { x: p.x, z: p.z, yaw: p.yaw } : { x: p.x + (Math.sin(p.yaw) * this.apart) / 2, z: p.z + (Math.cos(p.yaw) * this.apart) / 2, yaw: p.yaw })
      const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)]
      if (what === 'walk') {
        if (at) a.mover.put(c.x, c.z, c.yaw, p.y)
        b.mover.put(c.x + k * this.apart, c.z - s * this.apart, c.yaw, p.y)
      } else {
        if (at) a.mover.put(c.x - (s * this.apart) / 2, c.z - (k * this.apart) / 2, c.yaw, p.y)
        b.mover.put(c.x + (s * this.apart) / 2, c.z + (k * this.apart) / 2, c.yaw + Math.PI, p.y)
      }
    }
    a.mover.join(this.acts[0], this.long, this.mirrored[0])
    b.mover.join(this.acts[1], this.long, this.mirrored[1])
    const [ha, hb] = this.both.map((o) => o.person.info.joints.head[1] * o.mover.figure.tall + 0.06)
    if (!row && what !== 'walk' && what !== 'hug') {
      a.mover.look([b.mover.place.x, hb + p.y, b.mover.place.z])
      b.mover.look([a.mover.place.x, ha + p.y, a.mover.place.z])
    }
  }
  /** Where the feet of the two are, for their middle to be there and the first one to look that way: before each other or side
   *  by side, and turned as far round as they are. */
  spots(mid: { x: number; z: number; yaw: number }): readonly { x: number; z: number; yaw: number }[] {
    const yaw = mid.yaw + this.turned
    const [s, k] = [Math.sin(yaw), Math.cos(yaw)]
    const front = this.row!.as === 'front'
    const by = this.aside / 2
    const far = this.apart / 2
    return ([0, 1] as const).map((i) => {
      const e = i ? 1 : -1
      if (!front) return { x: mid.x + k * e * far * this.side, z: mid.z - s * e * far * this.side, yaw }
      // (on a seat the hips are behind the feet)
      const z = e * (far - (this.row!.seat ? this.both[i].mover.sitBack() : 0))
      return { x: mid.x + s * z - k * e * by, z: mid.z + k * z + s * e * by, yaw: i ? yaw + Math.PI : yaw }
    })
  }
  /** An act, with the trunk gone as far as the two together need it (`bring`). */
  private led(a: Act, i: 0 | 1): Act {
    if (!this.row) return a
    const { play, rest } = a
    const go = this.gone[i]
    return {
      ...a,
      play: (p, c) => {
        play?.(p, c)
        // (what is mirrored after this is told the other way round)
        const x = (go[0] / c.f.k) * (this.mirrored[i] ? -1 : 1)
        const [y, z] = [go[1] / c.f.k, go[2] / c.f.k]
        const down = Math.min(0, y)
        const [turn, tip] = [this.necks[i][2], this.necks[i][3]].map((v) => (this.mirrored[i] ? -v : v))
        p.ny += turn
        p.nz += tip
        p.bz -= x * 1.5
        p.bx += z * 1.45
        if (rest === 'chair') {
          // (on a seat one gets lower by sliding down in it)
          p.hz -= down * 0.5
          p.px += down * 2.4
          p.bx -= down * 1.2
          return
        }
        p.hx += x * 0.25
        p.hz += z * 0.2
        // (from the back and the knees, more from the back)
        p.hy += down * 0.7 + Math.max(0, y)
        p.bx -= down * 1.15
        // (up on the toes)
        const toes = Math.min(0.5, Math.max(0, y) * 7)
        p.FLp += toes
        p.FRp += toes
      },
    }
  }
  /** The height at which two hands meet easily. */
  level(k: number) {
    const [a, b] = this.high
    return ((a + b) / 2) * k + 0.15 * Math.abs(a - b)
  }
  /** How far a hand is before the shoulder when it is at a height: an arm a little bent. */
  ahead(i: 0 | 1, y: number, k: number) {
    return Math.max(0.16, Math.sqrt(Math.max(0, (k * this.far[i]) ** 2 - (this.high[i] - y) ** 2)))
  }
  /** Two sizes, or two children: they dance both hands in both hands, an arm away. */
  private loose() {
    const [a, b] = this.high
    return Math.abs(a - b) > 0.32 || Math.max(a, b) < 1
  }
  /** How far their belly or chest is before their middle. */
  front(i: 0 | 1) {
    const { rings: r, tall } = this.both[i].mover.figure
    return Math.max(r[1], r[4], r[7], r[10]) * tall
  }
  private gap(): number {
    if (this.row) return this.row.gap(this)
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
    this.dt = dt
    if (this.out) this.out += dt
    const u = this.t / this.long
    const loops = this.loops()
    const on = loops ? smooth(0, 0.6, this.t) * (1 - smooth(0, 0.6, this.out)) : 1
    if (this.what === 'walk' || this.row?.walks) this.beside(dt)
    if (this.what === 'dance' || this.row?.turns) this.round(dt)
    if (this.row) this.meets(loops ? u - Math.floor(u) : Math.min(1, u), on, dt)
    else this.hands(u, on)
    if (this.row) for (const i of [0, 1] as const) this.both[i].mover.look(this.eyes[i])
    a.mover.step(a.person, seconds, dt)
    b.mover.step(b.person, seconds, dt)
    if (loops ? this.out > 0.7 : u >= 1.05) this.free()
  }
  /** The same for two whom a place has where they are: what `spots` says is where to put them. */
  along(u: number, on: number, dt: number) {
    this.t += dt
    this.dt = dt
    this.turned -= (this.row!.turns ?? 0) * on * dt
    this.meets(u, on, dt)
  }
  private loops = () => (this.row ? this.acts[0].loop : LOOPS.includes(this.what))
  /** What the hands and the heads of a row are to do now, `u` through its round: before the two are stepped, by whoever steps
   *  them. `on`: how much of it is on (0 to 1). */
  meets(u: number, on: number, dt: number) {
    const [{ mover: a }, { mover: b }] = this.both
    const row = this.row!
    this.aims()
    a.meets[0] = a.meets[1] = b.meets[0] = b.meets[1] = null
    this.lacks[0] = this.lacks[1] = null
    for (const n of this.necks) n[0] = n[1] = 0
    const sees = u < (row.looks ?? 2)
    for (const i of [0, 1] as const) this.eyes[i] = sees ? this.head((1 - i) as 0 | 1, 0, 0.08, 0.1) : null
    row.play(this, u, on)
    for (const i of [0, 1] as const) {
      const [go, more, { mover }] = [this.gone[i], this.lacks[i], this.both[i]]
      const [s, k] = [Math.sin(mover.place.yaw), Math.cos(mover.place.yaw)]
      const size = mover.figure.tall
      const n = this.necks[i]
      for (const c of [0, 1]) n[c + 2] += (n[c] - n[c + 2]) * Math.min(1, COMES * dt)
      for (let c = 0; c < 3; c++) {
        // (where it is not wanted anywhere it goes back to its act)
        const by = !more ? -go[c] * 0.6 : (c === 0 ? more[0] * k - more[2] * s : c === 1 ? more[1] : more[0] * s + more[2] * k) / size
        go[c] = clamp(go[c] + by * Math.min(1, COMES * dt), -GOES[c][0], GOES[c][1])
      }
    }
  }
  private aims() {
    const [{ place: a }, { place: b }] = this.both.map((o) => o.mover)
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    // (before each other it is the way the first one looks: they may stand a little aside)
    if (this.row?.as === 'front') {
      this.f = [Math.sin(a.yaw), Math.cos(a.yaw)]
      this.l = dx * this.f[0] + dz * this.f[1]
    } else {
      this.l = Math.hypot(dx, dz) || 1
      this.f = [dx / this.l, dz / this.l]
    }
  }

  // ── for the rows of ./touches.ts ──
  // (told from the first to the other, to the first one's left, up; of two side by side `forward` is the way both look)

  fig = (i: 0 | 1) => this.both[i].mover.figure
  size = (i: 0 | 1) => this.fig(i).tall
  dir = (z: number, x: number, y: number): V3 => [this.f[0] * z + this.f[1] * x, y, this.f[1] * z - this.f[0] * x]
  plus(v: V3, z: number, x: number, y: number): V3 {
    const d = this.dir(z, x, y)
    return [v[0] + d[0], v[1] + d[1], v[2] + d[2]]
  }
  /** So far from the first to the other, over the ground; the line between them goes through the middle of a step aside. */
  spot(z: number, x: number, y: number): V3 {
    const { place: a } = this.both[0].mover
    return this.plus([a.x, (a.y + this.both[1].mover.place.y) / 2, a.z], z, x - this.aside / 2, y)
  }
  /** Of two side by side: so much of the way to the other, so far forward of their hips, so high. */
  between(k: number, forward: number, y: number): V3 {
    const { mover: a } = this.both[0]
    const by = forward - (this.row?.seat ? (a.sitBack() + this.both[1].mover.sitBack()) / 2 : 0)
    const at = this.plus([a.place.x, a.place.y, a.place.z], this.l * k, 0, y)
    return [at[0] + Math.sin(a.place.yaw) * by, at[1], at[2] + Math.cos(a.place.yaw) * by]
  }
  /** Of two side by side, the hand next to the other one, and the far one (0 left, 1 right); + when the far one is the left. */
  to = (i: 0 | 1): 0 | 1 => ((i === 0) === this.side > 0 ? 0 : 1)
  away = (i: 0 | 1) => (1 - this.to(i)) as 0 | 1
  beyond = (i: 0 | 1) => (this.away(i) ? -1 : 1)
  facing(i: 0 | 1): V3 {
    const { yaw } = this.both[i].mover.place
    return [Math.sin(yaw), 0, Math.cos(yaw)]
  }
  /** from the other one's back to this one */
  toward = (i: 0 | 1) => this.dir(i ? 1 : -1, 0, 0)
  /** half as wide as they are over the arms; as far as the toes are before their middle; from the elbow to the palm */
  wide = (i: 0 | 1) => (this.fig(i).off[B.armL * 3] + 0.05) * this.size(i)
  toes = (i: 0 | 1) => this.fig(i).toe * this.size(i)
  fore = (i: 0 | 1) => (this.fig(i).arms[1][1] + 0.07 * this.fig(i).hand) * this.size(i)
  /** how high their laps are, the lower one */
  lap = () => Math.min(...this.both.map(({ mover: m }) => (m.body.p[B.thighL * 3 + 1] + 0.08) * m.figure.tall))
  /** How far along from the first two hands at a height meet, by the arms of both. */
  share(y: number, k: number) {
    const [a, b] = [this.ahead(0, y, k), this.ahead(1, y, k)]
    return (this.l * a) / (a + b)
  }
  /** A place on a head, from its joint in the size of the head: to its left, up, out of the face. */
  head(i: 0 | 1, x: number, y: number, z: number, by = this.fig(i).head): V3 {
    const { body, place, figure: f } = this.both[i].mover
    vTurn(AT, 0, body.g, B.head * 4, x * by, y * by, z * by)
    const [px, py, pz] = [0, 1, 2].map((c) => (body.p[B.head * 3 + c] + AT[c]) * f.tall)
    const [s, k] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    return [place.x + px * k + pz * s, place.y + py, place.z + pz * k - px * s]
  }
  lipsOf = (i: 0 | 1) => this.fig(i).lips.map((v) => v / this.fig(i).head) as V3
  /** how high a place on a head is while they stand upright */
  stood = (i: 0 | 1, at: V3) => (this.both[i].person.info.joints.head[1] + at[1] * this.fig(i).head) * this.size(i)
  /** the end of what is in the lips; how far over the palm the flame is of what is in the hand */
  lit(i: 0 | 1): V3 {
    const { lights } = this.both[i].mover
    return lights ? this.head(i, ...lights, 1) : this.head(i, 0, this.lipsOf(i)[1], this.lipsOf(i)[2] + 0.07)
  }
  flame = (i: 0 | 1) => this.both[i].mover.flame
  set(i: 0 | 1, s: 0 | 1, h: Meet) {
    this.both[i].mover.meets[s] = h
  }
  gaze(at: V3 | null, i: 0 | 1) {
    this.eyes[i] = at
  }
  /** The trunk goes for a place on the head to be there. */
  bring(i: 0 | 1, on: V3, to: V3, much: number) {
    this.leads(i, this.head(i, ...on), to, much)
  }
  /** Or for an elbow to be there and stay: its shoulder behind it, as far as the upper arm is long, and the elbow let down to it. */
  arm(i: 0 | 1, s: 0 | 1, elbow: V3, palm: V3, much: number) {
    const u = this.fig(i).arms[s][0] * this.size(i) * 0.985
    const [e, is] = [i ? 1 : -1, this.shoulder(i, s)]
    // (as high as the shoulder is by itself; the rest of the way is back, and a little out)
    const [up, out] = [clamp((is[1] - elbow[1]) / u, 0.3, 0.8), 0.05]
    this.leads(i, is, this.plus(elbow, e * Math.sqrt(1 - up * up - out * out) * u, (s ? 1 : -1) * e * out * u, up * u), much)
    // the elbow goes round the line from the shoulder to the hand: that much of 'hangs' and that much of 'out' as look, along
    // the line, towards the place (./solve.ts, the pole of an elbow)
    const { place, body } = this.both[i].mover
    const [sn, cs] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    const own = (v: V3) => new Vector3((v[0] - is[0]) * cs - (v[2] - is[2]) * sn, v[1] - is[1], (v[0] - is[0]) * sn + (v[2] - is[2]) * cs)
    const line = own(elbow.map((v, c) => mix(v, palm[c], 0.75)) as V3).normalize()
    const chest = new Quaternion().fromArray(body.g, B.chest * 4)
    const k = s ? -1 : 1
    const flat = (v: Vector3) => v.addScaledVector(line, -v.dot(line))
    const [hangs, aside, to] = [flat(new Vector3(k * 0.42, -1, -0.5).applyQuaternion(chest)), flat(new Vector3(k * 1.15, 0, 0).applyQuaternion(chest)), flat(own(elbow))]
    const whole = hangs.clone().cross(aside).dot(line)
    const turn = Math.atan2(hangs.clone().cross(to).dot(line) * Math.sign(whole), to.clone().cross(aside).dot(line) * Math.sign(whole))
    this.sway[i] = wrap(this.sway[i] + clamp(wrap(turn - this.sway[i]), -0.12, 0.12))
    this.both[i].mover.meets[s]!.sw = this.sway[i]
  }
  /** A place on the table, as near as the arm and a little of the back get to it. */
  within(i: 0 | 1, s: 0 | 1, at: V3): V3 {
    const { place } = this.both[i].mover
    const back = this.row?.seat ? this.both[i].mover.sitBack() : 0
    const from = [place.x - Math.sin(place.yaw) * back, at[1], place.z - Math.cos(place.yaw) * back] as V3
    const [dx, dz] = [at[0] - from[0], at[2] - from[2]]
    const far = Math.hypot(dx, dz)
    const most = Math.sqrt(Math.max(0.01, (0.8 * this.far[i]) ** 2 - (this.shoulder(i, s)[1] - at[1]) ** 2)) + 0.12 * this.size(i)
    return far > most ? [from[0] + (dx * most) / far, at[1], from[2] + (dz * most) / far] : at
  }
  /** What is farther than the arm: the trunk goes after it. */
  after(i: 0 | 1, s: 0 | 1, at: V3, much: number) {
    const from = this.shoulder(i, s)
    const d = from.map((v, c) => at[c] - v) as V3
    const far = Math.hypot(...d)
    const more = Math.max(0, far - 0.9 * this.far[i]) / far
    this.leads(i, from, from.map((v, c) => v + d[c] * more) as V3, much)
  }
  /** The head turned to a side (+ to their left) and tipped (+ to their right), over what their act has. */
  neck(i: 0 | 1, turn: number, tip: number) {
    this.necks[i][0] = turn
    this.necks[i][1] = tip
  }
  private leads(i: 0 | 1, is: V3, to: V3, much: number) {
    const go = this.gone[i]
    const { yaw } = this.both[i].mover.place
    const [s, k] = [Math.sin(yaw), Math.cos(yaw)]
    // (little of it: so much less of the way from their act to there)
    const own = (1 - much) * this.size(i)
    const back: V3 = [(go[0] * k + go[2] * s) * own, go[1] * own, (go[2] * k - go[0] * s) * own]
    this.lacks[i] = [0, 1, 2].map((c) => (to[c] - is[c]) * much - back[c]) as V3
  }

  private free() {
    this.done = true
    for (const { mover } of this.both) {
      mover.meets[0] = mover.meets[1] = null
      mover.look(null)
      if (this.what === 'walk' || this.row?.walks) mover.join(null)
      else mover.do(null)
      mover.alike = false
    }
  }
  /** The other one keeps beside the first: as fast, and a little more while behind. */
  private beside(dt: number) {
    const [{ mover: a }, { mover: b }] = this.both
    const [s, k] = [Math.sin(a.place.yaw), Math.cos(a.place.yaw)]
    const by = this.apart * this.side
    const [dx, dz] = [a.place.x + k * by - b.place.x, a.place.z - s * by - b.place.z]
    const [bs, bk] = [Math.sin(b.place.yaw), Math.cos(b.place.yaw)]
    const turn = dt > 0 ? a.travel.yaw / dt : 0
    const v = a.speed - turn * by
    const still = a.speed < 0.05
    b.go(still ? 0 : v + 2.2 * (dx * bs + dz * bk), turn + 3 * wrap(a.place.yaw - b.place.yaw), still ? 0 : clamp(2.2 * (dx * bk - dz * bs), -0.4, 0.4))
  }
  /** Slowly round their middle. */
  private round(dt: number) {
    const [{ mover: a }, { mover: b }] = this.both
    const by = -(this.row?.turns ?? 0.28) * smooth(0.5, 2, this.t) * (this.out ? 1 - smooth(0, 0.5, this.out) : 1) * dt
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
  shoulder(i: 0 | 1, s: 0 | 1, left: number = B.armL, right: number = B.armR): V3 {
    const { figure: f, place, body } = this.both[i].mover
    const b = (s ? right : left) * 3
    const [x, y, z] = [body.p[b], body.p[b + 1], body.p[b + 2]]
    const [sn, k] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    return [place.x + (x * k + z * sn) * f.tall, place.y + y * f.tall, place.z + (z * k - x * sn) * f.tall]
  }
  /** how far round and how much higher each hand lies now, of what was asked; how long this frame is */
  private readonly lies: [number, number][] = []
  private dt = 0
  /** As far round the other one as this arm goes: to the back if it can, else to the side. */
  about(i: 0 | 1, s: 0 | 1, round: number, high: number, off: number): V3 {
    const o = (1 - i) as 0 | 1
    const from = this.shoulder(i, s)
    // (far round the arm goes along the side and not through it)
    const most = (0.9 - 0.12 * smooth(2.3, 3, Math.abs(round))) * this.far[i]
    const goes = (p: V3) => Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) <= most
    // (a hand that lies somewhere glides when that changes: two who walk sway, and what is just in reach now is not at the next step)
    const settles = (k: number, y: number) => {
      const was = (this.lies[i * 2 + s] ??= [k, y - high])
      const by = 1 - Math.exp(-this.dt / 0.35)
      was[0] += (k - was[0]) * by
      was[1] += (y - high - was[1]) * by
      return this.onto(o, round * was[0], high + was[1], off)
    }
    if (goes(this.onto(o, round, high, off))) return settles(1, high)
    // (not even there: it goes up or down to where it comes nearer)
    const { figure: f, place } = this.both[o].mover
    const level = clamp(((from[1] - place.y) / f.tall - f.hip) / (f.shoulder - f.hip), 0.02, 0.95)
    let [lo, hi, y] = [0.4, 1, high]
    for (let n = 0; n < 5 && !goes(this.onto(o, round * lo, y, off)); n++) y = mix(y, level, 0.35)
    for (let n = 0; n < 9; n++) {
      const k = (lo + hi) / 2
      if (goes(this.onto(o, round * k, y, off))) lo = k
      else hi = k
    }
    return settles(lo, y)
  }
  /** How high up the other one's trunk a part of one's own shoulder's height is (0 the hips, 1 the shoulders). */
  up(i: 0 | 1, k: number) {
    const { figure: f, place } = this.both[1 - i].mover
    return clamp((((this.shoulder(i, 0)[1] - place.y) * k) / f.tall - f.hip) / (f.shoulder - f.hip), 0.02, 0.86)
  }
  /** A place on someone's trunk: how far round it (0 in front, + to their left), how high, how far off it. */
  onto(i: 0 | 1, round: number, high: number, off: number): V3 {
    const { mover } = this.both[i]
    const { figure: f, place } = mover
    mover.body.spotOf(0, IN.body, round, high, off, 24)
    const [x, y, z] = mover.body.probe(24)
    const [s, k] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    return [place.x + (x * k + z * s) * f.tall, place.y + y * f.tall, place.z + (z * k - x * s) * f.tall]
  }
  /** Hand in hand, side by side: the hands hang between them and swing with the first one's step. */
  linked(on: number) {
    const [a, b] = [this.both[0].mover, this.both[1].mover]
    const low = [0, 1].map((i) => this.high[i] - 0.95 * this.far[i])
    const swing = Math.sin(a.beat * TAU)
    const go = Math.min(1, a.speed / 1.2)
    const y = Math.max(low[0], low[1]) + 0.03 + 0.02 * swing * swing * go
    const wa = a.figure.off[B.armL * 3] * a.figure.tall + 0.24 * this.far[0]
    const wb = b.figure.off[B.armL * 3] * b.figure.tall + 0.24 * this.far[1]
    const k = wa / (wa + wb)
    const z = 0.05 + 0.07 * swing * go
    const [s, c] = [Math.sin(a.place.yaw), Math.cos(a.place.yaw)]
    const at: V3 = [mix(a.place.x, b.place.x, k) + s * z, (a.place.y + b.place.y) / 2 + y, mix(a.place.z, b.place.z, k) + c * z]
    this.meet.splice(0, 3, ...at)
    a.meets[this.to(0)] = { at, w: on, fi: 0.85, thumb: [s, 0.25, c] }
    b.meets[this.to(1)] = { at, w: on, fi: 0.85, thumb: [s, 0.25, c] }
  }
  /** Arms round each other: the taller one round the shoulders, the smaller one round what is before them. */
  hugged(on: number) {
    this.aims()
    for (const i of [0, 1] as const) {
      const o = (1 - i) as 0 | 1
      const [hl, hr] = this.high[i] - this.high[o] > 0.02 ? [0.84, 0.62 + 0.2 * smooth(0.12, 0.3, this.high[i] - this.high[o])] : [this.up(i, 0.84), this.up(i, this.row ? 0.78 : 0.95)]
      const pat = 0.02 * Math.max(0, Math.sin(this.t * 8 + i * 2)) * (Math.sin(this.t * 1.6 + i) > 0.3 ? 1 : 0)
      // (one's left is the other's right: over their spine from both sides)
      // (in a long hug the forearms lie across it, as far as the arms go)
      const more = this.row ? 0.95 : 0
      const [pl, pr] = [this.about(i, 0, -2.25 - more, hl, 0.045 + pat), this.about(i, 1, 2.3 + more, hr, 0.045)]
      const { meets } = this.both[i].mover
      meets[0] = { at: pl, w: on, palm: this.toward(i), fi: 0.2, sw: 0.55, tip: 1 }
      meets[1] = { at: pr, w: on, palm: this.toward(i), fi: 0.2, sw: 0.45, tip: 1 }
      if (i === 0) this.meet.splice(0, 3, ...pl)
    }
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
    } else if (this.what === 'walk') this.linked(on)
    else if (this.what === 'give') {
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
    } else if (this.what === 'hug') this.hugged(on)
    else if (this.loose()) {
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
export const pair = (a: One, b: One, what: What, at?: { x: number; z: number; yaw: number } | null, half?: number, ways?: Ways) => new Together(a, b, what, at, half, ways)
