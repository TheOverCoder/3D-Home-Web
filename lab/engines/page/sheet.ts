import { asChoice, isLong, matching, type Field, type Kind, type Option } from './field'
import { sign } from './reset'
import { sticker } from './sticker'
import { chip, el } from './ui'

// The one sheet of the page: every list opens in it, over the panel and never over the picture, so that what is chosen is seen
// at once. A press outside shuts it and does what it does.

type Open = { root: HTMLElement; from: string; shut: () => void; fresh?: (f: Field) => void }
let open: Open | null = null
let last = { from: '', at: 0 }
export const shut = () => open?.shut()
/** The field whose list is open, as it is now. */
export const refresh = (from: string, f: Field) => void (open?.from === from && open.fresh?.(f))

/** Under the picture, as wide as the panel; where no picture is, under the page's head. */
function place(root: HTMLElement) {
  const main = [...document.querySelectorAll<HTMLElement>('main')].find((m) => m.offsetParent)!.getBoundingClientRect()
  const stage = [...document.querySelectorAll<HTMLElement>('.stage')].find((m) => m.offsetParent)?.getBoundingClientRect()
  const nav = document.getElementById('head')!.offsetHeight
  const below = stage && stage.width > innerWidth * 0.8 ? Math.max(nav, stage.bottom) : nav
  const high = Math.max(innerHeight - below, Math.min(300, innerHeight - nav))
  // (while a word is typed a phone's keyboard lies over the bottom: the sheet goes up to the head, and what is found is seen)
  const typed = root.dataset.typed !== undefined
  root.style.cssText = `left:${main.left}px;width:${main.width}px;max-height:${typed ? innerHeight - nav : high}px;${typed ? `top:${nav}px;bottom:auto` : ''}`
}
export function openSheet(from: string, title: string, body: (shut: () => void) => Node[], fresh?: Open['fresh']): HTMLElement | null {
  // (the press that shut it is not one that opens it again)
  if (last.from === from && performance.now() - last.at < 400) return null
  open?.shut()
  const back = document.activeElement as HTMLElement | null
  const close = Object.assign(chip('✕', false, () => shutIt()), { className: 'close', ariaLabel: 'לסגור' }) // prettier-ignore
  const root = el('div', { className: 'drawer' })
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', title)
  const out = (e: Event) => {
    if (!root.contains(e.target as Node)) shutIt()
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') shutIt()
  }
  const size = () => place(root)
  root.addEventListener('focusin', (e) => {
    if (!(e.target instanceof HTMLInputElement) || !['search', 'text'].includes(e.target.type) || !matchMedia('(pointer: coarse)').matches) return
    root.dataset.typed = ''
    size()
  })
  function shutIt() {
    if (open?.root !== root) return
    open = null
    last = { from, at: performance.now() }
    removeEventListener('pointerdown', out, true)
    removeEventListener('keydown', key)
    removeEventListener('resize', size)
    const had = root.contains(document.activeElement)
    root.remove()
    if (had) (back?.isConnected ? back : document.querySelector<HTMLElement>(`[data-id="${CSS.escape(from)}"] .face`))?.focus({ preventScroll: true })
  }
  open = { root, from, shut: shutIt, fresh }
  root.append(el('div', { className: 'over' }, el('h2', { textContent: title }), close), ...body(shutIt))
  place(root)
  document.body.append(root)
  addEventListener('pointerdown', out, true)
  addEventListener('keydown', key)
  addEventListener('resize', size)
  return root
}

/** An option as a button: its picture, its colour or its word. */
export function optionButton(o: Option, on: boolean, go: () => void): HTMLButtonElement {
  const b = chip('', on, go)
  if (o.colour) {
    b.className = 'dot'
    b.style.setProperty('--c', o.colour)
    b.setAttribute('aria-label', o.label)
    return b
  }
  if (o.pic) {
    b.className = 'pictured'
    b.append(o.pic(), o.label)
    return b
  }
  if (o.tint) b.append(Object.assign(el('i', { className: 'tint' }), { style: `background:${o.tint}` }))
  if (o.emoji) b.append(el('span', { className: 'emoji', textContent: o.emoji }))
  else b.append(...sticker(o.label))
  b.append(o.label)
  if (o.count) b.append(el('i', { className: 'num', textContent: String(o.count) }))
  if (o.more) b.append(el('small', { textContent: o.more }))
  if (o.off) b.setAttribute('aria-disabled', 'true')
  return b
}
/** Any colour at all, beside those that are offered. */
export function anyColour(name: string, now: string | null, go: (c: string, live: boolean) => void) {
  const any = el('input', { type: 'color', value: now ?? '#888888' })
  any.setAttribute('aria-label', `${name}: כל צבע`)
  any.oninput = () => go(any.value, true)
  any.onchange = () => go(any.value, false)
  return el('span', { className: 'any' }, any)
}
export const kindOf = (l: readonly Option[]) => (l.some((o) => o.pic) ? 'pics' : l.every((o) => o.colour) && l.length ? 'dots' : 'opts')

