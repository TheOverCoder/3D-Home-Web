import { arrives } from '../../../../src/life/read'
import { DAY, HOUR, type Person } from '../../../../src/life/rows'
import { LIVES } from '../../life/lives'
import { PLACES, places, said, showAt, type Lived } from '../lived'
import { Finds, type Check, type Kind, type Show, type Table } from '../shape'
import { rowOf } from '../where'

// Whether everybody eats, sleeps, goes to the toilet and washes, each day of theirs.

const KINDS = {
  hungry: { label: 'יום שלם בלי לאכול', weight: 3, says: 'מישהו לא אכל כלום מחצות עד חצות' },
  tired: { label: 'כמעט לא ישן', weight: 3, says: 'פחות מארבע שעות שינה מחצות עד חצות' },
  held: { label: 'יום שלם בלי שירותים', weight: 3, says: 'מישהו לא היה בשירותים מחצות עד חצות' },
  often: { label: 'יותר מדי שירותים', weight: 2, says: 'יותר משמונה פעמים ביום אחד' },
  unwashed: { label: 'לא התרחץ', weight: 2, says: 'יש לו חדר רחצה בבית, ושלושה ימים לפחות הוא לא נגע במים', counts: 'people' },
} as const satisfies Record<string, Kind>
const LEAST = { sleep: 4, often: 8, days: 3 }

/** One day of somebody: how many times, and of sleep how many hours. */
export type Daily = { p: Person; day: number; food: number; sleep: number; toilet: number; wash: number }
export function daily(q: Lived): Daily[] {
  return q.world.people.flatMap((p) => {
    const days = Array.from({ length: q.days }, (_, day): Daily => ({ p, day, food: 0, sleep: 0, toilet: 0, wash: 0 }))
    for (const [k, m] of q.lists[p.id].entries()) {
      const r = rowOf(q.world, m)
      const from = Math.max(arrives(m), m.since ?? 0)
      if (!r || from >= m.to) continue
      if (r.need === 'sleep') for (const d of days) d.sleep += Math.max(0, Math.min(m.to, (d.day + 1) * DAY) - Math.max(from, d.day * DAY)) / HOUR
      // (what goes on in two moves is done once)
      const was = q.lists[p.id][k - 1]
      const d = days[Math.floor(from / DAY)]
      if (!d || (was && !m.way && was.site === m.site && was.offer === m.offer && was.scene === m.scene && was.since === m.since)) continue
      const tags: readonly string[] = r.tags ?? []
      if (r.need === 'food') d.food++
      if (tags.includes('toilet') && r.by.includes('toilet')) d.toilet++
      if (tags.includes('wash')) d.wash++
    }
    return days
  })
}
const lifeOf = (p: Person) => LIVES.find((l) => l.id === p.life)?.label ?? p.life

export function under(finds: Finds, q: Lived, all: readonly Daily[], show: (n: number, t: number, who?: string) => Show) {
  const say = (kind: keyof typeof KINDS, d: Daily, note?: string) =>
    finds.add(kind, `מי שחי לפי „${lifeOf(d.p)}”`, said(q, d.day * DAY + 12 * HOUR, d.p.id), show(q.n, d.day * DAY + 12 * HOUR, d.p.id), 1, note)
  for (const d of all) {
    if (!d.food) say('hungry', d)
    if (d.sleep < LEAST.sleep) say('tired', d)
    if (!d.toilet) say('held', d)
    if (d.toilet > LEAST.often) say('often', d)
  }
  for (const p of q.world.people) {
    const l = all.filter((d) => d.p === p)
    if (l.length >= LEAST.days && q.rooms.some((r) => r.home === p.home && r.tags.includes('bath')) && l.every((d) => !d.wash)) say('unwashed', l[0])
  }
}
/** What a day is, by the order of their days. */
export function table(all: readonly Daily[]): Table {
  const lives = [...new Set(all.map((d) => lifeOf(d.p)))].sort()
  const mean = (l: readonly Daily[], k: 'food' | 'sleep' | 'toilet' | 'wash') => (l.reduce((n, d) => n + d[k], 0) / l.length).toFixed(1)
  return {
    title: 'יום רגיל, בממוצע',
    note: 'לפי סדר היום',
    head: ['סדר יום', 'ימים', 'אוכל', 'שעות שינה', 'שירותים', 'רחצה'],
    rows: lives.map((life) => {
      const l = all.filter((d) => lifeOf(d.p) === life)
      return [life, l.length, mean(l, 'food'), mean(l, 'sleep'), mean(l, 'toilet'), mean(l, 'wash')]
    }),
  }
}

const check: Check = {
  id: 'needs',
  title: 'אוכלים, ישנים, מתרחצים',
  says: 'לכל אדם ולכל יום: כמה פעמים אכל, כמה שעות ישן, כמה פעמים היה בשירותים והתרחץ, ולמי חסר.',
  kinds: KINDS,
  settings: PLACES,
  *run(v, by) {
    const finds = new Finds(KINDS)
    const all: Daily[] = []
    let made = 0
    for (const s of places(v, by)) {
      if (s.place) {
        const l = daily(s.place)
        under(finds, s.place, l, (n, t, who) => showAt(v, n, t, who))
        all.push(...l)
        made++
      }
      yield { done: s.done, says: s.says, ...(s.place && { finds: finds.list() }) }
    }
    return { sum: `${made} מקומות, ${all.length} ימים של אנשים`, tables: all.length ? [table(all)] : [], finds: finds.list() }
  },
}
export default check
