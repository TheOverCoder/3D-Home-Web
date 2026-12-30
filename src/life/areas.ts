import { DAY, HOUR, type Offer, type Person, type Scene, type Site, type Sort, type World } from './rows'
import { oldEnough, type Aged } from './tags'

// What a place is for, as a word on the place itself: a room, a corner of the yard, a house with a party in it. Whoever goes
// in behaves as one does there and not as in the street, and an act that asks for a place finds it by this word. The same
// words on an act (`Offer.in`) and on an area of a world; the page shows them with a # and a colour.

export type AreaTag = {
  id: string
  /** Hebrew, shown after a # */
  label: string
  emoji: string
  /** its colour on the page */
  colour: string
  means: string
  /** inside, only what is done there (and the small things of everybody): a party is no street. None: it adds, and takes nothing away */
  own?: true
  from?: number
  /** when it is open (0 to 24, `to` may go past 24); none: always */
  hours?: readonly [number, number]
}
export const AREA_TAGS = [
  { id: 'party', label: 'מסיבה', emoji: '🎉', colour: '#c2417c', means: 'רוקדים, חוגגים, מרימים כוס', own: true, hours: [17, 25] },
  { id: 'bar', label: 'בר', emoji: '🍸', colour: '#7a4bb0', means: 'יושבים על הבר, שותים, מדברים. מגיל 18', own: true, from: 18, hours: [18, 26] },
  { id: 'bath', label: 'רחצה', emoji: '🚿', colour: '#2f86a6', means: 'מקלחת, כיור, מגבת, חלוק' },
  { id: 'toilet', label: 'שירותים', emoji: '🚽', colour: '#4d7f8c', means: 'הדלת, התור, הכיור' },
  { id: 'bedroom', label: 'שינה', emoji: '🛏️', colour: '#5867b8', means: 'מיטה, ארון, מראה' },
  { id: 'living', label: 'סלון', emoji: '🛋️', colour: '#b0632f', means: 'ספה, טלוויזיה, אורחים' },
  { id: 'kitchen', label: 'מטבח', emoji: '🍳', colour: '#a8791a', means: 'מבשלים, אוכלים, שוטפים' },
  { id: 'study', label: 'קריאה ולימוד', emoji: '📚', colour: '#6b6f2c', means: 'שולחן, ספרים, מחשב' },
  { id: 'craft', label: 'יצירה ומלאכה', emoji: '🎨', colour: '#b5472f', means: 'מציירים, בונים, תופרים' },
  { id: 'play', label: 'משחק', emoji: '🎈', colour: '#cc6a1c', means: 'צעצועים ומשחקים' },
  { id: 'shop', label: 'קנייה', emoji: '🛍️', colour: '#3f8a5a', means: 'מוכרים, קונים, משלמים' },
  { id: 'cafe', label: 'בית קפה', emoji: '☕', colour: '#8a5a3c', means: 'יושבים לכוס קפה' },
  { id: 'wash', label: 'כביסה', emoji: '🧺', colour: '#4c78a8', means: 'מכבסים, תולים, מקפלים' },
  { id: 'care', label: 'טיפול', emoji: '🩺', colour: '#3a8f86', means: 'בודקים ומטפלים' },
] as const satisfies readonly AreaTag[]
export type AreaTagId = (typeof AREA_TAGS)[number]['id']
const BY_ID: ReadonlyMap<string, AreaTag> = new Map(AREA_TAGS.map((t) => [t.id, t]))
export const areaTag = (id: string): AreaTag | undefined => BY_ID.get(id)
/** Whether somebody may be in a place of these words. */
export const mayEnter = (p: Aged, tags: readonly string[]) => tags.every((id) => oldEnough(p, { from: areaTag(id)?.from }))

// ── a place of a world, and what is done there ──

