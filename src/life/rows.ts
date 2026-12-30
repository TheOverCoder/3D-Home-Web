// The world that runs by itself: what its rows are, and what goes between its parts. The day is written, then played: a
// writer (write.ts) writes every person a list of timed moves, and all others only read it (read.ts). Plain data, no
// three.js, no clock, no chance but `dice`. The plan and its reasons: update-v1/WORLD-PLAN.md. The rules are here for the
// game and the lab alike; what may be done, by whom and in which words are rows of each (the lab's: lab/engines/life).

import type { Area, AreaTagId } from './areas'
import type { Tags } from './tags'
import type { Temper } from './temper'

/** [x, z], metres. People look to +z at turn 0. */
export type P = [number, number]
export const NEEDS = ['sleep', 'food', 'rest', 'fun', 'talk', 'work'] as const
export type Need = (typeof NEEDS)[number]

/** A farm hour in real seconds; a day is 24 of them. All times are real seconds since midnight of day 0. */
export const HOUR = 50
export const DAY = 24 * HOUR

/** Kinds of spot where something is done: how offers (rows) and places (of-place.ts, sites.ts) know each other. */
export const SORTS = [
  'home', // inside their own house: whoever is there is not seen
  'road', // the far end of a path: whoever is there has left the place
  'step', // before their own door
  'wall', // by a house's wall
  'seat', // a bench, a chair, a log
  'table', // a seat with a table before it
  'rock', // a low stone or a rim one may sit on
  'well', // a well, a pump, a fountain, a trough: where there is water
  'pots', // plants in pots, planters, urns
  'bed', // dug earth
  'stall', // behind a stall or a shop's front: who sells
  'counter', // before it: who buys
  'crates', // crates, a cart, sacks: what is lifted and carried
  'board', // a menu, a notice, a sign, a post box: what is read
  'tree', // under a tree, one's back to it: to lean on, to sit in its shade
  'trunk', // at a tree, looking at it: what is done to it
  'beside', // on one's feet at a table or a bench, looking at it: to look after it
  'flowers', // by flowers that grow
  'pond', // the water's edge
  'hives', // bees
  'wood', // a woodpile, a workbench
  'animals', // a coop, a dove house, a dog
  'heap', // hay, compost
  'lamp', // a lamp, a flag: what one leans on
  'statue', // a statue, a scarecrow, a bird bath: what one looks at
  'fence',
  'door', // a house's door, from outside: beside it and looking at it
  'arch', // by a garden's arch
  'bikes', // a stand of bicycles
  'line', // a washing line
  'oven', // an oven outside
  'fire', // a fire outside
  'play', // a swing, a slide, a sand pit
  'easel',
  'square', // the open middle: room for a few
  'grass', // open grass
  'toilet', // inside a closed booth: whoever is there is not seen
  'wait', // beside its door: who waits for it
  'basin', // before a basin: where hands are washed
  'tv', // a seat that looks at a television
  'screen', // free floor before a television, turned to it: room to lie there, feet away from it
  'wardrobe', // before a wardrobe's doors
  'changing', // behind the folding screen of a bedroom: where one changes clothes
  'stove', // on one's feet at a stove or a kitchen's counter: where food is made
  'bedin', // beside a bed indoors, to lie down on it
  'stand', // where a thing that two carry stands, or may be put (`World.loose`): at one end of it
] as const
export type Sort = (typeof SORTS)[number]
/** Who is there is not seen. */
export const INSIDE: ReadonlySet<Sort> = new Set<Sort>(['home', 'road', 'toilet'])

/** The small pictures over a head. The page draws one for each. */
export const PICTURES = ['bread', 'water', 'flower', 'book', 'talk', 'heart', 'sleep', 'food', 'ball', 'music', 'broom', 'tools', 'letter', 'basket', 'sun', 'rain', 'think', 'gift', 'bee', 'yarn', 'chalk', 'seat', 'look', 'laugh', 'star', 'leaf', 'cat', 'bike', 'window', 'ten', 'shirt', 'umbrella'] as const // prettier-ignore
export type Picture = (typeof PICTURES)[number]
/** What is seen of it: a thing in the hand (a name of tools/engine.ts), a picture, words. At least one. */
export type Sign = { hand?: string; picture?: Picture; line?: string }

