import type { Offer, Scene } from '../../../src/life/rows'
import type { Temper } from '../../../src/life/temper'
import type { Act, Grips } from '../motion/act'
import type { Family } from '../motion/needs'

// What a pack is: ten new things people do, in a folder of its own, so that many can be written at once and no two in one file.
// Its three files say all of it; ./index.acts.ts and ./index.rows.ts join them. How one is written: README.md here.

/** `<pack>/acts.ts`: its movements, and what each says in the tables all share (left out: nothing). */
export type Pack = {
  acts: readonly Act[]
  /** other ways to do an act there is (`drink: ['beer-sip']`): added to those it has (../motion/ways.ts, `ALSO`) */
  also?: Readonly<Record<string, readonly string[]>>
  /** whom an act suits, of those in `also` (../motion/ways.ts, `SUIT`) */
  suit?: Readonly<Record<string, Temper>>
  /** by the thing's name: the act that only carries it, and the one that works with it (../motion/uses.ts) */
  carried?: Readonly<Record<string, string>>
  used?: Readonly<Record<string, string | null>>
  /** by the thing's name: where the hands have it (../motion/act.ts, `GRIPS`), what one uses in its place (../motion/needs.ts) */
  grips?: Readonly<Record<string, Grips>>
  families?: Readonly<Record<string, Family>>
  /** by the mood's name: a face people have not yet (../motion/act.ts, `FACES`) */
  faces?: Readonly<Record<string, Readonly<Record<string, number>>>>
}
/** `<pack>/rows.ts`: what one does alone and what several do together, each made by `row` of ../life/offers.ts or
 *  ../life/scenes.ts, which keep the words that go with it. */
export type PackRows = { offers: readonly Offer[]; scenes: readonly Scene[] }

/** A moment of an act worth a picture: how far through its round (0 to 1), from which side (radians: 0 the front, + their
 *  left; none 0.7), and close on the hand or the mouth, so many times (8). */
export type Shot = { u: number; view?: number; near?: 'hand' | 'mouth'; zoom?: number; /** metres a second: it is shot on the way */ speed?: number; /** another one of WISHES */ who?: string }
/** `<pack>/shots.ts`: by the act's name, at most four. Of an act that is not here: three moments of its round. */
export type Shots = Readonly<Record<string, readonly Shot[]>>
