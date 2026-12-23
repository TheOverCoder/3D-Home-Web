import { describe, expect, it } from 'vitest'
import { hash } from './cells'
import { chunkOf, siteIn } from './generate'
import { cellId, forageAt } from './places'

// What the wild country holds, written down before the sights were put in it (./sights.ts): every tree, rock and flower,
// every site and every small thing to pick, near the gate and far out, as one number for each. A new layer or kind may
// come into clear ground; what stands may never move, for players have planted among it.

const sum = (rows: Iterable<string>) => {
  let h = 7
  let n = 0
  for (const r of rows) {
    n++
    for (let k = 0; k < r.length; k++) h = hash(h, r.charCodeAt(k), k, 1)
  }
  return `${n}: ${h}`
}
function* cells(from: number, half: number) {
  for (let i = -half; i < half; i++) for (let j = -half; j < half; j++) yield [from + i, j] as const
}
const FROM = [0, 50_000]

describe('the wild country as it was', () => {
  it('its trees, rocks and flowers', () => {
    const things = (from: number) =>
      sum([...cells(from, 24)].flatMap(([x, z]) => chunkOf('nature', x, z).things.map((t) => `${t.kind} ${t.x.toFixed(3)} ${t.z.toFixed(3)} ${t.turn.toFixed(3)} ${t.scale.toFixed(3)} ${t.hue}`)))
    expect(FROM.map(things)).toMatchInlineSnapshot(`
      [
        "54308: 2121002070",
        "54524: 133925187",
      ]
    `)
  })

  it('its glades, ponds and groves', () => {
    const sites = (from: number) => sum([...cells(from, 20)].flatMap(([x, z]) => siteIn('nature', x, z) ?? []).map((s) => `${s.id} ${s.kind} ${s.x.toFixed(3)} ${s.z.toFixed(3)} ${s.r}`))
    expect(FROM.map(sites)).toMatchInlineSnapshot(`
      [
        "1243: 4279990152",
        "1257: 3744525813",
      ]
    `)
  })

  it('and the small things to pick', () => {
    const picks = (from: number) => sum([...cells(from, 20)].flatMap(([x, z]) => forageAt(cellId(x, z)) ?? []).map((f) => `${f.id} ${f.good} ${f.n} ${f.x.toFixed(3)} ${f.z.toFixed(3)}`))
    expect(FROM.map(picks)).toMatchInlineSnapshot(`
      [
        "331: 499646901",
        "328: 2548115635",
      ]
    `)
  })
})
