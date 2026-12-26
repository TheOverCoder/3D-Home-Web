// `node lab/engines/shoot/shoot.mjs <engine> <picture.png> [n|a-b|seed,seed…] [style=id] [cols=6] [cell=260] [up=.35] [turn=.6] [scale=m] [night=1] [keep=key:word,…] [job=file.json]`
// Pictures of what an engine's dice make, on one sheet: the seed, the style, the triangles, the draws and the time under
// each. `job`: a list of things as shoot/page.ts knows them (a seed, a recipe, or `set` values over the usual ones).
// The engine is lab/engines/<engine>/engine.ts, its default export; `buildings/line:lines` is the one named lines in
// lab/engines/buildings/line.ts.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { bundle } from '../base/kit.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const [engine, out, ...rest] = process.argv.slice(2)
const [file, name] = engine.includes(':') ? engine.split(':') : [`${engine}/engine`, 'default']
const opt = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => a.split(/=(.*)/s)))
const which = rest.find((a) => !a.includes('=')) ?? '12'
const seeds = which.includes('-')
  ? Array.from({ length: +which.split('-')[1] - +which.split('-')[0] + 1 }, (_, k) => +which.split('-')[0] + k)
  : which.includes(',')
    ? which.split(',').map(Number)
    : Array.from({ length: +which }, (_, k) => k + 1)
const keep = opt.keep && Object.fromEntries(opt.keep.split(',').map((a) => a.split(':')))
const things = (opt.job ? JSON.parse(readFileSync(opt.job, 'utf8')) : seeds.map((seed) => ({ seed, style: opt.style, keep }))).map((t) => ({ turn: opt.turn ? +opt.turn : undefined, ...t }))
const cols = Math.min(+(opt.cols ?? 6), things.length)
const cell = +(opt.cell ?? 260)
const [W, H] = [cols * cell, Math.ceil(things.length / cols) * cell]
const dir = mkdtempSync(path.join(os.tmpdir(), 'shoot-'))
let bad = false
try {
  writeFileSync(
    path.join(dir, 'in.ts'),
    `import { ${name} as e } from ${JSON.stringify(path.join(here, '..', `${file}.ts`))}\nimport { sheet } from ${JSON.stringify(path.join(here, 'page.ts'))}\nsheet({ it: e })\n`,
  )
  await bundle(path.join(dir, 'in.ts'), path.join(dir, 'page.js'))
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  p.on('pageerror', (e) => ((bad = true), console.log('ERROR', e.message)))
  p.on('console', (m) => /GPU stall|GL Driver/.test(m.text()) || console.log(m.text().slice(0, 600)))
  await p.route('http://x.test/**', (r) =>
    r.request().url().endsWith('/s.js')
      ? r.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(dir, 'page.js')) })
      : r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body style="margin:0"><script type=module src=/s.js></script>' }),
  )
  await p.goto('http://x.test/')
  await p.waitForFunction(() => window.shoot, null, { timeout: 15000 })
  console.log(
    await p.evaluate((o) => window.shoot(o), {
      engine: 'it',
      W,
      H,
      cols,
      things,
      up: opt.up ? +opt.up : undefined,
      scale: opt.scale ? +opt.scale : undefined,
      near: opt.near ? +opt.near : undefined,
      night: !!opt.night,
    }),
  )
  await p.screenshot({ path: out })
  await b.close()
} finally {
  rmSync(dir, { recursive: true, force: true })
}
process.exit(bad ? 1 : 0)
