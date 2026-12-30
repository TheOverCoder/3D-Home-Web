import { dice, type Dice } from '../lib/dice'
import { loadOf, shareFor } from './load'
import { HOUR } from './rows'
import { COLOURS, MARKS, STYLES, TURNS, tasteIn, type Self, type Sex, type Taste } from './self'
import { TAGS, oldEnough, oneOf, tagOf, type Tag, type TagId, type Tags } from './tags'
import { CHARACTERS, isCharacter, type Character } from './temper'

// Who somebody is, as a sheet of paper has it: how old, how tall, how strong, and what they like. The body comes first and
// from outside (the lab: lab/engines/life/who.ts); the sheet is read from it with dice of its own, one run for each tag, so
// a new tag changes nobody's others and a heavier body only gains what heaviness gives. What a hand set is kept apart
// (`Hand`) and laid over every throw. Then the one rule of how much a liking raises an act, for the page and the days alike.

/** What the sheet needs of a body. */
export type Body = {
  age: number
  height: number
  /** shortest, usual, tallest of their age and frame */
  heights: readonly [number, number, number]
  kg: number
  /** −1 to 1.5, −1 to 1.6: as the figure has them */
  weight: number
  muscle: number
  she: boolean
  /** what they were born as and how far they went from it (none: they are as they were born) */
  self?: Self
  /** they cover their hair, out of faith: the dice give them no liking for a glass */
  scarf?: true
  /** the most they lift once, kilos */
  strong: number
  /** the character that is seen in how they move (null: none); not said: thrown here */
  character?: Character | null
}
/** Where a liking came from. A card shows the liking and never says "because of the body". */
export type Why = 'hand' | 'body' | 'age' | 'character' | 'dice' | /** nobody expects it of them */ 'surprise' | { tag: string }
export type Like = { tag: string; /** as in `Tags` */ how: number; why: Why }
export type Sheet = {
  seed: number
  body: Body
  self: Self
  /** how they like to dress, and how often they surprise */
  taste: Taste
  /** 1 to 10 */
  strength: number
  /** ids of `BUILDS` and `TALLS` */
  build: string
  tall: string
  character: Character | null
  /** hobbies, habits and dislikes in one list, the strongest first */
  likes: readonly Like[]
  /** the hours of their day: a life's id */
  life: string
}
/** Only what a hand set; the dice never write it. A line that goes back to the dice is a key taken out. */
export type Hand = {
  body?: Partial<Pick<Body, 'age' | 'height' | 'weight' | 'muscle'>>
  /** who they are, how far they went and whether all the way; `born` beside `is` says all of it */
  self?: Partial<Self>
  taste?: Partial<Taste>
  strength?: number
  character?: Character | null
  life?: string
  tags?: Record<string, number>
  /** tags taken off: neither the body nor the dice give them again */
  off?: string[]
}

export const LIKES = 0.6
export const LOVES = 1
export const DISLIKES = -0.5
export const NEVER = -1
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// ── strength, height and build in words ──

