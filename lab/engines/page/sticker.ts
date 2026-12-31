import sheet from '../../emoji/sheet.json'
import { el } from './ui'

// The stickers: a small picture beside a word (lab/emoji, made by its own maker). One file for all of them, cut out by its
// place in it; a word that has none yet is shown as it was. A new sticker is a new drawing there and no line here.

const ids: Record<string, number> = sheet.of
const words: Record<string, string> = sheet.words
/** Where the sticker of a word is in the sheet: how far along and how far down (per cent), or null. */
export function placeOf(word: string): readonly [x: number, y: number] | null {
  const at = ids[words[word]]
  if (at === undefined) return null
  const rows = Math.ceil(sheet.count / sheet.cols)
  return [((at % sheet.cols) * 100) / Math.max(1, sheet.cols - 1), (Math.floor(at / sheet.cols) * 100) / Math.max(1, rows - 1)]
}
/** The word's sticker, to stand before the word; none: nothing. */
export function sticker(word: string): Node[] {
  const at = placeOf(word)
  if (!at) return []
  const i = el('i', { className: 'sticker' })
  i.style.cssText = `background-position:${at[0]}% ${at[1]}%;background-size:${sheet.cols * 100}% auto`
  i.setAttribute('aria-hidden', 'true')
  return [i]
}
