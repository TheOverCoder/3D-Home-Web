import { act, type Act, type Ctx } from '../act'
import { atBasin } from '../pieces'
import { smooth, TAU } from '../math'
import type { Key } from '../pose'

// Work: in the field, with wood, with the animals, at home. A tool with a handle is told by where the main hand has it
// (`grip`) and where its head goes (`aim`); `Ttt` 1 puts the head down on what it works. Every stroke gathers first
// (the hips go before the arms) and is met by the knees.

/** What is said from the edge of the piece one stands before (a `room` place, a tool's `grip` and `aim`: over the edge, on
 *  into it) is put there, however high the piece is and whoever stands at it (../pieces.ts). */
const atEdge = atBasin().play!
/** one foot before the other, the knees soft: how one stands to work */
const stance: Key = { FLz: 0.17, FRz: -0.13, FLx: 0.02, FRx: 0.05, FRt: 0.5, FLt: 0.1, hy: -0.05, hz: 0.01, FLkn: 0.05, FRkn: 0.05 }
const held: Key = { Lfi: 1.25, Rfi: 1.25 }
/** How much larger the head is than the body it is on: the room's places go by the body, so what is done at a child's face
 *  or over its head goes farther by so much of what a head measures there. */
const big = (c: Ctx) => Math.max(0, c.f.head / c.f.k - 1)

