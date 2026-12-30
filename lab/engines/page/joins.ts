import { settled, surprise } from '../base/engine'
import { worldIn } from '../life/of-place'
import { ALL } from '../life/events'
import { PEOPLE } from '../life/lives'
import place, { raise, type Item, type Place } from '../place/engine'
import type { Person, World } from '../../../src/life/rows'

// Where the page meets the parts of ../life: everything of theirs that it uses comes through here.

export { begin, stir, wishAt, write } from '../../../src/life/write'
export { line, tell } from '../life/tell'
export { LOOKS } from '../life/look'
export { Play } from '../life/play'
export { roomsOf } from '../life/rooms'

/** The places are a small town's: five homes, what its people need (`life`), all of it as new, and nobody but the five. */
const TOWN = { where: 'town', life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }
/** A town out of its number, one thing after another. */
export function* town(n: number): Generator<Item, Place> {
  return yield* raise(settled(place, { ...surprise(place, n, { style: 'town' }).values, ...TOWN }), n)
}
/** Who lives there, worked out a little at a time; a text: why nobody can. */
export function* livesIn(n: number, plan: Place, month: number, rooms = false, people: readonly Person[] = PEOPLE): Generator<void, World | string> {
  const w = yield* worldIn(n, plan, ALL, people, rooms)
  // (kites in spring, leaves in autumn)
  return w.world ? { ...w.world, month } : w.why
}
