import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script, its functions used as they are
import { cssFiles, looseLayers, LOCAL_MOST, report, resolved, rewrite, seconds, tokensOf } from '../scripts/css-tokens.mjs'
import { DUR, EASE } from './ui/motionTokens'

// The values the whole interface shares have one name each (src/styles.css's :root: the screen's layers, the times a
// change of state takes, the pill's corner), and a value a token names is written by its name: it is changed in one
// place, and what there is to choose from is one short list. `node scripts/css-tokens.mjs --write` puts the names in;
// this names each raw one, by file and line. Two kinds are strict: a layer of the screen and a transition's time are
// always a token, so a number of one's own (13, 0.17s) cannot come back in.

const src = fileURLToPath(new URL('.', import.meta.url))
const tokens = tokensOf(readFileSync(join(src, 'styles.css'), 'utf8')) as Record<string, Map<string, string>>
const files = (cssFiles(src) as string[]).map((path) => ({ path, name: path.slice(src.length), text: readFileSync(path, 'utf8') }))
const scripts = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? scripts(p) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : []
  })

describe('the values with a name', () => {
  it('are written by their name in every stylesheet', () => {
    const found: string[] = []
    for (const f of files) {
      const after = (rewrite(f.text, tokens) as string).split('\n')
      f.text.split('\n').forEach((line, i) => {
        if (after[i] !== line) found.push(`${f.name}:${i + 1}: ${line.trim().slice(0, 100)}`)
      })
    }
    expect(found, 'a value a token names, written raw: `node scripts/css-tokens.mjs --write`').toEqual([])
  })

  it('the screen’s layers: bottom to top in the order written, no two the same, all over a thing’s own numbers', () => {
    const layers = [...tokens.layers.values()].map(Number)
    expect(layers.length).toBeGreaterThan(10)
    for (let k = 1; k < layers.length; k++) expect(layers[k], [...tokens.layers.keys()][k]).toBeGreaterThan(layers[k - 1])
    expect(layers[0]).toBeGreaterThan(LOCAL_MOST)
  })

  it('no stylesheet gives a layer of the screen a number of its own', () => {
    const found = files.flatMap((f) => (looseLayers(f.text) as [number, string][]).map(([line, text]) => `${f.name}:${line}: ${text}`))
    expect(found, `a z-index over ${LOCAL_MOST} is a layer of the screen: a row of src/styles.css's layers, used by its name`).toEqual([])
  })

  it('nor does a script, but where a library wants a number', () => {
    // (confetti's canvas takes a number; drei's Html a range, in files of their own)
    const allowed = new Set(['ui/burst.ts'])
    const found: string[] = []
    for (const path of scripts(src)) {
      const name = path.slice(src.length)
      if (allowed.has(name)) continue
      readFileSync(path, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          // (a plain number; one worked out among a thing's own parts is its own)
          for (const m of line.matchAll(/\bzIndex:\s*(\d+)\s*[,}]/g)) if (Number(m[1]) > LOCAL_MOST) found.push(`${name}:${i + 1}: ${line.trim().slice(0, 100)}`)
        })
    }
    expect(found, "a layer of the screen set from a script: `zIndex: 'var(--z-…)'`").toEqual([])
  })

  it('every transition takes one of the steps, never a time of its own (what a @keyframes plays keeps its own)', () => {
    const found: string[] = []
    for (const f of files) {
      const raw = (report([f.path]) as Record<string, { raw: Map<string, number> }>).times.raw
      for (const [time, n] of raw) found.push(`${f.name}: ${time}${n > 1 ? ` ×${n}` : ''}`)
    }
    expect(found, 'a transition with a time of its own: take the nearest step of src/styles.css (--t-quick … --t-long)').toEqual([])
  })

  it('Motion’s times and curves are the stylesheet’s (DUR and EASE in src/ui/motionTokens.ts)', () => {
    expect(Object.fromEntries([...tokens.times].map(([name, value]) => [name.slice('--t-'.length), seconds(value)]))).toEqual(DUR)
    const root = readFileSync(join(src, 'styles.css'), 'utf8')
    const curve = (name: string) =>
      root
        .match(new RegExp(`${name}:\\s*cubic-bezier\\(([^)]+)\\)`))?.[1]
        .split(',')
        .map(Number)
    expect(curve('--ease-pop')).toEqual([...EASE.pop])
    expect(curve('--ease-sheet')).toEqual([...EASE.sheet])
  })

  it('every token is used: a name nothing wears is taken out', () => {
    const all =
      files.map((f) => f.text).join('\n') +
      scripts(src)
        .map((p) => readFileSync(p, 'utf8'))
        .join('\n')
    const unused = Object.values(tokens)
      .flatMap((kind) => [...kind.keys()])
      .filter((name) => !all.includes(`var(${name})`))
    expect(unused).toEqual([])
  })
})

