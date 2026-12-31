import { arrives } from '../../../src/life/read'
import { DAY, HOUR, type Move } from '../../../src/life/rows'
import { PLACES, places, showAt, type Lived } from '../checks/lived'
import { can } from '../checks/places/check'
import { settled, type Cards, type Setting, type Show, type Step, type Values } from '../checks/shape'
import { nameOf, placeOf, rowOf, spotsOf, type Row } from '../checks/where'
import { ACTS } from '../motion/acts'

// The simulator's second half, without its page: one place whose people live a few days by their own choice (nothing is told to
// them), and what of the acts one asks about came of it: when, who, where; and of what never came, why.

/** The settings are the checks' own (../checks/lived.ts), of one place. */
export const SETTINGS: readonly Setting[] = PLACES.filter((s) => s.id !== 'places')
export const worldOf = (q: Record<string, unknown> | null | undefined): Values => ({ ...settled({ settings: PLACES }, q ?? {}), places: 1 })
/** A place that is lived in, a step at a time; null: nobody could live in any that was tried. */
export function* lived(v: Values, cards: Cards): Generator<Step, Lived | null> {
  let q: Lived | null = null
  for (const s of places(v, { cards })) {
    q = s.place ?? q
    yield s
  }
  return q
}

export type Block = {
  /** seconds since midnight of its day */ from: number
  to: number
  kind: 'sleep' | 'in' | 'walk' | 'do'
  /** what is done there, in the engine's own words */ why: string
  where: string
  /** the act that was asked about, if it is one */ hit?: string
  t: number
}
export type Strip = { who: string; name: string; age?: number; day: number; blocks: Block[] }
/** The acts of a row: of what several do together, each one's. */
export const actsOf = (r: Row): string[] => ('roles' in r ? r.roles.map((q) => q.act) : [r.act])
const hitIn = (m: Move, r: Row | undefined, acts: ReadonlySet<string>) =>
  m.act !== undefined && acts.has(m.act) ? m.act : r && actsOf(r).length === 1 && acts.has(actsOf(r)[0]) ? actsOf(r)[0] : undefined
/** Each one's days as they were, block after block. */
export function stripsOf(q: Lived, asked: readonly string[]): Strip[] {
  const acts = new Set(asked)
  const spots = spotsOf(q)
  return q.world.people.flatMap((p) =>
    Array.from({ length: q.days }, (_, day): Strip => {
      const blocks: Block[] = []
      const add = (from: number, to: number, b: Omit<Block, 'from' | 'to' | 't'>) => {
        const [a, z] = [Math.max(from, day * DAY), Math.min(to, (day + 1) * DAY)]
        if (z > a) blocks.push({ ...b, from: a - day * DAY, to: z - day * DAY, t: a })
      }
      for (const m of q.lists[p.id]) {
        if (m.to <= day * DAY || m.from >= (day + 1) * DAY) continue
        const row = rowOf(q.world, m)
        const spot = spots.get(m.site ?? '')
        const there = Math.min(m.to, arrives(m))
        const where = spot ? nameOf(m.site === p.home ? 'home' : placeOf(spot, row)) : ''
        add(m.from, there, { kind: 'walk', why: `בדרך: ${m.why}`, where })
        const kind = row?.need === 'sleep' ? 'sleep' : m.hides ? 'in' : 'do'
        add(there, m.to, { kind, why: m.why, where, ...(!m.hides && { hit: hitIn(m, row, acts) }) })
      }
      return { who: p.id, name: p.name, age: p.age, day, blocks }
    }),
  )
}
export type Hit = { act: string; who: string; name: string; t: number; secs: number; where: string }
export const hitsOf = (strips: readonly Strip[]): Hit[] =>
  strips.flatMap((s) => s.blocks.flatMap((b) => (b.hit ? [{ act: b.hit, who: s.who, name: s.name, t: b.t, secs: b.to - b.from, where: b.where }] : []))).sort((a, b) => a.t - b.t)
/** Why nobody did it there, as far as the rows can tell: the reason of the row that came the nearest to being possible. */
export function whyNot(q: Lived, act: string): string {
  const { world: w } = q
  const rows = [...w.rows.offers, ...w.rows.scenes].filter((r) => actsOf(r).includes(act))
  if (!rows.length) return 'בעולם החי אף אחד לא בוחר בה לבד. רואים אותה כאן ב„לבדוק פעולות”, ובלשונית „התנהגות”.'
  const spots = [...spotsOf(q).values()]
  const said = rows.map((r): [number, string] => {
    if (!can(w.people, r)) return [0, 'אין במקום הזה מישהו שיכול או אוהב את זה (גיל, גוף או טעם)']
    if ('months' in r && r.months && !r.months.includes(w.month!)) return [1, 'לא בעונה הזאת']
    if (r.wet) return [1, 'רק כשיורד גשם, ובסימולציה אין גשם']
    const by = r.by as readonly string[]
    const here =
      ('here' in r && r.here) || spots.some((s) => by.includes(s.site.sort) && (!r.in || s.site.sort === 'home' || r.in.some((t) => s.words.includes(t))) && !('rooms' in r && r.rooms && !s.room))
    if (!here) return [2, `אין כאן מקום שעושים בו את זה (${(r.in ? r.in.map((t) => nameOf(`#${t}`)) : r.by.map((s) => nameOf(s))).slice(0, 3).join(', ')})`]
    if ('takes' in r && r.takes) return [3, 'באה רק אחרי פעולה אחרת, שלא קרתה']
    if (r.odds !== undefined && !('roles' in r)) return [4, 'דבר נדיר: היה אפשר, ולא יצא בהגרלה']
    return [5, 'היה אפשר, ובימים האלה אף אחד לא בחר בזה. אפשר להאריך את הימים או לנסות מקום אחר']
  })
  return said.sort((a, b) => b[0] - a[0])[0][1]
}
/** Opens the living world there. */
export const openAt = (v: Values, q: Lived, t: number, who?: string): Show => showAt(v, q.n, t, who)
export const clock = (secs: number) => {
  const m = Math.floor((secs / HOUR) * 60 + 1e-6)
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const minutes = (secs: number) => Math.max(1, Math.round((secs / HOUR) * 60))
export const labelOf = (act: string) => ACTS.get(act)?.label ?? act
export function textOf(v: Values, q: Lived, asked: readonly string[], strips: readonly Strip[], build = ''): string {
  const hits = hitsOf(strips)
  return [
    `סימולציה של עולם חי: מקום ${q.n}, ${q.days} ימים, ${q.world.people.length} אנשים${build ? ` · ${build}` : ''}`,
    ...asked.map((a) => {
      const l = hits.filter((h) => h.act === a)
      return l.length
        ? `✓ ${labelOf(a)} (${a}): ${l.length} · ${l
            .slice(0, 6)
            .map((h) => `${h.name} יום ${Math.floor(h.t / DAY) + 1} ${clock(h.t % DAY)}`)
            .join(', ')}`
        : `✗ ${labelOf(a)} (${a}): לא קרה. ${whyNot(q, a)}`
    }),
    `כדי להריץ שוב: ${JSON.stringify({ ...v, acts: asked })}`,
  ].join('\n')
}
