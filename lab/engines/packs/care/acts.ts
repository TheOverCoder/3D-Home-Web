import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { atBasin, joined } from '../../motion/pieces'
import { IN, type Key } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 4: washing, and looking good at a mirror (update-v1/behaviour/B-acts.md, section 4). Before a basin or a glass one
// stands with one's back to whoever looks on, so an act here is told by the elbows, the head and the bend of the back too.
// What works on the head goes by its own end to a `lips` place far from the lips (../../tools/care.ts).

/** The razor on a cheek, from the ear down to the jaw (0 to 1); `s`: 1 the right cheek, −1 the left. */
const cheek = (s: 1 | -1, k: number): Key => ({ R: ['lips', s * (0.096 - 0.028 * k), 0.045 - 0.085 * k, -0.028 - 0.022 * k], Rinto: [0, 0, -1] })

/** The comb on the head, its teeth to it: `x` out, `y` up from the lips, `z` back from them, and which way is in. */
const combs = (x: number, y: number, z: number, into: Key['Rinto'], sw: number): Key => ({ R: ['lips', x, y, z], Rinto: into, Rsw: sw })
/** The palms on the cheeks of a face that looks down into a basin. */
const SPLASH: Key['L'] = ['head', 0.03, 0.035, 0.132]
const NEARLY: Key['L'] = ['head', 0.04, 0.0, 0.24]
const TO_FACE: Key['Rpalm'] = [0, 0.8, -0.6]
const HIP: Key['L'] = ['body', 1.25, 0.2, 0.012]
/** The two poses of the strong. */
const ARMS_UP: Key = { L: ['chest', 0.5, 0.42, 0.06], R: ['chest', 0.5, 0.42, 0.06], ny: 0, nx: -0.08, nz: 0, bx: -0.14, by: 0, py: 0, pz: 0 }
const ONE_ARM: Key = { L: HIP, R: ['chest', 0.5, 0.42, 0.06], ny: -0.75, nx: 0, nz: 0, bx: -0.16, by: 0.3, py: 0.35, pz: -0.05 }
const LIP: Key['Rinto'] = [-0.2, 0.15, -0.95]
const [UP, DOWN]: [Key['Rpalm'], Key['Rpalm']] = [
  [0, 1, 0],
  [0, -1, 0],
]