/** What an offer and a scene may both say of what they are about and whom they are for. All of it may be left out: such a row
 *  is for anybody, at any time, as rows always were. */
export type About = {
  /** what it is about (ids of tags.ts), in full: nothing comes from its movement */
  tags?: readonly string[]
  /** the youngest age, 18 for smoking and drink (tags.ts, `oldEnough`) */
  from?: number
  /** only for whoever likes one of these tags */
  only?: readonly string[]
  /** only for whoever has nothing there, by what they wear: a comb asks for a head with no hat and no scarf on it, a lipstick for a
   *  chin with no beard (`Person.covers`) */
  bare?: 'head' | 'chin'
  /** not chosen by need but by a clock of its own: farm hours between two times of it, from and to. Rows of one act share it, and
   *  so do all rows `only` for the same tags: they are one habit */
  every?: readonly [number, number]
  /** what follows it at once (an offer's id), and how often (1: always) */
  leads?: { offer: string; odds: number }
  /** not begun where somebody younger than `under` is seen within `m` metres */
  clearOf?: { under: number; m: number }
}
/** Something that can be done, by whom, where, and what it gives. */
export type Offer = About & {
  id: string
  /** a name of motion/acts.ts; inside a house none is played */
  act: string
  /** the spots where it can be done: at least one, or none with `here` */
  by: readonly Sort[]
  /** done on the spot, wherever they are, between two other things (a yawn): `by` is empty then */
  here?: true
  /** the words of the places it belongs to (areas.ts): done where a place says one of them; none: wherever its spot is */
  in?: readonly AreaTagId[]
  need: Need
  /** how much of the need it answers (0 to 1) */
  gives: number
  /** how long, real seconds: from, to */
  secs: readonly [number, number]
  sign: Sign
  /** Hebrew, short: what a tap says ("משקה את העציצים") */
  why: string
  who?: 'kid' | 'grown'
  /** only these lives (a baker sells); none: anyone */
  life?: readonly string[]
  dry?: true
  roof?: true
  /** only in somebody's rooms (`Site.of`), not at the same sort of spot in a yard */
  rooms?: true
  /** only for a body that grows a beard */
  beard?: true
  /** only while it rains: jumping in puddles */
  wet?: true
  /** set off to only in these hours of the day (0 to 24, `to` may go past 24): the stars, a lantern */
  hours?: readonly [number, number]
  /** 1 to 12 */
  months?: readonly number[]
  /** what they have in the hands with it weighs so many kilos (load.ts); none: nothing to speak of */
  kg?: number
  /** in the hands before and after (scenery, never the farm's stock) */
  takes?: string
  leaves?: string
  /** what doing it adds to the care of the thing (0 to 1: sweep, paint, mend, weed) */
  care?: number
  /** it is a rare thing: never chosen by need, but by the one throw a day for all of them, and there so readily beside the
   *  others. (This makes it rare and not the tag `wild`, which only makes the throw come out more often) */
  odds?: number
}
/** Several do one thing. `apart`: metres between their middles; `face`: to each other, or all one way. */
export type Scene = About & {
  id: string
  roles: readonly { act: string; who?: 'kid' | 'grown'; life?: string }[]
  by: readonly Sort[]
  apart: number
  /** to each other in a ring; all one way, side by side (`one`) or one behind the other (`file`, the first role ahead); or the
   *  first role in the middle and the others round it, looking at it, `apart` from it (`middle`) */
  face: 'each' | 'one' | 'file' | 'middle'
  need: Need
  /** only for two who are each other's couple (tags.ts, `coupled`) */
  couple?: true
  gives: number
  secs: readonly [number, number]
  sign: Sign
  why: string
  /** how readily it is chosen beside an offer (1: as one) */
  odds: number
  /** what one of them says, now and then */
  lines?: readonly string[]
  /** as an offer's: the words of the places it belongs to */
  in?: readonly AreaTagId[]
  /** as an offer's */
  wet?: true
  hours?: readonly [number, number]
  /** two carry one thing: a name of tools/engine.ts, its kilos (load.ts), and the sorts of spot it is carried to (among `by`). They come
   *  to it as to any scene, `apart` at its two ends, lift it and walk it there, the first role backwards; each has two moves
   *  of the scene, the second with its way */
  haul?: { what: string; kg: number; to: readonly Sort[]; /** of a loose thing: it is brought back to where it belongs */ back?: true }
}
/** Hours of the day (0 to 24, `to` may go past 24: a night). `free`: needs choose. */
export type Block = { from: number; to: number; does: Need | 'free' }
export type Life = {
  id: string
  label: string
  blocks: readonly Block[]
  /** hours a day may slip, either way */ loose: number
  /** kinds of yard things or buildings the place must hold for it */ things: readonly string[]
}
export type Trait = {
  id: string
  label: string
  /** needs, or offers' ids: how much more (over 1) or less they choose it */
  weigh: Readonly<Record<string, number>>
  /** an offer they do more than others, by which one knows them */
  offer: string
  line: string
  /** what it adds to how they move (temper.ts) */
  temper?: Temper
  /** the tag that means the same: who has both is not drawn to it twice */
  tag?: string
}
export type Person = {
  id: string
  /** Hebrew */
  name: string
  life: string
  traits: readonly string[]
  /** a site of the sort home, or road when there is none for them; '' until a place gives it (of-place.ts) */
  home: string
  likes: readonly string[]
  /** hearts to the others (0 to 1) */
  friends: Readonly<Record<string, number>>
  /** whom they are a couple with: the other's id, and theirs is this one's; and who is of their family: parent, child, sister, brother */
  couple?: string
  kin?: readonly string[]
  kid?: true
  /** Hebrew says it in every word: she; none: he */
  she?: true
  /** what they wear covers it: a hat or a scarf the head, a beard the chin (`About.bare`) */
  covers?: readonly ('head' | 'chin')[]
  /** metres a second */
  walk: number
  /** the most they lift once, kilos (load.ts, `strongOf`; none: `STRONG`) */
  strong?: number
  /** years. None: `kid` says whether they are a child, and nothing that is for 18 is theirs */
  age?: number
  /** how much they like each tag (tags.ts); none: they choose by need alone */
  tags?: Tags
}
/** Something done for a purpose, in steps: fetch, do, put back. It is chosen as an offer is, and then the next step comes
 *  before all needs. */