/** The kinds of a list: those it was given, else the groups its options tell. */
const kindsOf = (l: readonly Option[]): Kind[] => [...new Set(l.flatMap((o) => o.group ?? []))].map((g) => ({ id: g, label: g, ids: new Set(l.filter((o) => o.group === g).map((o) => o.id)) }))
/** so long that it is looked through, and so long that its kinds stand beside it */
const [FIND, SIDE] = [14, 30]
/** A list of options: searched when it is long, with its kinds beside it when it is very long. */
export function listOf(q: {
  options: readonly Option[]
  on: (id: string) => boolean
  pick: (id: string) => void
  kinds?: readonly Kind[]
  /** more than the list, for a word */ more?: (word: string) => Node | null
  hint?: string
}) {
  const kinds = q.kinds ?? kindsOf(q.options)
  const side = kinds.length > 1 && q.options.length > SIDE
  let kind = kinds.find((k) => q.options.some((o) => q.on(o.id) && k.ids.has(o.id)))?.id ?? kinds[0]?.id
  let word = ''
  const box = el('div', { className: 'list' })
  const beside = el('div', { className: 'kinds' })
  const button = (o: Option) => {
    const b = optionButton(o, q.on(o.id), () => !o.off && q.pick(o.id))
    b.dataset.option = o.id
    return b
  }
  const grid = (l: readonly Option[]) => el('div', { className: kindOf(l) }, ...l.map(button))
  const draw = () => {
    const w = word.trim()
    if (w) {
      const l = matching(q.options, w, kinds)
      const more = q.more?.(w)
      box.replaceChildren(...(l.length ? [grid(l.slice(0, 80))] : []), ...(more ? [more] : []), ...(l.length || more ? [] : [el('p', { className: 'note', textContent: 'אין כזה.' })]))
    } else if (side) {
      const k = kinds.find((k) => k.id === kind)!
      box.replaceChildren(grid(q.options.filter((o) => k.ids.has(o.id))))
    } else if (kinds.length > 1 && !q.kinds) {
      const plain = q.options.filter((o) => !o.group)
      box.replaceChildren(...(plain.length ? [grid(plain)] : []), ...kinds.flatMap((k) => [el('h3', { textContent: k.label }), grid(q.options.filter((o) => o.group === k.id))]))
    } else box.replaceChildren(grid(q.options))
    beside.hidden = !side || !!w
    beside.replaceChildren(
      ...(side && !w
        ? kinds.map((k) =>
            chip(k.label, k.id === kind, () => {
              kind = k.id
              draw()
              box.scrollTop = 0
            }),
          )
        : []),
    )
  }
  const find = el('input', { type: 'search', placeholder: q.hint ?? 'חיפוש' })
  find.setAttribute('aria-label', q.hint ?? 'חיפוש')
  find.oninput = () => {
    word = find.value
    draw()
  }
  draw()
  return {
    nodes: [...(q.options.length > FIND || q.more ? [find] : []), el('div', { className: 'lists' }, beside, box)],
    /** what is chosen changed: the marks alone */
    marks: () => {
      for (const b of box.querySelectorAll<HTMLElement>('[data-option]')) b.setAttribute('aria-pressed', String(q.on(b.dataset.option!)))
    },
    show: () => {
      for (const l of [box, beside]) {
        const b = l.querySelector<HTMLElement>('[aria-pressed=true]')
        if (b) l.scrollTop = b.offsetTop - l.offsetTop - l.clientHeight / 2 + b.offsetHeight / 2
      }
    },
  }
}

