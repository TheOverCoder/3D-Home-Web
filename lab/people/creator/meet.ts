import { ACTS, PAIRS, type What } from '../../engines/motion/engine'
import { COUPLES, hatsLet, mayTouch, TOUCHES, WIDE, type TouchName } from '../../engines/motion/touches'
import { anyone } from '../engine/dress'
import type { Wish } from '../engine/people'
import type { Card } from '../engine/rules'

// Two of them do one thing: what is offered to whom, and who the other one is. What is a couple's is for two grown ones about
// as tall as each other, with no brim between their faces; whoever is younger is not offered it, and it does not go on when
// they are made younger (./stage.ts).

type Who = Pick<Wish, 'figure' | 'parts'>
const isCouple = (what: What) => COUPLES.includes(what as TouchName)
/** so much taller or shorter the other one of a couple is at most, and at least so old */
const ALIKE = 0.15
const AGE = 22
/** What is offered to this one, by its names. */
export const offered = (me: Who): [What, string][] => [
  ...(Object.entries(PAIRS) as [What, string][]),
  ...COUPLES.filter((what) => mayTouch(what, [me.figure.age, AGE]) && hatsLet(what, [me.parts.hat?.id])).map((what): [What, string] => [what, ACTS.get(TOUCHES[what].acts[0])!.label]),
]
/** May these two do it as they are? */
export function suit(what: What, me: Who, other: Who): boolean {
  if (!isCouple(what)) return true
  const [a, b] = [me.figure, other.figure]
  return mayTouch(what, [a.age, b.age]) && b.age >= AGE && Math.max(a.height, b.height) / Math.min(a.height, b.height) <= 1 + ALIKE && hatsLet(what, [me.parts.hat?.id, other.parts.hat?.id])
}
/** Someone out of the dice who may do it with them; null: this one may not. */
export function otherFor(cards: Map<string, Card>, what: What, me: Who, seed: number): Wish | null {
  const any = anyone(cards, seed)
  if (!isCouple(what)) return any
  const { age, frame, height } = any.figure
  const wish = anyone(cards, seed, undefined, {}, { fixed: { age: Math.max(AGE, age), frame, height: Math.max(me.figure.height / (1 + ALIKE), Math.min(me.figure.height * (1 + ALIKE), height)) } })
  if (WIDE.has(wish.parts.hat?.id ?? '')) delete wish.parts.hat
  return suit(what, me, wish) ? wish : null
}
