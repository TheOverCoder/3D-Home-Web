import { act, asChoice, choice, isField, isNode, isReset, named, said, stepped, toggle, type Field, type Item, type Look, type Named } from './field'
import { cleared, headsOf, LOOKS, lookOf, moved, ordered, owned, ownOf, partKey, SCOPES, turned, type Own, type Place, type Scope } from './look'
import { arrange, arranging, onPrefs, prefs, setArranging, unarrange, undoable } from './prefs'
import { lookAgain, resetIn, resetsHere, type Reset } from './reset'
import { anyColour, kindOf, openField, openSheet, optionButton, refresh, shut } from './sheet'
import { sticker, stickerOf } from './sticker'
import { Tabs } from './tabs'
import { chip, el, still } from './ui'

// Draws fields: one tile for every control of the page, by the user's looks and order (look.ts). A tile that stays is changed
// where it is, so a press costs no more than the words it changes. In the arranging mode a tile has a handle, and its press
// opens what may be made of it.

type Tile = { id: string; key: string; root: HTMLElement; put: (f: Field) => void }
// (the page is read from the right, where these two are drawn the other way round: each points out of its tile)
const ARROW = { back: '‹', on: '›' }
/** a finger that goes this far to a side means to slide (points) */
const SLID = 5

/** A step to a side; it holds its place when there is nowhere to go. */
function stepper(by: 1 | -1, now: () => Field) {
  const b = chip(by > 0 ? ARROW.on : ARROW.back, false, () => stepped(now(), by)?.())
  b.className = 'step'
  b.removeAttribute('aria-pressed')
  const put = (f: Field) => {
    b.hidden = f.kind === 'many'
    b.disabled = !stepped(f, by)
    b.setAttribute('aria-label', `${f.label}: ${by > 0 ? 'הבא' : 'הקודם'}`)
  }
  return { b, put }
}
const words = () => {
  const [label, value] = [el('small'), el('b')]
  const put = (f: Field) => {
    label.textContent = f.label
    value.textContent = said(f)
    value.classList.toggle('long', (value.textContent ?? '').length > 11)
  }
  return { label, value, put }
}
const HAND = 'נקבע ביד'
const marked = (root: HTMLElement, f: Field) => {
  root.classList.toggle('hand', !!f.free)
  root.title = f.free ? HAND : ''
}

