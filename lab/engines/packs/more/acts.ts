import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { atBasin, joined } from '../../motion/pieces'
import type { Key } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 'more' of the self wave (update-v1/SELF-PLAN.md, S6): clothes, wet hair, the phone, what one only feels, a day in
// bed and small work with the hands. It fills the words `wash`, `phone` and `feel`, and gives the bedroom, the bath, the laundry,
// the clinic and the craft room something of their own.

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
/** Two fingers on what is in the mouth, where it stands out to the right; and the arms round oneself. */
const IN_MOUTH: Key = { R: ['lips', 0, 0, 0.002], Rinto: [0.46, 0.12, -0.88], Rsw: 0.4 }
const ROUND: Key = { L: ['body', -0.5, 0.45, 0.03], Lwt: 0.6, R: ['body', -0.5, 0.3, 0.075], Rwt: 0.6, Rsw: 0.2 }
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
    act('closet-choose', 'מה ללבוש?', 'home', 12, {
      tags: ['looks', 'all'],
      mood: 'think',
      needs: { fam: 'closet', at: 'stand' },
      // open; from one hanger to the next with the free hand; a hand at the chin; and shut: there is nothing in there
      opens: (u) => ({ k: smooth(0.08, 0.18, u) - smooth(0.88, 0.97, u), hand: (u > 0.02 && u < 0.15) || (u > 0.83 && u < 0.94) }),
      base: { Lfi: 0.5, Rfi: 0.4 },
      keys: [
        [0, { L: HIP, nx: 0.05, nz: 0, ny: 0, bx: 0.02, pz: 0, Lwt: 0.8, Ltip: 1 }],
        [0.17, { L: HIP, Lwt: 0.8, Ltip: 1, nx: 0, bx: 0 }],
        [0.27, { L: ['chest', -0.12, 0.12, 0.72], Lpalm: [-0.7, 0, 0.7], Lsw: 0.4, nx: -0.05, ny: -0.1, bx: 0.08 }],
        [0.34, { L: ['chest', -0.02, 0.12, 0.74], Lpalm: [-0.7, 0, 0.7], Lsw: 0.4, nz: 0.12 }],
        [0.38, { L: ['chest', 0.0, 0.1, 0.62], Lpalm: [-0.7, 0, 0.7], Lsw: 0.4 }],
        [0.44, { L: ['chest', 0.12, 0.12, 0.74], Lpalm: [-0.7, 0, 0.7], Lsw: 0.4, ny: 0.12, nz: -0.1, bx: 0.08 }],
        [0.56, { L: ['head', 0.03, -0.075, 0.1], Ltip: 1.6, Lwt: 0.5, Lsw: 0, ny: 0.1, nz: 0.18, nx: -0.05, bx: -0.05, pz: 0.05 }],
        [0.66, { L: ['head', 0.03, -0.075, 0.1], Ltip: 1.6, Lwt: 0.5, ny: -0.15, nz: -0.1, nx: 0.1, bx: -0.05, pz: 0.05 }],
        [0.76, { L: ['head', 0.03, -0.075, 0.1], Ltip: 1.6, Lwt: 0.5, ny: 0.1, nz: 0.16, nx: -0.05, bx: -0.05 }],
        [0.86, { L: HIP, Lwt: 0.8, Ltip: 1, ny: 0, nz: 0, nx: 0.1, bx: 0, pz: 0 }],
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
        // (the arm comes down beside the body, not through a broad one)
        [0.6, { L: ['head', 0.3, 0.05, 0.02], Lsw: 1.5 }],
        [0.66, { L: ['head', 0.36, -0.3, 0.06], Lsw: 1.2 }],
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
        base: { Rfi: 1.25, Lfi: 0.1, Rthumb: [1, 0, 0.1], Lpalm: DOWN, Rsw: 0.5, Lsw: 0.4, nx: 0.32, bx: 0.18 },
        // there and back twice, the trunk with it; then it is lifted, and one sees whether it is smooth
        keys: [
          [0, { R: ['room', 0.26, 0.13, 0.15], L: ['room', 0.2, 0.06, 0.17], by: -0.08, bz: -0.03 }],
          [0.2, { R: ['room', 0.02, 0.13, 0.15], by: 0.1, bz: 0.04 }],
          [0.38, { R: ['room', 0.26, 0.13, 0.15], by: -0.08, bz: -0.03 }],
          [0.58, { R: ['room', 0.02, 0.13, 0.15], by: 0.1, bz: 0.04, nz: 0 }],
          [0.7, { R: ['room', 0.2, 0.22, 0.09], by: -0.04, bz: -0.02, nz: 0.16 }],
          [0.84, { R: ['room', 0.2, 0.22, 0.09], L: ['room', 0.2, 0.06, 0.17], by: -0.04, bz: -0.02, nz: -0.1 }],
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
      holds: [{ what: 'bigphone', hand: 'R' }],
      base: { Rfi: 0.8, Lfi: 0.3 },
      // (its lit side a little to their left all the time)
      // nothing here; higher; on the toes to the other side; and there it is, one line of it: do not move now
      keys: [
        [0, { R: ['chest', -0.1, -0.2, 0.6], Rpalm: [0.95, 0.3, -0.8], L: HIP, nx: 0.25, bx: 0, bz: 0, pz: 0, ny: 0, by: 0, hy: 0, FLp: 0, FRp: 0 }],
        [0.2, { R: ['chest', 0.35, 0.8, 0.35], Rpalm: [0.8, -0.5, -0.9], L: HIP, nx: -0.4, ny: -0.3, bx: -0.1, bz: 0.1, FLp: 0, FRp: 0 }],
        [0.32, { R: ['chest', 0.35, 0.8, 0.35], Rpalm: [0.8, -0.5, -0.9], L: HIP, nx: -0.4, ny: -0.3, bx: -0.1, bz: 0.1, by: 0 }],
        [0.48, { R: ['chest', 0.0, 0.88, 0.3], Rpalm: [0.8, -0.5, -0.9], L: ['chest', 0.55, -0.55, 0.1], nx: -0.45, ny: 0.1, bx: -0.08, bz: 0.16, by: 0.3, hy: 0.04, FLp: 0.35, FRp: 0.35 }],
        [0.58, { R: ['chest', 0.0, 0.88, 0.3], Rpalm: [0.8, -0.5, -0.9], L: ['chest', 0.55, -0.55, 0.1], nx: -0.45, ny: 0.1, bx: -0.08, bz: 0.16, by: 0.3, hy: 0.04, FLp: 0.35, FRp: 0.35 }],
        [0.68, { R: ['chest', 0.6, 0.62, 0.35], Rpalm: [0.8, -0.4, -0.9], L: ['chest', 0.5, -0.3, 0.45], Lpalm: DOWN, nx: -0.3, ny: -0.5, bx: 0, bz: -0.24, by: -0.1, hy: -0.05, FLp: 0, FRp: 0 }],
        [0.88, { R: ['chest', 0.6, 0.62, 0.35], Rpalm: [0.8, -0.4, -0.9], L: ['chest', 0.5, -0.3, 0.45], Lpalm: DOWN, nx: -0.3, ny: -0.5, bx: 0, bz: -0.24, by: -0.1, hy: -0.05 }],
      ],
    }),
    act('video-call', 'שיחת וידאו', 'talk', 6, {
      tags: ['phone', 'friends'],
      from: 13,
      upper: { arms: 'both', back: 0.6 },
      mood: 'happy',
      talks: true,
      holds: [{ what: 'bigphone', hand: 'R' }],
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
      holds: [{ what: 'bigphone', hand: 'R' }],
      base: { Rfi: 0.75, Lfi: 0.3 },
      // flat before the mouth and talked into, the other hand says it too; then away from it, and sent off with one finger
      keys: [
        [0, { R: ['head', 0.05, -0.08, 0.27], Rpalm: [0.7, 0.75, -0.4], Rsw: 0.6, L: ['chest', 0.1, -0.6, 0.5], Lpalm: [-0.3, 1, 0], nx: 0.05, nz: 0.08, bx: 0.02 }],
        [0.16, { R: ['head', 0.05, -0.08, 0.27], Rpalm: [0.7, 0.75, -0.4], Rsw: 0.6, L: ['chest', 0.3, -0.4, 0.6], Lpalm: [-0.3, 1, 0], nx: -0.05, nz: -0.06 }],
        [0.32, { L: ['chest', 0.12, -0.55, 0.55], Lpalm: [-0.3, 1, 0], nx: 0.1, nz: 0.08 }],
        [0.48, { L: ['chest', 0.34, -0.38, 0.6], Lpalm: [-0.3, 1, 0], nx: -0.05, nz: -0.06 }],
        [0.6, { R: ['head', 0.05, -0.08, 0.27], Rpalm: [0.7, 0.75, -0.4], Rsw: 0.6, L: ['chest', 0.1, -0.5, 0.5], Lpalm: [-0.3, 1, 0], nx: 0.05, nz: 0 }],
        [0.72, { R: ['chest', 0.1, -0.15, 0.72], Rpalm: [0.95, 0.4, -0.8], Rsw: 0.2, L: ['chest', -0.2, -0.05, 0.64], Ltip: 1.8, Lpalm: [0, -0.5, 1], nx: 0.35, bx: 0.05 }],
        [0.78, { L: ['chest', -0.18, -0.1, 0.7], Ltip: 1.8, Lpalm: [0, -0.5, 1], nx: 0.36 }],
        [0.86, { R: ['chest', 0.1, -0.15, 0.72], Rpalm: [0.95, 0.4, -0.8], Rsw: 0.2, L: ['chest', 0.1, -0.4, 0.55], Ltip: 1, Lpalm: [-0.3, 1, 0], nx: 0.3 }],
      ],
    }),
    act('smell-low', 'מתכופפים להריח פרח', 'field', 7, {
      tags: ['feel', 'nature'],
      mood: 'bliss',
      needs: { fam: 'tulips', at: 'stand', far: 0.36 },
      base: { FLz: 0.1, FRz: -0.08, Lfi: 0.3, Rfi: 0.5 },
      // down to it, one hand on the knee, the other round its head; one long breath; and up with it still in the nose
      keys: [
        [0, { L: 0, R: 0, bx: 0, px: 0, hy: 0, hz: 0, nx: 0.15 }],
        [0.2, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.06, 0.52, 0.46], Rpalm: [0.6, 0.6, 0.1], bx: 0.8, px: 0.62, hy: -0.3, hz: -0.2, nx: 0.0 }],
        [0.34, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.06, 0.52, 0.46], Rpalm: [0.6, 0.6, 0.1], bx: 0.9, px: 0.66, hy: -0.34, hz: -0.2, nx: 0.05, nz: 0.06 }],
        [0.54, { L: ['thigh', 0, 0.85, 0.02], R: ['room', 0.06, 0.52, 0.46], Rpalm: [0.6, 0.6, 0.1], bx: 0.86, px: 0.64, hy: -0.33, hz: -0.2, nx: -0.03, nz: 0.12 }],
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
    act('stone-skip', 'מקפיצים אבן על המים', 'field', 6, {
      tags: ['nature', 'play'],
      mood: 'happy',
      holds: [{ what: 'pebble', hand: 'R', to: 0.45 }],
      hits: [0.45, 0.55, 0.62, 0.68],
      base: { FLz: 0.16, FRz: -0.14, FRt: 0.5, Lfi: 0.4 },
      // weighed in the hand, low and flat from the side; and the head counts: one, two, three
      keys: [
        [0, { R: ['chest', -0.1, -0.55, 0.5], Rpalm: UP, Rfi: 0.5, Rtip: 1, Rsw: 0, L: 0, nx: 0.3, bx: 0.02, by: 0, ny: 0, hy: 0, hz: 0 }],
        [0.16, { R: ['chest', -0.1, -0.48, 0.5], Rtip: 1, Rsw: 0, Rpalm: UP, Rfi: 0.5, L: 0, nx: 0, bx: 0, by: 0 }],
        [0.34, { R: ['chest', 0.78, -0.42, -0.3], Rpalm: UP, Rfi: 0.7, L: ['chest', 0.35, -0.2, 0.65], by: -0.6, ny: 0.5, bx: 0.3, bz: -0.24, hy: -0.14, hz: -0.08, nx: -0.05 }],
        [0.45, { R: ['chest', 0.5, -0.5, 0.72], Rpalm: UP, Rfi: 0.2, L: ['chest', 0.5, -0.4, 0], by: 0.1, ny: 0, bx: 0.38, bz: -0.24, hy: -0.16, hz: 0.06 }],
        [0.52, { R: ['chest', -0.4, -0.1, 0.68], Rfi: 0.2, Rpalm: [0.3, 0, -1], L: ['chest', 0.6, -0.5, -0.2], by: 0.45, ny: -0.35, bx: 0.26, bz: 0, hy: -0.1, hz: 0.07 }],
        // (a hand over the eyes: how far does it go?)
        [0.66, { R: ['head', 0.045, 0.155, 0.115], Rtip: 1.7, Rsw: 0.55, Rfi: 0.12, Rpalm: DOWN, L: HIP, by: 0, ny: 0, bx: 0.16, bz: 0, hy: -0.02, hz: 0.02, nx: -0.02 }],
        [0.86, { R: ['head', 0.045, 0.155, 0.115], Rtip: 1.7, Rsw: 0.55, Rfi: 0.12, Rpalm: DOWN, L: HIP, by: 0, ny: 0, bx: 0.16, hy: -0.02, hz: 0.02, nx: -0.06 }],
        [0.96, { Rtip: 1, Rsw: 0 }],
      ],
      play: (p, c) => {
        // (three nods after it, each a little shorter)
        const k = smooth(0.56, 0.6, c.u) * (1 - smooth(0.78, 0.84, c.u))
        p.nx += 0.07 * k * Math.sin((c.u - 0.56) * TAU * 14)
      },
    }),
    act('sun-face', 'פנים לשמש', 'stand', 8, {
      tags: ['feel', 'nature'],
      mood: 'basking',
      // the arms open a little, a breath in to the brim, and out
      base: { Lpalm: [0, 1, 0.6], Rpalm: [0, 1, 0.6], Lfi: 0.15, Rfi: 0.15 },
      keys: [
        [0, { L: ['chest', 0.62, -0.6, 0.14], R: ['chest', 0.62, -0.6, 0.14], nx: -0.34, bx: -0.06, nz: 0.05, hy: 0 }],
        [0.36, { L: ['chest', 0.86, -0.32, 0.12], R: ['chest', 0.86, -0.32, 0.12], nx: -0.46, bx: -0.16, nz: -0.05, FLp: 0.08, FRp: 0.08 }],
        [0.46, { L: ['chest', 0.86, -0.32, 0.12], R: ['chest', 0.86, -0.32, 0.12], nx: -0.46, bx: -0.16, FLp: 0.08, FRp: 0.08 }],
        [0.8, { L: ['chest', 0.64, -0.58, 0.14], R: ['chest', 0.64, -0.58, 0.14], nx: -0.3, bx: -0.02, nz: 0.08, FLp: 0, FRp: 0 }],
      ],
    }),
    act('take-temperature', 'מודדים חום', 'home', 9, {
      tags: ['feel'],
      mood: 'ill',
      upper: { arms: 'both', back: 0.6 },
      holds: [
        { what: 'thermometer', hand: 'R', from: 0.56 },
        { what: 'feverstick', hand: 'mouth', to: 0.56 },
      ],
      base: { Rfi: 1.25, Lfi: 0.3, Lsw: 0.2 },
      // under the tongue, out to the side, both arms round oneself and a shiver; then out with it and as far as the arm goes: how
      // much is it? And back in: that cannot be
      keys: [
        [0, { ...IN_MOUTH, L: ['body', -0.5, 0.45, 0.03], Lwt: 0.6, nx: 0, nz: 0, ny: 0, bx: 0.08 }],
        // (down before the body, not through a broad one)
        [0.07, { R: ['chest', 0.05, -0.25, 0.66], Rsw: 0.3 }],
        [0.15, { ...ROUND, nz: 0.1, ny: -0.4, bx: 0.12 }],
        [0.28, { ...ROUND, nz: -0.1, ny: -0.45, bx: 0.1 }],
        [0.44, { ...ROUND, nz: 0.06, ny: -0.35, bx: 0.12 }],
        [0.56, { ...IN_MOUTH, L: ['body', -0.5, 0.45, 0.03], Lwt: 0.6, nx: 0, nz: 0, ny: 0, bx: 0.06 }],
        [0.6, { ...IN_MOUTH, L: ['body', -0.5, 0.45, 0.03], Lwt: 0.6, nx: 0, nz: 0, ny: 0, bx: 0.06 }],
        [0.71, { R: ['chest', 0.2, 0.1, 0.86], Rinto: [0.9, 0.35, 0.1], Rsw: 0.2, nx: 0.02, nz: 0.12, ny: -0.12, bx: -0.08 }],
        [0.88, { R: ['chest', 0.2, 0.1, 0.8], Rinto: [0.9, 0.35, 0.1], Rsw: 0.2, L: ['body', -0.5, 0.45, 0.03], Lwt: 0.6, nx: 0.05, nz: -0.1, ny: -0.12, bx: 0.02 }],
      ],
      meets: [{ u: 0.58, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        // (cold, with a brow that hot)
        const k = smooth(0.14, 0.2, c.u) * (1 - smooth(0.4, 0.46, c.u))
        p.by += 0.03 * k * Math.sin(c.u * TAU * 60)
      },
    }),
    act('sew-button', 'תופרים כפתור', 'sit', 8, {
      tags: ['art', 'fix'],
      from: 13,
      rest: 'chair',
      stays: true,
      mood: 'squint',
      holds: [
        { what: 'sewneedle', hand: 'R' },
        { what: 'sewn', hand: 'L' },
      ],
      base: { L: ['chest', -0.1, -0.3, 0.56], Lthumb: [0, 1, 0.1], Lsw: 0.3, Lfi: 0.8, Rfi: 1, nx: 0.32, bx: 0.08, FLz: 0.04, FRz: -0.05 },
      // into the cloth and out as far as the thread is long, three times; and a pull to see that it holds
      keys: [
        [0, { R: ['other', 0.03, -0.07, 0.03], Rthumb: [0.75, 0.2, -0.6], Rsw: 0.4, nx: 0.36, nz: 0 }],
        ...[0.03, 0.29, 0.55].flatMap((u): [number, Key][] => [
          [u + 0.04, { R: ['other', 0.03, -0.07, 0.03], Rthumb: [0.75, 0.2, -0.6], Rsw: 0.4, nx: 0.36, nz: 0 }],
          [u + 0.14, { R: ['chest', 0.32, 0.12, 0.6], Rthumb: [0.4, 0.9, 0], Rsw: 0.7, nx: 0.22, nz: -0.06 }],
          [u + 0.18, { R: ['chest', 0.32, 0.12, 0.6], Rthumb: [0.4, 0.9, 0], Rsw: 0.7, nx: 0.22, nz: -0.06 }],
        ]),
        [0.82, { L: ['chest', -0.05, -0.02, 0.66], R: ['chest', -0.05, -0.5, 0.5], Rthumb: [0.4, 0.6, 0.6], Rsw: 0.2, nx: 0.02, nz: 0.14, bx: -0.04 }],
        [0.92, { L: ['chest', -0.05, -0.02, 0.66], R: ['chest', -0.05, -0.5, 0.5], Rthumb: [0.4, 0.6, 0.6], Rsw: 0.2, nx: 0.02, nz: -0.12, bx: -0.04 }],
        [0.97, { L: ['chest', -0.1, -0.3, 0.56], bx: 0.08 }],
      ],
    }),
    act('take-medicine', 'כף תרופה', 'home', 8, {
      tags: ['feel'],
      mood: 'sour',
      upper: { arms: 'both', back: 0.6 },
      holds: [
        { what: 'spoonful', hand: 'R' },
        { what: 'syrup', hand: 'L' },
      ],
      base: { Rfi: 1.25, Lfi: 1.25, L: ['chest', 0.25, -0.1, 0.68], Lthumb: [0, 1, 0.1], Lsw: 0.1 },
      // the bottle in one hand, the big spoon in the other, looked at from as far as it can be held; in with it; and the whole
      // body says how it tastes
      keys: [
        [0, { R: ['chest', 0.1, -0.05, 0.78], Rthumb: [0.8, 0.1, 0.5], Rsw: 0.1, nx: 0, ny: 0.3, nz: 0.12, bx: -0.12, hy: 0 }],
        [0.2, { R: ['chest', 0.1, -0.05, 0.78], Rthumb: [0.8, 0.1, 0.5], Rsw: 0.1, nx: 0, ny: 0.3, nz: 0.12, bx: -0.12 }],
        [0.31, { R: ['lips', 0, 0, 0.002], Rinto: [0.42, 0.1, -0.9], Rsw: 0.35, nx: -0.03, ny: 0, nz: 0, bx: 0.06 }],
        [0.42, { R: ['lips', 0, 0, 0.002], Rinto: [0.42, 0.1, -0.9], Rsw: 0.35, nx: -0.06, ny: 0, nz: 0, bx: 0.04 }],
        [0.54, { R: ['chest', 0.16, -0.42, 0.6], Rthumb: [0.5, 0.7, 0.4], Rsw: 0.1, nx: 0.12, ny: -0.3, nz: -0.14, bx: 0.14, hy: -0.03 }],
        [0.74, { R: ['chest', 0.16, -0.42, 0.6], Rthumb: [0.5, 0.7, 0.4], Rsw: 0.1, nx: 0.12, ny: 0.3, nz: 0.14, bx: 0.14, hy: -0.03 }],
        [0.88, { R: ['chest', 0.14, -0.3, 0.66], Rthumb: [0.7, 0.4, 0.5], Rsw: 0.1, nx: -0.05, ny: 0, nz: 0, bx: -0.04, hy: 0 }],
      ],
      meets: [{ u: 0.35, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        // (brr: a shiver from the head down)
        const k = smooth(0.5, 0.54, c.u) * (1 - smooth(0.68, 0.74, c.u))
        p.ny += 0.12 * k * Math.sin(c.u * TAU * 34)
        p.by += 0.05 * k * Math.sin(c.u * TAU * 34 - 0.8)
      },
    }),
    act('cut-paper', 'גוזרים צורה מנייר', 'sit', 7, {
      tags: ['art', 'play'],
      rest: 'chair',
      stays: true,
      mood: 'squint',
      holds: [
        { what: 'scissors', hand: 'R' },
        { what: 'cutout', hand: 'L' },
      ],
      base: { Lfi: 0.8, Rfi: 0.9, Lsw: 0.3, FLz: 0.04, FRz: -0.05 },
      // the paper is turned and the scissors stay, a snip and a snip; then up with it: a heart, nearly even
      keys: [
        [0, { L: ['chest', -0.16, -0.24, 0.58], Lthumb: [-0.3, 1, 0.2], R: ['other', 0.13, -0.05, 0], Rthumb: [0.9, 0.35, 0.2], nx: 0.34, nz: 0.06, bx: 0.08 }],
        [0.3, { L: ['chest', -0.14, -0.2, 0.58], Lthumb: [0.3, 1, 0.2], R: ['other', 0.13, -0.05, 0], Rthumb: [0.9, 0.35, 0.2], nx: 0.34, nz: -0.06 }],
        [0.6, { L: ['chest', -0.16, -0.24, 0.58], Lthumb: [-0.3, 1, 0.2], R: ['other', 0.13, -0.05, 0], Rthumb: [0.9, 0.35, 0.2], nx: 0.34, nz: 0.08, bx: 0.08 }],
        [0.74, { L: ['chest', -0.05, 0.05, 0.72], Lpalm: [0, 0, -1], R: ['thigh', 0.02, 0.6, 0.1], Rthumb: [0.4, 0.2, 0.9], nx: -0.02, nz: 0.12, bx: -0.08 }],
        [0.88, { L: ['chest', -0.05, 0.05, 0.72], Lpalm: [0, 0, -1], R: ['thigh', 0.02, 0.6, 0.1], Rthumb: [0.4, 0.2, 0.9], nx: -0.02, nz: -0.1, bx: -0.08 }],
      ],
      play: (p, c) => {
        // (the fingers open and shut)
        const k = smooth(0.02, 0.06, c.u) * (1 - smooth(0.58, 0.62, c.u))
        p.Rfi -= 0.25 * k * (0.5 + 0.5 * Math.sin(c.u * TAU * 14))
        p.Rx -= 0.012 * k * Math.sin(c.u * TAU * 14)
      },
    }),
  ],
  faces: {
    basking: { blinkL: 1, blinkR: 1, smileL: 0.45, smileR: 0.45 },
    ill: { blinkL: 0.35, blinkR: 0.35, browIn: 0.6, frown: 0.45 },
    sour: { squint: 1, browDown: 0.6, browIn: 0.4, press: 0.8, frown: 1, blinkL: 0.5, blinkR: 0.5 },
    squint: { blinkL: 0.35, blinkR: 0.15, press: 0.35, smileL: 0.15 },
  },
  carried: {
    shirt: 'carry-small',
    bedsheet: 'carry-small',
    folded: 'carry-small',
    iron: 'carry-low',
    coat: 'carry-small',
    shoe: 'carry-small',
    hairtowel: 'carry-small',
    turban: 'carry-small',
    pebble: 'carry-small',
    bigphone: 'carry-small',
    thermometer: 'carry-small',
    feverstick: 'carry-small',
    spoonful: 'carry-small',
    syrup: 'carry-small',
    scissors: 'carry-small',
    cutout: 'carry-small',
    sewneedle: 'carry-small',
    sewn: 'carry-small',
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
    bigphone: 'video-call',
    thermometer: 'take-temperature',
    feverstick: 'take-temperature',
    spoonful: 'take-medicine',
    syrup: 'take-medicine',
    scissors: 'cut-paper',
    cutout: 'cut-paper',
    sewneedle: 'sew-button',
    sewn: 'sew-button',
  },
  families: {
    tulips: { label: 'פרחים להריח', of: 'furniture', kinds: ['tulips'] },
    closet: { label: 'ארון בגדים', of: 'furniture', kinds: ['wardrobe'] },
    table: { label: 'שולחן', of: 'furniture', kinds: ['dining', 'round'] },
    ironboard: { label: 'קרש גיהוץ', of: 'furniture', kinds: ['ironing'] },
  },
}
