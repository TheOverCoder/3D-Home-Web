import { act } from '../../motion/act'
import { smooth, TAU } from '../../motion/math'
import { IN, type Key, type Pose } from '../../motion/pose'
import { DOOR } from '../../tools/toilet'
import type { Pack } from '../pack'

// Pack 3: the queue and the door of the toilets (update-v1/behaviour/B-acts.md, section 4). Nobody is ever shown on a toilet
// or undressed: whoever goes in is behind the shut door. No piece of furniture is a booth, so the door is a thing by its
// handle (../../tools/toilet.ts, `boothdoor`): the hand is on it by itself, and the leaf goes where the hand does.

/** A step on the spot: `s` a wave from −1 to 1, over 0 the left foot is up. */
function steps(p: Pose, s: number, up: number, heel = 0.35) {
  for (const [f, k] of [
    ['L', s],
    ['R', -s],
  ] as const) {
    const q = Math.max(0, k)
    p[`F${f}y`] += up * q
    p[`F${f}p`] += heel * q
  }
}

/** The right hand's places in the room, both of a key's and the next one's, told anew: from the edge of what they stand before. */
function fromEdge(p: Pose, tell: (x: number, y: number, z: number) => readonly [number, number, number]) {
  if (p.Rs === IN.room) [p.Rx, p.Ry, p.Rz] = tell(p.Rx, p.Ry, p.Rz)
  if (p.Rs2 === IN.room) [p.Rx2, p.Ry2, p.Rz2] = tell(p.Rx2, p.Ry2, p.Rz2)
}

/** A hand on the booth's door, open by `a` (radians, 0: shut across them), whose hinges stay `x` past the body's middle on the
 *  other hand's side and `z` before it (own metres). `back`: they are out on this hand's side, and the door is behind. */
function atDoor(p: Pose, h: 'L' | 'R', x: number, z: number, a: number, back = false) {
  const long = DOOR.wide - DOOR.edge
  const s = back ? -1 : 1
  p[`${h}w`] = 1
  p[`${h}s`] = IN.room
  p[`${h}x`] = s * (long * Math.cos(a) - x)
  p[`${h}y`] = DOOR.handle
  p[`${h}z`] = z + long * Math.sin(a)
  // (the palm looks along the leaf to its hinges: so the leaf goes as they have it)
  p[`${h}dk`] = 2
  p[`${h}dw`] = 1
  p[`${h}dx`] = (h === 'R' ? s : -s) * Math.cos(a)
  p[`${h}dy`] = 0
  p[`${h}dz`] = -Math.sin(a)
}

/** Both fists held tight under the chin. */
const FISTS: Key = { L: ['chest', -0.2, 0.02, 0.42], R: ['chest', -0.2, -0.06, 0.42], Lthumb: [-0.5, 1, -0.2], Rthumb: [0.5, 1, -0.2], Lfi: 1.5, Rfi: 1.5, Lsw: -0.15, Rsw: -0.15 }
/** A knock: the fist back from the door, and on it. */
const KNOCKS = [0.1, 0.15, 0.2]
const HIP: Key['L'] = ['body', 1.25, 0.2, 0.012]
const BACK: Key = { L: ['body', 2.75, 0.1, 0.03], R: ['body', 2.75, 0.13, 0.05], Lwt: 0.9, Rwt: 0.9, Lsw: 0.1, Rsw: 0.1, Lfi: 0.7, Rfi: 0.9 }
const CHEST: Key['L'] = ['body', 0.1, 0.78, 0.02]

