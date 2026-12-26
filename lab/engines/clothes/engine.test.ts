import { beforeAll, describe, expect, it } from 'vitest'
import { ready } from '../../people/sdf'
import { readPart } from '../../people/engine/file'
import { middle, SLOTS, type Spec } from '../../people/engine/kit'
import { partFile } from '../../people/engine/making'
import { anyone } from '../../people/engine/dress'
import { PARTS } from '../../people/engine/parts'
import { read, surprise } from '../base/engine'
import { anyMix } from '../base/trial'
import { sew, type Parcel } from './bench'
import engine, { nameOf, specOf } from './engine'
import { LIBRARY } from './library'
import { STYLES } from './rows'

// Any mix of the rows is a garment that can be sewn, and a few of them are: whole, under the ceiling, no number that is none.

beforeAll(() => ready)
let self: ReturnType<typeof middle>
const HEX = /^#[0-9a-f]{6}$/
const wrong = (q: Spec): string[] => {
  const out: string[] = []
  if (!SLOTS.includes(q.slot)) out.push(`slot ${q.slot}`)
  if (q.colors.length !== 3 || q.colors.some((c) => !HEX.test(c))) out.push(`colours ${q.colors.join()}`)
  if (!q.name) out.push('no name')
  if (q.tags?.includes('child') && q.tags.includes('bare')) out.push('a bare one for a child')
  return out
}
const sewn = (q: Spec, coarse = 1): string[] => {
  self ??= middle()
  const made = q.make(self)
  const d = readPart(partFile(q.id, q.slot, made, self, coarse).slice().buffer as ArrayBuffer)
  const out: string[] = []
  if (d.info.tris > engine.most) out.push(`${d.info.tris} triangles`)
  if (d.info.tris < 60) out.push('hardly anything')
  if (![...d.info.lo, ...d.info.size].every(Number.isFinite)) out.push('not a number')
  if (d.info.lo[1] < -0.02 || d.info.lo[1] + d.info.size[1] > (q.slot === 'hat' ? 2.1 : 1.75)) out.push('out of the body')
  for (const f of made.cover) if (!Number.isFinite(f(0.05, 1.2, 0.05))) out.push('a cover that is no number')
  for (const p of made.pieces) if (!d.info.pieces.some((w) => w.name === p.name)) out.push(`${p.name} came to nothing`)
  return out
}

describe('clothes', () => {
  it('any mix is a garment, settled once and for all, and its text brings it back', () => {
    const out: string[] = []
    for (let k = 1; k <= 400; k++) {
      const r = surprise(engine, k)
      for (const [how, v] of [
        [`seed ${k}`, r.values],
        [`mix ${k}`, anyMix(engine, k)],
      ] as const) {
        for (const w of wrong(specOf(v, { style: r.style }))) out.push(`${how}: ${w}`)
        if (JSON.stringify(engine.settle!(v)) !== JSON.stringify(v)) out.push(`${how}: settles twice`)
      }
      if (JSON.stringify(read(engine, JSON.stringify(r))?.values) !== JSON.stringify(r.values)) out.push(`seed ${k}: its text brings another one back`)
    }
    expect(out).toEqual([])
  })
  it('the dice give many different ones, in every style and of every kind', () => {
    const seen = Array.from({ length: 300 }, (_, k) => surprise(engine, k + 1))
    expect(new Set(seen.map((r) => r.style)).size).toBe(STYLES.length)
    expect(new Set(seen.map((r) => r.values.kind)).size).toBe(14)
    expect(new Set(seen.map((r) => nameOf(r.values))).size).toBeGreaterThan(40)
  })
  it('those that are sewn are whole and under their ceiling', () => {
    const out: string[] = []
    for (let k = 1; k <= 9; k++) {
      const [a, b] = [surprise(engine, k * 7).values, anyMix(engine, k * 11)]
      for (const w of sewn(specOf(a))) out.push(`seed ${k * 7}: ${w}`)
      for (const w of sewn(specOf(b), 1.8)) out.push(`mix ${k * 11}: ${w}`)
    }
    expect(out).toEqual([])
  }, 60000)
  it('each kept garment, hat and shoe is worn by someone, and a grown one by no child', () => {
    const cards = new Map(PARTS.map((q) => [q.id, q]))
    const worn = new Set<string>()
    const out: string[] = []
    for (let k = 1; k <= 2000; k++) {
      const w = anyone(cards, k)
      for (const p of Object.values(w.parts)) {
        if (!p) continue
        worn.add(p.id)
        const tags = cards.get(p.id)?.tags ?? []
        if (tags.includes(w.figure.age < 14 ? 'grown' : 'child')) out.push(`${k}: ${p.id} at ${Math.round(w.figure.age)}`)
      }
    }
    expect(out).toEqual([])
    expect(LIBRARY.map((q) => q.id).filter((id) => !worn.has(id))).toEqual([])
  }, 30000)
  it('the tailor sews a draft and the real one, works out what covers it, and leaves an order when a newer one comes', async () => {
    const got: Parcel[] = []
    const give = (p: Parcel) => void got.push(p)
    const rest = () => new Promise<void>((go) => setTimeout(go, 0))
    const values = surprise(engine, 8, { was: { kind: 'top' }, lock: new Set(['kind']) }).values
    const order = { id: 'made-top', slot: 'top' as const, values, draft: true, inner: [], outer: ['cardigan'] }
    const old = sew({ n: 1, ...order }, give, rest)
    await Promise.all([old, sew({ n: 2, ...order }, give, rest)])
    expect(got.map((p) => [p.n, p.done, p.wrong])).toEqual([
      [2, false, undefined],
      [2, true, undefined],
    ])
    expect(got[1].bytes!.byteLength).toBeGreaterThan(got[0].bytes!.byteLength)
    expect(Object.keys(got[1].under!)).toEqual(['cardigan'])
  }, 30000)
})
