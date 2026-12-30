import { appendFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import place from '../place/engine'
import { DAY, HOUR, type P, type State, type World } from '../../../src/life/rows'
import { BROKEN, DAY_ONE, STOPPED, WORLD } from './sample'
import { AT_ONCE, again, judged, live, seen, toldWrong, townOf, type Calls, type Lived, type Seen, type Thrown } from './people.hunt'

// The hunter, on the people's line: towns out of many numbers, two weeks in each, with whatever comes from outside thrown at
// them in any order, judged by the plan's rules (update-v1/WORLD-PLAN.md 4, 5, 7, 8) with a judge of its own (people.hunt.ts)
// beside rules.ts. In a push a few towns; `HUNT=500` as many as asked (at night), `HUNT_FROM=1000` from another number on,
// `HUNT_SEED=7` other throws, `HUNT_DAYS=14`. Every failure prints the one command that shows it again (`HUNT_AGAIN=…`).
// `HUNT_LOG=<file>` keeps what was measured.

const HUNT = Number(process.env.HUNT) || 0
const WORLDS = HUNT || 3
const FROM = Number(process.env.HUNT_FROM) || 1
const SEED = Number(process.env.HUNT_SEED) || 20261230
const DAYS = Number(process.env.HUNT_DAYS) || 14
const TIME = 120_000 + WORLDS * 60_000
const log = (text: string) => {
  if (process.env.HUNT_LOG) appendFileSync(process.env.HUNT_LOG, `${text}\n`)
  else if (HUNT) console.log(text)
}

const part = fc.integer({ min: 0, max: 1000 }).map((k) => k / 1000)
const THROWN: fc.Arbitrary<Thrown> = fc.oneof(
  { weight: 4, arbitrary: fc.record({ at: part, does: fc.constant('stop' as const), who: fc.nat(9), secs: fc.oneof(fc.integer({ min: 1, max: 8 }), fc.constantFrom(0, 0.2, 30)), side: part }) },
  { weight: 2, arbitrary: fc.record({ at: part, does: fc.constant('rain' as const), secs: fc.oneof(fc.integer({ min: 5, max: 300 }), fc.integer({ min: 300, max: 2400 })) }) },
  { weight: 2, arbitrary: fc.record({ at: part, does: fc.constant('box' as const), turn: part, far: part, half: fc.tuple(part, part).map(([a, b]): P => [0.2 + a * 0.6, 0.2 + b * 0.6]), yaw: part }) },
  { weight: 2, arbitrary: fc.record({ at: part, does: fc.constant('give' as const), right: fc.boolean() }) },
  { weight: 1, arbitrary: fc.record({ at: part, does: fc.constant('text' as const) }) },
  { weight: 1, arbitrary: fc.record({ at: part, does: fc.constant('back' as const), secs: fc.oneof(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 60, max: 1500 })) }) },
)
const CALLS: fc.Arbitrary<Calls> = fc.record({ piece: fc.constantFrom(0, 0, 7, 90, 900, 2000), ahead: fc.constantFrom(0, 0, 3, 90, 900), text: fc.boolean() })
/** How its things are kept when the days begin, of any kind: none, all alike, each its own, and names that are nothing's. */
const LEFT = fc.oneof(fc.constant(null), fc.constantFrom(0, 1, 0.5), fc.nat(9999))
const leftOf = (w: World, kind: number | null): World['left'] => {
  if (kind === null) return undefined
  const things = [...new Set(w.sites.map((s) => s.thing))]
  if (kind <= 1) return Object.fromEntries(things.map((t) => [t, kind]))
  return Object.fromEntries([...things.filter((_, k) => (kind >> (k % 12)) & 1).map((t, k): [string, number] => [t, ((kind * (k + 3)) % 11) / 10]), ['a thing that is not there', 1]])
}
const MONTH = fc.option(fc.integer({ min: 1, max: 12 }), { nil: undefined })

/** What was found, told to whoever owns it, and is not mended yet: counted and printed, so that the hunt goes on past it. A line
 *  leaves this list when its fault is mended (the test below fails when a line no longer finds anything in a night's hunt). */
