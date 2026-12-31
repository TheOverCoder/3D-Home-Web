// A word, and at once the pictures people know it by: `node lab/emoji/find.mjs <out.png> "גבוה" "גבות דקות" "תיק צד" …`.
// Every phrase is looked for whole and then word by word, in Hebrew. One run for a whole round: one picture, a line for
// each, and the same in words. It only shows which thing, from which side, is known at once by its name (and what else
// people called it): it is learnt from, never copied or traced, and nothing of it is kept in the project.
//
// Where from (fetched once into a cache outside the project; no emoji among them):
// - MultiPic (CC BY): 750 drawings named by people, 500 of them in Hebrew, and how many said that very word;
// - ARASAAC (CC BY-NC-SA, the Government of Aragon): 13,900 pictograms made for those who speak by pictures, named in
//   Hebrew: things, qualities and acts (tall, thin, heavy, to leak);
// - Mulberry (CC BY-SA): 3,400 more of that kind, in English: found by the English the others give the word;
// - Hirosh, Kreiner & Degani 2025: 323 things named by 449 Hebrew speakers (its numbers; its pictures cannot be had).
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
const inside = (archive, file) => execFileSync('unzip', ['-p', join(CACHE, archive), file], { maxBuffer: 2 ** 28 })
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
    : [w.replace(/י?ימ$/, ''), w.replace(/י?ות$/, ''), w.replace(/ות$/, 'ה'), w.replace(/([^ו])ת$/, '$1ה'), w.replace(/[הי]$/, ''), w.replace(/י$/, 'ה'), w.replace(/ות$/, 'ית')]
  return new Set([w, ...l.filter((q) => q.length > 2)])
}
const alike = (a, b) => [...a].some((w) => b.has(w))
const known = new Map()
const formsOf = (t) => known.get(t) ?? known.set(t, words(t).map(forms)).get(t)

// ── what there is to find: { src, name, en, sure, others, find: [[name, how well]], pic } ──
/** Read out of them all, once; kept beside them, so the next time it is only opened. */
function gathered() {
  const all = []
  const file = had('multipic.csv', 'https://ndownloader.figshare.com/files/61770304')
  const drawn = had('multipic-750.zip', 'https://www.bcbl.eu/bcbl-corporativa/wp-content/uploads/2015/05/colored_PNG.zip')
  const rest = had('multipic-en.zip', 'https://www.bcbl.eu/bcbl-corporativa/wp-content/uploads/2016/10/English_MultiPic.zip')
  if (file && drawn && rest) {
    const table = rowsOf(readFileSync(file, 'utf8'), ';')
    const hebrew = new Map(table.filter((r) => r.Language === 'Hebrew').map((r) => [`PICTURE_${r.Code}`, r]))
    // (the third without a Hebrew name is found by its English one)
    for (const r of rowsOf(inside('multipic-en.zip', '*_CSV.csv').toString('latin1'), ';')) {
      const he = hebrew.get(r.PICTURE)
      const [name, en] = [he?.['Modal Response'] ?? '', r.NAME1]
      const sure = he && +he['Modal Response Percentage'].replace(',', '.') / 100
      all.push({ src: 'MultiPic', name, en: [en], sure, find: name ? [[name, sure]] : [], pic: `colored PNG/${r.PICTURE}.png` })
    }
  }
  const hirosh = had('hirosh.csv', 'https://github.com/SemanticPriming/semanticprimeR/releases/download/data-v1.8/Hirosh2025.csv')
  if (hirosh)
    for (const r of rowsOf(readFileSync(hirosh, 'utf8'))) {
      const others = r.other_responses_hebrew_l1.split(',').map((w) => w.replace(/[\d().]+/g, '').trim()).filter(Boolean) // prettier-ignore
      const en = r.translate_word_english_modal_l1
      const sure = +r.name_agreement_hebrew_l1
      all.push({ src: 'Hirosh 2025', name: r.word_hebrew_modal_l1, en: [en], sure, others, find: [[r.word_hebrew_modal_l1, sure], ...others.map((w) => [w, 0.12])] })
    }
  const [he, en] = ['he', 'en'].map((l) => had(`arasaac-${l}.json`, `https://api.arasaac.org/v1/pictograms/all/${l}`))
  if (he && en) {
    const said = (e) => [...new Set(e.keywords.map((k) => k.keyword).filter(Boolean))]
    const english = new Map(JSON.parse(readFileSync(en, 'utf8')).map((e) => [e._id, said(e)]))
    for (const e of JSON.parse(readFileSync(he, 'utf8'))) {
      const names = said(e).filter((w) => /[א-ת]/.test(w))
      if (!names.length || e.sex || e.violence) continue
      const many = e.keywords.map((k) => k.plural).filter((w) => w && !names.includes(w))
      all.push({ src: 'ARASAAC', name: names[0], en: english.get(e._id) ?? [], others: names.slice(1), find: [...names, ...many].map((w, k) => [w, k ? 0.7 : 0.8]), pic: `${e._id}` })
    }
  }
  if (had('mulberry.zip', 'https://codeload.github.com/mulberrysymbols/mulberry-symbols/zip/refs/heads/master'))
    for (const r of rowsOf(inside('mulberry.zip', '*/symbol-info.csv').toString())) {
      // ("tie_shoelaces_,_to", "thin_2")
      const said = r['symbol-en'].replace(/_,_to$/, '').replace(/_\d+[a-z]?$/, '').replaceAll('_', ' ') // prettier-ignore
      all.push({ src: 'Mulberry', name: '', en: [said], find: [], pic: `mulberry-symbols-master/EN/${r['symbol-en']}.svg` })
    }
  return all
}
const INDEX = join(CACHE, 'index-5.json')
const all = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : gathered()
// (kept only when all of it was had)
if (!existsSync(INDEX) && new Set(all.map((e) => e.src)).size === 4) writeFileSync(INDEX, JSON.stringify(all))
/** the pictograms that are asked for now, all at once, those not had before */
function fetched(l) {
  const at = (id) => join(CACHE, `arasaac-${id}.png`)
  const want = [...new Set(l.filter((e) => e.src === 'ARASAAC').map((e) => e.pic))].filter((id) => !existsSync(at(id)))
  if (!want.length) return
  const each = want.flatMap((id) => ['-o', at(id), `https://static.arasaac.org/pictograms/${id}/${id}_300.png`])
  try {
    execFileSync('curl', ['-sfSL', '-m', '60', '--parallel', ...each], { stdio: 'ignore' })
  } catch {
    console.log('(some pictograms could not be had now)')
  }
}
/** the picture itself */
function seen({ src, pic }) {
  if (src === 'Mulberry') return `data:image/svg+xml;base64,${inside('mulberry.zip', pic).toString('base64')}`
  const png = src === 'ARASAAC' ? readFileSync(join(CACHE, `arasaac-${pic}.png`)) : inside('multipic-750.zip', pic)
  return `data:image/png;base64,${png.toString('base64')}`
}

