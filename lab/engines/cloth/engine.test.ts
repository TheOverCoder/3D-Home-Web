import { Matrix4 } from 'three'
import { describe, expect, it } from 'vitest'
import { STITCHES } from '../../people/draw'
import { anyone } from '../../people/engine/dress'
import { SKINS } from '../../people/engine/looks'
import { PARTS } from '../../people/engine/parts'
import type { Worn } from '../../people/engine/recipe'
import { clash, type Card } from '../../people/engine/rules'
import { KIND } from '../../people/piece'
import { dice } from '../base/dice'
import { read, surprise } from '../base/engine'
import { fit } from '../base/rows'
import { anyMix } from '../base/trial'
import { hexOf, hues, jitter, lch, light, PALETTES, ROLES, strong, unlike } from './colour'
import cloth, { familyOf, readCloth, THREADS } from './engine'
import { isShort } from './ease'
import { dress, OCCASIONS, unlikeness, wordsOf, WORN, type Ask } from './outfit'
import { ALL_ROUND, CLOTH_KINDS, clothOf, EDGES, pictures, steps, STEPS } from './patterns'
import { drawingOf, LAYERS, MADE, PAINTS, PLACE_NAMES, PRINT_NAMES, PRINT_SIDE, printBytes, readPrint, seenOn, SIZES, want } from './prints'
import { LOOKS } from './looks'
import { cover, curtain, cushion, rug, tablecloth, together } from './thing'
import type { Fabric } from './swatch'

const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
const HEX = /^#[0-9a-f]{6}$/
const wrongCloth = (q: Pick<Worn, 'kind' | 'colors' | 'cloth'>) => {
  const out: string[] = []
  if (q.kind && !clothOf(q.kind)) out.push(`no cloth ${q.kind}`)
  for (const c of [...(q.colors ?? []), q.cloth?.third, q.cloth?.thread]) if (c && !HEX.test(c)) out.push(`colour ${c}`)
  if (q.cloth && JSON.stringify(readCloth(q.cloth)) !== JSON.stringify(readCloth(readCloth(q.cloth)))) out.push('its words do not stay')
  if (q.cloth?.stitch && !Object.hasOwn(STITCHES, q.cloth.stitch)) out.push(`no stitch ${q.cloth.stitch}`)
  if (clothOf(q.kind)?.loud && q.kind !== 'sequins' && unlike(q.colors![0]!, q.colors![1]!) < 0.12) out.push(`${q.kind} is not seen on its cloth`)
  return out
}

describe('cloths', () => {
  it('have a number each, a place in a family, and whole repeats', () => {
    const numbers = CLOTH_KINDS.map((k) => KIND[k])
    expect(new Set(numbers).size).toBe(numbers.length)
    expect(CLOTH_KINDS.filter((k) => !familyOf(k))).toEqual([])
    expect(Object.values(KIND).slice(0, 16)).toEqual([...Array(16).keys()])
    expect(steps('g18 a4 b2/')).toHaveLength(STEPS)
    for (const k of CLOTH_KINDS) for (const s of clothOf(k)!.sizes ?? []) expect(s, k).toBeGreaterThanOrEqual(0.25)
    const p = pictures()
    expect(p.rows.every(Number.isFinite)).toBe(true)
  })
  it('have threads the material knows', () => {
    for (const k of [...Object.keys(THREADS), ...Object.keys(EDGES)]) expect(STITCHES, k).toHaveProperty(k)
  })
})

describe('colours', () => {
  it('go to and fro, and stay their hue when they are too strong for a screen', () => {
    const d = dice(3)
    for (let k = 0; k < 200; k++) {
      const h = `#${Math.floor(d() * 0xffffff).toString(16).padStart(6, '0')}` // prettier-ignore
      expect(unlike(hexOf(lch(h)), h)).toBeLessThan(0.006)
    }
    expect(hues(lch(hexOf([0.6, 0.4, 140]))[2], 140)).toBeLessThan(8)
    expect(unlike('#000000', '#ffffff')).toBeCloseTo(1, 2)
  })
  it('come in sets for every place, each colour in its part', () => {
    expect(PALETTES.length).toBeGreaterThanOrEqual(60)
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(PALETTES.length)
    for (const o of OCCASIONS) expect(PALETTES.filter((p) => p.tags.includes(o.id)).length, o.id).toBeGreaterThan(7)
    for (const p of PALETTES) {
      for (const r of ROLES) expect(p[r], p.id).toMatch(HEX)
      expect(light(p.neutral), p.id).toBeGreaterThan(0.8)
      expect(unlike(p.main, p.second), p.id).toBeGreaterThan(0.08)
    }
    const d = dice(1)
    for (let k = 0; k < 100; k++) expect(unlike(jitter('#b5483a', d), '#b5483a')).toBeLessThan(0.07)
  })
})

