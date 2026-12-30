import { dice, type Dice } from '../lib/dice'
import type { Body } from './who'

// Who somebody is over the body they were born with, and how they like to dress. Two things and no lists of types: whoever
// changed is one number (how far the body went) thrown again a little for each part of it, and a taste is a row of chances
// that a body leans and nothing forbids. All of it from dice of its own, so whoever was made before is still who they were.

export type Sex = 'woman' | 'man'
/** Who they are, and what they were born as. The same two: nobody's body changes. */
export type Self = {
  born: Sex
  /** who they are: every word said of them goes by this and by nothing else */
  is: Sex
  /** how much of the body is of who they are (0 to 1) */
  turned: number
  /** all the way, and much more besides: it is seen that a lot was done (of a hand: false, not all the way) */
  full?: boolean
}
export const changed = (s: Self) => s.born !== s.is

/** Of a hundred grown people of the dice: from woman to man, and from man to woman. The user's numbers. */
export const TURNS = { from: 18, toMan: 0.03, toWoman: 0.09, /** of those, all the way */ full: 0.1, /** the others */ some: [0.3, 0.9] } as const

/** Who the dice make, of the sex the body was thrown with. `is` and the rest: what a hand set. A child is as they were born. */
export function selfOf(seed: number, thrown: Sex, age: number, hand: Partial<Self> = {}): Self {
  const d = dice(seed).of('self')
  const [who, far, all] = [d(), d.in(...TURNS.some), d()]
  // (half of all are thrown each way, so a share of everybody is twice that share of their own half)
  const turns = who < 2 * (thrown === 'man' ? TURNS.toWoman : TURNS.toMan)
  const born = hand.born ?? thrown
  const other: Sex = born === 'man' ? 'woman' : 'man'
  const is = age < TURNS.from ? born : (hand.is ?? (turns && hand.born === undefined ? other : born))
  if (is === born) return { born, is, turned: 0 }
  const full = hand.full ?? (hand.turned === undefined && all < TURNS.full)
  return { born, is, turned: full ? 1 : clamp(hand.turned ?? far, ...TURNS.some), ...(full ? { full } : {}) }
}

/** The parts of a body that change each by itself. */
export const PARTS = ['face', 'jaw', 'brow', 'chest', 'waist', 'hips', 'shoulders', 'hands', 'voice', 'strength', 'stubble', 'apple'] as const
export type Part = (typeof PARTS)[number]
/** What is the last to go: one or two of these stay nearly as they were, however far the rest went, beside the apple of the
 *  throat, which nothing moves. A man who was born a woman never had one, so of him it is two more often. */
const STAYS = ['hands', 'shoulders', 'jaw', 'brow'] as const satisfies readonly Part[]
const TWO = { woman: 0.55, man: 0.85 } as const satisfies Record<Sex, number>
/** How far each part went (0: as born; 1: as who they are): about `turned`, each its own way, so no two are alike. */
export function partsOf(seed: number, s: Self): Record<Part, number> {
  const d = dice(seed).of('self').of('parts')
  const out = Object.fromEntries(PARTS.map((p) => [p, changed(s) ? (s.full ? 1 : clamp(s.turned + 0.3 * d.of(p).bell(), 0, 1)) : 0])) as Record<Part, number>
  if (!changed(s) || s.full) return out
  const stays = d.of('stays')
  const first = stays.pick(STAYS)
  const second = stays.pick(STAYS.filter((p) => p !== first))
  for (const p of ['apple', first, ...(stays.yes(TWO[s.is]) ? [second] : [])] as Part[]) out[p] = Math.min(out[p], 0.1)
  return out
}

// ── how they dress ──

/** From nothing at the first number to all of it at the second, as in who.ts. */
type When = { muscle: readonly [number, number] } | { weight: readonly [number, number] }
type Chance = { of: Wish; is: number; when?: When; who?: (s: Self) => boolean }
export type Wish = 'tight' | 'crossed'
/** How likely each thing is, whenever clothes are chosen. A row further down has the last word, as far as it holds; a new
 *  habit is a new row. Never 0 and never 1 (`FLOOR`): anybody may wear anything. */
