import { dice } from '../lib/dice'
import { PASSING, areaOf, belongs, isOpen, isOut, isOwn, isPrivate, type Area } from './areas'
import { CARE, began, cared, harmed, keen, thingAt, type Cares, type Kept } from './care'
import { ROUND, follows, ofDoor, reached } from './follow'
import { fromBox, ground, type Disc, type Land } from './ground'
import { HAUL, loadOf, mightOf, paceWith, shareFor, shareOf, together as joined } from './load'
import { clears, endsOf, rest, short, standing, standsOf, turning, looseOf } from './loose'
import { arrives, hiddenAt, moveAt, paceFor, track, whereAt, within } from './read'
import { bodyFor, coupled, oldEnough, oneOf } from './tags'
import { WHO, neverOf, rareOf, sways, tasteOf, tipsyAt } from './who'
import { DAY, HOUR, INSIDE, NEEDS, byId, type Begin, type Box, type Event, type Goal, type Move, type Need, type Note, type Offer, type P, type Person, type Scene, type Sign, type Site, type Sort, type State, type Stir, type StirIn, type World, type Write } from './rows' // prettier-ignore

// The writer: who is free first writes next. They choose (the block of their day, needs, what they did lately, how far it is),
// the way is fitted in time between everyone else's, and the move is put at the end of their list.
//
// What keeps it whole: whoever stands may stand there for ever, and nobody's written way comes near them. So one for whom
// nothing fits can always stay a little longer, and a list never needs to be mended. What comes from outside (`stir`) takes
// everybody back to what had been decided by that moment, stops whom it must, and the same loop writes on.
//
// Chance is by person and moment, and needs are counted anew from the list each time: nothing runs on from call to call, so
// one call or many write the same.

/** how near two may come (the rule is 0.44) */
const NEAR = 0.55
/** two who were nearer already (side by side in a scene, on one bench) come no nearer than this, but for the first step */
const CLOSE = 0.45
const STEP = 0.7
/** one tries to set off up to that much later, by so much */
const LATE = 12
const LATER = 0.75
/** nothing fits: they stay that long, and try again */
const STAY = 4
/** an act that has begun is finished, this long at most, when its block of the day is over */
const FINISH = 10
/** a scene takes whoever is free within this, and the first who comes waits this long at most */
const SOON = 20
const WAITS = 45
/** whoever is still in a scene this long after it, steps out of it */
const LINGER = 10
/** the player has them this long at most, and hears thanks this long */
const HEARS = 8
const THANKS = 4
/** how far is written anew at once when something came */
const NEXT = 2 * HOUR
/** What ended longer ago than this is let go. (Needs look back a day and a quarter, and the day may be taken back to its
 *  morning when all of it and the next day's first hours are written.) */
const KEEPS = 2.5 * DAY
/** needs, a farm hour */
const GROWS: Record<Need, number> = { sleep: 0.02, food: 0.08, rest: 0.12, fun: 0.13, talk: 0.13, work: 0.11 }
/** how much of it is chosen indoors or past the road's end, where nobody sees it */
const UNSEEN = 0.3
/** the clocks begin at this hour of the first day; a rare thing comes between these hours */
const FIRST = 6
/** how far back a clock looks for its last time: no `every` is longer */
const BACK = 2 * DAY
const RARE = [8, 20] as const
/** for a toilet that is taken they wait beside its door: when it is free so soon after they come, and this long at most */
const QUEUE = { soon: 25, most: 55 }
/** so much faster than they walk goes who has waited for it too long */
const HURRY = 1.25
/** stopped with a thing that two carry, they let it be when they cannot go on with it for so long (s) */
const DROPS = 60
/** what is left in the hands of a goal that was let go is put back within so many farm hours, or it is forgotten */
const PUTS = 6
/** the way to one step of a goal, as it is reckoned before it is chosen (s) */
const WALKS = 12
/** what must follow a thing is waited for so long while there is a place and a way to it, and somebody only passes (s) */
const PASSES = 60
/** Out at a party or a bar: how many hours a grown one stays, and a child; who comes has so many before their next meal and their
 *  bed at least; one evening is so many hours; how readily one goes there, beside what is at hand; and how much
 *  sooner they do there what is done nowhere else */
const OUT = { grown: [1.6, 3.4], kid: [0.7, 1.2], evening: 10, pull: 4, own: 4, likes: ['dance', 'tipsy', 'friends', 'music'] } as const
/** two who are close are so rather at home, on a bench, at their door or at a party than in the middle of the yard */
const CLOSER = 2.5
/** so long one waits at a party's door for whom they go home with (s) */
const LATE_OUT = 60
/** nobody so near: metres */
const ALONE = 5
/** so neglected, a thing is looked after because it is */
const LEFT = 0.4
/** what grows between two who did something together */
const HEART = 0.03
/** where rain does not come: by a house, under its eaves */
const EAVES: ReadonlySet<Sort> = new Set<Sort>(['step', 'wall', 'stall', 'door'])
const covered = (s: Site) => !!s.roof || EAVES.has(s.sort)
/** A wish is asked from this hour of the day at the earliest, and until that one; a second one, when the first was given, this
 *  many hours after it at least, and so often */
const WISH = { from: 8, by: 15, to: 18.5, gap: 2, again: 0.7 }
/** What a row may say of when it is done: only while it rains; only in these hours of the day (`to` may pass 24). */
const timely = (d: Desk, o: Pick<Offer, 'wet' | 'hours'>, t: number): boolean => {
  if (o.wet && !rainAt(d, t)) return false
  const h = (t % DAY) / HOUR
  return !o.hours || (o.hours[0] <= h && h < o.hours[1]) || h + 24 < o.hours[1]
}

/** One decision: when it was taken, until when it was to last then; 1: it came from outside. By list, one for each move. */
type Made = [at: number, end: number, by?: 1]
/** what the writer keeps for itself */
type Mind = {
  made: Record<string, Made[]>
  boxes: { t: number; box: Box }[]
  rains: { t: number; to: number }[]
  /** when two did something together, by both their names; and how often before what is kept */
  met: Record<string, number[]>
  knew: Record<string, number>
  /** events that came; `asks`: it is a wish, until it is given or its day is over */
  told: { t: number; event: string; who: string; asks?: true; shut?: number }[]
  /** scenes that must come, for whom, and whether they did */
  due: { t: number; scene: string; who: string; wet?: true; done?: number; /** who is to be in it, if they can */ with?: string }[]
  /** what one goes back to: not before `after` */
  back: Record<string, { t: number; offer: string; site: string; secs: number; after: number; used?: number }>
  /** what was cut, and what it was before: from the move that ran then on. A day taken back before the cut has it again */
  cuts: { t: number; who: string; l: Move[]; made: Made[]; due?: { t: number; scene: string; done: number } }[]
  /** when something last came from outside; what happens by itself on that very moment has happened */
  came: number
  /** decided up to here: further than `until`, when the day was taken back */
  upto: number
  /** the stand of each loose thing where the lists begin (loose.ts) */
  stood?: Record<string, string>
  /** how neglected things were at a moment that is still written (a whole hour): only in a world that says how it was left */
  care?: Kept
}
/** The state as it is worked on: copies, so that what was given stays as it is. */
type Desk = {
  w: World
  book: Book
  lists: Record<string, Move[]>
  notes: Note[]
  mind: Mind
  until: number
  /** who is out for the evening, each at their last asking */
  outs: Map<string, { t: number; m: Move; v: Visit | null }>
  /** how things are kept, at a whole hour: worked out once */ cares?: { t: number; v: Cares }
}

// ── what is known of a world once ──

type Book = {
  sites: Map<string, Site>
  sorts: Map<Sort, Site[]>
  offers: Map<string, Offer>
  scenes: Map<string, Scene>
  things: Map<string, Site[]>
  lands: Map<string, Land>
  slips: Map<string, number>
  moods: Map<string, Map<string, number>>
  cans: Map<string, Cans>
  weights: Map<string, number>
  bars: Map<string, ReadonlySet<Offer | Scene>>
  /** some row is not begun beside the young */
  clears: boolean
  /** what only follows another thing (`leads`), is a wait, or fetches and puts back for a goal: no need chooses it */
  led: ReadonlySet<string>
}
const books = new WeakMap<World, Book>()
function bookOf(w: World): Book {
  let b = books.get(w)
  if (!b) {
    const [sorts, things] = [new Map<Sort, Site[]>(), new Map<string, Site[]>()]
    for (const s of w.sites) {
      sorts.set(s.sort, [...(sorts.get(s.sort) ?? []), s])
      things.set(s.thing, [...(things.get(s.thing) ?? []), s])
    }
    const named = <T extends { id: string }>(l: readonly T[]) => new Map(l.map((q) => [q.id, q]))
    books.set(
      w,
      (b = {
        sites: named(w.sites),
        sorts,
        offers: named(w.rows.offers),
        scenes: named(w.rows.scenes),
        things,
        lands: new Map(),
        slips: new Map(),
        moods: new Map(),
        cans: new Map(),
        weights: new Map(),
        bars: new Map(),
        clears: [...w.rows.offers, ...w.rows.scenes].some((o) => o.clearOf),
        led: new Set([
          ...[...w.rows.offers, ...w.rows.scenes].flatMap((o) => o.leads?.offer ?? []),
          ...w.rows.offers.flatMap((o) => (o.by.includes('wait') ? [o.id] : [])),
          ...(w.rows.goals ?? []).flatMap((g) => g.steps.flatMap((s) => (s.part === 'do' ? [] : [s.does]))),
        ]),
      }),
    )
  }
  return b
}
/** The ground as it is at a moment: what was put down by then stands. `bare`: without the stands of loose things, for who
 *  carries one. */
function landAt(d: Desk, t: number, bare = false): Land {
  const more = [...d.mind.boxes.filter((b) => b.t <= t).map((b) => b.box), ...(bare ? [] : standsOf(d.w))]
  const key = JSON.stringify(more)
  let l = d.book.lands.get(key)
  if (!l) d.book.lands.set(key, (l = ground({ ...d.w, boxes: [...d.w.boxes, ...more] })))
  return l
}
/** All that is hard at a moment, but for the thing that is carried itself. */
const hardAt = (d: Desk, t: number) => [...d.w.boxes, ...d.mind.boxes.flatMap((q) => (q.t <= t ? [q.box] : []))]
const far = (a: P, b: P) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)
const last = (d: Desk, who: string): Move => d.lists[who][d.lists[who].length - 1]
const homeOf = (d: Desk, p: Person): Site => d.book.sites.get(p.home) ?? d.w.sites.find((s) => INSIDE.has(s.sort)) ?? d.w.sites[0]
const rainAt = (d: Desk, t: number) => d.mind.rains.find((r) => r.t <= t && t < r.to)
/** What they are at from `t` on: the move that runs then and those after it. */
const tail = (l: readonly Move[], t: number): readonly Move[] => (l[l.length - 1].from <= t ? [l[l.length - 1]] : l.slice(moveAt(l, t)))

// ── the day of one person ──

/** How much later than its hours their day is that day. */
function slipOf(d: Desk, p: Person, day: number, loose: number): number {
  const key = `${p.id} ${day}`
  let s = d.book.slips.get(key)
  if (s === undefined) d.book.slips.set(key, (s = dice(d.w.n).of(p.id).of('slip').of(day).in(-loose, loose)))
  return s
}
/** The mood of a day: how much more or less than usual one feels like each thing that day (a third to two and a half times),
 *  so that every row gets its turn and no two days are alike. */
function moodOf(d: Desk, p: Person, day: number): (id: string) => number {
  const key = `${p.id} ${day}`
  let m = d.book.moods.get(key)
  if (!m) d.book.moods.set(key, (m = new Map()))
  const mood = dice(d.w.n).of(p.id).of(`mood ${day}`)
  return (id) => {
    let k = m.get(id)
    if (k === undefined) m.set(id, (k = 2 ** mood.of(id).in(-1.7, 1.3)))
    return k
  }
}
type Now = { does: Need | 'free'; from: number; to: number }
/** The block of the day one is in: the one that began last. Between blocks one is free. */
function blockAt(d: Desk, p: Person, t: number): Now {
  const life = byId(d.w.rows.lives, p.life)!
  const day = Math.floor(t / DAY)
  let now: Now | null = null
  let next = t + DAY
  for (let k = day - 1; k <= day + 1; k++) {
    const slip = slipOf(d, p, k, life.loose)
    for (const b of life.blocks) {
      const [from, to] = [k * DAY + (b.from + slip) * HOUR, k * DAY + (b.to + slip) * HOUR]
      if (from <= t && t < to && (!now || from > now.from)) now = { does: b.does, from, to }
      if (from > t) next = Math.min(next, from)
    }
  }
  return now ?? { does: 'free', from: t, to: next }
}
const rowOf = (d: Desk, m: Move) => (m.offer ? d.book.offers.get(m.offer) : m.scene ? d.book.scenes.get(m.scene) : undefined)
/** What they need at a moment: it grows with the hours, and what was done took from it. */
function needsOf(d: Desk, p: Person, t: number): Record<Need, number> {
  const l = d.lists[p.id]
  let k = l.length - 1
  while (k > 0 && l[k].from > t - 1.25 * DAY) k--
  const first = dice(d.w.n).of(p.id).of('needs')
  const out = Object.fromEntries(NEEDS.map((n) => [n, first.in(0.2, 0.6)])) as Record<Need, number>
  let was = Math.max(l[k].from, t - 1.25 * DAY)
  const grow = (to: number) => {
    for (const n of NEEDS) out[n] = Math.min(1.5, out[n] + (GROWS[n] * (to - was)) / HOUR)
    was = to
  }
  const answered: Partial<Record<Need, number>> = {}
  for (; k < l.length && l[k].to <= t; k++) {
    const row = rowOf(d, l[k])
    if (!row || l[k].to <= was) continue
    grow(l[k].to)
    out[row.need] = Math.max(0, out[row.need] - row.gives)
    answered[row.need] = l[k].to
  }
  grow(t)
  // (what happened makes a need rise, until it is answered)
  for (const q of d.mind.told)
    if (q.t <= t && q.t > t - DAY)
      for (const { need, life } of byId(d.w.rows.events, q.event)?.brings ?? []) if (need && (!life || life === p.life) && (answered[need] ?? -1) < q.t) out[need] = Math.max(out[need], 1.2)
  return out
}
/** When each thing (an offer, a scene, an act) was last done, looking back a day. */
function lately(d: Desk, p: Person, t: number): Map<string, number> {
  const out = new Map<string, number>()
  const l = d.lists[p.id]
  for (let k = l.length - 1; k >= 0 && l[k].to > t - DAY; k--) for (const q of [l[k].offer, l[k].scene, l[k].act && `act ${l[k].act}`]) if (q && !out.has(q)) out.set(q, Math.min(t, l[k].to))
  return out
}
/** What was done lately is done again later. */
const fresh = (ago: Map<string, number>, t: number, id: string, act: string) => {
  const hours = (q: string) => (t - (ago.get(q) ?? t - DAY)) / HOUR
  return Math.min(1, 0.02 + hours(id) / 9) * Math.min(1, 0.25 + hours(`act ${act}`) / 5)
}
/** What is in the hands: left by what was done before, in the last day. */
function holds(d: Desk, p: Person): string | undefined {
  const l = d.lists[p.id]
  for (let k = l.length - 1; k >= 0 && l[k].to > last(d, p.id).to - DAY; k--) {
    const o = l[k].offer ? d.book.offers.get(l[k].offer!) : undefined
    // (what was stopped in its middle is not done)
    if (!o || arrives(l[k]) > l[k].to || (l[k + 1] && !l[k + 1].offer && !l[k + 1].scene)) continue
    if (o.leaves) return o.leaves
    if (o.takes || l[k].site === p.home || d.book.sites.get(l[k].site!)?.sort === 'home') return undefined
  }
  return undefined
}
const pair = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const heart = (d: Desk, a: Person, b: Person) => Math.min(1, (a.friends[b.id] ?? 0) + ((d.mind.met[pair(a.id, b.id)]?.length ?? 0) + (d.mind.knew[pair(a.id, b.id)] ?? 0)) * HEART)
const plays = (p: Person, r: { who?: 'kid' | 'grown'; life?: string }) => (!r.who || (r.who === 'kid') === !!p.kid) && (!r.life || r.life === p.life)
const weight = (d: Desk, p: Person, id: string, need: Need): number => {
  let k = 1
  for (const q of p.traits) {
    const r = byId(d.w.rows.traits, q)
    if (r) k *= (r.weigh[need] ?? 1) * (r.weigh[id] ?? 1) * (r.offer === id ? 1.6 : 1)
  }
  return k
}
/** What is not for them at all: they are too young for it, it is only for who likes a thing they do not, or it is about what
 *  they never do (but for meals, sleep and what everybody does now and then). */
