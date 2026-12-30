import { act, type Act } from '../act'
import { TAU } from '../math'

// Standing about: what people do with themselves when nothing is asked of them. All of these go over any rest (standing,
// sitting), and most over a walk. How to write a key: ../pose.ts.

const both = { arms: 'both', back: 0.7 } as const
const right = { arms: 'R', back: 0.6 } as const

export const STAND: Act[] = [
  act('hips', 'ידיים על המותניים', 'stand', 4, {
    upper: both,
    base: { L: ['body', 1.3, 0.2, 0.012], R: ['body', 1.3, 0.17, 0.012], Lsw: 0.5, Rsw: 0.5, Lwt: 1.1, Rwt: 1.1, Lwf: 0.75, Rwf: 0.75, Lfi: 0.9, Rfi: 0.9, bx: -0.03 },
  }),
  act('hip', 'יד על המותן', 'stand', 4, { upper: { arms: 'L', back: 0.6 }, base: { L: ['body', 1.3, 0.2, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9, hx: -0.02, pz: -0.04, bz: 0.06 } }),
  act('fold', 'שילוב ידיים', 'stand', 4, {
    upper: both,
    base: { L: ['body', -0.55, 0.66, 0.05], R: ['body', -0.75, 0.56, 0.03], Ltip: 1.2, Rtip: 1, Lsw: -0.05, Rsw: -0.05, Lwt: 0.7, Rwt: 0.5, Lfi: 0.35, Rfi: 0.5, bx: -0.03, nx: 0.03 },
  }),
  act('behind', 'ידיים מאחורי הגב', 'stand', 4, {
    upper: both,
    base: { L: ['body', 2.75, 0.1, 0.03], R: ['body', 2.75, 0.13, 0.05], Lwt: 0.9, Rwt: 0.9, Lsw: 0.1, Rsw: 0.1, Lfi: 0.7, Rfi: 0.9, bx: -0.05 },
  }),
  act('clasp', 'ידיים שלובות לפנים', 'stand', 4, {
    upper: both,
    base: { L: ['body', 0.12, 0.05, 0.05], R: ['body', 0.1, 0.09, 0.065], Lwt: 0.7, Rwt: 0.7, Lfi: 0.8, Rfi: 0.9, nx: 0.05 },
  }),
  act('pockets', 'ידיים כמו בכיסים', 'stand', 4, {
    upper: both,
    base: { L: ['body', 0.95, 0.02, 0.018], R: ['body', 0.95, 0.02, 0.018], Lwt: 0.5, Rwt: 0.5, Lsw: 0.35, Rsw: 0.35, Lfi: 0.3, Rfi: 0.3, bx: 0.03 },
  }),
  act('scratch', 'מגרדים בראש', 'stand', 3.4, {
    tags: ['all'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rtip: 1, nx: 0, nz: 0, Rfi: 0.35, Rsw: 0 }],
      [0.24, { R: ['head', 0.085, 0.2, -0.02], Rtip: 1.8, nz: 0.1, nx: 0.1, ny: 0.12, Rfi: 0.7, Rsw: 0.5, bz: 0.02 }],
      [0.34, { R: ['head', 0.07, 0.225, -0.02], Rfi: 1.0 }],
      [0.42, { R: ['head', 0.085, 0.2, -0.02], Rfi: 0.6 }],
      [0.5, { R: ['head', 0.07, 0.225, -0.02], Rfi: 1.0 }],
      [0.58, { R: ['head', 0.085, 0.2, -0.02], Rfi: 0.6 }],
      [0.68, { R: ['head', 0.07, 0.22, -0.02], Rfi: 0.8, nz: 0.1, nx: 0.08, ny: 0.12, Rsw: 0.5, Rtip: 1.8 }],
      [1, { R: 0, Rtip: 1, nx: 0, nz: 0, ny: 0, Rfi: 0.35, Rsw: 0, bz: 0 }],
    ],
  }),
  act('stretch', 'מתמתחים', 'stand', 4.2, {
    tags: ['all'],
    loop: false,
    rest: 'stand',
    mood: 'tired',
    keys: [
      [0, { bx: 0, nx: 0, hy: 0, Lfw: 0, Rfw: 0, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, FLp: 0, FRp: 0, Lfi: 0.4, Rfi: 0.4, bz: 0 }],
      [0.14, { bx: 0.14, nx: 0.16, hy: -0.03, Lfw: 0.6, Rfw: 0.6, Lel: 1.7, Rel: 1.7, Lout: 0.2, Rout: 0.2, Lfi: 1.4, Rfi: 1.4 }],
      [0.4, { bx: -0.2, nx: -0.3, hy: 0.012, Lfw: 2.5, Rfw: 2.65, Lout: 0.35, Rout: 0.25, Lel: 0.5, Rel: 0.25, Lfi: 1.2, Rfi: 1.2, FLp: 0.12, FRp: 0.12, bz: 0.05 }],
      [0.58, { bx: -0.24, nx: -0.34, Lfw: 2.7, Rfw: 2.55, Lout: 0.3, Rout: 0.4, Lel: 0.2, Rel: 0.45, FLp: 0.2, FRp: 0.2, bz: -0.08 }],
      [0.7, { bx: -0.14, nx: -0.2, Lfw: 2.0, Rfw: 2.0, Lout: 0.95, Rout: 0.95, Lel: 0.3, Rel: 0.3, bz: 0 }],
      [0.86, { bx: 0.06, nx: 0.08, hy: -0.012, Lfw: 0.3, Rfw: 0.3, Lout: 0.5, Rout: 0.5, FLp: 0, FRp: 0 }],
      [1, { bx: 0, nx: 0, hy: 0, Lfw: 0.02, Rfw: 0.02, Lout: 0.1, Rout: 0.1, Lel: 0.22, Rel: 0.2, Lfi: 0.4, Rfi: 0.4 }],
    ],
  }),
  act('yawn', 'מפהקים', 'stand', 3.6, {
    tags: ['all'],
    loop: false,
    upper: right,
    mood: 'tired',
    keys: [
      [0, { R: 0, nx: 0, bx: 0, Rfi: 0.35, Rtip: 1, Rwt: 0.25 }],
      [0.25, { R: ['head', -0.005, 0.04, 0.135], Rtip: 1.45, nx: -0.12, bx: -0.05, Rfi: 0.25, Rwt: 1.2, Rsw: 0.35 }],
      [0.55, { R: ['head', -0.005, 0.045, 0.135], Rtip: 1.45, nx: -0.24, bx: -0.09, nz: 0.06, Rfi: 0.2, Rwt: 1.2, Rsw: 0.45 }],
      [0.72, { R: ['head', -0.005, 0.03, 0.145], nx: 0.06, bx: 0.03, nz: 0, Rtip: 1.45, Rwt: 1.2 }],
      [1, { R: 0, nx: 0, bx: 0, Rfi: 0.35, Rtip: 1, Rwt: 0.25, Rsw: 0 }],
    ],
  }),
  act('brow', 'מנגבים מצח', 'stand', 2.8, {
    tags: ['all'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, nx: 0, bx: 0, Rsw: 0, Rtip: 1, Rfi: 0.35 }],
      [0.26, { R: ['head', -0.06, 0.15, 0.12], Rtip: 0.1, nx: 0.1, bx: 0.05, Rsw: 1.1, Rfi: 0.7, Rwt: 1.1 }],
      [0.42, { R: ['head', 0.05, 0.178, 0.118] }],
      [0.55, { R: ['head', 0.122, 0.174, 0.076], Rtip: 0.1, nx: 0.05, ny: 0.15, Rsw: 1.15, Rwt: 1.1 }],
      [0.68, { R: ['head', 0.3, 0.02, 0.14], Rtip: 0.6, nx: 0, ny: 0.05, Rsw: 0.6, Rwf: -0.3 }],
      [1, { R: 0, nx: 0, bx: 0, ny: 0, Rsw: 0, Rtip: 1, Rfi: 0.35, Rwt: 0.25, Rwf: 0 }],
    ],
  }),
  act('shade', 'מביטים למרחק', 'stand', 5, {
    tags: ['nature'],
    upper: right,
    base: { R: ['head', 0.045, 0.155, 0.115], Rtip: 1.7, Rsw: 0.55, Rfi: 0.12, Rpalm: [0, -1, 0], Rdw: 0.8, bx: 0.05, nx: -0.05 },
    play: (p, c) => {
      p.ny += 0.4 * Math.sin((c.t * TAU) / 5 + c.own[3] * 6)
      p.by += 0.12 * Math.sin((c.t * TAU) / 5 + c.own[3] * 6 - 0.3)
    },
  }),
  act('sleeve', 'מסדרים שרוול', 'stand', 3.2, {
    tags: ['looks', 'all'],
    loop: false,
    upper: both,
    keys: [
      [0, { L: 0, R: 0, nx: 0, ny: 0, Rtip: 1, Lfi: 0.35, Rfi: 0.35 }],
      [0.22, { L: ['chest', -0.05, -0.55, 0.5], R: ['chest', -0.42, -0.5, 0.48], Rtip: 1.6, nx: 0.26, ny: 0.2, Rfi: 0.8, Lwt: 0.8, bx: 0.03 }],
      [0.4, { L: ['chest', -0.05, -0.53, 0.52], R: ['chest', -0.55, -0.5, 0.36], Rfi: 1.0 }],
      [0.54, { L: ['chest', -0.05, -0.55, 0.5], R: ['chest', -0.42, -0.5, 0.48], Rfi: 0.7 }],
      [0.72, { L: ['chest', -0.03, -0.52, 0.53], R: ['chest', -0.55, -0.49, 0.36], Rtip: 1.6, nx: 0.24, ny: 0.18, Rfi: 1.0, bx: 0.03 }],
      [1, { L: 0, R: 0, nx: 0, ny: 0, Rtip: 1, Lfi: 0.35, Rfi: 0.35, Lwt: 0.25, bx: 0 }],
    ],
  }),
  act('dust', 'מנקים את הידיים', 'stand', 2, {
    tags: ['clean'],
    loop: false,
    upper: both,
    base: { L: ['body', 0.05, 0.5, 0.2], R: ['body', 0.05, 0.5, 0.2], nx: 0.18, Lfi: 0.1, Rfi: 0.1, Lwf: 0.1, Rwf: 0.1 },
    play: (p, c) => {
      const on = Math.min(1, c.u * 5, (1 - c.u) * 5)
      const s = Math.sin(c.t * 15)
      p.Lw = p.Rw = on
      p.Ly += 0.075 * s
      p.Ry -= 0.075 * s
      p.Lz += 0.02 * s
      p.Lx = 0.06 + 0.03 * Math.abs(Math.cos(c.t * 15))
      p.Rx = p.Lx
      p.nx *= on
    },
  }),
  act('heels', 'מתנדנדים על העקבים', 'stand', 2.6, {
    base: { L: ['body', 2.75, 0.1, 0.03], R: ['body', 2.75, 0.13, 0.05], Lwt: 0.9, Rwt: 0.9, Lfi: 0.7, Rfi: 0.9, bx: -0.04 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.hz += 0.03 * s
      p.FLp = p.FRp = s > 0 ? 0.3 * s * s : 0.16 * s
      p.hy += s > 0 ? 0.045 * s * s : 0.004
      p.px = -0.03 * s
      p.nx += 0.03 * s
    },
  }),
  act('tap', 'מתופפים ברגל', 'stand', 0.62, {
    tags: ['feel'],
    base: {
      L: ['body', -0.55, 0.66, 0.05],
      R: ['body', -0.75, 0.56, 0.03],
      Ltip: 1.2,
      Lwt: 0.7,
      Rwt: 0.5,
      Lfi: 0.35,
      Rfi: 0.5,
      bx: -0.05,
      hx: 0.03,
      pz: 0.05,
      bz: -0.06,
      FRz: 0.1,
      FRt: 0.4,
      FRkn: 0.1,
      nx: 0.05,
      nz: -0.05,
    },
    vary: 0,
    play: (p, c) => {
      p.FRp = -0.32 * Math.sin(Math.min(1, c.u * 1.5) * Math.PI) ** 2
      p.nx += 0.015 * Math.sin(c.u * TAU)
      p.ny = 0.3 * Math.sin(c.t * 0.7)
    },
  }),
  act('kick', 'בועטים באדמה', 'stand', 3, {
    tags: ['play'],
    loop: false,
    steps: true,
    base: { L: ['body', 2.75, 0.1, 0.03], R: ['body', 2.75, 0.13, 0.05], Lwt: 0.9, Rwt: 0.9, Lfi: 0.7, Rfi: 0.9, nx: 0.32, bx: 0.06 },
    keys: [
      [0, { hx: 0, pz: 0, bz: 0, FRz: 0, FRy: 0, FRp: 0, nx: 0.3 }],
      [0.2, { hx: 0.05, pz: 0.05, bz: -0.06, FRz: -0.12, FRy: 0.03, FRp: 0.35 }],
      [0.36, { hx: 0.05, FRz: 0.2, FRy: 0.01, FRp: 0.1 }],
      [0.5, { hx: 0.05, FRz: -0.08, FRy: 0.03, FRp: 0.3 }],
      [0.66, { hx: 0.05, pz: 0.05, bz: -0.06, FRz: 0.24, FRy: 0.02, FRp: 0 }],
      [0.86, { hx: 0.01, FRz: 0.02, FRy: 0, FRp: 0 }],
      [1, { hx: 0, pz: 0, bz: 0, FRz: 0, FRy: 0, FRp: 0, nx: 0.3 }],
    ],
  }),
  act('sigh', 'נאנחים', 'stand', 3.6, {
    tags: ['feel', 'all'],
    loop: false,
    upper: { arms: 'none', back: 1 },
    mood: 'sad',
    keys: [
      [0, { bx: 0, nx: 0, hy: 0 }],
      [0.34, { bx: -0.13, nx: -0.16, nz: 0.03, hy: 0.006 }],
      [0.46, { bx: -0.12, nx: -0.14 }],
      [0.7, { bx: 0.13, nx: 0.22, nz: -0.03, hy: -0.012 }],
      [1, { bx: 0.02, nx: 0.05, nz: 0, hy: 0 }],
    ],
  }),
  act('sky', 'מביטים לשמים', 'stand', 5, {
    tags: ['nature'],
    loop: false,
    upper: { arms: 'none', back: 1 },
    keys: [
      [0, { nx: 0, bx: 0, ny: 0 }],
      [0.2, { nx: -0.42, bx: -0.08, ny: 0.15 }],
      [0.5, { nx: -0.5, bx: -0.1, ny: -0.2, nz: 0.05 }],
      [0.75, { nx: -0.42, bx: -0.08, ny: -0.3 }],
      [1, { nx: 0, bx: 0, ny: 0, nz: 0 }],
    ],
  }),
  act('hair', 'מסדרים את השיער', 'stand', 3.2, {
    tags: ['looks', 'all'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rtip: 1, nz: 0, Rfi: 0.35, Rsw: 0 }],
      [0.26, { R: ['head', 0.075, 0.12, 0.085], Rtip: 1.85, Rfi: 0.35, Rsw: 0.35, nz: -0.1, nx: 0.06, ny: -0.1 }],
      [0.5, { R: ['head', 0.115, 0.07, -0.01], Rtip: 1.85, Rfi: 0.5, Rsw: 0.5, nz: -0.13 }],
      [0.64, { R: ['head', 0.13, 0.0, 0.0], Rtip: 1.7, nz: -0.06 }],
      [1, { R: 0, Rtip: 1, nz: 0, nx: 0, ny: 0, Rfi: 0.35, Rsw: 0 }],
    ],
  }),
  act('neck', 'משפשפים את העורף', 'stand', 3.8, {
    tags: ['all'],
    loop: false,
    upper: right,
    keys: [
      [0, { R: 0, Rtip: 1, nx: 0, nz: 0, Rfi: 0.35, Rsw: 0 }],
      [0.24, { R: ['head', 0.06, -0.01, -0.1], Rtip: 1.4, Rfi: 0.6, Rsw: 1.1, nx: 0.2, nz: 0.12 }],
      [0.38, { R: ['head', 0.05, -0.04, -0.1], Rfi: 0.9 }],
      [0.5, { R: ['head', 0.06, 0.0, -0.1], Rfi: 0.6, nz: -0.1 }],
      [0.62, { R: ['head', 0.05, -0.04, -0.1], Rfi: 0.9 }],
      [0.74, { R: ['head', 0.06, -0.01, -0.1], Rtip: 1.4, Rfi: 0.6, Rsw: 1.1, nx: 0.08, nz: 0.05 }],
      [1, { R: 0, Rtip: 1, nx: 0, nz: 0, Rfi: 0.35, Rsw: 0 }],
    ],
  }),
  act('belly', 'טופחים על הבטן', 'stand', 2.6, {
    tags: ['food'],
    loop: false,
    upper: both,
    mood: 'happy',
    base: { L: ['body', 1.3, 0.2, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9 },
    keys: [
      [0, { R: 0, bx: 0, Rfi: 0.35, L: 0, Rtip: 1 }],
      [0.26, { R: ['body', 0.0, 0.34, 0.03], L: ['body', 1.3, 0.2, 0.012], Rtip: 1.3, Rfi: 0.15, Rwt: 0.6, bx: -0.12, nx: 0.08 }],
      [0.36, { R: ['body', 0.0, 0.34, 0.09] }],
      [0.44, { R: ['body', 0.0, 0.33, 0.03] }],
      [0.54, { R: ['body', 0.0, 0.34, 0.09] }],
      [0.62, { R: ['body', 0.0, 0.33, 0.03] }],
      [0.76, { R: ['body', 0.0, 0.33, 0.03], L: ['body', 1.3, 0.2, 0.012], Rtip: 1.3, bx: -0.12, nx: 0.04 }],
      [1, { R: 0, L: 0, bx: 0, nx: 0, Rtip: 1, Rwt: 0.25, Rfi: 0.35 }],
    ],
  }),
  act('swing-arms', 'מנופפים בידיים לשם כלום', 'stand', 1.5, {
    tags: ['sport'],
    upper: { arms: 'both', back: 0.7 },
    base: { Lfi: 0.3, Rfi: 0.3, Lel: 0.18, Rel: 0.18 },
    play: (p, c) => {
      // (forward till they meet, and behind the back)
      const s = Math.sin(c.u * TAU)
      p.Lfw = p.Rfw = 0.45 * s - 0.05
      p.Lout = p.Rout = 0.22 - 0.24 * Math.abs(s)
      p.by = 0.1 * Math.sin(c.t * 1.3)
      p.hy = -0.008 * Math.abs(s)
      p.nz = 0.06 * Math.sin(c.t * 0.9)
    },
  }),
  act('hug-self', 'מחבקים את עצמם', 'stand', 4, {
    tags: ['rest'],
    upper: both,
    base: { L: ['body', -0.95, 0.72, 0.02], R: ['body', -0.85, 0.58, 0.02], Ltip: 1.4, Rtip: 1.4, Lwt: 0.7, Rwt: 0.7, Lfi: 0.3, Rfi: 0.3, bx: 0.1, nx: 0.12 },
    play: (p, c) => {
      const s = Math.max(0, Math.sin(c.t * 7)) * (Math.sin(c.t * 1.1) > 0.1 ? 1 : 0)
      p.Ly += 0.05 * s
      p.Ry -= 0.05 * s
      p.bz = 0.03 * Math.sin(c.u * TAU)
    },
  }),
  act('wag', 'נוזפים באצבע', 'talk', 2.4, {
    tags: ['friends'],
    loop: false,
    upper: both,
    mood: 'angry',
    talks: true,
    base: { L: ['body', 1.3, 0.2, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9 },
    keys: [
      [0, { R: 0, L: 0, Rfi: 0.35, bx: 0, nx: 0 }],
      [0.2, { R: ['chest', 0.14, -0.05, 0.62], L: ['body', 1.3, 0.2, 0.012], Rpalm: [0.2, 0, 1], Rfi: 0.75, bx: 0.1, nx: 0.06, Rws: 0 }],
      [0.3, { Rws: 0.3, R: ['chest', 0.18, -0.06, 0.62] }],
      [0.4, { Rws: -0.25, R: ['chest', 0.1, -0.04, 0.62], nx: 0.1 }],
      [0.5, { Rws: 0.3, R: ['chest', 0.18, -0.06, 0.62] }],
      [0.6, { Rws: -0.25, R: ['chest', 0.1, -0.04, 0.62] }],
      [0.72, { Rws: 0, R: ['chest', 0.14, -0.05, 0.62], L: ['body', 1.3, 0.2, 0.012], Rfi: 0.75, bx: 0.08, nx: 0.12 }],
      [1, { R: 0, L: 0, Rfi: 0.35, bx: 0, nx: 0 }],
    ],
  }),
  act('shoe', 'מנערים אבן מהנעל', 'stand', 2.6, {
    tags: ['all'],
    loop: false,
    steps: true,
    base: { Lout: 0.3, Rout: 0.25, Lel: 0.4, Rel: 0.4, nx: 0.35, bx: 0.1 },
    keys: [
      [0, { hx: 0, pz: 0, FRy: 0, FRz: 0, FRp: 0, nx: 0.1 }],
      [0.24, { hx: 0.075, pz: 0.05, FRy: 0.13, FRz: 0.14, FRp: 0.2, nx: 0.4 }],
      [0.36, { hx: 0.075, FRy: 0.14, FRz: 0.16, FRp: -0.3 }],
      [0.46, { FRy: 0.13, FRp: 0.4 }],
      [0.56, { FRy: 0.14, FRp: -0.3 }],
      [0.68, { hx: 0.075, pz: 0.05, FRy: 0.12, FRz: 0.13, FRp: 0.3, nx: 0.4 }],
      [0.9, { hx: 0.02, FRy: 0, FRz: 0, FRp: 0 }],
      [1, { hx: 0, pz: 0, FRy: 0, FRz: 0, FRp: 0, nx: 0.1 }],
    ],
  }),
]
