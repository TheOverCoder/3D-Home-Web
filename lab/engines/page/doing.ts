import { CHARACTERS, type Character } from '../../../src/life/temper'
import { oldEnough, tagOf, TAGS, type Tag } from '../../../src/life/tags'
import { surprise, type Recipe } from '../base/engine'
import { usual } from '../base/rows'
import furniture, { kindOf } from '../furniture/engine'
import { ACTS } from '../motion/acts'
import { GROUPS, type Act } from '../motion/act'
import { actKey, FAMILIES, famKey, isOf, kindIn, may, memberOf, needsOf, readRef, refOf, type Need, type Refs } from '../motion/needs'
import tools from '../tools/engine'
import { HEFT } from '../tools/heft'
import { actsWith } from '../motion/tagged'
import { sheetIn } from '../life/who'
import { chanceOf, wordsOf, type Hand, type Sheet, type Why } from '../../../src/life/who'
import { changed, COLOURS, selfOf, TASTE, type Self, type Taste } from '../../../src/life/self'
import { OCCASIONS } from '../cloth/outfit'
import { laid, type Figure, type Wish } from '../../people/engine/people'
import { selfIn, turned } from '../../people/engine/self'

// The behaviour tab's state and its rules, without a page: what a hand set on somebody (kept with them, `Wish.who`), which tags
// and which act are open, what each act needs and what was chosen for it, and the act's own time. What is drawn is in ./doing-tab.ts.

export type View = 'who' | 'list' | 'act' | 'swap'
export type Doing = {
  view: View
  /** one tag that is open, or two together; none: the person's sheet */
  tags: string[]
  act: string | null
  /** which of the act's needs is being swapped (its key) */
  need: string | null
}
export const start = (): Doing => ({ view: 'who', tags: [], act: null, need: null })

// ── the sheet ──
/** What on the sheet is a line of its own, with a control. */
export const BASE = ['self', 'age', 'height', 'build', 'strength'] as const
export const TASTES = ['colour', 'style', 'neat', 'surprise', 'mark'] as const satisfies readonly (keyof Taste)[]
export type Base = (typeof BASE)[number]
export type Tasted = (typeof TASTES)[number]
export type Line = Base | 'character' | Tasted
export type From = 'hand' | 'body' | 'dice' | 'odd'
export const FROM: Record<From, string> = { hand: 'ביד', body: 'מהגוף', dice: 'מהקובייה', odd: 'הפתעה' }

// ── who they are, in words ──
export const selfWords = ({ born, is }: Pick<Self, 'born' | 'is'>, age = 30) =>
  age < 14 ? (is === 'woman' ? 'ילדה' : 'ילד') : born === is ? (is === 'woman' ? 'אישה' : 'גבר') : is === 'woman' ? 'אישה טרנסית' : 'גבר טרנסי'