describe('the tool that puts the names in (scripts/css-tokens.mjs)', () => {
  const some = tokensOf(':root {\n  --z-top: 12; /* the top */\n  --z-fly: 70;\n  --t-quick: 0.15s;\n  --ink: #333;\n}\n') as Record<string, Map<string, string>>

  it('reads the tokens of each kind from :root, and no other', () => {
    expect([...some.layers]).toEqual([
      ['--z-top', '12'],
      ['--z-fly', '70'],
    ])
    expect([...some.times]).toEqual([['--t-quick', '0.15s']])
  })

  it('a layer: the whole value, where it is exactly a token’s; a thing’s own number stays', () => {
    expect(rewrite('.a { position: fixed; z-index: 12; }', some)).toBe('.a { position: fixed; z-index: var(--z-top); }')
    expect(rewrite('.a { z-index: 70 !important; }', some)).toBe('.a { z-index: var(--z-fly) !important; }')
    expect(rewrite('.a { z-index: 2; }\n.b { z-index: 13; }', some)).toBe('.a { z-index: 2; }\n.b { z-index: 13; }')
    expect(looseLayers('.a { z-index: 2; }\n.b { z-index: 13; }\n.c { z-index: var(--z-top); }')).toEqual([[2, '.b { z-index: 13; }']])
  })

  it('a time: the first of each part of a transition (the second is its delay), in s or ms; a keyframes’ time is its own', () => {
    expect(rewrite('.a { transition: transform 0.15s ease, opacity 150ms 0.15s; }', some)).toBe('.a { transition: transform var(--t-quick) ease, opacity var(--t-quick) 0.15s; }')
    expect(rewrite('.a { transition: scale 0.15s cubic-bezier(0.15, 1, 0.3, 1) 0.15s; }', some)).toBe('.a { transition: scale var(--t-quick) cubic-bezier(0.15, 1, 0.3, 1) 0.15s; }')
    expect(rewrite('.a { transition-duration: 0.15s; transition-delay: 0.15s; }', some)).toBe('.a { transition-duration: var(--t-quick); transition-delay: 0.15s; }')
    const dance = '.a { animation: pop 0.15s both; animation-duration: 0.15s; }'
    expect(rewrite(dance, some)).toBe(dance)
    // already by name: its delay is left alone; a time no token names stays
    const done = '.a { transition: opacity var(--t-quick) 0.15s, color 0.2s; }'
    expect(rewrite(done, some)).toBe(done)
    expect(seconds('150ms')).toBe(seconds('0.15s'))
    // a comment's words are no declaration, and it is left as written
    expect(rewrite('.a {\n  /* Motion moves it: no transition: opacity 0.15s here */\n  transition: filter 0.15s;\n}', some)).toBe(
      '.a {\n  /* Motion moves it: no transition: opacity 0.15s here */\n  transition: filter var(--t-quick);\n}',
    )
  })

  it('a round that changes the pace: a time near a step goes to it, the shorter of two as near, never one far off', () => {
    const steps = tokensOf(':root {\n  --t-a: 0.1s;\n  --t-b: 0.2s;\n}\n')
    expect(rewrite('.a { transition: opacity 0.12s, color 0.18s, scale 0.15s, width 0.3s; }', steps, 0.05)).toBe(
      '.a { transition: opacity var(--t-a), color var(--t-b), scale var(--t-a), width 0.3s; }',
    )
    expect(rewrite('.a { transition: opacity 0.12s; }', steps)).toBe('.a { transition: opacity 0.12s; }')
  })

  it('put back as values, a renamed stylesheet is the one it was (the proof a round of naming changed nothing)', () => {
    const before = '/* a */\n.a { z-index: 12; transition: opacity 0.15s; }\n'
    const after = rewrite(before, some) as string
    expect(after).not.toBe(before)
    expect(resolved(after, some)).toBe(resolved(before, some))
    expect(resolved('.a { z-index: var(--z-top); color: var(--ink); }', some)).toBe('.a { z-index: 12; color: var(--ink); }')
    // the tokens' own lines are not part of what is drawn
    expect(resolved(':root {\n  --z-top: 12;\n  --ink: #333;\n}\n', some)).toBe(':root {\n  --ink: #333;\n}\n')
  })
})
