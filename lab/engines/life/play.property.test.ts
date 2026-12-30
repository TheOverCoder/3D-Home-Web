import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { dice } from '../base/dice'
import { ALL } from './events'
import { PEOPLE } from './lives'
import { arrives, hiddenAt, read } from '../../../src/life/read'
import { DAY, HOUR, byId, type Begin, type Move, type P, type State, type Stir, type StirIn, type World, type Write } from '../../../src/life/rows'
import { changed, faults } from '../../../src/life/rules'
import { DAY_ONE, WISH, WORLD } from './sample'

// The random player of the written days: time goes on by any amount, somebody is stopped, it rains, a box is put down, a
// wish is given, in any order; after each, every rule of a day holds (rules.ts), what was shown is as it was, and nothing
// that was given is changed. `FC_RUNS=1000 npx vitest run life/play.property` plays more, `FC_SEED=7` other games,
// `FC_STEPS=40` longer ones. A failure prints the shortest game that breaks it, and its seed. The test is proved below on
// a writer that only plays the sample's day again and again: it holds while nothing comes that it does not know.

const RUNS = Number(process.env.FC_RUNS) || 24
const SEED = Number(process.env.FC_SEED) || 20261229
const STEPS = Number(process.env.FC_STEPS) || 12
const TIME = 60_000 + RUNS * 4_000 * Math.max(1, STEPS / 12)
/** Written this far ahead of the moment that is shown, as a page does. */
const AHEAD = 90

/** The sample's place with its own few rows, and the same place with all the rows there are and the neighbours who live by them. */
const FEW: World = WORLD
const MANY: World = { ...WORLD, rows: ALL, people: PEOPLE.map((p) => ({ ...p, home: byId(WORLD.people, p.id)!.home })) }
/** One bench for three, as near as a town's, and three spots to stand together: here they are beside one another all day. */
const TIGHT: World = {
  ...MANY,
  pond: null,
  boxes: [...WORLD.boxes.slice(0, 3), { at: [0, 0], half: [1, 0.3], yaw: 0 }],
  sites: [
    ...WORLD.sites.filter((q) => q.sort === 'home' || q.sort === 'road'),
    ...[-0.47, 0, 0.47].map((x, k) => ({ id: `bench:${k}`, sort: 'seat' as const, thing: 'bench', foot: [x, 0.62] as P, yaw: 0, at: [x, 0.1] as P, many: 1, seat: 0.45 })),
    ...[[-2.5, 2], [2.5, 1.5], [0, -2.5]].map(([x, z], k) => ({ id: `square:${'abc'[k]}`, sort: 'square' as const, thing: `square:${'abc'[k]}`, foot: [x, z] as P, yaw: 0, at: [x, z] as P, many: 4 })), // prettier-ignore
  ],
}
type Writer = { begin: Begin; write: Write; stir: StirIn }
/** What a game is made of. A place is drawn over the whole ground (0 to 1 each way), a person by their number. */
type Step =
  | { does: 'on'; secs: number }
  | { does: 'stop'; who: number; secs: number; side: number; /** the next who is on a way, or in a scene, in the middle of it */ when: 'now' | 'walks' | 'scene' }
  | { does: 'rain'; secs: number }
  | { does: 'box'; turn: number; far: number; half: P; yaw: number }
  | { does: 'give'; right: boolean }
const part = fc.integer({ min: 0, max: 100 }).map((k) => k / 100)
const STEP = {
  on: fc.record({ does: fc.constant('on' as const), secs: fc.oneof(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 20, max: 400 })) }),
  stop: fc.record({ does: fc.constant('stop' as const), who: fc.nat(9), secs: fc.integer({ min: 1, max: 8 }), side: part, when: fc.constantFrom('now', 'walks', 'scene') }),
  rain: fc.record({ does: fc.constant('rain' as const), secs: fc.integer({ min: 20, max: 300 }) }),
  box: fc.record({ does: fc.constant('box' as const), turn: part, far: part, half: fc.tuple(part, part).map(([a, b]): P => [0.2 + a * 0.5, 0.2 + b * 0.5]), yaw: part }),
  give: fc.record({ does: fc.constant('give' as const), right: fc.boolean() }),
}
type Does = keyof typeof STEP
const game = (does: readonly Does[]) =>
  fc.array(fc.oneof({ weight: 3, arbitrary: STEP.on as fc.Arbitrary<Step> }, ...does.map((d) => ({ weight: 1, arbitrary: STEP[d] as fc.Arbitrary<Step> }))), { minLength: 1, maxLength: STEPS })

