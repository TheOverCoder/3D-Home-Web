// Every drawing in `svg/`, dressed by the kit and the user's settings, made into the page's one small sheet:
// `node lab/emoji/make.mjs [folder]`. Writes `sheet.webp` (96 px each) and `sheet.json` (which word is where, and by which
// settings it was made). With a folder it also writes there a picture of each at 512 px and `all.png`: every sticker large, and
// at 44, 28 and 20 px on the dark ground and on the light one.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { folder } from './folder.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const HERE = import.meta.dirname
const SIZE = 96
const COLS = 6
const QUALITY = 0.82
const PAGES = 3

const { ids, words, all, drawings, style, missing, nameless } = folder()
if (missing.length) console.log(`no drawing yet: ${missing.join(', ')}`)
if (nameless.length) console.log(`no word in words.json: ${nameless.join(', ')}`)
const list = ids.map((id) => drawings[id])
const kit = `data:text/javascript;charset=utf-8,${encodeURIComponent(readFileSync(join(HERE, 'kit.mjs'), 'utf8'))}`
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 800 }, deviceScaleFactor: 2 })
  const sheet = await page.evaluate(
    async ({ kit, list, style, SIZE, COLS, QUALITY }) => (await (await import(kit)).sheetOf(list, style, { cell: SIZE, cols: COLS })).toDataURL('image/webp', QUALITY),
    { kit, list, style, SIZE, COLS, QUALITY },
  )
  writeFileSync(join(HERE, 'sheet.webp'), bytes(sheet))
  const of = Object.fromEntries(ids.map((id, i) => [id, i]))
  writeFileSync(
    join(HERE, 'sheet.json'),
    JSON.stringify({ size: SIZE, cols: Math.min(COLS, ids.length), count: ids.length, of, words: Object.fromEntries(ids.flatMap((id) => all[id].map((w) => [w, id]))), style }, null, 2) + '\n',
  )
  console.log(`sheet.webp: ${ids.length} stickers, ${(bytes(sheet).length / 1024).toFixed(1)} KB`)

  if (process.argv[2]) {
    const out = resolve(process.argv[2])
    mkdirSync(out, { recursive: true })
    // (the large ones are the slow part, so a few pages share them)
    const draw = async (mine) => {
      const p = await (await browser.newContext()).newPage()
      return p.evaluate(
        async ({ kit, mine, style }) => {
          const { stickerOf } = await import(kit)
          const done = []
          for (const d of mine) done.push((await stickerOf(d, style, 512)).toDataURL('image/png'))
          return done
        },
        { kit, mine, style },
      )
    }
    const parts = await Promise.all(Array.from({ length: PAGES }, (_, p) => draw(list.filter((_, i) => i % PAGES === p))))
    const large = list.map((_, i) => parts[i % PAGES][Math.floor(i / PAGES)])
    ids.forEach((id, i) => writeFileSync(join(out, `${id}.png`), bytes(large[i])))
    const row = (i) =>
      [44, 28, 20]
        .map((s) => `<i style="width:${s}px;height:${s}px;background-position:-${(i % COLS) * s}px -${Math.floor(i / COLS) * s}px;background-size:${Math.min(COLS, ids.length) * s}px auto"></i>`)
        .join('')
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
      /* (the sheet is written once: once for every small one, the page was longer than a text may be) */
      .small i { display: block; flex: none; background-image: url(${sheet}) }
      .dark { background: #1b2320 } .light { background: #fffaf0; border-top: 1px solid #e9e4dc; box-sizing: border-box }
    </style><main>${cards.join('')}</main></html>`)
    writeFileSync(join(out, 'all.png'), await page.screenshot({ fullPage: true }))
    console.log(`pictures: ${out}`)
  }
} finally {
  await browser.close()
}