/** A list, shut: its name and what is chosen; a press opens it, or turns to the other of two. */
function listTile(id: string, first: Field): Tile['put'] & { root?: HTMLElement } {
  let f = first
  const [back, on, w] = [stepper(-1, () => f), stepper(1, () => f), words()]
  const seen = el('span', { className: 'seen' })
  const face = el('button', { type: 'button', className: 'face' }, seen, el('span', { className: 'words' }, w.label, w.value))
  face.onclick = () => {
    const c = asChoice(f)
    const other = c && c.options.length === 2 && !f.why && !f.free && f.kind !== 'colour' ? c.options.find((o) => o.id !== c.value) : null
    if (other && c!.value !== null) c!.set(other.id)
    else openField(id, f)
  }
  const root = el('div', { className: 'tile' }, back.b, face, on.b)
  const put = (to: Field) => {
    f = to
    w.put(f)
    back.put(f)
    on.put(f)
    marked(root, f)
    const o = f.kind === 'choice' ? f.options.find((q) => q.id === (f as { value: string | null }).value) : null
    const colour = f.kind === 'colour' ? f.value : (o?.colour ?? o?.tint)
    root.classList.toggle('coloured', f.kind === 'colour')
    seen.replaceChildren(...(o?.pic ? [o.pic()] : colour ? [Object.assign(el('i'), { style: `--c:${colour}` })] : o?.emoji ? [o.emoji] : f.small ? [] : stickerOf(o?.label, f.label)))
    face.setAttribute('aria-label', `${f.label}: ${said(f) || (f.kind === 'colour' ? (f.value ?? 'בלי') : '')}`)
  }
  put(first)
  return Object.assign(put, { root })
}
/** A tile that is slid: the fill comes to the finger. Up and down goes on scrolling the page. */
function slideTile(id: string, first: Field): Tile['put'] & { root?: HTMLElement } {
  let f = first
  const [back, on, w] = [stepper(-1, () => f), stepper(1, () => f), words()]
  const fill = el('i', { className: 'fill' })
  const i = el('input', { type: 'range' })
  const seen = el('span', { className: 'seen' }, ...(first.small || first.kind === 'colour' ? [] : sticker(first.label)))
  const face = el('div', { className: 'face' }, seen, el('span', { className: 'words' }, w.label, w.value))
  // (colours are all seen, in one line, and the finger goes along it)
  const strip = el('span', { className: 'strip' })
  const root = el('div', { className: 'tile slide' }, fill, strip, back.b, face, on.b, i)
  // (a choice is slid over its options, and is what the finger let go at)
  const c = () => (f.kind === 'range' ? null : asChoice(f))
  const ends = () => {
    const l = c()
    return f.kind === 'range'
      ? { min: f.min, max: f.max, v: f.value }
      : {
          min: 0,
          max: Math.max(1, l!.options.length - 1),
          v: Math.max(
            0,
            l!.options.findIndex((o) => o.id === l!.value),
          ),
        }
  }
  const draw = (v: number) => {
    const { min, max } = ends()
    fill.style.inlineSize = `${((v - min) / (max - min || 1)) * 100}%`
    const o = c()?.options[Math.round(v)]
    for (const [k, s] of [...strip.children].entries()) s.classList.toggle('on', k === Math.round(v) && o?.id === c()?.value?.toLowerCase())
    w.value.textContent = f.kind === 'range' ? f.text(v) : o?.colour ? '' : (o?.label ?? '')
    i.setAttribute('aria-valuetext', w.value.textContent || (o?.label ?? ''))
  }
  const go = (v: number, live: boolean) => {
    if (f.kind === 'range') f.set(v, live)
    else if (f.kind === 'colour') f.set(f.from[Math.round(v)], live)
    else if (!live) c()!.set(c()!.options[Math.round(v)].id)
    draw(v)
  }
  i.oninput = () => go(+i.value, true)
  i.onchange = () => go(+i.value, false)
  let slid = false
  root.onpointerdown = (e) => {
    if (e.button || arranging()) return
    slid = false
    const [x0, y0] = [e.clientX, e.clientY]
    let v: number | null = null
    const at = (x: number) => {
      const r = (f.kind === 'colour' ? strip : root).getBoundingClientRect()
      const { min, max } = ends()
      const raw = min + Math.min(1, Math.max(0, (r.right - x) / r.width)) * (max - min)
      const step = f.kind === 'range' ? f.step : 1
      return step ? min + Math.round((raw - min) / step) * step : raw
    }
    const move = (q: PointerEvent) => {
      if (q.pointerId !== e.pointerId) return
      if (!slid) {
        if (Math.abs(q.clientX - x0) < SLID || Math.abs(q.clientX - x0) < Math.abs(q.clientY - y0)) return
        slid = true
        root.classList.add('held')
        root.setPointerCapture(e.pointerId)
      }
      const to = at(q.clientX)
      if (to === v) return
      v = to
      go(v, true)
    }
    const end = (q: PointerEvent) => {
      if (q.pointerId !== e.pointerId) return
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerup', end)
      root.removeEventListener('pointercancel', end)
      root.classList.remove('held')
      if (v !== null) go(v, false)
    }
    root.addEventListener('pointermove', move)
    root.addEventListener('pointerup', end)
    root.addEventListener('pointercancel', end)
  }
  // (the press at a slide's end is no press)
  root.addEventListener('click', (e) => slid && (e.stopPropagation(), (slid = false)), true)
  face.onclick = () => (f.kind === 'range' && f.press ? f.press() : openField(id, f))
  const put = (to: Field) => {
    f = to
    w.put(f)
    back.put(f)
    on.put(f)
    marked(root, f)
    if (f.kind === 'colour') {
      const key = f.from.join()
      if (strip.dataset.of !== key) strip.replaceChildren(...f.from.map((c) => Object.assign(el('i'), { style: `--c:${c}` })))
      strip.dataset.of = key
    }
    root.classList.toggle('colours', f.kind === 'colour')
    const { min, max, v } = ends()
    Object.assign(i, { min: String(min), max: String(max), step: f.kind === 'range' ? String(f.step ?? 'any') : '1' })
    i.value = String(v)
    i.setAttribute('aria-label', f.label)
    draw(v)
  }
  put(first)
  return Object.assign(put, { root })
}
/** Yes or no. */
function switchTile(_: string, first: Field): Tile['put'] & { root?: HTMLElement } {
  let f = first as Extract<Field, { kind: 'toggle' }>
  const label = el('b')
  const root = el('button', { type: 'button', className: 'tile switch', onclick: () => f.set(!f.value) }, el('span', { className: 'words' }, label), el('i', { className: 'knob' }))
  root.setAttribute('role', 'switch')
  const put = (to: Field) => {
    f = to as typeof f
    label.textContent = f.label
    root.setAttribute('aria-checked', String(f.value))
  }
  put(first)
  return Object.assign(put, { root })
}
/** All that may be chosen, seen at once. */
function buttonsTile(id: string, first: Field): Tile['put'] & { root?: HTMLElement } {
  let f = first
  const label = el('small')
  const box = el('div')
  const root = el('div', { className: 'tile open' }, label, box)
  root.setAttribute('role', 'group')
  let drawn = ''
  const put = (to: Field) => {
    f = to
    label.textContent = f.kind === 'range' ? `${f.label}: ${f.text(f.value)}` : f.label
    label.hidden = !f.label
    root.setAttribute('aria-label', f.label)
    marked(root, f)
    const several = f.kind === 'many' ? f : null
    const c = several ? null : asChoice(f, 5)!
    const options = several?.options ?? c!.options
    const on = (q: string) => (several ? several.value.includes(q) : c!.value === q)
    const key = JSON.stringify(options.map((o) => ({ ...o, pic: undefined })))
    if (key === drawn) {
      for (const [k, b] of [...box.querySelectorAll('[data-option]')].entries()) b.setAttribute('aria-pressed', String(on(options[k].id)))
      return
    }
    drawn = key
    const press = (q: string) => {
      if (f.kind !== 'many') return asChoice(f, 5)!.set(q)
      const has = f.value.includes(q)
      if (has || !f.most || f.value.length < f.most) f.set(has ? f.value.filter((w) => w !== q) : [...f.value, q])
    }
    box.className = kindOf(options) === 'opts' ? 'pills' : kindOf(options)
    box.replaceChildren(
      ...options.map((o) => {
        const b = optionButton(o, on(o.id), () => !o.off && press(o.id))
        b.dataset.option = o.id
        return b
      }),
      ...(f.kind === 'colour' ? [anyColour(f.label, f.value, (v, live) => f.kind === 'colour' && f.set(v, live))] : []),
      ...(f.why || f.free ? [Object.assign(chip('i', false, () => openField(id, f)), { className: 'why', ariaLabel: `${f.label}: עוד` })] : []), // prettier-ignore
    )
  }
  put(first)
  return Object.assign(put, { root })
}
function actTile(_: string, first: Field): Tile['put'] & { root?: HTMLElement } {
  let f = first as Extract<Field, { kind: 'act' }>
  const root = el('button', { type: 'button', onclick: () => f.go() })
  const put = (to: Field) => {
    f = to as typeof f
    root.className = `tile act${f.main ? ' hot' : ''}`
    root.textContent = f.label
    root.disabled = !!f.off
    if (f.on !== undefined) root.setAttribute('aria-pressed', String(f.on))
    else root.removeAttribute('aria-pressed')
  }
  put(first)
  return Object.assign(put, { root })
}
const tileOf = (f: Field, look: Look) =>
  f.kind === 'act'
    ? actTile
    : look === 'buttons'
      ? buttonsTile
      : look === 'slider' && f.kind === 'toggle'
        ? switchTile
        : look === 'slider' && (f.kind === 'range' || asChoice(f))
          ? slideTile
          : listTile

