import { beforeAll, describe, expect, test } from 'vitest'
import { AREA_TAGS } from '../../../src/life/areas'
import type { Offer } from '../../../src/life/rows'
import { TAGS } from '../../../src/life/tags'
import { surprise } from '../base/engine'
import { laid, room } from '../furniture/room'
import { ALL } from '../life/events'
import { act, type Act } from '../motion/act'
import { toMouth } from '../motion/pieces'
import { may } from '../motion/needs'
import { BODIES, clips, WHO, type Who } from '../motion/watch.check'
import { actsIn, hereOf, roomsWith } from '../page/room-tags'
import { PACKS, type PackName } from './index.acts'
import { ages, alikes, faults, oversOf, whole } from './look.check'
import type { PackRows, Shots } from './pack'

// Every new act, before anyone looks at it: feet, joints, arms, what is in the hand, what it is to touch, and whether it is
// one of its own. One pack alone: `npx vitest run lab/engines/packs/pack.test.ts -t smoke`. Nothing is let off here: an act
// that is in a list is mended.

beforeAll(() => clips())
const rows = import.meta.glob<{ ROWS: PackRows }>('./*/rows.ts', { eager: true })
const shots = import.meta.glob<{ SHOTS: Shots }>('./*/shots.ts', { eager: true })

describe.each(Object.keys(PACKS) as PackName[])('%s', (name) => {
  const { acts } = PACKS[name]
  const { ROWS } = rows[`./${name}/rows.ts`]
  test('each act has a name of its own, a row that names it, and says for whom it is', () => {
    expect([...whole(PACKS[name], ROWS, shots[`./${name}/shots.ts`].SHOTS), ...ages(acts, ROWS)]).toEqual([])
  })
  test.runIf(acts.length)('each moves, and as no other act does', { timeout: 60_000 }, () => expect(alikes(acts)).toEqual([]))
  test.runIf(acts.length).each(WHO)('each is right on their body, standing, seated and walking: %s', { timeout: 60_000 }, (who) => {
    // (nobody does what they are too young for)
    expect(acts.filter((a) => may(a, BODIES[who].age)).flatMap((a) => oversOf(a).flatMap((over) => faults(a, who, over)))).toEqual([])
  })
})

// No word is shown empty: whoever loves a thing has enough of it to do, and so has every kind of place, as the room's tab lists
// it. It is asked once every pack is written; until then an empty pack leaves words that are still thin.
const LEAST = { tag: 8, area: 6 }
test.runIf(Object.values(PACKS).every((p) => p.acts.length))('every tag and every word of a place has enough to do', { timeout: 60_000 }, () => {
  const rows = [...ALL.offers, ...ALL.scenes]
  const tags = TAGS.map((t) => ({ of: t.id, n: rows.filter((o) => o.tags?.includes(t.id)).length, least: LEAST.tag }))
  const r = surprise(room, 8)
  const here = (kind: string) => hereOf(kind, laid(room.settle!({ ...r.values, room: kind, season: 'none', shape: 'plain' }), r.seed).L)
  const NOWHERE = { kinds: new Set<string>(), words: new Set<string>() }
  const areas = AREA_TAGS.map((t) => ({ of: `#${t.id}`, n: new Set([NOWHERE, ...roomsWith(t.id).map(here)].flatMap((h) => actsIn([t.id], ALL, h).map((a) => a.id))).size, least: LEAST.area }))
  expect([...tags, ...areas].filter((q) => q.n < q.least).map((q) => `${q.of}: ${q.n} of ${q.least}`)).toEqual([])
})

// What each check is for: an act that is bad in that one way, and what is said of it.
const R = { upper: { arms: 'R', back: 0.6 } } as const
const cup = (o: object): Act => act('bad', 'x', 'home', 3, { ...R, holds: [{ what: 'cup', hand: 'R' }], ...o })
const drinks = toMouth({ at: [0.3, 0.55], how: 'cup' })
// prettier-ignore
const BAD: [string, Act, RegExp, Who?][] = [
  ['a foot in the ground', act('bad', 'x', 'stand', 3, { steps: true, play: (p) => { p.FLy = -0.05 } }), /under the ground/],
  ['a joint quicker than any', act('bad', 'x', 'stand', 3, { play: (p, c) => { p.by += 2 * Math.sin(c.u * 126) } }), /: jumped/],
  ['an arm through the body', act('bad', 'x', 'craft', 3.4, { holds: [{ what: 'net', hand: 'R' }], base: { Lfi: 1.25, Rfi: 1.25, grip: [-0.14, 0.98, 0.4], aim: [0.12, 1.1, 1.12], bx: 0.1 } }), /arm in the trunk/, 'child'],
  ['a hand that cannot get there', act('bad', 'x', 'stand', 3, { base: { R: ['chest', 0.3, 0.4, 1.6] } }), /from where it is sent/],
  ['a thing for two hands in one', act('bad', 'x', 'stand', 3, { holds: [{ what: 'crate', hand: 'both' }], base: { R: ['chest', 0, -0.4, 0.5] } }), /the crate floats/],
  ['a cup that stops short', cup({ base: { ...drinks.base, R: ['lips', 0, 0, 0.05] }, meets: drinks.meets }), /the R hand is not at the mouth/],
  ['a cup in the face', cup({ base: { ...drinks.base, R: ['lips', 0, 0.03, -0.08] } }), /cup is .* inside the head/],
  ['a moment that is not in its round', cup({ ...drinks, meets: [{ u: 1.2, hand: 'R', what: 'mouth' }] }), /never comes/],
  ['a hand that is not at the ear', act('bad', 'x', 'stand', 3, { ...R, base: { R: ['head', 0.25, 0.1, 0] }, meets: [{ u: 0.5, hand: 'R', what: 'ear' }] }), /at the ear/],
  ['eyes that cannot stay on it', act('bad', 'x', 'stand', 3, { watches: [0, 1], base: { bx: 1.4, px: 0.6 } }), /eyes are/],
]
test.each(BAD)('it is seen: %s', (_, a, says, who = 'strong') => expect(faults(a, who, a.rest).join('\n')).toMatch(says))
test('it is seen: nearly no movement, another one again, and what is for the grown alone', () => {
  const still = act('bad', 'x', 'stand', 3, { base: { R: ['chest', 0.4, 0.3, 0.6], bx: 0.4, bz: 0.4 } })
  expect(alikes([still])).toEqual([expect.stringContaining('hardly moves')])
  expect(alikes([{ ...still, still: true }])).toEqual([])
  const again = act('bad', 'x', 'home', 4.2, { ...R, holds: [{ what: 'cup', hand: 'R' }], ...toMouth({ at: [0.36, 0.52], how: 'cup', way: 0.3 }) })
  expect(alikes([again]).join('\n')).toMatch(/too like drink /)

  const row = (o: object) => ({ offers: [{ id: 'r', act: 'bad', ...o } as unknown as Offer], scenes: [] })
  const smokes = act('bad', 'x', 'home', 4, { tags: ['smoke'] })
  const own = { ...smokes, from: 18 }
  const all = new Map([['bad', own]])
  expect(ages([smokes], row({}), new Map())).toHaveLength(1)
  expect(ages([own], row({ tags: ['smoke'], who: 'grown' }), all)).toHaveLength(1)
  expect(ages([own], row({ who: 'grown' }), all)).toHaveLength(1)
  expect(ages([own], row({ from: 18 }), all)).toEqual([])
})