const KNOWN: readonly { what: RegExp; whose: string; found: string }[] = []
/** Where they live: a town most times, and any other place that has room for them. */
const STYLE = fc.oneof({ weight: 2, arbitrary: fc.constant('town') }, { weight: 1, arbitrary: fc.constantFrom(...place.styles.map((q) => q.id).filter((q) => q !== 'inside')) })
/** Who lives there: the five neighbours (0), or so many random people with ages and likes. */
const FOLK = fc.oneof(fc.constant(0), fc.integer({ min: 2, max: 8 }))
const known = new Map<string, number>()
const fresh = (bad: readonly string[]) =>
  bad.filter((b) => {
    const k = KNOWN.find((q) => q.what.test(b))
    if (k) known.set(k.found, (known.get(k.found) ?? 0) + 1)
    return !k
  })

/** `left`: which kind of keeping (LEFT), not the list itself, so that a game is short to write down. */
type Game = {
  n: number
  days: number
  thrown: readonly Thrown[]
  how: Calls
  left?: number | null
  month?: number
  style?: string
  /** so many random people, with likes of their own; none: the five neighbours */ many?: number
  /** its homes have rooms, one of them perhaps a bar or a party's */ rooms?: boolean
}
/** One town lived and judged: what is wrong (nothing: it held), and when the first of it was. */
function hunted(g: Game): { bad: string[]; v: Lived | null; why?: string; first: number } {
  const town = townOf(g.n, g.style, g.many, g.rooms)
  if (typeof town === 'string') return { bad: [], v: null, why: town, first: 0 }
  const left = leftOf(town, g.left ?? null)
  const w: World = { ...town, ...(left ? { left } : {}), ...(g.month ? { month: g.month } : {}) }
  const v = live(w, g.days, g.thrown, g.how)
  const found = [...judged(v), ...toldWrong(v, g.days)]
  const bad = fresh([...v.wrong, ...found.map((f) => `${f.rule} ${f.who}: ${f.what}`), ...v.ruled.map((q) => `rules.ts: ${q}`)])
  return { bad, v, first: v.wrong.length || !found.length ? g.days * DAY : Math.min(...found.map((f) => f.t)) }
}
/** The same fault with the least that shows it: the days cut after it, whatever came that it does not need taken away, called
 *  the plain way. A number of a town does not shorten; what is thrown at it does. */
function least(g: Game, kind: (bad: string[]) => string = (bad) => bad[0].split(':')[0]): Game {
  const first = hunted(g)
  const what = kind(first.bad)
  const fails = (q: Game) => {
    const got = hunted(q)
    return got.bad.some((b) => b.startsWith(what))
  }
  // (the days after it are not needed; what was thrown keeps its moment)
  const days = Math.min(g.days, Math.floor(first.first / DAY) + 2)
  let best: Game = { ...g, days, thrown: g.thrown.filter((q) => q.at * g.days < days).map((q) => ({ ...q, at: (q.at * g.days) / days })) }
  if (!fails(best)) return g
  for (let k = best.thrown.length - 1; k >= 0 && best.thrown.length; k--) {
    const fewer = { ...best, thrown: best.thrown.toSpliced(k, 1) }
    if (fails(fewer)) best = fewer
  }
  for (const plain of [{ how: AT_ONCE }, { left: null }, { month: undefined }] as Partial<Game>[]) if (fails({ ...best, ...plain })) best = { ...best, ...plain }
  return best
}
/** What a failing game says: the command that shows the least of it again, and what is wrong there. */
function report(g: Game): string[] {
  const got = hunted(g)
  if (!got.bad.length) return []
  const small = least(g)
  const bad = hunted(small).bad
  return [
    again(small.n, small.days, small.thrown, small.how, { left: small.left, month: small.month, many: small.many, rooms: small.rooms }, small.style),
    ...bad.slice(0, 12),
    ...(bad.length > 12 ? [`and ${bad.length - 12} more`] : []),
  ]
}

// ── the judge is not blind: tried on the sample's days, the whole one and the broken ones ──

