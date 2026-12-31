import { AREA_TAGS, areaTag, isSmall, mayEnter } from '../../../../src/life/areas'
import { arrives } from '../../../../src/life/read'
import { DAY, HOUR, INSIDE, type Person, type Scene, type Sort } from '../../../../src/life/rows'
import { bodyFor, oldEnough, oneOf } from '../../../../src/life/tags'
import { PLACES, places, said, showAt, type Lived } from '../lived'
import { Finds, type Check, type Kind, type Table } from '../shape'
import { nameOf, orderOf, placeOf, rowOf, spotsOf, type Row } from '../where'

// What was done in each place, how often, by whom and when; what never happened there though it may; and what is wrong or odd.

const KINDS = {
  own: { label: 'המקום לא מתנהג כמו שהוא', weight: 3, says: 'יש דברים ששייכים למקום הזה, היה מי שיכול לעשות אותם, ואף אחד מהם לא קרה', counts: 'places' },
  young: { label: 'מי שאסור לו להיות שם', weight: 3, says: 'מישהו צעיר מדי נמצא במקום שמותר רק מגיל מסוים' },
  outside: { label: 'נעשה במקום הלא נכון', weight: 3, says: 'לפעולה יש מקומות משלה, והיא נעשתה במקום אחר' },
  most: { label: 'פעולה אחת תופסת את המקום', weight: 2, says: 'יותר משליש מהזמן במקום הולך לפעולה אחת, אף שיש שם מה לעשות: שמונה דברים לפחות' },
  alien: { label: 'מתנהגים שם כמו ברחוב', weight: 2, says: 'במקום כמו מסיבה או בר עושים רק מה ששייך אליו, ונעשו שם דברים אחרים' },
  empty: { label: 'אף אחד לא בא', weight: 2, says: 'מישהו גר שם, או שזה מקום לבלות בו, ובכל הימים שנבדקו אף אחד לא נכנס לחדר', counts: 'places' },
  never: { label: 'לא קרה אף פעם', weight: 1, says: 'זה המקום של הפעולה, בעשרים מקומות לפחות היה מי שיכול, וזה לא קרה', counts: 'places' },
  hour: { label: 'בשעה מוזרה', weight: 1, says: 'קרה פעם אחת, רחוק מכל השעות שבהן זה קורה בדרך כלל' },
} as const satisfies Record<string, Kind>

/** Over so much of a place's time one act is too much, where so much was done and so many things may be: a statue is looked at
 *  or cleaned, and that is all there is. */
const SHARE = 1 / 3
const ENOUGH = { times: 20, can: 8 }
/** So many days that such a place stood there and none of its own acts was done say that they are not done; of one to which
 *  people go for these alone (a party, a bar), fewer. */
const STOOD = { any: 6, own: 3 }
/** In so many places it could have happened before never says anything. */
const SURE = 20
/** So many hours from every other time it was done is odd, for what was done so often. */
const ODD = { hours: 5, times: 20 }

type Done = { row: Row; place: string; times: number; secs: number; ages: number[]; hours: { h: number; n: number; t: number; who: string; first: string }[]; together: boolean }
/** Whether somebody may ever do it: by their age, their body, their likes and their life. */
const could = (p: Person, r: Row) => {
  const fits = (q: { who?: 'kid' | 'grown'; life?: string | readonly string[] }) => (!q.who || (q.who === 'kid') === !!p.kid) && (!q.life || [q.life].flat().includes(p.life))
  return oldEnough(p, r) && bodyFor(p, r) && oneOf(p, r.only) && ('roles' in r ? r.roles.some(fits) : fits(r))
}
/** Whether some of these may: of what several do together, somebody for each of its roles. */
export const can = (all: readonly Person[], r: Row): boolean => {
  if (!('roles' in r)) return all.some((p) => could(p, r))
  const cast = (roles: Scene['roles'], left: readonly Person[]): boolean =>
    !roles.length ||
    left.some(
      (p) =>
        could(p, { ...r, roles: [roles[0]] }) &&
        cast(
          roles.slice(1),
          left.filter((q) => q !== p),
        ),
    )
  return cast(r.roles, all)
}
/** The hours that hold four times out of five, said. */
function hoursOf(d: Done): string {
  const l = d.hours.map((q) => q.h).sort((a, b) => a - b)
  const [a, b] = [l[Math.floor(l.length * 0.1)], l[Math.ceil(l.length * 0.9) - 1]].map(Math.floor)
  return a === b ? `${a}` : `${a}–${b}`
}
const minutes = (secs: number) => (secs / HOUR) * 60

