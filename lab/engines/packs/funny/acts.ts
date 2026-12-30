import { act, type Ctx } from '../../motion/act'
import { mix, smooth, TAU } from '../../motion/math'
import { joined, toMouth, unsteady } from '../../motion/pieces'
import type { Key, Pose } from '../../motion/pose'
import type { Pack } from '../pack'

// Pack 7: a glass too many (18 and over), and plain silliness (update-v1/behaviour/B-acts.md, section 4). A glass too many is
// comic and gentle: nobody falls, nobody is hurt or cross, and the legs find their way.

/** The mug before the chest, the other arm by the side. */
const MUG: Key = { R: ['chest', 0.02, -0.52, 0.56], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0, L: 0, nx: 0.02, bx: 0 }
/** One leg over the other, as in `sit-crossed`. */
const LEGS: Key = { px: -0.08, FLx: -0.05, FRx: -0.32, FRz: 0.24, FRy: 0.27, FRp: 0.45, FRt: 0.05, FRkn: -0.12, hx: 0.01, pz: 0.03, bz: -0.03 }
const GLASS: Key = { R: ['chest', 0.04, -0.4, 0.58], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0.1, bx: 0 }
/** Fists on the hips, elbows out: look at that. */
const HIPS: Key = { L: ['body', 1.25, 0.2, 0.012], R: ['body', 1.25, 0.2, 0.012], Lsw: 0.6, Rsw: 0.6, Lwt: 1.1, Rwt: 1.1, Lwf: 0.75, Rwf: 0.75, Lfi: 1.4, Rfi: 1.4 }
const MIC: Key = { R: ['lips', 0, -0.045, 0.05], Rinto: [0.15, 0.7, -0.7], Rsw: 0.6 }
const SAYS: Key = { R: ['chest', 0.2, -0.36, 0.62], Rpalm: [0, 1, 0.1], L: HIPS.L, Lsw: 0.6, Lwt: 1.1, Lwf: 0.75, Lfi: 1.4, bx: 0.08, nx: 0, ny: 0 }
const HEARS: Key = { R: ['head', 0.11, 0.08, 0.02], Rtip: 1.4, Rpalm: [-0.4, 0, 1], Rsw: 0.5, L: HIPS.L, Lsw: 0.6, Lwt: 1.1, Lwf: 0.75, Lfi: 1.4, bx: 0.26, by: 0.3, nx: -0.05, ny: 0.1, nz: 0.12 }
const HUFFS: Key = {
  L: ['body', -0.55, 0.66, 0.05],
  R: ['body', -0.75, 0.56, 0.03],
  Ltip: 1.2,
  Lwt: 0.7,
  Rwt: 0.5,
  Lsw: -0.05,
  Rsw: -0.05,
  Lfi: 0.35,
  Rfi: 0.5,
  bx: -0.1,
  by: -0.35,
  nx: -0.2,
  ny: -0.6,
}
/** Unsure on the legs, but only so much of it (0 to 1). */
const sways = (much: number) => {
  const all = unsteady(much).play!
  const was = {} as Pose
  return (p: Pose, c: Ctx, k: number) => {
    Object.assign(was, p)
    all(p, c)
    for (const n of Object.keys(was) as (keyof Pose)[]) p[n] = mix(was[n], p[n], k)
  }
}
const [STANDS, SINGS] = [sways(2.4), sways(0.8)]
/** 1 from `a` to `b` of a round, coming and going over `soft`. */
const within = (u: number, a: number, b: number, soft: number) => smooth(a - soft, a, u) * (1 - smooth(b, b + soft, u))
/** The post is right before them: both arms go round it. */
const POST = 0.34

