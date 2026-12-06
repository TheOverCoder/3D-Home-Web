// One name for each value the whole interface shares (src/styles.css's :root): a value a token names is written by its
// name everywhere, so it is changed in one place and what there is to choose from is one short list. Each kind of
// token is a row of KINDS: its tokens' prefix, the properties it is used in, and how its values are found there.
//
//   node scripts/css-tokens.mjs            what is written raw today, by kind, and what --write would change
//   node scripts/css-tokens.mjs --write    puts the names in (only where a value is exactly a token's: nothing changes
//                                          on the screen)
//   node scripts/css-tokens.mjs --write --near 0.05   also moves a transition's time to the nearest step within 0.05 s
//                                          (this one does change the pace: a round of its own)
//   node scripts/css-tokens.mjs --same [ref]   the stylesheets with every token put back as its value are the ones of
//                                          `ref` (HEAD): the proof that a round of naming changed nothing
//
// src/styles.tokens.test.ts keeps it so: a raw value a token names fails there, by file and line.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TOKENS_FILE = 'src/styles.css'

/** Inside a thing its own parts keep small layer numbers (its own stacking order); anything over this is a layer of
 *  the screen, and has a name. */
export const LOCAL_MOST = 7

/** The kinds of token. `whole`: the declaration's whole value is the token's. `first-time`: in each comma part of a
 *  transition or an animation, the first time is how long it takes (the second is its delay, left as written). `only`:
 *  the tokens of the prefix that are put in for an equal value (a card's corner that happens to be as round as another
 *  thing's is not that thing's: only a shape with one meaning, the pill, goes in by itself). */
export const KINDS = [
  { name: 'layers', prefix: '--z-', props: /^z-index$/, how: 'whole' },
  { name: 'times', prefix: '--t-', props: /^(transition|transition-duration)$/, how: 'first-time' },
  { name: 'corners', prefix: '--r-', props: /^border-radius$/, how: 'whole', only: ['--r-pill'] },
]

/** Every .css file under a directory. */
export function cssFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? cssFiles(p) : name.endsWith('.css') ? [p] : []
  })
}

/** The tokens of each kind, from the first `:root { … }` of the tokens' stylesheet: name → value, in the order written. */
export function tokensOf(css) {
  const root = css.match(/(?:^|\n):root\s*\{([\s\S]*?)\n\}/)
  const out = Object.fromEntries(KINDS.map((k) => [k.name, new Map()]))
  if (!root) return out
  for (const m of root[1].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const kind = KINDS.find((k) => m[1].startsWith(k.prefix) && (!k.only || k.only.includes(m[1])))
    if (kind) out[kind.name].set(m[1], m[2].trim())
  }
  return out
}

const TIME = /^-?(?:\d+\.?\d*|\.\d+)m?s$/
/** A time in seconds ("150ms" and "0.15s" are the same time). */
export const seconds = (t) => (t.endsWith('ms') ? parseFloat(t) / 1000 : parseFloat(t))

/** A value cut at its top-level commas (none inside brackets). */
function commaParts(value) {
  const parts = []
  let depth = 0
  let from = 0
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '(') depth++
    else if (value[i] === ')') depth--
    else if (value[i] === ',' && depth === 0) {
      parts.push(value.slice(from, i))
      from = i + 1
    }
  }
  parts.push(value.slice(from))
  return parts
}

/** A declaration's value with the tokens of `kind` put in where a value is exactly one's. */
function named(kind, value, tokens, near = 0) {
  const byValue = new Map([...tokens].map(([name, v]) => [kind.how === 'first-time' ? seconds(v) : v, name]))
  if (kind.how === 'whole') {
    const [, v, bang = ''] = value.match(/^(.*?)(\s*!important)?$/s)
    const name = byValue.get(v.trim())
    return name ? `var(${name})${bang}` : value
  }
  return commaParts(value)
    .map((part) => {
      let done = false
      // (words outside brackets only: a time inside cubic-bezier() or steps() is no time)
      return part.replace(/[\w-]*\([^()]*(?:\([^()]*\)[^()]*)*\)|[^\s()]+/g, (word) => {
        if (done) return word
        // (already by name: the part's next time is its delay)
        if (word.startsWith(`var(${kind.prefix}`)) done = true
        if (!TIME.test(word)) return word
        done = true
        const t = seconds(word)
        // (no token is exactly it: with `near`, the nearest step within that many seconds, the shorter of two as near)
        const name = byValue.get(t) ?? [...byValue].filter(([v]) => Math.abs(v - t) <= near + 1e-9).sort((a, b) => Math.abs(a[0] - t) - Math.abs(b[0] - t) || a[0] - b[0])[0]?.[1]
        return name ? `var(${name})` : word
      })
    })
    .join(',')
}

const DECL = /(?<![\w-])([a-z-]+)(\s*:\s*)([^;{}]+)/g

/** A stylesheet with every value a token names written by its name. `near` (seconds, the times only): a time no token
 *  names goes to the nearest step within it — a change of pace, small, but one: its own round, never mixed with naming. */
