import type { Part, Sex } from '../../../src/life/self'
import type { Hand } from '../../../src/life/who'
import type { Ways } from '../../engines/motion/ways'
import type { Feature, Move } from './faceFields'
import type { Slot } from './kit'
import { LIMIT, type Marks, type Recipe, type Teeth, type Worn } from './recipe'
import { BASE, type Field, type Shape } from './shape'
import { frameAt, HERS, HIS, isGrown, isWoman, touched, type Touches } from './touches'

// People from few words. A player moves six things (how tall, how old, a woman's or a man's frame, weight, muscle, the
// head); the fifteen numbers of a shape follow from rows of real proportions, so whoever is made stands right.

/** How far weight and muscle go past "really" (1): the heaviest and the strongest there are, grown people only. */
export const MOST = { weight: 1.5, muscle: 1.6 } as const
/** `age` in years; `frame` 0 a woman's to 1 a man's; `weight` and `muscle` −1 to MOST; `height` in metres. `cut`: how sharply
 *  the muscles show on a bare trunk (0 to 1), besides what their size gives. */
export type Figure = {
  height: number
  age: number
  frame: number
  /** who they are, where the frame alone does not say it; and of whoever changed, how far each part of them went from what
   *  they were born with (0 to 1; `frame` is on the side they went to: ./self.ts) */
  is?: Sex
  went?: Readonly<Record<Part, number>>
  weight: number
  muscle: number
  cut?: number
  head?: number
  /** its own proportions, −1 to 1 from what the rest makes of it */ by?: Partial<Record<Tweak, number>>
}
/** What may be set by hand over a figure, and how far each way it goes. */
export const TWEAKS = { shoulder: 0.15, bust: 0.6, waist: 0.12, belly: 0.55, hip: 0.15, legs: 0.09, arms: 0.075, limb: 0.17, neck: 0.2, hands: 0.15, feet: 0.15 } as const satisfies Partial<
  Record<Field, number>
