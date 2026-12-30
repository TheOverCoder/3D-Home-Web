import { AREA_TAGS, areaTag, type AreaTag, type AreaTagId } from '../../../src/life/areas'
import type { Offer, Scene } from '../../../src/life/rows'
import type { Row, Style } from '../base/rows'
import type { Mark } from '../base/thing'
import { doneAt, doneOn } from '../furniture/acts'
import { NEEDS, ROOMS, type RoomId } from '../furniture/plan'
import type { Act } from '../motion/act'
import { ACTS } from '../motion/acts'
import { FAMILIES, may, needsOf } from '../motion/needs'

// What a room is for, on the room's tab: its words as # chips in their colour, a row of them that leaves only the rooms
// with one, and what is done in such a place. Nothing here touches the page: room-tab.ts draws it.

/** The words some kind of room has, in the order of areas.ts: only these are offered to choose by. */
export const WORDS: readonly AreaTag[] = AREA_TAGS.filter((t) => ROOMS.some((r) => (r.tags as string[]).includes(t.id)))
export const tagsOf = (room: unknown): AreaTag[] => (ROOMS.find((r) => r.id === room)?.tags ?? []).map((id) => areaTag(id)!)
export const roomsWith = (tag: AreaTagId): RoomId[] => ROOMS.filter((r) => r.tags.includes(tag)).map((r) => r.id)

const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
/** How bright a colour is to the eye (0 to 1), and how two stand apart (1 to 21): as the web's rules for reading count it. */
const bright = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => (Math.max(bright(a), bright(b)) + 0.05) / (Math.min(bright(a), bright(b)) + 0.05)
/** The colour a word's chip is filled with: its own, a little darker where white words would not read on it (4.5 to 1). */
export function fill(colour: string): string {
  let c = colour
  for (let k = 0; k < 12 && contrast(c, '#ffffff') < 4.5; k++) c = `#${rgb(c).map((v) => Math.round(v * 0.94).toString(16).padStart(2, '0')).join('')}` // prettier-ignore
  return c
}

/** A row of choices with only these left; its usual one is the first of them. */
const only = (r: Row, ids: readonly string[]): Row => (r.kind === 'choice' ? { ...r, options: r.options.filter(([id]) => ids.includes(id)), usual: ids.includes(r.usual) ? r.usual : ids[0] } : r)
/** The room engine's rows and styles with only the rooms of one word: what a hand may choose, and what the dice throw. */
export function offered(rows: readonly Row[], styles: readonly Style[], tag: AreaTagId | null): { rows: Row[]; styles: Style[] } {
  if (!tag) return { rows: [...rows], styles: [...styles] }
  const ids: readonly string[] = roomsWith(tag)
  return {
    rows: rows.map((r) => (r.key === 'room' ? only(r, ids) : r)),
    styles: styles.map((s) => {
      const w = s.set.room as { any: string[]; odds?: number[] }
      // (a room the plain dice never bring comes by its word as readily as the others)
      const keep = w.any.map((id, k) => [id, (w.odds?.[k] ?? 1) || 1] as const).filter(([id]) => ids.includes(id))
      return { ...s, set: { ...s.set, room: { any: keep.map(([id]) => id), odds: keep.map(([, o]) => o) } } }
    }),
  }
}

/** A chair is in every room, and a wall round it: they say nothing of what a place is for. */
const ANYWHERE = new Set(['seat', 'wall'])
/** Somebody grown is asked: what is from 18 is done in a bar. */
const GROWN = 30
/** A room that stands: all its pieces, and what is done at those it is a room of its kind for (`NEEDS`: a bar's counter and
 *  stools, not the plant in its corner) and on a floor it kept free. */
export type Here = { kinds: ReadonlySet<string>; words: ReadonlySet<string> }
export function hereOf(room: unknown, L: { items: readonly { kind: string; marks: readonly Mark[] }[]; keep: readonly { of?: string }[] }): Here {
  const q = NEEDS[room as RoomId]
  const its = new Set([...(q?.must ?? []), ...(q?.want ?? [])].flat())
  const mine = L.items.filter((i) => its.has(i.kind))
  return {
    kinds: new Set(L.items.map((i) => i.kind)),
    words: new Set([...mine.flatMap((i) => [...doneAt(i.kind), ...i.marks.flatMap((m) => (m.act ? [m.act] : []))]), ...L.keep.flatMap((k) => (k.of ? doneOn(k.of) : []))]),
  }
}
/** What is done in a place of these words, in the acts' own order. A row says it (`in`, of an offer or a scene). An act that
 *  belongs nowhere in particular, or that no row names, is there for the pieces of the room that stands: it needs one of them
 *  (`needsOf`: a sink, a high stool), or it is done at them (`words`: pouring behind the counter, dancing on the floor). */
export function actsIn(tags: readonly string[], rows: { offers: readonly Offer[]; scenes: readonly Scene[] }, here: Here, age = GROWN): Act[] {
  const all = [...rows.offers.map((o) => ({ in: o.in, acts: [o.act] })), ...rows.scenes.map((s) => ({ in: s.in, acts: s.roles.map((r) => r.act) }))]
  const acts = (l: typeof all) => new Set(l.flatMap((r) => r.acts))
  const said = acts(all.filter((r) => r.in?.some((t) => tags.includes(t))))
  const free = acts(all.filter((r) => !r.in))
  const kept = acts(all.filter((r) => r.in))
  const stands = (a: Act) => needsOf(a).some((n) => !ANYWHERE.has(n.fam) && FAMILIES[n.fam].of === 'furniture' && FAMILIES[n.fam].kinds.some((k) => here.kinds.has(k)))
  return [...ACTS.values()].filter((a) => may(a, age) && (said.has(a.id) || ((free.has(a.id) || !kept.has(a.id)) && (here.words.has(a.id) || stands(a)))))
}