export const CHANCES: readonly Chance[] = [
  { of: 'tight', is: 0.35 },
  { of: 'tight', is: 0.15, when: { weight: [0.3, 0.7] } },
  { of: 'tight', is: 0.85, when: { muscle: [0.3, 0.7] } },
  // a thing made for the other one: a skirt on a man, a man's jacket on a woman
  { of: 'crossed', is: 0.25, who: (s) => s.is === 'woman' },
  { of: 'crossed', is: 0.03, who: (s) => s.is === 'man' },
  { of: 'crossed', is: 0.3, who: changed },
]
const FLOOR = 0.02
/** The table's own number for a body: what the page shows beside "because of". */
export function chanceOf(of: Wish, b: Pick<Body, 'muscle' | 'weight'>, s: Self): number {
  let p = 0
  for (const c of CHANCES) {
    if (c.of !== of || (c.who && !c.who(s))) continue
    const [v, [none, all]] = !c.when ? [1, [0, 1] as const] : 'muscle' in c.when ? [b.muscle, c.when.muscle] : [b.weight, c.when.weight]
    p += (c.is - p) * clamp((v - none) / (all - none), 0, 1)
  }
  return clamp(p, FLOOR, 1 - FLOOR)
}

/** Colours one may be fond of, by the hue a cloth is turned to. */
export const COLOURS = [
  { id: 'pink', label: 'ורוד', hex: '#ee8fb0' },
  { id: 'red', label: 'אדום', hex: '#c8433c' },
  { id: 'orange', label: 'כתום', hex: '#e0813a' },
  { id: 'yellow', label: 'צהוב', hex: '#e6bf4a' },
  { id: 'green', label: 'ירוק', hex: '#5f8f56' },
  { id: 'blue', label: 'כחול', hex: '#47739f' },
  { id: 'purple', label: 'סגול', hex: '#8463a5' },
  { id: 'black', label: 'שחור', hex: '#2b2a2e' },
  { id: 'white', label: 'לבן', hex: '#f1ece2' },
  { id: 'earth', label: 'צבעי אדמה', hex: '#8f6b4a' },
] as const
export type ColourId = (typeof COLOURS)[number]['id']
/** A thing they keep to, and on how many of a hundred days. */
export type Loyal<T> = { id: T; often: number }
export type Taste = {
  /** how often tight, and how often of the other one's: their own, about the table's */
  tight: number
  crossed: number
  /** nearly everybody has a colour; few keep to it always */
  colour: Loyal<ColourId>
  /** a place's clothes they wear everywhere (an occasion of the dresser: 'sport', 'old'…); most have none */
  style: Loyal<string> | null
  /** 0 a mess (stubble, a shirt hanging out, odd socks) to 1 not a hair out of place */
  neat: number
  /** how often they do and wear what nobody expects of them */
  surprise: number
  /** what is always on them, whatever else is worn */
  mark: (typeof MARKS)[number] | null
}
export const MARKS = ['hat', 'neck', 'glasses', 'jewel'] as const
export const TASTE = { loyal: 0.04, always: 0.97, fond: [0.15, 0.5], surprise: [0.05, 0.4], style: 0.12, mark: 0.18 } as const
/** The styles one may keep to: ids of the dresser's occasions that are a style and not weather. */
export const STYLES = ['sport', 'city', 'folk', 'old', 'party', 'work', 'summer', 'sunday'] as const
export function tasteIn(seed: number, b: Pick<Body, 'muscle' | 'weight'>, s: Self, hand: Partial<Taste> = {}): Taste {
  const d = dice(seed).of('taste')
  const about = (of: Wish, wide: number) => clamp(chanceOf(of, b, s) * (1 + wide * d.of(of).bell()), FLOOR, 1 - FLOOR)
  const [c, t, m] = [d.of('colour'), d.of('style'), d.of('mark')]
  const colour = { id: c.pick(COLOURS).id, often: c.yes(TASTE.loyal) ? TASTE.always : c.in(...TASTE.fond) }
  const style = t.yes(TASTE.style) ? { id: t.pick(STYLES), often: t.in(0.6, 0.95) } : null
  return {
    tight: about('tight', 0.25),
    crossed: about('crossed', 0.9),
    colour,
    style,
    neat: clamp(0.5 + 0.55 * d.of('neat').bell(), 0, 1),
    surprise: d.of('surprise').in(...TASTE.surprise),
    mark: m.yes(TASTE.mark) ? m.pick(MARKS) : null,
    ...hand,
  }
}
/** One throw of it: does this happen now? */
export const yes = (d: Dice, chance: number) => d() < chance

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v))
}
