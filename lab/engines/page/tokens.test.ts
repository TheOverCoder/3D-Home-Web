import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const read = (f: string) => readFileSync(`${import.meta.dirname}/${f}`, 'utf8')
const page = read('page.css').replace(/\/\*[^]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
const has = new Set([...read('tokens.css').matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]))
/** what a declaration may not say raw */
const RAW: readonly [what: string, of: RegExp, raw: RegExp][] = [
  ['a colour', /./, /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|\b(white|black|red)\b/],
  ['a size of words', /^font(-size)?$/, /\d(px|rem|em)\b/],
  ['a corner', /radius$/, /[1-9]\d*px/],
  ['a time', /^(transition|animation)/, /^(?!.*fixpop).*\d+m?s\b/],
  ['a layer', /^z-index$/, /\d/],
  ['a space', /^(gap|row-gap|column-gap|padding|margin)/, /(?<![\w-])([1-9]|[1-3]\d)(\.\d+)?px/],
]

it('the page is drawn by its tokens: nothing shared is written raw', () => {
  const bad = page
    .split('\n')
    .flatMap((line, n) =>
      [...line.matchAll(/([\w-]+): ?([^;{}]+);/g)].flatMap(([, name, value]) =>
        RAW.filter(([, of, raw]) => !name.startsWith('--') && of.test(name) && raw.test(value)).map(([what]) => `page.css:${n + 1} ${what}: ${name}: ${value}`),
      ),
    )
  expect(bad).toEqual([])
})
it('a token that is used is one there is, and one there is is used', () => {
  // (these are given by whoever makes the thing)
  const own = new Set(['--c', '--cols', '--full', '--halo', '--t', '--w'])
  const used = new Set([...page.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))
  expect([...used].filter((t) => !has.has(t) && !own.has(t))).toEqual([])
  expect([...has].filter((t) => !used.has(t) && !read('tokens.css').includes(`var(${t}`))).toEqual([])
})
