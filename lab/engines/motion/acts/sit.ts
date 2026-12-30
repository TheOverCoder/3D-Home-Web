import { act, type Act } from '../act'
import { TAU } from '../math'
import type { Key } from '../pose'
import { B, type Figure } from '../figure'

// Sitting, lying, eating, reading; and getting down and up is the mover's own glide between two rests.

/** half the way from shoulder to shoulder (against the middle body) */
const WIDE = (f: Figure) => f.off[B.armL * 3]
const lap = (x = 0, y = 0.6): Key => ({ L: ['thigh', x, y, 0.008], R: ['thigh', x, y, 0.008], Lwt: 1.25, Rwt: 1.25, Lfi: 0.22, Rfi: 0.22 })
export const SIT: Act[] = [
  act('sit', 'יושבים', 'sit', 8, {
    tags: ['rest'],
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
    tags: ['rest'],
    rest: 'chair',
    stays: true,
    base: { ...lap(0.01, 0.35), px: -0.16, bx: 0.0, nx: 0.12, FLz: 0.12, FRz: 0.16, FLx: 0.04, FRx: 0.05, FLkn: 0.12, FRkn: 0.12, Lwt: 1.1, Rwt: 1.1 },
    play: (p, c) => {
      p.bz += 0.015 * Math.sin(c.u * TAU)
    },
  }),
  act('sit-crossed', 'רגל על רגל', 'sit', 7, {
    tags: ['rest'],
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
    tags: ['rest'],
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
    tags: ['friends'],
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
    tags: ['rest'],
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
    tags: ['rest'],
    rest: 'lie',
    stays: true,
    base: { R: ['body', 0.25, 0.42, 0.02], L: ['body', -0.1, 0.5, 0.05], Lpalm: [-0.2, -1, 0], Rpalm: [0.2, -1, 0], Lfi: 0.25, Rfi: 0.25 },
  }),
  act('sleep', 'ישנים', 'rest', 9, {
    tags: ['rest', 'all'],
    rest: 'lie',
    stays: true,
    mood: 'sleep',
    base: { R: ['body', 0.3, 0.4, 0.02], Rpalm: [0.2, -1, 0], Rfi: 0.3, Lout: 0.45, Lel: 0.5, Lwt: -0.7, Lfi: 0.6, ny: 0.35, nz: 0.05, FLkn: 0.25, FLt: 0.4 },
    play: (p, c) => {
      p.bx -= 0.03 * Math.sin(c.t * 1.3)
    },
  }),
  act('hands-behind', 'שוכבים ידיים מאחורי הראש', 'rest', 9, {
    tags: ['rest'],
    rest: 'lie',
    stays: true,
    base: { L: ['head', 0.05, 0.09, -0.115], R: ['head', 0.05, 0.06, -0.115], Ltip: 1, Rtip: 1, Lsw: 1.5, Rsw: 1.5, Lfi: 0.4, Rfi: 0.4, nx: 0.22 },
  }),
  // at the table, and with something in the hand
  act('eat', 'אוכלים', 'home', 3.6, {
    tags: ['food', 'all'],
    upper: { arms: 'both', back: 0.4 },
    holds: [
      { what: 'teaspoon', hand: 'R' },
      { what: 'plate', hand: 'L' },
    ],
    base: { L: ['chest', -0.2, -0.62, 0.46], Lpalm: [0, 1, 0], Lfi: 0.2, Rfi: 1.2, Rthumb: [0.85, -0.25, 0.1] },
    keys: [
      [0, { R: ['chest', -0.22, -0.42, 0.58], Rthumb: [0.75, -0.6, 0.2], nx: 0.16, bx: 0.05 }],
      [0.1, { R: ['chest', -0.18, -0.4, 0.58], Rthumb: [0.85, -0.2, 0.1] }],
      [0.24, { R: ['head', 0.13, -0.0, 0.2], Rthumb: [0.96, 0.05, -0.2], nx: 0.1, bx: 0.08, Rsw: 0.3 }],
      [0.32, { R: ['head', 0.125, 0.005, 0.175], nx: 0.04 }],
      [0.42, { R: ['head', 0.15, -0.05, 0.26], nx: 0.0, Rsw: 0.2 }],
      [0.58, { R: ['chest', -0.16, -0.38, 0.58], Rthumb: [0.8, -0.4, 0.2], nx: 0.08, bx: 0.02, Rsw: 0 }],
    ],
    play: (p, c) => {
      // chewing goes on after the bite
      if (c.u > 0.4) p.nx += 0.012 * Math.sin(c.t * 9)
    },
  }),
  act('drink', 'שותים', 'home', 3.8, {
    tags: ['drink', 'all'],
    holds: [{ what: 'cup', hand: 'R' }],
    upper: { arms: 'R', back: 0.6 },
    base: { Rfi: 1.25, Rthumb: [0, 1, 0] },
    keys: [
      // (the edge to the lower lip; the hand tips as the cup does)
      [0, { R: ['chest', -0.08, -0.6, 0.58], Ttl: 0, Rthumb: [0, 1, 0], nx: 0.05, bx: 0 }],
      [0.24, { R: ['lips', 0, -0.004, 0.012], Ttl: 0.25, Rthumb: [0, 1, -0.25], nx: 0.02, Rsw: 0.25 }],
      [0.36, { R: ['lips', 0, -0.004, 0], Ttl: 0.75, Rthumb: [0, 0.73, -0.68], nx: -0.2, bx: -0.04, Rsw: 0.4 }],
      [0.52, { R: ['lips', 0, -0.004, 0], Ttl: 0.95, Rthumb: [0, 0.58, -0.81], nx: -0.24, bx: -0.05, Rsw: 0.45 }],
      [0.62, { R: ['lips', 0, -0.012, 0.03], Ttl: 0.1, Rthumb: [0, 1, 0], nx: 0.0, bx: 0, Rsw: 0.2 }],
      [0.82, { R: ['chest', -0.08, -0.6, 0.58], Ttl: 0, nx: 0.05, Rsw: 0 }],
    ],
  }),
  act('read', 'קוראים ספר', 'home', 7, {
    tags: ['read', 'rest'],
    holds: [{ what: 'book', hand: 'both' }],
    upper: { arms: 'both', back: 0.6 },
    base: { L: ['chest', -0.13, -0.46, 0.55], R: ['chest', -0.13, -0.46, 0.55], Lthumb: [0, 1, 0.25], Rthumb: [0, 1, 0.25], Lfi: 0.8, Rfi: 0.8, nx: 0.3, bx: 0.05 },
    keys: [
      [0, { ny: 0.07, Rfi: 0.8, Rthumb: [0, 1, 0.25], Rsw: 0 }],
      [0.4, { ny: -0.07 }],
      [0.44, { ny: 0.07 }],
      // (a leaf is turned by the fingers and the wrist: the book stays in both hands)
      [0.78, { ny: -0.07, Rfi: 0.8, Rthumb: [0, 1, 0.25], Rsw: 0 }],
      [0.84, { Rfi: 0.1, Rthumb: [-0.35, 0.95, 0.3], Rsw: 0.35, ny: -0.05 }],
      [0.92, { Rfi: 1.1, Rthumb: [0.7, 0.7, 0.2], Rsw: 0.45, ny: 0.02 }],
    ],
  }),
  act('write', 'כותבים', 'home', 2.6, {
    tags: ['read'],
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
    tags: ['phone', 'read'],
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
    tags: ['work'],
    rest: 'chair',
    stays: true,
    holds: [{ what: 'wheel', hand: 'both' }],
    base: { px: -0.12, bx: 0.02, FLz: 0.14, FRz: 0.2, FLp: -0.3, FRp: -0.35, Lfi: 1.25, Rfi: 1.25, Lw: 1, Rw: 1, Ls: 2, Rs: 2, Ldk: 1, Rdk: 1, Ldw: 1, Rdw: 1 },
    play: (p, c) => {
      // hands at nine and three of a wheel, that turns a little this way and that
      const a = 0.42 * Math.sin(c.u * TAU) * Math.sin(c.u * TAU * 0.5 + c.own[4]) + 0.05 * Math.sin(c.t * 2.2)
      const [s, k] = [Math.sin(a), Math.cos(a)]
      // (half the wheel, in arms: as large as it is made for them)
      const r = (0.18 * Math.min(1.12, Math.max(0.7, c.f.tall))) / c.f.tall / c.f.arm
      const x = -WIDE(c.f) / c.f.arm
      p.Lx = p.Rx = x + r * k
      p.Ly = -0.44 + r * s * 0.81
      p.Ry = -0.44 - r * s * 0.81
      p.Lz = 0.74 + r * s * 0.58
      p.Rz = 0.74 - r * s * 0.58
      p.Ldx = -s
      p.Ldy = k * 0.81
      p.Ldz = 0.58 * k
      p.Rdx = -s
      p.Rdy = k * 0.81
      p.Rdz = 0.58 * k
      p.bz = -0.05 * a
      p.ny = 0.25 * a
      p.hy += 0.003 * Math.sin(c.t * 17)
    },
  }),
  act('ride', 'רוכבים', 'go', 0.8, {
    tags: ['animals', 'sport'],
    rest: 'saddle',
    stays: true,
    vary: 0.05,
    holds: [{ what: 'reins', hand: 'both' }],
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
  act('swing-legs', 'מנדנדים רגליים', 'sit', 2.2, {
    tags: ['rest', 'play'],
    rest: 'chair',
    stays: true,
    seat: 0.66,
    steps: true,
    mood: 'happy',
    base: { L: ['thigh', 0.13, 0.12, 0.03], R: ['thigh', 0.13, 0.12, 0.03], Lpalm: [0, -1, 0], Rpalm: [0, -1, 0], Lfi: 0.9, Rfi: 0.9, bx: 0.04, nx: -0.02, FLz: 0.12, FRz: 0.12 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.FLy += 0.07 + 0.05 * Math.max(0, s)
      p.FRy += 0.07 + 0.05 * Math.max(0, -s)
      p.FLz += 0.15 * s
      p.FRz -= 0.15 * s
      p.FLp = 0.25 - 0.3 * s
      p.FRp = 0.25 + 0.3 * s
      p.bz = 0.03 * Math.sin(c.u * TAU + 0.6)
      p.nz = 0.07 * Math.sin(c.t * 0.8 + c.own[2] * 6)
      p.ny = 0.25 * Math.sin(c.t * 0.5 + c.own[3] * 6)
    },
  }),
  act('cat-lap', 'מלטפים חתול על הברכיים', 'sit', 2.8, {
    tags: ['animals', 'rest'],
    rest: 'chair',
    stays: true,
    mood: 'happy',
    // (a hand under its chest, the other from its head to its tail)
    base: { L: ['thigh', -0.02, 0.86, 0.1], Lpalm: [-0.75, -0.35, 0], Lfi: 0.4, Rfi: 0.22, Rpalm: [0.15, -1, 0], nx: 0.34, ny: 0.1, bx: 0.08 },
    keys: [
      [0, { R: ['thigh', -0.1, 0.94, 0.15] }],
      [0.12, { R: ['thigh', -0.1, 0.9, 0.14] }],
      [0.6, { R: ['thigh', -0.08, 0.4, 0.14] }],
      [0.72, { R: ['thigh', -0.08, 0.38, 0.19] }],
      [0.88, { R: ['thigh', -0.1, 0.8, 0.22], nz: 0.08 }],
    ],
    play: (p, c) => {
      p.nz += 0.07 * Math.sin(c.t * 0.7)
      p.nx += 0.02 * Math.sin(c.u * TAU)
    },
  }),
  act('bite', 'נוגסים ואוכלים', 'home', 4.2, {
    tags: ['food'],
    upper: { arms: 'R', back: 0.6 },
    holds: [{ what: 'apple', hand: 'R' }],
    base: { Rfi: 0.68 },
    keys: [
      // (the thumb's side to the face, the palm aside: the fingers are not before the nose)
      [0, { R: ['chest', 0.0, -0.55, 0.5], Rthumb: [-0.2, 0.7, -0.6], nx: 0.04, bx: 0 }],
      [0.2, { R: ['lips', 0, -0.008, 0.03], Rinto: [0, 0.28, -0.96], nx: 0.1, bx: 0.05, Rsw: -0.3 }],
      [0.27, { R: ['lips', 0, -0.003, -0.006], nx: 0.02 }],
      [0.33, { R: ['lips', 0.02, -0.05, 0.05], Rinto: [0, 0.36, -0.93], nx: -0.1, nz: 0.05 }],
      [0.5, { R: ['chest', 0.0, -0.55, 0.5], Rthumb: [-0.2, 0.7, -0.6], nx: 0.02, nz: 0, bx: 0, Rsw: 0 }],
    ],
    play: (p, c) => {
      if (c.u > 0.38) p.nx += 0.014 * Math.sin(c.t * 8.5)
    },
  }),
  act('tea', 'שותים תה חם', 'home', 7, {
    tags: ['drink', 'rest'],
    upper: { arms: 'both', back: 0.6 },
    mood: 'happy',
    holds: [{ what: 'cup', hand: 'R' }],
    base: { Rfi: 1.25, Rthumb: [0, 1, 0], Lfi: 0.75, Lpalm: [-0.9, 0.1, 0.1] },
    keys: [
      // both hands warm on it; a breath over it, a sip, and a look far off
      [0, { R: ['chest', -0.18, -0.42, 0.52], L: ['other', -0.045, 0, 0.015], Ttl: 0, nx: 0.1, bx: 0.02 }],
      [0.2, { R: ['lips', 0, -0.03, 0.06], L: ['other', -0.045, 0, 0.015], nx: 0.18, bx: 0.05 }],
      [0.32, { R: ['lips', 0, -0.026, 0.055], Rthumb: [0, 1, 0], nx: 0.13 }],
      [0.4, { R: ['lips', 0, -0.004, 0.01], L: ['other', -0.045, 0, 0.015], Ttl: 0.3, Rthumb: [0, 1, -0.3], nx: 0.0, Rsw: 0.25, Lsw: 0.2 }],
      [0.48, { R: ['lips', 0, -0.004, 0], Ttl: 0.7, Rthumb: [0, 0.76, -0.64], nx: -0.14, bx: -0.03, Rsw: 0.4, Lsw: 0.3 }],
      [0.56, { R: ['lips', 0, -0.008, 0.02], Ttl: 0.15, Rthumb: [0, 1, 0], nx: 0.0 }],
      [0.7, { R: ['chest', -0.18, -0.42, 0.52], L: ['other', -0.045, 0, 0.015], Ttl: 0, nx: -0.06, ny: 0.2, bx: -0.03, Rsw: 0, Lsw: 0 }],
      [0.9, { ny: 0.16, nx: -0.04 }],
    ],
  }),
  act('read-letter', 'קוראים מכתב', 'home', 6, {
    tags: ['read'],
    upper: { arms: 'both', back: 0.6 },
    holds: [{ what: 'letter', hand: 'R' }],
    base: { R: ['chest', -0.18, -0.36, 0.6], Rpalm: [0.1, 0.3, -1], Rfi: 0.8, L: ['chest', -0.2, -0.4, 0.58], Lpalm: [-0.6, 0.2, -0.8], Lfi: 0.8, nx: 0.24 },
    play: (p, c) => {
      // from line to line, lower and lower
      const line = c.u * 5
      p.ny = 0.09 - 0.18 * (line - Math.floor(line))
      p.nx += 0.07 * c.u
    },
  }),
  act('phone', 'מביטים בטלפון', 'home', 4.4, {
    tags: ['phone'],
    upper: { arms: 'both', back: 0.7 },
    holds: [{ what: 'phone', hand: 'R' }],
    base: { R: ['chest', -0.16, -0.38, 0.56], Rpalm: [0.18, 0.5, -1], Rfi: 0.75, nx: 0.32, bx: 0.03 },
    play: (p, c) => {
      // (the thumb goes up the glass, and a smile now and then)
      p.Rfi += 0.14 * Math.max(0, Math.sin(c.t * 5)) * (Math.sin(c.t * 0.8) > -0.2 ? 1 : 0)
      p.nz = 0.05 * Math.sin(c.u * TAU)
      // (one has the other arm across, one lets it hang; one holds it high, one low and far)
      const [a, b] = [c.own[5], c.own[2]]
      const over = Math.min(1, Math.max(0, a * 3 - 1))
      p.Lfw = 0.05 + 0.2 * over
      p.Lel = 0.2 + 1.35 * over
      p.Ltw = -0.5 * over
      p.nx += 0.16 * (0.5 - b)
      p.by += 0.3 * (c.own[7] - 0.5)
      p.Ry = p.Ry2 = -0.46 + 0.2 * b + 0.015 * Math.sin(c.t * 5)
    },
  }),
  act('phone-call', 'מדברים בטלפון', 'talk', 5.4, {
    tags: ['phone', 'friends'],
    upper: { arms: 'both', back: 0.7 },
    talks: true,
    holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
    base: { R: ['head', 0.128, 0.045, 0.034], Rpalm: [1, 0.05, -0.15], Rfi: 0.75, Rsw: 0.05, nz: -0.1, Lfi: 0.25 },
    keys: [
      [0, { L: ['chest', 0.0, -0.75, 0.46], Lwt: 0.2, nx: 0.02, ny: 0.05 }],
      [0.18, { L: ['chest', 0.2, -0.55, 0.62], Lwt: -0.8, nx: 0.08, bx: 0.03 }],
      [0.3, { L: ['chest', 0.16, -0.62, 0.6], nx: -0.02 }],
      [0.5, { L: ['chest', 0.05, -0.5, 0.6], Lwt: -0.2, ny: -0.12, nx: 0.05 }],
      [0.62, { L: ['chest', 0.02, -0.62, 0.62], Lwt: 0.2, nx: 0.1 }],
      [0.8, { L: ['body', 0.2, 0.35, 0.03], Lwt: 0.5, ny: 0.1, nx: 0, bx: 0 }],
    ],
  }),
  act('photo', 'מצלמים', 'home', 4.6, {
    tags: ['art'],
    upper: { arms: 'both', back: 0.6 },
    holds: [{ what: 'camera', hand: 'both' }],
    hits: [0.52],
    base: { Lthumb: [-0.5, 0.75, -0.1], Rthumb: [0.5, 0.75, -0.1], Lfi: 0.95, Rfi: 0.95, Lsw: 0.25, Rsw: 0.35 },
    keys: [
      // (up to the eye, a little to a side, still, and a look at what came out)
      [0, { L: ['chest', 0, -0.4, 0.5], R: ['chest', 0, -0.4, 0.5], nx: 0.3, bx: 0 }],
      [0.24, { L: ['chest', 0, 0.36, 0.42], R: ['chest', 0, 0.36, 0.42], nx: 0.02, bx: 0.02, nz: 0.04, by: 0.06 }],
      [0.4, { bz: 0.06, by: -0.02, hy: -0.02 }],
      [0.52, { Rfi: 1.15 }],
      [0.58, { L: ['chest', 0, 0.36, 0.42], R: ['chest', 0, 0.36, 0.42], Rfi: 0.9, nx: 0.02, bz: 0.05, nz: 0.04, hy: -0.02 }],
      [0.78, { L: ['chest', 0, -0.4, 0.5], R: ['chest', 0, -0.4, 0.5], nx: 0.32, bz: 0, nz: 0, hy: 0, by: 0 }],
    ],
  }),
  act('smell', 'מריחים פרחים', 'feel', 5, {
    tags: ['garden'],
    upper: { arms: 'both', back: 0.6 },
    mood: 'happy',
    holds: [{ what: 'flowers', hand: 'R' }],
    base: { Rthumb: [0.05, 1, -0.1], Rfi: 1.25, Lfi: 0.9, Lthumb: [0, 1, 0], L: ['chest', -0.34, -0.5, 0.46] },
    keys: [
      [0, { R: ['chest', -0.24, -0.46, 0.5], nx: 0.1, bx: 0 }],
      [0.24, { R: ['chest', -0.3, -0.2, 0.44], L: ['chest', -0.34, -0.28, 0.42], nx: 0.3, bx: 0.1 }],
      [0.46, { R: ['chest', -0.3, -0.2, 0.44], L: ['chest', -0.34, -0.28, 0.42], nx: 0.16, bx: -0.05, nz: 0.06 }],
      [0.62, { R: ['chest', -0.26, -0.36, 0.5], L: ['chest', -0.34, -0.42, 0.46], nx: -0.16, bx: -0.06, nz: 0.12 }],
      [0.8, { nx: -0.08, nz: 0.1 }],
    ],
    // (as far before a child's large face as before a grown one's: ./work.ts, `big`)
    play: (p, c) => {
      const out = 0.05 + (0.14 * Math.max(0, c.f.head - c.f.k)) / c.f.arm
      p.Rz += out
      p.Lz += out
    },
  }),
  act('pick-flower', 'קוטפים פרח', 'field', 3.4, {
    tags: ['garden'],
    loop: false,
    next: 'smell',
    hits: [0.42],
    holds: [{ what: 'flowers', hand: 'R', from: 0.42 }],
    base: { Rthumb: [0, 1, 0.1], Rfi: 0.4, Lwt: 1.1, Lfi: 0.4, FLz: 0.12, FRz: -0.1 },
    keys: [
      [0, { R: ['room', 0.12, 0.8, 0.3], L: 0, bx: 0.1, px: 0, hy: 0, hz: 0, nx: 0.2, Rfi: 0.3 }],
      [0.32, { R: ['room', 0.02, 0.24, 0.5], L: ['thigh', 0, 0.8, 0.012], bx: 0.5, px: 0.36, hy: -0.32, hz: -0.14, nx: -0.05 }],
      [0.42, { R: ['room', 0.02, 0.22, 0.5], Rfi: 1.25, bx: 0.52, px: 0.37, hy: -0.33, hz: -0.14 }],
      [0.52, { R: ['room', 0.02, 0.32, 0.47], L: ['thigh', 0, 0.8, 0.012], bx: 0.46, px: 0.32, hy: -0.28 }],
      [1, { R: ['room', -0.02, 1.05, 0.34], L: 0, bx: 0, px: 0, hy: 0, hz: 0, nx: 0.12, Rfi: 1.25 }],
    ],
  }),
  act('guitar', 'מנגנים בגיטרה', 'craft', 2.4, {
    tags: ['music'],
    upper: { arms: 'both', back: 0.6 },
    mood: 'happy',
    vary: 0.03,
    holds: [{ what: 'guitar', hand: 'L' }],
    // (its neck in the one hand, up and aside; the other goes over the strings)
    base: { Ttw: 1, Tts: 1, grip: [0.36, -0.2, 0.27], aim: [-0.2, -0.38, 0.25], Lfi: 1.05, Rfi: 0.4, Rsw: 0.9, Lsw: 0.1, nx: 0.16, ny: 0.22, bx: 0.05 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU * 2)
      p.Rwf = 0.28 * s
      p.Rfi += 0.1 * s
      // another chord now and then
      const chord = Math.floor(c.u * 2) + c.n * 2
      p.Lfi += 0.12 * Math.sin(chord * 2.1)
      p.nz = 0.07 * Math.sin(c.u * TAU)
      p.nx += 0.05 * Math.sin(c.u * TAU * 2 + 0.5)
      p.bz = 0.035 * Math.sin(c.u * TAU)
    },
  }),
  act('toss', 'זורקים ותופסים כדור', 'dance', 1.3, {
    tags: ['play', 'sport'],
    holds: [{ what: 'ball', hand: 'both' }],
    mood: 'laugh',
    vary: 0.03,
    hits: [0.86],
    // (it leaves the hands at the top of their way, and is back as they come to meet it)
    lifts: (u) => (u > 0.3 && u < 0.84 ? 0.85 * (1 - ((u - 0.57) / 0.27) ** 2) : 0),
    base: { Lthumb: [0.6, 0.7, 0.2], Rthumb: [-0.6, 0.7, 0.2], Lfi: 0.4, Rfi: 0.4 },
    keys: [
      [0, { L: ['chest', 0, -0.62, 0.6], R: ['chest', 0, -0.62, 0.6], hy: -0.06, nx: -0.02, bx: 0.08, px: 0.04 }],
      [0.3, { L: ['chest', 0, -0.05, 0.72], R: ['chest', 0, -0.05, 0.72], hy: 0.0, nx: -0.3, bx: -0.08, px: 0 }],
      [0.57, { L: ['chest', 0, -0.2, 0.66], R: ['chest', 0, -0.2, 0.66], nx: -0.42 }],
      [0.84, { L: ['chest', 0, -0.05, 0.72], R: ['chest', 0, -0.05, 0.72], nx: -0.2, bx: -0.03 }],
    ],
  }),
]
