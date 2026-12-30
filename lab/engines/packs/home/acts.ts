import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import type { Key } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 9: music, reading and handwork (update-v1/behaviour/B-acts.md, section 4).

const HEART: Key['R'] = ['body', -0.12, 0.76, 0.02]
const HIP: Key['L'] = ['body', 0.95, 0.05, 0.03]
const [UP, OUT]: [Key['Rpalm'], Key['Rpalm']] = [
  [0, 1, 0],
  [-0.2, 0.9, 0.3],
]
/** The microphone before the lips, from under them: `yaw` as far as the head is turned (+ to their left). */
const sung = (yaw: number, up = 0.4): Pick<Key, 'R' | 'Rinto'> => ({ R: ['lips', 0, 0, 0.002], Rinto: [-Math.sin(yaw), up, -Math.cos(yaw)] })

/** Two fingers of each hand at the corners of the mouth, the elbows out. */
const BLOWS: Key = { L: ['head', 0.045, 0.02, 0.165], R: ['head', 0.045, 0.02, 0.165], Lpalm: [-0.8, 0, -0.6], Rpalm: [0.8, 0, -0.6], Ltip: 1.8, Rtip: 1.8, Lsw: 1.1, Rsw: 1.1 }
const within = (u: number, a: number, b: number, soft: number) => smooth(a - soft, a, u) * (1 - smooth(b, b + soft, u))

