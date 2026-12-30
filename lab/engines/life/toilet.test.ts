import { expect, test } from 'vitest'
import { ground } from '../../../src/life/ground'
import { faults } from '../../../src/life/rules'
import { DAY, HOUR, byId, type Move, type P, type Site, type World } from '../../../src/life/rows'
import { arrives } from '../../../src/life/read'
import { begin, write } from '../../../src/life/write'
import { townOf } from './people.hunt'

// Everybody goes now and then: to a booth, or home. Whoever finds it taken waits at its door for a little, one at a time,
// or goes to the next; and after it hands are washed where there is water near. The judge holds each of these (`queue`,
// `leads`, `taken`); here it is seen that they do happen, and as often as they should.

const DAYS = 3
/** A town with a booth in its yard: the closed place itself, two spots beside the door, and a basin. `home`: they have one
 *  at home too (without: all of them share the booth). */
function booth(n: number, home = true): World {
  const made = townOf(n, 'town', 8)
  if (typeof made === 'string') throw new Error(made)
  // (without the one it may have been made with: here there is this one)
  const had = made.sites.find((s) => s.sort === 'toilet')?.thing
  const t = { ...made, sites: made.sites.filter((s) => s.thing !== had) }
  const land = ground(t)
  const fits = (p: P) => land.free(p) && land.clear(p) && t.sites.every((s) => Math.hypot(s.foot[0] - p[0], s.foot[1] - p[1]) > 1)
  const round = ([x, z]: P): P[] => [[x, z], [x - 1.1, z], [x + 1.1, z], [x, z + 1.8]] // prettier-ignore
  const all: P[] = []
  for (let x = -12; x <= 12; x += 0.5) for (let z = -12; z <= 12; z += 0.5) all.push([t.mid[0] + x, t.mid[1] + z])
  const at = all.filter((p) => round(p).every(fits)).toSorted((a, b) => Math.hypot(a[0] - t.mid[0], a[1] - t.mid[1]) - Math.hypot(b[0] - t.mid[0], b[1] - t.mid[1]))[0]
  if (!at) throw new Error(`no room for a booth in town ${n}`)
  const own = (['toilet', 'wait', 'wait', 'basin'] as const).map((sort, k): Site => ({ id: `booth:${k}`, sort, thing: 'booth', foot: round(at)[k], at: round(at)[k], yaw: 0, many: 1 }))
  const offers = t.rows.offers.map((o) => (o.id === 'toilet' && !home ? { ...o, by: ['toilet' as const] } : o))
  return { ...t, sites: [...t.sites, ...own], rows: { ...t.rows, offers } }
}
const lived = (w: World) => {
  const s = write(w, begin(w), DAYS * DAY)
  expect(faults(w, s)).toEqual([])
  return w.people.map((p) => ({ p, l: s.lists[p.id].filter((m) => m.from > 0) }))
}
const did = (l: readonly Move[], id: string) => l.filter((m) => m.offer === id)
const long = (l: readonly Move[]) => l.reduce((n, m) => n + m.to - arrives(m), 0)

test('two to five times a day each, never seen in it, to the booth or home; and hands are washed after the booth', () => {
  let [away, home, washed] = [0, 0, 0]
  for (const n of [1, 2, 3]) {
    const w = booth(n)
    for (const { p, l } of lived(w)) {
      const of = did(l, 'toilet')
      expect(of.length / DAYS, `town ${n}, ${p.id}`).toBeGreaterThanOrEqual(1.6)
      expect(of.length / DAYS, `town ${n}, ${p.id}`).toBeLessThanOrEqual(5)
      for (const [k, m] of of.entries()) {
        expect([m.hides, m.site === p.home || m.site === 'booth:0'], p.id).toEqual([true, true])
        if (k) expect(m.from - of[k - 1].to, p.id).toBeGreaterThanOrEqual(5 * HOUR - 1)
      }
      away += of.filter((m) => m.site !== p.home).length
      home += of.filter((m) => m.site === p.home).length
      washed += did(l, 'wash-soap').length
      // (hands are washed after it, and never for themselves)
      for (const [k, m] of l.entries()) if (k && m.offer === 'wash-soap') expect(l[k - 1].offer).toBe('toilet')
    }
  }
  expect([away > 5, home > 5, washed >= away * 0.9], `${away} ${home} ${washed}`).toEqual([true, true, true])
}, 60_000)

test('one booth for eight: some wait at the door, for a little, and go in; and nobody is left without', () => {
  let [waits, secs, most, hurries, walks] = [0, 0, 0, 0, 0]
  const ways = new Set<string>()
  for (const n of [1, 2, 3]) {
    const w = booth(n, false)
    for (const { p, l } of lived(w)) {
      expect(did(l, 'toilet').length / DAYS, `town ${n}, ${p.id}`).toBeGreaterThanOrEqual(1)
      const waiting = (m: Move | undefined) => byId(w.sites, m?.site)?.sort === 'wait'
      for (const [k, m] of l.entries()) {
        // (in a hurry only there, and to its door)
        if (m.walk! > p.walk + 1e-9) {
          expect(waiting(m) || m.offer === 'toilet', `town ${n}, ${p.id} at ${m.from}`).toBe(true)
          hurries++
        } else if (m.way && m.offer === 'toilet') walks++
        if (!waiting(m)) continue
        const all = l.slice(k).findIndex((q) => !waiting(q))
        if (waiting(l[k - 1]) || all < 0) continue
        // (one way to wait until the door opens)
        expect(new Set(l.slice(k, k + all).map((q) => q.offer)).size).toBe(1)
        ways.add(m.offer!)
        waits++
        secs += long(l.slice(k, k + all))
        most = Math.max(most, long(l.slice(k, k + all)))
        expect(byId(w.rows.offers, l[k + all].offer)?.id, `town ${n}, ${p.id} at ${m.from}`).toBe('toilet')
      }
    }
  }
  if (process.env.WIDE) console.log(`${hurries} in a hurry, ${walks} not; ${[...ways].join()}; ${waits} waits, ${(secs / waits).toFixed(1)} s each, ${most.toFixed(1)} s at most`)
  expect(waits).toBeGreaterThan(3)
  expect(ways.size).toBeGreaterThan(1)
  expect([hurries > 3, walks > 3], `${hurries} ${walks}`).toEqual([true, true])
  expect(most).toBeLessThan(60)
}, 60_000)