const lived = (s: State, w = WORLD): Lived => ({
  w,
  lists: s.lists as Lived['lists'],
  notes: [...s.notes],
  stirs: [],
  wishes: [],
  gave: [],
  cares: [],
  wrong: [],
  ruled: [],
  skipped: 0,
  until: s.until,
})
describe("the hunter's own judge", () => {
  it('finds nothing in the sample day, nor in the one the player cut', () => {
    // (the sample's knitter has no meal written: it is a sample of moves, not of a whole day)
    const but = (v: Lived) => judged(v).filter((f) => f.rule !== 'hungry')
    expect(but(lived(DAY_ONE))).toEqual([])
    const stop = { kind: 'stop' as const, t: STOPPED.at, who: 'beekeeper', secs: STOPPED.secs, by: STOPPED.by }
    expect(but({ ...lived(STOPPED.state), stirs: [stop] })).toEqual([])
  })
  it('finds each broken day, whose it is', () => {
    const rule = { hole: ['hole', 'jump'], wall: ['box'], through: ['through'], taken: ['two', 'through', 'where'], alone: ['scene'] }
    for (const b of BROKEN) {
      const got = judged(lived(b.state))
      expect(
        got.some((f) => rule[b.fault].includes(f.rule) && f.who === b.who),
        `${b.fault} of ${b.who}: ${JSON.stringify(got.slice(0, 3))}`,
      ).toBe(true)
    }
  })
  it("finds a child at a grown one's thing, hands that hold what was not taken, a sleepless night and a day without a meal", () => {
    const change = (who: string, f: (l: State['lists'][string]) => State['lists'][string]): State => ({ ...DAY_ONE, lists: { ...DAY_ONE.lists, [who]: f(DAY_ONE.lists[who]) } })
    const grown = WORLD.rows.offers.find((o) => o.who === 'grown') ?? { ...WORLD.rows.offers[0], id: 'grown-only', who: 'grown' as const }
    const w = {
      ...WORLD,
      rows: {
        ...WORLD.rows,
        offers: [...WORLD.rows.offers.filter((o) => o.id !== grown.id), grown, { ...WORLD.rows.offers.find((o) => !o.takes && o.by.some((s) => s !== 'home'))!, id: 'needs-a-sack', takes: 'sack' }],
      },
    }
    const k = DAY_ONE.lists.child.findIndex((m) => m.offer && !m.hides)
    expect(
      judged(
        lived(
          change('child', (l) => l.map((m, i) => (i === k ? { ...m, offer: grown.id, act: grown.act } : m))),
          w,
        ),
      ).map((f) => f.rule),
    ).toContain('child')
    const b = DAY_ONE.lists.baker.findIndex((m) => m.offer && !m.hides)
    const sack = w.rows.offers.at(-1)!
    expect(
      judged(
        lived(
          change('baker', (l) => l.map((m, i) => (i === b ? { ...m, offer: sack.id, act: sack.act } : m))),
          w,
        ),
      ).map((f) => f.rule),
    ).toContain('hand')
    const two: State = {
      ...DAY_ONE,
      until: 2 * DAY,
      lists: Object.fromEntries(
        Object.entries(DAY_ONE.lists).map(([who, l]) => [who, [...l, ...l.map((m) => ({ ...m, from: m.from + DAY, to: m.to + DAY, ...(m.since === undefined ? {} : { since: m.since + DAY }) }))]]),
      ),
    }
    expect(judged(lived(two)).filter((f) => f.rule === 'awake' || (f.rule === 'hungry' && f.who !== 'knitter'))).toEqual([])
    const night = (who: string) => change(who, (l) => l).lists[who].map((m) => (m.offer === 'sleep' ? { ...m, offer: 'eat' } : m))
    expect(
      judged(
        lived({
          ...two,
          lists: { ...two.lists, teacher: [...night('teacher'), ...two.lists.teacher.slice(DAY_ONE.lists.teacher.length).map((m) => (m.offer === 'sleep' ? { ...m, offer: 'eat' } : m))] },
        }),
      ).map((f) => f.rule),
    ).toContain('awake')
    const fed = (m: State['lists'][string][number]) =>
      WORLD.rows.offers.find((o) => o.id === m.offer)?.need === 'food' || WORLD.rows.scenes.find((o) => o.id === m.scene)?.need === 'food' ? { ...m, offer: 'sleep', scene: undefined } : m
    expect(judged(lived(change('teacher', (l) => l.map(fed)))).some((f) => f.rule === 'hungry' && f.who === 'teacher')).toBe(true)
  })
})

// ── the hunt ──