/** A room (`of`: its spots say so, `Site.of`), or a round piece of ground (`r` metres round `at`), and what it is for. */
export type Area = { id: string; tags: readonly AreaTagId[]; of?: string; at?: readonly [number, number]; r?: number }
const known = new WeakMap<object, ReadonlyMap<string, Area>>()
/** The place a spot is of; none: the yard. */
export function areaOf(w: Pick<World, 'areas' | 'sites'>, s: Pick<Site, 'id'> | undefined): Area | undefined {
  if (!w.areas || !s) return undefined
  let l = known.get(w.areas)
  if (!l) {
    const of = (q: Site) => w.areas!.find((a) => (a.of !== undefined ? a.of === q.of : !!a.at && Math.hypot(q.foot[0] - a.at[0], q.foot[1] - a.at[1]) <= (a.r ?? 0)))
    known.set(w.areas, (l = new Map(w.sites.flatMap((q) => ((a) => (a ? [[q.id, a] as const] : []))(of(q))))))
  }
  return l.get(s.id)
}
const own = (id: string) => !!areaTag(id)?.own
/** A place one goes out to, a party or a bar: open to everybody (whoever lives there or not), with hours and ways of its own. */
export const isOut = (a: Area | undefined): a is Area => !!a?.tags.some(own)
/** Whether it is open at a moment. */
export const isOpen = (a: Area, t: number): boolean =>
  a.tags.every((id) => {
    const { hours } = areaTag(id) ?? {}
    const h = (t % DAY) / HOUR
    return !hours || (hours[0] <= h && h < hours[1]) || h + 24 < hours[1]
  })
/** What is everybody's, also at a party: the toilet, its door, the sink. */
export const PASSING: ReadonlySet<Sort> = new Set<Sort>(['toilet', 'wait', 'basin'])
/** the small things people do anywhere: a yawn, and what is about nothing but the two of them (a chat, a hug, a couple's slow dance) */
const SMALL = new Set(['all', 'friends', 'feel', 'love'])
export const isSmall = (row: Offer | Scene) => ('here' in row && !!row.here) || ('couple' in row && !!row.couple) || (!!row.tags?.length && row.tags.every((id) => SMALL.has(id)))
/** In the yard there are no rooms: there a thing is the place by itself. A stall is a shop, a booth's basin is where hands are
 *  washed (and no mirror to dress before); a bench is no bar, and the square no party. */
const GIVES: Partial<Record<Sort, readonly AreaTagId[]>> = { stall: ['shop'], counter: ['shop'], line: ['wash'], basin: ['toilet'], toilet: ['toilet'], wait: ['toilet'] }
/** Whether a row is one of the place's own: at a party or a bar they come first by far. */
export const isOwn = (row: Offer | Scene, a: Area | undefined) => !!a && !!row.in?.some((id) => own(id) && a.tags.includes(id))
/** Whether somebody may do that at that spot then, by what the place is for: the writer asks it, and the judge. In a room a row
 *  that says `in` is done only where the room says one of its words; in the yard only at a thing that says one (`GIVES`). */
export function belongs(w: World, p: Person, row: Offer | Scene, s: Site, t: number): boolean {
  // (what is done at home, or past the end of the road, is told and not seen)
  if (s.sort === 'home' || s.sort === 'road') return true
  const a = areaOf(w, s)
  if (!a) return !row.in || row.in.some((id) => GIVES[s.sort]?.includes(id))
  const lives = a.of !== undefined && a.of === p.home
  // (every home has a toilet behind its inner door, whatever its room is for)
  const door = s.sort === 'toilet' || s.sort === 'wait'
  if (row.in && !door && !a.tags.some((id) => row.in!.includes(id))) return false
  if (door && lives) return true
  if (!mayEnter(p, a.tags)) return false
  if (!isOut(a)) return true
  if (!isOpen(a, t)) return false
  return PASSING.has(s.sort) || (row.in ? isOwn(row, a) : isSmall(row))
}
/** Whether a spot is in somebody's own rooms: for who lives there, and who does something with one of them. */
export const isPrivate = (w: World, s: Site): boolean => s.of !== undefined && !isOut(areaOf(w, s))