/** From how many kilos each level after the first begins. */
const LEVELS = [20, 28, 37, 44, 53, 64, 78, 96, 130] as const
export const strengthOf = (kg: number) => 1 + LEVELS.filter((from) => kg >= from).length
/** Kilos in the middle of a level: what one lifts whom a hand put there. */
export function kilosAt(level: number): number {
  const k = clamp(Math.round(level), 1, LEVELS.length + 1)
  return k === 1 ? 15 : k > LEVELS.length ? 145 : (LEVELS[k - 2] + LEVELS[k - 1]) / 2
}
type Said = readonly [he: string, she: string]
const STRENGTHS: readonly (readonly [upTo: number, said: Said])[] = [[3, ['חלש מאוד', 'חלשה מאוד']], [4, ['חלש', 'חלשה']], [6, ['רגיל', 'רגילה']], [8, ['חזק', 'חזקה']], [10, ['חזק מאוד', 'חזקה מאוד']]] // prettier-ignore
const TALLS = { short: ['נמוך', 'נמוכה'], usual: ['גובה ממוצע', 'גובה ממוצע'], tall: ['גבוה', 'גבוהה'] } as const satisfies Record<string, Said>
/** Said of the build ("מבנה רזה"), so the same for him and for her: kind words only. The first that is true. */
const BUILDS = [
  { id: 'big', said: 'גדול', is: (b: Body) => b.weight >= 0.9 },
  // (what is seen the most: muscles under more weight than there is of them are not what anyone would name)
  { id: 'muscular', said: 'שרירי', is: (b: Body) => b.muscle >= 0.5 && b.muscle > b.weight },
  { id: 'broad', said: 'רחב', is: (b: Body) => b.weight >= 0.4 },
  { id: 'thin', said: 'רזה', is: (b: Body) => b.weight <= -0.4 },
  { id: 'plain', said: 'רגיל', is: () => true },
] as const
function tallOf({ height, heights: [lo, mid, hi] }: Body): keyof typeof TALLS {
  if (height < lo + (mid - lo) / 3) return 'short'
  return height > mid + ((hi - mid) * 2) / 3 ? 'tall' : 'usual'
}
/** A sheet's own words, Hebrew. A child's strength is a child's, with no level said. */
export function wordsOf(s: Sheet): { strength: string; tall: string; build: string } {
  const by = s.body.she ? 1 : 0
  return {
    strength: s.body.age < 14 ? 'כוח של ילד' : STRENGTHS.find(([upTo]) => s.strength <= upTo)![1][by],
    tall: TALLS[s.tall as keyof typeof TALLS][by],
    build: BUILDS.find((b) => b.id === s.build)!.said,
  }
}

// ── what makes one like a thing ──

/** From nothing at the first number to all of it at the second. */
type Ramp = readonly [none: number, all: number]
type When = { weight: Ramp } | { muscle: Ramp } | { age: Ramp } | { character: Character } | { likes: TagId }
/** One reason to like a thing, and its chance. Several join so that they never pass 1, whatever their order. None of `when`:
 *  anyone. `less`: it takes so much of the chance away. */
export type Lean = { gives: TagId; chance: number; when?: When; less?: true }
const HEAVY: When = { weight: [0.3, 0.7] }
const MUSCULAR: When = { muscle: [0.3, 0.7] }
const OLD: When = { age: [55, 70] }
const CHILD: When = { age: [14, 13] }
// (No row leads from a body to television, to smoking or drink, nor to anything wild or clumsy: a body makes nobody that.)
// prettier-ignore
export const LEANS: readonly Lean[] = [
  // the chance of anyone
  { gives: 'tv', chance: 0.25 }, { gives: 'food', chance: 0.25 }, { gives: 'cook', chance: 0.14 }, { gives: 'drink', chance: 0.18 }, { gives: 'sport', chance: 0.14 }, { gives: 'looks', chance: 0.12 },
  { gives: 'music', chance: 0.22 }, { gives: 'dance', chance: 0.12 }, { gives: 'read', chance: 0.15 }, { gives: 'art', chance: 0.15 }, { gives: 'garden', chance: 0.14 }, { gives: 'animals', chance: 0.18 },
  { gives: 'fix', chance: 0.12 }, { gives: 'clean', chance: 0.12 }, { gives: 'friends', chance: 0.25 }, { gives: 'love', chance: 0.14 }, { gives: 'rest', chance: 0.12 }, { gives: 'nature', chance: 0.18 },
  { gives: 'phone', chance: 0.18 }, { gives: 'play', chance: 0.12 }, { gives: 'work', chance: 0.12 }, { gives: 'smoke', chance: 0.18 }, { gives: 'tipsy', chance: 0.12 }, { gives: 'wild', chance: 0.05 },
  // the body: at the top of the ramp always (a hand may take it off)
  { gives: 'food', chance: 1, when: HEAVY }, { gives: 'sport', chance: 1, when: MUSCULAR }, { gives: 'looks', chance: 1, when: MUSCULAR },
  // the years
  { gives: 'garden', chance: 0.3, when: OLD }, { gives: 'read', chance: 0.25, when: OLD }, { gives: 'rest', chance: 0.35, when: OLD }, { gives: 'tv', chance: 0.3, when: OLD },
  { gives: 'sport', chance: 0.6, when: OLD, less: true }, { gives: 'dance', chance: 0.6, when: OLD, less: true },
  { gives: 'play', chance: 0.7, when: CHILD }, { gives: 'animals', chance: 0.4, when: CHILD },
  { gives: 'clean', chance: 0.6, when: CHILD, less: true }, { gives: 'garden', chance: 0.6, when: CHILD, less: true }, { gives: 'fix', chance: 0.6, when: CHILD, less: true },
  // the character
  { gives: 'sport', chance: 0.5, when: { character: 'fighter' } }, { gives: 'music', chance: 0.4, when: { character: 'romantic' } }, { gives: 'music', chance: 0.5, when: { character: 'showman' } },
  { gives: 'nature', chance: 0.4, when: { character: 'dreamer' } }, { gives: 'read', chance: 0.4, when: { character: 'shy' } }, { gives: 'fix', chance: 0.35, when: { character: 'busy' } },
  { gives: 'clean', chance: 0.4, when: { character: 'careful' } }, { gives: 'clean', chance: 0.3, when: { character: 'grump' } }, { gives: 'wild', chance: 0.35, when: { character: 'playful' } },
  // what goes with a thing they like already: read once, after all the others
  { gives: 'food', chance: 0.2, when: { likes: 'tv' } }, { gives: 'dance', chance: 0.25, when: { likes: 'music' } }, { gives: 'looks', chance: 0.2, when: { likes: 'sport' } },
]
/** One in four grown people likes one thing that goes against what these lean to (`knits`, says nobody of a boxer). None of
 *  them holds, or all of it is theirs already: any hobby they do not have. */
