// A word, and at once the pictures people name with it: `node lab/emoji/find.mjs <out.png> "תיק צד" "גבוה" [eyebrows …]`.
// Every phrase is looked for whole and then word by word, in Hebrew or in English. One run for a whole round: one picture, a
// line for each phrase, and the same in words. It only shows which thing, from which side, is known at once by its name (and
// what else people called it): it is learnt from, never copied or traced, and nothing of it is kept in the project.
//
// Where from (fetched once into a cache outside the project, then nothing is asked of the net):
// - MultiPic v9 (figshare 19328939): 500 drawings named by people, Hebrew among them, with how many said that very word;
// - Hirosh, Kreiner & Degani 2025: 323 things named by 449 Hebrew speakers (its numbers; its pictures are not fetched);
// - the emoji's own Hebrew and English names (Unicode CLDR), with drawings of Fluent Emoji (MIT): moods, acts, qualities.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const CACHE = join(process.env.EMOJI_FIND ?? join(homedir(), '.cache/emoji-find'))
const [out, ...asked] = process.argv.slice(2)
if (!asked.length) {
  console.error('usage: node lab/emoji/find.mjs <out.png> <word or phrase> …')
  process.exit(1)
}
const from = Date.now()
/** a file of the cache, fetched if it is not there; null when it cannot be had now (the rest goes on without it) */
function had(name, url) {
  const at = join(CACHE, name)
  if (existsSync(at) && statSync(at).size) return at
  mkdirSync(CACHE, { recursive: true })
  try {
    execFileSync('curl', ['-sfSL', '-m', '120', '-o', `${at}.part`, url], { stdio: ['ignore', 'ignore', 'pipe'] })
    if (!statSync(`${at}.part`).size) throw new Error('it came empty')
    renameSync(`${at}.part`, at)
    return at
  } catch (x) {
    console.log(
      `(not had now, looked without it: ${name}: ${
        String(x.stderr ?? x.message)
          .trim()
          .split('\n')[0]
      })`,
    )
    return null
  }
}
/** one file out of an archive (read, never run) */
const inside = (archive, file) =>
  archive.endsWith('.zip') ? execFileSync('unzip', ['-p', archive, file], { maxBuffer: 2 ** 28 }) : execFileSync('tar', ['-xzOf', archive, file], { maxBuffer: 2 ** 28 })
const npm = (name, version) => had(`${name.replace(/\W+/g, '-')}.tgz`, `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${version}.tgz`)
function rowsOf(text, by = ',') {
  const rows = [[]]
  let [cell, quoted] = ['', false]
  for (let k = 0; k < text.length; k++) {
    const c = text[k]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[k + 1] === '"') cell += text[++k]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === by || c === '\n') {
      rows.at(-1).push(cell)
      cell = ''
      if (c === '\n') rows.push([])
    } else if (c !== '\r') cell += c
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell)
  const [head, ...body] = rows.filter((r) => r.length > 1)
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, '').trim(), (r[i] ?? '').trim()])))
}