export const farWords = (s: Self) => (s.full ? 'עד הסוף' : `${Math.round(s.turned * 100)}% מהדרך`)
/** Why a line of the base is as it is, in a few words. */
export function whyOf(l: Base, s: Sheet): string {
  const { age, weight, muscle } = s.body
  const turns = changed(s.self)
  if (l === 'self') return !turns ? 'כמו בלידה' : s.self.full ? 'הורמונים וניתוחים' : 'בגלל ההורמונים'
  if (l === 'height') return turns ? 'העצמות כמו בלידה' : age < 18 ? 'בגלל הגיל' : 'מהלידה'
  if (l === 'build') return muscle >= 0.5 ? 'בגלל השרירים' : Math.abs(weight) >= 0.4 ? 'בגלל המשקל' : 'משקל רגיל'
  if (l === 'age') return 'מהקובייה'
  if (age < 18) return 'בגלל הגיל'
  if (muscle >= 0.35) return 'בגלל השרירים'
  if (age >= 60) return 'בגלל הגיל'
  if (muscle <= -0.35) return 'מעט שרירים'
  return turns ? 'בגלל ההורמונים' : weight >= 0.5 ? 'בגלל המשקל' : 'בגלל הגוף'
}
/** How they dress and surprise, each a few words; null: nothing to say of it. */
export function tasteWords(l: Tasted, s: Sheet): { emoji: string; text: string } | null {
  const { colour, style, neat, surprise, mark } = s.taste
  const she = s.body.she
  if (l === 'colour') return { emoji: '🎨', text: `${colour.often >= TASTE.always ? 'תמיד' : she ? 'אוהבת' : 'אוהב'} ${COLOURS.find((c) => c.id === colour.id)!.label}` }
  if (l === 'style') return style && { emoji: '👕', text: `סגנון קבוע: ${styleName(style.id)}` }
  if (l === 'neat') return { emoji: '👔', text: neat > 0.7 ? (she ? 'מסודרת מאוד' : 'מסודר מאוד') : neat < 0.3 ? (she ? 'קצת מבולגנת' : 'קצת מבולגן') : 'סדר רגיל' }
  if (l === 'surprise') return { emoji: '🎁', text: `${she ? 'מפתיעה' : 'מפתיע'} ${surprise > 0.28 ? 'הרבה' : surprise < 0.14 ? 'לעיתים רחוקות' : 'לפעמים'}` }
  return mark && { emoji: '📍', text: `תמיד עם ${MARK_NAMES[mark]}` }
}
export const styleName = (id: string) => OCCASIONS.find((o) => o.id === id)?.label ?? id
export const MARK_NAMES: Record<NonNullable<Taste['mark']>, string> = { hat: 'כובע', neck: 'משהו בצוואר', glasses: 'משקפיים', jewel: 'שרשרת' }
/** A hand says who they are (grown or not), and from 18 whether they changed, how far, and whether all the way. */
export function setSelf(h: Hand, now: Self, to: { is?: Self['is']; turns?: boolean; turned?: number; full?: boolean }): Hand {
  const is = to.is ?? now.is
  if (!(to.turns ?? changed(now))) return { ...h, self: { born: is, is } }
  const { turned: far, full } = { ...h.self, ...(to.full === undefined ? {} : { full: to.full }), ...(to.turned === undefined ? {} : { turned: to.turned, full: false }) }
  return { ...h, self: { born: is === 'man' ? 'woman' : 'man', is, ...(far === undefined ? {} : { turned: far }), ...(full === undefined ? {} : { full }) } }
}
/** "3 מתוך 10 · חלש מאוד"; of a child no such word is said. */
export function strongWords(s: Sheet): string {
  const { strength } = wordsOf(s)
  return s.body.age < 14 ? strength : `${s.strength} מתוך 10 · ${strength}`
}
/** Which likes are a habit: what one does without meaning to, or cannot do without. The others are hobbies. */
const HABITS = new Set(['smoke', 'tipsy', 'drink', 'food', 'phone', 'clean', 'rest', 'wild'])
/** Where a like is from, in one of three words: a hand, the body (its age too), or the dice (all that a throw brought). */
export const fromOf = (why: Why): From => (why === 'hand' ? 'hand' : why === 'body' || why === 'age' ? 'body' : why === 'surprise' ? 'odd' : 'dice')
export type Like = { tag: Tag; how: number; from: From; count: number }
/** What they like (`habits`, `hobbies`) and what they do not, each with the number of its acts. */
export function likesOf(s: Sheet): { habits: Like[]; hobbies: Like[]; not: Like[] } {
  const all = s.likes
    .map((l) => ({ tag: tagOf(l.tag)!, how: l.how, from: fromOf(l.why), count: listOf([l.tag], s.body.age).length }))
    // (asked here too: whatever a sheet says, nobody under 18 has it)
    .filter((l) => l.tag && oldEnough(s.body, { tags: [l.tag.id] }))
  return { habits: all.filter((l) => l.how > 0 && HABITS.has(l.tag.id)), hobbies: all.filter((l) => l.how > 0 && !HABITS.has(l.tag.id)), not: all.filter((l) => l.how < 0) }
}
/** Tags a person of this age may be said to like. */
export const likable = (age: number): Tag[] => (TAGS as readonly Tag[]).filter((t) => t.on !== 'act' && oldEnough({ age }, { tags: [t.id] }))
/** A hand gives them a like; or takes one off, and it stays off, whatever the body or the dice say. */
export function like(h: Hand, id: string, yes: boolean): Hand {
  const { [id]: _, ...tags } = h.tags ?? {}
  const off = (h.off ?? []).filter((t) => t !== id)
  return tidy(yes ? { ...h, tags: { ...tags, [id]: 1 }, off } : { ...h, tags, off: [...off, id] })
}
/** Only what the hand chose: every other tag is off, and stays off. */
export const onlyMine = (h: Hand): Hand => ({ ...h, off: (TAGS as readonly Tag[]).filter((t) => t.on !== 'act' && !((h.tags?.[t.id] ?? 0) > 0)).map((t) => t.id) })
/** There is something to leave alone with, and something more to take off. */
export const mayOnly = (s: Sheet, h: Hand) => Object.values(h.tags ?? {}).some((n) => n > 0) && s.likes.some((l) => l.how > 0 && l.why !== 'hand')
export const setBody = (h: Hand, to: Partial<NonNullable<Hand['body']>>): Hand => ({ ...h, body: { ...h.body, ...to } })
/** What a hand set on a line goes back to the dice. */
export function free(h: Hand, line: Line): Hand {
  if (line === 'self') return tidy({ ...h, self: undefined })
  if (isTaste(line)) return tidy({ ...h, taste: { ...h.taste, [line]: undefined } })
  const { age, height, weight, muscle } = h.body ?? {}
  const { strength: _s, character: _c, ...rest } = h
  if (line === 'strength') return tidy({ ...rest, ...('character' in h && { character: h.character }) })
  if (line === 'character') return tidy({ ...rest, ...(h.strength !== undefined && { strength: h.strength }) })
  const left = { age, height, weight, muscle }
  for (const k of line === 'build' ? (['weight', 'muscle'] as const) : [line]) left[k] = undefined
  return tidy({ ...h, body: left })
}
/** Nothing in it that says nothing. */
function tidy(h: Hand): Hand {
  const out: Hand = { ...h }
  for (const k of ['body', 'self', 'taste'] as const) {
    const said = Object.entries(h[k] ?? {}).filter(([, v]) => v !== undefined)
    if (said.length) out[k] = Object.fromEntries(said)
    else delete out[k]
  }
  if (!Object.keys(h.tags ?? {}).length) delete out.tags
  if (!h.off?.length) delete out.off
  return out
}
const isTaste = (l: Line): l is Tasted => (TASTES as readonly Line[]).includes(l)
export function byHand(h: Hand, line: Line): boolean {
  if (isTaste(line)) return h.taste?.[line] !== undefined
  if (line === 'self' || line === 'strength' || line === 'character') return h[line] !== undefined
  return line === 'build' ? h.body?.weight !== undefined || h.body?.muscle !== undefined : h.body?.[line] !== undefined
}
export const anyHand = (h: Hand) => Object.keys(tidy(h)).length > 0
export const characterName = (c: Character | null) => (c ? CHARACTERS[c].he : 'רגיל')

