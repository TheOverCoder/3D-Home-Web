import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { atBasin, joined } from '../../motion/pieces'
import type { Key } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 6: food (update-v1/behaviour/B-acts.md, section 4).

const [UP, DOWN]: [Key['Rpalm'], Key['Rpalm']] = [
  [0, 1, 0],
  [0, -1, 0],
]
const [HIP, CHIN]: [Key['L'], Key['L']] = [
  ['body', 0.95, 0.05, 0.03],
  ['head', 0.02, -0.03, 0.13],
]
/** Both ends of a sandwich before the chest: the left hand lies on the far one, and may go. */
const HAS: Key = { R: ['chest', -0.05, -0.32, 0.55], Rthumb: [0, 0, -1], L: ['other', 0.17, 0.02, 0], Lthumb: [0, 0, -1], Rsw: 0.9, Lsw: 0.7, Lfi: 0.7 }

export const PACK: Pack = {
  acts: [
    act('ice-cream', 'גלידה', 'home', 7, {
      tags: ['food'],
      mood: 'happy',
      upper: { arms: 'both', back: 0.5 },
      holds: [{ what: 'icecream', hand: 'R' }],
      // the cone stays up and the head goes round it: a long lick with the head on its side, and quickly the drip below
      base: { Rfi: 1.2, Rthumb: [0, 1, 0], Lpalm: [0, 1, 0], Lfi: 0.4 },
      keys: [
        [0, { R: ['chest', -0.1, -0.34, 0.6], nx: 0.06, nz: 0, bx: 0, Rsw: 0.1, L: 0 }],
        [0.12, { R: ['lips', 0, -0.02, 0], nx: 0.2, nz: 0.42, bx: 0.08, Rsw: 0.3 }],
        [0.24, { R: ['lips', 0, 0.012, 0], nx: -0.02, nz: 0.42, bx: 0.03, Rsw: 0.3 }],
        [0.34, { R: ['chest', -0.1, -0.3, 0.6], nx: -0.06, nz: 0.05, bx: 0, L: 0 }],
        // (it runs!)
        [0.5, { R: ['chest', -0.1, -0.26, 0.6], nx: 0.24, nz: 0, bx: 0.04, L: ['chest', -0.1, -0.62, 0.42] }],
        [0.6, { R: ['lips', 0, 0.05, 0.01], nx: 0.3, nz: -0.42, bx: 0.16, Rsw: 0.6, L: ['chest', -0.1, -0.42, 0.42] }],
        [0.7, { R: ['lips', 0, 0.02, 0.004], nx: 0.05, nz: -0.42, bx: 0.1, Rsw: 0.6, L: ['chest', -0.1, -0.42, 0.42] }],
        [0.82, { R: ['chest', -0.1, -0.34, 0.6], nx: -0.1, nz: 0.08, bx: -0.03, Rsw: 0.1, L: 0 }],
      ],
      meets: [{ u: 0.18, hand: 'R', what: 'mouth' }],
    }),
    act('sandwich', 'כריך בשתי ידיים', 'sit', 7, {
      tags: ['food'],
      rest: 'chair',
      mood: 'happy',
      holds: [{ what: 'sandwich', hand: 'R' }],
      base: { Rfi: 0.7, Lfi: 0.7 },
      keys: [
        [0, { ...HAS, nx: 0.1, bx: 0.05 }],
        [0.24, { ...HAS, nx: 0.16, bx: 0.08 }],
        [0.36, { ...HAS, R: ['lips', 0, 0, 0.004], Rinto: [0, 0.1, -1], bx: 0.14, nx: 0.06 }],
        [0.43, { ...HAS, R: ['lips', 0, 0, -0.004], Rinto: [0, 0.1, -1], bx: 0.12, nx: -0.02 }],
        [0.54, { ...HAS, nx: -0.05, bx: 0 }],
        [0.66, { ...HAS, nx: 0, bx: 0 }],
        // (crumbs: the sandwich goes aside, and two strokes down the front)
        [0.73, { R: ['chest', 0.3, -0.5, 0.5], L: ['body', 0, 0.9, 0.03], Lsw: 0.9, nx: 0.3, Lfi: 0.2 }],
        [0.78, { L: ['body', 0.1, 0.4, 0.015], Lfi: 0.2 }],
        [0.83, { L: ['body', 0, 0.9, 0.05], Lfi: 0.2 }],
        [0.89, { R: ['chest', 0.3, -0.5, 0.5], L: ['body', 0.1, 0.4, 0.015], Lfi: 0.2, Lsw: 0.7, nx: 0.36 }],
      ],
      meets: [{ u: 0.4, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        if (c.u > 0.48 && c.u < 0.72) p.nx += 0.025 * Math.sin(c.u * TAU * 14)
      },
    }),
    act('noodles', 'קערת אטריות', 'sit', 6, {
      tags: ['food'],
      rest: 'chair',
      mood: 'lips',
      holds: [
        { what: 'chopsticks', hand: 'R' },
        { what: 'noodles', hand: 'L' },
      ],
      // the face goes down to the bowl, and up comes one long noodle after another
      base: { L: ['chest', -0.28, -0.16, 0.42], Lpalm: UP, Lfi: 0.4, Rfi: 0.9, Rthumb: [0.75, -0.3, -0.5] },
      keys: [
        [0, { R: ['other', 0.13, 0.13, 0.02], nx: 0.2, bx: 0.1, Rsw: 0.5 }],
        [0.14, { R: ['other', 0.13, 0.09, 0.02], nx: 0.24, bx: 0.14 }],
        [0.24, { R: ['other', 0.12, 0.17, 0.02], nx: 0.22, bx: 0.2 }],
        [0.36, { R: ['lips', 0, 0, 0.004], Rsw: 0.9, nx: 0.16, bx: 0.24 }],
        [0.62, { R: ['lips', 0, 0.004, 0], Rsw: 0.9, nx: -0.02, bx: 0.18 }],
        [0.74, { R: ['other', 0.13, 0.19, 0.04], nx: -0.1, bx: 0.04, Rsw: 0.5 }],
        [0.88, { R: ['other', 0.13, 0.17, 0.02], nx: 0.0, bx: 0.02 }],
      ],
      meets: [{ u: 0.5, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        if (c.u > 0.4 && c.u < 0.62) p.nx += 0.02 * Math.sin(c.u * TAU * 16)
      },
    }),
    act('pizza', 'פיצה', 'home', 6, {
      tags: ['food', 'friends'],
      mood: 'happy',
      upper: { arms: 'both', back: 0.5 },
      holds: [{ what: 'pizza', hand: 'R' }],
      // held up by its crust, and the mouth comes to its tip from below
      base: { Rfi: 1.1, Lpalm: UP, Lfi: 0.4 },
      keys: [
        [0, { R: ['chest', -0.02, -0.3, 0.58], Rthumb: [0.8, 0.45, 0.6], L: ['chest', -0.3, -0.62, 0.5], nx: 0.12, bx: 0 }],
        [0.18, { R: ['chest', -0.15, 0.1, 0.9], Rthumb: [0.1, -0.3, -0.9], Rsw: 0.5, L: ['chest', -0.3, -0.3, 0.5], nx: -0.25, bx: -0.06 }],
        [0.3, { R: ['lips', 0, 0, 0.004], Rinto: [0.3, -0.36, -0.88], Rsw: 0.6, L: ['chest', -0.3, -0.3, 0.5], nx: -0.42, bx: -0.08 }],
        [0.42, { R: ['lips', 0, 0, -0.004], Rinto: [0.3, -0.36, -0.88], Rsw: 0.6, nx: -0.34, bx: -0.06 }],
        [0.54, { R: ['chest', -0.02, -0.2, 0.6], Rthumb: [0.8, 0.45, 0.6], Rsw: 0.2, L: ['chest', -0.3, -0.5, 0.5], nx: 0, bx: 0 }],
        [0.8, { R: ['chest', -0.02, -0.28, 0.58], Rthumb: [0.8, 0.45, 0.6], Rsw: 0, L: ['chest', -0.3, -0.62, 0.5], nx: -0.04 }],
      ],
      meets: [{ u: 0.36, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        if (c.u > 0.52 && c.u < 0.95) p.nx += 0.025 * Math.sin(c.u * TAU * 12)
      },
    }),
    act('belly-full', 'שבעים', 'sit', 8, {
      tags: ['food', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'bliss',
      // slid down on the seat with the legs out: a breath, two pats, a breath
      base: { px: -0.26, FLz: 0.26, FRz: 0.2, FLx: 0.05, FRx: 0.08, FLp: -0.3, FRp: -0.2, L: ['body', 0.5, 0.18, 0.02], Lfi: 0.2, Lsw: 0.4, Rfi: 0.15, Rtip: 1.2 },
      keys: [
        [0, { R: ['body', 0.1, 0.36, 0.02], bx: 0, nx: -0.1, nz: 0.1 }],
        [0.2, { R: ['body', 0.1, 0.36, 0.02], bx: -0.12, nx: -0.32, nz: 0.12 }],
        [0.38, { R: ['body', 0.1, 0.36, 0.02], bx: 0.02, nx: 0.0, nz: 0 }],
        [0.45, { R: ['body', 0.1, 0.36, 0.15] }],
        [0.51, { R: ['body', 0.1, 0.34, 0.02] }],
        [0.58, { R: ['body', 0.1, 0.36, 0.15] }],
        [0.64, { R: ['body', 0.1, 0.34, 0.02], nx: 0.04 }],
        [0.84, { R: ['body', 0.1, 0.36, 0.02], bx: -0.1, nx: -0.28, nz: -0.08 }],
      ],
    }),
    act('fridge', 'מה יש במקרר', 'home', 13, {
      tags: ['food', 'all'],
      needs: { fam: 'fridge', at: 'stand' },
      // open, look up and down, shut; nothing has changed since, but one may look again
      opens: (u) => {
        const [k, a, b] = u < 0.6 ? [u, 0.11, 0.42] : [u, 0.71, 0.9]
        return { k: smooth(a, a + 0.1, k) - smooth(b, b + 0.09, k), hand: (k > a - 0.07 && k < a + 0.06) || (k > b - 0.06 && k < b + 0.055) }
      },
      // (the hand that is not on the door: on the hip, then at the chin)
      base: { Lfi: 0.5, Rfi: 0.4 },
      keys: [
        [0, { L: HIP, nx: 0.05, nz: 0, bx: 0.02, hz: 0, Lwt: 0.8 }],
        [0.18, { L: HIP, nx: -0.1, bx: 0.12, hz: 0 }],
        [0.24, { nx: -0.15, bx: 0.15, nz: 0.12 }],
        [0.31, { nx: 0.25, bx: 0.5, hz: -0.06, nz: -0.12 }],
        [0.38, { L: HIP, nx: 0.05, bx: 0.06, hz: 0, nz: 0, Lwt: 0.8, Ltip: 1 }],
        [0.54, { L: CHIN, Ltip: 1.6, Lwt: 0.5, nx: -0.16, bx: -0.05, nz: 0.2, ny: 0.4 }],
        [0.63, { L: CHIN, Ltip: 1.6, Lwt: 0.5, nx: -0.05, bx: -0.03, nz: -0.1, ny: 0.3 }],
        [0.72, { L: HIP, Ltip: 1, Lwt: 0.8, nx: 0.02, bx: 0, nz: 0, ny: 0.1 }],
        [0.8, { nx: 0.1, bx: 0.3, ny: 0 }],
        [0.84, { nx: 0.2, bx: 0.46, nz: 0.14, hz: -0.05 }],
        [0.91, { L: HIP, nx: 0.05, bx: 0.05, nz: 0, hz: 0 }],
      ],
    }),
    act('chop-veg', 'חותכים ירקות', 'home', 3, {
      tags: ['cook', 'food'],
      from: 13,
      hits: [0.12, 0.32, 0.52, 0.72],
      ...joined(atBasin(), {
        needs: { fam: 'worktop', at: 'stand' },
        holds: [
          { what: 'knife', hand: 'R' },
          { what: 'board', hand: 'L' },
        ],
        // the left hand has the vegetable and its fingers stay behind the blade
        base: { L: ['room', 0.06, 0.075, 0.18], Lpalm: DOWN, Lwt: 0.25, Lfi: 0.8, Rfi: 1.2, Rthumb: [0, 0, 1], nx: 0.2, bx: 0.05, Rsw: 0.35 },
        // four cuts, and a look at how many more
        keys: [
          ...[0, 1, 2, 3].flatMap((k): [number, Key][] => [
            [k * 0.2, { R: ['room', 0, 0.15, 0.03] }],
            [k * 0.2 + 0.1, { R: ['room', 0, 0.06, 0.06] }],
          ]),
          [0.8, { R: ['room', 0, 0.15, 0.03], nx: 0.2, nz: 0 }],
          [0.9, { nx: 0.12, nz: 0.16 }],
        ],
      }),
    }),
    act('salt', 'עוד קצת מלח', 'home', 9, {
      tags: ['cook', 'food'],
      ...joined(atBasin(), {
        needs: { fam: 'cooker', at: 'stand' },
        holds: [
          { what: 'teaspoon', hand: 'R', to: 0.44 },
          { what: 'salt', hand: 'L' },
        ],
        base: { L: ['chest', -0.12, -0.55, 0.48], Lpalm: UP, Lwt: 0.25, Lfi: 0.5, Rfi: 1.2, Rwt: 0.25 },
        keys: [
          [0, { R: ['room', 0.16, 0.22, 0.12], Rtip: 1, Rfi: 1.2, Rthumb: [0.2, -0.8, 0.5], nx: 0.3, ny: 0, nz: 0, bx: 0.14, Rsw: 0.3 }],
          [0.07, { R: ['room', 0.16, 0.2, 0.14], Rthumb: [0.2, -0.8, 0.5] }],
          [0.16, { R: ['head', 0.07, 0.0, 0.27], Rthumb: [0.7, 0.1, -0.7], nx: 0.1, bx: 0.06 }],
          [0.23, { R: ['head', 0.08, 0.055, 0.2], Rthumb: [0.7, 0.1, -0.7], nx: 0.04, bx: 0.01 }],
          [0.28, { R: ['head', 0.08, 0.055, 0.2], Rthumb: [0.7, 0.1, -0.7], nx: 0.03, ny: 0, nz: 0, bx: 0.01 }],
          [0.34, { R: ['head', 0.1, -0.03, 0.31], Rthumb: [0.7, 0.1, -0.7], nx: -0.06, bx: 0 }],
          [0.4, { Rtip: 1, Rfi: 1.2 }],
          // (hm. what does it want?)
          [0.44, { R: ['room', 0.16, 0.22, 0.12], Rthumb: [0.2, -0.8, 0.5], nx: -0.16, nz: 0.2, ny: 0.2 }],
          [0.54, { R: ['other', 0.1, 0.16, 0.02], Rpalm: DOWN, Rtip: 2, Rfi: 0.6, nx: 0.2, nz: 0, ny: 0.1 }],
          [0.6, { R: ['other', 0.01, 0.045, 0], Rpalm: DOWN, Rtip: 2, Rfi: 0.9, nx: 0.28, ny: 0.1, bx: 0.04, Rsw: 0.4 }],
          // from as high as the arm goes, the fingers rubbing
          [0.7, { R: ['chest', 0, 0.3, 0.84], Rpalm: DOWN, Rtip: 2, Rfi: 0.9, Rsw: 1.1, nx: -0.05, ny: -0.1, bx: -0.03 }],
          [0.88, { R: ['chest', 0, 0.3, 0.84], Rpalm: DOWN, Rtip: 2, Rfi: 0.9, Rsw: 1.1, nx: 0.1, bx: 0 }],
        ],
        meets: [
          { u: 0.26, hand: 'R', what: 'mouth' },
          { u: 0.6, hand: 'R', what: 'thing' },
        ],
        play: (p, c) => {
          if (c.u < 0.68 || c.u > 0.9) return
          p.Rfi += 0.18 * Math.sin(c.u * TAU * 40)
          p.Rwf += 0.12 * Math.sin(c.u * TAU * 20)
        },
      }),
    }),
    act('first-coffee', 'הקפה הראשון', 'home', 9, {
      tags: ['drink', 'rest'],
      from: 13,
      mood: 'savour',
      upper: { arms: 'both', back: 0.6 },
      holds: [{ what: 'cup', hand: 'R' }],
      base: { Rfi: 1.25, Rthumb: [0, 1, 0], Lfi: 0.75, Lpalm: [-0.9, 0.1, 0.1], L: ['other', -0.045, 0, 0.015] },
      keys: [
        // a breath of its steam, one small sip, and then for long only the warmth of it under the nose, the eyes shut
        [0.02, { R: ['lips', 0, -0.05, 0.07], nx: -0.12, bx: -0.08 }],
        [0.12, { R: ['lips', 0, -0.03, 0.05], nx: 0.1, bx: 0.02 }],
        [0.2, { R: ['lips', 0, -0.004, 0.004], Ttl: 0.4, Rthumb: [0, 1, -0.4], nx: 0, Rsw: 0.3, Lsw: 0.3 }],
        [0.3, { R: ['lips', 0, -0.004, 0], Ttl: 0.7, Rthumb: [0, 0.76, -0.64], nx: -0.14, Rsw: 0.4, Lsw: 0.4 }],
        [0.44, { R: ['chest', -0.22, -0.2, 0.42], Ttl: 0, Rthumb: [0, 1, 0], nx: -0.1, nz: 0.14, bx: -0.05, Rsw: 0, Lsw: 0 }],
        [0.62, { R: ['chest', -0.22, -0.2, 0.42], Ttl: 0, nx: 0.3, bx: 0.1, nz: 0 }],
        [0.82, { R: ['lips', 0, -0.05, 0.07], nx: 0.34, bx: 0.12 }],
      ],
      meets: [{ u: 0.26, hand: 'R', what: 'mouth' }],
    }),
    act('bottle', 'לגימה מהבקבוק', 'home', 6, {
      tags: ['drink', 'sport', 'all'],
      upper: { arms: 'both', back: 0.6 },
      holds: [{ what: 'bottle', hand: 'R' }],
      base: { Rfi: 1.1, Lfi: 0.8 },
      keys: [
        [0, { R: ['chest', 0.05, -0.6, 0.5], Rthumb: [0, 1, 0.2], L: 0, nx: 0, bx: 0, Rsw: 0 }],
        [0.18, { R: ['lips', 0, 0, 0.004], Rinto: [0, -0.5, -0.86], Rsw: 0.8, nx: -0.4, bx: -0.08 }],
        [0.42, { R: ['lips', 0, 0, 0.002], Rinto: [0, -0.75, -0.66], Rsw: 1, nx: -0.55, bx: -0.14, L: 0 }],
        [0.56, { R: ['chest', 0.05, -0.55, 0.55], Rthumb: [0, 1, 0.2], Rsw: 0, nx: 0.05, bx: 0.04, L: ['head', 0.12, 0.03, 0.17], Ltip: 0, Lsw: 1.2 }],
        [0.64, { L: ['head', 0.06, 0.03, 0.15], Ltip: 0, Lsw: 1.2, ny: 0.15 }],
        [0.76, { L: ['head', -0.08, 0.03, 0.155], Ltip: 0, Lsw: 1.2, ny: -0.2 }],
        [0.88, { R: ['chest', 0.05, -0.6, 0.5], Rthumb: [0, 1, 0.2], L: 0, ny: 0, nx: -0.05, bx: -0.02 }],
      ],
      meets: [{ u: 0.32, hand: 'R', what: 'mouth' }],
    }),
  ],
  // (eyes shut over the first cup; half shut after a good meal)
  faces: { savour: { blinkL: 1, blinkR: 1, smileL: 0.3, smileR: 0.3, browIn: 0.25 }, bliss: { blinkL: 0.55, blinkR: 0.55, smileL: 0.6, smileR: 0.6 } },
  families: {
    worktop: { label: 'משטח עבודה', of: 'furniture', kinds: ['island', 'counter'] },
    cooker: { label: 'תנור לבשל עליו', of: 'furniture', kinds: ['stove'] },
    fridge: { label: 'מקרר', of: 'furniture', kinds: ['fridge'] },
  },
  carried: { icecream: 'carry-small', sandwich: 'carry-small', noodles: 'carry-plate', chopsticks: 'carry-small', pizza: 'carry-small', knife: 'carry-small', board: 'carry-plate', salt: 'carry-small', bottle: 'carry-small' }, // prettier-ignore
  used: { icecream: 'ice-cream', sandwich: 'sandwich', noodles: 'noodles', chopsticks: 'noodles', pizza: 'pizza', knife: 'chop-veg', board: 'chop-veg', salt: 'salt', bottle: 'bottle' },
}
