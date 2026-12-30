import { expect, test } from 'vitest'
import { TAGS } from '../../../src/life/tags'
import { ALL } from '../life/events'
import { ACTS } from './acts'
import { actsWith, countOf, countWith, tagged } from './tagged'

/** Movements that are about nothing: ways to stand and to carry, and what is over in a moment on the way to something. */
const PLAIN = ['behind', 'cane', 'carry-light', 'carry-small', 'carry-two', 'carry-umbrella', 'chest', 'clasp', 'fold', 'heels', 'hip', 'hips', 'kneel', 'open', 'pockets', 'squat'] // prettier-ignore
/** Offers whose movement stands in for another: whoever only sees it takes it for something else (a scarf goes on a tree as
 *  washing on a line). One that gets a movement of its own leaves the list. */
// prettier-ignore
const STANDS_IN = [
  'birdsong', 'copy-statue', 'crumbs', 'dishes', 'draw', 'drops', 'gutter', 'hill', 'hive-song', 'hose', 'knit', 'knit-in', 'loaves', 'look', 'nature', 'notices',
  'pick-bun', 'playground', 'post-scarf', 'spelling', 'splash', 'spy', 'stitches', 'treasure', 'tree-scarf', 'wish',
]

const { offers: OFFERS, scenes: SCENES } = ALL
const acts = [...ACTS.values()]
test('every movement says what it is about, but for the plain ones', () => {
  expect(acts.filter((a) => !a.tags?.length).map((a) => a.id).sort()).toEqual(PLAIN) // prettier-ignore
})

test('all that is done has tags there are, each once; an offer’s own say something new, and do not contradict its movement', () => {
  const known = TAGS.map((t): string => t.id)
  for (const r of [...acts.filter((a) => a.tags), ...OFFERS, ...SCENES]) {
    expect(r.tags?.length, r.id).toBeGreaterThan(0)
    expect(known, r.id).toEqual(expect.arrayContaining([...r.tags!]))
    expect(new Set(r.tags).size, r.id).toBe(r.tags!.length)
  }
  const of = (id: string) => ACTS.get(id)!.tags ?? []
  // (the very words of its movement are not written twice: left out, they are its movement's)
  for (const o of OFFERS) if (o.tags !== of(o.act)) expect([...o.tags!].sort(), o.id).not.toEqual([...of(o.act)].sort())
  const others = OFFERS.filter((o) => of(o.act).length && !of(o.act).some((t) => o.tags!.includes(t)))
  expect(others.map((o) => o.id).sort()).toEqual(STANDS_IN)
})

test('under a tag is all that has it, under two what has both, and the numbers are of the lists', () => {
  expect(actsWith([])).toEqual(acts)
  expect(countWith(['animals'])).toBe(acts.filter((a) => a.tags?.includes('animals')).length)
  const both = tagged('animals', 'rest')
  expect(both.acts.map((a) => a.id)).toEqual(['cat-lap'])
  expect(both.offers.map((o) => o.id)).toEqual(['cat'])
  expect(tagged('love').scenes.map((s) => s.id)).toContain('hug')
  for (const { id } of TAGS) {
    const t = tagged(id)
    expect(countOf(id)).toEqual({ acts: countWith([id]), offers: t.offers.length, scenes: t.scenes.length })
  }
})
