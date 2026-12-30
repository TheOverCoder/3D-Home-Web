import { appendFileSync } from 'node:fs'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { dice } from '../base/dice'
import { settled, surprise } from '../base/engine'
import { fitted } from '../base/joins'
import { STEPS, type Left, type State, type Step } from '../base/keep'
import { after } from '../base/restore'
import type { Values } from '../base/rows'
import { thingTris, type Thing } from '../base/thing'
import { anyMix, wrong } from '../base/trial'
import { SPARE, wear } from '../base/wear'
import place, { MOST, type Place } from './engine'
import { keepNow, NEW, type Kept } from './keep'
import { MOST_GROWN } from './neglect'
import { PINS } from './pins.hunt'
import { drawnPrint, PINNED, pinOf, thingPrint } from './prints.hunt'
import { anyLeft, countOf, drawnOf, enginesOfThings, faces, kindsOf, moreLeft, notNumbers, same, spanY, trisOf, unsound, watch } from './things.hunt'
import { MEANS } from './wealth'

// The hunter, on the things' line: every kind of every engine and whole places, at any years, with any of it left undone, put
// right in any order, one thing at a time, judged by the plan's rules (update-v1/WORLD-PLAN.md, section 9): the way back is
// exact, the same number is the same thing, more neglect is never less of it, nothing in the air, no number that is none,
// the budget, memory let go, and an old number is the old place. It takes what is added later by itself: every engine with
// things, every row, every step (STEPS), every means (MEANS). In a push one of each kind and a few places; `HUNT=20` as many
// of each as asked, `HUNT_FROM=100` from another number on, `HUNT_SEED=7` other throws. Every failure names the engine, the
// kind and the number that make it again; a place's failure prints its `HUNT_PLACE=…` command.

const HUNT = Number(process.env.HUNT) || 0
const FROM = Number(process.env.HUNT_FROM) || 1
const SEED = Number(process.env.HUNT_SEED) || 20261230
const TIME = 120_000 + HUNT * 120_000
const log = (text: string) => {
  if (process.env.HUNT_LOG) appendFileSync(process.env.HUNT_LOG, `${text}\n`)
  else if (HUNT) console.log(text)
}
const steps = (left: number): Record<Step, number> => Object.fromEntries(STEPS.map((s) => [s, left])) as Record<Step, number>

// ── one thing at a time ──

/** A patch of land is hundreds of plants and a room dozens of things: they are tried as places are, below (`HUNT_HEAVY=1`: here too, minutes each). */
const HEAVY = new Set(['land', 'room'])
const ENGINES = enginesOfThings().filter((e) => !HEAVY.has(e.id) || !!process.env.HUNT_HEAVY)