/** The control that a hand was on last, as it is now: whoever tells of what is on the screen tells of it first. */
let touched: { tab: string; id: string; field: () => Field | undefined } | null = null
export const lastTouched = () => touched

/** One grid of controls: a place of its own in the user's looks and order. */
export class Region {
  readonly root = el('div', { className: 'board' })
  private tiles = new Map<string, Tile>()
  private last: Named[] = []
  constructor(
    readonly at: () => Place,
    /** the rules alone: it is not arranged (the arranging mode's own controls) */
    readonly fixed = false,
  ) {
    if (fixed) return
    this.root.addEventListener(
      'pointerdown',
      ({ target }) => {
        const t = [...this.tiles.values()].find((q) => q.root.contains(target as Node))
        if (!t) return
        touched = { tab: this.at().tab, id: t.id, field: () => this.last.map((q) => (q.id === t.id && isField(q.item) ? q.item : undefined)).find(Boolean) }
      },
      true,
    )
  }
  /** `only`: just what stands under this heading; `pinned`: these are shown at the top of the tab and not here */
  put(items: readonly Item[], more: { only?: string } = {}) {
    const [p, at] = [prefs(), this.at()]
    const all = named(items).filter((q) => !isReset(q.item))
    this.last = ordered(all, this.fixed ? undefined : p.order[partKey(at)])
    const on = arranging() && !this.fixed
    const seen = this.last.filter((q) => {
      // (what stands before the first heading is always there)
      if (more.only !== undefined && q.under && (q.under !== more.only || q.id === `# ${q.under}`)) return false
      if (!isField(q.item) || this.fixed) return true
      const own = ownOf(p, at, q.id)
      return on || (!own.hide && !own.pin)
    })
    // (a heading with nothing under it says nothing)
    const list = seen.filter((q, k) => isNode(q.item) || isField(q.item) || (seen[k + 1] && (isNode(seen[k + 1].item) || isField(seen[k + 1].item))))
    this.draw(
      list.map((q) => {
        if (isNode(q.item)) return this.held(q.id, 'node', () => el('div', { className: 'full' }), (r) => r.firstChild !== q.item && r.replaceChildren(q.item as Node)) // prettier-ignore
        if (!isField(q.item)) return this.held(q.id, 'head', () => el('h2', { textContent: (q.item as { label: string }).label }), () => {}) // prettier-ignore
        return this.tile(at, q.id, q.item)
      }),
    )
    const cols = this.fixed ? undefined : p.cols
    if (cols) this.root.style.setProperty('--cols', String(cols))
    else this.root.style.removeProperty('--cols')
    this.root.hidden = !list.length
  }
  /** Drawn by itself from another part of the tab: the ones that were pinned. */
  putPinned(list: { at: Place; id: string; item: Field }[]) {
    this.draw(list.map((q) => this.tile(q.at, q.id, q.item, partKey(q.at))))
    this.root.hidden = !list.length
  }
  private tile(at: Place, id: string, f: Field, more = ''): HTMLElement {
    const p = prefs()
    const look = this.fixed ? (f.prefers ?? lookOf({ ...p, all: undefined, tab: {}, part: {}, one: {} }, at, id, f)) : lookOf(p, at, id, f)
    const own = this.fixed ? {} : ownOf(p, at, id)
    const whole = `${more}${id}`
    const key = `${f.kind} ${look}`
    let t = this.tiles.get(whole)
    if (t?.key !== key) {
      const from = `${partKey(at)}|${id}`
      const put = tileOf(f, look)(from, f)
      t = { id, key, root: put.root!, put }
      t.root.dataset.id = from
      this.tiles.set(whole, t)
    } else t.put(f)
    refresh(t.root.dataset.id!, f)
    t.root.classList.toggle('small', !!f.small)
    if (f.small && !t.root.querySelector('.words .sticker')) t.root.querySelector('.words')?.prepend(...sticker(f.label))
    t.root.classList.toggle('none', !!f.small && 'value' in f && !f.value)
    t.root.classList.toggle('wide', !!own.wide)
    t.root.classList.toggle('away', !!own.hide)
    t.root.classList.toggle('pinned', !!own.pin)
    const grip = t.root.querySelector(':scope>.grip')
    if (arranging() && !this.fixed) {
      if (!grip) t.root.append(this.grip(at, id, f))
    } else grip?.remove()
    return t.root
  }
  private held(id: string, key: string, make: () => HTMLElement, put: (r: HTMLElement) => void) {
    let t = this.tiles.get(id)
    if (t?.key !== key) {
      t = { id, key, root: make(), put: () => {} }
      this.tiles.set(id, t)
    }
    put(t.root)
    return t.root
  }
  private draw(list: HTMLElement[]) {
    const here = [...this.root.children]
    if (here.length !== list.length || list.some((e, k) => e !== here[k])) {
      const on = document.activeElement as HTMLElement | null
      this.root.replaceChildren(...list)
      if (on && on !== document.activeElement && this.root.contains(on)) on.focus({ preventScroll: true })
    }
    for (const [k, t] of this.tiles) if (!t.root.isConnected && !list.includes(t.root)) this.tiles.delete(k)
  }

