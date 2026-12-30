import { expect, test } from 'vitest'
import { AREA_TAGS } from '../../../src/life/areas'
import type { Offer } from '../../../src/life/rows'
import { surprise } from '../base/engine'
import { laid, room } from '../furniture/room'
import { ALL } from '../life/events'
import place from '../place/engine'
import { actsIn, contrast, fill, hereOf, offered, roomsWith, tagsOf, WORDS } from './room-tags'

// The room tab's # words: readable chips, only the rooms of a word offered to the hand and to the dice, and the acts of a place.

const here = (kind: string, seed = 8) => {
  const r = surprise(room, seed)
  return hereOf(kind, laid(room.settle!({ ...r.values, room: kind, season: 'none', shape: 'plain' }), r.seed).L)
}
const ids = (kind: string, tags: string[], rows: Parameters<typeof actsIn>[1] = ALL, age?: number) => actsIn(tags, rows, here(kind), age).map((a) => a.id)

test('white words read on every chip, in a colour that is still its own', () => {
  for (const t of AREA_TAGS) {
    expect(contrast(fill(t.colour), '#ffffff'), t.id).toBeGreaterThanOrEqual(4.5)
    // (darkened by a third at most)
    expect(contrast(fill(t.colour), t.colour), t.id).toBeLessThan(1.6)
  }
  expect(fill('#2f86a6')).not.toBe('#2f86a6')
  expect(fill('#5867b8')).toBe('#5867b8')
})
test('with a # chosen only its rooms are left: in the row a hand chooses from, and in what the dice throw', () => {
  expect(WORDS.map((t) => t.id)).toContain('bar')
  expect(tagsOf('farm').map((t) => t.id)).toEqual(['kitchen', 'living'])
  expect(offered(room.rows, room.styles, null).rows).toEqual(room.rows)
  // (the plain dice never bring the rooms that came late: an old number is the old room)
  for (let seed = 1; seed < 200; seed++) expect(['bar', 'party']).not.toContain(surprise(room, seed).values.room)
  for (const t of WORDS) {
    const with_ = roomsWith(t.id as never)
    expect(with_.length, t.id).toBeGreaterThan(0)
    const e = { ...room, ...offered(room.rows, room.styles, t.id as never) }
    const row = e.rows.find((r) => r.key === 'room')!
    expect(row.kind === 'choice' && row.options.map(([id]) => id), t.id).toEqual(with_)
    for (let seed = 1; seed < 25; seed++) expect(with_, `${t.id} ${seed}`).toContain(surprise(e, seed).values.room)
  }
  // (and all of a word's rooms come, not one of them)
  const kitchens = { ...room, ...offered(room.rows, room.styles, 'kitchen') }
  expect(new Set(Array.from({ length: 40 }, (_, k) => surprise(kitchens, k + 1).values.room)).size).toBeGreaterThan(2)
})
test('what is done in a place: what a row says, what its pieces are for, what its marks say', () => {
  const bar = ids('bar', ['bar'])
  // (behind the counter, on a high stool)
  expect(bar).toContain('pour')
  expect(bar).toContain('greet')
  expect(bar).toContain('drink')
  // (and not what is done to the plant in its corner)
  expect(bar).not.toContain('water')
  expect(bar).not.toContain('sleep')
  expect(bar).not.toContain('wash')
  const party = ids('party', ['party'])
  for (const a of ['sway', 'step-touch', 'twist', 'groove', 'disco', 'bop']) expect(party).toContain(a)
  // a sink is washed at, and nobody is listed in the shower
  const bath = ids('bathroom', ['bath', 'toilet'])
  expect(bath).toContain('wash')
  expect(bath).toContain('wash-soap')
  expect(bath).not.toContain('pour')
  // a row that says the word is of the place, whatever stands there
  const says = { id: 'x', act: 'kite', in: ['party'] } as unknown as Offer
  expect(ids('party', ['party'], { offers: [says], scenes: [] })).toContain('kite')
  expect(ids('party', ['bar'], { offers: [says], scenes: [] })).not.toContain('kite')
  expect(party).not.toContain('kite')
  // what its rows keep to other places is not here, though its piece stands here; what they do not keep is
  const set = { kinds: new Set(['television', 'basin']), words: new Set<string>() }
  const at = (tags: string[]) => actsIn(tags, ALL, set).map((a) => a.id)
  expect(at(['living'])).toContain('tv-zap')
  expect(at(['shop'])).not.toContain('tv-zap')
  expect(at(['shop'])).toContain('wash')
  // (the dishes are a kitchen's, by their row)
  expect(ALL.offers.find((o) => o.id === 'dishes')!.in).toEqual(['kitchen'])
  // what is from 18 is not a child's, in a bar or anywhere
  const young = ids('bar', ['bar'], ALL, 10)
  for (const a of bar) if (!young.includes(a)) expect(ids('living', ['living'], ALL, 10)).not.toContain(a)
})
test('whoever is put in a bar is grown', () => {
  let n = 0
  for (let seed = 1; seed < 9; seed++) {
    const r = surprise(place, seed, { style: 'inside' })
    const p = place.make({ ...r.values, room: 'bar', people: 4 }, r.seed)
    for (const q of p.people) expect(q.kid, `${seed}`).toBe(false)
    n += p.people.length
  }
  expect(n).toBeGreaterThan(8)
})