/** Somebody as they were before a hand set anything: what "back to the dice" goes back to. `dice`: it was thrown here, so of
 *  another age it may turn out that they changed; anybody else is who they were made. */
export type Thrown = Pick<Wish, 'figure' | 'moves'> & { dice?: true }
/** The body under a hand, always from the one that was thrown: what the hand left goes back by itself. */
export function bodyBy(was: Thrown, seed: number, hand: Hand): Figure {
  const { born, is } = selfIn({ ...was.figure, age: Math.max(18, was.figure.age) }, seed)
  const self = selfOf(seed, born, hand.body?.age ?? was.figure.age, was.dice || hand.self?.born ? hand.self : { is, ...hand.self })
  const figure = laid(turned(was.figure, self, seed), hand.body ?? {})
  // (a strength is seen: the muscle that lifts it)
  const { muscle } = sheetIn({ parts: {}, ...was, figure, who: { seed, hand } } as Wish).body
  return hand.strength ? { ...figure, muscle } : figure
}
/** What of somebody's looks follows who they are, out of the same one thrown under the same hand. `all`: another now than they
 *  were (hair, brows, make-up, clothes); else only what grows on a face, by how far they went. */
export function looksBy(me: Wish, seen: Wish, all: boolean): Partial<Wish> {
  const { beard: _, ...parts } = all ? seen.parts : me.parts
  const beard = seen.parts.beard
  const out: Partial<Wish> = { stubble: seen.stubble, parts: { ...parts, ...(beard ? { beard } : {}) } }
  if (!all) return out
  const { lids, liner, contour, fur } = seen.marks ?? {}
  return { ...out, paint: seen.paint, lips: seen.lips, touches: seen.touches, comb: seen.comb, marks: { ...me.marks, lids, liner, contour, fur } }
}
const LINES = ['age', 'height', 'weight', 'muscle'] as const
const sorted = (o: object = {}) => JSON.stringify(Object.entries(o).toSorted(([a], [b]) => (a < b ? -1 : 1)))
/** Somebody met again. What is as this tab `left` it was thrown as it was; what was changed since, in another tab, was a hand
 *  too, and is as it is now. */
