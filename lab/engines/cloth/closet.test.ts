import { describe, expect, it } from 'vitest'
import { COLOURS, tasteIn, type Self, type Sex, type Taste } from '../../../src/life/self'
import type { Figure } from '../../people/engine/people'
import { PARTS } from '../../people/engine/parts'
import { clash, type Card } from '../../people/engine/rules'
import { dice } from '../base/dice'
import { closetOf, NEEDS, outfitFor } from './closet'
import { calledOf, strong } from './colour'
import { anyone } from '../../people/engine/dress'
import { breaksOn, fitOf, isShort } from './ease'
import { dress, ofOther, OCCASIONS, wordsOf, WORN, type Ask } from './outfit'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const body = (is: Sex, more: Partial<Figure> = {}): Figure => ({ height: is === 'man' ? 1.78 : 1.66, age: 32, frame: is === 'man' ? 0.95 : 0.05, weight: 0, muscle: 0, ...more })
const self = (is: Sex): Self => ({ born: is, is, turned: 0 })
const askOf = (f: Figure, is: Sex, taste?: Taste): Ask => ({ figure: f, skin: '#dba37c', hair: '#2a1c14', is, taste })
type Parts = ReturnType<typeof dress>['parts']
const on = (p: Parts) => Object.values(p).map((w) => cards.get(w.id)!)
/** So many outfits of people with this body, each with a taste of their own. */
const many = (n: number, is: Sex, more: Partial<Figure>, hand?: Partial<Taste>) =>
  Array.from({ length: n }, (_, k) => {
    const f = body(is, { ...more, age: more.age ?? 18 + ((k * 7) % 60) })
    const taste = tasteIn(k, f, self(is), hand)
    return { taste, ...dress(cards, k * 13 + 5, askOf(f, is, taste)) }
  })
const share = <T>(l: readonly T[], is: (v: T) => boolean) => l.filter(is).length / l.length
const topOf = (p: Parts) => cards.get(p.top!.id)!
const first = (p: Parts) => (p.over && !cards.get(p.over.id)!.tags?.includes('bib') ? p.over : p.top!)

describe('somebody with a taste', () => {
  it('without one is dressed to the thread as before there were tastes', () => {
    // (every outfit of these as one number. Changed on purpose, a garment, a look, a set of colours: write the new one)
    let h = 7
    for (let k = 1; k <= 300; k++) {
      const f = body(k % 2 ? 'man' : 'woman', { age: 7 + (k % 70), weight: ((k % 5) - 2) / 2 })
      const { is: _, ...ask } = askOf(f, 'man')
      for (const c of JSON.stringify(dress(cards, k, { ...ask, style: k % 3 ? undefined : OCCASIONS[k % OCCASIONS.length].id }))) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0
    }
    expect(h).toBe(-1351891061)
  })
  it('goes tight as often as a body leans, and never into what breaks on it', () => {
    for (const [is, more, want] of [
      ['man', { muscle: 1 }, 0.85],
      ['woman', { muscle: 1 }, 0.85],
      ['man', {}, 0.35],
      ['woman', { weight: 1 }, 0.15],
    ] as const) {
      // (in clothes of their own: of the other's tops hardly one is cut tight)
      const all = many(500, is, more, { crossed: 0 })
      expect(Math.abs(share(all, (q) => fitOf(topOf(q.parts)) === 'tight') - want), `${is} ${want}`).toBeLessThan(0.06)
      expect(all.flatMap((q) => on(q.parts)).filter((c) => breaksOn(c, body(is, more)) || wordsOf(c).has('shirtless'))).toEqual([])
    }
  })
  it('is always tight on who always is, wherever they go: summer, winter or bed', () => {
    for (const is of ['man', 'woman'] as const)
      expect(many(300, is, { muscle: 1 }, { tight: 1, crossed: 0 }).filter((q) => fitOf(topOf(q.parts)) !== 'tight').map((q) => `${q.style} ${q.parts.top!.id}`)).toEqual([]) // prettier-ignore
  })
  it('wears a thing of the other one now and then, a skirt on a man too, and everything still goes together', () => {
    const his = many(600, 'man', {}, { crossed: 0.3, mark: null })
    const worn = his.filter((q) => on(q.parts).some((c) => ofOther(c, 'man')))
    expect(Math.abs(worn.length / his.length - 0.3)).toBeLessThan(0.05)
    expect(worn.some((q) => cards.get(q.parts.bottom?.id ?? '')?.tags?.includes('skirt'))).toBe(true)
    expect(many(300, 'man', {}, { crossed: 0, mark: null }).filter((q) => on(q.parts).some((c) => ofOther(c, 'man')))).toEqual([])
    const hers = many(300, 'woman', {}, { crossed: 1, mark: null })
    expect(share(hers, (q) => on(q.parts).some((c) => ofOther(c, 'woman')))).toBeGreaterThan(0.9)
    for (const { parts } of [...his, ...hers]) {
      const l = on(parts)
      expect(l.flatMap((a) => l.filter((b) => a !== b && clash(a, b)).map((b) => `${a.id} with ${b.id}`))).toEqual([])
      for (const s of ['top', 'bottom'] as const) expect(l.some((c) => c.slot === s || c.instead?.includes(s))).toBe(true)
    }
  })
  it('keeps to a colour on its share of days; who keeps to it always wears nothing else that is strong', () => {
    for (const { id } of COLOURS) {
      const all = many(60, 'woman', {}, { colour: { id, often: 0.97 } })
      expect(
        share(all, (q) => calledOf(first(q.parts).colors![0]!) === id),
        id,
      ).toBeGreaterThan(0.88)
      for (const { parts } of all) for (const s of ['top', 'bottom', 'over'] as const) if (parts[s]) expect(strong(parts[s].colors![0]!), id).toBeLessThan(0.23)
    }
    const some = share(many(500, 'man', {}, { colour: { id: 'purple', often: 0.4 } }), (q) => calledOf(first(q.parts).colors![0]!) === 'purple')
    expect(Math.abs(some - 0.4)).toBeLessThan(0.06)
  })
  it('a mess is worn out and unmatched, a neat one pressed', () => {
    const wear = (neat: number) => many(300, 'man', {}, { neat, surprise: 0 }).reduce((n, q) => n + (q.parts.top?.cloth?.wear ?? 0), 0) / 300
    expect(wear(0)).toBeGreaterThan(0.3)
    expect(wear(1)).toBeLessThan(0.05)
    // (and it reaches whoever is made of a number)
    const made = (neat: number) =>
      Array.from({ length: 12 }, (_, k) => anyone(cards, k, undefined, {}, { fixed: body('man'), is: 'man', taste: tasteIn(k, body('man'), self('man'), { neat }) })).filter((w) => !w.parts.beard)
    expect(Math.min(...made(0).map((w) => w.stubble!))).toBeGreaterThan(0.4)
    expect(Math.max(...made(1).map((w) => w.stubble!))).toBeLessThan(0.1)
  })
})

