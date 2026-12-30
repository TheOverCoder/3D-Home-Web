import { act, type Ctx, type Row } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { atBasin, joined, toMouth } from '../../motion/pieces'
import type { Key, Pose } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 'party' of the self wave (update-v1/SELF-PLAN.md, S6): what is done in a room of a party (juice, any age) and at a bar
// (18 and over), alone and together.

/** when in the round (0 to 1) a foot steps, and to where: out, forward */
type Beat = readonly [at: number, x: number, z: number]
/** A foot by its steps: each takes `long` of the round, `up` high. */
function tread(p: Pose, s: 'L' | 'R', u: number, beats: readonly Beat[], long: number, up: number) {
  const i = beats.findLastIndex((b) => b[0] <= u)
  const [to, from] = [beats.at(i)!, beats.at(i - 1)!]
  const q = Math.min(1, (u - to[0] + (i < 0 ? 1 : 0)) / long)
  const e = smooth(0, 1, q)
  p[`F${s}x`] += from[1] + (to[1] - from[1]) * e
  p[`F${s}z`] += from[2] + (to[2] - from[2]) * e
  if (q >= 1) return
  p[`F${s}y`] += 0.0045 + up * Math.sin(Math.PI * q)
  p[`F${s}p`] += 0.35 * Math.sin(Math.PI * q)
}
const within = (u: number, a: number, b: number, soft: number) => smooth(a - soft, a, u) * (1 - smooth(b, b + soft, u))
/** up and down again from `a` to `b` of the round */
const arc = (u: number, a: number, b: number) => (u > a && u < b ? Math.sin((Math.PI * (u - a)) / (b - a)) : 0)

/** One, two, three and a kick to the side: the step of a train. */
const conga = (p: Pose, { u }: Ctx) => {
  for (const [s, a] of [
    ['L', 0],
    ['R', 0.25],
    ['L', 0.5],
  ] as const) {
    const k = arc(u, a, a + 0.24)
    p[`F${s}y`] += 0.09 * k
    p[`F${s}p`] += 0.5 * k
    p[`F${s}z`] += 0.05 * k
    p.hx += (s === 'L' ? -0.05 : 0.05) * k
    p.pz += (s === 'L' ? -0.06 : 0.06) * k
  }
  const kick = Math.max(0, arc(u, 0.74, 0.99)) ** 1.3
  p.FRx += 0.3 * kick
  p.FRy += 0.17 * kick
  p.FRp -= 0.15 * kick
  p.hx += 0.08 * kick
  p.bz -= 0.2 * kick
  p.nz -= 0.14 * kick
  p.hy -= 0.02 + 0.025 * Math.abs(Math.cos(u * TAU * 2))
}

/** A glass before the chest. */
const GLASS: Key = { R: ['chest', 0.0, -0.45, 0.56], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0.05 }
/** The left forearm lies along the counter. */
const ON_IT: Key = { L: ['room', -0.06, 0.045, 0.07], Lpalm: [0, -1, 0.1], Lfi: 0.3, Lsw: 0.75, Ltip: 1 }
/** The glass stands on the counter, a hand round it. */
const PUT: Key = { R: ['room', 0.1, 0.075, 0.15], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0.35 }
/** Leaning on a counter, one foot over the other. */
const LEANS: Key = { px: 0.2, bx: 0.12, hz: -0.1, hy: -0.03, FRx: -0.24, FRz: -0.1, FRp: 0.75, FRkn: 0.1 }
const counter = (row: Row): Row => joined(atBasin(), { needs: { fam: 'barcounter', at: 'stand' } }, row)
const HAND_UP: Key = { R: ['chest', 0.16, 0.82, 0.3], Rpalm: [0, 0.1, 1], Rfi: 0.08, Rsw: 0.2 }
/** Both hands on the edge of the table. */
const EDGE: Key = { L: ['room', 0.02, 0.03, 0.05], R: ['room', 0.02, 0.03, 0.05] }
const HIP: Key = { L: ['body', 1.25, 0.2, 0.012], Lsw: 0.6, Lwt: 1.1, Ldw: 0 }
/** The arms go up over the head, straight. */
const HURRAY: Key = { L: 0, R: 0, Lfw: 2.5, Rfw: 2.5, Lout: 0.45, Rout: 0.45, Lel: 0.5, Rel: 0.5 }
/** A slap on the wood, the other hand on the belly. */
const SLAPS: Key = { L: ['room', -0.03, 0.012, 0.03], Lpalm: [0, -1, 0], Lsw: 0.6, R: ['body', 0.35, 0.34, 0.02], Rwt: 0.5 }

