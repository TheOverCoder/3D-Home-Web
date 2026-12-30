import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { atBasin, joined } from '../../motion/pieces'
import type { Key } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 'more' of the self wave (update-v1/SELF-PLAN.md, S6): clothes, wet hair, the phone, and what one only feels. It fills
// the words `wash`, `phone` and `feel`, and gives the bedroom, the bath and the laundry something of their own.

const HIP: Key['L'] = ['body', 1.25, 0.2, 0.012]
const [UP, DOWN]: [Key['Rpalm'], Key['Rpalm']] = [
  [0, 1, 0],
  [0, -1, 0],
]
/** A cloth between two fists, thumbs up: each so far out, so high, so far ahead. */
const held = (x: number, y: number, z: number): Key => ({ L: ['chest', x, y, z], R: ['chest', x, y, z], Lthumb: [0, 1, 0], Rthumb: [0, 1, 0], Lsw: 0.3, Rsw: 0.3 })
/** How far a thing between two hands has them apart: ../../tools/more.ts, a shirt and a sheet. */
const [SHIRT, SHEET] = [-0.09, 0.39]
/** The palms on a towel over the ears, `up` and down against each other. */
const rubs = (up: number): Key => ({ L: ['head', 0.165, 0.13 + up, 0.01], R: ['head', 0.165, 0.13 - up, 0.01], Lpalm: [-1, 0, 0], Rpalm: [1, 0, 0] })
/** A phone held up before the eyes, its glass to them. */
const GLASS: Key['Rpalm'] = [0.1, -0.15, -1]