function barred(d: Desk, p: Person): ReadonlySet<Offer | Scene> {
  let l = d.book.bars.get(p.id)
  if (!l) {
    const must = (o: Offer | Scene) => 'act' in o && (o.need === 'sleep' || (o.need === 'food' && o.gives >= 0.5) || (!!o.every && !o.only))
    const { offers, scenes } = d.w.rows
    l = new Set(
      [...offers, ...scenes].filter(
        (o) => !oldEnough(p, o) || !oneOf(p, o.only) || !bodyFor(p, o) || ('couple' in o && o.couple && !coupled(p, byId(d.w.people, p.couple))) || (!!p.tags && neverOf(p.tags, o.tags) && !must(o)),
      ),
    )
    d.book.bars.set(p.id, l)
  }
  return l
}
/** What they are like, for one row: their tags (who.ts) or their traits and things (`by`), whichever says the more. They may
 *  say one thing twice, so they are never multiplied. */
function drawn(p: Person, of: readonly string[] | undefined, by: number): number {
  const taste = p.tags ? tasteOf(p.tags, of) : 1
  return taste > 1 ? Math.max(taste, by) : taste < 1 ? Math.min(taste, by) : by
}
/** The tags they like and had their fill of: most of the last hours went to them, so for a while something else comes first. */
function fullOf(d: Desk, p: Person, t: number): ReadonlySet<string> {
  const out = new Set<string>()
  if (!p.tags) return out
  const l = d.lists[p.id]
  const from = t - WHO.hours * HOUR
  const secs = new Map<string, number>()
  for (let k = l.length - 1; k >= 0 && l[k].to > from; k--) {
    const long = Math.min(t, l[k].to) - Math.max(from, arrives(l[k]))
    if (long > 0) for (const q of rowOf(d, l[k])?.tags ?? []) secs.set(q, (secs.get(q) ?? 0) + long)
  }
  for (const [q, long] of secs) if ((p.tags[q] ?? 0) > 0 && long > WHO.full * WHO.hours * HOUR) out.add(q)
  return out
}
/** What being full of it leaves of a row's score: nothing of the liking, and a part of the rest. */
const sated = (full: ReadonlySet<string>, o: { tags?: readonly string[] }, by: number, now: number) => (full.size && o.tags?.some((q) => full.has(q)) ? (Math.min(1, by) * WHO.sated) / now : 1)
/** Nobody sets out to carry what they cannot lift. */
const lifts = (p: Person, o: Offer) => loadOf(shareFor(p, o.kg)) !== 'no'
const liked = (p: Person, o: Offer) => ([o.id, o.act, o.sign.hand, o.sign.picture, o.takes, o.leaves].some((q) => q && p.likes.includes(q)) ? 1.4 : 1)

// ── how things are kept ──

/** How neglected each thing is at the last whole hour before a moment; null where the world keeps no account of it. What ended
 *  before that hour is written for good, and it is worked out hour by hour from what is kept: the same in one call or many. */
function caresAt(d: Desk, t: number): Cares | null {
  const kept = d.mind.care
  if (!kept) return null
  const tick = Math.floor(t / HOUR) * HOUR
  let c = d.cares
  if (!c || c.t > tick || c.t < kept.at) c = { t: kept.at, v: kept.was }
  if (c.t < tick) c = { t: tick, v: cared(d.w, d, c.v, c.t, tick) }
  d.cares = c
  return c.v
}
/** How much of the last hours they spent looking after things (0 to 1). */
function tended(d: Desk, p: Person, t: number): number {
  const l = d.lists[p.id]
  const from = t - CARE.hours * HOUR
  let secs = 0
  for (let k = l.length - 1; k >= 0 && l[k].to > from; k--) if (l[k].offer && d.book.offers.get(l[k].offer!)?.care) secs += Math.min(t, l[k].to) - Math.max(from, arrives(l[k]))
  return Math.max(0, secs) / (CARE.hours * HOUR)
}

// ── what may be done, and where ──

/** Whether they are tipsy: read from what they did, so it is the same in one call or many. */
function tipsy(d: Desk, p: Person, t: number): boolean {
  // (whoever pours for others, at work, has had none)
  const drank = d.lists[p.id].findLast((m) => arrives(m) < Math.min(m.to, t) && rowOf(d, m)?.need !== 'work' && ['tipsy', 'drink'].every((q) => rowOf(d, m)?.tags?.includes(q)))
  return tipsyAt(p, drank && Math.min(drank.to, t), t)
}
const young = (p: Person, under: number) => (p.age ?? (p.kid ? 0 : under)) < under
/** Nobody who is too young for it to be begun beside them is there then, as far as is written; and who is written after it
 *  keeps away by themselves (`beside`). */
const clear = (d: Desk, o: Offer | Scene, at: P, t: number): boolean =>
  !o.clearOf || d.w.people.every((q) => !young(q, o.clearOf!.under) || hiddenAt(d.lists[q.id], t) || far(whereAt(d.lists[q.id], t), at) > o.clearOf!.m)
/** Whether that move brings one who is too young beside such a thing just as it begins. */
function beside(d: Desk, who: string, m: Move, t: number): boolean {
  if (!d.book.clears) return false
  const p = byId(d.w.people, who)!
  return d.w.people.some((q) =>
    tail(d.lists[q.id], t).some((o) => {
      const of = rowOf(d, o)?.clearOf
      const begun = Math.max(arrives(o), o.since ?? 0)
      if (!of || q === p || !young(p, of.under) || begun < m.from || (m.hides && begun >= arrives(m))) return false
      return far(within(m, begun), o.at) <= of.m
    }),
  )
}
/** Whether this person may do that at that moment, wherever it is (`roof`: where it does not rain). */
function may(d: Desk, p: Person, o: Offer, t: number, roof = false): boolean {
  if (barred(d, p).has(o)) return false
  if (!plays(p, { who: o.who }) || (o.life && !o.life.includes(p.life)) || !lifts(p, o)) return false
  if ((o.dry && !roof && rainAt(d, t)) || !timely(d, o, t) || (sways(o) && !tipsy(d, p, t))) return false
  if (o.takes && holds(d, p) !== o.takes) return false
  return !o.months || d.w.month === undefined || o.months.includes(d.w.month)
}
const thingAtStand = (d: Desk, what: string, t: number) => standing(d.w, { lists: d.lists, stood: d.mind.stood }, what, t)
/** Whether the loose thing that a seat is on stands there, and nobody is to carry it off. */
function stoodAt(d: Desk, s: Site, t: number): boolean {
  const thing = d.w.loose?.find((q) => q.stands.includes(s.on!))
  return !!thing && [t, Infinity].every((u) => ((q) => q.at === s.on && !q.busy)(thingAtStand(d, thing.what, u)))
}
/** Whether a spot can be had: taken from when the way to it is written until it is left, and never within reach of who stands
 *  or will stand near it. `who`: whom it is for, they are not in their own way. */
function open(d: Desk, who: readonly Person[], s: Site, t: number): boolean {
  if (d.mind.boxes.some((b) => b.t <= t && fromBox(b.box, ...s.foot) < 0.16)) return false
  if (s.on && !stoodAt(d, s, t)) return false
  const inside = INSIDE.has(s.sort)
  let n = 0
  for (const q of d.w.people) {
    if (who.includes(q)) continue
    for (const m of tail(d.lists[q.id], t)) {
      if (m.site === s.id) n++
      else if (!m.hides && !inside && far(m.at, s.foot) < NEAR && !(m.seat !== undefined && s.seat !== undefined && d.book.sites.get(m.site!)?.thing === s.thing)) return false
    }
  }
  return inside ? n < s.many : n === 0
}
/** Nobody goes into another's house, or stands at its step; into its rooms only with one who lives there (`who`: all that are
 *  in it together). A party is everybody's. */
const theirs = (d: Desk, p: Person, s: Site, who: readonly Person[] = [p]) =>
  s.of !== undefined ? !isPrivate(d.w, s) || who.some((q) => q.home === s.of) : s.sort === 'home' ? s.id === p.home : s.sort !== 'step' || s.thing === homeOf(d, p).thing

/** The party or the bar they went to this evening, read from their own list: since when, and whether they are still out (`on`):
 *  not when their hours there are over, it is shut, they went home, or a meal waits. One such evening a day. */
type Visit = { a: Area; on: boolean }
/** That evening as it is written, until when they stay there, and at the latest. */
function visit(d: Desk, p: Person, t: number): { a: Area; until: number; most: number; home: boolean } | null {
  const l = d.lists[p.id]
  let first: Move | undefined
  let a: Area | undefined
  let home = false
  for (let k = l.length - 1; k >= 0 && l[k].to > t - OUT.evening * HOUR; k--) {
    const s = d.book.sites.get(l[k].site!)
    const of = s && !PASSING.has(s.sort) ? areaOf(d.w, s) : undefined
    if (isOut(of) && (!a || of === a) && isOpen(of, l[k].from) && arrives(l[k]) < l[k].to) [first, a] = [l[k], of]
    else if (!a && s?.sort === 'home') home = true
  }
  const [least, most] = young(p, 18) ? OUT.kid : OUT.grown
  return a && first ? { a, home, most: arrives(first) + most * HOUR, until: arrives(first) + dice(d.w.n).of(p.id).of('out').of(String(first.from)).in(least, most) * HOUR } : null
}
/** Whom they are a couple with. */
const dearOf = (d: Desk, p: Person) => (p.couple ? d.w.people.find((q) => coupled(p, q)) : undefined)
function outOf(d: Desk, p: Person, t: number): Visit | null {
  if (!d.w.areas?.some(isOut)) return null
  const kept = d.outs.get(p.id)
  if (kept && kept.t === t && kept.m === last(d, p.id)) return kept.v
  const was = visit(d, p, t)
  // (a couple that is there stays as long as either of them would, and goes together)
  const dear = was && dearOf(d, p)
  const other = dear ? visit(d, dear, t) : null
  const until = !was ? 0 : other?.a !== was.a ? was.until : other.home ? 0 : Math.min(was.most, Math.max(was.until, other.until))
  const v = was ? { a: was.a, on: !was.home && isOpen(was.a, t) && t < until && mealAt(d, p, t).from > t } : null
  d.outs.set(p.id, { t, m: last(d, p.id), v })
  return v
}
/** Whether they do that at that spot now: what the place is for; and who is out for the evening is there, until they go home, and
 *  does not come back. */
function goes(d: Desk, p: Person, row: Offer | Scene, s: Site, t: number): boolean {
  if (!belongs(d.w, p, row, s, t)) return false
  const v = s.sort === 'home' || PASSING.has(s.sort) ? null : outOf(d, p, t)
  const a = areaOf(d.w, s)
  if (v) return (a === v.a) === v.on
  // (they come only with time for it before their next meal and their bed)
  const then = t + (young(p, 18) ? OUT.kid : OUT.grown)[0] * HOUR
  return !isOut(a) || PASSING.has(s.sort) || (mealAt(d, p, t).from >= then && blockAt(d, p, then).does !== 'sleep')
}
/** A couple is close at home, at a party, and on a bench or a step with nobody by; before others in the yard they are not. */
function nearer(d: Desk, sc: Scene, who: readonly Person[], s: Site, t: number): number {
  if (!sc.couple) return 1
  if (s.of !== undefined || isOut(areaOf(d.w, s))) return CLOSER
  const alone = d.w.people.every((q) => who.includes(q) || tail(d.lists[q.id], t).every((m) => m.hides || far(m.at, s.at) > ALONE))
  return !alone ? 0 : s.seat !== undefined || s.sort === 'step' ? CLOSER : 1
}
/** How much more readily somebody chooses a thing for where it is: a party draws whoever likes one. */
function draws(d: Desk, p: Person, row: Offer | Scene, s: Site, t: number): number {
  const a = areaOf(d.w, s)
  if (!isOut(a)) return 1
  // (and each thing less, the more of it they did there already)
  const did = d.lists[p.id].filter((m) => (m.offer ?? m.scene) === row.id && m.to > t - OUT.evening * HOUR).length
  const first = (isOwn(row, a) ? OUT.own : 1) / (1 + did)
  if (outOf(d, p, t)) return first
  // (and sooner where whom they are a couple with is already)
  const dear = dearOf(d, p)
  return first * OUT.pull * tasteOf(p.tags ?? {}, OUT.likes) * (dear && areaOf(d.w, d.book.sites.get(last(d, dear.id).site!)) === a ? CLOSER : 1)
}

