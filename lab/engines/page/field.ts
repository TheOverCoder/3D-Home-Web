// What a tab lets a hand tell, as data: nothing here knows how it is drawn (look.ts, board.ts).

type Common = {
  /** its name among those it stands with; none: its label under its heading */
  id?: string
  /** Hebrew */
  label: string
  /** more of it, read when it is opened */
  why?: string
  /** a hand set it, and this lets it go again */
  free?: () => void
  /** how it is best drawn, where the rule of its kind is not it */
  prefers?: Look
  /** one of many alike: three in a line, with no steps at its sides */
  small?: boolean
}
export type Look = 'list' | 'slider' | 'buttons'
export type Option = {
  id: string
  label: string
  /** its kind, where they are many */
  group?: string
  emoji?: string
  /** a picture of it, made when it is seen */
  pic?: () => Node
  /** it is a colour */
  colour?: string
  /** the colour it goes by */
  tint?: string
  /** how many are in it */
  count?: number
  /** small, beside its name */
  more?: string
  /** it may not be chosen now */
  off?: boolean
}
export type Range = Common & { kind: 'range'; value: number; min: number; max: number; /** none: smooth */ step?: number; /** what it goes back to */ usual?: number; text: (v: number) => string; /** `live`: a finger still moves */ set: (v: number, live: boolean) => void; /** what a press does, where it does not open a list of its stops */ press?: () => void } // prettier-ignore
/** a kind of a long list's options: they are given where one option is of several */
export type Kind = { id: string; label: string; ids: { has: (id: string) => boolean } }
export type Choice = Common & { kind: 'choice'; value: string | null; options: readonly Option[]; kinds?: readonly Kind[]; set: (id: string) => void }
export type Many = Common & { kind: 'many'; value: readonly string[]; options: readonly Option[]; kinds?: readonly Kind[]; most?: number; set: (ids: string[]) => void }
export type Toggle = Common & { kind: 'toggle'; value: boolean; set: (v: boolean) => void }
export type Colour = Common & { kind: 'colour'; value: string | null; from: readonly string[]; /** what it goes back to */ usual?: string; set: (c: string, live: boolean) => void }
/** a press; `main`: the one thing to do here */
export type Act = Common & { kind: 'act'; go: () => void; main?: boolean; off?: boolean; on?: boolean; /** it makes a part usual again: the sign in the head does it (reset.ts), and no tile is drawn */ resets?: boolean } // prettier-ignore
export type Field = Range | Choice | Many | Toggle | Colour | Act
export type Head = { kind: 'head'; label: string }
/** what stands in a tab, in its order */
export type Item = Field | Head | Node

type More = Omit<Partial<Common>, 'label'>
export const head = (label: string): Head => ({ kind: 'head', label })
export const range = (label: string, value: number, [min, max]: readonly [number, number], text: (v: number) => string, set: Range['set'], more: More & { step?: number; usual?: number; press?: () => void } = {}): Range => ({ kind: 'range', label, value, min, max, text, set, ...more }) // prettier-ignore
/** `options`: as an engine's row has them, [id, name] (a name `kind: name` tells its kind), or whole. */
export const choice = (label: string, value: string | null | undefined, options: readonly (Option | readonly [string, string])[], set: Choice['set'], more: More & { kinds?: readonly Kind[] } = {}): Choice => ({ kind: 'choice', label, value: value ?? null, options: options.map(option), set, ...more }) // prettier-ignore
export const many = (label: string, value: readonly string[], options: readonly (Option | readonly [string, string])[], set: Many['set'], more: More & { most?: number; kinds?: readonly Kind[] } = {}): Many => ({ kind: 'many', label, value, options: options.map(option), set, ...more }) // prettier-ignore
export const toggle = (label: string, value: boolean, set: Toggle['set'], more: More = {}): Toggle => ({ kind: 'toggle', label, value, set, ...more })
export const colour = (label: string, value: string | null | undefined, from: readonly string[], set: Colour['set'], more: More & { usual?: string } = {}): Colour => ({ kind: 'colour', label, value: value ?? null, from, set, ...more }) // prettier-ignore
export const act = (label: string, go: () => void, more: More & { main?: boolean; off?: boolean; on?: boolean; resets?: boolean } = {}): Act => ({ kind: 'act', label, go, ...more })

function option(o: Option | readonly [string, string]): Option {
  if (!('0' in o)) return o as Option
  const [id, label] = o as readonly [string, string]
  const at = label.indexOf(': ')
  return at < 0 ? { id, label } : { id, label: label.slice(at + 2), group: label.slice(0, at) }
}
export const isNode = (i: Item): i is Node => !('kind' in i)
export const isField = (i: Item): i is Field => 'kind' in i && i.kind !== 'head'
export const isReset = (i: Item): i is Act => isField(i) && i.kind === 'act' && !!i.resets

