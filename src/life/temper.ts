import { dice } from '../lib/dice'

// Who someone is, as it is seen in how they move: a fighter and a romantic water the same flowers with the same can, and
// nobody takes the one for the other. Four numbers (Laban's efforts, as the PERFORM study has them for personality) say it;
// they come from the traits and a little of the dice, or whole from a character picked by hand. One function makes of them
// how everything is done (`howOf`), whatever it is: no act, tool or garment has a row here. Only numbers: who has a body
// puts them on it (the lab: lab/engines/motion/temper.ts).

/** −1 to 1 each. Space: roams (−) or goes straight at it (+). Weight: light, or strong. Time: takes their time, or sudden.
 *  Flow: free, or held in. */
export type Temper = readonly [space: number, weight: number, time: number, flow: number]
export const PLAIN_TEMPER: Temper = [0, 0, 0, 0]

/** Whole characters, for a hand to pick (and for the dice): warm, every one of them, and none of them of one sex or people.
 *  `from`, `to`: the ages the dice give them to. */
export const CHARACTERS = {
  fighter: { he: 'לוחם', temper: [1, 1, 0.9, 0.5], from: 14 },
  romantic: { he: 'רומנטי', temper: [-0.45, -0.75, -0.9, -1], from: 18 },
  dreamer: { he: 'חולם', temper: [-1, -0.5, -0.9, 0.1] },
  busy: { he: 'עסוק', temper: [0.8, -0.1, 1, 0.2], from: 16 },
  shy: { he: 'ביישן', temper: [-0.1, -0.8, -0.2, 1] },
  showman: { he: 'כוכב הבמה', temper: [0.3, 0.7, 0.3, -1], from: 10 },
  grump: { he: 'רטנן עם לב', temper: [0.5, 1, -0.7, 0.8], from: 30 },
  careful: { he: 'זהיר', temper: [1, -0.5, -0.8, 0.8] },
  playful: { he: 'שובב', temper: [-0.9, -0.5, 1, -0.9], to: 60 },
} as const satisfies Record<string, { he: string; temper: Temper; from?: number; to?: number }>
export type Character = keyof typeof CHARACTERS
export const isCharacter = (v: unknown): v is Character => typeof v === 'string' && Object.hasOwn(CHARACTERS, v)

const within = (v: number) => Math.max(-1, Math.min(1, v))
/** One's own: what their traits add up to, and a little that is only theirs. */
export function temperOf(traits: readonly { temper?: Temper }[], seed: number): Temper {
  const d = dice(seed).of('temper')
  const sum = (k: 0 | 1 | 2 | 3) => within(traits.reduce((s, t) => s + (t.temper?.[k] ?? 0), 0) + 0.15 * d.bell())
  return [sum(0), sum(1), sum(2), sum(3)]
}
/** How much a way of doing (what it is like, on the same four) is theirs: over 0, it suits them. */
export const suits = (like: Temper, t: Temper) => like.reduce((s, v, k) => s + v * t[k], 0)

/** What is added to a walk and a run, and to how they hold themselves in all they do (about 1 is usual; angles in radians). */
export type Going = Partial<
  Record<
    'pace' | 'stride' | 'width' | 'toes' | 'bounce' | 'sway' | 'dip' | 'twist' | 'shoulders' | 'swing' | 'late' | 'armOut' | 'bent' | 'lean' | 'bow' | 'tilt' | 'crouch' | 'lift' | 'heel' | 'nod' | 'restless' | 'fore' | 'roll' | 'loose', // prettier-ignore
    number
  >
