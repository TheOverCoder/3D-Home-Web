// The formula of every law as a sticker, out of its `math` line alone: `node lab/emoji/formulas.mjs [folder]`. Run it after a law is
// added or its `math` is changed; nothing else is told of it. Writes `formulas.webp` (one picture of them all, at twice its size, for
// a phone) and `formulas.json` (where each is in it, and the text it was made from). With a folder it also writes there `formulas.png`:
// all of them, numbered, as the page shows them, on the dark ground and on the light one.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { extname, join, resolve } from 'node:path'
import { folder } from './folder.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const HERE = import.meta.dirname
const LAWS = join(HERE, '../physics/laws')
/** how high one is on the page (css points); baked twice as large */
const HIGH = 72
const AT = 2
const QUALITY = 0.66
/** the steps a soft shadow fades by (of 255): a picture keeps what is clear in it to the last point, and with every step there is it is twice the size */
const FADE = 16

const { drawings, style } = folder()
const laws = readdirSync(LAWS)
  .filter((id) => existsSync(join(LAWS, id, 'law.json')))
  .sort()
  .map((id) => ({ id, math: JSON.parse(readFileSync(join(LAWS, id, 'law.json'), 'utf8')).math, drawing: drawings[`law-${id}`] ?? null }))
const plain = laws.filter((l) => !l.drawing).map((l) => l.id)
if (plain.length) console.log(`no sticker of their own yet, so the formula stands alone: ${plain.join(', ')}`)

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 780, height: 800 }, deviceScaleFactor: 2 })
  // (the page reads the two modules from this folder; nothing goes to the net)
  await page.route('**/*', (r) => {
    const f = join(HERE, new URL(r.request().url()).pathname)
    return extname(f) === '.mjs' ? r.fulfill({ contentType: 'text/javascript', body: readFileSync(f, 'utf8') }) : r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  })
  await page.goto('http://emoji.local/')
  const { url, across, down, of, told } = await page.evaluate(
    async ({ laws, style, high, quality, fade }) => {
      const { formulaSticker, LOOK } = await import('/formula.mjs')
      if (!document.fonts.check(`${LOOK.weight} 20px ${LOOK.font}`)) throw new Error(`the font ${LOOK.font} is not on this computer`)
      const done = []
      for (const l of laws) done.push({ id: l.id, math: l.math, ...(await formulaSticker(l.math, l.drawing, style, high)) })
      // (the widest first, each on the first shelf that has room for it)
      const across = Math.round((LOOK.most * high) / LOOK.high) * 2
      const shelves = []
      const of = {}
      for (const d of done.toSorted((a, b) => b.canvas.width - a.canvas.width || (a.id < b.id ? -1 : 1))) {
        let k = shelves.findIndex((w) => w + d.canvas.width <= across)
        if (k < 0) k = shelves.push(0) - 1
        of[d.id] = { x: shelves[k], y: k * high, w: d.canvas.width, h: high, math: d.math }
        shelves[k] += d.canvas.width
      }
      const all = Object.assign(document.createElement('canvas'), { width: Math.max(...shelves), height: shelves.length * high })
      const g = all.getContext('2d', { willReadFrequently: true })
      for (const d of done) g.drawImage(d.canvas, of[d.id].x, of[d.id].y)
      const px = g.getImageData(0, 0, all.width, all.height)
      for (let k = 3; k < px.data.length; k += 4) px.data[k] = Math.round(px.data[k] / fade) * fade
      g.putImageData(px, 0, 0)
      const told = done.map((d) => `${d.id}: ${d.canvas.width / 2} wide, ${d.lines === 1 ? 'one line' : 'two lines'}, letters ${((d.em * high) / LOOK.high / 2).toFixed(1)}`)
      return { url: all.toDataURL('image/webp', quality), across: all.width, down: all.height, of: Object.fromEntries(done.map((d) => [d.id, of[d.id]])), told }
    },
    { laws, style, high: HIGH * AT, quality: QUALITY, fade: FADE },
  )
  const webp = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
  writeFileSync(join(HERE, 'formulas.webp'), webp)
  writeFileSync(join(HERE, 'formulas.json'), JSON.stringify({ at: AT, w: across, h: down, of, style }, null, 2) + '\n')
  console.log(told.join('\n'))
  console.log(`formulas.webp: ${laws.length} formulas, ${across} by ${down}, ${(webp.length / 1024).toFixed(1)} KB`)

  if (process.argv[2]) {
    const out = resolve(process.argv[2])
    mkdirSync(out, { recursive: true })
    const one = ({ x, y, w, h }) => `<i style="width:${w / AT}px;height:${h / AT}px;background:url(${url}) -${x / AT}px -${y / AT}px / ${across / AT}px auto"></i>`
    const row = ({ id }, k) => `<div><b>${k + 1}</b><span>${one(of[id])}</span><span class="light">${one(of[id])}</span></div>`
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin: 0; background: #1b2320; color: #9fb0a8; font: 700 13px sans-serif }
      div { display: grid; grid-template-columns: 30px 1fr 1fr; align-items: center } b { text-align: center }
      span { padding: 4px 8px } i { display: block } .light { background: #fffaf0 }
    </style>${laws.map(row).join('')}`)
    writeFileSync(join(out, 'formulas.png'), await page.screenshot({ fullPage: true }))
    console.log(`pictures: ${out}`)
  }
} finally {
  await browser.close()
}