// ── a way, fitted in time ──

/** Those of one scene, and those on two seats of one thing: they are as near as their places are. */
const mates = (d: Desk, a: Move, b: Move) =>
  (!!a.scene && a.scene === b.scene && a.since === b.since) ||
  (a.seat !== undefined && b.seat !== undefined && a.site !== b.site && d.book.sites.get(a.site!)?.thing === d.book.sites.get(b.site!)?.thing)
/** Who is met on the way: nobody, one who passes (later there may be room), or one who stands there and will. */
type Met = 'none' | 'passes' | 'stands'
function meets(d: Desk, who: string, m: Move, t: number): Met {
  if (beside(d, who, m, t)) return 'passes'
  const was = last(d, who)
  const there = arrives(m)
  const from = was.hides ? m.from : t
  const walk = m.walk ?? 0
  const way = m.way ?? [m.at]
  const [x0, x1] = [Math.min(...way.map((p) => p[0])) - NEAR, Math.max(...way.map((p) => p[0])) + NEAR]
  const [z0, z1] = [Math.min(...way.map((p) => p[1])) - NEAR, Math.max(...way.map((p) => p[1])) + NEAR]
  let out: Met = 'none'
  // (`pace`: a runner covers more ground between two looks than one who walks)
  for (const { id, walk: pace } of d.w.people) {
    if (id === who) continue
    const own = d.lists[id]
    const l = tail(own, t)
    // (nowhere near the way at all: most of them)
    let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity]
    const reach = (q: P) => {
      if (q[0] < a0) a0 = q[0]
      if (q[0] > a1) a1 = q[0]
      if (q[1] < b0) b0 = q[1]
      if (q[1] > b1) b1 = q[1]
    }
    for (const q of l) {
      if (q.way) q.way.forEach(reach)
      else reach(q.at)
    }
    if (a1 < x0 || a0 > x1 || b1 < z0 || b0 > z1) continue
    const end = l[l.length - 1]
    const still = arrives(end)
    const to = m.hides ? there : Math.max(there, still)
    // (whoever stands near already when they set off may: they come no nearer)
    const near = was.hides || hiddenAt(l, m.from) ? NEAR : Math.min(NEAR, far(was.at, whereAt(l, m.from)))
    /** (mates are as near as their places are, on the first step from them and the last one to them) */
    const least = (at: P, theirs: P, k: number, u: number) => {
      const q = l[k]
      const past = q.way && own[own.length - l.length + k - 1]
      // (only while both are still a step from where they stood: further on, two that near are through one another)
      const beside = u < m.from + 3 && far(at, was.at) < STEP && (far(theirs, q.at) < STEP || (!!past && far(theirs, past.at) < STEP))
      let out = beside ? Math.min(near, Math.max(CLOSE, near - 0.03)) : NEAR
      if (mates(d, m, q)) out = Math.min(out, Math.max(CLOSE, far(m.at, q.at) - 0.03))
      for (const a of [was, m]) if (far(at, a.at) < STEP) for (const b of past ? [q, past] : [q]) if (far(theirs, b.at) < STEP && mates(d, a, b)) out = Math.min(out, far(a.at, b.at) - 0.03)
      return out
    }
    for (let u = from; ;) {
      const k = moveAt(l, u)
      if (l[k].hides && u >= arrives(l[k])) {
        // (not seen until they set off again)
        if (k === l.length - 1 || l[k + 1].from >= to) break
        u = l[k + 1].from
        continue
      }
      const at = u <= m.from ? was.at : u >= there ? m.at : within(m, u)
      const theirs = within(l[k], u)
      const gap = far(at, theirs)
      // (measured only where it matters)
      const may = gap < NEAR ? least(at, theirs, k, u) : NEAR
      if (gap < may) {
        if (u >= still) return 'stands'
        out = 'passes'
        break
      }
      if (u >= to) break
      u = Math.min(to, u + Math.max(0.05, (gap - may) / (walk + Math.max(1.5, pace))))
    }
  }
  return out
}
type Aim = Omit<Move, 'from' | 'to' | 'way' | 'walk'>
/** The move that takes them there: later, or round whoever stands in the way. `t`: from when they may set off. */
function fit(d: Desk, p: Person, aim: Aim, t: number, walk = p.walk): Move | null {
  const was = last(d, p.id)
  if (far(was.at, aim.at) < 1e-6) {
    const m: Move = { from: t, to: t, ...aim }
    return !was.hides || aim.hides || meets(d, p.id, m, t) === 'none' ? m : null
  }
  // (a scene is not stood in long after it)
  // (nor does who let be what must follow set off for another thing only when it could be done after all)
  const leads = rowOf(d, was)?.leads
  const lets = !!leads && leads.odds >= 1 && leads.offer !== aim.offer && arrives(was) < was.to
  const late = was.scene ? Math.max(0, endOf(d, p.id) + LINGER - t) : lets ? 0 : LATE
  const land = landAt(d, t)
  for (const round of [false, true]) {
    const discs: Disc[] = round ? d.w.people.flatMap((q) => (q !== p && !last(d, q.id).hides ? [{ at: last(d, q.id).at, r: ROUND }] : [])) : []
    const way = land.way(was.at, aim.at, discs)
    if (!way) return null
    for (let wait = 0; wait <= late; wait += LATER) {
      const m: Move = { from: t + wait, to: t + wait, way, walk, ...aim }
      const met = meets(d, p.id, m, t)
      if (met === 'none') return m
      if (met === 'stands') break
    }
  }
  return null
}
/** Standing to answer the player: a stop, or thanks for what was brought. */
const answers = (m: Move) => !m.scene && !m.offer && m.act === 'talk'
/** Until when what they are at was to last. */
const endOf = (d: Desk, who: string) => d.mind.made[who][d.mind.made[who].length - 1][1]
/** Puts a move at the end of a list: what was there lasts until it. */
function put(d: Desk, who: string, m: Move, at: number, by?: 1) {
  const l = d.lists[who]
  const was = last(d, who)
  if (answers(was) && m.from > was.to + 1e-6) {
    // (an answer to the player is as long as it was: until the next thing begins they stand and look about)
    l.push(stands(was.at, was.yaw, was.to, m.from, was))
    d.mind.made[who].push([was.to, m.from])
  } else if (l.length > 1 && was.offer && !was.way && m.from - was.from < 1e-6) {
    // (called away in the very moment it began: it never was, and nobody is told of it)
    l.pop()
    d.mind.made[who].pop()
    d.notes = d.notes.filter((n) => n.who !== who || n.t !== was.from || n.did !== was.offer)
  } else l[l.length - 1] = { ...was, to: m.from }
  l.push(m)
  d.mind.made[who].push(by ? [at, m.to, by] : [at, m.to])
}
function note(d: Desk, who: string, m: Move) {
  const did = m.scene ?? m.offer
  const l = d.lists[who]
  // (going on with the same thing is not told again)
  if (did && did !== (l[l.length - 2]?.scene ?? l[l.length - 2]?.offer)) d.notes.push({ t: m.from, who, did, ...(m.with ? { with: m.with[0] } : {}), why: m.why })
}
const lasts = (d: Desk, who: string, to: number) => {
  const l = d.lists[who]
  l[l.length - 1] = { ...last(d, who), to }
  d.mind.made[who][l.length - 1][1] = to
}

// ── why ──

type Because = NonNullable<Move['because']>
/** Why one does that now, the first that is true: the rain that sent them there, a thing they like, how neglected it was, the
 *  hour of the day, or else what they need. (A meal and the night are nobody's hobby.) */
function whyOf(d: Desk, p: Person, row: Offer | Scene, t: number, sent: { rain?: boolean; care?: boolean } = {}): Because | undefined {
  if (!p.tags) return undefined
  if (sent.rain) return { by: 'rain' }
  const basic = row.need === 'sleep' || (row.need === 'food' && row.gives >= 0.5)
  if (!basic && tasteOf(p.tags, row.tags) > 1) {
    const full = fullOf(d, p, t)
    const like = row.tags!.filter((q) => p.tags![q] > 0 && !full.has(q)).toSorted((a, b) => p.tags![b] - p.tags![a])[0]
    if (like) return { by: 'tag', of: like }
  }
  if (sent.care) return { by: 'care' }
  return { by: blockAt(d, p, t).does === row.need ? 'hours' : 'need', of: row.need }
}
/** What came by itself: a habit is a thing they like, and all the rest is everybody's (`of`: what it is about). */
const byClock = (p: Person, o: Offer): Because => {
  const habit = o.only?.find((q) => (p.tags?.[q] ?? 0) > 0)
  return habit ? { by: 'tag', of: habit } : { by: 'everyone', ...(o.tags?.length ? { of: o.tags[0] } : {}) }
}
/** On the move, when there is one to tell and somebody it is told of. */
const told = (p: Person, because: Because | undefined): Pick<Move, 'because'> => (p.tags && because ? { because } : {})

// ── one alone ──

const aimAt = (s: Site): Pick<Move, 'at' | 'yaw' | 'site' | 'seat' | 'hides'> => ({
  at: s.foot,
  yaw: s.yaw,
  site: s.id,
  ...(s.seat === undefined ? {} : { seat: s.seat }),
  ...(INSIDE.has(s.sort) ? { hides: true as const } : {}),
})
/** What one says over an act is heard once in a week or so in the whole place: each line has its day of the seven, and is
 *  said by the first who comes to it that day. Else the picture alone. `taken`: lines the others of the scene say this time. */
function says(d: Desk, p: Person, t: number, lines: readonly string[], taken?: Set<string>): string | undefined {
  const day = Math.floor(t / DAY)
  const own = dice(d.w.n).of('says')
  const from = lines.length ? Math.floor(own.of(p.id).of(String(t))() * lines.length) : 0
  for (let k = 0; k < lines.length; k++) {
    const line = lines[(from + k) % lines.length]
    if (taken?.has(line) || (day + Math.floor(own.of(line)() * 7)) % 7) continue
    if (d.w.people.some((q) => tail(d.lists[q.id], day * DAY).some((m) => m.sign?.line === line && m.from >= day * DAY))) continue
    taken?.add(line)
    return line
  }
  return undefined
}
/** An act's sign, with its line only when it is said this time. */
function signOf(d: Desk, p: Person, t: number, sign: Sign, lines: readonly string[] | undefined = sign.line ? [sign.line] : undefined, taken?: Set<string>): Sign {
  if (!lines?.length) return sign
  // (a scene's move says so when nothing is said this time, with an empty line: whoever shows it then says none in turn)
  const line = says(d, p, t, lines, taken) ?? (taken ? '' : undefined)
  return { ...(sign.hand ? { hand: sign.hand } : {}), ...(sign.picture ? { picture: sign.picture } : {}), ...(line === undefined ? {} : { line }) }
}
/** `secs`: how long, once they are there. */
function does(d: Desk, p: Person, o: Offer, s: Site, t: number, secs: (there: number) => number, because = whyOf(d, p, o, t), goal?: Move['goal'], quick = 1): boolean {
  // (what they work with they bring: with a heavy thing the way is slower)
  const m = fit(d, p, { ...aimAt(s), act: o.act, offer: o.id, sign: signOf(d, p, t, o.sign), why: o.why, ...told(p, because), ...(goal && { goal }) }, t, p.walk * quick * paceWith(shareFor(p, o.kg)))
  if (!m || !clear(d, o, m.at, arrives(m))) return false
  put(d, p.id, m, t)
  const there = arrives(m)
  lasts(d, p.id, there + secs(there))
  note(d, p.id, last(d, p.id))
  return true
}
/** On the spot, where what they did is over: a yawn, a stretch. Not on a seat (its act needs one), not close to those of a
 *  scene, and not where nobody sees it. It is not noted: nobody tells at supper that they yawned. */
function onSpot(d: Desk, p: Person, o: Offer, t: number, secs: number, because?: Because): boolean {
  const was = last(d, p.id)
  if (!was.offer || was.hides || was.seat !== undefined || !clear(d, o, was.at, t)) return false
  put(d, p.id, { from: t, to: t, at: was.at, yaw: was.yaw, act: o.act, offer: o.id, sign: signOf(d, p, t, o.sign), why: o.why, ...told(p, because) }, t)
  lasts(d, p.id, t + secs)
  return true
}
/** In, until the rain is over or for a while: where nothing on the list of things to do is to be had there. */
function shelters(d: Desk, p: Person, t: number, secs: (there: number) => number, rain: boolean): boolean {
  const m = fit(d, p, { ...aimAt(homeOf(d, p)), sign: { picture: rain ? 'rain' : 'think' }, why: rain ? 'מחכה בבית שהגשם יעבור' : 'בבית' }, t)
  if (!m) return false
  put(d, p.id, m, t)
  const there = arrives(m)
  lasts(d, p.id, there + secs(there))
  return true
}

// ── a scene ──

type Part = { p: Person; site: Site; at: P; yaw: number; /** of a thing that is carried: where to, and its way */ to?: Site; way?: P[] }
/** Who can be in it, with the one who begins it: friends sooner. `any`: from whatever they are at. In the order of the roles. */
/** How long after a meal's hours one who missed it still sits down to it first. */
const LATE_MEAL = 0.75 * HOUR
/** A meal they have not had yet: the hours of the next one, or of one that runs now or is only just over. */
type Meal = { from: number; to: number }
function mealAt(d: Desk, p: Person, t: number): Meal {
  const life = byId(d.w.rows.lives, p.life)!
  const day = Math.floor(t / DAY)
  let due: Meal = { from: Infinity, to: Infinity }
  for (let k = day - 1; k <= day + 1; k++) {
    const slip = slipOf(d, p, k, life.loose)
    for (const b of life.blocks) {
      if (b.does !== 'food') continue
      const [from, to] = [k * DAY + (b.from + slip) * HOUR, k * DAY + (b.to + slip) * HOUR]
      if (to + LATE_MEAL <= t || from >= due.from) continue
      if (from > t || !d.lists[p.id].some((m) => m.to > from && rowOf(d, m)?.need === 'food')) due = { from, to }
    }
  }
  return due
}
/** A scene that is no meal takes nobody from a meal they have not had, and keeps nobody through its hours (they may come a
 *  little late to it). */
