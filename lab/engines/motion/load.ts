import { paceWith, strongOf } from '../../../src/life/load'
import type { Figure as Whole } from '../../people/engine/people'
import { isGrown, isWoman } from '../../people/engine/touches'
import type { Act } from './act'
import type { Manner } from './gait'
import { IN, type Pose } from './pose'
import { much } from '../../physics/switch'

// How a body shows that what it carries is heavy for it. The one number is the share of all they have that the thing asks
// (src/life/load.ts); here it becomes what an onlooker reads weight by: first how long the lift takes, then short slow
// steps, then the lean against the load. The steps of load.ts are places on one line: nothing leaps between them.

const line = (at: readonly (readonly [number, number])[], x: number) => {
  const k = at.findIndex(([a]) => x < a)
  if (k === 0) return at[0][1]
  if (k < 0) return at[at.length - 1][1]
  const [[a, va], [b, vb]] = [at[k - 1], at[k]]
  return va + ((vb - va) * (x - a)) / (b - a)
}
/** What it asks of them where they are: a thing weighs its kilos times the pull of the ground, and a muscle answers the force. */
export const asks = (share: number) => share * much('effort') * much('gravity')
/** How much of the marks of weight is on (0 to 1, and a little over it where it is more than they have):
 *  none in one hand, a little with two, most of it from `heavy` on. */
export const marks = (share: number) => line([[0.15, 0], [0.4, 0.5], [0.7, 0.85], [1, 1], [1.6, 1.4]], asks(share)) // prettier-ignore
/** Seconds from the hands on it until it is carried: the pause before it leaves the ground is most of what grows. */
export const liftSecs = (share: number) => line([[0.15, 0], [0.2, 1.3], [0.4, 2.4], [0.7, 3.8], [1, 5]], asks(share)) // prettier-ignore
/** The way someone goes under a load: short low steps on feet set wider, the weight from foot to foot, a hard breath. */
export function laden(m: Manner, k: number): Manner {
  if (k <= 0) return m
  return {
    ...m,
    stride: m.stride * (1 - 0.34 * k),
    width: m.width * (1 + 0.3 * k),
    bounce: m.bounce * (1 - 0.5 * k),
    sway: m.sway * (1 + 0.9 * k),
    lift: m.lift * (1 - 0.55 * k),
    heel: m.heel * (1 - 0.6 * k),
    swing: m.swing * (1 - 0.6 * k),
    crouch: m.crouch + 0.055 * k,
    breath: m.breath * (1 + 3 * k * k),
    restless: m.restless * (1 - 0.8 * k),
    // (nobody skips or tiptoes under a sack)
    fore: m.fore * (1 - k),
    tip: m.tip * (1 - k),
    kick: m.kick * (1 - k),
    knees: m.knees * (1 - k),
  }
}
/** The lean against it, over a pose that carries: back from what is before the body, away from what hangs in one hand
 *  (`side`: 1 the right has it, −1 the left); and it hangs as low as the arms let it. */
export function leans(p: Pose, act: Act, k: number, side: 1 | -1) {
  const h = act.holds?.[0]
  // (an end of a thing that two carry: it hangs before them, and they lean back from it)
  if (act.id === 'end-front' || act.id === 'end-back') p.bx -= 0.16 * k
  if (!act.upper || !h || h.one) return
  if (h.hand === 'both') {
    // (a barrow is leant into, not away from)
    const push = p.bx > 0.1
    p.bx += (push ? 0.12 : -0.24) * k
    p.nx += (push ? -0.06 : 0.22) * k
    for (const s of ['L', 'R'] as const) {
      if (p[`${s}s`] !== IN.chest || push) continue
      // (down to the arms' length and in to the belly: nobody holds a weight out)
      p[`${s}y`] = p[`${s}y2`] = p[`${s}y`] - 0.2 * k
      p[`${s}z`] = p[`${s}z2`] = p[`${s}z`] - 0.14 * k
    }
    return
  }
  // one hand: the trunk goes over to the other side, that shoulder up, the free arm out to weigh against it
  p.bz += 0.3 * k * side
  p.nz -= 0.16 * k * side
  const free = side > 0 ? 'L' : 'R'
  if (p[`${free}w`] < 0.5) {
    p[`${free}out`] += 0.5 * k
    p[`${free}el`] += 0.2 * k
  }
}
/** What lifts a thing that is carried so (an act of ./acts/carry.ts): with both hands, or with one. */
export const liftOf = (carry: Act | undefined): string | null => {
  const h = carry?.holds?.[0]
  return !carry?.upper || !h || h.one || carry.id === 'barrow' ? null : h.hand === 'both' ? 'lift' : 'lift-one'
}
/** How fast a body goes under it against its own walk: the writer's own rule. */
export const paceUnder = (share: number) => paceWith(asks(share))

/** A figure of ../../people/engine/people.ts, as much of it as strength comes of. */
type Figure = Pick<Whole, 'height' | 'age' | 'frame' | 'weight' | 'muscle' | 'is' | 'went'>
/** What they weigh, kilos: by their height, and what `weight` and `muscle` add to it. */
export const kilosOf = (f: Figure) => {
  const grown = Math.min(1, Math.max(0, (f.age - 6) / 12))
  const bmi = 15.5 + 6.5 * grown + (4 + 2 * Math.max(0, f.weight)) * f.weight * (0.5 + 0.5 * grown) + 2 * Math.max(0, f.muscle)
  return bmi * f.height ** 2
}
/** How much of their strength is a woman's: all or none, or as far as it went, of whoever changed. */
const hers = (f: Figure) => (f.went && isGrown(f) ? (isWoman(f) ? f.went.strength : 1 - f.went.strength) : isWoman(f))
/** The most this figure lifts once, kilos: out of its own mass, age and muscle, so a body and its list never differ. */
export const strongIn = (f: Figure) => Math.round(strongOf({ kg: kilosOf(f), age: f.age, she: hers(f), trained: Math.min(1, Math.max(0, f.muscle) / 1.6) }))