export const PACK: Pack = {
  acts: [
    act('hair-dry', 'מייבשים שיער במגבת', 'home', 6, {
      tags: ['wash', 'looks'],
      needs: { fam: 'mirror', at: 'stand', far: 0.75 },
      holds: [{ what: 'hairtowel', hand: 'mouth' }],
      base: { Lfi: 0.3, Rfi: 0.3, Lsw: 1.3, Rsw: 1.3 },
      // bent over, to one side and to the other; then up for a look at what came of it
      keys: [
        [0, { ...rubs(0), bx: 0.1, nx: 0.1, nz: 0 }],
        [0.14, { ...rubs(0), bx: 0.34, nx: 0.3, nz: 0.2 }],
        [0.36, { ...rubs(0), bx: 0.34, nx: 0.3, nz: 0.2 }],
        [0.46, { ...rubs(0), bx: 0.34, nx: 0.3, nz: -0.2 }],
        [0.68, { ...rubs(0), bx: 0.34, nx: 0.3, nz: -0.2 }],
        [0.8, { ...rubs(0), bx: -0.03, nx: -0.05, nz: 0 }],
        [0.92, { ...rubs(0), bx: -0.03, nx: -0.05, nz: 0.1 }],
      ],
      play: (p, c) => {
        const rub = smooth(0.08, 0.14, c.u) * (1 - smooth(0.68, 0.76, c.u)) * Math.sin(c.u * TAU * 18)
        p.Ly += 0.035 * rub
        p.Ry -= 0.035 * rub
        p.nz += 0.03 * rub
      },
    }),
    act('closet-choose', 'מה ללבוש?', 'home', 9, {
      tags: ['looks', 'all'],
      mood: 'think',
      needs: { fam: 'closet', at: 'stand', far: 0.8 },
      base: { Lfi: 0.5, Rfi: 0.4 },
      // this one? no. That one? no. And both hands say it: nothing to wear
      keys: [
        [0, { L: HIP, R: ['head', 0.03, -0.075, 0.1], Rtip: 1.6, Rwt: 0.5, nz: 0.12, ny: 0.35, nx: -0.05, pz: 0.05 }],
        [0.14, { L: HIP, R: ['head', 0.03, -0.075, 0.1], Rtip: 1.6, Rwt: 0.5, nz: -0.1, ny: -0.35, nx: 0, pz: 0.05 }],
        [0.24, { L: HIP, R: ['chest', 0.25, 0.05, 0.82], Rpalm: [0, 0, 1], Rtip: 1, ny: -0.3, nz: 0, bx: 0.06, pz: 0 }],
        [0.32, { L: HIP, R: ['chest', 0.25, 0.05, 0.82], Rpalm: [0, 0, 1], Rtip: 1, ny: -0.3, nz: -0.15, bx: 0.06 }],
        [0.42, { L: HIP, R: ['chest', 0.1, -0.45, 0.4], Rpalm: [0.7, 0, 0.7], ny: 0, nz: 0, bx: -0.04 }],
        [0.52, { L: ['chest', 0.25, 0.2, 0.8], Lpalm: [0, 0, 1], R: HIP, ny: 0.35, nz: 0, bx: 0.06 }],
        [0.6, { L: ['chest', 0.25, 0.2, 0.8], Lpalm: [0, 0, 1], R: HIP, ny: 0.35, nz: 0.15, bx: 0.06 }],
        [0.72, { L: ['chest', 0.4, -0.4, 0.5], Lpalm: UP, R: ['chest', 0.4, -0.4, 0.5], Rpalm: UP, Lfi: 0.2, Rfi: 0.2, ny: 0, nz: 0.18, nx: -0.1, bx: -0.08 }],
        [0.86, { L: ['chest', 0.4, -0.4, 0.5], Lpalm: UP, R: ['chest', 0.4, -0.4, 0.5], Rpalm: UP, Lfi: 0.2, Rfi: 0.2, ny: 0, nz: -0.14, nx: -0.05, bx: -0.08 }],
      ],
    }),
    act('shirt-mirror', 'מודדים חולצה מול המראה', 'home', 8, {
      tags: ['looks'],
      mood: 'happy',
      needs: { fam: 'mirror', at: 'stand', far: 0.75 },
      holds: [{ what: 'shirt', hand: 'L' }],
      base: { Lfi: 0.9, Rfi: 0.9 },
      // against the chest, a turn to each side with the eyes on the glass; then out at arm's length: yes, this one
      keys: [
        [0, { ...held(SHIRT, -0.04, 0.42), py: 0, by: 0, ny: 0, nx: 0.3, nz: 0 }],
        [0.14, { ...held(SHIRT, -0.04, 0.42), py: 0.4, by: 0.25, ny: -0.6, nx: 0.05, nz: 0.08 }],
        [0.3, { ...held(SHIRT, -0.04, 0.42), py: 0.4, by: 0.25, ny: -0.6, nx: 0.05, nz: -0.08 }],
        [0.44, { ...held(SHIRT, -0.04, 0.42), py: -0.4, by: -0.25, ny: 0.6, nx: 0.05, nz: -0.08 }],
        [0.6, { ...held(SHIRT, -0.04, 0.42), py: -0.4, by: -0.25, ny: 0.6, nx: 0.05, nz: 0.08 }],
        [0.74, { ...held(SHIRT, 0, 0.82), py: 0, by: 0, ny: 0, nx: 0.05, nz: 0.16, bx: -0.08 }],
        [0.88, { ...held(SHIRT, 0, 0.82), py: 0, by: 0, ny: 0, nx: 0.05, nz: -0.12, bx: -0.08 }],
      ],
      meets: [{ u: 0.2, hand: 'R', what: 'thing' }],
    }),
    act('hair-wrap', 'עוטפים שיער במגבת', 'home', 7, {
      tags: ['wash', 'looks'],
      mood: 'calm',
      needs: { fam: 'mirror', at: 'stand', far: 0.6 },
      holds: [{ what: 'turban', hand: 'mouth' }],
      base: { Lfi: 0.7, Rfi: 0.7 },
      // the end wound at the brow, laid back over the crown and tucked in at the nape; does it stay? It stays
      keys: [
        [0, { L: ['head', 0.05, 0.2, 0.15], R: ['head', 0.05, 0.2, 0.15], Lpalm: [-0.6, 0, -1], Rpalm: [0.6, 0, -1], Lsw: 1, Rsw: 1, bx: 0.28, nx: 0.3, nz: 0 }],
        [0.18, { L: ['head', 0.05, 0.2, 0.15], R: ['head', 0.05, 0.2, 0.15], Lpalm: [-0.6, 0, -1], Rpalm: [0.6, 0, -1], Lsw: 1, Rsw: 1, bx: 0.28, nx: 0.3, nz: 0 }],
        [0.3, { L: ['head', 0.1, 0.27, 0.02], R: ['head', 0.1, 0.27, 0.02], Lpalm: [-0.5, -1, 0], Rpalm: [0.5, -1, 0], Lsw: 1.2, Rsw: 1.2, bx: 0.02, nx: 0.05 }],
        [0.42, { L: ['head', 0.12, 0.12, -0.16], R: ['head', 0.12, 0.12, -0.16], Lpalm: [-0.7, 0, 0.7], Rpalm: [0.7, 0, 0.7], Lsw: 1.5, Rsw: 1.5, bx: 0, nx: 0.16 }],
        [0.56, { L: ['head', 0.12, 0.12, -0.16], R: ['head', 0.12, 0.12, -0.16], Lpalm: [-0.7, 0, 0.7], Rpalm: [0.7, 0, 0.7], Lsw: 1.5, Rsw: 1.5, bx: 0, nx: 0.16, nz: 0 }],
        [0.7, { L: HIP, R: ['head', 0.17, 0.15, 0.03], Rpalm: [1, 0, 0], Lsw: 0.6, Rsw: 1.1, Rfi: 0.25, nx: -0.05, nz: 0.18, ny: 0.3 }],
        [0.84, { L: HIP, R: ['head', 0.17, 0.15, 0.03], Rpalm: [1, 0, 0], Lsw: 0.6, Rsw: 1.1, Rfi: 0.25, nx: -0.05, nz: -0.1, ny: -0.3 }],
      ],
    }),
    act('fold-laundry', 'מקפלים כביסה', 'home', 8, {
      tags: ['clean', 'wash'],
      ...joined(atBasin(), {
        needs: { fam: 'table', at: 'stand' },
        // out of the basket and held up by its shoulders; and then it lies there folded, is pressed flat and goes on its heap
        holds: [
          { what: 'shirt', hand: 'L', to: 0.38 },
          { what: 'folded', hand: 'R', from: 0.38, to: 0.92 },
        ],
        base: { Lfi: 0.9, Rfi: 0.9 },
        keys: [
          [0, { ...held(SHIRT, -0.12, 0.6), bx: 0, nx: 0.1 }],
          [0.08, { ...held(SHIRT, 0.08, 0.66), bx: -0.06, nx: 0 }],
          [0.13, { ...held(SHIRT, -0.16, 0.7), bx: 0.04, nx: 0.12 }],
          [0.24, { ...held(SHIRT, -0.02, 0.62), bx: -0.02, nx: 0.05, nz: 0.1 }],
          [0.33, { L: ['room', 0.06, 0.34, 0.24], R: ['room', 0.06, 0.34, 0.24], Lthumb: UP, Rthumb: UP, bx: 0.12, nx: 0.25, nz: 0 }],
          [0.4, { L: ['room', 0.05, 0.18, 0.16], R: ['room', 0.03, 0.15, 0.16], Lpalm: DOWN, Rpalm: DOWN, Lsw: 0.5, Rsw: 0.5, bx: 0.2, nx: 0.3 }],
          [0.48, { L: ['room', 0.17, 0.075, 0.16], Lpalm: DOWN, R: ['room', 0.02, 0.075, 0.16], Rpalm: DOWN, Lfi: 0.15, Rfi: 0.1, nx: 0.3 }],
          [0.58, { L: ['room', 0.0, 0.085, 0.16], Lpalm: DOWN, R: ['room', 0.05, 0.075, 0.18], Rpalm: DOWN, Lfi: 0.12, Rfi: 0.1 }],
          [0.66, { L: ['room', 0.13, 0.085, 0.16], Lpalm: DOWN, R: ['room', 0.05, 0.075, 0.18], Rpalm: DOWN, Lfi: 0.12, Rfi: 0.1, by: 0, ny: 0 }],
          [0.74, { L: ['room', 0.13, 0.09, 0.14], Lpalm: DOWN, R: ['room', 0.12, 0.18, 0.16], Rpalm: DOWN, Rfi: 0.5 }],
          [0.84, { L: ['room', 0.15, 0.06, 0.1], Lpalm: DOWN, R: ['room', 0.34, 0.075, 0.16], Rpalm: DOWN, Rfi: 0.4, by: -0.2, ny: -0.25 }],
          [0.92, { R: ['room', 0.34, 0.075, 0.16], Rpalm: DOWN, Rfi: 0.1, by: -0.2, ny: -0.25 }],
        ],
        meets: [{ u: 0.58, hand: 'L', what: 'thing' }],
      }),
    }),
    act('ironing', 'מגהצים', 'home', 5, {
      tags: ['clean', 'wash'],
      from: 13,
      hits: [0.05, 0.55],
      ...joined(atBasin(), {
        needs: { fam: 'ironboard', at: 'stand' },
        holds: [
          { what: 'iron', hand: 'R' },
          { what: 'folded', hand: 'L' },
        ],
        base: { Rfi: 1.25, Lfi: 0.1, Rthumb: [1, 0, 0.1], Lpalm: DOWN, Rsw: 0.5, Lsw: 0.4, nx: 0.32, bx: 0.12 },
        // there and back twice, the trunk with it; then it is lifted, and one sees whether it is smooth
        keys: [
          [0, { R: ['room', 0.3, 0.1, 0.17], L: ['room', 0.22, 0.06, 0.17], by: -0.12, bz: -0.03 }],
          [0.2, { R: ['room', 0.02, 0.1, 0.17], by: 0.1, bz: 0.04 }],
          [0.38, { R: ['room', 0.3, 0.1, 0.17], by: -0.12, bz: -0.03 }],
          [0.58, { R: ['room', 0.02, 0.1, 0.17], by: 0.1, bz: 0.04, nz: 0 }],
          [0.7, { R: ['room', 0.24, 0.27, 0.1], by: -0.08, bz: -0.02, nz: 0.16 }],
          [0.84, { R: ['room', 0.26, 0.27, 0.1], L: ['room', 0.22, 0.06, 0.17], by: -0.1, nz: -0.1 }],
        ],
        meets: [{ u: 0.3, hand: 'R', what: 'piece' }],
      }),
    }),
    act('sheet-hang', 'מנערים סדין ותולים', 'home', 7, {
      tags: ['wash', 'clean'],
      hits: [0.14, 0.3],
      holds: [{ what: 'bedsheet', hand: 'L', to: 0.86 }],
      base: { Lfi: 1, Rfi: 1 },
      // two good shakes, up on the toes to the line, and a stroke down it
      keys: [
        [0, { ...held(SHEET, -0.1, 0.62), bx: 0.03, nx: 0, FLp: 0, FRp: 0 }],
        [0.07, { ...held(SHEET, 0.32, 0.6), bx: -0.1, nx: -0.1, hy: 0 }],
        [0.13, { ...held(SHEET, -0.2, 0.72), bx: 0.14, nx: 0.1, hy: -0.04 }],
        [0.23, { ...held(SHEET, 0.32, 0.6), bx: -0.1, nx: -0.1, hy: 0 }],
        [0.29, { ...held(SHEET, -0.2, 0.72), bx: 0.14, nx: 0.1, hy: -0.04 }],
        [0.46, { ...held(SHEET, 0.52, 0.68), bx: -0.06, nx: -0.28, hy: 0, FLp: 0.2, FRp: 0.2, nz: 0 }],
        [0.62, { ...held(SHEET, 0.52, 0.68), bx: -0.06, nx: -0.28, FLp: 0.2, FRp: 0.2, nz: 0.12 }],
        [0.74, { ...held(SHEET, 0.5, 0.66), bx: -0.04, nx: -0.22, FLp: 0, FRp: 0, nz: -0.1 }],
        [0.86, { ...held(SHEET, 0.46, 0.66), bx: -0.02, nx: -0.15, FLp: 0, FRp: 0, nz: 0 }],
      ],
    }),
    act('coat-brush', 'מברישים מעיל', 'home', 6, {
      tags: ['clean', 'looks'],
      holds: [
        { what: 'coat', hand: 'L' },
        { what: 'brush', hand: 'R' },
      ],
      base: { Lfi: 1.25, Rfi: 0.7, FLz: 0.05, FRz: -0.06, L: ['chest', -0.05, 0.42, 0.74], Lthumb: [-1, 0, 0], Rpalm: [0.1, 0, 1], Lsw: 0.4 },
      // long strokes from the shoulder down, then two short ones: there was a hair there
      keys: [
        [0, { R: ['chest', -0.12, 0.05, 0.6], bx: 0, nx: 0.05, nz: 0.05 }],
        [0.18, { R: ['chest', -0.06, -0.62, 0.62], bx: 0.12, nx: 0.25 }],
        [0.27, { R: ['chest', 0.1, -0.35, 0.46], bx: 0.05 }],
        [0.36, { R: ['chest', -0.02, 0.05, 0.6], bx: 0, nx: 0.05 }],
        [0.54, { R: ['chest', 0.02, -0.62, 0.62], bx: 0.12, nx: 0.25, nz: -0.05 }],
        [0.66, { R: ['chest', 0.0, -0.18, 0.56], bx: 0.1, nx: 0.16 }],
        [0.72, { R: ['chest', -0.04, -0.3, 0.61], bx: 0.12, nx: 0.18 }],
        [0.78, { R: ['chest', -0.02, -0.18, 0.61] }],
        [0.84, { R: ['chest', -0.04, -0.3, 0.61], bx: 0.12, nx: 0.18 }],
        [0.92, { R: ['chest', 0.06, -0.15, 0.48], bx: 0.02, nx: 0.05, nz: 0.12 }],
      ],
      meets: [{ u: 0.1, hand: 'R', what: 'thing' }],
    }),
    act('shoe-shine', 'מצחצחים נעליים', 'sit', 6, {
      tags: ['clean', 'looks'],
      rest: 'chair',
      stays: true,
      holds: [
        { what: 'shoe', hand: 'L' },
        { what: 'rag', hand: 'R' },
      ],
      base: { L: ['chest', -0.22, -0.52, 0.56], Lpalm: UP, Lfi: 0.35, Rfi: 0.6, Rpalm: DOWN, Rsw: 0.6, FLz: 0.05, FRz: -0.04 },
      // quick over the toe; then up to the light: one can see oneself in it
      keys: [
        [0, { L: ['chest', -0.22, -0.52, 0.56], R: ['other', -0.02, 0.125, 0], bx: 0.2, nx: 0.3, nz: 0 }],
        [0.56, { L: ['chest', -0.22, -0.52, 0.56], R: ['other', -0.02, 0.125, 0], bx: 0.2, nx: 0.3, nz: 0 }],
        [0.7, { L: ['chest', -0.05, -0.02, 0.7], R: ['thigh', 0.02, 0.6, 0.08], bx: -0.05, nx: 0.05, nz: 0.12 }],
        [0.86, { L: ['chest', -0.05, -0.02, 0.7], R: ['thigh', 0.02, 0.6, 0.08], bx: -0.05, nx: 0.05, nz: -0.12 }],
      ],
      meets: [{ u: 0.3, hand: 'R', what: 'thing' }],
      play: (p, c) => {
        const k = smooth(0.02, 0.07, c.u) * (1 - smooth(0.5, 0.55, c.u))
        p.Rx += 0.05 * k * Math.sin(c.u * TAU * 16)
        p.by += 0.04 * k * Math.sin(c.u * TAU * 16)
      },
    }),
    act('phone-signal', 'מחפשים קליטה', 'talk', 8, {
      tags: ['phone'],
      from: 13,
      mood: 'think',
      holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
      base: { Rfi: 0.8, Lfi: 0.3 },
      // nothing here; higher; on the toes to the other side; and there it is, one line of it: do not move now
      keys: [
        [0, { R: ['chest', -0.1, -0.2, 0.6], Rpalm: [0.18, 0.3, -1], L: HIP, nx: 0.25, bx: 0, bz: 0, pz: 0, ny: 0, by: 0, hy: 0, FLp: 0, FRp: 0 }],
        [0.2, { R: ['chest', 0.35, 0.8, 0.35], Rpalm: [0.2, -0.6, -1], L: HIP, nx: -0.4, ny: -0.3, bx: -0.1, bz: 0.1, FLp: 0, FRp: 0 }],
        [0.32, { R: ['chest', 0.35, 0.8, 0.35], Rpalm: [0.2, -0.6, -1], L: HIP, nx: -0.4, ny: -0.3, bx: -0.1, bz: 0.1, by: 0 }],
        [0.48, { R: ['chest', 0.0, 0.88, 0.3], Rpalm: [0.1, -0.7, -1], L: ['chest', 0.55, -0.55, 0.1], nx: -0.45, ny: 0.1, bx: -0.08, bz: 0.16, by: 0.3, hy: 0.04, FLp: 0.35, FRp: 0.35 }],
        [0.58, { R: ['chest', 0.0, 0.88, 0.3], Rpalm: [0.1, -0.7, -1], L: ['chest', 0.55, -0.55, 0.1], nx: -0.45, ny: 0.1, bx: -0.08, bz: 0.16, by: 0.3, hy: 0.04, FLp: 0.35, FRp: 0.35 }],
        [0.68, { R: ['chest', 0.6, 0.62, 0.35], Rpalm: [0.5, -0.5, -1], L: ['chest', 0.5, -0.3, 0.45], Lpalm: DOWN, nx: -0.3, ny: -0.5, bx: 0, bz: -0.24, by: -0.1, hy: -0.05, FLp: 0, FRp: 0 }],
        [0.88, { R: ['chest', 0.6, 0.62, 0.35], Rpalm: [0.5, -0.5, -1], L: ['chest', 0.5, -0.3, 0.45], Lpalm: DOWN, nx: -0.3, ny: -0.5, bx: 0, bz: -0.24, by: -0.1, hy: -0.05 }],
      ],
    }),
    act('video-call', 'שיחת וידאו', 'talk', 6, {
      tags: ['phone', 'friends'],
      from: 13,
      upper: { arms: 'both', back: 0.6 },
      mood: 'happy',
      talks: true,
      holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
      base: { R: ['chest', -0.02, 0.06, 0.82], Rpalm: GLASS, Rfi: 0.8, Lfi: 0.06 },
      // a big hello, and a word or two with the hand in it
      keys: [
        [0, { L: ['chest', 0.36, 0.2, 0.44], Lpalm: [0, 0.1, 1], Lsw: 0.4, nz: -0.1, nx: 0, bx: 0.02 }],
        [0.07, { L: ['chest', 0.58, 0.16, 0.42], nz: -0.04 }],
        [0.14, { L: ['chest', 0.34, 0.2, 0.44], nz: -0.12 }],
        [0.21, { L: ['chest', 0.58, 0.16, 0.42], nz: -0.04 }],
        [0.28, { L: ['chest', 0.36, 0.2, 0.44], Lpalm: [0, 0.1, 1], Lsw: 0.4, nz: -0.1, bx: 0.02 }],
        [0.42, { L: ['chest', 0.2, -0.45, 0.6], Lpalm: [-0.2, 1, 0.2], Lsw: 0.1, nz: 0.1, nx: 0.05, bx: 0.08 }],
        [0.56, { L: ['chest', 0.3, -0.38, 0.62], Lpalm: [-0.2, 1, 0.2], nz: 0.06, nx: -0.03 }],
        [0.7, { L: ['chest', 0.16, -0.48, 0.58], Lpalm: [-0.2, 1, 0.2], Lsw: 0.1, nz: -0.06, nx: 0.08, bx: 0.08 }],
      ],
    }),
    act('voice-note', 'הודעה קולית', 'talk', 7, {
      tags: ['phone', 'friends'],
      from: 13,
      upper: { arms: 'both', back: 0.7 },
      talks: true,
      holds: [{ what: 'phone', hand: 'R', fam: 'call' }],
      base: { Rfi: 0.75, Lfi: 0.3 },
      // flat before the mouth and talked into, the other hand says it too; then away from it, and sent off with one finger
      keys: [
        [0, { R: ['head', 0.02, -0.09, 0.22], Rpalm: UP, Rsw: 0.6, L: ['chest', 0.1, -0.6, 0.5], Lpalm: [-0.3, 1, 0], nx: 0.05, nz: 0.08, bx: 0.02 }],
        [0.16, { R: ['head', 0.02, -0.09, 0.22], Rpalm: UP, Rsw: 0.6, L: ['chest', 0.3, -0.4, 0.6], Lpalm: [-0.3, 1, 0], nx: -0.05, nz: -0.06 }],
        [0.32, { L: ['chest', 0.12, -0.55, 0.55], Lpalm: [-0.3, 1, 0], nx: 0.1, nz: 0.08 }],
        [0.48, { L: ['chest', 0.34, -0.38, 0.6], Lpalm: [-0.3, 1, 0], nx: -0.05, nz: -0.06 }],
        [0.6, { R: ['head', 0.02, -0.09, 0.22], Rpalm: UP, Rsw: 0.6, L: ['chest', 0.1, -0.5, 0.5], Lpalm: [-0.3, 1, 0], nx: 0.05, nz: 0 }],
        [0.72, { R: ['chest', -0.2, -0.3, 0.6], Rpalm: [0.3, 0.6, -1], Rsw: 0.2, L: ['chest', -0.2, -0.2, 0.52], Ltip: 1.8, Lpalm: [0, -0.5, 1], nx: 0.35, bx: 0.05 }],
        [0.78, { L: ['chest', -0.22, -0.28, 0.58], Ltip: 1.8, Lpalm: [0, -0.5, 1], nx: 0.36 }],
        [0.86, { R: ['chest', -0.2, -0.3, 0.6], Rpalm: [0.3, 0.6, -1], Rsw: 0.2, L: ['chest', 0.1, -0.4, 0.55], Ltip: 1, Lpalm: [-0.3, 1, 0], nx: 0.3 }],
      ],
    }),
    act('smell-low', 'מתכופפים להריח פרח', 'field', 7, {
      tags: ['feel', 'nature'],
      mood: 'bliss',
      base: { FLz: 0.1, FRz: -0.08, Lfi: 0.3, Rfi: 0.5 },
      // down to it, one hand on the knee, the other round its head; one long breath; and up with it still in the nose
      keys: [
        [0, { L: 0, R: 0, bx: 0, px: 0, hy: 0, hz: 0, nx: 0.15 }],
        [0.2, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.0, 0.7, 0.5], Rpalm: [0.6, 0.6, 0.1], bx: 0.62, px: 0.55, hy: -0.12, hz: -0.16, nx: 0.05 }],
        [0.34, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.0, 0.72, 0.48], Rpalm: [0.6, 0.6, 0.1], bx: 0.72, px: 0.6, hy: -0.14, hz: -0.17, nx: 0.12, nz: 0.06 }],
        [0.54, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.0, 0.72, 0.48], Rpalm: [0.6, 0.6, 0.1], bx: 0.64, px: 0.58, hy: -0.13, hz: -0.17, nx: -0.05, nz: 0.12 }],
        [0.72, { L: 0, R: ['body', -0.1, 0.72, 0.02], Rpalm: [0.2, 0, -1], bx: -0.08, px: 0, hy: 0, hz: 0, nx: -0.22, nz: 0.12 }],
        [0.88, { L: 0, R: ['body', -0.1, 0.72, 0.02], Rpalm: [0.2, 0, -1], bx: -0.02, px: 0, hy: 0, hz: 0, nx: -0.12, nz: -0.06 }],
      ],
    }),
    act('cloud-point', 'מוצאים צורות בעננים', 'rest', 9, {
      tags: ['nature', 'feel'],
      rest: 'lie',
      stays: true,
      mood: 'happy',
      // one hand under the head; that one is a sheep, and it goes slowly by
      base: { L: ['head', 0.05, 0.08, -0.115], Ltip: 1, Lsw: 1.5, Lfi: 0.4, nx: 0.22, Rfi: 0.2, FRkn: 0.2 },
      keys: [
        [0, { R: ['body', 0.25, 0.42, 0.02], Rpalm: [0.2, -1, 0], ny: 0 }],
        [0.14, { R: ['chest', 0.3, 0.2, 1.1], Rpalm: [0.8, 0, 0.5], ny: -0.2 }],
        [0.3, { R: ['chest', 0.2, 0.25, 1.1], Rpalm: [0.8, 0, 0.5], ny: -0.12 }],
        [0.5, { R: ['chest', -0.15, 0.25, 1.05], Rpalm: [0.8, 0, 0.5], ny: 0.15 }],
        [0.66, { R: ['chest', -0.3, 0.2, 1], Rpalm: [0.8, 0, 0.5], ny: 0.3 }],
        [0.82, { R: ['body', 0.25, 0.42, 0.02], Rpalm: [0.2, -1, 0], ny: 0.1, nz: 0.08 }],
      ],
    }),
    act('sun-face', 'פנים לשמש', 'stand', 8, {
      tags: ['feel', 'nature'],
      mood: 'basking',
      // the arms open a little, a breath in to the brim, and out
      base: { Lpalm: [0, 0.3, 1], Rpalm: [0, 0.3, 1], Lfi: 0.15, Rfi: 0.15 },
      keys: [
        [0, { L: ['chest', 0.42, -0.82, 0.12], R: ['chest', 0.42, -0.82, 0.12], nx: -0.34, bx: -0.06, nz: 0.05, hy: 0 }],
        [0.36, { L: ['chest', 0.66, -0.62, 0.1], R: ['chest', 0.66, -0.62, 0.1], nx: -0.46, bx: -0.16, nz: -0.05, FLp: 0.08, FRp: 0.08 }],
        [0.46, { L: ['chest', 0.66, -0.62, 0.1], R: ['chest', 0.66, -0.62, 0.1], nx: -0.46, bx: -0.16, FLp: 0.08, FRp: 0.08 }],
        [0.8, { L: ['chest', 0.42, -0.84, 0.12], R: ['chest', 0.42, -0.84, 0.12], nx: -0.3, bx: -0.02, nz: 0.08, FLp: 0, FRp: 0 }],
      ],
    }),
    act('stone-skip', 'מקפיצים אבן על המים', 'field', 6, {
      tags: ['nature', 'play'],
      mood: 'happy',
      holds: [{ what: 'pebble', hand: 'R', to: 0.45 }],
      hits: [0.45, 0.55, 0.62, 0.68],
      base: { FLz: 0.16, FRz: -0.14, FRt: 0.5, Lfi: 0.4 },
      // weighed in the hand, low and flat from the side; and the head counts: one, two, three
      keys: [
        [0, { R: ['chest', -0.1, -0.55, 0.5], Rpalm: UP, Rfi: 0.5, L: 0, nx: 0.3, bx: 0.02, by: 0, ny: 0, hy: 0, hz: 0 }],
        [0.16, { R: ['chest', -0.1, -0.48, 0.5], Rpalm: UP, Rfi: 0.5, L: 0, nx: 0, bx: 0, by: 0 }],
        [0.34, { R: ['chest', 0.72, -0.25, -0.35], Rpalm: UP, Rfi: 0.7, L: ['chest', 0.3, -0.25, 0.65], by: -0.6, ny: 0.5, bx: 0.2, bz: -0.14, hy: -0.09, hz: -0.08, nx: 0 }],
        [0.45, { R: ['chest', 0.5, -0.4, 0.75], Rpalm: UP, Rfi: 0.2, L: ['chest', 0.5, -0.4, 0], by: 0.1, ny: 0, bx: 0.3, bz: -0.16, hy: -0.12, hz: 0.06 }],
        [0.52, { R: ['chest', -0.5, -0.05, 0.62], Rfi: 0.2, Rpalm: [0.3, 0, -1], L: ['chest', 0.6, -0.5, -0.2], by: 0.45, ny: -0.35, bx: 0.24, bz: 0, hy: -0.08, hz: 0.07 }],
        [0.66, { R: ['thigh', 0, 0.6, 0.02], Rpalm: [0, -0.3, -1], L: ['thigh', 0, 0.6, 0.02], by: 0, ny: 0, bx: 0.3, px: 0.12, bz: 0, hy: -0.06, hz: -0.02, nx: -0.25 }],
        [0.84, { R: ['thigh', 0, 0.6, 0.02], L: ['thigh', 0, 0.6, 0.02], by: 0, bx: 0.3, px: 0.12, hy: -0.06, hz: -0.02, nx: -0.28 }],
        [0.95, { px: 0 }],
      ],
      play: (p, c) => {
        // (three nods after it, each a little shorter)
        const k = smooth(0.56, 0.6, c.u) * (1 - smooth(0.78, 0.84, c.u))
        p.nx += 0.07 * k * Math.sin((c.u - 0.56) * TAU * 14)
      },
    }),
  ],
  faces: { basking: { blinkL: 1, blinkR: 1, smileL: 0.45, smileR: 0.45 } },
  carried: {
    shirt: 'carry-small',
    bedsheet: 'carry-small',
    folded: 'carry-small',
    iron: 'carry-low',
    coat: 'carry-small',
    shoe: 'carry-small',
    hairtowel: 'hair-dry',
    turban: 'hair-wrap',
    pebble: 'carry-small',
  },
  used: {
    shirt: 'shirt-mirror',
    bedsheet: 'sheet-hang',
    folded: 'fold-laundry',
    iron: 'ironing',
    coat: 'coat-brush',
    shoe: 'shoe-shine',
    hairtowel: 'hair-dry',
    turban: 'hair-wrap',
    pebble: 'stone-skip',
  },
  families: {
    closet: { label: 'ארון בגדים', of: 'furniture', kinds: ['wardrobe'] },
    table: { label: 'שולחן', of: 'furniture', kinds: ['dining', 'round'] },
    ironboard: { label: 'קרש גיהוץ', of: 'furniture', kinds: ['ironing'] },
  },
}
