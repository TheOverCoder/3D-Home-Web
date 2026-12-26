// What an engine can be told: a list of rows. The page draws a control for each, the dice fill them, a recipe keeps them.

export type Value = number | string | boolean
export type Values = Record<string, Value>
type Common = {
  key: string
  /** what the player reads (Hebrew) */
  label: string
  /** the heading it stands under on the page (Hebrew) */
  group: string
  /** only told when this holds (a chimney's height, with a chimney) */
  when?: (v: Values) => boolean
  /** the dice never touch it */
  still?: boolean
}
export type Range = Common & {
  kind: 'range'
  min: number
  max: number
  /** whole steps (floors, legs); none: smooth */ step?: number
  usual: number
  /** how it reads: metres, percent, a plain number */ as?: 'm' | '%' | 'n'
}
export type Choice = Common & { kind: 'choice'; options: [id: string, label: string][]; usual: string }
export type Toggle = Common & { kind: 'toggle'; usual: boolean; /** how often the dice say yes (0 to 1) */ odds?: number }
export type Colour = Common & { kind: 'colour'; from: string[]; usual: string }
export type Row = Range | Choice | Toggle | Colour

/** What a style asks of a row: one value, a stretch of a range, or any of these (one more likely than another). */
export type Wish = Value | { from: number; to: number } | { any: readonly Value[]; odds?: readonly number[] }
/** A named look: it moves several rows together, so what comes out of the dice belongs together. */
export type Style = { id: string; label: string; /** how often the dice choose it (1) */ weight?: number; set: Record<string, Wish> }

export const usual = (rows: readonly Row[]): Values => Object.fromEntries(rows.map((r) => [r.key, r.usual]))
export const shown = (rows: readonly Row[], v: Values) => rows.filter((r) => !r.when || r.when(v))

/** A value as this row may hold it (junk becomes the usual one). */
export function fit(r: Row, v: unknown): Value {
  if (r.kind === 'range') {
    if (typeof v !== 'number' || !Number.isFinite(v)) return r.usual
    const k = Math.min(r.max, Math.max(r.min, v))
    return r.step ? Math.min(r.max, r.min + Math.round((k - r.min) / r.step) * r.step) : k
  }
  if (r.kind === 'choice') return r.options.some(([id]) => id === v) ? (v as string) : r.usual
  if (r.kind === 'toggle') return typeof v === 'boolean' ? v : r.usual
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : r.usual
}
export const fitAll = (rows: readonly Row[], v: Record<string, unknown>): Values => Object.fromEntries(rows.map((r) => [r.key, fit(r, v[r.key])]))
