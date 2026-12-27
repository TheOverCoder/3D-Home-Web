import type { Rest } from './act'
import { ACTS } from './acts'
import type { Figure } from './figure'
import type { Manner } from './gait'
import { clamp, drift } from './math'
import { copyPose, HAND, IN, mirror, posed, RESTING, type Pose } from './pose'
import type { Hold } from './ways'

// How a body rests: standing (never quite still: the weight goes from leg to leg), sitting, on the floor, kneeling, lying,
// astride. Written over a blank pose; whatever is done then goes over it.

const hand = (p: Pose, s: 'L' | 'R', from: keyof typeof IN, x: number, y: number, z: number, tip = 1) => {
  p[`${s}w`] = 1
  p[`${s}s`] = IN[from]
  p[`${s}x`] = x
  p[`${s}y`] = y
  p[`${s}z`] = z
  p[`${s}tip`] = tip
}
/** Where one sits on the ground: so far behind where the feet stood, that they can stay there on the way down. */
export const GROUND = 0.6
/** Palms down on the thighs, near the knees: how one sits when the hands have nothing to do. */
const onLap = (p: Pose, y: number, own: number) => {
  hand(p, 'L', 'thigh', -0.01, y, 0.008)
  hand(p, 'R', 'thigh', -0.01, y - 0.08 * own, 0.008)
  p.Lfi = p.Rfi = 0.22
  p.Lwt = p.Rwt = 1.25
  p.Lwf = p.Rwf = 0.1
}
type Laid = { p: Pose; L: boolean; R: boolean }
const laid = new Map<string, Laid>()
/** A way to stand or to sit as a pose: as it is written, and the other way round. */
function layOf(h: Hold, flip: boolean): Laid {
  const id = `${h.he}${flip}`
  const was = laid.get(id)
  if (was) return was
  const a = h.as ? ACTS.get(h.as)! : null
  // (of an act over a stand only its arms; a seat's act is the whole of it)
  const p = { ...RESTING }
  if (a && !a.upper) copyPose(p, a.base)
  const mine = posed(h.key ?? {})
  for (const c of Object.keys(p) as (keyof Pose)[]) {
    if (a?.upper && /^[LR]/.test(c)) p[c] = a.base[c]
    else if (h.key && mine[c] !== RESTING[c]) p[c] = mine[c]
  }
  const arms = a ? (a.upper?.arms ?? 'both') : 'none'
  const o = { p, L: arms === 'both' || arms === 'L' || !!h.key?.L, R: arms === 'both' || arms === 'R' || !!h.key?.R }
  if (flip) {
    mirror(p)
    ;[o.L, o.R] = [o.R, o.L]
  }
  laid.set(id, o)
  return o
}
const BODY = ['hx', 'hy', 'hz', 'px', 'py', 'pz', 'bx', 'by', 'bz', 'nx', 'ny', 'nz', 'FLz', 'FLy', 'FLp', 'FRz', 'FRy', 'FRp'] as const
/** Someone's own way to stand or sit over the plain one. `bears`: which leg does; `side`: which way round, where that does
 *  not say it; `busy`: the arms that an act has. Gives back which leg bears now. */
