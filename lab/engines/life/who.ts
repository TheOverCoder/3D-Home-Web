import type { Person } from '../../../src/life/rows'
import { isCharacter } from '../../../src/life/temper'
import { kilosAt, sheetOf, tagsIn, type Body, type Hand, type Sheet } from '../../../src/life/who'
import { anyone, type Locks } from '../../people/engine/dress'
import { heights, MOST, type Figure, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { isGrown, isWoman } from '../../people/engine/touches'
import { dice } from '../base/dice'
import { kilosOf, strongIn } from '../motion/load'
import { waysFor } from '../motion/ways'

// Between the made body and the sheet (src/life/who.ts): a figure read as the sheet needs it, how fit it is, a strength set by
// hand turned back into a body, and a sheet as a person of a living world. A random person is one call: `someone`. What is
// kept of them is the wish with its `who`; the sheet is read from that again, always the same (`sheetIn`).

/** How fit they are, over what their size, age and muscle give (1: as most are): the dice stay between these. */
const FORM = [0.6, 1.15] as const
const formOf = (seed: number) => {
  const k = dice(seed).of('who').of('form').bell()
  return k < 0 ? 1 + k * (1 - FORM[0]) : 1 + k * (FORM[1] - 1)
}
/** The figure and the form that lift what a level asks: the muscle goes as far as a body goes (or stays, where a hand set it),
 *  and the form makes up the rest. The same whatever muscle it began with. */
function made(f: Figure, level: number, keeps: boolean): { figure: Figure; form: number } {
  const kg = kilosAt(level)
  const at = (muscle: number) => strongIn({ ...f, muscle })
  let { muscle } = f
  if (!keeps && kg < at(0)) muscle = Math.max(-1, -(1 - kg / at(0)) / (1 - FORM[0]))
  else if (!keeps) {
    let [lo, hi]: [number, number] = [0, isGrown(f) ? MOST.muscle : 1]
    for (let k = 0; k < 20; k++) {
      const mid = (lo + hi) / 2
      if (at(mid) < kg) lo = mid
      else hi = mid
    }
    muscle = hi
  }
  return { figure: { ...f, muscle }, form: kg / at(muscle) }
}
const fit = (f: Figure, seed: number, hand: Hand) => (hand.strength ? made(f, hand.strength, hand.body?.muscle !== undefined) : { figure: f, form: formOf(seed) })

/** A figure as the sheet needs it. */
export const bodyOf = (f: Figure, form = 1, character?: Body['character']): Body => ({
  age: f.age,
  height: f.height,
  heights: heights(f.age, f.frame),
  kg: Math.round(kilosOf(f)),
  weight: f.weight,
  muscle: f.muscle,
  she: isWoman(f),
  strong: Math.round(strongIn(f) * form),
  ...(character === undefined ? {} : { character }),
})
/** The sheet of a made person: from their own body, whatever was changed on it since. One made before
 *  there were sheets has one too, out of the number of their ways. */
export function sheetIn(w: Wish): Sheet {
  const { seed, hand } = w.who ?? { seed: w.moves?.seed ?? 1, hand: {} as Hand }
  const { figure, form } = fit(w.figure, seed, hand)
  return sheetOf(seed, bodyOf(figure, form, isCharacter(w.moves?.temper) ? w.moves.temper : null), hand)
}
/** A random person, body and all, under what a hand set: the same number and hand, the same one. */
export function someone(cards: Map<string, Card>, seed: number, hand: Hand = {}, was?: Wish, lock?: Locks, more: { style?: string } = {}): Wish {
  const made = (fixed?: Partial<Figure>) => anyone(cards, seed, was, lock, { ...more, fixed })
  let w = made(hand.body)
  if (hand.strength) {
    // (thrown again under the new muscle: clothes are chosen for the body that wears them)
    const { muscle } = fit(w.figure, seed, hand).figure
    w = made({ ...hand.body, muscle })
  }
  if (hand.character !== undefined) {
    // (all their ways are such as suit it, as for whoever is one by the dice)
    const { temper: _, ...plain } = w.moves ?? {}
    w.moves = hand.character && sheetIn({ ...w, who: { seed, hand } }).character ? waysFor(w.moves?.seed ?? seed, w.figure, hand.character) : plain
  }
  return { ...w, who: { seed, hand } }
}

/** Traits that are only a manner: what they like is said by the tags. */
const MANNERS = ['warm', 'quiet', 'curious'] as const
/** A sheet as a person of a world: their tags, their strength, their pace. The place gives them a home. */
export function personOf(s: Sheet, name: string, id = `who${s.seed}`): Person {
  const d = dice(s.seed).of('who').of('person')
  const { age, she, strong } = s.body
  const walk = 1.2 - 0.01 * Math.max(0, age - 45) + 0.08 * d.bell()
  return {
    id,
    name,
    life: s.life,
    traits: d.yes(0.5) ? [d.pick(MANNERS)] : [],
    home: '',
    likes: [],
    friends: {},
    ...(age < 14 ? { kid: true as const } : {}),
    ...(she ? { she: true as const } : {}),
    walk: Math.min(1.3, Math.max(0.85, walk)),
    strong,
    age,
    tags: tagsIn(s),
  }
}
