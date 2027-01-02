import { read, settled, surprise, type Engine, type Recipe } from '../base/engine'
import { fitAll, shown, usual, type Row, type Value, type Values } from '../base/rows'
import { Board } from './board'
import { choice, colour, range, toggle, type Field, type Item } from './field'
import { resets } from './reset'
import { saving } from './saving'
import { keep, kept } from './ui'

// Any engine's panel: a field for each of its rows, its styles, its dice, undo, and what was kept, all read out of the engine
// itself. How they look is the board's (./board.ts); the thing itself is made by whoever listens (`made`).

/** so many answers at most are shown open */
const OPEN = 16
type Saved = { name: string; text: string }
const TEXT: Record<string, (v: number) => string> = {
  m: (v) => `${v.toFixed(v < 10 ? 2 : 1)} מ׳`,
  '%': (v) => `${Math.round(v * 100)}%`,
  n: (v) => String(Math.round(v * 100) / 100),
}
/** the part of a panel where things are kept */
const KEPT = '*'
export class Panel<T> {
  now: Recipe
  group = ''
  private past: string[] = []
  private future: string[] = []
  private held = ''
  private recent: Values[] = []
  private locked = new Set<string>()
  private style: string | undefined
  readonly board: Board
  constructor(
    readonly e: Engine<T>,
    readonly into: HTMLElement,
    /** makes it again; `live`: a finger still moves */
    readonly made: (r: Recipe, live: boolean) => void,
    readonly tools: () => void,
    seed?: number,
    /** what only this engine has: what is always seen, and parts of its own */
    readonly own: {
      head?: () => Item[]
      parts?: Readonly<Record<string, () => Item[]>>
      /** the rows that mean something for what stands there now */
      only?: (row: Row) => boolean
      /** a picture of a row's option */ pic?: (row: Row, id: string, now: Values) => (() => Node) | undefined
    } = {},
  ) {
    this.board = new Board({
      tab: e.id,
      parts: () => [...this.groups(), ...Object.keys(own.parts ?? {})].map((g) => [g, g] as const).concat([[KEPT, 'לשמור']]),
      part: { get: () => this.open(), set: (g) => (this.group = g) },
      always: () => [...(own.head?.() ?? []), ...this.styles()],
      items: (g) => (g === KEPT ? this.keeping() : (own.parts?.[g]?.() ?? this.fields(g))),
    })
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
    this.recent = [...this.recent, r.values].slice(-6)
    this.change(r)
    this.show()
  }
  /** the groups that have something to tell now, and the one that is open */
  private rows = () => shown(this.e.rows, this.now.values).filter((r) => this.own.only?.(r) ?? true)
  private groups = () => [...new Set(this.rows().map((r) => r.group))]
  private open() {
    const l = this.groups()
    if (this.group !== KEPT && !this.own.parts?.[this.group] && !l.includes(this.group)) this.group = l[0] ?? KEPT
    return this.group
  }
  /** A row as a field. (Another value may bring rows or take them away, so all are looked at again.) */
  private field(r: Row): Field {
    const v = this.now.values[r.key]
    const set = (x: Value, live = false) => {
      this.set(r, x, live)
      if (!live) this.show()
    }
    const id = { id: r.key }
    if (r.kind === 'range') return range(r.label, v as number, [r.min, r.max], TEXT[r.as ?? (r.step ? 'n' : '%')] ?? TEXT.n, set, { ...id, step: r.step, usual: usual(this.e.rows)[r.key] as number })
    if (r.kind === 'toggle') return toggle(r.label, v as boolean, set, id)
    if (r.kind === 'choice') {
      const pic = this.own.pic
      const l = choice(r.label, v as string, r.options, set, id)
      return pic ? { ...l, options: l.options.map((o) => ({ ...o, pic: pic(r, o.id, this.now.values) })) } : l
    }
    return colour(r.label, v as string, r.from, set, id)
  }
  private fields(group: string): Item[] {
    const lock = (on: boolean) => {
      if (on) this.locked.add(group)
      else this.locked.delete(group)
      this.show()
    }
    // (a part of one question or two has the room to show its answers at once)
    const rows = this.rows().filter((r) => r.group === group)
    const open = (f: Field): Field => (rows.length <= 2 && f.kind === 'choice' && f.options.length > 2 && f.options.length <= OPEN ? { ...f, prefers: 'buttons' } : f)
    return [...rows.map((r) => open(this.field(r))), toggle('לא לשנות כשמפתיעים', this.locked.has(group), lock, { id: '^lock' }), this.asUsual(group)]
  }
  private asUsual(group: string): Item {
    const [plain, now] = [usual(this.e.rows), this.now.values]
    const to = settled(this.e, fitAll(this.e.rows, { ...now, ...Object.fromEntries(this.e.rows.filter((r) => r.group === group).map((r) => [r.key, plain[r.key]])) }))
    return resets(group, () => (this.change({ values: to }), this.show()), JSON.stringify(to) === JSON.stringify(now))
  }
  private styles(): Item[] {
    const { styles, sort } = this.e
    if (!styles.length) return []
    const go = (id: string) => {
      this.style = id || undefined
      if (id) this.surprise()
      else this.show()
    }
    return [choice('סגנון', this.style ?? '', [{ id: '', label: 'כל הסגנונות' }, ...styles.map((s) => ({ id: s.id, label: s.label, group: sort?.(s) }))], go, { id: '^style' })]
  }
  show() {
    const { root } = this.board
    if (this.into.firstChild !== root || this.into.childNodes.length > 1) this.into.replaceChildren(root)
    this.board.show()
  }
  private keeping(): Item[] {
    const key = `${this.e.id}:mine`
    const mine = kept<Saved[]>(key) ?? []
    const load = (t: string) => {
      const r = read(this.e, t)
      if (r) this.change(r)
      return !!r
    }
    return saving(
      {
        list: () => mine,
        name: `מספר ${mine.length + 1}`,
        save: (n) => keep(key, [...mine.filter((q) => q.name !== n), { name: n, text: JSON.stringify(this.now) }].slice(-40)),
        open: (k) => load(mine[k].text),
        drop: (k) => keep(key, mine.toSpliced(k, 1)), // prettier-ignore
        text: () => JSON.stringify(this.now),
        load,
        not: 'זה לא טקסט של המנוע הזה.',
        again: () => this.show(),
      },
      { mine: 'מה ששמרתי', text: 'להעביר כטקסט' },
    )
  }
}
