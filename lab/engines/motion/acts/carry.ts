import { act, type Act } from '../act'
import { TAU } from '../math'
import { toolSize } from '../../tools/kit'
import { IN, type Key, type Pose } from '../pose'
import type { Ctx } from '../act'

// Things in the hands on the way: all of these go over a walk, and over standing.

const both = { arms: 'both', back: 1 } as const
/** two hands round something in front, its middle so high and so far (in arms' lengths from the shoulders) */
const front = (x: number, y: number, z: number, o: Key = {}): Key => ({ L: ['chest', x, y, z], R: ['chest', x, y, z], Lthumb: [0, 1, 0.1], Rthumb: [0, 1, 0.1], Lfi: 1, Rfi: 1, ...o })
/** two hands down on a thing that stands on the ground before the feet. The hands are in the room from the first moment
 *  to the last of the way down: the mover bends back and knees for what is low by itself (`stretch`), and all at once if
 *  the hands were somewhere else until then. */
const DOWN: Key = { L: ['room', 0.12, 0.05, 0.28], R: ['room', 0.12, 0.05, 0.28], bx: 0.7, px: 0.45, hy: -0.22, hz: -0.18, nx: -0.12 }
/** upright with free hands, and hands on the way up: before the knees, not through them */
const HANG: Key = { L: 0, R: 0, bx: 0, px: 0, hy: 0, hz: 0, nx: 0 }
const HALF: Key = { L: ['room', 0.12, 0.6, 0.3], R: ['room', 0.12, 0.6, 0.3], bx: 0.38, px: 0.2, hy: -0.1, hz: -0.1 }
/** the same from the chest's side: bent so, what is before the chest is down by the feet */
const LAID: Key = { L: ['chest', 0, -0.3, 0.92], R: ['chest', 0, -0.3, 0.92], bx: 0.82, px: 0.5, hy: -0.17, hz: -0.22, nx: -0.12 }
/** a stone is held near: a crouch a little less deep, so that the thighs leave the arms their room, broad ones too */
const STONE = (what: string): Key => (what === 'stone' ? { hy: -0.155 } : {})
/** no lower than a hand gets (of their own height: 28 cm of a middle body, and a child's hand is nearer the ground) */
const LOW = 0.165
/** so low a thing takes all of the bend (of their own height) */
const DEEP = 0.17
/** fingers flat on a full sack's sides, and closed on what has an edge */
const has = (what: string) => (what === 'sack' ? { Lfi: 0.4, Rfi: 0.4 } : { Lfi: 1.1, Rfi: 1.1 })
/** The hands come no lower than where the thing is held while it stands on the ground: a sack by its middle, a log from under
 *  it. And nobody bends further than to where that is: a chair is taken by its back standing almost upright, and whoever
 *  bent over it as over a sack would have the face in it. */
const onGround = (p: Pose, c: Ctx) => {
  const y = Math.max(LOW, (c.grip + 0.015) / c.f.tall) / c.f.k
  const hangs = c.f.shoulder - 0.9 * c.f.arm
  const high = Math.min(1, Math.max(0, (y * c.f.k - DEEP) / (hangs - DEEP)))
  const deep = Math.min(1, Math.max(0, p.bx / 0.7)) * high * high * (3 - 2 * high)
  for (const k of ['bx', 'px', 'hy', 'hz', 'nx'] as const) p[k] *= 1 - 0.55 * deep
  for (const s of ['L', 'R'] as const) {
    if (p[`${s}s`] === IN.room) p[`${s}y`] = Math.max(p[`${s}y`], y)
    if (p[`${s}s2`] === IN.room) p[`${s}y2`] = Math.max(p[`${s}y2`], y)
  }
}
/** What weight is read by: down to it, the hands on it, a pull at which it does not come, and only then slowly up. As long
 *  as the thing is heavy for them (../load.ts, `liftSecs`). */
