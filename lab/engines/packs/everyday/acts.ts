import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import type { Pack } from '../pack'

// Pack 8: the small things everyone does (update-v1/behaviour/B-acts.md, section 4). Each is told once and is over: whoever
// did it stands again as they stood.

/** So much of a jerk is on at `u`, that began at `at` and lasts `long` of the round: quick in, slower out. */
const jerk = (u: number, at: number, long: number) => {
  const t = (u - at) / long
  return t > 0 && t < 1 ? Math.sin(Math.PI * Math.sqrt(t)) : 0
}
const BOTH = { arms: 'both', back: 1 } as const

export const PACK: Pack = {
  acts: [
    act('sneeze', "אפצ'י", 'stand', 3.6, {
      tags: ['all'],
      loop: false,
      upper: BOTH,
      mood: 'sneeze',
      hits: [0.52],
      keys: [
        [0, { R: 0, Rsw: 0, Rfi: 0.35, L: 0, bx: 0, nx: 0, ny: 0, by: 0 }],
        // (it comes… it does not… it does)
        [0.2, { R: ['head', 0.04, -0.03, 0.24], Rsw: 0.5, Rfi: 0.2, bx: -0.12, nx: -0.3 }],
        [0.29, { R: ['head', 0.04, -0.04, 0.22], bx: -0.09, nx: -0.2 }],
        [0.44, { R: ['head', 0.04, -0.03, 0.28], Rsw: 0.6, bx: -0.24, nx: -0.5, ny: 0, by: 0 }],
        [0.52, { R: ['chest', -0.66, 0.16, 0.34], Rsw: 1.25, Rfi: 0.9, bx: 0.52, nx: 0.42, ny: -0.4, by: 0.1 }],
        [0.64, { R: ['chest', -0.66, 0.16, 0.34], Rsw: 1.25, Rfi: 0.9, bx: 0.42, nx: 0.36, ny: -0.4, by: 0.1 }],
        [0.8, { bx: 0.05, nx: 0.02, ny: 0, by: 0 }],
        [1, { R: 0, Rsw: 0, Rfi: 0.35, L: 0, bx: 0, nx: 0, ny: 0, by: 0 }],
      ],
    }),
    act('cough', 'משתעלים', 'stand', 3.4, {
      tags: ['all'],
      loop: false,
      upper: BOTH,
      mood: 'cough',
      hits: [0.34, 0.52],
      // upright, a fist before the mouth with its elbow down, a hand on the chest: nothing of a sneeze in it
      keys: [
        [0, { R: 0, L: 0, Rsw: 0, Rfi: 0.35, bx: 0, nx: 0 }],
        [0.24, { R: ['head', 0, 0.02, 0.178], Rthumb: [0.5, 0.5, -0.6], Rsw: -0.15, Rfi: 1.7, L: ['body', -0.1, 0.72, 0.02], Lfi: 0.25, bx: 0, nx: 0.06 }],
        [0.74, { R: ['head', 0, 0.02, 0.178], Rthumb: [0.5, 0.5, -0.6], Rsw: -0.15, Rfi: 1.7, L: ['body', -0.1, 0.72, 0.02], Lfi: 0.25, bx: 0.02, nx: 0.08 }],
        [1, { R: 0, L: 0, Rsw: 0, Rfi: 0.35, Lfi: 0.35, bx: 0, nx: 0 }],
      ],
      play: (p, c) => {
        const k = jerk(c.u, 0.32, 0.14) + jerk(c.u, 0.5, 0.16)
        p.bx += 0.13 * k
        p.nx += 0.12 * k
        p.hy -= 0.012 * k
      },
    }),
    act('nose-blow', 'מקנחים את האף', 'stand', 5.6, {
      tags: ['all'],
      loop: false,
      upper: BOTH,
      mood: 'cough',
      holds: [{ what: 'tissue', hand: 'R', from: 0.12, to: 0.9 }],
      base: { Rfi: 0.95, Lfi: 0.8 },
      keys: [
        [0, { R: 0, L: 0, Rtip: 1, Ltip: 1, bx: 0, nx: 0, ny: 0, Rsw: 0, Lsw: 0 }],
        [0.12, { R: ['body', 0.95, 0.02, 0.02], Rsw: 0.2, nx: 0.12 }],
        [0.3, { R: ['head', 0.014, 0.025, 0.205], L: ['head', 0.014, 0.025, 0.205], Rpalm: [0.9, 0, -0.5], Lpalm: [-0.9, 0, -0.5], Rtip: 1.4, Ltip: 1.4, Rsw: 0.5, Lsw: 0.5, bx: 0.12, nx: 0.24 }],
        [0.58, { R: ['head', 0.014, 0.025, 0.205], L: ['head', 0.014, 0.025, 0.205], Rtip: 1.4, Ltip: 1.4, Rsw: 0.5, Lsw: 0.5, bx: 0.12, nx: 0.24, ny: 0 }],
        // (did anyone hear?)
        [0.68, { R: ['chest', -0.25, -0.25, 0.42], L: 0, Rtip: 1, Ltip: 1, Rsw: 0, Lsw: 0, bx: 0.02, nx: 0.05, ny: 0.6 }],
        [0.78, { R: ['chest', -0.25, -0.25, 0.42], nx: 0.02, ny: 0.55 }],
        [0.9, { R: ['body', 0.95, 0.02, 0.02], Rsw: 0.2, ny: -0.1 }],
        [1, { R: 0, L: 0, Rsw: 0, bx: 0, nx: 0, ny: 0 }],
      ],
      play: (p, c) => {
        // two blows, the head shaken by each
        const k = jerk(c.u, 0.33, 0.1) + 1.2 * jerk(c.u, 0.45, 0.12)
        p.bx += 0.14 * k
        p.nx += 0.1 * k + 0.025 * k * Math.sin(c.t * 40)
      },
      meets: [{ u: 0.44, hand: 'L', what: 'thing' }],
    }),
    act('back-scratch', 'מגרדים בגב', 'stand', 7.5, {
      tags: ['all'],
      loop: false,
      mood: 'itch',
      base: { Rfi: 0.8, Lfi: 0.8, FLx: 0.02, FRx: 0.02 },
      keys: [
        [0, { R: 0, L: 0, bx: 0, bz: 0, nx: 0, nz: 0, px: 0, hx: 0, hy: 0, Rsw: 0, Lsw: 0 }],
        // over the shoulder: no…
        [0.14, { R: ['body', 2.75, 1.02, 0.05], Rtip: 1.5, Rsw: 1.5, bx: 0.1, nx: 0.22, nz: 0.2, bz: -0.1 }],
        [0.36, { R: ['body', 2.75, 0.98, 0.05], Rtip: 1.5, Rsw: 1.5, bx: 0.18, nx: 0.25, nz: 0.22, bz: -0.16, L: 0 }],
        // …from under, and up: there
        [0.54, { R: 0, Rtip: 1, Rsw: 0, L: ['body', 2.75, 0.42, 0.03], Lwt: 1.2, Lsw: 0.3, bx: 0.06, nx: 0, nz: 0, bz: 0.08 }],
        [0.62, { R: 0, L: ['body', 2.75, 0.55, 0.03], Lwt: 1.2, Lsw: 0.3, bx: -0.1, nx: -0.3, nz: -0.12, bz: 0.12 }],
        [0.88, { R: 0, L: ['body', 2.75, 0.55, 0.03], Lwt: 1.2, Lsw: 0.3, bx: -0.12, nx: -0.34, nz: -0.14, bz: 0.12 }],
        [1, { R: 0, L: 0, Lwt: 0.25, Lsw: 0, bx: 0, bz: 0, nx: 0, nz: 0 }],
      ],
      play: (p, c) => {
        // it wriggles after what it cannot reach, and scratches what it can
        const a = smooth(0.12, 0.18, c.u) * (1 - smooth(0.38, 0.44, c.u))
        const b = smooth(0.58, 0.64, c.u) * (1 - smooth(0.88, 0.94, c.u))
        const s = Math.sin(c.t * 9)
        p.bz += 0.12 * a * s
        p.pz -= 0.05 * a * s
        p.hx += 0.02 * a * s
        p.Lfi += 0.35 * b * Math.sin(c.t * 17)
        p.Ly += 0.05 * b * Math.sin(c.t * 17)
        p.Ly2 += 0.05 * b * Math.sin(c.t * 17)
        p.hy -= 0.03 * b * (0.5 + 0.5 * Math.sin(c.t * 5))
      },
    }),
    act('watch-look', 'מה השעה', 'stand', 4, {
      tags: ['all', 'work'],
      loop: false,
      upper: BOTH,
      mood: 'surprise',
      holds: [{ what: 'watch', hand: 'L' }],
      base: { Lfi: 0.9, Rfi: 0.8 },
      keys: [
        [0, { L: 0, R: 0, nx: 0, ny: 0, bx: 0, Ltip: 1, Rtip: 1, Lsw: 0, Rsw: 0 }],
        // up and out of the sleeve, the wrist turned to the eyes
        [0.24, { L: ['chest', -0.3, 0.0, 0.5], Lpalm: [0.1, -0.6, 1], Lsw: 0.9, R: ['chest', 0.05, -0.12, 0.42], Rtip: 1.6, nx: 0.24, ny: 0.1, bx: 0.03 }],
        [0.44, { L: ['chest', -0.3, 0.0, 0.5], Lpalm: [0.1, -0.6, 1], Lsw: 0.9, R: ['chest', 0.25, -0.35, 0.4], Rtip: 1.4, nx: 0.24, ny: 0.1 }],
        // (it cannot be! nearer)
        [0.54, { L: ['chest', -0.28, 0.1, 0.5], Lpalm: [0.1, -0.6, 1], Lsw: 1.1, R: ['chest', 0.25, -0.35, 0.4], nx: 0.34, ny: 0.1, bx: 0.1 }],
        [0.8, { L: ['chest', -0.28, 0.1, 0.5], Lpalm: [0.1, -0.6, 1], Lsw: 1.1, R: ['chest', 0.3, -0.4, 0.4], nx: 0.3, ny: 0.1, bx: 0.06 }],
        [1, { L: 0, R: 0, nx: 0, ny: 0, bx: 0, Ltip: 1, Rtip: 1, Lsw: 0, Rsw: 0 }],
      ],
    }),
    act('keys', 'איפה המפתחות', 'stand', 8.5, {
      tags: ['all'],
      loop: false,
      mood: 'think',
      holds: [{ what: 'keys', hand: 'R', from: 0.75 }],
      base: { Lfi: 0.2, Rfi: 0.2 },
      hits: [0.12, 0.18, 0.36, 0.42, 0.66],
      keys: [
        [0, { L: ['body', 0.9, 0.1, 0.02], R: ['body', 0.9, 0.1, 0.02], bx: 0.12, nx: 0.3, by: 0, ny: 0 }],
        [0.22, { L: ['body', 0.9, 0.1, 0.02], R: ['body', 0.9, 0.1, 0.02], bx: 0.12, nx: 0.3, by: 0, ny: 0 }],
        // the back ones
        [0.32, { L: ['body', 2.35, 0.06, 0.02], R: ['body', 2.35, 0.06, 0.02], Lwt: 1, Rwt: 1, bx: -0.04, nx: 0.05, by: 0.12, ny: 0.35 }],
        [0.46, { L: ['body', 2.35, 0.06, 0.02], R: ['body', 2.35, 0.06, 0.02], Lwt: 1, Rwt: 1, bx: -0.04, nx: -0.1, by: -0.12, ny: -0.35 }],
        // and again the first
        [0.58, { L: ['body', 0.9, 0.1, 0.02], R: ['body', 0.9, 0.08, 0.02], Lwt: 0.25, Rwt: 0.25, bx: 0.14, nx: 0.34, by: 0, ny: 0, Rfi: 0.3 }],
        [0.72, { L: ['body', 0.9, 0.1, 0.02], R: ['body', 0.9, 0.02, 0.02], bx: 0.16, bz: -0.06, nx: 0.36, Rfi: 0.8 }],
        [0.84, { L: ['body', 0.95, 0.05, 0.03], R: ['head', 0.2, 0.1, 0.34], Rthumb: [0.6, 0.1, -1], Rfi: 1.3, bx: -0.05, bz: 0, nx: -0.05, ny: -0.15 }],
        [1, { L: ['body', 0.95, 0.05, 0.03], R: ['head', 0.2, 0.08, 0.34], Rthumb: [0.6, 0.1, -1], Rfi: 1.3, bx: -0.04, nx: 0, ny: -0.1 }],
      ],
      play: (p, c) => {
        // pat, pat; and at the end they ring
        const pat = 0.035 * Math.max(0, Math.sin(c.u * TAU * 16)) * (1 - smooth(0.66, 0.7, c.u))
        for (const q of ['Lz', 'Rz', 'Lz2', 'Rz2'] as const) p[q] += pat
        p.Ttl = 0.5 * smooth(0.8, 0.85, c.u) * Math.sin(c.t * 14)
      },
    }),
    act('tie-shoe', 'קושרים שרוך', 'stand', 6.4, {
      tags: ['all'],
      loop: false,
      rest: 'kneel',
      // (the knee in between the arms: one elbow out on each side of it)
      base: { bx: 0.5, px: 0.3, nx: 0.05, FLx: -0.05, FLkn: -0.12, Lfi: 0.9, Rfi: 0.9, Ltip: 1.6, Rtip: 1.6, Lsw: 0.75, Rsw: 0.3, Lpalm: [-1, -0.3, 0], Rpalm: [1, -0.3, 0] },
      keys: [
        [0, { L: ['room', 0.16, 0.03, 0.47], R: ['room', -0.03, 0.03, 0.47] }],
        // the two ends crossed, pulled; two loops made; and pulled tight, up and out
        [0.2, { L: ['room', 0.13, 0.05, 0.47], R: ['room', -0.06, 0.06, 0.47] }],
        [0.32, { L: ['room', 0.24, 0.12, 0.46], R: ['room', 0.06, 0.12, 0.46], bx: 0.46 }],
        [0.44, { L: ['room', 0.13, 0.03, 0.47], R: ['room', -0.06, 0.03, 0.47], bx: 0.52 }],
        [0.54, { L: ['room', 0.13, 0.09, 0.47], R: ['room', -0.06, 0.03, 0.47] }],
        [0.64, { L: ['room', 0.13, 0.03, 0.47], R: ['room', -0.06, 0.09, 0.47] }],
        [0.8, { L: ['room', 0.27, 0.13, 0.46], R: ['room', 0.1, 0.13, 0.46], bx: 0.44 }],
        [1, { L: ['room', 0.18, 0.05, 0.46], R: ['room', 0.0, 0.05, 0.46], bx: 0.44 }],
      ],
    }),
    act('glasses', 'מנקים משקפיים', 'stand', 10, {
      tags: ['all', 'read'],
      loop: false,
      mood: 'think',
      holds: [
        { what: 'spectacles', hand: 'R' },
        { what: 'rag', hand: 'L', from: 0.26, to: 0.62 },
      ],
      base: { Rfi: 0.75, Lfi: 0.7, Rpalm: [1, 0, 0], Rtip: 1.7 },
      keys: [
        // off the nose, a breath on them
        [0, { R: ['head', 0.08, 0.16, 0.21], L: 0, Rsw: -0.2, nx: 0, bx: 0 }],
        [0.12, { R: ['head', 0.09, 0.03, 0.3], Rsw: -0.2, nx: 0.12, bx: 0.03, L: 0 }],
        [0.22, { R: ['head', 0.09, 0.03, 0.28], nx: 0.2, bx: 0.08, L: ['body', 0.9, 0.05, 0.02] }],
        // the cloth on a flat hand, round and round on the glass
        [0.32, { R: ['chest', 0.02, 0, 0.46], Rthumb: [0, 0.2, -1], Rsw: -0.2, L: ['other', 0.07, 0, 0.06], Lpalm: [0, 0, -1], Lfi: 0.15, nx: 0.24, bx: 0.03 }],
        [0.56, { R: ['chest', 0.02, 0, 0.46], Rthumb: [0, 0.2, -1], Rsw: -0.2, L: ['other', 0.07, 0, 0.06], Lpalm: [0, 0, -1], Lfi: 0.15, nx: 0.24, bx: 0.03 }],
        // held to the light
        [0.68, { R: ['head', 0.04, 0.26, 0.4], Rpalm: [1, 0, 0], L: 0, nx: -0.32, bx: -0.08, Rsw: 0 }],
        [0.82, { R: ['head', 0.04, 0.26, 0.4], Rpalm: [1, 0, 0], nx: -0.32, nz: 0.12, bx: -0.08, Rsw: 0, L: 0 }],
        // and on
        [0.93, { R: ['head', 0.08, 0.16, 0.25], nx: 0, nz: 0, bx: 0, Rsw: -0.2 }],
        [1, { R: ['head', 0.08, 0.16, 0.21], L: 0, nx: 0, bx: 0, Rsw: -0.2 }],
      ],
      play: (p, c) => {
        const on = smooth(0.3, 0.34, c.u) * (1 - smooth(0.54, 0.58, c.u))
        p.Lx += 0.025 * on * Math.sin(c.t * 11)
        p.Ly += 0.025 * on * Math.cos(c.t * 11)
        // (the breath)
        p.nx += 0.12 * jerk(c.u, 0.12, 0.12)
      },
    }),
    act('hot', 'חם לי', 'stand', 6, {
      tags: ['all'],
      upper: BOTH,
      mood: 'hot',
      base: { Rfi: 1.2, Lfi: 0.05, Ltip: 1 },
      keys: [
        // the shirt pulled off the skin for some air, the head back and blowing up at the brow, a flat hand for a fan before the face
        [0, { R: ['chest', -0.42, -0.12, 0.33], Rsw: 0.5, L: ['head', 0.22, -0.03, 0.31], Lpalm: [-0.6, 0, -0.8], Lsw: 0, nx: -0.2, nz: 0, ny: 0, bx: -0.12 }],
        [0.48, { R: ['chest', -0.42, -0.12, 0.33], Rsw: 0.5, L: ['head', 0.22, -0.03, 0.31], Lpalm: [-0.6, 0, -0.8], Lsw: 0, nx: -0.16, nz: 0.06, bx: -0.1 }],
        // and the brow wiped with the back of the hand, all of it, slowly
        [0.6, { L: ['head', -0.02, 0.17, 0.17], Lpalm: [0, 0, 1], Ltip: 0, Lsw: 1.5, nx: 0.05, nz: 0, bx: 0.04 }],
        [0.86, { R: ['chest', -0.42, -0.12, 0.33], Rsw: 0.5, L: ['head', 0.14, 0.17, 0.15], Lpalm: [0, 0, 1], Ltip: 0, Lsw: 1.5, nx: 0.05, ny: -0.3 }],
      ],
      play: (p, c) => {
        const k = 1 - smooth(0.46, 0.52, c.u) + smooth(0.95, 0.99, c.u)
        const s = Math.sin(c.u * TAU * 16)
        p.Lwf += 0.7 * k * s
        p.Lz += 0.04 * k * s
        p.Rz += 0.13 * k * Math.max(0, Math.sin(c.u * TAU * 8))
      },
    }),
    act('hiccup', 'שיהוק', 'stand', 8, {
      tags: ['all'],
      loop: false,
      upper: BOTH,
      mood: 'hiccup',
      hits: [0.07, 0.17, 0.27, 0.8],
      keys: [
        [0, { R: 0, L: 0, bx: 0, nx: 0, Rtip: 1, Rsw: 0, Rfi: 0.35, Lfi: 0.35 }],
        // three that come by themselves: after the first a hand is on the mouth, and it does not help
        [0.08, { R: 0, L: 0, bx: 0, nx: 0, Rtip: 1, Rsw: 0, Rfi: 0.35 }],
        [0.13, { R: ['head', -0.03, 0.03, 0.135], Rpalm: [0, 0, -1], Rtip: 1.4, Rfi: 0.1, Rsw: 0.5, L: 0, nx: 0.05 }],
        [0.4, { R: ['head', -0.03, 0.03, 0.135], Rpalm: [0, 0, -1], Rtip: 1.4, Rfi: 0.1, Rsw: 0.5, L: 0, nx: 0.05, Lfi: 0.35 }],
        // the breath held: tall, the chest out, the arms stiff, not a move
        [0.5, { R: 0, L: 0, Rtip: 1, Rsw: 0, bx: -0.2, nx: -0.05, Rfi: 1.6, Lfi: 1.6 }],
        [0.77, { R: 0, L: 0, bx: -0.24, nx: -0.05, Rfi: 1.6, Lfi: 1.6 }],
        // …gone? no
        [0.83, { R: ['head', -0.03, 0.03, 0.135], Rpalm: [0, 0, -1], Rtip: 1.4, Rfi: 0.1, Rsw: 0.5, L: 0, bx: 0.03, nx: 0.08, Lfi: 0.3 }],
        [0.93, { R: ['head', -0.03, 0.03, 0.135], Rpalm: [0, 0, -1], Rtip: 1.4, Rfi: 0.1, Rsw: 0.5, L: 0, bx: 0.03, nx: 0.08, Lfi: 0.3 }],
        [1, { R: 0, L: 0, bx: 0, nx: 0, Rfi: 0.35, Lfi: 0.35 }],
      ],
      play: (p, c) => {
        const k = jerk(c.u, 0.06, 0.05) + jerk(c.u, 0.16, 0.05) + 1.1 * jerk(c.u, 0.26, 0.05) + 1.4 * jerk(c.u, 0.79, 0.06)
        p.hy += 0.085 * k
        p.bx -= 0.2 * k
        p.nx -= 0.22 * k
        p.FLy += 0.03 * k
        p.FRy += 0.03 * k
        p.FLp += 0.5 * k
        p.FRp += 0.5 * k
        // (the arms only jump with it; and are held off the sides with the breath)
        const held = smooth(0.42, 0.5, c.u) * (1 - smooth(0.78, 0.84, c.u))
        for (const s of ['L', 'R'] as const) {
          p[`${s}out`] += 0.2 * k + 0.22 * held
          p[`${s}el`] += 0.15 * k
        }
      },
    }),
  ],
  faces: {
    sneeze: { blinkL: 0.9, blinkR: 0.9, browIn: 0.7, open: 0.55, squint: 0.6 },
    cough: { blinkL: 0.7, blinkR: 0.7, browIn: 0.5, squint: 0.5, round: 0.3 },
    hiccup: { press: 0.5, browOut: 0.6, browIn: 0.3 },
    itch: { browIn: 0.5, squint: 0.4, press: 0.4, blinkL: 0.3, blinkR: 0.3 },
    hot: { round: 0.9, open: 0.15, browIn: 0.6, blinkL: 0.35, blinkR: 0.35 },
  },
  carried: { keys: 'carry-small', spectacles: 'carry-small', watch: 'carry-small' },
  used: { keys: 'keys', spectacles: 'glasses', watch: 'watch-look' },
}
