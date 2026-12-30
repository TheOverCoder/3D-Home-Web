import { act, type Ctx } from '../../motion/act'
import { backOf } from '../../motion/figure'
import { posed, type Key, type Pose } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 1: smoking (18 and over) (update-v1/behaviour/B-acts.md, section 4). Shown plainly: no stronger and no cooler for it,
// with a cough and an ashtray. The hand goes by what it has (`lips`, `tray`), so each act is right
// with whatever of the six it may be done with: a water pipe is not lit with a lighter, and only what leaves ash is tapped.

const TAU = Math.PI * 2
/** at the lips, a little from the side; down by the side, away from whoever is near */
const DRAW = { R: ['lips', 0, 0, 0.003], Rinto: [0.35, 0.1, -0.93] } as const satisfies Key
const LOW = { R: ['chest', 0.12, -0.8, 0.32], Rthumb: [-0.1, 0.75, 0.55] } as const satisfies Key
/** its burning end down over the tray */
const TRAY = (y: number, x = 0) => ({ R: ['tray', x, y, 0], Rinto: [0.1, 0.72, -0.66] }) as const satisfies Key
const each = (act: string) => Object.fromEntries(['cigarette', 'rolled', 'cigar', 'smokepipe', 'vape', 'hosepipe'].map((k) => [k, act]))
/** the elbow on the knee */
const KNEE = { R: ['thigh', -0.09, 1.2, 0.05], Rthumb: [0.1, 0.6, 0.7] } as const satisfies Key
const { Rk, Rs, Rx, Ry, Rz, Rdk, Rdx, Rdy, Rdz } = posed(KNEE)
const PINCH = { Rfi: 1.25, Rsw: 0.7 } as const
/** What is in the fist and not between two fingers is brought up from below: the elbow hangs. */
const held = (p: Pose, c: Ctx) => {
  if (!c.pinches) p.Rsw = 0
}
const MOUTH = (u: number) => ({ u, hand: 'R', what: 'mouth' }) as const
const ONE = { from: 18, holds: [{ what: 'cigarette', hand: 'R' as const }], mood: 'lips', play: held }
const BY = { fam: 'ashtray', at: 'stand', place: [0.3, 0.74, 0.3] } as const