>
/** What is added to whatever they do. */
export const DOING = {
  /** the beat; how large the back's and the head's part is; how large the hands' way */ pace: 0,
  size: 0,
  reach: 0,
  /** + from place to place at once, and still there; − evenly all the way, without a stop */ snap: 0,
  /** how much more they stop to look up from it (−1: never) */ rest: 0,
  /** what is in the hand: away from the body (metres), up; the elbows out */ away: 0,
  high: 0,
  elbow: 0,
  /** the fingers closed (+) or open; the idle arm out in the air */ curl: 0,
  out: 0,
  /** a small ring the hand makes on its way (metres) */ curve: 0,
  /** the feet apart (metres), the knees bent, the back forward, the weight on one hip, the body going from side to side */ wide: 0,
  low: 0,
  lean: 0,
  hip: 0,
  sway: 0,
  /** up and down in the knees with the beat; the chin up; the head to one side; how far it looks round */ bob: 0,
  chin: 0,
  tilt: 0,
  round: 0,
}
export type Doing = typeof DOING
export type How = { walk: Going; act: Doing }

// prettier-ignore
/** Each end of the four, all the way on. */
const ENDS: readonly (readonly [minus: { walk: Going; act: Partial<Doing> }, plus: { walk: Going; act: Partial<Doing> }])[] = [
  [
    { walk: { restless: 0.5, bow: -0.09, tilt: 0.03, sway: 0.2, toes: 0.05, nod: 0.1 }, act: { round: 0.3, chin: 0.12, rest: 0.6, tilt: 0.04, away: 0.02 } },
    { walk: { restless: -0.4, sway: -0.2, twist: -0.15, toes: -0.05, bow: 0.04 }, act: { rest: -0.5, lean: 0.05, chin: -0.02 } },
  ],
  [
    { walk: { heel: -0.35, fore: 0.25, lift: 0.25, bounce: 0.2, width: -0.35, lean: -0.02 }, act: { high: 0.04, curl: -0.35, wide: -0.02, lean: -0.04, elbow: 0.06 } },
    { walk: { heel: 0.45, width: 0.5, armOut: 0.11, shoulders: 0.6, roll: 0.45, crouch: 0.014, swing: 0.2, lean: 0.06 }, act: { size: 0.15, reach: 0.12, wide: 0.055, low: 0.045, lean: 0.06, elbow: 0.3, curl: 0.5, bob: 0.014, high: -0.03 } },
  ],
  [
    { walk: { pace: -0.16, late: 0.6, stride: 0.03, swing: -0.1, lean: -0.03, heel: -0.1 }, act: { pace: -0.28, snap: -0.35, rest: 0.4, curve: 0.012 } },
    { walk: { pace: 0.18, bent: 0.6, swing: 0.25, late: -0.6, lean: 0.15 }, act: { pace: 0.32, snap: 0.6, rest: -0.4, lean: 0.03 } },
  ],
  [
    { walk: { swing: 0.35, loose: 0.22, sway: 0.9, twist: 0.4, dip: 0.8, late: 0.3, armOut: 0.1, lean: -0.07, bow: -0.06, tilt: 0.06, bounce: 0.25 }, act: { reach: 0.4, size: 0.25, away: 0.045, high: 0.03, out: 0.8, curve: 0.025, hip: 0.07, sway: 0.035, lean: -0.05, tilt: 0.11, elbow: 0.1, chin: 0.05 } },
    { walk: { swing: -0.35, armOut: -0.04, bounce: -0.3, sway: -0.3, twist: -0.3, bow: 0.05, stride: -0.04 }, act: { reach: -0.25, size: -0.2, away: -0.05, elbow: -0.15, wide: -0.015, chin: -0.06 } },
  ],
]
const add = (to: Record<string, number>, o: Record<string, number>, by: number) => {
  for (const k of Object.keys(o)) to[k] = (to[k] ?? 0) + o[k] * by
}
/** How everything is done by someone of this temper. */
export function howOf(t: Temper): How {
  const how: How = { walk: {}, act: { ...DOING } }
  for (const [k, [minus, plus]] of ENDS.entries()) {
    const v = within(t[k])
    const end = v < 0 ? minus : plus
    add(how.walk as Record<string, number>, end.walk as Record<string, number>, Math.abs(v))
    add(how.act, end.act as Record<string, number>, Math.abs(v))
  }
  return how
}
