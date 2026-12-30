// `node lab/engines/checks/run.mjs <check> [--places 50] [--days 2] …`: a check of the page's tab, run here: the same report for the
// same settings. `--deep`: its deep size; `--short`: only what was found; `--json`: as data. With no name: all there are.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bundle } from '../base/kit.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const dir = mkdtempSync(path.join(tmpdir(), 'checks-'))
try {
  const out = path.join(dir, 'checks.mjs')
  await bundle(path.join(here, 'print.ts'), out, 'node')
  ;(await import(pathToFileURL(out).href)).main(process.argv.slice(2), path.join(here, '../motion/clips/library.bin'))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