/** An item with the name it is kept by, and the heading it was given under. */
export type Named = { id: string; under: string; item: Item }
/** Their names: a field's own, else its label under its heading; two of one name are told apart by their order. */
export function named(items: readonly Item[]): Named[] {
  const seen = new Map<string, number>()
  let under = ''
  return items.map((item, k) => {
    if (!isNode(item) && item.kind === 'head') under = item.label
    const plain = isNode(item) ? `~${(item as HTMLElement).id || under || k}` : item.kind === 'head' ? `# ${item.label}` : (item.id ?? `${under}/${item.label}`)
    const n = seen.get(plain) ?? 0
    seen.set(plain, n + 1)
    return { id: n ? `${plain} ${n + 1}` : plain, under, item }
  })
}
/** The value as it is read on a tile. */
export function said(f: Field): string {
  if (f.kind === 'range') return f.text(f.value)
  if (f.kind === 'toggle') return f.value ? 'כן' : 'לא'
  if (f.kind === 'choice') return f.options.find((o) => o.id === f.value)?.label ?? '—'
  if (f.kind === 'many') return f.value.length === 1 ? (f.options.find((o) => o.id === f.value[0])?.label ?? '1') : f.value.length ? String(f.value.length) : 'כלום'
  return ''
}
/** A number that is written, not slid: one of a great many. */
export const isLong = (f: Range) => !!f.step && (f.max - f.min) / f.step > 200
/** So many stops a range has as a list or as buttons, and as one press of a step. */
const STOPS = 11
export function stopsOf(f: Range, most = STOPS): number[] {
  const whole = f.step ? Math.round((f.max - f.min) / f.step) + 1 : Infinity
  const n = Math.min(most, whole)
  if (n < 2) return [f.min]
  const l = Array.from({ length: n }, (_, k) => {
    const v = f.min + ((f.max - f.min) * k) / (n - 1)
    return f.step ? Math.min(f.max, f.min + Math.round((v - f.min) / f.step) * f.step) : v
  })
  return [...new Set(l)]
}
/** The field as a choice among few: what a list or buttons of it hold. Null: it is not one that is chosen from. */
export function asChoice(f: Field, most?: number): { options: readonly Option[]; value: string | null; set: (id: string) => void } | null {
  if (f.kind === 'choice') return f
  if (f.kind === 'toggle') return { options: [{ id: 'yes', label: 'כן' }, { id: 'no', label: 'לא' }], value: f.value ? 'yes' : 'no', set: (id) => f.set(id === 'yes') } // prettier-ignore
  if (f.kind === 'colour') return { options: f.from.map((c) => ({ id: c.toLowerCase(), label: c, colour: c })), value: f.value?.toLowerCase() ?? null, set: (c) => f.set(c, false) }
  if (f.kind === 'range') {
    const stops = stopsOf(f, most)
    const near = stops.reduce((a, b) => (Math.abs(b - f.value) < Math.abs(a - f.value) ? b : a))
    const on = Math.abs(near - f.value) < (f.max - f.min) / 200
    return { options: stops.map((v) => ({ id: String(v), label: f.text(v) })), value: on ? String(near) : null, set: (id) => f.set(+id, false) }
  }
  return null
}
/** One step to a side (1: on, -1: back): the next option that may be chosen, round again after the last; a tenth of a smooth range. */
export function stepped(f: Field, by: 1 | -1): (() => void) | null {
  if (f.kind === 'range') {
    const step = f.step ? Math.max(f.step, isLong(f) ? 0 : (f.max - f.min) / 40) : (f.max - f.min) / 20
    const v = Math.min(f.max, Math.max(f.min, f.value + by * (f.step ? Math.round(step / f.step) * f.step : step)))
    return Math.abs(v - f.value) < 1e-9 ? null : () => f.set(v, false)
  }
  const c = asChoice(f)
  if (!c) return null
  const l = c.options.filter((o) => !o.off)
  if (l.length < 2) return null
  const at = l.findIndex((o) => o.id === c.value)
  const to = at < 0 ? l[by > 0 ? 0 : l.length - 1] : l[(at + by + l.length) % l.length]
  return () => c.set(to.id)
}

// ── looking for a word ──
/** A word as it is looked for: with no signs. */
const plain = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
/** Those called so: the words in any order, whichever begins with the first of them first; then all of a kind called so. */
export function matching<T extends { id: string; label: string; group?: string }>(list: readonly T[], text: string, kinds: readonly Kind[] = []): T[] {
  const words = plain(text).split(' ').filter(Boolean)
  if (!words.length) return []
  const fits = (name: string) => words.every((w) => name.includes(w))
  const by = list.map((o) => ({ o, name: plain(o.label), all: plain(`${o.label} ${o.id}`), group: plain(`${o.group ?? ''} ${o.label}`) }))
  const named = by.filter((q) => fits(q.all)).sort((a, b) => Number(b.name.startsWith(words[0])) - Number(a.name.startsWith(words[0])))
  const of = kinds.filter((k) => fits(plain(k.label)))
  const rest = by.filter((q) => !named.includes(q) && (fits(q.group) || of.some((k) => k.ids.has(q.o.id))))
  return [...named, ...rest].map((q) => q.o)
}