export function over(p: Pose, h: Hold, bears: number, side: boolean, busy: string, skirt: number): number {
  const { p: a, L, R } = layOf(h, h.on ? bears < 0 : side)
  for (const c of BODY) p[c] += a[c]
  // (in a skirt the knees stay together)
  const wide = 1 - Math.min(1, 1.6 * skirt)
  for (const c of ['FLx', 'FRx', 'FLkn', 'FRkn'] as const) p[c] += a[c] > 0 ? a[c] * wide : a[c]
  for (const c of ['FLt', 'FRt'] as const) p[c] += (a[c] - RESTING[c]) * wide
  // (arms that hold each other let go together)
  if (h.pair && busy !== 'none') return bears
  for (const s of ['L', 'R'] as const) if (s === 'L' ? L : R) for (const c of HAND) p[`${s}${c}`] = a[`${s}${c}`]
  return bears
}
/** The pose of a rest into `p`; gives back which leg bears more (+ the left). */
export function resting(r: Rest | 'gather', p: Pose, f: Figure, m: Manner, seat: number, t: number, k: number, ground = GROUND, way?: Hold, floor = 'plain'): number {
  const own = drift(0.5, k + 40) * 0.5 + 0.5
  const own2 = drift(0.5, k + 41) * 0.5 + 0.5
  const [thigh, shin] = f.legs[0]
  // (a hip joint's height, over the middle body's own)
  const hips = (y: number) => (p.hy = (y - f.hip) / f.k)
  const slow = m.restless
  if (r === 'stand') {
    // from one leg to the other every few seconds: the hip goes over the leg that bears and up, the shoulders level it
    const w = way?.on ? (own < 0.5 ? 1 : -1) * (0.93 + 0.07 * drift(t * 0.3, k)) : Math.tanh(3 * drift(t * (0.1 + 0.07 * slow), k)) * (0.55 + 0.45 * slow) * (way?.shift ?? 1)
    const on = Math.abs(w)
    p.hx = 0.026 * w + 0.004 * drift(t * 0.6, k + 1)
    p.hz = 0.004 + 0.006 * drift(t * 0.45, k + 2)
    p.hy = -0.006 - 0.007 * on
    p.pz = 0.05 * w * m.dip
    p.py = 0.05 * w
    p.bz = -0.062 * w * m.dip
    p.by = -0.05 * w + 0.03 * drift(t * 0.3, k + 3)
    p.bx = 0.012 * drift(t * 0.37, k + 4)
    p.nz = 0.02 * w
    // the leg at ease: its foot a little ahead and out
    const [l, q] = own < 0.5 ? [0.03 + 0.03 * own2, 0] : [0, 0.03 + 0.03 * own2]
    p.FLz = l
    p.FRz = q
    p.FLt += 0.1 * own2
    p.FRt += 0.1 * (1 - own2)
    p.FLkn = 0.1 * Math.max(0, -w)
    p.FRkn = 0.1 * Math.max(0, w)
    p.Lfw = 0.03 + 0.02 * drift(t * 0.4, k + 6) + 0.03 * w
    p.Rfw = 0.03 + 0.02 * drift(t * 0.43, k + 7) - 0.03 * w
    p.Lel += 0.05 * own
    p.Rel += 0.05 * own2
    return w
  }
  if (r === 'chair') {
    const level = shin + f.ankle
    hips(seat ? seat / f.tall + 0.08 * f.k : level)
    p.hz = (-thigh * 0.95) / f.k
    p.px = -0.14
    p.bx = 0.1 + 0.012 * drift(t * 0.3, k + 4)
    p.bz = 0.02 * drift(t * 0.21, k + 3)
    p.FLz = 0.03 * own
    p.FRz = 0.05 * own2
    p.FLkn = 0.05 + 0.1 * own * (1 - f.skirt)
    p.FRkn = 0.05 + 0.1 * own2 * (1 - f.skirt)
    // (feet that do not reach the floor swing a little, as children's do)
    const high = clamp((f.hip + p.hy * f.k - level - 0.02) * 12)
    p.FLz += high * 0.055 * Math.sin(t * 2.6)
    p.FRz -= high * 0.055 * Math.sin(t * 2.6 + 0.5)
    onLap(p, 0.62, own)
    return 0
  }
  const back = (-ground * f.leg) / f.k
  if (r === 'gather') {
    // on the ground with the knees up and a hand down behind: the way to sitting there, to lying, and up again
    hips(0.098 * f.k)
    p.hz = back
    p.px = -0.3
    p.bx = 0.42
    p.nx = -0.05
    p.by = own < 0.5 ? 0.16 : -0.16
    p.FLx = p.FRx = 0.01
    p.FLz = p.FRz = 0.02 + back + (GROUND * f.leg) / f.k
    p.FLkn = p.FRkn = 0.06
    for (const s of ['L', 'R'] as const) {
      if ((s === 'L') === own < 0.5) {
        hand(p, s, 'room', 0.24, 0.035, back - 0.2, 0.9)
        p[`${s}wt`] = 1.3
        p[`${s}wf`] = -0.7
        p[`${s}fi`] = 0.12
      } else {
        hand(p, s, 'thigh', 0.0, 0.9, 0.01)
        p[`${s}wt`] = 1.2
        p[`${s}fi`] = 0.3
      }
    }
    return 0
  }
  if (r === 'floor' && floor === 'hug') {
    // the knees up and both arms round them
    const near = 0.47 * f.leg
    hips(0.098 * f.k)
    p.hz = back
    p.px = 0.02
    p.bx = 0.34 + 0.015 * drift(t * 0.3, k + 4)
    p.nx = 0.06
    p.bz = 0.02 * drift(t * 0.21, k + 3)
    p.FLz = near / f.k + back
    p.FRz = near / f.k + back + 0.015
    p.FLx = p.FRx = -0.025
    p.FLt = p.FRt = 0.1
    // (before the shins, under the knees)
    const [y, z] = [0.62 * shin, near * 0.93 + 0.07 * f.k]
    hand(p, 'L', 'room', 0.02, y / f.k, z / f.k + back)
    hand(p, 'R', 'room', 0.03, y / f.k + 0.045, z / f.k + back + 0.012)
    p.Lwt = p.Rwt = 0.6
    p.Lfi = p.Rfi = 0.5
    p.Lsw = p.Rsw = 0.35
    return 0
  }
  if (r === 'floor' && floor === 'out') {
    // leaning back on both hands, the legs out in front
    hips(0.098 * f.k)
    p.hz = back
    p.px = -0.34
    p.bx = 0.06 + 0.012 * drift(t * 0.3, k + 4)
    p.nx = 0.16
    p.FLz = p.FRz = (f.leg * 0.93) / f.k + back
    p.FRz -= 0.03
    p.FLp = p.FRp = -0.95
    p.FLt = p.FRt = 0.3 * (1 - f.skirt)
    for (const s of ['L', 'R'] as const) {
      hand(p, s, 'room', 0.23, 0.035, back - 0.27, 0.9)
      p[`${s}wt`] = 1.3
      p[`${s}wf`] = -0.8
      p[`${s}fi`] = 0.12
    }
    return 0
  }
  if (r === 'floor' && f.skirt > 0.33) {
    // in a skirt: the legs together, out in front and a little to a side
    hips(0.098 * f.k)
    p.hz = back
    p.px = -0.12
    p.bx = 0.2 + 0.015 * drift(t * 0.3, k + 4)
    p.bz = 0.025 * drift(t * 0.21, k + 3)
    p.by = -0.08
    p.FLz = p.FRz = (f.leg * 0.86) / f.k + back
    p.FRz -= 0.05
    p.FLx = 0.0
    p.FRx = -0.02
    p.FLp = p.FRp = -0.75
    p.FLt = 0.12
    p.FRt = 0.12
    p.FLkn = p.FRkn = 0
    onLap(p, 0.6, own)
    return 0
  }
  if (r === 'floor') {
    // legs crossed, the heels as near as knees fold
    const near = (Math.sqrt(thigh * thigh + shin * shin + 2 * thigh * shin * Math.cos(2.5)) + 0.01) / f.k
    hips(0.098 * f.k)
    p.hz = back
    p.px = -0.22
    p.bx = 0.3 + 0.015 * drift(t * 0.3, k + 4)
    p.bz = 0.025 * drift(t * 0.21, k + 3)
    p.FLx = -0.2
    p.FLz = back + near + 0.09
    p.FLt = 1.0
    p.FLp = 0.5
    p.FLkn = 0.75
    p.FRx = -0.16
    p.FRz = back + near - 0.02
    p.FRt = 1.0
    p.FRp = 0.5
    p.FRkn = 0.75
    p.FLy = 0.012
    onLap(p, 0.8, own)
    return 0
  }
  if (r === 'kneel') {
    // on one knee, the other foot in front
    hips(thigh * 0.985 + 0.052 * f.k)
    p.hz = -0.02
    p.px = 0.05
    p.FLz = 0.36
    p.FLx = 0.03
    p.FRz = (-shin * 0.9 - 0.1) / f.k
    p.FRp = 1.15
    p.FRt = 0
    p.FRkn = 0.05
    p.FLkn = 0.12
    hand(p, 'L', 'thigh', 0, 0.75, 0.01)
    p.Lwt = 1.25
    p.Lfi = 0.25
    return 1
  }
  if (r === 'squat') {
    hips(0.33 * f.k)
    p.hz = -0.17
    p.px = 0.25
    p.bx = 0.35
    p.nx = -0.3
    p.FLx = p.FRx = 0.05
    p.FLt = p.FRt = 0.35
    p.FLkn = p.FRkn = 0.22
    p.FLp = p.FRp = 0.32
    return 0
  }
  if (r === 'lie') {
    p.hy = (0.115 * f.k - f.off[1]) / f.k
    p.px = -Math.PI / 2
    p.hz = back
    p.bx = 0.04
    p.nx = 0.16
    p.FLz = p.FRz = (f.leg * 0.985 + 0.17 * f.k) / f.k + back
    p.FLp = p.FRp = -1.2
    p.FLt = p.FRt = 0.35
    p.FLx = p.FRx = 0.02
    p.Lout = p.Rout = 0.3
    p.Lel = p.Rel = 0.3
    p.Lwt = p.Rwt = 0.6
    return 0
  }
  // astride: a saddle, a tractor's seat
  hips(seat ? seat / f.tall + 0.08 * f.k : f.hip * 0.95)
  p.px = -0.05
  p.bx = 0.06
  p.FLkn = p.FRkn = 0.3
  return 0
}
