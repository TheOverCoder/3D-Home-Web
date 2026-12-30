import { AREA_TAGS, mayEnter } from '../../../../src/life/areas'
import type { Offer, Scene } from '../../../../src/life/rows'
import { TAGS } from '../../../../src/life/tags'
import { surprise } from '../../base/engine'
import { laid, room } from '../../furniture/room'
import { ALL } from '../../life/events'
import { actsIn, hereOf, roomsWith } from '../../page/room-tags'
import { PLACES, places, showAt } from '../lived'
import { Tally } from '../places/check'
import { Finds, type Check, type Kind, type Table } from '../shape'

// Whether every tag and every word of a place has enough to do, and, over places that were lived in, what nobody ever does.

const KINDS = {
  none: { label: 'אין שם מה לעשות', weight: 3, says: 'למילה הזאת אין אפילו פעולה אחת', counts: 'nothing' },
  thin: { label: 'מעט מדי פעולות', weight: 2, says: 'לתיוג צריך לפחות שמונה פעולות, למקום לפחות שש', counts: 'nothing' },
  nobody: { label: 'אף אחד לא עושה את זה', weight: 2, says: 'בעשרים מקומות לפחות היה איפה והיה מי שיכול, וזה לא קרה אפילו פעם אחת', counts: 'places' },
} as const satisfies Record<string, Kind>
/** The least of each: what pack.test.ts holds the rows to. */
export const LEAST = { tag: 8, area: 6 }
const SURE = 20

export type Rows = { offers: readonly Offer[]; scenes: readonly Scene[] }
type Word = { what: string; n: number; kids: number; least: number }
/** How many acts each tag has, and of them how many a child may do. */
export const tagged = (rows: Rows): Word[] =>
  TAGS.map((t) => {
    const l = [...rows.offers, ...rows.scenes].filter((r) => r.tags?.includes(t.id))
    const kids = l.filter((r) => (r.from ?? 0) < 14 && !r.tags!.some((id) => (TAGS.find((q) => q.id === id) as { from?: number } | undefined)?.from) && ('roles' in r || r.who !== 'grown'))
    return { what: t.label, n: l.length, kids: kids.length, least: LEAST.tag }
  })
/** What is done in a place of each word: in the rooms that have it, as they stand, and by what the acts say of themselves. */
export function* worded(rows: Rows): Generator<Word> {
  const r = surprise(room, 8)
  const here = (kind: string) => hereOf(kind, laid(room.settle!({ ...r.values, room: kind, season: 'none', shape: 'plain' }), r.seed).L)
  for (const t of AREA_TAGS) {
    const stands = [{ kinds: new Set<string>(), words: new Set<string>() }, ...roomsWith(t.id).map(here)]
    const n = (age: number) => new Set(stands.flatMap((h) => actsIn([t.id], rows, h, age).map((a) => a.id))).size
    yield { what: `#${t.label}`, n: n(30), kids: mayEnter({ age: 10 }, [t.id]) ? n(10) : 0, least: LEAST.area }
  }
}
export function thin(finds: Finds, w: Word) {
  if (!w.n) finds.add('none', w.what, '')
  else if (w.n < w.least) finds.add('thin', w.what, '', undefined, 1, `יש ${w.n}, צריך ${w.least}`)
}
/** What could be done in so many places and was done in none. */
export function nobody(finds: Finds, t: Pick<Tally, 'done' | 'could'>) {
  const did = new Set([...t.done.values()].map((d) => d.row.id))
  const could = new Map<string, { row: Offer | Scene; n: number }>()
  for (const c of t.could.values()) could.set(c.row.id, { row: c.row, n: Math.max(c.n, could.get(c.row.id)?.n ?? 0) })
  for (const { row, n } of could.values()) {
    if (did.has(row.id) || n < SURE || (!('roles' in row) && row.odds !== undefined)) continue
    finds.add('nobody', row.why, '', { tab: 'doing', act: 'roles' in row ? row.roles[0].act : row.act }, n)
  }
}

const check: Check = {
  id: 'words',
  title: 'תיוגים ומקומות',
  says: 'סופרים כמה פעולות יש לכל תיוג ולכל סוג מקום. בבדיקה מעמיקה גם חיים בעיירות, ורואים מה אף אחד לא עושה.',
  kinds: KINDS,
  settings: [{ id: 'places', label: 'כמה מקומות לחיות בהם', kind: 'number', min: 0, max: 500, usual: 0, deep: 30 }, ...PLACES.slice(1)],
  *run(v, by) {
    const finds = new Finds(KINDS)
    const tags = tagged(ALL)
    for (const w of tags) thin(finds, w)
    const areas: Word[] = []
    const first = Number(v.places) ? 0.1 : 1
    for (const w of worded(ALL)) {
      areas.push(w)
      thin(finds, w)
      yield { done: (first * areas.length) / AREA_TAGS.length, says: w.what, finds: finds.list() }
    }
    const tally = new Tally('all', (n, t, who) => showAt(v, n, t, who))
    let made = 0
    for (const s of places(v, by)) {
      if (s.place) tally.add(s.place)
      if (s.place) made++
      yield { done: first + (1 - first) * s.done, says: s.says }
    }
    nobody(finds, tally)
    const table = (title: string, l: Word[]): Table => ({ title, head: ['מה', 'פעולות', 'לילדים'], rows: l.toSorted((a, b) => a.n - b.n).map((w) => [w.what, w.n, w.kids]) })
    const sum = `${tags.length} תיוגים, ${areas.length} סוגי מקומות, ${ALL.offers.length + ALL.scenes.length} דברים שאפשר לעשות${made ? `. חיו ב־${made} מקומות` : ''}`
    return { sum, tables: [table('פעולות לכל תיוג', tags), table('פעולות לכל סוג מקום', areas)], finds: finds.list() }
  },
}
export default check
