import type { Hair } from './strand'

// Water in hair and cloth: how it dries, and what it does to a hair while it is there. One number, `wet` (0 dry to 1 soaked), is all
// that is kept; the weight, the stiffness and the curl are read from it.

/** The most water the air can hold (pascals), at so many degrees (Magnus). */
export const holds = (c: number) => 610.94 * Math.exp((17.625 * c) / (c + 243.04))
/** under this there is no free water left on it, only what is in the fibre (a share of soaked): 30% of a hair's own weight */
export const BOUND = 0.3
/** How quickly water goes into this air, against a still room of 20° and half damp: by how much more the air could hold. */
export const thirst = (c: number, damp: number) => (holds(c) * (1 - damp)) / (holds(20) * 0.5)
/** How wet it is `secs` later. `all`: seconds for it to lose its water were it free to the end (so much an hour for a fine head, four
 *  for a thick one). First it dries evenly, and when only the fibre's own water is left, slower and slower. */
export function dries(wet: number, secs: number, all: number, c = 20, damp = 0.5): number {
  const go = (secs / all) * thirst(c, damp)
  const free = Math.max(0, wet - BOUND)
  if (go <= free) return wet - go
  return Math.min(wet, BOUND) * Math.exp(-(go - free) / BOUND)
}

/** water between the hairs of a soaked head, against the hair's own weight (ours: no measured number was found) */
const BETWEEN = 0.5
/** A hair so wet: its water makes it heavier, and the fibre's own water softer (2.7 times when it is soaked). */
export const wetHair = (o: Hair, wet: number): Hair => {
  const inside = Math.min(1, wet / BOUND)
  return { d: o.d, E: o.E / (1 + 1.7 * inside), rho: o.rho * (1 + 0.3 * inside + BETWEEN * Math.max(0, (wet - BOUND) / (1 - BOUND))) }
}

/** The shape a hair keeps from how it dried. In water the bonds that hold it open, and as it dries they close in the shape it then has.
 *  `bend`: how it is bent now; `own`: how it grew; `set`: what it keeps on top of that, as it was. Returned: what it keeps now. */
export const setOf = (bend: number, own: number, set: number, before: number, now: number): number => {
  if (now >= BOUND) return 0
  // (they close little by little on the way from the bound water to dry: each part in the shape of its moment)
  const from = Math.min(BOUND, before)
  return from > now ? set + ((bend - own) * (from - now)) / BOUND : set
}

/** How much of the hair at a place is white. `age`: years. `place`: 1 at the temples, where it begins, 0 at the back of the head,
 *  where it ends. Each hair is white or not by itself, and stays so: `whiteAt` is its own number, 0 to 1, for life.
 *  (Panhard 2012: 27% of the hair at 45 to 65, the temples first. The line between the years is ours.) */
export const whiteShare = (age: number, place: number): number => whiteHere(Math.max(0, Math.min(1, ((age - 30) / 25) * 0.27 + Math.max(0, (age - 55) / 30) * 0.5)), place)
/** The same when so much of all the hair is white. */
export const whiteHere = (all: number, place: number) => Math.min(1, all * (0.55 + 0.9 * place))
export const isWhite = (own: number, age: number, place: number) => own < whiteShare(age, place)