export const PACK: Pack = {
  acts: [
    act('sing', 'שרים', 'home', 9, {
      tags: ['music'],
      upper: { arms: 'both', back: 0.9 },
      mood: 'song',
      talks: true,
      // the hand on the heart, the other one shows the song: low, to a side, and up with the one long note
      base: { R: HEART, Rfi: 0.15, Rwt: 0.4, Rsw: 0.55, Lfi: 0.12 },
      keys: [
        [0, { L: ['chest', 0.05, -0.62, 0.5], Lpalm: OUT, Lsw: 0.1, bx: 0.03, bz: 0, by: 0, nx: -0.04, nz: 0.1 }],
        [0.16, { L: ['chest', 0.3, -0.28, 0.78], Lpalm: OUT, bx: 0.05, bz: 0.08, by: 0.12, nx: -0.08, nz: 0.14 }],
        [0.32, { L: ['chest', 0.05, -0.5, 0.55], Lpalm: OUT, bx: 0.02, bz: -0.08, by: -0.1, nx: -0.02, nz: -0.16 }],
        // (the breath before it)
        [0.44, { L: ['chest', -0.1, -0.5, 0.42], Lpalm: [-0.6, 0.3, -0.4], bx: 0.16, bz: 0, by: 0, nx: 0.2, nz: 0 }],
        [0.58, { L: ['chest', 0.72, 0.12, 0.6], Lpalm: OUT, Lsw: 0.4, bx: -0.16, nx: -0.36, nz: 0.06 }],
        [0.82, { L: ['chest', 0.84, 0.26, 0.42], Lpalm: OUT, Lsw: 0.4, bx: -0.22, nx: -0.42, nz: 0.1 }],
        [0.92, { L: ['chest', 0.4, -0.25, 0.6], Lpalm: OUT, Lsw: 0.2, bx: 0.02, nx: 0.05, nz: 0.05 }],
      ],
      play: (p, c) => {
        // the long note trembles
        const on = smooth(0.58, 0.66, c.u) * (1 - smooth(0.8, 0.86, c.u))
        p.nx += 0.022 * on * Math.sin(c.t * 24)
        p.Lwf += 0.12 * on * Math.sin(c.t * 24)
      },
    }),
    act('sing-mic', 'שרים למיקרופון', 'home', 6, {
      tags: ['music', 'looks'],
      mood: 'song',
      talks: true,
      holds: [{ what: 'mic', hand: 'R' }],
      // wide on the feet, the knees keep the beat; the microphone goes with the mouth wherever the head turns
      base: { ...sung(0), Rfi: 1.25, Rsw: 0.9, Lfi: 0.2, FLx: 0.1, FRx: 0.06, FLz: 0.08, FLkn: 0.12, FRkn: 0.12, hy: -0.03 },
      keys: [
        [0, { ...sung(0.2, 0.12), L: ['chest', 0.35, -0.35, 0.7], Lpalm: OUT, ny: 0.12, by: 0.12, bx: 0.08, nx: 0.12, bz: 0.06 }],
        [0.2, { ...sung(0.35), L: ['chest', 0.7, 0.05, 0.62], Lpalm: [-0.2, 0.8, 0.5], ny: 0.2, by: 0.26, bz: 0.1, bx: 0.06 }],
        [0.42, { ...sung(-0.45), L: ['chest', -0.1, -0.35, 0.6], ny: -0.34, by: -0.2, bz: -0.1, nx: -0.04 }],
        [0.54, { ...sung(0), L: ['chest', 0.05, -0.55, 0.5], Lfi: 1.2, ny: 0, by: 0, bz: 0, bx: 0.2, nx: 0.12 }],
        [0.66, { ...sung(0, 0.02), L: ['chest', 0.3, 0.88, 0.2], Lfi: 1.4, bx: -0.18, nx: -0.24 }],
        [0.86, { ...sung(0, 0.02), L: ['chest', 0.3, 0.92, 0.15], Lfi: 1.4, bx: -0.2, nx: -0.28, by: 0, ny: 0 }],
      ],
      meets: [
        { u: 0.2, hand: 'R', what: 'mouth' },
        { u: 0.8, hand: 'R', what: 'mouth' },
      ],
      play: (p, c) => {
        const b = Math.abs(Math.sin(c.u * TAU * 5))
        const less = 1 - smooth(0.6, 0.66, c.u) * (1 - smooth(0.86, 0.94, c.u))
        p.hy -= 0.03 * b * less
        p.hx += 0.03 * Math.sin(c.u * TAU * 2.5 * 2) * less * 0.5
      },
    }),
    act('whistle', 'שורקים', 'stand', 4, {
      tags: ['music', 'all'],
      upper: { arms: 'both', back: 1 },
      mood: 'whistle',
      vary: 0.03,
      // two fingers of each hand at the corners of the mouth, the elbows out: one long, one longer; then the tune goes on by itself,
      // a finger marks it, the head and one heel go with it
      keys: [
        [0, { ...BLOWS, bx: -0.04, nx: 0 }],
        [0.5, { ...BLOWS, bx: -0.04, nx: 0 }],
        [0.64, { L: ['body', 0.95, 0.02, 0.018], R: ['chest', 0.12, -0.2, 0.62], Rpalm: [1, 0, 0], Ltip: 1, Rtip: 1, Lsw: 0.5, Rsw: 0.3, bx: -0.12, nx: -0.22 }],
        [0.86, { L: ['body', 0.95, 0.02, 0.018], R: ['chest', 0.12, -0.2, 0.62], Rpalm: [1, 0, 0], Ltip: 1, Rtip: 1, Lsw: 0.5, Rsw: 0.3, bx: -0.12, nx: -0.22 }],
      ],
      base: { Lfi: 0.3, Rfi: 0.5 },
      play: (p, c) => {
        const free = smooth(0.52, 0.66, c.u) * (1 - smooth(0.84, 0.98, c.u))
        const blast = within(c.u, 0.05, 0.16, 0.04) + within(c.u, 0.27, 0.46, 0.04)
        p.bx -= 0.14 * blast
        p.nx -= 0.12 * blast
        const [a, b] = [free * Math.sin(c.u * TAU * 2), free * Math.sin(c.u * TAU * 6)]
        p.nz += 0.36 * a
        p.bz += 0.16 * a
        p.by += 0.14 * a
        p.nx += 0.07 * b
        p.Ry += 0.09 * b
        p.Rx += 0.12 * a
        if (c.walks) return
        p.hx += 0.035 * a
        p.FRp += 0.4 * Math.max(0, b)
      },
    }),
    act('drum', 'מתופפים בדרבוקה', 'sit', 2.4, {
      tags: ['music', 'play'],
      rest: 'chair',
      stays: true,
      mood: 'happy',
      vary: 0.03,
      hits: [0.02, 0.27, 0.4, 0.52, 0.77],
      holds: [{ what: 'darbuka', hand: 'L' }],
      // the drum along the left thigh, an arm over it: that hand's fingers patter on the rim, the other one comes from afar
      base: {
        L: ['chest', -0.05, -0.36, 0.62],
        Lthumb: [-1, 0, 0.1],
        Lsw: 0.55,
        Lfi: 0.3,
        Rpalm: [0.1, 0.05, -1],
        Rfi: 0.05,
        Rsw: 0.35,
        bx: 0.1,
        FLx: 0.1,
        FRx: 0.06,
        FLkn: 0.2,
        FRkn: 0.2,
        FRz: 0.04,
      },
      keys: [
        [0.02, { R: ['other', 0.0, -0.13, 0.05] }],
        [0.14, { R: ['other', 0.24, 0.08, 0.2], Rfi: 0.1 }],
        [0.27, { R: ['other', 0.03, -0.09, 0.05] }],
        [0.33, { R: ['other', 0.1, -0.04, 0.14] }],
        [0.4, { R: ['other', 0.03, -0.09, 0.05] }],
        [0.46, { R: ['other', 0.12, 0, 0.16] }],
        [0.52, { R: ['other', 0.0, -0.13, 0.05] }],
        [0.66, { R: ['other', 0.26, 0.16, 0.2], Rfi: 0.1 }],
        [0.77, { R: ['other', 0.03, -0.09, 0.05] }],
        [0.9, { R: ['other', 0.24, 0.08, 0.2] }],
      ],
      meets: [
        { u: 0.03, hand: 'R', what: 'thing' },
        { u: 0.53, hand: 'R', what: 'thing' },
      ],
      play: (p, c) => {
        const beat = Math.sin(c.u * TAU * 4)
        p.nx += 0.14 * Math.max(0, beat)
        p.bz += 0.07 * Math.sin(c.u * TAU)
        p.nz += 0.12 * Math.sin(c.u * TAU + 0.4)
        p.Lfi += 0.4 * Math.max(0, Math.sin(c.u * TAU * 8 + 2))
        p.FRp += 0.4 * Math.max(0, beat)
      },
    }),
    act('flute', 'מנגנים בחליל', 'home', 7, {
      tags: ['music'],
      mood: 'blow',
      holds: [{ what: 'flute', hand: 'R' }],
      // it goes out to the side from the lips; both hands on it, and the whole body draws the tune
      base: { R: ['lips', 0, 0, 0.002], Rthumb: [1, 0.12, 0], Rfi: 0.9, Rsw: 0.5, L: ['other', 0.2, 0.03, 0], Lpalm: [-0.3, 0.2, -1], Lfi: 0.9, Lsw: 0.35, FLz: 0.1, FLt: 0.25 },
      keys: [
        [0, { bz: -0.1, by: -0.1, bx: 0.06, nx: 0.06, hx: -0.02 }],
        [0.3, { bz: 0.13, by: 0.14, bx: 0, nx: -0.06, hx: 0.03 }],
        [0.55, { bz: -0.12, by: -0.12, bx: 0.18, nx: 0.14, hx: -0.03 }],
        [0.8, { bz: 0.08, by: 0.08, bx: -0.12, nx: -0.12, hx: 0.02 }],
      ],
      meets: [
        { u: 0.3, hand: 'R', what: 'mouth' },
        { u: 0.6, hand: 'L', what: 'thing' },
      ],
      play: (p, c) => {
        // (the fingers run, each hand its own notes)
        p.Rfi += 0.35 * Math.max(0, Math.sin(c.t * 13)) * (Math.sin(c.t * 2.1) > -0.3 ? 1 : 0)
        p.Lfi += 0.35 * Math.max(0, Math.sin(c.t * 11 + 1)) * (Math.sin(c.t * 1.7 + 2) > -0.3 ? 1 : 0)
        p.hy -= 0.02 * (0.5 + 0.5 * Math.sin(c.u * TAU * 2))
      },
    }),
    act('newspaper', 'קוראים עיתון', 'sit', 10, {
      tags: ['read', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'think',
      hits: [0.5, 0.86],
      holds: [
        { what: 'newspaper', hand: 'L' },
        { what: 'leaf', hand: 'R', from: 0.62, to: 0.76 },
      ],
      // open as wide as it is; one leg long
      base: { L: ['chest', 0.2, -0.2, 0.66], Lthumb: [0, 1, 0.1], Lfi: 0.8, Rfi: 0.8, R: ['chest', 0.2, -0.2, 0.66], Rthumb: [0, 1, 0.1], px: -0.1, FRz: 0.18, FRp: -0.2, nx: 0.12 },
      keys: [
        [0, { L: ['chest', 0.2, -0.2, 0.66], R: ['chest', 0.2, -0.2, 0.66], ny: 0.24, nx: 0.1, bx: 0.02 }],
        [0.18, { ny: -0.22, nx: 0.14 }],
        [0.22, { ny: 0.24, nx: 0.16 }],
        // (over its top: who was that?)
        [0.32, { L: ['chest', 0.2, -0.22, 0.66], R: ['chest', 0.2, -0.22, 0.66], ny: -0.2, nx: 0.18 }],
        [0.38, { L: ['chest', 0.2, -0.48, 0.66], R: ['chest', 0.2, -0.48, 0.66], ny: -0.25, nx: -0.06 }],
        [0.46, { L: ['chest', 0.2, -0.46, 0.66], R: ['chest', 0.2, -0.46, 0.66], ny: -0.3, nx: -0.06 }],
        [0.53, { L: ['chest', 0.2, -0.16, 0.66], R: ['chest', 0.2, -0.16, 0.66], ny: 0, nx: 0.12 }],
        // the leaf is taken at its edge, and goes over to the other hand
        [0.61, { R: ['chest', 0.2, -0.24, 0.66], Rthumb: [0, 1, 0.1], ny: -0.2 }],
        [0.69, { R: ['chest', -0.28, -0.2, 0.5], Rthumb: [0, 1, 0.1], ny: 0 }],
        [0.77, { R: ['chest', -0.42, -0.2, 0.62], Rthumb: [0, 1, 0.1], ny: 0.15 }],
        [0.88, { L: ['chest', 0.2, -0.2, 0.66], R: ['chest', 0.2, -0.2, 0.66], ny: 0.1, nx: 0.12 }],
      ],
      play: (p, c) => {
        // (shaken straight, twice in a round)
        for (const at of [0.54, 0.89]) {
          const t = (c.u - at) / 0.05
          if (t < 0 || t > 1) continue
          const k = 0.05 * Math.sin(Math.PI * t) * Math.sin(TAU * 2 * t)
          for (const q of ['Ly', 'Ry', 'Ly2', 'Ry2', 'Lz', 'Rz', 'Lz2', 'Rz2'] as const) p[q] += k
        }
      },
    }),
    act('crossword', 'תשבץ', 'sit', 9, {
      tags: ['read', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'think',
      hits: [0.12, 0.2, 0.28],
      holds: [
        { what: 'pencil', hand: 'R' },
        { what: 'crossword', hand: 'L' },
      ],
      // the squares held up on one hand; the pencil's end knocks at the chin, stops, and then it runs
      base: { L: ['chest', -0.12, -0.36, 0.56], Lpalm: UP, Lfi: 0.3, Rfi: 1.2, px: 0.06, bx: 0.14, Ttl: -0.45, FRz: -0.05 },
      keys: [
        [0, { R: ['head', 0.04, -0.03, 0.2], Rthumb: [0.35, 0.2, 0.9], Rsw: 0.2, nx: 0.16, ny: 0.05, nz: 0.1, bx: 0.14 }],
        [0.34, { R: ['head', 0.04, -0.03, 0.2], Rthumb: [0.35, 0.2, 0.9], Rsw: 0.2, nx: -0.24, ny: -0.3, nz: 0.14, bx: 0.02 }],
        // (of course!)
        [0.46, { R: ['head', 0.2, 0.14, 0.3], Rthumb: [0, -0.4, 0.9], nx: -0.2, ny: 0, nz: 0, bx: -0.08 }],
        [0.56, { R: ['other', 0.04, 0.17, 0.0], Rthumb: [0.35, -0.85, 0.35], Rsw: 0.3, nx: 0.42, ny: 0.1, nz: 0, bx: 0.3 }],
        [0.86, { R: ['other', -0.05, 0.17, 0.0], Rthumb: [0.35, -0.85, 0.35], Rsw: 0.3, nx: 0.42, ny: 0.16, bx: 0.3 }],
      ],
      meets: [{ u: 0.7, hand: 'R', what: 'thing' }],
      play: (p, c) => {
        const knock = c.u < 0.32 ? Math.max(0, Math.sin(c.u * TAU * 12)) : 0
        p.Rz += 0.05 * knock
        const on = smooth(0.56, 0.6, c.u) * (1 - smooth(0.84, 0.88, c.u))
        p.Rx += 0.014 * on * Math.sin(c.t * 17)
        p.Rz += 0.012 * on * Math.cos(c.t * 23)
        p.nx += 0.02 * on * Math.sin(c.t * 9)
      },
    }),
    act('selfie', 'סלפי', 'home', 9, {
      tags: ['phone', 'looks'],
      from: 13,
      mood: 'happy',
      hits: [0.18, 0.38, 0.58],
      holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
      // as far and as high as the arm goes, three faces, and then: how did it come out?
      base: { Rfi: 0.8, Lfi: 0.3, FLz: 0.08, FLt: 0.3 },
      keys: [
        [0.08, { R: ['chest', 0.2, 0.46, 0.84], Rpalm: [0.15, -0.35, -1], L: HIP, Lwt: 0.7, bz: 0.1, nz: 0.2, ny: -0.14, nx: -0.16, by: -0.06, pz: 0.05 }],
        [0.2, { R: ['chest', 0.2, 0.46, 0.84], Rpalm: [0.15, -0.35, -1], L: HIP, Lwt: 0.7, bz: 0.1, nz: 0.2, ny: -0.14, nx: -0.16, by: -0.06, pz: 0.05 }],
        // two fingers' worth of a wave by the cheek
        [0.29, { L: ['head', 0.17, 0.0, 0.12], Lpalm: [-0.2, 0.1, 1], Lsw: 0.5, Lfi: 0.05, bz: -0.08, nz: -0.24, ny: -0.1, pz: 0 }],
        [0.4, { R: ['chest', 0.2, 0.46, 0.84], Rpalm: [0.15, -0.35, -1], L: ['head', 0.17, 0.0, 0.12], Lpalm: [-0.2, 0.1, 1], Lsw: 0.5, Lfi: 0.05, bz: -0.08, nz: -0.24, ny: -0.1, nx: -0.16 }],
        [0.49, { L: ['chest', 0.4, 0.75, 0.3], Lpalm: [-0.2, 0.1, 1], Lsw: 0.4, bz: 0.06, nz: 0.1, nx: -0.24, bx: -0.12 }],
        [
          0.6,
          {
            R: ['chest', 0.2, 0.46, 0.84],
            Rpalm: [0.15, -0.35, -1],
            L: ['chest', 0.4, 0.78, 0.3],
            Lpalm: [-0.2, 0.1, 1],
            Lsw: 0.4,
            Lfi: 0.05,
            bz: 0.06,
            nz: 0.1,
            nx: -0.24,
            ny: -0.12,
            bx: -0.12,
            by: -0.06,
          },
        ],
        [0.74, { R: ['chest', -0.25, -0.3, 0.46], Rpalm: [0.1, 0.5, -1], L: ['chest', -0.25, -0.62, 0.42], Lpalm: UP, Lsw: 0, Lfi: 0.4, bz: 0, nz: 0, nx: 0.36, ny: 0.04, bx: 0.08, by: 0 }],
        [0.9, { R: ['chest', -0.25, -0.26, 0.42], Rpalm: [0.1, 0.5, -1], L: ['chest', -0.25, -0.62, 0.42], Lpalm: UP, nx: 0.4, nz: 0.14, bx: 0.1 }],
      ],
    }),
    act('text-fast', 'מתכתבים', 'home', 7, {
      tags: ['phone', 'friends'],
      from: 13,
      upper: { arms: 'both', back: 0.9 },
      mood: 'laugh',
      holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
      base: { R: ['chest', -0.2, 0.0, 0.62], Rpalm: [0.5, 0.35, -1], Rfi: 0.75, L: ['other', 0.11, -0.03, 0.02], Lpalm: [-0.5, 0.6, -1], Lfi: 0.75, Lsw: 0.35, Rsw: 0.35 },
      keys: [
        [0, { nx: 0.3, bx: 0.1, nz: 0 }],
        [0.42, { nx: 0.32, bx: 0.12, nz: 0.06 }],
        // (it buzzes: ha!)
        [0.52, { nx: 0.3, bx: 0.1, nz: 0 }],
        [0.6, { nx: -0.34, bx: -0.2, nz: 0.12 }],
        [0.74, { nx: -0.26, bx: -0.16, nz: -0.1 }],
        [0.86, { nx: 0.3, bx: 0.1, nz: 0 }],
      ],
      play: (p, c) => {
        const laughs = smooth(0.56, 0.62, c.u) * (1 - smooth(0.76, 0.84, c.u))
        const t = c.t * 22
        p.Rfi += 0.3 * (1 - laughs) * Math.max(0, Math.sin(t))
        p.Lfi += 0.3 * (1 - laughs) * Math.max(0, Math.sin(t * 0.83 + 2))
        p.Rwt += 0.1 * (1 - laughs) * Math.sin(t)
        p.bx += 0.05 * laughs * Math.sin(c.t * 19)
        p.nx += 0.05 * laughs * Math.sin(c.t * 19 + 0.6)
      },
    }),
    act('knit-real', 'סורגים', 'sit', 5, {
      tags: ['art', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'happy',
      vary: 0.05,
      holds: [
        { what: 'needle', hand: 'R' },
        { what: 'knitting', hand: 'L' },
      ],
      // the left one holds still; the right one goes in under it, round, and draws out: a stitch, and another
      base: { L: ['chest', -0.08, -0.34, 0.6], Lthumb: [-1, 0, 0.3], Lfi: 1.1, Rfi: 1.1, Lsw: 0.35, Rsw: 0.4, Rthumb: [0.8, 0.75, 0.25], R: ['other', 0.31, 0.0, 0.0], nx: 0.3, bx: 0.04 },
      play: (p, c) => {
        const a = c.u * TAU * 5
        p.Rx += 0.045 * Math.sin(a)
        p.Ry += 0.03 * Math.cos(a)
        p.Rz += 0.025 * Math.cos(a)
        p.Rdy += 0.25 * Math.cos(a)
        p.Ly += 0.012 * Math.sin(a + 1)
        // (a look up now and then: the hands know the way)
        const up = smooth(0.6, 0.68, c.u) * (1 - smooth(0.86, 0.94, c.u))
        p.nx -= 0.34 * up
        p.ny += 0.4 * up
        p.nz += 0.08 * Math.sin(c.u * TAU)
      },
    }),
  ],
  // (a mouth that sings is open and round, and the brows go up with it)
  faces: {
    song: { open: 1, round: 0.3, browIn: 0.7, browOut: 0.35, blinkL: 0.3, blinkR: 0.3 },
    whistle: { round: 1, open: 0.12, browIn: 0.4, browOut: 0.5 },
    blow: { round: 0.7, press: 0.3, browIn: 0.5, blinkL: 0.55, blinkR: 0.55 },
  },
  carried: {
    mic: 'carry-small',
    darbuka: 'carry-plate',
    flute: 'carry-small',
    newspaper: 'carry-small',
    leaf: 'carry-small',
    crossword: 'carry-plate',
    needle: 'carry-small',
    knitting: 'carry-small',
  },
  used: { mic: 'sing-mic', darbuka: 'drum', flute: 'flute', newspaper: 'newspaper', leaf: null, crossword: 'crossword', needle: 'knit-real', knitting: 'knit-real' },
}