const fed = (sc: Scene, meal: Meal, t: number) => sc.need === 'food' || (meal.from > t && meal.to + LATE_MEAL / 2 >= t + SOON + sc.secs[1])
function cast(d: Desk, sc: Scene, p: Person, t: number, any = false, first?: string, near?: readonly Near[]): Person[] | null {
  const chance = dice(d.w.n).of(p.id).of(`with ${t} ${sc.id}`)
  const others = near
    ? near
        .map((o) => ({ o, k: o.dear + chance.in(0, 0.5) + 0 }))
        .filter(({ o }) => o.free && fed(sc, o.meal, t))
        .toSorted((a, b) => b.k - a.k)
        .map(({ o }) => o.q)
    : d.w.people
        .filter((q) => q !== p)
        .map((q) => ({ q, m: last(d, q.id), k: 0.35 + heart(d, p, q) + heart(d, q, p) + chance.in(0, 0.5) + (q.id === first ? 9 : 0) }))
        .filter(({ q, m }) => {
          if (rowOf(d, m)?.need === 'sleep' || rowOf(d, m)?.leads || holding(d, q, t) || (!any && aimOf(d, q, m.to)) || (any ? m.scene || arrives(m) > t || (!m.offer && !m.hides) : m.to > t + SOON))
            return false
          if (blockAt(d, q, Math.max(t, any ? t : m.to)).does === 'sleep') return false
          return q.id === first || fed(sc, mealAt(d, q, t), t)
        })
        .toSorted((a, b) => b.k - a.k)
        .map((q) => q.q)
  const all = sc.couple ? others.filter((q) => coupled(p, q)) : others
  const fill = (k: number, left: readonly Person[], own: boolean): Person[] | null => {
    if (k === sc.roles.length) return own ? null : []
    for (const q of own ? [p, ...left] : left) {
      if (!plays(q, sc.roles[k]) || barred(d, q).has(sc)) continue
      const rest = fill(
        k + 1,
        left.filter((o) => o !== q),
        own && q !== p,
      )
      if (rest) return [q, ...rest]
    }
    return null
  }
  return fill(0, all, true)
}
/** Where they can stand: round one spot that holds them all, or on free spots of one thing. The nearest first. */
function places(d: Desk, sc: Scene, who: readonly Person[], p: Person, t: number, sent = false): Part[][] {
  const n = who.length
  const land = landAt(d, t)
  const from = last(d, p.id).at
  const out: { parts: Part[]; k: number }[] = []
  const clear = (at: P) => land.free(at) && land.clear(at) && d.w.people.every((q) => who.includes(q) || tail(d.lists[q.id], t).every((m) => m.hides || far(m.at, at) > NEAR + 0.05))
  const seen = new Set<string>()
  // (`sent`: what must be is done also by who is out for the evening)
  const may = (q: Person, s: Site) => (sent ? belongs(d.w, q, sc, s, t) : goes(d, q, sc, s, t))
  for (const sort of sc.by) {
    if (INSIDE.has(sort)) continue
    for (const s of d.book.sorts.get(sort) ?? []) {
      if (s.many >= n && s.seat === undefined) {
        if (!who.some((q) => theirs(d, q, s, who)) || !who.every((q) => may(q, s)) || !open(d, who, s, t)) continue
        for (let k = 0; k < 8; k++) {
          const parts = round(sc, who, s, (k * Math.PI) / 4)
          if (!parts.every((q) => clear(q.at))) continue
          out.push({ parts, k: far(from, s.foot) })
          break
        }
      } else if (!seen.has(s.thing)) {
        seen.add(s.thing)
        const parts = apiece(d, sc, who, s.thing, t, may)
        if (parts) out.push({ parts, k: far(from, parts[0].at) })
      }
    }
  }
  return out.toSorted((a, b) => a.k - b.k).map((q) => q.parts)
}
/** `apart` from one another round a spot: in a ring to each other, in a row, all one way, one behind the other, or round the first. */
function round(sc: Scene, who: readonly Person[], s: Site, turn: number): Part[] {
  const n = who.length
  const yaw = s.yaw + turn
  return who.map((p, k): Part => {
    if (sc.face === 'one') {
      const by = (k - (n - 1) / 2) * sc.apart
      return { p, site: s, at: [s.foot[0] + Math.cos(yaw) * by, s.foot[1] - Math.sin(yaw) * by], yaw }
    }
    if (sc.face === 'file') {
      const on = ((n - 1) / 2 - k) * sc.apart
      return { p, site: s, at: [s.foot[0] + Math.sin(yaw) * on, s.foot[1] + Math.cos(yaw) * on], yaw }
    }
    if (sc.face === 'middle') {
      const b = yaw + (k * 2 * Math.PI) / (n - 1)
      return k ? { p, site: s, at: [s.foot[0] + Math.sin(b) * sc.apart, s.foot[1] + Math.cos(b) * sc.apart], yaw: b + Math.PI } : { p, site: s, at: s.foot, yaw }
    }
    const a = yaw + Math.PI + (k * 2 * Math.PI) / n
    const r = n > 1 ? sc.apart / 2 / Math.sin(Math.PI / n) : 0
    return { p, site: s, at: [s.foot[0] + Math.sin(a) * r, s.foot[1] + Math.cos(a) * r], yaw: a + Math.PI }
  })
}
/** A spot for each of one thing, near one another: where they are already, where their work is (who sells is behind the stall). */
function apiece(d: Desk, sc: Scene, who: readonly Person[], thing: string, t: number, may: (p: Person, s: Site) => boolean): Part[] | null {
  const all = d.book.things.get(thing)!.filter((s) => sc.by.includes(s.sort) && !INSIDE.has(s.sort))
  if (all.length < who.length) return null
  const left = [...all]
  const got: Site[] = []
  for (const [k, p] of who.entries()) {
    const fits = left.filter((s) => theirs(d, p, s, who) && may(p, s) && open(d, who, s, t))
    const life = sc.roles[k].life
    const works = (s: Site) => !!life && d.w.rows.offers.some((o) => o.life?.includes(life) && o.by.includes(s.sort))
    const best = (s: Site) => (works(s) ? 100 : 0) + (last(d, p.id).site === s.id ? 10 : 0) - (got.length ? far(got[0].foot, s.foot) : 0)
    if (!fits.length) return null
    const s = fits.reduce((a, b) => (best(b) > best(a) ? b : a))
    if (got.length && far(got[0].foot, s.foot) > Math.max(2.6, sc.apart * who.length)) return null
    left.splice(left.indexOf(s), 1)
    got.push(s)
  }
  const mid: P = [got.reduce((a, s) => a + s.foot[0], 0) / got.length, got.reduce((a, s) => a + s.foot[1], 0) / got.length]
  return who.map((p, k) => ({ p, site: got[k], at: got[k].foot, yaw: sc.face === 'each' && got[k].seat === undefined ? Math.atan2(mid[0] - got[k].foot[0], mid[1] - got[k].foot[1]) : got[k].yaw }))
}
/** When they must leave a place to be in bed at three at night: by the way home, and round what stands in it. */
const bedBy = (d: Desk, p: Person, at: P, t: number) => (Math.ceil(t / DAY - 3 / 24) + 3 / 24) * DAY - (1.5 * far(at, homeOf(d, p).foot)) / p.walk
/** Writes it for all of them, or for none. */
function together(d: Desk, sc: Scene, parts: readonly Part[], p: Person, t: number, any = false, because?: Because, goal?: Move['goal']): boolean {
  const chance = dice(d.w.n).of(p.id).of(`scene ${t} ${sc.id}`)
  const undo = parts.map((q) => ({ id: q.p.id, l: [...d.lists[q.p.id]], made: [...d.mind.made[q.p.id]] }))
  const ids = parts.map((q) => q.p.id)
  // (who begins it goes first; one who stands where another is to stand, before that one)
  const order = parts.map((q, k) => ({ ...q, k })).toSorted((a, b) => Number(b.p === p) - Number(a.p === p))
  let [first, all] = [Infinity, -Infinity]
  /** (no two of them say the same thing) */
  const said = new Set<string>()
  const back = () => {
    for (const u of undo) [d.lists[u.id], d.mind.made[u.id]] = [u.l, u.made]
    return false
  }
  for (let left = order; left.length;) {
    let went = false
    for (const q of left) {
      const s = q.site
      const m = fit(d, q.p, { ...aimAt(s), at: q.at, yaw: q.yaw, act: sc.roles[q.k].act, scene: sc.id, with: ids.filter((id) => id !== q.p.id), since: t, sign: signOf(d, q.p, t, sc.sign, sc.lines, said), why: sc.why, ...(goal && q.p === p ? { goal, ...told(q.p, because) } : told(q.p, (goal ? undefined : because) ?? whyOf(d, q.p, sc, t))) }, any || q.p === p ? t : Math.max(t, last(d, q.p.id).to)) // prettier-ignore
      if (!m) continue
      put(d, q.p.id, m, t)
      ;[first, all] = [Math.min(first, arrives(m)), Math.max(all, arrives(m))]
      left = left.filter((o) => o !== q)
      went = true
      break
    }
    if (went && all - first <= WAITS && (left.length || parts.every((q) => clear(d, sc, q.at, all)))) continue
    return back()
  }
  const bed = Math.min(...parts.map((q) => bedBy(d, q.p, q.at, t)))
  if (all + sc.secs[0] > bed) return back()
  const to = Math.min(bed, all + chance.in(...sc.secs))
  for (const id of ids) {
    const l = d.lists[id]
    l[l.length - 1] = { ...last(d, id), since: all }
    lasts(d, id, to)
    note(d, id, last(d, id))
    for (const o of ids) if (id < o) (d.mind.met[pair(id, o)] ??= []).push(t)
  }
  return true
}
/** How fast two carry a thing: the slower one's pace, under their share of it, one of them backwards. */
const haulPace = (sc: Scene, a: Person, b: Person) => Math.min(a.walk, b.walk) * paceWith(shareOf(sc.haul!.kg, joined(mightOf(a), mightOf(b)))) * HAUL.slow
/** Where two can carry a thing from, and where to: the first role at its spot, the other `apart` behind along the way they
 *  will go, the thing between them. The nearest first; `toward` a place, what brings them nearest to it. */
function hauls(d: Desk, sc: Scene, who: readonly Person[], p: Person, t: number, toward?: Site): Part[][] {
  // (what the two of them cannot lift is left where it is)
  if (who.length !== 2 || loadOf(shareOf(sc.haul!.kg, joined(mightOf(who[0]), mightOf(who[1])))) === 'no') return []
  if (looseOf(d.w, sc)) return moves(d, sc, who, t)
  const land = landAt(d, t)
  const from = last(d, p.id).at
  const clear = (at: P) => land.free(at) && land.clear(at) && d.w.people.every((q) => who.includes(q) || tail(d.lists[q.id], t).every((m) => m.hides || far(m.at, at) > NEAR + 0.05))
  // (the way round whatever stands between them is walked within the time the scene may take)
  const [pace, most] = [haulPace(sc, who[0], who[1]), sc.secs[1] - HAUL.lift - HAUL.down]
  // (both are at the spot it stands at, and both at the one it comes to)
  const spot = (s: Site) => !INSIDE.has(s.sort) && s.seat === undefined && s.many >= 2 && (s.of === undefined || theirs(d, p, s, who)) && who.every((q) => goes(d, q, sc, s, t)) && open(d, who, s, t)
  const ends = sc.haul!.to.flatMap((sort) => d.book.sorts.get(sort) ?? []).filter(spot)
  const out: { parts: Part[]; k: number }[] = []
  for (const a of sc.by.flatMap((sort) => d.book.sorts.get(sort) ?? []).filter(spot)) {
    const goal = toward ? toward.foot : a.foot
    for (const b of ends.toSorted((x, y) => far(goal, x.foot) - far(goal, y.foot))) {
      const long = far(a.foot, b.foot)
      if (toward && (long > HAUL.far[1] || far(goal, b.foot) > far(goal, a.foot) - HAUL.far[0] / 2)) continue
      if (b.thing === a.thing || long < HAUL.far[0]) continue
      if (long > HAUL.far[1]) break
      const way = land.way(a.foot, b.foot)
      if (!way || track(way, pace).secs > most) continue
      const yaw = Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1])
      const behind = (by: number): P => [a.foot[0] - Math.sin(yaw) * by, a.foot[1] - Math.cos(yaw) * by]
      // (the thing lies between them, and the one behind walks it straight to where the first one stood)
      if (![0, 0.5, 1].every((k) => clear(behind(k * sc.apart))) || land.way(behind(sc.apart), a.foot)?.length !== 2) continue
      out.push({ parts: [{ p: who[0], site: a, at: a.foot, yaw: yaw + Math.PI, to: b, way }, { p: who[1], site: a, at: behind(sc.apart), yaw, to: b, way }], k: far(from, a.foot) + (toward ? far(goal, b.foot) : long / 4) }) // prettier-ignore
      break
    }
  }
  return out.toSorted((x, y) => x.k - y.k).map((q) => q.parts)
}
/** The same for a thing of the place that stays where it is put (loose.ts): from the stand it is at, when nobody sits on it, to
 *  another, or back to its own. */
function moves(d: Desk, sc: Scene, who: readonly Person[], t: number): Part[][] {
  const { what, back } = sc.haul!
  const thing = d.w.loose!.find((q) => q.what === what)
  if (!thing) return []
  const [now, then] = [thingAtStand(d, what, t), thingAtStand(d, what, Infinity)]
  const own = thing.stands[0]
  if (now.busy || then.busy || now.at !== then.at || (now.at === own) === !!back) return []
  if (d.w.sites.some((s) => s.on === now.at && !open(d, who, s, t))) return []
  const a = d.book.sites.get(now.at)!
  const free = (at: P) => landAt(d, t).clear(at) && d.w.people.every((q) => who.includes(q) || tail(d.lists[q.id], t).every((m) => m.hides || far(m.at, at) > NEAR + 0.05))
  const ends = endsOf(a, sc.apart)
  if (!ends.every(free)) return []
  const to = back ? [own] : thing.stands.filter((id) => id !== own)
  return carried(
    d,
    sc,
    who,
    [
      { f: ends[0], b: ends[1], end: 0 },
      { f: ends[1], b: ends[0], end: 1 },
    ],
    to.map((id) => d.book.sites.get(id)!),
    a,
    t,
  )
}
/** Two at the ends of a thing (`from`: who walks ahead, who is behind, and at which of its ends the first is: 0 is +x) to one of
 *  those stands, the shortest way first. The last of it is along the thing as it will stand, so that each is at an end of it. */