/** All that is wrong with one thing as it ages and is put right. `deep`: every stage is tried for loose pieces too (slow). */
function tried(name: string, made: Thing, seed: number, deep: boolean): string[] {
  const out: string[] = []
  const no = (what: string) => void out.push(`${name} (seed ${seed}): ${what}`)
  const d = dice(seed).of('hunt')
  const print = thingPrint(made)
  // ── its fittings ──
  const t = fitted(made, seed)
  if (thingPrint(made) !== print) no('fitted changed what it was given')
  if (!same(fitted(made, seed), t)) no('fitted twice is not the same')
  if (fitted(t, seed) !== t) no('fitted again is not itself')
  for (const [k, p] of Object.entries(made.parts)) if (!t.parts[k] || t.parts[k].shape.count < p.shape.count) no(`fitted lost part ${k}`)
  for (const q of notNumbers(t)) no(`fitted: ${q} is no number`)
  const start = thingTris(t)
  const base = deep ? wrong(name, made, 1e9) : []
  if (deep) for (const x of wrong(name, t, 1e9).slice(base.length)) no(`fitted: ${x}`)
  // ── 0 and 0 is the thing itself ──
  if (wear(t, 0, 0, seed) !== t || wear(t, 0, steps(0), seed) !== t || wear(t, 0, {}, seed) !== t) no('at no years and nothing left it is not itself')
  const whole = thingPrint(t)
  // ── any years, anything left ──
  const years = d.yes(0.3) ? d.pick([0, 1]) : Math.round(d() * 100) / 100
  const left = anyLeft(d)
  const w = wear(t, years, left, seed)
  const how = `years ${years}, left ${JSON.stringify(left)}`
  if (thingPrint(t) !== whole) no(`${how}: what was given is changed`)
  if (!same(wear(t, years, left, seed), w)) no(`${how}: not the same twice`)
  for (const q of notNumbers(w)) no(`${how}: ${q} is no number`)
  if (thingTris(w) > start + SPARE) no(`${how}: ${thingTris(w)} triangles, and it was made with ${start}`)
  if (w !== t && w.wear && w.wear.years !== years) no(`${how}: says ${w.wear.years} years`)
  if (deep) for (const x of wrong(name, w, 1e9).slice(base.length)) no(`${how}: ${x}`)
  // (nothing sinks or rises: what leans or hangs stays within the thing's own height, give or take a hand)
  const [lo, hi] = spanY(t)
  const [wlo, whi] = spanY(w)
  if (wlo < lo - 0.12 || whi > hi + 0.12) no(`${how}: from ${wlo.toFixed(2)} to ${whi.toFixed(2)} m, and it was made from ${lo.toFixed(2)} to ${hi.toFixed(2)}`)
  // (and all of it left, as a place that was abandoned has it: the plain number)
  if (deep) for (const n of [0.75, 1]) for (const x of wrong(name, wear(t, 1, n, seed), 1e9).slice(base.length)) no(`years 1, left ${n}: ${x}`)
  // ── more of it left is never more of the thing ──
  const now = faces(w, t)
  const more = moreLeft(left, d)
  const worse = faces(wear(t, years, more, seed), t)
  for (const f of worse)
    if (!now.has(f)) {
      no(`${how}: face ${f} is there with more left (${JSON.stringify(more)}), and not with less`)
      break
    }
  // (years take nothing away)
  if (years < 1) {
    const older = faces(wear(t, 1, left, seed), t)
    if (older.size !== now.size) no(`${how}: ${now.size} faces, and ${older.size} at one year more`)
  }
  // ── put right one step at a time, in any order: each only brings back, and the end is the thing never left ──
  const order = [...STEPS].sort(() => d() - 0.5)
  let was = now
  const done: Step[] = []
  for (const s of order) {
    done.push(s)
    const m = wear(t, years, after(left, done), seed)
    const got = faces(m, t)
    for (const f of was)
      if (!got.has(f)) {
        no(`${how}: ${s} done (after ${done.slice(0, -1).join(', ') || 'nothing'}) took face ${f} away`)
        break
      }
    was = got
    if (deep && done.length === 3) for (const x of wrong(name, m, 1e9).slice(base.length)) no(`${how}, ${done.join(', ')} done: ${x}`)
  }
  const back = wear(t, years, after(left, order), seed)
  if (!same(back, wear(t, years, 0, seed))) no(`${how}: all steps done (${order.join(', ')}) is not the thing with nothing left`)
  for (const [k, p] of Object.entries(t.parts))
    if (!back.parts[k] || back.parts[k].shape.i.length !== p.shape.i.length || back.parts[k].shape.p.some((x, i) => x !== p.shape.p[i])) no(`${how}: put right, part ${k} is not as it was made`)
  // ── numbers at their ends, and past them ──
  for (const [y, l, n] of [
    [1, 1, 0],
    [1, 1, -seed],
    [1, 1, 2 ** 31 + seed],
    [1, 1, seed + 0.5],
    [2, 1.5, seed],
    [-1, -0.5, seed],
    [1, { roof: 7, paint: -3 }, seed],
  ] as [number, Left, number][]) {
    try {
      for (const q of notNumbers(wear(t, y, l, n))) no(`years ${y}, left ${JSON.stringify(l)}, number ${n}: ${q} is no number`)
    } catch (x) {
      no(`years ${y}, left ${JSON.stringify(l)}, number ${n}: ${x instanceof Error ? x.message : String(x)}`)
    }
  }
  return out
}

describe(`every kind of ${ENGINES.map((e) => e.id).join(', ')}`, () => {
  it('finds every engine that makes things', () => expect(ENGINES.map((e) => e.id)).toEqual(expect.arrayContaining(['buildings', 'lines', 'yard', 'furniture', 'nature', 'tools'])))
  for (const e of ENGINES)
    it(
      `${e.id}: aged and put right in any order, each kind`,
      () => {
        const bad: string[] = []
        let [most, things] = [0, 0]
        for (let n = FROM; n < FROM + Math.max(1, HUNT); n++)
          for (const [k, q] of kindsOf(e, n).entries()) {
            let made: Thing
            try {
              made = e.make(q.values, q.seed)
            } catch (x) {
              bad.push(`${q.name}: ${x instanceof Error ? x.message : String(x)}`)
              continue
            }
            things++
            // (in a push one kind in five is tried for loose pieces at every stage: another one each number)
            const got = tried(q.name, made, q.seed, !!HUNT || (k + n) % 5 === 0)
            bad.push(...got.slice(0, 3))
            most = Math.max(most, thingTris(fitted(made, q.seed)) - thingTris(made))
          }
        log(`${e.id}: ${things} things, fittings add ${most} triangles at most, ${bad.length} wrong`)
        expect(bad.slice(0, 20)).toEqual([])
      },
      TIME,
    )
})