export const PACK: Pack = {
  acts: [
    act('wait-cross', 'מתאפקים', 'stand', 2.4, {
      tags: ['toilet', 'all'],
      mood: 'brave',
      // one leg tight across the other, both fists under the chin, and quick small bobs with a rest between them
      base: { ...FISTS, FRx: -0.2, FRz: 0.13, FRt: 0.05, FLx: -0.02, FLz: -0.04, FLt: 0.05, hy: -0.07, hz: -0.04, bx: 0.17, nx: -0.16 },
      play: (p, c) => {
        const b = Math.sin(c.u * TAU * 4) ** 2 * (0.45 + 0.55 * Math.sin(c.u * Math.PI) ** 2)
        const side = Math.sin(c.u * TAU)
        p.hy -= 0.045 * b
        p.bx += 0.07 * b
        p.nx -= 0.06 * b
        p.pz += 0.05 * side
        p.bz -= 0.08 * side
        p.nz += 0.14 * side
        p.Ly += 0.05 * b
        p.Ry += 0.05 * b
      },
    }),
    act('wait-dance', 'ריקוד התור', 'stand', 1.1, {
      tags: ['toilet', 'all', 'wild'],
      mood: 'brave',
      steps: true,
      vary: 0.04,
      base: {
        FLx: -0.02,
        FRx: -0.02,
        FLt: -0.06,
        FRt: -0.06,
        FLkn: -0.08,
        FRkn: -0.08,
        hy: -0.03,
        bx: 0.1,
        nx: -0.1,
        Lfw: 0.25,
        Rfw: 0.25,
        Lout: 0.3,
        Rout: 0.3,
        Lel: 1.5,
        Rel: 1.5,
        Lfi: 0.1,
        Rfi: 0.1,
      },
      play: (p, c) => {
        // foot to foot with the knees high; the hands flap, and the face stays to the door
        const s = Math.sin(c.u * TAU)
        steps(p, s, 0.15, 0.5)
        p.hx -= 0.085 * s
        p.pz -= 0.07 * s
        p.bz += 0.16 * s
        p.by += 0.22 * s
        p.ny -= 0.22 * s
        p.nz -= 0.08 * s
        p.Lout += 0.25 * s
        p.Rout -= 0.25 * s
        const flap = 0.35 * Math.sin(c.u * TAU * 3)
        p.Lel += flap
        p.Rel -= flap
      },
    }),
    act('knock-wait', 'דופקים ומחכים', 'stand', 7, {
      tags: ['toilet', 'all'],
      needs: { fam: 'wall', at: 'stand', far: 0.4 },
      steps: true,
      hits: KNOCKS,
      meets: [{ u: 0.15, hand: 'R', what: 'piece' }],
      keys: [
        // three knocks; an ear to it; a step back, and nobody knocked at all
        [0, { R: ['room', 0.1, 1.42, -0.125], Rpalm: [0.5, -0.4, -0.75], Rfi: 1.8, Rsw: 0.5, L: 0, bx: 0.08, by: 0.12, nx: 0, ny: 0, nz: 0, hz: 0 }],
        [0.24, { R: ['room', 0.1, 1.42, -0.125], Rpalm: [0.5, -0.4, -0.75], Rfi: 1.8, Rsw: 0.5, L: 0, bx: 0.08, by: 0.12, ny: 0, nz: 0, hz: 0 }],
        [0.33, { R: ['room', 0.32, 1.32, -0.03], Rpalm: [0, 0, 1], Rfi: 0.1, L: 0, bx: 0.36, by: 0.38, ny: 0.85, nz: -0.1, nx: -0.05, hz: 0.04 }],
        [0.52, { R: ['room', 0.32, 1.32, -0.03], Rpalm: [0, 0, 1], Rfi: 0.1, L: 0, bx: 0.38, by: 0.38, ny: 0.85, nz: -0.2, nx: -0.05, hz: 0.04 }],
        [0.66, { ...BACK, Rdw: 0, bx: -0.05, by: 0, ny: 0.1, nz: 0, nx: -0.05, hz: 0 }],
        [0.76, { ...BACK, Rdw: 0, bx: -0.06, ny: 0.45, nx: -0.22, nz: 0.08 }],
        [0.9, { ...BACK, Rdw: 0, bx: -0.05, ny: -0.1, nx: 0 }],
      ],
      play: (p, c) => {
        // (its places are told from the door: how far before the feet that is)
        const on = KNOCKS.reduce((q, u) => q + 0.075 * Math.max(0, 1 - Math.abs(c.u - u) / 0.02), c.front)
        fromEdge(p, (x, y, z) => [x, y, z + on])
        // (a foot at a time, back and later on again)
        for (const [f, a, b] of [
          ['L', 0.55, 0.9],
          ['R', 0.6, 0.95],
        ] as const) {
          const [out, home] = [smooth(a, a + 0.045, c.u), smooth(b, b + 0.045, c.u)]
          p[`F${f}z`] -= 0.2 * (out - home)
          for (const q of [out, home]) p[`F${f}y`] += q > 0 && q < 1 ? 0.0045 + 0.05 * Math.sin(Math.PI * q) : 0
        }
        p.hz -= 0.2 * (smooth(0.56, 0.66, c.u) - smooth(0.9, 0.99, c.u))
      },
    }),
    act('door-in', 'נכנסים וסוגרים', 'home', 4.5, {
      tags: ['toilet', 'all'],
      loop: false,
      holds: [{ what: 'boothdoor', hand: 'R' }],
      mood: 'happy',
      base: { Rfi: 1.2, Lfi: 0.4 },
      keys: [
        [0, { ny: -0.35, bx: 0.28, by: 0.4, bz: 0.14, hz: 0.03 }],
        [0.13, { ny: -0.8, bx: 0.28, by: 0.4 }],
        [0.27, { ny: -0.15, bx: 0.28, by: 0.4 }],
        [0.4, { ny: -0.35, nx: 0.05, bx: 0.26, by: 0.4, bz: 0.14, hz: 0.03 }],
        [0.52, { bx: 0.1, by: 0.25, ny: -0.2 }],
        [0.66, { bx: -0.02, by: 0, bz: 0, hz: -0.02, nx: 0, ny: 0 }],
        [1, { bx: 0, nx: 0, ny: 0 }],
      ],
      // (in already: a look to both sides, and the door comes to)
      play: (p, c) => atDoor(p, 'R', 0.34, 0.36, 0.75 * (1 - smooth(0.34, 0.66, c.u))),
    }),
    act('door-out', 'יוצאים בהקלה', 'home', 7, {
      tags: ['toilet', 'all'],
      loop: false,
      holds: [{ what: 'boothdoor', hand: 'R' }],
      mood: 'happy',
      base: { Rfi: 1.2, Lfi: 0.3 },
      keys: [
        // the door shut behind the back; in, and one long breath out; and the shirt is pulled straight
        [0, { L: 0, bx: 0.03, by: -0.2, nx: 0.05, ny: -0.3 }],
        [0.2, { L: 0, bx: 0.02, by: -0.25, nx: 0, ny: -0.1 }],
        [0.32, { L: CHEST, Lsw: 0.5, bx: -0.04, by: -0.1, nx: -0.05, ny: 0 }],
        [0.44, { L: CHEST, Lsw: 0.6, bx: -0.2, by: -0.1, nx: -0.24, hy: 0.008 }],
        [0.5, { L: CHEST, bx: -0.19, nx: -0.22, hy: 0.008 }],
        [0.66, { L: CHEST, Lsw: 0.3, bx: 0.12, by: -0.05, nx: 0.16, hy: -0.03 }],
        [0.75, { L: ['body', 0.3, 0.6, 0.03], Lsw: 0.4, bx: 0.02, nx: 0.3, hy: 0 }],
        [0.84, { L: ['body', 0.4, 0.12, 0.02], bx: -0.03, nx: 0.3 }],
        [0.95, { L: ['body', 0.7, 0.05, 0.03], bx: -0.06, by: 0, nx: -0.05 }],
      ],
      play: (p, c) => atDoor(p, 'R', 0.74, -0.38, 1.05 * (1 - smooth(0.04, 0.24, c.u)), true),
    }),
    act('flush', 'מורידים את המים', 'home', 5, {
      tags: ['toilet', 'all'],
      loop: false,
      needs: { fam: 'toilet', at: 'stand', far: 0.14 },
      hits: [0.42],
      base: { Rfi: 1.1, L: HIP, Lfi: 0.9, Lsw: 0.5, Lwt: 0.8 },
      keys: [
        [0, { R: 0, nx: 0.35, bx: 0.05 }],
        [0.26, { R: ['room', 0.36, 2.52, 1.36], bx: 0.18, nx: 0.05 }],
        [0.34, { R: ['room', 0.36, 2.52, 1.36], bx: 0.18, nx: 0.05, hy: 0 }],
        [0.42, { R: ['room', 0.36, 2.4, 1.36], bx: 0.24, nx: 0.12, hy: -0.03 }],
        [0.52, { R: ['room', 0.36, 2.52, 1.36], bx: 0.18, nx: 0.1, hy: 0 }],
        [0.7, { R: 0, bx: 0.1, nx: 0.42, nz: 0.12 }],
        [0.9, { R: 0, bx: 0, nx: 0.05, nz: 0 }],
      ],
      // (the chain hangs where it does, whoever stands there: told in the seat's own heights, from the piece's front edge)
      play: (p, c) => fromEdge(p, (x, y, z) => [x * c.rim, y * c.rim, z * c.rim + c.front]),
    }),
    act('air-out', 'מאווררים', 'feel', 6, {
      tags: ['toilet', 'all', 'wild'],
      mood: 'innocent',
      upper: { arms: 'both', back: 0.6 },
      keys: [
        // a hand before the nose, the head well back from it; then both behind the back, and the eyes on the sky
        [0, { R: ['head', 0.05, -0.01, 0.3], Rpalm: [0.3, 0, -1], Rfi: 0.05, Rsw: 0.5, L: 0, bx: -0.1, nx: -0.1, ny: 0.25, nz: 0.1 }],
        [0.42, { R: ['head', 0.05, -0.01, 0.3], Rpalm: [0.3, 0, -1], Rfi: 0.05, Rsw: 0.5, L: 0, bx: -0.12, nx: -0.08, ny: 0.35, nz: 0.12 }],
        [0.58, { ...BACK, bx: -0.05, nx: -0.12, ny: 0, nz: 0 }],
        [0.7, { ...BACK, bx: -0.06, nx: -0.32, ny: -0.6, nz: -0.1 }],
        [0.84, { ...BACK, bx: -0.06, nx: -0.32, ny: 0.5, nz: 0.1 }],
        [0.92, { R: ['body', 1.3, 0.35, 0.14], L: 0, bx: -0.08, nx: -0.2 }],
      ],
      play: (p, c) => {
        if (p.Rs === IN.head) {
          const w = Math.sin(c.u * TAU * 11) * (1 - smooth(0.4, 0.46, c.u))
          p.Rx += 0.13 * w
          p.Rwf += 0.3 * w
        }
      },
    }),
    act('paper-out', 'נגמר הנייר', 'home', 3.2, {
      tags: ['toilet', 'all'],
      holds: [
        { what: 'boothdoor', hand: 'R' },
        { what: 'emptyroll', hand: 'L' },
      ],
      talks: true,
      mood: 'surprise',
      // (all of them behind the door but one arm)
      base: { Rfi: 1.2, L: ['room', 0.6, 1.3, 0.3], Lthumb: [0.15, 1, 0], Lfi: 0.9, Lsw: 0.2, bz: 0.08, bx: -0.1, hz: -0.03, by: -0.3, ny: 0.3, nz: 0.05 },
      play: (p, c) => {
        const w = Math.sin(c.u * TAU * 4) * Math.sin(c.u * Math.PI) ** 2
        p.Lx += 0.05 * Math.sin(c.u * Math.PI) ** 2
        p.Ly += 0.09 * w
        p.Ldx += 0.5 * w
        atDoor(p, 'R', 0.31, 0.37, 0.05 + 0.03 * Math.sin(c.u * TAU))
      },
    }),
    act('hurry', 'הליכה דחופה', 'go', 0.5, {
      tags: ['toilet', 'all'],
      mood: 'brave',
      steps: true,
      vary: 0.03,
      upper: { arms: 'both', back: 1 },
      base: {
        FLx: -0.03,
        FRx: -0.03,
        FLkn: -0.1,
        FRkn: -0.1,
        hy: -0.03,
        bx: 0.26,
        nx: -0.2,
        // (a hand on the belly, and the other one out before them: let me through!)
        L: ['body', -0.05, 0.12, 0.02],
        Lfi: 0.2,
        Lsw: 0.5,
        R: ['chest', 0.3, 0.02, 0.86],
        Rpalm: [0, 0.2, 1],
        Rfi: 0.05,
      },
      play: (p, c) => {
        const s = Math.sin(c.u * TAU)
        // (over a walk the feet are the walk's own; on the spot they patter)
        if (!c.walks) steps(p, s, 0.13, 0.5)
        p.pz -= 0.06 * s
        p.bz += 0.08 * s
        p.by += 0.12 * s
        p.ny -= 0.12 * s
        p.Rx += 0.03 * s
      },
    }),
    act('sink-odd', 'טעות בכיור', 'stand', 8, {
      tags: ['toilet', 'wild', 'tipsy'],
      from: 18,
      mood: 'whistle',
      // a joke of how one stands: dressed, to the wall, one hand on it and one behind the head, and a look over each shoulder
      needs: { fam: 'wall', at: 'stand', far: 0.56 },
      base: { L: ['room', 0.28, 1.5, -0.025], Lpalm: [0, 0, 1], Lfi: 0.05, Lsw: 0.1, R: ['head', 0.09, 0.05, -0.12], Rsw: 1.6, Rfi: 0.4, bx: 0.08, FLx: 0.04, FRx: 0.04, FLt: 0.25, FRt: 0.25 },
      keys: [
        [0, { ny: 0, nx: -0.12, by: 0, bz: 0, pz: 0 }],
        [0.14, { ny: 0, nx: -0.2, by: 0, bz: 0.02, pz: -0.03 }],
        [0.27, { ny: 0.95, nx: 0.05, by: 0.32, bz: 0.02 }],
        [0.42, { ny: 0.95, nx: 0.02, by: 0.32, pz: 0 }],
        [0.56, { ny: -0.1, nx: -0.1, by: 0 }],
        [0.7, { ny: -0.95, nx: 0.05, by: -0.25, bz: -0.02, pz: 0.03 }],
        [0.86, { ny: -0.95, nx: 0.02, by: -0.25 }],
      ],
      meets: [{ u: 0.05, hand: 'L', what: 'piece' }],
      play: (p, c) => {
        p.Lz += c.front
      },
    }),
  ],
  carried: { boothdoor: 'carry-small', emptyroll: 'carry-small' },
  used: { boothdoor: 'door-in', emptyroll: 'paper-out' },
  faces: {
    brave: { smileL: 0.85, smileR: 0.8, browIn: 0.75, squint: 0.35, press: 0.2 },
    innocent: { browOut: 0.85, browIn: 0.3, round: 0.45, press: 0.2 },
    whistle: { round: 1, open: 0.08, browOut: 0.7 },
  },
}