/** In its own list, one control has the same way back as a page has (reset.ts). */
function wayBack(root: HTMLElement | null, f: Field) {
  if ((f.kind !== 'range' && f.kind !== 'colour') || f.usual === undefined) return
  const go = () => (f.kind === 'range' ? f.set(f.usual!, false) : f.set(f.usual!, false))
  root?.querySelector('.over .close')!.before(sign({ what: f.label, go, off: f.value === f.usual }))
}
/** A field in the sheet, whole: what it is chosen from, why it is so, and the way back. */
export function openField(from: string, first: Field) {
  let f = first
  const extra = (close: () => void): Node[] => [...(f.why ? [el('p', { className: 'note', textContent: f.why })] : []), ...(f.free ? [chip('להחזיר לקובייה', false, () => (close(), f.free!()))] : [])]
  if (f.kind === 'range') return openRange(from, f, extra)
  const c = () => asChoice(f)
  const several = () => (f.kind === 'many' ? f : null)
  let list: ReturnType<typeof listOf> | null = null
  const shown = () => list
  const count = el('span', { className: 'note' })
  const says = () => {
    const m = several()
    if (m) count.textContent = `נבחרו ${m.value.length}${m.most ? ` מתוך ${m.most} לכל היותר` : ''}`
  }
  const root = openSheet(
    from,
    f.label,
    (close) => {
      const m = several()
      list = listOf({
        options: m ? m.options : c()!.options,
        kinds: 'kinds' in first ? first.kinds : undefined,
        on: (id) => (several() ? several()!.value.includes(id) : c()!.value === id),
        pick: (id) => {
          const m = several()
          if (!m) {
            c()!.set(id)
            close()
            return
          }
          const has = m.value.includes(id)
          if (has || !m.most || m.value.length < m.most) m.set(has ? m.value.filter((q) => q !== id) : [...m.value, id])
        },
      })
      says()
      return [
        ...extra(close),
        ...(m ? [el('div', { className: 'over' }, count, chip('לנקות', false, () => several()!.set([])))] : []), // prettier-ignore
        ...(f.kind === 'colour'
          ? [
              el(
                'div',
                { className: 'dots' },
                anyColour(f.label, f.value, (v, live) => f.kind === 'colour' && f.set(v, live)),
              ),
            ]
          : []),
        ...list.nodes,
      ]
    },
    (now) => {
      f = now
      list?.marks()
      says()
    },
  )
  wayBack(root, first)
  shown()?.show()
}
function openRange(from: string, first: Extract<Field, { kind: 'range' }>, extra: (close: () => void) => Node[]) {
  let f = first
  const out = el('b', { className: 'big', textContent: f.text(f.value) })
  const i = el('input', { type: 'range', min: String(f.min), max: String(f.max), step: f.step ? String(f.step) : 'any' })
  i.value = String(f.value)
  i.setAttribute('aria-label', f.label)
  const go = (v: number, live: boolean) => {
    out.textContent = f.text(v)
    f.set(v, live)
  }
  i.oninput = () => go(+i.value, true)
  i.onchange = () => go(+i.value, false)
  const typed = el('input', { type: 'text', inputMode: 'numeric', value: String(f.value) })
  typed.setAttribute('aria-label', `${f.label}: מספר`)
  typed.onchange = () => {
    const v = Math.round(+typed.value)
    if (Number.isFinite(v) && typed.value.trim()) go(Math.min(f.max, Math.max(f.min, v)), false)
    typed.value = String(f.value)
  }
  const whole = !!f.step && f.step >= 1
  const long = isLong(f)
  const stops = el('div', { className: 'opts' })
  const draw = () => {
    const c = asChoice(f, 5)!
    stops.replaceChildren(...c.options.map((o) => optionButton(o, o.id === c.value, () => go(+o.id, false))))
  }
  draw()
  const root = openSheet(
    from,
    f.label,
    (close) => [...extra(close), out, ...(long ? [] : [i, stops]), ...(whole ? [typed] : [])],
    (now) => {
      if (now.kind !== 'range') return
      f = now
      out.textContent = f.text(f.value)
      if (document.activeElement !== i) i.value = String(f.value)
      if (document.activeElement !== typed) typed.value = String(f.value)
      draw()
    },
  )
  wayBack(root, first)
}
