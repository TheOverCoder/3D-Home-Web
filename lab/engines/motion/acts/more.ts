import { act, type Act } from '../act'
import { frac, mix, smooth, TAU } from '../math'
import type { Key } from '../pose'

// The same things said and felt in other ways: everyone has their own wave, their own laugh (../ways.ts, ALSO, has which
// goes for which).

const both = { arms: 'both', back: 0.8 } as const
const right = { arms: 'R', back: 0.6 } as const
/** the left hand on its hip */
const ON_HIP: Key = { L: ['body', 1.3, 0.2, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9 }
const FOLDED: Key = { L: ['body', -0.55, 0.66, 0.05], R: ['body', -0.75, 0.56, 0.03], Ltip: 1.2, Rtip: 1, Lsw: -0.05, Rsw: -0.05, Lwt: 0.7, Rwt: 0.5, Lfi: 0.35, Rfi: 0.5 }
/** in and out at the ends of what is done once */
const on = (u: number, a = 0.18, b = 0.8) => smooth(0, a, u) * (1 - smooth(b, 1, u))

export const MORE: Act[] = [
  act('wave-low', 'נפנוף קטן', 'talk', 2.2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rfi: 0.35, Rws: 0, Rdw: 0, nz: 0 }],
      [0.24, { R: ['chest', 0.2, -0.18, 0.5], Rpalm: [0, 0.1, 1], Rfi: 0.08, nz: 0.06, nx: 0.05 }],
      [0.36, { R: ['chest', 0.27, -0.19, 0.49] }],
      [0.48, { R: ['chest', 0.15, -0.17, 0.51], nz: 0.09 }],
      [0.6, { R: ['chest', 0.27, -0.19, 0.49] }],
      [0.72, { R: ['chest', 0.18, -0.18, 0.5], Rfi: 0.1, Rdw: 1, nz: 0.06, nx: 0.03 }],
      [1, { R: 0, Rfi: 0.35, Rdw: 0, nz: 0, nx: 0 }],
    ],
  }),
  act('wave-two', 'נפנוף בשתי ידיים', 'talk', 2.6, {
    tags: ['friends'],
    loop: false,
    upper: both,
    mood: 'laugh',
    play: (p, c) => {
      const o = on(c.u)
      const s = Math.sin(c.t * 8.5)
      p.Lfw = p.Rfw = 0.1 + 2.25 * o
      p.Lout = 0.1 + (0.42 + 0.22 * s) * o
      p.Rout = 0.1 + (0.42 - 0.22 * s) * o
      p.Lel = p.Rel = 0.22 + 0.32 * o
      p.Lwt = p.Rwt = 0.25 - 1.3 * o
      p.Lfi = p.Rfi = 0.35 - 0.3 * o
      p.bz = 0.05 * s * o
      p.bx = -0.06 * o
      p.nx = -0.05 * o
      p.hy = -0.012 * Math.abs(s) * o
    },
  }),
  act('wave-fingers', 'נפנוף באצבעות', 'talk', 2.3, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rdw: 0, nz: 0, bz: 0 }],
      [0.25, { R: ['chest', 0.1, -0.02, 0.44], Rpalm: [0, 0.12, 1], nz: 0.12, bz: 0.03 }],
      [0.74, { R: ['chest', 0.1, -0.02, 0.44], Rdw: 1, nz: 0.13, bz: 0.03 }],
      [1, { R: 0, Rdw: 0, nz: 0, bz: 0 }],
    ],
    play: (p, c) => {
      const o = on(c.u, 0.25, 0.75)
      p.Rfi = 0.35 * (1 - o) + (0.55 + 0.5 * Math.sin(c.t * 13)) * o
    },
  }),
  act('wave-brow', 'שלום מהמצח', 'talk', 1.9, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rtip: 1, Rfi: 0.35, Rwt: 0.25, nx: 0 }],
      [0.32, { R: ['head', 0.07, 0.145, 0.105], Rtip: 1.9, Rfi: 0.12, Rpalm: [0.2, -0.7, 0.5], Rsw: 0.5, nx: 0.1, bx: 0.02 }],
      [0.42, { R: ['head', 0.07, 0.145, 0.107], Rtip: 1.9, nx: 0.11 }],
      [0.6, { R: ['chest', 0.3, 0.12, 0.72], Rtip: 1.4, Rfi: 0.1, Rdw: 0.7, Rsw: 0.3, nx: -0.06 }],
      [1, { R: 0, Rtip: 1, Rfi: 0.35, Rwt: 0.25, Rdw: 0, Rsw: 0, nx: 0, bx: 0 }],
    ],
  }),
  act('talk-one', 'מדברים ביד אחת', 'talk', 4.4, {
    tags: ['friends'],
    upper: both,
    talks: true,
    base: { ...ON_HIP, Rfi: 0.25, Rwt: -0.4 },
    keys: [
      [0, { R: ['chest', 0.05, -0.66, 0.54], Rwt: 0, nx: 0, ny: 0.05, nz: 0 }],
      [0.14, { R: ['chest', 0.26, -0.5, 0.66], Rwt: -0.9, nx: 0.08, nz: 0.06 }],
      [0.24, { R: ['chest', 0.24, -0.57, 0.64], nx: -0.03 }],
      [0.4, { R: ['chest', 0.02, -0.44, 0.62], Rwt: -0.3, Rfi: 0.5, ny: -0.1, nx: 0.05 }],
      [0.5, { R: ['chest', -0.04, -0.54, 0.64], Rwt: 0.1, nx: 0.1 }],
      [0.68, { R: ['chest', 0.34, -0.56, 0.58], Rwt: -1.1, Rfi: 0.15, ny: 0.1, nz: -0.05, nx: 0 }],
      [0.86, { R: ['chest', 0.1, -0.7, 0.5], Rwt: -0.1, Rfi: 0.25, nx: 0.04 }],
    ],
  }),
  act('talk-beat', 'מדברים בהחלטיות', 'talk', 3.2, {
    tags: ['friends'],
    upper: right,
    talks: true,
    base: { Rthumb: [0, 0.95, 0.3], Rfi: 0.1, bx: 0.05 },
    keys: [
      // (the edge of the hand comes down on every word that counts)
      [0, { R: ['chest', 0.05, -0.34, 0.6], nx: -0.02, ny: 0.04 }],
      [0.1, { R: ['chest', 0.05, -0.55, 0.66], nx: 0.1 }],
      [0.22, { R: ['chest', 0.12, -0.36, 0.6], nx: 0 }],
      [0.32, { R: ['chest', 0.14, -0.56, 0.66], nx: 0.11 }],
      [0.5, { R: ['chest', 0.25, -0.34, 0.58], nx: -0.02, ny: -0.1 }],
      [0.6, { R: ['chest', 0.27, -0.56, 0.64], nx: 0.12 }],
      [0.8, { R: ['chest', 0.06, -0.52, 0.56], nx: 0.02, ny: 0 }],
    ],
  }),
  act('talk-open', 'מדברים בכפות פתוחות', 'talk', 4.8, {
    tags: ['friends'],
    upper: both,
    talks: true,
    base: { Lpalm: [0.1, 0.95, 0.25], Rpalm: [-0.1, 0.95, 0.25], Lfi: 0.12, Rfi: 0.12 },
    keys: [
      [0, { L: ['chest', 0.08, -0.66, 0.52], R: ['chest', 0.08, -0.66, 0.52], nx: 0.02, nz: 0 }],
      [0.18, { L: ['chest', 0.3, -0.54, 0.62], R: ['chest', 0.3, -0.54, 0.62], nx: -0.05, nz: 0.08, bx: -0.03 }],
      [0.34, { L: ['chest', 0.28, -0.6, 0.6], R: ['chest', 0.28, -0.6, 0.6], nx: 0.05 }],
      [0.5, { L: ['chest', 0.1, -0.64, 0.56], R: ['chest', 0.34, -0.5, 0.6], ny: -0.1, nz: -0.07 }],
      [0.68, { L: ['chest', 0.34, -0.5, 0.6], R: ['chest', 0.1, -0.64, 0.56], ny: 0.1, nz: 0.07 }],
      [0.86, { L: ['chest', 0.1, -0.66, 0.54], R: ['chest', 0.1, -0.66, 0.54], ny: 0, nz: 0, bx: 0.02 }],
    ],
  }),
  act('talk-clasp', 'מדברים בידיים אחוזות', 'talk', 4.6, {
    tags: ['friends'],
    upper: both,
    talks: true,
    base: { L: ['body', 0.1, 0.3, 0.1], R: ['body', 0.08, 0.34, 0.115], Lwt: 0.7, Rwt: 0.7, Lfi: 0.8, Rfi: 0.9 },
    keys: [
      [0, { L: ['body', 0.1, 0.3, 0.1], R: ['body', 0.08, 0.34, 0.115], nx: 0, nz: 0.03 }],
      [0.16, { L: ['body', 0.1, 0.38, 0.15], R: ['body', 0.08, 0.42, 0.165], nx: 0.09 }],
      [0.28, { L: ['body', 0.1, 0.32, 0.12], R: ['body', 0.08, 0.36, 0.135], nx: 0.01, ny: 0.08 }],
      [0.48, { L: ['body', 0.1, 0.38, 0.14], R: ['body', 0.08, 0.42, 0.155], nx: 0.08, ny: 0.08, nz: -0.05 }],
      [0.7, { L: ['body', 0.1, 0.31, 0.1], R: ['body', 0.08, 0.35, 0.115], nx: -0.02, ny: -0.08 }],
      [0.86, { nx: 0.07 }],
    ],
  }),
  act('talk-round', 'מסבירים בסיבובים', 'talk', 2.6, {
    tags: ['friends'],
    upper: both,
    talks: true,
    base: { L: ['chest', -0.1, -0.5, 0.56], R: ['chest', -0.1, -0.5, 0.56], Lpalm: [-0.6, 0, -0.8], Rpalm: [0.6, 0, -0.8], Lfi: 0.3, Rfi: 0.3 },
    play: (p, c) => {
      // (one hand goes round the other: and so on, and so on)
      const a = c.t * 6
      const more = 0.6 + 0.4 * Math.sin(c.u * TAU)
      p.Ly += 0.11 * Math.sin(a) * more
      p.Lz += 0.1 * Math.cos(a) * more
      p.Ry -= 0.11 * Math.sin(a) * more
      p.Rz -= 0.1 * Math.cos(a) * more
      p.nx = 0.04 + 0.05 * Math.sin(c.u * TAU * 2)
      p.ny = 0.1 * Math.sin(c.u * TAU)
    },
  }),
  act('listen-chin', 'מקשיבים, יד על הסנטר', 'talk', 5, {
    tags: ['friends'],
    upper: both,
    base: { R: ['head', 0.02, -0.035, 0.105], Rtip: 1.6, Rfi: 0.75, Rwt: 0.1, Rsw: -0.1, L: ['body', -0.25, 0.46, 0.04], Lwt: 0.6, Lfi: 0.4, nz: 0.08 },
    keys: [
      [0, { nx: 0.02, nz: 0.08 }],
      [0.16, { nx: 0.12 }],
      [0.26, { nx: 0.02 }],
      [0.6, { nx: 0.0, nz: 0.12 }],
      [0.72, { nx: 0.13 }],
      [0.84, { nx: 0.02 }],
    ],
  }),
  act('listen-fold', 'מקשיבים בידיים שלובות', 'talk', 5.4, {
    tags: ['friends'],
    upper: both,
    base: { ...FOLDED, bx: -0.03 },
    keys: [
      [0, { nx: 0.02, nz: 0.05, ny: 0.03 }],
      [0.2, { nx: 0.14 }],
      [0.3, { nx: 0.03 }],
      [0.55, { nx: 0.0, nz: -0.08, ny: -0.06 }],
      [0.7, { nx: 0.12 }],
      [0.82, { nx: 0.02 }],
    ],
  }),
  act('laugh-mouth', 'צוחקים עם יד על הפה', 'feel', 2.8, {
    tags: ['feel'],
    upper: both,
    mood: 'laugh',
    base: { R: ['head', 0.0, 0.035, 0.135], Rtip: 1.4, Rfi: 0.3, Rwt: 1.1, Rsw: 0.25, L: ['body', 0.1, 0.36, 0.03], Lwt: 0.5, Lfi: 0.3 },
    play: (p, c) => {
      const ha = Math.abs(Math.sin(c.t * 10.5)) * (0.4 + 0.6 * Math.max(0, Math.sin(c.u * TAU)))
      p.bx = 0.12 + 0.09 * ha
      p.nx = 0.12 + 0.07 * ha
      p.nz = 0.1 * Math.sin(c.t * 1.6)
      p.hy = -0.012 * ha
      p.bz = 0.03 * Math.sin(c.t * 1.2)
    },
  }),
  act('laugh-slap', 'צוחקים וטופחים על הירך', 'feel', 2.4, {
    tags: ['feel'],
    mood: 'laugh',
    talks: true,
    hits: [0.34, 0.56],
    base: { L: ['body', 0.15, 0.32, 0.03], Lwt: 0.4, Lfi: 0.25, Rfi: 0.15, Rwt: 1.2, FLkn: 0.06, FRkn: 0.06 },
    keys: [
      [0, { bx: -0.14, nx: -0.26, px: 0, hy: 0, hz: 0, R: ['thigh', 0.1, 0.5, 0.2] }],
      [0.22, { bx: 0.2, nx: 0, px: 0.1, hy: -0.03, hz: -0.03, R: ['thigh', 0.1, 0.55, 0.24] }],
      [0.34, { R: ['thigh', 0.02, 0.6, 0.014] }],
      [0.45, { R: ['thigh', 0.1, 0.55, 0.2], bx: 0.3, px: 0.15 }],
      [0.56, { R: ['thigh', 0.02, 0.6, 0.014], hy: -0.045, hz: -0.04 }],
      [0.8, { bx: 0.05, px: 0.04, nx: -0.12, hy: -0.01, hz: 0, R: ['thigh', 0.08, 0.5, 0.1] }],
    ],
    play: (p, c) => {
      const ha = Math.abs(Math.sin(c.t * 11.5))
      p.bx += 0.05 * ha
      p.nx += 0.06 * ha
    },
  }),
  act('think-temple', 'חושבים, אצבע על הרקה', 'feel', 5, {
    tags: ['all', 'feel'],
    upper: right,
    mood: 'think',
    base: { R: ['head', 0.085, 0.105, 0.045], Rtip: 1.85, Rfi: 0.6, Rwt: 0.2, Rsw: 0.35 },
    keys: [
      [0, { nz: -0.08, nx: 0.08, ny: 0.05 }],
      [0.4, { nz: -0.1, nx: 0.02, ny: -0.14 }],
      [0.7, { nz: -0.05, nx: -0.08, ny: -0.1 }],
    ],
    play: (p, c) => {
      p.Rfi += 0.2 * Math.max(0, Math.sin(c.t * 7)) * (Math.sin(c.t * 1.1) > 0.2 ? 1 : 0)
    },
  }),
  act('think-fold', 'חושבים בידיים שלובות', 'feel', 6, {
    tags: ['all', 'feel'],
    upper: both,
    mood: 'think',
    base: { ...FOLDED, bx: -0.04 },
    keys: [
      [0, { nx: -0.16, ny: 0.16, nz: 0.06 }],
      [0.35, { nx: -0.2, ny: -0.12, nz: -0.04 }],
      [0.6, { nx: 0.14, ny: 0, nz: 0.05 }],
      [0.8, { nx: 0.05, ny: 0.1 }],
    ],
  }),
  act('cheer-fist', 'מניפים אגרוף', 'feel', 1.2, {
    tags: ['feel'],
    mood: 'laugh',
    base: { ...ON_HIP, Rfi: 1.7, Rwt: 0.2 },
    keys: [
      [0, { Rfw: 1.5, Rout: 0.25, Rel: 2.0, hy: -0.03, bx: 0.06, nx: 0.02, bz: 0 }],
      [0.3, { Rfw: 2.7, Rout: 0.22, Rel: 0.25, hy: 0.0, bx: -0.08, nx: -0.12, bz: 0.06 }],
      [0.45, { Rfw: 2.6, Rel: 0.4 }],
      [0.75, { Rfw: 1.6, Rel: 1.9, hy: -0.025, bx: 0.04, bz: 0.01 }],
    ],
  }),
  act('clap-low', 'כפיים קטנות', 'feel', 0.42, {
    tags: ['feel'],
    upper: both,
    mood: 'happy',
    vary: 0.02,
    hits: [0.02],
    base: { Lfi: 0.08, Rfi: 0.08, Ltip: 1.2, Rtip: 1.2, Lpalm: [-0.55, 0.85, 0], Rpalm: [0.55, -0.85, 0], nz: 0.05, nx: 0.05 },
    keys: [
      [0, { L: ['body', 0.03, 0.5, 0.17], R: ['body', 0.03, 0.55, 0.17] }],
      [0.5, { L: ['body', 0.14, 0.49, 0.17], R: ['body', 0.16, 0.62, 0.17] }],
    ],
  }),
  act('no-finger', 'לא באצבע', 'talk', 2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.35, Rws: 0, Rdw: 0, ny: 0 }],
      [0.24, { R: ['chest', 0.12, -0.12, 0.6], Rpalm: [0, 0, 1], Rfi: 0.75, nx: 0.06 }],
      [0.36, { R: ['chest', 0.2, -0.12, 0.6], Rws: 0.25, ny: -0.12 }],
      [0.48, { R: ['chest', 0.04, -0.12, 0.6], Rws: -0.25, ny: 0.12 }],
      [0.6, { R: ['chest', 0.2, -0.12, 0.6], Rws: 0.25, ny: -0.1 }],
      [0.72, { R: ['chest', 0.08, -0.13, 0.59], Rws: -0.15, Rfi: 0.75, Rdw: 1, ny: 0.06, nx: 0.06 }],
      [1, { R: 0, Rfi: 0.35, Rws: 0, Rdw: 0, ny: 0, nx: 0 }],
    ],
  }),
  act('shrug-one', 'מה אני יודע', 'talk', 2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, nz: 0, bz: 0, Rwt: 0.25, Rfi: 0.35 }],
      [0.28, { R: ['chest', 0.42, -0.44, 0.46], Rwt: -1.3, Rwf: -0.4, Rfi: 0.1, nz: -0.14, bz: 0.05, nx: 0.05 }],
      [0.4, { R: ['chest', 0.46, -0.4, 0.46], nz: -0.17 }],
      [0.64, { R: ['chest', 0.42, -0.46, 0.45], Rwt: -1.2, Rwf: -0.3, Rfi: 0.12, nz: -0.12, bz: 0.04, nx: 0.05 }],
      [1, { R: 0, nz: 0, bz: 0, nx: 0, Rwt: 0.25, Rwf: 0, Rfi: 0.35 }],
    ],
  }),
  act('point-thumb', 'מצביעים לאחור באגודל', 'talk', 2.2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.35, by: 0, ny: 0, Rdw: 0 }],
      [0.28, { R: ['chest', 0.34, -0.12, 0.36], Rthumb: [-0.45, 0.35, -0.8], Rfi: 1.6, by: -0.08, ny: -0.12, nz: 0.06 }],
      [0.4, { R: ['chest', 0.4, -0.08, 0.26] }],
      [0.52, { R: ['chest', 0.34, -0.12, 0.35] }],
      [0.68, { R: ['chest', 0.4, -0.08, 0.27], Rfi: 1.6, Rdw: 1, by: -0.08, ny: 0.05, nz: 0.06 }],
      [1, { R: 0, Rfi: 0.35, by: 0, ny: 0, nz: 0, Rdw: 0 }],
    ],
  }),
  act('stretch-side', 'מתמתחים לצדדים', 'stand', 5, {
    tags: ['sport', 'all'],
    loop: false,
    rest: 'stand',
    mood: 'tired',
    play: (p, c) => {
      // (one arm over the head and the back after it; then the other)
      const a = Math.sin(Math.PI * smooth(0.02, 0.5, c.u)) ** 1.5
      const b = Math.sin(Math.PI * smooth(0.5, 0.98, c.u)) ** 1.5
      p.Rfw = 0.05 + 2.75 * a
      p.Rout = 0.1 - 0.12 * a
      p.Rel = 0.2 + 0.45 * a
      p.Lfw = 0.05 + 2.75 * b
      p.Lout = 0.1 - 0.12 * b
      p.Lel = 0.22 + 0.45 * b
      p.bz = 0.24 * (a - b)
      p.hx = -0.03 * (a - b)
      p.nz = 0.1 * (a - b)
      p.FLx = p.FRx = 0.04
    },
  }),
  act('stretch-back', 'מיישרים את הגב', 'stand', 3.8, {
    tags: ['all'],
    loop: false,
    rest: 'stand',
    mood: 'tired',
    keys: [
      [0, { L: 0, R: 0, bx: 0, nx: 0, px: 0, hz: 0, Lwt: 0.25, Rwt: 0.25 }],
      [0.28, { L: ['body', 2.35, 0.2, 0.014], R: ['body', 2.35, 0.2, 0.014], Lwt: 1.1, Rwt: 1.1, Lsw: 0.2, Rsw: 0.2, Lfi: 0.4, Rfi: 0.4, bx: -0.05 }],
      [0.55, { L: ['body', 2.35, 0.2, 0.014], R: ['body', 2.35, 0.2, 0.014], bx: -0.24, nx: -0.24, px: -0.03, hz: 0.04 }],
      [0.72, { L: ['body', 2.35, 0.2, 0.014], R: ['body', 2.35, 0.2, 0.014], bx: -0.2, nx: -0.2, hz: 0.035, Lwt: 1.1, Rwt: 1.1 }],
      [1, { L: 0, R: 0, bx: 0, nx: 0, px: 0, hz: 0, Lwt: 0.25, Rwt: 0.25, Lsw: 0, Rsw: 0, Lfi: 0.35, Rfi: 0.35 }],
    ],
  }),
  act('yawn-big', 'פיהוק גדול', 'stand', 4, {
    tags: ['all'],
    loop: false,
    rest: 'stand',
    mood: 'tired',
    keys: [
      [0, { Lfw: 0.03, Rfw: 0.03, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, bx: 0, nx: 0, Lfi: 0.35, Rfi: 0.35 }],
      [0.25, { Lfw: 0.7, Rfw: 0.7, Lout: 0.9, Rout: 0.9, Lel: 1.9, Rel: 1.9, bx: -0.08, nx: -0.14, Lfi: 1.5, Rfi: 1.5 }],
      [0.5, { Lfw: 0.75, Rfw: 0.75, Lout: 1.35, Rout: 1.35, Lel: 1.5, Rel: 1.5, bx: -0.2, nx: -0.3 }],
      [0.68, { Lout: 1.3, Rout: 1.3, Lel: 1.1, Rel: 1.1, bx: -0.17, nx: -0.24, Lfi: 1.2, Rfi: 1.2 }],
      [1, { Lfw: 0.03, Rfw: 0.03, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, bx: 0, nx: 0, Lfi: 0.35, Rfi: 0.35 }],
    ],
  }),
  act('surprise-one', 'מופתעים, יד על החזה', 'feel', 2.4, {
    tags: ['feel'],
    loop: false,
    upper: right,
    mood: 'surprise',
    keys: [
      [0, { R: 0, bx: 0, nx: 0, Rtip: 1, Rwt: 0.25 }],
      [0.18, { R: ['body', -0.1, 0.76, 0.014], Rtip: 1.5, Rfi: 0.12, Rwt: 0.7, bx: -0.13, nx: -0.06 }],
      [0.32, { R: ['body', -0.1, 0.76, 0.014], bx: -0.07, nx: 0.0 }],
      [0.74, { R: ['body', -0.1, 0.76, 0.014], Rtip: 1.5, Rfi: 0.15, Rwt: 0.7, bx: -0.05, nx: 0.03 }],
      [1, { R: 0, bx: 0, nx: 0, Rtip: 1, Rfi: 0.35, Rwt: 0.25 }],
    ],
  }),
  act('disco', 'דיסקו', 'dance', 1.9, {
    tags: ['dance'],
    mood: 'laugh',
    vary: 0.05,
    base: { ...ON_HIP, Rfi: 0.7, FLx: 0.04, FRx: 0.04 },
    play: (p, c) => {
      // (up there, down there)
      const s = 0.5 + (0.5 * Math.tanh(2.6 * Math.sin(c.u * TAU))) / Math.tanh(2.6)
      const beat = Math.abs(Math.sin(c.u * TAU * 2))
      p.Rfw = 0.5 + 1.95 * s
      p.Rout = -0.12 + 0.75 * s
      p.Rel = 0.45 - 0.25 * s
      p.Rwt = 0.8 - 1.2 * s
      p.by = 0.24 - 0.42 * s
      p.bz = -0.08 + 0.16 * s
      p.hx = 0.05 * (1 - 2 * s)
      p.pz = 0.05 * (1 - 2 * s)
      p.hy = -0.035 + 0.02 * beat
      p.FLkn = 0.12 * s
      p.FRkn = 0.12 * (1 - s)
      p.nx = 0.1 - 0.22 * s
      p.ny = 0.25 - 0.4 * s
    },
  }),
  act('bop', 'ריקוד על המקום', 'dance', 1, {
    tags: ['dance'],
    mood: 'happy',
    vary: 0.08,
    base: { Lfi: 1, Rfi: 1, Lel: 1.35, Rel: 1.35, Lout: 0.25, Rout: 0.25 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      const b = Math.abs(s)
      p.hy = -0.045 + 0.035 * b
      p.hx = 0.035 * Math.sin(c.u * Math.PI + Math.floor(c.n) * Math.PI)
      p.Lfw = 0.35 + 0.3 * s
      p.Rfw = 0.35 + 0.3 * s
      p.Lel += 0.35 * b
      p.Rel += 0.35 * b
      p.bx = 0.04 + 0.06 * b
      p.nx = 0.1 * b
      p.nz = 0.09 * Math.sin(c.t * 1.4)
      p.by = 0.14 * Math.sin(c.t * 1.9)
      p.FLp = 0.16 * b
      p.FRp = 0.16 * b
    },
  }),
  act('jump-star', 'קפיצת כוכב', 'dance', 1.25, {
    tags: ['sport', 'play'],
    mood: 'laugh',
    steps: true,
    base: { Lfi: 0.2, Rfi: 0.2 },
    keys: [
      [0, { hy: -0.13, bx: 0.2, nx: 0, FLy: 0, FRy: 0, FLx: 0, FRx: 0, FLp: 0.02, FRp: 0.02, Lfw: 0.1, Rfw: 0.1, Lout: 0.15, Rout: 0.15, Lel: 0.8, Rel: 0.8 }],
      [0.24, { hy: 0.03, bx: 0, FLp: 0.6, FRp: 0.6, FLy: 0, FRy: 0, FLx: 0, FRx: 0, Lout: 0.9, Rout: 0.9, Lel: 0.3, Rel: 0.3 }],
      [0.32, { FLy: 0.04, FRy: 0.04 }],
      [0.48, { hy: 0.16, nx: -0.1, FLy: 0.14, FRy: 0.14, FLx: 0.2, FRx: 0.2, FLp: 0.35, FRp: 0.35, Lout: 2.2, Rout: 2.2, Lel: 0.12, Rel: 0.12 }],
      [0.68, { hy: 0.0, FLy: 0, FRy: 0, FLx: 0.02, FRx: 0.02, FLp: 0.25, FRp: 0.25, Lout: 1.0, Rout: 1.0 }],
      [0.82, { hy: -0.1, bx: 0.14, FLp: 0.02, FRp: 0.02, FLx: 0.01, FRx: 0.01, Lout: 0.3, Rout: 0.3, Lel: 0.6, Rel: 0.6 }],
    ],
  }),
  // ── the same work in other ways: the same thing in the same hand, held and used otherwise ──
  act('water-high', 'משקים מגבוה, בקשת', 'field', 5, {
    tags: ['garden'],
    holds: [{ what: 'can', hand: 'R' }],
    upper: { arms: 'R', back: 0.7 },
    base: { R: ['chest', 0.02, -0.28, 0.72], Rfi: 1.25, Rthumb: [0, 0, 1], Rsw: 0.5, bx: -0.03, bz: -0.06, nx: 0.12, nz: 0.1, Ttl: 0.75 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.Rx += 0.28 * s
      p.Ry += 0.13 * Math.cos(c.u * TAU * 2)
      p.by -= 0.16 * s
      p.ny -= 0.08 * s
      p.hx -= 0.025 * s
    },
  }),
  act('water-short', 'משקים בקצרות', 'field', 3.6, {
    tags: ['garden'],
    holds: [{ what: 'can', hand: 'R' }],
    upper: { arms: 'R', back: 0.7 },
    base: { R: ['chest', 0.02, -0.72, 0.64], Rfi: 1.25, Rwt: 0.1, Rthumb: [0, 0, 1], bx: 0.2, by: 0.1, nx: 0.16 },
    // (one plant after another: there, a short pour, up, and on)
    play: (p, c) => {
      const [k, q] = [Math.floor(c.u * 4) % 4, frac(c.u * 4)]
      const at = [-0.14, 0.02, 0.17, 0.02]
      const x = mix(at[k], at[(k + 1) % 4], smooth(0.72, 1, q))
      const pours = smooth(0, 0.16, q) * (1 - smooth(0.6, 0.74, q))
      p.Rx += 1.8 * x
      p.Ry += 0.13 * (1 - pours)
      p.by -= 0.9 * x
      p.Ttl = 0.68 * pours
      p.bx += 0.04 * pours
    },
  }),
  act('sweep-wide', 'מטאטאים בקשתות רחבות', 'home', 2.8, {
    tags: ['clean'],
    holds: [{ what: 'broom', hand: 'R' }],
    hits: [0.25],
    base: { Lfi: 1.25, Rfi: 1.25, FLx: 0.05, FRx: 0.05, FLt: 0.3, FRt: 0.3, Ttt: 1, bx: 0.03, nx: 0.12 },
    keys: [
      [0, { grip: [-0.1, 1.18, 0.22], aim: [-0.62, 0, 0.42], by: -0.34, bz: 0.08, hx: -0.05, ny: -0.12, nz: 0.12, FLp: 0.42, FRp: 0 }],
      [0.25, { grip: [-0.07, 1.12, 0.26], aim: [0, 0, 0.72], bz: 0, hx: 0, hy: -0.025, FLp: 0, FRp: 0 }],
      [0.5, { grip: [-0.02, 1.18, 0.22], aim: [0.62, 0, 0.42], by: 0.34, bz: -0.08, hx: 0.05, hy: 0, ny: 0.12, nz: -0.12, FLp: 0, FRp: 0.42 }],
      [0.75, { grip: [-0.07, 1.12, 0.26], aim: [0, 0, 0.72], bz: 0, hx: 0, hy: -0.025, FLp: 0, FRp: 0 }],
    ],
  }),
  act('sweep-short', 'מטאטאים קצר וחזק', 'home', 1, {
    tags: ['clean'],
    holds: [{ what: 'broom', hand: 'R' }],
    hits: [0.2],
    base: { Lfi: 1.25, Rfi: 1.25, FLz: 0.16, FRz: -0.12, FLx: 0.03, FRx: 0.05, FRt: 0.45, hy: -0.04, nx: 0.12, Ttt: 1 },
    keys: [
      [0, { grip: [-0.08, 1.06, 0.2], aim: [0.04, 0, 0.5], bx: 0.2, by: -0.08, hz: -0.02 }],
      [0.4, { grip: [-0.08, 1.02, 0.3], aim: [0.1, 0, 0.84], bx: 0.32, by: 0.1, hz: 0.03 }],
      [0.52, { grip: [-0.08, 1.05, 0.3], aim: [0.1, 0.1, 0.84], Ttt: 0.5, bx: 0.28 }],
      [0.8, { grip: [-0.08, 1.08, 0.2], aim: [0.02, 0.1, 0.52], Ttt: 0.5, bx: 0.19, by: -0.08, hz: -0.02 }],
      [0.94, { Ttt: 1 }],
    ],
  }),
  act('hammer-high', 'דופקים בפטיש בתנופה', 'craft', 1.35, {
    tags: ['fix'],
    holds: [{ what: 'hammer', hand: 'R' }],
    hits: [0.58],
    base: { Lfi: 0.9, Rfi: 1.25, FLz: 0.12, FRz: -0.12, FLx: 0.04, FRx: 0.05, FRt: 0.4, L: ['room', -0.03, 0.88, 0.42], Lwt: 0.7, bx: 0.14, px: 0.06, nx: 0.24, Rsw: 0.35, hy: -0.02 },
    keys: [
      [0, { grip: [-0.13, 0.98, 0.36], aim: [-0.02, 0.94, 0.52], by: 0.02 }],
      [0.32, { grip: [-0.24, 1.4, 0.18], aim: [-0.27, 1.58, 0.08], by: -0.24, bx: 0.04 }],
      [0.42, { grip: [-0.24, 1.42, 0.17], aim: [-0.27, 1.59, 0.05], by: -0.26 }],
      [0.58, { grip: [-0.12, 0.93, 0.4], aim: [0, 0.88, 0.56], by: 0.08, bx: 0.24 }],
      [0.7, { grip: [-0.13, 0.96, 0.38], aim: [-0.02, 0.96, 0.54], by: 0.04 }],
    ],
  }),
  act('hammer-tap', 'דופקים בפטיש בעדינות', 'craft', 0.7, {
    tags: ['fix'],
    holds: [{ what: 'hammer', hand: 'R' }],
    hits: [0.5],
    base: { Lfi: 1.05, Rfi: 1.2, FLz: 0.02, FRz: -0.02, L: ['room', -0.03, 0.9, 0.42], Lwt: 0.7, bx: 0.3, px: 0.12, nx: 0.28, nz: 0.08 },
    keys: [
      [0, { grip: [-0.13, 0.99, 0.37], aim: [-0.03, 0.98, 0.53] }],
      [0.24, { grip: [-0.14, 1.03, 0.35], aim: [-0.06, 1.08, 0.49], by: -0.02 }],
      [0.5, { grip: [-0.12, 0.93, 0.4], aim: [0, 0.88, 0.56], by: 0.01 }],
      [0.62, { grip: [-0.13, 0.96, 0.38], aim: [-0.02, 0.95, 0.54] }],
    ],
  }),
  act('drink-up', 'שותים בלגימה אחת', 'home', 3.4, {
    tags: ['drink'],
    holds: [{ what: 'cup', hand: 'R' }],
    upper: { arms: 'R', back: 0.7 },
    base: { Rfi: 1.25, Rthumb: [0, 1, 0] },
    keys: [
      [0, { R: ['chest', 0.06, -0.62, 0.56], Ttl: 0, Rthumb: [0, 1, 0], nx: 0, bx: 0 }],
      [0.18, { R: ['lips', 0, -0.004, 0], Ttl: 0.7, Rthumb: [0, 0.76, -0.64], nx: -0.24, bx: -0.08, Rsw: 0.7 }],
      [0.44, { R: ['lips', 0, -0.004, 0], Ttl: 1.15, Rthumb: [0, 0.41, -0.91], nx: -0.4, bx: -0.12, Rsw: 0.8 }],
      [0.56, { R: ['chest', 0.1, -0.5, 0.62], Ttl: 0, Rthumb: [0, 1, 0], nx: 0.06, bx: 0.02, Rsw: 0 }],
    ],
  }),
  act('flower', 'מושיטים פרח', 'together', 3.4, {
    tags: ['love'],
    loop: false,
    upper: right,
    mood: 'happy',
    apart: 0.9,
    holds: [{ what: 'flowers', hand: 'R' }],
    base: { Rfi: 1.25, Rthumb: [0, 1, 0.15] },
    keys: [
      [0, { R: ['chest', -0.16, -0.6, 0.46], bx: 0, nx: 0.08 }],
      [0.32, { R: ['chest', -0.1, -0.24, 1.02], bx: 0.08, nx: 0 }],
      [0.76, { R: ['chest', -0.1, -0.24, 1.01], bx: 0.08, nx: 0.02 }],
      [1, { R: ['chest', -0.16, -0.6, 0.46], bx: 0, nx: 0.08 }],
    ],
  }),
  act('flower-bow', 'מושיטים פרח בקידה', 'together', 4.6, {
    tags: ['love'],
    loop: false,
    upper: both,
    mood: 'happy',
    apart: 0.9,
    holds: [{ what: 'flowers', hand: 'R' }],
    base: { Rfi: 1.25, Rthumb: [0.1, 1, 0.35], Ltip: 1.2, Lwt: 0.6, Lfi: 0.12 },
    keys: [
      // (to the heart first, and from there to the other one)
      [0, { R: ['chest', -0.2, -0.3, 0.42], L: ['body', -0.1, 0.72, 0.03], bx: 0, nx: 0.16, nz: 0.12 }],
      [0.36, { R: ['chest', 0, -0.02, 1.08], L: ['body', -0.1, 0.72, 0.03], bx: 0.42, nx: -0.2, nz: 0.18, by: 0.16 }],
      [0.78, { R: ['chest', 0, 0, 1.07], bx: 0.4, nx: -0.2, nz: 0.2, by: 0.16 }],
      [1, { R: ['chest', -0.2, -0.3, 0.42], bx: 0, nx: 0.16, nz: 0.12, by: 0 }],
    ],
  }),
  act('flower-arm', 'מושיטים פרח ביד ישרה', 'together', 3, {
    tags: ['love'],
    loop: false,
    upper: both,
    mood: 'happy',
    apart: 0.9,
    holds: [{ what: 'flowers', hand: 'R' }],
    base: { ...ON_HIP, Rfi: 1.3, Rthumb: [0, 1, 0] },
    keys: [
      [0, { R: ['chest', 0.02, -0.66, 0.4], bx: 0, nx: 0.02, by: -0.1 }],
      [0.2, { R: ['chest', -0.05, 0.02, 1.16], bx: 0.05, nx: -0.03, by: 0.2 }],
      [0.8, { R: ['chest', -0.05, 0.02, 1.15], bx: 0.05, nx: 0.04, by: 0.2 }],
      [1, { R: ['chest', 0.02, -0.66, 0.4], bx: 0, nx: 0.02, by: -0.1 }],
    ],
  }),
]
