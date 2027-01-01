import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { folder } from './folder.mjs'
import { linesOf, LOOK, partsOf, saidOf, setOf, type Measure, type Part } from './formula.mjs'
import sheet from './formulas.json'
import { USUAL } from './kit.mjs'

const LAWS = 'lab/physics/laws'
const laws = readdirSync(LAWS)
  .filter((id) => existsSync(`${LAWS}/${id}/law.json`))
  .map((id) => ({ id, ...(JSON.parse(readFileSync(`${LAWS}/${id}/law.json`, 'utf8')) as { name: string; math: string }) }))
/** the font without a page: every letter about as wide as a bold one is */
const measure: Measure = (s) => ({ w: Array.from(s).length * 0.68, up: 0.76, down: 0.2 })
const once = (s: string) => s.trim().replace(/ +/g, ' ')
const kinds = (l: Part[]) => l.map((p) => (p.is === 'text' ? p.s : p.is)).join(' ')

it('every law has its formula in the sheet, made from the text it has now (made anew: node lab/emoji/formulas.mjs)', () => {
  const made = sheet.of as Record<string, { x: number; y: number; w: number; h: number; math: string }>
  expect(Object.keys(made).sort()).toEqual(laws.map((l) => l.id).sort())
  for (const l of laws) expect(made[l.id].math, l.id).toBe(l.math)
  expect(sheet.style).toEqual(folder().style)
  const all = Object.values(made)
  for (const a of all) {
    // (one height for all, a width by steps, each in a place of its own)
    expect(a.h).toBe(all[0].h)
    expect((a.w * LOOK.high) / a.h / LOOK.step).toBeCloseTo(Math.round((a.w * LOOK.high) / a.h / LOOK.step), 1)
    expect(a.x + a.w <= sheet.w && a.y + a.h <= sheet.h).toBe(true)
    for (const b of all) expect(a === b || a.y !== b.y || a.x + a.w <= b.x || b.x + b.w <= a.x).toBe(true)
  }
})

it('every law has a sticker of its own, under the name it has now', () => {
  const { words, ids } = folder()
  for (const l of laws) expect([l.id, words[`law-${l.id}`], ids.includes(`law-${l.id}`)]).toEqual([l.id, l.name, true])
})

it('every formula is read whole, and every sign of it is drawn', () => {
  const plain: Record<string, string> = { '⁻': '−', '½': '12', '²': '2', '³': '3', '⁴': '4', '¹': '1', '₀': '0', '₁': '1', '₂': '2', ᵢ: 'i' }
  // (drawn as lines, or said by where a thing stands: a division, a root, a small figure, brackets that are not needed)
  const signs = (s: string) => Array.from(s).filter((c) => !' ÷√^_()⌈⌉'.includes(c)).map((c) => plain[c] ?? c).join('').split('').sort().join('') // prettier-ignore
  for (const { id, math } of laws) {
    expect(saidOf(partsOf(math)), id).toBe(once(math))
    const set = setOf(math, measure, USUAL)
    expect(signs(set.shapes.map((s) => s.text ?? '').join('')), id).toBe(signs(math))
    expect(set.shapes.filter((s) => s.bar).length, id).toBe(Array.from(math).filter((c) => c === '÷' || c === '½').length)
    expect(set.em, id).toBeGreaterThanOrEqual(LOOK.em.least)
    expect(set.wide, id).toBeLessThanOrEqual(LOOK.most)
    expect(set.need, id).toBeLessThanOrEqual(set.wide + 0.01)
  }
})

it('a division takes the product before it and the one after it, and no more', () => {
  expect(kinds(partsOf('x = −a·b ÷ c + d'))).toBe('x space = space − over space + space d')
  const [over] = partsOf('(r × p) ÷ √(g·L)') as Extract<Part, { is: 'over' }>[]
  expect([saidOf(over.top), saidOf(over.under)]).toEqual(['r × p', '√(g·L)'])
  expect(kinds(partsOf('1/k = 1/m'))).toBe('1 / k space = space 1 / m')
  for (const s of ['a ÷ b = c ÷ d', 'n = ⌈a ÷ b⌉', 'e² = (a²/k₁ + b²/k₂) ÷ (1/k₁ + 1/k₂)', 'r = (Σ rᵢ^2.3)^(1/2.3)', 'I⁻¹ (r_cm × v̂′)', '½·x^h']) expect(saidOf(partsOf(s))).toBe(s)
})

it('two formulas are broken at the comma between them, one only where two halves join, and never inside brackets', () => {
  const lines = (s: string) => linesOf(partsOf(s)).map(saidOf)
  expect(lines('a = b ,  c = d')).toEqual(['a = b ,', 'c = d'])
  expect(lines('d(a, b) ≥ 2')).toEqual(['d(a, b) ≥ 2'])
  expect(lines('h(n) = g(n) ∨ ∃q: t(n,q) ∧ h(q)')).toEqual(['h(n) = g(n)', '∨ ∃q: t(n,q) ∧ h(q)'])
})

it('a short formula is large, a longer one smaller, and what could not be read is refused', () => {
  const em = (s: string) => setOf(s, measure, USUAL).em
  expect(em('F = m·a')).toBe(LOOK.em.most)
  expect(em('abcd = efgh + ijkl + mnop')).toBeLessThan(LOOK.em.most)
  expect(() => em('a + b = '.repeat(9))).toThrow('too long')
  expect(() => partsOf('a = (b + c')).toThrow('never closed')
  expect(() => partsOf('a = b) + c')).toThrow('never opened')
})