// ── whole places ──

type Asked = { style: string; n: number; years: number; neglect: number; means: string; life: boolean; ends: boolean; keeps: number }
const part = fc.integer({ min: 0, max: 100 }).map((k) => k / 100)
const edge = fc.oneof(fc.constantFrom(0, 1), part)
const ASKED: fc.Arbitrary<Asked> = fc.record({
  style: fc.constantFrom(...place.styles.map((s) => s.id)),
  n: fc.oneof(fc.integer({ min: 1, max: 5000 }), fc.constantFrom(0, -7, 2 ** 31 - 1, 2 ** 31 + 5, 123456789012)),
  years: edge,
  neglect: edge,
  means: fc.constantFrom(...MEANS.map((m) => m[0])),
  life: fc.boolean(),
  ends: fc.boolean(),
  keeps: fc.nat(9999),
})
const valuesOf = (a: Asked): { values: Values; seed: number } => {
  const r = surprise(place, a.n, { style: a.style })
  // (every row at one of its ends, as a hand may put them: no houses' limit is left out)
  const v = a.ends ? { ...anyMix(place, a.n), where: r.values.where } : r.values
  return { values: settled(place, { ...v, years: a.years, neglect: a.neglect, means: a.means, life: a.life && v.where !== 'inside' }), seed: r.seed }
}
const cmd = (a: Asked) => `HUNT_PLACE='${JSON.stringify(a)}' npx vitest run lab/engines/place/hunt.property.test.ts -t again`
/** Where everything stands, without how it is kept. */
const stands = (p: Place) => JSON.stringify(p.items.map((i) => [i.what, i.recipe.seed, i.spots]))
const measured = { places: 0, tris: 0, grown: 0, draws: 0, more: 0, where: '' }