export const AGAINST: { often: number; from: number; rows: readonly { when: When; likes: readonly TagId[] }[] } = {
  often: 0.25,
  from: 18,
  rows: [
    { when: MUSCULAR, likes: ['art', 'read', 'garden', 'cook'] },
    { when: HEAVY, likes: ['dance', 'sport'] },
    { when: { muscle: [-0.3, -0.6] }, likes: ['sport', 'work', 'fix'] },
    { when: OLD, likes: ['dance', 'sport', 'play', 'phone'] },
    { when: { age: [30, 24] }, likes: ['garden', 'rest', 'clean', 'read'] },
    { when: { character: 'fighter' }, likes: ['art', 'love', 'garden'] },
    { when: { character: 'romantic' }, likes: ['fix', 'sport'] },
    { when: { character: 'dreamer' }, likes: ['work', 'fix', 'clean'] },
    { when: { character: 'busy' }, likes: ['rest', 'play', 'nature'] },
    { when: { character: 'shy' }, likes: ['dance', 'friends'] },
    { when: { character: 'showman' }, likes: ['read', 'garden', 'rest'] },
    { when: { character: 'grump' }, likes: ['love', 'play', 'dance'] },
    { when: { character: 'careful' }, likes: ['play', 'sport'] },
    { when: { character: 'playful' }, likes: ['clean', 'read', 'work'] },
  ],
}
const EVERY: readonly Tag[] = TAGS.filter((t) => t.on !== 'act')
/** What some body gives. Whether they like these never moves any other liking, so a body made heavier changes nothing else. */
const OF_BODY: ReadonlySet<string> = new Set(LEANS.flatMap((l) => (l.when && ('weight' in l.when || 'muscle' in l.when) ? [l.gives] : [])))
/** Habits are no hobbies: nobody is given one to fill up their list. */
const HABITS: ReadonlySet<string> = new Set<TagId>(['smoke', 'tipsy', 'wild'])
const hobby = (id: string) => !HABITS.has(id) && !OF_BODY.has(id)
/** How many hobbies the dice leave one with, besides what a body and a habit add: at least two that neither body nor age gave. */
const HOBBIES = { least: 2, most: 3 } as const

