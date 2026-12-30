import { act } from '../../motion/act'
import { TAU } from '../../motion/math'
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
          [0, { L: ['room', 0.02, 0.08, 0.1], Lpalm: UP, R: ['room', 0.16, 0.06, 0.08], Rpalm: DOWN, Rfi: 0.7, Lfi: 0.3 }],
          [0.06, { L: ['room', 0.02, 0.08, 0.1], Lpalm: UP, R: ['room', 0.16, 0.05, 0.08], Rpalm: DOWN, Rfi: 0.7 }],
          [0.13, { L: ['room', 0.02, 0.1, 0.1], Lpalm: UP, R: ['room', 0, 0.16, 0.1], Rpalm: DOWN }],
          [0.29, { L: ['room', 0.02, 0.1, 0.1], Lpalm: UP, R: ['room', 0, 0.16, 0.1], Rpalm: DOWN }],
          // between the fingers, up where it is seen
          [0.38, { L: ['room', 0.022, 0.2, 0.08], Lpalm: [-1, 0, 0], R: ['room', 0.022, 0.2, 0.08], Rpalm: [1, 0, 0], Rfi: 0.3, Lfi: 0.3, bx: 0.1 }],
          [0.6, { L: ['room', 0.022, 0.2, 0.08], Lpalm: [-1, 0, 0], R: ['room', 0.022, 0.2, 0.08], Rpalm: [1, 0, 0], bx: 0.1 }],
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
      // off its bar, one side, the other side, and back on it
      holds: [{ what: 'towel', hand: 'R', from: 0.1, to: 0.9 }],
      base: { Rfi: 1.1, Lfi: 0.2 },
      keys: [
        [0, { L: 0, R: ['chest', -0.1, -0.05, 0.75], nx: 0.02, bx: 0.05 }],
        [0.1, { L: 0, R: ['chest', -0.1, -0.05, 0.84], bx: 0.1, nx: 0.02 }],
        [0.24, { L: ['chest', -0.25, -0.38, 0.5], Lpalm: DOWN, R: ['other', 0, 0.05, 0], nx: 0.28, bx: 0.02 }],
        [0.46, { L: ['chest', -0.25, -0.38, 0.5], Lpalm: DOWN, R: ['other', 0, 0.05, 0], nx: 0.28 }],
        [0.54, { L: ['chest', -0.25, -0.4, 0.5], Lpalm: UP, R: ['other', 0, 0.05, 0], nx: 0.3, nz: 0.1 }],
        [0.74, { L: ['chest', -0.25, -0.4, 0.5], Lpalm: UP, R: ['other', 0, 0.05, 0], nx: 0.3, nz: 0.1 }],
        [0.9, { L: 0, R: ['chest', -0.1, -0.05, 0.84], bx: 0.1, nx: 0.02, nz: 0 }],
      ],
      meets: [
        { u: 0.35, hand: 'L', what: 'thing' },
        { u: 0.9, hand: 'R', what: 'piece' },
      ],
      play: (p, c) => {
        if ((c.u > 0.24 && c.u < 0.46) || (c.u > 0.54 && c.u < 0.74)) p.Rz += 0.05 * Math.sin(c.u * TAU * 16)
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
        // from the brow over the side and down, twice; then the other hand smooths what is left, and a look from each side
        [0, { ...combs(0.085, 0.215, -0.06, [0.6, -0.78, -0.2], 1.2), nz: 0.08, ny: 0.15, nx: 0.05, L: HIP }],
        [0.12, { ...combs(0.14, 0.13, -0.11, [1, -0.3, 0], 1), nz: 0.2, ny: 0.25, L: HIP }],
        [0.22, { ...combs(0.14, 0.02, -0.13, [1, 0.1, 0], 0.7), nz: 0.24, ny: 0.25 }],
        [0.3, { ...combs(0.2, 0.12, -0.05, [1, -0.3, 0], 1), nz: 0.14 }],
        [0.38, { ...combs(0.085, 0.215, -0.06, [0.6, -0.78, -0.2], 1.2), nz: 0.08, L: HIP }],
        [0.5, { ...combs(0.14, 0.13, -0.11, [1, -0.3, 0], 1), nz: 0.2, L: HIP }],
        [0.6, { ...combs(0.14, 0.02, -0.13, [1, 0.1, 0], 0.7), nz: 0.24, ny: 0.25, L: ['head', 0.1, 0.17, 0.1], Lpalm: [-1, 0, 0], Ltip: 1.4 }],
        [0.74, { ...combs(0.2, -0.12, 0.05, [1, -0.1, -0.2], 0.4), nz: -0.12, ny: -0.35, L: ['head', 0.125, 0.12, 0.02], Lpalm: [-1, 0, 0], Ltip: 1.4 }],
        [0.88, { ...combs(0.2, -0.12, 0.05, [1, -0.1, -0.2], 0.4), nz: -0.1, ny: -0.3, L: ['head', 0.13, 0.02, 0.0], Lpalm: [-1, 0, 0], Ltip: 1.4 }],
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
          if (p.Rs === IN.lips && p.Rk < 0.01 && c.u > 0.12 && c.u < 0.66) p.Rx += 0.016 * Math.sin((c.u - 0.24) * TAU * 22)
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
      needs: { fam: 'mirror', at: 'stand' },
      holds: [{ what: 'lipstick', hand: 'R' }],
      // close to the glass, a stroke each way, lips pressed on each other; then back, and a look from each side
      base: { L: HIP, Lfi: 0.9, Lsw: 0.6, Rfi: 1.2 },
      keys: [
        [0, { R: ['chest', 0, -0.35, 0.5], Rinto: LIP, Rsw: 0.3, bx: 0.1, nx: 0, ny: 0, nz: 0, hz: 0 }],
        [0.16, { R: ['lips', 0.016, 0, 0.002], Rinto: LIP, Rsw: 1, bx: 0.42, nx: -0.36, hz: -0.05 }],
        [0.28, { R: ['lips', -0.016, 0, 0.002], Rinto: LIP, Rsw: 1, bx: 0.42, nx: -0.36 }],
        [0.4, { R: ['lips', 0.016, -0.002, 0.002], Rinto: LIP, Rsw: 1, bx: 0.42, nx: -0.36 }],
        [0.5, { R: ['lips', -0.016, -0.002, 0.002], Rinto: LIP, Rsw: 1, bx: 0.42, nx: -0.36, hz: -0.05 }],
        [0.6, { R: ['chest', 0.05, -0.1, 0.5], Rinto: LIP, Rsw: 0.4, bx: 0.3, nx: -0.2 }],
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
      mood: 'happy',
      needs: { fam: 'mirror', at: 'stand', far: 0.75 },
      // two arms like that, and a look at each; a hand behind the head and a hip out; and the one in the glass is pointed at
      keys: [
        [0, { L: ['chest', 0.66, 0.28, 0.1], R: ['chest', 0.66, 0.28, 0.1], Lfi: 1.3, Rfi: 1.3, Lsw: 1.5, Rsw: 1.5, ny: -0.6, nx: 0.05, nz: 0, hx: 0, pz: 0, by: 0, bx: -0.04 }],
        [0.12, { L: ['chest', 0.52, 0.4, 0.1], R: ['chest', 0.52, 0.4, 0.1], Lfi: 1.5, Rfi: 1.5, Lsw: 1.5, Rsw: 1.5, ny: -0.75, bx: -0.12, nx: 0.05 }],
        [0.2, { L: ['chest', 0.62, 0.3, 0.1], R: ['chest', 0.62, 0.3, 0.1], Lfi: 1.3, Rfi: 1.3, Lsw: 1.5, Rsw: 1.5, ny: 0.1, bx: -0.04 }],
        [0.3, { L: ['chest', 0.52, 0.4, 0.1], R: ['chest', 0.52, 0.4, 0.1], Lfi: 1.5, Rfi: 1.5, Lsw: 1.5, Rsw: 1.5, ny: 0.75, bx: -0.12, nx: 0.05, hx: 0, pz: 0, by: 0, nz: 0 }],
        [0.42, { L: ['body', 1.25, 0.2, 0.012], R: ['head', 0.09, 0.06, -0.11], Rfi: 0.4, Lsw: 0.8, Rsw: 1.6, ny: 0.3, nz: 0.2, nx: -0.1, hx: 0.07, pz: -0.12, by: -0.2, bx: -0.05 }],
        [0.6, { L: ['body', 1.25, 0.2, 0.012], R: ['head', 0.09, 0.06, -0.11], Rfi: 0.4, Lsw: 0.8, Rsw: 1.6, ny: 0.25, nz: 0.16, nx: -0.1, hx: 0.07, pz: -0.12, by: -0.2 }],
        [0.72, { L: ['chest', 0, -0.2, 0.6], R: ['chest', 0, -0.2, 0.6], Lthumb: UP, Rthumb: UP, Lfi: 0.5, Rfi: 0.5, Lsw: 0.2, Rsw: 0.2, ny: 0, nz: 0, nx: 0.06, hx: 0, pz: 0, by: 0, bx: 0.02 }],
        [0.78, { L: ['chest', 0.05, -0.08, 0.88], R: ['chest', 0.05, -0.08, 0.88], Lthumb: UP, Rthumb: UP, Lfi: 0.45, Rfi: 0.45, nz: 0.2, nx: 0.02, bx: 0.1 }],
        [0.9, { L: ['chest', 0.05, -0.08, 0.88], R: ['chest', 0.05, -0.08, 0.88], Lthumb: UP, Rthumb: UP, nz: 0.22, bx: 0.08 }],
      ],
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
  ],
  carried: { soap: 'carry-small', towel: 'carry-small', toothbrush: 'carry-small', comb: 'carry-small', razor: 'carry-small', lipstick: 'carry-small', perfume: 'carry-small' },
  used: { soap: 'wash-soap', suds: 'wash-soap', towel: 'dry-towel', toothbrush: 'teeth', comb: 'comb', razor: 'shave', foam: 'shave', lipstick: 'lipstick', perfume: 'perfume' },
  families: {
    // (a glass that stands by itself comes first: one that hangs has no wall here)
    mirror: { label: 'מראה', of: 'furniture', kinds: ['vanity', 'mirror'] },
    towels: { label: 'מגבות', of: 'furniture', kinds: ['towels'] },
  },
}