/** All that is wrong with one place, as asked, kept in other ways and put right. */
function placed(a: Asked): string[] {
  const out: string[] = []
  const no = (what: string) => void out.push(what)
  const { values, seed } = valuesOf(a)
  const p = place.make(values, seed)
  const fresh = place.make({ ...values, years: 0, neglect: 0 }, seed)
  measured.places++
  out.push(...unsound(p))
  // ── the same number is the same place, however it is kept ──
  if (stands(p) !== stands(fresh)) no('kept otherwise, something stands elsewhere')
  if (JSON.stringify(p.people) !== JSON.stringify(fresh.people)) no('kept otherwise, the people are others')
  if (a.keeps % 3 === 0 && drawnPrint(place.make(values, seed)).join() !== drawnPrint(p).join()) no('not the same place twice')
  if (fresh.grown?.length) no(`as new, ${fresh.grown.length} things have grown over it`)
  if (fresh.ground?.wild) no(`as new, its ground is wild (${fresh.ground.wild})`)
  // ── the budget: triangles never up but for plants, and those under their ceiling ──
  const [made, now, grown] = [trisOf(fresh.items), trisOf(p.items), trisOf(p.grown ?? [])]
  if (now > made + SPARE * p.items.length) no(`${now} triangles kept so, and ${made} as new`)
  if (made > MOST * 1.15) no(`${made} triangles as new, of ${MOST}`)
  if (grown > MOST_GROWN * Math.max(made, 20000) * 1.05) no(`${grown} triangles have grown over ${made}: more than ${MOST_GROWN} of it`)
  if (made > measured.tris) [measured.tris, measured.where] = [made, cmd(a)]
  measured.grown = Math.max(measured.grown, grown)
  // ── kept in other ways one after another, single things too: as if it had always been so ──
  const d = dice(a.keeps)
  const state = (): State => ({ years: d.yes(0.3) ? d.pick([0, 1]) : d(), left: anyLeft(d) })
  let q = p
  let k: Kept = p.kept ?? { all: NEW }
  for (let turn = 0; turn < 3; turn++) {
    const own: Record<number, State> = { ...(d.yes(0.5) ? k.own : {}) }
    for (let i = d.pick([0, 1, 1, 2, 4]); i > 0 && p.items.length; i--) own[Math.floor(d() * p.items.length)] = state()
    const next: Kept = { all: d.yes(0.6) ? k.all : state(), own }
    const was = q
    q = keepNow(q, next, seed)
    // (what is kept as before is not made again: the very same thing)
    const sameState = (x: State | undefined, y: State | undefined) => JSON.stringify(x) === JSON.stringify(y)
    for (const [n, i] of q.items.entries())
      if (sameState(next.own?.[n] ?? next.all, k.own?.[n] ?? k.all) && i !== was.items[n]) no(`turn ${turn}: thing ${n} (${i.what}) was made again though it is kept as before`)
    if (stands(q) !== stands(fresh)) no(`turn ${turn}: something stands elsewhere`)
    k = next
  }
  out.push(...unsound(q).map((x) => `kept ${JSON.stringify(k)}: ${x}`))
  const straight = keepNow(fresh, k, seed)
  const [x, y] = [drawnPrint(q), drawnPrint(straight)]
  const off = x.findIndex((v, i) => v !== y[i])
  if (off >= 0) no(`kept ${JSON.stringify(k)} after other ways, thing ${off} (${x[off]}) is not as when kept so at once (${y[off]})`)
  if (JSON.stringify(q.ground) !== JSON.stringify(straight.ground)) no('kept after other ways, the ground is another')
  if (drawnPrint({ ...q, items: q.grown ?? [] }).join() !== drawnPrint({ ...straight, items: straight.grown ?? [] }).join())
    no(`kept ${JSON.stringify(k)} after other ways, what has grown is not as when kept so at once`)
  // ── what has grown stands on the ground, and more neglect is only ever more of it ──
  // (what grows above the ground grows on something: a gutter, a wall, a roof; never in the air beside them)
  const held = (at: readonly [number, number], y: number) =>
    q.items.some((i) =>
      i.spots.some((s) => {
        const [dx, dz, k] = [at[0] - s.at[0], at[1] - s.at[1], s.scale ?? 1]
        const [lx, lz] = [dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)]
        return Math.abs(lx) <= i.thing.size[0] * k + 0.7 && Math.abs(lz) <= i.thing.size[2] * k + 0.7 && y <= (s.y ?? 0) + i.thing.size[1] * k + 0.4
      }),
    )
  for (const g of q.grown ?? []) {
    if (g.what === 'climber') continue
    const [lo] = spanY(g.thing)
    for (const s of g.spots) {
      const y = lo * (s.scale ?? 1) + (s.y ?? 0)
      if (y > 0.35 && !held(s.at, y)) no(`grown ${g.what}: ${y.toFixed(2)} m over the ground at ${s.at.map((v) => v.toFixed(1)).join()}, on nothing`)
      if (y < -0.3) no(`grown ${g.what}: ${(-y).toFixed(2)} m under the ground at ${s.at.map((v) => v.toFixed(1)).join()}`)
    }
  }
  if (p.ground) {
    const spots = (l: Place) => new Set((l.grown ?? []).flatMap((g) => g.spots.map((s) => `${g.what} ${s.at[0].toFixed(2)} ${s.at[1].toFixed(2)}`)))
    const [some, all] = [spots(keepNow(fresh, { all: { years: 1, left: { clear: 0.5 } } }, seed)), spots(keepNow(fresh, { all: { years: 1, left: { clear: 1 } } }, seed))]
    for (const s of some)
      if (!all.has(s)) {
        no(`${s} has grown at half, and is not there when all is left`)
        break
      }
  }
  // ── put right, one step after another in any order, then one thing after another: as new ──
  const order = [...STEPS].sort(() => d() - 0.5)
  let r = q
  let kr = k
  const done: Step[] = []
  for (const s of order) {
    done.push(s)
    kr = { all: { years: kr.all.years, left: after(k.all.left, done) }, own: Object.fromEntries(Object.entries(k.own ?? {}).map(([n, st]) => [n, { years: st.years, left: after(st.left, done) }])) }
    const before = trisOf(r.grown ?? [])
    r = keepNow(r, kr, seed)
    if (trisOf(r.grown ?? []) > before) no(`${s} done, and more has grown (${before} to ${trisOf(r.grown ?? [])} triangles)`)
  }
  out.push(...unsound(r).map((v) => `put right: ${v}`))
  // (years stay; shapes are as they were made)
  const shapes = (l: Place) => l.items.map((i) => Object.values(i.thing.parts).map((v) => [v.shape.i.length, v.shape.p.reduce((n, c) => n + c, 0)]))
  if (JSON.stringify(shapes(r)) !== JSON.stringify(shapes(fresh))) no(`put right (${order.join(', ')}), a thing is not the shape it was made`)
  if (r.grown?.length) no(`put right, ${r.grown.length} things still grow over it`)
  if (r.ground?.wild) no('put right, its ground is still wild')
  const back = keepNow(r, { all: NEW }, seed)
  if (drawnPrint(back).join() !== drawnPrint(fresh).join()) no('kept as new again, it is not what was made')
  if (JSON.stringify(back.ground) !== JSON.stringify(fresh.ground)) no('kept as new again, the ground is another')
  // ── drawn: no more meshes than as new but a few, and what was drawn before is let go ──
  if (a.keeps % 2 === 0) {
    const first = drawnOf(fresh, seed)
    const gone = watch(first.geometries)
    first.stage.stand(q)
    const then = countOf(first.stage)
    // (what covers a ground that is weeded as before stays as it is)
    const stays = first.geometries.filter((g) => then.geometries.includes(g)).length
    if (stays > ((q.ground?.wild ?? 0) === (fresh.ground?.wild ?? 0) ? 2 : 0)) no(`${stays} geometries are still drawn though the place is kept otherwise`)
    if (gone() !== first.geometries.length - stays) no(`${first.geometries.length - stays - gone()} of ${first.geometries.length} geometries were not let go of when the place was kept anew`)
    if (then.draws > first.draws + 4) no(`${then.draws} draws kept ${JSON.stringify(k)}, and ${first.draws} as new`)
    measured.draws = Math.max(measured.draws, then.draws)
    measured.more = Math.max(measured.more, then.draws - first.draws)
    const last = watch(then.geometries)
    first.stage.stand(fresh)
    const kept = countOf(first.stage).geometries.filter((g) => then.geometries.includes(g)).length
    if (last() !== then.geometries.length - kept) no(`${then.geometries.length - kept - last()} geometries were not let go of when it was put right`)
    if (countOf(first.stage).draws !== first.draws) no(`${countOf(first.stage).draws} draws put right, and ${first.draws} as new`)
    for (const g of countOf(first.stage).geometries) g.dispose()
  }
  return out
}

