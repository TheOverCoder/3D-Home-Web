import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Settings and the house's wall screens are no kind of panel (PANEL_KINDS, src/store.ts): what is read on them is
// measured in a browser by 39-panels (its `settings` and `house screen` places), and here by what their stylesheets
// say, in seconds: no words under 15 px, no number under 13 (.claude/rules/interface.md: text ≥ 15 px, never < 13).
// A size in em is its parent's (a key cap's), and passes with it.

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The part of a stylesheet from one line of it to another (both must be there, in that order). */
function part(css: string, from: string, to: string): string {
  const [a, b] = [css.indexOf(from), css.indexOf(to)]
  if (a < 0 || b < a) throw new Error(`not found, or not in this order: "${from}" … "${to}"`)
  return css.slice(a, b)
}

/** Every font size a stylesheet writes in rem, in px at 16 px a rem, with its rule's selector. */
function sizes(css: string): { rule: string; px: number }[] {
  const out: { rule: string; px: number }[] = []
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    for (const [, shorthand, alone] of body.matchAll(/(?:^|[;\s])font:[^;]*?\s([\d.]+)rem|font-size:\s*([\d.]+)rem/g))
      out.push({ rule: selector.trim().replace(/\s+/g, ' '), px: Number(shorthand ?? alone) * 16 })
  return out
}

/** Numbers alone, never words (a slider's value, a step's 01): 13 to 14 px, as a count. */
const NUMBERS = ['.slider output', '.sm-step-n']

const styles = read('../../styles.css')
const SHEETS: Record<string, string> = {
  'Settings (src/styles.css)': part(styles, '.drawer-body {', '.curtain {'),
  'the music player (src/styles.css)': part(styles, '.music {', '.keys.touch'),
  "the house's screens (screenModal.css)": read('./screenModal.css'),
}

describe("the words of Settings and of the house's screens", () => {
  for (const [name, css] of Object.entries(SHEETS)) {
    it(`${name}: no words under 15 px, no number under 13`, () => {
      const all = sizes(css)
      expect(all.length, 'the font sizes were found').toBeGreaterThan(1)
      const small = all.filter((s) => s.px < (NUMBERS.includes(s.rule) ? 13 : 15)).map((s) => `${s.rule}: ${s.px} px`)
      expect(small).toEqual([])
    })
  }

  it('reads a size written alone, in the font shorthand, and inside a condition', () => {
    const css = '.a { font-size: 0.8125rem; } @media (pointer: coarse) { .b { color: red; font: 600 0.875rem/1.2 var(--font-text); } } .c { font: inherit; }'
    expect(sizes(css)).toEqual([
      { rule: '.a', px: 13 },
      { rule: '.b', px: 14 },
    ])
  })
})