function carried(d: Desk, sc: Scene, who: readonly Person[], from: readonly { f: P; b: P; end: number }[], to: readonly Site[], at: Site | null, t: number): Part[][] {
  const land = landAt(d, t, true)
  const hard = hardAt(d, t)
  const pace = haulPace(sc, who[0], who[1])
  const most = sc.secs[1] - HAUL.lift - HAUL.down
  const out: { parts: Part[]; k: number }[] = []
  for (const s of to)
    for (const { f, b, end: k } of from) {
      const [end, near] = [endsOf(s, sc.apart)[k], endsOf(s, sc.apart)[1 - k]]
      if (![end, near].every((q) => land.clear(q))) continue
      const all = turning(land, hard, d.w.pond, b, f, near, end)
      if (!all) continue
      const long = track(all, pace).secs
      if (long > most) continue
      const yaw = Math.atan2(f[0] - b[0], f[1] - b[1])
      out.push({ parts: [{ p: who[0], site: at ?? s, at: f, yaw: yaw + Math.PI, to: s, way: all }, { p: who[1], site: at ?? s, at: b, yaw, to: s, way: all }], k: long }) // prettier-ignore
    }
  return out.toSorted((x, y) => x.k - y.k).map((q) => q.parts)
}
/** The loose thing they were stopped with: who walks ahead with it, who behind, and that move. */
function holding(d: Desk, p: Person, t: number) {
  for (const { what } of d.w.loose ?? []) {
    const { cut: was } = thingAtStand(d, what, t)
    if (was && (was.who === p.id || was.m.with!.includes(p.id))) return { m: was.m, who: [was.who, was.m.with![0]].map((id) => byId(d.w.people, id)!) }
  }
  return null
}
/** Stopped with a thing in their hands, the two take it up again as soon as both are free, before all else: to where they were
 *  going, or to any stand of it there is a way to. */
function goesOn(d: Desk, p: Person, t: number): boolean {
  const has = holding(d, p, t)
  if (!has || t - has.m.to > DROPS) return false
  const { m, who } = has
  const free = Math.max(...who.map((q) => last(d, q.id).to))
  if (free <= t + 1e-6) {
    const sc = d.book.scenes.get(m.scene!)!
    const [f, b] = who.map((q) => last(d, q.id).at)
    const all = d.w.loose!.find((q) => q.what === m.sets!.what)!.stands.map((id) => d.book.sites.get(id)!)
    const site = d.book.sites.get(m.site!)!
    const ends = endsOf(site, sc.apart)
    const end = far(m.at, ends[0]) < far(m.at, ends[1]) ? 0 : 1
    const goes = (parts: readonly Part[]) => haul(d, sc, parts, p, t, told(p, m.because).because, m.goal)
    const to = (l: readonly Site[]) => carried(d, sc, who, [{ f, b, end }], l, null, t).some(goes)
    // (the rest of the way they were on, if they stand where they were stopped and nothing came to stand in it)
    const of = d.lists[who[1].id].find((q) => q.scene === m.scene && q.since === m.since && q.from === m.from)
    const ways = of ? [rest(m), rest(of)] : []
    const same = ways.length > 0 && [f, b].every((q, k) => far(q, ways[k][0]) < 0.05 && ways[k].length > 1 && clears(ways[k], hardAt(d, t), d.w.pond))
    const yaw = Math.atan2(f[0] - b[0], f[1] - b[1])
    if (same && goes([f, b].map((at, k): Part => ({ p: who[k], site, at, yaw: k ? yaw : yaw + Math.PI, to: site, way: ways[k] })))) return true
    if (to(all.filter((s) => s.id === m.site)) || to(all.filter((s) => s.id !== m.site))) return true
  }
  // (the first who is free waits for the other)
  stays(d, p, t, free > t + 1e-6 ? free : undefined)
  return true
}
/** The same sign without what was said: it was said once, when they began. */
const silent = (sign: Move['sign']): Move['sign'] => {
  if (!sign?.line) return sign
  const { line: _, ...rest } = sign
  return rest
}
/** Two come to a thing, lift it and carry it to its place: the scene at its first spot, and then for each a second move of
 *  it with the way. The thing leads: both walk its way at one pace, the weaker one's under their share, one end ahead. */
function haul(d: Desk, sc: Scene, parts: readonly Part[], p: Person, t: number, because?: Because, goal?: Move['goal']): boolean {
  const ids = parts.map((q) => q.p.id)
  const undo = { lists: ids.map((id) => [...d.lists[id]]), made: ids.map((id) => d.mind.made[id].map((q): Made => [...q])), notes: d.notes.length, met: [...(d.mind.met[pair(ids[0], ids[1])] ?? [])] }
  if (!together(d, sc, parts, p, t, false, because, goal)) return false
  const [f, b] = parts
  const since = last(d, f.p.id).since!
  const up = since + HAUL.lift
  const [site, way] = [f.to!, f.way!]
  const walk = haulPace(sc, f.p, b.p)
  const ways = [way, b.way === way ? [b.at, ...short(way, sc.apart)] : b.way!]
  // (one of them has the shorter way round a corner, and goes it as long as the other)
  const secs = looseOf(d.w, sc) ? Math.max(...ways.map((q) => track(q, walk).secs)) : 0
  const [x, y] = way.slice(-2)
  const head = Math.atan2(y[0] - x[0], y[1] - x[1])
  const moves = parts.map((q, k): Move => {
    const was = last(d, q.p.id)
    const at = ways[k][ways[k].length - 1]
    return {
      from: up,
      to: up,
      way: ways[k],
      walk: paceFor(ways[k], walk, secs),
      ...aimAt(site),
      at,
      yaw: k ? head : head + Math.PI,
      act: was.act,
      scene: sc.id,
      with: was.with,
      since,
      sign: silent(was.sign),
      why: sc.why,
      ...told(q.p, was.because),
      ...(was.goal && { goal: was.goal }),
      ...(looseOf(d.w, sc) && !k ? { sets: { what: sc.haul!.what } } : {}),
    }
  })
  ids.forEach((id) => lasts(d, id, up))
  // (the one in front first: the other one's way begins where they stood, and is free once they are off it)
  if (ways[1].length > 1 && moves.every((m, k) => meets(d, ids[k], m, t) === 'none' && (put(d, ids[k], m, t), true))) {
    const to = Math.max(...moves.map(arrives)) + HAUL.down
    ids.forEach((id) => lasts(d, id, to))
    return true
  }
  ids.forEach((id, k) => ([d.lists[id], d.mind.made[id]] = [undo.lists[k], undo.made[k]]))
  d.notes.length = undo.notes
  d.mind.met[pair(ids[0], ids[1])] = undo.met
  return false
}
/** A scene that must come (a wish given, something that happened): with whoever there is. */
function owed(d: Desk, p: Person, t: number): boolean {
  for (const q of d.mind.due) {
    if (q.who !== p.id || q.done !== undefined || q.t > t || q.t < t - DAY || (rainAt(d, t) && !q.wet)) continue
    const sc = d.book.scenes.get(q.scene)
    const who = sc && cast(d, sc, p, t, true, q.with)
    if (!who) continue
    // (what happened then, or the wish that was given then)
    const came = d.mind.told.findLast(
      (o) => (o.t === q.t || o.shut === q.t) && [...byId(d.w.rows.events, o.event)!.brings.map((b) => b.scene), byId(d.w.rows.events, o.event)!.asks?.scene].includes(q.scene),
    )
    const because: Because = { by: 'event', ...(came ? { of: came.event } : {}) }
    for (const parts of places(d, sc, who, p, t, true).slice(0, 4))
      if (together(d, sc, parts, p, t, true, because)) {
        q.done = t
        return true
      }
  }
  return false
}

// ── the next move ──

/** Rows of one habit, or of one act, have one clock between them. */
const clockOf = (o: Offer) => o.only?.join() ?? o.act
/** What one can ever do here (who they are, their life, the month), with what does not change: how much they like it, and
 *  where it can be done: what is done at home is done where they live, also when that is past the road's end. */
type Can = { o: Offer; weight: number; liked: number; /** the two without their tags */ by: number; spots: Site[] }
/** `all`: what needs choose from; `clocks`: what comes by a clock, each clock's rows; `rare`: for the one throw a day. */
type Cans = { all: Can[]; clocks: Map<string, Can[]>; rare: Can[] }
/** Whether it can ever be theirs here: for who they are, their life, what they lift, and the month. */
const fits = (d: Desk, p: Person, o: Offer) =>
  !barred(d, p).has(o) && plays(p, { who: o.who }) && lifts(p, o) && !(o.life && !o.life.includes(p.life)) && (!o.months || d.w.month === undefined || o.months.includes(d.w.month))
/** Where an offer can be done: what is done at home is done where they live (`own`), also when that is past the road's end. */
const spotsOf = (d: Desk, o: Offer, own: Site): Site[] => o.by.flatMap((q) => (q === 'home' ? [own] : (d.book.sorts.get(q) ?? []).filter((s) => !o.rooms || s.of !== undefined)))
function canOf(d: Desk, p: Person): Cans {
  let l = d.book.cans.get(p.id)
  if (!l) {
    const own = homeOf(d, p)
    const cans = d.w.rows.offers
      .filter((o) => fits(d, p, o))
      .map((o): Can => {
        const [w, k] = [weight(d, p, o.id, o.need), liked(p, o)]
        const all = drawn(p, o.tags, w * k)
        // (whom their tags say nothing of: just as it was)
        return { o, ...(all === w * k ? { weight: w, liked: k } : { weight: all, liked: 1 }), by: w * k, spots: spotsOf(d, o, own) }
      })
    l = { all: cans.filter((c) => !c.o.every && c.o.odds === undefined && !d.book.led.has(c.o.id)), clocks: new Map(), rare: cans.filter((c) => c.o.odds !== undefined) }
    for (const c of cans) if (c.o.every) l.clocks.set(clockOf(c.o), [...(l.clocks.get(clockOf(c.o)) ?? []), c])
    d.book.cans.set(p.id, l)
  }
  return l
}
/** How much more or less one chooses a thing for what they are like: it does not change. */
function weightOf(d: Desk, p: Person, id: string, need: Need): number {
  const key = `${p.id} ${id}`
  let k = d.book.weights.get(key)
  if (k === undefined) d.book.weights.set(key, (k = weight(d, p, id, need)))
  return k
}
/** Another one, as a scene's beginner sees them at a moment: how dear (both ways, and theirs alone), and whether they are free soon. */
const NO_MEAL: Meal = { from: 0, to: 0 }
type Near = { q: Person; m: Move; dear: number; heart: number; free: boolean; meal: Meal }
const nearOf = (d: Desk, p: Person, t: number): Near[] =>
  d.w.people
    .filter((q) => q !== p)
    .map((q) => {
      const m = last(d, q.id)
      const heart_ = heart(d, p, q)
      // (what follows what they are at comes first, and what they are at for a purpose)
      // (who is out for the evening is left there by whoever is not)
      const out = outOf(d, q, t)
      const free =
        !((out?.on && outOf(d, p, t)?.a !== out.a) || rowOf(d, m)?.need === 'sleep' || rowOf(d, m)?.leads || m.to > t + SOON || aimOf(d, q, m.to) || holding(d, q, t)) &&
        blockAt(d, q, Math.max(t, m.to)).does !== 'sleep'
      return { q, m, dear: 0.35 + heart_ + heart(d, q, p), heart: heart_, free, meal: free ? mealAt(d, q, t) : NO_MEAL }
    })
/** Keeps the best few, in the order a sort of them all would give: the first of two alike stays first. */
function keep<T extends { k: number }>(best: T[], q: T, most: number) {
  if (best.length === most && !(q.k > best[most - 1].k)) return
  let i = best.length
  while (i > 0 && best[i - 1].k < q.k) i--
  best.splice(i, 0, q)
  if (best.length > most) best.pop()
}

/** The clocks that are due, what has a place before what is done on the spot, and the longest due first. Each goes on from when
 *  they last did it; the first time is thrown for each of them, from the morning on. */
function due(d: Desk, p: Person, t: number): Can[][] {
  const { clocks } = canOf(d, p)
  if (!clocks.size) return []
  const [l, was] = [d.lists[p.id], new Map<string, Move>()]
  // (no further back than every list goes, however many calls wrote it: whatever was longer ago is due)
  for (let k = l.length - 1; k >= 0 && was.size < clocks.size && l[k].to > t - BACK; k--) {
    const o = l[k].offer ? d.book.offers.get(l[k].offer!) : undefined
    if (o?.every && !was.has(clockOf(o)) && arrives(l[k]) < l[k].to) was.set(clockOf(o), l[k])
  }
  const chance = dice(d.w.n).of(p.id).of('clock')
  return [...clocks]
    .map(([id, cans]) => {
      const [m, [from, to]] = [was.get(id), cans[0].o.every!]
      return { cans, at: m ? m.to + chance.of(id).of(String(m.from)).in(from, to) * HOUR : (FIRST + chance.of(id).in(0, to)) * HOUR }
    })
    .filter((q) => q.at <= t)
    .toSorted((a, b) => Number(!!a.cans[0].o.here) - Number(!!b.cans[0].o.here) || a.at - b.at)
    .map((q) => q.cans)
}
/** The rare thing of a day, when its hour has come: one throw for each of them and each day, however many rows there are. */
function rare(d: Desk, p: Person, t: number): Can[] {
  const cans = canOf(d, p).rare
  if (!cans.length) return []
  const day = Math.floor(t / DAY)
  const chance = dice(d.w.n).of(p.id).of('rare').of(day)
  if (!chance.yes(rareOf(p.tags ?? {})) || t < day * DAY + chance.in(...RARE) * HOUR) return []
  if (d.lists[p.id].some((m) => m.from >= day * DAY && m.offer && d.book.offers.get(m.offer)?.odds !== undefined)) return []
  // (one of them by its odds, and where it cannot be, the next)
  const left = [...cans]
  const out: Can[] = []
  while (left.length) out.push(...left.splice(left.indexOf(chance.pick(left, left.map((c) => c.o.odds! * c.weight * c.liked))), 1)) // prettier-ignore
  return out
}

/** To a toilet, or home to their own: to the one they are in the soonest, by the way there and by how long it is taken. Days are
 *  written ahead, so it is known when who is inside comes out: where that is soon they wait beside its door, one at a time,
 *  and else they go to the next. */
