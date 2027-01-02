import type { V3 } from '../sdf'
import type { hairline } from '../hair'

// The cuts that are of single hairs (grow.ts): what a style says of its hair, and nothing of how it lies or moves. Lengths in metres
// on the middle head, places from its middle. What is no head of loose hairs (locs, rows, thin plaits: each a rope of its own) stays
// as it was sculpted (hairs.ts), and so does every style from afar.

/** Which way short hair is combed: round from the crown, back, to the sides of its parting, straight out of the head. */
export type Way = 'crown' | 'back' | 'side' | 'out'
export type Stand = {
  /** how long it is on the top, on the sides, at the back low down */
  top: number
  side: number
  back?: number
  way: Way
  /** how much of its way is out of the head: 0 lies, 1 stands */
  lift: number
  /** no further off the head than this (combed down) */
  flat?: number
  /** the top starts so high, and how much lower towards the back */
  from?: [y: number, back: number]
  /** only so far from the middle is it long */
  strip?: number
  /** all cut at one height */
  level?: number
}
export type Tie = {
  /** where on the head it is tied, and which way the hair leaves it */
  at: V3
  out: V3
  /** a tail, a plait of three, a coil, a ball of curls */
  as: 'tail' | 'plait' | 'bun' | 'puff'
  /** how thick where it is tied, and how long from there (of a coil and a ball: how big) */
  r: number
  long: number
  /** nothing is seen of what ties it */
  hid?: boolean
}
export type Cut = {
  /** loose: how far under the head's middle it comes down */
  low?: number
  /** how far to the side it parts */
  part?: number
  /** a wave or a curl: how round, and how far down it one round of it goes */
  curl?: [round: number, turn: number]
  /** a fringe: how far over the head's middle it ends; `open`: parted */
  fringe?: number
  open?: boolean
  /** combed back from the face */
  behind?: boolean
  /** all of it over one shoulder */
  over?: 1 | -1
  /** how much shorter the front is, and how evenly it is cut (0: each where it ends) */
  layers?: number
  blunt?: boolean
  /** short: it stands by its own stiffness */
  stand?: Stand
  /** gathered: what grows over `above` (all of it if nothing is said) goes to the tie of its side */
  ties?: Tie[]
  above?: number
  /** a plait laid round the head: how thick */
  crown?: number
  /** how many wisps it gathers in, and how much (0 to 1) */
  wisps?: [count: number, pull: number]
  line?: Parameters<typeof hairline>[0]
  /** how much of it grows on the top (1: all) */
  thin?: number
}
const both = (t: Tie): Tie[] => [t, { ...t, at: [-t.at[0], t.at[1], t.at[2]], out: [-t.out[0], t.out[1], t.out[2]] }]
const SHORT = { burn: 0.012, temple: 0.003, nape: 0.005 }
export const CUTS: Record<string, Cut> = {
  long: { low: 0.29, part: 0.026, curl: [0.005, 0.13], layers: 0.03 },
  straight: { low: 0.33 },
  waves: { low: 0.3, part: -0.026, curl: [0.0095, 0.1], layers: 0.035 },
  'fringe-long': { low: 0.27, fringe: 0.036 },
  shoulder: { low: 0.175, part: 0.024, curl: [0.0035, 0.13] },
  'swept-behind': { low: 0.31, behind: true },
  'side-waves': { low: 0.31, part: -0.03, curl: [0.0095, 0.1], over: 1 },
  curtains: { low: 0.235, fringe: 0.052, open: true, curl: [0.0035, 0.14], layers: 0.045 },
  lob: { low: 0.135, part: 0.03, blunt: true },
  tucked: { low: 0.135, part: 0.02, curl: [0.004, 0.12], behind: true },
  bob: { low: 0.086, fringe: 0.036, blunt: true },
  'bob-open': { low: 0.082, part: -0.022, curl: [0.004, 0.09] },
  bowl: { low: 0.03, fringe: 0.042, blunt: true },
  'curly-bob': { low: 0.075, part: 0.02, curl: [0.0085, 0.045] },
  'long-curls': { low: 0.24, part: 0.02, curl: [0.0095, 0.05], layers: 0.03 },
  'half-up': { low: 0.28, curl: [0.004, 0.13], above: 0.066, ties: [{ at: [0, 0.1, -0.085], out: [0, 0.75, -0.66], as: 'bun', r: 0.03, long: 0.024, hid: true }] },
  // ── tied ──
  'high-pony': { ties: [{ at: [0, 0.104, -0.085], out: [0, 0.7, -0.7], as: 'tail', r: 0.014, long: 0.3 }] },
  ponytail: { line: { burn: 0.004 }, ties: [{ at: [0, 0.066, -0.11], out: [0, 0.35, -0.94], as: 'tail', r: 0.0135, long: 0.24 }] },
  'low-pony': { line: { burn: 0.006 }, ties: [{ at: [0, -0.036, -0.1], out: [0, -0.35, -0.94], as: 'tail', r: 0.0125, long: 0.24 }] },
  pigtails: { ties: both({ at: [0.084, 0.035, -0.045], out: [0.92, 0.35, -0.1], as: 'tail', r: 0.0115, long: 0.19 }) },
  bunches: { fringe: 0.042, ties: both({ at: [0.074, -0.03, -0.045], out: [0.9, -0.3, 0.2], as: 'tail', r: 0.0115, long: 0.13 }) },
  'side-plait': { ties: [{ at: [0.064, -0.045, -0.062], out: [0.62, -0.55, 0.55], as: 'plait', r: 0.0125, long: 0.29 }] },
  'back-plait': { ties: [{ at: [0, 0.03, -0.108], out: [0, -0.5, -0.86], as: 'plait', r: 0.0145, long: 0.32 }] },
  plaits: { ties: both({ at: [0.072, -0.035, -0.045], out: [0.6, -0.6, 0.5], as: 'plait', r: 0.0105, long: 0.2 }) },
  'crown-plait': { crown: 0.0125, ties: [{ at: [0, 0.1, -0.05], out: [0, 1, -0.3], as: 'bun', r: 0.001, long: 0.001, hid: true }] },
  bun: { line: { temple: 0.003 }, ties: [{ at: [0, 0.1, -0.095], out: [0, 0.62, -0.78], as: 'bun', r: 0.044, long: 0.032, hid: true }] },
  'top-knot': { line: { burn: 0.002 }, ties: [{ at: [0, 0.125, -0.036], out: [0, 1, -0.2], as: 'bun', r: 0.041, long: 0.032, hid: true }] },
  'low-bun': { line: { high: 0.001, temple: 0.002, burn: 0.006 }, ties: [{ at: [0, -0.03, -0.1], out: [0, -0.1, -1], as: 'bun', r: 0.039, long: 0.029, hid: true }] },
  'man-bun': { line: { burn: 0.014 }, ties: [{ at: [0, 0.085, -0.1], out: [0, 0.55, -0.83], as: 'bun', r: 0.027, long: 0.023, hid: true }] },
  'space-buns': { ties: both({ at: [0.062, 0.095, -0.03], out: [0.62, 0.78, -0.05], as: 'bun', r: 0.033, long: 0.027, hid: true }) },
  puffs: { ties: both({ at: [0.064, 0.088, -0.036], out: [0.62, 0.72, -0.12], as: 'puff', r: 0.017, long: 0.05 }), curl: [0.0035, 0.015] },
  // ── short ──
  pixie: { part: 0.036, line: { burn: 0.012, nape: 0.008, temple: 0.001 }, stand: { top: 0.07, side: 0.04, back: 0.03, way: 'side', lift: 0.3, flat: 0.014 }, wisps: [170, 0.4] },
  swept: { line: { high: 0.001, temple: 0.008, burn: 0.012 }, stand: { top: 0.075, side: 0.035, back: 0.025, way: 'back', lift: 0.4, flat: 0.018 }, wisps: [170, 0.35] },
  short: { line: { burn: 0.014, nape: 0.006, temple: 0.004 }, stand: { top: 0.05, side: 0.024, back: 0.022, way: 'crown', lift: 0.35, flat: 0.014 }, wisps: [190, 0.35] },
  crop: { line: SHORT, stand: { top: 0.013, side: 0.008, way: 'crown', lift: 0.35 } },
  buzz: { line: { burn: 0.004, temple: 0.012, high: 0.006, nape: 0.002 }, stand: { top: 0.005, side: 0.004, way: 'crown', lift: 0.5 } },
  quiff: { line: { burn: 0.01, temple: 0.006 }, stand: { top: 0.07, side: 0.012, back: 0.012, way: 'back', lift: 0.72, from: [0.06, 0.1] }, wisps: [120, 0.45] },
  'side-part': {
    part: 0.034,
    line: { high: 0.001, temple: 0.005, burn: 0.012, nape: 0.003 },
    stand: { top: 0.065, side: 0.022, back: 0.018, way: 'side', lift: 0.4, flat: 0.015 },
    wisps: [120, 0.45],
  },
  undercut: { part: 0.046, line: { burn: 0.004, temple: 0.004, nape: 0.002 }, stand: { top: 0.08, side: 0.004, way: 'side', lift: 0.4, flat: 0.02, from: [0.062, 0.14] }, wisps: [110, 0.45] },
  'wavy-back': { line: { burn: 0.01, temple: 0.004 }, stand: { top: 0.09, side: 0.06, back: 0.05, way: 'back', lift: 0.35, flat: 0.024 }, curl: [0.004, 0.05], wisps: [120, 0.6] },
  receding: { line: { high: 0.011, temple: 0.03, burn: 0.01 }, stand: { top: 0.045, side: 0.02, back: 0.018, way: 'back', lift: 0.25, flat: 0.01 }, wisps: [110, 0.4] },
  'thin-top': { thin: 0.14, line: { burn: 0.012, temple: 0.012, high: 0.01, nape: 0.004 }, stand: { top: 0.06, side: 0.024, back: 0.02, way: 'back', lift: 0.15, flat: 0.008 }, wisps: [120, 0.3] },
  spiky: { line: { burn: 0.01, temple: 0.003, nape: 0.003 }, stand: { top: 0.045, side: 0.012, back: 0.012, way: 'out', lift: 1, from: [0.055, 0.12] }, wisps: [46, 0.92] },
  crest: { line: { burn: 0.004, temple: 0.004 }, stand: { top: 0.045, side: 0.004, way: 'out', lift: 1, from: [0.02, 0], strip: 0.018 }, wisps: [60, 0.5] },
  messy: { line: { burn: 0.008, nape: 0.008 }, stand: { top: 0.07, side: 0.05, back: 0.045, way: 'crown', lift: 0.55 }, curl: [0.004, 0.05], wisps: [60, 0.8] },
  // ── curls ──
  curls: { line: { high: 0.002 }, stand: { top: 0.085, side: 0.07, way: 'crown', lift: 0.75 }, curl: [0.008, 0.026], wisps: [150, 0.9] },
  'top-curls': { line: SHORT, stand: { top: 0.08, side: 0.01, back: 0.01, way: 'crown', lift: 0.8, from: [0.058, 0.1] }, curl: [0.0075, 0.025], wisps: [110, 0.9] },
  'fade-curls': { line: { burn: 0.005, temple: 0.005, nape: 0.002 }, stand: { top: 0.05, side: 0.004, way: 'crown', lift: 0.9, from: [0.068, 0.16] }, curl: [0.0055, 0.018], wisps: [130, 0.9] },
  'soft-set': { line: { high: 0.002, temple: 0.002, burn: 0.004, nape: 0.004 }, stand: { top: 0.075, side: 0.06, way: 'crown', lift: 0.6 }, curl: [0.0115, 0.04], wisps: [80, 0.92] },
  afro: { line: { high: 0.002 }, stand: { top: 0.075, side: 0.07, way: 'out', lift: 1 }, curl: [0.0035, 0.014], wisps: [200, 0.25] },
  'flat-top': { line: { burn: 0.008, temple: 0.004, nape: 0.002 }, stand: { top: 0.07, side: 0.005, way: 'out', lift: 1, from: [0.06, 0.05], level: 0.152 }, curl: [0.0022, 0.011], wisps: [200, 0.2] },
}