/** a name of its own, and not one of the words that lead to it */
const SAID = 0.3
/** How well a thing answers: the very name first, then a name that has the word in it. */
function answers(phrase) {
  const parts = formsOf(phrase)
  const of = (e) =>
    Math.max(
      0,
      ...e.find.map(([name, sure]) => {
        const has = formsOf(name)
        if (!has.length || !parts.every((p) => has.some((w) => alike(p, w)))) return 0
        const whole = has.length === parts.length
        // (its very name, letter for letter, before one like it)
        return whole && sure >= SAID ? 1 + sure + (plain(name) === plain(phrase) ? 0.05 : 0) : sure * (parts.length / has.length)
      }),
    )
  const l = all.map((e) => ({ e, fits: of(e) })).filter((q) => q.fits > 0.08).sort((a, b) => b.fits - a.fits) // prettier-ignore
  // (where its own name was found, what only has the word in it says nothing more)
  const own = l.filter((q) => q.fits >= 1)
  if (!own.length) return l
  // (and by the English of its best, the drawings that are named in English alone)
  const english = new Set(own.slice(0, 6).flatMap((q) => q.e.en.slice(0, 2)).map(plain)) // prettier-ignore
  return [...own, ...all.filter((e) => !e.name && e.en.some((w) => english.has(plain(w)))).map((e) => ({ e, fits: 1 }))]
}
const EACH = 6
const rows = asked.flatMap((phrase) => {
  const parts = words(phrase)
  // (a phrase nobody named whole is looked for by its words, each by itself)
  return [{ phrase, l: answers(phrase) }, ...(parts.length > 1 ? parts.map((w) => ({ phrase: w, of: phrase, l: answers(w) })) : [])]
})
/** the best of each collection first, so one full of a word does not hide the others */
const few = (l) => {
  const met = {}
  return l.map((q) => ({ q, turn: (met[q.e.src] = (met[q.e.src] ?? 0) + 1) })).filter((q) => q.turn < 4).sort((a, b) => (b.q.fits > 1) - (a.q.fits > 1) || a.turn - b.turn).slice(0, EACH).map(({ q }) => q) // prettier-ignore
}
const percent = (e) => (e.sure ? `${Math.round(e.sure * 100)}%` : '')
for (const r of rows) {
  const best = few(r.l).map(
    ({ e }) => `${[e.name, e.en[0]].filter(Boolean).join(' / ')}${e.sure ? ` ${percent(e)} said so${e.others?.length ? ` (others: ${e.others.slice(0, 3).join(', ')})` : ''}` : ''} [${e.src}]`,
  )
  console.log(`${r.of ? '   ' : ''}${r.phrase}: ${best.length ? best.join('; ') : 'nothing'}`)
}

// ── the picture ──
fetched(rows.flatMap((r) => few(r.l.filter(({ e }) => e.pic)).map(({ e }) => e)))
const safe = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || '/opt/pw-browsers/chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 860, height: 400 } })
  const line = (r) => {
    const l = few(r.l.filter(({ e }) => e.pic))
    const cards = l.map(({ e }) => `<figure><img src="${seen(e)}"><figcaption>${safe(e.name || e.en[0])} <b>${percent(e)}</b><br><i>${e.src}</i></figcaption></figure>`)
    return `<section class="${r.of ? 'part' : ''}"><h2>${safe(r.phrase)}</h2>${cards.join('') || '<p>אין תמונה</p>'}</section>`
  }
  await page.setContent(`<!doctype html><html dir="rtl"><meta charset="utf-8"><style>
    body { margin: 0; padding: 10px; background: #fff; font: 15px 'DejaVu Sans', sans-serif }
    section { display: flex; gap: 10px; align-items: center; min-height: 60px; border-top: 2px solid #333; padding: 6px } .part { border-top: 1px solid #ccc; padding-inline-start: 40px }
    i { color: #777; font-size: 10px } h2 { width: 150px; font-size: 19px; margin: 0; flex: none } .part h2 { width: 110px; font-size: 16px; font-weight: 400 }
    figure { margin: 0; width: 112px; text-align: center; font-size: 12px } img { width: 84px; height: 84px; object-fit: contain }
  </style>${rows.map(line).join('')}</html>`)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
  writeFileSync(resolve(out), await page.screenshot({ fullPage: true }))
} finally {
  await browser.close()
}
console.log(`${resolve(out)} (${((Date.now() - from) / 1000).toFixed(1)} s)`)
