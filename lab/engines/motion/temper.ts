import { howOf, type Doing, type Going, type Temper } from '../../../src/life/temper'
import type { Act, Ctx } from './act'
import type { Manner } from './gait'
import { clamp, mix, smooth, TAU } from './math'
import { copyPose, IN, play, posed, RESTING, type Pose } from './pose'
import type { Hand } from './ways'

// A temper on a body (src/life/temper.ts has the numbers): over any act, whatever it is and whatever is in the hand. The
// tool's grips, the feet and what is solid come after it (mover.ts), so hands stay on what they hold.

/** What it adds to a walk, a run and to how they hold themselves. */
export const goingOf = (t: Temper): Going & Partial<Manner> => howOf(t).walk
/** How they do things: their own way (ways.ts, HANDS) with their temper over it. None of both: nothing. */
export function handOf(own: Hand | undefined, t?: Temper): { hand?: Hand; how?: Doing; leant: number } {
  if (!t || t.every((v) => Math.abs(v) < 0.02)) return { hand: own, how: undefined, leant: 0 }
  const { act: how, walk } = howOf(t)
  const k = own?.key ?? {}
  return {
    how,
    leant: walk.lean ?? 0,
    hand: {
      he: own?.he ?? '',
      pace: clamp((own?.pace ?? 1) * (1 + how.pace), 0.6, 1.5),
      size: clamp((own?.size ?? 1) * (1 + how.size), 0.6, 1.5),
      warp: own?.warp,
      bob: (own?.bob ?? 0) + how.bob,
      round: (own?.round ?? 0) + how.round,
      free: own?.free,
      key: {
        ...k,
        bx: (k.bx ?? 0) + how.lean,
        // (the back forward, the eyes still on whoever is before them)
        nx: (k.nx ?? 0) - how.chin - 0.8 * Math.max(0, how.lean),
        nz: (k.nz ?? 0) + how.tilt,
        // (the weight on one hip, the shoulders over it the other way)
        pz: (k.pz ?? 0) + how.hip,
        bz: (k.bz ?? 0) - 0.9 * how.hip,
        hy: (k.hy ?? 0) - Math.max(0, how.low),
        FLx: (k.FLx ?? 0) + how.wide,
        FRx: (k.FRx ?? 0) + how.wide,
        FLz: (k.FLz ?? 0) + 0.6 * Math.max(0, how.wide),
        FRz: (k.FRz ?? 0) - 0.6 * Math.max(0, how.wide) - 1.6 * how.hip,
      },
    },
  }
}

/** An act as it is without anyone's temper: where its hands and its tool are when it meets what it works on (or in the
 *  middle of their way), and when in its round it is slowest. */
export type Beat = { at: Pose; low: { gy: number; ay: number }; rest: number }
const N = 24
const HANDS = ['L', 'R'] as const
const AXES = ['x', 'y', 'z'] as const
const TOOL = ['Tgx', 'Tgy', 'Tgz', 'Tax', 'Tay', 'Taz'] as const
export function beatOf(act: Act, long: number, ctx: Ctx): Beat {
  const p = posed({})
  const at = posed({})
  const see = (u: number) => {
    copyPose(p, act.base)
    if (act.moves) play(act.moves, u, long, p, act.base, 1)
    act.play?.(p, { ...ctx, t: u * long, u, n: 0 })
    const hands = HANDS.flatMap((h) => AXES.map((x) => mix(p[`${h}${x}`], p[`${h}${x}2`], p[`${h}k`])))
    return [...hands, ...TOOL.map((c) => p[c]), p.bx, p.by, p.Rfw, p.Rout, p.Rel, p.Lfw, p.Lout, p.Lel]
  }
  let [cos, sin] = [0, 0]
  const low = { gy: Infinity, ay: Infinity }
  const mean = TOOL.map(() => 0)
  let was = see(0)
  for (let i = 1; i <= N; i++) {
    const now = see((i % N) / N)
    for (const [k, c] of TOOL.entries()) mean[k] += p[c] / N
    low.gy = Math.min(low.gy, p.Tgy)
    low.ay = Math.min(low.ay, p.Tay)
    // (when it goes fast, on a clock that goes round twice in a round: there and back)
    const v = now.reduce((s, x, k) => s + (x - was[k]) ** 2, 0)
    cos += v * Math.cos((2 * TAU * (i - 0.5)) / N)
    sin += v * Math.sin((2 * TAU * (i - 0.5)) / N)
    was = now
  }
  if (act.hits) {
    see(act.hits[0])
    copyPose(at, p)
    low.gy = p.Tgy
    low.ay = p.Tay
  } else for (const [k, c] of TOOL.entries()) at[c] = mean[k]
  return { at, low, rest: Math.atan2(sin, cos) / (2 * TAU) + 0.25 }
}
/** Its time: what is quick quicker and what is slow slower (`snap` over 0: from place to place, and still there), or even. */
export const beaten = (u: number, b: Beat, snap: number) => u - (clamp(snap, -0.5, 0.75) / (2 * TAU)) * (Math.sin(2 * TAU * (u - b.rest)) + Math.sin(2 * TAU * b.rest))