/** How much of a reason is there (0 to 1); null: it asks for a liking, and is read later. */
function holds(when: When | undefined, b: Body, character: Character | null): number | null {
  if (!when) return 1
  if ('likes' in when) return null
  if ('character' in when) return +(when.character === character)
  const [v, [none, all]] = 'weight' in when ? [b.weight, when.weight] : 'muscle' in when ? [b.muscle, when.muscle] : [b.age, when.age]
  return clamp((v - none) / (all - none), 0, 1)
}
type Chance = { p: number; why: Why }
/** How likely somebody is to like each tag, and what says so the loudest. */
function chances(b: Body, character: Character | null): Map<string, Chance> {
  const out = new Map<string, Chance>()
  for (const { id } of EVERY) {
    // (what takes a chance away takes nothing of what the body gives: that is automatic)
    let [not, less, body, most, why]: [number, number, number, number, Why] = [1, 1, 1, 0, 'dice']
    for (const l of LEANS) {
      const k = l.gives === id ? holds(l.when, b, character) : null
      if (!k) continue
      const own: Why = !l.when ? 'dice' : 'character' in l.when ? 'character' : 'age' in l.when ? 'age' : 'body'
      if (l.less) less *= 1 - l.chance * k
      else if (own === 'body') body *= 1 - l.chance * k
      else not *= 1 - l.chance * k
      if (l.less || l.chance * k <= most) continue
      most = l.chance * k
      why = own
    }
    out.set(id, { p: 1 - (1 - (1 - not) * less) * body, why })
  }
  return out
}