describe('the cloth engine', () => {
  it('makes a cloth that can be worn out of any mix, the same one twice, and it goes to text and back', () => {
    for (let k = 1; k < 300; k++) {
      const r = surprise(cloth, k)
      for (const v of [r.values, anyMix(cloth, k)]) {
        const q: Fabric = cloth.make(v, k)
        expect(wrongCloth(q), JSON.stringify(q)).toEqual([])
        expect(cloth.make(v, k)).toEqual(q)
      }
      expect(read(cloth, JSON.stringify(r))?.values).toEqual(r.values)
    }
  })
  it('has styles that say only what a row can hold', () => {
    expect(cloth.styles.length).toBeGreaterThanOrEqual(14)
    for (const s of cloth.styles)
      for (const [k, w] of Object.entries(s.set)) {
        const r = cloth.rows.find((q) => q.key === k)!
        expect(r, `${s.id} ${k}`).toBeTruthy()
        const l = typeof w === 'object' ? ('any' in w ? w.any : [w.from, w.to]) : [w]
        for (const v of l) expect(fit(r, v), `${s.id} ${k}`).toBe(v)
      }
  })
  it('lets no junk into a recipe', () => {
    expect(readCloth({ scale: 99, turn: NaN, third: 'red', stitch: 'constructor', wear: -4, thread: '#a0b0c0' })).toEqual({ scale: 3.9, wear: 0, thread: '#a0b0c0' })
    expect(readCloth('x')).toBeUndefined()
  })
})

describe('prints', () => {
  it('go into the bytes the material reads and each has a number of its own', () => {
    const all = PRINT_NAMES.flatMap((of) => PLACE_NAMES.map((at) => printBytes({ of, at })[0]))
    expect(new Set(all).size).toBe(all.length)
    // (sixteen bits hold the cloth's number and the print's)
    expect(Math.max(...all) + Math.max(...Object.values(KIND))).toBeLessThan(65536)
    expect(Math.max(...Object.values(KIND))).toBeLessThan(128)
    expect(printBytes(undefined)).toEqual([0, 0])
    expect(Math.max(...SIZES.flatMap((_v, size) => MADE.flatMap((as) => PAINTS.map((ink) => printBytes({ of: 'hen', at: 'chest', size: size as 0, as, in: ink })[1]))))).toBe(127)
    expect(Math.max(...Object.values(STITCHES))).toBeLessThan(64)
  })
  it('are drawn, each inside its square', () => {
    const out = new Uint8Array(PRINT_SIDE * PRINT_SIDE * 4 * LAYERS)
    const had = new Set<number>()
    for (const [k, n] of PRINT_NAMES.entries()) {
      expect(want(out, had, k)).toBe(true)
      expect(want(out, had, k)).toBe(false)
      const at = (x: number, y: number, a: number) => out[(k * PRINT_SIDE * PRINT_SIDE + y * PRINT_SIDE + x) * 4 + a]
      const edge = Array.from({ length: PRINT_SIDE }, (_v, i) =>
        drawingOf(n).round ? [at(i, 0, 0), at(i, PRINT_SIDE - 1, 0)] : [at(i, 0, 0), at(i, PRINT_SIDE - 1, 0), at(0, i, 0), at(PRINT_SIDE - 1, i, 0)],
      ).flat()
      expect(Math.max(...edge), n).toBeLessThan(128)
      expect(out.subarray(k * PRINT_SIDE * PRINT_SIDE * 4, (k + 1) * PRINT_SIDE * PRINT_SIDE * 4).filter((v) => v > 128).length, n).toBeGreaterThan(600)
    }
  })
  it('are read out of a recipe mended, and are seen on their cloth', () => {
    expect(readPrint({ of: 'hen', at: 'chest', size: 9, as: 'constructor', in: 'own' })).toEqual({ of: 'hen', at: 'chest' })
    expect(readPrint({ of: 'toString', at: 'chest' })).toBeUndefined()
    expect(readCloth({ print: { of: 'hen', at: 'back', size: 2 } })).toEqual({ print: { of: 'hen', at: 'back', size: 2 } })
    expect(seenOn({ of: 'hen', at: 'chest' }, '#fbf3e2', false).as).toBe('patch')
    expect(seenOn({ of: 'hen', at: 'chest', as: 'knit' }, '#2f4a5f', false).as).toBeUndefined()
  })
})

