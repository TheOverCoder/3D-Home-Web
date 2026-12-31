// What a round of drawing begins with: `node lab/emoji/brief.mjs <the page's folder> <out folder> [id …]`. Says the user's laws as
// they stand (`style.json`), and saves what each word looks like in the game (`<id>.jpg`, cut out of the page's own sheet of
// pictures), so nobody waits for a picture while drawing. Without ids: every word that has no drawing yet. One run for a whole
// round, a few seconds. The folder is what `node lab/people/build.mjs <folder> app pictures` made.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize, resolve } from 'node:path'
import { folder } from './folder.mjs'
import { SETTINGS } from './kit.mjs'

const [from, to, ...asked] = process.argv.slice(2)
if (!to) {
  console.error('usage: node lab/emoji/brief.mjs <the page’s folder> <out folder> [id …]')
  process.exit(1)
}
const { style, words, missing } = folder()
console.log('The laws of drawing the user chose:')
for (const s of SETTINGS.filter((q) => q.to === 'maker')) console.log(`- ${s.label}: ${s.kind === 'choice' ? s.options.find(([id]) => id === style[s.id])[1] : style[s.id] || '(none)'}`)

const { chromium } = createRequire(import.meta.url)('playwright')
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' }
const server = createServer((q, r) => {
  try {
    const f = join(resolve(from), normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/$/, 'index.html'))
    const body = readFileSync(f)
    r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }).end(body)
  } catch {
    r.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } })
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => window.creator?.cards, null, { timeout: 60000 })
  const cut = await page.evaluate(
    async (ids) => {
      const c = window.creator
      const all = [...c.cards().values()].filter((q) => !c.BARE.includes(q.slot)).map((q) => q.id)
      const sheet = new Image()
      sheet.src = 'pictures.jpg'
      await sheet.decode()
      const [w, h] = [sheet.width / 10, 192]
      return ids.map((id) => {
        const at = all.indexOf(id)
        if (at < 0) return [id, null]
        const one = Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 })
        one.getContext('2d').drawImage(sheet, (at % 10) * w, Math.floor(at / 10) * h, w, h, 0, 0, w * 2, h * 2)
        return [id, one.toDataURL('image/jpeg', 0.9).split(',')[1]]
      })
    },
    asked.length ? asked : missing,
  )
  mkdirSync(resolve(to), { recursive: true })
  for (const [id, jpg] of cut) {
    if (jpg) writeFileSync(join(resolve(to), `${id}.jpg`), Buffer.from(jpg, 'base64'))
    console.log(`${id}: ${words[id] ?? '(no word in words.json)'}: ${jpg ? join(resolve(to), `${id}.jpg`) : 'no picture of it in the game'}`)
  }
} finally {
  await browser.close()
  server.close()
}
