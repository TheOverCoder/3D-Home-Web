import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { globToRegExp } from '../scripts/affected-specs.mjs'

// The instructions an agent works by: CLAUDE.md (read in every session, by every agent) and the rules of each area
// (.claude/rules/*.md: Claude Code reads one when a file on its `paths` is read or edited). They stay true to the tree
// and to each other here, in seconds: the root stays short, a rule file can load (its frontmatter in the one form
// this reads, every glob matching a file, under the size it is cut at), every path they name exists, a rule is on the
// paths of the files it talks about, nothing is said in two of them, and the root's table names every rule file.

const root = fileURLToPath(new URL('..', import.meta.url))
// every file of the repository, the new ones not yet committed included
const repo = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\n')
  .filter((p) => p && existsSync(join(root, p)))
const read = (path: string) => readFileSync(join(root, path), 'utf8')

/** The root file's lines: read whole by every agent, whatever it works on. It only falls. */
const ROOT_LINES = 100
/** A rule that loads on demand is cut after this many characters (a 200K context), and is meant to be under these lines. */
const RULE_CHARS = 40_000
const RULE_LINES = 200

const RULES = '.claude/rules/'
const ruleFiles = repo.filter((p) => p.startsWith(RULES) && p.endsWith('.md')).sort()
const FRONT = /^---\npaths:\n((?: {2}- "[^"\n]+"\n)+)---\n/
const rules = ruleFiles.map((path) => {
  const text = read(path)
  const front = FRONT.exec(text)
  const paths = front ? [...front[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : []
  return { path, name: path.slice(RULES.length), text, body: front ? text.slice(front[0].length) : text, paths, front: !!front }
})
/** One level of braces opened: each alternative a pattern of its own, as Claude Code counts them. */
const expand = (glob: string): string[] => {
  const m = /\{([^{}]*)\}/.exec(glob)
  return m ? m[1].split(',').flatMap((alt) => expand(glob.slice(0, m.index) + alt + glob.slice(m.index + m[0].length))) : [glob]
}
const onPaths = (rule: (typeof rules)[number]) => {
  const res = rule.paths.map(globToRegExp)
  return (path: string) => res.some((re) => re.test(path))
}
const ruleOf = (name: string) => {
  const rule = rules.find((r) => r.name === name)
  if (!rule) throw new Error(`no ${RULES}${name}`)
  return rule
}
const docs = [{ path: 'CLAUDE.md', body: read('CLAUDE.md') }, ...rules]

// a bullet runs to the next bullet, heading or empty line; a paragraph the same
const units = (text: string): string[] => {
  const out: string[] = []
  let cur = ''
  for (const line of text.split('\n')) {
    if (/^#{1,6} /.test(line) || /^\s*$/.test(line) || line.startsWith('- ') || line.startsWith('|')) {
      if (cur) out.push(cur)
      cur = line.startsWith('- ') ? line : ''
    } else cur += (cur ? ' ' : '') + line
  }
  if (cur) out.push(cur)
  return out.map((u) => u.replace(/\s+/g, ' ').trim()).filter((u) => u.length > 60)
}

// the paths a text names, and whether the tree has them: a file, a folder, a stem (`tests/e2e/25-button`),
// a glob; a bare file name (`helpers.ts`) is somewhere in the tree
const AT_ROOT = /^(src|tests|scripts|lab|update-v1|docs|plans|public|\.claude|\.github)\//
const A_FILE = /\.(ts|tsx|mjs|js|json|css|md|yml|html|sh)$/
// in backticks, and in a heading's brackets: `## Farm actions (src/lib/interaction.ts)`
const named = (text: string): string[] => {
  const ticked = [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1])
  const headed = [...text.matchAll(/^#{1,6} [^\n(]*\(([^)\n]+)\)\s*$/gm)].flatMap((m) => m[1].split(/,\s*/).map((t) => t.replace(/^(examples in|STORES in)\s+/, '')))
  return [...ticked, ...headed]
    .map((t) =>
      t
        .trim()
        .replace(/[,;:]$/, '')
        .replace(/'s$/, ''),
    )
    .filter((t) => t && !/\s/.test(t))
}
const filesOf = (t: string): string[] =>
  /[*{]/.test(t)
    ? repo.filter((p) => expand(t).some((g) => globToRegExp(g).test(p)))
    : repo.filter((p) => p === t || p.startsWith(t.replace(/\/$/, '') + '/') || p.startsWith(t + '.') || p.startsWith(t + '-'))
const exists = (t: string): boolean | null => {
  if (AT_ROOT.test(t)) return filesOf(t).length > 0
  if (!A_FILE.test(t) || /[(<*{]/.test(t) || /^[-.]/.test(t)) return null // not a path, or a pattern of names
  return repo.some((p) => p === t || p.endsWith('/' + t))
}

describe('CLAUDE.md, the file every agent reads', () => {
  it(`stays short: ${ROOT_LINES} lines, a number that only falls (a rule of one area goes to its file in ${RULES})`, () => {
    expect(read('CLAUDE.md').split('\n').length).toBeLessThanOrEqual(ROOT_LINES)
  })

  it('imports no file: an @path is read at once, in every session, as if it were written here', () => {
    const found = docs.flatMap((d) =>
      d.body
        .split('\n')
        .filter((line) => /(^|\s)@[\w./~-]+\.md\b/.test(line.replace(/`[^`]*`/g, '')))
        .map((line) => `${d.path}: ${line.slice(0, 80)}`),
    )
    expect(found).toEqual([])
  })

  it('names every rule file in its table, and no other', () => {
    const inTable = [...read('CLAUDE.md').matchAll(/^\|[^|]*\| `(\.claude\/rules\/[\w-]+\.md)` \|/gm)].map((m) => m[1]).sort()
    expect(inTable).toEqual(ruleFiles)
  })
})

describe('the rules of each area (.claude/rules)', () => {
  it('there are some, each a file of the one folder', () => {
    expect(rules.length).toBeGreaterThan(5)
    expect(ruleFiles.filter((p) => p.slice(RULES.length).includes('/'))).toEqual([])
  })

  it('each has its paths in the one form: a list of quoted globs (a frontmatter that does not parse loads the rule in every session)', () => {
    expect(rules.filter((r) => !r.front).map((r) => r.path)).toEqual([])
  })

  it('every glob is a path from the root and matches a file, each alternative of its braces too', () => {
    const found: string[] = []
    for (const r of rules)
      for (const glob of r.paths) {
        // with no slash a pattern matches at any depth: only a whole name, of a file at the root, the one of its name
        const rootFile = /^[\w.-]+$/.test(glob) && repo.filter((p) => p === glob || p.endsWith('/' + glob)).length === 1 && repo.includes(glob)
        if (glob.startsWith('/') || (!glob.includes('/') && !rootFile)) found.push(`${r.name}: "${glob}" is not a path from the root (with no slash it matches at any depth)`)
        if (/[[\]!\\]/.test(glob)) found.push(`${r.name}: "${glob}" uses a bracket, a ! or a backslash`)
        for (const one of expand(glob)) if (!repo.some((p) => globToRegExp(one).test(p))) found.push(`${r.name}: "${one}" matches no file`)
      }
    expect(found, 'a glob for nothing: the file moved, or was renamed').toEqual([])
  })

  it(`each is under ${RULE_CHARS} characters and ${RULE_LINES} lines (past the first it is cut as it loads)`, () => {
    expect(rules.filter((r) => r.text.length > RULE_CHARS || r.body.split('\n').length > RULE_LINES).map((r) => r.path)).toEqual([])
  })

  it('a rule file is on the paths of every file it names (else reading that file would not bring its rule)', () => {
    // named for another reason than its own rule: the documents, the specs' shared helpers
    const ELSEWHERE = ['tests/README.md', 'tests/e2e/helpers.ts']
    const found: string[] = []
    for (const r of rules) {
      const on = onPaths(r)
      for (const t of new Set(named(r.body).filter((t) => AT_ROOT.test(t) && !t.startsWith('.claude/')))) {
        const files = filesOf(t)
        if (files.length && !files.some(on) && !ELSEWHERE.includes(t)) found.push(`${r.name}: ${t}`)
      }
    }
    expect(found, 'add the path to the rule file’s `paths`').toEqual([])
  })
})

describe('what the instructions say', () => {
  it('every path named in backticks is in the tree', () => {
    const found = docs.flatMap((d) => [...new Set(named(d.body))].filter((t) => exists(t) === false).map((t) => `${d.path}: ${t}`))
    expect(found, 'a path that is no more: the instruction is stale').toEqual([])
  })

  it('nothing is said twice: no bullet or paragraph stands in two of the files', () => {
    const seen = new Map<string, string>()
    const found: string[] = []
    for (const d of docs)
      for (const u of units(d.body)) {
        if (seen.has(u)) found.push(`${seen.get(u)} and ${d.path}: ${u.slice(0, 70)}`)
        seen.set(u, d.path)
      }
    expect(found).toEqual([])
  })

  it('a comment that cites a part of CLAUDE.md by name finds it there (the root’s table says which file holds it)', () => {
    const rootText = read('CLAUDE.md')
    const found: string[] = []
    for (const p of repo.filter((p) => /^(src|tests|lab|scripts)\/.*\.(ts|tsx|css|mjs)$/.test(p) && p !== 'src/instructions.test.ts'))
      for (const m of read(p).matchAll(/CLAUDE\.md, "([^"]+)"/g)) if (!rootText.includes(m[1])) found.push(`${p}: "${m[1]}"`)
    expect(found).toEqual([])
  })
})

describe('a rule reaches the files it is about', () => {
  const code = repo.filter((p) => /^src\/.*\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p))

  it('every file that draws with three.js is on the drawing rule’s paths', () => {
    // these use three.js for its mathematics, its loaders or the physics, and draw nothing
    const NOT_DRAWING = [
      'src/lib/collision.ts',
      'src/lib/diagnostics.ts',
      'src/lib/hdrGuard.ts',
      'src/lib/rig.ts',
      'src/lib/route/physics.ts',
      'src/lib/route/walker.ts',
      'src/talk/FarmTalk.tsx',
      'src/tools/hdrToGainmap.ts',
      'src/ui/ThingTag.tsx',
    ]
    const on = onPaths(ruleOf('drawing.md'))
    const draws = code.filter((p) => /from '(three|three\/[^']*|@react-three\/[a-z-]+)'/.test(read(p)))
    expect(draws.length).toBeGreaterThan(50)
    expect(draws.filter((p) => !on(p) && !NOT_DRAWING.includes(p))).toEqual([])
    expect(
      NOT_DRAWING.filter((p) => !draws.includes(p) || on(p)),
      'excused for nothing',
    ).toEqual([])
  })

  it('every file that registers something to press is on the action button’s', () => {
    const on = onPaths(ruleOf('actions.md'))
    const presses = code.filter((p) => /useInteractable\(/.test(read(p)))
    expect(presses.length).toBeGreaterThan(5)
    expect(presses.filter((p) => !on(p))).toEqual([])
  })

  it('every stylesheet and every component of the interface is on the interface’s', () => {
    const on = onPaths(ruleOf('interface.md'))
    expect(repo.filter((p) => (/^src\/.*\.css$/.test(p) || p.startsWith('src/ui/')) && !on(p))).toEqual([])
  })

  it('every unit test and spec is on the tests’', () => {
    const on = onPaths(ruleOf('tests.md'))
    expect(repo.filter((p) => (/^src\/.*\.test\.ts$/.test(p) || /^tests\/e2e\/.*\.ts$/.test(p)) && !on(p))).toEqual([])
  })

  it('every file of the farm’s rules is on the farm’s', () => {
    const on = onPaths(ruleOf('farm.md'))
    expect(repo.filter((p) => /^src\/(farm|sim)\//.test(p) && !on(p))).toEqual([])
  })
})
