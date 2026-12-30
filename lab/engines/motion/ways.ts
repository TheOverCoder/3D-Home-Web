import { CHARACTERS, isCharacter, suits, type Character, type Temper } from '../../../src/life/temper'
import { packed, waysWith } from '../packs/index.acts'
import type { Manner } from './gait'
import type { Key } from './pose'

// Each has a way of their own to walk, to run, to stand, to sit and to do things. A way is a row; most people have one or
// two that are only theirs, and some have none. What they are asked to do stays the same: this is how they do it.

export type Way = {
  /** Hebrew */
  he: string
  /** from which age to which the dice give it (anyone may be told to) */ from?: number
  to?: number
  /** how often, against the others (1), and how much more often a man than a woman (1: alike) */ often?: number
  men?: number
  /** whom it suits (none: anyone): whoever has a temper has ways like it (../../../src/life/temper.ts) */ like?: Temper
}
/** A way to go: what it adds to how they move (gait.ts). */
export type Gait = Way & { add: Partial<Manner> }
/** A way to stand or to sit: over the plain one. */
export type Hold = Way & {
  key?: Key
  /** the arms (and, for a seat, all of it) as this act has them */ as?: string
  /** how much the weight goes from leg to leg (1); `on`: it stays on one of them */ shift?: number
  on?: boolean
  /** its two arms hold each other */ pair?: boolean
  /** a foot is off the floor */ lifts?: boolean
}
/** A way to do things, whatever is done. */
export type Hand = Way & {
  /** the beat, how large it is */ pace?: number
  size?: number
  /** quick at the ends of a round and slow in its middle (−0.05 to 0.05) */ warp?: number
  key?: Key
  /** up and down in the knees with it (metres), how far the head looks round (radians) */ bob?: number
  round?: number
  /** the hand that has nothing to do: as this act has it */ free?: string
}
const plain = { he: 'רגיל' }