export function met(hand: Hand, thrown: Thrown, left: Thrown, now: Thrown): { hand: Hand; thrown: Thrown } {
  const h = structuredClone(hand)
  const figure = { ...now.figure }
  for (const k of LINES)
    if (Math.abs(left.figure[k] - now.figure[k]) < 1e-3) figure[k] = thrown.figure[k]
    else {
      if (h.body?.[k] !== undefined) h.body[k] = now.figure[k]
      if (k === 'muscle') delete h.strength
    }
  if (left.figure.frame === now.figure.frame && left.figure.is === now.figure.is) {
    const { frame, is, went } = thrown.figure
    Object.assign(figure, { frame, is, went })
  } else delete h.self
  const same = sorted(left.moves) === sorted(now.moves)
  if (!same) delete h.character
  return { hand: tidy(h), thrown: { ...(thrown.dice ? { dice: true } : {}), figure, moves: same ? thrown.moves : now.moves } }
}

// ── tags and their acts ──
/** The acts with all of these tags that someone of this age may do. What is counted is what is listed. */
export const listOf = (tags: readonly string[], age: number): Act[] => (tags.length ? actsWith(tags).filter((a) => may(a, age)) : [])
export type Chip = { tag: Tag; count: number; liked: boolean }
/** The tags to press: what everybody does, then what they like, then the others; last, those with no act yet. With one open
 *  already: only those that narrow it, each with the number that would be left. */
export function chips(s: Sheet, open: readonly string[] = []): Chip[] {
  const { age } = s.body
  const liked = new Set(s.likes.filter((l) => l.how > 0).map((l) => l.tag))
  const rank = (c: Chip) => (!c.count ? 3 : c.tag.id === 'all' ? 0 : c.liked ? 1 : 2)
  return (TAGS as readonly Tag[])
    .filter((t) => !open.includes(t.id) && oldEnough({ age }, { tags: [t.id] }))
    .map((tag) => ({ tag, count: listOf([...open, tag.id], age).length, liked: liked.has(tag.id) }))
    .filter((c) => c.count > 0 || !open.length)
    .sort((a, b) => rank(a) - rank(b))
}
/** `all` is what everybody does now and then: as a thing to press it is called so in one word. */
export const nameOf = (t: Tag) => (t.id === 'all' ? 'כולם' : t.label)

export const tagsName = (ids: readonly string[]) =>
  ids
    .map((id) => tagOf(id)!)
    .map((t) => `${t.emoji} ${nameOf(t)}`)
    .join(' + ')
