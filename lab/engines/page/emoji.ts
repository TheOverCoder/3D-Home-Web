import baked from '../../emoji/sheet.json'
import { artOf, boxOf, lookKey, paint, pictureOf, SETTINGS, settled, sheetOf, type Pictures, type Setting, type Style } from '../../emoji/kit.mjs'
import { boardOf } from './board'
import { onBrought } from './cloud'
import { choice, colour, head, range, toggle, type Item } from './field'
import { resets } from './reset'
import { openSheet } from './sheet'
import { sticker } from './sticker'
import { $, chip, el, keep, kept } from './ui'

// The page's settings: how the emoji look, for all of them at once. One stands large, and changes under the finger. Every
// control here is a row of lab/emoji/kit.mjs, every emoji a drawing of its folder: nothing is listed in this file. What the
// user chose is kept as theirs (cloud.ts), is laid on every sticker of the page, and is what their maker is given next.

export const KEY = 'emoji:mine'
const ids = Object.keys(baked.of)
// (of a few words that are one picture, the first is its name)
const wordOf = Object.fromEntries(
  Object.entries(baked.words as Record<string, string>)
    .reverse()
    .map(([w, id]) => [id, w]),
)
let style: Style = settled(kept(KEY))
/** which one stands large */
let one = kept<string>('emoji:one') ?? ids[0]
if (!ids.includes(one)) one = ids[0]

let asked: Promise<Record<string, string>> | null = null
/** The drawings themselves: asked for once, and only by whoever needs them. */
const drawings = () =>
  (asked ??= fetch('emoji.json')
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : Promise.reject(new Error(`emoji.json ${r.status}`))))
    .catch((x: unknown) => {
      asked = null
      throw x
    }))

// ── on the page ──
let laid = lookKey(settled(baked.style))
const usual = laid
let laying = 0
/** The user's settings on every sticker there is: the sheet that came with the page, or one painted here. */
async function lay() {
  const root = document.documentElement
  root.toggleAttribute('data-plain', !style.show)
  root.style.setProperty('--sticker', `${style.size}px`)
  const key = lookKey(style)
  if (key === laid) return
  const turn = ++laying
  if (key === usual) {
    root.style.removeProperty('--emoji')
    laid = key
    return
  }
  const all = await drawings()
  // (a breath after each, so a finger is never held up; the newest wins)
  const breath = () => new Promise<void>((ok, no) => setTimeout(() => (turn === laying ? ok() : no(new Error('newer')))))
  const list = ids.map((id) => all[id])
  const sheet = await sheetOf(list, style, { cell: baked.size, cols: baked.cols }, breath).catch((x: Error) => {
    if (x.message !== 'newer') throw x
    return null
  })
  if (!sheet || turn !== laying) return
  root.style.setProperty('--emoji', `url(${sheet.toDataURL('image/png')})`)
  laid = key
}
/** (a sheet that could not be painted: the page's own stays) */
export const layEmoji = () => lay().catch((x: unknown) => console.warn('the emoji are as they came', x))

// ── the large one ──
const BIG = 512
let art: { key: string; from: Pictures } | null = null
let showing = 0
async function show() {
  const turn = ++showing
  const to = $<HTMLCanvasElement>('one')
  $('one-name').textContent = wordOf[one]
  const key = `${one} ${lookKey(style, ['art'])} ${lookKey(style, ['look'])}`
  if (art?.key !== key) {
    const drawing = (await drawings())[one]
    const t = artOf(drawing, style, BIG, await boxOf(drawing))
    const [a, ground] = await Promise.all([pictureOf(t.art), pictureOf(t.ground)])
    if (turn !== showing) return
    art = { key, from: { art: a!, ground } }
  }
  const done = paint(art.from, style, BIG)
  to.width = to.height = BIG
  to.getContext('2d')!.drawImage(done, 0, 0)
  for (const c of document.querySelectorAll<HTMLCanvasElement>('#sizes canvas')) {
    const side = Math.round((+c.dataset.side! || Number(style.size)) * devicePixelRatio)
    c.width = c.height = side
    c.style.width = `${side / devicePixelRatio}px`
    Object.assign(c.getContext('2d')!, { imageSmoothingQuality: 'high' }).drawImage(done, 0, 0, side, side)
  }
}
let due = 0
const draw = () => {
  cancelAnimationFrame(due)
  due = requestAnimationFrame(() => {
    show().catch((x: unknown) => {
      console.error(x)
      $('one-name').textContent = 'האימוג׳י לא נטען'
    })
  })
}