export type Goal = {
  id: string
  /** Hebrew: what it is for ("כדי לשבת יחד בצל") */
  because: string
  tags?: readonly string[]
  need: Need
  odds: number
  /** `does`: the id of an offer or a scene */
  steps: readonly { part: 'fetch' | 'do' | 'back'; does: string }[]
  /** farm hours; after that it is let go */
  within: number
}
/** Something that happens: when it may, and what comes of it. */
export type Event = {
  id: string
  /** Hebrew, said once when it begins */
  told: string
  when: { hour?: readonly [number, number]; rain?: boolean; life?: string; months?: readonly number[] }
  /** one thing with a spot of this sort is so much more neglected once it happened (where `World.left` is told: care.ts) */
  harms?: { sort: Sort; by: number }
  odds: number
  /** days until it may come again */
  rest: number
  /** a scene that is played, a need that rises, for whom (a life; none: everyone) */
  brings: readonly { scene?: string; need?: Need; life?: string }[]
  /** a wish: what is asked of the player, in their words, and the scene that comes when it is given. Passed over, it never hurts */
  asks?: {
    good: string
    words: string
    thanks: string
    scene: string
    /** it is not a thing that is asked for but somebody (their life): answered when the player speaks to them; `good` is '' */
    call?: string
  }
}
export type Rows = { offers: readonly Offer[]; scenes: readonly Scene[]; lives: readonly Life[]; traits: readonly Trait[]; events: readonly Event[]; goals?: readonly Goal[] }

// ── a place, as the writer knows it ──

