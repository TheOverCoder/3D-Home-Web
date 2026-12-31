import { isLong, type Field, type Look, type Named } from './field'

// How a control looks and where it stands: the user's word, else the rule of its kind. No DOM here.

export const LOOKS: readonly [Look, string][] = [
  ['list', 'רשימה'],
  ['slider', 'סליידר'],
  ['buttons', 'לחצנים'],
]
/** How far a word of the user's goes: one control, the part of a tab, the tab, the whole page. */
export type Scope = 'one' | 'part' | 'tab' | 'all'
export const SCOPES: readonly [Exclude<Scope, 'one'>, string][] = [
  ['part', 'בחלק הזה'],
  ['tab', 'בכל הלשונית'],
  ['all', 'בכל הדף'],
]
export type Own = { look?: Look; wide?: boolean; pin?: boolean; hide?: boolean }
/** Where a control stands: the tab, and its part ('' for a tab of one part). */
export type Place = { tab: string; part: string }
export type Prefs = {
  v: 1
  all?: Look
  tab: Record<string, Look>
  part: Record<string, Look>
  one: Record<string, Own>
  order: Record<string, string[]>
  /** tiles in a line; none: as many as there is room for */
  cols?: number
}
export const NONE: Prefs = { v: 1, tab: {}, part: {}, one: {}, order: {} }
export const partKey = ({ tab, part }: Place) => `${tab}|${part}`
export const oneKey = (at: Place, id: string) => `${partKey(at)}|${id}`

/** The rule of its kind: a number and a yes or no are slid, a choice, many and a colour are lists. */
export const ruleOf = (f: Field): Look => f.prefers ?? (f.kind === 'range' || f.kind === 'toggle' ? 'slider' : 'list')
/** What its kind cannot be is a list: many at once are not slid, a number out of a million is not slid and has no buttons. */
export const fits = (f: Field, look: Look): Look => ((f.kind === 'many' && look === 'slider') || (f.kind === 'range' && isLong(f)) ? 'list' : look)
export const lookOf = (p: Prefs, at: Place, id: string, f: Field): Look => fits(f, p.one[oneKey(at, id)]?.look ?? p.part[partKey(at)] ?? p.tab[at.tab] ?? p.all ?? ruleOf(f))
export const ownOf = (p: Prefs, at: Place, id: string): Own => p.one[oneKey(at, id)] ?? {}

/** What every reader of kept words must stand: junk is not a look, and an old page's word is let go. */
export function prefsOf(q: unknown): Prefs {
  const o = (q && typeof q === 'object' ? q : {}) as Partial<Prefs>
  if (o.v !== 1) return NONE
  const look = (l: unknown): l is Look => LOOKS.some(([id]) => id === l)
  const each = <T>(r: unknown, ok: (v: unknown) => T | undefined) =>
    Object.fromEntries(Object.entries(r && typeof r === 'object' ? r : {}).flatMap(([k, v]) => (ok(v) === undefined ? [] : [[k, ok(v)!]]))) as Record<string, T>
  const looks = (r: unknown) => each(r, (v) => (look(v) ? v : undefined))
  return {
    v: 1,
    ...(look(o.all) && { all: o.all }),
    tab: looks(o.tab),
    part: looks(o.part),
    one: each(o.one, (v) => {
      const w = (v ?? {}) as Own
      const own: Own = { ...(look(w.look) && { look: w.look }), ...(w.wide === true && { wide: true }), ...(w.pin === true && { pin: true }), ...(w.hide === true && { hide: true }) }
      return Object.keys(own).length ? own : undefined
    }),
    order: each(o.order, (v) => (Array.isArray(v) && v.every((s) => typeof s === 'string') ? (v as string[]) : undefined)),
    ...(typeof o.cols === 'number' && o.cols >= 1 && o.cols <= 3 && { cols: Math.round(o.cols) }),
  }
}
const without = <T>(r: Record<string, T>, gone: (k: string) => boolean): Record<string, T> => Object.fromEntries(Object.entries(r).filter(([k]) => !gone(k)))
/** All of a scope turned to one look (null: back to the rules): whatever was said of less than it gives way. */
export function turned(p: Prefs, scope: Exclude<Scope, 'one'>, at: Place, look: Look | null): Prefs {
  const mine = scope === 'all' ? () => true : scope === 'tab' ? (k: string) => k.startsWith(`${at.tab}|`) : (k: string) => k === partKey(at) || k.startsWith(`${partKey(at)}|`)
  const one = Object.fromEntries(
    Object.entries(p.one).flatMap(([k, { look: was, ...rest }]) => (!mine(k) ? [[k, { ...(was && { look: was }), ...rest }]] : Object.keys(rest).length ? [[k, rest]] : [])),
  )
  const next: Prefs = { ...p, one, part: without(p.part, mine), tab: scope === 'part' ? p.tab : without(p.tab, (k) => scope === 'all' || k === at.tab) }
  if (scope === 'all') {
    delete next.all
    return look ? { ...next, all: look } : next
  }
  if (!look) return next
  return scope === 'tab' ? { ...next, tab: { ...next.tab, [at.tab]: look } } : { ...next, part: { ...next.part, [partKey(at)]: look } }
}
/** One control's own words, changed (undefined takes one back). */
export function owned(p: Prefs, at: Place, id: string, to: Own): Prefs {
  const own = Object.fromEntries(Object.entries({ ...ownOf(p, at, id), ...to }).filter(([, v]) => v !== undefined && v !== false)) as Own
  const rest = without(p.one, (k) => k === oneKey(at, id))
  return { ...p, one: Object.keys(own).length ? { ...rest, [oneKey(at, id)]: own } : rest }
}
/** A scope as the rules have it: looks, order, what was pinned and hidden. */
export function cleared(p: Prefs, scope: Exclude<Scope, 'one'>, at: Place): Prefs {
  if (scope === 'all') return NONE
  const mine = scope === 'tab' ? (k: string) => k.startsWith(`${at.tab}|`) : (k: string) => k === partKey(at) || k.startsWith(`${partKey(at)}|`)
  return { ...p, one: without(p.one, mine), part: without(p.part, mine), order: without(p.order, mine), tab: scope === 'tab' ? without(p.tab, (k) => k === at.tab) : p.tab }
}
/** In the user's order. What the order does not know comes after whatever it follows by itself: new things are where they belong. */
export function ordered<T extends { id: string }>(list: readonly T[], order: readonly string[] | undefined): T[] {
  if (!order?.length) return [...list]
  const by = new Map(list.map((q) => [q.id, q]))
  const known = new Set(order)
  const out = order.flatMap((id) => by.get(id) ?? [])
  for (const [k, q] of list.entries()) {
    if (known.has(q.id)) continue
    const before = list[k - 1]
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, q)
  }
  return out
}
/** The order after one of them was put before another (null: at the end). */
export function moved(ids: readonly string[], id: string, before: string | null): string[] {
  const l = ids.filter((q) => q !== id)
  const at = before === null ? -1 : l.indexOf(before)
  l.splice(at < 0 ? l.length : at, 0, id)
  return l
}
/** So many fields under headings are shown one heading at a time. */
const MANY = 16
export function headsOf(list: readonly Named[]): string[] {
  const heads = list.flatMap((q) => (q.id.startsWith('# ') ? [q.under] : []))
  const fields = list.filter((q) => 'kind' in q.item && q.item.kind !== 'head').length
  return heads.length >= 3 && fields > MANY ? heads : []
}
