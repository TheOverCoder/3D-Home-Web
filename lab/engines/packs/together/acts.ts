import { act, type Row } from '../../motion/act'
import { clamp, smooth, TAU } from '../../motion/math'
import { joined, toMouth, unsteady } from '../../motion/pieces'
import type { Pack } from '../pack'

// Pack 10: two together (update-v1/behaviour/B-acts.md, section 4). Each act is one body's part of a thing that takes two;
// where its hands and head meet the other one's is ../../motion/touches.ts, by the two bodies as they are. Alone it is still
// whole: the hands are about where the other one would be.

/** On a seat at a table, the legs under it. */
const AT_TABLE: Row = { rest: 'chair', stays: true }
const lies = { Lfi: 0.25, Rfi: 0.25 }
/** a slow sway from foot to foot, `beats` of them in a round */
const swaying = (much: number, beats = 1): Row => ({
  play: (p, c) => {
    const s = Math.sin(c.u * TAU * beats)
    p.hx += 0.035 * much * s
    p.pz += 0.05 * much * s
    p.bz -= 0.03 * much * s
  },
})
/** steps on the spot, one foot and then the other, as the weight goes over */
const steps = (p: Parameters<NonNullable<Row['play']>>[0], u: number, beats: number) => {
  const s = Math.sin(u * TAU * beats)
  const up = Math.max(0, Math.abs(s) - 0.7) / 0.3
  if (s > 0) [p.FRy, p.FRp] = [0.022 * up, 0.3 * up]
  else [p.FLy, p.FLp] = [0.022 * up, 0.3 * up]
}