  // ── arranging ──
  /** What lies over a tile while the page is arranged: a press opens what may be made of it, the handle moves it. */
  private grip(at: Place, id: string, f: Field): HTMLElement {
    const hold = el('span', { className: 'handle', textContent: '⠿' })
    const b = el('button', { type: 'button', className: 'grip', onclick: () => this.options(at, id, f) }, hold)
    b.setAttribute('aria-label', `לסדר: ${f.label}`)
    hold.onpointerdown = (e) => this.drag(e, b.parentElement!, at, id)
    return b
  }
  private ids = () => this.last.map((q) => q.id)
  private move(at: Place, id: string, before: string | null) {
    arrange((p) => ({ ...p, order: { ...p.order, [partKey(at)]: moved(this.ids(), id, before) } }))
  }
  private options(at: Place, id: string, f: Field) {
    const box = new Region(() => ({ tab: '^one', part: '' }), true)
    const own = (to: Own) => {
      arrange((p) => owned(p, at, id, to))
      draw()
    }
    /** the tiles that are seen, to step over */
    const by = (d: 1 | -1) => {
      const l = this.last.filter((q) => isField(q.item)).map((q) => q.id)
      const k = l.indexOf(id)
      const to = d < 0 ? l[k - 1] : (l[k + 2] ?? null)
      if (to !== undefined && !(d > 0 && k === l.length - 1)) this.move(at, id, to)
    }
    const draw = () => {
      const o = ownOf(prefs(), at, id)
      box.put([
        ...(f.kind === 'act'
          ? []
          : [
              choice(
                'איך הוא נראה',
                o.look ?? 'rule',
                [['rule', 'לפי הכללים'], ...LOOKS.filter(([l]) => f.kind !== 'many' || l !== 'slider')],
                (l) => own({ look: l === 'rule' ? undefined : (l as Look) }),
                {
                  prefers: 'buttons',
                },
              ),
            ]),
        toggle('על כל הרוחב', !!o.wide, (wide) => own({ wide })),
        toggle('תמיד למעלה', !!o.pin, (pin) => own({ pin })),
        toggle('להסתיר', !!o.hide, (hide) => own({ hide })),
        act('▲ להקדים', () => by(-1)),
        act('▼ לאחר', () => by(1)),
      ])
    }
    draw()
    openSheet(`^${partKey(at)}|${id}`, `לסדר: ${f.label}`, () => [box.root])
  }
  /** A tile goes with the finger, and the others make way. */
  private drag(e: PointerEvent, root: HTMLElement, at: Place, id: string) {
    e.preventDefault()
    e.stopPropagation()
    shut()
    const others = () => [...this.root.children] as HTMLElement[]
    const line = others()
    const order = [...line]
    const known = new Map([...this.tiles.values()].map((t) => [t.root, t.id]))
    let [x, y] = [e.clientX, e.clientY]
    const r0 = root.getBoundingClientRect()
    const [dx, dy] = [x - r0.left, y - r0.top]
    let [shiftX, shiftY] = [0, 0]
    root.classList.add('dragged')
    const settle = () => {
      const r = root.getBoundingClientRect()
      shiftX += x - dx - r.left
      shiftY += y - dy - r.top
      root.style.transform = `translate(${shiftX}px,${shiftY}px) scale(1.04)`
    }
    const over = () => {
      const to = (document.elementsFromPoint(x, y) as HTMLElement[]).map((q) => order.find((o) => o !== root && o.contains(q))).find(Boolean)
      if (!to) return
      const r = to.getBoundingClientRect()
      const [from, k] = [order.indexOf(root), order.indexOf(to)]
      // (past its middle, so that two of different sizes do not go to and fro)
      const past =
        r.width > root.offsetWidth * 1.2
          ? from < k
            ? y > r.top + r.height / 2
            : y < r.top + r.height / 2
          : from < k
            ? x < r.right - r.width / 3 || y > r.top + r.height / 2
            : x > r.left + r.width / 3 || y < r.top + r.height / 2
      if (!past) return
      const were = new Map(order.map((o) => [o, o.getBoundingClientRect()]))
      order.splice(from, 1)
      order.splice(k, 0, root)
      for (const [n, o] of order.entries()) o.style.order = String(n)
      if (!still())
        for (const o of order) {
          if (o === root) continue
          const [a, b] = [were.get(o)!, o.getBoundingClientRect()]
          if (a.left !== b.left || a.top !== b.top) o.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
        }
    }
    let frame = 0
    const edge = () => {
      const top = document.querySelector<HTMLElement>('.arrange')?.getBoundingClientRect().bottom ?? 0
      const by = y > innerHeight - 60 ? 7 : y < top + 24 ? -7 : 0
      if (by) scrollBy(0, by)
      settle()
      frame = requestAnimationFrame(edge)
    }
    frame = requestAnimationFrame(edge)
    const move = (q: PointerEvent) => {
      if (q.pointerId !== e.pointerId) return
      ;[x, y] = [q.clientX, q.clientY]
      over()
      settle()
    }
    const end = (q: PointerEvent) => {
      if (q.pointerId !== e.pointerId) return
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      root.classList.remove('dragged')
      root.style.transform = ''
      for (const o of order) o.style.order = ''
      if (order.every((o, k) => o === line[k])) return
      const next = order[order.indexOf(root) + 1]
      this.move(at, id, next ? (known.get(next) ?? null) : null)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
  }
}

/** What a tab gives: its parts, and what stands in each. */
export type Source = {
  tab: string
  /** [id, name] of each part; none: a tab of one part */
  parts?: () => readonly (readonly [string, string])[]
  part?: { get: () => string; set: (p: string) => void }
  items: (part: string) => Item[]
  /** a hand opened a part, or a heading in it: where it shows one at a time, `under` is the one that is open */
  opened?: (part: string, under?: string) => void
  /** over the parts, whichever is open */
  always?: () => Item[]
}
const ALL = new Set<Board>()
export class Board {
  private readonly bar = new Region(() => ({ tab: '^arrange', part: '' }), true)
  private readonly top = new Region(() => ({ tab: this.source.tab, part: '^' }))
  // (which part is open: always the same, and pressed while the page is arranged too)
  private readonly nav = new Tabs('top', 'החלקים של הלשונית')
  private readonly pins = new Region(() => this.at())
  private readonly heads = new Tabs('sub', 'החלקים של החלק')
  private readonly main = new Region(() => this.at())
  readonly root = el('div', { className: 'boards' }, Object.assign(this.bar.root, { className: 'board arrange' }), this.nav.root, this.top.root, this.pins.root, this.heads.root, this.main.root)
  /** which heading is open, of a part that shows one at a time */
  private sub: Record<string, string> = {}
  private now?: string
  private scope: Exclude<Scope, 'one'> = 'all'
  constructor(readonly source: Source) {
    ALL.add(this)
    onPrefs(() => this.root.isConnected && this.show())
  }
  private part = () => this.source.part?.get() ?? ''
  private at = (): Place => ({ tab: this.source.tab, part: this.part() })
  show() {
    const { source } = this
    const part = this.part()
    this.bar.root.hidden = !arranging()
    if (arranging()) this.bar.put(this.tools())
    const parts = source.parts?.() ?? []
    this.top.put(source.always?.() ?? [])
    this.nav.put(parts, part, (p) => this.open(p))
    const items = source.items(part)
    this.pins.putPinned(arranging() ? [] : this.pinned(items))
    const all = named(items)
    const heads = headsOf(all)
    const sub = heads.length ? (heads.includes(this.sub[part]) ? this.sub[part] : heads[0]) : undefined
    this.heads.put(heads.map((t) => [t, t] as const), sub, (t) => ((this.sub[part] = t), this.show(), source.opened?.(part, t))) // prettier-ignore
    this.now = sub
    this.main.put(items, { only: sub })
    this.root.dataset.part = part
    this.reset = resetIn(all.filter((q) => sub === undefined || !q.under || q.under === sub).map((q) => q.item), [parts.find(([p]) => p === part)?.[1], sub].filter(Boolean).join(': ')) // prettier-ignore
    lookAgain()
  }
  /** what is seen of it, made as usual again */
  reset: Reset | null = null
  /** its own arranging, undone */
  get straight(): Reset {
    const at = this.at()
    return { what: `הסידור של הלחצנים ${SCOPES.find(([s]) => s === this.scope)![1]}`, go: () => arrange((q) => cleared(q, this.scope, at)) }
  }
  private open(p: string) {
    this.source.part!.set(p)
    this.show()
    this.source.opened?.(p, this.now)
    // (another part is read from its beginning)
    scrollTo({ top: 0 })
  }
  /** The controls of this tab that a hand pinned, from whichever part they are of. */
  private pinned(here: Item[]) {
    const { tab } = this.source
    const keys = Object.entries(prefs().one).flatMap(([k, o]) => (o.pin && !o.hide && k.startsWith(`${tab}|`) ? [k.slice(tab.length + 1)] : []))
    return keys.flatMap((k) => {
      const cut = k.indexOf('|')
      const [part, id] = [k.slice(0, cut), k.slice(cut + 1)]
      const items = part === this.part() ? here : (this.source.parts?.() ?? []).some(([p]) => p === part) ? this.source.items(part) : []
      const item = named(items).find((q) => q.id === id)?.item
      return item && isField(item) ? [{ at: { tab, part }, id, item }] : []
    })
  }
  /** To one of its controls, wherever it is. */
  goto(part: string, id: string) {
    if (this.source.parts?.().some(([p]) => p === part)) this.source.part!.set(part)
    const under = named(this.source.items(part)).find((q) => q.id === id)?.under
    if (under) this.sub[part] = under
    this.show()
    const t = this.root.querySelector<HTMLElement>(`[data-id="${CSS.escape(`${this.source.tab}|${part}|${id}`)}"]`)
    if (!t) return
    t.scrollIntoView({ block: 'center' })
    t.classList.add('found-it')
    // (until the next press, so it is there however slow the picture is)
    addEventListener('pointerdown', () => t.classList.remove('found-it'), { once: true, capture: true })
  }
  /** The arranging mode's own line. */
  private tools(): Item[] {
    const p = prefs()
    const at = this.at()
    const now = this.scope === 'all' ? p.all : this.scope === 'tab' ? p.tab[at.tab] : p.part[partKey(at)]
    return [
      choice('על מה', this.scope, this.source.parts ? SCOPES : SCOPES.filter(([s]) => s !== 'part'), (s) => ((this.scope = s as typeof this.scope), this.show()), { prefers: 'list' }),
      choice('אריחים בשורה', String(p.cols ?? 0), [['0', 'לפי המקום'], ['1', '1'], ['2', '2'], ['3', '3']], (n) => arrange((q) => ({ ...q, cols: +n || undefined })), { prefers: 'list' }), // prettier-ignore
      choice('להפוך הכול ל', now ?? 'rule', [['rule', 'לפי הכללים'], ...LOOKS], (l) => arrange((q) => turned(q, this.scope, at, l === 'rule' ? null : (l as Look))), { prefers: 'buttons' }),
      act('לבטל צעד', unarrange, { off: !undoable() }),
      act('סיימתי לסדר', () => (shut(), setArranging(false)), { main: true }),
    ]
  }
}
/** every board there is, by its tab */
const BOARDS = new Map<string, Board>()
/** The one board of a tab, for whoever draws all of it anew: it goes on with what it says now. */
export function boardOf(source: Source): Board {
  const was = BOARDS.get(source.tab)
  if (was) Object.assign(was.source, source)
  const b = was ?? new Board(source)
  BOARDS.set(source.tab, b)
  return b
}
resetsHere(() => {
  const seen = [...ALL].filter((b) => b.root.isConnected && b.root.offsetParent)
  if (arranging()) return seen[0]?.straight ?? null
  const l = seen.flatMap((b) => b.reset ?? [])
  return l.length ? { what: l.map((q) => q.what).join(', '), off: l.every((q) => q.off), go: () => l.forEach((q) => q.off || q.go()) } : null
})
