import { DAY, HOUR } from '../../../src/life/rows'
import type { Card } from '../../people/engine/rules'
import type { Lived } from './lived'
import type { One } from './people/check'

// What a check is: a row with settings and a run, and what comes out of it. It knows nothing of the page nor of the terminal:
// both ask it the same and show the same (page/checks-tab.ts, run.mjs). A check reads the engines and changes nothing.

/** One thing that may be set by hand. A number has a usual size (about ten seconds on a phone) and a deep one. */
export type Setting = { id: string; label: string } & (
  { kind: 'number'; min: number; max: number; usual: number; deep?: number } | { kind: 'choice'; options: readonly (readonly [id: string, label: string])[]; usual: string }
)
export type Values = Readonly<Record<string, number | string>>

/** What opens a find: the living world of a number at a moment, beside somebody; or an act; or a random person; or what an
 *  engine makes of a number. */
export type Show =
  { tab: 'life'; n: number; month: number; folk: boolean; t: number; who?: string } | { tab: 'doing'; act: string } | { tab: 'people'; seed: number } | { tab: 'thing'; id: string; seed: number }
/** One trouble, however many times it was seen: `what` has no numbers of its own that change from run to run, for by its kind
 *  and its words it is known again in the next one. `note`: such a number, beside it. `raw`: the engine's own words of the first,
 *  for whoever mends it: only in the terminal and in what is copied. */
export type Find = { kind: string; what: string; count: number; first: string; note?: string; show?: Show; raw?: string }
/** 3: it is wrong. 2: it is odd, worth a look. 1: good to know. */
export type Weight = 1 | 2 | 3
export type Kind = { label: string; weight: Weight; /** in one line: when it is said */ says: string; /** what is counted, where it is not times */ counts?: 'places' | 'people' | 'nothing' }
export type Table = {
  title: string
  note?: string
  head: readonly string[]
  rows: readonly (readonly (string | number)[])[]
  /** a list that is long, and shut until it is asked for */ more?: { title: string; items: readonly string[] }
}
export type Report = { sum: string; tables: readonly Table[]; finds: readonly Find[] }
/** How far it is (0 to 1), in words, and what was found so far. */
export type Step = { done: number; says: string; finds?: readonly Find[] }
export type Cards = Map<string, Card>
/** What a run is given beside its settings: the parts people wear. */
export type By = { cards: Cards }
/** What is on the page's screen: the place with its days so far, or the person. `show`: opens that place at a moment. */
export type Now = {
  place?: Lived
  person?: One
  /** what is drawn, and whether it was slow for a while */ screen?: { what: string; tris: number; draws: number; fps: number; slow: boolean }
  show?: (n: number, t: number, who?: string) => Show
}
export type Check = {
  id: string
  title: string
  /** one line: what it looks at */
  says: string
  kinds: Readonly<Record<string, Kind>>
  settings: readonly Setting[]
  run: (v: Values, by: By) => Generator<Step, Report>
  /** what it can say at once of what is on the screen, with no run (`תמיד פועל`): only what is sure of so little */
  now?: (n: Now, by: By) => readonly Find[]
}

/** The settings a check runs by, out of whatever was asked (a link, the terminal, what was kept): only its own, each in its
 *  bounds, and the usual one for what is not said. */
export function settled(c: Pick<Check, 'settings'>, asked: Readonly<Record<string, unknown>> = {}, deep = false): Values {
  return Object.fromEntries(
    c.settings.map((s) => {
      const v = asked[s.id]
      if (s.kind === 'choice') return [s.id, s.options.some(([id]) => id === v) ? (v as string) : s.usual]
      const n = v === '' || v === null || v === undefined ? NaN : Math.round(Number(v))
      return [s.id, Number.isFinite(n) ? Math.min(s.max, Math.max(s.min, n)) : ((deep ? s.deep : undefined) ?? s.usual)]
    }),
  )
}
export const usual = (c: Pick<Check, 'settings'>, v: Values) => c.settings.every((s) => v[s.id] === s.usual)

/** Finds as they come: the same one again is counted, and the first of them stays. */
export class Finds {
  private readonly all = new Map<string, Find>()
  constructor(private readonly kinds: Check['kinds']) {}
  private rank = (f: Find) => Object.keys(this.kinds).indexOf(f.kind)
  add(kind: string, what: string, first: string, show?: Show, count = 1, note?: string, raw?: string) {
    if (!this.kinds[kind]) throw new Error(`no kind ${kind}`)
    const key = keyOf({ kind, what })
    const was = this.all.get(key)
    if (was) Object.assign(was, { count: was.count + count }, note && { note })
    else this.all.set(key, { kind, what, count, first, ...(note && { note }), ...(show && { show }), ...(raw && { raw }) })
  }
  /** A number beside what was found, if it was: known only when all of it was seen. */
  note(kind: string, what: string, note: string) {
    const f = this.all.get(keyOf({ kind, what }))
    if (f) f.note = note
  }
  drop = (kind: string, what: string) => void this.all.delete(keyOf({ kind, what }))
  /** The weightiest first, of one weight in the order of the check's own kinds, and of one kind what was seen the most. */
  list = (): Find[] =>
    [...this.all.values()]
      .map((f) => ({ ...f }))
      .sort((a, b) => this.kinds[b.kind].weight - this.kinds[a.kind].weight || this.rank(a) - this.rank(b) || b.count - a.count || (keyOf(a) < keyOf(b) ? -1 : 1))
}
/** How many times, said. */
export function times(k: Kind, n: number): string {
  if (k.counts === 'nothing') return ''
  if (k.counts === 'places') return n === 1 ? 'במקום אחד' : `ב־${n} מקומות`
  if (k.counts === 'people') return n === 1 ? 'אדם אחד' : `${n} אנשים`
  return n === 1 ? 'פעם אחת' : `${n} פעמים`
}
/** By this a find is the same one in two runs. */
export const keyOf = (f: Pick<Find, 'kind' | 'what'>) => `${f.kind}: ${f.what}`

/** The whole of a run in one go. */
export function whole(c: Check, v: Values, by: By, step?: (s: Step) => void): Report {
  const g = c.run(v, by)
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
    step?.(r.value)
  }
}

/** A moment of a place's days, said: "יום 2, 14:30". */
export function moment(t: number): string {
  const m = Math.floor(((t % DAY) / HOUR) * 60 + 1e-6)
  return `יום ${Math.floor(t / DAY) + 1}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
