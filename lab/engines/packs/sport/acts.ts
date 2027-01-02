import { act, type Ctx } from '../../motion/act'
import { mix, smooth, TAU } from '../../motion/math'
import { IN, type Key, type Pose } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 5: sport (update-v1/behaviour/B-acts.md, section 4). The whole body, and feet that leave the ground: what a body has
// to do for that (how low a thigh lies, where a rope passes, where a ball meets a knee) is told out of its own bones, so a
// child does it as a giant does.

type F = Ctx['f']
const SIDES = ['L', 'R'] as const

/** 1 at a moment of the round, 0 from `half` of a round before it and after it on. */
const near = (u: number, at: number, half: number) => Math.max(0, 1 - Math.abs(u - at - Math.round(u - at)) / half)

/** A foot rolled so far (heel up): how high its ankle is over the edge it is on, and how far that is ahead of the place the
 *  foot stands on (as ../../motion/solve.ts puts it; own metres). */
const ankleOver = (f: F, p: number) => {
  const at = p > 0 ? f.toe : -f.heel
  return [f.ankle * Math.cos(p) + at * Math.sin(p), at + f.ankle * Math.sin(p) - at * Math.cos(p)] as const
}
/** In a pose over `rest: 'lie'`: a foot by where its ankle is ahead of the hips (own metres), and its roll. */
function lies(p: Pose, f: F, s: 'L' | 'R', ahead: number, roll: number) {
  p[`F${s}z`] += (ahead - ankleOver(f, roll)[1] - f.leg * 0.985) / f.k - 0.17
  p[`F${s}p`] += roll + 1.2
}

// ── the ball on foot and knee ──

/** when in the round it meets what, on which side (1: the left) */
const TOUCHES = [
  { u: 0.06, on: 'knee', side: -1 },
  { u: 0.31, on: 'foot', side: 1 },
  { u: 0.56, on: 'knee', side: -1 },
  { u: 0.81, on: 'knee', side: 1 },
] as const
/** how a leg is as the ball is on it: the thigh and the shin from straight down, + forward; the foot's roll */
const LEG_AT = { knee: [1.62, -0.12, 0.5], foot: [0.86, 0.42, -0.1] } as const
/** the hips are so much lower, and go over the leg that stands */
const [LOW, OVER] = [0.045, 0.05]
const legAt = (f: F, q: (typeof TOUCHES)[number]) => {
  const [a, b, roll] = LEG_AT[q.on]
  const [thigh, shin] = f.legs[0]
  const x = q.side * (f.hipX - OVER * f.k)
  const y = f.hip - LOW * f.k
  const knee = [x, y - thigh * Math.cos(a), thigh * Math.sin(a)] as const
  return { a, roll, knee, ankle: [x, knee[1] - shin * Math.cos(b), knee[2] + shin * Math.sin(b)] as const }
}
/** Where the ball's middle is as it meets a leg. */
function met(f: F, r: number, q: (typeof TOUCHES)[number]) {
  const { a, knee, ankle } = legAt(f, q)
  if (q.on === 'foot') return [ankle[0], ankle[1] - f.ankle + 0.105 * f.k + r, ankle[2] + 0.11 * f.k] as const
  // (on the thigh, just before the knee)
  const over = 0.077 * f.k * f.limb + r
  return [knee[0], knee[1] + 0.05 * f.k * Math.cos(a) + over * Math.sin(a), knee[2] - 0.05 * f.k * Math.sin(a) + over * Math.cos(a)] as const
}

// ── box: the fists before the chin, and one of them out ──

const GUARD: Key = { L: ['chest', -0.1, 0.17, 0.5], R: ['chest', -0.12, 0.17, 0.42], Lthumb: [-0.35, 1, -0.2], Rthumb: [0.35, 1, -0.2], by: -0.12, bz: 0, bx: 0.1, hz: 0, FRp: 0.3 }
// (straight ahead in the room, though the chest has turned)
const JAB: Key = { L: ['chest', 0.3, 0.12, 1.06], Lthumb: [-1, 0.1, 0], by: -0.42, bx: 0.14, hz: 0.03 }
const CROSS: Key = { R: ['chest', 0.5, 0.12, 1], Rthumb: [1, 0.1, 0], by: 0.55, bx: 0.18, hz: 0.06, FRp: 0.6 }

