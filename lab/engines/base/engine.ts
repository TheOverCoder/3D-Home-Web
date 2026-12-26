import { dice, type Dice } from './dice'
import { fit, fitAll, shown, usual, type Row, type Style, type Value, type Values, type Wish } from './rows'

// An engine: rows to tell it, styles for its dice, and one function that makes the thing. A recipe is all that is kept.

export type Recipe = { v: number; engine: string; seed: number; style?: string; values: Values }
export interface Engine<T> {
  id: string
  /** Hebrew */
  title: string
  /** goes up when old recipes would mean something else; `older` then brings them over */
  v: number
  rows: readonly Row[]
  styles: readonly Style[]
  /** the Hebrew name of the kind a style belongs to, where they are too many for one line */
  sort?: (s: Style) => string
  /** the most triangles whatever is asked */
  most: number
  /** what does not go together is settled here, for a hand and the dice alike (a flat roof has no attic) */
  settle?: (v: Values) => Values
  older?: (r: Recipe) => Recipe
  /** made of its values; `seed` is only for small things no row tells (a stone's tone, a branch's lean) */
  make: (v: Values, seed: number) => T
}
export type AnyEngine = Engine<unknown>

const wished = (r: Row, w: Wish, d: Dice): Value => {
  if (typeof w !== 'object') return fit(r, w)
  if ('any' in w) return fit(r, d.pick(w.any, w.odds))
  return fit(r, d.in(w.from, w.to))
}
/** A row the style says nothing of: near its usual value, now and then further. */
const own = (r: Row, d: Dice): Value => {
  if (r.kind === 'range') {
    const far = d.yes(0.2) ? 1 : 0.4
    const k = d.bell() * far
    return fit(r, r.usual + (k > 0 ? r.max - r.usual : r.usual - r.min) * k)
  }
  if (r.kind === 'choice') return d.yes(0.4) ? r.usual : d.pick(r.options)[0]
  if (r.kind === 'toggle') return d.yes(r.odds ?? (r.usual ? 0.75 : 0.25))
  return d.pick(r.from)
}
/** How unlike two are (0 the same, 1 as far as can be): the mean over the rows either of them shows. */
export function apart(rows: readonly Row[], a: Values, b: Values): number {
  const live = rows.filter((r) => !r.when || r.when(a) || r.when(b))
  let s = 0
  for (const r of live) {
    const [x, y] = [a[r.key], b[r.key]]
    if (r.kind === 'range') s += Math.min(1, (Math.abs((x as number) - (y as number)) / (r.max - r.min)) * 2)
    else s += x === y ? 0 : 1
  }
  return live.length ? s / live.length : 0
}
export type Ask = {
  /** this style (none: the dice choose) */
  style?: string
  /** what stays as it was */
  was?: Values
  lock?: ReadonlySet<string>
  /** the last ones shown: the new one is made unlike them */
  recent?: readonly Values[]
}
/** One out of the dice: a named look, moved a little, unlike the last few. */
export function surprise<T>(e: Engine<T>, seed: number, ask: Ask = {}): Recipe {
  let best: Recipe | null = null
  let far = -1
  const tries = ask.recent?.length ? 6 : 1
  for (let k = 0; k < tries; k++) {
    const d = dice(seed).of(`try ${k}`)
    const style =
      e.styles.find((s) => s.id === ask.style) ??
      (e.styles.length
        ? d.pick(
            e.styles,
            e.styles.map((s) => s.weight ?? 1),
          )
        : undefined)
    let v = usual(e.rows)
    for (const r of e.rows) {
      if (ask.lock?.has(r.key) && ask.was) v[r.key] = fit(r, ask.was[r.key])
      else if (r.still) v[r.key] = r.usual
      else {
        const w = style?.set[r.key]
        v[r.key] = w === undefined ? own(r, d.of(r.key)) : wished(r, w, d.of(r.key))
      }
    }
    v = settled(e, v)
    const one: Recipe = { v: e.v, engine: e.id, seed: (seed * 7 + k) | 0, style: style?.id, values: v }
    const min = ask.recent?.length ? Math.min(...ask.recent.map((q) => apart(e.rows, v, q))) : 0
    if (min > far) [best, far] = [one, min]
  }
  return best!
}
export const settled = <T>(e: Engine<T>, v: Values): Values => (e.settle ? fitAll(e.rows, e.settle(v)) : v)
/** A recipe from a text, mended: junk never gets through (null: it is not one of this engine's). */
export function read<T>(e: Engine<T>, text: string): Recipe | null {
  try {
    let r = JSON.parse(text) as Recipe
    if (!r || typeof r !== 'object' || r.engine !== e.id || typeof r.values !== 'object' || !r.values) return null
    if (r.v !== e.v && e.older) r = e.older(r)
    return { v: e.v, engine: e.id, seed: Number.isFinite(r.seed) ? r.seed | 0 : 1, style: e.styles.some((s) => s.id === r.style) ? r.style : undefined, values: settled(e, fitAll(e.rows, r.values)) }
  } catch {
    return null
  }
}
export { shown }
