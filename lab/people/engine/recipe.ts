import type { Feature, Move } from './faceFields'
import type { Slot } from './kit'
import { MIDDLE, type Shape } from './shape'

// A person as a few words: numbers, names of parts, colours. This is all that is kept or sent; the rest is worked out.

export type Worn = { id: string; colors?: (string | null)[]; /** another pattern on its cloth (KIND's name) */ kind?: string }
export type Recipe = {
  v: 1
  name?: string
  shape: Partial<Shape>
  /** each feature: 0 as sculpted (see RANGE) */
  face: Partial<Record<Feature, number>>
  skin: { base: string; lips: string; blush: string; /** how red the cheeks, how full the lips' colour */ red: number; paint: number; stubble?: number }
  eye: string
  hair: string
  /** its tips (nothing: a little lighter) */
  tips?: string
  /** how the face is at rest */
  rest?: Partial<Record<Move, number>>
  parts: Partial<Record<Slot, Worn>>
}
export const shapeFrom = (s: Partial<Shape>): Shape => ({ ...MIDDLE, ...s })

/** The faces' moods, by name: what a film or a talk asks for. */
export const MOODS: Record<string, Partial<Record<Move, number>>> = {
  calm: {},
  happy: { smileL: 0.75, smileR: 0.68, squint: 0.45, browOut: 0.15 },
  laugh: { smileL: 0.9, smileR: 0.9, squint: 0.8, open: 0.55, browOut: 0.3, blinkL: 0.25, blinkR: 0.25 },
  sad: { browIn: 0.85, frown: 0.7, blinkL: 0.22, blinkR: 0.22 },
  surprise: { browIn: 0.9, browOut: 0.9, open: 0.5, round: 0.3, blinkL: -0.12, blinkR: -0.12 },
  angry: { browDown: 0.95, squint: 0.4, press: 0.45, frown: 0.3 },
  think: { browIn: 0.25, browOut: 0.5, press: 0.35, smileL: 0.12 },
}
/** Six mouths are enough to talk with. */
export const MOUTHS: Partial<Record<Move, number>>[] = [
  { open: 0.6 },
  { open: 0.22, broad: 0.6 },
  { open: 0.32, broad: 0.25 },
  { open: 0.42, round: 0.6 },
  { open: 0.16, round: 0.9 },
  { press: 0.8 },
]
