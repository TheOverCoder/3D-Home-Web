import type { Print } from '../../engines/cloth/prints'
import type { Feature, Move } from './faceFields'
import type { Slot } from './kit'
import { MIDDLE, type Shape } from './shape'

// A person as a few words: numbers, names of parts, colours. This is all that is kept or sent; the rest is worked out.

/** What a garment's cloth is like, beside its colours. */
export type Cloth = {
  /** how large its pattern is (1 as drawn, 0.25 to 3.9), and turned by how much (radians, 0 to π) */
  scale?: number
  turn?: number
  /** a third colour in the pattern */
  third?: string
  /** how it is sewn (STITCHES' name), and the thread */
  stitch?: string
  thread?: string
  /** faded and worn (0 to 1), and how much it shines (0 to 1) */
  wear?: number
  shine?: number
  /** one drawing at one place on it (a hen on the chest, a patch on a knee) */
  print?: Print
}
/** What is on a face's skin: freckles (0 to 1), a beauty spot (where on the face, metres from between the eyes), colour on
 *  the eyelids. */
export type Marks = { freckles?: number; spot?: [number, number] | null; lids?: { color: string; much: number } }
export type Worn = { id: string; colors?: (string | null)[]; /** another pattern on its cloth (KIND's name) */ kind?: string; cloth?: Cloth }
export type Recipe = {
  v: 1
  name?: string
  shape: Partial<Shape>
  /** each feature: 0 as sculpted (see RANGE) */
  face: Partial<Record<Feature, number>>
  skin: { base: string; lips: string; blush: string; /** how red the cheeks, how full the lips' colour */ red: number; paint: number; stubble?: number } & Marks
  eye: string
  hair: string
  /** its tips (nothing: a little lighter) */
  tips?: string
  /** how long it hangs and how full it is, against the style as made (−1 to 1) */
  comb?: { long?: number; full?: number }
  /** how the face is at rest */
  rest?: Partial<Record<Move, number>>
  parts: Partial<Record<Slot, Worn>>
}
export const shapeFrom = (s: Partial<Shape>): Shape => ({ ...MIDDLE, ...s })

/** How far each feature may go, all told, before a face stops being one. */
export const LIMIT: Record<Feature, [number, number]> = {
  wide: [-0.1, 0.1],
  jaw: [-0.17, 0.13],
  chin: [-1.1, 1.3],
  cheek: [-1, 1.3],
  eyeSize: [-0.08, 0.27],
  eyeApart: [-0.07, 0.13],
  eyeTilt: [-0.8, 1],
  noseWide: [-0.22, 0.42],
  noseLong: [-0.2, 0.17],
  noseOut: [-0.55, 0.6],
  noseUp: [-0.5, 1.4],
  lipsFull: [-0.35, 0.5],
  lipsWide: [-0.2, 0.17],
  browHigh: [-0.5, 0.7],
  browTilt: [-0.8, 0.8],
  browThick: [-0.45, 0.7],
  ridge: [-1, 1.4],
  ears: [-0.18, 0.34],
  faceLong: [-0.14, 0.12],
  full: [-0.5, 1.3],
  bones: [-0.8, 1.2],
  forehead: [-0.6, 1],
  chinWide: [-0.3, 0.32],
  sag: [0, 1.1],
  eyeOpen: [-0.4, 0.22],
  hood: [-0.6, 1.2],
  noseRoot: [-1.1, 0.8],
  noseHump: [-1, 1.3],
  noseTip: [-0.35, 0.4],
  muzzle: [-0.9, 0.5],
  mouthHigh: [-0.7, 0.9],
  lipTop: [-0.35, 0.6],
  browArch: [-0.8, 1.2],
  browApart: [-0.6, 1],
  earsOut: [-0.4, 1],
}
/** The faces' moods, by name: what a film or a talk asks for. */
export const MOODS: Record<string, Partial<Record<Move, number>>> = {
  calm: {},
  happy: { smileL: 0.75, smileR: 0.68, squint: 0.45, browOut: 0.15 },
  laugh: { smileL: 0.9, smileR: 0.9, squint: 0.8, open: 0.55, browOut: 0.3, blinkL: 0.25, blinkR: 0.25 },
  sad: { browIn: 0.85, frown: 0.7, blinkL: 0.22, blinkR: 0.22 },
  surprise: { browIn: 0.9, browOut: 0.9, open: 0.5, round: 0.3, blinkL: -0.12, blinkR: -0.12 },
  angry: { browDown: 1, squint: 0.4, press: 0.45, frown: 0.6 },
  think: { browIn: 0.25, browOut: 0.5, press: 0.35, smileL: 0.12 },
}
/** Six mouths are enough to talk with. */
export const MOUTHS: Partial<Record<Move, number>>[] = [{ open: 0.6 }, { open: 0.22, broad: 0.6 }, { open: 0.32, broad: 0.25 }, { open: 0.42, round: 0.6 }, { open: 0.16, round: 0.9 }, { press: 0.8 }]
