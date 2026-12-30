// What the unit tests run, function by function, from Node's own coverage (NODE_V8_COVERAGE: no package of its own):
// the game's own suite (src's tests: the lab's cover no rule of the game, and with coverage they took the job past its ten
// minutes; the check job runs them) is run with it (on Vitest's threads pool: a forked worker is stopped before it writes its coverage),
// and each function of src is counted as run if any test ran it. It fails when an exported function of the code the
// fast tests must cover runs in none of them — the farm's rules (src/farm/state), the action button's engine, the offers
// the farm puts on the button, the views the panels draw — so a new rule comes with its test. And it prints the whole of
// src, file by file, into the job's summary on CI (GITHUB_STEP_SUMMARY), for a look at what only the browser covers.
//
//   node scripts/unit-coverage.mjs              (runs the suite with coverage, then checks)
//   node scripts/unit-coverage.mjs --from <dir> (checks coverage written before into <dir>)
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/** The code every exported function of which a unit test must run (paths from the repository's root). */
export const GUARDED = [
  /^src\/farm\/state\/[^/]+\.ts$/,
  /^src\/lib\/interaction\.ts$/,
  /^src\/farm\/use(Producer|Tool|Machine)\.ts$/,
  /^src\/farm\/(shop|orderBoard|people)\/view\.ts$/,
  /^src\/farm\/people\/mailbox\.ts$/,
  /^src\/farm\/(toolView|edit)\.ts$/,
  /^src\/farm\/panels\/crops\.ts$/,
  /^src\/farm\/goods\/ways\.ts$/,
  /^src\/farm\/computer\/(now|words)\.ts$/,
  /^src\/farm\/bedMarks\.ts$/,
  /^src\/talk\/words\.ts$/,
]

/** Exported functions of guarded code that no unit test can run, each with why (a hook needs React's renderer and a
 *  scene: the browser specs press what it registers). */
export const BROWSER_ONLY = {
  'src/farm/useProducer.ts': { useProducer: 'a React hook of the scene' },
  'src/farm/useTool.ts': { useTool: 'a React hook of the scene' },
  'src/farm/useMachine.ts': { useMachine: 'a React hook of the scene' },
}

/** The names a file exports as functions: `export function f`, `export async function f`, `export const f = (…) =>`. */
export function exportedFunctions(text) {
  const names = new Set()
  for (const m of text.matchAll(/^export (?:async )?function\s+(\w+)/gm)) names.add(m[1])
  for (const m of text.matchAll(/^export const (\w+)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::\s*[^=]+?)?=>/gm)) names.add(m[1])
  return [...names]
}

/** Each src file's functions, run or not, merged over every coverage file in `dir` (a function is known by its name and
 *  where it starts in the code as Vite gave it to Node, the same in every worker). */
export function merge(dir, root = ROOT) {
  const files = new Map()
  for (const f of readdirSync(dir)) {
    const data = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    for (const r of data.result) {
      const m = /^file:\/\/(.+?)(\?.*)?$/.exec(r.url)
      if (!m) continue
      const path = relative(root, m[1])
      if (!path.startsWith('src/') || /\.test\.tsx?$/.test(path)) continue
      let fns = files.get(path)
      if (!fns) files.set(path, (fns = new Map()))
      for (const fn of r.functions) {
        if (!fn.functionName) continue
        const key = `${fn.functionName}@${fn.ranges[0].startOffset}`
        const ran = fn.ranges[0].count > 0
        const had = fns.get(key)
        if (!had) fns.set(key, { name: fn.functionName, ran })
        else if (ran) had.ran = true
      }
    }
  }
  return files
}

/** What breaks the rule: each guarded file's exported functions that ran in no unit test (a file never loaded: all). */
export function unrun(files, root = ROOT) {
  const out = []
  const sources = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter((p) => GUARDED.some((re) => re.test(p)) && !/\.test\.tsx?$/.test(p) && existsSync(join(root, p)))
  for (const path of sources) {
    const ran = new Set([...(files.get(path)?.values() ?? [])].filter((f) => f.ran).map((f) => f.name))
    for (const name of exportedFunctions(readFileSync(join(root, path), 'utf8'))) if (!ran.has(name) && !BROWSER_ONLY[path]?.[name]) out.push(`${path}: ${name}`)
    // a reason that no longer holds goes: the list says only what is so
    for (const name of Object.keys(BROWSER_ONLY[path] ?? {})) if (ran.has(name)) out.push(`${path}: ${name} runs in a unit test now: take it out of BROWSER_ONLY`)
  }
  return out
}

function table(files) {
  const rows = [...files.entries()]
    .map(([path, fns]) => {
      const all = [...fns.values()]
      return { path, n: all.length, ran: all.filter((f) => f.ran).length }
    })
    .sort((a, b) => a.ran / Math.max(1, a.n) - b.ran / Math.max(1, b.n) || a.path.localeCompare(b.path))
  const total = rows.reduce((s, r) => s + r.n, 0)
  const ran = rows.reduce((s, r) => s + r.ran, 0)
  return [
    `### What the unit tests run: ${ran} of ${total} functions (${Math.round((100 * ran) / Math.max(1, total))}%) in ${rows.length} files of src they load`,
    '',
    '| file | functions run |',
    '|---|---|',
    ...rows.map((r) => `| ${r.path} | ${r.ran} / ${r.n} |`),
    '',
  ].join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const at = process.argv.indexOf('--from')
  let dir = at > 0 ? process.argv[at + 1] : null
  const fresh = !dir
  if (fresh) {
    dir = mkdtempSync(join(tmpdir(), 'unit-coverage-'))
    execFileSync(process.execPath, [join(ROOT, 'node_modules/vitest/vitest.mjs'), 'run', '--pool=threads', 'src/'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, NODE_V8_COVERAGE: dir },
    })
  }
  const files = merge(dir)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table(files))
  const bad = unrun(files)
  if (fresh) rmSync(dir, { recursive: true, force: true })
  if (bad.length) {
    console.error(`An exported function no unit test runs (give it a test beside its code, or a reason in BROWSER_ONLY):\n  ${bad.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`Every exported function of the rules, the action button, the offers and the panels' views runs in a unit test.`)
}