export const WALKS: Record<string, Gait> = {
  plain: { ...plain, add: {} },
  brisk: { he: 'מהיר ותכליתי', like: [0.7, 0.1, 1, 0.2], from: 14, add: { pace: 0.12, stride: 0.06, swing: 0.35, bent: 0.4, lean: 0.045, heel: 0.3, bounce: 0.1, restless: -0.2 } },
  stroll: { he: 'מטייל בנחת', like: [-0.7, -0.2, -0.9, -0.5], from: 16, add: { pace: -0.12, stride: -0.05, swing: -0.15, late: 0.7, sway: 0.5, toes: 0.1, lean: -0.06, nod: 0.15 } },
  bounce: { he: 'קופצני', like: [-0.3, -0.3, 0.6, -0.7], to: 60, add: { bounce: 1.2, lift: 0.6, fore: 0.45, swing: 0.25, lean: -0.03, nod: 0.15 } },
  roll: { he: 'מתגלגל מצד לצד', like: [0, 0.8, -0.2, -0.5], from: 25, men: 2, add: { width: 0.6, sway: 1.1, roll: 1, toes: 0.12, armOut: 0.09, heel: 0.2 } },
  line: { he: 'צעד אחרי צעד על קו', like: [0.3, -0.5, -0.2, -0.2], from: 16, men: 0.4, add: { width: -0.65, toes: -0.06, dip: 0.3, twist: 0.3, lean: -0.05, bow: -0.04, heel: 0.15 } },
  tall: { he: 'זקוף ושקט', like: [0.6, 0, -0.4, 0.6], from: 12, add: { lean: -0.09, bow: -0.09, swing: -0.3, bounce: -0.25, sway: -0.5, shoulders: -0.3 } },
  slouch: { he: 'שמוט כתפיים', like: [-0.3, 0.2, -0.4, 0.2], from: 11, add: { lean: 0.11, bow: 0.17, crouch: 0.012, swing: -0.35, late: 0.6, lift: -0.3, heel: -0.3, bounce: -0.2, nod: 0.25 } },
  march: { he: 'צועד', like: [0.9, 0.7, 0.4, 0.5], add: { knees: 0.6, swing: 0.8, bent: -0.1, late: -0.7, sway: -0.6, heel: 0.3, lean: -0.05 } },
  drag: { he: 'גורר רגליים', like: [-0.4, 0.3, -0.8, 0], from: 13, add: { lift: -0.65, stride: -0.13, heel: -0.8, swing: -0.35, crouch: 0.01, bow: 0.06 } },
  duck: { he: 'כפות הרגליים החוצה', add: { toes: 0.34, width: 0.35, sway: 0.4, armOut: 0.03 } },
  pigeon: { he: 'כפות הרגליים פנימה', like: [-0.1, -0.4, 0, 0.7], add: { toes: -0.27, width: -0.15, swing: -0.2, sway: -0.2 } },
  tiptoe: { he: 'על קצות האצבעות', like: [0, -0.8, 0, 0.3], to: 13, add: { tip: 1, stride: -0.12, lift: 0.4, armOut: 0.14, bent: 0.5, swing: -0.5, bounce: -0.3 } },
  long: { he: 'צעדים גדולים', like: [0.2, 0.3, 0, -0.6], add: { stride: 0.26, pace: -0.1, swing: 0.4, bounce: 0.35, twist: 0.35 } },
  small: { he: 'צעדים קטנים ומהירים', like: [0.2, -0.5, 0.3, 0.7], add: { stride: -0.26, pace: 0.12, swing: -0.15, bent: 0.4, bounce: -0.2, sway: -0.2 } },
  stomp: { he: 'דורך חזק', like: [0.5, 1, -0.1, 0.4], add: { heel: 0.7, bounce: 0.4, crouch: 0.008, roll: 0.6, swing: 0.15, width: 0.25, armOut: 0.05 } },
  loose: { he: 'רפוי', like: [-0.4, 0, 0.1, -0.9], from: 10, add: { loose: 0.55, late: 0.9, swing: 0.25, nod: 0.4, roll: 0.5, sway: 0.3 } },
  shoulders: { he: 'עם הכתפיים', like: [0.5, 0.9, 0.3, 0], from: 16, men: 2, add: { shoulders: 1.1, roll: 0.7, twist: -0.3, swing: 0.15, armOut: 0.07 } },
  across: { he: 'ידיים לפני הגוף', add: { across: 0.9, swing: 0.15, shoulders: 0.3 } },
  onearm: { he: 'יד אחת מתנופפת', like: [-0.2, 0, 0, -0.4], from: 12, add: { onearm: 0.8, swing: 0.2 } },
  balance: { he: 'ידיים לצדדים כמו על חבל', like: [-0.6, -0.4, 0.2, -0.4], to: 11, add: { wing: 0.85, width: -0.7, stride: -0.1 } },
}
export const RUNS: Record<string, Gait> = {
  plain: { ...plain, add: {} },
  jog: { he: 'ריצה קלה וזקופה', like: [0, 0, -0.6, 0.3], from: 14, add: { lean: -0.06, swing: -0.3, bounce: -0.3, lift: -0.25 } },
  sprint: { he: 'ספרינט', like: [1, 0.7, 1, 0], from: 9, to: 60, add: { lean: 0.14, swing: 0.6, knees: 0.7, kick: 0.35, stride: 0.1, fore: 0.9, armOut: -0.03, shoulders: 0.2, bow: -0.08 } },
  light: { he: 'על כריות הרגליים', like: [0, -0.9, 0, -0.3], to: 65, add: { fore: 1, bounce: 0.45, width: -0.3, bent: 0.25, swing: -0.15, lean: -0.02 } },
  heavy: { he: 'כבד ורחב', like: [0, 1, -0.4, 0], from: 25, add: { width: 0.7, sway: 1.2, roll: 0.8, bounce: -0.2, stride: -0.14, bent: -0.35, armOut: 0.13, lift: -0.3, heel: 0.6 } },
  kick: { he: 'עקבים גבוה מאחור', like: [-0.3, 0, 0.5, -0.5], to: 60, add: { kick: 1, swing: -0.1 } },
  knees: { he: 'ברכיים גבוהות', like: [0.3, 0.4, 0.6, 0], to: 50, add: { knees: 1, bounce: 0.35, lean: -0.05, stride: -0.1, fore: 0.6 } },
  shuffle: { he: 'צעדים נמוכים וקצרים', like: [0, 0, -0.6, 0.6], from: 35, add: { lift: -0.75, stride: -0.22, bounce: -0.55, swing: -0.45, crouch: 0.015 } },
  across: { he: 'ידיים חוצות לפני החזה', add: { across: 1, shoulders: 0.6, swing: 0.1 } },
  tight: { he: 'אגרופים צמודים לחזה', like: [0.4, 0.2, 0.3, 0.9], add: { bent: 0.55, swing: -0.5, armOut: -0.03, shoulders: 0.35 } },
  low: { he: 'ידיים נמוכות ורפויות', like: [-0.5, 0, -0.5, -0.6], from: 10, add: { bent: -0.8, swing: 0.05, late: 0.6, loose: 0.25 } },
  bound: { he: 'דילוגים ארוכים', like: [-0.3, 0, 0.3, -0.9], to: 55, add: { stride: 0.24, bounce: 1.1, knees: 0.4, swing: 0.3, pace: -0.1 } },
  flail: { he: 'ידיים מתעופפות', like: [-0.7, 0, 0.5, -1], to: 40, often: 0.6, add: { loose: 1, armOut: 0.22, bent: -0.25, nod: 0.5, bounce: 0.4, sway: 0.7 } },
  late: { he: 'ממהר לאוטובוס', like: [0.7, 0, 1, 0.4], from: 16, add: { lean: 0.1, stride: -0.12, pace: 0.12, bent: 0.15, shoulders: 0.6, nod: 0.35, heel: 0.4 } },
  plane: { he: 'מטוס', like: [-0.8, -0.3, 0.5, -0.8], to: 11, often: 1.6, add: { wing: 1, sway: 0.6, bounce: 0.2 } },
  ninja: { he: 'ידיים לאחור', from: 7, to: 16, add: { trail: 1, lean: 0.2, bow: -0.16, bounce: -0.3 } },
  gallop: { he: 'דהרה כמו סוס', like: [-0.6, 0, 0.6, -0.7], to: 11, often: 1.6, add: { gallop: 1, bounce: 0.3, bent: 0.15 } },
}

