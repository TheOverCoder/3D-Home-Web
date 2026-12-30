import { expect, it } from 'vitest'
import { digestOf } from '../../life/digest.check'
import { DAY, HOUR, type State } from '../../life/rows'
import { begin, stir, write } from '../../life/write'
import { strollWorld } from './world'

// The brain grows in the lab (tags, clocks, goals), and the game shares its writer: people without any of it, as the
// strollers are, get the very same days as before. This number was taken from the writer before there were tags. It may be
// taken anew only when the strollers' own rows or their street change, never for a change in src/life that they should not see.
const BEFORE = 2309935954

it('the strollers’ days are the ones they had before anybody had tags', () => {
  const days = [3, 11].map((n): State => {
    const w = strollWorld(n)
    const day = write(w, begin(w), DAY)
    return write(w, stir(w, day, { kind: 'rain', t: 15 * HOUR, to: 16 * HOUR }), 1.5 * DAY)
  })
  expect(digestOf(...days)).toBe(BEFORE)
}, 240_000)