describe('an outfit', () => {
  it('has no gloves that look like hands of another skin', () => {
    // (between two skins of the list too)
    const skins = SKINS.flatMap((q, k) => [q, ...(SKINS[k + 1] ? [hexOf([0, 1, 2].map((i) => (lch(q)[i] + lch(SKINS[k + 1])[i]) / 2) as [number, number, number])] : [])])
    const near = (c: string) => Math.min(...skins.map((q) => unlike(c, q)))
    let n = 0
    for (let k = 1; k <= 900; k++) {
      const g = dress(cards, k, askOf(k)).parts.hands
      if (!g) continue
      n++
      expect(near(g.colors![0]!), `${k}: ${g.colors![0]}`).toBeGreaterThan(0.07)
    }
    expect(n).toBeGreaterThan(60)
    for (const c of PARTS.filter((q) => q.slot === 'hands')) expect(near(c.colors[0]), c.id).toBeGreaterThan(0.07)
  })
  it('has looks of garments and cloths there are', () => {
    for (const [id, l] of Object.entries(LOOKS))
      for (const q of l)
        for (const k of Object.values(q.cloth ?? {})
          .join(' ')
          .split(' '))
          if (k) expect(CLOTH_KINDS, `${id}: ${k}`).toContain(k)
    for (const o of OCCASIONS) expect(LOOKS[o.id] ?? o.id === 'sleep', o.id).toBeTruthy()
  })
  const askOf = (k: number, style?: string): Ask => {
    const w = anyone(cards, k)
    return { figure: w.figure, skin: w.skin, hair: w.hair, was: w.parts, style }
  }
  const loudest = (w?: Worn) => clothOf(w?.kind)?.loud ?? 0
  /** what a stylist would send back */
  const wrong = (cardsHere: Map<string, Card>, k: number, style?: string) => {
    const ask = askOf(k, style)
    if (cardsHere !== cards) ask.was = undefined
    const { parts, style: where } = dress(cardsHere, k, ask)
    const out: string[] = []
    const on = Object.values(parts).map((w) => cardsHere.get(w.id)!)
    for (const s of ['top', 'bottom'] as const) if (!on.some((c) => c.slot === s || c.instead?.includes(s))) out.push(`no ${s}`)
    for (const a of on) for (const b of on) if (a !== b && clash(a, b)) out.push(`${a.id} with ${b.id}`)
    for (const s of WORN) if (parts[s]) out.push(...wrongCloth(parts[s]).map((x) => `${s}: ${x}`))
    const { top, bottom, over } = parts
    const same = top && bottom && top.colors?.[0] === bottom.colors?.[0]
    if ([top, bottom, over, parts.neck, parts.back].filter((w) => loudest(w) > 1).length > (same ? 2 : 1)) out.push('two bold patterns')
    if (top && bottom && !same && Math.abs(light(top.colors![0]!) - light(bottom.colors![0]!)) < 0.15) out.push('top and legs run together')
    const strongs = new Set([top, bottom, over].flatMap((w) => (w && strong(w.colors![0]!) > 0.125 ? [w.colors![0]!] : [])))
    if (strongs.size > 1) out.push(`strong colours ${[...strongs].join()}`)
    if (top && unlike(top.colors![0]!, ask.skin) < 0.08) out.push('the colour of the skin')
    if (parts.hands && [top, bottom].some((w) => w && isShort(w))) out.push('gloves with bare arms or legs')
    if (ask.figure.age < 14 && on.some((c) => WORN.includes(c.slot) && wordsOf(c).has('grown'))) out.push('a child in a grown one')
    return out.map((x) => `${k} ${where}: ${x}`)
  }
  it('goes together, whoever wears it and wherever they go', () => {
    const l: string[] = []
    for (let k = 1; k <= 300; k++) l.push(...wrong(cards, k))
    for (const o of OCCASIONS) for (let k = 1; k <= 12; k++) l.push(...wrong(cards, 1000 + k, o.id))
    expect(l).toEqual([])
  })
  it('hardly ever has a crown on anyone but a child or whoever is dressed for a party', () => {
    let [hats, crowns] = [0, 0]
    for (let k = 1; k <= 900; k++) {
      const { parts } = dress(cards, k, askOf(k))
      if (!parts.hat || askOf(k).figure.age < 13) continue
      hats++
      if (/crown|wreath/.test(parts.hat.id) && (parts.over || parts.bottom)) crowns++
    }
    expect(crowns / hats).toBeLessThan(0.02)
  })
  it('is made of garments nobody told it of, by their slots alone', () => {
    const strange = new Map([...cards.values()].map((c) => [`new-${c.id}`, { ...c, id: `new-${c.id}` }]))
    const l: string[] = []
    for (let k = 1; k <= 40; k++) l.push(...wrong(strange, k))
    expect(l).toEqual([])
  })
  it('is the same for the same number, unlike the last ones, and leaves what is locked', () => {
    const all = Array.from({ length: 40 }, (_v, k) => dress(cards, k + 1, askOf(5, 'city')).parts)
    expect(dress(cards, 7, askOf(5, 'city')).parts).toEqual(all[6])
    const recent = all.slice(0, 5)
    const next = dress(cards, 1, { ...askOf(5, 'city'), recent }).parts
    expect(Math.min(...recent.map((r) => unlikeness(r, next)))).toBeGreaterThan(0.25)
    const was = all[3]
    for (let k = 1; k < 20; k++) {
      const p = dress(cards, k, { ...askOf(5), was, lock: new Set(['bottom', 'top']) }).parts
      expect([p.top, p.bottom]).toEqual([was.top, was.bottom])
      expect(p.hair).toEqual(was.hair)
    }
  })
  it('is plain or quiet more often than not, and hardly ever wild', () => {
    const n = [0, 0, 0, 0]
    for (let k = 1; k <= 600; k++) n[Math.max(...Object.entries(dress(cards, k, askOf(k)).parts).map(([s, w]) => (['top', 'bottom', 'over', 'neck', 'back'].includes(s) ? loudest(w) : 0)))]++
    expect(n[0] / 600).toBeGreaterThan(0.3)
    expect(n[2] / 600).toBeLessThan(0.3)
    expect(n[3] / 600).toBeLessThan(0.05)
  })
})

