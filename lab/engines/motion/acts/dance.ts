import { act, type Act } from '../act'
import { smooth, TAU } from '../math'
import type { Pose } from '../pose'

// Dances written by their steps: a foot is told on which beat it goes and to where, and is in the air only on the way;
// the hips go over the foot that bears. (More of them, recorded, are in recorded.ts.)

/** when in the round (0 to 1) it steps, and to where: out, forward, turned */
type Beat = readonly [at: number, x: number, z: number, turn?: number]
/** A foot by its steps: `long` how much of the round a step takes, `up` how high. */
function tread(p: Pose, s: 'L' | 'R', u: number, beats: readonly Beat[], long: number, up: number) {
  const n = beats.length
  let i = n - 1
  while (i >= 0 && beats[i][0] > u) i--
  const to = beats[(i + n) % n]
  const from = beats[(i - 1 + n + n) % n]
  const since = i < 0 ? u + 1 - to[0] : u - to[0]
  const q = Math.min(1, since / long)
  const e = smooth(0, 1, q)
  p[`F${s}x`] += from[1] + (to[1] - from[1]) * e
  p[`F${s}z`] += from[2] + (to[2] - from[2]) * e
  p[`F${s}t`] += (from[3] ?? 0) + ((to[3] ?? 0) - (from[3] ?? 0)) * e
  p[`F${s}y`] += q < 1 ? 0.0045 + up * Math.sin(Math.PI * q) : 0
  p[`F${s}p`] += q < 1 ? 0.35 * Math.sin(Math.PI * q) : 0
}
export const DANCE: Act[] = [
  act('sway', 'ריקוד איטי', 'dance', 3.6, {
    tags: ['dance'],
    mood: 'happy',
    steps: true,
    base: { L: ['chest', 0.1, -0.5, 0.42], R: ['chest', 0.1, -0.5, 0.42], Lwt: 0.6, Rwt: 0.6, Lfi: 0.2, Rfi: 0.2 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.hx += 0.06 * s
      p.pz += 0.09 * s
      p.bz -= 0.12 * s
      p.by += 0.16 * s
      p.nz += 0.08 * Math.sin(c.u * TAU - 0.5)
      p.hy -= 0.012 + 0.012 * Math.cos(c.u * TAU * 2)
      tread(p, 'L', c.u, [[0.02, 0.06, 0.02], [0.52, 0.0, 0]], 0.16, 0.03) // prettier-ignore
      tread(
        p,
        'R',
        c.u,
        [
          [0.27 + 0.25, 0.06, 0.02],
          [0.02, 0.0, 0],
        ].sort((a, b) => a[0] - b[0]) as unknown as Beat[],
        0.16,
        0.03,
      )
      p.Lx += 0.08 * s
      p.Rx -= 0.08 * s
      p.Ly += 0.06 * Math.sin(c.u * TAU + 1)
      p.Ry += 0.06 * Math.sin(c.u * TAU + 2.5)
    },
  }),
  act('hora', 'הורה', 'dance', 2.2, {
    tags: ['dance', 'friends'],
    mood: 'laugh',
    steps: true,
    base: { Lout: 0.62, Rout: 0.62, Lfw: 0.25, Rfw: 0.25, Lel: 0.75, Rel: 0.75, Lfi: 0.8, Rfi: 0.8, Lwt: -0.2, Rwt: 0.9, bx: -0.04 },
    play: (p, c) => {
      // step, behind, step, hop with a kick; and the same to the other side
      const b = c.u * 8
      const hop = Math.abs(Math.sin(b * Math.PI))
      p.hy += -0.035 + 0.05 * hop
      tread(p, 'L', c.u, [[0, 0.2, 0], [0.25, 0.32, 0], [0.5, 0.16, 0.0], [0.625, 0.0, -0.16], [0.75, -0.0, 0]], 0.1, 0.05) // prettier-ignore
      tread(p, 'R', c.u, [[0, 0.0, 0], [0.125, -0.16, -0.16], [0.25, -0.12, 0], [0.5, 0.2, 0], [0.75, 0.0, 0]], 0.1, 0.05) // prettier-ignore
      // the kick on the last beat of each side
      const kR = Math.sin(Math.PI * smooth(0.36, 0.5, c.u)) ** 2
      const kL = Math.sin(Math.PI * smooth(0.86, 1, c.u)) ** 2
      p.FRy += 0.16 * kR
      p.FRz += 0.24 * kR
      p.FRp -= 0.2 * kR
      p.FLy += 0.16 * kL
      p.FLz += 0.24 * kL
      p.FLp -= 0.2 * kL
      const side = Math.sin(c.u * TAU)
      p.hx += 0.1 * Math.sin(c.u * TAU - 0.4)
      p.by -= 0.12 * side
      p.nz += 0.05 * side
      p.Lfw += 0.12 * hop
      p.Rfw += 0.12 * hop
    },
  }),
  act('twist', 'טוויסט', 'dance', 0.9, {
    tags: ['dance'],
    mood: 'laugh',
    vary: 0.15,
    steps: true,
    base: { Lfw: 0.35, Rfw: 0.35, Lout: 0.25, Rout: 0.25, Lel: 1.45, Rel: 1.45, Lfi: 1.1, Rfi: 1.1, hy: -0.07, FLx: 0.02, FRx: 0.02 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.py = 0.42 * s
      p.by = -0.75 * s
      p.ny = 0.3 * s
      p.hy -= 0.02 * Math.cos(c.u * TAU * 2) + 0.05 * (0.5 + 0.5 * Math.sin(c.t * 0.9))
      p.Lfw += 0.35 * s
      p.Rfw -= 0.35 * s
      p.Ltw = 0.4 * s
      p.Rtw = -0.4 * s
      p.FLkn = 0.4 * s
      p.FRkn = -0.4 * s
      p.pz = 0.05 * Math.sin(c.t * 0.9)
    },
  }),
  act('step-touch', 'צעד ונגיעה', 'dance', 1.9, {
    tags: ['dance'],
    mood: 'happy',
    steps: true,
    base: { Lfi: 0.6, Rfi: 0.6 },
    play: (p, c) => {
      tread(p, 'L', c.u, [[0, 0.16, 0], [0.75, -0.04, 0.05]], 0.17, 0.05) // prettier-ignore
      tread(p, 'R', c.u, [[0.25, -0.04, 0.05], [0.5, 0.16, 0]], 0.17, 0.05) // prettier-ignore
      const s = Math.sin(c.u * TAU + 0.35)
      const beat = Math.abs(Math.sin(c.u * TAU * 2))
      p.hx += 0.1 * s
      p.hy += -0.05 + 0.03 * beat
      p.pz += 0.06 * s
      p.bz -= 0.09 * s
      p.by += 0.12 * s
      p.nx += 0.06 * beat
      const swing = Math.sin(c.u * TAU + 0.1)
      p.Lel = 1.35 + 0.25 * beat
      p.Rel = 1.35 + 0.25 * beat
      p.Lfw = 0.35 + 0.35 * swing
      p.Rfw = 0.35 - 0.35 * swing
      p.Lout = 0.3 + 0.12 * beat
      p.Rout = 0.3 + 0.12 * beat
    },
  }),
  act('jump', 'קופצים משמחה', 'dance', 0.72, {
    tags: ['play', 'sport'],
    mood: 'laugh',
    steps: true,
    base: { Lfi: 0.5, Rfi: 0.5, Lel: 1.2, Rel: 1.2 },
    keys: [
      [0, { hy: -0.12, bx: 0.14, FLy: 0, FRy: 0, FLp: 0.02, FRp: 0.02, Lfw: 0.2, Rfw: 0.2, Lout: 0.3, Rout: 0.3, nx: -0.05 }],
      [0.26, { hy: 0.03, bx: 0, FLp: 0.6, FRp: 0.6, FLy: 0, FRy: 0, Lfw: 1.1, Rfw: 1.1 }],
      [0.34, { FLy: 0.03, FRy: 0.03 }],
      [0.52, { hy: 0.14, FLy: 0.13, FRy: 0.13, FLp: 0.5, FRp: 0.5, Lfw: 1.5, Rfw: 1.5, Lout: 0.6, Rout: 0.6, nx: -0.1 }],
      [0.74, { hy: 0.0, FLy: 0, FRy: 0, FLp: 0.25, FRp: 0.25 }],
      [0.86, { hy: -0.09, FLp: 0.02, FRp: 0.02 }],
    ],
  }),
  act('silly', 'משתטים', 'dance', 1.5, {
    tags: ['play', 'wild'],
    mood: 'laugh',
    steps: true,
    base: { Lfi: 0.05, Rfi: 0.05 },
    play: (p, c) => {
      // knees in and out, arms like noodles, the head the other way
      const [s, d] = [Math.sin(c.u * TAU), Math.sin(c.u * TAU * 2)]
      p.hy = -0.1 + 0.03 * d
      p.FLx = p.FRx = 0.07
      p.FLkn = 0.35 * d
      p.FRkn = 0.35 * d
      p.hx = 0.07 * s
      p.pz = 0.12 * s
      p.bz = -0.22 * s
      p.nz = 0.26 * Math.sin(c.u * TAU - 0.6)
      p.ny = 0.2 * d
      p.Lout = 1.1 + 0.5 * s
      p.Rout = 1.1 - 0.5 * s
      p.Lel = 0.9 + 0.7 * Math.sin(c.u * TAU - 0.9)
      p.Rel = 0.9 - 0.7 * Math.sin(c.u * TAU - 0.9)
      p.Lws = 0.4 * Math.sin(c.u * TAU - 1.6)
      p.Rws = -0.4 * Math.sin(c.u * TAU - 1.6)
      p.Ltw = -0.6
      p.Rtw = -0.6
    },
  }),
  act('snap', 'מתנועעים לקצב', 'dance', 1.2, {
    tags: ['dance', 'music'],
    upper: { arms: 'both', back: 0.8 },
    mood: 'happy',
    base: { Lfi: 0.8, Rfi: 0.8 },
    play: (p, c) => {
      const b = Math.abs(Math.sin(c.u * TAU))
      const s = Math.sin(c.u * TAU)
      p.nx = 0.1 * b
      p.nz = 0.08 * s
      p.bz = 0.06 * s
      p.by = 0.08 * s
      p.hx = 0.03 * s
      p.hy = -0.015 + 0.012 * b
      p.Lfw = 0.5 + 0.12 * s
      p.Rfw = 0.5 - 0.12 * s
      p.Lel = 1.5 - 0.3 * Math.max(0, s)
      p.Rel = 1.5 - 0.3 * Math.max(0, -s)
      p.Lout = p.Rout = 0.22
      p.Lfi = 0.6 + 0.6 * Math.max(0, s)
      p.Rfi = 0.6 + 0.6 * Math.max(0, -s)
    },
  }),
]