export const many = (n: number) => (n === 1 ? 'פעולה אחת' : `${n} פעולות`)
/** Another age, another list: what this one may not do or like is open no longer. Asked after every change. */
export function settle(d: Doing, age: number, can: (a: Act) => boolean = () => true): Doing {
  const tags = d.tags.filter((id) => tagOf(id) && oldEnough({ age }, { tags: [id] }))
  const a = d.act ? ACTS.get(d.act) : undefined
  const act = a && may(a, age) && can(a) ? a : undefined
  const need = act && needsOf(act).some((n) => n.key === d.need) ? d.need : null
  const view = (d.view === 'swap' && !need) || (d.view === 'act' && !act) ? (act ? 'act' : 'list') : d.view
  return { ...d, tags, act: act?.id ?? null, need, view: view === 'list' && !tags.length ? 'who' : view }
}
export const open = (d: Doing, tag: string): Doing => ({ ...d, view: 'list', tags: [tag] })
/** A second tag beside the first; pressed again it goes. */
export const narrow = (d: Doing, tag: string): Doing => ({ ...d, tags: d.tags.includes(tag) ? d.tags.filter((t) => t !== tag) : [...d.tags.slice(0, 1), tag] })
/** One step back: from the things to the act, from the act to its list, from there to the sheet. */
export function back(d: Doing): Doing {
  if (d.view === 'swap') return { ...d, view: 'act', need: null }
  if (d.view === 'act' && d.tags.length) return { ...d, view: 'list' }
  return { ...d, view: 'who', tags: [] }
}

// ── the act ──
const RESTS: Record<Act['rest'], string> = { stand: 'בעמידה', chair: 'בישיבה', floor: 'על הרצפה', lie: 'בשכיבה', kneel: 'בכריעה', squat: 'בשפיפה', saddle: 'באוכף' }
/** What it is, in a few words. */
export const about = (a: Act) => `${GROUPS[a.group]} · ${RESTS[a.rest]}${a.loop ? '' : ' · פעם אחת'}`
/** What is done behind a door that shuts: nobody is shown there. */
export const hidden = (a: Act) => needsOf(a).some((n) => n.at === 'behind')

/** Why an act is not theirs that is done with another kind of thing than they have. */
export const OTHER = 'לא עם החפץ שלהם. אפשר להחליף אותו בפעולה אחרת'

/** How likely this person is to do it, in a word, and why. */
export function chance(s: Sheet, a: Act): { word: string; why: string; can: boolean } {
  // (what it holds may be too heavy for them)
  const kg = Math.max(0, ...(a.holds ?? []).map((h) => HEFT[h.what]?.[0] ?? 0))
  const { share, why } = chanceOf(s, { ...a, kg })
  const word = share <= 0 ? 'אין' : share < 0.9 ? 'נמוך' : share < 1.3 ? 'רגיל' : share < 3 ? 'גבוה' : 'גבוה מאוד'
  const t = why && typeof why === 'object' ? tagOf(why.tag) : undefined
  const she = s.body.she
  const said = t ? `${share < 1 ? (she ? 'פחות אוהבת' : 'פחות אוהב') : she ? 'אוהבת' : 'אוהב'} ${t.label}` : typeof why === 'string' ? why : 'אין לזה קשר למה שאוהבים'
  return { word, why: said, can: share > 0 }
}

// ── the things it needs ──
const TOOLS = new Map(tools.rows.flatMap((r) => (r.key === 'what' && r.kind === 'choice' ? r.options : [])))
/** What a thing is called: its kind, as its engine has it. */
export const thingName = (r: Recipe) => (r.engine === 'tools' ? TOOLS.get(kindIn(r))! : kindOf(kindIn(r)).label)
const known = (r: Recipe) => JSON.stringify([r.engine, r.seed, r.values])
export const sameThing = (a: Recipe, b: Recipe) => known(a) === known(b)
/** Each thing said by name for this act: what is in the hand is the very one in the card's picture, chosen or not. */
export function refsFor(a: Act | undefined, refs: Refs, seed?: number): Refs {
  // (and for what it goes on into: who lit a pipe smokes that one)
  const next = a?.next ? ACTS.get(a.next) : undefined
  return Object.fromEntries([a, next].flatMap((q) => (q ? needsOf(q).map((n) => [actKey(q, n), refOf(q, n, refs, seed)]) : [])))
}
export type Needed = { need: Need; ref: Recipe; name: string; kept: boolean }
/** Each thing the act needs, as it was chosen, or as somebody of this number has it, or as it comes. */
export const thingsOf = (a: Act, refs: Refs, seed?: number): Needed[] =>
  needsOf(a).map((need) => {
    const ref = refOf(a, need, refs, seed)
    return { need, ref, name: thingName(ref), kept: !!(refs[actKey(a, need)] ?? refs[famKey(need)]) }
  })
