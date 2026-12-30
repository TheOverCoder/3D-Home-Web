import { expect, test } from 'vitest'
import { surprise } from '../base/engine'
import { leftOf } from '../base/keep'
import { thingTris } from '../base/thing'
import { bare, covered } from './cover'
import place, { markAt, type Item, type Place } from './engine'
import { keep, keepNow, NEW, type Kept } from './keep'
import { MOST_GROWN } from './neglect'

// What takes over a place nobody looks after (neglect.ts): only ever more of it, never moving, each thing's own, and never in the way.

const PLACES = (
  [
    ['farm', 355],
    ['town', 71],
    ['castle', 142],
    ['south', 71],
    ['cottage', 12],
    ['desert', 9],
    ['island', 4],
  ] as const
).map(([style, seed]) => {
  const r = surprise(place, seed, { style })
  return { name: `${style} ${seed}`, new: () => place.make({ ...r.values, years: 0, neglect: 0 }, r.seed), plan: place.make({ ...r.values, years: 0, neglect: 0 }, r.seed), seed: r.seed }
})
const kept = (p: (typeof PLACES)[number], left: number, own?: Kept['own']) => keepNow(p.plan, { all: { years: left, left }, ...(own ? { own } : {}) }, p.seed)
const tris = (l: readonly Item[]) => l.reduce((n, i) => n + thingTris(i.thing) * i.spots.length, 0)
/** Every spot as text, without its size: a weed grows, it does not walk. */
const spots = (p: Place) => (p.grown ?? []).filter((i) => i.what !== 'climber').flatMap((i) => i.spots.map((s) => JSON.stringify([i.what, i.recipe.values.kind, s.at, s.y, s.yaw])))
/** Of each climber, whose wall it is on and the corners of its leaves. */
const climbers = (p: Place) => new Map((p.grown ?? []).filter((i) => i.what === 'climber').map((i, k) => [`${JSON.stringify(i.spots)} ${k}`, i.thing.parts.leaves.shape]))
/** Every corner of a climber where it stands. */
const corners = (i: Item) => {
  const { p } = i.thing.parts.leaves.shape
  return i.spots.flatMap((s) => Array.from({ length: p.length / 3 }, (_, k) => markAt(s, { kind: 'top', at: [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]] })))
}