function relieve(d: Desk, p: Person, c: Can, t: number, secs: (there: number) => number, because: Because): boolean {
  const l = d.lists[p.id]
  const was = last(d, p.id)
  const waits = (m: Move) => !!m.offer && !!d.book.offers.get(m.offer)?.by.includes('wait')
  /** the door they wait at already, and since when */
  const door = waits(was) ? d.book.sites.get(was.site!) : undefined
  // (each time another way to wait, of those that are theirs; and the same one until the door opens)
  const ways = d.w.rows.offers.filter((o) => o.by.includes('wait') && fits(d, p, o))
  const wait = door ? d.book.offers.get(was.offer!) : ways.length ? dice(d.w.n).of(p.id).of(`waits ${t}`).pick(ways) : undefined
  // (so long after the last time that it is urgent, they hurry)
  const before = l.findLast((m) => m.offer && !!d.book.offers.get(m.offer)?.by.includes('toilet') && arrives(m) < m.to)
  const quick = before && t - before.to > (c.o.every?.[1] ?? Infinity) * HOUR ? HURRY : 1
  let since = t
  for (let k = l.length - 1; door && l[k]?.site === door.id; k--) since = arrives(l[k])
  // (at bedtime only where they are home again in time, however long it takes, with what must follow it; whoever waits at its
  //  door was in time as they came, and goes in)
  const then = c.o.leads && d.book.offers.get(c.o.leads.offer)
  const whole = c.o.secs[1] + (then ? LATE + then.secs[1] : 0)
  const late = (s: Site, k: number) => !ofDoor(door, s) && blockAt(d, p, t).does === 'sleep' && k + whole > bedBy(d, p, s.foot, t)
  const others = d.w.people.filter((q) => q !== p)
  const all = c.spots.flatMap((s) => {
    if (!theirs(d, p, s) || !belongs(d.w, p, c.o, s, t)) return []
    const free = open(d, [p], s, t)
    const out = Math.max(t, ...others.flatMap((q) => tail(d.lists[q.id], t).flatMap((m) => (m.site === s.id ? [m.to] : []))))
    // (who waits there goes in first)
    if ((!free && out === t) || (!ofDoor(door, s) && others.some((q) => waits(last(d, q.id)) && ofDoor(d.book.sites.get(last(d, q.id).site!), s)))) return []
    const there = t + far(was.at, s.foot) / (p.walk * quick)
    return late(s, Math.max(there, out)) ? [] : [{ s, free, there, out, k: Math.max(there, out) }]
  })
  for (const { s, free, there, out } of all.toSorted((a, b) => a.k - b.k)) {
    if (free && does(d, p, c.o, s, t, secs, because, undefined, quick)) return true
    // (a moment after the other one, who sets off first)
    const to = out + 0.5
    if (free || !wait || (door ? to - since > QUEUE.most : to - there > QUEUE.soon)) continue
    const spots = ofDoor(door, s) ? [door!] : (d.book.sorts.get('wait') ?? []).filter((q) => ofDoor(q, s) && open(d, [p], q, t))
    if (spots.some((q) => does(d, p, wait, q, t, (at) => Math.max(0.5, to - at), because, undefined, quick))) return true
  }
  return false
}

/** What they are at for a purpose, read from their own list alone: the goal they chose last, when, and its next step (the same
 *  again when they were stopped in it). Past its hours only what is still in their hands is put back. Null: there is none. */
function aimOf(d: Desk, p: Person, t: number): { g: Goal; step: number; since: number } | null {
  if (!d.w.rows.goals?.length) return null
  const l = d.lists[p.id]
  let k = l.length - 1
  while (k >= 0 && !l[k].goal) if (l[k--].to < t - DAY) return null
  const m = l[k]
  const g = byId(d.w.rows.goals, m?.goal!.id)
  if (!g) return null
  const { since } = m.goal!
  let step = m.goal!.step + (isDone(d, l, k) ? 1 : 0)
  const over = (t - since) / HOUR - g.within
  if (over > 0) step = g.steps.findIndex((s, j) => j >= step && s.part === 'back')
  const next = g.steps[step]
  if (!next || over > PUTS) return null
  const { takes } = d.book.offers.get(next.does) ?? {}
  // (what is to be put back is not in the hands any more)
  return next.part === 'back' && takes && holds(d, p) !== takes ? null : { g, step, since }
}
/** Whether a move of a list was done, and not stopped on its way or in its middle. */
function isDone(d: Desk, l: readonly Move[], k: number): boolean {
  const [m, next] = [l[k], l[k + 1] as Move | undefined]
  const sc = m.scene ? d.book.scenes.get(m.scene) : undefined
  if (sc?.haul) return m.from > (m.since ?? Infinity) && arrives(m) < m.to
  if (sc) return m.to - Math.max(arrives(m), m.since ?? 0) > sc.secs[0] - 0.01
  return arrives(m) < m.to && !(next && !next.offer && !next.scene)
}

/** A couple goes home from a party together: a walk of two, from near its door the way to theirs. Who is ready first waits a little. */
function homeward(d: Desk, p: Person, t: number, a: Area): boolean {
  const dear = dearOf(d, p)
  const was = dear && last(d, dear.id)
  if (!dear || !was || areaOf(d.w, d.book.sites.get(was.site!)) !== a) return false
  for (const sc of d.w.rows.scenes) {
    if (!sc.couple || !sc.haul || barred(d, p).has(sc) || !timely(d, sc, t)) continue
    const who = cast(d, sc, p, t, false, dear.id)
    if (who && hauls(d, sc, who, p, t, homeOf(d, p)).slice(0, 3).some((parts) => haul(d, sc, parts, p, t))) return true // prettier-ignore
  }
  if (was.to <= t + 1e-6 || was.to > t + LATE_OUT || t - endOf(d, p.id) > LATE_OUT) return false
  stays(d, p, t, was.to)
  return true
}

type Want = { k: number; go: () => boolean }
/** Takes them in order; now and then the second best first. */
const tryAll = (l: Want[], most: number, swap: boolean): boolean => {
  const best = l.toSorted((a, b) => b.k - a.k).slice(0, most)
  if (swap && best.length > 1) [best[0], best[1]] = [best[1], best[0]]
  return best.some((q) => q.go())
}
function next(d: Desk, p: Person, t: number) {
  if (goesOn(d, p, t)) return
  // (whom they did something with is at it for a purpose, and as free as they are now: that one's next step comes first)
  for (const q of aimOf(d, p, t) ? [] : (last(d, p.id).with ?? [])) {
    const other = byId(d.w.people, q)!
    const aim = last(d, q).to <= t + 1e-6 ? aimOf(d, other, t) : null
    if (!aim || !d.book.scenes.has(aim.g.steps[aim.step].does)) continue
    next(d, other, t)
    if (last(d, p.id).to > t + 1e-6) return
  }
  const chance = dice(d.w.n).of(p.id).of(String(t))
  const now = blockAt(d, p, t)
  const meal = mealAt(d, p, t)
  const rain = rainAt(d, t)
  const at = last(d, p.id).at
  const own = homeOf(d, p)
  /** until the block is over, and what has begun is finished */
  const part = (secs: readonly [number, number]) => {
    const long = chance.in(...secs)
    return (there: number) => Math.min(long, Math.max(FINISH, now.to - there + FINISH))
  }
  const spots = (o: Offer) => spotsOf(d, o, own)

  /** at the nearest free place, or on the spot. `only`: of those */
  const anywhere = (c: Can, because: Because, only?: (s: Site) => boolean, goal?: Move['goal']): boolean => {
    if (!may(d, p, c.o, t, true)) return false
    const secs = part(c.o.secs)
    if (c.o.by.includes('toilet')) return relieve(d, p, c, t, secs, because)
    if (c.o.here) return onSpot(d, p, c.o, t, secs(t), because)
    const near = c.spots.filter((s) => (!only || only(s)) && !(rain && c.o.dry && !s.roof) && theirs(d, p, s) && (only ? belongs(d.w, p, c.o, s, t) : goes(d, p, c.o, s, t)) && open(d, [p], s, t))
    return near.toSorted((a, b) => far(at, a.foot) - far(at, b.foot)).slice(0, 3).some((s) => does(d, p, c.o, s, t, secs, because, goal)) // prettier-ignore
  }
  // what follows at once what they have just done (what is done at home is told and not seen, and so is what follows it)
  const was = last(d, p.id)
  const after = rowOf(d, was)
  const from = d.book.sites.get(was.site!)
  if (after?.leads && arrives(was) < was.to && from?.sort !== 'home' && dice(d.w.n).of(p.id).of(`leads ${was.from}`).yes(after.leads.odds)) {
    const o = d.book.offers.get(after.leads.offer)
    if (o && !barred(d, p).has(o)) {
      const near = follows(d.w, p, was, o)
      if (anywhere({ o, weight: 1, liked: 1, by: 1, spots: spots(o) }, byClock(p, o), (s) => near.includes(s))) return
      // (somebody is in the way there: a moment more where they are, and again; longer when they only pass)
      const late = t - endOf(d, p.id)
      if (near.length && (late < LATE || (late < PASSES && reached(d.w, d.lists, landAt(d, t), p, was, o, t).length))) return stays(d, p, t)
    }
  }

  if (now.does === 'sleep') {
    // (nobody goes to bed when it is time for the toilet)
    if (after?.need !== 'sleep' && due(d, p, t).some((l) => l.some((c) => c.o.by.includes('toilet') && anywhere(c, byClock(p, c.o))))) return
    const l = d.w.rows.offers.filter((o) => o.need === 'sleep' && spots(o).includes(own) && may(d, p, o, t))
    const bed = l.length ? l.reduce((a, b) => (b.gives * b.secs[1] > a.gives * a.secs[1] ? b : a)) : undefined
    if (bed ? does(d, p, bed, own, t, (there) => Math.max(5, now.to - there)) : shelters(d, p, t, (there) => Math.max(5, now.to - there), false)) return
    return stays(d, p, t)
  }
  if (owed(d, p, t)) return
  // what everybody does now and then, by the clock: one at a time, and what takes them somewhere not from a meal
  if (!(after && 'here' in after && after.here))
    for (const cans of due(d, p, t)) {
      const mood = moodOf(d, p, Math.floor(t / DAY))
      if (cans.filter((c) => c.o.here || meal.from > t).toSorted((a, b) => b.weight * b.liked * mood(b.o.id) - a.weight * a.liked * mood(a.o.id)).some((c) => anywhere(c, byClock(p, c.o)))) return // prettier-ignore
    }
  if (meal.from > t && rare(d, p, t).some((c) => anywhere(c, { by: 'rare' }))) return
  // what they are at for a purpose: its next step, before anything they need but a meal
  const aim = aimOf(d, p, t)
  /** one step of a goal: alone at the nearest place, or with somebody who has no other purpose now */
  const steps = (g: Goal, step: number, since: number): boolean => {
    const [does, goal, because] = [g.steps[step].does, { id: g.id, step, since }, { by: 'goal', of: g.id } as const]
    const o = d.book.offers.get(does)
    if (o) return timely(d, o, t) && anywhere({ o, weight: 1, liked: 1, by: 1, spots: spots(o) }, because, undefined, goal)
    const sc = d.book.scenes.get(does)
    if (!sc || !timely(d, sc, t) || !fed(sc, meal, t)) return false
    // (with whom they did the step before, if they can)
    const mate = step ? d.lists[p.id].findLast((m) => m.goal?.since === since && m.with)?.with![0] : undefined
    const who = cast(d, sc, p, t, false, mate, mate ? undefined : nearOf(d, p, t))
    if (!who) return false
    if (sc.haul)
      return (
        !rain &&
        hauls(d, sc, who, p, t)
          .slice(0, 2)
          .some((parts) => haul(d, sc, parts, p, t, because, goal))
      )
    // (what was carried there is what they sit on)
    const brought = g.steps.some((s) => d.book.scenes.get(s.does)?.haul)
    return places(d, sc, who, p, t).filter((q) => (!rain || covered(q[0].site)) && (!brought || q[0].site.on)).slice(0, 2).some((parts) => together(d, sc, parts, p, t, false, because, goal)) // prettier-ignore
  }
  if (aim && meal.from > t && steps(aim.g, aim.step, aim.since)) return
  const [needs, ago] = [needsOf(d, p, t), lately(d, p, t)]
  // what they were at before something came between
  const back = d.mind.back[p.id]
  const waits = back && back.used === undefined && back.after > t
  if (back && back.used === undefined && back.after <= t) {
    d.mind.back[p.id] = { ...back, used: t }
    const [o, s] = [d.book.offers.get(back.offer)!, d.book.sites.get(back.site)!]
    if (
      back.secs > 4 &&
      back.after > t - HOUR &&
      may(d, p, o, t, s.roof) &&
      open(d, [p], s, t) &&
      goes(d, p, o, s, t) &&
      does(d, p, o, s, t, (there) => Math.min(back.secs, Math.max(FINISH, now.to - there + FINISH)))
    )
      return
  }
  const had = new Map<string, boolean>()
  const free = (s: Site) => {
    if (!had.has(s.id)) had.set(s.id, theirs(d, p, s) && open(d, [p], s, t))
    return had.get(s.id)!
  }
  // (things that are let go are looked after sooner, and what is well kept later: but nobody mends all day)
  const mood = moodOf(d, p, Math.floor(t / DAY))
  const cares = caresAt(d, t)
  const full = fullOf(d, p, t)
  const tired = cares && tended(d, p, t) > CARE.most ? CARE.tired : 1
  const eager = (o: Offer, s: Site) => (cares && o.care ? keen(cares[thingAt(d.w, s.id) ?? ''] ?? 0) * tired : 1)
  // (only the best few are tried, so only they are kept: in the order a sort of them all would give)
  let held: string | undefined | null = null
  const alone = (which: (o: Offer) => boolean, most: number, where: (o: Offer, s: Site) => boolean = () => true): Want[] => {
    const best: { k: number; o: Offer; s: Site }[] = []
    for (const c of canOf(d, p).all) {
      const o = c.o
      if (!which(o) || !timely(d, o, t) || (sways(o) && !tipsy(d, p, t))) continue
      if (o.takes && (held === null ? (held = holds(d, p)) : held) !== o.takes) continue
      const k = (needs[o.need] ** 2 + 0.01) * fresh(ago, t, o.id, o.act) * (now.does === o.need ? 4 : 1) * c.weight * c.liked * mood(o.id) * sated(full, o, c.by, c.weight * c.liked)
      for (const s of c.spots) {
        const inside = INSIDE.has(s.sort)
        // (the night is slept when it comes)
        if ((o.need === 'sleep' && inside && o.secs[0] >= HOUR * 2) || (rain && (s.roof ? o.wet : o.dry)) || !where(o, s) || !free(s) || !goes(d, p, o, s, t)) continue
        const wet = rain ? (inside || o.roof || o.wet || covered(s) ? 3 : 0.1) : 1
        keep(best, { k: (k * draws(d, p, o, s, t) * wet * eager(o, s) * (inside && !rain && now.does !== o.need ? UNSEEN : 1)) / (1 + far(at, s.foot) / 30), o, s }, most)
      }
    }
    const sent = (o: Offer, s: Site) => ({ rain: !!rain && (INSIDE.has(s.sort) || !!s.roof || !!o.roof || !!o.wet), care: !!o.care && (cares?.[thingAt(d.w, s.id) ?? ''] ?? 0) > LEFT })
    return best.map(({ k, o, s }) => ({ k, go: () => does(d, p, o, s, t, part(o.secs), whyOf(d, p, o, t, sent(o, s))) }))
  }
  // (the others, as they are now: asked once, for all the scenes)
  let near: Near[] | null = null
  /** at most so much more for where it is */
  const lure = (sc: Scene) => (d.w.areas?.some(isOut) ? OUT.own * Math.max(1, OUT.pull * tasteOf(p.tags ?? {}, OUT.likes)) * (p.couple ? CLOSER : 1) : 1) * (sc.couple ? CLOSER : 1)
  /** `beside`: what one alone would do; a scene that cannot be among the best `most` of them all is not looked into */
  const scenes = (which: (s: Scene) => boolean, beside: readonly Want[], most: number): Want[] => {
    const least = beside.length >= most ? beside[most - 1].k : -Infinity
    return d.w.rows.scenes.flatMap((sc) => {
      if (!sc.odds || d.book.led.has(sc.id) || barred(d, p).has(sc) || !which(sc) || !timely(d, sc, t) || !fed(sc, meal, t) || (sways(sc) && !tipsy(d, p, t))) return []
      const [ago_, by] = [Math.min(1, 0.05 + (t - (ago.get(sc.id) ?? t - DAY)) / HOUR / 6), weightOf(d, p, sc.id, sc.need)]
      const like = drawn(p, sc.tags, by)
      const all = like * sated(full, sc, by, like)
      // (with the best of friends and at no distance it would be this much, and a little for the rounding)
      if ((needs[sc.need] ** 2 + 0.01) * sc.odds * 1.7 * ago_ * (now.does === sc.need ? 4 : 1) * all * mood(sc.id) * lure(sc) * 1.000001 < least) return []
      near ??= nearOf(d, p, t)
      const who = cast(d, sc, p, t, false, undefined, near)
      if (!who) return []
      const hearts = who.reduce((a, q) => a + (q === p ? 0 : near!.find((o) => o.q === q)!.heart), 0) / Math.max(1, who.length - 1)
      const k = (needs[sc.need] ** 2 + 0.01) * sc.odds * (0.7 + hearts) * ago_ * (now.does === sc.need ? 4 : 1) * all * mood(sc.id)
      return (sc.haul ? hauls(d, sc, who, p, t) : places(d, sc, who, p, t))
        .filter((q) => !rain || covered(q[0].site))
        .flatMap((parts) => ((by) => (by ? [{ parts, by }] : []))(draws(d, p, sc, parts[0].site, t) * nearer(d, sc, who, parts[0].site, t)))
        .slice(0, 2)
        .map(({ parts, by }): Want => ({ k: (k * by) / (1 + far(at, parts[0].at) / 30), go: () => (sc.haul ? haul(d, sc, parts, p, t) : together(d, sc, parts, p, t)) }))
    })
  }
  const swap = chance.yes(0.3)
  // out for the evening: one thing after another there; and home when it is over, or when there is nothing for them there
  const out = outOf(d, p, t)
  if (out && meal.from > t && (out.on || areaOf(d.w, from) === out.a)) {
    const there = out.on
      ? alone(
          () => true,
          5,
          (_, s) => areaOf(d.w, s) === out.a,
        )
      : []
    if (out.on && tryAll([...there, ...scenes(() => true, there, 5)], 5, swap)) return
    if (!rain && homeward(d, p, t, out.a)) return
    if (shelters(d, p, t, () => chance.in(20, 40), false)) return
  }
  if (waits && rain) {
    // (out of the rain, whatever there is)
    const long = Math.max(0, rain.to - t) + chance.in(1, 7)
    const under = (o: Offer, s: Site) => !!o.roof || !!o.wet || !!s.roof
    if (tryAll(alone(() => true, 3, under), 3, swap) || shelters(d, p, t, (there) => Math.max(5, Math.min(long - (there - t), now.to - there)), true)) return // prettier-ignore
    return stays(d, p, t)
  }
  // a meal, once in its block; and what the block asks for, or else what they need
  const ate = d.lists[p.id].some((m) => m.from >= now.from && rowOf(d, m)?.need === 'food')
  if (meal.from <= t) {
    const meal = alone((o) => o.need === 'food' && o.gives >= 0.5, 4)
    if (tryAll([...meal, ...scenes((s) => s.need === 'food' && s.gives >= 0.5, meal, 4)], 4, swap)) return
  }
  const any = alone((o) => !(o.need === 'food' && ate && o.gives >= 0.5), 7)
  /** something for a purpose, when all of it can be done: by them, here, now, and before the next meal and the night */
  const purposes = (d.w.rows.goals ?? []).flatMap((g): Want[] => {
    if (aim || rain) return []
    const rows = g.steps.map((s) => d.book.offers.get(s.does) ?? d.book.scenes.get(s.does))
    let long = 0
    // (a thing that is to be carried is where it belongs, or, to be brought back, is not; carried off already, it is used there)
    const load = rows.flatMap((r) => (r && 'roles' in r && r.haul) || [])[0]
    const away = !!load && !!d.w.loose?.some((q) => q.what === load.what && thingAtStand(d, q.what, t).at !== q.stands[0])
    if (load && (!d.w.loose?.some((q) => q.what === load.what) || (load.back && !away))) return []
    // (nobody brings back what another has just had brought there, to use it)
    const used = (r: Goal['steps'][number]) => !!d.book.scenes.get(r.does)?.haul && d.book.scenes.get(r.does)!.haul!.what === load!.what
    if (load?.back && d.w.people.some((q) => q !== p && ((a) => !!a && a.g !== g && a.step < a.g.steps.length && a.g.steps.some(used))(aimOf(d, q, t)))) return []
    const start = away && !load.back ? 1 : 0
    for (const r of rows) {
      if (!r || barred(d, p).has(r) || !timely(d, r, t)) return []
      if ('act' in r ? !fits(d, p, r) || !spots(r).some((s) => theirs(d, p, s)) : !r.roles.some((q) => plays(p, q))) return []
      long += (r.secs[0] + r.secs[1]) / 2 + WALKS
    }
    if (meal.from < t + long || blockAt(d, p, t + long).does === 'sleep') return []
    // (as dear as what it is done for: who is no gardener waters now and then, and the gardener often)
    const by = Math.max(...g.steps.map((s, k) => (s.part === 'do' || g.steps.length === 1 ? weightOf(d, p, s.does, g.need) * ('act' in rows[k]! ? liked(p, rows[k]) : 1) : 0)))
    const like = drawn(p, g.tags, by)
    const [first] = rows
    const k = (needs[g.need] ** 2 + 0.01) * g.odds * fresh(ago, t, first!.id, '') * (now.does === g.need ? 4 : 1) * like * mood(g.id) * sated(full, g, by, like)
    return [{ k, go: () => steps(g, start, t) }]
  })
  const all = [...any, ...scenes(() => true, any, 7), ...purposes]
  if (tryAll(all, 7, swap)) return
  if (!all.length && shelters(d, p, t, () => chance.in(20, 40), !!rain)) return
  stays(d, p, t)
}
/** Nothing fits: a little more of the same. (Out of a scene that is over: they stand there.) */
function stays(d: Desk, p: Person, t: number, to = t + STAY) {
  const m = last(d, p.id)
  const l = d.lists[p.id]
  // (an answer to the player is as long as it was, never stretched: after it they stand and look about)
  if (answers(m) || (m.scene && to > endOf(d, p.id) + LINGER)) put(d, p.id, stands(m.at, m.yaw, t, to, m), t)
  else l[l.length - 1] = { ...m, to }
}
/** Standing a moment, where they are; on the seat they are on. */
const stands = (at: P, yaw: number, from: number, to: number, on?: Move): Move => ({ from, to, at, yaw, ...(on?.seat === undefined ? {} : { seat: on.seat, site: on.site }), ...(on?.hides ? { hides: on.hides, site: on.site } : {}), sign: { picture: 'look' }, why: '{עומד|עומדת} רגע' }) // prettier-ignore

