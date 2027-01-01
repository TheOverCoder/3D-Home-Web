import type { Figure } from './figure'
import { clamp, frac, mix, smooth, TAU } from './math'
import type { Pose } from './pose'
import { G } from '../../physics/formulas'
import { on } from '../../physics/switch'

// Walking and running, written by rules. Speed and the leg's length give the step's length and its beat (as they do for
// real people, a child's quick short steps come of themselves); each foot strikes on its heel, rolls flat, rises on its toe
// and swings; the hips ride over the feet, dip to the side that is in the air and turn with the leading leg; the chest
// turns against them, the arms follow the chest a little late, and the head stays quiet. How someone does all that is
// their manner.

/** How someone moves, whatever they do. Amounts about 1 are usual; angles in radians. */
export type Manner = {
  /** the beat of everything */ pace: number
  /** how large movements are */ size: number
  /** the step's length against the usual at this speed, and how far apart the feet are */ stride: number
  width: number
  toes: number
  /** up and down, side to side, the hips' dip and their turn, the shoulders' turn */ bounce: number
  sway: number
  dip: number
  twist: number
  shoulders: number
  /** the arms' swing, how late they come, how far out they hang, how bent */ swing: number
  late: number
  armOut: number
  bent: number
  /** the back forward (+), the head down (+), its tilt; the knees bent */ lean: number
  bow: number
  tilt: number
  crouch: number
  /** the feet: how high they are lifted, how hard they come down on the heel, how much they drag */ lift: number
  heel: number
  /** one leg spared: −1 the left, 1 the right, 0 none */ limp: number
  /** how much the head goes with the body (0: it stays where it looks) */ nod: number
  /** how much they fidget and look about */ restless: number
  breath: number
  // what only some have (0: not at all)
  /** the heel thrown up behind, the knee up in front */ kick: number
  knees: number
  /** down on the ball of the foot and not on the heel; on the toes all the way */ fore: number
  tip: number
  /** the shoulders dip from side to side */ roll: number
  /** the arms go across before the body; one of them hardly goes; they are thrown about, never twice the same */ across: number
  onearm: number
  loose: number
  /** the arms straight out to the sides; straight back */ wing: number
  trail: number
  /** one foot always first, as a horse goes */ gallop: number
}
export const PLAIN: Manner = {
  pace: 1,
  size: 1,
  stride: 1,
  width: 1,
  toes: 0.12,
  bounce: 1,
  sway: 1,
  dip: 1,
  twist: 1,
  shoulders: 1,
  swing: 1,
  late: 1,
  armOut: 0,
  bent: 0,
  lean: 0,
  bow: 0,
  tilt: 0,
  crouch: 0,
  lift: 1,
  heel: 1,
  limp: 0,
  nod: 0.2,
  restless: 0.5,
  breath: 1,
  kick: 0,
  knees: 0,
  fore: 0,
  tip: 0,
  roll: 0,
  across: 0,
  onearm: 0,
  loose: 0,
  wing: 0,
  trail: 0,
  gallop: 0,
}
/** Where in the left foot's time the right one comes down: half a cycle later, or sooner when one always leads. */
export const second = (m: Manner, run: number) => 0.5 + 0.15 * m.gallop * run
/** What a foot is asked: where on the floor (in the person's room), how turned, lifted, rolled; whether it bears. */
export type Step = { x: number; z: number; yaw: number; y: number; p: number; kn: number; down: boolean; /** how far through the air it is (0 to 1) */ air: number }
export const step0 = (): Step => ({ x: 0, z: 0, yaw: 0, y: 0, p: 0, kn: 0, down: true, air: 0 })

