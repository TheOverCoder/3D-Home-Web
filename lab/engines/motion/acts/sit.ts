import { act, type Act } from '../act'
import { TAU } from '../math'
import type { Key } from '../pose'

// Sitting, lying, eating, reading; and getting down and up is the mover's own glide between two rests.

const lap = (x = 0, y = 0.6): Key => ({ L: ['thigh', x, y, 0.008], R: ['thigh', x, y, 0.008], Lwt: 1.25, Rwt: 1.25, Lfi: 0.22, Rfi: 0.22 })
export const SIT: Act[] = [
  act('sit', 'יושבים', 'sit', 8, {
    rest: 'chair',
    stays: true,
    base: lap(),
    keys: [
      [0, { bx: 0, by: 0, bz: 0, L: ['thigh', -0.01, 0.62, 0.008], R: ['thigh', -0.01, 0.6, 0.008] }],
      [0.4, { bx: -0.05, by: 0.05, bz: 0.02, L: ['thigh', -0.02, 0.5, 0.008], R: ['thigh', -0.01, 0.58, 0.008] }],
      [0.7, { bx: 0.05, by: -0.04, bz: -0.02, L: ['thigh', -0.01, 0.66, 0.008], R: ['thigh', -0.01, 0.62, 0.008] }],
    ],
  }),
  act('sit-back', 'יושבים בנוח', 'sit', 8, {
    rest: 'chair',
    stays: true,
    base: { ...lap(0.01, 0.35), px: -0.16, bx: 0.0, nx: 0.12, FLz: 0.12, FRz: 0.16, FLx: 0.04, FRx: 0.05, FLkn: 0.12, FRkn: 0.12, Lwt: 1.1, Rwt: 1.1 },
    play: (p, c) => {
      p.bz += 0.015 * Math.sin(c.u * TAU)
    },
  }),
  act('sit-crossed', 'רגל על רגל', 'sit', 7, {
    rest: 'chair',
    stays: true,
    steps: true,
    base: {
      px: -0.04,
      L: ['thigh', -0.02, 0.55, 0.06],
      R: ['thigh', -0.06, 0.7, 0.025],
      Lwt: 1.2,
      Rwt: 1.2,
      Lfi: 0.25,
      Rfi: 0.3,
      FLx: -0.05,
      FLz: 0.0,
      FRx: -0.32,
      FRz: 0.24,
      FRy: 0.27,
      FRp: 0.45,
      FRt: 0.05,
      FRkn: -0.12,
      hx: 0.01,
      pz: 0.03,
      bz: -0.03,
    },
    play: (p, c) => {
      p.FRp += 0.12 * Math.sin(c.t * 1.9) * Math.max(0, Math.sin(c.u * TAU))
    },
  }),
  act('sit-knees', 'יושבים, מרפקים על הברכיים', 'sit', 8, {
    rest: 'chair',
    stays: true,
    base: {
      px: 0.24,
      bx: 0.36,
      nx: -0.32,
      L: ['thigh', -0.1, 1.06, 0.03],
      R: ['thigh', -0.09, 1.02, 0.04],
      Lsw: 0.35,
      Rsw: 0.35,
      Lwt: 0.5,
      Rwt: 0.5,
      Lfi: 0.8,
      Rfi: 0.85,
      FLx: 0.07,
      FRx: 0.07,
      FLkn: 0.18,
      FRkn: 0.18,
    },
    play: (p, c) => {
      p.nx += 0.03 * Math.sin(c.u * TAU)
    },
  }),
  act('sit-talk', 'יושבים ומדברים', 'sit', 5, {
    rest: 'chair',
    stays: true,
    talks: true,
    base: { Lfi: 0.25, Rfi: 0.25, L: ['thigh', -0.01, 0.6, 0.008], Lwt: 1.2 },
    keys: [
      [0, { R: ['chest', 0.0, -0.72, 0.5], Rwt: 0.1, nx: 0, ny: 0.05, by: 0, bx: 0.06 }],
      [0.16, { R: ['chest', 0.18, -0.55, 0.62], Rwt: -0.9, nx: 0.08, nz: 0.05, by: -0.04 }],
      [0.26, { R: ['chest', 0.16, -0.6, 0.6], Rwt: -0.8, nx: -0.03 }],
      [0.42, { R: ['chest', 0.06, -0.42, 0.62], Rwt: -0.3, nx: 0.05, ny: -0.08, bx: 0.1 }],
      [0.54, { R: ['chest', 0.0, -0.55, 0.64], Rwt: 0.2, nx: 0.11 }],
      [0.7, { R: ['chest', 0.24, -0.6, 0.55], Rwt: -1.0, nx: 0.02, nz: -0.06, ny: 0.1, bx: 0.02 }],
      [0.86, { R: ['chest', 0.02, -0.74, 0.48], Rwt: 0.2, nx: 0.06, nz: 0, ny: 0.02 }],
    ],
  }),
  act('floor', 'יושבים על הרצפה', 'sit', 8, {
    rest: 'floor',
    stays: true,
    base: { ...lap(-0.01, 0.8) },
    play: (p, c) => {
      p.bx = 0.04 * Math.sin(c.u * TAU)
      p.bz = 0.03 * Math.sin(c.u * TAU + 1)
    },
  }),
  act('kneel', 'כורעים ברך', 'rest', 6, { rest: 'kneel', stays: true, base: { L: ['thigh', 0, 0.75, 0.01], Lwt: 1.25, Lfi: 0.25, Rfw: 0.1 } }),
  act('squat', 'יושבים בשפיפה', 'rest', 6, { rest: 'squat', stays: true, base: { L: ['room', 0.0, 0.42, 0.26], R: ['room', 0.01, 0.4, 0.24], Lwt: 0.8, Rwt: 0.8, Lfi: 0.6, Rfi: 0.6 } }),
  act('lie', 'שוכבים', 'rest', 9, {
    rest: 'lie',
    stays: true,
    base: { R: ['body', 0.25, 0.42, 0.02], L: ['body', -0.1, 0.5, 0.05], Lpalm: [-0.2, -1, 0], Rpalm: [0.2, -1, 0], Lfi: 0.25, Rfi: 0.25 },
  }),
  act('sleep', 'ישנים', 'rest', 9, {
    rest: 'lie',
    stays: true,
    mood: 'sleep',
    base: { R: ['body', 0.3, 0.4, 0.02], Rpalm: [0.2, -1, 0], Rfi: 0.3, Lout: 0.45, Lel: 0.5, Lwt: -0.7, Lfi: 0.6, ny: 0.35, nz: 0.05, FLkn: 0.25, FLt: 0.4 },
    play: (p, c) => {
      p.bx -= 0.03 * Math.sin(c.t * 1.3)
    },
  }),
  act('hands-behind', 'שוכבים ידיים מאחורי הראש', 'rest', 9, {
    rest: 'lie',
    stays: true,
    base: { L: ['head', 0.05, 0.09, -0.115], R: ['head', 0.05, 0.06, -0.115], Ltip: 1, Rtip: 1, Lsw: 1.5, Rsw: 1.5, Lfi: 0.4, Rfi: 0.4, nx: 0.22 },
  }),
  // at the table, and with something in the hand
  act('eat', 'אוכלים', 'home', 3.6, {
    upper: { arms: 'both', back: 0.4 },
    base: { L: ['chest', -0.12, -0.72, 0.42], Lwt: 1.1, Lfi: 0.5, Rfi: 0.95 },
    keys: [
      [0, { R: ['chest', -0.1, -0.6, 0.55], Rwt: 0.4, nx: 0.12, bx: 0.03 }],
      [0.18, { R: ['head', 0.03, 0.02, 0.19], Rwt: 0.3, Rtip: 1.4, nx: 0.12, bx: 0.07, Rsw: 0.25 }],
      [0.26, { R: ['head', 0.03, 0.025, 0.17], Rtip: 1.4, nx: 0.05 }],
      [0.34, { R: ['head', 0.04, -0.03, 0.24], Rtip: 1.4, nx: 0.0, Rsw: 0.2 }],
      [0.5, { R: ['chest', -0.1, -0.6, 0.55], Rtip: 1, nx: 0.06, bx: 0, Rsw: 0 }],
    ],
    play: (p, c) => {
      // chewing goes on after the bite
      if (c.u > 0.4) p.nx += 0.012 * Math.sin(c.t * 9)
    },
  }),
  act('drink', 'שותים', 'home', 3.8, {
    holds: [{ what: 'cup', hand: 'R' }],
    upper: { arms: 'R', back: 0.6 },
    base: { Rfi: 1.25, Rwt: 0 },
    keys: [
      [0, { R: ['chest', -0.08, -0.6, 0.58], Ttl: 0, nx: 0.05, bx: 0 }],
      [0.24, { R: ['head', 0.055, -0.0, 0.18], Ttl: 0.25, nx: 0.02, Rsw: 0.25 }],
      [0.36, { R: ['head', 0.055, 0.02, 0.17], Ttl: 0.75, nx: -0.2, bx: -0.04, Rsw: 0.4 }],
      [0.52, { R: ['head', 0.055, 0.03, 0.17], Ttl: 0.95, nx: -0.24, bx: -0.05, Rsw: 0.45 }],
      [0.62, { R: ['head', 0.055, -0.0, 0.19], Ttl: 0.1, nx: 0.0, bx: 0, Rsw: 0.2 }],
      [0.82, { R: ['chest', -0.08, -0.6, 0.58], Ttl: 0, nx: 0.05, Rsw: 0 }],
    ],
  }),
  act('read', 'קוראים ספר', 'home', 7, {
    holds: [{ what: 'book', hand: 'both' }],
    upper: { arms: 'both', back: 0.6 },
    base: { L: ['chest', -0.13, -0.46, 0.55], R: ['chest', -0.13, -0.46, 0.55], Lthumb: [0, 1, 0.25], Rthumb: [0, 1, 0.25], Lfi: 0.8, Rfi: 0.8, nx: 0.3, bx: 0.05 },
    keys: [
      [0, { ny: 0.07, R: ['chest', -0.13, -0.46, 0.55] }],
      [0.4, { ny: -0.07 }],
      [0.44, { ny: 0.07 }],
      [0.78, { ny: -0.07, R: ['chest', -0.13, -0.46, 0.55] }],
      [0.84, { R: ['chest', -0.1, -0.36, 0.57], ny: -0.05 }],
      [0.92, { R: ['chest', -0.38, -0.4, 0.56], ny: 0.02 }],
    ],
  }),
  act('write', 'כותבים', 'home', 2.6, {
    rest: 'chair',
    stays: true,
    holds: [{ what: 'pencil', hand: 'R' }],
    base: { px: 0.18, bx: 0.2, nx: 0.24, L: ['room', 0.02, 0.775, 0.0], Lwt: 1.45, Lfi: 0.2, Rfi: 1.2, Rthumb: [0.5, -0.8, 0.5], Rsw: 0.35, Rw: 1, Rs: 1 },
    play: (p, c) => {
      // a line from side to side, small loops on the way, and back
      const go = c.u < 0.86 ? c.u / 0.86 : 1 - (c.u - 0.86) / 0.14
      p.Rx = 0.06 - 0.02 + 0.13 * go - 0.02
      p.Rx = 0.16 - 0.14 * (1 - go) - 0.0
      p.Ry = 0.795 + (c.u > 0.86 ? 0.02 * Math.sin(((c.u - 0.86) / 0.14) * Math.PI) : 0.004 * Math.sin(c.t * 19))
      p.Rz = 0.02 + 0.008 * Math.sin(c.t * 16)
      p.ny = -0.05 - 0.05 * go
    },
  }),
  act('type', 'מקלידים', 'home', 2.4, {
    rest: 'chair',
    stays: true,
    base: { px: 0.06, bx: 0.12, nx: 0.12, Lwt: 1.45, Rwt: 1.45, Lw: 1, Rw: 1, Ls: 1, Rs: 1, Lx: 0.03, Rx: 0.03, Lz: 0.03, Rz: 0.03 },
    play: (p, c) => {
      p.Ly = 0.8 + 0.006 * Math.sin(c.t * 21)
      p.Ry = 0.8 + 0.006 * Math.sin(c.t * 17 + 1)
      p.Lx += 0.012 * Math.sin(c.t * 3.1)
      p.Rx += 0.014 * Math.sin(c.t * 2.7)
      p.Lfi = 0.5 + 0.12 * Math.sin(c.t * 23)
      p.Rfi = 0.5 + 0.12 * Math.sin(c.t * 19)
    },
  }),
  act('drive', 'נוהגים', 'go', 6, {
    rest: 'chair',
    stays: true,
    base: { px: -0.12, bx: 0.02, FLz: 0.14, FRz: 0.2, FLp: -0.3, FRp: -0.35, Lfi: 1.25, Rfi: 1.25, Lw: 1, Rw: 1, Ls: 2, Rs: 2, Ldk: 1, Rdk: 1, Ldw: 1, Rdw: 1 },
    play: (p, c) => {
      // hands at nine and three of a wheel, that turns a little this way and that
      const a = 0.42 * Math.sin(c.u * TAU) * Math.sin(c.u * TAU * 0.5 + c.own[4]) + 0.05 * Math.sin(c.t * 2.2)
      const [s, k] = [Math.sin(a), Math.cos(a)]
      const r = 0.36
      p.Lx = -0.34 + r * k
      p.Rx = -0.34 + r * k
      p.Ly = -0.42 + r * s * 0.9
      p.Ry = -0.42 - r * s * 0.9
      p.Lz = 0.74 + r * s * 0.35
      p.Rz = 0.74 - r * s * 0.35
      p.Ldx = -s
      p.Ldy = k
      p.Ldz = 0.35 * k
      p.Rdx = -s
      p.Rdy = k
      p.Rdz = 0.35 * k
      p.bz = -0.05 * a
      p.ny = 0.25 * a
      p.hy += 0.003 * Math.sin(c.t * 17)
    },
  }),
  act('ride', 'רוכבים', 'go', 0.8, {
    rest: 'saddle',
    stays: true,
    vary: 0.05,
    base: {
      Lfi: 1.25,
      Rfi: 1.25,
      L: ['chest', -0.18, -0.74, 0.5],
      R: ['chest', -0.18, -0.74, 0.5],
      Lthumb: [0, 0.9, 0.4],
      Rthumb: [0, 0.9, 0.4],
      FLx: 0.2,
      FRx: 0.2,
      FLy: 0.3,
      FRy: 0.3,
      FLz: 0.08,
      FRz: 0.08,
      FLp: -0.2,
      FRp: -0.2,
      FLt: 0.1,
      FRt: 0.1,
    },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.hy = 0.018 * s
      p.px = 0.05 * Math.sin(c.u * TAU - 0.7)
      p.bx = -0.05 * Math.sin(c.u * TAU - 1.1)
      p.nx = 0.03 * Math.sin(c.u * TAU - 1.8)
      p.Ly += 0.02 * s
      p.Ry += 0.02 * s
    },
  }),
]