/** The hours somebody keeps, by age (lives' ids). */
const HOURS: readonly { upTo: number; lives: readonly string[]; odds: readonly number[] }[] = [
  { upTo: 13, lives: ['pupil'], odds: [1] },
  { upTo: 17, lives: ['student'], odds: [1] },
  { upTo: 25, lives: ['student', 'worker', 'late'], odds: [5, 3, 2] },
  { upTo: 66, lives: ['worker', 'late'], odds: [8, 2] },
  { upTo: 200, lives: ['retired', 'late'], odds: [9, 1] },
]
const old = (c: Character, age: number) => age >= ((CHARACTERS[c] as { from?: number }).from ?? 0)
/** The same number, body and hand: the same sheet. */
export function sheetOf(seed: number, body: Body, hand: Hand = {}): Sheet {
  const d = dice(seed).of('who')
  const { age } = body
  const thrown = () => {
    const c = d.of('character')
    const all = (Object.keys(CHARACTERS) as Character[]).filter((k) => old(k, age) && age <= ((CHARACTERS[k] as { to?: number }).to ?? 200))
    return c.yes(0.4) ? c.pick(all) : null
  }
  const given = hand.character !== undefined ? hand.character : body.character
  const character = given === undefined ? thrown() : given && old(given, age) ? given : null
  const hours = d.of('life')
  const group = HOURS.find((h) => age <= h.upTo)!
  const is: Sex = body.she ? 'woman' : 'man'
  const self = body.self ?? { born: is, is, turned: 0 }
  return {
    seed,
    body,
    self,
    taste: tasteIn(seed, body, self, hand.taste),
    strength: strengthOf(body.strong),
    build: BUILDS.find((b) => b.is(body))!.id,
    tall: tallOf(body),
    character,
    likes: likesOf(d, body, character, hand),
    life: hand.life ?? hours.pick(group.lives, group.odds),
  }
}
function likesOf(d: Dice, body: Body, character: Character | null, hand: Hand): Like[] {
  const may = EVERY.filter((t) => oldEnough(body, t)).map((t) => t.id)
  const own = new Map(
    may.map((id) => {
      const r = d.of(`tag ${id}`)
      return [id, { at: r(), how: r() < 0.5 ? LIKES : LOVES, turn: r() }]
    }),
  )
  const by = chances(body, character)
  /** below 1 they like it; the lower the surer, and a little over it is a near miss */
  const sure = (id: string) => (by.get(id)!.p > 0 ? own.get(id)!.at / by.get(id)!.p : Infinity)
  const got = new Set(may.filter((id) => sure(id) < 1))
  const first = new Set(got)
  for (const l of LEANS) {
    if (!l.when || !('likes' in l.when) || !first.has(l.when.likes) || !may.includes(l.gives)) continue
    const was = by.get(l.gives)!
    by.set(l.gives, { p: 1 - (1 - was.p) * (1 - l.chance), why: first.has(l.gives) ? was.why : { tag: l.when.likes } })
    if (sure(l.gives) < 1) got.add(l.gives)
  }
  if (body.scarf) got.delete('tipsy')
  const surest = (l: readonly string[]) => l.toSorted((a, b) => sure(a) - sure(b))
  // too many hobbies: the least sure go
  for (const id of surest([...got].filter(hobby)).slice(HOBBIES.most)) got.delete(id)
  const theirs = () => [...got].filter((id) => hobby(id) && by.get(id)!.why !== 'age').length
  /** Too few of those: the nearest misses come in. As many as are short, whatever else a hand likes (so that a liking added
   *  takes none away); one that a hand took off or set itself is passed over, and another comes only while there are too few. */
  const fill = (byHand = 0, passed: (id: string) => boolean = () => false, not?: ReadonlySet<string>) => {
    const short = HOBBIES.least - theirs()
    const near = surest(may.filter((id) => hobby(id) && by.get(id)!.why !== 'age' && !got.has(id) && !not?.has(id)))
    for (const [k, id] of near.entries()) {
      if (k >= short && theirs() + byHand >= HOBBIES.least) return
      if (!passed(id)) got.add(id)
    }
  }
  fill()
  const others = may.filter((id) => hobby(id) && !got.has(id)).toSorted((a, b) => own.get(a)!.turn - own.get(b)!.turn)
  const disliked = new Set(others.slice(0, d.of('dislikes').pick([0, 1, 2], [5, 3, 2])))

  // the one thing that nobody expects of them, beside all the others: whoever has none likes what they liked
  const odd = ((): string | undefined => {
    const o = d.of('surprise')
    if (body.age < AGAINST.from || !o.yes(AGAINST.often)) return
    const free = (id: string) => !got.has(id) && !disliked.has(id) && !HABITS.has(id)
    const leant = AGAINST.rows.filter((q) => (holds(q.when, body, character) ?? 0) >= 0.5).flatMap((q) => q.likes.filter(free))
    const all = leant.length ? [...new Set<string>(leant)] : may.filter((id) => free(id) && !OF_BODY.has(id))
    // (each has a place of its own in the row: a body changed a little brings no other)
    return all.toSorted((a, b) => o.of(a)() - o.of(b)())[0]
  })()

  // ── the hand, over all of it: what it set is as it set it, and no other line moves but to keep two of their own ──
  const set = new Map(Object.entries(hand.tags ?? {}).filter(([id]) => may.includes(id as TagId)))
  const off = new Set(hand.off ?? [])
  const before = new Set([...got, ...disliked, ...(odd ? [odd] : [])])
  for (const id of may) if (set.has(id) || off.has(id)) void (got.delete(id), disliked.delete(id))
  const byHand = [...set].filter(([id, how]) => how > 0 && !HABITS.has(id)).length
  fill(byHand, (id) => set.has(id) || off.has(id), before)
  const likes: Like[] = may.flatMap((id): Like[] => {
    if (set.has(id)) return set.get(id) ? [{ tag: id, how: clamp(set.get(id)!, NEVER, LOVES), why: 'hand' }] : []
    // (who covers their hair never has a glass, and pours none)
    if (id === 'tipsy' && body.scarf && !off.has(id)) return [{ tag: id, how: NEVER, why: 'dice' }]
    if (disliked.has(id)) return [{ tag: id, how: DISLIKES, why: 'dice' }]
    if (id === odd && !off.has(id)) return [{ tag: id, how: own.get(id)!.how, why: 'surprise' }]
    const { why } = by.get(id)!
    return got.has(id) ? [{ tag: id, how: why === 'body' ? LOVES : own.get(id)!.how, why }] : []
  })
  return likes.toSorted((a, b) => b.how - a.how)
}
/** A sheet's likes as a person of a world has them. */
export const tagsIn = (s: Pick<Sheet, 'likes'>): Tags => Object.fromEntries(s.likes.map((l) => [l.tag, l.how]))
/** A hand's lines out of a text: what is not known in them is left out, and each number is kept in its range. */
export function readHand(v: unknown): Hand {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const has = (q: unknown) => (q && typeof q === 'object' ? q : {}) as Record<string, unknown>
  const num = (x: unknown, a: number, b: number) => (typeof x === 'number' && Number.isFinite(x) ? clamp(x, a, b) : undefined)
  const known = (id: unknown): id is string => typeof id === 'string' && !!tagOf(id) && tagOf(id)!.on !== 'act'
  const some = <T extends object>(q: T): T | undefined => (Object.keys(q).length ? q : undefined)
  const kept = <T extends object>(q: T) => Object.fromEntries(Object.entries(q).filter(([, x]) => x !== undefined)) as T
  const b = has(o.body)
  const body: Hand['body'] = kept({ age: num(b.age, 7, 80), height: num(b.height, 1, 2.1), weight: num(b.weight, -1, 1.5), muscle: num(b.muscle, -1, 1.6) })
  const level = num(o.strength, 1, 10)
  const s = has(o.self)
  const sex = (x: unknown): Sex | undefined => (x === 'woman' || x === 'man' ? x : undefined)
  const self: Hand['self'] = kept({ born: sex(s.born), is: sex(s.is), turned: num(s.turned, ...TURNS.some), full: s.full === true || s.full === false ? s.full : undefined })
  const t = has(o.taste)
  const loyal = <T extends string>(x: unknown, all: readonly T[]) => {
    const { id, often } = has(x)
    return all.includes(id as T) ? { id: id as T, often: num(often, 0, 1) ?? 1 } : undefined
  }
  const taste: Hand['taste'] = kept({
    ...Object.fromEntries((['tight', 'crossed', 'neat', 'surprise'] as const).map((k) => [k, num(t[k], 0, 1)])),
    colour: loyal(t.colour, COLOURS.map((c) => c.id)), // prettier-ignore
    style: t.style === null ? null : loyal(t.style, STYLES),
    mark: t.mark === null ? null : MARKS.find((m) => m === t.mark),
  })
  return kept({
    body: some(body),
    self: some(self),
    taste: some(taste),
    strength: level && Math.round(level),
    character: o.character === null || isCharacter(o.character) ? o.character : undefined,
    life: typeof o.life === 'string' && /^[a-z]{2,20}$/.test(o.life) ? o.life : undefined,
    tags: some(kept(Object.fromEntries(Object.entries(has(o.tags)).flatMap(([id, x]) => (known(id) ? [[id, num(x, NEVER, LOVES)]] : []))))) as Hand['tags'],
    off: Array.isArray(o.off) && o.off.some(known) ? [...new Set(o.off.filter(known))] : undefined,
  })
}

