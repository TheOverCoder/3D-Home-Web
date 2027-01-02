import { ARM, B, LEG, type Side } from './figure'
import { arr, clamp, qCopy, qExp, qLog, qMul, qMulInv, qUnit, vBack, vTurn, type Arr } from './math'
import type { Solver } from './solve'

// A body is solid. Whatever the pose, the glide and the feet made of the arms, the last thing before a person is shown is
// that no arm is inside the trunk, a leg, the head, the other arm or what they hold: the elbow goes round the line from the
// shoulder to the hand first (the hand stays on what it does), and only where that is not enough the hand moves a little.

/** A thing that is held, as a box in the person's room: its middle, how it is turned, its half sizes. An arm goes out of it
 *  the way it faces (+z), as one goes over a guitar's front and not through its side. */
export type Solid = { at: Arr; q: Arr; half: readonly [number, number, number] }
/** begins to give way so far off (metres): what comes near is led away before it touches, so nothing snaps */
const SOFT = 0.012
/** the most an elbow goes round, and the most a hand is moved */
const ROUND = 2
const HAND = 0.1
/** an elbow turns out of the way this fast (radians a second), a hand moves so (metres a second) */
const TURNS = 9
const GOES = 0.7
/** both come back to where the pose has them in about so long (seconds) */
const BACK = 0.09
/** the fastest a joint of an arm turns (radians a second) */
const FAST = 28
const SIDES = [0, 1] as const
const D = arr(8)
const PI = arr(3)
const U = arr(3)
const T = arr(6)
/** places along an arm: how far from the elbow to the wrist (under 0: back to the shoulder, over 1: on to the finger tips),
 *  how thick */
const ALONG: readonly (readonly [number, number])[] = [
  [-0.4, 0.036],
  [0, 0.037],
  [0.33, 0.036],
  [0.67, 0.03],
  [1, 0.025],
  [1.5, 0.018],
  [2, 0.014],
]
/** where a held thing's back is tried */
const CORNERS = [
  [0, 0, -1],
  [0.65, -0.6, -1],
  [-0.65, -0.6, -1],
  [0.6, 0.7, -1],
  [-0.6, 0.7, -1],
  [0, -1, 0],
  [0.7, -0.75, 0],
  [-0.7, -0.75, 0],
] as const
const HEAD = [0.092, 0.147, 0.112] as const

export class Apart {
  /** how far each elbow is turned and each hand is moved from the pose */
  private turn = [0, 0]
  /** the side of the trunk its hand is on: the whole arm goes round by that side */
  private face = [0, 0]
  private had = [0, 0]
  /** the arms as they were last shown */
  private shown = arr(32)
  private moved = [arr(3), arr(3)]
  readonly move = [arr(3), arr(3)]
  private solid: Solid | null = null
  /** What they hold that is solid, as the hands have it now (null: nothing of the kind). */
  holds: (() => Solid | null) | null = null
  constructor(readonly b: Solver) {}