export type Pace = {
  /** against a speed at which legs of this length break into a run */ v: number
  run: number
  /** seconds from a left heel to the next left heel */ cycle: number
  /** the part of it a foot is on the ground */ duty: number
}
/** The beat for a speed (metres a second, as the world sees it). */
export function paceOf(f: Figure, m: Manner, speed: number, out: Pace) {
  // (without the law of the leg's length all step as a grown one does)
  const L = on('pace') ? f.leg * f.tall : 0.8
  const g = G
  const v = Math.abs(speed) / Math.sqrt(g * L)
  const run = smooth(0.66, 0.84, v)
  // (a skirt that holds the knees: shorter, quicker steps; it matters more the longer the step)
  const held = 1 - 0.42 * f.skirt * smooth(0.12, 0.5, v)
  // (small children take shorter steps than their legs would let them)
  const small = mix(0.85, 1, smooth(0.42, 0.76, L))
  let step = 1.279 * small * Math.sqrt(v) * m.stride * held * (1 + 0.1 * run) * L
  const slowest = 0.4 * Math.sqrt(g / L) * mix(1, m.pace, 0.5)
  if (Math.abs(speed) / Math.max(step, 1e-4) < slowest) step = Math.abs(speed) / slowest
  out.v = v
  out.run = run
  out.duty = mix(mix(0.68, 0.615, smooth(0.05, 0.4, v)), mix(0.44, 0.34, smooth(0.8, 1.7, v)), run)
  // (a leg goes only so far out: past that the steps come quicker, not longer)
  const far = (out.duty * step) / L
  if (far > 0.5) step *= (0.5 + 0.14 * (1 - Math.exp((0.5 - far) / 0.14))) / far
  out.cycle = (2 * step) / Math.max(1e-4, Math.abs(speed))
  if (!(Math.abs(speed) > 1e-3)) out.cycle = 2 / slowest
}
/** A smooth way through (times, values), level at each end of a stretch: for the foot's roll. */
const roll = (t: number, at: readonly number[], v: readonly number[]) => {
  let i = 0
  while (i < at.length - 2 && at[i + 1] <= t) i++
  return mix(v[i], v[i + 1], smooth(at[i], at[i + 1], t))
}
const RT = [0, 0, 0, 0, 0, 0, 1]
const RV = [0, 0, 0, 0, 0, 0, 0]

/** How far the middle of a foot's way under the body is behind it, for half a way of `far`. */
const behind = (g: Pace, far: number) => clamp(far * mix(0.3, 0.42, g.run), -0.05, 0.16)
/** One foot at its own time `t` (0: it comes down) of the cycle. */
function foot(f: Figure, m: Manner, g: Pace, t: number, vx: number, vz: number, turn: number, s: 1 | -1, spare: number, o: Step) {
  const D = g.duty
  const T = g.cycle
  const go = smooth(0, 0.16, g.v)
  // (metres of the body: it goes under the foot at the ground's own speed, so the foot stays)
  const far = (D * T) / 2 / f.tall
  const swing = (1 - D) * T
  let k: number
  const down = t < D
  if (down) k = 1 - (2 * t) / D
  else {
    // off the ground it goes on back a little, comes through, and is already going back when it lands
    const q = (t - D) / (1 - D)
    const m0 = (-0.75 * swing) / ((D * T) / 2)
    const q2 = q * q
    const q3 = q2 * q
    k = (2 * q3 - 3 * q2 + 1) * -1 + (q3 - 2 * q2 + q) * m0 + (3 * q2 - 2 * q3) + (q3 - q2) * m0
  }
  o.air = down ? 0 : (t - D) / (1 - D)
  o.down = down
  // (it comes down less far in front than it leaves behind: there the heel is up and the toes still reach)
  o.z = vz * far * k - behind(g, vz * far)
  // the faster, the nearer to one line
  const wide = f.hipX * mix(mix(1.02, 0.72, smooth(0.1, 0.5, g.v)), 0.42, g.run) * m.width + 0.02 * Math.max(0, m.width - 1)
  o.x = s * wide + vx * far * k
  o.yaw = s * m.toes * mix(1, 0.4, g.run) + turn * far * f.tall * k
  // the roll
  const fwd = vz < 0 ? 0.25 : 1
  const strike = mix(0.36, 0.05, g.run) * m.heel * go * fwd * (1 - spare * 0.5)
  const off = mix(0.78, 0.85, g.run) * mix(0.55, 1, smooth(0.1, 0.45, g.v)) * go * (1 - 0.55 * spare) * mix(1, m.lift, 0.35)
  RT[1] = D * 0.17
  RT[2] = D * mix(0.44, 0.4, g.run)
  RT[3] = D
  RT[4] = D + (1 - D) * mix(0.42, 0.34, g.run)
  RT[5] = D + (1 - D) * 0.72
  const fore = Math.max(m.fore * smooth(0, 0.3, g.v), m.tip)
  const flat = 0.42 * m.tip
  const land = mix(-strike, 0.24, Math.min(1, fore)) + 0.18 * m.tip
  RV[0] = land
  RV[1] = Math.max(flat, 0.05 * fore)
  RV[2] = flat
  RV[3] = Math.max(off, flat)
  RV[4] = off * mix(0.5, 1.25, g.run)
  RV[5] = land < 0 ? land * 0.75 : land
  RV[6] = land
  o.p = roll(t, RT, RV)
  const a = o.air
  const bell = a > 0 ? Math.max(0, Math.sin(Math.PI * Math.pow(a, 0.85))) ** 1.4 : 0
  o.y = bell * (mix(0.028, 0.13, g.run * smooth(0.7, 1.4, g.v)) * m.lift * (1 - 0.5 * spare) + 0.012) * mix(0.6, 1, go) * f.k
  if (a > 0 && (m.kick > 0 || m.knees > 0)) {
    // the heel up as soon as it leaves, or the knee up as it comes through
    const early = Math.sin(Math.PI * Math.pow(a, 0.68)) ** 2 * m.kick * go
    const late = Math.sin(Math.PI * Math.pow(a, 1.35)) ** 2 * m.knees * go
    o.y += (0.2 * early + mix(0.13, 0.17, g.run) * late) * f.k
    o.p += 0.45 * early + 0.2 * late
  }
  o.kn = 0.02
}