/** What one bumps into: its middle, half its sides, its turn about y. */
export type Box = { at: P; half: P; yaw: number }
export type Site = {
  id: string
  sort: Sort
  /** the thing it belongs to: seats of one thing may be near each other */
  thing: string
  /** where they stand while it is done (before a seat: the feet), and which way they look */
  foot: P
  yaw: number
  /** the seat, the plant, the door: what it is done to */
  at: P
  /** how many at once */
  many: number
  /** how high the seat is; none: they stand */
  seat?: number
  /** in somebody's rooms: the id of the home they belong to. For who lives there, and who does something with one of them */
  of?: string
  /** under a roof, and seen: what needs dry weather can be done there in the rain */
  roof?: true
  /** a seat on a loose thing: it is there only while the thing is at this stand (a site's id) */
  on?: string
}
export type World = {
  /** the number all chance comes from */
  n: number
  mid: P
  /** how far the ground goes round it */
  r: number
  boxes: readonly Box[]
  /** the water's edge with its rim, round */
  pond: readonly P[] | null
  sites: readonly Site[]
  people: readonly Person[]
  rows: Rows
  /** things that two carry from one stand to another (loose.ts): what it is, half its sides, and its stands (sites of the sort
   *  `stand`), the one it belongs at first. None in the list: nothing is carried here. No list: what is carried has no place */
  loose?: readonly { what: string; half: P; stands: readonly string[] }[]
  /** what its places are for (areas.ts); none: such a world is all yard */
  areas?: readonly Area[]
  /** how neglected its things are when the days begin (0 to 1), by their names (`Site.thing`); none: all are looked after */
  left?: Readonly<Record<string, number>>
  /** the month (1 to 12), for offers that have one; none: any */
  month?: number
}

// ── what is written ──

/** One stretch of someone's day: they set off at `from`, come there (read.ts, `arrives`), and are at it until `to`, when the
 *  next one begins: a list has no holes, and each way begins where the last one stood. One that is cut (the player stops them)
 *  may end before they are there: then the next begins where they were (read.ts, `whereAt`). */
export type Move = {
  from: number
  to: number
  /** corners from the last foot to this one, both with; none: they stay where they are */
  way?: readonly P[]
  /** metres a second on it */
  walk?: number
  /** where they stand when they are there: the site's foot. In a scene on one spot (its `many` holds them all) they stand
   *  `apart` round that foot; at seats each has a seat of one thing */
  at: P
  yaw: number
  /** what is played there; none: they stand */
  act?: string
  offer?: string
  site?: string
  /** how high the seat is */
  seat?: number
  scene?: string
  /** who is in the scene with them */
  with?: readonly string[]
  /** from when they are there until `to` they are not seen */
  hides?: true
  /** a scene begins when the last of them has come: what is played, is played from here on; none: as soon as they are there */
  since?: number
  sign?: Sign
  /** Hebrew: what a tap says */
  why: string
  /** why they chose it; `of`: which tag, need, goal or event. Only of who has tags: the days of all others are as they were */
  because?: { by: 'tag' | 'need' | 'hours' | 'care' | 'everyone' | 'rare' | 'goal' | 'event' | 'rain'; of?: string }
  /** the goal it is a step of, which step (0 the first), and when that goal was chosen */
  goal?: { id: string; step: number; since: number }
  /** walks ahead with a loose thing (`World.loose`), which stands at this move's site once they are there */
  sets?: { what: string }
}
/** What is kept of a day, for what is told of it and for finding faults. */
export type Note = { t: number; who: string; did: string; with?: string; why: string }
/** What comes from outside. */
export type Stir =
  /** the player speaks to someone, from `by`: they stop, turn to them and answer */
  | { kind: 'stop'; t: number; who: string; secs: number; by: P }
  | { kind: 'rain'; t: number; to: number }
  | { kind: 'block'; t: number; box: Box }
  | { kind: 'give'; t: number; who: string; good: string }
export type State = {
  /** written this far at least, for everyone */
  until: number
  lists: Readonly<Record<string, readonly Move[]>>
  /** the stand each loose thing was at where the lists begin; none: where it belongs */
  stood?: Readonly<Record<string, string>>
  notes: readonly Note[]
  /** the wish that is open now */
  wish: { event: string; who: string; from: number } | null
  /** the writer's own (plain data: a state goes to text and back) */
  minds: unknown
}
/** write.ts gives these three. None changes what it is given. The same world, stirs and moments: the same lists, however many
 *  calls it took. */
export type Begin = (w: World) => State
export type Write = (w: World, s: State, until: number) => State
/** What is written after its moment is cut and written anew; what was before it stays as it was. */
export type StirIn = (w: World, s: State, what: Stir) => State

export const byId = <T extends { id: string }>(l: readonly T[], id: string | undefined): T | undefined => (id === undefined ? undefined : l.find((q) => q.id === id))