// ── what a liking does to a choice ──

/** `like`: how much more an act they love is chosen; `most`: likings add up to so much and no more (× 4). `full`: after so much
 *  of the last `hours` at one tag, it is let rest a while: its acts lose the liking and are chosen `sated` as much. `rare`: the chance of the one throw a day.
 *  `sober`: farm hours until a drink has passed; `evening`: from when who likes one is taken to have had it. */
export const WHO = { like: 2.5, most: 1.5, full: 0.45, hours: 5, sated: 0.5, rare: { plain: 0.03, wild: 0.35, tipsy: 0.5 }, sober: 3, evening: 19 } as const
/** How much their likings raise an act that is about these tags (1: as for anybody). The one rule, for the days and the page. */
export const tasteOf = (tags: Tags, of: readonly string[] = []) =>
  WHO.like **
  clamp(
    of.reduce((s, id) => s + (tags[id] ?? 0), 0),
    -WHO.most,
    WHO.most,
  )
/** They never do it: a tag of it is at −1. That takes it off the list; it is not a small chance. */
export const neverOf = (tags: Tags, of: readonly string[] = []) => of.some((id) => (tags[id] ?? 0) <= NEVER)
/** The chance that a rare thing comes to them on a day. */
export const rareOf = (tags: Tags) => Math.max(WHO.rare.plain, (tags.wild ?? 0) > 0 ? WHO.rare.wild : 0, (tags.tipsy ?? 0) > 0 ? WHO.rare.tipsy : 0)
/** What only one who is tipsy does (sways, hugs a lamp): about that tag, and neither the drink itself nor for a tag of its own. */
export const sways = (o: { tags?: readonly string[]; only?: readonly string[] }) => !!o.tags?.includes('tipsy') && !o.tags.includes('drink') && !o.only
/** Tipsy at a moment, and it passes: of 18 and over, who had a drink (an act about both tags) in the last hours; and who likes
 *  one, from the evening until they sleep. `last`: when their last drink was over. */
