import { act, head, type Item } from './field'
import { chip, copy, el, row } from './ui'

// What a hand keeps of anything the page makes: under a name in the browser, or as a text that is sent on.

export type Saving = {
  /** those that were kept, by their names */
  list: () => readonly { name: string }[]
  save: (name: string) => void
  open: (k: number) => void
  drop: (k: number) => void
  /** it is kept under this name, unless another is written */
  name: string
  /** the name is the thing's own, and is written as it is typed */
  typed?: (name: string) => void
  text: () => string
  /** false: it is not such a text */
  load: (text: string) => boolean
  /** what is said then */
  not: string
  again: () => void
}
export function saving(s: Saving, titles: { mine: string; text: string }): Item[] {
  const name = el('input', { type: 'text', maxLength: 24, placeholder: 'שם', value: s.typed ? s.name : '' })
  name.setAttribute('aria-label', 'שם לשמירה')
  if (s.typed) name.oninput = () => s.typed!(name.value)
  const box = el('textarea', { placeholder: '{ … }' })
  box.setAttribute('aria-label', titles.text)
  const note = el('p', { className: 'note' })
  note.setAttribute('aria-live', 'polite')
  const mine = s.list().map((q, k) =>
    el(
      'span',
      { className: 'saved' },
      chip(q.name || `מספר ${k + 1}`, false, () => (s.open(k), s.again())),
      Object.assign(
        chip('×', false, () => (s.drop(k), s.again())),
        { ariaLabel: `למחוק את ${q.name}` },
      ),
    ),
  )
  return [
    head(titles.mine),
    name,
    act('לשמור', () => (s.save(name.value.trim() || s.name), s.again())),
    ...(mine.length ? [row(...mine)] : []),
    head(titles.text),
    box,
    act('להעתיק', () => {
      box.value = s.text()
      copy(box, note)
    }),
    act('לטעון מהטקסט', () => {
      if (s.load(box.value)) s.again()
      else note.textContent = s.not
    }),
    note,
  ]
}