// ── the controls, one for each row ──
const text = (s: Extract<Setting, { kind: 'range' }>) => (v: number) => (s.as ? `${Math.round(v * 100)}%` : String(Math.round(v * 100) / 100))
function set(id: string, to: number | string | boolean, live = false) {
  style = { ...style, [id]: to }
  draw()
  if (live) return
  // (only what is not as usual is kept: a new usual reaches whoever did not choose otherwise)
  keep(KEY, Object.fromEntries(SETTINGS.filter((s) => style[s.id] !== s.usual).map((s) => [s.id, style[s.id]])))
  void layEmoji()
  board().show()
}
function fieldOf(s: Setting): Item {
  const now = style[s.id]
  if (s.kind === 'range') return range(s.label, now as number, [s.min, s.max], text(s), (v, live) => set(s.id, v, live), { id: s.id, step: s.step, usual: s.usual })
  if (s.kind === 'colour') return colour(s.label, now as string, s.from, (c, live) => set(s.id, c, live), { id: s.id, usual: s.usual })
  if (s.kind === 'toggle') return toggle(s.label, now as boolean, (v) => set(s.id, v), { id: s.id })
  if (s.kind === 'choice') return choice(s.label, now as string, s.options, (v) => set(s.id, v), { id: s.id })
  const box = el('textarea', { value: now as string, maxLength: s.most, placeholder: 'למשל: בלי כתום' })
  box.setAttribute('aria-label', s.label)
  box.onchange = () => set(s.id, box.value.trim())
  return el('label', { className: 'full own-law', id: `law-${s.id}` }, el('small', { textContent: s.label }), box)
}
const items = (): Item[] => {
  const groups = [...new Set(SETTINGS.map((s) => s.group))]
  return groups.flatMap((g) => {
    const l = SETTINGS.filter((s) => s.group === g)
    const maker = l.every((s) => s.to === 'maker')
    return [
      head(g),
      ...(maker ? [el('p', { className: 'note', id: 'maker-note', textContent: 'לפי אלה הסוכן מצייר אימוג׳י חדשים. מה שכבר צויר לא משתנה.' })] : []),
      ...l.map(fieldOf),
      resets(
        g,
        () => ((style = { ...style, ...Object.fromEntries(l.map((s) => [s.id, s.usual])) }), set(l[0].id, l[0].usual)),
        l.every((s) => style[s.id] === s.usual),
      ),
    ]
  })
}
export const board = () => boardOf({ tab: 'settings', items })

/** what the "i" tells here */
export const emojiNow = () => [
  { title: wordOf[one], id: one, body: { file: `lab/emoji/svg/${one}.svg` } },
  { title: 'ההגדרות של כל האימוג׳י', body: Object.fromEntries(SETTINGS.map((s) => [`${s.group}: ${s.label}`, style[s.id]])) },
  { title: `כל האימוג׳י (${ids.length})`, body: wordOf },
]

/** Another one, to look at. */
function another() {
  openSheet('^emoji', 'איזה אימוג׳י', (shut) => [
    el(
      'div',
      { className: 'opts' },
      ...ids.map((id) => {
        const b = chip('', id === one, () => {
          one = id
          keep('emoji:one', one)
          draw()
          shut()
        })
        b.append(...sticker(wordOf[id]), wordOf[id])
        return b
      }),
    ),
  ])
}
export function openSettings() {
  $('one-press').onclick = another
  const main = $('set')
  if (!main.firstChild) main.append(board().root)
  board().show()
  draw()
}
onBrought((k) => {
  if (k !== KEY) return
  style = settled(kept(KEY))
  void layEmoji()
  if ($('set').firstChild) draw()
})
