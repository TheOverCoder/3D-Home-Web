import { describe, expect, it } from 'vitest'
import { SCENES } from './scenes/all'
import { HAND, SKIRT } from './scenes/body'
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
// Two laws off at once: whatever a claim cannot do without, it still cannot, but where the second takes away the very thing that the
// first was needed for. Each such pair, with why; any other is a law that acts in a way nobody meant.
const HIDES: Record<string, string> = {
  'fall soft+blow': 'the cushion is hard, and no fall breaks anything',
  'fall soft+strength': 'the cushion is hard, and nothing can break',
  'person soft+blow': 'the shoulder is hard, and no fall breaks anything',
  'person soft+strength': 'the shoulder is hard, and nothing can break',
  'share gravity+inertia': 'nothing ever moves',
  'share inertia+contact': 'nothing goes on by itself',
  'share inertia+grip': 'nothing goes on by itself',
  'hair gravity+inertia': 'it never swung',
  'hair inertia+air': 'it never swung',
  'hair air+wind': 'it swings on from her own stop, to the side the wind would blow',
  'skirt gravity+contact': 'nothing presses it down into the legs',
  'skirt length+contact': 'it stretches away from the legs',
}
it.each(SCENES.map((s) => [s.id, s] as const))(
  '%s: with two laws off, each of them is still missed',
  (id, s) => {
    const acts = new Set<LawId>()
    acting(acts, () => played(s))
    const l = [...acts]
    const all = l.flatMap((a, k) => l.slice(k + 1).map((b) => [a, b] as const))
    // (a dressed one is slow to play: some pairs of it, others in each night's run by its own number)
    const r = dice(Number(process.env.FC_SEED ?? 3)).of(id)
    const pairs = all.length > 20 && 'cast' in s ? Array.from({ length: 9 }, () => r.pick(all)) : all
    const odd = pairs.flatMap((p) => {
      const off = new Set(p)
      return without(off, () => played(s)).flatMap((c) => (c.ok && c.needs.some((q) => off.has(q)) && !HIDES[`${id} ${p.join('+')}`] ? [`${p.join('+')}: ${c.says} (${c.got})`] : []))
    })
    expect(odd).toEqual([])
  },
  60000,
)
it.each([['child'], ['slim'], ['heavy']] as const)('a hand on the skirt of a %s body: it rests on the leg, and the cloth stays between them', (body) => {
  expect(without(NONE, () => played(HAND.on(body))).filter((c) => !c.ok)).toEqual([])
  expect(without(NONE, () => played(SKIRT.on(body))).filter((c) => !c.ok)).toEqual([])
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
      if (out.some((c) => /NaN|Infinity|undefined/.test(c.got))) bad.push(`${s.id} without ${[...off].join('+')}: ${out.map((c) => c.got).join(', ')}`)
    }
  }
  expect(bad).toEqual([])
}, 60000)