/** What a step is in this place at this moment; none: it cannot be (nobody to be seen, no wish, a box on somebody's door). */
function stirOf(w: World, s: State, t: number, step: Exclude<Step, { does: 'on' }>): Stir | null {
  switch (step.does) {
    case 'stop': {
      // (of those who are seen, and of them those it is meant for)
      const seen = w.people.map((p) => ({ who: p.id, here: read(s.lists[p.id], t) })).filter((q) => !q.here.hidden)
      const meant = seen.filter((q) => (step.when === 'walks' && q.here.walks) || (step.when === 'scene' && q.here.move.scene))
      const from = meant.length ? meant : seen
      if (!from.length) return null
      const { who, here } = from[step.who % from.length]
      return { kind: 'stop', t, who, secs: step.secs, by: [here.x + Math.sin(step.side * 6.3), here.z + Math.cos(step.side * 6.3)] }
    }
    case 'rain':
      return { kind: 'rain', t, to: t + step.secs }
    case 'box': {
      const at: P = [w.mid[0] + Math.sin(step.turn * 6.3) * step.far * w.r, w.mid[1] + Math.cos(step.turn * 6.3) * step.far * w.r]
      // (a thing is put down in the way, not on a mark, before a door or on somebody's feet)
      const most = Math.hypot(...step.half) + 0.5
      const near = [...w.sites.map((q) => q.foot), ...w.people.map((p): P => ((q) => [q.x, q.z])(read(s.lists[p.id], t)))]
      return near.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < most) ? null : { kind: 'block', t, box: { at, half: step.half, yaw: step.yaw * 3 } }
    }
    case 'give':
      return s.wish && s.wish.from <= t ? { kind: 'give', t, who: s.wish.who, good: step.right ? byId(w.rows.events, s.wish.event)!.asks!.good : 'mud' } : null
  }
}
/** The moment a step waits for: somebody in the middle of a way or of a scene, a wish; or now. */
function momentOf(s: State, now: number, step: Step): number {
  if (step.does === 'give') return s.wish ? Math.max(now, s.wish.from) : now
  if (step.does !== 'stop' || step.when === 'now') return now
  const mid = (m: Move) => (step.when === 'walks' ? m.from + (Math.min(arrives(m), m.to) - m.from) * step.side : m.scene && m.since ? m.since + (m.to - m.since) * step.side : -1)
  const next = Object.values(s.lists).flatMap((l) => l.filter((m) => step.when === 'scene' || m.way).map(mid)).filter((t) => t >= now && t < s.until) // prettier-ignore
  return next.length ? Math.min(...next) : now
}
const frozen = <T>(v: T): T => {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) Object.values(Object.freeze(v)).forEach(frozen)
  return v
}
const told = (l: { rule: string; who: string; what: string }[]) => l.map((f) => `${f.rule} ${f.who}: ${f.what}`)
/** Plays one game; what broke, and after which step (nothing: it held). */
export function played(by: Writer, n: number, steps: readonly Step[], at = 0, place = FEW): string[] {
  const w = frozen({ ...place, n })
  const stirs: Stir[] = []
  let now = at * HOUR
  let s = frozen(by.write(w, frozen(by.begin(w)), now + AHEAD))
  const broken = (after: string, was: State | null, t: number) => {
    const text = JSON.stringify(s)
    const l = [...told(faults(w, s, { stirs })), ...(was ? told(changed(was, s, t)) : [])]
    if (JSON.stringify(JSON.parse(text)) !== text) l.push('text: not the same, there and back')
    return l.map((q) => `after ${after} at ${(now / HOUR).toFixed(2)}h: ${q}`)
  }
  const first = broken('the beginning', null, now)
  if (first.length) return first
  for (const step of steps) {
    let was = s
    if (step.does === 'on') now += step.secs
    else {
      // (a wish does not come every day: half a day is waited for one)
      if (step.does === 'give') for (let k = 0; k < 10 && !s.wish; k++) s = by.write(w, s, (now += HOUR) + AHEAD)
      now = momentOf(s, now, step)
      s = was = frozen(by.write(w, s, now + AHEAD))
      const stir = stirOf(w, s, now, step)
      if (!stir) continue
      stirs.push(stir)
      s = frozen(by.stir(w, s, frozen(stir)))
      const bad = broken(JSON.stringify(stir), was, now)
      if (bad.length) return bad
      was = s
    }
    s = frozen(by.write(w, s, now + AHEAD))
    const bad = broken(JSON.stringify(step), was, Math.min(was.until, now + AHEAD))
    if (s.until < now + AHEAD) bad.push(`until ${s.until} only, asked at ${now} for ${AHEAD} more`)
    if (bad.length) return bad
  }
  // (each stop was heeded: two seconds after it they stood, looking at who spoke, unless something else came to them by then)
  for (const [k, q] of stirs.entries()) {
    if (q.kind !== 'stop' || q.secs < 3 || stirs.some((o, i) => i !== k && o.t >= q.t && o.t < q.t + 3)) continue
    const here = read(s.lists[q.who], q.t + 2.5)
    const off = Math.atan2(q.by[0] - here.x, q.by[1] - here.z) - here.yaw
    if (here.walks || Math.cos(off) < 0.8) return [`${q.who}, stopped at ${q.t}, ${here.walks ? 'walks on' : 'looks away'}`]
  }
  return []
}
/** The day taken back and forth: 25 times somebody who is seen is stopped at any moment of it, before the last one or after,
 *  and it is written to its end again. `all`: rain and boxes too, and a stop of one who is not seen, of which nothing comes. */
