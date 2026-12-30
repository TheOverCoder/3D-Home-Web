// `node lab/engines/shoot/pack.mjs <pack> [--blind] [--numbers] [--baked <folder>] [--out <picture.png>]`: a pack of new acts
// (packs/README.md), its numbers and one picture of all of it, each act at its telling moments, near and 90 pixels high as
// on a phone. `--blind`: numbers in the names' place, and which is which in <picture>.key.txt; `--numbers`: no picture.
// The baked folder is people.mjs's (or BAKED); one browser at a time, by the lock file BROWSER_LOCK.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { bundle } from '../base/kit.mjs'

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { blind: { type: 'boolean' }, numbers: { type: 'boolean' }, baked: { type: 'string', default: process.env.BAKED }, out: { type: 'string' } },
})
const name = positionals[0]
const here = path.dirname(fileURLToPath(import.meta.url))
const packs = path.join(here, '../packs')
const library = path.join(here, '../motion/clips/library.bin')
if (!name || !existsSync(path.join(packs, name, 'acts.ts'))) {
  console.log(`which pack? (a folder of ${packs})`)
  process.exit(1)
}
const dir = mkdtempSync(path.join(os.tmpdir(), 'pack-'))
let bad = 0
try {
  const from = (file) => JSON.stringify(path.join(packs, file))
  writeFileSync(path.join(dir, 'in.ts'), `export * from ${from('report.ts')}\nexport { ROWS } from ${from(`${name}/rows.ts`)}\nexport { SHOTS } from ${from(`${name}/shots.ts`)}\n`)
  await bundle(path.join(dir, 'in.ts'), path.join(dir, 'in.mjs'), 'node')
  const { numbers, sheet, ROWS, SHOTS } = await import(pathToFileURL(path.join(dir, 'in.mjs')).href)
  if (!o.blind) {
    const { lines, faults } = numbers(name, ROWS, SHOTS, library)
    console.log([...lines, '', faults.length ? `${faults.length} to mend:` : 'nothing to mend', ...faults].join('\n'))
    bad = faults.length ? 1 : 0
  }
  const { job, key } = sheet(name, SHOTS, o.blind)
  if (!o.numbers && key.length) {
    if (!o.baked) throw new Error('no baked people: --baked <folder>, or BAKED (lab/people/build.mjs makes one)')
    const out = path.resolve(o.out ?? path.join(os.tmpdir(), `pack-${name}${o.blind ? '-blind' : ''}.png`))
    if (!existsSync(path.join(o.baked, 'library.bin'))) copyFileSync(library, path.join(o.baked, 'library.bin'))
    writeFileSync(path.join(dir, 'job.json'), JSON.stringify(job))
    const lock = process.env.BROWSER_LOCK ?? path.join(os.tmpdir(), 'browser.lock')
    const r = spawnSync('flock', [lock, process.execPath, path.join(here, 'people.mjs'), o.baked, path.join(dir, 'job.json'), out, path.join(here, '../motion/shoot.ts')], { encoding: 'utf8' })
    if (r.status) throw new Error(`no picture: ${r.error?.message ?? r.stdout + r.stderr}`)
    if (o.blind) writeFileSync(`${out}.key.txt`, key.join('\n') + '\n')
    console.log(out)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
process.exit(bad)