export function tipsyAt(p: { age?: number; tags?: Tags }, last: number | undefined, t: number): boolean {
  if (!oldEnough(p, { tags: ['tipsy'] })) return false
  const h = (t / HOUR) % 24
  return (last !== undefined && t - last < WHO.sober * HOUR) || ((p.tags?.tipsy ?? 0) > 0 && (h >= WHO.evening || h < 4))
}
/** An offer, a scene (its `odds` are no rarity: it has roles) or a movement, as much of it as a choice needs. */
export type Doable = { id: string; tags?: readonly string[]; from?: number; only?: readonly string[]; who?: 'kid' | 'grown'; kg?: number; odds?: number; roles?: unknown }
const isRare = (a: Doable) => a.odds !== undefined && !a.roles
/** How much more (over 1) or less than anybody they choose an act; 0: they do not do it. `why`: the liking that says the most,
 *  or in Hebrew why they cannot; null: no reason in either direction. */
export function chanceOf(s: Sheet, act: Doable): { share: number; why: { tag: string } | string | null } {
  const no = (why: string) => ({ share: 0, why })
  const tags = tagsIn(s)
  const { age, strong } = s.body
  if (!oldEnough({ age }, act)) return no(`מגיל ${Math.max(act.from ?? 0, ...(act.tags ?? []).map((id) => tagOf(id)?.from ?? 0))}`)
  if (act.who && (act.who === 'kid') !== age < 14) return no(act.who === 'kid' ? 'רק לילדים' : 'לא לילדים')
  if (!oneOf({ age, tags }, act.only)) return no(`רק למי שאצלו: ${act.only!.map((id) => tagOf(id)?.label ?? id).join(' או ')}`)
  if (loadOf(shareFor({ strong }, act.kg)) === 'no') return no('אין מספיק כוח')
  const said = (act.tags ?? []).filter((id) => tags[id]).toSorted((a, b) => Math.abs(tags[b]) - Math.abs(tags[a]))
  return { share: neverOf(tags, act.tags) ? 0 : tasteOf(tags, act.tags), why: said.length ? { tag: said[0] } : null }
}
/** What they choose to do now, out of these: null when they do none of them. First the throw for a rare thing, then all others
 *  by how much they like them. */
export function chooses(s: Sheet, d: Dice, acts: readonly Doable[]): string | null {
  const can = acts.map((a) => ({ a, k: chanceOf(s, a).share })).filter((q) => q.k > 0)
  const [rare, usual] = [can.filter((q) => isRare(q.a)), can.filter((q) => !isRare(q.a))]
  const throws = d.yes(rareOf(tagsIn(s)))
  if (rare.length && (throws || !usual.length)) return d.pick(rare, rare.map((q) => q.a.odds! * q.k)).a.id // prettier-ignore
  return usual.length ? d.pick(usual, usual.map((q) => q.k)).a.id : null // prettier-ignore
}
