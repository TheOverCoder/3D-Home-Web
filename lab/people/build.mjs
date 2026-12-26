// `node lab/people/build.mjs <folder> [bake] [app] [pictures]`: makes the creator into a folder that any server can give.
// `bake`: every part and what it covers (about a minute and a half); `app`: the page; `pictures`: one of each part and
// each person, taken from the page itself. With none named, all three.
import { execFile } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { cpus } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { rolldown } from 'rolldown'

const here = path.dirname(fileURLToPath(import.meta.url))
const run = promisify(execFile)
const [out, ...want] = process.argv.slice(2)
if (!out) throw new Error('where to?')
const does = (k) => !want.length || want.includes(k)
const b = path.join(out, 'b')
for (const d of [b, path.join(out, 't')]) mkdirSync(d, { recursive: true })
const bundle = async (input, file, platform) => {
  const r = await rolldown({ input, platform, logLevel: 'silent' })
  await r.write({ file, format: 'esm' })
}
if (does('bake')) {
  const maker = path.join(out, '..', 'people-bake.mjs')
  await bundle(path.join(here, 'engine/bake.ts'), maker, 'node')
  const ask = async (...a) => (await run(process.execPath, [maker, b, ...a])).stdout
  const each = async (what, ids) => {
    const left = [...ids]
    await Promise.all(
      Array.from({ length: Math.max(1, cpus().length) }, async () => {
        for (let id = left.shift(); id; id = left.shift()) await ask(what, id)
      }),
    )
  }
  await ask('list')
  await each('part', (await ask('ids')).trim().split('\n'))
  await each('over', (await ask('covers')).trim().split('\n'))
  console.log('baked')
}
if (does('app')) {
  await bundle(path.join(here, 'creator/app.ts'), path.join(out, 'app.js'), 'browser')
  cpSync(path.join(here, 'creator/index.html'), path.join(out, 'index.html'))
  console.log('the page is built')
}
if (does('pictures')) {
  const { chromium } = await import('playwright')
  const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg' }
  const server = createServer((q, r) => {
    try {
      const f = path.join(out, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/$/, 'index.html'))
      const body = readFileSync(f)
      r.writeHead(200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream' }).end(body)
    } catch {
      r.writeHead(404).end()
    }
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const at = `http://127.0.0.1:${server.address().port}/`
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  // [side, height, how much of it, sideways]
  const VIEW = {
    top: [0.35, 1.2, 0.86],
    bottom: [0.35, 0.56, 1.24],
    over: [0.35, 1.06, 1.12],
    neck: [0.2, 1.32, 0.62],
    shoes: [0.75, 0.1, 0.42],
    socks: [0.6, 0.18, 0.5],
    hair: [0.55, 1.6, 0.58],
    beard: [0.35, 1.58, 0.36],
    hat: [0.4, 1.63, 0.56],
    glasses: [0.3, 1.62, 0.32],
    ears: [0.8, 1.57, 0.3],
    brows: [0, 1.645, 0.2],
    lashes: [0.15, 1.63, 0.2],
  }
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } })
  await page.goto(at)
  await page.waitForFunction(() => window.creator?.stage.person, null, { timeout: 60000 })
  await page.addStyleTag({
    content: '#stage{position:fixed!important;inset:0 auto auto 0!important;width:210px!important;height:240px!important;min-height:0!important;z-index:9}#top,#dice,#zoom{display:none!important}',
  })
  const jobs = await page.evaluate(() => {
    const c = window.creator
    c.stage.still = true
    return { parts: [...c.cards().values()].filter((q) => !['head', 'body', 'eyes'].includes(q.slot)).map((q) => ({ id: q.id, slot: q.slot, bare: q.instead ?? [] })), people: c.people() }
  })
  const shoot = async (name) => {
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
    await page.screenshot({ path: path.join(out, 't', `${name}.jpg`), type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 210, height: 240 } })
  }
  for (const j of jobs.parts) {
    await page.evaluate(async ([part, view]) => window.creator.pose(part, view), [j, ['dungarees', 'pinafore'].includes(j.id) ? [0.35, 0.72, 1.5] : VIEW[j.slot]])
    await shoot(j.id)
  }
  for (const k of jobs.people) {
    await page.evaluate(async (who) => window.creator.portrait(who), k)
    await shoot(`_${k}`)
  }
  await browser.close()
  server.close()
  console.log('pictures', jobs.parts.length + jobs.people.length)
}
