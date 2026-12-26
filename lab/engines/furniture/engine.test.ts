import { describe, expect, it } from 'vitest'
import { anyMix, trial } from '../base/trial'
import { surprise } from '../base/engine'
import type { Bench } from './bench'
import furniture, { KINDS, piece, setOf } from './engine'
import type { Item } from './layout'
import { LOOKS } from './looks'
import { NEEDS, ROOMS } from './plan'
import { furnish, room } from './room'

/** The heights at which something flat lies under a point: every face of the piece over or under it. */
function levels(b: Bench, x: number, z: number): number[] {
  const out: number[] = []
  for (const s of Object.values(b.s))
    for (let k = 0; k < s.i.length; k += 3) {
      const [p, q, r] = [s.i[k] * 3, s.i[k + 1] * 3, s.i[k + 2] * 3]
      const [ax, az, bx, bz, cx, cz] = [s.p[p], s.p[p + 2], s.p[q], s.p[q + 2], s.p[r], s.p[r + 2]]
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue
      const n = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
      if (Math.abs(n) < 1e-9) continue
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / n
      const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / n
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) out.push(s.p[p + 1] + u * (s.p[q + 1] - s.p[p + 1]) + v * (s.p[r + 1] - s.p[p + 1]))
    }
  return out
}
const make = (kind: string, look: string, seed: number, ask = {}) =>
  piece(
    KINDS.find((k) => k.id === kind)!,
    setOf({ look, plan: 1 + (seed % 3) }, seed),
    ask,
    seed * 7919,
  )

describe('a piece of furniture', () => {
  it('makes a whole thing under its ceiling out of any mix', () => {
    expect(trial(furniture, 40)).toEqual([])
  }, 20000)
  it('makes every kind in every look', () => {
    // (one seed of each: a kind that a look breaks shows here by its name)
    const bad = LOOKS.flatMap((l, i) => KINDS.filter((k) => !(make(k.id, l.id, i + 1).tris() > 40)).map((k) => `${k.id} ${l.id}`))
    expect(bad).toEqual([])
    expect(LOOKS.length).toBeGreaterThanOrEqual(10)
  }, 20000)
  it('is as high as a hand and a knee ask', () => {
    const high: Record<string, [number, number]> = { chair: [0.42, 0.5], sofa: [0.38, 0.5], dining: [0.72, 0.77], desk: [0.72, 0.77], counter: [0.86, 0.94], bed: [0.42, 0.66], coffee: [0.36, 0.48] }
    const bad: string[] = []
    for (const [kind, [a, b]] of Object.entries(high))
      for (const l of LOOKS) {
        const m = make(kind, l.id, 3).marks.find((q) => q.kind === 'sit' || q.kind === 'lie' || q.kind === 'top')
        if (!m || m.at[1] < a || m.at[1] > b) bad.push(`${kind} ${l.id} ${m?.at[1]}`)
      }
    expect(bad).toEqual([])
  })
  it('has its marks on its real surface', () => {
    const bad: string[] = []
    for (const k of KINDS)
      for (const l of LOOKS.filter((_, i) => i % 3 === 0)) {
        const b = make(k.id, l.id, 5, { dressed: false, cosy: false })
        for (const m of b.marks) {
          // (in a bath one sits under the water)
          if (k.id === 'bath' && m.kind === 'sit') continue
          if (m.kind !== 'top' && m.kind !== 'sit' && m.kind !== 'lie') continue
          const near = Math.min(...levels(b, m.at[0] + 0.003, m.at[2] + 0.002).map((y) => Math.abs(y - m.at[1])))
          // (one sinks a little into what is soft)
          if (near > (m.kind === 'top' ? 0.004 : 0.07)) bad.push(`${k.id} ${l.id} ${m.kind} ${near.toFixed(3)}`)
        }
      }
    expect(bad).toEqual([])
  })
})

describe('a room', () => {
  const rooms = ROOMS.flatMap((r, i) =>
    LOOKS.filter((_, k) => (k + i) % 4 === 0).map((l, k) => {
      const seed = 100 + i * 13 + k
      const v = { ...(k % 3 ? surprise(room, seed, { style: l.id }).values : anyMix(room, seed)), room: r.id }
      return { name: `${r.id} ${l.id} ${seed}`, id: r.id, ...furnish(v, seed) }
    }),
  )
  it('is whole and under its ceiling in any mix', () => {
    expect(trial(room, 7)).toEqual([])
  }, 30000)
  it('holds what it is for', () => {
    const bad = rooms.flatMap((r) => NEEDS[r.id].must.filter((l) => !r.L.items.some((i) => l.includes(i.kind))).map((l) => `${r.name}: no ${l.join(' or ')}`))
    expect(bad).toEqual([])
  })
  it('has nothing in anything else, and all of it within the walls', () => {
    const bad: string[] = []
    const hit = (p: Item, q: Item) => Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.006 && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 0.006 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0.006
    for (const { name, L } of rooms)
      for (const [k, p] of L.items.entries()) {
        if (p.x0 < -L.hx - 0.001 || p.x1 > L.hx + 0.02 || p.z0 < -L.hz - 0.02 || p.z1 > L.hz + 0.001) bad.push(`${name}: ${p.kind} out of the room`)
        if (p.kind === 'rug') continue
        // (a chair goes under its own table, a lamp stands on it)
        for (const q of L.items.slice(k + 1)) if (q.kind !== 'rug' && q.group !== p.group && hit(p, q)) bad.push(`${name}: ${p.kind} in ${q.kind}`)
      }
    expect(bad).toEqual([])
  })
  it('leaves the door free, and a way from it to every piece', () => {
    const bad: string[] = []
    for (const { name, L } of rooms) {
      if (!L.walkable()) bad.push(`${name}: no way`)
      for (const k of L.keep) for (const p of L.items) if (!p.soft && p.x0 < k.x1 && p.x1 > k.x0 && p.z0 < k.z1 && p.z1 > k.z0) bad.push(`${name}: ${p.kind} before the door`)
    }
    expect(bad).toEqual([])
  })
  it('stands its lamps on a top, not in the air', () => {
    const bad: string[] = []
    for (const { name, L } of rooms)
      for (const p of L.items.filter((i) => i.kind === 'tablelamp'))
        if (!L.items.some((q) => q !== p && q.marks.some((m) => m.kind === 'top' && Math.abs(m.at[1] - p.y0) < 0.004 && Math.hypot(m.at[0] - p.x, m.at[2] - p.z) < 1))) bad.push(name)
    expect(bad).toEqual([])
  })
})