/** Every member of the family, the one that is chosen as it was chosen. */
export const members = (fam: string, now: Recipe): Recipe[] => FAMILIES[fam].kinds.map((k) => (k === kindIn(now) ? now : memberOf(fam, k)))
/** Six more of one kind; another `round`, another six. */
export const sixMore = (fam: string, kind: string, round: number): Recipe[] =>
  Array.from({ length: 6 }, (_, k) => {
    const seed = 101 + round * 6 + k
    if (FAMILIES[fam].of === 'tools') return memberOf(fam, kind, seed)
    return surprise(furniture, seed, { was: { ...usual(furniture.rows), kind }, lock: new Set(['kind']) })
  })
/** This thing from now on: for every act that needs one like it, or for this act alone. */
export function choose(refs: Refs, a: Act, need: Need, r: Recipe, alone: boolean): Refs {
  const { [actKey(a, need)]: _, ...rest } = refs
  return { ...rest, [alone ? actKey(a, need) : famKey(need)]: r }
}

/** Four things for the same act: those of the first need, and where its family has fewer, more of the same kind. */
export function fourThings(a: Act, refs: Refs, seed?: number): { r: Refs; said: string }[] {
  const { need, ref } = thingsOf(a, refs, seed)[0]
  const all = [ref, ...members(need.fam, ref).filter((r) => r !== ref), ...sixMore(need.fam, kindIn(ref), 0)].slice(0, 4)
  return all.map((r) => ({ r: choose(refs, a, need, r, true), said: thingName(r) }))
}

// ── the choices, kept and handed on as a text ──
export const refsText = (refs: Refs) => JSON.stringify({ refs })
/** The choices in a text, mended: what is of no act or family, or is not the thing it says, is left out. Null: none. */
export function readRefs(text: string): Refs | null {
  let o: unknown
  try {
    o = (JSON.parse(text) as { refs?: unknown } | null)?.refs
  } catch {
    return null
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null
  const out: Refs = {}
  for (const [key, v] of Object.entries(o)) {
    const [, kind, id, at] = /^(fam|act):([^/]+)(?:\/(.+))?$/.exec(key) ?? []
    const act = kind === 'act' ? ACTS.get(id) : undefined
    const fam = kind === 'fam' ? id : act && needsOf(act).find((n) => n.key === at)?.fam
    const r = fam && Object.hasOwn(FAMILIES, fam) ? readRef(JSON.stringify(v)) : null
    if (r && isOf(fam!, r)) out[key] = r
  }
  return out
}

// ── the act's own time ──
export const RATES = [1, 0.5, 0.25] as const
/** One picture of a film for the hand that goes step by step (seconds). */
export const STEP = 1 / 12
/** The time of what is looked at: as the world's, slower, stopped, or a picture at a time. */
export class Clock {
  /** seconds since the act began */
  at = 0
  rate = 1
  stopped = false
  private owed = 0
  /** How much of this frame's seconds passes for them. */
  take(real: number): number {
    const dt = this.stopped ? Math.min(this.owed, 1 / 30) : real * this.rate
    this.owed = this.stopped ? Math.max(0, this.owed - dt) : 0
    this.at += dt
    return dt
  }
  /** One picture on: the time stops, and that much still passes. */
  on() {
    this.stopped = true
    this.owed += STEP
  }
  /** One picture back is a moment the act is played to again from its beginning, for nobody moves backwards. */
  before(long: number): number {
    this.stopped = true
    this.owed = 0
    this.at = Math.max(0, soon(this.at, long) - STEP)
    return this.at
  }
  again() {
    this.at = 0
    this.owed = 0
  }
}
/** The same place in the act within its first rounds: to play an hour again for one picture would take a while. */
export const soon = (at: number, long: number, most = 12) => (at <= most ? at : at - Math.ceil((at - most) / long) * long)