export function rewrite(css, tokens, near = 0) {
  // (a comment is left as written, and its words are no declaration: "it: no transition…" would swallow the next one)
  return css
    .split(/(\/\*[\s\S]*?\*\/)/)
    .map((piece, i) =>
      i % 2
        ? piece
        : piece.replace(DECL, (all, prop, colon, value) => {
            const kind = KINDS.find((k) => k.props.test(prop))
            if (!kind || !tokens[kind.name].size) return all
            return prop + colon + named(kind, value, tokens[kind.name], near)
          }),
    )
    .join('')
}

/** A stylesheet with every token of the kinds put back as its value, its comments and the tokens' own lines out: two
 *  that are the same here draw the same. */
export function resolved(css, tokens) {
  const all = new Map(KINDS.flatMap((k) => [...tokens[k.name]]))
  return (
    css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*(--[\w-]+)\s*:[^;]+;[ \t]*\n?/gm, (line, name) => (all.has(name) ? '' : line))
      .replace(/var\((--[\w-]+)\)/g, (ref, name) => all.get(name) ?? ref)
      // (a time is the same time in either unit)
      .replace(/(?<![\w.-])(\d+\.?\d*|\.\d+)ms\b/g, (_, n) => `${parseFloat(n) / 1000}s`)
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{2,}/g, '\n')
  )
}

/** The layer numbers of a stylesheet that are the screen's (over LOCAL_MOST) and have no name: [line, text]. */
export function looseLayers(css) {
  const out = []
  css.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/(?<![\w-])z-index\s*:\s*(-?\d+)/g)) if (Number(m[1]) > LOCAL_MOST) out.push([i + 1, line.trim().slice(0, 100)])
  })
  return out
}

/** What is written today, by kind: how many declarations go by a token, and the raw values left with their counts. */
export function report(files) {
  const out = Object.fromEntries(KINDS.map((k) => [k.name, { named: 0, raw: new Map() }]))
  for (const f of files) {
    for (const m of readFileSync(f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(DECL)) {
      const kind = KINDS.find((k) => k.props.test(m[1]))
      if (!kind) continue
      const row = out[kind.name]
      const values =
        kind.how === 'whole'
          ? [m[3].trim()]
          : commaParts(m[3]).map((p) => {
              // (the first time outside brackets, or the token standing for it)
              for (const [word] of p.matchAll(/[\w-]*\([^()]*(?:\([^()]*\)[^()]*)*\)|[^\s()]+/g)) if (word.startsWith(`var(${kind.prefix}`) || TIME.test(word)) return word
              return ''
            })
      for (const v of values) {
        if (!v) continue
        if (v.startsWith(`var(${kind.prefix}`)) row.named++
        else row.raw.set(v, (row.raw.get(v) ?? 0) + 1)
      }
    }
  }
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = cssFiles(join(ROOT, 'src'))
  const tokens = tokensOf(readFileSync(join(ROOT, TOKENS_FILE), 'utf8'))
  const arg = process.argv[2]
  if (arg === '--write') {
    const near = process.argv[3] === '--near' ? Number(process.argv[4]) : 0
    let changed = 0
    for (const f of files) {
      const before = readFileSync(f, 'utf8')
      const after = rewrite(before, tokens, near)
      if (after !== before) {
        writeFileSync(f, after)
        changed++
      }
    }
    console.log(`${changed} of ${files.length} stylesheets changed`)
  } else if (arg === '--same') {
    const ref = process.argv[3] ?? 'HEAD'
    const show = (path) => {
      try {
        return execFileSync('git', ['show', `${ref}:${path}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      } catch {
        return null
      }
    }
    const then = tokensOf(show(TOKENS_FILE) ?? '')
    const differ = []
    for (const f of files) {
      const path = relative(ROOT, f)
      const was = show(path)
      if (was === null) continue
      const a = resolved(was, then).split('\n')
      const b = resolved(readFileSync(f, 'utf8'), tokens).split('\n')
      const n = Math.max(a.length, b.length)
      for (let i = 0; i < n; i++)
        if (a[i] !== b[i]) {
          differ.push(`${path}\n  ${ref}: ${(a[i] ?? '').trim().slice(0, 160)}\n  now:  ${(b[i] ?? '').trim().slice(0, 160)}`)
          break
        }
    }
    if (differ.length) {
      console.log(differ.join('\n'))
      console.log(`${differ.length} stylesheets draw differently from ${ref} (the first line that differs of each)`)
      process.exit(1)
    }
    console.log(`${files.length} stylesheets, their tokens put back as values: the same as ${ref}`)
  } else {
    const now = report(files)
    for (const kind of KINDS) {
      const row = now[kind.name]
      const raw = [...row.raw].sort((a, b) => b[1] - a[1])
      const total = raw.reduce((s, [, n]) => s + n, 0)
      console.log(`${kind.name}: ${tokens[kind.name].size} tokens, ${row.named} uses by name; ${total} raw, ${raw.length} different`)
      console.log(
        `  ${raw
          .slice(0, 24)
          .map(([v, n]) => `${v}×${n}`)
          .join('  ')}${raw.length > 24 ? '  …' : ''}`,
      )
    }
    let would = 0
    for (const f of files) if (rewrite(readFileSync(f, 'utf8'), tokens) !== readFileSync(f, 'utf8')) would++
    console.log(`--write would change ${would} stylesheets`)
  }
}