export function backAndForth(by: Writer, n: number, all: boolean, place = TIGHT): string[] {
  const w = { ...place, n }
  const d = dice(n).of('taps')
  let s = by.write(w, by.begin(w), DAY)
  let stirs: Stir[] = []
  for (let k = 0; k < 25; k++) {
    const t = d.in(6, 22) * HOUR
    const { id } = d.pick(w.people)
    const off = hiddenAt(s.lists[id], t)
    if (off && !all) continue
    let stir: Stir = { kind: 'stop', t, who: id, secs: 7, by: [0, 0] }
    const what = all ? d() : 1
    if (what < 0.2) stir = { kind: 'rain', t, to: t + d.in(20, 200) }
    else if (what < 0.36) {
      const at: P = [d.in(-6, 6), d.in(-6, 6)]
      if (w.sites.every((q) => Math.hypot(q.foot[0] - at[0], q.foot[1] - at[1]) > 1.6)) stir = { kind: 'block', t, box: { at, half: [d.in(0.1, 0.5), d.in(0.1, 0.5)], yaw: d.in(0, 3) } }
    }
    const was = s
    // (what came later than that has not come)
    stirs = stirs.filter((q) => q.t < t)
    s = by.stir(w, { ...s, until: Math.min(s.until, t) }, stir)
    if (stir.kind !== 'stop' || !off) stirs.push(stir)
    while (s.until < DAY) s = by.write(w, s, Math.min(DAY, s.until + 5 * HOUR))
    const bad = [...told(faults(w, s, { stirs })), ...told(changed(was, s, t))]
    if (Object.values(s.lists).some((l) => l.some((m, i) => i && m.from !== l[i - 1].to))) bad.push('a hole')
    if (bad.length) return [`world ${n}, the ${k + 1}th, at ${(t / HOUR).toFixed(3)}h, ${JSON.stringify(stir)}`, ...bad]
  }
  return []
}
const holds = (by: Writer, does: readonly Does[], runs: number, places = [FEW, MANY]) =>
  fc.assert(
    fc.property(fc.nat(9999), fc.integer({ min: 4, max: 20 }), game(does), (n, at, steps) => {
      expect(played(by, n, steps, at, places[n % places.length])).toEqual([])
    }),
    // (making a failing game shorter ends in time too: it may be a little longer than it has to be)
    { numRuns: runs, seed: SEED, interruptAfterTimeLimit: 30_000 + runs * 1_000 },
  )

// ── the test, tried on a writer that knows one day ──

/** The sample's day over and over, with the baker's wish in the afternoon. It knows a stop of one who stands at something
 *  by themselves, and a gift; to the rest it is blind. */
