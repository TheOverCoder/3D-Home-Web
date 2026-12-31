// Every drawing in `svg/`, framed by the kit, made into the page's one small sheet: `node lab/emoji/make.mjs [folder]`.
// Writes `sheet.webp` (96 px each) and `sheet.json` (which word is where). With a folder it also writes there a picture of
// each at 512 px and `all.png`: every sticker large, and at 44, 28 and 20 px on the dark ground and on the light one.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { sticker } from './kit.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const HERE = import.meta.dirname
const SIZE = 96
const COLS = 6
const QUALITY = 0.9
const PAGES = 3

const words = JSON.parse(readFileSync(join(HERE, 'words.json'), 'utf8'))
const ids = Object.keys(words).filter((id) => existsSync(join(HERE, 'svg', `${id}.svg`)))
const missing = Object.keys(words).filter((id) => !ids.includes(id))
if (missing.length) console.log(`no drawing yet: ${missing.join(', ')}`)
const stickers = ids.map((id) => sticker(readFileSync(join(HERE, 'svg', `${id}.svg`), 'utf8')))
const cols = Math.min(COLS, ids.length)

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
try {
  // Each is drawn once, large; the small ones are that picture made smaller, so every size shows the same light. The
  // drawing is the slow part, so a few pages share it.
  const draw = async (mine) => {
    const page = await (await browser.newContext()).newPage()
    return page.evaluate(
      async ({ mine, SIZE }) => {
        const done = []
        for (const svg of mine) {
          const img = new Image()
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
          await img.decode()
          const at = (from, size) => {
            const c = Object.assign(document.createElement('canvas'), { width: size, height: size })
            Object.assign(c.getContext('2d'), { imageSmoothingQuality: 'high' }).drawImage(from, 0, 0, size, size)
            return c
          }
          const big = at(img, 512)
          done.push({ large: big.toDataURL('image/png'), small: at(big, SIZE).toDataURL('image/png') })
        }
        return done
      },
      { mine, SIZE },
    )
  }
  const parts = await Promise.all(Array.from({ length: PAGES }, (_, p) => draw(stickers.filter((_, i) => i % PAGES === p))))
  const pictures = stickers.map((_, i) => parts[i % PAGES][Math.floor(i / PAGES)])
  const large = pictures.map((p) => p.large)
  const small = pictures.map((p) => p.small)

  const page = await browser.newPage({ viewport: { width: 1180, height: 800 }, deviceScaleFactor: 2 })
  const sheet = await page.evaluate(
    async ({ small, SIZE, cols, QUALITY }) => {
      const all = Object.assign(document.createElement('canvas'), { width: cols * SIZE, height: Math.ceil(small.length / cols) * SIZE })
      for (const [i, src] of small.entries()) {
        const img = Object.assign(new Image(), { src })
        await img.decode()
        all.getContext('2d').drawImage(img, (i % cols) * SIZE, Math.floor(i / cols) * SIZE)
      }
      return all.toDataURL('image/webp', QUALITY)
    },
    { small, SIZE, cols, QUALITY },
  )
  const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
  writeFileSync(join(HERE, 'sheet.webp'), bytes(sheet))
  const of = Object.fromEntries(ids.map((id, i) => [id, i]))
  writeFileSync(join(HERE, 'sheet.json'), JSON.stringify({ size: SIZE, cols, count: ids.length, of, words: Object.fromEntries(ids.map((id) => [words[id], id])) }, null, 2) + '\n')
  console.log(`sheet.webp: ${ids.length} stickers, ${(bytes(sheet).length / 1024).toFixed(1)} KB`)

  if (process.argv[2]) {
    const out = resolve(process.argv[2])
    mkdirSync(out, { recursive: true })
    ids.forEach((id, i) => writeFileSync(join(out, `${id}.png`), bytes(large[i])))
    const row = (i) => [44, 28, 20].map((s) => `<img src="${small[i]}" width="${s}" height="${s}">`).join('')
    const cards = ids.map(
      (id, i) => `<figure><div class="big"><img src="${large[i]}" width="190" height="190"><figcaption>${words[id]}</figcaption></div>
        <div class="small"><div class="dark">${row(i)}</div><div class="light">${row(i)}</div></div></figure>`,
    )
    await page.setContent(`<!doctype html><html dir="rtl"><meta charset="utf-8"><style>
      body { margin: 0; padding: 16px; background: #e9e4dc; font: 700 20px 'DejaVu Sans', sans-serif; color: #1b2320 }
      main { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px }
      figure { margin: 0; border-radius: 18px; overflow: hidden; background: #fffaf0 }
      .big { text-align: center; padding: 10px 6px 12px } .big img { display: block; margin: 0 auto 4px }
      .small { display: grid; grid-template-columns: 1fr 1fr } .small div { display: flex; gap: 8px; align-items: center; justify-content: center; height: 62px }
      .dark { background: #1b2320 } .light { background: #fffaf0; border-top: 1px solid #e9e4dc; box-sizing: border-box }
    </style><main>${cards.join('')}</main></html>`)
    writeFileSync(join(out, 'all.png'), await page.screenshot({ fullPage: true }))
    console.log(`pictures: ${out}`)
  }
} finally {
  await browser.close()
}
