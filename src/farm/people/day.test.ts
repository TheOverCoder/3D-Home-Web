import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { NEIGHBOUR_IDS } from '../../data/people'
import { dice } from '../../lib/dice'
import { read } from '../../life/read'
import { DAY, HOUR } from '../../life/rows'
import { faults } from '../../life/rules'
import { LifeClock } from '../life/clock'
import { BLOCKERS, PARCEL_IDS, defaultLayout, sanitizeLayout, snap, type FarmLayout } from '../layout'
import { VISITS, comer, dayOf, farmPlan, visitShows } from './day'
import { VISIT_HOURS, farmPlace, farmWorld, visitTimes, walksOn, type FarmPlan, type Rect } from './dayWorld'

// A neighbour's visible day on the farm (./day.ts, ./dayWorld.ts, ./dayRows.ts): on the farm as it is first laid out
// and on farms laid out at random, every place they go to is reached from the lane, the brain's own rules find no
// fault in three days of all five, no foot is ever in a bed, a pen or a building, nobody is out of their hours or in
// two places, and nothing here can move the farm's coins, goods, XP or save.

const ALL_BUILT = defaultLayout().beds.map(() => true)
/** The first farm with a bench and a planter put down. */
function furnished(): FarmLayout {
  const l = defaultLayout()
  l.decor.push({ id: 1, kind: 'bench', x: 2, z: 4, rot: 0 }, { id: 2, kind: 'planter', x: -3, z: 6, rot: 1 })
  l.next = 3
  return l
}
/** A farm laid out by chance: fields bought, places and beds moved, benches, planters and fences scattered; made
 *  whole as a save is (what does not fit goes home or into the store). */
function scattered(seed: number): FarmLayout {
  const d = dice(seed)
  const l = defaultLayout()
  const at = () => ({ x: snap(d.in(-13, 13)), z: snap(d.in(-12, 12)), rot: Math.floor(d() * 4) })
  for (const id of Object.keys(l.places) as (keyof typeof l.places)[]) if (d.yes(0.4)) l.places[id] = at()
  l.beds = l.beds.map((b) => (d.yes(0.3) ? at() : b))
  l.land = PARCEL_IDS.filter(() => d.yes(0.3))
  for (let k = 0; k < 14; k++) l.decor.push({ id: k + 1, kind: d.pick(['bench', 'planter', 'fence', 'hedge', 'lamp'] as const), ...at() })
  l.next = 15
  return sanitizeLayout(l, ALL_BUILT)
}
const TRACK = BLOCKERS.find((b) => b.name === "the tractor's track")!.rect
const inside = (r: Rect, x: number, z: number, by = 0) => x > r.minX + by && x < r.maxX - by && z > r.minZ + by && z < r.maxZ - by
/** Everyone's place every two seconds of farm day `day`, as the game writes it: a day of visits begins in its small
 *  hours, when nobody is out (`dayOf`). */
function lived(plan: FarmPlan, day: number) {
  const clock = new LifeClock(farmWorld(plan))
  const from = day * DAY + 4 * HOUR
  clock.settle(from)
  const looks: { t: number; who: string; x: number; z: number; seated: boolean; offer?: string }[] = []
  for (let t = from; t < from + DAY; t += 2) {
    clock.step(t)
    for (const [who, l] of Object.entries(clock.lists)) {
      const h = read(l, t - clock.origin)
      if (!h.hidden) looks.push({ t, who, x: h.x, z: h.z, seated: h.move.seat !== undefined, ...(h.walks ? {} : { offer: h.move.offer }) })
    }
  }
  expect(faults(clock.place!, clock.state!).map((f) => `day ${day}: ${f.rule} ${f.who}: ${f.what}`)).toEqual([])
  return looks
}
/** No foot in anything that stands (a bench's seat is stepped up to, and sat on). */
function clearOf(plan: FarmPlan, looks: ReturnType<typeof lived>) {
  const walks = walksOn(plan)
  const seats = farmPlace(plan)
    .sites.filter((q) => q.seat !== undefined)
    .map((q) => q.foot)
  for (const p of looks) {
    const where = `${p.who} at ${p.t} s (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`
    // (a bench's seat is stepped up to and down from)
    if (p.seated || seats.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 0.75)) continue
    for (const r of plan.solid) expect(inside(r, p.x, p.z, 0.02), `${where}: in something that stands`).toBe(false)
    // (asked of the beds and pens themselves too, whatever the plan calls solid)
    for (const r of [...plan.beds, ...plan.pens.map((q) => q.pen)]) expect(inside(r, p.x, p.z, 0.02), `${where}: a foot in a bed or a pen`).toBe(false)
    // never in the tractor's way, nor through the buyers' line
    expect(inside(TRACK, p.x, p.z, 0.02), `${where}: on the tractor's track`).toBe(false)
    expect(inside(plan.line, p.x, p.z), `${where}: in the buyers' line`).toBe(false)
    // (on the land, the lane or the gate between them: where a middle may be, to a square and a half of the ground's grid: a way cuts a corner by that)
    const round = [0, 0.2, 0.4].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos(k * 0.7854) * r, Math.sin(k * 0.7854) * r]))
    expect(
      round.some(([dx, dz]) => walks(p.x + dx, p.z + dz)),
      `${where}: off the ground`,
    ).toBe(true)
  }
}

