import type { Part } from '../../../src/life/self'
import type { Feature } from './faceFields'
import type { Figure } from './people'
import type { Marks, Teeth } from './recipe'
import type { Field } from './shape'

// What people of today have done to themselves, over what they were born with: each a row, for women or for men and never
// for both, for grown people only, and by the dice only some have any. A row says what it moves at its whole; a person
// keeps how much of it they have (0 to 1). What a person is not (too young, the other sex) is left out when they are made,
// wherever it came from.

export type Touch = {
  he: string
  who: 'woman' | 'man'
  /** from what age, and to what age the dice give it */
  from: number
  to?: number
  /** how often, for somebody who does nothing special, and for one who does a lot */
  often: [plain: number, much: number]
  face?: Partial<Record<Feature, number>>
  shape?: Partial<Record<Field, number>>
  marks?: Marks
  teeth?: Teeth
  paint?: number
  red?: number
  /** another kind of this row: of who has that by the dice, some have this one instead */
  kind?: string
  /** a head of hair in another's place */
  hair?: Record<string, string>
}
export const GROWN = 18
export const TOUCHES = {
  // ── hers ──
  bust: { he: 'הגדלת חזה עגולה', who: 'woman', from: 21, to: 58, often: [0.045, 0.5], shape: { full: 0.95, round: 0.9 } },
  bustDrop: { he: 'הגדלת חזה טיפה', who: 'woman', from: 21, to: 58, often: [0, 0], kind: 'bust', shape: { full: 1.35 } },
  bustHigh: { he: 'הגדלת חזה גבוהה', who: 'woman', from: 21, to: 58, often: [0, 0], kind: 'bust', shape: { full: 0.6, round: 1.7 } },
  seat: { he: 'ישבן ברזילאי', who: 'woman', from: 21, to: 50, often: [0.03, 0.42], shape: { seat: 1.9, hip: 0.19, waist: -0.07 } },
  lips: { he: 'שפתיים מנופחות', who: 'woman', from: 20, to: 60, often: [0.05, 0.6], face: { lipsFull: 0.3, lipTop: 0.42, lipLow: 0.22, lipsWide: -0.015 }, paint: 0.2 },
  cheeks: { he: 'מילוי לחיים', who: 'woman', from: 24, to: 65, often: [0.03, 0.35], face: { cheek: 0.75, bones: 0.35, sag: -0.3 } },
  nose: { he: 'ניתוח אף', who: 'woman', from: 20, often: [0.05, 0.3], face: { noseHump: -0.9, noseTip: -0.2, noseWide: -0.08, noseUp: 0.45, noseLong: -0.05, noseBent: 0 } },
  eyes: { he: 'מתיחת עיניים', who: 'woman', from: 22, to: 55, often: [0.02, 0.28], face: { eyeTilt: 0.42, browArch: 0.5, browHigh: 0.25, hood: -0.3 } },
  lift: { he: 'מתיחת פנים', who: 'woman', from: 48, often: [0.06, 0.4], face: { sag: -0.9, full: -0.15, lipsWide: 0.05, eyeTilt: 0.2, browHigh: 0.3, bags: -0.6, hood: -0.4 } },
  makeup: { he: 'איפור', who: 'woman', from: 18, often: [0.3, 0.95], marks: { liner: 1, contour: 1 }, paint: 0.45, red: 0.12 },
  // ── his ──
  jaw: { he: 'חיטוב לסת', who: 'man', from: 22, to: 55, often: [0.025, 0.4], face: { jaw: 0.022, chin: 0.45, chinWide: 0.12, bones: 0.3, full: -0.25 } },
  pecs: { he: 'שתלי חזה', who: 'man', from: 22, to: 55, often: [0.01, 0.15], shape: { mass: 0.35, chest: 0.05, cut: 0.35 } },
  etched: { he: 'קוביות מפוסלות', who: 'man', from: 22, to: 55, often: [0.012, 0.28], shape: { cut: 1, waist: -0.03, belly: -0.25 } },
  hair: { he: 'השתלת שיער', who: 'man', from: 28, to: 62, often: [0.03, 0.3], hair: { receding: 'crop', 'thin-top': 'short', ring: 'crop' } },
  teeth: { he: 'ציפוי שיניים', who: 'man', from: 22, to: 65, often: [0.03, 0.45], teeth: { white: 1, gap: 0 } },
  tan: { he: 'שיזוף מלאכותי', who: 'man', from: 20, to: 60, often: [0.03, 0.4], marks: { tan: 1 } },
  bridge: { he: 'יישור גשר האף', who: 'man', from: 20, often: [0.02, 0.2], face: { noseHump: -0.8, noseWide: -0.06, noseTip: -0.1 } },
} as const satisfies Record<string, Touch>
export type TouchName = keyof typeof TOUCHES
export type Touches = Partial<Record<TouchName, number>>
export const TOUCH_NAMES = Object.keys(TOUCHES) as TouchName[]
/** Who they are: the one place that every word, name, card and part asks. What is about a body's shape asks `frameAt`. */
export const isWoman = (f: Pick<Figure, 'frame' | 'is'>) => (f.is ? f.is === 'woman' : f.frame < 0.5)
export const isGrown = (f: Pick<Figure, 'age'>) => f.age >= GROWN
/** The frame of one part of a body: everybody's is their own, but for whoever changed, whose parts are each so far on the way
 *  from the other side (./self.ts). `bones`: what nothing changes (how tall, how long the legs, the feet). */