// ── what happens by itself, by the hour ──

function hour(d: Desk, t: number) {
  // (passed over, a wish is over with its day, and nothing comes of it)
  if (t % DAY === 0) for (const q of d.mind.told) if (q.asks && q.shut === undefined) q.shut = t
  const day = Math.floor(t / DAY)
  const h = (t - day * DAY) / HOUR
  /** whether it may come now, whatever the dice say; and to whom */
  const whose = (e: Event): Person[] => {
    const before = d.mind.told.findLast((q) => q.event === e.id)
    if (before && t - before.t < Math.max(1, e.rest) * DAY) return []
    if (e.when.rain !== undefined && e.when.rain !== !!rainAt(d, t)) return []
    // (a place that does not say its month has no snow)
    if (e.when.months && !e.when.months.includes(d.w.month ?? 0)) return []
    // (harm is done only where it is kept account of, where there is something to do it to, and a way to put it right)
    if (e.harms && !(d.mind.care && harmed(d.w, e, t) && d.w.rows.offers.some((o) => o.care && o.by.includes(e.harms!.sort)))) return []
    const called = e.asks?.call
    if (called && !d.w.people.some((p) => p.life === called && blockAt(d, p, t).does !== 'sleep' && blockAt(d, p, t + WISH.gap * HOUR).does !== 'sleep')) return []
    return d.w.people.filter((p) => (!e.when.life || p.life === e.when.life) && p.life !== called && blockAt(d, p, t).does !== 'sleep' && (!e.asks || could(d, e.asks.scene, p)))
  }
  const tell = (e: Event, who: Person) => {
    d.mind.told.push({ t, event: e.id, who: who.id, ...(e.asks ? { asks: true as const } : {}) })
    // (the others hear whom it happened to)
    for (const p of e.when.life || e.asks ? [who] : d.w.people) d.notes.push({ t, who: p.id, did: e.id, ...(p === who ? {} : { with: who.id }), why: e.told.replace('#', who.name) })
    follow(d, e, who, t)
  }
  for (const e of d.w.rows.events) {
    if (e.asks) continue
    const chance = dice(d.w.n).of('event').of(e.id).of(day)
    if (!chance.yes(e.odds)) continue
    const [from, to] = e.when.hour ?? [7, 20]
    if (h > to || h < (e.when.rain ? from : Math.floor(chance.in(Math.ceil(from), to)))) continue
    const l = whose(e)
    if (l.length) tell(e, chance.pick(l))
  }
  // a wish: one a day where one can be, some time in the day; and one more after the first was given. One at a time
  const today = d.mind.told.filter((q) => q.asks && Math.floor(q.t / DAY) === day)
  if (today.length >= 2 || today.some((q) => q.shut === undefined) || h > WISH.to) return
  const chance = dice(d.w.n).of('wish').of(day).of(today.length)
  if (today.length ? h < (today[0].shut! - day * DAY) / HOUR + WISH.gap || !chance.yes(WISH.again) : h < Math.floor(chance.in(WISH.from, WISH.by))) return
  const can = d.w.rows.events.flatMap((e) => {
    const [from, to] = e.when.hour ?? [7, 20]
    const l = e.asks && h >= from && h <= to ? whose(e) : []
    return l.length ? [{ e, l }] : []
  })
  if (!can.length) return
  const { e, l } = chance.pick(can, can.map((q) => q.e.odds)) // prettier-ignore
  tell(e, chance.pick(l))
}
/** The scenes that come of it. */
function follow(d: Desk, e: Event, who: Person, t: number) {
  for (const { scene, life } of e.brings) {
    const p = life && life !== who.life ? d.w.people.find((q) => q.life === life) : who
    if (scene && p) d.mind.due.push({ t, scene, who: p.id, ...(e.when.rain ? { wet: true as const } : {}) })
  }
}
/** Whether a scene has its people here, and room for them at one thing. */
function could(d: Desk, id: string, p: Person): boolean {
  const sc = d.book.scenes.get(id)
  if (!sc) return false
  const room = [...d.book.things.values()].some((l) => l.reduce((n, s) => n + (sc.by.includes(s.sort) && !INSIDE.has(s.sort) ? s.many : 0), 0) >= sc.roles.length)
  const fill = (roles: Scene['roles'], left: readonly Person[]): boolean => !roles.length || left.some((q) => plays(q, roles[0]) && !barred(d, q).has(sc) && (!sc.couple || q === p || coupled(p, q)) && fill(roles.slice(1), left.filter((o) => o !== q))) // prettier-ignore
  return room && !barred(d, p).has(sc) && sc.roles.some((r, k) => plays(p, r) && fill(sc.roles.toSpliced(k, 1), d.w.people.filter((q) => q !== p))) // prettier-ignore
}

