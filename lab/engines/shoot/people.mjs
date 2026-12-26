// `node lab/engines/shoot/people.mjs <baked folder> <job.json> <picture.png> [page.ts]`: people in a row, as the job says
// (PeopleShot in shoot/people.ts). The baked folder is lab/people/build.mjs's `<folder>/baked`. A page of your own that
// sets `window.shoot` may take the place of shoot/people.ts.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { bundle } from '../base/kit.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const [baked, job, out, own] = process.argv.slice(2)
const o = JSON.parse(readFileSync(job, 'utf8'))
const dir = mkdtempSync(path.join(os.tmpdir(), 'people-'))
let bad = false
try {
  await bundle(own ? path.resolve(own) : path.join(here, 'people.ts'), path.join(dir, 'page.js'))
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: o.W, height: o.H } })
  p.on('pageerror', (e) => ((bad = true), console.log('ERROR', e.message)))
  p.on('console', (m) => /GPU stall|GL Driver/.test(m.text()) || console.log(m.text().slice(0, 900)))
  await p.route('http://x.test/**', (r) => {
    const u = new URL(r.request().url()).pathname
    if (u === '/s.js') return r.fulfill({ contentType: 'text/javascript', body: readFileSync(path.join(dir, 'page.js')) })
    if (u.startsWith('/bin/')) return r.fulfill({ contentType: 'application/octet-stream', body: readFileSync(path.join(baked, u.slice(5))) })
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body style="margin:0"><script type=module src=/s.js></script>' })
  })
  await p.goto('http://x.test/')
  await p.waitForFunction(() => window.shoot, null, { timeout: 15000 })
  console.log(await p.evaluate((q) => window.shoot(q), o))
  await p.screenshot({ path: out })
  await b.close()
} finally {
  rmSync(dir, { recursive: true, force: true })
}
process.exit(bad ? 1 : 0)
