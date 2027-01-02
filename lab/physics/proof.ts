import { describe, expect, it } from 'vitest'
import { dice } from '../engines/base/dice'
import { played, type Scene } from './scenes/shape'
import { acting, under, without, type LawId } from './switch'

// What every scene owes, asked of a list of them (each test file takes a part, so they run beside one another): its claims hold
// with every law on, each law a claim names brings that claim down when it alone is off, two off at once hide nothing but what
// is written here, and no mixture of laws, weak, strong or off, breaks the reckoning itself.

const NONE = new Set<LawId>()
const asks = (s: Scene, strong: Set<LawId> | null = null) => {
  const acts = new Set<LawId>()
  acting(acts, () => played(s), strong)
  return acts
}
// Two laws off at once: whatever a claim cannot do without, it still cannot, but where the second takes away the very thing that the
// first was needed for. Each such pair, with why; any other is a law that acts in a way nobody meant.
const HIDES: Record<string, string> = {
  'fast steps+turn': 'it does not spin, and so no end of it goes faster than its middle',
  'fall soft+blow': 'the cushion is hard, and no fall breaks anything',
  'fall soft+strength': 'the cushion is hard, and nothing can break',
  'slope inertia+grip': 'nothing goes on by itself, so what has no hold stays too',
  'slope gravity+contact': 'nothing pulls it down',
  'slope gravity+grip': 'nothing pulls it down',
  'rope gravity+length': 'nothing pulls at it',
  'person gravity+contact': 'it never comes down to them',
  'hair gravity+inertia': 'it never swung',
  'hair inertia+air': 'it never swung',
  'hair air+wind': 'it swings on from her own stop, to the side the wind would blow',
  'skirt gravity+contact': 'nothing presses it down into the legs',
  'load effort+inertia': 'she goes as fast as without it, and her long steps shake it',
  'load length+volume': 'it shrinks, and then no seam is drawn',
  'load soft+volume': 'what is hard keeps its shape, and so its room',
  'load gravity+contact': 'nothing under it holds it back, and it swings through them',
  'load gravity+inertia': 'it is put where its spring has it, a step at a time',
  'load gravity+length': 'its seams give, and it sinks by what fills it',
  'load soft+length': 'what is hard draws no seam',
  'load gravity+volume': 'it shrinks towards its middle',
  'skirt first+rest': 'the hand is in the leg, and so on the cloth there',
  'skirt first+inertia': 'the hand is in the cloth, and takes it on with her',
  'skirt length+contact': 'it stretches away from the legs',
}

const hides = (id: string, [a, b]: readonly string[]) => HIDES[`${id} ${a}+${b}`] ?? HIDES[`${id} ${b}+${a}`]

/** `night`: the night's own number, for what is too much to try whole. */
export function proves(scenes: readonly Scene[], night = Number(process.env.FC_SEED ?? 3)) {
  describe.each(scenes.map((s) => [s.id, s] as const))('%s', (id, s) => {
    it('all laws on: everything it claims is so, and each law it names is missed when it is off', () => {
      const acts = asks(s)
      const all = without(NONE, () => played(s))
      expect(all.filter((c) => !c.ok)).toEqual([])
      const named = [...new Set(all.flatMap((c) => c.needs))]
      expect(named.filter((l) => !acts.has(l))).toEqual([])
      const stands = named.flatMap((l) => {
        const less = without(new Set([l]), () => played(s))
        return less.flatMap((c, k) => (all[k].needs.includes(l) && c.ok ? [`without ${l}: ${c.says} (${c.got})`] : []))
      })
      expect(stands).toEqual([])
      // (and a law it does not ask changes nothing in it)
      const others = (['branch', 'support', 'effort', 'pace'] as const).filter((l) => !acts.has(l))
      expect(JSON.stringify(without(others, () => played(s)))).toBe(JSON.stringify(all))
    }, 60000)
    // (of a family the first alone: the others are the same laws in other conditions)
    it.skipIf(s.of && s.of !== id)(
      'with two laws off, each of them is still missed',
      () => {
        const l = [...asks(s)]
        const all = l.flatMap((a, k) => l.slice(k + 1).map((b) => [a, b] as const))
        // (a dressed one is slow to play: some pairs of it, others in each night's run by its own number)
        const r = dice(night).of(id)
        const pairs = all.length > 20 && 'cast' in s ? Array.from({ length: 9 }, () => r.pick(all)) : all
        const odd = pairs.flatMap((p) => {
          const off = new Set(p)
          return without(off, () => played(s)).flatMap((c) => (c.ok && c.needs.some((q) => off.has(q)) && !hides(id, p) ? [`${p.join('+')}: ${c.says} (${c.got})`] : []))
        })
        expect(odd).toEqual([])
      },
      60000,
    )
    it('any mixture of laws, weak, strong or off, still gives numbers', () => {
      const strong = new Set<LawId>()
      const ids = [...asks(s, strong)]
      const bad: string[] = []
      const r = dice(5).of(id)
      for (let n = 0; n < (s.of && s.of !== id ? 6 : 16); n++) {
        const mix = new Map(ids.flatMap((l) => (r() < 0.35 ? [[l, 0] as const] : strong.has(l) && r() < 0.5 ? [[l, r.pick([0.2, 0.5, 2, 3])] as const] : [])))
        const out = under(mix, () => played(s, 30))
        if (out.some((c) => /NaN|Infinity|undefined/.test(c.got))) bad.push(`${[...mix].map((q) => q.join(' ')).join(', ')}: ${out.map((c) => c.got).join(', ')}`)
      }
      expect(bad).toEqual([])
    }, 60000)
  })
}