// ── words ──
const LAST = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
const plain = (t) =>
  t
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/['׳"״`’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const words = (t) => plain(t).split(' ').filter(Boolean)
/** A word as it may be met: one of many, of a feminine, before another word. (A root of two letters is any word's.) */
function forms(word) {
  const w = [...word].map((c) => LAST[c] ?? c).join('')
  const l = /[a-z]/.test(w)
    ? [w.replace(/s$/, ''), w.replace(/es$/, '')]
    : [w.replace(/י?ימ$/, ''), w.replace(/י?ות$/, ''), w.replace(/ות$/, 'ה'), w.replace(/ת$/, 'ה'), w.replace(/[הי]$/, ''), w.replace(/י$/, 'ה'), w.replace(/ות$/, 'ית')]
  return new Set([w, ...l.filter((q) => q.length > 2)])
}
const alike = (a, b) => [...a].some((w) => b.has(w))
const formsOf = (t) => words(t).map(forms)

// ── what there is to find: { src, name, en, sure, others, find: [[name, how well]], pic } ──
/** Read out of the three, once; kept beside them, so the next time it is only opened. */
function gathered() {
  const all = []
  const file = had('multipic.csv', 'https://ndownloader.figshare.com/files/61770304')
  const drawn = had('multipic.zip', 'https://ndownloader.figshare.com/files/34462376')
  if (file) {
    const table = rowsOf(readFileSync(file, 'utf8'), ';')
    const of = (language) => new Map(table.filter((r) => r.Language === language).map((r) => [r.Code, r]))
    const [hebrew, english] = [of('Hebrew'), of('American English')]
    for (const [code, r] of hebrew) {
      const sure = +r['Modal Response Percentage'].replace(',', '.') / 100
      const en = english.get(code)?.['Modal Response'] ?? ''
      all.push({
        src: 'MultiPic',
        name: r['Modal Response'],
        en,
        sure,
        find: [[r['Modal Response'], sure], [en, sure * 0.9]], // prettier-ignore
        pic: drawn ? `MultiPic Dataset Pictures/PICTURE_${code}.png` : undefined,
      })
    }
  }
  const hirosh = had('hirosh.csv', 'https://github.com/SemanticPriming/semanticprimeR/releases/download/data-v1.8/Hirosh2025.csv')
  if (hirosh)
    for (const r of rowsOf(readFileSync(hirosh, 'utf8'))) {
      const others = r.other_responses_hebrew_l1.split(',').map((w) => w.replace(/[\d().]+/g, '').trim()).filter(Boolean) // prettier-ignore
      const en = r.translate_word_english_modal_l1
      const sure = +r.name_agreement_hebrew_l1
      all.push({ src: 'Hirosh 2025', name: r.word_hebrew_modal_l1, en, sure, others, find: [[r.word_hebrew_modal_l1, sure], [en, sure * 0.9], ...others.map((w) => [w, 0.12])] })
    }
  const [he, more, art] = [npm('cldr-annotations-full', '48.0.0'), npm('cldr-annotations-derived-full', '48.0.0'), npm('@iconify-json/fluent-emoji-flat', '1.2.6')]
  if (he && art) {
    const said = (l) => ({
      ...JSON.parse(inside(he, `package/annotations/${l}/annotations.json`)).annotations.annotations,
      ...(more ? JSON.parse(inside(more, `package/annotationsDerived/${l}/annotations.json`)).annotationsDerived.annotations : {}),
    })
    const [hebrew, english] = [said('he'), said('en')]
    const chars = JSON.parse(inside(art, 'package/chars.json'))
    const { icons } = JSON.parse(inside(art, 'package/icons.json'))
    for (const [c, v] of Object.entries(hebrew)) {
      const code = Array.from(c, (q) => q.codePointAt(0).toString(16)).filter((q) => q !== 'fe0f').join('-') // prettier-ignore
      const icon = icons[chars[code]]
      // (one of each: not again in every skin)
      if (!icon || !v.tts || /[\u{1F3FB}-\u{1F3FF}]/u.test(c)) continue
      const en = english[c]
      all.push({
        src: 'emoji',
        name: v.tts[0],
        en: en?.tts?.[0] ?? '',
        find: [[v.tts[0], 0.85], ...(v.default ?? []).map((w) => [w, 0.29]), [en?.tts?.[0] ?? '', 0.8], ...(en?.default ?? []).map((w) => [w, 0.25])],
        pic: icon.body,
      })
    }
  }
  return all
}
const INDEX = join(CACHE, 'index-1.json')
const all = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : gathered()
// (kept only when all of it was had)
if (!existsSync(INDEX) && new Set(all.map((e) => e.src)).size === 3 && all.some((e) => e.src === 'MultiPic' && e.pic)) writeFileSync(INDEX, JSON.stringify(all))
/** the picture itself: a drawing's own text, or a file of the archive */
const seen = ({ pic }) =>
  pic.startsWith('<')
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${pic}</svg>`)}`
    : `data:image/png;base64,${inside(join(CACHE, 'multipic.zip'), pic).toString('base64')}`

/** a name of its own, and not one of the words that lead to it */
const SAID = 0.3
/** How well a thing answers: the very name first, then a name that has the word in it. */
function answers(phrase) {
  const parts = formsOf(phrase)
  const of = (e) =>
    Math.max(
      ...e.find.map(([name, sure]) => {
        const has = formsOf(name)
        if (!has.length || !parts.every((p) => has.some((w) => alike(p, w)))) return 0
        const whole = has.length === parts.length
        // (its very name, letter for letter, before one like it)
        return whole && sure >= SAID ? 1 + sure + (plain(name) === plain(phrase) ? 0.05 : 0) : sure * (parts.length / has.length)
      }),
    )
  const l = all.map((e) => ({ e, fits: of(e) })).filter((q) => q.fits > 0.08).sort((a, b) => b.fits - a.fits) // prettier-ignore
  // (where its own name was found, what only leads to it says nothing more)
  return l.filter((q) => l[0].fits < 1 || q.fits > 0.35)
}
const EACH = 5
const rows = asked.flatMap((phrase) => {
  const l = answers(phrase)
  const parts = words(phrase)
  // (a phrase nobody named whole is looked for by its words, each by itself)
  return [{ phrase, l }, ...(parts.length > 1 ? parts.map((w) => ({ phrase: w, of: phrase, l: answers(w) })) : [])]
})
const percent = (e) => (e.sure ? `${Math.round(e.sure * 100)}%` : '')
for (const r of rows) {
  const best = r.l
    .slice(0, EACH)
    .map(({ e }) => `${e.name}${e.en ? ` / ${e.en}` : ''}${e.sure ? ` ${percent(e)} said so${e.others?.length ? ` (others: ${e.others.slice(0, 3).join(', ')})` : ''}` : ''} [${e.src}]`)
  console.log(`${r.of ? '   ' : ''}${r.phrase}: ${best.length ? best.join('; ') : 'nothing'}`)
}

// ── the picture ──
const safe = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 860, height: 400 } })
  const line = (r) => {
    const l = r.l.filter(({ e }) => e.pic).slice(0, EACH)
    const cards = l.map(({ e }) => `<figure><img src="${seen(e)}"><figcaption>${safe(e.name)} <b>${percent(e)}</b></figcaption></figure>`)
    return `<section class="${r.of ? 'part' : ''}"><h2>${safe(r.phrase)}</h2>${cards.join('') || '<p>אין תמונה</p>'}</section>`
  }
  await page.setContent(`<!doctype html><html dir="rtl"><meta charset="utf-8"><style>
    body { margin: 0; padding: 10px; background: #fff; font: 15px 'DejaVu Sans', sans-serif }
    section { display: flex; gap: 10px; align-items: center; min-height: 60px; border-top: 2px solid #333; padding: 6px } .part { border-top: 1px solid #ccc; padding-inline-start: 40px }
    h2 { width: 150px; font-size: 19px; margin: 0; flex: none } .part h2 { width: 110px; font-size: 16px; font-weight: 400 }
    figure { margin: 0; width: 112px; text-align: center; font-size: 12px } img { width: 84px; height: 84px; object-fit: contain }
  </style>${rows.map(line).join('')}</html>`)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
  writeFileSync(resolve(out), await page.screenshot({ fullPage: true }))
} finally {
  await browser.close()
}
console.log(`${resolve(out)} (${((Date.now() - from) / 1000).toFixed(1)} s)`)