>
export type Tweak = keyof typeof TWEAKS
/** A grown body's whole build in one press: the proportions that make it, over which each may still be moved. */
export const FORMS: { id: string; he: string; who: Sex; by: Partial<Record<Tweak, number>> }[] = [
  { id: 'hourglass', he: 'שעון חול', who: 'woman', by: { shoulder: 0, bust: 0.5, waist: -0.9, belly: -0.3, hip: 0.6, limb: 0 } },
  { id: 'pear', he: 'אגס', who: 'woman', by: { shoulder: -0.5, bust: -0.1, waist: -0.4, belly: 0, hip: 1, limb: 0.35 } },
  { id: 'apple', he: 'תפוח', who: 'woman', by: { shoulder: 0.1, bust: 0.6, waist: 0.8, belly: 0.7, hip: -0.2, limb: -0.2 } },
  { id: 'straight', he: 'ישר', who: 'woman', by: { shoulder: 0, bust: -0.6, waist: 0.5, belly: 0, hip: -0.7, limb: -0.2 } },
  { id: 'athletic', he: 'ספורטיבי', who: 'woman', by: { shoulder: 0.6, bust: -0.2, waist: -0.4, belly: -0.4, hip: 0, limb: 0.2 } },
  { id: 'wedge', he: 'משולש', who: 'man', by: { shoulder: 0.9, waist: -0.8, belly: -0.3, hip: -0.5, limb: 0.1 } },
  { id: 'column', he: 'ישר', who: 'man', by: { shoulder: -0.3, waist: 0.1, belly: 0, hip: 0, limb: -0.3 } },
  { id: 'barrel', he: 'חבית', who: 'man', by: { shoulder: 0.4, waist: 0.9, belly: 0.7, hip: 0, limb: 0.4 } },
]
type Row = Omit<Shape, 'tall' | 'mass' | 'round' | 'seat' | 'cut' | 'apple' | 'paunch' | 'full'> & { m: number }
const row = (m: number, ...v: number[]): Row => {
  const [head, legs, trunk, arms, shoulder, chest, waist, hip, bust, belly, limb, muscle, neck, hands, feet, stoop] = v
  return { m, head, legs, trunk, arms, shoulder, chest, waist, hip, bust, belly, limb, muscle, neck, hands, feet, stoop }
}
//                        m    head  legs trunk arms  shou  chest waist hip  bust belly limb musc neck hands feet stoop
const ROWS: [age: number, woman: Row, man: Row][] = [
  [7, row(1.24, 1.28, 0.88, 0.95, 0.92, 0.8, 0.84, 0.92, 0.86, 0, 0.2, 0.88, 0, 0.74, 1.06, 1.06, 0), row(1.25, 1.28, 0.88, 0.95, 0.92, 0.81, 0.85, 0.92, 0.86, 0, 0.18, 0.89, 0, 0.75, 1.06, 1.06, 0)],
  [
    12,
    row(1.51, 1.13, 0.99, 0.95, 0.98, 0.83, 0.84, 0.85, 0.89, 0.08, 0.06, 0.85, 0.02, 0.76, 1.05, 1.06, 0),
    row(1.5, 1.14, 0.98, 0.96, 0.98, 0.85, 0.85, 0.88, 0.87, 0, 0.08, 0.87, 0.05, 0.78, 1.07, 1.08, 0),
  ],
  [
    16,
    row(1.64, 1.06, 1.03, 0.96, 1, 0.85, 0.86, 0.82, 0.98, 0.5, 0.02, 0.86, 0.05, 0.79, 1.03, 1.02, 0.05),
    row(1.73, 1.04, 1.04, 0.97, 1.02, 0.91, 0.89, 0.85, 0.91, 0, 0, 0.88, 0.2, 0.86, 1.09, 1.08, 0.1),
  ],
  // (up to 18 as the two round it make it; a grown woman's own build is from there on)
  [
    18,
    row(1.645, 1.055, 1.0283, 0.9617, 0.9967, 0.8517, 0.8617, 0.82, 0.9917, 0.5583, 0.025, 0.8617, 0.05, 0.79, 1.0283, 1.0167, 0.0417),
    row(1.7383, 1.0317, 1.035, 0.9767, 1.0183, 0.9217, 0.9033, 0.865, 0.92, 0, 0.0083, 0.9, 0.2417, 0.8833, 1.09, 1.075, 0.0833),
  ],
  [
    24,
    row(1.67, 1.03, 1.0225, 0.967, 0.98, 0.858, 0.869, 0.78, 1.12, 1, 0.03, 0.87, 0.04, 0.77, 0.95, 0.96, 0),
    row(1.7667, 1.0033, 1.02, 0.9967, 1.0133, 0.9567, 0.9433, 0.91, 0.95, 0, 0.0333, 0.96, 0.3667, 0.9533, 1.09, 1.06, 0.0333),
  ],
  [
    28,
    row(1.67, 1.03, 1.02, 0.97, 0.98, 0.86, 0.87, 0.785, 1.13, 1, 0.04, 0.875, 0.04, 0.77, 0.95, 0.96, 0),
    row(1.78, 0.99, 1.01, 1.01, 1.01, 0.98, 0.97, 0.94, 0.97, 0, 0.05, 1, 0.45, 1, 1.09, 1.05, 0),
  ],
  [
    50,
    row(1.65, 1.03, 1.0, 0.97, 0.98, 0.86, 0.9, 0.86, 1.15, 1.08, 0.17, 0.9, 0.02, 0.81, 0.96, 0.97, 0.09),
    row(1.77, 1, 1, 1.01, 1.01, 0.98, 1, 1.02, 1, 0, 0.25, 1.01, 0.35, 1.04, 1.09, 1.05, 0.1),
  ],
  [
    75,
    row(1.57, 1.05, 0.95, 0.97, 0.96, 0.82, 0.89, 0.95, 1.13, 0.98, 0.28, 0.88, 0, 0.82, 0.96, 0.97, 0.6),
    row(1.69, 1.03, 0.96, 0.99, 0.99, 0.93, 0.97, 1.04, 0.99, 0, 0.35, 0.94, 0.1, 0.95, 1.1, 1.05, 0.55),
  ],
]
const KEYS = ['m', 'head', 'legs', 'trunk', 'arms', 'shoulder', 'chest', 'waist', 'hip', 'bust', 'belly', 'limb', 'muscle', 'neck', 'hands', 'feet', 'stoop'] as const
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const within = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** How tall a person of an age may be: shortest, usual, tallest. */
export function heights(age: number, frame: number): [number, number, number] {
  const m = rowOf(age, frame).m
  const [lo, hi] = age < 10 ? [0.1, 0.1] : age < 14 ? [0.13, 0.12] : [0.16, 0.17]
  return [m - lo, m, m + hi]
}
/** A figure with some of it set by hand. Older or younger than it was, it is as tall for its age as it was for the other. */
export function laid(f: Figure, by: Partial<Figure>): Figure {
  const out = { ...f, ...by }
  const [lo, mid, hi] = heights(out.age, frameAt(out, 'bones'))
  if (by.height === undefined) {
    const [a, b, c] = heights(f.age, frameAt(f, 'bones'))
    out.height = f.height < b ? mid - ((mid - lo) * (b - f.height)) / (b - a) : mid + ((hi - mid) * (f.height - b)) / (c - b)
  }
  const most = isGrown(out) ? MOST : { weight: 1, muscle: 1 }
  return { ...out, height: within(out.height, lo, hi), weight: within(out.weight, -1, most.weight), muscle: within(out.muscle, -1, most.muscle) }
}
/** The part of a body that each number goes with, for whoever changed; the others are the bones'. */
const PART_OF: Partial<Record<(typeof KEYS)[number], Part>> = {
  shoulder: 'shoulders', chest: 'shoulders', waist: 'waist', belly: 'waist', hip: 'hips', bust: 'chest', limb: 'strength', muscle: 'strength', neck: 'strength', hands: 'hands',
} // prettier-ignore
/** `frame`: of each part, or of all the body. */
function rowOf(age: number, frame: number | ((part: Part | 'bones') => number)): Row {
  const a = within(age, ROWS[0][0], ROWS[ROWS.length - 1][0])
  const j = Math.max(
    1,
    ROWS.findIndex((r) => r[0] >= a),
  )
  const [p, q] = [ROWS[j - 1], ROWS[j]]
  const t = (a - p[0]) / (q[0] - p[0])
  const out = {} as Row
  for (const k of KEYS) {
    const at = typeof frame === 'number' ? frame : frame(PART_OF[k] ?? 'bones')
    out[k] = mix(mix(p[1][k], p[2][k], at), mix(q[1][k], q[2][k], at), t)
  }
  return out
}
/** The numbers of a figure. `more`: what was added to it (touches.ts). */
export function shapeOf(f: Figure, more: Partial<Record<Field, number>> = {}): Shape {
  const r = rowOf(f.age, (part) => frameAt(f, part))
  const [lo, , hi] = heights(f.age, frameAt(f, 'bones'))
  const height = within(f.height, lo, hi)
  const d = height - r.m
  const young = f.age < 14
  const grown = isGrown(f)
  const w = within(f.weight, -1, grown ? MOST.weight : 1) * (young ? 0.6 : 1)
  const strong = within(f.muscle, -1, grown ? MOST.muscle : 1) * (young ? 0.3 : 1)
  const m = Math.min(1, strong)
  // (from well trained on, it is the arms, the back and the thighs that grow)
  const mass = grown ? 0.35 * within((strong - 0.55) / 0.45, 0, 1) + 1.1 * Math.max(0, strong - 1) : 0
  // (the last of the way does most: from well built it goes on to really big)
  const up = Math.max(0, w) * (0.5 + 0.5 * Math.max(0, w))
  const down = Math.max(0, -w)
  const she = 1 - frameAt(f, 'chest')
  const s: Shape = {
    tall: 1,
    head: within((r.head - 0.35 * d) * (f.head ?? 1), 0.9, 1.32),
    legs: within(r.legs + 0.42 * d, 0.86, 1.1),
    trunk: within(r.trunk + 0.1 * d, 0.92, 1.05),
    arms: within(r.arms + 0.3 * d, 0.88, 1.08),
    shoulder: r.shoulder + 0.02 * w + 0.08 * m,
    chest: r.chest + 0.23 * up - 0.07 * down + 0.07 * m,
    waist: r.waist + 0.38 * up - 0.1 * down - 0.02 * m,
    hip: r.hip + 0.2 * up - 0.09 * down,
    bust: young ? r.bust : Math.max(0, r.bust + (0.15 * w + 0.3 * up) * she),
    belly: within(r.belly * (1 - down) + up * mix(0.6, 0.85, frameAt(f, 'waist')) - 0.12 * Math.max(0, m) - 0.9 * Math.max(0, w - 1), 0, 1.1),
    limb: r.limb + 0.33 * up - 0.13 * down + 0.07 * m,
    muscle: within(r.muscle + 0.5 * m, 0, 1),
    neck: r.neck + 0.26 * up - 0.07 * down + 0.1 * m,
    hands: r.hands,
    feet: r.feet,
    mass: mass * mix(0.7, 1, frameAt(f, 'strength')),
    round: 0,
    full: 0,
    seat: 0,
    cut: grown ? within(0.75 * Math.max(0, strong) + (f.cut ?? 0), 0, 1.25) * within(1.15 - 1.5 * Math.max(0, w) + 0.4 * down, 0, 1) : 0,
    // (past really heavy it is the whole middle that grows, not one place of it)
    paunch: 1.7 * Math.max(0, w - 1),
    // (most men have one and women none; it is the last to go, so it stays on a woman who was born a man. More on a slim neck)
    apple: within((frameAt(f, 'apple') - 0.45) / 0.35, 0, 1) * within((f.age - 14) / 4, 0, 1) * (1 - 0.6 * Math.max(0, Math.min(1, w)) + 0.25 * down),
    stoop: r.stoop,
  }
  // (a girl's chest is her age's: there is nothing to set there before she is grown)
  for (const [k, far] of Object.entries(TWEAKS) as [Tweak, number][]) {
    const by = within(f.by?.[k] ?? 0, -1, 1)
    if (k !== 'bust') s[k] += far * by
    // (hers alone, and there is further to go up than down: of grown women some have hardly any, and some a great deal)
    else if (grown) s.bust += far * by * (by > 0 ? 2.6 : 1.25) * within(1.25 * she, 0, 1)
  }
  if (grown) {
    // (what is over the usual is all in the dome)
    s.full += 0.5 * s.bust + 0.35 * Math.max(0, s.bust - 1)
    s.bust = 0.5 * Math.min(1, s.bust)
  }
  if (grown) for (const [k, v] of Object.entries(more) as [Field, number][]) s[k] += v
  s.legs = within(s.legs, 0.82, 1.15)
  s.arms = within(s.arms, 0.85, 1.12)
  s.bust = young ? r.bust : within(s.bust, 0, 1.75)
  s.full = within(s.full, 0, 2.2)
  s.round = within(s.round, 0, 2)
  s.belly = within(s.belly, 0, 1.3)
  s.shoulder = within(s.shoulder, 0.78, 1.16)
  s.chest = within(s.chest, 0.77, 1.42)
  // (the shoulders' own field is over the chest's, which carries the arms out too)
  s.shoulder -= 0.5 * (s.chest - BASE.chest)
  s.hip = within(s.hip, 0.81, 1.38) + 0.24 * Math.max(0, w - 1)
  s.waist = within(Math.max(s.waist, (grown ? 0.66 : 0.74) * s.hip), grown ? 0.71 : 0.75, 1.48) - 0.1 * Math.max(0, w - 1)
  s.limb = within(s.limb, 0.76, 1.46)
  s.neck = within(s.neck, 0.7, 1.44)
  s.mass = within(s.mass, 0, 1.15)
  s.cut = within(s.cut, 0, 1.25)
  s.tall = height / (1.749 + 0.271 * (s.head - 1) + 0.75 * (s.legs - 1) + 0.42 * (s.trunk - 1))
  return s
}
/** What an age, a frame and a weight do to a face, before its own features. */
export function faceOf(age: number, frame: number, weight = 0): Partial<Record<Feature, number>> {
  const kid = within((15 - age) / 8, 0, 1)
  const old = within((age - 45) / 30, 0, 1)
  const man = frame * within((age - 11) / 8, 0, 1)
  const she = (1 - frame) * within((age - 9) / 9, 0, 1)
  // (past really heavy the face hardly follows)
  const fat = Math.min(1, Math.max(0, weight)) + 0.25 * Math.max(0, weight - 1)
  const thin = Math.max(0, -weight) * (1 - kid)
  return {
    jaw: mix(-0.06, 0.05, frame) * (1 - kid),
    chin: 0.62 * man + 0.1 * she,
    // (from the child's own head on, there is little to do: under fourteen it is `head-child`)
    faceLong: -0.055 * kid + 0.02 * man + 0.02 * old,
    full: 0.1 * kid + 0.9 * fat - 0.35 * thin + 0.08 * she,
    bones: 0.25 * she + 0.1 * man + 0.7 * thin - 0.3 * fat + 0.25 * old,
    forehead: 0.5 * kid + 0.2 * she - 0.15 * man,
    chinWide: 0.07 + 0.09 * man - 0.05 * she + 0.17 * fat,
    sag: 0.85 * old + 0.2 * fat * within((age - 25) / 30, 0, 1),
    hood: 0.7 * old + 0.15 * man,
    noseRoot: -0.1 * she + 0.1 * man,
    noseHump: -0.15 * she + 0.12 * man + 0.2 * old,
    noseTip: -0.08 * she + 0.04 * man + 0.1 * old,
    muzzle: -0.22 * (1 - kid) - 0.1 * old,
    mouthHigh: 0.3 * kid - 0.1 * old,
    lipTop: -0.1 * old,
    eyeOpen: 0.04 + 0.05 * kid - 0.09 * old,
    earsOut: 0.2 * kid,
    cheek: 0.05 * kid + 0.25 * she - 0.15 * man - 0.1 * old + 0.35 * fat - 0.3 * thin,
    wide: 0.02 * fat,
    ridge: 0.75 * man - 0.55 * she - 0.7 * kid,
    eyeSize: 0.08 + 0.08 * kid + 0.06 * she - 0.05 * man - 0.05 * old,
    eyeApart: 0.02 + 0.025 * kid + 0.02 * she,
    eyeTilt: 0.12 * she - 0.3 * old,
    noseWide: 0.12 * man - 0.09 * she + 0.1 * old,
    noseLong: 0.06 * man - 0.03 * she + 0.12 * old,
    noseOut: 0.2 * man - 0.08 * she + 0.14 * old,
    noseUp: 0.45 * kid + 0.35 * she - 0.25 * old,
    lipsFull: 0.14 * she - 0.1 * man + 0.1 * kid - 0.2 * old,
    lipsWide: -0.13 * kid - 0.02 * she + 0.03 * man,
    // (brows a little open at the middle: at rest a face is friendly)
    browTilt: -0.2 - 0.12 * kid - 0.1 * old,
    browThick: 0.25 * she + 0.1 * man - 0.1 * kid,
    browHigh: 0.15 * she - 0.1 * man + 0.2 * kid,
    ears: 0.05 * kid + 0.24 * old,
  }
}