export const frameAt = (f: Pick<Figure, 'frame' | 'age' | 'went'>, part: Part | 'bones') => {
  if (!f.went) return f.frame
  if (part === 'bones') return 1 - f.frame
  return isGrown(f) ? 1 - f.frame + (2 * f.frame - 1) * f.went[part] : f.frame
}
/** The rows this person may have. */
export const touchesFor = (f: Pick<Figure, 'frame' | 'age' | 'is'>) => TOUCH_NAMES.filter((k) => f.age >= GROWN && (TOUCHES[k].who === 'woman') === isWoman(f))
/** What they have of them, as one: `k` of each summed. */
export function touched(f: Pick<Figure, 'frame' | 'age' | 'is'>, t: Touches = {}) {
  const face: Partial<Record<Feature, number>> = {}
  const shape: Partial<Record<Field, number>> = {}
  const marks: Partial<Record<'liner' | 'contour' | 'tan', number>> = {}
  let [paint, red, white] = [0, 0, 0]
  let straight = false
  let hair: Record<string, string> = {}
  for (const n of touchesFor(f)) {
    const k = Math.max(0, Math.min(1, t[n] ?? 0))
    if (!k) continue
    const q: Touch = TOUCHES[n]
    for (const [a, v] of Object.entries(q.face ?? {}) as [Feature, number][]) face[a] = (face[a] ?? 0) + v * k
    for (const [a, v] of Object.entries(q.shape ?? {}) as [Field, number][]) shape[a] = (shape[a] ?? 0) + v * k
    for (const a of ['liner', 'contour', 'tan'] as const) if (q.marks?.[a]) marks[a] = Math.max(marks[a] ?? 0, q.marks[a] * k)
    paint += (q.paint ?? 0) * k
    red += (q.red ?? 0) * k
    if (q.hair && k > 0.3) hair = q.hair
    white = Math.max(white, (q.teeth?.white ?? 0) * k)
    // (a nose that was set straight is straight)
    if (n === 'nose' || n === 'bridge') straight = true
  }
  return { face, shape, marks, paint, red, white, straight, hair }
}
/** Parts that are only for a grown woman, or only for a grown man, and what the rest wear in their place. */
export const HERS = ['nails-round', 'nails-almond', 'nails-french', 'nails-square', 'nails-point', 'lash-full', 'lash-huge']
export const HIS = ['bare-torso']