test('nothing grows where somebody looks after it, and the same neglect is the same growth', () => {
  for (const p of PLACES.slice(0, 2)) {
    expect(p.plan.grown).toBeUndefined()
    const back = keepNow(kept(p, 1), { all: NEW }, p.seed)
    expect(back.grown).toBeUndefined()
    const seven: Kept = { all: { years: 0.7, left: 0.7 } }
    const was = JSON.stringify(kept(p, 0.7).grown)
    expect(JSON.stringify(keepNow(kept(p, 1), seven, p.seed).grown) === was, `${p.name}: back from worse`).toBe(true)
    expect(JSON.stringify(keepNow(p.new(), seven, p.seed).grown) === was, `${p.name}: made again`).toBe(true)
  }
})
test('more neglect is more of it, and what was there is there still, in the same spot', () => {
  for (const p of PLACES) {
    let was = kept(p, 0.15)
    for (const left of [0.3, 0.5, 0.8, 1]) {
      const now = kept(p, left)
      const all = new Set(spots(now))
      expect(spots(was).filter((s) => !all.has(s)), `${p.name} at ${left}`).toEqual([]) // prettier-ignore
      expect(tris(now.grown ?? []), `${p.name} at ${left}`).toBeGreaterThanOrEqual(tris(was.grown ?? []))
      // (a climber only gets longer: what it was is how it begins)
      const shapes = [...climbers(now).values()].map((s) => s.p)
      for (const s of climbers(was).values()) expect(shapes.some((q) => s.p.every((v, k) => q[k] === v)), `${p.name} at ${left}`).toBe(true) // prettier-ignore
      was = now
    }
    expect(spots(was).length, p.name).toBeGreaterThan(20)
    expect(climbers(was).size, p.name).toBeGreaterThan(0)
  }
})
test('it stays within what a phone can bear', () => {
  for (const p of PLACES) {
    const full = kept(p, 1)
    expect(tris(full.grown!) / p.plan.tris, p.name).toBeLessThan(MOST_GROWN)
    const cover = (q: Place) => covered(q, q.ground!, p.seed).reduce((n, m) => n + m.geometry.getIndex()!.count / 3, 0)
    expect(covered(full, full.ground!, p.seed).length, p.name).toBeLessThanOrEqual(2)
    expect(cover(full) - cover(p.plan), p.name).toBeLessThan(9000)
  }
})
test('a house put right loses its own, and its neighbour keeps it', () => {
  for (const p of PLACES.slice(0, 4)) {
    const full = kept(p, 1)
    // (the one the ivy likes best)
    const at = (i: Item) => JSON.stringify(i.spots)
    const most = full.grown!.filter((i) => i.what === 'climber').sort((a, b) => thingTris(b.thing) - thingTris(a.thing))[0]
    const n = full.items.findIndex((i) => at(i) === at(most))
    const one = kept(p, 1, { [n]: { years: 1, left: { clear: 0 } } })
    expect(leftOf(one.kept!.own![n].left, 'clear')).toBe(0)
    expect(one.grown!.filter((i) => at(i) === at(most))).toEqual([])
    const others = (q: Place) => q.grown!.filter((i) => i.what === 'climber' && at(i) !== at(most)).map((i) => i.thing.parts.leaves.shape.p)
    expect(others(one), p.name).toEqual(others(full))
    const all = new Set(spots(full))
    expect(spots(one).every((s) => all.has(s))).toBe(true)
    expect(spots(one).length, p.name).toBeLessThan(all.size)
    // (and the other way about: only one is let go)
    const alone = keepNow(p.plan, { all: NEW, own: { [n]: { years: 1, left: 1 } } }, p.seed)
    expect(new Set(alone.grown!.filter((i) => i.what === 'climber').map(at))).toEqual(new Set([at(most)]))
  }
})
test('it is never in the water, off the edge, in a house, before a door or over it, nor where somebody stands', () => {
  for (const p of PLACES) {
    const full = kept(p, 1)
    const g = full.ground!
    const open = bare({ ...full, items: [] }, g)
    const doors = full.items.flatMap((i) =>
      ['buildings', 'lines'].includes(i.recipe.engine)
        ? i.spots.flatMap((s) => (i.thing.marks ?? []).filter((m) => m.kind === 'door').map((m) => ({ at: markAt(s, m), yaw: s.yaw + (m.turn ?? 0), half: m.room?.[0] ?? 0.5 })))
        : [],
    )
    /** across a door and out of it */
    const from = (q: (typeof doors)[number], x: number, z: number) => {
      const [a, b] = [x - q.at[0], z - q.at[2]]
      return [Math.abs(a * Math.cos(q.yaw) - b * Math.sin(q.yaw)), a * Math.sin(q.yaw) + b * Math.cos(q.yaw)]
    }
    for (const i of full.grown!) {
      if (i.what === 'climber') {
        // (a board by the door may have its own)
        if (!['buildings', 'lines'].includes(i.recipe.engine)) continue
        const over = corners(i).filter(([x, y, z]) => y > 0.1 && y < 1.9 && doors.some((q) => { const [u, v] = from(q, x, z); return u < q.half - 0.15 && Math.abs(v) < 0.9 })) // prettier-ignore
        // (a leaf's tip or two may look in)
        expect(over.length, `${p.name}: ${i.recipe.values.kind} over a door`).toBeLessThanOrEqual(Math.max(2, corners(i).length * 0.004))
        continue
      }
      for (const s of i.spots) {
        const [x, z] = s.at
        const where = `${p.name}: ${i.what} at ${x.toFixed(2)}, ${z.toFixed(2)}`
        expect(open(x, z).hard, `${where} is in the water or off the edge`).toBeGreaterThan(0)
        for (const w of full.people) for (const q of [w.at, ...(w.way ?? [])]) expect(Math.hypot(q[0] - x, q[1] - z), `${where} is where somebody stands`).toBeGreaterThan(0.3)
        if (s.y) continue
        for (const q of doors) {
          const [u, v] = from(q, x, z)
          expect(u < q.half && v > -0.5 && v < 0.9, `${where} is before a door`).toBe(false)
        }
        for (const h of full.items) {
          if (h.what !== 'house') continue
          for (const o of h.spots)
            for (const b of h.thing.solids ?? []) {
              const [a, c] = [x - o.at[0], z - o.at[1]]
              const [u, v] = [a * Math.cos(o.yaw) - c * Math.sin(o.yaw), a * Math.sin(o.yaw) + c * Math.cos(o.yaw)]
              const [e, f] = [Math.abs(u - b.at[0]), Math.abs(v - b.at[2])]
              // (a round tower's box is wider than it is)
              const inside = b.half[0] === b.half[2] ? Math.hypot(e, f) < b.half[0] - 0.05 : e < b.half[0] - 0.05 && f < b.half[2] - 0.05
              expect(b.at[1] - b.half[1] < 0.5 && inside, `${where} is in a house`).toBe(false)
            }
        }
      }
    }
  }
})
test('it is made a little at a time', () => {
  const p = PLACES[1]
  let n = 0
  for (const g = keep(p.plan, { all: { years: 1, left: 1 } }, p.seed); !g.next().done;) n++
  expect(n).toBeGreaterThan(p.plan.items.length * 1.3)
})