export const STANDS: Record<string, Hold> = {
  plain,
  even: { he: 'ישר, רגליים צמודות', like: [0.5, -0.1, -0.2, 0.8], shift: 0.15, key: { FLx: -0.022, FRx: -0.022, bx: -0.025 } },
  wide: { he: 'רגליים בפיסוק', like: [0.8, 1, 0.6, 0.1], shift: 0.35, key: { FLx: 0.065, FRx: 0.065, FLt: 0.26, FRt: 0.26, hy: -0.008, bx: -0.02 } },
  hip: { he: 'משקל על רגל אחת', like: [-0.3, -0.3, -0.4, -0.7], on: true, key: { hx: 0.012, pz: 0.03, bz: -0.045, FRz: 0.09, FRx: 0.02, FRt: 0.36, FRkn: 0.12 } },
  ahead: { he: 'רגל אחת קדימה', like: [0.2, 0.3, 0.4, -0.5], shift: 0.4, key: { FLz: 0.13, FRz: -0.07, FRt: 0.3, by: 0.08, py: -0.06 } },
  toesin: { he: 'כפות רגליים פנימה', like: [-0.3, -0.6, 0, 0.7], to: 25, shift: 0.5, key: { FLt: -0.12, FRt: -0.12, FLx: 0.015, FRx: 0.015, bx: 0.05, nx: 0.05 } },
  toe: { he: 'רגל מאחור על הבוהן', like: [-0.3, -0.7, -0.6, -0.6], from: 12, on: true, key: { hx: 0.01, FRz: -0.17, FRx: -0.015, FRp: 0.75, FRt: 0.1, bz: -0.02 } },
  onhip: { he: 'יד על המותן', like: [-0.1, 0.3, 0, -0.7], from: 10, on: true, as: 'hip', key: { FRz: 0.08, FRt: 0.34, FRkn: 0.1 } },
  hips: { he: 'שתי ידיים על המותניים', like: [0.7, 0.8, 0.4, -0.1], from: 8, shift: 0.4, as: 'hips', key: { FLx: 0.04, FRx: 0.04, FLt: 0.24, FRt: 0.24 } },
  fold: { he: 'ידיים שלובות', like: [0.5, 0.7, -0.4, 0.6], from: 13, on: true, as: 'fold', pair: true, key: { FRz: 0.07, FRt: 0.32 } },
  behind: { he: 'ידיים מאחור', like: [-0.2, -0.1, -0.9, 0.3], shift: 0.5, as: 'behind', key: { bx: -0.02 } },
  clasp: { he: 'ידיים אחוזות לפנים', like: [0.1, -0.6, -0.4, 0.7], shift: 0.3, as: 'clasp', pair: true, key: { FLx: -0.015, FRx: -0.015 } },
  pockets: { he: 'ידיים בכיסים', like: [-0.6, 0.1, -0.4, -0.1], from: 11, on: true, as: 'pockets', key: { FRz: 0.06, FRt: 0.3, bx: 0.02 } },
}
export const SITS: Record<string, Hold> = {
  plain,
  back: { he: 'נשען אחורה', like: [-0.4, 0.2, -0.6, -0.7], from: 11, as: 'sit-back' },
  crossed: { he: 'רגל על רגל', like: [-0.1, -0.4, -0.4, -0.3], from: 13, as: 'sit-crossed', lifts: true },
  elbows: { he: 'מרפקים על הברכיים', like: [0.5, 0.7, 0.2, 0], from: 11, men: 1.6, as: 'sit-knees' },
  edge: {
    he: 'זקוף על הקצה',
    like: [0.7, -0.3, 0.5, 0.8],
    from: 8,
    key: { px: 0.05, bx: -0.04, L: ['thigh', -0.055, 0.5, 0.02], R: ['thigh', -0.055, 0.44, 0.03], Lwt: 1.2, Rwt: 1.2, Lfi: 0.4, Rfi: 0.4, FLkn: -0.05, FRkn: -0.05 },
  },
  apart: { he: 'רגליים פתוחות', like: [0.3, 1, 0.2, -0.4], from: 12, men: 2.2, key: { FLx: 0.07, FRx: 0.07, FLt: 0.2, FRt: 0.2, FLkn: 0.14, FRkn: 0.14, px: 0.04 } },
  tucked: { he: 'רגליים מתחת לכיסא', like: [-0.1, -0.7, 0, 0.6], key: { FLz: -0.13, FRz: -0.17, FLp: 0.55, FRp: 0.62, px: 0.08, bx: 0.03 } },
  out: { he: 'רגליים מתוחות קדימה', like: [-0.7, 0, -0.6, -0.6], from: 9, key: { FLz: 0.2, FRz: 0.27, FLp: -0.35, FRp: -0.4, px: -0.12, bx: 0.04, nx: 0.08 } },
  onefoot: { he: 'רגל קדימה ורגל אחורה', like: [-0.2, 0, 0.7, -0.3], key: { FLz: 0.15, FRz: -0.12, FRp: 0.5, by: 0.05, bz: 0.03 } },
}
/** Sitting on the ground (rests.ts has each of them). */
export const FLOORS: Record<string, Way> = {
  plain: { he: 'ישיבה מזרחית' },
  out: { he: 'רגליים קדימה, נשען אחורה', like: [-0.4, 0, -0.4, -0.7] },
  hug: { he: 'מחבק את הברכיים', like: [-0.2, -0.6, -0.2, 0.6] },
}
export const HANDS: Record<string, Hand> = {
  plain,
  snappy: { he: 'קצר וחד', like: [0.7, 0.2, 1, 0.2], pace: 1.15, size: 0.95, warp: 0.045, key: { bx: -0.02 } },
  calm: { he: 'מתון', like: [0.1, -0.2, -0.9, 0.2], pace: 0.84, size: 0.85 },
  big: { he: 'בתנועות גדולות', like: [-0.1, 0.4, 0.2, -0.9], pace: 0.95, size: 1.3, key: { FLx: 0.03, FRx: 0.03 } },
  close: { he: 'מקרוב ובריכוז', like: [0.8, -0.4, -0.3, 0.7], from: 8, size: 0.88, key: { bx: 0.07, nx: 0.1 } },
  upright: { he: 'בגב ישר', like: [0.4, 0, -0.2, 0.6], size: 0.9, key: { bx: -0.07, nx: -0.04 } },
  loose: { he: 'רפוי', like: [-0.4, -0.2, -0.5, -0.8], pace: 0.92, key: { bx: 0.045, pz: 0.03, bz: -0.05, nz: 0.09 } },
  springy: { he: 'קפיצי', like: [-0.3, -0.3, 0.8, -0.5], to: 65, pace: 1.05, bob: 0.016 },
  low: { he: 'נמוך ויציב', like: [0.6, 0.9, 0.1, 0.3], from: 10, key: { hy: -0.035, FLx: 0.05, FRx: 0.05, FLz: 0.05, FRz: -0.05, px: 0.03 } },
  round: { he: 'מסתכל סביב', like: [-1, -0.1, 0.1, -0.1], round: 0.32 },
  onhip: { he: 'יד פנויה על המותן', like: [0.3, 0.6, 0, -0.4], from: 12, free: 'hip' },
}