/** the farthest any of it takes a hand or a tool's end from where the act has it (metres, or as much of an arm) */
const FAR = 0.17
const over = (v: number, from: number, by: number) => v + clamp((v - from) * by, -FAR, FAR)
/** what a hand before the chest moves about */
const CHEST = { x: 0.05, y: -0.4, z: 0.5 }
/** The hands' way in an act: larger or smaller, with a ring in it, what they hold nearer or farther; the arm that has nothing to
 *  do. True: that arm is told here. */
export function hands(a: Pose, act: Act, how: Doing, b: Beat, u: number, t: number, on: { walks: boolean; stands: boolean }): boolean {
  // (over a walk there is nothing round them to hit; at a table or a bed there may be)
  const air = !!act.upper
  const swell = act.loop ? 1 : Math.sin(Math.PI * clamp(u))
  const [rx, ry] = [how.curve * Math.cos(2 * TAU * u) * swell, how.curve * Math.sin(2 * TAU * u) * swell]
  if (a.Ttw > 0.5) {
    // (what it works on stays where it is: from there it goes farther, higher and back)
    const by = 0.8 * how.reach
    const near = Math.min(a.Tgz, 0.26)
    for (const c of ['Tgx', 'Tgz', 'Tax', 'Taz'] as const) a[c] = over(a[c], b.at[c], by)
    a.Tgy = over(a.Tgy, b.low.gy, by)
    a.Tay = over(a.Tay, b.low.ay, by)
    if (!a.Tts) {
      // (never nearer to the body than there is room for the elbows)
      a.Tgz = Math.max(a.Tgz + (how.away < 0 ? 0.6 : 1) * how.away, near)
      a.Tgy += 0.5 * how.high
      a.Tax += rx * 1.5
      if (a.Ttt < 0.5 && !act.hits) a.Tay += ry
      if (!act.hits) a.Taz += 0.6 * how.away
    }
  }
  const both = act.holds?.[0]?.hand === 'both' || (a.Lw > 0.5 && a.Rw > 0.5)
  const elbow = how.elbow * (both ? 0.6 : 1) * (how.elbow < 0 ? room(a, act) : 1)
  for (const h of HANDS) {
    // (a hand on the head, the body or a knee has its elbow where there is room for it)
    if ([a[`${h}s`], a[`${h}s2`]].every((from) => from === 0 || from === IN.chest || from === IN.room)) a[`${h}sw`] += elbow
    if (a[`${h}w`] < 0.01) continue
    for (const n of ['', '2'] as const) {
      const from = a[`${h}s${n}`]
      const home = act.base[`${h}s`] === from ? { x: act.base[`${h}x`], y: act.base[`${h}y`], z: act.base[`${h}z`] } : from === IN.chest ? CHEST : null
      if (!home || !(from === IN.chest || (from === IN.room && air))) continue
      // (two hands that meet, or have one thing between them, stay as far apart)
      if (!both) a[`${h}x${n}`] = over(a[`${h}x${n}`], home.x, how.reach) + rx
      a[`${h}y${n}`] = over(a[`${h}y${n}`], home.y, how.reach) + how.high + ry
      a[`${h}z${n}`] = over(a[`${h}z${n}`], home.z, how.reach) + how.away * (from === IN.room ? 0.4 : 1)
    }
  }
  if (on.stands && !act.steps) {
    const s = Math.sin((t * TAU) / 2.7)
    a.hx += 0.5 * how.sway * s
    a.bz -= 1.6 * how.sway * s
    a.nz += how.sway * s
  }
  if (act.upper?.arms !== 'R' || !on.stands || on.walks) return false
  // the other arm: out in the air as they go, or a closed hand by the side
  a.Lw = a.Ldw = 0
  a.Lfw = RESTING.Lfw + 0.15 * how.out - 0.1 * Math.max(0, how.curl)
  a.Lout = RESTING.Lout + 0.75 * how.out + 0.25 * Math.max(0, how.elbow) + 0.12 * how.out * Math.sin((t * TAU) / 2.7 + 1)
  a.Lel = RESTING.Lel + 0.45 * how.out + 0.5 * Math.max(0, how.curl)
  a.Lwt = RESTING.Lwt - 0.9 * how.out
  a.Lfi = clamp(RESTING.Lfi + how.curl - 0.3 * how.out, 0.03, 1.35)
  return true
}
/** How much room there is now for a temper's own bend over the act's (1: all): little when bent or crouching low, or in
 *  what was recorded from someone. */
export const room = (a: Pose, act: Act) => (act.clip || act.rest === 'squat' || act.rest === 'kneel' ? 0.2 : 1 - 0.9 * smooth(0.2, 0.6, a.bx + a.px))
/** A hand that hangs: a fist, or open (only where no act has it). */
export const curled = (p: Pose, how: Doing) => {
  for (const h of HANDS) if (p[`${h}w`] < 0.01) p[`${h}fi`] = clamp(p[`${h}fi`] + how.curl * 1.8, 0.05, 1.3)
}