/** What a few places tell together. */
export class Tally {
  readonly finds = new Finds(KINDS)
  readonly done = new Map<string, Done>()
  /** what could have been done somewhere, and in how many places */
  readonly could = new Map<string, { row: Row; place: string; n: number }>()
  /** where each act that has places of its own was done instead */
  private readonly away = new Map<string, Map<string, number>>()
  /** what was done in the places of their own kind (`AreaTag.own`), all of it */
  private readonly inside = new Map<string, number>()
  /** every act that somebody of them could do */
  private readonly rows = new Map<string, Row>()
  /** what comes after another thing, and is not chosen */
  private readonly follows = new Set<string>()
  /** how many days each word of a room stood there, in how many places, and the first of them */
  private readonly stood = new Map<string, { days: number; n: number; first: number }>()
  acts = 0
  constructor(
    private readonly only: string,
    private readonly show: (n: number, t: number, who?: string) => ReturnType<typeof showAt>,
  ) {}
  add(q: Lived) {
    const spots = spotsOf(q)
    const { world: w } = q
    const wants = (place: string) => this.only === 'all' || place === this.only || (this.only === 'yard' && !place.startsWith('#'))
    const come = new Set<string>()
    const seen = new Set<string>()
    for (const p of w.people)
      for (const [k, m] of q.lists[p.id].entries()) {
        const row = rowOf(w, m)
        const spot = spots.get(m.site ?? '')
        const from = arrives(m)
        if (!row || !spot || from >= m.to) continue
        // (whoever has no house here comes by the road: past its end is their home)
        const home = m.site === p.home
        const place = home ? 'home' : placeOf(spot, row)
        if (spot.room) come.add(spot.site.of!)
        if (!wants(place)) continue
        const at = Math.max(from, m.since ?? 0)
        const first = said(q, at, p.id)
        const show = this.show(q.n, at, p.id)
        if (spot.room && !mayEnter(p, spot.words)) this.finds.add('young', `${nameOf(place)}: ${row.why}`, first, show)
        const key = `${place} ${row.id}`
        const d = this.done.get(key) ?? { row, place, times: 0, secs: 0, ages: [], hours: [], together: 'roles' in row }
        this.done.set(key, d)
        d.secs += m.to - at
        if (p.age !== undefined) d.ages.push(p.age)
        // (what goes on in two moves is done once, and so is what several do together)
        const was = q.lists[p.id][k - 1]
        const same = was && !m.way && was.site === m.site && was.offer === m.offer && was.scene === m.scene && was.since === m.since
        const once = m.scene ? `${m.scene} ${m.since} ${[p.id, ...(m.with ?? [])].sort().join()}` : ''
        if (same || (once && seen.has(once))) continue
        seen.add(once)
        d.times++
        this.acts++
        // (in a place of its own kind only what names it is done)
        const word = place.slice(1)
        if (spot.room && areaTag(word)?.own && place[0] === '#') {
          const all = (this.inside.get(place) ?? 0) + 1
          this.inside.set(place, all)
          if (!isSmall(row) && !(row.in as readonly string[] | undefined)?.includes(word)) this.finds.add('alien', nameOf(place), `${first}: ${row.why}`, show)
        }
        if (row.in && !home && !row.in.some((t) => spot.words.includes(t))) {
          const to = this.away.get(row.id) ?? new Map<string, number>()
          this.away.set(row.id, to.set(place, (to.get(place) ?? 0) + 1))
          const where = [...to].sort((a, b) => b[1] - a[1]).map(([w, k]) => `${nameOf(w)} ${k}`)
          this.finds.add('outside', `${row.why} (מקומה: ${row.in.map((t) => nameOf(`#${t}`)).join(' או ')})`, first, show, 1, `נעשה: ${where.slice(0, 3).join(', ')}${where.length > 3 ? ' ועוד' : ''}`)
        }
        d.hours.push({ h: (at % DAY) / HOUR, n: q.n, t: at, who: p.id, first })
      }
    // (a room of a house nobody lives in is shut to all, unless one goes out to it)
    const open = q.rooms.filter((r) => w.people.some((p) => p.home === r.home) || r.tags.some((t) => areaTag(t)?.own))
    for (const place of new Set(open.flatMap((r) => r.tags.map((t) => `#${t}`)))) {
      const was = this.stood.get(place)
      if (wants(place)) this.stood.set(place, { days: (was?.days ?? 0) + q.days, n: (was?.n ?? 0) + 1, first: was?.first ?? q.n })
    }
    for (const r of open) {
      if (!r.tags.some((t) => wants(`#${t}`))) continue
      if (!come.has(r.home)) this.finds.add('empty', r.tags.map((t) => nameOf(`#${t}`)).join(' '), `מקום ${q.n}`, this.show(q.n, 12 * HOUR))
    }
    for (const r of [...w.rows.offers, ...w.rows.scenes]) {
      if (r.leads) this.follows.add(r.leads.offer)
      if (can(w.people, r)) this.rows.set(r.id, r)
    }
    // (rain never comes by itself here: what is only for it cannot be asked for; nor what only follows another thing,
    // or is done with what they must already hold)
    const may = new Map<string, { row: Row; place: string }>()
    for (const row of [...w.rows.offers, ...w.rows.scenes]) {
      if (row.wet || ('takes' in row && row.takes) || this.follows.has(row.id) || ('months' in row && row.months && !row.months.includes(w.month!)) || !can(w.people, row)) continue
      for (const s of spots.values())
        if (row.by.includes(s.site.sort) && (!row.in || s.site.sort === 'home' || row.in.some((t) => s.words.includes(t))) && !('rooms' in row && row.rooms && !s.room)) {
          const place = placeOf(s, row)
          if (wants(place)) may.set(`${place} ${row.id}`, { row, place })
        }
    }
    for (const [key, r] of may) this.could.set(key, { ...r, n: (this.could.get(key)?.n ?? 0) + 1 })
  }
  report(): { tables: Table[]; finds: ReturnType<Finds['list']> } {
    const by = new Map<string, Done[]>()
    for (const d of this.done.values()) by.set(d.place, [...(by.get(d.place) ?? []), d])
    const never = [...this.could].filter(([key]) => !this.done.has(key)).map(([, r]) => r)
    for (const r of never)
      if (r.n >= SURE && r.row.in?.some((t) => r.place === `#${t}`) && !('odds' in r.row && !('roles' in r.row)))
        this.finds.add('never', `${nameOf(r.place)}: ${r.row.why}`, '', { tab: 'doing', act: 'roles' in r.row ? r.row.roles[0].act : r.row.act }, r.n)
    const names = [...new Set([...by.keys(), ...never.map((r) => r.place)])].sort((a, b) => orderOf(a) - orderOf(b) || (by.get(b)?.length ?? 0) - (by.get(a)?.length ?? 0) || (a < b ? -1 : 1))
    for (const [place, n] of this.inside) this.finds.note('alien', nameOf(place), `מתוך ${n} דברים שנעשו שם`)
    // (what is its own: every act that says its word, whether or not there is a spot for it there)
    for (const [place, s] of this.stood) {
      const says = (r: Row) => !!(r.in as readonly string[] | undefined)?.includes(place.slice(1))
      if (s.days < (areaTag(place.slice(1))?.own ? STOOD.own : STOOD.any) || ![...this.rows.values()].some(says) || (by.get(place) ?? []).some((d) => says(d.row))) continue
      this.finds.drop('alien', nameOf(place))
      const other = (by.get(place) ?? []).reduce((n, d) => n + d.times, 0)
      this.finds.add('own', nameOf(place), `מקום ${s.first}`, this.show(s.first, 12 * HOUR), s.n, other ? `${other} דברים אחרים נעשו שם` : 'לא נעשה שם כלום')
    }
    const tables = names.map((place): Table => {
      const l = (by.get(place) ?? []).toSorted((a, b) => b.times - a.times || (a.row.id < b.row.id ? -1 : 1))
      const [secs, times] = [l.reduce((s, d) => s + d.secs, 0), l.reduce((s, d) => s + d.times, 0)]
      const top = l.toSorted((a, b) => b.secs - a.secs)[0]
      const may = [...this.could.values()].filter((r) => r.place === place).length
      if (top && !this.follows.has(top.row.id) && !INSIDE.has(place as Sort) && times >= ENOUGH.times && may >= ENOUGH.can && top.secs > secs * SHARE) {
        const q = top.hours[0]
        this.finds.add('most', `${nameOf(place)}: ${top.row.why}`, q.first, this.show(q.n, q.t, q.who), top.times, `${Math.round((top.secs / secs) * 100)}% מהזמן`)
      }
      for (const d of l) {
        if (d.times < ODD.times) continue
        const far = d.hours.filter((a) => d.hours.every((b) => a === b || Math.min(Math.abs(a.h - b.h), 24 - Math.abs(a.h - b.h)) >= ODD.hours))
        if (far.length === 1) this.finds.add('hour', `${nameOf(place)}: ${d.row.why}`, far[0].first, this.show(far[0].n, far[0].t, far[0].who))
      }
      const none = never.filter((r) => r.place === place).map((r) => r.row.why)
      const stood = this.stood.get(place)?.n
      return {
        title: nameOf(place),
        note: `${stood ? `יש ב־${stood} מקומות. ` : ''}${times === 1 ? 'פעולה אחת' : `${times} פעולות`}${l.length > 1 ? `, ${l.length} סוגים` : ''}`,
        ...(none.length && { more: { title: 'היה אפשר ולא קרה', items: [...new Set(none)].sort() } }),
        head: ['מה', 'פעמים', 'דקות', 'גיל', 'שעות'],
        rows: l.map((d) => {
          const ages = [Math.min(...d.ages), Math.max(...d.ages)]
          return [
            `${d.row.why}${d.together ? ' (יחד)' : ''}`,
            d.times,
            Math.max(1, Math.round(minutes(d.secs) / d.times)),
            d.ages.length ? (ages[0] === ages[1] ? ages[0] : `${ages[0]}–${ages[1]}`) : '',
            hoursOf(d),
          ]
        }),
      }
    })
    return { tables, finds: this.finds.list() }
  }
}

const check: Check = {
  id: 'places',
  title: 'מה עושים בכל מקום',
  says: 'חיים כמה ימים בכמה עיירות, ורושמים מה נעשה בכל חדר ובכל פינה, על ידי מי ומתי.',
  kinds: KINDS,
  settings: [
    ...PLACES,
    { id: 'word', label: 'איזה מקום', kind: 'choice', options: [['all', 'הכול'], ...AREA_TAGS.map((t) => [`#${t.id}`, `#${t.label}`] as const), ['yard', 'בחוץ']], usual: 'all' },
  ], // prettier-ignore
  *run(v, by) {
    const tally = new Tally(String(v.word), (n, t, who) => showAt(v, n, t, who))
    let made = 0
    for (const s of places(v, by)) {
      if (s.place) {
        tally.add(s.place)
        made++
      }
      yield { done: s.done, says: s.says, ...(s.place && { finds: tally.finds.list() }) }
    }
    const { tables, finds } = tally.report()
    return { sum: `${made} מקומות, ${v.days} ימים בכל אחד: ${tally.acts} פעולות ב־${tables.length} סוגי מקומות`, tables, finds }
  },
  now({ place, show }) {
    if (!place || !show) return []
    const tally = new Tally('all', show)
    tally.add(place)
    // (a few hours say what is wrong there, not what is missing)
    return tally.finds.list().filter((f) => f.kind === 'young' || f.kind === 'outside')
  },
}
export default check
