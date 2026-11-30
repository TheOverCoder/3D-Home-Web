// Which design boards changed, from what they are made of: each board's fingerprint is a hash of every file it is built
// from — its folder, every file it imports, import by import (the game's own code, styles and pictures included), the
// lab's frame it is shown in, the lab's tools and the checking script itself, and the installed packages' versions. The
// lab's checks (scripts/lab-audit.mjs, scripts/lab-check.mjs) keep each board's fingerprint with its result and look
// again only at a board whose fingerprint is new: what was checked and has not changed is not checked again.
//
//   node scripts/lab-graph.mjs            (each board's fingerprint, for a look)
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CODE = /\.(tsx?|jsx?|mjs)$/
const TRIES = ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx']

/** The file a relative import names (with its query left off: `?url`, `?raw`); none for a package's (its version is in
 *  package-lock.json, hashed for every board). */
function resolveImport(from, spec) {
  if (!spec.startsWith('.')) return null
  const base = resolve(dirname(from), spec.split('?')[0])
  for (const t of TRIES) {
    const p = base + t
    if (existsSync(p) && statSync(p).isFile()) return p
  }
  return null
}

const imports = new Map()
// what code names as its imports: `import … from`, `export … from`, `import '…'` and `import('…')` (a word in a comment
// that reads like one only makes a fingerprint the more careful)
const CODE_IMPORT = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g

/** The files a file imports: code by its imports and exports, a stylesheet by its `@import` and `url()`. */
function importsOf(file) {
  if (imports.has(file)) return imports.get(file)
  const found = []
  if (CODE.test(file)) {
    for (const m of readFileSync(file, 'utf8').matchAll(CODE_IMPORT)) {
      const p = resolveImport(file, m[1] ?? m[2] ?? m[3])
      if (p) found.push(p)
    }
  } else if (file.endsWith('.css')) {
    for (const m of readFileSync(file, 'utf8').matchAll(/@import\s+['"]([^'"]+)['"]|url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      const p = resolveImport(file, m[1] ?? m[2])
      if (p) found.push(p)
    }
  }
  imports.set(file, found)
  return found
}

/** Every file reached from these, import by import, not going into what `stop` says. */
export function closure(starts, stop = () => false) {
  const seen = new Set()
  const todo = [...starts]
  while (todo.length) {
    const f = todo.pop()
    if (seen.has(f)) continue
    seen.add(f)
    for (const g of importsOf(f)) if (!stop(g)) todo.push(g)
  }
  return seen
}

const filesIn = (dir) =>
  readdirSync(dir, { recursive: true })
    .map((f) => join(dir, String(f)))
    .filter((p) => statSync(p).isFile())

/** One hash of these files' paths and contents. */
function hashOf(files, root) {
  const h = createHash('sha256')
  for (const f of [...files].sort((a, b) => a.localeCompare(b))) h.update(relative(root, f)).update('\0').update(readFileSync(f)).update('\0')
  return h.digest('hex').slice(0, 16)
}

/** Each board's fingerprint, by its id (its folder's name under lab/boards), for the checking script `script` (a path
 *  from the repository's root). */
export function fingerprints(script, root = ROOT) {
  const boards = join(root, 'lab/boards')
  const inBoards = (p) => p.startsWith(boards + '/')
  // what every board is shown in: the frame and what it imports, but no board (the frame imports them all)
  const frame = closure([join(root, 'lab/frame.tsx'), join(root, 'lab/frame.html')].filter(existsSync), inBoards)
  const common = [...frame, ...[join(root, 'package-lock.json'), join(root, 'scripts/lab-tools.mjs'), join(root, script)].filter(existsSync)]
  const out = {}
  for (const id of readdirSync(boards).sort((a, b) => a.localeCompare(b))) {
    const dir = join(boards, id)
    if (!statSync(dir).isDirectory()) continue
    out[id] = hashOf(new Set([...common, ...closure(filesIn(dir))]), root)
  }
  return out
}

/** The fingerprint of the sandbox itself (the lab's page, its sidebar and every board it lists): the checks of the
 *  sandbox's own flow run again when it is new. */
export const sandboxFingerprint = (script, root = ROOT) =>
  hashOf(new Set([...closure([join(root, 'lab/main.tsx'), join(root, 'lab/index.html')].filter(existsSync)), ...[join(root, 'package-lock.json'), join(root, script)].filter(existsSync)]), root)

/**
 * Which boards a check looks at: those named (`--boards a,b`), every one (`--all`), or else those whose fingerprint is not
 * the one kept with their last result (new boards, and boards with no result, included).
 */
export function boardsToCheck(ids, kept, now, a) {
  if (a.boards) return String(a.boards).split(',')
  if (a.all) return [...ids]
  return ids.filter((id) => !kept[id] || kept[id] !== now[id])
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const fp = fingerprints('scripts/lab-audit.mjs')
  for (const [id, h] of Object.entries(fp)) console.log(`${h}  ${id}`)
}