export const PACK: Pack = {
  faces: {
    shy: { smileL: 0.6, smileR: 0.5, press: 0.2, browIn: 0.2, browOut: 0.15, blinkL: 0.4, blinkR: 0.4 },
    toot: { round: 0.8, press: 0.4, browOut: 0.6, squint: 0.3 },
  },
  carried: { juice: 'carry-cup', partyhorn: 'carry-small', confetti: 'carry-small', confettifly: 'carry-two', cakeplate: 'carry-plate', cakefork: 'carry-small', shaker: 'carry-small' },
  used: { juice: 'toast', partyhorn: 'party-horn', confetti: 'confetti', confettifly: 'confetti', cakeplate: 'cake-bite', cakefork: 'cake-bite', shaker: 'shaker' },
  families: {
    'cake-table': { label: 'שולחן של עוגה', of: 'furniture', kinds: ['dining', 'clothed'] },
    barcounter: { label: 'דלפק של בר', of: 'furniture', kinds: ['cafebar'], from: 18 },
  },
  acts: [
    act('candles', 'מכבים נרות', 'home', 7, {
      tags: ['food', 'friends'],
      mood: 'blow',
      ...joined(atBasin(), {
        needs: { fam: 'cake-table', at: 'stand' },
        base: { Lfi: 0.25, Rfi: 0.25, Lwt: 0.3, Rwt: 0.3, Lsw: 0.35, Rsw: 0.35 },
        keys: [
          // a wish, all the air there is, and along the row of them
          [0, { ...EDGE, nx: 0.24, bx: 0.1, px: 0.05, ny: 0, hy: 0 }],
          [0.2, { ...EDGE, nx: 0.28, bx: 0.08, px: 0.05, ny: 0, hy: 0 }],
          [0.32, { ...EDGE, nx: -0.16, bx: -0.12, px: 0, hy: 0, ny: 0 }],
          [0.42, { ...EDGE, nx: -0.2, bx: 0.36, px: 0.3, hy: -0.05, hz: -0.06, ny: 0.32 }],
          [0.62, { ...EDGE, nx: -0.22, bx: 0.42, px: 0.32, hy: -0.06, hz: -0.06, ny: -0.32 }],
          // out, all of them!
          [0.76, { ...HURRAY, nx: -0.18, bx: -0.08, px: 0, hy: 0, hz: 0, ny: 0 }],
          [0.88, { ...HURRAY, nx: -0.18, bx: -0.08, px: 0 }],
        ],
        meets: [{ u: 0.52, hand: 'L', what: 'piece' }],
        play: (p, c) => {
          const up = 0.18 * within(c.u, 0.76, 0.88, 0.03) * Math.sin(c.u * TAU * 18)
          p.Lel += up
          p.Rel += up
        },
      }),
    }),
    act('toast', 'מרימים כוס', 'together', 6, {
      tags: ['friends', 'food'],
      mood: 'happy',
      talks: true,
      upper: { arms: 'both', back: 0.6 },
      holds: [{ what: 'juice', hand: 'R' }],
      // up, higher than anybody, to all of you; and only then a sip
      ...joined(toMouth({ at: [0.68, 0.8], how: 'cup', way: 0.13, waits: GLASS }), {
        base: { Lfi: 0.2 },
        keys: [
          [0, { ...GLASS, L: 0, nx: 0, bx: 0 }],
          [0.16, { ...GLASS, R: ['chest', 0.06, 0.62, 0.6], L: ['chest', 0.5, -0.3, 0.5], Lpalm: [0, 1, 0.2], nx: -0.2, bx: -0.08 }],
          [0.3, { ...GLASS, R: ['chest', 0.06, 0.66, 0.62], L: ['chest', 0.62, -0.18, 0.46], Lpalm: [0, 1, 0.2], nx: -0.22, bx: -0.08, ny: 0.3 }],
          [0.42, { ...GLASS, R: ['chest', 0.06, 0.66, 0.62], L: ['chest', 0.62, -0.18, 0.46], Lpalm: [0, 1, 0.2], nx: -0.2, bx: -0.08, ny: -0.3 }],
          [0.55, { ...GLASS, L: 0, nx: 0, ny: 0 }],
        ],
      }),
    }),
    act('circle-star', 'רוקדים באמצע המעגל', 'dance', 1.3, {
      tags: ['dance', 'wild'],
      mood: 'laugh',
      steps: true,
      vary: 0.03,
      // arms folded high, down on the knees' springs, and out with one leg, out with the other
      base: {
        L: ['chest', -0.42, -0.14, 0.4],
        R: ['chest', -0.42, -0.24, 0.5],
        Ltip: 0.6,
        Rtip: 0.6,
        Lsw: 1.15,
        Rsw: 1.15,
        Lfi: 0.4,
        Rfi: 0.4,
        FLkn: 0.35,
        FRkn: 0.35,
        hy: -0.24,
        hz: -0.05,
        bx: 0.1,
        px: 0.05,
        nx: -0.12,
      },
      play: (p, { u }) => {
        for (const [s, a, k1] of [
          ['L', 0, 1],
          ['R', 0.5, -1],
        ] as const) {
          const k = Math.max(0, arc(u, a, a + 0.5)) ** 0.8
          p[`F${s}z`] += 0.5 * k
          p[`F${s}y`] += 0.11 * k
          p[`F${s}p`] -= 0.35 * k
          p.hx -= 0.05 * k1 * k
          p.by -= 0.12 * k1 * k
          p.nz += 0.07 * k1 * k
        }
        p.hy += 0.07 * Math.abs(Math.cos(u * TAU))
      },
    }),
    act('circle-clap', 'מוחאים כפיים במעגל', 'dance', 1.3, {
      tags: ['dance', 'friends'],
      mood: 'laugh',
      steps: true,
      vary: 0,
      hits: [0.02, 0.52],
      base: { Lfi: 0.05, Rfi: 0.05, Ltip: 1.15, Rtip: 1.15, Lpalm: [-0.9, 0.35, -0.1], Rpalm: [0.9, -0.25, 0.1], Lsw: 0.35, Rsw: 0.35 },
      keys: [
        // high on one side, high on the other, the whole of them after it
        [0, { L: ['body', 0.62, 0.95, 0.24], R: ['body', -0.52, 0.98, 0.24], bz: -0.14, nz: -0.16, ny: 0.1, hy: 0 }],
        [0.24, { L: ['body', 0.75, 0.62, 0.26], R: ['body', 0.75, 0.62, 0.26], bz: 0, nz: 0, ny: 0, hy: -0.06 }],
        [0.5, { L: ['body', -0.52, 0.95, 0.24], R: ['body', 0.62, 0.98, 0.24], bz: 0.14, nz: 0.16, ny: -0.1, hy: 0 }],
        [0.74, { L: ['body', 0.75, 0.62, 0.26], R: ['body', 0.75, 0.62, 0.26], bz: 0, nz: 0, ny: 0, hy: -0.06 }],
      ],
      play: (p, { u }) => {
        p.hx += 0.09 * Math.cos(u * TAU)
        // (the foot that has no weight goes up behind)
        p.FLp += 0.7 * arc(u, 0.3, 0.7)
        p.FRp += 0.7 * arc((u + 0.5) % 1, 0.3, 0.7)
        p.FLx += 0.05
        p.FRx += 0.05
      },
    }),
    act('train', 'רכבת של רוקדים', 'dance', 2, {
      tags: ['dance', 'friends'],
      mood: 'laugh',
      steps: true,
      vary: 0,
      base: { L: ['chest', -0.02, 0.08, 0.86], R: ['chest', -0.02, 0.08, 0.86], Lpalm: [0, -1, 0.15], Rpalm: [0, -1, 0.15], Lfi: 0.3, Rfi: 0.3, bx: 0.05, nx: -0.05 },
      play: conga,
    }),
    act('train-lead', 'קטר של רכבת', 'dance', 2, {
      tags: ['dance', 'wild'],
      mood: 'laugh',
      talks: true,
      steps: true,
      vary: 0,
      // one arm is the wheels' rod, the other pulls the whistle: toot, toot
      base: { Lfi: 1.2, Rfi: 1.2, nx: -0.1 },
      play: (p, c) => {
        conga(p, c)
        const w = c.u * TAU * 2
        p.Lfw = 0.1 + 0.55 * Math.sin(w)
        p.Lel = 1.5 + 0.12 * Math.cos(w)
        p.Lout = 0.2
        const pull = arc(c.u, 0.04, 0.24) + arc(c.u, 0.29, 0.49)
        p.Rfw = 2.75 - 0.35 * pull
        p.Rout = 0.3 + 0.3 * pull
        p.Rel = 0.3 + 1.25 * pull
        p.nx -= 0.12 * pull
      },
    }),
    act('party-jump', 'קופצים עם המוזיקה', 'dance', 1.16, {
      tags: ['dance', 'wild'],
      mood: 'laugh',
      steps: true,
      vary: 0.02,
      base: { Lfi: 1.2, Rfi: 1.2 },
      // both feet, both fists over the head one after the other, and the head goes where it likes
      play: (p, { u }) => {
        const side = Math.cos(u * TAU)
        const half = (u * 2) % 1
        const air = Math.max(0, Math.sin(Math.PI * smooth(0.22, 0.86, half)))
        const dip = 1 - smooth(0, 0.2, half) + smooth(0.86, 1, half)
        p.hy += 0.17 * air - 0.13 * dip
        for (const s of ['L', 'R'] as const) {
          p[`F${s}y`] += 0.21 * air
          p[`F${s}p`] += 0.75 * air
          p[`F${s}z`] -= 0.1 * air
          p[`F${s}x`] += 0.05
          const up = 0.5 + 0.5 * (s === 'L' ? side : -side)
          p[`${s}fw`] = 2.05 + 0.85 * up
          p[`${s}out`] = 0.35
          p[`${s}el`] = 1.65 - 1.35 * up
        }
        p.bx += 0.2 * dip - 0.05
        p.nx += 0.32 * dip - 0.2 * air
        p.nz += 0.22 * side
        p.by += 0.22 * side
        p.bz += 0.07 * side
      },
    }),
    act('step-glass', 'רוקדים לאט עם כוס', 'dance', 4, {
      tags: ['dance', 'food'],
      mood: 'bliss',
      steps: true,
      holds: [{ what: 'juice', hand: 'R' }],
      base: { ...GLASS, L: ['chest', 0.35, -0.5, 0.42], Lpalm: [0, -1, 0.2], Lfi: 0.25, nx: 0.02 },
      // a step aside and the other foot comes after; not a drop goes over
      play: (p, { u }) => {
        tread(p, 'L', u, [[0, 0.17, 0], [0.75, -0.17, 0]], 0.17, 0.035) // prettier-ignore
        tread(p, 'R', u, [[0.25, -0.17, 0], [0.5, 0.17, 0]], 0.17, 0.035) // prettier-ignore
        const way = Math.sin((u - 0.09) * TAU)
        p.hx += 0.15 * way
        p.hy -= 0.03 - 0.03 * Math.abs(Math.sin(u * TAU * 2))
        const roll = Math.sin(u * TAU - 1.1)
        p.pz += 0.1 * roll
        p.bz -= 0.17 * roll
        p.by += 0.2 * way
        p.nz += 0.16 * Math.sin(u * TAU + 0.5)
        p.Lx += 0.16 * way
        p.Ly += 0.09 * Math.sin(u * TAU * 2)
      },
    }),
    act('confetti', 'זורקים קונפטי', 'feel', 5, {
      tags: ['play', 'wild'],
      mood: 'laugh',
      // a heap in two hands, down for it, up with it, and arms wide under all that comes down
      holds: [
        { what: 'confetti', hand: 'R', to: 0.32 },
        { what: 'confettifly', hand: 'both', from: 0.32, to: 0.62 },
      ],
      // (it comes down before them, and the hands come down under it)
      lifts: (u) => (u > 0.32 && u < 0.8 ? 0.09 + 0.7 * Math.sin(Math.PI * ((u - 0.28) / 0.53)) ** 0.8 : 0),
      base: { Lfi: 0.35, Rfi: 0.35, Lpalm: [0, 1, 0], Rpalm: [0, 1, 0] },
      keys: [
        [0, { L: ['chest', -0.14, -0.5, 0.62], R: ['chest', -0.2, -0.5, 0.62], nx: 0.2, bx: 0.06, hy: 0 }],
        [0.2, { L: ['chest', -0.14, -0.6, 0.62], R: ['chest', -0.2, -0.6, 0.62], nx: 0.1, bx: 0.18, px: 0.08, hy: -0.12 }],
        [0.3, { L: ['chest', -0.14, 0.3, 0.75], R: ['chest', -0.2, 0.3, 0.75], nx: -0.32, bx: -0.1, px: 0, hy: 0 }],
        [0.42, { L: ['chest', 0.36, 0.6, 0.6], R: ['chest', 0.36, 0.6, 0.6], Lpalm: [0, 1, 0.1], Rpalm: [0, 1, 0.1], Lfi: 0.05, Rfi: 0.05, nx: -0.4, bx: -0.14 }],
        [0.6, { L: ['chest', 0.36, 0.3, 0.84], R: ['chest', 0.36, 0.3, 0.84], Lpalm: [0, 1, 0.1], Rpalm: [0, 1, 0.1], Lfi: 0.05, Rfi: 0.05, nx: -0.24, bx: -0.12 }],
        [0.78, { L: ['chest', 0.2, -0.45, 0.72], R: ['chest', 0.2, -0.45, 0.72], Lpalm: [0, 1, 0.1], Rpalm: [0, 1, 0.1], nx: 0.16, bx: 0.02 }],
        [0.9, { L: ['chest', -0.14, -0.5, 0.62], R: ['chest', -0.2, -0.5, 0.62], nx: 0.22, bx: 0.06 }],
      ],
      play: (p, { u }) => {
        const k = within(u, 0.42, 0.6, 0.05)
        p.bz += 0.1 * k * Math.sin(u * TAU * 5)
        p.hx += 0.03 * k * Math.sin(u * TAU * 5)
      },
    }),
    act('party-horn', 'צופרים בצפצפה', 'home', 5, {
      tags: ['play', 'music'],
      mood: 'toot',
      upper: { arms: 'both', back: 0.6 },
      holds: [{ what: 'partyhorn', hand: 'R' }],
      ...joined(toMouth({ at: [0.2, 0.74], how: 'thin', way: 0.16 }), {
        base: { Rfi: 0.9, Lfi: 0.25 },
        keys: [
          [0, { L: 0, nx: 0.05, bx: 0 }],
          // a long one up to the ceiling, the other arm out: here I am! And one more, down among the people
          [0.2, { R: ['lips', 0, 0, 0.003], Rinto: [0.1, 0.05, -1], Rsw: 0.8, nx: 0.05, bx: 0.06, L: ['chest', 0.3, -0.5, 0.4], Lpalm: [0, -1, 0] }],
          [0.32, { R: ['lips', 0, 0, 0.003], Rinto: [0.1, -0.42, -0.9], Rsw: 0.9, nx: -0.4, bx: -0.16, L: ['chest', 0.72, 0.42, 0.3], Lpalm: [0, 0.4, 1] }],
          [0.46, { R: ['lips', 0, 0, 0.003], Rinto: [0.1, -0.42, -0.9], Rsw: 0.9, nx: -0.42, bx: -0.18, L: ['chest', 0.74, 0.5, 0.3], Lpalm: [0, 0.4, 1] }],
          [0.6, { R: ['lips', 0, 0, 0.003], Rinto: [0.1, 0.1, -1], Rsw: 0.8, nx: 0.08, bx: 0.2, by: 0.3, L: ['chest', 0.5, -0.3, 0.4], Lpalm: [0, -1, 0.2] }],
          [0.74, { R: ['lips', 0, 0, 0.003], Rinto: [0.1, 0.1, -1], Rsw: 0.8, nx: 0.08, bx: 0.2, by: -0.3, L: ['chest', 0.5, -0.3, 0.4], Lpalm: [0, -1, 0.2] }],
          [0.9, { by: 0, L: 0, nx: 0, bx: 0 }],
        ],
      }),
    }),
    act('selfie-in', 'נדחסים לתמונה', 'together', 9, {
      tags: ['friends', 'phone'],
      mood: 'laugh',
      // an arm round whoever has the phone, a head against theirs, two fingers up; and another face for the next one
      base: { R: ['chest', 0.62, 0.02, 0.1], Rpalm: [0, -0.2, 1], Rfi: 0.3, Rsw: 0.2, Lfi: 0.08, FLx: 0.05, pz: -0.06, hx: -0.05 },
      keys: [
        [0, { ...HIP, bz: 0.12, nz: 0.2, ny: -0.24, nx: -0.05 }],
        [0.14, { L: ['chest', 0.32, 0.18, 0.5], Lpalm: [0, 0.1, 1], Lsw: 0.3, bz: 0.2, nz: 0.26, ny: -0.24, nx: -0.12 }],
        [0.38, { L: ['chest', 0.32, 0.18, 0.5], Lpalm: [0, 0.1, 1], Lsw: 0.3, bz: 0.2, nz: 0.26, ny: -0.24, nx: -0.12 }],
        [0.5, { L: ['chest', 0.36, 0.86, 0.2], Lpalm: [0, 0.1, 1], Lsw: 0.2, bz: 0.14, nz: 0.1, ny: -0.24, nx: -0.24, bx: -0.12 }],
        [0.68, { L: ['chest', 0.36, 0.86, 0.2], Lpalm: [0, 0.1, 1], Lsw: 0.2, bz: 0.14, nz: 0.1, ny: -0.24, nx: -0.24, bx: -0.12 }],
        // (and how did it come out? both heads over it)
        [0.84, { ...HIP, bz: 0.14, nz: 0.12, ny: -0.42, nx: 0.24, bx: 0.1 }],
      ],
    }),
    act('cake-bite', 'עוגה בעמידה', 'home', 6.5, {
      tags: ['food'],
      mood: 'savour',
      upper: { arms: 'both', back: 0.6 },
      holds: [
        { what: 'cakefork', hand: 'R' },
        { what: 'cakeplate', hand: 'L' },
      ],
      ...joined(toMouth({ at: [0.32, 0.44], how: 'thin', way: 0.15, waits: { R: ['other', 0.03, 0.09, 0.02], Rinto: [0.2, 0.85, -0.45], Rsw: 0.4 } }), {
        base: { L: ['chest', 0.0, -0.42, 0.52], Lpalm: [0, 1, 0], Lwt: 0.25, Lfi: 0.45, Rfi: 0.95 },
        keys: [
          [0, { nx: 0.24, bx: 0.05, nz: 0 }],
          [0.15, { nx: 0.28, bx: 0.06 }],
          [0.32, { nx: 0.04, bx: 0.04 }],
          // the eyes shut, and all of them says so
          [0.6, { nx: -0.16, bx: -0.05, nz: 0.12 }],
          [0.78, { nx: -0.12, bx: -0.05, nz: -0.12 }],
          [0.9, { nx: 0.22, bx: 0.04, nz: 0 }],
        ],
        play: (p, { u }) => {
          const k = within(u, 0.58, 0.8, 0.05)
          p.hy -= 0.02 * k * (0.5 - 0.5 * Math.cos(u * TAU * 9))
          p.by += 0.1 * k * Math.sin(u * TAU * 5)
        },
      }),
    }),
    act('shy-wall', 'ביישנים ליד הקיר', 'stand', 7, {
      tags: ['feel', 'dance'],
      mood: 'shy',
      vary: 0.03,
      // (it is behind their back)
      needs: { fam: 'wall', at: 'stand', place: [0, 0, 0] },
      // one hand holds the other low before them, the toes in, the eyes on the floor; but the foot has heard the music
      base: { L: ['body', 0.06, 0.1, 0.06], R: ['body', 0.06, 0.04, 0.03], Lfi: 0.8, Rfi: 0.6, Lsw: 0, Rsw: 0, FLt: -0.12, FRt: -0.2, FRz: 0.1, bx: 0.02, pz: 0.03, bz: -0.03 },
      keys: [
        [0, { nx: 0.38, ny: 0.1, nz: 0.08 }],
        [0.34, { nx: 0.4, ny: 0.05, nz: 0.08 }],
        [0.44, { nx: 0.08, ny: -0.42, nz: 0.12 }],
        [0.66, { nx: 0.06, ny: -0.46, nz: 0.12 }],
        // (somebody looked back)
        [0.72, { nx: 0.44, ny: 0.24, nz: 0.1 }],
        [0.9, { nx: 0.4, ny: 0.2, nz: 0.08 }],
      ],
      play: (p, { u }) => {
        p.FRp -= 0.4 * Math.max(0, Math.sin(u * TAU * 11)) ** 1.5
        p.hx += 0.012 * Math.sin(u * TAU * 2)
        p.by += 0.07 * Math.sin(u * TAU * 2)
      },
    }),

    act('bar-lean', 'נשענים על הבר', 'rest', 9, {
      tags: ['drink', 'tipsy', 'rest'],
      from: 18,
      mood: 'happy',
      holds: [{ what: 'beer', hand: 'R' }],
      steps: true,
      ...counter(
        joined(toMouth({ at: [0.24, 0.38], how: 'cup', way: 0.14, waits: PUT, tips: 0.8 }), {
          base: { ...ON_IT, ...LEANS },
          keys: [
            [0, { ...PUT, nx: 0.05, ny: 0, by: 0 }],
            // and a long look round: who is here tonight?
            [0.6, { ...PUT, nx: -0.05, ny: 0.85, by: 0 }],
            [0.76, { ...PUT, nx: -0.08, ny: 0.9, by: 0 }],
            [0.9, { ...PUT, nx: 0.03, ny: 0, by: 0 }],
          ],
        }),
      ),
    }),
    act('stool-spin', 'מסתובבים על כיסא בר', 'sit', 5, {
      tags: ['play', 'wild'],
      mood: 'laugh',
      rest: 'chair',
      stays: true,
      seat: 0.72,
      steps: true,
      base: { L: ['thigh', 0.13, 0.12, 0.03], R: ['thigh', 0.13, 0.12, 0.03], Lpalm: [0, -1, 0], Rpalm: [0, -1, 0], Lfi: 0.9, Rfi: 0.9, bx: -0.04 },
      // round to one side as far as it goes, and round to the other, the legs a little after it all
      play: (p, { u, f }) => {
        const a = 1.25 * Math.sin(u * TAU)
        const late = 1.25 * Math.sin(u * TAU - 0.45)
        p.py += a
        p.by += 0.4 * (late - a)
        p.ny += 0.5 * (a - late)
        p.nx -= 0.1 * Math.abs(Math.cos(u * TAU))
        // (the feet go round the seat's middle, which is so far behind them)
        const [x0, z0] = [f.hipX, (f.legs[0][0] * 0.95) / f.k]
        const reach = z0 + 0.12
        for (const [s, k] of [
          ['L', 1],
          ['R', -1],
        ] as const) {
          p[`F${s}x`] += x0 * Math.cos(late) + k * reach * Math.sin(late) - x0
          p[`F${s}z`] += reach * Math.cos(late) - k * x0 * Math.sin(late) - z0
          p[`F${s}y`] += 0.3
          p[`F${s}t`] += k * late
          p[`F${s}p`] += 0.2
        }
      },
    }),
    act('order', 'מזמינים בבר', 'talk', 6, {
      tags: ['drink', 'friends'],
      from: 18,
      mood: 'happy',
      talks: true,
      ...counter({
        base: { ...ON_IT, px: 0.2, bx: 0.1, hz: -0.06, FLp: 0.35, FRp: 0.35, hy: 0.02 },
        keys: [
          // hello, here! And one of those, please
          [0, { R: ['room', 0.12, 0.05, 0.12], Rpalm: [0, -1, 0], Rsw: 0.5, nx: -0.05, ny: 0 }],
          [0.12, { ...HAND_UP, nx: -0.14, ny: -0.15, by: -0.1 }],
          [0.44, { ...HAND_UP, nx: -0.14, ny: -0.15, by: -0.1 }],
          [0.56, { R: ['chest', 0.05, 0.02, 0.78], Rpalm: [-0.2, -1, 0.1], Rfi: 0.5, Rsw: 0.5, nx: 0, ny: 0, by: 0 }],
          [0.7, { R: ['chest', 0.05, 0.02, 0.78], Rpalm: [-0.2, -1, 0.1], Rfi: 0.5, Rsw: 0.5, nx: 0.05, ny: 0 }],
          [0.86, { R: ['room', 0.12, 0.05, 0.12], Rpalm: [0, -1, 0], Rsw: 0.5, nx: 0.08, ny: 0 }],
        ],
        play: (p, { u }) => {
          const k = within(u, 0.12, 0.44, 0.04)
          p.Rx += 0.12 * k * Math.sin(u * TAU * 11)
          p.hy += 0.012 * k * Math.sin(u * TAU * 11)
          p.Ry += 0.06 * within(u, 0.56, 0.7, 0.03) * Math.sin(u * TAU * 14)
        },
      }),
    }),
    act('tap-pour', 'מוזגים מהברז', 'home', 8, {
      tags: ['drink', 'tipsy', 'work'],
      from: 18,
      mood: 'happy',
      holds: [{ what: 'beer', hand: 'R' }],
      ...counter({
        base: { Lfi: 1.1, bx: 0.05, px: 0.03, Rthumb: [0, 1, 0], Rsw: 0.35 },
        keys: [
          // the tap to them, the glass aslant under it, the eyes on the foam; up to the light, and over the counter with it
          [0, { L: ['room', 0.05, 0.41, 0.35], Lsw: 0.6, R: ['room', -0.05, 0.1, 0.24], Ttl: 0, nx: 0.12, nz: 0, bx: 0.2, px: 0.12 }],
          [0.12, { L: ['room', 0.05, 0.38, 0.25], Lsw: 0.6, R: ['room', -0.05, 0.1, 0.24], Ttl: 0.5, nx: 0.24, bx: 0.2, px: 0.12 }],
          [0.4, { L: ['room', 0.05, 0.38, 0.25], Lsw: 0.6, R: ['room', -0.05, 0.08, 0.24], Ttl: 0.1, nx: 0.26, bx: 0.2, px: 0.12 }],
          [0.48, { L: ['room', 0.05, 0.41, 0.35], Lsw: 0.6, R: ['room', -0.03, 0.1, 0.22], Ttl: 0, nx: 0.2, bx: 0.2, px: 0.12 }],
          [0.6, { ...HIP, R: ['chest', 0, 0.22, 0.6], Ttl: 0, nx: -0.1, nz: 0.1, bx: 0.03, px: 0.03 }],
          [0.74, { ...HIP, R: ['chest', 0, 0.22, 0.6], Ttl: 0, nx: -0.1, nz: 0.1, bx: 0.03, px: 0.03 }],
          [0.86, { ...HIP, R: ['room', 0.05, 0.075, 0.24], Ttl: 0, nx: 0.05, nz: 0, bx: 0.12 }],
        ],
      }),
    }),
    act('shaker', 'מנערים שייקר', 'home', 5, {
      tags: ['drink', 'tipsy', 'work'],
      from: 18,
      mood: 'laugh',
      holds: [{ what: 'shaker', hand: 'R' }],
      base: { Rfi: 0.95, Lfi: 0.9, L: ['other', 0.02, 0.13, 0], Lpalm: [-0.2, -0.95, -0.1], Lsw: 0.7, Rthumb: [0.25, 0.95, 0.1] },
      // by one ear, by the other hip, and by the ear again: ice makes music too
      keys: [
        [0, { R: ['chest', 0.1, 0.24, 0.42], Rsw: 0.5, by: -0.2, bz: 0.06, nz: 0.1, nx: 0 }],
        [0.4, { R: ['chest', 0.1, 0.24, 0.42], Rsw: 0.5, by: -0.2, bz: 0.06, nz: 0.1, nx: 0 }],
        [0.54, { R: ['chest', -0.5, -0.4, 0.5], Rsw: 0.4, by: 0.3, bz: -0.08, nz: -0.1, nx: 0.08 }],
        [0.88, { R: ['chest', -0.5, -0.4, 0.5], Rsw: 0.4, by: 0.3, bz: -0.08, nz: -0.1, nx: 0.08 }],
      ],
      play: (p, { u }) => {
        const k = 1 - within(u, 0.44, 0.5, 0.04) - within(u, 0.93, 0.96, 0.04)
        const s = Math.sin(u * TAU * 18)
        p.Ry += 0.1 * k * s
        p.Rz += 0.05 * k * s
        p.hy -= 0.02 + 0.012 * k * s
        p.pz += 0.04 * Math.sin(u * TAU * 4)
        p.nx += 0.03 * k * s
      },
    }),
    act('joke-tell', 'מספרים בדיחה בבר', 'talk', 7, {
      tags: ['drink', 'tipsy', 'friends'],
      from: 18,
      mood: 'happy',
      talks: true,
      steps: true,
      holds: [{ what: 'beer', hand: 'R' }],
      ...counter({
        base: { ...PUT, Lfi: 0.2, by: 0.5, ny: 0.5, FLt: 0.5, FLx: 0.04 },
        keys: [
          // the hand draws it, comes near with the secret of it, and there: the end!
          [0, { ...PUT, L: ['chest', 0.1, -0.3, 0.6], Lpalm: [0, 1, 0.1], nx: 0, bx: 0.05, nz: 0 }],
          [0.12, { ...PUT, L: ['chest', 0.4, 0, 0.6], Lpalm: [0, 1, 0.1], nx: -0.08, bx: 0, nz: 0.08 }],
          [0.24, { ...PUT, L: ['chest', 0.05, -0.3, 0.62], Lpalm: [0, 1, 0.1], nx: 0.05, bx: 0.08, nz: -0.08 }],
          [0.4, { ...PUT, L: ['head', 0.17, -0.05, 0.16], Lpalm: [-1, 0, 0.1], Lsw: 0.3, nx: 0.12, bx: 0.3, px: 0.08, nz: -0.05 }],
          [0.52, { ...PUT, L: ['head', 0.17, -0.05, 0.16], Lpalm: [-1, 0, 0.1], Lsw: 0.3, nx: 0.12, bx: 0.3, px: 0.08, nz: -0.05 }],
          [0.62, { ...PUT, L: ['chest', 0.7, 0.5, 0.4], Lpalm: [0, 0.8, 0.6], Lsw: 0, nx: -0.24, bx: -0.16, px: 0 }],
          [0.84, { ...PUT, L: ['chest', 0.74, 0.42, 0.4], Lpalm: [0, 0.8, 0.6], Lsw: 0, nx: -0.2, bx: -0.14, px: 0 }],
        ],
        play: (p, { u }) => {
          const ha = within(u, 0.64, 0.86, 0.04) * Math.abs(Math.sin(u * TAU * 14))
          p.bx += 0.05 * ha
          p.nx += 0.05 * ha
          p.Ly += 0.05 * ha
        },
      }),
    }),
    act('joke-laugh', 'צוחקים על הבר', 'feel', 7, {
      tags: ['drink', 'feel'],
      from: 18,
      mood: 'laugh',
      talks: true,
      ...counter({
        base: { Lfi: 0.1, Rfi: 0.25, FRt: 0.4 },
        keys: [
          // it comes slowly; back with the head, down over the counter, and the hand has to say it to the wood
          [0, { ...SLAPS, by: -0.4, ny: -0.45, bx: 0.02, px: 0.02, nx: 0.05 }],
          [0.2, { ...SLAPS, by: -0.3, ny: -0.3, bx: -0.3, px: -0.06, nx: -0.4, hy: -0.01 }],
          [0.42, { ...SLAPS, by: -0.1, ny: 0, bx: 0.36, px: 0.34, nx: 0.2, hy: -0.05, hz: -0.1 }],
          [0.76, { ...SLAPS, by: -0.1, ny: 0, bx: 0.38, px: 0.36, nx: 0.16, hy: -0.05, hz: -0.1 }],
          [0.9, { ...SLAPS, by: -0.35, ny: -0.4, bx: 0, px: 0.02, nx: -0.12, hy: 0, hz: 0 }],
        ],
        meets: [{ u: 0.44, hand: 'L', what: 'piece' }],
        play: (p, { u }) => {
          const ha = within(u, 0.16, 0.84, 0.05) * Math.abs(Math.sin(u * TAU * 11))
          p.bx += 0.05 * ha
          p.nx += 0.05 * ha
          p.hy -= 0.01 * ha
          p.Ly += 0.16 * within(u, 0.46, 0.72, 0.03) * Math.max(0, Math.sin((u - 0.44) * TAU * 14))
        },
      }),
    }),
    act('bar-sleep', 'נרדמים על הבר', 'rest', 9, {
      tags: ['tipsy', 'rest'],
      from: 18,
      mood: 'sleep',
      rest: 'chair',
      stays: true,
      seat: 0.72,
      ...counter({
        needs: { fam: 'barcounter', at: 'stand', far: 0.1 },
        base: {
          L: ['room', -0.12, 0.05, 0.05],
          R: ['room', -0.1, 0.05, 0.02],
          Lpalm: [0, -1, 0],
          Rpalm: [0, -1, 0],
          Lsw: 0.9,
          Rsw: 0.9,
          Lfi: 0.4,
          Rfi: 0.4,
          px: 0.42,
          nz: 0.2,
        },
        keys: [
          // breath after breath; once the head comes up, sees that all is well, and goes down again
          [0, { bx: 0.75, nx: 0.1, ny: 0.75 }],
          [0.56, { bx: 0.76, nx: 0.1, ny: 0.75 }],
          [0.62, { bx: 0.68, nx: -0.28, ny: 0.35 }],
          [0.7, { bx: 0.68, nx: -0.26, ny: 0.1 }],
          [0.8, { bx: 0.75, nx: 0.1, ny: 0.75 }],
        ],
        play: (p, { u }) => {
          p.bx += 0.025 * Math.sin(u * TAU * 3)
        },
      }),
    }),
  ],
}
