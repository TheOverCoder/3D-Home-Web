// What an act is about and what somebody likes, in one list of words: the same tag on a person and on an act is what makes
// the one choose the other. An act says its tags in full, two or more where it is about two things. What a tag does to a
// choice is not here (who.ts): here is what there is, and who may have it.

export type Tag = {
  id: string
  /** Hebrew: the word beside the emoji, and what a press on it explains */
  label: string
  emoji: string
  means: string
  /** `both`: people like it and acts are about it; `act`: only acts have it, nobody is said to like it */
  on: 'who' | 'act' | 'both'
  /** the youngest age it is for; none: any */
  from?: number
}
/** How much somebody likes each tag: −1 never, −0.5 dislikes, 0.6 likes, 1 loves. */
export type Tags = Readonly<Record<string, number>>

// prettier-ignore
export const TAGS = [
  { id: 'tv', label: 'טלוויזיה', emoji: '📺', means: 'רואים טלוויזיה, לא משנה מה יש', on: 'both' },
  { id: 'food', label: 'אוכל', emoji: '🍽️', means: 'אוכלים, וכל מה שסביב האוכל', on: 'both' },
  { id: 'cook', label: 'בישול', emoji: '🍳', means: 'מכינים אוכל', on: 'both' },
  { id: 'drink', label: 'שתייה', emoji: '☕', means: 'קפה, תה, מים', on: 'both' },
  { id: 'sport', label: 'ספורט', emoji: '🏃', means: 'זזים בשביל הכיף', on: 'both' },
  { id: 'looks', label: 'להיראות טוב', emoji: '✨', means: 'שיער, בגדים, מראה', on: 'both' },
  { id: 'music', label: 'מוזיקה', emoji: '🎵', means: 'שרים, מנגנים, מזמזמים', on: 'both' },
  { id: 'dance', label: 'ריקוד', emoji: '💃', means: 'רוקדים', on: 'both' },
  { id: 'read', label: 'קריאה וכתיבה', emoji: '📚', means: 'ספרים, מכתבים, שיעורים', on: 'both' },
  { id: 'art', label: 'יצירה', emoji: '🎨', means: 'מציירים, סורגים, מצלמים', on: 'both' },
  { id: 'garden', label: 'גינה', emoji: '🌱', means: 'מגדלים דברים', on: 'both' },
  { id: 'animals', label: 'חיות', emoji: '🐾', means: 'חיות מכל הסוגים', on: 'both' },
  { id: 'fix', label: 'תיקונים', emoji: '🔧', means: 'מתקנים ובונים', on: 'both' },
  { id: 'clean', label: 'סדר וניקיון', emoji: '🧹', means: 'מנקים ומסדרים', on: 'both' },
  { id: 'friends', label: 'חברה', emoji: '💬', means: 'מדברים, אומרים שלום, נמצאים יחד', on: 'both' },
  { id: 'love', label: 'חיבה', emoji: '❤️', means: 'חיבוק, יד ביד', on: 'both' },
  { id: 'rest', label: 'מנוחה', emoji: '🛋️', means: 'יושבים, שוכבים, לא עושים כלום', on: 'both' },
  { id: 'nature', label: 'טבע ושמיים', emoji: '🌳', means: 'שמיים, מים, טיולים', on: 'both' },
  { id: 'phone', label: 'מסכים וטלפון', emoji: '📱', means: 'טלפון, משחקים', on: 'both' },
  { id: 'play', label: 'משחק ושטויות', emoji: '🎈', means: 'משחקים, בכל גיל', on: 'both' },
  { id: 'work', label: 'עבודה וסחיבה', emoji: '🧺', means: 'סוחבים, מוכרים, עושים סידורים', on: 'both' },
  { id: 'smoke', label: 'עישון', emoji: '🚬', means: 'מעשנים. מגיל 18', on: 'both', from: 18 },
  { id: 'tipsy', label: 'שתוי', emoji: '🍺', means: 'אוהבים כוסית, או כבר אחרי אחת. מגיל 18', on: 'both', from: 18 },
  { id: 'wild', label: 'משוגע על כל הראש', emoji: '🤪', means: 'שובבים ומוזרים, בכיף', on: 'both' },
  { id: 'all', label: 'כל בני האדם', emoji: '🧍', means: 'מה שכולם עושים מדי פעם', on: 'act' },
  { id: 'toilet', label: 'שירותים', emoji: '🚽', means: 'השירותים, הדלת והתור', on: 'act' },
  { id: 'wash', label: 'רחצה', emoji: '🧼', means: 'ידיים, פנים, שיניים', on: 'act' },
  { id: 'feel', label: 'רגשות', emoji: '😊', means: 'תגובה למה שקרה', on: 'act' },
] as const satisfies readonly Tag[]
export type TagId = (typeof TAGS)[number]['id']
const BY_ID: ReadonlyMap<string, Tag> = new Map(TAGS.map((t) => [t.id, t]))
export const tagOf = (id: string): Tag | undefined => BY_ID.get(id)

export const GROWN = 18
/** A child is this old at most, and one of whom nothing more is known a year less. */
const CHILD = 13
/** Somebody, as far as their age goes: a person of a world, a sheet's body, or `{ age }` alone. */
export type Aged = { age?: number; kid?: true }
/** Whether somebody is old enough for a thing: an act, a scene, a tag, a kind of tool, whatever says `from`. The one place
 *  that knows; whoever offers, draws, chooses or shows such a thing asks here, whatever a hand set. A row that is about
 *  smoking is for the grown also where it forgot to say so. Of whom no age is known, a child is a child, and nobody is
 *  taken for 18: the game's people have no age, and none of this is theirs. */
export function oldEnough(p: Aged, row: { from?: number; tags?: readonly string[] }): boolean {
  const from = Math.max(row.from ?? 0, ...(row.tags ?? []).map((id) => tagOf(id)?.from ?? 0))
  const age = p.kid ? Math.min(p.age ?? CHILD - 1, CHILD) : (p.age ?? GROWN - 1)
  return age >= from
}
/** How much they like a tag: nothing, where they are too young for it. */
export const likingOf = (p: Aged & { tags?: Tags }, id: string): number => (oldEnough(p, { tags: [id] }) ? (p.tags?.[id] ?? 0) : 0)
/** Whether it is for a body like theirs, as they are dressed: a face that is shaved grows a beard, a comb asks for a head with
 *  nothing on it. */
export const bodyFor = (p: { she?: boolean; covers?: readonly string[] }, row: { beard?: true; bare?: string }): boolean => (!row.beard || !p.she) && !(row.bare && p.covers?.includes(row.bare))
type Paired = Aged & { id: string; couple?: string; kin?: readonly string[] }
/** Whether two are a couple: each says so of the other, both are 18 or more, and they are no family of each other's. The one
 *  place that knows, for who writes a day, who judges it and who shows it (`Scene.couple`). */
export const coupled = (a: Paired | undefined, b: Paired | undefined): boolean =>
  !!a && !!b && a.id !== b.id && a.couple === b.id && b.couple === a.id && [a, b].every((p) => oldEnough(p, { from: GROWN })) && !a.kin?.includes(b.id) && !b.kin?.includes(a.id)
/** Whether they may do what is only for some (`only`: whoever likes one of these tags). */
export const oneOf = (p: Aged & { tags?: Tags }, only: readonly string[] | undefined): boolean => !only || only.some((id) => likingOf(p, id) > 0)