export const PACK: Pack = {
  acts: [
    act('wash-soap', 'שוטפים ידיים בסבון', 'home', 9, {
      tags: ['wash', 'all', 'clean'],
      hits: [0.87, 0.94],
      ...joined(atBasin(), {
        holds: [
          { what: 'soap', hand: 'R', from: 0.05, to: 0.3 },
          { what: 'suds', hand: 'L', from: 0.3, to: 0.66 },
        ],
        keys: [
          // the soap from the basin's side, round and round on the left palm
          [0, { L: ['room', 0.02, 0.08, 0.1], Lpalm: UP, R: ['room', 0.16, 0.06, 0.08], Rpalm: DOWN, Rfi: 0.35, Lfi: 0.15 }],
          [0.06, { L: ['room', 0.02, 0.08, 0.1], Lpalm: UP, R: ['room', 0.16, 0.05, 0.08], Rpalm: DOWN, Rfi: 0.35 }],
          [0.13, { L: ['room', 0.02, 0.1, 0.1], Lpalm: UP, R: ['room', 0, 0.17, 0.1], Rpalm: DOWN }],
          [0.29, { L: ['room', 0.02, 0.1, 0.1], Lpalm: UP, R: ['room', 0, 0.17, 0.1], Rpalm: DOWN }],
          // between the fingers, up where it is seen
          [0.38, { L: ['room', 0.028, 0.2, 0.08], Lpalm: [-1, 0, 0], R: ['room', 0.028, 0.2, 0.08], Rpalm: [1, 0, 0], Rfi: 0.12, Lfi: 0.12, bx: 0.1 }],
          [0.6, { L: ['room', 0.028, 0.2, 0.08], Lpalm: [-1, 0, 0], R: ['room', 0.028, 0.2, 0.08], Rpalm: [1, 0, 0], bx: 0.1 }],
          // under the tap
          [0.68, { L: ['room', 0.02, 0.01, 0.13], Lpalm: UP, R: ['room', 0.02, 0.06, 0.13], Rpalm: DOWN, bx: 0.22 }],
          [0.8, { L: ['room', 0.02, 0.01, 0.13], Lpalm: UP, R: ['room', 0.02, 0.06, 0.13], Rpalm: DOWN, Rfi: 0.4, Lfi: 0.4, bx: 0.22 }],
          // and two shakes
          [0.84, { L: ['room', 0.1, 0.2, 0.05], Lpalm: DOWN, R: ['room', 0.1, 0.2, 0.05], Rpalm: DOWN, Rfi: 1, Lfi: 1, bx: 0.1 }],
          [0.87, { L: ['room', 0.1, 0.06, 0.1], Lpalm: DOWN, R: ['room', 0.1, 0.06, 0.1], Rpalm: DOWN, Rfi: 0, Lfi: 0 }],
          [0.905, { L: ['room', 0.1, 0.2, 0.05], Lpalm: DOWN, R: ['room', 0.1, 0.2, 0.05], Rpalm: DOWN, Rfi: 1, Lfi: 1 }],
          [0.94, { L: ['room', 0.1, 0.06, 0.1], Lpalm: DOWN, R: ['room', 0.1, 0.06, 0.1], Rpalm: DOWN, Rfi: 0, Lfi: 0, bx: 0.14 }],
        ],
        meets: [{ u: 0.74, hand: 'L', what: 'piece' }],
        play: (p, c) => {
          const [s, o] = [Math.sin(c.u * TAU * 14), Math.cos(c.u * TAU * 14)]
          if (c.u > 0.12 && c.u < 0.3) [p.Rx, p.Rz] = [p.Rx + 0.02 * s, p.Rz + 0.03 * o]
          else if (c.u > 0.37 && c.u < 0.61) [p.Ry, p.Ly, p.Rz, p.Lz] = [p.Ry + 0.03 * s, p.Ly - 0.03 * s, p.Rz + 0.01 * s, p.Lz - 0.01 * s]
          else if (c.u > 0.68 && c.u < 0.8) [p.Rz, p.Lz] = [p.Rz + 0.025 * s, p.Lz - 0.025 * s]
        },
      }),
    }),
    act('dry-towel', 'מנגבים במגבת', 'home', 8, {
      tags: ['wash', 'all'],
      needs: { fam: 'towels', at: 'stand', far: 0.4 },
      // off its bar, both hands in it, rubbed one over the other; then the cheeks; and only at the end back on its bar
      holds: [{ what: 'towel', hand: 'R', from: 0.06, to: 0.94 }],
      base: { Rfi: 1.1, Lfi: 0.35 },
      keys: [
        [0, { L: 0, R: ['chest', -0.1, -0.05, 0.75], nx: 0.02, bx: 0.05 }],
        [0.06, { L: 0, R: ['chest', -0.1, -0.05, 0.84], bx: 0.1, nx: 0.02 }],
        [0.16, { L: ['other', 0.05, -0.02, 0.02], Lpalm: [-1, 0, 0], R: ['chest', -0.18, -0.25, 0.58], Rpalm: [1, -0.4, 0], nx: 0.26, bx: 0.02 }],
        [0.5, { L: ['other', 0.05, -0.02, 0.02], Lpalm: [-1, 0, 0], R: ['chest', -0.18, -0.25, 0.58], Rpalm: [1, -0.4, 0], nx: 0.26, bx: 0.02 }],
        [0.6, { L: ['head', 0.05, 0.02, 0.15], Lpalm: [-0.4, 0, -1], R: ['head', 0.05, 0.02, 0.17], Rpalm: [0.4, 0, -1], nx: 0.3, bx: 0.1 }],
        [0.8, { L: ['head', 0.05, 0.02, 0.15], Lpalm: [-0.4, 0, -1], R: ['head', 0.05, 0.02, 0.17], Rpalm: [0.4, 0, -1], nx: 0.3, bx: 0.1 }],
        [0.94, { L: 0, R: ['chest', -0.1, -0.05, 0.84], bx: 0.1, nx: 0.02, nz: 0 }],
      ],
      meets: [
        { u: 0.35, hand: 'L', what: 'thing' },
        { u: 0.94, hand: 'R', what: 'piece' },
      ],
      play: (p, c) => {
        const rub = Math.sin(c.u * TAU * 16)
        const hands = smooth(0.18, 0.22, c.u) * (1 - smooth(0.44, 0.48, c.u))
        p.Rz += 0.035 * hands * rub
        p.Lz -= 0.06 * hands * rub
        // (the face up and down in it)
        const face = smooth(0.62, 0.65, c.u) * (1 - smooth(0.76, 0.79, c.u))
        p.Ry += 0.025 * face * rub
        p.Ly += 0.025 * face * rub
      },
    }),
    act('shave', 'מתגלחים', 'home', 10, {
      tags: ['looks'],
      from: 18,
      mood: 'lips',
      ...joined(atBasin(), {
        holds: [
          { what: 'razor', hand: 'R' },
          { what: 'foam', hand: 'mouth' },
        ],
        base: { L: ['room', 0.2, 0.02, 0.03], Lfi: 0.5, Lwt: 0.6, Rfi: 1.25 },
        keys: [
          // one cheek twice, a rinse under the tap, the other cheek
          [0, { R: ['room', 0, 0.1, 0.1], Rthumb: [0, 0.3, 1], Rsw: 0.2, nx: 0.15, ny: 0, bx: 0.15 }],
          [0.12, { ...cheek(1, 0), Rsw: 0.9, nx: -0.22, ny: 0.55, bx: 0.1 }],
          [0.26, { ...cheek(1, 1), Rsw: 0.6, nx: -0.32, ny: 0.55 }],
          [0.32, { ...cheek(1, 0), Rsw: 0.9, nx: -0.22, ny: 0.55 }],
          [0.45, { ...cheek(1, 1), Rsw: 0.6, nx: -0.32, ny: 0.55, bx: 0.1 }],
          [0.56, { R: ['room', 0, 0.1, 0.1], Rthumb: [0, 0.3, 1], Rsw: 0.2, nx: 0.15, ny: 0, bx: 0.15 }],
          [0.68, { ...cheek(-1, 0), Rsw: 0.9, nx: -0.22, ny: -0.6, bx: 0.1 }],
          [0.85, { ...cheek(-1, 1), Rsw: 0.6, nx: -0.32, ny: -0.6, bx: 0.1 }],
        ],
      }),
    }),
    act('comb', 'מסתרקים', 'home', 7, {
      tags: ['looks'],
      needs: { fam: 'mirror', at: 'stand', far: 0.45 },
      holds: [{ what: 'comb', hand: 'R' }],
      base: { L: HIP, Lfi: 0.9, Lsw: 0.6, Rfi: 1.25 },
      keys: [
        // (below where a hat would be) from the temple and down, twice; then the other hand smooths what is left, and a look from each side
        [0, { ...combs(0.135, 0.075, -0.06, [1, -0.1, 0], 0.9), nz: 0.08, ny: 0.15, nx: 0.05, L: HIP }],
        [0.12, { ...combs(0.14, 0.045, -0.09, [1, -0.1, 0], 0.8), nz: 0.2, ny: 0.25, L: HIP }],
        [0.22, { ...combs(0.15, 0.025, -0.075, [1, 0, 0], 0.7), nz: 0.24, ny: 0.25 }],
        [0.3, { ...combs(0.2, 0.03, -0.05, [1, -0.1, 0], 0.8), nz: 0.14 }],
        [0.38, { ...combs(0.135, 0.075, -0.06, [1, -0.1, 0], 0.9), nz: 0.08, L: HIP }],
        [0.5, { ...combs(0.14, 0.045, -0.09, [1, -0.1, 0], 0.8), nz: 0.2, L: HIP }],
        [0.6, { ...combs(0.15, 0.025, -0.075, [1, 0, 0], 0.7), nz: 0.24, ny: 0.25, L: ['head', 0.125, 0.1, 0.02], Lpalm: [-1, 0, 0], Ltip: 1.4, Lsw: 1.1 }],
        [0.74, { ...combs(0.2, -0.12, 0.05, [1, -0.1, -0.2], 0.4), nz: -0.12, ny: -0.35, L: ['head', 0.13, 0.05, 0], Lpalm: [-1, 0, 0], Ltip: 1.4 }],
        [0.88, { ...combs(0.2, -0.12, 0.05, [1, -0.1, -0.2], 0.4), nz: -0.1, ny: -0.3, L: ['head', 0.19, 0, 0.03], Lpalm: [-1, 0, 0], Ltip: 1.4 }],
      ],
    }),
    act('teeth', 'מצחצחים שיניים', 'home', 8, {
      tags: ['wash', 'looks'],
      mood: 'laugh',
      ...joined(atBasin(), {
        holds: [{ what: 'toothbrush', hand: 'R' }],
        base: { L: ['room', 0.2, 0.02, 0.03], Lfi: 0.5, Lwt: 0.6, Rfi: 1.25 },
        keys: [
          [0, { R: ['chest', 0, -0.3, 0.55], Rinto: [-0.35, 0, -0.93], Rsw: 0.6, nx: 0.05, nz: 0, bx: 0.1 }],
          [0.1, { R: ['lips', 0.004, 0, 0.002], Rinto: [-0.35, 0, -0.93], Rsw: 0, nx: 0, bx: 0.1 }],
          [0.38, { R: ['lips', 0.004, 0, 0.002], Rinto: [-0.35, 0, -0.93], Rsw: 0, nz: 0.12 }],
          [0.46, { R: ['lips', -0.004, 0.003, 0.002], Rinto: [-0.35, 0, -0.93], Rsw: 0, nz: 0.02 }],
          [0.68, { R: ['lips', -0.004, 0.003, 0.002], Rinto: [-0.35, 0, -0.93], Rsw: 0, nz: 0.02, bx: 0.1, nx: 0 }],
          // (and out with it)
          [0.8, { R: ['chest', 0.1, -0.3, 0.5], Rinto: [-0.35, 0, -0.93], Rsw: 0.4, nz: 0, nx: 0.3, bx: 0.5 }],
          [0.88, { R: ['chest', 0.1, -0.3, 0.5], Rinto: [-0.35, 0, -0.93], Rsw: 0.4, nx: 0.36, bx: 0.52 }],
        ],
        meets: [
          { u: 0.24, hand: 'R', what: 'mouth' },
          { u: 0.24, hand: 'L', what: 'piece' },
        ],
        play: (p, c) => {
          if (p.Rs === IN.lips && p.Rk < 0.01 && c.u > 0.12 && c.u < 0.66) p.Rx += 0.024 * Math.sin((c.u - 0.24) * TAU * 22)
        },
      }),
    }),
    act('face-splash', 'שוטפים פנים', 'home', 7, {
      tags: ['wash', 'all'],
      mood: 'sleep',
      hits: [0.3, 0.68],
      ...joined(atBasin(), {
        base: { Lfi: 0.5, Rfi: 0.5, bx: 0.42, nx: 0.3, Ltip: 1.3, Rtip: 1.3 },
        keys: [
          // both hands full from the tap, and the face goes down to them, twice
          [0, { L: ['room', 0.03, 0.02, 0.13], R: ['room', 0.03, 0.02, 0.13], Lpalm: UP, Rpalm: UP, bx: 0.42, nx: 0.3 }],
          [0.12, { L: ['room', 0.03, 0.02, 0.13], R: ['room', 0.03, 0.02, 0.13], Lpalm: UP, Rpalm: UP, bx: 0.42, nx: 0.3 }],
          [0.19, { L: NEARLY, R: NEARLY, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.46, nx: 0.3 }],
          [0.24, { L: SPLASH, R: SPLASH, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.5, nx: 0.4 }],
          [0.38, { L: SPLASH, R: SPLASH, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.5, nx: 0.4 }],
          [0.5, { L: ['room', 0.03, 0.02, 0.13], R: ['room', 0.03, 0.02, 0.13], Lpalm: UP, Rpalm: UP, bx: 0.42, nx: 0.3 }],
          [0.57, { L: NEARLY, R: NEARLY, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.46, nx: 0.3 }],
          [0.62, { L: SPLASH, R: SPLASH, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.5, nx: 0.4 }],
          [0.76, { L: SPLASH, R: SPLASH, Lpalm: TO_FACE, Rpalm: TO_FACE, bx: 0.5, nx: 0.4 }],
          // (up for air, dripping)
          [0.88, { L: ['room', 0.12, 0.1, 0.06], R: ['room', 0.12, 0.1, 0.06], Lpalm: UP, Rpalm: UP, bx: 0.4, nx: 0 }],
        ],
        meets: [
          { u: 0.06, hand: 'R', what: 'piece' },
          { u: 0.31, hand: 'R', what: 'mouth' },
        ],
        play: (p, c) => {
          if ((c.u > 0.26 && c.u < 0.37) || (c.u > 0.64 && c.u < 0.75)) for (const s of ['Ly', 'Ry'] as const) p[s] += 0.02 * Math.sin(c.u * TAU * 14)
        },
      }),
    }),
    act('lipstick', 'שפתון', 'home', 7, {
      tags: ['looks'],
      from: 13,
      mood: 'lips',
      holds: [
        { what: 'lipstick', hand: 'R' },
        { what: 'handmirror', hand: 'L' },
      ],
      // a glass of one's own before the face (it is what tells it from afar), a stroke each way, lips pressed on each other; then back, and a look from each side
      base: { L: ['chest', 0.12, -0.2, 0.66], Lthumb: [0, 1, 0.1], Lfi: 1.3, Lsw: 0.3, Rfi: 0.9 },
      keys: [
        [0, { R: ['chest', 0, -0.35, 0.5], Rinto: LIP, Rsw: 0.3, bx: 0.1, nx: 0, ny: 0, nz: 0, hz: 0 }],
        [0.16, { R: ['lips', 0.016, 0, 0.002], Rinto: LIP, Rsw: 1, bx: 0.06, nx: 0.04, hz: 0 }],
        [0.28, { R: ['lips', -0.016, 0, 0.002], Rinto: LIP, Rsw: 1, bx: 0.06, nx: 0.04 }],
        [0.4, { R: ['lips', 0.016, -0.002, 0.002], Rinto: LIP, Rsw: 1, bx: 0.06, nx: 0.04 }],
        [0.5, { R: ['lips', -0.016, -0.002, 0.002], Rinto: LIP, Rsw: 1, bx: 0.06, nx: 0.04, hz: 0 }],
        [0.6, { R: ['chest', 0.05, -0.1, 0.5], Rinto: LIP, Rsw: 0.4, bx: 0.06, nx: 0.02 }],
        [0.76, { R: ['chest', 0.05, -0.05, 0.5], Rinto: LIP, Rsw: 0.4, bx: -0.12, nx: 0.05, ny: 0.45, nz: 0.12, hz: 0 }],
        [0.9, { R: ['chest', 0.05, -0.05, 0.5], Rinto: LIP, Rsw: 0.4, bx: -0.12, nx: 0.05, ny: -0.45, nz: -0.12 }],
      ],
      meets: [{ u: 0.34, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        if (c.u > 0.54 && c.u < 0.7) p.nx += 0.05 * Math.sin((c.u - 0.54) * TAU * 12)
      },
    }),
    act('perfume', 'בושם', 'home', 7, {
      tags: ['looks'],
      from: 13,
      mood: 'bliss',
      upper: { arms: 'both', back: 0.5 },
      hits: [0.18, 0.42, 0.64],
      holds: [{ what: 'perfume', hand: 'R' }],
      // the chin up and away: one side of the neck, the other (from before it, as one sprays), a wrist; and the nose to that
      base: { Rfi: 1.05, Lfi: 0.4 },
      keys: [
        [0, { R: ['chest', 0, -0.4, 0.5], Rinto: [0.3, 0, -1], L: 0, nx: 0, ny: 0, nz: 0, Rsw: 0.3 }],
        [0.13, { R: ['lips', 0.08, -0.075, 0.02], Rinto: [0.35, 0.1, -1], L: 0, nz: 0.2, nx: -0.28, ny: 0.45, Rsw: 0.3 }],
        [0.25, { R: ['lips', 0.08, -0.075, 0.02], Rinto: [0.35, 0.1, -1], L: 0, nz: 0.2, nx: -0.28, ny: 0.45, Rsw: 0.3 }],
        [0.36, { R: ['lips', -0.06, -0.075, 0.03], Rinto: [-0.3, 0.1, -1], L: 0, nz: -0.2, nx: -0.28, ny: -0.45, Rsw: 0.6 }],
        [0.47, { R: ['lips', -0.06, -0.075, 0.03], Rinto: [-0.3, 0.1, -1], L: 0, nz: -0.2, nx: -0.28, ny: -0.45, Rsw: 0.6 }],
        [0.59, { R: ['chest', 0, -0.2, 0.55], Rinto: [0.85, -0.5, 0], L: ['chest', -0.15, -0.42, 0.5], Lpalm: UP, nx: 0.22, nz: 0, ny: 0.1, Rsw: 0.6 }],
        [0.69, { R: ['chest', 0, -0.2, 0.55], Rinto: [0.85, -0.5, 0], L: ['chest', -0.15, -0.42, 0.5], Lpalm: UP, nx: 0.22, nz: 0, Rsw: 0.6 }],
        [0.8, { R: ['chest', 0, -0.4, 0.5], Rinto: [0.3, 0, -1], L: ['head', 0, 0.02, 0.17], Lpalm: [0, 0, -1], Ltip: 0.3, nx: 0.05, Lsw: 0.5 }],
        [0.92, { R: ['chest', 0, -0.4, 0.5], Rinto: [0.3, 0, -1], L: ['head', 0, 0.02, 0.17], Lpalm: [0, 0, -1], Ltip: 0.3, nx: -0.14, ny: 0, Lsw: 0.5, Rsw: 0.3 }],
      ],
    }),
    act('mirror-pose', 'פוזות מול המראה', 'home', 9, {
      tags: ['looks', 'sport'],
      mood: 'proud',
      needs: { fam: 'mirror', at: 'stand', far: 0.75 },
      // as the strong ones do it, and each one held: both arms up, the chest out; then one arm, turned to the glass, and a look at it
      base: { Lsw: 1.5, Rsw: 1.5, Rfi: 1.6 },
      keys: [
        [0, { ...ARMS_UP, Lfi: 1.6 }],
        [0.06, { ...ARMS_UP, bx: -0.22 }],
        [0.42, { ...ARMS_UP, bx: -0.2, Lfi: 1.6 }],
        [0.54, { ...ONE_ARM, Lfi: 0.9 }],
        [0.88, { ...ONE_ARM, bx: -0.14, Lfi: 0.9 }],
      ],
      play: (p, c) => {
        // (squeezed: three small trembles in each)
        const k = 0.03 * Math.sin(c.u * TAU * 30) * (smooth(0.12, 0.18, c.u) * (1 - smooth(0.36, 0.42, c.u)) + smooth(0.6, 0.66, c.u) * (1 - smooth(0.82, 0.88, c.u)))
        p.Ry += k
        p.Ly += k
      },
    }),
    act('outfit', 'בודקים איך זה יושב', 'home', 8, {
      tags: ['looks'],
      mood: 'think',
      needs: { fam: 'mirror', at: 'stand', far: 0.75 },
      base: { Lfi: 0.2, Rfi: 0.2 },
      keys: [
        // the front is pulled straight at the shoulders and smoothed down, twice, standing tall
        [0, { L: ['body', 0.6, 1, 0.03], R: ['body', 0.6, 1, 0.03], nx: 0.18, ny: 0, by: 0, py: 0, bx: -0.08, Lsw: 1, Rsw: 1 }],
        [0.16, { L: ['body', 0.75, 0.1, 0.015], R: ['body', 0.75, 0.1, 0.015], nx: 0.24, bx: 0.02, Lsw: 0.5, Rsw: 0.5 }],
        [0.26, { L: ['body', 0.6, 1, 0.03], R: ['body', 0.6, 1, 0.03], nx: 0.1, bx: -0.1, Lsw: 1, Rsw: 1 }],
        [0.4, { L: ['body', 0.75, 0.1, 0.015], R: ['body', 0.75, 0.1, 0.015], nx: 0.2, bx: 0, by: 0, ny: 0, py: 0, FLp: 0, Lsw: 0.5, Rsw: 0.5 }],
        // and how is it from behind?
        [0.54, { L: ['body', 1.3, 0.2, 0.015], R: ['body', 1.9, 0.12, 0.02], nx: 0.14, by: -0.6, py: -0.65, ny: 1.05, bx: -0.05, FLp: 0.5 }],
        [0.7, { L: ['body', 1.3, 0.2, 0.015], R: ['body', 1.9, 0.12, 0.02], nx: 0.2, by: -0.6, py: -0.65, ny: 1.05, FLp: 0.5 }],
        [0.86, { L: ['body', 1.25, 0.2, 0.012], R: ['body', 1.25, 0.2, 0.012], nx: -0.06, by: 0, py: 0, ny: 0, bx: -0.08, FLp: 0 }],
      ],
    }),
    act('choose', 'בוחרים בגד', 'home', 8, {
      tags: ['looks'],
      mood: 'think',
      needs: { fam: 'wardrobe', at: 'stand', far: 0.34 },
      base: { Lfi: 0.4, Rfi: 0.4 },
      keys: [
        // one hanger after another is pushed aside; a hand at the chin; that one, no, this one
        [0, { R: ['chest', 0.12, 0.05, 0.62], Rpalm: [1, 0, 0], L: 0, nx: 0.05, ny: -0.2, bx: 0.06, by: -0.12, Rsw: 0.7 }],
        [0.12, { R: ['chest', -0.2, 0.05, 0.64], Rpalm: [1, 0, 0], ny: 0.1, by: 0.12, Rsw: 0.7 }],
        [0.2, { R: ['chest', 0.2, 0.05, 0.62], Rpalm: [1, 0, 0], ny: -0.2, by: -0.12, Rsw: 0.7 }],
        [0.32, { R: ['chest', -0.15, 0.05, 0.64], Rpalm: [1, 0, 0], L: 0, ny: 0.1, by: 0.1, Rsw: 0.7 }],
        [0.44, { R: ['chest', -0.25, -0.5, 0.3], Rpalm: [0, 0, -1], L: ['head', 0.02, -0.075, 0.13], Lpalm: [0, 0.6, -0.8], Lfi: 1, ny: 0.05, nz: 0.16, by: 0, bx: -0.04 }],
        [0.62, { R: ['chest', -0.25, -0.5, 0.3], Rpalm: [0, 0, -1], L: ['head', 0.02, -0.075, 0.13], Lpalm: [0, 0.6, -0.8], Lfi: 1, ny: -0.3, nz: 0.16, bx: -0.04 }],
        [0.76, { R: ['chest', 0.2, 0.1, 0.66], Rpalm: [1, 0, 0], L: 0, ny: -0.25, nz: 0, by: -0.15, bx: 0.08, Rsw: 0.8 }],
        [0.9, { R: ['chest', 0.1, 0.05, 0.4], Rpalm: [1, 0, 0], L: 0, ny: -0.2, nz: 0.1, by: 0, bx: 0, Rsw: 0.6 }],
      ],
    }),
    // behind the folding screen (../../place/changing.ts moves its folds and the two garments by the same clock): what they
    // had on goes up and over the top, and the other thing comes down over the head from raised hands
    act('change', 'מחליפים בגדים', 'home', 16, {
      tags: ['looks'],
      keys: [
        [0, { L: 0, R: 0, nx: 0.05, bx: 0 }],
        [0.12, { L: ['chest', -0.05, -0.75, 0.3], R: ['chest', -0.05, -0.75, 0.3], Lfi: 1.2, Rfi: 1.2, nx: 0.3, bx: 0.12, Lsw: 0.9, Rsw: 0.9 }],
        [0.24, { L: ['chest', 0.1, 0.75, 0.25], R: ['chest', 0.1, 0.75, 0.25], Lfi: 1.2, Rfi: 1.2, nx: 0, bx: -0.06, Lsw: 1, Rsw: 1 }],
        [0.31, { L: 0, R: ['chest', 0.55, 0.45, 0.2], Rfi: 0.2, ny: -0.5, nx: 0, bx: 0, by: -0.2, Rsw: 1 }],
        [0.4, { L: ['chest', 0.12, 0.8, 0.12], R: ['chest', 0.12, 0.8, 0.12], Lfi: 1.2, Rfi: 1.2, ny: 0, by: 0, nx: -0.1, Lsw: 1, Rsw: 1 }],
        [0.5, { L: ['chest', 0.12, 0.8, 0.12], R: ['chest', 0.12, 0.8, 0.12], Lfi: 1.2, Rfi: 1.2, nx: 0.1, Lsw: 1, Rsw: 1 }],
        [0.62, { L: ['chest', 0.15, -0.6, 0.3], R: ['chest', 0.15, -0.6, 0.3], Lfi: 1.2, Rfi: 1.2, nx: 0.3, bx: 0.1, Lsw: 0.7, Rsw: 0.7 }],
        [0.74, { L: ['body', 0.6, 1, 0.03], R: ['body', 0.6, 1, 0.03], Lfi: 0.3, Rfi: 0.3, nx: 0.2, bx: 0, Lsw: 0.8, Rsw: 0.8 }],
        [0.86, { L: ['body', 0.75, 0.1, 0.015], R: ['body', 0.75, 0.1, 0.015], nx: 0.15, Lsw: 0.5, Rsw: 0.5 }],
      ],
    }),
  ],
  faces: { proud: { smileL: 0.5, smileR: 0.5, browIn: 0.5, press: 0.3 } },
  carried: {
    soap: 'carry-small',
    towel: 'carry-small',
    toothbrush: 'carry-small',
    comb: 'carry-small',
    razor: 'carry-small',
    lipstick: 'carry-small',
    handmirror: 'carry-small',
    perfume: 'carry-small',
  },
  used: {
    soap: 'wash-soap',
    suds: 'wash-soap',
    towel: 'dry-towel',
    toothbrush: 'teeth',
    comb: 'comb',
    razor: 'shave',
    foam: 'shave',
    lipstick: 'lipstick',
    handmirror: 'lipstick',
    perfume: 'perfume',
  },
  families: {
    // (a glass that stands by itself comes first: one that hangs has no wall here)
    mirror: { label: 'מראה', of: 'furniture', kinds: ['vanity', 'mirror'] },
    wardrobe: { label: 'ארון בגדים', of: 'furniture', kinds: ['wardrobe'] },
    towels: { label: 'מגבות', of: 'furniture', kinds: ['towels'] },
  },
}