describe('whole places', () => {
  it(
    'again: the one place of HUNT_PLACE',
    () => {
      if (!process.env.HUNT_PLACE) return
      expect(placed(JSON.parse(process.env.HUNT_PLACE) as Asked)).toEqual([])
    },
    TIME,
  )

  it(
    'an old number is the old place: where all stands, as it was before wave 2',
    () => {
      const [moved, lost, added]: string[][] = [[], [], []]
      const kinds = new Map<string, number>()
      for (const q of PINNED.filter((_, k) => HUNT || k % 3 === 0)) {
        const [was, now] = [PINS.find((o) => o.name === q.name)!, pinOf(q)]
        if (now.plan !== was.plan) moved.push(q.name)
        now.drawn.forEach((v, i) => {
          if (v === was.drawn[i]) return
          const [what, kind, ...parts] = v.split(' ')
          const old = (was.drawn[i] ?? '').split(' ').slice(2)
          // (a part it was made with is gone or drawn otherwise: it does not look as it did)
          const gone = old.filter((o) => !parts.includes(o))
          if (gone.length) lost.push(`${q.name}: ${what} ${kind} (${gone.map((o) => o.split(':')[0]).join(', ')})`)
          const more = parts.filter((o) => !old.includes(o)).map((o) => o.split(':')[0])
          if (!gone.length) added.push(`${q.name}: ${what} ${kind} +${more.join(', +')}`)
          for (const m of more) kinds.set(`${what} ${kind} +${m}`, (kinds.get(`${what} ${kind} +${m}`) ?? 0) + 1)
        })
      }
      log(
        `pins: ${moved.length} places moved; as new, ${lost.length} things lost or changed a part they were made with; ${added.length} things only have parts more: ${[...kinds].map(([k, n]) => `${k} ×${n}`).join(', ')}`,
      )
      expect(moved).toEqual([])
      // (as new a thing is drawn as it was, to the bit; what wave 2 fits to it, straps and hinges, is parts more and nothing else)
      expect(lost.slice(0, 20)).toEqual([])
      for (const q of added) expect(q, 'a part more that is no fitting').toMatch(/\+[\w-]+-(irons|knees)(, \+[\w-]+-(irons|knees))*$/)
    },
    TIME,
  )

  it(
    'any place, any years, anything left, any means: sound, in its budget, the same however it came to be kept, and as new once put right',
    () => {
      fc.assert(
        fc.property(ASKED, (a) => {
          const bad = placed(a)
          expect(bad.length ? [cmd(a), ...bad.slice(0, 10)] : []).toEqual([])
        }),
        { numRuns: HUNT ? HUNT * 3 : 5, seed: SEED, endOnFailure: true },
      )
      log(`places: ${measured.places} made; most triangles as new ${measured.tris} (${measured.where}); most grown ${measured.grown}; most draws ${measured.draws}, ${measured.more} more than as new`)
    },
    TIME,
  )
})
