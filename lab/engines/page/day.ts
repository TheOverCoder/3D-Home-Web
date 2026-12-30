import { DAY, HOUR } from '../../../src/life/rows'
import type { Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { ALL } from '../life/events'
import { worldIn } from '../life/of-place'
import { folk } from '../life/who'
import { begin, tell, town, write } from './joins'

// One day of somebody, in words: they live in a small town with four others, their day is written there as the neighbours' are,
// and told. Nothing of it is drawn.

const TRIES = 12
/** A little at a time (each `yield` may rest). The same person: the same day. Null: no town would have them. */
export function* dayOf(cards: Map<string, Card>, who: Wish, seed: number): Generator<unknown, { name: string; lines: string[] } | null> {
  const { people } = folk(cards, seed, 5, [who])
  for (let k = 0; k < TRIES; k++) {
    const n = (Math.abs(seed) % 9999) + 1 + k
    const { world } = yield* worldIn(n, yield* town(n), ALL, people)
    if (!world) continue
    let s = begin(world)
    // (to bed a little after midnight is this day still)
    while (s.until < DAY + 2 * HOUR) {
      s = write(world, s, s.until + HOUR / 4)
      yield
    }
    return { name: people[0].name, lines: tell(world, s, people[0].id, 0) }
  }
  return null
}