const LIFTS: Act[] = [
  act('lift', 'מרימים בשתי ידיים', 'carry', 3, {
    tags: ['work'],
    loop: false,
    vary: 0,
    holds: [{ what: 'sack', hand: 'both', from: 0.2 }],
    base: front(0, -0.62, 0.52),
    keys: [
      [0, { ...HANG, Lfi: 0.3, Rfi: 0.3 }],
      [0.17, { ...DOWN, Lfi: 0.3, Rfi: 0.3 }],
      [0.22, { Lfi: 0.4, Rfi: 0.4 }],
      // (the pull: the back straightens, the hips come up a little, and it stays where it is)
      [0.34, { ...DOWN, bx: 0.7, hy: -0.22, nx: -0.3 }],
      [0.44, { ...DOWN, nx: -0.05 }],
      [0.54, { ...DOWN, bx: 0.69, hy: -0.21, nx: -0.3 }],
      // (up before the knees, not through them)
      [0.7, { ...HALF, nx: -0.2 }],
      [0.86, { L: ['chest', 0, -0.7, 0.6], R: ['chest', 0, -0.7, 0.6], bx: 0.1, px: 0.06, hy: -0.05, hz: -0.03, nx: -0.1 }],
      [1, { L: ['chest', 0, -0.62, 0.52], R: ['chest', 0, -0.62, 0.52], bx: -0.12, px: 0, hy: 0, hz: 0, nx: 0.06, Lfi: 0.4, Rfi: 0.4 }],
    ],
    play: onGround,
  }),
  act('lift-one', 'מרימים ביד אחת', 'carry', 3, {
    tags: ['work'],
    loop: false,
    vary: 0,
    holds: [{ what: 'bucket', hand: 'R', from: 0.2 }],
    base: { Rthumb: [0, 0, 1] },
    keys: [
      [0, { R: 0, bx: 0, bz: 0, px: 0, hy: 0, hz: 0, nx: 0, Rfi: 0.3, Lout: 0.1 }],
      [0.17, { R: ['room', 0.25, 0.4, 0.1], bx: 0.34, bz: -0.3, px: 0.18, hy: -0.3, hz: -0.1, nx: -0.05, Rfi: 0.3, Lout: 0.35 }],
      [0.22, { Rfi: 1.25 }],
      [0.34, { R: ['room', 0.25, 0.4, 0.1], bx: 0.26, bz: -0.2, hy: -0.25, nx: -0.2 }],
      [0.44, { R: ['room', 0.25, 0.4, 0.1], bx: 0.33, bz: -0.3, hy: -0.3 }],
      [0.54, { R: ['room', 0.25, 0.4, 0.1], bx: 0.26, bz: -0.2, hy: -0.25, nx: -0.2 }],
      [1, { R: ['room', 0.24, 0.78, 0.04], bx: 0.04, bz: 0.14, px: 0, hy: 0, hz: 0, nx: 0, Rfi: 1.25, Lout: 0.5 }],
    ],
    play: onGround,
  }),
  // put down: quicker than it came up, and then the back is put right. One for each thing that is put down so.
  ...(['sack', 'log', 'stone', 'crate'] as const).map((what) => act(`put-${what}`, `מניחים ${{ sack: 'שק', log: 'בול עץ', stone: 'אבן', crate: 'ארגז' }[what]}`, 'carry', 2.6, {
    tags: ['work'],
    loop: false,
    vary: 0,
    next: 'eased',
    holds: [{ what, hand: 'both', to: 0.64 }],
    base: front(0, -0.62, 0.52),
    // (the hands stay before the chest all the way, and the chest goes down with them)
    keys: [
      [0, { L: ['chest', 0, -0.62, 0.52], R: ['chest', 0, -0.62, 0.52], bx: -0.12, px: 0, hy: 0, hz: 0, nx: 0.06, ...has(what) }],
      [0.2, { L: ['chest', 0, -0.66, 0.68], R: ['chest', 0, -0.66, 0.68], bx: 0.2, px: 0.1, hy: -0.05, hz: -0.05 }],
      [0.36, { L: ['chest', 0, -0.45, 0.85], R: ['chest', 0, -0.45, 0.85], bx: 0.5, px: 0.3, hy: -0.1, hz: -0.14 }],
      [0.5, { ...LAID, ...STONE(what), ...has(what) }],
      [0.62, { ...LAID, ...STONE(what), ...has(what) }],
      [0.68, { ...LAID, ...STONE(what), Lfi: 0.3, Rfi: 0.3 }],
      [0.82, { L: ['chest', 0, -0.8, 0.45], R: ['chest', 0, -0.8, 0.45], bx: 0.38, px: 0.2, hy: -0.1, hz: -0.1 }],
      [1, { ...HANG, Lfi: 0.3, Rfi: 0.3 }],
    ],
  })), // prettier-ignore
  // (it is on the ground now: the hands that had it are on the hips, and the back bends the other way)
  act('eased', 'מתיישרים אחרי משא', 'carry', 5.2, {
    tags: ['work'],
    into: 1.2,
    holds: [{ what: 'sack', hand: 'R', from: 2 }],
    mood: 'tired',
    base: { Lfw: -0.3, Rfw: -0.3, Lout: 0.42, Rout: 0.42, Lel: 1.5, Rel: 1.5, Ltw: 0.5, Rtw: 0.5, Lwf: 0.3, Rwf: 0.3, Lfi: 0.5, Rfi: 0.5 },
    keys: [
      [0, { bx: -0.06, nx: -0.05, hy: 0 }],
      [0.3, { bx: -0.2, nx: -0.3, hy: 0.005 }],
      [0.55, { bx: -0.05, nx: 0.08 }],
      [0.8, { bx: 0.02, nx: 0.1, ny: 0.2 }],
    ],
  }),
  // it does not come: down to it, a pull and another, up again with empty hands, and a look round for someone
  act('heave', 'מנסים להרים', 'carry', 7, {
    tags: ['work'],
    mood: 'tired',
    vary: 0.04,
    holds: [{ what: 'sack', hand: 'both', stays: true }],
    base: { Lthumb: [0, 1, 0.1], Rthumb: [0, 1, 0.1] },
    keys: [
      [0, { ...HANG, ny: 0, Lfi: 0.3, Rfi: 0.3 }],
      // (down outside the knees)
      [0.08, { L: ['room', 0.22, 0.3, 0.4], R: ['room', 0.22, 0.3, 0.4] }],
      [0.14, { ...DOWN, Lfi: 0.3, Rfi: 0.3 }],
      [0.18, { Lfi: 1.1, Rfi: 1.1 }],
      [0.27, { ...DOWN, bx: 0.69, hy: -0.21, nx: -0.32 }],
      [0.35, { ...DOWN, nx: -0.05 }],
      [0.45, { ...DOWN, bx: 0.67, hy: -0.2, nx: -0.34 }],
      [0.52, { ...DOWN, Lfi: 1.1, Rfi: 1.1 }],
      [0.56, { Lfi: 0.3, Rfi: 0.3 }],
      [0.63, HALF],
      [0.72, { ...HANG, bx: -0.08, nx: -0.1, ny: 0 }],
      [0.8, { ny: 0.5, nx: -0.05, bx: -0.04 }],
      [0.92, { ny: -0.45, nx: -0.05 }],
    ],
    play: onGround,
  }),
  // a rest on the way: it stands on the ground, the hands on the knees, the breath comes back
  act('rest-load', 'נחים מהמשא', 'carry', 3.2, {
    tags: ['work'],
    mood: 'tired',
    holds: [{ what: 'sack', hand: 'R', from: 2 }],
    base: { L: ['thigh', 0, 0.82, 0.02], R: ['thigh', 0, 0.82, 0.02], Lfi: 0.5, Rfi: 0.5, bx: 0.42, px: 0.12, hy: -0.07, hz: -0.07, nx: -0.12 },
    keys: [
      [0, { bx: 0.42, nx: -0.12 }],
      [0.45, { bx: 0.36, nx: -0.2 }],
    ],
  }),
]
/** arms down and a little forward, the hands shut on the end of a thing (where it is, ../two.ts tells them) */
const END: Key = { L: ['chest', 0, -0.93, 0.3], R: ['chest', 0, -0.93, 0.3], Lthumb: [0, 0.25, 1], Rthumb: [0, 0.25, 1], Lfi: 1.2, Rfi: 1.2 }
const STOOP: Key = { bx: 0.44, px: 0.2, hy: -0.2, hz: -0.12, nx: -0.12 }
/** Two carry one thing by its ends (../two.ts): the first walks backwards and looks over a shoulder now and then. */
const ENDS: Act[] = [
  act('end-front', 'נושאים בשניים, אחורה', 'carry', 6, {
    tags: ['work'],
    upper: both,
    base: { ...END, bx: -0.05, nx: 0.1 },
    keys: [
      [0, { ny: 0 }],
      [0.5, { ny: 0 }],
      [0.62, { ny: 0.75 }],
      [0.8, { ny: 0.75 }],
      [0.92, { ny: 0 }],
    ],
  }),
  act('end-back', 'נושאים בשניים', 'carry', 6, { tags: ['work'], upper: both, base: { ...END, bx: -0.05, nx: 0.12 } }),
  act('end-lift', 'מרימים בשניים', 'carry', 5, {
    tags: ['work'],
    loop: false,
    vary: 0,
    base: END,
    keys: [
      [0, { bx: 0, px: 0, hy: 0, hz: 0, nx: 0 }],
      [0.2, STOOP],
      // (one, two, and: it comes up at the third)
      [0.32, { ...STOOP, bx: 0.37, hy: -0.16, nx: -0.28 }],
      [0.42, STOOP],
      [0.52, { ...STOOP, bx: 0.37, hy: -0.16, nx: -0.28 }],
      [0.62, STOOP],
      [0.92, { bx: -0.02, px: 0, hy: -0.02, hz: 0, nx: 0.06 }],
      [1, { bx: -0.05, px: 0, hy: 0, hz: 0, nx: 0.1 }],
    ],
  }),
  act('end-down', 'מניחים בשניים', 'carry', 2.4, {
    tags: ['work'],
    loop: false,
    vary: 0,
    next: 'eased',
    base: END,
    keys: [
      [0, { bx: -0.05, px: 0, hy: 0, hz: 0, nx: 0.1, Lfi: 1.2, Rfi: 1.2 }],
      [0.7, { ...STOOP, Lfi: 1.2, Rfi: 1.2 }],
      [1, { ...STOOP, hy: -0.18, Lfi: 0.3, Rfi: 0.3 }],
    ],
  }),
]
export const CARRY: Act[] = [
  ...LIFTS,
  ...ENDS,
  act('carry', 'נושאים סל', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'basket', hand: 'R' }],
    upper: { arms: 'R', back: 1 },
    base: { Rout: 0.2, Rfw: 0.02, Rel: 0.08, Rfi: 1.25, Rwt: 0, bz: 0.05, Lout: 0.14 },
  }),
  act('carry-arm', 'סל על הזרוע', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'basket', hand: 'L' }],
    upper: { arms: 'L', back: 1 },
    base: { Lfw: 0.15, Lout: 0.12, Lel: 1.35, Lwt: 1.2, Lfi: 1.25, bz: -0.02 },
  }),
  act('carry-bucket', 'נושאים דלי כבד', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'bucket', hand: 'R' }],
    upper: { arms: 'both', back: 1 },
    base: { Rout: 0.17, Rel: 0.05, Rfi: 1.25, Rwt: 0, bz: 0.15, bx: 0.05, Lout: 0.5, Lel: 0.3, Lfi: 0.3, nz: -0.07 },
  }),
  act('carry-crate', 'נושאים ארגז', 'carry', 6, { tags: ['work'], holds: [{ what: 'crate', hand: 'both' }], upper: both, base: front(0, -0.72, 0.58, { bx: -0.1, nx: 0.08 }) }),
  act('carry-sack', 'נושאים שק', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'sack', hand: 'both', near: 0.72 }],
    upper: both,
    base: { ...front(0, -0.78, 0.46, { Lfi: 0.15, Rfi: 0.15, bx: -0.13, nx: 0.06 }), Lthumb: undefined, Rthumb: undefined, Lpalm: [-0.25, 1, 0.1], Rpalm: [0.25, 1, 0.1] },
  }),
  act('carry-light', 'נושאים פנס', 'carry', 6, {
    holds: [{ what: 'lantern', hand: 'R' }],
    upper: { arms: 'R', back: 0.6 },
    base: { R: ['chest', 0.12, -0.18, 0.68], Rthumb: [1, 0, 0.2], Rfi: 1.25, Rsw: 0.3 },
  }),
  act('carry-umbrella', 'מטרייה', 'carry', 6, { holds: [{ what: 'umbrella', hand: 'R' }], upper: { arms: 'R', back: 0.8 }, base: { R: ['chest', -0.1, -0.4, 0.46], Rthumb: [0, 1, 0.02], Rfi: 1.25 } }),
  act('carry-flowers', 'זר פרחים', 'carry', 6, {
    tags: ['garden'],
    holds: [{ what: 'flowers', hand: 'R' }],
    upper: { arms: 'both', back: 0.7 },
    mood: 'happy',
    base: { R: ['chest', -0.28, -0.52, 0.52], L: ['chest', -0.34, -0.64, 0.5], Lthumb: [0, 1, 0.2], Rthumb: [0, 1, 0.2], Rfi: 1.25, Lfi: 1.1, nx: 0.05 },
  }),
  act('carry-head', 'סל על הראש', 'carry', 6, { tags: ['work'], upper: { arms: 'R', back: 0.4 }, base: { R: ['head', 0.17, 0.27, 0.02], Rthumb: [0.2, 0.2, -1], Rfi: 0.7, Rsw: 1.1, bx: -0.05 } }),
  act('shoulder', 'כלי על הכתף', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'hoe', hand: 'R', one: true }],
    upper: { arms: 'R', back: 0.8 },
    // (held low in front, its head up behind the shoulder)
    base: { R: ['chest', 0.02, -0.42, 0.42], Rthumb: [0.05, -0.72, 0.7], Rfi: 1.25, bz: -0.02 },
  }),
  act('barrow', 'דוחפים מריצה', 'carry', 6, {
    tags: ['work', 'garden'],
    holds: [{ what: 'barrow', hand: 'both' }],
    upper: both,
    base: { L: ['chest', 0, -0.98, 0.26], R: ['chest', 0, -0.98, 0.26], Lthumb: [0, 0.12, 1], Rthumb: [0, 0.12, 1], Lfi: 1.25, Rfi: 1.25, bx: 0.2, nx: -0.1 },
  }),
  act('push', 'דוחפים', 'carry', 6, {
    tags: ['work'],
    upper: both,
    base: { L: ['chest', 0.02, 0.05, 0.8], R: ['chest', 0.02, 0.05, 0.8], Lpalm: [0, -0.15, 1], Rpalm: [0, -0.15, 1], Lsw: 0.35, Rsw: 0.35, Lfi: 0.05, Rfi: 0.05, bx: 0.4, nx: -0.25 },
  }),
  act('lead', 'מוליכים בהמה', 'carry', 6, { tags: ['animals'], upper: { arms: 'R', back: 0.6 }, base: { R: ['chest', 0.3, -0.5, 0.25], Rthumb: [0, 0.3, 1], Rfi: 1.25 } }),
  // how one simply has a thing in the hand, whatever else is done (../uses.ts knows which goes with what)
  act('carry-low', 'כלי ביד למטה', 'carry', 6, {
    tags: ['work'],
    holds: [{ what: 'hammer', hand: 'R', one: true }],
    upper: { arms: 'R', back: 1 },
    base: { Rfw: 0.04, Rout: 0.17, Rel: 0.3, Rfi: 1.25, Rwt: 0.05, Rthumb: [-0.05, -0.12, 1], Rdw: 0.8, bz: 0.015 },
  }),
  act('carry-small', 'דבר קטן ביד', 'carry', 6, {
    holds: [{ what: 'apple', hand: 'R' }],
    upper: { arms: 'R', back: 0.8 },
    base: { R: ['chest', 0.08, -0.7, 0.42], Rpalm: [0.7, 0.55, -0.35], Rfi: 0.85 },
  }),
  act('carry-cup', 'נושאים ספל', 'carry', 6, {
    tags: ['drink'],
    holds: [{ what: 'cup', hand: 'R' }],
    upper: { arms: 'R', back: 0.8 },
    base: { R: ['chest', 0.0, -0.62, 0.55], Rthumb: [0, 1, 0], Rfi: 1.2 },
  }),
  act('carry-pan', 'נושאים מחבת', 'carry', 6, {
    tags: ['cook'],
    holds: [{ what: 'pan', hand: 'R' }],
    upper: { arms: 'R', back: 0.8 },
    base: { R: ['chest', 0.02, -0.72, 0.42], Rthumb: [0.25, 0, 1], Rfi: 1.25 },
  }),
  act('carry-plate', 'נושאים צלחת', 'carry', 6, {
    tags: ['food'],
    holds: [{ what: 'plate', hand: 'R' }],
    upper: { arms: 'R', back: 0.8 },
    base: { R: ['chest', 0.06, -0.58, 0.52], Rpalm: [0, 1, 0], Rfi: 0.2, Rsw: 0.05 },
  }),
  act('carry-two', 'נושאים בשתי ידיים', 'carry', 6, { holds: [{ what: 'ball', hand: 'both' }], upper: both, base: front(0, -0.62, 0.52, { bx: -0.04, nx: 0.04, Lfi: 0.6, Rfi: 0.6 }) }),
  act('carry-tray', 'נושאים מגש', 'carry', 6, {
    tags: ['work', 'food'],
    holds: [{ what: 'tray', hand: 'both' }],
    upper: both,
    base: front(0, -0.56, 0.6, { Lthumb: [0.5, 0.35, 1], Rthumb: [-0.5, 0.35, 1], bx: -0.06, nx: 0.1, Lfi: 1.1, Rfi: 1.1 }),
  }),
  act('carry-reins', 'מחזיקים מושכות', 'carry', 5, {
    tags: ['animals'],
    holds: [{ what: 'reins', hand: 'both' }],
    upper: both,
    base: front(0, -0.66, 0.6, { Lthumb: [0, 0.75, 0.6], Rthumb: [0, 0.75, 0.6], Lfi: 1.25, Rfi: 1.25, bx: -0.02 }),
    play: (p, c) => {
      p.Ly = p.Ry = p.Ly2 = p.Ry2 = -0.66 + 0.03 * Math.sin(c.u * TAU)
    },
  }),
  act('carry-balloon', 'בלון ביד', 'carry', 5, {
    tags: ['play'],
    holds: [{ what: 'balloon', hand: 'R' }],
    upper: { arms: 'R', back: 0.6 },
    mood: 'happy',
    base: { R: ['chest', 0.12, -0.5, 0.5], Rthumb: [0, 1, 0.1], Rfi: 1.3 },
    play: (p, c) => {
      p.Ry = p.Ry2 = -0.5 + 0.06 * Math.sin(c.u * TAU)
      p.nx = -0.1 - 0.1 * Math.max(0, Math.sin(c.t * 0.9))
    },
  }),
  act('kite', 'מעיפים עפיפון', 'go', 5.5, {
    tags: ['play'],
    holds: [{ what: 'kite', hand: 'R' }],
    upper: both,
    mood: 'laugh',
    // (one hand has the reel, the other plays the line; the eyes are up)
    base: { R: ['chest', -0.2, -0.22, 0.6], L: ['chest', -0.18, 0.04, 0.74], Rthumb: [1, 0, 0.1], Lthumb: [-0.6, 0.5, 0.2], Rfi: 1.25, Lfi: 1.1, bx: -0.12, nx: -0.34 },
    play: (p, c) => {
      const pull = Math.max(0, Math.sin(c.u * TAU * 2 + 1)) ** 3
      p.Ry = p.Ry2 = -0.22 - 0.12 * pull
      p.Ly = p.Ly2 = 0.04 - 0.16 * pull
      p.Lz = p.Lz2 = 0.74 - 0.14 * pull
      p.bx -= 0.08 * pull
      p.ny = 0.16 * Math.sin(c.u * TAU)
      p.by = 0.08 * Math.sin(c.u * TAU - 0.4)
    },
  }),
  act('cane', 'נשענים על מקל', 'go', 5, {
    holds: [{ what: 'cane', hand: 'R' }],
    upper: { arms: 'R', back: 0.7 },
    base: { Rfi: 1.2, Rthumb: [0, 0, 1], R: ['room', 0.27, 0.86, 0.14], Rsw: 0.1, bx: 0.08, nx: -0.05 },
    play: (p, c) => {
      // it goes with the other side's foot, and stands while that foot stands
      const l = c.feet[0]
      const { tall } = c.f
      const z = c.walks ? (l.z * tall) / toolSize(tall) : 0.06
      const lean = Math.min(0.5, Math.max(-0.35, 0.05 + z * 0.75))
      const up = c.walks ? Math.min(0.05, l.y) : 0
      p.Ttl = lean
      p.Ry = p.Ry2 = ((0.86 * toolSize(tall) * Math.cos(lean)) / tall + up) / c.f.k
      p.Rz = p.Rz2 = 0.15 + z * 0.3
      p.bz = c.walks ? -0.03 * Math.min(1, Math.max(-1, z * 4)) : -0.04
    },
  }),
  act('hold-child', 'יד ביד עם ילד', 'together', 6, { tags: ['love'], upper: { arms: 'R', back: 0.5 }, apart: 0.45, base: { Rout: 0.22, Rfw: 0.1, Rel: 0.1, Rwt: 0.6, Rfi: 0.9, bz: 0.02 } }),
  act('hold-adult', 'יד ביד עם מבוגר', 'together', 6, {
    tags: ['love'],
    upper: { arms: 'L', back: 0.5 },
    apart: 0.45,
    base: { L: ['chest', 0.32, 0.2, 0.25], Lwt: 0.8, Lfi: 0.9, Lsw: 0.2, bz: 0.03 },
  }),
]
export const TOGETHER: Act[] = [
  act('hug', 'מתחבקים', 'together', 3.6, {
    tags: ['love'],
    apart: 0.42,
    mood: 'happy',
    base: {
      L: ['chest', -0.1, -0.1, 0.72],
      R: ['chest', -0.14, -0.42, 0.7],
      Lpalm: [-0.35, 0, -1],
      Rpalm: [0.35, 0, -1],
      Lfi: 0.2,
      Rfi: 0.2,
      Lsw: 0.5,
      Rsw: 0.4,
      bx: 0.14,
      px: 0.03,
      nx: 0.12,
      nz: -0.16,
      ny: 0.12,
    },
    play: (p, c) => {
      const pat = Math.max(0, Math.sin(c.t * 8)) * (Math.sin(c.t * 1.7) > 0.2 ? 1 : 0)
      p.Lz += 0.035 * pat
      p.bz = 0.03 * Math.sin(c.u * Math.PI * 2)
    },
  }),
  act('hug-child', 'מחבקים ילד', 'together', 3.6, {
    tags: ['love'],
    rest: 'kneel',
    apart: 0.45,
    mood: 'happy',
    base: { L: ['chest', -0.18, -0.4, 0.72], R: ['chest', -0.14, -0.2, 0.72], Lpalm: [-0.35, 0, -1], Rpalm: [0.35, 0, -1], Lfi: 0.2, Rfi: 0.2, Lsw: 0.4, Rsw: 0.4, bx: 0.12, nx: 0.18, nz: 0.14 },
    play: (p, c) => {
      p.bz = 0.03 * Math.sin(c.u * Math.PI * 2)
    },
  }),
  act('hug-up', 'ילד מחבק מבוגר', 'together', 3.6, {
    tags: ['love'],
    apart: 0.42,
    mood: 'happy',
    base: { L: ['chest', -0.12, 0.12, 0.72], R: ['chest', -0.12, 0.05, 0.72], Lpalm: [-0.35, 0, -1], Rpalm: [0.35, 0, -1], Lfi: 0.2, Rfi: 0.2, bx: 0.08, nx: -0.1, nz: 0.22, FLp: 0.15, FRp: 0.15 },
  }),
  act('shake', 'לוחצים ידיים', 'together', 2.6, {
    tags: ['friends'],
    loop: false,
    apart: 0.95,
    mood: 'happy',
    keys: [
      [0, { R: 0, Rfi: 0.35, bx: 0, nx: 0, by: 0 }],
      [0.24, { R: ['room', 0.0, 1.0, 0.47], Rthumb: [0, 1, 0.1], Rfi: 0.15, bx: 0.1, nx: 0.02, by: 0.1 }],
      [0.34, { R: ['room', 0.0, 1.06, 0.47], Rfi: 0.8, nx: 0.08 }],
      [0.44, { R: ['room', 0.0, 0.95, 0.47] }],
      [0.54, { R: ['room', 0.0, 1.05, 0.47], nx: 0.0 }],
      [0.64, { R: ['room', 0.0, 0.96, 0.47] }],
      [0.74, { R: ['room', 0.0, 1.0, 0.47], Rfi: 0.8, bx: 0.08, by: 0.1, Rthumb: [0, 1, 0.1] }],
      [1, { R: 0, Rfi: 0.35, bx: 0, by: 0, nx: 0 }],
    ],
  }),
  act('five', 'כיף', 'together', 1.9, {
    tags: ['friends', 'play'],
    loop: false,
    apart: 0.85,
    mood: 'laugh',
    hits: [0.48],
    keys: [
      [0, { R: 0, Rfi: 0.35, by: 0, bx: 0 }],
      [0.26, { R: ['chest', 0.35, 0.3, 0.05], Rpalm: [0, 0, 1], Rfi: 0.05, by: -0.25, bx: -0.05 }],
      [0.48, { R: ['room', 0.02, 1.55, 0.42], Rpalm: [0, 0, 1], Rfi: 0, by: 0.18, bx: 0.04 }],
      [0.58, { R: ['room', 0.05, 1.5, 0.38], Rpalm: [0, 0, 1], by: 0.12 }],
      [1, { R: 0, Rfi: 0.35, by: 0, bx: 0 }],
    ],
  }),
  act('pat', 'טופחים על הכתף', 'together', 2.8, {
    tags: ['friends', 'love'],
    loop: false,
    apart: 0.7,
    mood: 'happy',
    hits: [0.3, 0.48, 0.66],
    keys: [
      [0, { R: 0, Rwt: 0.25, Rfi: 0.35, bx: 0 }],
      [0.22, { R: ['chest', 0.08, 0.2, 0.92], Rwt: 1.3, Rfi: 0.1, bx: 0.04, nx: 0.04 }],
      [0.3, { R: ['chest', 0.08, 0.08, 0.94] }],
      [0.4, { R: ['chest', 0.08, 0.2, 0.92] }],
      [0.48, { R: ['chest', 0.08, 0.08, 0.94] }],
      [0.58, { R: ['chest', 0.08, 0.19, 0.92] }],
      [0.66, { R: ['chest', 0.08, 0.08, 0.94] }],
      [0.78, { R: ['chest', 0.08, 0.08, 0.94], Rwt: 1.3, Rfi: 0.15, bx: 0.04, nx: 0.04 }],
      [1, { R: 0, Rwt: 0.25, Rfi: 0.35, bx: 0, nx: 0 }],
    ],
  }),
  act('give', 'נותנים', 'together', 2.8, {
    tags: ['friends'],
    loop: false,
    upper: both,
    apart: 0.9,
    mood: 'happy',
    keys: [
      [0, { L: ['chest', -0.1, -0.7, 0.42], R: ['chest', -0.1, -0.7, 0.42], Lfi: 0.8, Rfi: 0.8, Lwt: -0.6, Rwt: -0.6 }],
      [0.4, { L: ['chest', -0.1, -0.42, 0.86], R: ['chest', -0.1, -0.42, 0.86], bx: 0.12, nx: 0.05, Lwt: -1.1, Rwt: -1.1 }],
      [0.62, { L: ['chest', -0.1, -0.42, 0.85], R: ['chest', -0.1, -0.42, 0.85], Lfi: 0.8, Rfi: 0.8, bx: 0.12 }],
      [0.72, { Lfi: 0.15, Rfi: 0.15 }],
      [1, { L: 0, R: 0, bx: 0, nx: 0, Lfi: 0.35, Rfi: 0.35, Lwt: 0.25, Rwt: 0.25 }],
    ],
  }),
  act('receive', 'מקבלים', 'together', 2.8, {
    tags: ['friends'],
    loop: false,
    upper: both,
    apart: 0.9,
    mood: 'happy',
    keys: [
      [0, { L: 0, R: 0, bx: 0, nx: 0, Lfi: 0.2, Rfi: 0.2, Lwt: 0.25, Rwt: 0.25 }],
      [0.4, { L: ['chest', -0.05, -0.5, 0.8], R: ['chest', -0.05, -0.5, 0.8], bx: 0.1, nx: 0.12, Lwt: -1.25, Rwt: -1.25, Lfi: 0.15, Rfi: 0.15 }],
      [0.62, { L: ['chest', -0.08, -0.52, 0.8], R: ['chest', -0.08, -0.52, 0.8], Lwt: -1.1, Rwt: -1.1, Lfi: 0.8, Rfi: 0.8 }],
      [0.86, { L: ['chest', -0.1, -0.6, 0.42], R: ['chest', -0.1, -0.6, 0.42], Lwt: -0.6, Rwt: -0.6, bx: -0.03, nx: 0.16, Lfi: 0.8, Rfi: 0.8 }],
      [1, { L: ['chest', -0.1, -0.62, 0.42], R: ['chest', -0.1, -0.62, 0.42], bx: 0, nx: 0.1 }],
    ],
  }),
]
