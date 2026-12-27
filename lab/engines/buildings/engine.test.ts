import { expect, it } from 'vitest'
import { hex } from './mesh'
import { dice } from '../base/dice'
import { settled, surprise } from '../base/engine'
import { thingTris } from '../base/thing'
import { anyMix, trial } from '../base/trial'
import { usual, type Values } from '../base/rows'
import buildings, { grow } from './engine'
import type { House } from './house'
import { stand } from './kinds'
import { grow as growLine, lines } from './line'
import { grow as growYard, KINDS, yard } from './yard'

it('makes a whole building under its ceiling out of any mix', () => expect(trial(buildings, 14)).toEqual([]))
it('makes a whole fence, wall, path or bridge out of any mix', () => expect(trial(lines, 20)).toEqual([]))
it('makes a whole thing for the yard out of any mix', () => expect(trial(yard, 40)).toEqual([]))

/** One of every kind of building, with all that shows somebody lives there. */
const kinds = buildings.rows.flatMap((r) => (r.key === 'kind' && r.kind === 'choice' ? r.options.map(([k]) => k) : []))
const oneOf = (kind: string) => settled(buildings, { ...usual(buildings.rows), kind, lived: 1, sun: true })

it('makes every kind of building there is, with a way in from the ground', () => {
  expect(kinds.length).toBeGreaterThan(24)
  for (const kind of kinds) {
    const t = buildings.make(oneOf(kind), 5)
    expect(thingTris(t), kind).toBeLessThan(buildings.most)
    expect(
      t.marks?.some((m) => m.kind === 'door' && m.at[1] < 0.02),
      kind,
    ).toBe(true)
  }
})
it('makes every look of every thing for the yard, its marks within reach of it', () => {
  for (const [kind, { forms }] of Object.entries(KINDS))
    for (let form = 1; form <= forms; form++) {
      const v = settled(yard, { ...usual(yard.rows), kind, form })
      expect(v.form, kind).toBe(form)
      const t = yard.make(v, form)
      const n = thingTris(t)
      expect(n, `${kind} ${form}`).toBeGreaterThan(40)
      expect(n, `${kind} ${form}`).toBeLessThanOrEqual(yard.most)
      for (const m of t.marks ?? []) for (const a of [0, 2]) expect(Math.abs(m.at[a]), `${kind} ${form}: ${m.kind}`).toBeLessThan(t.size[a] + 0.8)
    }
})
it('from afar keeps the size, the doors and what one bumps into, with much less in it', () => {
  const sum = { near: 0, far: 0 }
  for (let k = 1; k < 13; k++) {
    const v = surprise(buildings, k).values
    const [t, q] = [buildings.make(v, k), grow(v, k, 0.3)]
    expect([q.size, q.marks, q.solids], `seed ${k}`).toEqual([t.size, t.marks, t.solids])
    sum.near += thingTris(t)
    sum.far += thingTris(q)
  }
  expect(sum.far / sum.near).toBeLessThan(0.42)
  for (const [e, far] of [
    [yard, growYard],
    [lines, growLine],
  ] as const)
    // prettier-ignore
    for (let k = 1; k < 13; k++) {
      const v = surprise(e, k).values
      const [t, q] = [e.make(v, k), far(v, k, 0.3)]
      expect(thingTris(q), `${e.id} ${k}`).toBeLessThanOrEqual(thingTris(t))
      for (const a of [0, 1, 2]) expect(Math.abs(q.size[a] - t.size[a]), `${e.id} ${k}`).toBeLessThan(0.25)
    }
})

/** Buildings of all sorts as they stand, before they lean. */
const some = (n: number): [string, Values, House][] =>
  Array.from({ length: n }, (_, k) => k + 200)
    .flatMap((k): [string, Values][] => [
      [`seed ${k}`, surprise(buildings, k).values],
      [`mix ${k}`, anyMix(buildings, k)],
    ])
    .map(([name, v]) => [name, v, stand(v, dice(7), [{ wall: hex('#ffffff'), door: hex('#aa3322'), accent: hex('#2266aa') }], 0)])