describe('a closet', () => {
  const people = Array.from({ length: 40 }, (_, k) => {
    const is: Sex = k % 2 ? 'man' : 'woman'
    const figure = body(is, { age: [8, 25, 40, 72][k % 4], weight: ((k % 5) - 2) / 2, muscle: ((k % 3) - 1) * 0.8 })
    const w = { figure, skin: '#dba37c', hair: '#2a1c14', parts: k % 8 === 2 ? { hat: { id: 'hijab' } } : { hair: { id: 'short' } } }
    return { k, is, w, closet: closetOf(cards, w, k, tasteIn(k, figure, self(is)), { is }) }
  })
  it('has whole clothes for all that a day asks, the same for the same number, few of them alike', () => {
    for (const { k, is, w, closet } of people) {
      expect(closetOf(cards, w, k, closet.taste, { is })).toEqual(closet)
      expect(closet.outfits.length === 7 || closet.outfits.length === 8).toBe(true)
      for (const n of NEEDS) expect(closet.outfits.some((q) => q.for === n), n).toBe(true) // prettier-ignore
      for (const { for: what, parts } of closet.outfits) {
        const l = on(parts)
        const said = `${k} ${what}: ${l.map((c) => c.id).join(' ')}`
        for (const a of l) for (const b of l) if (a !== b && WORN.includes(a.slot) && WORN.includes(b.slot)) expect(clash(a, b), said).toBeNull()
        for (const s of ['top', 'bottom'] as const) expect(l.some((c) => c.slot === s || c.instead?.includes(s)), said).toBe(true) // prettier-ignore
        if (w.figure.age < 14) expect(l.some((c) => wordsOf(c).has('grown')), said).toBe(false) // prettier-ignore
      }
      expect(closet.outfits.find((q) => q.for === 'robe')!.parts.over!.id).toBe('bath-robe')
      // (a coat against the cold, and no bath robe in the street)
      const cold = cards.get(closet.outfits.find((q) => q.for === 'cold')!.parts.over?.id ?? '')
      expect(cold && ['winter', 'coat'].some((t) => wordsOf(cold).has(t)), String(k)).toBe(true)
      expect(closet.outfits.filter((q) => q.parts.over?.id === 'bath-robe').map((q) => q.for)).toEqual(['robe'])
    }
  })
  it('keeps a headscarf on in every one but for sleep, and nothing short under it', () => {
    const covered = people.filter((q) => q.w.parts.hat)
    expect(covered.length).toBeGreaterThan(3)
    for (const { closet } of covered)
      for (const { for: what, parts } of closet.outfits) {
        expect(parts.hat?.id === 'hijab', what).toBe(what !== 'sleep')
        expect(!!parts.hair, what).toBe(what === 'sleep')
        if (what !== 'sleep' && what !== 'robe') expect(on(parts).filter(isShort)).toEqual([])
      }
  })
  it('has what is always on them in all of them, the very same', () => {
    for (const mark of ['hat', 'neck', 'glasses', 'jewel'] as const) {
      const f = body('man')
      const { outfits } = closetOf(cards, { figure: f, skin: '#dba37c', hair: '#2a1c14', parts: {} }, 5, tasteIn(5, f, self('man'), { mark }), { is: 'man' })
      const day = outfits.filter((q) => q.for !== 'sleep' && q.for !== 'robe').map((q) => q.parts[mark])
      expect(day[0], mark).toBeTruthy()
      expect(new Set(day.map((q) => JSON.stringify(q))).size, mark).toBe(1)
    }
  })
  it('gives what is asked for, now and then what nobody expects, and never that at work, at sport, by night or in the cold', () => {
    const { closet } = people[1]
    const got = (what: Parameters<typeof outfitFor>[1]) => Array.from({ length: 400 }, (_, k) => outfitFor({ ...closet, taste: { ...closet.taste, surprise: 0.2, style: null } }, what, dice(k)).for)
    for (const what of ['sleep', 'robe', 'cold', 'work', 'sport'] as const) expect(new Set(got(what))).toEqual(new Set([what]))
    expect(new Set(got('rain'))).toEqual(new Set(['cold']))
    expect(share(got('plain'), (q) => q === 'plain')).toBeCloseTo(0.8, 1)
    expect(got('party').some((q) => q === 'sleep' || q === 'robe')).toBe(false)
  })
})
