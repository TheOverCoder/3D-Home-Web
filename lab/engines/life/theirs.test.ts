import { expect, test } from 'vitest'
import { faults } from '../../../src/life/rules'
import { DAY, HOUR, byId, type Move, type State, type Stir, type World } from '../../../src/life/rows'
import { arrives } from '../../../src/life/read'
import { begin, stir, write } from '../../../src/life/write'
import { townOf } from './people.hunt'

// A spot in somebody's rooms (`Site.of`) is for who lives there, and for who does something with one of them; and under a
// roof (`Site.roof`) the rain changes nothing. Here a bench or a table of the yard is said to be a room of the nearest home.

const DAYS = 3
/** The town as it is, and the same one with rooms. */
const roomy = (n: number): { plain: World; w: World } => {
  const plain = townOf(n, 'town', 7)
  if (typeof plain === 'string') throw new Error(plain)
  const homes = plain.sites.filter((s) => s.sort === 'home' && plain.people.some((p) => p.home === s.id))
  const of = new Map<string, string>()
  // (a bench that two carry about the yard is nobody's room's)
  const seats = plain.sites.filter((s) => (s.sort === 'seat' || s.sort === 'table') && !s.on)
  for (const h of homes) {
    const left = seats.filter((s) => !of.has(s.thing)).toSorted((a, b) => Math.hypot(a.foot[0] - h.foot[0], a.foot[1] - h.foot[1]) - Math.hypot(b.foot[0] - h.foot[0], b.foot[1] - h.foot[1]))
    if (left[0]) of.set(left[0].thing, h.id)
  }
  return { plain, w: { ...plain, sites: plain.sites.map((s) => (of.has(s.thing) ? { ...s, of: of.get(s.thing), roof: true as const } : s)) } }
}
/** Rain at noon of each day, for five hours. */
const RAINS: readonly Stir[] = Array.from({ length: DAYS }, (_, d) => ({ kind: 'rain', t: d * DAY + 12 * HOUR, to: d * DAY + 17 * HOUR }))
const lived = (w: World, rains = RAINS): State => write(w, rains.reduce((s, r) => stir(w, write(w, s, r.t), r), begin(w)), DAYS * DAY) // prettier-ignore
/** (much is done together at a seat, so that some of it falls in the rain whatever else there is to do) */
const social = (w: World): World => ({ ...w, rows: { ...w.rows, scenes: w.rows.scenes.map((s) => (s.by.some((q) => q === 'seat' || q === 'table') ? { ...s, odds: s.odds * 6 } : s)) } })
const towns = [1, 2, 3, 5].map(roomy).map(({ plain, w }) => ({ plain: social(plain), w: social(w) }))
const at = (w: World, m: Move) => byId(w.sites, m.site)
const all = (w: World, s: State) => w.people.flatMap((p) => s.lists[p.id].map((m) => ({ p, m })))

test('in somebody’s rooms: who lives there, and others only together with them', () => {
  let [own, guests, broken] = [0, 0, 0]
  for (const { plain, w } of towns) {
    const s = lived(w)
    expect(faults(w, s, { stirs: RAINS })).toEqual([])
    for (const { p, m } of all(w, s)) {
      const of = at(w, m)?.of
      // (called away by the rain, they stand a moment where they were)
      if (of === undefined || (!m.offer && !m.scene && !m.way && m.to - m.from < 5)) continue
      if (of === p.home) own++
      else {
        guests++
        expect(m.scene && m.with!.some((q) => byId(w.people, q)!.home === of), `${p.id} at ${m.from}`).toBe(true)
      }
    }
    // (days written by who knows of no rooms, judged by who does)
    broken += faults(w, lived(plain), { stirs: RAINS }).filter((f) => f.rule === 'house').length
  }
  expect([own > 10, guests > 3, broken > 10], `${own} ${guests} ${broken}`).toEqual([true, true, true])
}, 60_000)

test('under a roof what needs dry weather goes on in the rain, alone and together; in the open it does not', () => {
  const seen = { alone: 0, together: 0, through: 0 }
  let stayed = 0
  for (const { w } of towns) {
    const s = lived(w)
    const dry = write(w, begin(w), DAY)
    for (const { m } of all(w, s)) {
      const rain = RAINS.find((r) => r.kind === 'rain' && arrives(m) > r.t + 5 && arrives(m) < r.to - 20)
      if (!rain || !at(w, m)?.roof) continue
      if (byId(w.rows.offers, m.offer)?.dry) seen.alone++
      // (begun in the rain, and not on their way to it when it came)
      if (m.scene && rain.kind === 'rain' && m.from > rain.t + 5) seen.together++
    }
    // (who was at it there when the rain began is not called away, but for one in whose way another now stands)
    for (let h = 8; h < 20; h += 0.5) {
      const t = h * HOUR
      const wet = write(w, stir(w, dry, { kind: 'rain', t, to: t + 3 * HOUR }), t + HOUR)
      for (const p of w.people) {
        const m = dry.lists[p.id].find((q) => arrives(q) < t && q.to > t + 6)
        if (!m || !at(w, m)?.roof || !byId(w.rows.offers, m.offer)?.dry) continue
        seen.through++
        if (wet.lists[p.id].find((q) => q.from === m.from)!.to > t + 6) stayed++
      }
    }
  }
  expect(stayed / seen.through).toBeGreaterThan(0.75)
  expect(Object.values(seen).every((k) => k > 0), JSON.stringify(seen)).toBe(true) // prettier-ignore
}, 60_000)