it('sets windows apart from corners, eaves and one another, in line from floor to floor, and doors on their steps', () => {
  const bad: string[] = []
  let [windows, doors] = [0, 0]
  for (const [name, v, h] of some(26)) {
    const said = (s: string) => bad.push(`${name} (${v.kind}): ${s}`)
    for (const b of h.list)
      for (let w = 0; w < b.sides.length; w++) {
        const holes = b.cuts.filter((c) => c.side === w).map((c) => c.o)
        for (const [i, o] of holes.entries()) {
          if (o.kind === 'win') windows++
          const half = (b.jetty && o.floor > 0 ? b.upperSides : b.sides)[w].half
          if (o.u0 < -half + 0.05 || o.u1 > half - 0.05) said(`a ${o.kind} cuts a corner`)
          if (o.v0 < b.foot - 1e-6 || o.v1 > b.top - 0.02) said(`a ${o.kind} leaves its wall`)
          for (const q of holes.slice(i + 1)) {
            if (o.u0 < q.u1 + 0.05 && o.u1 > q.u0 - 0.05 && o.v0 < q.v1 + 0.05 && o.v1 > q.v0 - 0.05) said(`a ${o.kind} cuts a ${q.kind}`)
            // (the way out to a balcony is a window down to its floor)
            const out = [o, q].some((c) => c.kind !== 'win' || c.v0 < b.base + c.floor * b.fh + 0.3)
            if (out) continue
            // (one over the other: the same middle, or well aside)
            const off = Math.abs(o.u0 + o.u1 - q.u0 - q.u1) / 2
            if (o.floor === q.floor ? Math.abs(o.v0 - q.v0) > 1e-6 : off > 0.002 && off < 0.3) said(`windows out of line by ${off.toFixed(2)}`)
          }
          if (o.kind !== 'door' && o.kind !== 'barn') continue
          doors++
          if (Math.abs(o.v0 - b.base) > 1e-6) said('a door off its floor')
          // something to stand on right before it, as high as its foot
          // (a castle's bridge slopes from its sill)
          if (b.base < 0.03 || v.kind === 'castle') continue
          const { o: at, u, n } = b.sides[w].f
          const stands = Object.values(h.put).some(({ p }) => {
            for (let k = 0; k < p.length; k += 3) {
              const [x, z] = [p[k] - at[0], p[k + 2] - at[2]]
              const [along, out] = [x * u[0] + z * u[2], x * n[0] + z * n[2]]
              if (Math.abs(p[k + 1] - b.base) < 0.06 && out > 0.2 && out < 4 && Math.abs(along - (o.u0 + o.u1) / 2) < b.hw + b.hd + 1) return true
            }
            return false
          })
          if (!stands && o.kind === 'door') said(`nothing to stand on before the door, ${b.base.toFixed(2)} up`)
        }
      }
  }
  expect(bad).toEqual([])
  expect(windows).toBeGreaterThan(200)
  expect(doors).toBeGreaterThan(30)
})
it('gives every building a way in, and a gate only where the fence has room for one', () => {
  for (let k = 1; k < 25; k++) {
    const r = surprise(buildings, k)
    const t = buildings.make(r.values, k)
    expect(
      t.marks?.some((m) => m.kind === 'door' && m.at[1] < 0.02),
      `seed ${k}`,
    ).toBe(true)
    const q = anyMix(lines, k)
    expect(lines.make(q, k).marks?.some((m) => m.kind === 'door') ?? false, `line ${k}`).toBe(
      q.gate !== 'none' && ['picket', 'rails', 'ranch', 'wattle', 'palisade', 'rope', 'iron', 'dry', 'brick', 'plaster', 'hedge'].includes(q.kind as string),
    )
  }
})
it('starts and ends a line on the ground at both ends of its length', () => {
  for (let k = 1; k < 40; k++) {
    const v = anyMix(lines, k)
    const p = Object.values(lines.make(v, k).parts).flatMap((q) => Array.from({ length: q.shape.p.length / 3 }, (_, i) => q.shape.p[i * 3]))
    // (a stone may stand a little short of it, a post or an arc's end a little over)
    const [a, b, half] = [Math.min(...p), Math.max(...p), (v.long as number) / 2]
    expect(-a / half, `line ${k} ${v.kind}`).toBeGreaterThan(0.6)
    expect(b / half, `line ${k} ${v.kind}`).toBeGreaterThan(0.6)
  }
})