export const PACK: Pack = {
  families: { cheers: { label: 'כוס להרים', of: 'tools', kinds: ['wineglass', 'beer'], from: 18 } },
  carried: { chesspiece: 'carry-small', chessboard: 'carry-crate' },
  used: { chesspiece: 'chess', chessboard: 'chess' },
  // (soft eyes and a small smile: the face of a hug and of a kiss)
  faces: { tender: { blinkL: 0.72, blinkR: 0.72, smileL: 0.42, smileR: 0.42, round: 0.12 }, strain: { blinkL: 0.35, blinkR: 0.35, browIn: 0.7, press: 0.7, sneerL: 0.3, sneerR: 0.3 } },
  acts: [
    // up to the other one's glass, a touch, a look, and only then a sip
    act('clink', 'לחיים', 'together', 7, {
      tags: ['tipsy', 'drink', 'friends'],
      from: 18,
      mood: 'happy',
      hits: [0.235],
      upper: { arms: 'R', back: 0.6 },
      holds: [{ what: 'wineglass', hand: 'R', fam: 'cheers' }],
      ...joined(toMouth({ at: [0.52, 0.66], how: 'cup', way: 0.12 }), {
        keys: [
          [0, { R: ['chest', -0.08, -0.6, 0.58], bx: 0, nx: 0.04, by: 0, nz: 0 }],
          [0.21, { R: ['chest', -0.15, 0.02, 0.84], Rthumb: [0.1, 1, 0.2], bx: 0.09, nx: -0.03, by: 0.14, nz: 0.06, Ttl: 0 }],
          [0.27, { R: ['chest', -0.15, 0.02, 0.84], bx: 0.09, by: 0.14, nx: 0.05, nz: 0.08 }],
          [0.37, { bx: 0, by: 0, nx: -0.05, nz: 0 }],
          [0.86, { R: ['chest', -0.08, -0.6, 0.58], nx: 0.1, nz: 0.05 }],
        ],
      }),
    }),
    // the lighter comes up in one hand and the other hand stands round it
    act('light-other', 'אש בשבילך', 'together', 6, {
      tags: ['smoke', 'friends'],
      from: 18,
      loop: false,
      holds: [{ what: 'lighter', hand: 'R', from: 0.1, to: 0.86 }],
      base: { Rfi: 1.2, Lfi: 0.45 },
      keys: [
        [0, { R: ['body', 0.95, 0.06, 0.02], L: ['chest', 0.05, -0.8, 0.3], Rthumb: [0.1, 0.8, 0.5], nx: 0.03, bx: 0 }],
        [0.14, { R: ['body', 0.95, 0.1, 0.05] }],
        [0.34, { R: ['chest', -0.2, -0.05, 0.72], L: ['chest', -0.18, 0, 0.74], Rthumb: [0, 1, 0.1], Lpalm: [-1, 0, -0.2], nx: 0.16, bx: 0.1 }],
        [0.62, { R: ['chest', -0.2, -0.05, 0.72], L: ['chest', -0.18, 0, 0.74], Rthumb: [0, 1, 0.1], Lpalm: [-1, 0, -0.2], nx: 0.16, bx: 0.1 }],
        [0.78, { R: ['body', 0.95, 0.1, 0.05], L: ['chest', 0.05, -0.8, 0.3], nx: 0, bx: 0 }],
        [0.9, { R: ['body', 0.95, 0.06, 0.02], nx: 0.14 }],
        [1, { nx: 0.02 }],
      ],
    }),
    // the other one bends to it, a hand on the own chest so that nothing hangs into the flame; up again, and a breath
    act('light-bend', 'מתכופפים לאש', 'together', 6, {
      tags: ['smoke', 'friends'],
      from: 18,
      loop: false,
      next: 'smoke',
      nextAt: 0.3,
      mood: 'lips',
      lit: [0.5, 1.01],
      holds: [{ what: 'cigarette', hand: 'mouth', fam: 'lit' }],
      base: { L: ['body', -0.2, 0.62, 0.02], Lpalm: [0, 0, -1], Lfi: 0.3, Rfi: 0.4 },
      keys: [
        [0, { R: 0, bx: 0, px: 0, nx: 0, hz: 0 }],
        [0.18, { bx: 0.03, nx: -0.02 }],
        [0.36, { bx: 0.3, px: 0.12, nx: 0.05, hz: -0.03, R: ['thigh', 0.05, 0.22, 0.02], Rwt: 1.1 }],
        [0.62, { bx: 0.3, px: 0.12, nx: 0.05, hz: -0.03, R: ['thigh', 0.05, 0.22, 0.02], Rwt: 1.1 }],
        [0.8, { bx: -0.06, px: 0, nx: -0.16, hz: 0, R: 0 }],
        [1, { R: ['head', 0.05, 0, 0.2], Rthumb: [0, 0.5, -0.8], bx: 0, nx: 0 }],
      ],
    }),
    // it is in the hand next to the other one: held away, pulled at, lost, and won back
    act('tv-two', 'רבים על השלט', 'together', 9, {
      tags: ['tv', 'friends', 'play'],
      rest: 'chair',
      stays: true,
      mood: 'laugh',
      holds: [{ what: 'remote', hand: 'L', to: 0.5 }],
      base: { Lfi: 1.15, R: ['thigh', 0, 0.6, 0.02], Rfi: 0.3 },
      keys: [
        [0, { L: ['chest', 0.05, -0.42, 0.62], Lthumb: [0.7, 0.2, 0.7], bz: -0.05, by: 0.05, ny: 0.15 }],
        [0.1, { L: ['chest', -0.45, -0.15, 0.62], Lthumb: [0, 0.4, 1], bz: 0.16, by: -0.2, ny: 0.35, nx: -0.05 }],
        [0.26, { L: ['chest', -0.45, -0.1, 0.66], Lthumb: [0, 0.4, 1], bz: 0.18, by: -0.2, ny: 0.4 }],
        [0.38, { L: ['chest', 0.05, -0.42, 0.62], Lthumb: [0.7, 0.2, 0.7], bz: 0.1, by: 0.12, ny: 0.3 }],
        [0.5, { L: ['chest', 0.05, -0.42, 0.62], bz: -0.05, by: 0.18 }],
        [0.64, { L: ['thigh', 0, 0.5, 0.05], Lfi: 0.6, bz: 0.02, by: 0, ny: 0.55, nx: 0.06 }],
        [0.8, { L: ['thigh', 0, 0.5, 0.05], bz: -0.12, by: 0.12, ny: 0.5 }],
        [0.9, { L: ['chest', 0.05, -0.42, 0.62], Lthumb: [0.7, 0.2, 0.7], Lfi: 1.15, bz: -0.14, by: 0.2, ny: 0.4 }],
      ],
    }),
    act('tv-grab', 'חוטפים את השלט', 'together', 9, {
      tags: ['tv', 'friends', 'play'],
      rest: 'chair',
      stays: true,
      mood: 'laugh',
      holds: [{ what: 'remote', hand: 'R', from: 0.5 }],
      base: { L: ['thigh', 0, 0.55, 0.02], Lfi: 0.3, Rfi: 0.7 },
      keys: [
        [0, { R: ['chest', 0.05, -0.42, 0.62], Rthumb: [-0.7, 0.2, 0.7], bz: 0.12, by: -0.2, ny: -0.3, bx: 0.1 }],
        [0.13, { R: ['thigh', 0, 0.5, 0.05], bz: 0.03, by: 0, ny: -0.45, bx: 0.02 }],
        [0.28, { R: ['thigh', 0, 0.5, 0.05], Rfi: 0.5, bz: 0.1, by: -0.1, ny: -0.5, bx: 0.12 }],
        [0.38, { R: ['chest', 0.05, -0.42, 0.62], Rthumb: [-0.7, 0.2, 0.7], Rfi: 1.15, bz: 0.16, by: -0.22, bx: 0.16 }],
        [0.5, { R: ['chest', 0.05, -0.42, 0.62], bz: 0.02, by: -0.1, bx: 0 }],
        // (high over the head and away, and one press of it)
        [0.63, { R: ['chest', 0.1, 0.62, 0.55], Rthumb: [0, 0.6, 0.8], bz: -0.12, by: 0.05, ny: 0, nx: -0.08 }],
        [0.76, { R: ['chest', 0.05, 0.1, 0.8], Rthumb: [0, 0.1, 1], bz: -0.05, ny: 0, nx: 0 }],
        [0.89, { R: ['chest', 0.05, -0.42, 0.62], Rthumb: [-0.7, 0.2, 0.7], bz: 0, by: -0.12, ny: -0.3 }],
      ],
    }),
    // the elbow on the table; everything over it pulls
    act('arm-wrestle', 'הורדת ידיים', 'together', 11, {
      ...AT_TABLE,
      tags: ['sport', 'friends'],
      from: 13,
      mood: 'strain',
      base: { px: 0.16, L: ['thigh', 0.05, 0.6, 0.02], Lfi: 0.5, Rfi: 0.95, FLz: -0.06, FRz: 0.02 },
      keys: [
        [0, { R: ['chest', -0.2, -0.15, 0.62], Rpalm: [1, 0, 0], bx: 0.2, nx: -0.05, nz: 0, by: 0.05 }],
        [0.12, { R: ['chest', -0.2, -0.1, 0.62], bx: 0.32, by: 0.12, nx: -0.15 }],
        [0.3, { nz: 0.14, nx: -0.02, by: 0.2, bx: 0.36 }],
        [0.5, { nz: -0.12, nx: 0.08, by: 0.04, bx: 0.32 }],
        [0.68, { nz: 0.12, nx: 0.02, by: 0.18, bx: 0.38 }],
        [0.8, { R: ['chest', -0.3, -0.3, 0.6], nz: 0, by: 0.1, bx: 0.3 }],
        [0.93, { bx: 0.08, nx: -0.12, by: 0 }],
      ],
      play: (p, c) => {
        // (it shakes with all there is in it)
        const k = smooth(0.14, 0.22, c.u) * (1 - smooth(0.72, 0.8, c.u))
        p.by += 0.012 * k * Math.sin(c.t * 31)
        p.nx += 0.02 * k * Math.sin(c.t * 27 + 1)
      },
    }),
    // sideways on the bench, the head down on whoever is there
    act('shoulder-rest', 'ראש על הכתף', 'together', 9, {
      from: 18,
      tags: ['love', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'tender',
      ...joined(swaying(0), {
        base: { bz: -0.2, nz: -0.52, ny: 0.12, nx: 0.08, px: -0.1, L: ['chest', 0.12, -0.72, 0.45], Lfi: 0.5, R: ['thigh', -0.02, 0.5, 0.02], Rfi: 0.25, FLz: 0.08, FRz: 0.16 },
        play: (p, c) => {
          const s = Math.sin(c.u * TAU)
          p.nx += 0.05 * s
          p.bx += 0.03 * s
          // (a thumb goes over a hand)
          p.Lfi += 0.15 * Math.max(0, Math.sin(c.u * TAU * 4))
          p.FRp -= 0.12 + 0.12 * Math.sin(c.u * TAU * 2)
        },
      }),
    }),
    act('shoulder-give', 'כתף להישען', 'together', 9, {
      from: 18,
      tags: ['love', 'rest'],
      rest: 'chair',
      stays: true,
      mood: 'happy',
      base: { bz: 0.02, nz: 0.06, ny: 0.12, nx: 0.05, px: -0.12, R: ['thigh', 0.05, 0.7, 0.05], L: ['thigh', 0, 0.55, 0.02], ...lies, FLz: 0.14, FRz: 0.02 },
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        p.nx += 0.04 * s
        // (a look down at whoever leans there, and away again over the square)
        p.ny -= 0.42 * Math.max(0, s)
        p.ny += 0.25 * Math.max(0, -s)
        p.bx += 0.03 * s
      },
    }),
    // small steps on the spot and a slow turn
    act('slow-dance', 'ריקוד צמוד', 'together', 5.2, {
      tags: ['love', 'dance'],
      from: 18,
      steps: true,
      mood: 'tender',
      base: { L: ['chest', -0.06, 0.12, 0.6], R: ['chest', -0.06, 0.06, 0.62], Lpalm: [0, -1, 0], Rpalm: [0, -1, 0], Lfi: 0.3, Rfi: 0.3, nz: -0.12, ny: 0.16, nx: 0.06, bx: 0.04 },
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        p.hx += 0.04 * s
        p.pz += 0.06 * s
        p.bz -= 0.075 * s
        p.nz -= 0.05 * Math.sin(c.u * TAU - 0.7)
        steps(p, c.u, 1)
      },
    }),
    // a hand on the back, a few pats, the head a little aside: yes, I know
    act('comfort', 'מנחמים', 'together', 8, {
      tags: ['love', 'feel'],
      mood: 'soft',
      base: { R: ['chest', -0.05, 0.0, 0.78], Rpalm: [0, -0.6, -1], Rfi: 0.12, L: ['chest', -0.02, -0.3, 0.6], Lpalm: [-1, 0, -0.3], Lfi: 0.3, bx: 0.1, by: 0.12, px: 0.03 },
      keys: [
        [0, { nz: 0.16, nx: 0.08 }],
        [0.2, { nz: 0.2, nx: 0.12 }],
        [0.6, { nz: 0.14, nx: 0.06 }],
        [0.7, { nz: 0.05, nx: 0.3 }],
        [0.78, { nz: 0.05, nx: 0 }],
        [0.86, { nz: 0.08, nx: 0.2 }],
      ],
    }),
    // sobs into one hand; the breath comes slower, and at last a nod
    act('comforted', 'מתנחמים', 'together', 8, {
      tags: ['feel', 'love'],
      mood: 'sad',
      base: { L: ['body', -0.35, 0.42, 0.03], Lpalm: [0, 0, -1], Lfi: 0.35, Rfi: 0.4 },
      keys: [
        [0, { R: ['head', 0.03, 0.07, 0.125], Rpalm: [0.2, 0.1, -1], Rtip: 1.5, bx: 0.2, nx: 0.34, px: 0.02 }],
        [0.42, { R: ['head', 0.03, 0.07, 0.125], Rpalm: [0.2, 0.1, -1], Rtip: 1.5, bx: 0.22, nx: 0.38 }],
        [0.56, { R: ['head', 0.06, 0.05, 0.12], bx: 0.14, nx: 0.22 }],
        [0.68, { R: ['body', 0.1, 0.45, 0.04], Rpalm: [0, 0, -1], Rtip: 1, bx: 0.02, nx: 0.02 }],
        [0.76, { nx: 0.24 }],
        [0.82, { nx: 0.02, R: ['body', 0.1, 0.45, 0.04] }],
        [0.88, { nx: 0.2, bx: 0.08 }],
      ],
      play: (p, c) => {
        const k = 1 - smooth(0.4, 0.55, c.u) * (1 - smooth(0.92, 1, c.u))
        p.bx += 0.035 * k * Math.max(0, Math.sin(c.t * 9))
        p.nx += 0.03 * k * Math.sin(c.t * 9 + 0.6)
      },
    }),
    // the chin on a fist; a hand goes out, thinks better of it, and then does it
    act('chess', 'שחמט', 'together', 13, {
      ...AT_TABLE,
      tags: ['play', 'friends'],
      mood: 'think',
      holds: [{ what: 'chesspiece', hand: 'R', from: 0.53, to: 0.71 }],
      base: { bx: 0.26, L: ['head', 0.03, -0.045, 0.1], Ltip: 1.4, Lfi: 1.2, Lsw: -0.2, Rfi: 0.5 },
      keys: [
        [0, { R: ['thigh', 0, 0.6, 0.02], nx: 0.24, ny: 0, nz: -0.05 }],
        [0.14, { R: ['thigh', 0, 0.6, 0.02], ny: 0.12, nz: -0.1 }],
        [0.24, { R: ['chest', -0.15, -0.3, 0.7], Rthumb: [0.3, 0.4, 0.8], ny: -0.1, bx: 0.3 }],
        [0.32, { R: ['chest', 0, -0.35, 0.45], Rthumb: [0.3, 0.4, 0.8], ny: 0.05, bx: 0.22 }],
        [0.5, { R: ['chest', -0.15, -0.5, 0.82], Rthumb: [0.4, 0.3, 0.7], bx: 0.36, ny: 0 }],
        [0.62, { R: ['chest', -0.2, -0.35, 0.86], Rthumb: [0.4, 0.3, 0.7] }],
        [0.7, { R: ['chest', -0.2, -0.48, 0.88], Rthumb: [0.4, 0.3, 0.7], bx: 0.36 }],
        [0.86, { R: ['thigh', 0, 0.6, 0.02], bx: 0.12, nx: -0.05, ny: 0 }],
      ],
    }),
    // whoever waits: both hands in the hair, the face to the sky, and what, that?
    act('chess-wait', 'מחכים לתור בשחמט', 'together', 13, {
      ...AT_TABLE,
      tags: ['play', 'friends'],
      mood: 'tired',
      base: { Lfi: 0.4, Rfi: 0.4 },
      keys: [
        [0, { L: ['head', 0.115, 0.06, 0.02], R: ['head', 0.115, 0.06, 0.02], Lpalm: [-1, 0.2, 0], Rpalm: [1, 0.2, 0], bx: 0.34, nx: 0.24, nz: 0 }],
        [0.22, { L: ['head', 0.115, 0.06, 0.02], R: ['head', 0.115, 0.06, 0.02], Lpalm: [-1, 0.2, 0], Rpalm: [1, 0.2, 0], bx: 0.36, nx: 0.28, nz: 0.06 }],
        [0.36, { L: ['thigh', 0, 0.6, 0.02], R: ['thigh', 0, 0.6, 0.02], bx: -0.08, nx: -0.36, nz: 0 }],
        [0.52, { L: ['thigh', 0, 0.6, 0.02], R: ['thigh', 0, 0.6, 0.02], bx: -0.05, nx: -0.32, nz: 0.12 }],
        [0.66, { bx: 0.12, nx: 0.14, nz: 0 }],
        [0.74, { L: ['chest', 0.5, -0.3, 0.45], R: ['chest', 0.5, -0.3, 0.45], Lpalm: [0, 1, 0], Rpalm: [0, 1, 0], bx: 0.05, nx: 0.05, nz: 0.12 }],
        [0.84, { L: ['chest', 0.5, -0.28, 0.45], R: ['chest', 0.5, -0.28, 0.45], Lpalm: [0, 1, 0], Rpalm: [0, 1, 0], nx: 0.1, nz: -0.1 }],
      ],
      play: (p, c) => {
        // (a foot that cannot wait)
        p.FRp -= 0.22 * Math.max(0, Math.sin(c.t * 11)) * smooth(0.3, 0.36, c.u) * (1 - smooth(0.6, 0.66, c.u))
      },
    }),
    // slap high, the other hand, two fists low, and a shake to seal it
    act('secret-shake', 'לחיצת יד סודית', 'together', 6.4, {
      tags: ['friends', 'play', 'wild'],
      mood: 'laugh',
      hits: [0.14, 0.28, 0.43],
      base: { Rfi: 0.2, Lfi: 0.25 },
      keys: [
        [0, { R: 0, L: 0, by: 0, bx: 0, hy: 0, nx: 0 }],
        [0.06, { R: ['chest', 0.25, 0.25, 0.2], Rpalm: [0, 0, 1], by: -0.2, L: 0 }],
        [0.14, { R: ['chest', -0.1, 0.3, 0.75], Rpalm: [0, 0, 1], Rfi: 0.02, by: 0.14, L: ['chest', 0.25, 0.1, 0.3] }],
        [0.21, { R: ['chest', 0.2, -0.3, 0.5], by: 0.1, L: ['chest', 0.25, 0.25, 0.2], Lpalm: [0, 0, 1] }],
        [0.28, { L: ['chest', -0.1, 0.3, 0.75], Lpalm: [0, 0, 1], Lfi: 0.02, by: -0.14, hy: 0, R: ['chest', 0.2, -0.45, 0.4] }],
        [0.36, { L: 0, R: ['chest', 0.1, -0.5, 0.35], Rthumb: [0, 1, 0], Rfi: 1.5, by: -0.1, hy: -0.03 }],
        [0.43, { R: ['chest', -0.2, -0.45, 0.78], Rthumb: [0, 1, 0], Rfi: 1.5, by: 0.12, hy: -0.06, bx: 0.1 }],
        [0.52, { R: ['chest', 0, -0.45, 0.5], Rthumb: [0, 1, 0], Rfi: 0.3, hy: 0 }],
        [0.6, { R: ['chest', -0.2, -0.42, 0.78], Rthumb: [0, 1, 0], Rfi: 0.9, bx: 0.08, by: 0.1 }],
        [0.76, { R: ['chest', -0.2, -0.42, 0.78], Rthumb: [0, 1, 0], Rfi: 0.9, nx: 0.1 }],
        // (and a finger at each other: you!)
        [0.88, { R: ['chest', 0.05, -0.05, 0.75], Rthumb: [0, 1, 0.3], Rfi: 0.5, nx: -0.06, by: 0.05, bx: -0.04 }],
      ],
    }),
    // whoever holds them walks straight, an arm round them and an eye on the way
    act('walk-home', 'עוזרים לחבר הביתה', 'together', 5, {
      tags: ['tipsy', 'friends', 'love'],
      from: 18,
      upper: { arms: 'both', back: 0.9 },
      mood: 'happy',
      base: { L: ['chest', 0.35, 0.05, 0.3], Lpalm: [0, -1, 0], Lfi: 0.35, R: ['chest', -0.3, -0.55, 0.42], Rpalm: [0, 0.2, 1], Rfi: 0.3, bz: 0.08, ny: 0.1 },
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        p.bz += 0.05 * s
        p.nz -= 0.04 * s
        p.ny += 0.35 * smooth(0.5, 0.6, c.u) * (1 - smooth(0.78, 0.9, c.u))
      },
    }),
    act('walk-helped', 'נעזרים בדרך הביתה', 'together', 5, {
      tags: ['tipsy', 'friends', 'love'],
      from: 18,
      upper: { arms: 'both', back: 1 },
      mood: 'tired',
      ...joined(unsteady(1), {
        base: { R: ['chest', 0.3, -0.35, 0.1], Rpalm: [0, 0, 1], Rfi: 0.3, bx: 0.14, nx: 0.26, nz: 0.16, Lfi: 0.2 },
        // (the free hand explains something of great weight)
        keys: [
          [0, { L: ['chest', 0.3, -0.5, 0.4], Lpalm: [0, 0.6, 1] }],
          [0.3, { L: ['chest', 0.4, 0.15, 0.5], Lpalm: [0, 0.6, 1] }],
          [0.45, { L: ['chest', 0.4, 0.1, 0.55] }],
          [0.7, { L: ['chest', 0.35, -0.5, 0.35] }],
        ],
      }),
    }),
    act('hand-walk', 'הולכים יד ביד', 'together', 7, {
      tags: ['love', 'nature'],
      from: 18,
      upper: { arms: 'both', back: 0.8 },
      mood: 'happy',
      base: { L: ['chest', 0.3, -0.92, 0.12], Lfi: 0.85, Lthumb: [0, 0.2, 1], Rfi: 0.35 },
      play: (p, c) => {
        // (a look at each other, a smile, and the way again)
        const look = smooth(0.35, 0.45, c.u) * (1 - smooth(0.62, 0.75, c.u))
        p.ny += 0.6 * look
        p.nz -= 0.14 * look
        p.bz -= 0.03 + 0.02 * Math.sin(c.u * TAU)
      },
    }),
    // close, a kiss, and the foreheads stay together for a while
    act('couple-kiss', 'נשיקה', 'together', 9, {
      tags: ['love'],
      from: 18,
      loop: false,
      mood: 'tender',
      base: { L: ['chest', -0.05, -0.35, 0.6], Lpalm: [0, 0, -1], Lfi: 0.2, Rfi: 0.18 },
      keys: [
        [0, { R: 0, bx: 0, nx: 0, nz: 0, L: 0 }],
        [0.18, { R: ['chest', -0.12, 0.28, 0.6], Rpalm: [1, 0, -0.3], L: ['chest', -0.05, -0.35, 0.6], bx: 0.04, nz: 0.1 }],
        [0.34, { nz: 0.36, nx: -0.06, bx: 0.1 }],
        [0.47, { nz: 0.38, nx: -0.06, bx: 0.1 }],
        [0.62, { nz: 0.02, nx: 0.24, bx: 0.08 }],
        [0.86, { nz: -0.02, nx: 0.26, bx: 0.08, R: ['chest', -0.12, 0.28, 0.6], L: ['chest', -0.05, -0.35, 0.6] }],
        [1, { R: 0, L: 0, bx: 0, nx: 0, nz: 0 }],
      ],
    }),
    act('couple-hug', 'חיבוק ארוך', 'together', 6, {
      tags: ['love'],
      from: 18,
      mood: 'tender',
      ...joined(swaying(1), {
        base: { L: ['chest', -0.12, 0.05, 0.66], R: ['chest', -0.16, -0.25, 0.66], Lpalm: [-0.35, 0, -1], Rpalm: [0.35, 0, -1], ...lies, bx: 0.07, px: 0.02, nx: 0.1, nz: -0.14, ny: 0.3 },
        play: (p, c) => {
          p.nx += 0.05 * Math.sin(c.u * TAU + 1)
          p.Lfi += 0.1 * clamp(Math.sin(c.u * TAU * 3))
        },
      }),
    }),
  ],
}