/** The whole walk at a time of its cycle, over a standing pose `p`; the feet into `l` and `r`. `go` 0 to 1: how much of it. */
export function walk(f: Figure, m: Manner, g: Pace, phase: number, speed: number, side: number, turn: number, p: Pose, l: Step, r: Step) {
  const vz = speed
  const vx = side
  // a limp: the spared leg is on the ground shorter, and the body goes over to it in haste
  const spareL = Math.max(0, -m.limp)
  const spareR = Math.max(0, m.limp)
  const bent = (t: number) => t + ((spareL - spareR) * 0.055 * Math.sin(TAU * t)) / 1
  const tl = frac(bent(phase))
  const tr = frac(bent(phase) + second(m, g.run))
  foot(f, m, g, tl, vx, vz, turn, 1, spareL, l)
  foot(f, m, g, tr, vx, vz, turn, -1, spareR, r)

  const c = TAU * tl
  const go = smooth(0, 0.2, g.v)
  const run = g.run
  const fast = smooth(0.1, 0.6, g.v)
  const dir = vz < 0 ? -1 : 1
  const half = ((D_(g) * g.cycle) / 2 / f.tall) * Math.hypot(vz, vx)
  // up and down: over the standing leg highest when walking, lowest when running
  const front = half - Math.abs(behind(g, half))
  const arch = 0.5 * (f.leg - Math.sqrt(Math.max(0.1, f.leg * f.leg - (front * 0.92) ** 2)))
  const up = mix(-Math.cos(2 * (c - TAU * 0.045)) * Math.min(arch, 0.035) * mix(0.6, 1.4, m.bounce / 2), -Math.cos(2 * (c - (TAU * g.duty) / 2)) * 0.036 * m.bounce, run)
  const low = mix(arch * 0.55 + 0.004, 0.045, run) + m.crouch
  // (with one foot always first there is one long flight in a round, after the second foot)
  const leads = m.gallop * run
  const flight = leads * 0.05 * Math.cos(c - TAU * 0.88)
  p.hy += ((up * (1 - 0.6 * leads) + flight) * go - low * mix(0.4, 1, go) + 0.05 * m.tip * f.k) / f.k
  p.hy -= (spareL * Math.max(0, Math.sin(c)) + spareR * Math.max(0, -Math.sin(c))) * 0.022
  p.hx += Math.sin(c + 0.15) * mix(0.021, 0.008, run) * m.sway * go * mix(1.35, 1, fast) + (spareL - spareR) * 0.012 * -1 * Math.cos(c)
  p.hz += mix(0.004, 0.02, run) * go
  // the hips: turned by the leading leg, down on the side that is in the air
  const yaw = -Math.cos(c - 0.12) * mix(0.085, 0.13, fast) * m.twist * go * dir * (1 - 0.35 * f.skirt)
  const dip = Math.sin(c + 0.35) * mix(0.05, 0.045, run) * m.dip * go
  p.py += yaw
  p.pz += dip + (spareL - spareR) * 0.05 * Math.sin(c)
  p.px += mix(0.02, 0.1, run) * go
  // the back undoes it and turns the other way
  const chest = Math.cos(c - 0.32) * mix(0.06, 0.14, fast) * m.shoulders * go * dir
  p.by += chest - yaw
  p.bz += -dip * 1.12 - 0.075 * m.roll * Math.sin(c + 0.3) * go - Math.sin(c + 0.15) * 0.012 * (m.sway - 1) * go + (spareL - spareR) * 0.05 * Math.sin(c + 0.2)
  p.bx += mix(0.025 * fast, 0.11, run) + 0.014 * Math.cos(2 * c - 0.5) * go * m.bounce
  // the head keeps its eyes where they were
  const still = 1 - m.nod
  p.ny += -chest * still
  p.nz += (dip * 0.12 - (spareL - spareR) * 0.06 * Math.sin(c)) * still
  p.nx += -(mix(0.03 * fast, 0.17, run) + 0.012 * Math.cos(2 * c - 0.9) * go * m.bounce) * still * 0.9 + m.nod * 0.05 * Math.cos(2 * c - 1.2) * go
  // (whoever flies like a plane banks)
  p.bz += 0.1 * m.wing * run * Math.sin(phase * 0.9)
  // the arms: thrown by the chest, a little late, the elbows later still, the hands last
  const wide = mix(0.09 + 0.31 * smooth(0.08, 0.62, g.v), 0.6, run) * m.swing * go * dir
  const late = 0.28 * m.late
  for (const s of [1, -1] as const) {
    const own = 1 - (s > 0 ? Math.max(0, m.onearm) : Math.max(0, -m.onearm))
    const w = -s * Math.cos(c - late) * own
    const we = -s * Math.cos(c - late - 0.45)
    const ww = -s * Math.cos(c - late - 0.95)
    // (thrown about: beats of their own that never come together with the feet)
    const wild = m.loose * go
    const [w1, w2] = [Math.sin(phase * TAU * 0.73 + s * 1.9), Math.sin(phase * TAU * 1.31 + s * 0.8)]
    const held = Math.min(1, m.wing + m.trail) * mix(0.75, 1, run)
    let fw = w * wide * (w > 0 ? 1.08 : 0.86) + mix(0.03, 0.02, run) + wild * 0.3 * w1
    let el = mix(0.2 + 0.1 * fast + wide * (0.22 + 0.5 * we), 1.52 + 0.28 * we, run) + m.bent + wild * 0.45 * w2
    let out = 0.09 + m.armOut + mix(0.03 * Math.max(0, -w) * fast, 0.13, run) + wild * (0.12 + 0.2 * Math.abs(w2))
    let tw = mix(0, 0.3 + 0.22 * w, run) + m.across * go * (0.35 + 0.35 * Math.max(0, w))
    if (held > 0) {
      const wings = m.wing / Math.max(1e-6, m.wing + m.trail)
      fw = mix(fw, mix(-0.95 + 0.06 * w, 0.05 + 0.05 * w, wings), held)
      out = mix(out, mix(0.22, 1.42 - s * 0.16 * Math.sin(phase * 0.9), wings), held)
      el = mix(el, 0.12, held)
      tw = mix(tw, 0, held)
    }
    el = Math.max(0.05, el)
    const flop = ww * wide * 0.22
    if (s > 0) {
      p.Lfw += fw
      p.Lel += el - 0.22
      p.Lout += out - 0.1
      p.Ltw -= tw
      p.Lws += flop
      p.Lwf += 0.05 * go
      p.Lfi += 0.12 + 0.3 * run
    } else {
      p.Rfw += fw
      p.Rel += el - 0.2
      p.Rout += out - 0.1
      p.Rtw -= tw
      p.Rws += flop
      p.Rwf += 0.05 * go
      p.Rfi += 0.12 + 0.3 * run
    }
  }
}
const D_ = (g: Pace) => clamp(g.duty, 0.2, 0.8)