const REPLAY: Writer = {
  begin: () => ({ until: 0, lists: Object.fromEntries(WORLD.people.map((p) => [p.id, []])), notes: [], wish: null, minds: { days: 0 } }),
  write: (_, s, until) => {
    let { days } = s.minds as { days: number }
    const lists: Record<string, Move[]> = Object.fromEntries(Object.entries(s.lists).map(([k, l]) => [k, [...l]]))
    const from = days
    for (; days * DAY < until; days++) {
      const by = days * DAY
      for (const [who, l] of Object.entries(DAY_ONE.lists)) lists[who].push(...l.map((m) => ({ ...m, from: m.from + by, to: m.to + by, ...(m.since === undefined ? {} : { since: m.since + by }) })))
    }
    return { ...s, until: Math.max(s.until, until), lists, minds: { days }, wish: days > from ? { event: WISH.event, who: WISH.who, from: from * DAY + WISH.at } : s.wish }
  },
  stir: (w, s, q) => {
    if (q.kind === 'give') return byId(w.rows.events, s.wish?.event)?.asks?.good === q.good ? { ...s, wish: null } : s
    if (q.kind !== 'stop') return s
    const l = s.lists[q.who]
    const { k, x, z, walks } = read(l, q.t)
    const m = l[k]
    if (walks || m.scene || m.to < q.t + q.secs + 1) return s
    const { offer: _o, site: _s, seat: _e, way: _w, walk: _p, ...bare } = m
    const stop: Move = { ...bare, from: q.t, to: q.t + q.secs, at: [x, z], yaw: Math.atan2(q.by[0] - x, q.by[1] - z), act: 'talk', sign: { picture: 'talk' }, why: '{מדבר|מדברת} איתך' }
    return { ...s, lists: { ...s.lists, [q.who]: [...l.slice(0, k), { ...m, to: q.t }, stop, { ...bare, offer: m.offer, site: m.site, seat: m.seat, from: stop.to }, ...l.slice(k + 1)] } }
  },
}
const shortest = (by: Writer, does: readonly Does[], shrinks = true) => {
  const out = fc.check(
    fc.property(game(does), (steps) => !played(by, 1, steps, 7).length),
    { numRuns: 60, seed: SEED, endOnFailure: !shrinks },
  )
  return out.counterexample?.[0].map((q) => q.does)
}
describe('the random player finds what a writer does wrong (tried on one that only repeats a day)', () => {
  it('holds while nothing comes that it does not know', () => holds(REPLAY, ['give'], 15, [FEW]), TIME)
  it('one that writes the past anew, forgets a moment, or changes what it is given', () => {
    expect(
      played({ ...REPLAY, write: (w, s, until) => ((q) => ({ ...q, lists: { ...q.lists, baker: q.lists.baker.map((m) => ({ ...m, yaw: m.yaw + until / 1e4 })) } }))(REPLAY.write(w, s, until)) }, 1, [
        { does: 'on', secs: 400 },
      ])[0],
    ).toContain('past')
    expect(played({ ...REPLAY, write: (w, s) => REPLAY.write(w, s, 1) }, 1, [{ does: 'on', secs: 1400 }]).join()).toContain('until')
    expect(() => played({ ...REPLAY, stir: (_, s) => Object.assign(s, { wish: null }) }, 1, [{ does: 'rain', secs: 20 }])).toThrow()
  })
  it('one that is blind to the rain, to a box, or to who speaks: found, and in few steps', () => {
    expect(shortest(REPLAY, ['rain'])).toContain('rain')
    expect(shortest(REPLAY, ['rain'])!.length).toBeLessThanOrEqual(4)
    // (a box has five numbers to make smaller: ten seconds of it)
    expect(shortest(REPLAY, ['box'], false)).toContain('box')
    expect(shortest({ ...REPLAY, stir: (_, s) => s }, ['stop'])).toContain('stop')
  })
})

// ── the writer itself, when it is there ──

const [there] = Object.values(import.meta.glob<Writer>('../../../src/life/write.ts'))
describe.skipIf(!there)('the writer (fast-check)', () => {
  it('any day that nobody disturbs', async () => holds(await there(), [], Math.ceil(RUNS / 3)), TIME)
  it('whatever comes, in any order: every rule holds after each, and what was shown stays', async () => holds(await there(), ['stop', 'rain', 'box', 'give'], RUNS), TIME)
  it(
    'the day taken back and forth, 25 times: nobody through another, nobody left in a scene alone',
    async () => {
      const by = await there()
      // (these worlds broke once: two who set off from one bench together; one left waiting for a scene; a cut that was taken back)
      for (const n of [6, 14, 74, 159]) expect(backAndForth(by, n, false)).toEqual([])
      fc.assert(
        fc.property(fc.nat(9999), fc.boolean(), (n, all) => {
          expect(backAndForth(by, n, all)).toEqual([])
        }),
        { numRuns: Math.ceil(RUNS / 3), seed: SEED, endOnFailure: true },
      )
    },
    TIME,
  )
  it(
    'one call or many: the same day',
    async () => {
      const by = await there()
      fc.assert(
        fc.property(fc.nat(9999), fc.array(fc.integer({ min: 1, max: 500 }), { minLength: 1, maxLength: 8 }), (n, parts) => {
          const w = { ...WORLD, n }
          const all = parts.reduce((a, b) => a + b, 0)
          let [t, s] = [0, by.begin(w)]
          for (const q of parts) s = by.write(w, s, (t += q))
          const once = by.write(w, by.begin(w), all)
          // (a call may write further than it is asked: the same as far as both go)
          for (const { id } of w.people) expect(s.lists[id].filter((m) => m.to <= all)).toEqual(once.lists[id].filter((m) => m.to <= all))
        }),
        { numRuns: Math.ceil(RUNS / 4), seed: SEED },
      )
    },
    TIME,
  )
})