/** How one person moves: names of the rows above; `seed` is by which they choose between two ways to say one thing;
 *  `temper` is who they are, a whole character or four numbers of their own, over all of it. */
export type Ways = { walk?: string; run?: string; stand?: string; sit?: string; floor?: string; hand?: string; seed?: number; temper?: Character | Temper }
export const temperIn = (w: Ways = {}): Temper | undefined => (isCharacter(w.temper) ? CHARACTERS[w.temper].temper : w.temper)
export const WAYS_OF = { walk: WALKS, run: RUNS, stand: STANDS, sit: SITS, floor: FLOORS, hand: HANDS } as const
export type WayKind = keyof typeof WAYS_OF
export const WAY_KINDS = Object.keys(WAYS_OF) as WayKind[]

/** One thing done in other ways: whoever does it has one of these for their own (the first is the usual one). */
export const ALSO = waysWith({
  wave: ['wave', 'wave-low', 'wave-two', 'wave-fingers', 'wave-brow', 'wave-big', 'greet'],
  talk: ['talk', 'talk-one', 'talk-beat', 'talk-open', 'talk-clasp', 'explain'],
  explain: ['explain', 'talk-round', 'talk-beat', 'count', 'talk-open'],
  listen: ['listen', 'listen-chin', 'listen-fold', 'nod'],
  laugh: ['laugh', 'laugh-mouth', 'laugh-slap', 'laugh-big'],
  think: ['think', 'think-temple', 'think-fold', 'scratch'],
  cheer: ['cheer', 'cheer-fist', 'win', 'win-fist', 'clap-high'],
  clap: ['clap', 'clap-low', 'clap-high'],
  no: ['no', 'no-finger', 'refuse'],
  shrug: ['shrug', 'shrug-one'],
  point: ['point', 'point-thumb', 'present'],
  stretch: ['stretch', 'stretch-side', 'stretch-back'],
  yawn: ['yawn', 'yawn-big'],
  groove: ['groove', 'step-touch', 'snap', 'twist', 'disco', 'bop', 'pump', 'reach', 'charleston'],
  jump: ['jump', 'jump-star', 'hop'],
  sit: ['sit', 'sit-back', 'sit-crossed', 'sit-knees'],
  sad: ['sad', 'hug-self', 'wipe', 'sigh'],
  surprise: ['surprise', 'surprise-one'],
  // (work with a thing in the hand: another way of it, with the same grip)
  water: ['water', 'water-high', 'water-short'],
  sweep: ['sweep', 'sweep-wide', 'sweep-short'],
  hammer: ['hammer', 'hammer-high', 'hammer-tap'],
  drink: ['drink', 'tea', 'drink-up'],
  flower: ['flower', 'flower-bow', 'flower-arm'],
})
/** Whom each of them suits. What has no line here suits anyone. */
export const SUIT: Record<string, Temper> = {
  'wave-low': [0, -0.3, -0.3, 0.8],
  'wave-two': [-0.3, 0.2, 0.7, -1],
  'wave-fingers': [-0.3, -0.9, 0, 0.2],
  'wave-brow': [1, 0.6, 0.6, 0.3],
  'wave-big': [0, 0.6, 0.4, -0.8],
  'talk-beat': [0.8, 0.8, 0.7, 0.2],
  'talk-open': [-0.2, 0.1, -0.3, -0.8],
  'talk-clasp': [0.2, -0.4, -0.4, 0.9],
  'talk-round': [-0.4, 0.1, 0.2, -0.6],
  count: [0.8, 0, 0, 0.4],
  'listen-chin': [-0.4, 0, -0.6, 0],
  'listen-fold': [0.5, 0.7, -0.3, 0.6],
  'laugh-mouth': [0, -0.7, 0, 0.8],
  'laugh-slap': [0, 0.8, 0.5, -0.5],
  'laugh-big': [-0.2, 0.2, 0.4, -1],
  'think-fold': [0.4, 0.6, -0.4, 0.5],
  'cheer-fist': [0.7, 0.9, 0.6, 0],
  'win-fist': [0.7, 0.8, 0.5, 0.2],
  'clap-low': [0, -0.6, 0, 0.7],
  'clap-high': [0, 0.3, 0.4, -0.9],
  'no-finger': [0.8, 0, 0.3, 0.2],
  'shrug-one': [0.1, 0, 0.2, 0.4],
  'point-thumb': [0, 0.6, 0.2, -0.3],
  'stretch-back': [0.3, 0.6, -0.3, 0.3],
  'yawn-big': [-0.2, 0.3, -0.2, -0.8],
  'sit-back': [-0.4, 0.2, -0.6, -0.7],
  'sit-crossed': [-0.1, -0.4, -0.4, -0.3],
  'sit-knees': [0.5, 0.7, 0.2, 0],
  'water-high': [-0.4, -0.3, -0.7, -0.9],
  'water-short': [0.8, 0.5, 1, 0.2],
  'sweep-wide': [-0.5, -0.2, -0.6, -1],
  'sweep-short': [0.9, 0.5, 0.7, 0.4],
  'hammer-high': [0.2, 1, 0, -0.6],
  'hammer-tap': [0.7, -0.9, -0.2, 0.7],
  tea: [-0.4, -0.7, -0.9, 0.1],
  'drink-up': [0.6, 0.7, 0.9, -0.2],
  'flower-bow': [-0.2, -0.5, -0.6, -0.8],
  'flower-arm': [1, 0.8, 0.6, 0.4],
  ...packed('suit'),
}
/** how much a temper turns the dice to what suits it */
const TURNS = 2.5
const drawn = (at: number, odds: readonly number[]) => {
  let left = at * odds.reduce((a, b) => a + b, 0)
  return odds.findIndex((q) => (left -= q) < 0)
}
/** what no child does */
const GROWN_ONLY = new Set(['sit-crossed', 'talk-clasp', 'wave-brow', 'listen-fold', 'think-fold'])