export const PACK: Pack = {
  acts: [
    act('squats', 'סקוואט', 'dance', 2.5, {
      tags: ['sport', 'looks'],
      vary: 0.04,
      // the feet wide and flat, and there they stay
      base: { FLx: 0.07, FRx: 0.07, FLt: 0.38, FRt: 0.38, FLkn: 0.16, FRkn: 0.16, Lfi: 0.15, Rfi: 0.15, Lout: 0.05, Rout: 0.05 },
      play: (p, c) => {
        // (down slowly, a moment there, up quicker)
        const d = smooth(0.06, 0.46, c.u) - smooth(0.56, 0.86, c.u)
        const [thigh] = c.f.legs[0]
        // down until the thighs lie level; the hips go back as to a chair, the back leans as one board
        p.hy -= (d * thigh * 0.9) / c.f.k
        p.hz -= (d * thigh * 0.62) / c.f.k
        p.px += 0.62 * d
        p.bx += 0.1 * d
        p.nx -= 0.5 * d
        for (const s of SIDES) {
          p[`${s}fw`] = mix(0.1, 1.55 + 0.72, d)
          p[`${s}el`] = mix(0.3, 0.06, d)
          p[`${s}wt`] = mix(0.25, 1.2, d)
        }
      },
    }),
    act('curls', 'משקולות', 'dance', 9, {
      tags: ['sport', 'looks'],
      vary: 0,
      upper: { arms: 'both', back: 1 },
      holds: [{ what: 'dumbbell', hand: 'R' }],
      base: { L: ['body', 0.95, 0.05, 0.03], Lpalm: [-0.5, -0.5, 0], Lfi: 0.8, Rfi: 1.25, Rout: 0.13 },
      play: (p, c) => {
        // three that go well; the fourth stops half way, shakes, and gets there with the whole back
        const go = (a: number, top: number, b: number) => smooth(a, top, c.u) * (1 - smooth(top + 0.02, b, c.u))
        const hard = 0.52 * smooth(0.6, 0.68, c.u) + 0.48 * smooth(0.78, 0.87, c.u) - smooth(0.9, 0.99, c.u)
        const up = go(0, 0.07, 0.18) + go(0.19, 0.27, 0.38) + go(0.39, 0.47, 0.58) + hard
        const strain = smooth(0.64, 0.7, c.u) * (1 - smooth(0.87, 0.92, c.u))
        const shake = strain * Math.sin(c.u * TAU * 63)
        // (the elbow stays at the side: only it bends; the palm comes up on the way)
        p.Rel = 0.12 + 2.05 * up + 0.05 * shake
        p.Rfw = 0.02 + 0.12 * up
        p.Rwt = mix(0.1, -1.35, smooth(0.1, 0.6, up))
        p.bx -= 0.16 * strain
        p.bz += 0.09 * strain
        p.nx += 0.12 * up - 0.12 * strain + 0.02 * shake
        p.nz -= 0.1 * strain
      },
    }),
    act('jog-spot', 'ריצה במקום', 'dance', 0.68, {
      tags: ['sport'],
      steps: true,
      vary: 0.03,
      base: { bx: 0.1, nx: -0.04, Lfi: 1.2, Rfi: 1.2, Lout: 0.16, Rout: 0.16, FLt: 0.05, FRt: 0.05, FLx: -0.02, FRx: -0.02, Lwt: 0.2, Rwt: 0.2 },
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        // each foot is off the ground for half of it, its heel up behind; the body is highest as they change
        for (const [q, k] of [
          ['L', s],
          ['R', -s],
        ] as const) {
          const up = Math.max(0, k)
          p[`F${q}y`] += 0.24 * up
          p[`F${q}z`] -= 0.13 * up
          p[`F${q}p`] += 0.22 + 0.75 * up
          p[`${q}fw`] = 0.12 - 0.62 * k
          p[`${q}el`] = 1.6 - 0.25 * k
        }
        p.hy += 0.015 - 0.05 * s * s
        p.by += 0.16 * s
        p.py -= 0.07 * s
        p.pz += 0.03 * s
      },
    }),
    act('box', 'אגרוף באוויר', 'dance', 2.6, {
      tags: ['sport'],
      steps: true,
      vary: 0.03,
      hits: [0.12, 0.3, 0.45],
      // one foot before the other, the back one on its toes: neither leaves its place
      base: { ...GUARD, FLz: 0.17, FRz: -0.13, FRx: 0.04, FLx: 0.02, FRt: 0.6, FLt: 0.2, hy: -0.07, Lfi: 1.6, Rfi: 1.6, nx: 0.08, Lsw: 0.05, Rsw: 0.05 },
      keys: [
        [0, GUARD],
        [0.12, { ...GUARD, ...JAB }],
        [0.2, GUARD],
        [0.3, { ...GUARD, ...JAB }],
        [0.37, GUARD],
        [0.45, { ...GUARD, ...CROSS }],
        [0.56, GUARD],
        // (and away from one that comes back)
        [0.7, { ...GUARD, bz: 0.2, bx: 0.26 }],
        [0.84, { ...GUARD, bz: -0.16, bx: 0.2 }],
      ],
      play: (p, c) => {
        p.hy -= 0.02 * Math.sin(c.u * TAU * 4) + 0.05 * (near(c.u, 0.7, 0.14) + near(c.u, 0.84, 0.12))
        p.ny -= p.by * 0.8
      },
    }),
    act('yoga-tree', 'יוגה: עץ', 'rest', 9, {
      tags: ['sport', 'rest'],
      steps: true,
      mood: 'happy',
      base: { Lfi: 0.05, Rfi: 0.05, Ltip: 1, Rtip: 1, FLt: 0.05, Lpalm: [-1, 0, 0], Rpalm: [1, 0, 0], FLx: -0.03 },
      keys: [
        [0, { R: ['chest', -0.3, 0.9, 0.16], L: ['other', 0.035, 0, 0], Lout: 2.5, Rout: 2.5, Lel: 0.2, Rel: 0.2 }],
        [0.56, { R: ['chest', -0.3, 0.9, 0.16], L: ['other', 0.035, 0, 0], Lout: 2.5, Rout: 2.5, Ldw: 1, Rdw: 1 }],
        // (nearly, and the arms go out for it)
        [0.66, { L: 0, R: 0, Lout: 1.75, Rout: 1.35, Lel: 0.15, Rel: 0.2, Ldw: 0, Rdw: 0 }],
        [0.76, { L: 0, R: 0, Lout: 1.3, Rout: 1.7, Ldw: 0, Rdw: 0 }],
        [0.85, { L: 0, R: 0, Lout: 2.4, Rout: 2.4, Ldw: 0, Rdw: 0 }],
        [0.95, { R: ['chest', -0.3, 0.9, 0.16], L: ['other', 0.035, 0, 0], Lout: 2.5, Rout: 2.5, Ldw: 1, Rdw: 1 }],
      ],
      play: (p, c) => {
        const { f, u } = c
        const [thigh, shin] = f.legs[0]
        const tips = near(u, 0.65, 0.09) - 0.7 * near(u, 0.75, 0.09) + 0.03 * Math.sin(u * TAU * 5)
        p.hx += 0.058 + 0.02 * tips
        p.pz += 0.03 + 0.1 * tips
        p.bz -= 0.03 + 0.2 * tips
        p.nz += 0.1 * tips
        // the other sole flat on the inside of the leg that stands, right by its knee, that knee out to the side
        const roll = 1.3
        const leg = f.hipX * 1.06 - 0.03 * f.k - 0.052 * f.k * f.limb
        p.FRx = -(leg + f.toe + f.hipX * 1.06) / f.k
        p.FRy = (shin + f.ankle - 0.09 * f.k - 0.1 * thigh) / f.k + 0.01 * tips
        p.FRz = 0.01
        p.FRp = roll
        p.FRt = 1.55
        p.FRkn = 0.35
      },
    }),
    act('plank', 'פלאנק', 'rest', 8, {
      tags: ['sport', 'looks'],
      rest: 'lie',
      steps: true,
      base: { Lfi: 1.5, Rfi: 1.5, Lthumb: [0, 1, 0.2], Rthumb: [0, 1, 0.2] },
      play: (p, c) => {
        const { f, u } = c
        const [upper, fore] = f.arms[0]
        // one line from the shoulders to the ankles: as high there as an upper arm, here as a foot on its toes
        const roll = 1.1
        const heel = ankleOver(f, roll)[0]
        const long = f.leg * 0.98
        const slope = Math.asin((upper + 0.035 * f.k - heel) / (f.shoulder - f.hip + long))
        // (towards the end the middle sinks, comes up again, and all of it shakes)
        const late = smooth(0.5, 0.9, u) * (1 - smooth(0.95, 1, u))
        const sag = 0.1 * near(u, 0.74, 0.12)
        const shake = late * Math.sin(u * TAU * 60)
        const hips = heel + Math.sin(slope) * (long + f.off[1] - f.hip)
        p.hy += (hips - 0.115 * f.k) / f.k - 0.45 * sag + 0.006 * shake
        p.px += Math.PI - slope - sag * 0.9
        p.bx -= 0.04 + sag * 0.6 - 0.02 * shake
        p.nx -= 0.5 - 0.4 * late
        for (const s of SIDES) {
          lies(p, f, s, f.hip - f.off[1] - Math.cos(slope) * long, roll)
          p[`F${s}t`] -= 0.3
          p[`${s}w`] = 1
          p[`${s}s`] = IN.chest
          // (the elbows under the shoulders, the fists on ahead)
          p[`${s}x`] = -0.06
          p[`${s}y`] = (fore + 0.05 * f.hand) / f.arm
          p[`${s}z`] = (upper + 0.09 * f.k) / f.arm
          p[`${s}sw`] = -0.22
        }
      },
    }),
    act('sit-ups', 'כפיפות בטן', 'rest', 2.4, {
      tags: ['sport', 'looks'],
      rest: 'lie',
      steps: true,
      vary: 0.04,
      base: { L: ['head', 0.092, 0.075, -0.045], R: ['head', 0.092, 0.075, -0.045], Lsw: 1.45, Rsw: 1.45, Lfi: 0.35, Rfi: 0.35, Lpalm: [-1, 0, 0], Rpalm: [1, 0, 0], Ldw: 0.5, Rdw: 0.5 },
      play: (p, c) => {
        const { f, u } = c
        const up = smooth(0.08, 0.44, u) * (1 - smooth(0.54, 0.94, u))
        // the head first, then the back a piece after a piece
        p.nx += 0.25 * smooth(0.02, 0.2, u) * (1 - smooth(0.8, 1, u))
        p.bx += 0.62 * smooth(0, 0.6, up)
        p.px += 0.92 * up
        for (const s of SIDES) {
          // (the knees up, the soles flat, and there they stay)
          lies(p, f, s, f.leg * 0.56, 0)
          p[`F${s}x`] += 0.03
          p[`F${s}t`] -= 0.25
        }
      },
    }),
    act('skip', 'קופצים בחבל', 'dance', 0.62, {
      tags: ['sport', 'play'],
      mood: 'happy',
      steps: true,
      vary: 0,
      holds: [{ what: 'skipping-rope', hand: 'both' }],
      hits: [0],
      base: { Lthumb: [1, 0, 0.25], Rthumb: [-1, 0, 0.25], Lfi: 1.25, Rfi: 1.25, FLx: -0.02, FRx: -0.02 },
      play: (p, c) => {
        const { f, u } = c
        // the rope goes round its handles once a round: under the feet at 0, on behind, over the head at a half
        p.Ttl = u * TAU
        // (the rope is lowest in its middle: whoever is broad, with the feet further out, jumps higher)
        const up = (0.12 + 0.6 * Math.max(0, f.hipX - 0.1)) * (1 - (1 - near(u, 0, 0.24)) ** 2)
        const soft = smooth(0.24, 0.42, u) * (1 - smooth(0.55, 0.76, u))
        p.hy += up - 0.045 * soft - 0.012
        p.bx += 0.05 + 0.05 * soft
        p.nx -= 0.03
        for (const s of SIDES) {
          p[`F${s}y`] += up
          p[`F${s}p`] += 0.42 * (1 - soft) + 0.1
          // (the hands as high as the rope is deep, a little aside: only the wrists go round)
          p[`${s}w`] = 1
          p[`${s}s`] = IN.room
          p[`${s}x`] = (c.grip * 0.36) / f.tall / f.k
          p[`${s}y`] = (c.grip / f.tall - 0.005 + 0.012 * Math.cos(u * TAU)) / f.k
          p[`${s}z`] = 0.12 + 0.015 * Math.sin(u * TAU)
        }
      },
    }),
    act('keep-up', 'הקפצות כדור', 'dance', 2.9, {
      tags: ['sport', 'play'],
      mood: 'happy',
      steps: true,
      vary: 0,
      holds: [{ what: 'ball', hand: 'R' }],
      hits: TOUCHES.map((q) => q.u),
      base: { Lfi: 0.2, Rfi: 0.2, FLt: 0, FRt: 0, Lwt: 0.8, Rwt: 0.8, nx: 0.3, bx: 0.06 },
      flies: (u, f, r) => {
        const k = TOUCHES.findLastIndex((q) => q.u <= u)
        const [a, b] = [TOUCHES.at(k)!, TOUCHES[(k + 1) % TOUCHES.length]]
        const t = (u - a.u + (k < 0 ? 1 : 0)) / 0.25
        const [from, to] = [met(f, r, a), met(f, r, b)]
        return [mix(from[0], to[0], t), mix(from[1], to[1], t) + 1.9 * f.k * t * (1 - t), mix(from[2], to[2], t) + 0.3 * f.k * t * (1 - t)]
      },
      play: (p, c) => {
        const { f, u } = c
        p.hy -= LOW
        for (const q of TOUCHES) {
          const n = near(u, q.u, 0.13)
          // (up to meet it, down again a little slower: never both at once)
          const up = n * n * (3 - 2 * n)
          if (!up) continue
          const s = q.side > 0 ? 'L' : 'R'
          const { ankle, roll } = legAt(f, q)
          const [high, ahead] = ankleOver(f, roll)
          p[`F${s}y`] = (up * (ankle[1] - high)) / f.k
          p[`F${s}z`] = (up * (ankle[2] - ahead)) / f.k
          p[`F${s}x`] = (up * (Math.abs(ankle[0]) - f.hipX * 1.06)) / f.k
          p[`F${s}p`] = roll * up
          p.hx -= q.side * OVER * up
          p.bz += q.side * 0.06 * up
          p.bx += 0.06 * up
          // the arms weigh against it: the other one goes ahead, both out
          p[`${s}fw`] -= 0.45 * up
          p[`${s === 'L' ? 'R' : 'L'}fw`] += 0.6 * up
          p[`${s}out`] += 0.3 * up
        }
        for (const s of SIDES) {
          p[`${s}out`] += 0.62
          p[`${s}el`] = 0.6
        }
      },
    }),
    act('breath', 'נשימה אחרי מאמץ', 'rest', 5.4, {
      tags: ['sport', 'all'],
      mood: 'tired',
      vary: 0.04,
      base: {
        L: ['thigh', 0.0, 0.86, 0.02],
        R: ['thigh', 0.0, 0.86, 0.02],
        Lwt: 1.2,
        Rwt: 1.2,
        Lfi: 0.3,
        Rfi: 0.3,
        FLx: 0.07,
        FRx: 0.07,
        hy: -0.13,
        hz: -0.13,
        px: 0.62,
        bx: 0.36,
        nx: -0.05,
        Lsw: 0.35,
        Rsw: 0.35,
      },
      play: (p, c) => {
        // four deep ones, the back up and down; then the head comes up: once more?
        const b = Math.sin(c.u * TAU * 4)
        p.bx -= 0.17 * b
        p.px += 0.04 * b
        p.hy += 0.012 * b
        const looks = smooth(0.68, 0.76, c.u) * (1 - smooth(0.9, 0.99, c.u))
        p.nx -= 0.55 * looks - 0.05 * b
      },
    }),
  ],
  carried: { 'skipping-rope': 'carry-two', dumbbell: 'carry-bucket' },
  used: { 'skipping-rope': 'skip', dumbbell: 'curls' },
  grips: { 'skipping-rope': { end: 0.1, thumb: 1, apart: 0.72 }, dumbbell: { end: 0.14, thumb: 1 } },
}