  /** `grips`: both hands hold one thing: they are moved as one (`flat`: along the ground, its end stays down on it).
   *  `touches`: a hand is sent to a place of its own, and may touch what is there. */
  step(dt: number, fresh: boolean, grips: boolean, flat: boolean, touches: readonly [boolean, boolean]) {
    const { b, turn, move, had } = this
    for (const l of ARM) {
      b.at(l[0])
      for (const j of l) b.down(j)
    }
    // from where it was a moment ago, a little nearer to the pose
    const less = fresh ? 0 : Math.exp(-dt / BACK)
    for (const s of SIDES) {
      had[s] = turn[s]
      this.moved[s].set(move[s])
      const w = ARM[s][2] * 3
      this.face[s] = b.side(b.p[w], b.p[w + 1], b.p[w + 2])
      turn[s] *= less
      for (let i = 0; i < 3; i++) move[s][i] *= less
      this.put(s, turn[s], move[s])
    }
    this.see()
    for (let round = 0; round < 6; round++) {
      let pushed = this.lean()
      for (const s of SIDES) {
        for (let i = 0; i < 4; i++) {
          const an = this.swing(s, i, touches[s])
          if (Math.abs(an) < 1e-4) continue
          const to = clamp(turn[s] + an, -ROUND, ROUND)
          if (Math.abs(to - turn[s]) < 1e-5) continue
          b.elbow(s, to - turn[s])
          turn[s] = to
          pushed = true
        }
        if (round > 0)
          for (let i = 2; i < ALONG.length; i++) {
            if (!this.push(s, i, touches[s])) continue
            const by = 0.8 / Math.max(0.5, Math.min(1, ALONG[i][0]))
            if (flat && grips) PI[1] = 0
            const [x, y, z] = [PI[0] * by, PI[1] * by, PI[2] * by]
            if (this.shift(s, x, y, z)) pushed = true
            if (grips) {
              this.shift((1 - s) as Side, x, y, z)
              this.see()
            }
          }
        // (deep in something the nearest way out may be no way at all: the whole round is tried, and the best kept)
        if (round === 1 && this.depth(s, touches[s]) > 0.02) this.seek(s, touches[s])
      }
      if (!pushed) break
    }
    // (it gives way as an arm moves, not in one frame)
    if (!fresh)
      for (const s of SIDES) {
        const m = move[s]
        const [mx, my, mz] = this.moved[s]
        const to = clamp(turn[s], had[s] - TURNS * dt, had[s] + TURNS * dt)
        const [dx, dy, dz] = [m[0] - mx, m[1] - my, m[2] - mz]
        const far = Math.hypot(dx, dy, dz)
        const by = far > GOES * dt ? (GOES * dt) / far : 1
        if (Math.abs(to - turn[s]) > 1e-4) {
          b.elbow(s, to - turn[s])
          turn[s] = to
        }
        if (by < 1) this.shift(s, dx * (by - 1), dy * (by - 1), dz * (by - 1))
      }
    // (and no arm turns faster than an arm can)
    const { c } = b
    for (let i = 0; i < 8; i++) {
      const j = ARM[i >> 2][i & 3] * 4
      const k = i * 4
      if (!fresh && dt > 0) {
        qMulInv(D, 0, c, j, this.shown, k)
        qLog(D, 4, D, 0)
        const far = Math.hypot(D[4], D[5], D[6])
        if (far > FAST * dt) {
          const by = (FAST * dt) / far
          qExp(D, 0, D[4] * by, D[5] * by, D[6] * by)
          qMul(c, j, D, 0, this.shown, k)
          qUnit(c, j)
          for (const n of ARM[i >> 2]) b.down(n)
        }
      }
      qCopy(this.shown, k, c, j)
    }
    b.palms()
  }
  private put(s: Side, an: number, m: Arr) {
    if (Math.abs(an) > 1e-5) this.b.elbow(s, an)
    if (Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]) > 1e-5) this.b.nudge(s, m[0], m[1], m[2])
  }
  private see() {
    if (!this.holds) return void (this.solid = null)
    this.b.palms()
    this.solid = this.holds()
  }
  /** The back of what is held, off the belly and the thighs: both hands go with it. */
  private lean(): boolean {
    const { b, solid: o } = this
    if (!o) return false
    const { f } = b
    let any = false
    for (const [x, y, z] of CORNERS) {
      vTurn(T, 3, o.q, 0, x * o.half[0], y * o.half[1], z * o.half[2])
      for (let i = 0; i < 3; i++) T[i] = o.at[i] + T[3 + i]
      PI[0] = PI[1] = PI[2] = 0
      let on = false
      if (b.off(T[0] < 0 ? 1 : 0, T[0], T[1], T[2], SOFT, U, 1)) {
        const d = Math.hypot(U[0], U[1], U[2]) || 1e-6
        on = this.add(d - SOFT, U[0] / d, U[1] / d, U[2] / d)
      }
      for (const l of LEG) on = this.limb(l[0], l[1], 0.08 * f.limb, 0.056 * f.limb, 0) || on
      if (!on) continue
      const [a, c, d] = PI
      if (Math.hypot(a, c, d) < 1e-3) continue
      if (this.shift(0, a, c, d)) any = true
      if (this.shift(1, a, c, d)) any = true
      this.see()
    }
    return any
  }
  /** A hand moved by so much more, as far as it may be. */
  private shift(s: Side, x: number, y: number, z: number): boolean {
    const m = this.move[s]
    const [a, c, d] = m
    m[0] += x
    m[1] += y
    m[2] += z
    const l = Math.hypot(m[0], m[1], m[2])
    if (l > HAND) for (let q = 0; q < 3; q++) m[q] *= HAND / l
    if (Math.hypot(m[0] - a, m[1] - c, m[2] - d) < 2e-4) return false
    this.b.nudge(s, m[0] - a, m[1] - c, m[2] - d)
    return true
  }
  /** How deep the arm is in, all its places together. */
  private depth(s: Side, touches: boolean): number {
    let sum = 0
    for (let i = 0; i < 5; i++) if (this.push(s, i, touches)) sum += Math.max(0, Math.hypot(PI[0], PI[1], PI[2]) - SOFT / 4)
    return sum
  }
  private seek(s: Side, touches: boolean) {
    const { b, turn } = this
    const at = turn[s]
    let best = at
    let least = this.depth(s, touches)
    for (let k = -5; k <= 5; k++) {
      const to = (k / 5) * ROUND
      b.elbow(s, to - turn[s])
      turn[s] = to
      // (what is near how it was is better than what is a little better)
      const d = this.depth(s, touches) + 0.012 * Math.abs(to - at)
      if (d < least) [least, best] = [d, to]
    }
    b.elbow(s, best - turn[s])
    turn[s] = best
  }
  /** Where a place of an arm is, into `T` 0. */
  private spot(s: Side, i: number) {
    const { p } = this.b
    const [u, e, w, n] = ARM[s]
    const t = ALONG[i][0]
    const [a, c, k] = t < 0 ? [e, u, -t] : t <= 1 ? [e, w, t] : [w, n, t - 1]
    for (let q = 0; q < 3; q++) T[q] = p[a * 3 + q] + (p[c * 3 + q] - p[a * 3 + q]) * k
  }
  /** How far the elbow must turn for a place of the forearm to come out of whatever it is in. */
  private swing(s: Side, i: number, touches: boolean): number {
    if (!this.push(s, i, touches)) return 0
    const { p } = this.b
    const [a, , w] = ARM[s]
    let [x, y, z] = [p[w * 3] - p[a * 3], p[w * 3 + 1] - p[a * 3 + 1], p[w * 3 + 2] - p[a * 3 + 2]]
    const l = Math.hypot(x, y, z) || 1
    x /= l
    y /= l
    z /= l
    const [rx, ry, rz] = [T[0] - p[a * 3], T[1] - p[a * 3 + 1], T[2] - p[a * 3 + 2]]
    const [tx, ty, tz] = [y * rz - z * ry, z * rx - x * rz, x * ry - y * rx]
    const r2 = tx * tx + ty * ty + tz * tz
    if (r2 < 2.5e-4) return 0
    return clamp((tx * PI[0] + ty * PI[1] + tz * PI[2]) / r2, -0.5, 0.5)
  }
  /** Adds how far a place that is `d` (metres) inside must go along `u`: a little of it already before it touches. */
  private add(d: number, x: number, y: number, z: number): boolean {
    if (d <= -SOFT) return false
    const by = d >= SOFT ? d : (d + SOFT) ** 2 / (4 * SOFT)
    // (of two that push the same way, the further)
    const had = PI[0] * x + PI[1] * y + PI[2] * z
    if (by <= had) return false
    PI[0] += x * (by - had)
    PI[1] += y * (by - had)
    PI[2] += z * (by - had)
    return true
  }
  /** Out of a limb: a line with a thickness at each end. */
  private limb(a: number, c: number, r0: number, r1: number, r: number): boolean {
    const { p } = this.b
    let ul = 0
    let along = 0
    for (let q = 0; q < 3; q++) {
      U[q] = p[c * 3 + q] - p[a * 3 + q]
      ul += U[q] * U[q]
      along += U[q] * (T[q] - p[a * 3 + q])
    }
    const t = clamp(along / (ul || 1))
    let d = 0
    for (let q = 0; q < 3; q++) {
      U[q] = T[q] - p[a * 3 + q] - U[q] * t
      d += U[q] * U[q]
    }
    d = Math.sqrt(d) || 1e-6
    return this.add(r + r0 + (r1 - r0) * t - d, U[0] / d, U[1] / d, U[2] / d)
  }
  /** Out of everything, for one place of an arm: the way into `PI`. False: it is in nothing. */
  private push(s: Side, i: number, touches: boolean): boolean {
    const { b, solid } = this
    const { f } = b
    this.spot(s, i)
    PI[0] = PI[1] = PI[2] = 0
    const hand = i > 4
    // (a hand that is sent to a place may touch what is there)
    const r = hand && touches ? 0.004 : i < 4 ? ALONG[i][1] * f.limb : ALONG[i][1] * f.hand
    // (into hair, a cheek: a hand on them presses a little)
    const on = hand && touches ? -0.006 - SOFT : r
    // (an arm is solid too: a hand lies on it with its own thickness, a few millimetres in the flesh. A sleeve gives way under
    // it: ../../people/engine/press.ts)
    const arm = hand ? ALONG[i][1] * f.hand - 0.004 - SOFT : on
    let any = false
    if (b.off(s, T[0], T[1], T[2], r + SOFT, U, i < 4 ? this.face[s] : 0)) {
      const d = Math.hypot(U[0], U[1], U[2]) || 1e-6
      any = this.add(d - SOFT, U[0] / d, U[1] / d, U[2] / d) || any
    }
    for (const l of LEG) {
      any = this.limb(l[0], l[1], 0.08 * f.limb, 0.056 * f.limb, r) || any
      any = this.limb(l[1], l[2], 0.054 * f.limb, 0.038 * f.limb, r) || any
    }
    {
      const h = B.head
      vTurn(T, 3, b.g, h * 4, 0, 0.095 * f.head, 0.018 * f.head)
      vBack(U, 0, b.g, h * 4, T[0] - b.p[h * 3] - T[3], T[1] - b.p[h * 3 + 1] - T[4], T[2] - b.p[h * 3 + 2] - T[5])
      const [hx, hy, hz] = [HEAD[0] * f.head + on, HEAD[1] * f.head + on, HEAD[2] * f.head + on]
      const k = Math.hypot(U[0] / hx, U[1] / hy, U[2] / hz) || 1e-6
      const l = Math.hypot(U[0], U[1], U[2]) || 1e-6
      const d = l / k - l
      if (d > -SOFT) {
        vTurn(T, 3, b.g, h * 4, U[0] / l, U[1] / l, U[2] / l)
        any = this.add(d, T[3], T[4], T[5]) || any
      }
    }
    // (the second arm goes round the first; two hands may hold each other)
    if (s === 1 && i > 1) {
      const o = ARM[0]
      any = this.limb(o[1], o[2], 0.034 * f.limb, 0.026 * f.limb, hand ? arm : r) || any
      if (!hand) any = this.limb(o[2], o[3], 0.02, 0.014, r) || any
    }
    if (i > 1) {
      const o = ARM[1 - s]
      any = this.limb(o[0], o[1], 0.044 * f.limb, 0.036 * f.limb, arm) || any
    }
    if (solid && i < 5) {
      const { at, q, half } = solid
      vBack(U, 0, q, 0, T[0] - at[0], T[1] - at[1], T[2] - at[2])
      // (over its edge it comes in little by little)
      const edge = Math.min(half[0] + r - Math.abs(U[0]), half[1] + r - Math.abs(U[1]))
      const d = Math.min(half[2] + r - U[2], edge * 2)
      if (d > -SOFT && U[2] > -half[2] - 0.12) {
        vTurn(T, 3, q, 0, 0, 0, 1)
        any = this.add(d, T[3], T[4], T[5]) || any
      }
    }
    return any
  }
}