const FIELD: Act[] = [
  act('hoe', 'עודרים במעדר', 'field', 1.9, {
    tags: ['garden'],
    holds: [{ what: 'hoe', hand: 'R' }],
    hits: [0.44],
    base: { ...stance, ...held },
    keys: [
      [0, { grip: [-0.1, 0.8, 0.12], aim: [0.0, 0.06, 0.62], Ttt: 0.6, bx: 0.36, px: 0.16, nx: -0.05, by: -0.1, hy: -0.07, hz: 0 }],
      [0.24, { grip: [-0.14, 0.92, 0.1], aim: [-0.02, 1.28, 0.86], Ttt: 0, bx: 0.06, px: 0.03, nx: 0.12, by: -0.2, hy: -0.03, hz: -0.03 }],
      [0.32, { grip: [-0.14, 0.94, 0.1], aim: [-0.02, 1.38, 0.8], Ttt: 0, bx: 0.04, px: 0.02, by: -0.22, hy: -0.03, hz: -0.02 }],
      [0.44, { grip: [-0.1, 0.8, 0.26], aim: [0.02, 0.0, 0.82], Ttt: 1, bx: 0.36, px: 0.18, nx: 0, by: -0.06, hy: -0.1, hz: 0.03 }],
      [0.52, { grip: [-0.1, 0.79, 0.24], aim: [0.02, 0.0, 0.8], Ttt: 1, bx: 0.39, px: 0.19, hy: -0.1 }],
      [0.82, { grip: [-0.1, 0.82, 0.08], aim: [0.0, 0.0, 0.58], Ttt: 1, bx: 0.33, px: 0.14, by: -0.12, hy: -0.07, hz: -0.03 }],
    ],
  }),
  act('dig', 'חופרים בכף חפירה', 'field', 3.4, {
    tags: ['garden'],
    steps: true,
    holds: [{ what: 'spade', hand: 'R' }],
    hits: [0.2, 0.72],
    base: { ...stance, ...held, FLz: 0.22 },
    keys: [
      // the blade set, the foot on it, in; the handle down; up with it, and aside
      [0, { grip: [-0.15, 1.05, 0.13], aim: [0.02, 0.02, 0.44], bx: 0.2, px: 0.08, nx: 0.2, by: 0, hy: -0.03, hx: 0, FLy: 0, FLz: 0.22, FLp: 0 }],
      [0.1, { FLy: 0.17, FLz: 0.3, FLp: 0.1, hx: -0.05, grip: [-0.15, 1.05, 0.15], aim: [0.02, 0.0, 0.44] }],
      [0.2, { FLy: 0.05, FLz: 0.34, hy: -0.06, bx: 0.3, px: 0.12, hx: -0.02, grip: [-0.1, 0.86, 0.17], aim: [0.02, -0.17, 0.44], nx: 0.18 }],
      [0.3, { FLy: 0.0, FLz: 0.22, FLp: 0, hx: 0, grip: [-0.12, 0.84, 0.1], aim: [0.02, -0.17, 0.44] }],
      [0.42, { grip: [-0.13, 0.62, -0.02], aim: [0.02, -0.03, 0.72], bx: 0.52, px: 0.26, hy: -0.16, hz: -0.05, nx: 0, by: -0.1 }],
      [0.58, { grip: [-0.16, 0.86, 0.02], aim: [0.12, 0.45, 0.9], bx: 0.22, px: 0.1, hy: -0.07, by: 0.05, nx: 0.12 }],
      [0.66, { grip: [-0.1, 0.92, 0.1], aim: [0.42, 0.56, 0.88], by: 0.2, bx: 0.14, px: 0.06 }],
      [0.73, { grip: [0.02, 0.96, 0.16], aim: [0.78, 0.6, 0.72], by: 0.5, py: 0.12, bx: 0.14, px: 0.06, hy: -0.05, ny: 0.2 }],
      [0.8, { grip: [0.0, 0.98, 0.16], aim: [0.8, 0.42, 0.66], by: 0.48, py: 0.12, ny: 0.2 }],
      [0.92, { grip: [-0.09, 1.04, 0.1], aim: [0.2, 0.2, 0.62], by: 0.12, py: 0, bx: 0.16, hy: -0.03, hz: 0, ny: 0 }],
    ],
  }),
  act('rake', 'מגרפים', 'field', 2, {
    tags: ['garden'],
    holds: [{ what: 'rake', hand: 'R' }],
    hits: [0.36],
    base: { ...stance, ...held },
    keys: [
      [0, { grip: [-0.12, 0.98, -0.04], aim: [0.02, 0.0, 0.42], Ttt: 1, bx: 0.12, px: 0.04, hz: -0.07, by: -0.16, nx: 0.16 }],
      [0.16, { grip: [-0.12, 0.99, 0.04], aim: [0.04, 0.16, 0.8], Ttt: 0, bx: 0.16, by: -0.08 }],
      [0.36, { grip: [-0.08, 0.86, 0.34], aim: [0.08, 0.0, 1.0], Ttt: 1, bx: 0.34, px: 0.16, hz: 0.06, by: 0.1, nx: 0.02, hy: -0.06 }],
      [0.44, { grip: [-0.08, 0.85, 0.32], aim: [0.08, 0.0, 0.98], Ttt: 1, bx: 0.34, hz: 0.05 }],
      [0.86, { grip: [-0.12, 0.96, 0.0], aim: [0.03, 0.0, 0.48], Ttt: 1, bx: 0.14, px: 0.05, hz: -0.06, by: -0.14, nx: 0.14, hy: -0.04 }],
    ],
  }),
  act('hay', 'הופכים חציר בקלשון', 'field', 2.8, {
    tags: ['garden', 'work'],
    holds: [{ what: 'fork', hand: 'R' }],
    hits: [0.24, 0.7],
    base: { ...stance, ...held },
    keys: [
      [0, { grip: [-0.14, 0.92, 0.0], aim: [0.0, 0.35, 0.7], bx: 0.16, px: 0.06, by: -0.1, hy: -0.04, nx: 0.12 }],
      [0.24, { grip: [-0.1, 0.72, 0.1], aim: [0.02, 0.05, 0.92], bx: 0.44, px: 0.22, hy: -0.12, hz: -0.02, by: 0.05, nx: -0.05 }],
      [0.34, { grip: [-0.12, 0.64, 0.02], aim: [0.02, 0.14, 0.94], bx: 0.46, px: 0.24, hy: -0.13, nx: -0.08 }],
      [0.56, { grip: [-0.12, 0.9, 0.04], aim: [0.15, 1.2, 0.86], bx: 0.02, px: 0, hy: -0.03, by: 0.12, nx: -0.12 }],
      [0.7, { grip: [-0.02, 1.02, 0.14], aim: [0.62, 1.35, 0.72], bx: 0.0, by: 0.42, py: 0.1, nx: -0.1, ny: 0.15 }],
      [0.8, { grip: [-0.05, 0.98, 0.12], aim: [0.62, 0.95, 0.74], by: 0.36, ny: 0.1 }],
    ],
  }),
  act('sow', 'זורעים', 'field', 1.9, {
    tags: ['garden'],
    holds: [{ what: 'seedbag', hand: 'L' }],
    hits: [0.62],
    base: { Lfw: 0.25, Lout: 0.12, Lel: 1.2, Lwt: 1.2, Lfi: 1.25, bx: 0.05 },
    upper: { arms: 'both', back: 0.9 },
    keys: [
      [0, { R: ['chest', -0.42, -0.62, 0.5], Rfi: 0.6, by: 0.14, nx: 0.22, Rwt: 0.7 }],
      [0.18, { R: ['chest', -0.44, -0.72, 0.5], Rfi: 1.3, by: 0.18, nx: 0.25, bx: 0.08 }],
      [0.4, { R: ['chest', -0.42, -0.4, 0.42], Rfi: 1.35, by: 0.24, nx: 0.05, Rwt: 0.4 }],
      [0.64, { R: ['chest', 0.62, -0.3, 0.72], Rfi: 0.3, by: -0.2, nx: 0, bx: 0.02, Rwt: -0.8 }],
      [0.76, { R: ['chest', 0.86, -0.34, 0.3], Rfi: 0.05, by: -0.26, Rwt: -0.7 }],
    ],
  }),
  act('plant', 'שותלים שתיל', 'field', 4.6, {
    tags: ['garden'],
    rest: 'kneel',
    base: { bx: 0.4, px: 0.2, nx: 0.12, Lfi: 0.4, Rfi: 0.5 },
    hits: [0.62, 0.74],
    keys: [
      // a hole by hand, the plant in, the soil pressed round it
      [0, { L: ['room', -0.03, 0.165, 0.34], R: ['room', -0.03, 0.165, 0.34], Lfi: 0.9, Rfi: 0.9, bx: 0.42 }],
      [0.12, { L: ['room', 0.1, 0.095, 0.32], R: ['room', 0.1, 0.095, 0.32] }],
      [0.24, { L: ['room', -0.03, 0.125, 0.36], R: ['room', -0.03, 0.125, 0.36] }],
      [0.34, { L: ['room', 0.12, 0.095, 0.32], R: ['room', 0.12, 0.095, 0.32] }],
      [0.46, { L: ['room', 0.1, 0.105, 0.34], R: ['room', 0.28, 0.165, 0.5], Rfi: 1.2, by: -0.12 }],
      [0.58, { L: ['room', 0.05, 0.125, 0.35], R: ['room', -0.02, 0.215, 0.34], Rfi: 1.0, by: 0 }],
      [0.68, { L: ['room', 0.07, 0.105, 0.35], R: ['room', 0.07, 0.105, 0.35], Lfi: 0.3, Rfi: 0.3, bx: 0.46 }],
      [0.76, { L: ['room', 0.05, 0.145, 0.35], R: ['room', 0.05, 0.145, 0.35], bx: 0.4 }],
      [0.84, { L: ['room', 0.06, 0.095, 0.37], R: ['room', 0.06, 0.095, 0.32], bx: 0.46 }],
      [0.93, { L: ['room', 0.05, 0.165, 0.34], R: ['room', 0.05, 0.165, 0.34] }],
    ],
  }),
  act('dig-low', 'חופרים בכף שתילה', 'field', 2.2, {
    tags: ['garden'],
    rest: 'kneel',
    holds: [{ what: 'trowel', hand: 'R' }],
    hits: [0.36],
    base: { bx: 0.4, px: 0.2, nx: 0.1, L: ['thigh', 0, 0.8, 0.012], Lwt: 1.1, Lfi: 0.4, Rfi: 1.25, Ttw: 1 },
    keys: [
      [0, { grip: [-0.14, 0.4, 0.38], aim: [-0.04, 0.16, 0.52], bx: 0.36 }],
      [0.36, { grip: [-0.14, 0.27, 0.38], aim: [-0.02, 0.0, 0.5], bx: 0.44, by: 0.05 }],
      [0.52, { grip: [-0.14, 0.23, 0.33], aim: [-0.02, 0.05, 0.51], bx: 0.44 }],
      [0.68, { grip: [-0.17, 0.36, 0.38], aim: [-0.14, 0.2, 0.6], bx: 0.38, by: -0.06, Rwt: -0.4 }],
      [0.8, { grip: [-0.22, 0.34, 0.39], aim: [-0.3, 0.14, 0.55], by: -0.1 }],
    ],
  }),
  act('prune', 'גוזמים', 'field', 2.6, {
    tags: ['garden'],
    holds: [{ what: 'shears', hand: 'R' }],
    hits: [0.36, 0.52],
    base: { ...stance, L: ['room', 0.1, 1.24, 0.46], Lpalm: [-0.4, 0, 1], Lfi: 0.7, Rfi: 1.2, Ttw: 1, bx: 0.06, nx: -0.02 },
    keys: [
      [0, { grip: [-0.14, 1.12, 0.3], aim: [-0.08, 1.24, 0.46], ny: 0.0, L: ['room', 0.1, 1.24, 0.46] }],
      [0.26, { grip: [-0.08, 1.18, 0.34], aim: [0.02, 1.27, 0.5], Rfi: 0.7, bx: 0.1, nx: 0.05 }],
      [0.36, { Rfi: 1.35 }],
      [0.44, { Rfi: 0.7 }],
      [0.52, { grip: [-0.06, 1.2, 0.35], aim: [0.04, 1.28, 0.51], Rfi: 1.35 }],
      [0.7, { grip: [-0.2, 1.08, 0.28], aim: [-0.14, 1.18, 0.44], Rfi: 1.0, bx: 0.02, ny: -0.12, L: ['room', 0.16, 1.12, 0.42], Lfi: 0.9 }],
      [0.86, { L: ['room', 0.04, 1.3, 0.44], Lfi: 0.4 }],
    ],
  }),
  act('hose', 'משקים בצינור', 'field', 4.4, {
    tags: ['garden'],
    holds: [{ what: 'hose', hand: 'R' }],
    upper: { arms: 'both', back: 0.7 },
    base: { R: ['room', 0.17, 0.965, 0.34], Rthumb: [0, 1, 0.2], Rfi: 1.25, L: ['body', 1.3, 0.17, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9, bx: -0.02, nx: 0.14 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.Rx += 0.09 * s
      p.by -= 0.16 * s
      p.ny -= 0.2 * s
    },
  }),
  act('water', 'משקים במשפך', 'field', 4, {
    tags: ['garden'],
    holds: [{ what: 'can', hand: 'R' }],
    upper: { arms: 'R', back: 0.6 },
    base: { R: ['chest', 0.02, -0.78, 0.58], Rfi: 1.25, Rwt: 0.1, Rthumb: [0, 0, 1], Rdw: 1, bx: 0.1, bz: 0.05, nx: 0.24, hx: 0.01, Lout: 0.24, Lfw: -0.08, Lel: 0.35, Ttl: 0.55 },
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.Rx += 0.24 * s
      p.Rz += 0.09 * Math.cos(c.u * TAU * 2)
      p.by -= 0.12 * s
      p.ny -= 0.1 * s
      p.hx -= 0.02 * s
      p.Ttl += 0.08 * Math.sin(c.t * 2.3)
    },
  }),
  act('pick-high', 'קוטפים מהעץ', 'field', 3.6, {
    tags: ['garden'],
    holds: [{ what: 'basket', hand: 'L' }],
    hits: [0.4],
    base: { Lfw: 0.15, Lout: 0.12, Lel: 1.15, Lwt: 1.3, Lfi: 1.25, FLz: 0.06 },
    keys: [
      [0, { R: ['room', 0.02, 0.98, 0.34], Rfi: 0.5, bx: 0.08, nx: 0.24, by: 0.2, hy: 0, FRp: 0, FLp: 0, Rwt: 0.4, ny: 0.15 }],
      [0.24, { R: ['room', 0.14, 1.66, 0.42], Rfi: 0.15, bx: -0.1, nx: -0.42, by: -0.1, bz: 0.07, hy: 0.02, FRp: 0.3, FLp: 0.1, Rwt: 0.0, ny: -0.1, hz: 0.03 }],
      [0.34, { R: ['room', 0.13, 1.72, 0.43], Rfi: 1.0, FRp: 0.38, FLp: 0.14, hy: 0.03, bz: 0.08, bx: -0.1, nx: -0.42, Rwt: 0.2 }],
      [0.4, { R: ['room', 0.15, 1.7, 0.4], Rfi: 1.1, Rwt: 1.0, hy: 0.025 }],
      [0.5, { R: ['room', 0.13, 1.5, 0.36], FRp: 0.1, FLp: 0, hy: 0, bx: -0.02, nx: -0.15 }],
      [0.74, { R: ['room', -0.12, 1.02, 0.3], Rfi: 1.0, bx: 0.1, by: 0.26, nx: 0.28, bz: 0, FRp: 0, Rwt: 0.5, ny: 0.2, hz: 0 }],
      [0.84, { R: ['room', -0.14, 0.93, 0.28], Rfi: 0.25, by: 0.28, bx: 0.12, nx: 0.3 }],
    ],
  }),
  act('pick-low', 'קוטפים מהערוגה', 'field', 3.2, {
    tags: ['garden'],
    rest: 'squat',
    hits: [0.36],
    base: { bx: 0.2, px: 0.05, nx: 0, L: ['room', 0.2, 0.46, 0.44], Lwt: 0.8, Lfi: 0.5 },
    keys: [
      [0, { R: ['room', 0.16, 0.44, 0.46], Rfi: 0.4, by: -0.1, nx: 0.1 }],
      [0.26, { R: ['room', 0.05, 0.1, 0.44], Rfi: 0.2, by: 0.06, bx: 0.3, nx: 0.06 }],
      [0.36, { R: ['room', 0.04, 0.08, 0.45], Rfi: 1.1, Rwt: 0.3 }],
      [0.44, { R: ['room', 0.06, 0.12, 0.42], Rfi: 1.15, Rwt: 1.0 }],
      [0.72, { R: ['room', 0.3, 0.52, 0.42], Rfi: 1.0, by: -0.2, bx: 0.2, ny: -0.2, nx: 0.2 }],
      [0.82, { R: ['room', 0.34, 0.46, 0.44], Rfi: 0.2, ny: -0.2, nx: 0.2 }],
      [0.94, { ny: 0 }],
    ],
  }),
  act('pull-weed', 'עוקרים עשב', 'field', 2.6, {
    tags: ['garden'],
    hits: [0.44],
    base: { ...stance, FLz: 0.06, FRz: 0.0, FLx: 0.08, FRx: 0.08, Lfi: 1.2, Rfi: 1.2 },
    keys: [
      [0, { L: ['room', -0.02, 0.34, 0.42], R: ['room', -0.02, 0.32, 0.4], by: 0, bx: 0.75, px: 0.5, hy: -0.2, hz: -0.16, nx: -0.1 }],
      [0.18, { L: ['room', 0.0, 0.14, 0.38], R: ['room', 0.0, 0.12, 0.36], bx: 0.85, px: 0.56, hy: -0.26, hz: -0.18, nx: -0.1 }],
      [0.38, { L: ['room', 0.0, 0.2, 0.34], R: ['room', 0.0, 0.18, 0.32], bx: 0.72, px: 0.5, hy: -0.2, hz: -0.23 }],
      // (it gives: up with the whole back, the hands no sooner than the shoulders)
      [0.45, { L: ['room', 0.0, 0.4, 0.33], R: ['room', 0.0, 0.38, 0.31], by: 0, bx: 0.6, px: 0.4, hy: -0.16, hz: -0.2 }],
      [0.55, { L: ['room', 0.0, 0.8, 0.3], R: ['room', 0.02, 0.76, 0.3], bx: 0.2, px: 0.1, hy: -0.06, hz: -0.1, nx: 0.1 }],
      [0.68, { L: ['room', 0.12, 0.78, 0.3], R: ['room', 0.4, 0.76, 0.16], bx: 0.18, px: 0.06, by: -0.35, hy: -0.03, hz: -0.02, ny: -0.2 }],
      [0.8, { L: ['room', 0.06, 0.62, 0.34], R: ['room', 0.3, 0.6, 0.2], by: -0.2, bx: 0.35 }],
    ],
  }),
]
const CRAFT: Act[] = [
  act('chop', 'חוטבים עצים', 'craft', 2.4, {
    tags: ['work'],
    holds: [{ what: 'axe', hand: 'R' }],
    hits: [0.53],
    base: { ...held, FLx: 0.1, FRx: 0.1, FLt: 0.25, FRt: 0.25, FLz: 0.05, FRz: 0.05 },
    keys: [
      [0, { grip: [-0.02, 0.8, 0.28], aim: [0.02, 0.62, 0.74], bx: 0.28, px: 0.14, nx: 0.05, hy: -0.07, hz: -0.04 }],
      [0.2, { grip: [-0.1, 1.2, 0.3], aim: [-0.2, 1.62, 0.3], bx: 0.02, px: 0, nx: 0.05, hy: -0.02, hz: 0, by: -0.15 }],
      [0.34, { grip: [-0.06, 1.62, 0.2], aim: [-0.08, 1.74, -0.28], bx: -0.14, px: -0.04, nx: 0.12, hy: 0.0, hz: 0.03, by: -0.05 }],
      [0.4, { grip: [-0.05, 1.67, 0.22], aim: [-0.07, 1.88, -0.2], bx: -0.15, hz: 0.03, hy: 0.0 }],
      // (up over the head and then out in front: the axe goes round, not through)
      [0.45, { grip: [-0.05, 1.62, 0.32], aim: [-0.05, 2.0, 0.22], bx: -0.02, px: 0.04, hy: -0.02 }],
      [0.49, { grip: [-0.04, 1.28, 0.45], aim: [-0.01, 1.44, 0.88], bx: 0.2, px: 0.12, hy: -0.08 }],
      [0.53, { grip: [-0.03, 0.72, 0.38], aim: [0.02, 0.5, 0.84], bx: 0.4, px: 0.22, nx: -0.05, hy: -0.15, hz: -0.07, by: 0 }],
      [0.62, { grip: [-0.03, 0.73, 0.37], aim: [0.02, 0.51, 0.83], bx: 0.4, px: 0.22, hy: -0.14 }],
      [0.74, { grip: [-0.03, 0.82, 0.28], aim: [0.02, 0.56, 0.72], bx: 0.3, px: 0.15, hy: -0.08 }],
    ],
    play: (p, c) => {
      const up = 0.3 * big(c) * smooth(0.1, 0.34, c.u) * (1 - smooth(0.45, 0.5, c.u))
      p.Tgy += up
      p.Tay += 2.4 * up
    },
  }),
  act('saw', 'מנסרים', 'craft', 1.1, {
    tags: ['fix'],
    holds: [{ what: 'saw', hand: 'R' }],
    hits: [0.5],
    base: { ...stance, L: ['room', 0.02, 0.8, 0.42], Lwt: 1.4, Lfi: 0.3, Rthumb: [0, 0.93, 0.36], Rfi: 1.3, Rsw: 0.25, bx: 0.32, px: 0.16, nx: 0.12, hy: -0.08, FLz: 0.22, FRz: -0.18 },
    keys: [
      [0, { R: ['room', 0.17, 0.98, 0.04], by: -0.2, hz: -0.03, nx: 0.12 }],
      [0.5, { R: ['room', 0.13, 0.86, 0.36], by: 0.06, hz: 0.03, nx: 0.16 }],
    ],
  }),
  act('hammer', 'דופקים בפטיש', 'craft', 0.95, {
    tags: ['fix'],
    holds: [{ what: 'hammer', hand: 'R' }],
    hits: [0.56],
    base: { ...held, FLz: 0.05, FRz: -0.05, L: ['room', -0.03, 0.88, 0.42], Lfi: 0.9, Lwt: 0.7, bx: 0.2, px: 0.08, nx: 0.22, Rsw: 0.2 },
    keys: [
      [0, { grip: [-0.13, 0.98, 0.36], aim: [-0.02, 0.94, 0.52], by: 0.02 }],
      [0.3, { grip: [-0.2, 1.18, 0.24], aim: [-0.22, 1.36, 0.16], by: -0.12, bx: 0.16 }],
      [0.4, { grip: [-0.2, 1.2, 0.24], aim: [-0.23, 1.36, 0.12], by: -0.13 }],
      [0.56, { grip: [-0.12, 0.93, 0.4], aim: [0.0, 0.88, 0.56], by: 0.05, bx: 0.22 }],
      [0.66, { grip: [-0.13, 0.96, 0.38], aim: [-0.02, 0.96, 0.54], by: 0.03 }],
    ],
  }),
  act('paint-wall', 'צובעים קיר', 'craft', 2.6, {
    tags: ['fix'],
    holds: [
      { what: 'paint', hand: 'R' },
      { what: 'bucket', hand: 'L' },
    ],
    base: { ...held, Lout: 0.16, Lel: 0.1, FLz: 0.08, FRz: -0.05, nx: -0.05, Rthumb: [0, 0.45, 0.9], Rtip: 1 },
    keys: [
      [0, { R: ['room', 0.12, 1.0, 0.46], bx: 0.12, nx: 0.12, hy: -0.02, bz: 0 }],
      [0.22, { R: ['room', 0.14, 1.56, 0.44], bx: -0.05, nx: -0.22, hy: 0, bz: 0.04 }],
      [0.44, { R: ['room', 0.16, 0.98, 0.46], bx: 0.13, nx: 0.12, hy: -0.03, bz: 0 }],
      [0.66, { R: ['room', 0.2, 1.52, 0.44], bx: -0.04, nx: -0.2, hy: 0, bz: 0.04 }],
      [0.86, { R: ['room', 0.24, 1.0, 0.44], bx: 0.12, nx: 0.12, bz: -0.03 }],
    ],
  }),
  act('paint', 'מציירים על כן', 'craft', 4.6, {
    tags: ['art'],
    holds: [{ what: 'paint', hand: 'R' }],
    base: { L: ['body', 0.5, 0.45, 0.14], Lwt: -1.3, Lfi: 0.5, Rthumb: [0, 0.15, 1], Rfi: 1.2, FLz: 0.05 },
    keys: [
      [0, { R: ['room', 0.05, 1.2, 0.42], bx: 0.04, nx: 0.05, nz: 0, hz: 0.01 }],
      [0.1, { R: ['room', -0.06, 1.26, 0.43] }],
      [0.18, { R: ['room', 0.06, 1.22, 0.43] }],
      [0.28, { R: ['room', -0.05, 1.18, 0.42] }],
      [0.4, { R: ['chest', 0.1, -0.5, 0.5], bx: -0.07, nx: 0.02, nz: 0.14, hz: -0.03 }],
      [0.6, { R: ['chest', 0.1, -0.52, 0.5], bx: -0.07, nz: 0.12, hz: -0.03 }],
      [0.72, { R: ['room', 0.1, 1.32, 0.42], bx: 0.04, nx: 0.0, nz: 0, hz: 0.01 }],
      [0.86, { R: ['room', 0.0, 1.34, 0.43] }],
    ],
  }),
  act('fish', 'דגים בחכה', 'craft', 6, {
    tags: ['nature'],
    holds: [{ what: 'rod', hand: 'R' }],
    base: { ...held, FLz: 0.08, FRz: -0.04, FLt: 0.25, FRt: 0.3, hy: -0.01, nx: 0.12 },
    keys: [
      [0, { grip: [-0.1, 0.98, 0.3], aim: [0.02, 1.52, 1.6], bx: 0.02, hz: 0 }],
      [0.3, { grip: [-0.1, 0.97, 0.31], aim: [0.05, 1.46, 1.6], bx: 0.04 }],
      [0.6, { grip: [-0.1, 0.99, 0.29], aim: [0.0, 1.56, 1.6], bx: 0.0 }],
      [0.68, { grip: [-0.1, 1.03, 0.25], aim: [0.0, 1.85, 1.5], bx: -0.05, hz: -0.02 }],
      [0.76, { grip: [-0.1, 0.98, 0.3], aim: [0.02, 1.5, 1.6], bx: 0.02, hz: 0 }],
    ],
  }),
  act('net', 'תופסים דג ברשת', 'craft', 3.4, {
    tags: ['nature'],
    holds: [{ what: 'net', hand: 'R' }],
    hits: [0.4],
    base: { ...held, ...stance, FLz: 0.16, FRz: -0.12 },
    keys: [
      [0, { grip: [-0.05, 0.98, 0.46], aim: [0.12, 1.1, 1.18], bx: 0.1, hy: -0.02 }],
      [0.26, { grip: [-0.12, 0.94, 0.38], aim: [0.2, 0.42, 1.08], bx: 0.28, px: 0.1, hy: -0.07, by: 0.1 }],
      [0.42, { grip: [-0.12, 0.84, 0.44], aim: [0.1, 0.06, 1.02], bx: 0.4, px: 0.18, hy: -0.12, by: 0.02 }],
      [0.56, { grip: [-0.14, 0.86, 0.44], aim: [-0.08, 0.3, 1.1], bx: 0.34, px: 0.14, hy: -0.1, by: -0.08 }],
      [0.74, { grip: [-0.12, 1.06, 0.38], aim: [0.0, 1.32, 1.02], bx: -0.02, px: 0, hy: -0.01, nx: -0.05, by: 0 }],
      [0.88, { grip: [-0.12, 1.04, 0.4], aim: [0.0, 1.26, 1.04], nx: 0.04 }],
    ],
  }),
  act('cast', 'משליכים חכה', 'craft', 2.6, {
    tags: ['nature'],
    loop: false,
    next: 'fish',
    holds: [{ what: 'rod', hand: 'R' }],
    hits: [0.6],
    base: { ...held, FLz: 0.14, FRz: -0.1, FRt: 0.4 },
    keys: [
      [0, { grip: [-0.1, 0.98, 0.3], aim: [0.02, 1.5, 1.6], bx: 0.02, hz: 0, by: 0 }],
      [0.32, { grip: [-0.16, 1.3, 0.14], aim: [-0.35, 2.5, -0.9], bx: -0.1, hz: -0.05, by: -0.25, hy: -0.02 }],
      [0.44, { grip: [-0.16, 1.32, 0.12], aim: [-0.36, 2.3, -1.1], bx: -0.12, hz: -0.05, by: -0.28 }],
      [0.6, { grip: [-0.08, 1.12, 0.42], aim: [0.0, 1.75, 1.7], bx: 0.16, hz: 0.05, by: 0.1, hy: -0.03 }],
      [0.72, { grip: [-0.08, 1.02, 0.38], aim: [0.0, 1.2, 1.7], bx: 0.12, hz: 0.04 }],
      [1, { grip: [-0.1, 0.98, 0.3], aim: [0.02, 1.52, 1.6], bx: 0.02, hz: 0, by: 0, hy: 0 }],
    ],
  }),
]
const ANIMALS: Act[] = [
  act('feed', 'מאכילים תרנגולות', 'animals', 2.3, {
    tags: ['animals'],
    holds: [{ what: 'bucket', hand: 'L' }],
    hits: [0.62],
    base: { Lfw: 0.35, Lout: 0.12, Lel: 1.15, Lwt: 1.2, Lfi: 1.25, nx: 0.25, FLz: 0.08 },
    keys: [
      [0, { R: ['room', -0.06, 0.98, 0.32], Rfi: 0.5, by: 0.16, bx: 0.1, nx: 0.3 }],
      [0.2, { R: ['room', -0.08, 0.9, 0.32], Rfi: 1.3, by: 0.2, bx: 0.14 }],
      [0.42, { R: ['room', 0.06, 1.05, 0.28], Rfi: 1.35, by: 0.05, bx: 0.08, Rwt: 0.2 }],
      [0.62, { R: ['room', 0.26, 0.9, 0.54], Rfi: 0.15, by: -0.2, bx: 0.2, Rwt: -0.4, nx: 0.24 }],
      [0.74, { R: ['room', 0.34, 0.88, 0.48], Rfi: 0.1, by: -0.24, Rwt: -0.2 }],
    ],
  }),
  act('milk', 'חולבים', 'animals', 1.05, {
    tags: ['animals'],
    rest: 'chair',
    seat: 0.3,
    on: 'stool',
    hits: [0.25, 0.75],
    vary: 0.05,
    base: { bx: 0.24, px: 0.1, nx: -0.16, ny: 0.25, Lwt: 0.1, Rwt: 0.1, FLx: 0.12, FRx: 0.12, FLkn: 0.25, FRkn: 0.25, FLz: -0.02, FRz: -0.02 },
    play: (p, c) => {
      // one hand squeezes down while the other goes up for the next
      const a = Math.sin(c.u * TAU)
      p.Lw = p.Rw = 1
      p.Ls = p.Rs = 1
      p.Lx = p.Rx = -0.08
      p.Lx = 0.06
      p.Rx = 0.06
      p.Lz = p.Rz = 0.26
      p.Ly = 0.5 - 0.05 * a
      p.Ry = 0.5 + 0.05 * a
      p.Lfi = 0.8 + 0.6 * smooth(-0.3, 0.6, a)
      p.Rfi = 0.8 + 0.6 * smooth(-0.3, 0.6, -a)
      p.bz = 0.012 * a
    },
  }),
  act('groom', 'מברישים בהמה', 'animals', 2, {
    tags: ['animals', 'clean'],
    holds: [{ what: 'brush', hand: 'R' }],
    base: { ...stance, L: ['room', 0.1, 1.12, 0.44], Lpalm: [0, -0.2, 1], Lfi: 0.1, Rpalm: [0, 0, 1], Rfi: 0.6, hy: -0.02, nx: 0.08 },
    keys: [
      [0, { R: ['room', 0.02, 1.22, 0.45], by: 0.08, bx: 0.08, hx: 0.02 }],
      [0.08, { R: ['room', 0.05, 1.2, 0.47] }],
      [0.5, { R: ['room', 0.42, 0.95, 0.42], by: -0.18, bx: 0.14, hx: -0.04 }],
      [0.62, { R: ['room', 0.42, 1.04, 0.32], by: -0.16 }],
      [0.86, { R: ['room', 0.1, 1.24, 0.36], by: 0.04, bx: 0.07 }],
    ],
  }),
  act('pet', 'מלטפים חיה', 'animals', 2.4, {
    tags: ['animals'],
    base: { FLz: 0.08, FRz: -0.05, Rwt: 1.4, Rfi: 0.15, bx: 0.22, px: 0.1, nx: 0.2, hy: -0.03, L: ['thigh', 0, 0.55, 0.01], Lwt: 1.1 },
    mood: 'happy',
    keys: [
      [0, { R: ['room', 0.0, 0.92, 0.62], by: 0.1, nz: 0.05 }],
      [0.5, { R: ['room', 0.1, 0.86, 0.36], by: -0.08, nz: 0.12 }],
      [0.64, { R: ['room', 0.09, 0.95, 0.4] }],
      [0.86, { R: ['room', 0.02, 0.98, 0.58], by: 0.06 }],
    ],
  }),
  act('pet-low', 'מלטפים חיה קטנה', 'animals', 2.2, {
    tags: ['animals'],
    rest: 'squat',
    mood: 'happy',
    base: { Rwt: 1.4, Rfi: 0.15, bx: 0.15, nx: 0.1, L: ['room', 0.2, 0.46, 0.44], Lwt: 0.8, Lfi: 0.5 },
    keys: [
      [0, { R: ['room', 0.0, 0.34, 0.62], by: 0.06, nz: 0.06 }],
      [0.5, { R: ['room', 0.08, 0.3, 0.44], by: -0.06, nz: 0.12 }],
      [0.64, { R: ['room', 0.07, 0.38, 0.46] }],
      [0.86, { R: ['room', 0.02, 0.4, 0.58], by: 0.04 }],
    ],
  }),
]
const HOME: Act[] = [
  act('sweep', 'מטאטאים', 'home', 1.5, {
    tags: ['clean'],
    holds: [{ what: 'broom', hand: 'R' }],
    hits: [0.3],
    base: { ...held, FLz: 0.1, FRz: -0.06, FRt: 0.35, nx: 0.2, bx: 0.12, Ttt: 1 },
    keys: [
      [0, { grip: [-0.06, 1.12, 0.2], aim: [-0.42, 0.0, 0.5], by: -0.16, bz: 0.0, hx: -0.02, ny: 0.05 }],
      [0.5, { grip: [-0.1, 1.1, 0.24], aim: [0.4, 0.0, 0.62], by: 0.16, bz: 0.03, hx: 0.03, ny: -0.05 }],
      [0.62, { grip: [-0.1, 1.13, 0.23], aim: [0.38, 0.09, 0.6], Ttt: 0.5, by: 0.14 }],
      [0.84, { grip: [-0.08, 1.14, 0.2], aim: [-0.25, 0.1, 0.52], Ttt: 0.5, by: -0.08 }],
      [0.96, { Ttt: 1 }],
    ],
    play: (p, c) => {
      p.Tgz += 0.25 * big(c)
      p.Tgy -= 0.3 * big(c)
      p.Taz += 0.25 * big(c)
    },
  }),
  act('stir', 'מערבבים בסיר', 'home', 1.7, {
    tags: ['cook'],
    holds: [{ what: 'spoon', hand: 'R' }],
    needs: { fam: 'stove', at: 'stand' },
    // (the pot stands on the stove: the other hand at its side, the spoon's bowl in it, a hand over its edge)
    base: { Lfi: 1.1, Rfi: 1.25, L: ['room', 0.1, 0.06, 0.035], Lwt: 1.0, bx: 0.12, nx: 0.25, Rsw: 0.35, Ttw: 1 },
    play: (p, c) => {
      const [s, k] = [Math.sin(c.u * TAU), Math.cos(c.u * TAU)]
      p.Tgx = -0.05 + 0.045 * s
      p.Tgy = 0.2
      p.Tgz = 0.075 + 0.04 * k
      p.Tax = -0.0 + 0.07 * s
      p.Tay = 0.03
      p.Taz = 0.115 + 0.06 * k
      p.by = 0.03 * s
      atEdge(p, c)
    },
  }),
  act('taste', 'טועמים', 'home', 3.4, {
    tags: ['cook', 'food'],
    loop: false,
    next: 'stir',
    holds: [{ what: 'spoon', hand: 'R' }],
    base: { L: ['room', 0.1, 1.0, 0.36], Lwt: 1.0, Lfi: 1.1, Rfi: 1.25, bx: 0.12 },
    keys: [
      [0, { grip: [-0.05, 1.14, 0.4], aim: [0.0, 0.92, 0.44], nx: 0.25 }],
      [0.3, { grip: [-0.24, 1.38, 0.34], aim: [-0.03, 1.46, 0.23], nx: 0.12, bx: 0.1 }],
      [0.46, { grip: [-0.23, 1.44, 0.28], aim: [-0.02, 1.49, 0.17], nx: 0.05, bx: 0.08 }],
      [0.6, { grip: [-0.24, 1.36, 0.36], aim: [-0.04, 1.42, 0.36], nx: -0.1, nz: 0.12, bx: 0 }],
      [0.76, { grip: [-0.2, 1.24, 0.38], aim: [-0.02, 1.2, 0.5], nx: 0.12, nz: 0.08 }],
      [1, { grip: [-0.05, 1.14, 0.4], aim: [0.0, 0.92, 0.44], nx: 0.25, nz: 0, bx: 0.12 }],
    ],
    play: (p, c) => {
      const at = big(c) * smooth(0.1, 0.4, c.u) * (1 - smooth(0.5, 0.7, c.u))
      p.Tgy += 0.04 * at
      p.Tay += 0.04 * at
      p.Tgz += 0.13 * at
      p.Taz += 0.13 * at
    },
  }),
  act('fry', 'מטגנים ומקפיצים', 'home', 2.4, {
    tags: ['cook'],
    holds: [{ what: 'pan', hand: 'R' }],
    hits: [0.5],
    base: { L: ['body', 1.3, 0.2, 0.012], Lsw: 0.5, Lwt: 1.1, Lwf: 0.75, Lfi: 0.9, Rthumb: [-0.55, 0.05, 1], Rfi: 1.25, Rsw: 0.35, nx: 0.2, FLz: 0.05 },
    keys: [
      [0, { R: ['room', 0.08, 1.0, 0.36], bx: 0.08 }],
      [0.4, { R: ['room', 0.08, 0.96, 0.42], Rthumb: [-0.55, -0.1, 1], bx: 0.12, hy: -0.02 }],
      [0.5, { R: ['room', 0.08, 1.1, 0.34], Rthumb: [-0.5, 0.4, 1], bx: 0.02, hy: 0.005, nx: 0.05 }],
      [0.64, { R: ['room', 0.08, 0.98, 0.37], Rthumb: [-0.55, 0, 1], bx: 0.09, hy: -0.015 }],
      [0.76, { R: ['room', 0.08, 1.0, 0.36], Rthumb: [-0.55, 0.05, 1], nx: 0.2, hy: 0 }],
    ],
  }),
  act('knead', 'לשים בצק', 'home', 1.5, {
    tags: ['cook'],
    holds: [{ what: 'dough', hand: 'both' }],
    hits: [0.34],
    needs: { fam: 'stove', at: 'stand' },
    base: { FLz: 0.1, FRz: -0.1, Lpalm: [-0.5, -1, 0.1], Rpalm: [0.5, -1, 0.1], Lfi: 0.35, Rfi: 0.35, nx: 0.2 },
    // (the dough lies on the top: the hands a little over its edge, and pressed down and on into it)
    keys: [
      [0, { L: ['room', 0.085, 0.065, 0.015], R: ['room', 0.085, 0.065, 0.015], bx: 0.14, px: 0.04, hz: -0.03, hy: -0.01, Lfi: 0.7, Rfi: 0.7 }],
      [0.36, { L: ['room', 0.08, 0.02, 0.135], R: ['room', 0.08, 0.02, 0.135], bx: 0.3, px: 0.12, hz: 0.05, hy: -0.03, Lfi: 0.25, Rfi: 0.25, by: 0 }],
      [0.48, { L: ['room', 0.08, 0.025, 0.135], R: ['room', 0.08, 0.025, 0.135], bx: 0.28, hz: 0.045 }],
      [0.7, { L: ['room', 0.09, 0.07, 0.105], R: ['room', 0.085, 0.055, 0.055], by: 0.08, bx: 0.18, Lfi: 0.7 }],
      [0.88, { by: 0 }],
    ],
    play: atEdge,
  }),
  act('roll', 'מרדדים בצק', 'home', 1.6, {
    tags: ['cook'],
    holds: [{ what: 'pin', hand: 'both' }],
    base: { FLz: 0.1, FRz: -0.1, Lthumb: [-1, 0, 0.12], Rthumb: [1, 0, 0.12], Lfi: 1.2, Rfi: 1.2, nx: 0.2, Ttw: 1 },
    keys: [
      [0, { grip: [0, 0.93, 0.32], aim: [0, 0.93, 0.8], bx: 0.14, px: 0.05, hz: -0.03 }],
      [0.5, { grip: [0, 0.93, 0.54], aim: [0.03, 0.93, 0.9], bx: 0.32, px: 0.12, hz: 0.04 }],
    ],
  }),
  act('wipe-table', 'מנגבים שולחן', 'home', 1.4, {
    tags: ['clean'],
    holds: [{ what: 'rag', hand: 'R' }],
    base: { FLz: 0.08, FRz: -0.05, L: ['room', 0.06, 0.8, 0.3], Lwt: 1.4, Lwf: -0.5, Lfi: 0.15, Rpalm: [0, -1, 0], Rfi: 0.6, bx: 0.36, px: 0.16, nx: 0.05, hz: -0.05, Rw: 1, Rs: 1 },
    play: (p, c) => {
      const [s, k] = [Math.sin(c.u * TAU), Math.cos(c.u * TAU)]
      p.Rx = 0.12 + 0.17 * s + 0.05 * Math.sin(c.t * 0.9)
      p.Ry = 0.825
      p.Rz = 0.48 + 0.09 * k
      p.by = -0.1 * s
      p.bz = -0.02 * s
    },
  }),
  act('wash', 'שוטפים ידיים', 'home', 1.6, {
    tags: ['wash', 'all'],
    ...atBasin(),
    // (under the tap, the one hand over the other and back)
    play: (p, c) => {
      const s = Math.sin(c.u * TAU)
      p.Lx += 0.03
      p.Ly -= 0.02 * s
      p.Ry += 0.025 * s
      p.Lz += 0.03 * s
      p.Rz -= 0.03 * s
      p.Rwt += 0.3 * s
      atEdge(p, c)
    },
  }),
  act('hang', 'תולים כביסה', 'home', 4.2, {
    tags: ['clean'],
    base: { Lwt: 0.1, Rwt: 0.1 },
    keys: [
      [0, { L: ['room', 0.02, 0.5, 0.42], R: ['room', 0.02, 0.5, 0.42], Lfi: 1.0, Rfi: 1.0, bx: 0.5, px: 0.36, hy: -0.18, hz: -0.12, nx: 0.05, FLp: 0, FRp: 0 }],
      [0.2, { L: ['room', 0.02, 1.0, 0.36], R: ['room', 0.02, 1.0, 0.36], Lfi: 1.2, Rfi: 1.2, bx: 0.05, px: 0.02, hy: 0, hz: 0 }],
      [0.36, { L: ['room', 0.12, 1.66, 0.4], R: ['room', 0.12, 1.66, 0.4], bx: -0.08, nx: -0.32, FLp: 0.15, FRp: 0.15 }],
      [0.5, { L: ['room', 0.12, 1.66, 0.4], R: ['room', 0.08, 1.7, 0.4], Rfi: 0.7, by: 0.05 }],
      [0.6, { L: ['room', 0.1, 1.7, 0.4], R: ['room', 0.12, 1.66, 0.4], Rfi: 1.2, Lfi: 0.7, by: -0.05 }],
      [0.72, { L: ['room', 0.14, 1.6, 0.4], R: ['room', 0.14, 1.6, 0.4], Lfi: 0.3, Rfi: 0.3, by: 0, nx: -0.25, bx: -0.05, FLp: 0, FRp: 0 }],
      [0.84, { L: ['room', 0.1, 1.0, 0.36], R: ['room', 0.1, 1.0, 0.36], bx: 0.12, nx: 0.1, px: 0.05, hy: -0.02, hz: -0.02 }],
    ],
  }),
  act('pour', 'מוזגים', 'home', 3.4, {
    tags: ['drink'],
    loop: false,
    holds: [
      { what: 'teapot', hand: 'R' },
      { what: 'cup', hand: 'L' },
    ],
    base: { L: ['room', -0.02, 0.98, 0.42], Lfi: 1.1, Lthumb: [0, 1, 0], Rfi: 1.25, Rthumb: [0, 1, 0], nx: 0.22, bx: 0.08 },
    keys: [
      [0, { R: ['room', 0.18, 1.04, 0.3], Ttl: 0, by: 0 }],
      [0.24, { R: ['room', 0.16, 1.2, 0.36], Ttl: 0, by: 0.05, Rsw: 0.3 }],
      [0.42, { R: ['room', 0.15, 1.21, 0.36], Ttl: 0.62, Rsw: 0.6, nx: 0.24 }],
      [0.66, { R: ['room', 0.15, 1.21, 0.36], Ttl: 0.75, Rsw: 0.65 }],
      [0.78, { R: ['room', 0.16, 1.2, 0.36], Ttl: 0, Rsw: 0.3 }],
      [1, { R: ['room', 0.18, 1.04, 0.3], by: 0, Rsw: 0, Ttl: 0 }],
    ],
  }),
]
export const WORK = [...FIELD, ...CRAFT, ...ANIMALS, ...HOME]
