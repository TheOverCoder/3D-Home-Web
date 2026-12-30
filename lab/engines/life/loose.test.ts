import { expect, test } from 'vitest'
import { HAUL } from '../../../src/life/load'
import { standing } from '../../../src/life/loose'
import { arrives, whereAt } from '../../../src/life/read'
import { DAY, HOUR, byId, type Move, type State, type Stir, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, stir, write } from '../../../src/life/write'
import { dice } from '../base/dice'
import { townOf } from './people.hunt'

// The bench that two carry is a thing of the place: it stands by a wall or in the shade, is sat on where it stands, and is
// brought back; whoever stops the two in the middle, it comes to its place all the same.

const town = (n: number, many = 0): World => {
  const w = townOf(n, 'town', many)
  if (typeof w === 'string') throw new Error(w)
  return w
}
const carries = (s: State): { who: string; m: Move }[] =>
  Object.entries(s.lists)
    .flatMap(([who, l]) => l.flatMap((m) => (m.sets ? [{ who, m }] : [])))
    .toSorted((a, b) => a.m.from - b.m.from)
const seatsUsed = (w: World, s: State) => Object.values(s.lists).flatMap((l) => l.filter((m) => byId(w.sites, m.site)?.on))
/** towns that have room for one, of the five neighbours and of people made at random */
const TOWNS = [[1, 6], [6, 0], [10, 0], [16, 0]] as const // prettier-ignore

test('it is carried out to sit on it, stays there for whoever comes, and is brought home; the days hold', () => {
  let [out, home, shade] = [0, 0, 0]
  for (const [n, many] of TOWNS) {
    const w = town(n, many)
    const [thing] = w.loose!
    let s = begin(w)
    const seen = new Set<string>()
    for (let day = 1; day <= 5; day++) {
      s = write(w, s, day * DAY)
      expect(faults(w, s).map((f) => `town ${n}: ${f.rule} ${f.who} ${f.what}`)).toEqual([])
      for (const { who, m } of carries(s)) {
        if (seen.has(`${who} ${m.from}`)) continue
        seen.add(`${who} ${m.from}`)
        if (m.site === thing.stands[0]) home++
        else out++
        // (where it was put it is, and the two who brought it out are the first to sit on it)
        expect(standing(w, s, 'bench', arrives(m) + HAUL.down + 1)).toEqual({ at: m.site, busy: false })
        if (m.goal?.id === 'shade') expect(s.lists[who].find((q) => q.goal?.since === m.goal!.since && q.goal!.step === 1)?.site ?? m.site).toContain(m.site)
      }
      for (const m of seatsUsed(w, s)) if (byId(w.sites, m.site)!.on !== thing.stands[0]) shade++
    }
  }
  expect(out).toBeGreaterThan(6)
  expect(home).toBeGreaterThan(4)
  expect(shade).toBeGreaterThan(10)
}, 120_000)

test('stopped with it in their hands, or in the rain, they bring it to a place of its own before all else', () => {
  let [cuts, rains] = [0, 0]
  for (const [n, many] of TOWNS) {
    const w = town(n, many)
    const chance = dice(n).of('stops')
    let s = begin(w)
    const told: Stir[] = []
    for (let t = 7 * HOUR; t < 4 * DAY;) {
      s = write(w, s, t + 60)
      const run = carries(s).find(({ m }) => m.from > t)
      if (!run) {
        t += 60
        continue
      }
      const at = run.m.from + (arrives(run.m) - run.m.from) * chance.in(0.1, 0.9)
      const wet = chance.yes(0.3)
      const what: Stir = wet ? { kind: 'rain', t: at, to: at + 100 } : { kind: 'stop', t: at, who: chance.yes() ? run.who : run.m.with![0], secs: 5, by: [0, 0] }
      s = stir(w, s, what)
      told.push(what)
      if (wet) rains++
      else {
        cuts++
        // (it lies where they stopped, and nobody sits down on it)
        const now = standing(w, s, 'bench', at + 0.4)
        expect([now.busy, now.cut?.who]).toEqual([true, run.who])
      }
      s = write(w, s, at + 150)
      const then = standing(w, s, 'bench', at + 150)
      expect(then.cut, `town ${n}, ${at.toFixed(0)}`).toBeUndefined()
      // (the rain itself stops nobody who carries; one it stops may stand in their way, and then they go on too)
      const again = carries(s).find(({ m }) => m.from > at && m.from < at + 60) ?? run
      if (!wet) expect(again).not.toBe(run)
      expect([again.who, again.m.site]).toEqual([run.who, run.m.site])
      const [a, b] = [run.who, run.m.with![0]].map((id) => whereAt(s.lists[id], arrives(again.m) + 0.1))
      const stand = byId(w.sites, again.m.site)!
      expect(Math.hypot((a[0] + b[0]) / 2 - stand.at[0], (a[1] + b[1]) / 2 - stand.at[1])).toBeLessThan(0.01)
      t = at + 150
    }
    expect(faults(w, s, { stirs: told }).map((f) => `town ${n}: ${f.rule} ${f.who} ${f.what}`)).toEqual([])
  }
  expect(cuts).toBeGreaterThan(6)
  expect(rains).toBeGreaterThan(0)
}, 120_000)

test('the judge sees one who sits where the bench is not, and a bench that is taken from where it is not', () => {
  const [n, many] = TOWNS[1]
  const w = town(n, many)
  const s = write(w, begin(w), 3 * DAY)
  const { stands } = w.loose![0]
  // (the same days, told that it stood elsewhere as they began)
  const moved: State = { ...s, stood: { bench: stands.find((id) => id !== (s.stood?.bench ?? stands[0]))! } }
  expect(faults(w, s)).toEqual([])
  expect(faults(w, moved).some((f) => f.rule === 'place')).toBe(true)
})