export const PACK: Pack = {
  carried: { beer: 'carry-cup', beerbottle: 'tipsy-walk', wineglass: 'carry-cup', pailhat: 'bucket-hat' },
  used: { beer: 'beer-sip', beerbottle: 'tipsy-sing', wineglass: 'wine-swirl', pailhat: 'bucket-hat' },
  families: {
    beer: { label: 'בירה בכוס', of: 'tools', kinds: ['beer'], from: 18 },
    beerbottle: { label: 'בקבוק בירה', of: 'tools', kinds: ['beerbottle'], from: 18 },
    wine: { label: 'כוס יין', of: 'tools', kinds: ['wineglass'], from: 18 },
    post: { label: 'עמוד לחבק', of: 'furniture', kinds: ['floorlamp', 'coats'] },
  },
  acts: [
    act('beer-sip', 'לגימת בירה', 'home', 6.5, {
      tags: ['tipsy', 'drink'],
      from: 18,
      mood: 'happy',
      upper: { arms: 'both', back: 0.6 },
      holds: [{ what: 'beer', hand: 'R' }],
      // a long pull, and the back of the other hand goes over the lip from side to side: there was foam on it
      ...joined(toMouth({ at: [0.18, 0.4], how: 'cup', way: 0.13, waits: MUG, tips: 0.8 }), {
        base: { Lfi: 0.5 },
        keys: [
          [0, MUG],
          [0.4, { L: 0 }],
          [0.56, { L: ['head', 0.09, 0.03, 0.15], Ltip: 0, Lsw: 1.2, ny: 0.12, nx: -0.05 }],
          [0.7, { L: ['head', -0.06, 0.03, 0.155], Ltip: 0, Lsw: 1.2, ny: -0.22, nx: -0.03 }],
          [0.76, { L: ['head', -0.04, -0.06, 0.2], Ltip: 0, Lsw: 0.8, ny: -0.1 }],
          [0.9, { L: 0, Lsw: 0, ny: 0, nx: -0.06, bx: -0.05 }],
        ],
      }),
    }),
    act('bucket-hat', 'דלי על הראש', 'feel', 7, {
      tags: ['wild', 'play'],
      mood: 'happy',
      upper: { arms: 'both', back: 0.4 },
      holds: [{ what: 'pailhat', hand: 'mouth' }],
      // stiff as a guard: two knocks on the pail to hear that it sits, and a salute
      base: { Lfi: 0.15, Lwt: 0.2 },
      keys: [
        [0, { R: 0, Rfi: 0.3, bx: 0, nx: 0, nz: 0 }],
        [0.14, { R: ['head', 0.21, 0.24, 0.05], Rfi: 1.3, Rtip: 0.6, Rsw: 0.5, nz: 0.06, nx: 0.05 }],
        [0.19, { R: ['head', 0.165, 0.24, 0.05], Rfi: 1.3, Rtip: 0.6, Rsw: 0.5 }],
        [0.24, { R: ['head', 0.21, 0.24, 0.05], Rfi: 1.3, Rtip: 0.6, Rsw: 0.5 }],
        [0.29, { R: ['head', 0.165, 0.24, 0.05], Rfi: 1.3, Rtip: 0.6, Rsw: 0.5, nz: 0.06 }],
        [0.42, { R: 0, Rfi: 0.1, nz: 0, bx: -0.03, nx: -0.04 }],
        [0.52, { R: ['head', 0.115, 0.14, 0.125], Rtip: 1.9, Rfi: 0.06, Rpalm: [0.2, -0.7, 0.5], Rsw: 0.7, bx: -0.09, nx: -0.08 }],
        [0.8, { R: ['head', 0.115, 0.14, 0.125], Rtip: 1.9, Rfi: 0.06, Rpalm: [0.2, -0.7, 0.5], Rsw: 0.7, bx: -0.09, nx: -0.08 }],
        [0.9, { R: 0, Rfi: 0.2, bx: 0, nx: 0 }],
      ],
    }),
    act('wine-swirl', 'יין בכוס', 'sit', 10, {
      tags: ['tipsy', 'drink', 'looks'],
      from: 18,
      rest: 'chair',
      stays: true,
      steps: true,
      mood: 'savour',
      holds: [{ what: 'wineglass', hand: 'R' }],
      // one leg over the other: the wine goes round the glass, the nose over it, a drop on the tongue, and a nod: yes, quite so
      base: { ...LEGS, L: ['thigh', -0.02, 0.6, 0.05], Lwt: 1.2, Lfi: 0.25, Rfi: 1.2, Rthumb: [0, 1, 0] },
      keys: [
        [0, { ...GLASS, nx: 0.12, ny: -0.1 }],
        [0.3, { ...GLASS, nx: 0.16, ny: -0.12 }],
        [0.4, { R: ['lips', 0, 0.006, 0.035], Rthumb: [0, 0.95, -0.3], Ttl: 0.3, Rsw: 0.3, nx: 0.16, ny: 0, bx: 0.05 }],
        [0.5, { R: ['lips', 0, 0.006, 0.035], Rthumb: [0, 0.95, -0.3], Ttl: 0.3, Rsw: 0.3, nx: 0.02, ny: 0, bx: -0.02 }],
        [0.58, { R: ['lips', 0, -0.004, 0.004], Rthumb: [0, 0.9, -0.44], Ttl: 0.45, Rsw: 0.35, nx: 0 }],
        [0.64, { R: ['lips', 0, -0.004, 0], Rthumb: [0, 0.73, -0.68], Ttl: 0.72, Rsw: 0.4, nx: -0.14, bx: -0.04 }],
        [0.7, { R: ['lips', 0, -0.012, 0.03], Rthumb: [0, 1, 0], Ttl: 0.1, Rsw: 0.2, nx: 0 }],
        [0.8, { R: ['chest', 0.22, -0.22, 0.56], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0.1, nx: -0.12, ny: 0.22, bx: -0.06 }],
        [0.93, { R: ['chest', 0.22, -0.22, 0.56], Rthumb: [0, 1, 0], Ttl: 0, Rsw: 0.1, nx: -0.08, ny: 0.2, bx: -0.05 }],
      ],
      meets: [{ u: 0.62, hand: 'R', what: 'mouth' }],
      play: (p, c) => {
        const round = 0.03 * within(c.u, 0.05, 0.28, 0.05)
        p.Rx += round * Math.cos(c.t * TAU * 1.1)
        p.Rz += round * Math.sin(c.t * TAU * 1.1)
        p.nx += 0.13 * within(c.u, 0.82, 0.92, 0.03) * Math.sin((c.u - 0.8) * TAU * 14)
      },
    }),
    act('tipsy-stand', 'מתנדנדים קלות', 'stand', 6, {
      tags: ['tipsy'],
      from: 18,
      mood: 'happy',
      // over to one side, over to the other, both arms out: caught it! And that is something to be proud of
      base: { Lfi: 0.3, Rfi: 0.3, FLx: 0.05, FRx: 0.05, Lel: 0.35, Rel: 0.35, Lout: 0.3, Rout: 0.3 },
      keys: [
        [0, { L: 0, R: 0, Lout: 0.3, Rout: 0.3, nx: 0.1 }],
        [0.44, { L: 0, R: 0, Lout: 0.7, Rout: 0.7, nx: 0.12 }],
        [0.54, { L: 0, R: 0, Lout: 1.25, Rout: 1.25, Lel: 0.5, Rel: 0.5, hy: -0.05, nx: 0.05 }],
        [0.64, { L: 0, R: 0, Lout: 1.1, Rout: 1.1, Lel: 0.5, Rel: 0.5, hy: -0.05, nx: 0.02 }],
        [0.76, { ...HIPS, hy: 0, bx: -0.16, nx: -0.16 }],
        [0.92, { ...HIPS, hy: 0, bx: -0.14, nx: -0.12, ny: 0.1 }],
      ],
      play: (p, c) => STANDS(p, c, 1 - within(c.u, 0.68, 0.92, 0.12)),
    }),
    act('tipsy-walk', 'הליכה מתפתלת', 'go', 4.4, {
      tags: ['tipsy'],
      from: 18,
      mood: 'happy',
      upper: { arms: 'both', back: 1 },
      // one arm is out to hold on to the air, the other shows the way with the bottle: it is only the rest that does not know it
      holds: [{ what: 'beerbottle', hand: 'R' }],
      steps: true,
      base: { R: ['chest', 0.12, -0.36, 0.72], Rthumb: [-0.25, 0.75, 0.55], Rfi: 1.2, Rsw: 0.2, L: ['chest', 0.75, -0.35, 0.25], Lpalm: [0, -1, 0.1], Lfi: 0.2, nx: 0.06 },
      play: (p, c) => {
        if (!c.walks) {
          // (with nowhere to go they do it on the spot: a foot crosses before the other, all of them goes over on that side,
          // and at the last moment the other foot is thrown out there and catches it)
          const [over, out] = [within(c.u, 0.12, 0.62, 0.12), within(c.u, 0.46, 0.84, 0.08)]
          const lean = smooth(0.08, 0.44, c.u) * (1 - smooth(0.46, 0.6, c.u))
          p.FLx -= 0.36 * over
          p.FLz += 0.16 * over
          p.FRx += 0.3 * out
          for (const [s, k] of [
            ['L', over],
            ['R', out],
          ] as const)
            if (k > 0.001 && k < 0.999) p[`F${s}y`] += 0.0045 + 0.24 * k * (1 - k)
          p.hx -= 0.06 * over + 0.12 * out
          p.pz += 0.3 * lean - 0.08 * out
          p.bz += 0.34 * lean - 0.14 * out
          p.hy -= 0.05 * over + 0.06 * out
          p.nz += 0.2 * lean
          p.Ly += 0.5 * lean + 0.3 * out
          p.Ry += 0.3 * lean
          p.Rx += 0.3 * out
          return
        }
        const [a, b] = [Math.sin(c.u * TAU), Math.sin(c.u * TAU * 2 + 0.6)]
        p.hx += 0.07 * a
        p.pz += 0.16 * a
        p.bz -= 0.26 * a + 0.08 * b
        p.bx += 0.1 + 0.14 * b
        p.by += 0.2 * a
        p.nz += 0.34 * Math.sin(c.u * TAU + 2.6)
        p.nx -= 0.08 * b
        p.Rx += 0.16 * Math.sin(c.u * TAU + 0.4)
        p.Ry += 0.1 * b
        p.Ly += 0.28 * a
        p.Lz += 0.1 * b
      },
    }),
    act('tipsy-sing', 'שרים לבקבוק', 'dance', 8, {
      tags: ['tipsy', 'music'],
      from: 18,
      mood: 'happy',
      talks: true,
      holds: [{ what: 'beerbottle', hand: 'R' }],
      // the bottle is the microphone, the hand is on the heart, and at the last note the whole arm goes out to the crowd
      base: { Rfi: 1.2, Lfi: 0.2, FLx: 0.07, FRx: 0.05, FRt: 0.2 },
      keys: [
        [0, { ...MIC, L: ['body', 0.15, 0.82, 0.02], Lsw: 0.5, nx: 0.05, bx: 0.03, nz: 0.1 }],
        [0.28, { ...MIC, L: ['body', 0.15, 0.82, 0.02], Lsw: 0.5, nx: -0.1, bx: -0.04, nz: -0.12 }],
        [0.5, { ...MIC, L: ['body', 0.15, 0.82, 0.02], Lsw: 0.5, nx: 0.16, bx: 0.14, nz: 0.08, hy: -0.04 }],
        [0.66, { ...MIC, Rsw: 0.8, L: ['chest', 0.62, 0.2, 0.55], Lpalm: [0, 0.8, 0.5], Lsw: 0.1, nx: -0.26, bx: -0.18, nz: 0, hy: 0 }],
        [0.88, { ...MIC, Rsw: 0.8, L: ['chest', 0.78, 0.26, 0.42], Lpalm: [0, 0.8, 0.5], Lsw: 0.1, nx: -0.3, bx: -0.2, by: 0.12, nz: 0 }],
      ],
      play: (p, c) => SINGS(p, c, 1),
    }),
    act('lamp-hug', 'מחבקים את הפנס', 'feel', 8, {
      tags: ['tipsy', 'love'],
      from: 18,
      mood: 'bliss',
      needs: { fam: 'post', at: 'stand', place: [0, 1.7, POST], far: POST },
      // down on a knee at its foot, all of the weight on the post, both arms round it, a cheek on it, and a pat on its back:
      // a true friend (and a lamp's shade is well over the head)
      rest: 'kneel',
      base: {
        px: 0.12,
        bx: 0.12,
        FLx: 0.12,
        L: ['room', -0.1, 0.86, POST + 0.08],
        R: ['room', -0.08, 0.72, POST + 0.1],
        Lpalm: [-0.35, 0, -1],
        Rpalm: [0.35, 0, -1],
        Lfi: 0.35,
        Rfi: 0.35,
        Lsw: 0.5,
        Rsw: 0.5,
      },
      keys: [
        [0, { nz: -0.3, ny: 0.4, nx: 0.05 }],
        [0.4, { nz: -0.36, ny: 0.45, nx: 0.08 }],
        [0.75, { nz: -0.28, ny: 0.4, nx: 0.02 }],
      ],
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        p.hx += 0.008 * s
        // (the knees give, a little, and think again)
        p.hy -= 0.035 * (0.5 - 0.5 * Math.cos(c.u * TAU * 2))
        p.bz -= 0.02 * s
        p.Rz += 0.05 * within(c.u, 0.46, 0.66, 0.04) * Math.max(0, Math.sin(c.u * TAU * 12))
      },
    }),
    act('statue-chat', 'ויכוח עם פסל', 'talk', 9, {
      tags: ['wild', 'friends'],
      mood: 'think',
      talks: true,
      // says it plainly, waits with a hand at the ear, and is offended: not a word!
      base: { Lfi: 0.25, Rfi: 0.2, FRz: 0.08, FRt: 0.15 },
      keys: [
        // (the open hand comes down on every reason)
        ...[0, 0.1, 0.2].flatMap((u): [number, Key][] => [
          [u, { ...SAYS, R: ['chest', 0.2 + u, -0.02, 0.62], nx: -0.08 }],
          [u + 0.05, { ...SAYS, R: ['chest', 0.16 + u, -0.44, 0.66], nx: 0.12, bx: 0.16 }],
        ]),
        [0.3, SAYS],
        [0.42, HEARS],
        [0.6, HEARS],
        // (down before the chest first: round the body and not through it)
        [0.66, { R: ['chest', 0, -0.4, 0.6], L: ['chest', 0, -0.5, 0.5], Rsw: 0.2, Lsw: 0.2, bx: 0, by: 0, ny: -0.2 }],
        [0.76, HUFFS],
        [0.93, HUFFS],
      ],
    }),
    act('air-guitar', 'גיטרת אוויר', 'dance', 6, {
      tags: ['wild', 'music'],
      mood: 'bliss',
      // wide legs, one hand on a neck that is not there, the other over strings nobody hears; at the solo the knees go
      base: { FLx: 0.13, FRx: 0.13, FLt: 0.25, FRt: 0.25, hy: -0.06, Rfi: 0.6, Lfi: 0.8, Lpalm: [0.2, 0.3, -1] },
      keys: [
        [0, { L: ['chest', 0.8, 0.12, 0.42], R: ['chest', 0.02, -0.82, 0.4], Rsw: 0.7, bx: 0.02, nx: 0.12, px: 0, hy: -0.06 }],
        [0.5, { L: ['chest', 0.8, 0.12, 0.42], R: ['chest', 0.02, -0.82, 0.4], Rsw: 0.7, bx: 0.04, nx: 0.12, px: 0, hy: -0.06 }],
        [0.62, { L: ['chest', 0.7, 0.3, 0.46], R: ['chest', 0.02, -0.74, 0.44], Rsw: 0.7, bx: -0.24, nx: -0.3, px: -0.12, hy: -0.18 }],
        [0.86, { L: ['chest', 0.45, 0.1, 0.54], R: ['chest', 0.02, -0.74, 0.44], Rsw: 0.7, bx: -0.24, nx: -0.32, px: -0.12, hy: -0.2 }],
      ],
      play: (p, c) => {
        const solo = within(c.u, 0.6, 0.86, 0.08)
        const beat = Math.sin(c.u * TAU * 8)
        p.Ry += mix(0.26, 0.07, solo) * beat
        p.Rx += mix(0.12, 0.03, solo) * beat
        p.nx += mix(0.14, 0.03, solo) * Math.sin(c.u * TAU * 8 + 0.8)
        p.Lfi += solo * 0.4 * Math.sin(c.u * TAU * 24)
        p.by += 0.1 * Math.sin(c.u * TAU * 2)
      },
    }),
    act('chicken', 'הליכת תרנגולת', 'go', 1.6, {
      tags: ['wild', 'animals', 'play'],
      mood: 'happy',
      upper: { arms: 'both', back: 1 },
      // fists in the armpits: the elbows are the wings, and the head is always there first
      base: { L: ['body', 1.15, 0.8, 0.045], R: ['body', 1.15, 0.8, 0.045], Lfi: 1.2, Rfi: 1.2, px: 0.34, hz: -0.05, hy: -0.03, bx: -0.12, nx: -0.1 },
      play: (p, c) => {
        const flap = 0.5 - 0.5 * Math.cos(c.u * TAU * 2)
        p.Lsw += 1.6 * flap - 0.25
        p.Rsw += 1.6 * flap - 0.25
        const peck = Math.max(0, Math.sin(c.u * TAU * 2 + 0.6)) ** 2
        p.bx += 0.36 * peck
        p.nx -= 0.34 * peck
        p.ny += 0.3 * Math.sign(Math.sin(c.u * TAU)) * Math.abs(Math.sin(c.u * TAU)) ** 0.5
      },
    }),
  ],
}
