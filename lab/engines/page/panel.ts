import { read, settled, surprise, type Engine, type Recipe } from '../base/engine'
import { fitAll, shown, usual, type Row, type Value, type Values } from '../base/rows'
import { chip, copy, dots, el, h, keep, kept, row, slider } from './ui'

// Any engine's panel: a control for each of its rows, its styles, its dice, undo, and what was kept. The thing itself is
// made by whoever listens (`made`).

type Saved = { name: string; text: string }
const TEXT: Record<string, (v: number) => string> = {
  m: (v) => `${v.toFixed(v < 10 ? 2 : 1)} m`,
  '%': (v) => `${Math.round(v * 100)}%`,
  n: (v) => String(Math.round(v * 100) / 100),
}
export class Panel<T> {
  now: Recipe
  group = ''
  private past: string[] = []
  private future: string[] = []
  private held = ''
  private recent: Values[] = []
  private locked = new Set<string>()
  private style: string | undefined
  /** which kind of a long list is open */
  private kind: Record<string, string> = {}
  constructor(
    readonly e: Engine<T>,
    readonly into: HTMLElement,
    /** makes it again; `live`: a finger still moves */
    readonly made: (r: Recipe, live: boolean) => void,
    readonly tools: () => void,
    /** more under the panel (what only this engine has) */
    readonly more?: () => Node[],
    seed?: number,
    /** what stands over the panel */
    readonly head?: () => Node[],
  ) {
    const last = kept<string>(`${e.id}:now`)
    this.now = (last && read(e, last)) || (seed === undefined ? { v: e.v, engine: e.id, seed: 1, values: settled(e, usual(e.rows)) } : surprise(e, seed))
  }
  get back() {
    return this.past.length > 0
  }
  get ahead() {
    return this.future.length > 0
  }
  /** Something else to begin with: nothing before it to go back to. */
  start(r: Recipe) {
    this.now = r
    this.past = []
    this.future = []
    this.held = ''
  }
  /** Changes it. `live`: one step to undo for the whole of a finger's way. */
  change(next: Partial<Recipe>, live = false) {
    if (!this.held) this.held = JSON.stringify(this.now)
    this.now = { ...this.now, ...next }
    this.made(this.now, live)
    if (!live) this.settle()
  }
  private set(r: Row, v: Value, live = false) {
    this.change({ values: settled(this.e, fitAll(this.e.rows, { ...this.now.values, [r.key]: v })) }, live)
  }
  settle() {
    const was = this.held
    this.held = ''
    const text = JSON.stringify(this.now)
    if (was && was !== text) {
      this.past.push(was)
      if (this.past.length > 60) this.past.shift()
      this.future = []
      this.made(this.now, false)
    }
    keep(`${this.e.id}:now`, text)
    this.tools()
  }
  private go(from: string[], to: string[]) {
    const s = from.pop()
    if (!s) return
    to.push(JSON.stringify(this.now))
    this.now = JSON.parse(s) as Recipe
    keep(`${this.e.id}:now`, s)
    this.made(this.now, false)
    this.tools()
    this.show()
  }
  undo() {
    this.go(this.past, this.future)
  }
  redo() {
    this.go(this.future, this.past)
  }
  surprise(seed = (Math.random() * 2 ** 31) | 0) {
    const lock = new Set(this.e.rows.filter((r) => this.locked.has(r.group)).map((r) => r.key))
    const r = surprise(this.e, seed, { style: this.style, was: this.now.values, lock, recent: this.recent })
    this.kind = {}
    this.recent = [...this.recent, r.values].slice(-6)
    this.change(r)
    this.show()
  }
  private control(r: Row): Node[] {
    const v = this.now.values[r.key]
    const again = () => this.show()
    if (r.kind === 'range')
      return [
        slider(
          r.label,
          v as number,
          [r.min, r.max],
          TEXT[r.as ?? (r.step ? 'n' : '%')] ?? TEXT.n,
          (x) => this.set(r, x, true),
          () => {
            this.settle()
            // (a row that is told only now, or no longer)
            this.show()
          },
          r.step,
        ),
      ]
    if (r.kind === 'toggle')
      return [
        el(
          'div',
          { className: 'sl yes' },
          el('b', { textContent: r.label }),
          row(
            ...([true, false] as const).map((k) =>
              chip(k ? 'כן' : 'לא', v === k, () => {
                this.set(r, k)
                again()
              }),
            ),
          ),
        ),
      ]
    if (r.kind === 'choice') {
      // (many of them have kinds, as `kind: name`: first the kind)
      const kinds = [...new Set(r.options.flatMap(([, t]) => (t.includes(': ') ? [t.split(': ')[0]] : [])))]
      const kind = this.kind[r.key] ?? r.options.find(([id]) => id === v)?.[1].match(/^(.*): /)?.[1] ?? kinds[0]
      return [
        el('h3', { textContent: r.label }),
        ...(kinds.length > 1
          ? [
              row(
                ...kinds.map((k) =>
                  chip(k, k === kind, () => {
                    this.kind[r.key] = k
                    again()
                  }),
                ),
              ),
              el('hr'),
            ]
          : []),
        row(
          ...r.options
            .filter(([, t]) => kinds.length < 2 || !t.includes(': ') || t.startsWith(`${kind}: `))
            .map(([id, t]) =>
              chip(t.slice(t.indexOf(': ') + 1 && t.indexOf(': ') + 2), v === id, () => {
                this.set(r, id)
                again()
              }),
            ),
        ),
      ]
    }
    return [
      el('h3', { textContent: r.label }),
      dots(
        r.from,
        v as string,
        r.label,
        (c, live) => {
          this.set(r, c, live)
          if (!live) again()
        },
        () => {
          this.settle()
          again()
        },
      ),
    ]
  }
  show() {
    const e = this.e
    const live = shown(e.rows, this.now.values)
    const groups = [...new Set(live.map((r) => r.group))]
    if (this.group !== '*' && !groups.includes(this.group)) this.group = groups[0] ?? '*'
    const line = el('div', { className: 'row line' })
    for (const g of [...groups, '*'])
      line.append(
        chip(g === '*' ? 'לשמור' : g, this.group === g, () => {
          this.group = g
          this.show()
        }),
      )
    // (a long list of styles: first the kind, then the styles of that kind)
    const sorts = e.sort ? [...new Set(e.styles.map(e.sort))] : []
    const mine = e.styles.find((s) => s.id === this.style)
    const sort = this.kind['*'] ?? (mine && e.sort?.(mine)) ?? ''
    const line1 = el('div', { className: 'row line' })
    line1.append(
      ...sorts.map((k) =>
        chip(k, k === sort, () => {
          this.kind['*'] = k === sort ? '' : k
          this.show()
        }),
      ),
    )
    const styles = el('div', { className: 'row line' })
    styles.append(
      chip('כל הסגנונות', !this.style, () => {
        this.style = undefined
        this.kind = {}
        this.show()
      }),
      ...e.styles
        .filter((s) => !sort || e.sort!(s) === sort)
        .map((s) =>
          chip(s.label, this.style === s.id, () => {
            this.style = s.id
            this.surprise()
          }),
        ),
    )
    const old = [...this.into.querySelectorAll('.line')].map((l) => l.scrollLeft)
    const y = scrollY
    this.into.replaceChildren(
      ...(this.head?.() ?? []),
      ...(e.styles.length ? [h('סגנון'), ...(sorts.length > 1 ? [line1] : []), styles] : []),
      line,
      ...(this.group === '*'
        ? this.keeping()
        : [
            ...live.filter((r) => r.group === this.group).flatMap((r) => this.control(r)),
            row(
              chip(`לא לשנות „${this.group}” כשמפתיעים`, this.locked.has(this.group), () => {
                if (!this.locked.delete(this.group)) this.locked.add(this.group)
                this.show()
              }),
            ),
          ]),
      ...(this.more?.() ?? []),
    )
    for (const [k, l] of [...this.into.querySelectorAll('.line')].entries()) l.scrollLeft = old[k] ?? 0
    scrollTo({ top: y })
  }
  private keeping(): Node[] {
    const key = `${this.e.id}:mine`
    const mine = kept<Saved[]>(key) ?? []
    const name = el('input', { type: 'text', maxLength: 24, placeholder: 'שם' })
    name.setAttribute('aria-label', 'שם לשמירה')
    const box = el('textarea', { placeholder: '{ … }' })
    box.setAttribute('aria-label', 'טקסט')
    const note = el('p', { className: 'note' })
    note.setAttribute('aria-live', 'polite')
    const load = (t: string) => {
      const r = read(this.e, t)
      if (r) this.change(r)
      return !!r
    }
    return [
      name,
      row(
        chip('לשמור', false, () => {
          const n = name.value.trim() || `מספר ${mine.length + 1}`
          keep(key, [...mine.filter((q) => q.name !== n), { name: n, text: JSON.stringify(this.now) }].slice(-40))
          this.show()
        }),
        ...mine.map((q) =>
          el(
            'span',
            { className: 'saved' },
            chip(q.name, false, () => {
              load(q.text)
              this.show()
            }),
            Object.assign(
              chip('×', false, () => {
                keep(
                  key,
                  mine.filter((o) => o !== q),
                )
                this.show()
              }),
              { ariaLabel: `למחוק את ${q.name}` },
            ),
          ),
        ),
      ),
      h('להעביר כטקסט'),
      box,
      row(
        chip('להעתיק', false, () => {
          box.value = JSON.stringify(this.now)
          copy(box, note)
        }),
        chip('לטעון מהטקסט', false, () => {
          if (load(box.value)) this.show()
          else note.textContent = 'זה לא טקסט של המנוע הזה.'
        }),
      ),
      note,
    ]
  }
}