describe('a thing of cloth', () => {
  const lemons: Fabric = { kind: 'lemons', colors: ['#fbf3dc', '#f0c23a'], cloth: { stitch: 'vine', print: { of: 'hen', at: 'back' } } }
  const shapes = { rug: rug(2, 1.4), curtain: curtain(0.6, 1.9), cushion: cushion(0.4, 0.4), round: tablecloth(1, 1, 0.3, 0.5), square: tablecloth(2.4, 1, 0.25) }
  it('has all the material reads, on every corner, and what is sewn on it runs along its sides', () => {
    for (const [name, g] of Object.entries(shapes)) {
      cover(g, lemons)
      const n = g.getAttribute('position').count
      for (const a of ['aA', 'aB', 'aUv', 'aS', 'aT', 'aC', 'aE']) expect(g.getAttribute(a).count, `${name} ${a}`).toBe(n)
      expect(g.getAttribute('aT').getZ(0), name).toBe(STITCHES.vine + ALL_ROUND)
      const s = g.getAttribute('aS')
      const near = Array.from({ length: n }, (_v, k) => Math.min(s.getX(k), s.getZ(k)))
      expect(Math.min(...near) / 16000, name).toBeCloseTo(-0.009, 3)
      expect([...g.getAttribute('position').array, ...g.getAttribute('normal').array].every(Number.isFinite), name).toBe(true)
    }
  })
  it('goes with others into one mesh', () => {
    const all = Object.values(shapes)
    const one = together(all.map((g) => ({ g, at: new Matrix4().makeTranslation(1, 0, 0) })))
    expect(one.getAttribute('position').count).toBe(all.reduce((n, g) => n + g.getAttribute('position').count, 0))
    expect(() => together([{ g: all[0] }, { g: rug(1, 1) }])).toThrow()
  })
})