describe('the neighbours’ visits', () => {
  const plan = farmPlan(furnished(), ALL_BUILT, [], NEIGHBOUR_IDS)
  let all: ReturnType<typeof lived>
  beforeAll(() => {
    all = [1, 2, 3].flatMap((day) => lived(plan, day))
  }, 120_000)

  it('all five may come, two at once at most (the switch)', () => {
    expect(VISITS).toEqual({ who: NEIGHBOUR_IDS, atOnce: 2 })
    expect(plan.who.map((w) => w.id)).toEqual(NEIGHBOUR_IDS)
    // only who is met
    expect(farmPlan(furnished(), ALL_BUILT, [], ['baker']).who.map((w) => w.id)).toEqual(['baker'])
    expect(farmPlan(furnished(), ALL_BUILT, [], []).who).toEqual([])
  })

  it('the first farm: a way from the lane to beds, every pen, the bench, the planter and the mailbox', () => {
    const ids = farmPlace(plan).sites.map((s) => s.id)
    for (const id of ['road', 'pen:hens', 'pen:cows', 'pen:sheep', 'bench:0:a', 'bench:0:b', 'planter:0', 'mailbox', 'yard']) expect(ids).toContain(id)
    expect(ids.filter((id) => id.startsWith('bed:')).length).toBe(6)
    // at the hens' run they stand at an open fence, not before the coop on the side of its way in
    const hens = plan.pens.find((q) => q.id === 'hens')!
    const foot = farmPlace(plan).sites.find((q) => q.id === 'pen:hens')!.foot
    expect(foot[0]).toBeGreaterThan(hens.door.maxX + 0.5)
    // and with no bench put down there is no seat
    expect(farmPlace(farmPlan(defaultLayout(), ALL_BUILT, [], NEIGHBOUR_IDS)).sites.some((s) => s.seat !== undefined)).toBe(false)
  })

  it('three days of the five: the brain’s rules find no fault, and no foot is in a bed, a pen or a building', () => {
    expect(all.length).toBeGreaterThan(500)
    clearOf(plan, all)
  })

  it('each comes once a day inside their hours, for three to four minutes, and does a few things', () => {
    for (let day = 1; day <= 3; day++) {
      const times = visitTimes(plan, day)
      expect(new Set(times.map((v) => v.id)).size).toBe(times.length)
      expect(times.length).toBeGreaterThanOrEqual(3)
      for (const v of times) {
        const w = plan.who.find((q) => q.id === v.id)!
        expect(v.from).toBeGreaterThanOrEqual(w.open)
        expect(v.to).toBeLessThanOrEqual(w.close - 1 + 1e-9)
        expect(v.to - v.from).toBeCloseTo(VISIT_HOURS)
        const seen = all.filter((p) => p.who === v.id && dayOf(p.t) === day)
        // (seen only inside their hours: a quarter of an hour's slip either way is the brain's)
        for (const p of seen) {
          const hour = (p.t - day * DAY) / HOUR // (farm hours of that day)
          expect(hour, `${v.id} at ${hour.toFixed(2)}`).toBeGreaterThanOrEqual(w.open - 0.3)
          expect(hour).toBeLessThanOrEqual(w.close)
        }
        expect(seen.length * 2, `${v.id} on day ${day}: seconds out`).toBeGreaterThan(150)
        expect(seen.length * 2).toBeLessThan(250)
        const did = new Set(seen.flatMap((p) => (p.offer ? [`${p.offer}@${Math.round(p.x)},${Math.round(p.z)}`] : [])))
        expect(did.size, `${v.id} on day ${day}: ${[...did].join(' ')}`).toBeGreaterThanOrEqual(3)
        expect(did.size).toBeLessThanOrEqual(8)
      }
    }
    // never more than two at once
    const at = new Map<number, Set<string>>()
    for (const p of all) at.set(p.t, (at.get(p.t) ?? new Set()).add(p.who))
    // (a third may be on the lane's far end as one leaves by it: counted where they are seen, inside the gate)
    const inGarden = new Map<number, Set<string>>()
    for (const p of all) if (p.z < plan.gate.z) inGarden.set(p.t, (inGarden.get(p.t) ?? new Set()).add(p.who))
    expect(Math.max(...[...inGarden.values()].map((s) => s.size))).toBeLessThanOrEqual(2)
    expect(Math.max(...[...at.values()].map((s) => s.size))).toBeLessThanOrEqual(3)
  })

  it('the same day is the same day: written twice, the same lists', () => {
    expect(lived(plan, 2)).toEqual(all.filter((p) => dayOf(p.t) === 2))
  }, 60_000)

  it('farms laid out at random: every place they go to has a way from the lane, and a day of visits is clean', () => {
    const runs = Number(process.env.FC_RUNS) > 0 ? 200 : 24
    let came = 0
    for (let seed = 1; seed <= runs; seed++) {
      const p = farmPlan(scattered(seed), ALL_BUILT, [], NEIGHBOUR_IDS)
      const place = farmPlace(p)
      const walks = walksOn(p)
      for (const s of place.sites) if (s.seat === undefined) expect(walks(...s.foot), `farm ${seed}: ${s.id}`).toBe(true)
      // (a day of it on some of them: the whole is slow)
      if (seed % 6) continue
      const looks = lived(p, seed)
      clearOf(p, looks)
      if (looks.length) came++
    }
    expect(came).toBeGreaterThan(0)
  }, 300_000)

  it('a farm where nothing can be reached: nobody comes', () => {
    // (the way in through the gate closed by something across it)
    const shut: FarmPlan = { ...plan, solid: [...plan.solid, { minX: plan.gate.x - 3, maxX: plan.gate.x + 3, minZ: plan.gate.z - 2, maxZ: plan.gate.z - 0.4 }] }
    expect(farmPlace(shut).comes).toBe(false)
    expect(farmWorld(shut)(1).people).toEqual([])
    expect(farmPlace(plan).comes).toBe(true)
  })

  it('the line comes first: who stands in it as a buyer is not also in the garden, nor back in it that visit', () => {
    expect(visitShows('baker', [undefined, 'teacher'], false)).toBe(true)
    expect(visitShows('baker', [undefined, 'baker'], false)).toBe(false)
    expect(visitShows('baker', [], true)).toBe(false)
  })

  it('every neighbour keeps hours a visit fits into', () => {
    for (const id of NEIGHBOUR_IDS) {
      const w = comer(id)
      expect(w.close - w.open, id).toBeGreaterThanOrEqual(VISIT_HOURS + 1)
    }
  })

  it('life only: nothing here reaches the farm’s coins, goods, XP, prices, save or the simulation', () => {
    const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
    for (const f of ['./day.ts', './dayWorld.ts', './dayRows.ts', './DayPeople.ts', '../life/crowd.ts', '../life/pose.ts', '../life/bodies.ts', '../life/live.ts', '../life/clock.ts']) {
      const s = src(f)
      expect(s, f).not.toMatch(/from '[^']*(\/sim\/|\/sim'|state\/buyers|state\/market|state\/save|\/prices|\/economy)/)
      expect(s, f).not.toMatch(/\b(gainXp|befriend|sold|store|give|save|saveNow|bump|waterBed|buyDecor|postLetter)\(/)
      // (nothing of the farm is written: no assignment to it, nothing pushed into it)
      expect(s, f).not.toMatch(/\bfarm\.[\w.[\]'?!]+\s*(=(?!=)|\+=|-=|\+\+|--)/)
      expect(s, f).not.toMatch(/\bfarm\.[\w.[\]'?!]+\.(push|splice|pop|shift|sort)\(/)
    }
    // the scene side reads these of the farm's state, and no more
    const reads = /import \{([^}]+)\} from '\.\.\/state'/.exec(src('./DayPeople.ts'))![1].split(',').map((w) => w.trim()).sort() // prettier-ignore
    expect(reads).toEqual(['farm', 'metNeighbours', 'placesAway', 'stepsBusy', 'weatherNow'])
    // and no row of theirs takes, leaves or looks after anything
    expect(src('./dayRows.ts')).not.toMatch(/\b(takes|leaves|care|kg):/)
  })
})
