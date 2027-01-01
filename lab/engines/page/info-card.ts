import { textOf, type Book, type Entry, type Line, type Subject } from './info'
import { formula, sticker } from './sticker'
import { chip, copy, el, h, row } from './ui'

// The popup of the "i": what is on the screen now, a search over every id there is, and any of them opened: what it says of
// itself and who speaks of it. What is read is ./info.ts; this only draws it.

type Page = { title: string; note?: string; draw: () => Node[]; text: () => string }
export class InfoCard {
  private readonly box = el('dialog', { id: 'info' })
  private pages: Page[] = []
  private book: Book | null = null
  constructor(
    private readonly make: () => Book,
    /** what is on the screen now, what is chosen in it first */
    private readonly now: () => Subject[],
    /** a press that a row of this id offers beside what is said of it (to play an act) */
    private readonly does: (e: Entry) => { text: string; go: () => void }[],
  ) {
    this.box.setAttribute('aria-label', 'מידע')
    // (a press beside the card shuts it)
    // (and says nothing back: a handler that answers `false` holds the press from whatever was pressed, and no part would open)
    this.box.onclick = (e) => {
      if (e.target === this.box) this.box.close()
    }
    document.body.append(this.box)
  }
  open(e?: readonly [table: string, id: string]) {
    this.book ??= this.make()
    this.pages = [this.first()]
    const row = e && this.book.row(...e)
    if (row) this.pages.push(this.of(row))
    this.draw()
    if (!this.box.open) this.box.showModal()
  }
  private go(p: Page) {
    this.pages.push(p)
    this.draw()
  }
  private draw() {
    const p = this.pages[this.pages.length - 1]
    const note = el('p', { className: 'note' })
    note.setAttribute('role', 'status')
    const text = el('textarea', { readOnly: true, rows: 4, hidden: true })
    text.setAttribute('aria-label', 'המידע כטקסט')
    const shut = Object.assign(
      chip('✕', false, () => this.box.close()),
      { className: 'close' },
    )
    shut.setAttribute('aria-label', 'לסגור')
    const inside = el('div', { className: 'inside' }, ...(p.note ? [el('p', { className: 'note', textContent: p.note })] : []), ...p.draw())
    this.box.replaceChildren(
      el('div', { className: 'over' }, ...(this.pages.length > 1 ? [chip('‹ חזרה', false, () => (this.pages.pop(), this.draw()))] : []), el('h2', {}, ...sticker(p.title), p.title), shut),
      inside,
      row(
        chip('להעתיק הכול', false, () => {
          text.value = p.text()
          text.hidden = false
          copy(text, note)
        }),
        note,
      ),
      text,
    )
  }
  /** What is on the screen, one part after another, and the search. */
  private first(): Page {
    const subjects = this.now()
    let asked = ''
    return {
      title: 'מידע',
      note: 'כל מה שהמנוע יודע על מה שעל המסך, ישר מהקוד. מה שמסומן בקו אפשר ללחוץ.',
      text: () => subjects.map((q) => textOf(q.title + (q.id ? ` (${q.id})` : ''), this.book!.lines(q.body))).join('\n\n'),
      draw: () => {
        const list = el('div', { className: 'hits' })
        const find = el('input', { type: 'text', placeholder: `חיפוש בכל ${this.book!.all.length.toLocaleString('he')} השורות: שם או id`, value: asked })
        find.setAttribute('aria-label', 'חיפוש לפי שם או id')
        const show = () => {
          const l = this.book!.find(asked)
          list.replaceChildren(...l.map((e) => this.link(e)), ...(asked && !l.length ? [el('p', { className: 'note', textContent: 'אין שורה כזאת.' })] : []))
        }
        find.oninput = () => {
          asked = find.value
          show()
        }
        show()
        return [
          find,
          list,
          ...subjects.flatMap((q, k) => {
            const lines = this.book!.lines(q.body)
            const d = el('details', { className: 'mine', open: k === 0 }, el('summary', {}, q.title, ...(q.id ? [el('small', { className: 'note', textContent: q.id })] : [])))
            const first = [...new Set((q.rows ?? []).flatMap(([kind, id]) => this.book!.row(kind, id) ?? []))]
            if (first.length) d.append(row(...first.map((e) => this.word(e))))
            d.append(...this.lines(lines))
            return [d]
          }),
        ]
      },
    }
  }
  /** One row: what it says of itself, who speaks of it, and what else has the same id. */
  private of(e: Entry): Page {
    const b = this.book!
    const used = b.usedBy(e)
    const same = b.get(e.id).filter((q) => q !== e)
    return {
      title: e.label,
      note: `${e.kind} · id: ${e.id}`,
      text: () => [textOf(`${e.label} · ${e.kind} (${e.id})`, b.lines(e.row, e.kind)), `מי משתמש בזה (${used.length}):`, ...used.map((u) => `${u.of.label} · ${u.of.kind} (${u.of.id})`)].join('\n'),
      draw: () => [
        ...(this.does(e).length ? [row(...this.does(e).map((q) => chip(q.text, false, () => (this.box.close(), q.go()))))] : []),
        ...this.lines(b.lines(e.row, e.kind)),
        h(used.length ? `מי משתמש בזה (${used.length})` : 'אף שורה אחרת לא מזכירה את זה'),
        ...this.some(used.map((u) => u.of)),
        ...(same.length ? [h('עוד דברים עם אותו id'), ...this.some(same)] : []),
      ],
    }
  }
  private some(all: readonly Entry[]): Node[] {
    const box = el('div', {}, ...all.slice(0, 12).map((e) => this.link(e)))
    const more = chip(`עוד ${all.length - 12}`, false, () => more.replaceWith(...all.slice(12).map((e) => this.link(e))))
    if (all.length > 12) box.append(more)
    return [box]
  }
  /** A row as a button: its sticker, when it has one, and its word. */
  private word(e: Entry) {
    const b = chip(e.label, false, () => this.go(this.of(e)))
    b.prepend(...sticker(e.label))
    return b
  }
  private link(e: Entry) {
    return el(
      'button',
      { type: 'button', className: 'line-of', onclick: () => this.go(this.of(e)) },
      ...sticker(e.label),
      el('b', { textContent: e.label }),
      el('small', { textContent: `${e.kind} · ${e.id}` }),
    )
  }
  private lines(l: readonly Line[]): Node[] {
    return l.map((q) => {
      if (q.kids) {
        const d = el('details', { className: 'in-it' }, el('summary', {}, q.name, ...(q.text ? [el('small', { textContent: q.text })] : [])))
        // (drawn when it is opened: a whole place has thousands of lines)
        d.ontoggle = () => d.open && d.children.length === 1 && d.append(...this.lines(q.kids!))
        return d
      }
      const drawn = q.sum && formula(q.sum)
      if (drawn) return el('p', { className: 'line-is alone' }, drawn)
      const to = q.to
      const said = q.text ?? ''
      const colour = /^#[0-9a-f]{6}$/i.test(said) ? el('i', { className: 'tint' }) : null
      colour?.style.setProperty('background', said)
      const v = q.href
        ? el('a', { href: q.href, target: '_blank', rel: 'noopener', textContent: said })
        : to
          ? el('button', { type: 'button', className: 'ref', onclick: () => this.go(this.of(to)) }, said)
          : el('span', { textContent: said })
      if (!to && !q.href && /^[\x20-\x7e]+$/.test(said)) v.dir = 'ltr'
      return el('p', { className: q.name ? 'line-is' : 'line-is alone' }, ...(q.name ? [el('b', { textContent: q.name })] : []), v, ...(colour ? [colour] : []))
    })
  }
}
