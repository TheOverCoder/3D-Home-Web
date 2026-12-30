import type { Offer, Scene } from '../../../src/life/rows'
import { OFFERS } from '../life/offers'
import { SCENES } from '../life/scenes'
import type { Act } from './act'
import { ACTS } from './acts'

// What there is under a tag (src/life/tags.ts), always counted from the rows. With more than one tag: what has all of them.

const has = (tags: readonly string[]) => (row: { tags?: readonly string[] }) => tags.every((t) => row.tags?.includes(t))
/** The movements that have all of these tags, in the order of ACTS; of no tag at all: every movement. */
export const actsWith = (tags: readonly string[]): Act[] => [...ACTS.values()].filter(has(tags))
/** The number beside a tag's emoji. */
export const countWith = (tags: readonly string[]): number => actsWith(tags).length
/** All three: the movements, what one does alone and what several do together. */
export const tagged = (...tags: string[]): { acts: Act[]; offers: Offer[]; scenes: Scene[] } => ({
  acts: actsWith(tags),
  offers: OFFERS.filter(has(tags)),
  scenes: SCENES.filter(has(tags)),
})
export const countOf = (...tags: string[]) => {
  const t = tagged(...tags)
  return { acts: t.acts.length, offers: t.offers.length, scenes: t.scenes.length }
}