/** Which part of a face a feature goes with, for whoever changed; the rest is the face's. */
const FACE_PART: Partial<Record<Feature, Part>> = {
  jaw: 'jaw', chin: 'jaw', chinWide: 'jaw', faceLong: 'jaw',
  ridge: 'brow', browThick: 'brow', browHigh: 'brow', forehead: 'brow', hood: 'brow', noseRoot: 'brow',
} // prettier-ignore
/** What a figure does to its face: as `faceOf`, but each part of a changed one by how far that part went. */
export function faceIn(f: Figure): Partial<Record<Feature, number>> {
  const by = (part: Part) => faceOf(f.age, frameAt(f, part), f.weight)
  const out = by('face')
  if (!f.went) return out
  const of = { jaw: by('jaw'), brow: by('brow') } as Partial<Record<Part, typeof out>>
  for (const [k, p] of Object.entries(FACE_PART) as [Feature, Part][]) out[k] = of[p]![k]
  return out
}

/** A child's face keeps to these whatever is asked: past them the mouth's bone comes out before the nose, and the face stops
 *  being a child's. */
const CHILD: Partial<Record<Feature, [number, number]>> = {
  muzzle: [-0.7, 0.1], noseOut: [-0.3, 0.3], noseLong: [-0.12, 0.08], noseRoot: [-0.6, 0.5], noseHump: [-0.4, 0.3], noseWide: [-0.2, 0.26], noseTip: [-0.2, 0.3],
  chin: [-0.5, 0.5], full: [-0.2, 0.42], cheek: [-0.3, 0.45], wide: [-0.07, 0.06], chinWide: [-0.08, 0.3], bones: [-0.5, 0.5], sag: [0, 0], hood: [-0.4, 0.7], ridge: [-1, 0], bags: [0, 0.15], cleft: [0, 0.2], temples: [0, 0.3], underbite: [-0.1, 0.05], noseBent: [-0.25, 0.25], eyeOut: [-0.3, 0.6], jaw: [-0.08, 0.08], lipsFull: [-0.12, 0.34], browThick: [-0.4, 0.2], browTilt: [-0.9, 0.05], browArch: [-0.5, 0.7],
} // prettier-ignore
const P = (id: string, ...colors: (string | null)[]): Worn => (colors.length ? { id, colors } : { id })
/** A person as a player makes them: this is what is kept, copied and sent. `face`: how much each feature differs from
 *  what the age and the frame give. */