// ── the three calls ──

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const lay = (w: World, s: State): Desk => ({
  w,
  book: bookOf(w),
  lists: Object.fromEntries(Object.entries(s.lists).map(([k, l]) => [k, [...l]])),
  notes: [...s.notes],
  mind: copy(s.minds as Mind),
  until: s.until,
  outs: new Map(),
})
/** What is long over goes: of a list, what comes before the move that ran then. The same, however many calls it took. */
function trim(d: Desk, until: number) {
  const { mind } = d
  let past = until - KEEPS
  if (past <= 0) return
  // (how things were kept goes on to a whole hour, and what is written is let go from there)
  if (mind.care) {
    past = Math.floor(past / HOUR) * HOUR
    if (past > mind.care.at) mind.care = { at: past, was: cared(d.w, d, mind.care.was, mind.care.at, past) }
    else past = mind.care.at
  }
  for (const { what } of d.w.loose ?? []) mind.stood = { ...mind.stood, [what]: thingAtStand(d, what, past).at }
  for (const [who, l] of Object.entries(d.lists)) {
    const k = moveAt(l, past)
    if (!k) continue
    d.lists[who] = l.slice(k)
    mind.made[who] = mind.made[who].slice(k)
  }
  d.notes = d.notes.filter((n) => n.t >= past)
  for (const [k, l] of Object.entries(mind.met)) {
    const left = l.filter((t) => t >= past)
    if (left.length < l.length) mind.knew[k] = (mind.knew[k] ?? 0) + l.length - left.length
    if (left.length) mind.met[k] = left
    else delete mind.met[k]
  }
  // (when each last came is kept: it does not come again too soon)
  mind.told = mind.told.filter((q, k) => q.t >= past || !mind.told.some((o, i) => i > k && o.event === q.event && o.t < past))
  mind.due = mind.due.filter((q) => q.t >= past)
  mind.rains = mind.rains.filter((q) => q.to >= past)
  mind.cuts = mind.cuts.filter((q) => q.t >= past)
  for (const [k, q] of Object.entries(mind.back)) if (Math.max(q.t, q.after) < past) delete mind.back[k]
}
const done = (d: Desk, until: number): State => {
  trim(d, until)
  d.mind.upto = until
  const wish = d.mind.told.findLast((q) => q.asks && q.shut === undefined)
  return {
    until,
    lists: d.lists,
    notes: d.notes.toSorted((a, b) => a.t - b.t),
    wish: wish ? { event: wish.event, who: wish.who, from: wish.t } : null,
    ...(d.mind.stood && { stood: d.mind.stood }),
    minds: d.mind,
  }
}
/** The wish that is open at a moment (`State.wish` is the one at the end of what is written). Asked again after a `stir`. */
export const wishAt = (s: State, t: number): State['wish'] => {
  const q = (s.minds as Mind).told.findLast((o) => o.asks && o.t <= t && (o.shut === undefined || o.shut > t))
  return q ? { event: q.event, who: q.who, from: q.t } : null
}
export const begin: Begin = (w) => {
  const mind: Mind = { made: {}, boxes: [], rains: [], met: {}, knew: {}, told: [], due: [], back: {}, cuts: [], came: -1, upto: 0, ...(w.left ? { care: { at: 0, was: began(w) } } : {}) }
  const d: Desk = { w, book: bookOf(w), lists: {}, notes: [], mind, until: 0, outs: new Map() }
  for (const [k, p] of w.people.entries()) {
    const bed = w.rows.offers.filter((o) => o.need === 'sleep' && o.by.includes('home')).toSorted((a, b) => b.gives * b.secs[1] - a.gives * a.secs[1])[0]
    const now = blockAt(d, p, 0)
    const to = (now.does === 'sleep' ? now.to : 1) + k * 0.5
    d.lists[p.id] = [
      {
        from: 0,
        to,
        ...aimAt(homeOf(d, p)),
        ...(bed ? { act: bed.act, offer: bed.id, sign: bed.sign, why: bed.why, ...told(p, whyOf(d, p, bed, 0)) } : { sign: { picture: 'sleep' as const }, why: 'בבית' }),
      },
    ]
    mind.made[p.id] = [[0, to]]
  }
  return done(d, 0)
}
export const write: Write = (w, s, until) => {
  if (until <= s.until) return s
  const d = lay(w, s)
  // (taken back, and nothing came: what was decided after that goes, and is decided again)
  if (s.until < d.mind.upto) rewind(d, Math.max(s.until, first(d)))
  let tick = Math.ceil(s.until / HOUR) * HOUR
  if (tick === d.mind.came) tick += HOUR
  for (;;) {
    let p: Person | null = null
    let t = Infinity
    for (const q of w.people) if (last(d, q.id).to < t) [p, t] = [q, last(d, q.id).to]
    if (tick < until && tick <= t) {
      hour(d, tick)
      tick += HOUR
    } else if (p && t < until) next(d, p, t)
    else return done(d, until)
  }
}

// ── what comes from outside ──

/** Back to what had been decided by a moment. What came from outside at that same moment stays, and with it what happened by
 *  itself on it. */
function rewind(d: Desk, t: number) {
  const again = d.mind.came === t
  delete d.cares
  const gone = (at: number, by?: 1) => at > t || (at === t && !(by && again))
  const stays = (q: { t: number }) => q.t < t || (again && q.t === t)
  for (const { id } of d.w.people) {
    const [l, made] = [d.lists[id], d.mind.made[id]]
    while (l.length > 1 && gone(made[made.length - 1][0], made[made.length - 1][2])) {
      l.pop()
      made.pop()
    }
    // (until when it lasted then; and the tries that failed since)
    // (what was cut after that is whole again, and with it what they were to do next: it was decided already)
    for (const q of d.mind.cuts.toReversed()) {
      if (q.who !== id || stays(q) || q.l[0].from !== l[l.length - 1].from) continue
      const n = q.made.filter((m, k) => !k || !gone(m[0], m[2])).length
      l.splice(-1, 1, ...q.l.slice(0, n))
      made.splice(-1, 1, ...q.made.slice(0, n).map((m): Made => [...m]))
    }
    let to = made[made.length - 1][1]
    while (to < t) to += STAY
    // (a way that only a later moment had cut is walked to its end)
    l[l.length - 1] = { ...l[l.length - 1], to: Math.max(to, arrives(l[l.length - 1])) }
  }
  const { mind } = d
  mind.met = Object.fromEntries(
    Object.entries(mind.met)
      .map(([k, l]) => [k, l.filter((q) => q < t)])
      .filter(([, l]) => l.length),
  )
  mind.told = mind.told.filter(stays).map(({ shut, ...q }) => (shut === undefined || !stays({ t: shut }) ? q : { ...q, shut }))
  mind.rains = mind.rains.filter(stays)
  mind.boxes = mind.boxes.filter(stays)
  for (const q of mind.cuts.toReversed()) {
    const due = !stays(q) && q.due && mind.due.find((o) => o.t === q.due!.t && o.scene === q.due!.scene)
    if (due) due.done = q.due!.done
  }
  mind.cuts = mind.cuts.filter(stays)
  mind.due = mind.due.filter(stays).map(({ done: was, ...q }) => (was === undefined || was >= t ? q : { ...q, done: was }))
  for (const [k, q] of Object.entries(mind.back))
    if (!stays(q)) delete mind.back[k]
    else if (q.used !== undefined && q.used >= t) delete q.used
  d.notes = d.notes.filter((n) => stays(n) || n.did !== 'give')
  tidy(d, t)
  mind.came = t
  if (!again && t % HOUR === 0) hour(d, t)
}
/** From when on it is known where everybody was. */
const first = (d: Desk) => Math.max(...Object.values(d.lists).map((l) => l[0].from))
/** Stops people where they are at that moment, with whoever is in a scene with them, and then whoever would walk into one of
 *  them. They stand where they stopped (`as`: what they do there), and are free to go on. */
function cut(d: Desk, whom: readonly string[], t: number, as: Readonly<Record<string, Move>> = {}, back = 0) {
  const still = new Map<string, P>()
  const stop = (who: string) => {
    if (still.has(who)) return
    const [l, made] = [d.lists[who], d.mind.made[who]]
    const here = whereAt(l, t)
    let k = l.length - 1
    while (k > 0 && l[k].from >= t) k--
    const was: Mind['cuts'][number] = { t, who, l: l.slice(k), made: made.slice(k).map((q): Made => [...q]) }
    d.mind.cuts.push(was)
    l.length = made.length = k + 1
    const m = l[k]
    const yaw = m.way && t < arrives(m) ? track(m.way, m.walk ?? 1.1).heads(t - m.from) : m.yaw
    still.set(who, here)
    l[l.length - 1] = { ...m, to: t }
    // (what was over by then, and only stood in, was over when it was)
    made[made.length - 1][1] = Math.min(made[made.length - 1][1], t)
    // (when it begins to rain, also who is there stops at once: what they wait in is not what they did; and who waited for
    //  a scene that will not begin now)
    const waited = !!m.scene && t < (m.since ?? 0)
    // (out of a scene that had begun they go straight on: two who stood as near as a hug are still its two on their first step)
    const now = as[who] ?? (t < arrives(m) ? stands(here, yaw, t, t + 0.5) : waited || (back && !m.scene) ? stands(here, yaw, t, t + 0.5, m) : undefined)
    if (now) put(d, who, now, t, 1)
    // (what they were at, or on their way to, they go back to; a step of a goal is done again by itself)
    const then = was.l[was.l.length - 1]
    const secs = then.to - Math.max(t, arrives(then))
    if (then.offer && then.site && !then.goal && (back || secs > 4) && !(then.hides && rowOf(d, then)?.need === 'sleep'))
      d.mind.back[who] = { t, offer: then.offer, site: then.site, secs, after: Math.max(back, now?.to ?? t) }
    for (const q of was.l.toReversed())
      if (q.scene && q.to > t) {
        for (const o of q.with ?? []) stop(o)
        // (one that had to come, and was not played: it still must)
        const due = d.mind.due.find((o) => o.scene === q.scene && o.done !== undefined && (o.who === who || q.with?.includes(o.who)))
        if (due && t < (q.since ?? 0) + 4) {
          was.due = { t: due.t, scene: due.scene, done: due.done! }
          delete due.done
        }
      }
  }
  whom.forEach(stop)
  for (;;) {
    const p = d.w.people.find(({ id, walk }) => !still.has(id) && [...still].some(([who, at]) => !hiddenAt(d.lists[who], t) && comesBy(tail(d.lists[id], t), at, t, walk)))
    if (!p) return
    stop(p.id)
  }
}
/** Whether a list passes that near a place from a moment on. */
function comesBy(l: readonly Move[], at: P, t: number, pace: number): boolean {
  const end = arrives(l[l.length - 1])
  for (let u = t; ;) {
    const gap = far(whereAt(l, u), at)
    if (gap < 0.5 && !hiddenAt(l, u)) return true
    if (u >= end) return false
    u = Math.min(end, u + Math.max(0.05, (gap - 0.5) / Math.max(1.5, pace)))
  }
}
/** Notes of what is not so any more go; those of moves that stay, stay. */
const tidy = (d: Desk, t: number) => {
  d.notes = d.notes.filter(
    (n) => n.t < t || n.did === 'give' || d.mind.told.some((q) => q.t === n.t && q.event === n.did) || d.lists[n.who].some((m) => m.from === n.t && (m.scene ?? m.offer ?? 'stop') === n.did),
  )
}

export const stir: StirIn = (w, given, what) => {
  const { t } = what
  const s = write(w, given, t)
  const d = lay(w, s)
  // (what is let go cannot be changed)
  if (t < first(d)) return s
  rewind(d, t)
  const comes: Record<Stir['kind'], () => boolean> = {
    stop: () => {
      const { who, secs, by } = what as Extract<Stir, { kind: 'stop' }>
      const l = d.lists[who]
      const p = byId(w.people, who)
      if (!l || !p) return false
      // (a wish to call this one is answered by speaking to them: they come)
      const open = d.mind.told.findLast((q) => q.asks && q.shut === undefined)
      const asks = open && byId(w.rows.events, open.event)?.asks
      const called = !!open && !!asks?.call && asks.call === p.life && open.who !== who
      const comes = () => {
        if (!open || !asks || !called) return
        open.shut = t
        d.mind.due.push({ t, scene: asks.scene, who: open.who, with: who })
        d.notes.push({ t, who: open.who, did: 'give', with: who, why: asks.thanks })
      }
      if (hiddenAt(l, t)) {
        // (indoors only one who is called hears it, and comes out; never out of their night's sleep)
        if (!called || rowOf(d, last(d, who))?.need === 'sleep') return false
        cut(d, [who], t)
        comes()
        return true
      }
      const at = whereAt(l, t)
      const line = byId(w.rows.traits, p.traits[0])?.line
      const m: Move = {
        from: t,
        to: t + Math.min(Math.max(secs, 1), HEARS),
        at,
        yaw: Math.atan2(by[0] - at[0], by[1] - at[1]),
        act: 'talk',
        sign: { picture: 'talk', ...(line ? { line } : {}) },
        why: '{מדבר|מדברת} איתך',
      }
      cut(d, [who], t, { [who]: m })
      d.notes.push({ t, who, did: 'stop', why: '{עצר|עצרה} לדבר איתך' })
      comes()
      return true
    },
    rain: () => {
      const { to } = what as Extract<Stir, { kind: 'rain' }>
      if (to <= t) return false
      d.mind.rains.push({ t, to })
      // (what two have in their hands they bring to its place first)
      const carry = (m: Move) => m.from <= t && m.from > (m.since ?? Infinity) && !!looseOf(d.w, d.book.scenes.get(m.scene!))
      const wet = (m: Move) => m.to > t && !carry(m) && !d.book.sites.get(m.site!)?.roof && (!!(m.offer && d.book.offers.get(m.offer)?.dry) || !!(m.scene && !covered(d.book.sites.get(m.site!)!)))
      cut(d, w.people.filter((p) => tail(d.lists[p.id], t).some(wet)).map((p) => p.id), t, {}, to) // prettier-ignore
      return true
    },
    block: () => {
      const { box } = what as Extract<Stir, { kind: 'block' }>
      d.mind.boxes.push({ t, box })
      const hard = (p: P) => fromBox(box, ...p) < 0.16
      const through = (l: readonly Move[]) =>
        l.some((m) => {
          if (hard(m.at) && !m.hides) return true
          for (let u = Math.max(t, m.from); m.way && u < arrives(m); u += 0.07) if (hard(within(m, u))) return true
          return false
        })
      cut(d, w.people.filter((p) => through(tail(d.lists[p.id], t))).map((p) => p.id), t) // prettier-ignore
      return true
    },
    give: () => {
      const { who, good } = what as Extract<Stir, { kind: 'give' }>
      const open = d.mind.told.findLast((q) => q.asks && q.shut === undefined)
      const asks = open && byId(w.rows.events, open.event)?.asks
      if (!asks || asks.call || open.who !== who || asks.good !== good) return false
      open.shut = t
      d.mind.due.push({ t, scene: asks.scene, who })
      const l = d.lists[who]
      if (!hiddenAt(l, t)) {
        const [at, m] = [whereAt(l, t), l[moveAt(l, t)]]
        cut(d, [who], t, { [who]: { from: t, to: t + THANKS, at, yaw: m.yaw, act: 'talk', sign: { picture: 'heart', line: asks.thanks }, why: 'מודה לך' } })
      } else if (rowOf(d, last(d, who))?.need !== 'sleep') cut(d, [who], t)
      d.notes.push({ t, who, did: 'give', why: asks.thanks })
      return true
    },
  }
  if (!comes[what.kind]()) return s
  tidy(d, t)
  // (only a little of it at once: the whole day anew would hold up whoever draws; `write` goes on)
  return write(w, done(d, t), Math.min(s.until, t + NEXT))
}
