// `node lab/people/build.mjs <folder> [bake] [join] [app] [pictures]`: makes the engines' page into a folder that any server can give.
// `bake`: every part and what it covers (about a minute and a half; `join`: only put into the page again); `app`: the page; `pictures`: one of each part and
// each person, taken from the page itself, on one sheet. With none named, all three. The page is `<folder>/page`; the parts
// as they are baked stay beside it.
import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { cpus } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { bundle } from '../engines/base/kit.mjs'
import { folder } from '../emoji/folder.mjs'
import { scan } from '../engines/base/scan.mjs'
import { laws } from '../physics/laws.mjs'
import { tagged } from '../physics/tags.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const run = promisify(execFile)
const [to, ...want] = process.argv.slice(2)
if (!to) throw new Error('where to?')
const does = (k) => !want.length || want.includes(k)
const out = path.join(to, 'page')
const b = path.join(to, 'baked')
for (const d of [b, path.join(out, 'p')]) mkdirSync(d, { recursive: true })
if (does('bake')) {
  const maker = path.join(to, 'bake.mjs')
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
  const ids = (await ask('ids')).trim().split('\n')
  await each('part', ids)
  await each('over', (await ask('covers')).trim().split('\n'))
  console.log('baked')
}
if (does('bake') || want.includes('join')) {
  const ids = JSON.parse(readFileSync(path.join(b, 'parts.json'), 'utf8')).map((c) => c.id)
  // a part and what it covers go in one file: how long the first is, then the two
  for (const id of ids) {
    const part = readFileSync(path.join(b, `${id}.bin`))
    const over = path.join(b, `${id}.over.bin`)
    const head = Buffer.alloc(4)
    head.writeUInt32LE(part.length)
    writeFileSync(path.join(out, 'p', `${id}.bin`), Buffer.concat([head, part, existsSync(over) ? readFileSync(over) : Buffer.alloc(0)]))
  }
  cpSync(path.join(b, 'parts.json'), path.join(out, 'p/parts.json'))
}
if (does('app')) {
  // (whatever engines there are now: page/scanned.ts)
  scan()
  await bundle(path.join(here, '../engines/page/main.ts'), path.join(out, 'app.js'), 'browser', true)
  await bundle(path.join(here, '../engines/clothes/tailor.worker.ts'), path.join(out, 'tailor.js'), 'browser', true)
  await bundle(path.join(here, 'engine/cut.worker.ts'), path.join(out, 'cut.js'), 'browser', true)
  cpSync(path.join(here, '../engines/motion/clips/library.bin'), path.join(out, 'library.bin'))
  cpSync(path.join(here, '../emoji/sheet.webp'), path.join(out, 'emoji.webp'))
  cpSync(path.join(here, '../emoji/formulas.webp'), path.join(out, 'formulas.webp'))
  writeFileSync(path.join(out, 'emoji.json'), JSON.stringify(folder().drawings))
  writeFileSync(path.join(out, 'laws.json'), JSON.stringify(laws()))
  // (every law of nature with a switch, and where its tag stands in the code now)
  writeFileSync(path.join(out, 'physics.json'), JSON.stringify(tagged()))
  // (which page this is, for the reports that are kept: the commit, and when it was made)
  const { stdout } = await run('git', ['rev-parse', '--short', 'HEAD'], { cwd: here }).catch(() => ({ stdout: '' }))
  const build = `${stdout.trim()} ${new Date().toISOString().slice(0, 16)}`.trim()
  const page = (f) => readFileSync(path.join(here, '../engines/page', f), 'utf8')
  const css = `<style>\n${page('tokens.css')}${page('page.css')}</style>`
  writeFileSync(
    path.join(out, 'index.html'),
    page('index.html')
      .replace('<html ', `<html data-build="${build}" `)
      .replace(/<style>[^]*?<\/style>/, () => css),
  )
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
    nails: [0.9, 0.745, 0.2, 0.08],
    pierce: [0.3, 1.6, 0.26],
    hands: [0.9, 0.82, 0.4, 0.2],
    wrist: [0.9, 0.88, 0.34, 0.2],
    jewel: [0.2, 1.36, 0.42],
    back: [2.4, 1.15, 0.9],
  }
  // (small on an ear; a bib with the trousers)
  const OWN = { dungarees: [0.35, 0.72, 1.5], pinafore: [0.35, 0.72, 1.5], 'ear-studs': [1.25, 1.57, 0.19, 0.16], 'hearing-aid': [1.25, 1.59, 0.19, 0.16] }
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } })
  await page.goto(at)
  await page.waitForFunction(() => window.creator?.stage.person, null, { timeout: 60000 })
  await page.addStyleTag({
    content: '#stage{position:fixed!important;inset:0 auto auto 0!important;width:210px!important;height:240px!important;min-height:0!important;z-index:9}#top,#dice,#zoom{display:none!important}',
  })
  const jobs = await page.evaluate(() => {
    const c = window.creator
    c.stage.still = true
    return { parts: [...c.cards().values()].filter((q) => !window.creator.BARE.includes(q.slot)).map((q) => ({ id: q.id, slot: q.slot, bare: q.instead ?? [] })), people: c.people() }
  })
  const shots = []
  const shoot = async () => {
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
    shots.push((await page.screenshot({ type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: 210, height: 240 } })).toString('base64'))
  }
  for (const j of jobs.parts) {
    await page.evaluate(async ([part, view]) => window.creator.pose(part, view), [j, OWN[j.id] ?? VIEW[j.slot]])
    await shoot()
  }
  for (const k of jobs.people) {
    await page.evaluate(async (who) => window.creator.portrait(who), k)
    await shoot()
  }
  // (all on one sheet, ten in a row, in the order the page knows: the parts, then the people)
  const sheet = await page.evaluate(async (all) => {
    const c = document.createElement('canvas')
    c.width = 1680
    c.height = Math.ceil(all.length / 10) * 192
    const g = c.getContext('2d')
    for (const [k, d] of all.entries()) {
      const i = new Image()
      i.src = `data:image/jpeg;base64,${d}`
      await i.decode()
      g.drawImage(i, (k % 10) * 168, Math.floor(k / 10) * 192, 168, 192)
    }
    return c.toDataURL('image/jpeg', 0.84).split(',')[1]
  }, shots)
  writeFileSync(path.join(out, 'pictures.jpg'), Buffer.from(sheet, 'base64'))
  await browser.close()
  server.close()
  console.log('pictures', jobs.parts.length + jobs.people.length)
}