export const PACK: Pack = {
  // (whoever has one in the hand on the way smokes it on the way)
  carried: { ...each('smoke'), lighter: 'carry-small', papers: 'carry-two' },
  used: { ...each('smoke'), lighter: 'smoke-light', papers: 'smoke-roll' },
  acts: [
    // a slow draw, a pause, and the breath goes aside
    act('smoke', 'לוקחים שאיפה בנחת', 'rest', 7.5, {
      ...ONE,
      meets: [MOUTH(0.33)],
      tags: ['smoke', 'rest'],
      upper: { arms: 'R', back: 0.6 },
      base: PINCH,
      keys: [
        [0, { ...LOW, nx: 0, ny: 0, bx: 0 }],
        [0.17, { ...DRAW, nx: 0.13, bx: 0.02 }],
        [0.36, { ...DRAW, nx: 0.13, bx: 0.02 }],
        [0.5, { ny: 0.1 }],
        [0.56, { ...LOW, nx: -0.1, ny: 0.32 }],
        [0.74, { nx: -0.08, ny: 0.3, bx: 0 }],
        [0.88, { ...LOW, nx: 0, ny: 0 }],
      ],
    }),
    // it stays in the lips while both hands work: one with the flame, the other round it
    act('smoke-light', 'מדליקים', 'rest', 4.6, {
      tags: ['smoke'],
      from: 18,
      loop: false,
      instead: 'smoke',
      next: 'smoke',
      nextAt: 0.3,
      mood: 'lips',
      lit: [0.5, 1.01],
      meets: [{ u: 0.56, hand: 'R', what: 'thing' }],
      holds: [
        { what: 'lighter', hand: 'R', from: 0.1, to: 0.86 },
        { what: 'cigarette', hand: 'mouth', fam: 'lit' },
      ],
      base: { Rfi: 1.2, Lfi: 0.45 },
      keys: [
        [0, { R: ['body', 0.95, 0.06, 0.02], L: ['chest', 0.05, -0.8, 0.3], Rthumb: [0.1, 0.8, 0.5], nx: 0.05, bx: 0 }],
        [0.14, { R: ['body', 0.95, 0.1, 0.05] }],
        [0.36, { R: ['tray', 0, -0.006, 0], L: ['tray', 0.055, 0.0, 0.03], Rthumb: [0.35, 0.9, -0.1], Lpalm: [-0.85, 0, -0.5], nx: 0.2, bx: 0.07 }],
        [0.62, { R: ['tray', 0, 0, 0], L: ['tray', 0.055, 0.0, 0.03], Rthumb: [0.35, 0.9, -0.1], Lpalm: [-0.85, 0, -0.5], nx: 0.2, bx: 0.07 }],
        [0.8, { R: ['body', 0.95, 0.1, 0.05], L: ['chest', 0.05, -0.8, 0.3], nx: 0 }],
        [0.88, { R: ['body', 0.95, 0.06, 0.02], Rthumb: [0.1, 0.8, 0.5], bx: 0 }],
        [1, { R: ['head', 0.05, 0.0, 0.2], Rthumb: [0, 0.5, -0.8] }],
      ],
    }),
    // two taps with a look at the tray: the ash falls there, not on a shoe
    act('smoke-tap', 'מאפרים', 'rest', 4.4, {
      ...ONE,
      tags: ['smoke', 'clean'],
      mood: 'calm',
      instead: 'smoke',
      holds: [{ what: 'cigarette', hand: 'R', fam: 'ash' }],
      needs: BY,
      meets: [{ u: 0.45, hand: 'R', what: 'piece' }],
      hits: [0.45, 0.55],
      base: PINCH,
      keys: [
        [0, { ...LOW, nx: 0, ny: 0, bx: 0 }],
        [0.34, { ...TRAY(0.05), nx: 0.3, ny: -0.35, bx: 0.02 }],
        [0.41, TRAY(0.055)],
        [0.45, TRAY(0.036)],
        [0.5, TRAY(0.055)],
        [0.55, TRAY(0.036)],
        [0.62, { ...TRAY(0.055), nx: 0.26, ny: -0.3, bx: 0.08 }],
        [0.88, { ...LOW, nx: 0, ny: 0, bx: 0 }],
      ],
    }),
    // pressed down and turned twice, and the hand leaves empty
    act('smoke-out', 'מכבים', 'rest', 4.2, {
      ...ONE,
      tags: ['smoke', 'clean'],
      mood: 'calm',
      loop: false,
      needs: BY,
      meets: [{ u: 0.5, hand: 'R', what: 'piece' }],
      lit: [0, 0.42],
      holds: [{ what: 'cigarette', hand: 'R', to: 0.72, fam: 'ash' }],
      base: PINCH,
      keys: [
        [0, { ...LOW, nx: 0, ny: 0, bx: 0 }],
        [0.3, { ...TRAY(0.05), nx: 0.28, ny: -0.3, bx: 0.1 }],
        [0.38, TRAY(0.006)],
        [0.46, { R: ['tray', 0.012, 0.004, 0.006], Rinto: [0.4, 0.72, -0.5] }],
        [0.54, { R: ['tray', -0.01, 0.004, -0.006], Rinto: [-0.25, 0.72, -0.62] }],
        [0.62, { R: ['tray', 0.01, 0.002, 0.004], Rinto: [0.4, 0.72, -0.5] }],
        [0.7, { ...TRAY(0.004), nx: 0.28, ny: -0.3, bx: 0.1 }],
        [0.78, { ...TRAY(0.06), Rfi: 0.9 }],
        [1, { R: ['chest', 0.1, -0.95, 0.1], Rthumb: [-0.1, 0.3, 0.9], Rfi: 0.4, nx: 0, ny: 0, bx: 0 }],
      ],
    }),
    // the free hand talks, the other stays low and away
    act('smoke-talk', 'מדברים עם סיגריה ביד', 'talk', 5.6, {
      ...ONE,
      tags: ['smoke', 'friends'],
      mood: 'happy',
      talks: true,
      upper: { arms: 'both', back: 0.6 },
      base: { ...PINCH, Rsw: 0.35, R: ['chest', 0.34, -0.78, 0.26], Rthumb: [-0.1, 0.75, 0.55], Lfi: 0.3 },
      keys: [
        [0, { L: ['chest', 0.05, -0.62, 0.5], Lwt: 0.2, nx: 0, ny: 0.05, by: 0 }],
        [0.15, { L: ['chest', 0.42, -0.3, 0.55], Lwt: -1, nx: 0.07, nz: 0.05, by: 0.04 }],
        [0.27, { L: ['chest', 0.32, -0.46, 0.56], Lwt: -0.8, nx: -0.04 }],
        [0.43, { L: ['chest', -0.05, -0.2, 0.55], Lwt: -0.1, nx: 0.05, ny: -0.1 }],
        [0.56, { L: ['chest', 0.5, -0.4, 0.5], Lwt: -1.1, nx: 0.08, nz: -0.05 }],
        [0.78, { L: ['chest', 0.02, -0.66, 0.46], Lwt: 0.1, nx: 0, ny: 0.05, nz: 0 }],
      ],
    }),
    // the back on the wall, one sole flat on it
    act('smoke-lean', 'מעשנים שעונים על הקיר', 'rest', 9, {
      ...ONE,
      tags: ['smoke', 'rest'],
      needs: { fam: 'wall', at: 'stand', place: [0, 0, 0] },
      meets: [MOUTH(0.29)],
      steps: true,
      base: { ...PINCH, L: ['body', 0.95, 0.04, 0.02], Lwt: 0.5, Lsw: 0.3, Lfi: 0.35, FLz: 0.2, FLt: 0.1, hy: -0.03, bx: -0.04 },
      keys: [
        [0, { ...LOW, nx: -0.03, ny: 0 }],
        [0.16, { ...DRAW, nx: 0.16 }],
        [0.32, { ...DRAW, nx: 0.25 }],
        [0.48, { ...LOW, nx: -0.12, ny: 0.35 }],
        [0.7, { nx: -0.1, ny: 0.38 }],
        [0.86, { ...LOW, nx: -0.03, ny: -0.1 }],
      ],
      play: (p, c) => {
        held(p, c)
        const { f } = c
        // (it stands on its toes' edge, there on the wall, the heel straight over them)
        p.FRz = (-backOf(f) - f.toe) / f.k
        p.FRy = 0.27
        p.FRp = Math.PI / 2
        p.FRkn = 0.12
      },
    }),
    // the elbow on the knee between two draws, the ash in the tray by the chair
    act('smoke-sit', 'מעשנים בישיבה', 'rest', 10, {
      ...ONE,
      tags: ['smoke', 'rest'],
      rest: 'chair',
      stays: true,
      needs: { ...BY, place: [0.4, 0.74, 0.06] },
      meets: [MOUTH(0.25), { u: 0.79, hand: 'R', what: 'piece' }],
      hits: [0.79],
      base: { ...PINCH, Rsw: 0.35, px: 0.14, bx: 0.2, nx: -0.2, L: ['thigh', -0.04, 0.72, 0.01], Lwt: 1.1, Lfi: 0.35 },
      keys: [
        [0, { ...KNEE, px: 0.22, bx: 0.36, nx: -0.28, ny: 0 }],
        // (up before the face, then in: never along it)
        [0.11, { R: ['lips', 0, -0.02, 0.1], Rinto: [0.35, 0.1, -0.93], bx: 0.14, nx: 0 }],
        [0.17, { ...DRAW, px: 0.14, bx: 0.12, nx: 0.05 }],
        [0.3, { ...DRAW, bx: 0.1, nx: 0.1 }],
        [0.44, { ...KNEE, px: 0.22, bx: 0.36, nx: -0.34, ny: 0.3 }],
        [0.62, { ...KNEE, px: 0.22, bx: 0.36, nx: -0.3, ny: 0.25 }],
        // (over its rim, and out over it again)
        [0.71, { ...TRAY(0.13, -0.09), px: 0.14, bx: 0.2 }],
        [0.76, { ...TRAY(0.055), nx: 0, ny: -0.3 }],
        [0.79, TRAY(0.036)],
        [0.82, { ...TRAY(0.055), nx: 0, ny: -0.3 }],
        [0.87, { ...TRAY(0.13, -0.09), px: 0.14, bx: 0.2 }],
      ],
      play: (p, c) => {
        held(p, c)
        // (what is not between two fingers leaves no ash: that hand stays where it is)
        if (!c.pinches && c.u > 0.62) Object.assign(p, { Rk, Rs, Rx, Ry, Rz, Rdk, Rdx, Rdy, Rdz })
      },
    }),
    // three short draws to one of the calm one, and a foot that never rests
    act('smoke-nervous', 'סיגריה עצבנית', 'feel', 7.2, {
      ...ONE,
      tags: ['smoke', 'feel'],
      steps: true,
      meets: [MOUTH(0.49)],
      base: { ...PINCH, L: ['body', 0.35, 0.42, 0.05], Lpalm: [0, 0, -1], Lsw: 0.2, Lfi: 0.6, bx: 0.07, nx: 0.05 },
      keys: [0, 1, 2].flatMap((k): [number, Key][] => {
        const [t, side] = [k / 3, k % 2 ? -1 : 1]
        const near = { R: ['chest', -0.12, -0.42, 0.42], Rthumb: [0.1, 0.8, 0.2] } as const
        return [
          [t, { ...near, ny: 0.35 * side }],
          [t + 0.09, { ...DRAW, ny: 0.05 }],
          [t + 0.16, { ...DRAW, ny: 0 }],
          [t + 0.25, { ...near, ny: 0.45 * -side }],
        ]
      }),
      play: (p, c) => {
        held(p, c)
        // (the toes go up and down, the heel stays)
        p.FRp = -0.2 - 0.2 * Math.sin(c.t * TAU * 2.6)
        p.FRz = 0.06
        p.by += 0.05 * Math.sin(c.u * TAU * 2)
      },
    }),
    // both thumbs roll it, and a look at what came out
    act('smoke-roll', 'מגלגלים סיגריה', 'craft', 6.4, {
      tags: ['smoke', 'art'],
      from: 18,
      rest: 'chair',
      stays: true,
      lit: [2, 2],
      holds: [
        { what: 'papers', hand: 'both', to: 0.64 },
        { what: 'rolled', hand: 'L', from: 0.64, fam: 'made' },
      ],
      base: { px: 0.05, bx: 0.14, nx: 0.3, Lfi: 0.75, Rfi: 0.75, Lthumb: [0, 1, 0.1], Rthumb: [0, 1, 0.1], Lsw: 0.25, Rsw: 0.25 },
      keys: [
        [0, { L: ['chest', -0.3, -0.5, 0.5], R: ['chest', -0.3, -0.5, 0.5], nx: 0.34 }],
        [0.64, { L: ['chest', -0.3, -0.5, 0.5], R: ['chest', -0.3, -0.5, 0.5], nx: 0.34 }],
        // (what came out goes up before the eyes between two fingers, and is turned there)
        [0.76, { R: ['chest', -0.1, -0.6, 0.45], L: ['chest', -0.08, -0.12, 0.62], Lthumb: [0.35, 0.9, 0.1], Lfi: 1.25, nx: 0.12, nz: -0.12 }],
        [0.92, { R: ['chest', -0.1, -0.6, 0.45], L: ['chest', -0.08, -0.12, 0.62], Lthumb: [-0.2, 0.9, 0.2], Lfi: 1.25, nx: 0.12, nz: -0.12 }],
      ],
      play: (p, c) => {
        const on = Math.min(1, Math.max(0, Math.min(c.u / 0.06, (0.62 - c.u) / 0.06)))
        const roll = 0.012 * on * Math.sin(c.t * TAU * 1.5)
        p.Lz += roll
        p.Rz -= roll
        p.Lfi += 0.2 * on * Math.sin(c.t * TAU * 1.5)
        p.Rfi -= 0.2 * on * Math.sin(c.t * TAU * 1.5)
      },
    }),
    // into the elbow, the other hand held far out with what is in it
    act('smoke-cough', 'שיעול של מעשנים', 'feel', 4.6, {
      ...ONE,
      tags: ['smoke'],
      mood: 'angry',
      base: PINCH,
      keys: [
        [0, { ...LOW, L: ['chest', 0.05, -0.85, 0.2], nx: 0, ny: 0, bx: 0 }],
        [0.18, { R: ['chest', 0.66, -0.42, 0.36], Rthumb: [0, 0.9, 0.3], L: ['chest', -0.66, 0.16, 0.34], Lsw: 1.25, nx: 0.42, ny: 0.45, bx: 0.14 }],
        [0.72, { R: ['chest', 0.66, -0.42, 0.36], Rthumb: [0, 0.9, 0.3], L: ['chest', -0.66, 0.16, 0.34], Lsw: 1.25, nx: 0.42, ny: 0.45, bx: 0.14 }],
        [0.92, { ...LOW, L: ['chest', 0.05, -0.85, 0.2], Lsw: 0, nx: 0, ny: 0, bx: 0 }],
      ],
      play: (p, c) => {
        held(p, c)
        // three coughs: quick in, slower out
        for (const at of [0.26, 0.4, 0.54]) {
          const t = (c.u - at) / 0.1
          if (t < 0 || t > 1) continue
          const k = Math.sin(Math.PI * Math.sqrt(t))
          p.bx += 0.16 * k
          p.nx += 0.12 * k
          p.hy -= 0.012 * k
        }
      },
    }),
  ],
}
