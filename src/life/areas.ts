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
}
export const AREA_TAGS = [
  { id: 'party', label: 'מסיבה', emoji: '🎉', colour: '#c2417c', means: 'רוקדים, חוגגים, מרימים כוס', own: true },
  { id: 'bar', label: 'בר', emoji: '🍸', colour: '#7a4bb0', means: 'יושבים על הבר, שותים, מדברים. מגיל 18', own: true, from: 18 },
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
