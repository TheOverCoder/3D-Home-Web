import { describe, expect, it } from 'vitest'
import { SCENES } from './scenes/all'
import { played } from './scenes/shape'
import { dice } from '../engines/base/dice'
import { acting, LAWS, without, type LawId } from './switch'

// Each scene's claims hold with every law on; each law a claim names, switched off alone, brings that claim down; and no
// mixture of them breaks the reckoning itself.

const NONE = new Set<LawId>()
describe.each(SCENES.map((s) => [s.id, s] as const))('%s', (_, s) => {
  const acts = new Set<LawId>()
  acting(acts, () => played(s))
  const ids = [...acts]
  it('all laws on: everything it claims is so', () => {
    expect(without(NONE, () => played(s)).filter((c) => !c.ok)).toEqual([])
  })
  it('each law it names acts in it, and without that one its claim falls', () => {
    const all = without(NONE, () => played(s))
    const named = [...new Set(all.flatMap((c) => c.needs))]
    expect(named.filter((l) => !acts.has(l))).toEqual([])
    const stands = named.flatMap((l) => {
      const less = without(new Set([l]), () => played(s))
      return less.flatMap((c, k) => (all[k].needs.includes(l) && c.ok ? [`without ${l}: ${c.says} (${c.got})`] : []))
    })
    expect(stands).toEqual([])
  })
  it('another law, which it does not ask, changes nothing in it', () => {
    const say = () => JSON.stringify(played(s))
    const all = say()
    expect(ids.length).toBeGreaterThan(0)
    expect(without(new Set((['branch', 'support', 'effort', 'pace'] as const).filter((l) => !acts.has(l))), say)).toBe(all)
  })
})

it('every law is proved by some scene', () => {
  const named = new Set(SCENES.flatMap((s) => played(s).flatMap((c) => c.needs)))
  expect(LAWS.filter((l) => !named.has(l))).toEqual([])
})
it('any mixture of laws still gives numbers', () => {
  // (each scene with thirty mixtures of what acts in it, half of them off; the whole of a small one)
  const bad: string[] = []
  for (const s of SCENES) {
    const acts = new Set<LawId>()
    acting(acts, () => played(s))
    const ids = [...acts]
    const all = 2 ** ids.length
    const r = dice(5).of(s.id)
    for (let n = 0; n < Math.min(all, 30); n++) {
      const mask = all <= 30 ? n : Math.floor(r() * all)
      const off = new Set(ids.filter((_, k) => (mask >> k) & 1))
      const out = without(off, () => played(s, 30))
      if (out.some((c) => /NaN|Infinity|undefined/.test(c.got))) bad.push(`${s.id} without ${[...off]}: ${out.map((c) => c.got)}`)
    }
  }
  expect(bad).toEqual([])
}, 60000)
