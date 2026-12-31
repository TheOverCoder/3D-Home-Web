import { AREA_TAGS, areaTag } from '../../../src/life/areas'
import { INSIDE, type Move, type Offer, type Scene, type Site, type Sort, type World } from '../../../src/life/rows'
import type { Lived } from './lived'

// Where a thing was done, in words: a room by its # word (src/life/areas.ts), the yard by what stands there.

/** What a spot of the yard is called. One that is not here is shown by its own name. */
const YARD: Partial<Record<Sort, string>> = {
  home: 'בתוך הבית, לא נראה',
  road: 'מחוץ לעיירה',
  step: 'ליד הדלת',
  wall: 'ליד הקיר',
  seat: 'על ספסל',
  table: 'ליד שולחן בחוץ',
  rock: 'על אבן',
  well: 'ליד המים',
  pots: 'ליד עציצים',
  bed: 'ליד הערוגה',
  stall: 'מאחורי הדוכן',
  counter: 'לפני הדוכן',
  crates: 'ליד ארגזים',
  board: 'ליד שלט',
  tree: 'מתחת לעץ',
  trunk: 'ליד עץ',
  beside: 'ליד ספסל, בעמידה',
  flowers: 'ליד פרחים',
  pond: 'ליד הבריכה',
  hives: 'ליד הכוורות',
  wood: 'ליד ערימת עצים',
  animals: 'ליד החיות',
  heap: 'ליד הערימה',
  lamp: 'ליד פנס',
  statue: 'ליד הפסל',
  fence: 'ליד הגדר',
  door: 'מול דלת של בית',
  arch: 'ליד הקשת',
  bikes: 'ליד האופניים',
  line: 'ליד חבל הכביסה',
  oven: 'ליד התנור בחוץ',
  fire: 'ליד המדורה',
  play: 'במגרש המשחקים',
  easel: 'ליד כן הציור',
  square: 'באמצע הכיכר',
  grass: 'על הדשא',
  toilet: 'בתא שירותים',
  wait: 'ליד דלת השירותים',
  basin: 'ליד כיור בחוץ',
  stand: 'ליד ספסל שמעבירים',
  tv: 'מול טלוויזיה',
  screen: 'על הרצפה מול טלוויזיה',
  wardrobe: 'ליד ארון בגדים',
  changing: 'מאחורי הפרגוד',
  stove: 'ליד הכיריים',
  bedin: 'במיטה',
}
/** Words that a spot of the yard has though no room is round it: a shop's front, a booth, a washing line. */
const WORD: Partial<Record<Sort, string>> = { stall: 'shop', counter: 'shop', toilet: 'toilet', wait: 'toilet', line: 'wash', play: 'play' }

export type Spot = { site: Site; /** the # words it has */ words: readonly string[]; /** in a room, seen */ room: boolean }
/** Every spot of a place, with its words. */
export function spotsOf(q: Pick<Lived, 'world' | 'rooms'>): Map<string, Spot> {
  const { sites } = q.world
  const booths = new Set(sites.filter((s) => s.sort === 'toilet').map((s) => s.thing))
  return new Map(
    sites.map((site): [string, Spot] => {
      const in_ = site.of === undefined ? undefined : q.rooms.find((r) => r.home === site.of)
      const own = WORD[site.sort] ?? (booths.has(site.thing) ? 'toilet' : undefined)
      // (the closed door in a room is a toilet whatever the room is)
      const words = in_ ? (own === 'toilet' ? [...new Set(['toilet', ...in_.tags])] : in_.tags) : own ? [own] : []
      return [site.id, { site, words, room: !!in_ && site.sort !== 'home' }]
    }),
  )
}
export type Row = Offer | Scene
export const rowOf = (w: World, m: Pick<Move, 'offer' | 'scene'>): Row | undefined => (m.offer ? w.rows.offers.find((o) => o.id === m.offer) : w.rows.scenes.find((o) => o.id === m.scene))
/** The place a thing done there is counted under: in a room of several words the one that it names itself, else the first. */
export function placeOf(s: Spot, row: Row | undefined): string {
  if (!s.room) return s.site.sort
  if (s.site.sort === 'toilet' || s.site.sort === 'wait') return '#toilet'
  return `#${s.words.find((t) => (row?.in as readonly string[] | undefined)?.includes(t)) ?? s.words[0]}`
}
export const nameOf = (place: string) => (place.startsWith('#') ? `#${areaTag(place.slice(1))?.label ?? place.slice(1)}` : (YARD[place as Sort] ?? place))
/** Rooms first, in the words' own order, then the yard, then what is not seen. */
export const orderOf = (place: string) => (place.startsWith('#') ? AREA_TAGS.findIndex((t) => t.id === place.slice(1)) : INSIDE.has(place as Sort) ? 200 : 100)