export type Wish = {
  figure: Figure
  skin: string
  lips?: string
  red?: number
  paint?: number
  stubble?: number
  eye: string
  hair: string
  tips?: string
  face?: Partial<Record<Feature, number>>
  rest?: Partial<Record<Move, number>>
  marks?: Marks
  /** the right eye's colour, when it is another; teeth; how much of the hair is white (0 to 1) */
  eye2?: string
  teeth?: Teeth
  white?: number
  /** what they had done, and how much (touches.ts) */
  touches?: Touches
  comb?: Recipe['comb']
  /** what is in their hand: a tool's name (lab/engines/tools), and the number it is made of */
  hold?: { what: string; seed: number }
  /** their own way to walk, run, stand, sit and do things (lab/engines/motion/ways.ts) */
  moves?: Ways
  /** who they are (lab/engines/life/who.ts): the number their sheet is thrown from, and what a hand set on it */
  who?: { seed: number; hand: Hand }
  parts: Partial<Record<Slot, Worn>>
}
/** A redder, darker colour of a skin: for its lips and cheeks. */
export function tintOf(skin: string): { lips: string; blush: string } {
  const n = parseInt(skin.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const h = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
  return { lips: `#${h(r * 0.83)}${h(g * 0.5)}${h(b * 0.52)}`, blush: `#${h(r * 0.93)}${h(g * 0.48)}${h(b * 0.42)}` }
}
/** A bare nail's colour: the skin's, a little paler and pinker. */
const nailOf = (skin: string) =>
  `#${[1, 3, 5]
    .map((k, a) => {
      const v = parseInt(skin.slice(k, k + 2), 16)
      return Math.round(v + (255 - v) * [0.22, 0.1, 0.14][a])
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
/** High hair cannot stand up in a hat: what it looks like combed down under one (the words keep the real one). */
const UNDER_HAT: Record<string, string> = {
  'top-curls': 'crop', 'fade-curls': 'crop', 'flat-top': 'crop', spiky: 'crop', crest: 'crop', quiff: 'short', undercut: 'short', messy: 'short', bun: 'low-bun', 'top-knot': 'low-bun', 'man-bun': 'low-bun',
  'crown-plait': 'low-bun', 'high-pony': 'low-pony', ponytail: 'low-pony', 'half-up': 'long', 'space-buns': 'plaits', pigtails: 'plaits', puffs: 'plaits', afro: 'curls', 'back-plait': 'low-pony',
} // prettier-ignore
/** hats that leave the top of the head free */
export const OPEN = /band|crown|wreath|tiara|visor|bow/
export const hairUnder = (parts: Wish['parts'], open = OPEN.test(parts.hat?.id ?? '')): Wish['parts'] => {
  const to = parts.hat && !open && parts.hair && UNDER_HAT[parts.hair.id]
  return to ? { ...parts, hair: { ...parts.hair, id: to } } : parts
}
/** A whole recipe from a figure and what they wear: head, body, eyes, brows and lashes are filled in. `open`: their hat
 *  leaves the top of the head free (one sewn just now has no name that tells). */
export function person(name: string, o: Wish, open?: boolean): Recipe {
  const { figure: f } = o
  const own = faceIn(f)
  const more = touched(f, o.touches)
  const [grown, she] = [isGrown(f), isWoman(f)]
  const face = { ...own }
  for (const [k, v] of Object.entries(o.face ?? {})) face[k as Feature] = (own[k as Feature] ?? 0) + v
  for (const k of Object.keys(face) as Feature[]) {
    const [a, b] = (f.age < 14 && CHILD[k]) || LIMIT[k]
    face[k] = within(face[k]!, a, b)
  }
  // (what was added goes a little past what anyone is born with)
  for (const [k, v] of Object.entries(more.face) as [Feature, number][]) {
    const [a, b] = LIMIT[k]
    face[k] = within((face[k] ?? 0) + v, Math.min(a, face[k] ?? 0), b + 0.4 * (b - a))
  }
  if (more.straight) face.noseBent = 0
  // (a smooth lid comes lower over the eye)
  if (face.oneLid) face.eyeOpen = within((face.eyeOpen ?? 0) - 0.17 * face.oneLid, LIMIT.eyeOpen[0], LIMIT.eyeOpen[1])
  const tint = tintOf(o.skin)
  const parts = { ...hairUnder(o.parts, open) }
  // (long nails, great lashes: a grown woman's; no shirt: a grown man's)
  for (const [s, w] of Object.entries(parts) as [Slot, Worn][]) if (HERS.includes(w.id) && !(grown && she)) delete parts[s]
  if (o.parts.hands) delete parts.nails
  const grew = parts.hair && more.hair[parts.hair.id]
  if (grew) parts.hair = { ...parts.hair, id: grew }
  if (parts.top && HIS.includes(parts.top.id) && !(grown && !she && !f.went)) parts.top = P('tee-in')
  const marks: Marks = { ...o.marks }
  if (!(grown && she)) {
    delete marks.lids
    delete marks.liner
    delete marks.contour
  }
  if (!grown) {
    delete marks.ink
    delete marks.tan
    delete marks.fur
  }
  if (she) delete marks.fur
  for (const k of ['liner', 'contour', 'tan'] as const) if (more.marks[k]) marks[k] = Math.max(marks[k] ?? 0, more.marks[k])
  // (a little of its own colour on any mouth; painted lips are a grown woman's)
  const paint = (o.paint ?? 0.3) + more.paint
  const bare = !(grown && she)
  return {
    v: 1,
    name,
    shape: shapeOf(f, more.shape),
    face,
    skin: {
      base: o.skin,
      lips: bare ? tint.lips : (o.lips ?? tint.lips),
      blush: tint.blush,
      red: within((o.red ?? 0.5) + more.red, 0, 1),
      paint: within(paint, 0, bare ? 0.45 : 1),
      stubble: o.stubble,
      ...marks,
    },
    eye: o.eye,
    eye2: o.eye2,
    teeth: more.white ? { ...o.teeth, white: Math.max(o.teeth?.white ?? 0, more.white), gap: (o.teeth?.gap ?? 0) * (1 - more.white) } : o.teeth,
    white: o.white,
    hair: o.hair,
    tips: o.tips,
    comb: o.comb,
    rest: { smileL: 0.32, smileR: 0.27, ...o.rest },
    parts: {
      head: P(f.age > 58 ? 'head-old' : f.age < 14 ? 'head-child' : 'head'),
      body: P('body'),
      eyes: P('eyes'),
      brows: P(!she && f.age > 14 ? 'brows-full' : 'brows-soft'),
      lashes: P(she ? 'lash-long' : 'lash-thin'),
      // (every hand has nails; under a glove they are not seen)
      ...(o.parts.hands ? {} : { nails: { id: 'nails-bare', colors: [nailOf(o.skin), null] } }),
      ...parts,
    },
  }
}

export const WISHES: Record<string, Wish & { name: string }> = {
  farmer: {
    moves: { walk: 'roll', run: 'heavy', stand: 'hips', sit: 'apart', hand: 'low', seed: 3 },
    name: 'החוואית',
    figure: { height: 1.67, age: 29, frame: 0.05, weight: 0, muscle: 0.15 },
    skin: '#eebd9a',
    red: 0.75,
    paint: 0.4,
    eye: '#4f7a3a',
    hair: '#8a3d1c',
    tips: '#c06a34',
    face: { eyeTilt: 0.1, noseUp: 0.3 },
    parts: { hair: P('long'), top: P('long-in'), bottom: P('dungarees'), shoes: P('boots') },
  },
  grandpa: {
    moves: { walk: 'stroll', run: 'shuffle', stand: 'behind', sit: 'back', hand: 'calm', seed: 8 },
    name: 'סבא',
    figure: { height: 1.68, age: 74, frame: 0.98, weight: 0.45, muscle: 0 },
    skin: '#ecb797',
    red: 0.9,
    eye: '#4a6f8a',
    hair: '#e9e4da',
    face: { noseWide: 0.16, noseOut: 0.3, ears: 0.1, browThick: 0.1 },
    parts: { brows: P('brows-bushy'), hair: P('ring'), beard: P('moustache'), top: P('shirt-rolled'), bottom: P('wide'), neck: P('braces'), glasses: P('glasses-gold'), shoes: P('leather') },
  },
  girl: {
    moves: { walk: 'bounce', run: 'gallop', stand: 'toesin', sit: 'tucked', hand: 'springy', seed: 5 },
    name: 'הילדה',
    figure: { height: 1.24, age: 7, frame: 0.2, weight: 0, muscle: 0 },
    skin: '#f2c4a0',
    red: 0.8,
    eye: '#6b4423',
    hair: '#7a4520',
    tips: '#a0642f',
    parts: {
      lashes: P('lash-thin'),
      hair: P('plaits', null, null, '#d23f36'),
      top: P('tee-in', '#f4ecdc', '#c8473f', '#f4ecdc'),
      bottom: P('leggings', '#3d5a80'),
      over: P('raincoat'),
      shoes: P('wellies'),
    },
  },
  student: {
    moves: { walk: 'loose', run: 'low', stand: 'pockets', sit: 'out', floor: 'out', hand: 'loose', seed: 21 },
    name: 'הסטודנט',
    figure: { height: 1.81, age: 21, frame: 1, weight: -0.25, muscle: 0.3 },
    skin: '#6f4229',
    red: 0.2,
    paint: 0.15,
    stubble: 0.35,
    eye: '#3a2212',
    hair: '#1b1411',
    tips: '#4a2f1e',
    face: { noseWide: 0.2, noseOut: -0.2, lipsFull: 0.35, lipsWide: 0.04 },
    parts: { hair: P('locs'), top: P('tee'), bottom: P('jeans', '#2f3f5c', '#b98a4a', '#5a3820'), over: P('varsity'), shoes: P('trainers') },
  },
  dancer: {
    moves: { walk: 'line', run: 'light', stand: 'toe', sit: 'crossed', hand: 'big', seed: 14 },
    name: 'הרקדנית',
    figure: { height: 1.7, age: 27, frame: 0, weight: 0.1, muscle: 0.1 },
    skin: '#8f5a38',
    lips: '#b03a45',
    red: 0.35,
    paint: 0.75,
    eye: '#3a2010',
    hair: '#241712',
    face: { noseWide: 0.16, noseOut: -0.15, lipsFull: 0.28, eyeTilt: 0.2, jaw: -0.03 },
    parts: { hair: P('afro'), top: P('sundress'), shoes: P('sandals'), ears: P('hoops') },
  },
  grandma: {
    moves: { walk: 'small', run: 'jog', stand: 'clasp', sit: 'edge', hand: 'close', seed: 9 },
    name: 'סבתא',
    figure: { height: 1.55, age: 73, frame: 0, weight: 0.4, muscle: 0 },
    skin: '#efc3a4',
    red: 0.85,
    paint: 0.45,
    eye: '#5b7a8a',
    hair: '#cfcac2',
    tips: '#e6e2da',
    face: { cheek: 0.4 },
    parts: {
      hair: P('bun'),
      top: P('blouse', '#f5efe2', '#9bb0c4', '#f5efe2'),
      bottom: P('skirt-long'),
      over: P('cardigan'),
      glasses: P('glasses-round'),
      socks: P('tights'),
      shoes: P('leather', '#5a3a34', '#2a1c18', '#2a1c18'),
    },
  },
  boy: {
    moves: { walk: 'balance', run: 'plane', stand: 'ahead', sit: 'onefoot', floor: 'hug', hand: 'big', seed: 2 },
    name: 'הילד',
    figure: { height: 1.3, age: 8.5, frame: 0.9, weight: 0.15, muscle: 0 },
    skin: '#e9b48c',
    red: 0.7,
    eye: '#2f6f8f',
    hair: '#5a3418',
    tips: '#8a5a2e',
    face: { ears: 0.12 },
    rest: { smileL: 0.42, smileR: 0.34 },
    parts: { hair: P('curls'), top: P('hoodie'), bottom: P('shorts'), socks: P('socks'), shoes: P('trainers', '#2f6f8f', '#f6f3ec', '#f6f3ec') },
  },
  banker: {
    moves: { walk: 'tall', run: 'late', stand: 'even', sit: 'edge', hand: 'upright', seed: 17 },
    name: 'הבנקאי',
    figure: { height: 1.81, age: 41, frame: 1, weight: 0, muscle: 0.1 },
    skin: '#dba37c',
    red: 0.35,
    stubble: 0.3,
    eye: '#3b4a3a',
    hair: '#2a1c14',
    tips: '#4a3220',
    face: { jaw: 0.03, chin: 0.2, noseOut: 0.15 },
    parts: { hair: P('swept'), top: P('shirt'), bottom: P('suit-trousers'), over: P('blazer'), neck: P('tie'), shoes: P('leather', '#2e1c14', '#17100c', '#17100c') },
  },
  teacher: {
    moves: { walk: 'brisk', run: 'across', stand: 'fold', sit: 'crossed', hand: 'snappy', seed: 12 },
    name: 'המורה',
    figure: { height: 1.69, age: 35, frame: 0.02, weight: 0, muscle: 0 },
    skin: '#d9a27a',
    red: 0.5,
    paint: 0.55,
    eye: '#4a2f18',
    hair: '#2a1c14',
    face: { noseLong: 0.03, lipsFull: 0.1 },
    parts: { hat: P('hijab'), top: P('rollneck', '#f2ebe0', '#b8687a', '#f2ebe0'), bottom: P('wide', '#4a4550', '#6a6472', '#2a2630'), over: P('coat'), shoes: P('flats', '#5a3a40', '#2a1c1e') },
  },
  rancher: {
    moves: { walk: 'shoulders', run: 'sprint', stand: 'wide', sit: 'elbows', hand: 'low', seed: 30 },
    name: 'הבוקר',
    figure: { height: 1.84, age: 44, frame: 1, weight: 0.3, muscle: 0.7 },
    skin: '#d1936a',
    red: 0.65,
    eye: '#5a7a90',
    hair: '#6e3f1e',
    face: { jaw: 0.06, noseWide: 0.08, ridge: 0.2 },
    parts: {
      brows: P('brows-bushy'),
      hair: P('short'),
      beard: P('beard-full'),
      top: P('shirt-rolled', '#e7dcc4', '#b5672f', '#8a6a45'),
      bottom: P('slim', '#4a6a94', '#d9b04a', '#5a3820'),
      over: P('waistcoat'),
      hat: P('felt-hat'),
      shoes: P('tall-boots'),
    },
  },
  painter: {
    moves: { walk: 'stroll', run: 'flail', stand: 'hip', sit: 'crossed', floor: 'hug', hand: 'round', seed: 6 },
    name: 'הציירת',
    figure: { height: 1.61, age: 25, frame: 0.05, weight: -0.3, muscle: 0 },
    skin: '#f3cfae',
    lips: '#c23a45',
    red: 0.6,
    paint: 0.7,
    eye: '#2a1a10',
    hair: '#17131a',
    tips: '#2c2632',
    face: { eyeTilt: 0.28, noseOut: -0.25, jaw: -0.04, noseWide: -0.02 },
    parts: { hair: P('bob'), top: P('rollneck'), bottom: P('skirt-short'), socks: P('tights', '#3a3440'), neck: P('scarf'), hat: P('beret'), shoes: P('boots', '#2b2226', '#141013', '#6a5a5e') },
  },
  surfer: {
    moves: { walk: 'long', run: 'bound', stand: 'hip', sit: 'back', floor: 'out', hand: 'loose', seed: 25 },
    name: 'הגולש',
    figure: { height: 1.82, age: 28, frame: 1, weight: -0.1, muscle: 0.55 },
    skin: '#d99f73',
    red: 0.6,
    stubble: 0.5,
    eye: '#3f86a8',
    hair: '#c08a42',
    tips: '#ecc67c',
    parts: {
      hair: P('ponytail', null, null, '#3a4a5a'),
      beard: P('beard-short', '#a87636'),
      top: P('tee'),
      bottom: P('chinos'),
      over: P('denim-jacket'),
      shoes: P('trainers', '#3a4a5a', '#f3efe6', '#f3efe6'),
    },
  },
}
export const PEOPLE: Record<string, Recipe> = Object.fromEntries(Object.entries(WISHES).map(([k, w]) => [k, person(w.name, w)]))