/** a number of 0 to 1 out of a seed and a name, always the same */
function roll(seed: number, name: string): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
/** The way this one does it: an act like `id`, always the same for them (another act with nothing else like it: itself). */
export function ownAct(id: string, seed: number, age = 30, temper?: Temper): string {
  const all = ALSO[id]?.filter((a) => age >= 13 || !GROWN_ONLY.has(a))
  if (all && temper)
    return all[
      Math.max(
        0,
        drawn(
          roll(seed, id),
          all.map((a) => Math.exp(TURNS * suits(SUIT[a] ?? NONE, temper))),
        ),
      )
    ]
  // (the usual one is still the most usual)
  if (!all || roll(seed, `usual ${id}`) < 0.25) return id
  return all[Math.floor(roll(seed, id) * all.length)]
}
const NONE: Temper = [0, 0, 0, 0]
/** The characters of someone so old. */
export const charactersAt = (age: number) => (Object.entries(CHARACTERS) as [Character, { he: string; from?: number; to?: number }][]).filter(([, c]) => age >= (c.from ?? 0) && age <= (c.to ?? 200))
/** Ways for someone, out of a number: about half of what they do is only the plain way, and all of it for one in ten. Two in
 *  five are a whole character, or whoever is told to be one (`is`): their ways are such as suit it. */
