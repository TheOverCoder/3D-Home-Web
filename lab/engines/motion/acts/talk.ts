import { act, type Act } from '../act'
import { smooth, TAU } from '../math'

// What hands and heads say. Each goes over standing, sitting and walking.

const both = { arms: 'both', back: 0.8 } as const
const right = { arms: 'R', back: 0.6 } as const

export const TALK: Act[] = [
  act('talk', 'מדברים', 'talk', 5.2, {
    tags: ['friends'],
    upper: both,
    talks: true,
    base: { Lfi: 0.25, Rfi: 0.25, Lwt: -0.5, Rwt: -0.5 },
    keys: [
      [0, { L: ['chest', 0.02, -0.72, 0.5], R: ['chest', 0.0, -0.7, 0.52], Lwt: 0.1, Rwt: 0.1, nx: 0, ny: 0.05, nz: 0, by: 0 }],
      [0.13, { L: ['chest', 0.2, -0.6, 0.62], R: ['chest', 0.18, -0.62, 0.62], Lwt: -0.9, Rwt: -0.8, nx: 0.08, nz: 0.05, bx: 0.03, by: 0.03 }],
      [0.2, { L: ['chest', 0.2, -0.66, 0.6], R: ['chest', 0.18, -0.68, 0.6], nx: -0.03 }],
      [0.32, { L: ['chest', 0.0, -0.74, 0.46], R: ['chest', 0.1, -0.42, 0.62], Rwt: -0.4, Rfi: 0.6, Lwt: 0.2, nx: 0.05, ny: -0.08, by: 0.05 }],
      [0.42, { R: ['chest', 0.02, -0.52, 0.66], Rwt: 0.2, nx: 0.11, ny: -0.08 }],
      [0.5, { R: ['chest', 0.1, -0.44, 0.62], Rwt: -0.2, nx: 0 }],
      [0.62, { L: ['chest', 0.1, -0.46, 0.6], R: ['chest', 0.0, -0.74, 0.46], Lwt: -0.6, Rwt: 0.2, Lfi: 0.2, Rfi: 0.3, ny: 0.12, nz: -0.05, by: -0.05 }],
      [0.72, { L: ['chest', 0.28, -0.55, 0.62], Lwt: -1.0, nx: 0.07, ny: 0.1 }],
      [0.84, { L: ['chest', 0.02, -0.7, 0.5], R: ['chest', 0.02, -0.7, 0.5], Lwt: 0.2, Rwt: 0.1, nx: -0.02, ny: 0, nz: 0 }],
    ],
  }),
  act('explain', 'מסבירים', 'talk', 4.6, {
    tags: ['friends', 'read'],
    upper: both,
    talks: true,
    base: { Lfi: 0.15, Rfi: 0.15 },
    keys: [
      // so big; from here to here; and that is all
      [0, { L: ['chest', -0.05, -0.55, 0.62], R: ['chest', -0.05, -0.55, 0.62], Lpalm: [-1, 0, 0], Rpalm: [1, 0, 0], nx: 0.05 }],
      [0.16, { L: ['chest', 0.42, -0.5, 0.62], R: ['chest', 0.42, -0.5, 0.62], nx: -0.04, bx: -0.04 }],
      [0.24, { L: ['chest', 0.38, -0.56, 0.62], R: ['chest', 0.38, -0.56, 0.62], nx: 0.08 }],
      [0.42, { L: ['chest', 0.1, -0.6, 0.55], R: ['chest', 0.1, -0.35, 0.65], ny: -0.1, nx: 0, bx: 0.02 }],
      [0.52, { L: ['chest', 0.1, -0.56, 0.58], R: ['chest', 0.1, -0.58, 0.6], nx: 0.1 }],
      [0.64, { L: ['chest', 0.1, -0.35, 0.65], R: ['chest', 0.1, -0.6, 0.55], ny: 0.1, nx: 0 }],
      [0.74, { L: ['chest', 0.1, -0.58, 0.6], R: ['chest', 0.1, -0.56, 0.58], nx: 0.1 }],
      [0.88, { L: ['chest', 0.02, -0.68, 0.5], R: ['chest', 0.02, -0.68, 0.5], ny: 0, nx: 0 }],
    ],
  }),
  act('count', 'סופרים על האצבעות', 'talk', 3.6, {
    tags: ['play'],
    upper: both,
    talks: true,
    base: { L: ['chest', -0.12, -0.42, 0.55], Lpalm: [-0.5, 0.25, -0.9], Lfi: 0.3, Rfi: 0.75, Rtip: 1.9, Rwt: 0.7, nx: 0.16, ny: 0.1 },
    keys: [
      [0, { R: ['chest', -0.42, -0.3, 0.56], nx: 0.2 }],
      [0.12, { R: ['chest', -0.55, -0.22, 0.56] }],
      [0.3, { R: ['chest', -0.4, -0.24, 0.6], nx: 0.08, ny: 0.0 }],
      [0.42, { R: ['chest', -0.55, -0.2, 0.55], nx: 0.2, ny: 0.1 }],
      [0.6, { R: ['chest', -0.38, -0.24, 0.6], nx: 0.06, ny: -0.05 }],
      [0.72, { R: ['chest', -0.54, -0.18, 0.54], nx: 0.2, ny: 0.1 }],
      [0.88, { R: ['chest', -0.3, -0.36, 0.62], nx: 0.05, ny: 0 }],
    ],
  }),
  act('listen', 'מקשיבים', 'talk', 5, {
    tags: ['friends'],
    upper: { arms: 'none', back: 1 },
    base: { bx: 0.06, nz: 0.1 },
    keys: [
      [0, { nx: 0.02, nz: 0.1 }],
      [0.12, { nx: 0.16 }],
      [0.2, { nx: 0.0 }],
      [0.28, { nx: 0.13 }],
      [0.36, { nx: 0.02, nz: 0.1 }],
      [0.62, { nx: 0.0, nz: -0.08 }],
      [0.74, { nx: 0.18 }],
      [0.84, { nx: 0.02, nz: -0.06 }],
    ],
  }),
  act('nod', 'מהנהנים כן', 'talk', 1.5, {
    tags: ['friends'],
    loop: false,
    upper: { arms: 'none', back: 1 },
    keys: [
      [0, { nx: 0 }],
      [0.14, { nx: -0.08 }],
      [0.32, { nx: 0.26 }],
      [0.5, { nx: -0.02 }],
      [0.68, { nx: 0.18 }],
      [0.84, { nx: -0.01 }],
      [1, { nx: 0 }],
    ],
  }),
  act('no', 'מנידים לא', 'talk', 1.7, {
    tags: ['friends'],
    loop: false,
    upper: { arms: 'none', back: 1 },
    keys: [
      [0, { ny: 0, nx: 0 }],
      [0.18, { ny: 0.38, nx: 0.06 }],
      [0.38, { ny: -0.36 }],
      [0.58, { ny: 0.3 }],
      [0.78, { ny: -0.18, nx: 0.05 }],
      [1, { ny: 0, nx: 0 }],
    ],
  }),
  act('shrug', 'מושכים בכתפיים', 'talk', 2.2, {
    tags: ['friends'],
    loop: false,
    upper: both,
    keys: [
      [0, { L: 0, R: 0, nz: 0, bx: 0, Lwt: 0.25, Rwt: 0.25 }],
      [0.26, { L: ['chest', 0.4, -0.42, 0.42], R: ['chest', 0.4, -0.42, 0.42], Lwt: -1.3, Rwt: -1.3, Lwf: -0.5, Rwf: -0.5, Lfi: 0.1, Rfi: 0.1, nz: 0.16, nx: 0.06, bx: -0.04 }],
      [0.36, { L: ['chest', 0.44, -0.36, 0.42], R: ['chest', 0.44, -0.36, 0.42], nz: 0.18, nx: 0.08, Lwt: -1.3, Rwt: -1.3 }],
      [0.6, { L: ['chest', 0.4, -0.44, 0.42], R: ['chest', 0.4, -0.44, 0.42], nz: 0.14, nx: 0.05, bx: -0.03, Lwt: -1.2, Rwt: -1.2, Lwf: -0.4, Rwf: -0.4 }],
      [1, { L: 0, R: 0, nz: 0, nx: 0, bx: 0, Lwt: 0.25, Rwt: 0.25, Lwf: 0, Rwf: 0, Lfi: 0.35, Rfi: 0.35 }],
    ],
  }),
  act('point', 'מצביעים', 'talk', 3, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.35, by: 0, ny: 0, Rtip: 1, Rwt: 0.25 }],
      [0.13, { R: ['chest', 0.05, -0.35, 0.42], Rfi: 0.8, by: 0.06, Rwt: 0.7, Rsw: 0.25 }],
      [0.3, { R: ['chest', 0.32, 0.03, 1.13], Rfi: 0.12, by: -0.12, ny: -0.18, Rwt: 1.0, Rsw: 0.2 }],
      [0.4, { R: ['chest', 0.31, 0.0, 1.09], Rfi: 0.12 }],
      [0.55, { R: ['chest', 0.32, 0.03, 1.12] }],
      [0.72, { R: ['chest', 0.31, 0.01, 1.1], Rfi: 0.15, by: -0.1, ny: -0.15, Rwt: 1.0, Rsw: 0.2 }],
      [1, { R: 0, Rfi: 0.35, by: 0, ny: 0, Rwt: 0.25, Rsw: 0 }],
    ],
  }),
  act('me', 'אני?', 'talk', 2.2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.35, nx: 0, Rtip: 1 }],
      [0.3, { R: ['body', -0.15, 0.72, 0.012], Rtip: 1.6, Rfi: 0.3, Rwt: 0.6, nx: 0.08, bx: -0.05, nz: 0.06 }],
      [0.42, { R: ['body', -0.15, 0.71, 0.04], Rtip: 1.6 }],
      [0.52, { R: ['body', -0.15, 0.72, 0.012], Rtip: 1.6 }],
      [0.7, { R: ['body', -0.15, 0.72, 0.014], Rtip: 1.6, Rfi: 0.3, Rwt: 0.6, nx: 0.05, bx: -0.04, nz: 0.06 }],
      [1, { R: 0, Rfi: 0.35, nx: 0, bx: 0, nz: 0, Rtip: 1, Rwt: 0.25 }],
    ],
  }),
  act('wave', 'מנופפים', 'talk', 2.8, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rfi: 0.35, bz: 0, nz: 0, Rws: 0, Rwt: 0.25 }],
      [0.07, { bz: -0.02 }],
      [0.22, { R: ['chest', 0.46, 0.42, 0.46], Rpalm: [0, 0.1, 1], Rfi: 0.04, bz: 0.04, nz: 0.08, Rsw: 0.35 }],
      [0.34, { R: ['chest', 0.62, 0.38, 0.42], nz: 0.05 }],
      [0.45, { R: ['chest', 0.36, 0.45, 0.46], nz: 0.09 }],
      [0.56, { R: ['chest', 0.62, 0.38, 0.42], nz: 0.05 }],
      [0.67, { R: ['chest', 0.38, 0.44, 0.46], nz: 0.08, bz: 0.04, Rfi: 0.06, Rsw: 0.35 }],
      [0.77, { R: ['chest', 0.52, 0.36, 0.45], Rdw: 1 }],
      [1, { R: 0, Rfi: 0.35, bz: 0, nz: 0, Rsw: 0, Rdw: 0 }],
    ],
  }),
  act('wave-big', 'מנופפים מרחוק', 'talk', 1.1, {
    tags: ['friends'],
    upper: right,
    mood: 'laugh',
    base: { Rfw: 2.55, Rout: 0.3, Rel: 0.25, Rfi: 0.05, Rwt: -1.1, bz: 0.05, bx: -0.05, nx: -0.08 },
    keys: [
      [0, { Rout: 0.75, bz: 0.0, Rws: -0.15, FLp: 0, FRp: 0, hy: 0 }],
      [0.25, { hy: 0.02, FLp: 0.14, FRp: 0.14 }],
      [0.5, { Rout: -0.12, bz: 0.1, Rws: 0.2, hy: 0, FLp: 0, FRp: 0 }],
      [0.75, { hy: 0.02, FLp: 0.14, FRp: 0.14 }],
    ],
  }),
  act('come', 'קוראים לבוא', 'talk', 2.4, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.2, Rwt: 0.25, nz: 0 }],
      [0.22, { R: ['chest', 0.25, -0.2, 0.92], Rwt: -1.2, Rfi: 0.1, nz: 0.06, bx: 0.05, nx: -0.03 }],
      [0.34, { R: ['chest', 0.08, 0.0, 0.5], Rwt: -1.1, Rfi: 1.0, bx: -0.02 }],
      [0.48, { R: ['chest', 0.22, -0.2, 0.88], Rwt: -1.2, Rfi: 0.1, bx: 0.05 }],
      [0.62, { R: ['chest', 0.08, 0.02, 0.5], Rwt: -1.1, Rfi: 1.0, nz: 0.06, bx: -0.02 }],
      [1, { R: 0, Rfi: 0.35, Rwt: 0.25, nz: 0, nx: 0, bx: 0 }],
    ],
  }),
  act('stop', 'עצור', 'talk', 2.4, {
    tags: ['friends'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rfi: 0.35, Rdw: 0, bx: 0 }],
      [0.24, { R: ['chest', 0.12, 0.0, 1.0], Rpalm: [0, 0.15, 1], Rfi: 0, bx: -0.04, nx: 0.05 }],
      [0.32, { R: ['chest', 0.12, -0.01, 0.95] }],
      [0.7, { R: ['chest', 0.12, 0.0, 0.97], Rfi: 0, Rdw: 1, bx: -0.03, nx: 0.05 }],
      [1, { R: 0, Rfi: 0.35, Rdw: 0, bx: 0, nx: 0 }],
    ],
  }),
  act('call', 'צועקים למרחק', 'talk', 2.6, {
    tags: ['friends'],
    loop: false,
    upper: both,
    talks: true,
    keys: [
      [0, { L: 0, R: 0, Ltip: 1, Rtip: 1, bx: 0, nx: 0, Ldw: 0, Rdw: 0 }],
      [0.22, { L: ['head', 0.075, 0.03, 0.125], R: ['head', 0.075, 0.03, 0.125], Ltip: 1.2, Rtip: 1.2, Lpalm: [-0.9, 0, -0.3], Rpalm: [0.9, 0, -0.3], Lfi: 0.3, Rfi: 0.3, bx: -0.1, nx: -0.05 }],
      [0.36, { L: ['head', 0.075, 0.03, 0.13], R: ['head', 0.075, 0.03, 0.13], bx: 0.1, nx: -0.12 }],
      [0.72, { L: ['head', 0.075, 0.03, 0.13], R: ['head', 0.075, 0.03, 0.13], Ltip: 1.2, Rtip: 1.2, bx: 0.08, nx: -0.1, Lfi: 0.3, Rfi: 0.3, Ldw: 1, Rdw: 1 }],
      [1, { L: 0, R: 0, Ltip: 1, Rtip: 1, bx: 0, nx: 0, Lfi: 0.35, Rfi: 0.35, Ldw: 0, Rdw: 0 }],
    ],
  }),
  act('whisper', 'לוחשים סוד', 'talk', 3.4, {
    tags: ['friends'],
    loop: false,
    upper: right,
    talks: true,
    apart: 0.55,
    keys: [
      [0, { R: 0, bx: 0, bz: 0, nz: 0, Rtip: 1 }],
      [0.24, { R: ['head', 0.09, 0.05, 0.12], Rtip: 1.3, Rfi: 0.12, Rwt: -0.2, bx: 0.2, bz: 0.1, by: 0.15, ny: 0.2, nz: 0.05 }],
      [0.75, { R: ['head', 0.09, 0.05, 0.12], Rtip: 1.3, Rfi: 0.12, Rwt: -0.2, bx: 0.2, bz: 0.1, by: 0.15, ny: 0.2, nz: 0.05 }],
      [1, { R: 0, bx: 0, bz: 0, nz: 0, by: 0, ny: 0, Rtip: 1, Rfi: 0.35, Rwt: 0.25 }],
    ],
  }),
  act('present', 'הנה, בבקשה', 'talk', 2.8, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, by: 0, ny: 0, Rwt: 0.25, Rfi: 0.35, nx: 0 }],
      [0.12, { R: ['body', 0.1, 0.55, 0.08], by: 0.06, Rwt: 0.2 }],
      [0.36, { R: ['chest', 0.72, -0.42, 0.6], Rwt: -1.35, Rfi: 0.1, by: -0.16, ny: -0.12, bx: 0.05, nx: 0.05 }],
      [0.72, { R: ['chest', 0.7, -0.45, 0.6], Rwt: -1.35, Rfi: 0.12, by: -0.14, ny: 0.1, bx: 0.05, nx: 0.05 }],
      [1, { R: 0, by: 0, ny: 0, Rwt: 0.25, Rfi: 0.35, bx: 0, nx: 0 }],
    ],
  }),
  act('kiss', 'מפריחים נשיקה', 'talk', 2.6, {
    tags: ['love'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rtip: 1, nx: 0, Rwt: 0.25 }],
      [0.24, { R: ['head', 0.0, 0.04, 0.125], Rtip: 1.95, Rfi: 0.35, Rwt: 0.6, nx: 0.08, bx: 0.02 }],
      [0.4, { R: ['head', 0.0, 0.04, 0.128], Rtip: 1.95, nx: 0.05 }],
      [0.64, { R: ['chest', 0.3, -0.05, 0.98], Rtip: 1.2, Rfi: 0, Rwt: -1.2, nx: -0.1, bx: -0.02 }],
      [0.8, { R: ['chest', 0.36, -0.08, 0.96], Rtip: 1.2, Rfi: 0.05, Rwt: -1.2, nx: -0.05 }],
      [1, { R: 0, Rtip: 1, nx: 0, Rwt: 0.25, Rfi: 0.35, bx: 0 }],
    ],
  }),
  act('thumb', 'אגודל למעלה', 'talk', 2.2, {
    tags: ['friends'],
    loop: false,
    upper: right,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rfi: 0.35, nx: 0, Rdw: 0 }],
      [0.26, { R: ['chest', 0.08, -0.28, 0.82], Rthumb: [0, 1, 0], Rfi: 1.6, nx: 0.1 }],
      [0.36, { R: ['chest', 0.08, -0.2, 0.86], nx: -0.03 }],
      [0.72, { R: ['chest', 0.08, -0.22, 0.84], Rfi: 1.6, Rdw: 1, nx: 0.02 }],
      [1, { R: 0, Rfi: 0.35, nx: 0, Rdw: 0 }],
    ],
  }),
  act('bow', 'קדים קידה', 'talk', 3, {
    tags: ['friends'],
    loop: false,
    rest: 'stand',
    keys: [
      [0, { px: 0, bx: 0, nx: 0, hz: 0, R: 0, L: 0 }],
      [0.1, { bx: -0.05, nx: -0.05 }],
      [0.4, { px: 0.38, bx: 0.42, nx: 0.12, hz: -0.07, R: ['body', -0.25, 0.42, 0.02], Rwt: 0.5, L: ['body', 2.7, 0.15, 0.03], Lwt: 0.9 }],
      [0.56, { px: 0.4, bx: 0.45, nx: 0.15, hz: -0.07, R: ['body', -0.25, 0.42, 0.02], L: ['body', 2.7, 0.15, 0.03], Rwt: 0.5, Lwt: 0.9 }],
      [0.86, { px: -0.01, bx: -0.03, nx: -0.03, hz: 0, R: 0, L: 0, Lwt: 0.25, Rwt: 0.25 }],
      [1, { px: 0, bx: 0, nx: 0, hz: 0, R: 0, L: 0 }],
    ],
  }),
  act('curtsy', 'קידת ברך', 'talk', 2.8, {
    tags: ['friends'],
    loop: false,
    rest: 'stand',
    steps: true,
    mood: 'happy',
    keys: [
      [0, { hy: 0, FRz: 0, FRx: 0, FRy: 0, FRp: 0, bx: 0, nx: 0, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2 }],
      [0.18, { FRz: -0.14, FRx: -0.08, FRy: 0.03, FRp: 0.4, hy: -0.01, Lout: 0.35, Rout: 0.35 }],
      [0.32, { FRz: -0.26, FRx: -0.18, FRy: 0, FRp: 0.75 }],
      [0.48, { hy: -0.13, bx: 0.14, nx: 0.24, Lout: 0.58, Rout: 0.58, Lel: 0.5, Rel: 0.5, Lwt: 0.8, Rwt: 0.8, FRz: -0.26, FRx: -0.18, FRy: 0, FRp: 0.85, FLkn: 0.2 }],
      [0.58, { hy: -0.135, nx: 0.26, FRz: -0.26, FRx: -0.18, FRy: 0, FRp: 0.85 }],
      [0.76, { hy: -0.02, bx: 0, nx: 0, FRz: -0.26, FRx: -0.18, FRy: 0, FRp: 0.7 }],
      [0.88, { FRz: -0.1, FRx: -0.05, FRy: 0.03, FRp: 0.3 }],
      [1, { hy: 0, FRz: 0, FRx: 0, FRy: 0, FRp: 0, bx: 0, nx: 0, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, Lwt: 0.25, Rwt: 0.25, FLkn: 0 }],
    ],
  }),
]
/** Feelings, with the whole body. */
export const FEEL: Act[] = [
  act('laugh', 'צוחקים', 'feel', 3, {
    tags: ['feel'],
    upper: both,
    mood: 'laugh',
    talks: true,
    base: { L: ['body', 0.15, 0.32, 0.03], Lwt: 0.4, Lfi: 0.25, Rel: 0.9, Rfw: 0.35, Rout: 0.2, Rfi: 0.2, Rwt: 0.4, FLkn: 0.05, FRkn: 0.05 },
    play: (p, c) => {
      // the head back, short breaths out one after the other that shake them down and forward, then one in
      const up = smooth(0, 0.12, c.u) * (1 - smooth(0.82, 1, c.u))
      const down = smooth(0.2, 0.7, c.u) * (1 - smooth(0.78, 0.97, c.u))
      const ha = Math.abs(Math.sin(c.t * 11.5)) * up
      p.bx += -0.24 * up + 0.52 * down + 0.13 * ha
      p.px += 0.12 * down
      p.hz -= 0.03 * down
      p.nx += -0.34 * up + 0.3 * down + 0.13 * ha
      p.hy -= 0.024 * ha + 0.035 * down
      p.nz = 0.1 * Math.sin(c.t * 1.9)
      p.bz = 0.05 * Math.sin(c.t * 1.3)
      p.Ly += 0.02 * ha
      p.Rout += 0.22 * up + 0.08 * ha
      p.Rel += 0.12 * ha
    },
  }),
  act('laugh-big', 'מתפוצצים מצחוק', 'feel', 3.4, {
    tags: ['feel'],
    mood: 'laugh',
    talks: true,
    base: { L: ['body', 0.3, 0.3, 0.02], R: ['body', 0.3, 0.36, 0.02], Lwt: 0.5, Rwt: 0.5, Lfi: 0.2, Rfi: 0.2, FLkn: 0.1, FRkn: 0.1 },
    keys: [
      [0, { bx: -0.16, px: -0.05, nx: -0.28, hy: -0.01 }],
      [0.3, { bx: 0.45, px: 0.22, nx: 0.05, hy: -0.06, hz: -0.05 }],
      [0.6, { bx: 0.5, px: 0.26, nx: 0.0, hy: -0.07, hz: -0.05 }],
      [0.85, { bx: 0.0, px: 0.02, nx: -0.2, hy: -0.02, hz: 0 }],
    ],
    play: (p, c) => {
      const ha = Math.abs(Math.sin(c.t * 12.5))
      p.bx += 0.05 * ha
      p.nx += 0.06 * ha
      p.hy -= 0.012 * ha
      p.bz = 0.05 * Math.sin(c.t * 2.1)
    },
  }),
  act('cry', 'בוכים', 'feel', 3, {
    tags: ['feel'],
    upper: both,
    mood: 'sad',
    base: {
      L: ['head', 0.04, 0.075, 0.125],
      R: ['head', 0.04, 0.075, 0.125],
      Ltip: 1.5,
      Rtip: 1.5,
      Lwt: -0.2,
      Rwt: -0.2,
      Lfi: 0.35,
      Rfi: 0.35,
      Lpalm: [-0.15, 0.1, -1],
      Rpalm: [0.15, 0.1, -1],
      Ldw: 0.7,
      Rdw: 0.7,
      bx: 0.22,
      nx: 0.3,
    },
    play: (p, c) => {
      const sob = Math.max(0, Math.sin(c.t * 7.5)) ** 2 * (0.4 + 0.6 * Math.max(0, Math.sin(c.u * TAU)))
      p.bx += 0.05 * sob
      p.nx -= 0.05 * sob
      p.nz = 0.05 * Math.sin(c.t * 1.1)
    },
  }),
  act('wipe', 'מנגבים דמעה', 'feel', 2.8, {
    tags: ['feel'],
    loop: false,
    upper: right,
    mood: 'sad',
    keys: [
      [0, { R: 0, Rtip: 1, nx: 0.12, Rwt: 0.25 }],
      [0.3, { R: ['head', 0.02, 0.095, 0.119], Rtip: 1.85, Rfi: 0.7, Rwt: 0.8, nx: 0.2, Rsw: 0.3 }],
      [0.52, { R: ['head', 0.07, 0.085, 0.075], Rtip: 1.85, Rwt: 0.8, nx: 0.18, ny: 0.08 }],
      [0.64, { R: ['head', 0.07, 0.085, 0.09], Rtip: 1.85, Rfi: 0.7 }],
      [1, { R: 0, Rtip: 1, nx: 0.1, ny: 0, Rwt: 0.25, Rfi: 0.35, Rsw: 0 }],
    ],
  }),
  act('sad', 'עצובים', 'feel', 5, {
    tags: ['feel'],
    upper: { arms: 'none', back: 1 },
    mood: 'sad',
    base: { bx: 0.18, nx: 0.32, nz: 0.06 },
    keys: [
      [0, { bx: 0.18, nx: 0.32 }],
      [0.2, { bx: 0.1, nx: 0.24 }],
      [0.36, { bx: 0.24, nx: 0.38 }],
      [0.7, { ny: 0.1, nx: 0.33 }],
      [0.85, { ny: 0 }],
    ],
  }),
  act('worn', 'אין כוח', 'feel', 1.7, {
    tags: ['feel'],
    mood: 'tired',
    vary: 0.04,
    // (bent over, the hands on the knees, out of breath)
    base: {
      px: 0.42,
      bx: 0.42,
      nx: -0.12,
      hy: -0.07,
      hz: -0.1,
      L: ['thigh', 0, 0.86, 0.012],
      R: ['thigh', 0, 0.86, 0.012],
      Lwt: 1.1,
      Rwt: 1.1,
      Lfi: 0.45,
      Rfi: 0.45,
      Lsw: 0.3,
      Rsw: 0.3,
      FLx: 0.05,
      FRx: 0.05,
      FLkn: 0.1,
      FRkn: 0.1,
    },
    keys: [
      [0, { bx: 0.42, nx: -0.12 }],
      [0.4, { bx: 0.32, nx: -0.24 }],
      [0.55, { bx: 0.34, nx: -0.2 }],
    ],
  }),
  act('think', 'חושבים', 'feel', 6, {
    tags: ['all', 'feel'],
    upper: both,
    mood: 'think',
    base: { R: ['head', 0.02, -0.035, 0.105], Rtip: 1.6, Rfi: 0.75, Rwt: 0.1, Rsw: -0.1, L: ['body', -0.25, 0.46, 0.04], Lwt: 0.6, Lfi: 0.4, bx: 0.03 },
    keys: [
      [0, { nz: 0.08, nx: 0.0, ny: 0.1 }],
      [0.35, { nz: 0.1, nx: -0.12, ny: 0.22 }],
      [0.5, { nz: 0.06, nx: -0.1, ny: 0.2 }],
      [0.7, { nz: -0.05, nx: 0.1, ny: -0.12 }],
      [0.9, { nz: -0.02, nx: 0.08, ny: -0.08 }],
    ],
    play: (p, c) => {
      // the finger taps the chin now and then
      p.Rfi += 0.25 * Math.max(0, Math.sin(c.t * 6)) * (Math.sin(c.t * 0.9) > 0.3 ? 1 : 0)
    },
  }),
  act('surprise', 'מופתעים', 'feel', 2.6, {
    tags: ['feel'],
    loop: false,
    mood: 'surprise',
    keys: [
      [0, { L: 0, R: 0, bx: 0, nx: 0, hy: 0, hz: 0, Ltip: 1, Rtip: 1, FLp: 0, FRp: 0 }],
      [0.08, { hy: -0.03, bx: 0.05 }],
      [
        0.2,
        {
          L: ['head', 0.1, 0.05, 0.09],
          R: ['head', 0.1, 0.05, 0.09],
          Ltip: 1.55,
          Rtip: 1.55,
          Lfi: 0.1,
          Rfi: 0.1,
          Lwt: -0.2,
          Rwt: -0.2,
          bx: -0.14,
          nx: -0.05,
          hy: 0.02,
          hz: -0.03,
          FLp: 0.15,
          FRp: 0.15,
        },
      ],
      [0.34, { bx: -0.08, nx: 0.0, hy: 0, FLp: 0, FRp: 0 }],
      [0.74, { L: ['head', 0.095, 0.045, 0.085], R: ['head', 0.095, 0.045, 0.085], Ltip: 1.55, Rtip: 1.55, bx: -0.07, nx: 0.02, hz: -0.03, Lfi: 0.12, Rfi: 0.12, Lwt: -0.2, Rwt: -0.2 }],
      [1, { L: 0, R: 0, bx: 0, nx: 0, hz: 0, Ltip: 1, Rtip: 1, Lfi: 0.35, Rfi: 0.35, Lwt: 0.25, Rwt: 0.25 }],
    ],
  }),
  act('scared', 'מפחדים', 'feel', 2, {
    tags: ['feel'],
    mood: 'surprise',
    base: { L: ['body', 0.0, 0.86, 0.09], R: ['body', 0.05, 0.8, 0.07], Lfi: 1.1, Rfi: 1.1, Lwt: 0.0, Rwt: 0.0, bx: 0.16, px: 0.08, nx: -0.12, hy: -0.07, hz: -0.05, FLkn: -0.08, FRkn: -0.08 },
    play: (p, c) => {
      const s = Math.sin(c.t * 34)
      p.bz = 0.006 * s
      p.Lx += 0.03 * s
      p.Rx += 0.03 * s
      p.hy += 0.002 * s
      p.ny = 0.5 * Math.sin(c.t * 1.7) * Math.abs(Math.sin(c.t * 0.8))
    },
  }),
  act('heart', 'ידיים על הלב', 'feel', 4, {
    tags: ['feel', 'love'],
    upper: both,
    mood: 'happy',
    base: { L: ['body', -0.1, 0.72, 0.03], R: ['body', -0.05, 0.7, 0.012], Ltip: 1.2, Rtip: 1.2, Lwt: 0.6, Rwt: 0.6, Lfi: 0.15, Rfi: 0.15, bx: -0.02, nz: 0.13, nx: 0.05 },
    play: (p, c) => {
      p.bz = 0.035 * Math.sin(c.u * TAU)
      p.nz += 0.04 * Math.sin(c.u * TAU + 0.6)
    },
  }),
  act('cheer', 'מריעים', 'feel', 1.15, {
    tags: ['feel'],
    mood: 'laugh',
    steps: true,
    base: { Lfi: 1.3, Rfi: 1.3, Lwt: -0.3, Rwt: -0.3 },
    keys: [
      [0, { hy: -0.09, bx: 0.12, nx: 0.05, Lfw: 1.7, Rfw: 1.7, Lel: 1.9, Rel: 1.9, Lout: 0.5, Rout: 0.5, FLy: 0, FRy: 0, FLp: 0, FRp: 0 }],
      [0.24, { hy: 0.05, bx: -0.08, nx: -0.12, Lfw: 2.6, Rfw: 2.6, Lel: 0.35, Rel: 0.35, Lout: 0.5, Rout: 0.5, FLy: 0, FRy: 0, FLp: 0.5, FRp: 0.5 }],
      [0.42, { hy: 0.13, FLy: 0.09, FRy: 0.09, FLp: 0.55, FRp: 0.55, Lel: 0.15, Rel: 0.15 }],
      [0.6, { hy: 0.02, FLy: 0, FRy: 0, FLp: 0.25, FRp: 0.25, Lel: 0.4, Rel: 0.4 }],
      [0.8, { hy: -0.08, bx: 0.08, nx: 0, FLy: 0, FRy: 0, FLp: 0, FRp: 0, Lfw: 2.0, Rfw: 2.0, Lel: 1.5, Rel: 1.5 }],
    ],
  }),
  act('clap', 'מוחאים כפיים', 'feel', 0.62, {
    tags: ['feel'],
    upper: both,
    mood: 'happy',
    vary: 0.03,
    hits: [0.02],
    base: { Lfi: 0.05, Rfi: 0.05, Ltip: 1.15, Rtip: 1.15, Lpalm: [-0.9, 0.35, -0.1], Rpalm: [0.9, -0.25, 0.1], Lsw: 0.15, Rsw: 0.15, nx: -0.03 },
    keys: [
      [0, { L: ['body', 0.05, 0.72, 0.21], R: ['body', 0.05, 0.75, 0.21], nx: 0.03 }],
      [0.12, { L: ['body', 0.1, 0.72, 0.21], R: ['body', 0.1, 0.75, 0.21] }],
      [0.5, { L: ['body', 0.62, 0.7, 0.21], R: ['body', 0.62, 0.77, 0.21], nx: -0.05 }],
    ],
  }),
  act('clap-high', 'כפיים מעל הראש', 'feel', 0.72, {
    tags: ['feel'],
    mood: 'laugh',
    vary: 0.03,
    hits: [0.02],
    base: { Lfi: 0.05, Rfi: 0.05, Lwt: 0.2, Rwt: 0.2, nx: -0.1 },
    keys: [
      [0, { Lfw: 2.75, Rfw: 2.75, Lout: 0.0, Rout: 0.0, Lel: 0.55, Rel: 0.55, Ltw: -0.8, Rtw: -0.8, hy: 0, bz: 0.04 }],
      [0.5, { Lfw: 2.5, Rfw: 2.5, Lout: 0.62, Rout: 0.62, Lel: 0.7, Rel: 0.7, Ltw: -0.6, Rtw: -0.6, hy: -0.035, bz: -0.02 }],
    ],
  }),
  act('proud', 'גאים', 'feel', 5, {
    tags: ['looks', 'feel'],
    mood: 'happy',
    base: {
      L: ['body', 1.25, 0.2, 0.012],
      R: ['body', 1.25, 0.2, 0.012],
      Lsw: 0.6,
      Rsw: 0.6,
      Lwt: 1.1,
      Rwt: 1.1,
      Lwf: 0.75,
      Rwf: 0.75,
      Lfi: 1.4,
      Rfi: 1.4,
      bx: -0.15,
      nx: -0.05,
      FLx: 0.06,
      FRx: 0.06,
      FLt: 0.35,
      FRt: 0.35,
    },
    play: (p, c) => {
      p.bx -= 0.04 * Math.max(0, Math.sin(c.u * TAU))
      p.hy += 0.006 * Math.max(0, Math.sin(c.u * TAU))
      p.ny = 0.22 * Math.sin(c.u * TAU + 1)
    },
  }),
  act('stomp', 'רוקעים ברגל', 'feel', 1.3, {
    tags: ['feel'],
    mood: 'angry',
    steps: true,
    hits: [0.42],
    base: { Lfi: 1.5, Rfi: 1.5, Lfw: 0.05, Rfw: 0.05, Lout: 0.28, Rout: 0.28, Lel: 0.5, Rel: 0.5, bx: 0.1, nx: 0.08 },
    keys: [
      [0, { FRy: 0, hx: 0.02, FRp: 0, Lel: 0.5, Rel: 0.5, hy: 0 }],
      [0.24, { FRy: 0.17, hx: 0.05, FRp: 0.25, FRz: 0.12, Lel: 0.9, Rel: 0.9, bx: 0.02, hy: 0 }],
      [0.4, { FRy: 0, FRp: 0, FRz: 0.05, hx: 0.02, Lel: 0.35, Rel: 0.35, bx: 0.2, hy: -0.03 }],
      [0.6, { bx: 0.12, hy: -0.005, FRy: 0, FRz: 0.05 }],
    ],
  }),
]
