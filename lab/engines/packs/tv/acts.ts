import { act, type Row } from '../../motion/act'
import { clamp, smooth, TAU } from '../../motion/math'
import { joined, watching } from '../../motion/pieces'
import { IN } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 2: at the television (update-v1/behaviour/B-acts.md, section 4). A seat, and eyes that stay on one place whatever the
// rest of the body feels about it.

/** In a seat before the screen, as far as a room allows. */
const TV: Row = { rest: 'chair', stays: true, needs: { fam: 'tv', at: 'stand', far: 2.2 } }
/** The remote in the fist, its front to the screen. */
const REMOTE: Row = { holds: [{ what: 'remote', hand: 'R' }], base: { Rfi: 1.25, Rthumb: [0, 0.25, 1] } }
/** On the seat's edge, the elbows on the knees. */
const EDGE: Row = { base: { px: 0.24, bx: 0.36, hz: 0.06, FLz: -0.05, FRz: -0.03, FLx: 0.07, FRx: 0.07, FLkn: 0.18, FRkn: 0.18 } }
export const PACK: Pack = {
  acts: [
    act('tv-watch', 'רואים טלוויזיה', 'sit', 9, {
      tags: ['tv', 'rest'],
      steps: true,
      ...joined(TV, REMOTE, watching(), {
        // sunk deep, the legs long and crossed at the ankles, a hand behind the head
        base: { px: -0.2, bx: 0.06, hz: 0.05, FLz: 0.27, FRz: 0.31, FLx: -0.02, FRx: -0.13, FRy: 0.07, FLp: -0.3, FRp: -0.35, FRkn: 0.1, FLkn: 0.05, Lsw: 1.35, Lfi: 0.4 },
        keys: [
          [0, { L: ['head', 0.05, 0.08, -0.115], R: ['thigh', 0, 0.62, 0.035] }],
          [0.45, { L: ['head', 0.05, 0.08, -0.115], R: ['thigh', 0, 0.62, 0.035], bz: 0 }],
          [0.62, { R: ['thigh', 0, 0.7, 0.05], bz: 0.05 }],
          [0.85, { bz: 0.02 }],
        ],
        play: (p, c) => {
          // (the foot on top keeps its own time)
          p.FRp += 0.22 * Math.max(0, Math.sin(c.u * TAU * 6)) * Math.max(0, Math.sin(c.u * TAU + 2))
        },
      }),
    }),
    act('tv-zap', 'מזפזפים', 'sit', 5, {
      tags: ['tv'],
      hits: [0.24, 0.38, 0.52],
      ...joined(TV, REMOTE, watching(), {
        // the cheek on a fist, the elbow on the knee, the other arm straight at the screen
        base: { px: 0.2, bx: 0.36, bz: 0.14, nz: 0.3, L: ['head', 0.088, 0.035, 0.08], Lfi: 1.3, Lsw: -0.3, Ltip: 1.4 },
        keys: [
          [0, { R: ['chest', 0, -0.52, 0.62], Rthumb: [0, 0.5, 1] }],
          [0.16, { R: ['chest', 0, -0.02, 0.88], Rthumb: [0, 0.25, 1] }],
          [0.24, { R: ['chest', 0, -0.05, 0.95], Rthumb: [0, 0, 1], Rfi: 1.5 }],
          [0.31, { R: ['chest', 0, 0, 0.89], Rthumb: [0, 0.35, 1], Rfi: 1.25 }],
          [0.38, { R: ['chest', 0, -0.05, 0.95], Rthumb: [0, 0, 1], Rfi: 1.5 }],
          [0.45, { R: ['chest', 0, 0, 0.89], Rthumb: [0, 0.35, 1], Rfi: 1.25 }],
          [0.52, { R: ['chest', 0, -0.05, 0.95], Rthumb: [0, 0, 1], Rfi: 1.5 }],
          [0.6, { R: ['chest', 0, -0.02, 0.88], Rthumb: [0, 0.3, 1], Rfi: 1.25 }],
          [0.8, { R: ['chest', 0, -0.52, 0.62], Rthumb: [0, 0.5, 1] }],
        ],
      }),
    }),
    act('tv-snack', 'נשנוש מול הטלוויזיה', 'sit', 5, {
      tags: ['tv', 'food'],
      ...joined(TV, watching(), {
        holds: [{ what: 'bowl', hand: 'L' }],
        // the bowl on the lap, and a hand that knows the way by itself
        base: { L: ['thigh', -0.1, 0.62, 0.07], Lpalm: [0, 1, 0], Lfi: 0.3, Rfi: 0.8, FLz: 0.06 },
        keys: [
          [0, { R: ['other', 0.04, 0.12, 0.01], Rpalm: [0, -1, 0], Rtip: 2 }],
          [0.1, { R: ['other', 0.02, 0.09, 0.0], Rpalm: [0, -1, 0], Rfi: 0.6 }],
          [0.18, { R: ['other', 0.04, 0.13, 0.01], Rpalm: [0, -1, 0], Rfi: 0.95 }],
          [0.38, { R: ['head', -0.03, 0.05, 0.13], Rpalm: [-0.3, 0.2, -1], Rtip: 1.6, Rfi: 0.9, Rsw: 0.25 }],
          [0.46, { R: ['head', -0.03, 0.05, 0.12], Rpalm: [-0.3, 0.2, -1], Rtip: 1.6, Rfi: 0.7, Rsw: 0.25 }],
          [0.56, { R: ['chest', -0.05, -0.45, 0.5], Rpalm: [-0.3, -0.6, -0.6], Rfi: 0.8, Rsw: 0.1 }],
          [0.8, { R: ['chest', -0.08, -0.5, 0.5], Rpalm: [-0.2, -0.9, -0.3], Rfi: 0.8 }],
        ],
        meets: [
          { u: 0.1, hand: 'R', what: 'thing' },
          { u: 0.42, hand: 'R', what: 'mouth' },
        ],
      }),
    }),
    act('tv-lean', 'משחק מותח', 'sit', 6, {
      tags: ['tv', 'sport'],
      mood: 'tense',
      ...joined(TV, EDGE, watching(), {
        // the nails at the teeth, the other hand tight on a knee, a heel that cannot keep still, and all of them rocks: closer… closer… aah
        base: { R: ['head', -0.02, 0.045, 0.135], Rpalm: [-0.3, 0.2, -1], Rtip: 1.6, Rfi: 0.9, Rsw: 0.3, L: ['thigh', 0, 0.8, 0.045], Lfi: 1, Lsw: 0.4 },
        keys: [
          [0, { bx: 0.14, px: 0.14, nx: -0.08 }],
          [0.2, { bx: 0.14, px: 0.36 }],
          [0.38, { bx: 0.14, px: 0.14 }],
          [0.58, { bx: 0.14, px: 0.4 }],
          [0.74, { bx: 0.1, px: 0.02, nx: -0.1 }],
          [0.86, { bx: 0.14, px: 0.04, nx: -0.05 }],
        ],
        meets: [{ u: 0.3, hand: 'R', what: 'mouth' }],
        play: (p, c) => {
          p.FLp += 0.24 * (0.5 + 0.5 * Math.sin(c.u * TAU * 18))
          p.Ry += 0.008 * Math.sin(c.u * TAU * 24 + 2)
        },
      }),
    }),
    act('tv-goal', 'גול!', 'sit', 9, {
      tags: ['tv', 'sport', 'feel'],
      mood: 'laugh',
      steps: true,
      hits: [0.55],
      ...joined(TV, EDGE, watching(0, 0.5), {
        // half of it is waiting for it, fists on the knees
        base: { Lfi: 1.4, Rfi: 1.4 },
        keys: [
          [0, { L: ['thigh', 0, 0.85, 0.03], R: ['thigh', 0, 0.85, 0.03] }],
          [0.3, { L: ['thigh', 0, 0.85, 0.03], R: ['thigh', 0, 0.85, 0.03], bx: 0.42 }],
          [0.47, { L: ['thigh', 0, 0.8, 0.05], R: ['thigh', 0, 0.8, 0.05], bx: 0.5 }],
          [0.55, { L: 0, R: 0, Lfw: 2.7, Rfw: 2.7, Lel: 0.25, Rel: 0.25, Lout: 0.45, Rout: 0.45, bx: -0.12, px: 0.14, nx: -0.15 }],
          [0.62, { Lfw: 2.4, Rfw: 2.4, Lel: 0.8, Rel: 0.8, Lout: 0.5, Rout: 0.5, bx: -0.05, px: 0.14 }],
          [0.69, { Lfw: 2.7, Rfw: 2.7, Lel: 0.2, Rel: 0.2, Lout: 0.45, Rout: 0.45, bx: -0.14, px: 0.14 }],
          [0.76, { L: 0, R: 0, Lfw: 2.4, Rfw: 2.4, Lel: 0.8, Rel: 0.8, Lout: 0.5, Rout: 0.5, bx: 0, px: 0.16 }],
          [0.9, { L: ['thigh', 0, 0.8, 0.03], R: ['thigh', 0, 0.8, 0.03], Lfw: 0.6, Rfw: 0.6, bx: 0.3, px: 0.24, nx: 0 }],
        ],
        play: (p, c) => {
          // up over the feet, two little bounces there, and down again
          const [thigh, shin] = c.f.legs[0]
          const up = smooth(0.48, 0.55, c.u) * (1 - smooth(0.77, 0.89, c.u))
          const bounce = up * Math.sin(clamp((c.u - 0.55) / 0.21) * TAU * 1.5) ** 2
          p.hz += (up * (thigh * 0.95 - 0.02)) / c.f.k - 0.06 * up
          p.hy += (up * (c.f.hip - shin - c.f.ankle) * 0.84) / c.f.k + 0.03 * bounce
          p.FLp += 0.35 * bounce
          p.FRp += 0.35 * bounce
        },
      }),
    }),
    act('tv-doze', 'נרדמים מול הטלוויזיה', 'sit', 11, {
      tags: ['tv', 'rest'],
      mood: 'dozy',
      ...joined(TV, REMOTE, {
        base: { px: -0.12, FLz: 0.14, FRz: 0.2, L: ['body', 0.12, 0.2, 0.03], Lfi: 0.4, Lwt: 0.5, Rout: 0.34, Rfw: -0.05, Rel: 0.2 },
        keys: [
          // it goes down in three steps, comes up at once, and nobody was asleep
          [0, { nx: 0.05, bx: 0, nz: 0, R: ['thigh', 0, 0.6, 0.035], Rthumb: [0, 0.25, 1] }],
          [0.16, { nx: 0.22, bx: 0.03, nz: 0.05 }],
          [0.22, { nx: 0.14, bx: 0.03, nz: 0.05 }],
          // (and the hand that has the remote slides off the lap and hangs)
          [0.3, { R: ['thigh', 0, 0.55, 0.035], Rthumb: [0, 0.25, 1] }],
          [0.4, { nx: 0.45, bx: 0.1, nz: 0.14, R: 0, Rdw: 0 }],
          [0.62, { nx: 0.62, bx: 0.18, nz: 0.24, bz: 0.08, R: 0, Rdw: 0 }],
          [0.67, { nx: -0.14, bx: -0.08, nz: 0, bz: 0, R: ['thigh', 0, 0.68, 0.09], Rthumb: [0, 0.25, 1] }],
          [0.76, { nx: -0.06, bx: -0.05, ny: 0.35 }],
          [0.85, { nx: 0, bx: -0.04, ny: 0, R: ['thigh', 0, 0.6, 0.035] }],
        ],
      }),
    }),
    act('tv-cry', 'סרט עצוב', 'sit', 7, {
      tags: ['tv', 'feel'],
      mood: 'sad',
      ...joined(TV, watching(0.52, 1), {
        holds: [{ what: 'tissue', hand: 'R' }],
        base: { bx: 0.1, L: ['body', -0.5, 0.3, 0.03], Lfi: 0.4, Lwt: 0.6, Rfi: 0.95, FLx: -0.03, FRx: -0.03 },
        keys: [
          [0, { R: ['chest', -0.1, -0.42, 0.45], nx: 0.08 }],
          [0.14, { R: ['head', -0.03, 0.135, 0.15], Rtip: 1.85, Rwt: 0.8, Rsw: 0.3, nx: 0.24, bx: 0.16 }],
          [0.24, { R: ['head', 0, 0.12, 0.145], Rtip: 1.85, Rwt: 0.8, Rsw: 0.3, nx: 0.26, bx: 0.18 }],
          [0.32, { R: ['head', -0.03, 0.135, 0.15], Rtip: 1.85, Rwt: 0.8, Rsw: 0.3, nx: 0.24, bx: 0.14 }],
          [0.46, { R: ['chest', -0.2, -0.3, 0.42], Rtip: 1, Rwt: 0.4, nx: 0, bx: 0.08 }],
          // (a breath that comes in two)
          [0.62, { bx: 0.02 }],
          [0.67, { bx: 0.08 }],
          [0.72, { bx: 0.0 }],
          [0.86, { R: ['chest', -0.2, -0.32, 0.42], bx: 0.13 }],
        ],
      }),
    }),
    act('tv-floor', 'טלוויזיה על השטיח', 'rest', 4, {
      tags: ['tv', 'play'],
      rest: 'lie',
      steps: true,
      stays: true,
      ...joined(watching(), {
        needs: { fam: 'tv', at: 'stand', far: 1.6 },
        // on the belly, up on the elbows, the chin in both hands
        base: { L: ['head', 0.045, -0.075, 0.06], R: ['head', 0.045, -0.075, 0.06], Lfi: 0.35, Rfi: 0.35, Lpalm: [-0.5, 0.8, -0.2], Rpalm: [0.5, 0.8, -0.2], Lsw: 0, Rsw: 0 },
        play: (p, c) => {
          const { f, u } = c
          const [thigh, shin] = f.legs[0]
          p.px += Math.PI + 0.15
          p.bx -= 0.85
          // the knees on the ground behind, the shins up and swinging by turns, the toes pointed
          for (const [s, k] of [
            ['L', 0],
            ['R', Math.PI],
          ] as const) {
            const a = 0.95 + 0.4 * Math.sin(u * TAU * 2 + k)
            const q = 1.5 + a
            const [up, on] = [f.ankle * Math.cos(q) + f.toe * Math.sin(q), f.toe + f.ankle * Math.sin(q) - f.toe * Math.cos(q)]
            p[`F${s}y`] += (0.07 + Math.sin(a) * shin - up) / f.k
            p[`F${s}z`] -= (f.leg * 0.985 + 0.17 * f.k + thigh * 0.98 + Math.cos(a) * shin + on) / f.k
            p[`F${s}p`] += 1.2 + q
          }
        },
      }),
    }),
    act('tv-fix', 'מתקנים בדפיקה', 'craft', 6, {
      tags: ['tv', 'fix'],
      steps: true,
      hits: [0.26],
      ...joined(watching(0.55, 0.95), {
        needs: { fam: 'tv', at: 'stand', far: 0.14 },
        base: { Rfi: 1.5, Rpalm: [0, -1, 0], Lfi: 0.4, Lwt: 0.6 },
        keys: [
          // the fist goes up, as high as it can and a little back, waits there, and comes down once
          [0, { R: ['room', -0.12, 0.24, 0.17], L: ['body', 0.95, 0.05, 0.03], bx: 0.16, px: 0.06, nx: 0.2 }],
          [0.12, { R: ['room', 0.02, 0.62, 0.02], by: -0.2, bx: -0.12, px: 0, nx: 0.16 }],
          [0.2, { R: ['room', 0.02, 0.66, 0], by: -0.24, bx: -0.16, px: 0, nx: 0.16 }],
          [0.26, { R: ['room', -0.12, 0.035, 0.17], by: 0.08, bx: 0.3, px: 0.1, nx: 0.1 }],
          [0.33, { R: ['room', -0.12, 0.035, 0.17], by: 0.05, bx: 0.24, px: 0.08, nx: 0.2 }],
          // (back a step, a hand on each hip: well?)
          [0.55, { R: ['body', 0.95, 0.05, 0.03], bx: 0, px: 0, nx: 0, nz: 0.12, Rpalm: [0.5, -0.5, 0], Rfi: 0.8 }],
          [0.72, { nz: -0.14, bz: 0.04 }],
          [0.86, { nz: 0, bz: 0, R: ['body', 0.95, 0.05, 0.03], L: ['body', 0.95, 0.05, 0.03], bx: 0, px: 0, nx: 0 }],
        ],
        play: (p, c) => {
          // the set's own top is about twice as high as what it stands on
          if (p.Rs === IN.room) p.Ry += c.rim * 2.06
          if (p.Rs2 === IN.room) p.Ry2 += c.rim * 2.06
          if (p.Rs === IN.room) p.Rz += c.front
          if (p.Rs2 === IN.room) p.Rz2 += c.front
          // (the blow goes through all of them)
          const k = smooth(0.25, 0.265, c.u) * (1 - smooth(0.265, 0.33, c.u))
          p.hy -= 0.05 * k
          p.nx += 0.16 * k
          const back = 0.34
          for (const [s, a, b] of [
            ['L', 0.4, 0.86],
            ['R', 0.48, 0.93],
          ] as const) {
            const [q, r] = [clamp((c.u - a) / 0.08), clamp((c.u - b) / 0.07)]
            p[`F${s}z`] -= back * (smooth(0, 1, q) - smooth(0, 1, r))
            p[`F${s}y`] += (q > 0 && q < 1) || (r > 0 && r < 1) ? 0.0045 + 0.05 * (Math.sin(Math.PI * q) + Math.sin(Math.PI * r)) : 0
          }
          p.hz -= back * (smooth(0.4, 0.55, c.u) - smooth(0.86, 0.99, c.u))
        },
      }),
    }),
    act('gamepad', 'משחקים עם שלט', 'sit', 5, {
      tags: ['phone', 'play'],
      ...joined(TV, EDGE, watching(), {
        holds: [{ what: 'gamepad', hand: 'both' }],
        base: { L: ['chest', 0, -0.42, 0.6], R: ['chest', 0, -0.42, 0.6], Lthumb: [-0.4, 0.7, 0.8], Rthumb: [0.4, 0.7, 0.8], Lfi: 1.05, Rfi: 1.05 },
        play: (p, c) => {
          // whoever steers, steers with all they have: the hands, the shoulders, the head
          const a = 0.9 * Math.sin(c.u * TAU) + 0.25 * Math.sin(c.u * TAU * 2 + 0.6)
          p.Ly += 0.06 * a
          p.Ry -= 0.06 * a
          p.bz -= 0.24 * a
          p.by -= 0.05 * a
          p.pz -= 0.05 * a
          p.Lfi += 0.2 * Math.max(0, Math.sin(c.u * TAU * 9))
          p.Rfi += 0.2 * Math.max(0, Math.sin(c.u * TAU * 13 + 1))
        },
      }),
    }),
  ],
  // (heavy lids, that go on watching)
  faces: { tense: { browIn: 0.9, open: 0.2, broad: 0.4 }, dozy: { blinkL: 0.5, blinkR: 0.5, browIn: 0.2, browOut: 0.3 } },
  carried: { remote: 'carry-small', gamepad: 'carry-two', bowl: 'carry-plate', tissue: 'carry-small' },
  used: { remote: 'tv-zap', gamepad: 'gamepad', bowl: 'tv-snack', tissue: 'tv-cry' },
  grips: { remote: { end: 0.12, thumb: 1 }, gamepad: { end: 0.1, thumb: 1, apart: 0.155 }, tissue: { end: 0.05, thumb: 1 } },
}