export function waysFor(seed: number, who: { age: number; frame?: number }, is?: Character): Ways {
  const o: Ways = { seed: 1 + Math.floor(roll(seed, 'own') * 9999) }
  if (!is && roll(seed, 'plain') < 0.1) return o
  const all = charactersAt(who.age)
  const temper = is ?? (roll(seed, 'is one') < 0.4 ? all[Math.floor(roll(seed, 'character') * all.length)][0] : undefined)
  if (temper) o.temper = temper
  const mine = temperIn(o)
  const man = (who.frame ?? 0.5) >= 0.5
  for (const k of WAY_KINDS) {
    if (!mine && roll(seed, `${k} plain`) < (k === 'walk' || k === 'run' ? 0.2 : 0.35)) continue
    const l = Object.entries(WAYS_OF[k] as Record<string, Way>).filter(([id, w]) => id !== 'plain' && who.age >= (w.from ?? 0) && who.age <= (w.to ?? 200))
    // (a character is no man's and no woman's)
    const often = l.map(([, w]) => (w.often ?? 1) * (mine ? Math.exp(TURNS * suits(w.like ?? NONE, mine)) : man ? (w.men ?? 1) : 1 / (w.men ?? 1)))
    const i = drawn(roll(seed, k), often)
    if (l[i]) o[k] = l[i][0]
  }
  return o
}
/** Ways from a text: only what there is. */
export function readWays(v: unknown): Ways | undefined {
  if (!v || typeof v !== 'object') return undefined
  const q = v as Record<string, unknown>
  const o: Ways = {}
  for (const k of WAY_KINDS) if (typeof q[k] === 'string' && Object.hasOwn(WAYS_OF[k], q[k] as string)) o[k] = q[k] as string
  if (isCharacter(q.temper)) o.temper = q.temper
  else if (Array.isArray(q.temper) && q.temper.length === 4 && q.temper.every(Number.isFinite)) o.temper = q.temper.map((n: number) => Math.max(-1, Math.min(1, n))) as unknown as Temper
  if (typeof q.seed === 'number' && Number.isFinite(q.seed)) o.seed = Math.max(1, Math.min(9999, Math.floor(q.seed)))
  return Object.keys(o).length ? o : undefined
}
