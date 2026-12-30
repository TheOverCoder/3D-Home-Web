import { appendFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { dice } from '../base/dice'
import { surprise } from '../base/engine'
import place from '../place/engine'
import { CARE, caresOf, harmed, thingAt, things, type Cares } from '../../../src/life/care'
import { ALL, EVENT_WORDS } from './events'
import { PEOPLE } from './lives'
import { worldOf } from './of-place'
import { arrives } from '../../../src/life/read'
import { DAY, HOUR, byId, type State, type Stir, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { said, tell, week } from './tell'
import { begin, stir, wishAt, write } from '../../../src/life/write'

// Made towns lived in for two weeks, with a player who answers the wish of every second day: what the judge says of them, how
// many wishes a day, how much of the day goes to looking after things, and what is told of it all. `WIDE=1`: ten towns (the
// wave's gate); else four.

const TOWNS = process.env.WIDE ? 10 : 4
const DAYS = 14
/** where what is measured goes, when it is asked for (`LOG=<file>`) */
const log = (...a: unknown[]) => process.env.LOG && appendFileSync(process.env.LOG, a.join(' ') + '\n')

type Town = {
  w: World
  /** by day: what was told of each, the wishes that were asked, what the judge said */
  lines: Record<string, string[]>[]
  wishes: number[]
  given: number[]
  wrong: string[]
  /** of the time awake, by day: looking after things (0 to 1) */
  tends: number[]
  /** the worst kept thing at the end of each day, and the mean of all */
  worst: number[]
  mean: number[]
  weeks: string[][]
  /** what happened to a thing: which, when, and how neglected it was a day and three days later */
  harms: { thing: string; day: number; later: number[] }[]
  /** what each said over an act or in a scene, and when; and the longest anybody stood answering the player */
  spoke: Record<string, { line: string; t: number }[]>
  answer: number
}
/** A town with five homes at least, from a number on. */
function town(k: number, left?: World['left']): World {
  for (let n = k; ; n += 1000) {
    const r = surprise(place, 11 + n * 37, { style: 'town' })
    const got = worldOf(n, place.make({ ...r.values, life: true }, r.seed), ALL, PEOPLE)
    if (got.world) return { ...got.world, month: 5, ...(left === undefined ? {} : { left }) }
  }
}
/** How much of the time awake went to looking after things, from one moment to another. */
function tending(w: World, s: State, from: number, to: number): number {
  let [care, awake] = [0, 0]
  for (const p of w.people)
    for (const m of s.lists[p.id]) {
      const o = byId(w.rows.offers, m.offer)
      const [a, b] = [Math.max(from, m.from), Math.min(to, m.to)]
      if (b <= a) continue
      if (!(o?.need === 'sleep' && m.hides)) awake += b - a
      if (o?.care) care += Math.max(0, b - Math.max(a, arrives(m)))
    }
  return care / awake
}
function live(w: World, days: number, plays: boolean): Town {
  const out: Town = { w, lines: [], wishes: [], given: [], wrong: [], tends: [], worst: [], mean: [], weeks: [], harms: [], spoke: Object.fromEntries(w.people.map((p) => [p.id, []])), answer: 0 }
  let s = begin(w)
  for (let day = 0; day < days; day++) {
    const stirs: Stir[] = []
    let asked = 0
    const had = new Set<number>()
    for (let h = 1; h <= 26; h++) {
      const t = day * DAY + h * HOUR
      s = write(w, s, t)
      const wish = h <= 24 ? wishAt(s, t - 1) : null
      if (!wish || had.has(wish.from)) continue
      had.add(wish.from)
      asked++
      // (the player answers on every second day: brings the thing, or speaks to the one who is called)
      if (!plays || day % 2 === 0) continue
      const asks = byId(w.rows.events, wish.event)!.asks!
      const called = w.people.find((p) => p.life === asks.call)
      const what: Stir = called ? { kind: 'stop', t: t - 1 + 0.5, who: called.id, secs: 4, by: [0, 0] } : { kind: 'give', t: t - 1 + 0.5, who: wish.who, good: asks.good }
      const now = stir(w, s, what)
      if (now === s) continue
      stirs.push(what)
      s = write(w, now, t)
    }
    out.wishes.push(asked)
    out.given.push(s.notes.filter((n) => n.did === 'give' && Math.floor(n.t / DAY) === day).length)
    out.wrong.push(...faults(w, s, { stirs }).map((f) => `day ${day} ${f.rule} ${f.who}: ${f.what}`))
    out.lines.push(Object.fromEntries(w.people.map((p) => [p.id, tell(w, s, p.id, day)])))
    out.tends.push(tending(w, s, day * DAY, (day + 1) * DAY))
    const cares = Object.values(caresOf(w, s, (day + 1) * DAY))
    out.worst.push(Math.max(...cares))
    out.mean.push(cares.reduce((a, b) => a + b, 0) / cares.length)
    out.weeks.push(week(w, s, day))
    for (const p of w.people)
      for (const m of s.lists[p.id]) {
        if (Math.floor(m.from / DAY) !== day) continue
        if (m.sign?.line && (m.offer || m.scene)) out.spoke[p.id].push({ line: m.sign.line, t: m.from })
        if (m.act === 'talk' && !m.offer && !m.scene) out.answer = Math.max(out.answer, m.to - m.from)
      }
    const now = caresOf(w, s, (day + 1) * DAY)
    for (const h of out.harms) if (day > h.day && day <= h.day + 3) h.later.push(now[h.thing])
    for (const n of s.notes) {
      const e = byId(w.rows.events, n.did)
      const thing = Math.floor(n.t / DAY) === day && e?.harms && harmed(w, e, n.t)
      if (thing && !out.harms.some((h) => h.day === day && h.thing === thing)) out.harms.push({ thing, day, later: [] })
    }
  }
  return out
}
const mean = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / l.length
const towns: Town[] = []
const lived = () => {
  if (!towns.length) for (let k = 0; k < TOWNS; k++) towns.push(live(town(k, {}), DAYS, true))
  return towns
}

test('two weeks in made towns: the judge finds nothing, and every day has its wish', () => {
  for (const [k, q] of lived().entries()) {
    log(`town ${k}: wishes ${q.wishes.join('')} given ${q.given.join('')} tends ${q.tends.map((v) => Math.round(v * 100)).join(' ')} worst ${q.worst.map((v) => v.toFixed(2)).join(' ')} mean ${q.mean.map((v) => v.toFixed(2)).join(' ')} lines ${q.lines.map((d) => Object.values(d).map((l) => l.length).join('')).join(' ')}`) // prettier-ignore
    expect(q.wrong, `town ${k}`).toEqual([])
    // (one a day, and one more where the first was answered; never more)
    for (const [day, n] of q.wishes.entries()) expect(n, `town ${k} day ${day}`).toBeGreaterThanOrEqual(1)
    expect(Math.max(...q.wishes), `town ${k}`).toBeLessThanOrEqual(2)
    // (what was asked on a day the player answers, was given, and something came of it)
    expect(q.given.filter((_, day) => day % 2 === 0)).toEqual(q.given.filter((_, day) => day % 2 === 0).map(() => 0))
    expect(mean(q.given.filter((_, day) => day % 2 === 1)), `town ${k}`).toBeGreaterThanOrEqual(0.8)
  }
  // (a second wish does come after a first that was answered)
  expect(towns.some((q) => q.wishes.includes(2))).toBe(true)
}, 240_000)

test('a day is told in seven to nine lines, and no line twice in seven days of one person', () => {
  const [short, again]: string[][] = [[], []]
  const counts: number[] = []
  for (const [k, q] of lived().entries())
    for (const p of q.w.people) {
      const days = q.lines.map((d) => d[p.id])
      for (const [day, l] of days.entries()) {
        counts.push(l.length)
        if (l.length > 9 || l.length < 6) short.push(`town ${k} ${p.id} day ${day}: ${l.length} lines: ${l.join(' / ')}`)
        for (const text of l) {
          expect(text, text).not.toMatch(/[{}[\]|@#&$<>%]| {2}|undefined|\.\.$/)
          for (let back = 1; back < 7 && back <= day; back++) if (days[day - back].includes(text)) again.push(`town ${k} ${p.id} day ${day} and ${back} before: ${text}`)
        }
        expect(new Set(l).size, `town ${k} ${p.id} day ${day}`).toBe(l.length)
      }
    }
  log(
    `lines a day: mean ${mean(counts).toFixed(2)}, of 6: ${counts.filter((n) => n === 6).length}, 7: ${counts.filter((n) => n === 7).length}, 8: ${counts.filter((n) => n === 8).length}, 9: ${counts.filter((n) => n === 9).length} of ${counts.length}`,
  )
  expect(again).toEqual([])
  expect(short).toEqual([])
  // (seven to nine, but for a day now and then with little in it)
  expect(counts.filter((n) => n < 7).length / counts.length).toBeLessThan(0.05)
})

test('what the player did is told that day, and remembered the day after', () => {
  let [told, kept] = [0, 0]
  for (const q of lived())
    for (let day = 1; day < DAYS; day += 2) {
      if (!q.given[day]) continue
      const givens = [...EVENT_WORDS.values()].flatMap((e) => (e.given ? [e.given.split('{')[0].split(',')[0]] : []))
      const all = Object.values(q.lines[day]).flat()
      if (givens.some((g) => all.some((text) => text.includes(g)))) told++
      if (
        day + 1 < DAYS &&
        Object.values(q.lines[day + 1])
          .flat()
          .some((text) => text.includes('אתמול'))
      )
        kept++
    }
  const days = lived().reduce((n, q) => n + q.given.filter((g, day) => g && day % 2 === 1).length, 0)
  log(`answered days ${days}: told that day ${told}, remembered the next ${kept}`)
  expect(told / days).toBeGreaterThan(0.9)
  expect(kept / days).toBeGreaterThan(0.75)
})

test('an everyday town is looked after a little each day, and holds itself; a neglected one more, and not all day', () => {
  const every = lived().map((q) => mean(q.tends))
  log(`everyday: looking after things ${every.map((v) => (v * 100).toFixed(1)).join(' ')} % of the time awake; worst thing at the end ${towns.map((q) => q.worst.at(-1)!.toFixed(2)).join(' ')}`)
  for (const [k, q] of towns.entries()) {
    expect(every[k], `town ${k}`).toBeGreaterThan(0.05)
    expect(every[k], `town ${k}`).toBeLessThan(0.15)
    // (nothing in it goes further down than mild, but for what something happened to that day)
    expect(Math.max(...q.mean), `town ${k}`).toBeLessThan(CARE.mild)
  }
  // what happened to a thing (a pot knocked over, a shutter loose) is put right within three days
  const harms = towns.flatMap((q) => q.harms.filter((h) => h.later.length === 3))
  log(`harms ${harms.length}: left after one day ${mean(harms.map((h) => h.later[0])).toFixed(2)}, after three ${mean(harms.map((h) => h.later[2])).toFixed(2)}`)
  expect(harms.length).toBeGreaterThan(0)
  expect(mean(harms.map((h) => h.later[2]))).toBeLessThan(CARE.mild)
  for (let k = 0; k < Math.min(3, TOWNS); k++) {
    const w0 = towns[k].w
    const w = { ...w0, left: Object.fromEntries(things(w0).map((name) => [name, 0.8])) }
    const q = live(w, 4, false)
    log(`neglected ${k}: ${q.tends.map((v) => (v * 100).toFixed(1)).join(' ')} % (everyday ${(every[k] * 100).toFixed(1)}); mean left ${q.mean.map((v) => v.toFixed(2)).join(' ')}`)
    expect(q.wrong).toEqual([])
    expect(q.tends[0], `town ${k}`).toBeGreaterThan(every[k] * 1.3)
    // (a ceiling: nobody mends all day)
    for (const v of q.tends) expect(v, `town ${k}`).toBeLessThan(0.4)
    // (and it shows: the place is better kept each day)
    expect(q.mean.at(-1)!).toBeLessThan(0.8 - 0.1)
    for (let d = 1; d < q.mean.length; d++) expect(q.mean[d]).toBeLessThan(q.mean[d - 1])
  }
}, 120_000)

test('the place over the last days is told in three or four lines', () => {
  for (const q of lived())
    for (const l of q.weeks) {
      expect(l.length).toBeGreaterThanOrEqual(3)
      expect(l.length).toBeLessThanOrEqual(4)
      for (const text of l) expect(text, text).not.toMatch(/[{}[\]|@#&$<>%]| {2}|undefined/)
    }
  // (seven days of one of them and of the place, as text, for whoever wants to read it: `WEEK=<file>`, `WHO=<id>`)
  if (process.env.WEEK) {
    const [q, who] = [towns[0], process.env.WHO ?? 'knitter']
    const days = [3, 4, 5, 6, 7, 8, 9].map((day) => `יום ${day + 1}${q.given[day] ? ' (ענית למשאלה)' : ''}\n${q.lines[day][who].join('\n')}`)
    writeFileSync(process.env.WEEK, `${days.join('\n\n')}\n\nהמקום, בסוף היום העשירי\n${q.weeks[9].join('\n')}\n`)
  }
})

test('the rows of what happens: each is told for him and for her, and none is named as something one does', () => {
  const taken = new Set([...ALL.offers, ...ALL.scenes].map((q) => q.id))
  for (const e of ALL.events) {
    expect(taken.has(e.id), e.id).toBe(false)
    const words = EVENT_WORDS.get(e.id)!
    const texts = [words.any, ...Object.values(words.by ?? {}), words.others, words.joined, words.given, words.passed, e.asks?.words, e.asks?.thanks, e.told].filter((q): q is string => !!q)
    for (const text of texts) for (const she of [true, false]) expect(said(text, she).replace(/[#$]/g, 'רינה'), text).not.toMatch(/[{}[\]|@&<>%]| {2}/)
    // (a wish asks for a thing or for somebody, never both; and what it is told with when the day is over)
    if (e.asks) expect([!!e.asks.good !== !!e.asks.call, !!words.given, !!words.passed], e.id).toEqual([true, true, true])
    if (e.asks?.call) expect(byId(ALL.lives, e.asks.call), e.id).toBeDefined()
    // (only what can be put right is harmed)
    if (e.harms) expect(e.harms.by).toBeGreaterThan(CARE.mild)
  }
  expect(ALL.events.length).toBeGreaterThanOrEqual(18)
})

/** Three days of one town: its meals and the missed ones, by whom, and what happened on how many days. Lived once. */
type Three = { meals: number; missed: string[]; happened: string[] }
const three = new Map<number, Three>()
function threeDays(k: number): Three {
  const kept = three.get(k)
  if (kept) return kept
  const out: Three = { meals: 0, missed: [], happened: [] }
  const w = town(k, {})
  let s = begin(w)
  for (let day = 0; day < 3; day++) {
    // (each day as it is over, while all of it is still written)
    s = write(w, s, (day + 1) * DAY)
    for (const p of w.people)
      for (const b of byId(w.rows.lives, p.life)!.blocks) {
        if (b.does !== 'food') continue
        out.meals++
        const [from, to] = [day * DAY + (b.from - 0.8) * HOUR, day * DAY + (b.to + 0.8) * HOUR]
        if (s.lists[p.id].some((m) => m.to > from && m.from < to && (byId(w.rows.offers, m.offer ?? '') ?? byId(w.rows.scenes, m.scene ?? ''))?.need === 'food')) continue
        out.missed.push(p.id)
      }
    for (const id of new Set(s.notes.filter((n) => Math.floor(n.t / DAY) === day).map((n) => n.did))) if (byId(ALL.events, id)) out.happened.push(id)
  }
  three.set(k, out)
  return out
}
const THIRTY = Array.from({ length: process.env.WIDE ? 30 : 10 }, (_, k) => k)
// (two towns at a time, each pair with a time of its own; the test after them counts them all)
test.each(THIRTY.filter((k) => k % 2 === 0))('towns %i and the next, three days: no child misses a meal', (k) => {
  for (const n of [k, k + 1]) expect(threeDays(n).missed, `town ${n}`).not.toContain('child')
}, 60_000) // prettier-ignore
test('in all of them hardly a meal is missed, and no one thing happens in more than a fifth of the days', () => {
  const all = THIRTY.map(threeDays)
  const days = all.length * 3
  const [meals, missed] = [all.reduce((a, q) => a + q.meals, 0), all.flatMap((q) => q.missed)]
  const seen: Record<string, number> = {}
  for (const id of all.flatMap((q) => q.happened)) seen[id] = (seen[id] ?? 0) + 1
  const shares = Object.entries(seen).toSorted((a, b) => b[1] - a[1])
  log(`meals missed ${missed.length} of ${meals} ${missed.join()}; events in town days of ${days}: ${shares.map(([id, n]) => `${id} ${((n / days) * 100).toFixed(0)}%`).join(', ')}`)
  expect(missed.length / meals).toBeLessThan(0.03)
  // (of ninety town days; of thirty, chance alone gives more)
  for (const [id, n] of shares) expect(n / days, id).toBeLessThanOrEqual(process.env.WIDE ? 0.22 : 0.3)
  // (and nothing that can happen in May, in a place with these things, never does)
  expect(shares.length).toBeGreaterThanOrEqual(15)
}, 120_000)

test('a town that was left is put right little by little: better every day, and in a week or so nearly all of it', () => {
  const left: number[] = []
  const [fourth, ends]: number[][] = [[], []]
  for (const month of [5, 1]) {
    const means: number[][] = []
    for (let k = 0; k < 5; k++) {
      const base = { ...town(k), month }
      const d = dice(k).of('left')
      const w: World = { ...base, left: Object.fromEntries(things(base).map((name) => [name, d.of(name).in(0.55, 0.9)])) }
      // (what somebody can look after this month, by the offers there are)
      const can = new Set(
        w.sites.flatMap((q) => (w.rows.offers.some((o) => o.care && o.by.includes(q.sort) && (!o.rooms || q.of) && (!o.months || o.months.includes(month))) ? [thingAt(w, q.id)] : [])),
      )
      const kept = things(w).filter((name) => can.has(name))
      const mean = (c: Cares) => kept.reduce((a, name) => a + c[name], 0) / kept.length
      let s = begin(w)
      const days = [mean(caresOf(w, s, 0))]
      const shares: number[] = []
      for (let day = 0; day < 8; day++) {
        s = write(w, s, (day + 1) * DAY)
        days.push(mean(caresOf(w, s, (day + 1) * DAY)))
        shares.push(tending(w, s, day * DAY, (day + 1) * DAY))
        // (better every day, until little is left to do; and never all day at it)
        if (days[day] > 0.25) expect(days[day + 1], `month ${month}, town ${k}, day ${day}`).toBeLessThan(days[day] - 0.01)
        expect(shares[day], `month ${month}, town ${k}, day ${day}`).toBeLessThan(0.4)
      }
      const end = caresOf(w, s, 8 * DAY)
      const high = kept.filter((name) => end[name] > 0.5)
      log(
        `left, month ${month}, town ${k}: ${kept.length} of ${things(w).length} things can be looked after; mean ${days.map((v) => v.toFixed(2)).join(' ')}; share ${shares.map((v) => (v * 100).toFixed(0)).join(' ')} %; above 0.5 at the end: ${
          high
            .map(
              (name) =>
                `${name} ${end[name].toFixed(2)} [${w.sites
                  .filter((q) => thingAt(w, q.id) === name)
                  .map((q) => q.sort)
                  .join()}]`,
            )
            .join(' ') || 'none'
        }`,
      )
      left.push(high.length)
      ends.push(days[8])
      expect(days[1]).toBeLessThan(days[0] - 0.05)
      expect(days[1]).toBeGreaterThan(days[0] - 0.25)
      fourth.push(days[4])
      means.push(days)
    }
  }
  // (one thing that nobody came to is luck, and falls elsewhere with any new row: so the mean of the ten towns is held, and the worst
  //  loosely. Thirty-two such towns with each of two sets of rows: 0.4 and 0.5 things a town, two at the most; neglect 0.16 in the mean, 0.22 at worst)
  const mean = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / l.length
  expect(mean(left), `things still at over a half: ${left.join()}`).toBeLessThanOrEqual(1)
  expect(Math.max(...left)).toBeLessThanOrEqual(3)
  expect(mean(fourth)).toBeLessThan(0.45)
  expect(mean(ends)).toBeLessThan(0.22)
  expect(Math.max(...ends)).toBeLessThan(0.3)
}, 240_000)

test('what one says over an act is said once in a week, and an answer to the player is never stretched', () => {
  let [all, again] = [0, 0]
  for (const q of lived()) {
    // (whoever says it: a line is heard once a week in the whole place)
    const l = Object.values(q.spoke)
      .flat()
      .toSorted((a, b) => a.t - b.t)
    all += l.length
    for (const [k, a] of l.entries()) if (l.slice(0, k).some((b) => b.line === a.line && a.t - b.t < 6 * DAY)) again++
    // (and they do speak: a few lines a day in the place, and everybody now and then)
    expect(l.length).toBeGreaterThan(DAYS * 3)
    for (const p of q.w.people) expect(q.spoke[p.id].length, p.id).toBeGreaterThan(2)
    expect(q.answer).toBeLessThanOrEqual(8 + 1e-6)
    expect(q.answer).toBeGreaterThan(0)
  }
  log(`lines said: ${all} in ${lived().length} towns of ${DAYS} days (${(all / lived().length / DAYS / 5).toFixed(1)} a day each), the same again within six days: ${again}`)
  expect(again).toBe(0)
})
