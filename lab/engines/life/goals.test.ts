import { expect, test } from 'vitest'
import { arrives } from '../../../src/life/read'
import { DAY, HOUR, byId, type Move, type Need, type Stir, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, stir, write } from '../../../src/life/write'
import { dice } from '../base/dice'
import { TOOL_NAMES } from '../tools/engine'
import { ALL } from './events'
import { GOALS } from './goals'
import { townOf } from './people.hunt'

// What is done for a purpose is done to its end: fetched, used and put back, one step after another, also when the player or
// the rain came between; or it is let go, and then nothing is left in the hands.

const row = (id: string) => byId(ALL.offers, id) ?? byId(ALL.scenes, id)!
const town = (n: number, many = 0): World => {
  const w = townOf(n, 'town', many)
  if (typeof w === 'string') throw new Error(w)
  return w
}
/** Three days, with whom the player stopped and when it rained (none: as they come by themselves). */
function lived(w: World, stirs: number) {
  const d = dice(w.n).of('stirs')
  const told: Stir[] = []
  let s = begin(w)
  for (let k = 0, t = 7 * HOUR; k < stirs; k++) {
    t += d.in(20, 90)
    s = write(w, s, t)
    // (whoever is at something for a purpose, sooner: that is what is to be tried)
    const at = w.people.filter((p) => s.lists[p.id].some((m) => m.goal && m.from <= t && m.to > t))
    const what: Stir = d.yes(0.85) ? { kind: 'stop', t, who: d.pick(at.length ? at : w.people).id, secs: 4, by: [0, 0] } : { kind: 'rain', t, to: t + d.in(20, 120) }
    const was = s
    s = stir(w, s, what)
    if (s !== was) told.push(what)
  }
  s = write(w, s, 3 * DAY)
  expect(faults(w, s, { stirs: told }).map((f) => `town ${w.n}: ${f.rule} ${f.who} ${f.what}`)).toEqual([])
  return w.people.map((p) => ({ p, l: s.lists[p.id] }))
}
/** The goals of a list, each with its moves (what two carry is one step in two moves: the last is kept). */
function goalsOf(l: readonly Move[]) {
  const by = new Map<string, Move[]>()
  for (const m of l) if (m.goal) by.set(`${m.goal.id} ${m.goal.since}`, [...(by.get(`${m.goal.id} ${m.goal.since}`) ?? []), m])
  return [...by.values()].map((ms) => ms.filter((m, k) => !m.scene || ms[k + 1]?.scene !== m.scene || ms[k + 1].since !== m.since))
}

test('the rows: each step is there, and what is fetched is put back or used up', () => {
  for (const g of GOALS) {
    expect(g.because, g.id).toMatch(/^כדי [א-ת]/)
    let held: string | undefined
    for (const { does, part } of g.steps) {
      const o = row(does)
      expect(o, `${g.id}: ${does}`).toBeDefined()
      expect(!!o.every || !!o.leads, does).toBe(false)
      if (!('act' in o)) continue
      if (o.takes) expect([o.takes, TOOL_NAMES.includes(o.takes)], does).toEqual([held, true])
      if (o.takes || o.leaves) held = o.leaves
      if (part === 'fetch') expect(o.leaves, does).toBeDefined()
    }
    expect(held, g.id).toBeUndefined()
  }
})

test('days with goals: whole, one step after another, each told by what it is for', () => {
  const done = new Map<string, number>()
  let [all, whole, days] = [0, 0, 0]
  for (const [n, many] of [[1, 0], [2, 0], [3, 6], [4, 6], [5, 6], [7, 6]] as const) {
    const w = town(n, many)
    for (const { p, l } of lived(w, 0)) {
      days += 3
      for (const ms of goalsOf(l)) {
        const g = byId(GOALS, ms[0].goal!.id)!
        // (what the days end in the middle of is not over yet, and the oldest day is kept only in part)
        if (ms[0].goal!.since < l[0].from || ms.at(-1)!.to >= 3 * DAY - g.within * HOUR) continue
        all++
        // (the bench may stand in the shade already)
        const first = g.id === 'shade' ? ms[0].goal!.step : 0
        expect(ms.map((m) => m.goal!.step), `${p.id}: ${g.id}`).toEqual(ms.map((_, k) => k + first))
        for (const [k, m] of ms.entries()) expect(m.offer ?? m.scene).toBe(g.steps[k + first].does)
        expect(ms.at(-1)!.to - ms[0].from).toBeLessThan((g.within + 6) * HOUR + 60)
        // (who comes home with it in the hand has put it away there too)
        if (ms.length + first < g.steps.length && !(g.steps[ms.length].part === 'back' && l.some((m) => m.site === p.home && m.from >= ms.at(-1)!.to - 0.01 && m.from < ms.at(-1)!.to + g.within * HOUR))) continue
        whole++
        done.set(g.id, (done.get(g.id) ?? 0) + 1)
      }
      // (what only fetches and puts back is never done for itself)
      for (const m of l) if (/-(fetch|back)$/.test(m.offer ?? '')) expect(m.goal, `${p.id}: ${m.offer}`).toBeDefined()
    }
  } // prettier-ignore
  if (process.env.WIDE) console.log([...done], `${whole} of ${all} whole, ${(all / days).toFixed(2)} a day`)
  expect(whole / all).toBeGreaterThan(0.9)
  expect(done.size).toBeGreaterThanOrEqual(4)
}, 120_000)

test('stopped and rained on in the middle of it: it is taken up again, and nothing stays in the hands', () => {
  let [cut, ended, left] = [0, 0, 0]
  // (enough of them that one more or less says nothing: over 24 towns 75 of 85 are ended)
  for (let n = 1; n <= 12; n++) {
    for (const { l } of lived(town(n, n % 2 ? 6 : 0), 60))
      for (const ms of goalsOf(l)) {
        const g = byId(GOALS, ms[0].goal!.id)!
        if (ms.at(-1)!.to >= 3 * DAY - (g.within + 6) * HOUR) continue
        if (!ms.some((m) => arrives(m) > m.to || (l[l.indexOf(m) + 1] && !l[l.indexOf(m) + 1].offer && !l[l.indexOf(m) + 1].scene))) continue
        cut++
        for (const [k, m] of ms.entries()) {
          const by = k ? m.goal!.step - ms[k - 1].goal!.step : 0
          // (stopped on the way to a step, it is that step again)
          const again = k > 0 && arrives(ms[k - 1]) > ms[k - 1].to
          expect(by === 0 || (by === 1 && !again) || (by > 0 && g.steps[m.goal!.step].part === 'back'), `${g.id} ${k}: ${by}`).toBe(true)
        }
        const last = ms.at(-1)!
        if (last.goal!.step === g.steps.length - 1) ended++
        // (let go: it was never fetched, or it is put away by the night at the latest)
        else left++
      }
  }
  if (process.env.WIDE) console.log(`${cut} cut: ${ended} ended, ${left} let go`)
  expect(cut).toBeGreaterThan(20)
  expect(ended / cut, `${ended} of ${cut}`).toBeGreaterThan(0.7)
}, 240_000)

test('a day with goals still has its needs', () => {
  const w = town(1)
  for (const { p, l } of lived(w, 0)) {
    const had = new Set(l.map((m): Need | undefined => (m.offer || m.scene ? row((m.offer ?? m.scene)!).need : undefined)))
    for (const need of ['food', 'sleep', 'rest', 'fun', 'talk', 'work'] as const) expect(had.has(need), `${p.id}: ${need}`).toBe(true)
  }
})