const measured: { n: number; s: Seen }[] = []
const kept: { n: number; left: number; cares: Lived['cares'] }[] = []
/** What was seen in the towns nobody disturbed, the worst first; and the gates of the plan's section 7, as they stand after the
 *  first night (they only get stricter). */
function variety(more: readonly number[]) {
  if (!measured.length) return
  const who = Object.keys(measured[0].s.acts)
  const flat = <T>(f: (s: Seen, n: number) => T[]) => measured.flatMap((m) => f(m.s, m.n))
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1)
  const days = flat((s, n) => who.flatMap((id) => s.acts[id].map((acts, d) => ({ n, id, d, acts, ...s.most[id][d] }))))
  const few = days.toSorted((a, b) => a.acts - b.acts)
  const one = days.toSorted((a, b) => b.share - a.share)
  log(`── what is seen, ${measured.length} towns of ${DAYS} days (${days.length} days of a person) ──`)
  log(
    `different things a day: mean ${mean(days.map((q) => q.acts)).toFixed(1)}, least ${few[0].acts} (town ${few[0].n}, ${few[0].id}, day ${few[0].d}); under 8: ${days.filter((q) => q.acts < 8).length} days (${((days.filter((q) => q.acts < 8).length / days.length) * 100).toFixed(1)}%), by person: ${who.map((id) => `${id} ${days.filter((q) => q.id === id && q.acts < 8).length}`).join(', ')}`,
  )
  log(
    `most of a day at one thing (outside meals and sleep): worst ${(one[0].share * 100).toFixed(0)}% at ${one[0].act} (town ${one[0].n}, ${one[0].id}, day ${one[0].d}); over 60%: ${days.filter((q) => q.share > 0.6).length} days`,
  )
  const out = Array.from({ length: 24 }, (_, h) => mean(measured.map((m) => m.s.out[h])))
  log(`out by the hour: ${out.map((v, h) => `${h}:${v.toFixed(1)}`).join(' ')}`)
  log(
    `the square is empty (under half a person) at: ${out.flatMap((v, h) => (v < 0.5 ? [h] : [])).join(', ') || 'never'}; between 7 and 21 nobody is seen for ${mean(measured.map((m) => m.s.empty)).toFixed(0)} s a day (worst town ${Math.max(...measured.map((m) => m.s.empty)).toFixed(0)} s of 700)`,
  )
  const quiet = measured.toSorted((a, b) => b.s.quiet.secs - a.s.quiet.secs)[0]
  const dull = measured.toSorted((a, b) => b.s.dull.secs - a.s.dull.secs)[0]
  log(
    `longest with nothing begun (7 to 21): ${quiet.s.quiet.secs.toFixed(0)} s (town ${quiet.n}, day ${Math.floor(quiet.s.quiet.t / DAY)}, ${((quiet.s.quiet.t % DAY) / HOUR).toFixed(1)}h), mean ${mean(measured.map((m) => m.s.quiet.secs)).toFixed(0)}; with nothing new that day: ${dull.s.dull.secs.toFixed(0)} s (town ${dull.n}, ${((dull.s.dull.t % DAY) / HOUR).toFixed(1)}h), mean ${mean(measured.map((m) => m.s.dull.secs)).toFixed(0)}`,
  )
  const meals = [0, 1, 2, 3].map((k) => measured.reduce((n, m) => n + m.s.meals[k], 0))
  log(`meals a day: none ${meals[0]} days, one ${meals[1]}, two ${meals[2]}, three and more ${meals[3]}`)
  log(`scenes a day: mean ${mean(measured.map((m) => m.s.scenes)).toFixed(1)}, least ${Math.min(...measured.map((m) => m.s.scenes)).toFixed(1)}`)
  const twice = new Map<string, { times: number; gap: number; towns: number }>()
  for (const m of measured)
    for (const q of m.s.twice)
      twice.set(q.line, { times: (twice.get(q.line)?.times ?? 0) + q.times, gap: Math.min(twice.get(q.line)?.gap ?? Infinity, q.gap), towns: (twice.get(q.line)?.towns ?? 0) + 1 })
  const lines = mean(measured.map((m) => m.s.lines))
  log(
    `lines said: ${lines.toFixed(0)} a town; said again within seven days: ${twice.size} different lines, ${mean(measured.map((m) => m.s.twice.reduce((n, q) => n + q.times, 0))).toFixed(0)} sayings a town; worst: ${[
      ...twice,
    ]
      .toSorted((a, b) => b[1].times - a[1].times)
      .slice(0, 4)
      .map(([l, q]) => `"${l}" ×${(q.times / q.towns).toFixed(0)} a town, ${(q.gap * 24).toFixed(1)} farm hours apart at least`)
      .join(' | ')}`,
  )
  const pairs = new Map<string, number>()
  for (const m of measured) if (m.s.alike) pairs.set(`${m.s.alike.a} and ${m.s.alike.b}`, (pairs.get(`${m.s.alike.a} and ${m.s.alike.b}`) ?? 0) + 1)
  log(
    `a day taken for another's by what they were seen at: ${(mean(measured.map((m) => m.s.mistaken)) * 100).toFixed(1)}% (worst town ${(Math.max(...measured.map((m) => m.s.mistaken)) * 100).toFixed(0)}%); without what only one life does: ${(mean(measured.map((m) => m.s.mistakenFree)) * 100).toFixed(1)}% (worst ${(Math.max(...measured.map((m) => m.s.mistakenFree)) * 100).toFixed(0)}%); most alike: ${
      [...pairs]
        .toSorted((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, n]) => `${k} (${n} towns)`)
        .join(', ') || 'none'
    }`,
  )
  const unseen = new Map<string, number>()
  for (const m of measured) for (const q of m.s.unseen) unseen.set(q, (unseen.get(q) ?? 0) + 1)
  log(
    `traits whose own thing was never seen in ${DAYS} days: ${
      [...unseen]
        .toSorted((a, b) => b[1] - a[1])
        .map(([k, n]) => `${k} in ${n} towns`)
        .join(', ') || 'none'
    }`,
  )
  // (how things are kept: a town that begins looked after stays mild, one that begins wholly left is taken in hand)
  const mid = (c: Lived['cares'][number] | undefined) => (c ? mean(Object.values(c.of)) : NaN)
  const top = (c: Lived['cares'][number] | undefined) => (c ? Math.max(...Object.values(c.of)) : NaN)
  for (const left of [0, 1]) {
    const l = kept.filter((q) => q.left === left && q.cares.length)
    if (l.length)
      log(
        `towns that begin ${left ? 'wholly left' : 'looked after'} (${l.length}): neglect after a day ${mean(l.map((q) => mid(q.cares[0]))).toFixed(2)}, after seven ${mean(l.map((q) => mid(q.cares[6]))).toFixed(2)}, at the end ${mean(l.map((q) => mid(q.cares.at(-1)))).toFixed(2)}; the worst thing at the end ${Math.max(...l.map((q) => top(q.cares.at(-1)))).toFixed(2)}`,
      )
  }
  // (two days by one in the same order of things)
  const same = flat((s) => who.flatMap((id) => s.order[id].map((q) => q.join())).filter((q, k, l) => q && l.indexOf(q) !== k))
  log(`days that are another day's order of things again: ${same.length}`)
  // ── the gates: where the first nights stood, with a little room; they only get stricter ──
  expect(days.filter((q) => q.acts < 8).length / days.length, 'days of under eight different things').toBeLessThanOrEqual(0.02)
  expect(one[0].share, `most of a day at one thing: ${one[0].act}, town ${one[0].n}, ${one[0].id}`).toBeLessThanOrEqual(0.6)
  expect(Math.max(...measured.map((m) => m.s.empty)), 'seconds of a day, 7 to 21, with nobody to see').toBeLessThanOrEqual(60)
  expect(quiet.s.quiet.secs, `nothing begun by day, town ${quiet.n}`).toBeLessThanOrEqual(120)
  expect(meals[0], 'days of a person with no meal').toBe(0)
  // (a town's own share lies 5% round the mean, so of three towns it is luck: a push writes up to twelve for it. Over forty towns, with
  //  four sets of rows: 12.4 to 13.7% in the mean, 27% at worst, and 11.2 to 14.5% of any twelve in a row. It was held to 15% of three)
  const taken = [...measured.map((m) => m.s.mistaken), ...more]
  // (of fewer days a person has shown less of themselves: then it is only logged)
  if (DAYS >= 14) expect(mean(taken), `days taken for another's: ${taken.map((k) => k.toFixed(2)).join()}`).toBeLessThanOrEqual(0.17)
  if (DAYS >= 14) expect(Math.max(...taken), "days taken for another's, the worst town").toBeLessThanOrEqual(0.35)
  expect(same.length, "days that repeat another day's order").toBe(0)
  return { days, out, twice, lines }
}
describe(`towns of ${WORLDS} numbers, ${DAYS} days each`, () => {
  it(
    'again: the one game of HUNT_AGAIN',
    () => {
      if (!process.env.HUNT_AGAIN) return
      const g = JSON.parse(process.env.HUNT_AGAIN) as Game
      const got = hunted(g)
      expect(got.why, 'no town of this number').toBeUndefined()
      // (HUNT_LEAST=1: made as small as it goes first)
      expect(process.env.HUNT_LEAST ? report(g) : got.bad).toEqual([])
    },
    TIME,
  )

  it(
    'nobody disturbs them: every basic thing holds, and what is seen is measured',
    () => {
      let none = 0
      for (let n = FROM; n < FROM + WORLDS; n++) {
        // (every second town begins wholly left: what its people do about it is measured)
        const got = hunted({ n, days: DAYS, thrown: [], how: AT_ONCE, left: n % 2 })
        if (!got.v) {
          none++
          log(`town ${n}: nobody can live there: ${got.why}`)
          continue
        }
        if (got.bad.length) expect(report({ n, days: DAYS, thrown: [], how: AT_ONCE, left: n % 2 }), `town ${n}`).toEqual([])
        measured.push({ n, s: seen(got.v, DAYS) })
        kept.push({ n, left: n % 2, cares: got.v.cares })
      }
      expect(none, 'towns nobody can live in').toBeLessThanOrEqual(Math.ceil(WORLDS / 4))
      const more: number[] = []
      for (let n = FROM + WORLDS; n < FROM + 12; n++) {
        const w = townOf(n)
        if (typeof w === 'string') continue
        more.push(seen(live({ ...w, left: leftOf(w, n % 2) }, DAYS, [], AT_ONCE, false), DAYS).mistaken)
      }
      variety(more)
    },
    TIME * 2,
  )

  it(
    'whatever comes, in any order, called in any way: it holds, and what was shown stays',
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: FROM, max: FROM + Math.max(WORLDS * 4, 40) }),
          fc.array(THROWN, { minLength: 1, maxLength: 24 }),
          CALLS,
          LEFT,
          MONTH,
          STYLE,
          FOLK,
          fc.boolean(),
          (n, thrown, how, left, month, style, many, rooms) => {
            const town = townOf(n, style, many, rooms)
            fc.pre(typeof town !== 'string')
            expect(report({ n, days: DAYS, thrown, how, left, month, style, many, rooms })).toEqual([])
          },
        ),
        // (what is thrown is made less by `least`, a few days at a time: fast-check would live fourteen days for every try)
        { numRuns: WORLDS, seed: SEED, endOnFailure: true },
      )
    },
    TIME * 2,
  )

  it(
    'one call or many, through text or not, written far ahead or not: the same days',
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: FROM, max: FROM + 400 }),
          CALLS,
          fc.array(
            THROWN.filter((q) => q.does !== 'back'),
            { maxLength: 6 },
          ),
          (n, how, thrown) => {
            const town = townOf(n)
            fc.pre(typeof town !== 'string')
            const days = 2
            const a = live(town as World, days, thrown, AT_ONCE, false)
            const b = live(town as World, days, thrown, how, false, a.stirs)
            const cmd = again(n, days, thrown, how)
            for (const p of (town as World).people) {
              const k = a.lists[p.id].findIndex((m, i) => JSON.stringify(m) !== JSON.stringify(b.lists[p.id][i]) && m.to <= days * DAY)
              expect(
                k < 0 ? '' : `${p.id}, move ${k} at ${(a.lists[p.id][k].from / HOUR).toFixed(2)}h: ${JSON.stringify(a.lists[p.id][k])} at once, ${JSON.stringify(b.lists[p.id][k])} in pieces`,
                cmd,
              ).toBe('')
            }
          },
        ),
        { numRuns: Math.max(2, Math.ceil(WORLDS / 2)), seed: SEED },
      )
    },
    TIME,
  )
})
