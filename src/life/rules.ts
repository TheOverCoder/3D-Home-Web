import { areaOf, belongs, isPrivate } from './areas'
import { reached } from './follow'
import { ground, type Land } from './ground'
import { DAY, HOUR, INSIDE, PICTURES, byId, type Box, type Move, type Offer, type P, type Person, type Scene, type Site, type State, type Stir, type World } from './rows'
import { standing, standsOf, looseOf } from './loose'
import { arrives, hiddenAt, moveAt, whereAt, within } from './read'
import { loadOf, mightOf, paceWith, shareFor, shareOf, together as joined } from './load'
import { bodyFor, coupled, oldEnough, oneOf } from './tags'
import { WHO, sways, tipsyAt } from './who'

// What must hold in any written day, whoever wrote it. It leans on the contract alone (rows.ts, and read.ts for where
// someone is): the boxes and the water are measured here anew, never by what the writer measures with. A fault says which
// rule, whose, when and what. What is not a fault but tells a good day from a dull one is `measures`.

export type Rule =
  | 'number' // a number that is none, a list that cannot be read at all
  | 'text' // something that does not live through JSON
  | 'hole' // a gap in a list, no list, or one that ends too soon
  | 'back' // time runs backwards
  | 'start' // a way does not begin where they were
  | 'place' // it does not end at its place, or the place is not the site's
  | 'late' // they are not there when it is over
  | 'through' // through somebody
  | 'wall' // in a box
  | 'water'
  | 'off' // off the ground
  | 'taken' // more at a site than it holds
  | 'act' // not the act of that offer or scene
  | 'sort' // no such row or site, or not at that sort of site
  | 'who' // a child's or a grown one's, done by the other
  | 'life' // not of their life
  | 'age' // too young for it, or for a tag they were given
  | 'only' // for whoever likes a certain tag, and they do not
  | 'clear' // begun with somebody near who is too young to be there
  | 'leads' // what must follow it did not
  | 'queue' // waits for a toilet that is free, or too long
  | 'wet' // what needs dry weather, in the rain; what needs rain, without it
  | 'hour' // not at that hour of the day
  | 'month'
  | 'house' // in somebody else's house
  | 'couple' // for a couple, and these two are none
  | 'area' // not what is done in such a place, nor by them, nor then
  | 'alone' // in a scene with somebody who is not in it
  | 'roles' // a scene without all its roles
  | 'apart' // a scene that is not at one place
  | 'since' // a scene that began before all had come
  | 'ends' // a scene that does not end
  | 'hides' // not seen in the open, or seen inside
  | 'awake' // not asleep at home at three at night
  | 'hand' // something in the hand that was not taken
  | 'heavy' // carries what they cannot lift, or walks with it as if it were nothing
  | 'wish' // a wish nobody can answer
  | 'why'
  | 'sign'
  | 'past' // what was shown was changed (`changed`)
export type Fault = { rule: Rule; who: string; t: number; what: string }
/** What a state does not say of itself: what came from outside so far (rain, a box put down, a wish given). */
export type Told = { stirs?: readonly Stir[] }

/** Nearer than this, two middles are through one another. */
export const NEAR = 0.44
/** How near a middle comes to a box: under the body's 0.22, for a corner that is cut takes some of it. */
const BODY = 0.15
/** By a seat, or in a scene, from this near their own spot on: the last step there, and the first away. */
const STEP = 0.8
/** Places are the same within this (m), times within that (s). */
const SAME = 0.02
const TICK = 0.01
/** What comes from outside is heeded within this. */
const HEEDS = 2
/** How long one may stay in a scene after another has left it. */
const LINGERS = 12
/** How long one who stood where a box is put down has to come out. */
const OUT = 10
/** What is done at some hours only is chosen in them: one may set off to it so much later, and to a scene, whoever joins. */
const GRACE = { offer: 15, scene: 40 }
/** Nobody waits at a door longer than this (s). */
const WAITS = 60
/** So near a place somebody stands on it. */
const WIDE = 0.55

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const hour = (t: number) => `${Math.floor(t / DAY)}d ${((t % DAY) / HOUR).toFixed(2)}h`
const isStop = (m: Move | undefined) => !!m && !m.offer && !m.scene

// ── the ground, measured anew ──

/** How far a point is from a box; below nothing, inside it. */
export function fromBox(b: Box, p: P): number {
  const [dx, dz, c, s] = [p[0] - b.at[0], p[1] - b.at[1], Math.cos(b.yaw), Math.sin(b.yaw)]
  const [x, z] = [Math.abs(dx * c - dz * s) - b.half[0], Math.abs(dx * s + dz * c) - b.half[1]]
  return Math.hypot(Math.max(x, 0), Math.max(z, 0)) + Math.min(Math.max(x, z), 0)
}
/** The same for a ring of points. */
export function fromRing(ring: readonly P[], p: P): number {
  let [near, inside] = [Infinity, false]
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
    const [a, b] = [ring[j], ring[k]]
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]]
    const s = Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / (ex * ex + ez * ez || 1)))
    near = Math.min(near, dist(p, [a[0] + ex * s, a[1] + ez * s]))
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + (ex * (p[1] - a[1])) / ez) inside = !inside
  }
  return inside ? -near : near
}

// ── a list as stretches: walking or standing, seen or not ──

type Stretch = { from: number; to: number; m: Move; /** the move before */ was?: Move; walks: boolean; hid: boolean; /** at most, m/s */ v: number }
function stretches(l: readonly Move[]): Stretch[] {
  const out: Stretch[] = []
  l.forEach((m, k) => {
    // (as read.ts reads: a move lasts until the next begins)
    const end = l[k + 1]?.from ?? m.to
    const there = Math.min(arrives(m), end)
    if (there > m.from) out.push({ from: m.from, to: there, m, was: l[k - 1], walks: true, hid: false, v: m.walk ?? 1.1 })
    if (end > there) out.push({ from: there, to: end, m, was: l[k - 1], walks: false, hid: !!m.hides, v: 0 })
  })
  return out
}

/** From when on all that was written is still there: a writer lets go of what is long over, so that a list may begin later. */
const begins = (s: State) => Math.max(0, ...Object.values(s.lists).map((l) => (l[0]?.from > TICK ? l[0].from : 0)))

/** All that is wrong in a state. A list that cannot be read is judged no further. */
export function faults(w: World, s: State, told: Told = {}): Fault[] {
  const g = judging(w, s, told)
  for (;;) {
    const q = g.next()
    if (q.done) return q.value
  }
}
/** The same a step at a time, so that a page that looks on holds no frame. */
export function* judging(w: World, s: State, told: Told = {}): Generator<void, Fault[]> {
  const out: Fault[] = []
  const say = (rule: Rule, who: string, t: number, what: string) => void out.push({ rule, who, t, what: `${what} (${hour(t)})` })
  plain(s, say)
  yield
  readable(w, s, say)
  if (out.some((f) => f.rule === 'number' || f.rule === 'back')) return out

  const people = w.people.filter((p) => s.lists[p.id]?.length)
  for (const p of people) {
    const l = s.lists[p.id]
    going(p, l, told, say)
    l.forEach((m) => doing(w, s, p, m, told, say))
    yield
    hands(w, p, l, say)
    follows(w, s, p, told, say)
    queues(w, s, p, say)
    yield
    for (const id of Object.keys(p.tags ?? {})) if (!oldEnough(p, { tags: [id] })) say('age', p.id, 0, `too young to like ${id}`)
    asleep(w, s, p, say)
    loose(w, s, p, say)
    l.forEach((m) => m.scene && together(w, s, p, m, say))
    yield
  }
  // (a way that a list begins with is not judged: from what they set off is not known any more)
  const walked = people.map((p) => ({ who: p.id, all: stretches(s.lists[p.id]).filter((q) => !q.walks || q.was || q.from <= TICK) }))
  for (const q of walked) yield* onGround(w, q.who, q.all, laden(w, s.lists[q.who]), told, say)
  for (const [k, a] of walked.entries()) {
    for (const b of walked.slice(k + 1)) meet(w, a, b, say)
    yield
  }
  taken(w, s, people, say)
  yield
  wish(w, s, told, say)
  for (const n of s.notes) if (!n.why || !byId(w.people, n.who)) say('why', n.who, n.t, `a note of ${n.did} without a why or a person`)
  return out.toSorted((a, b) => a.t - b.t)
}
type Say = (rule: Rule, who: string, t: number, what: string) => void

/** Only finite numbers and plain data, so that it goes to text and back as it is. */
function plain(s: State, say: Say) {
  const over = new Set<unknown>()
  const look = (v: unknown, path: string, who: string, t: number) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return
    if (typeof v === 'number') return Number.isFinite(v) ? undefined : say('number', who, t, `${path} is ${v}`)
    if (typeof v !== 'object') return say('text', who, t, `${path} is a ${typeof v}`)
    if (over.has(v)) return say('text', who, t, `${path} holds itself`)
    const kind = Object.getPrototypeOf(v)
    if (!Array.isArray(v) && kind !== Object.prototype && kind !== null) return say('text', who, t, `${path} is a ${v.constructor.name}`)
    over.add(v)
    // (a field that is undefined is one that is not there; in a list it would come back as null)
    if (Array.isArray(v)) v.forEach((q, k) => look(q, `${path}[${k}]`, who, t))
    else for (const [k, q] of Object.entries(v)) if (q !== undefined) look(q, `${path}.${k}`, who, t)
    over.delete(v)
  }
  const { lists, ...rest } = s
  look(rest, 'state', '', 0)
  for (const [who, l] of Object.entries(lists)) l.forEach((m, k) => look(m, `move ${k}`, who, Number.isFinite(m.from) ? m.from : 0))
}
/** A list for everyone, from the first moment to the last one written, without a hole and never backwards. What was over a
 *  day before that may have been let go. */
function readable(w: World, s: State, say: Say) {
  for (const who of Object.keys(s.lists)) if (!byId(w.people, who)) say('hole', who, 0, 'a list of nobody')
  for (const { id } of w.people) {
    const l = s.lists[id]
    if (!l?.length) {
      say('hole', id, 0, 'no list')
      continue
    }
    if (l[0].from > Math.max(0, s.until - DAY) + TICK) say('hole', id, 0, `nothing before ${hour(l[0].from)}`)
    l.forEach((m, k) => {
      const next = l[k + 1]
      if (m.way && m.way.length < 2) say('number', id, m.from, 'a way without two points')
      if (m.walk !== undefined && m.walk <= 0) say('number', id, m.from, `a pace of ${m.walk}`)
      if (m.to < m.from || (next && next.from < m.from)) say('back', id, m.from, `over at ${hour(m.to)}, before it begins, or after the next`)
      else if (next && Math.abs(next.from - m.to) > 1e-6) say('hole', id, m.to, `the next begins at ${hour(next.from)}`)
    })
    const end = l[l.length - 1].to
    if (end < s.until - TICK) say('hole', id, end, `written to here only, not to ${hour(s.until)}`)
  }
}
/** Each way from where they were to its place, and there before it is over (but one that was cut). */
function going(p: Person, l: readonly Move[], told: Told, say: Say) {
  l.forEach((m, k) => {
    if (k > 0) {
      const was = within(l[k - 1], l[k - 1].to)
      const by = dist(m.way?.[0] ?? m.at, was)
      if (by > SAME) say('start', p.id, m.from, `begins ${by.toFixed(2)} m from where they were`)
    }
    if (m.way && dist(m.way[m.way.length - 1], m.at) > SAME) say('place', p.id, m.from, 'the way does not end where they stand')
    // (only what comes from outside cuts a way: the player, whose stop is seen in the list, or rain or a box, told)
    const cut = isStop(l[k + 1]) || (l[k + 1] && told.stirs?.some((q) => m.to > q.t - TICK && m.to < q.t + HEEDS))
    if (arrives(m) > m.to + TICK && !cut) say('late', p.id, m.to, `${m.offer ?? m.scene ?? 'a stop'}: over ${(arrives(m) - m.to).toFixed(1)} s before they are there`)
  })
}
const fits = (p: Person, by: { who?: 'kid' | 'grown'; life?: string | readonly string[] }) => ({
  who: !by.who || (by.who === 'kid') === !!p.kid,
  life: !by.life || (typeof by.life === 'string' ? by.life === p.life : by.life.includes(p.life)),
})
/** Whether it is a thing two carry that they lift again on the way, where they were stopped with it. */
function takesUp(w: World, s: State, p: Person, m: Move): boolean {
  if (!looseOf(w, byId(w.rows.scenes, m.scene))) return false
  const l = s.lists[p.id].filter((q) => q.from < m.from && !isStop(q))
  const other = l.findLastIndex((q) => q.scene !== m.scene)
  return l.slice(other + 1).some((q) => q.to < arrives(q))
}
/** A seat on a loose thing is there while the thing is; and that thing is carried from where it stands, to one of its stands. */
function loose(w: World, s: State, p: Person, say: Say) {
  if (!w.loose) return
  for (const m of s.lists[p.id]) {
    const { on } = byId(w.sites, m.site) ?? {}
    const thing = on && w.loose.find((q) => q.stands.includes(on))
    if (thing && arrives(m) < m.to)
      for (const t of [arrives(m), m.to - TICK]) {
        const now = standing(w, s, thing.what, t)
        if (now.at !== on || now.busy) say('place', p.id, t, `sits on a ${thing.what} at ${on}, and it is ${now.busy ? 'in the hands' : `at ${now.at}`}`)
      }
    if (!m.sets) continue
    const load = w.loose.find((q) => q.what === m.sets!.what)
    if (!load?.stands.includes(m.site!) || byId(w.rows.scenes, m.scene)?.haul?.what !== m.sets.what) {
      say('place', p.id, m.from, `puts a ${m.sets.what} at ${m.site}`)
      continue
    }
    const was = standing(w, s, load.what, m.from - TICK)
    const other = s.lists[m.with![0]]?.find((q) => q.scene === m.scene && q.since === m.since && q.from === m.from)
    const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (!other?.way || !m.way) say('alone', p.id, m.from, `carries a ${load.what} alone`)
    // (the first move that is still kept may go on with a carry that was stopped: from where, is gone with the move before it)
    else if (m !== s.lists[p.id][0] && !was.cut && (was.busy || dist(mid(m.way[0], other.way[0]), byId(w.sites, was.at)!.at) > SAME))
      say('place', p.id, m.from, `takes a ${load.what} from where it is not`)
    else if (arrives(m) < m.to && dist(mid(m.at, other.at), byId(w.sites, m.site)!.at) > SAME) say('place', p.id, m.to, `puts a ${load.what} beside its stand`)
  }
}
/** The moves of a list in which they have a loose thing between them: its way, and what they stand while they are stopped with it. */
function laden(w: World, l: readonly Move[]): ReadonlySet<Move> {
  const out = new Set<Move>()
  let on = false
  for (const m of w.loose ? l : []) {
    const haul = !!looseOf(w, byId(w.rows.scenes, m.scene))
    if (haul && m.way && m.from > (m.since ?? Infinity)) on = true
    else if (!haul && !isStop(m)) on = false
    if (on) out.add(m)
  }
  return out
}
/** One move by itself: what is done is a row, by one who may, where and when it can be done, and it is seen. */
function doing(w: World, s: State, p: Person, m: Move, told: Told, say: Say) {
  const no = (rule: Rule, what: string, t = m.from) => say(rule, p.id, t, `${m.offer ?? m.scene ?? 'a stop'}: ${what}`)
  if (!m.why) no('why', 'no why')
  if (!m.sign || !(m.sign.hand || m.sign.picture || m.sign.line)) no('sign', 'nothing to be seen of it')
  else if (m.sign.picture && !PICTURES.includes(m.sign.picture)) no('sign', `no picture ${m.sign.picture}`)
  const site = byId(w.sites, m.site)
  const inside = !!site && INSIDE.has(site.sort)
  if (inside !== !!m.hides) no('hides', inside ? `seen at ${site.id}` : 'not seen in the open')
  if (isStop(m)) return
  const row: Offer | Scene | undefined = m.offer ? byId(w.rows.offers, m.offer) : byId(w.rows.scenes, m.scene)
  if (!row || (m.offer && m.scene)) return no('sort', 'no such row, or two')
  if (!site && 'here' in row && row.here) {
    if (m.way) no('place', 'is done on the spot, and they walked to it')
  } else if (!site) no('sort', `no site ${m.site}`)
  else {
    // (whoever has no house here comes by the road, and what is done at home they do past its end)
    if (!row.by.includes(site.sort) && !(site.id === p.home && row.by.includes('home'))) no('sort', `not at a ${site.sort} (${site.id})`)
    // (in a scene they stand round the spot; else on it)
    const reach = 'roles' in row && site.seat === undefined ? row.apart * (row.roles.length - 1) : 0
    if (dist(m.at, site.foot) > reach + SAME && !takesUp(w, s, p, m)) no('place', `stands ${dist(m.at, site.foot).toFixed(2)} m from ${site.id}`)
    if (m.seat !== site.seat) no('place', `a seat at ${m.seat}, and ${site.id} has it at ${site.seat}`)
    if ('act' in row && row.rooms && site.of === undefined && site.sort !== 'home') no('sort', `only in rooms, and ${site.id} is in the yard`)
    if (site.sort === 'home' && m.offer && site.id !== p.home) no('house', `in ${site.id}, and lives in ${p.home}`)
    // (into somebody's rooms one comes with them)
    if (isPrivate(w, site) && ![p.id, ...(m.with ?? [])].some((q) => byId(w.people, q)?.home === site.of)) no('house', `at ${site.id} in the rooms of ${site.of}, with nobody who lives there`)
    // (chosen while it was open, and set off to a little later)
    if (![0, GRACE[m.scene ? 'scene' : 'offer']].some((s) => belongs(w, p, row, site, m.from - s))) no('area', `at ${site.id}, a place for ${areaOf(w, site)?.tags.join() ?? 'nothing of its own'}`)
  }
  if (row.wet && !told.stirs?.some((q) => q.kind === 'rain' && m.from >= q.t - TICK && m.from <= q.to + GRACE[m.scene ? 'scene' : 'offer'])) no('wet', 'there is no rain')
  // (a carry is chosen when they come to the thing: its way with it is no other choice)
  const goesOn = m.scene && byId(w.rows.scenes, m.scene)?.haul && m.from > (m.since ?? Infinity)
  if (row.hours && !goesOn && !takesUp(w, s, p, m)) {
    const [from, to] = row.hours.map((h) => h * HOUR)
    const at = m.from % DAY
    const late = to + GRACE[m.scene ? 'scene' : 'offer']
    if (!(at >= from - TICK && at < late) && !(at + DAY < late)) no('hour', `only from ${row.hours[0]} to ${row.hours[1]}`)
  }
  if (!oldEnough(p, row)) no('age', `they are ${p.age ?? 'of no age that is told'}`)
  if (!bodyFor(p, row)) no('who', 'not for their body, or for what they wear')
  if (!oneOf(p, row.only)) no('only', `only for who likes ${row.only!.join(' or ')}`)
  // (where the hours before it are still known: a list lets go of what is long over)
  const start = s.lists[p.id][0].from
  if (sways(row) && (start <= TICK || m.from - start > WHO.sober * HOUR)) {
    const drank = s.lists[p.id].findLast((q) => {
      const had = byId(w.rows.offers, q.offer) ?? byId(w.rows.scenes, q.scene)
      const of = had?.tags ?? []
      return q.from < m.from && arrives(q) < q.to && had?.need !== 'work' && of.includes('tipsy') && of.includes('drink')
    })
    // (chosen while they were, and set off to a little later)
    if (!('roles' in row) && ![0, GRACE.offer].some((s) => tipsyAt(p, drank?.to, m.from - s))) no('only', 'only for who is tipsy')
  }
  // (as it begins: who comes by later was not there to be seen)
  const { clearOf } = row
  const begun = Math.max(arrives(m), m.since ?? 0)
  if (clearOf && begun < m.to)
    for (const q of w.people) {
      const l = s.lists[q.id]
      if (q === p || !l?.length || (q.age ?? (q.kid ? 0 : clearOf.under)) >= clearOf.under || l[0].from > begun || hiddenAt(l, begun)) continue
      const d = dist(whereAt(l, begun), m.at)
      if (d < clearOf.m) no('clear', `${q.id} is ${d.toFixed(1)} m away`, begun)
    }
  // (inside a house no act is played)
  const silent = m.hides && !m.act
  if ('roles' in row) {
    const same = row.roles.filter((r) => silent || r.act === m.act)
    if (!same.length) no('act', `${m.act} is none of its roles`)
    else if (!same.some((r) => fits(p, r).who)) no('who', 'not a role of theirs')
    else if (!same.some((r) => fits(p, r).life)) no('life', `not a role of a ${p.life}`)
    return
  }
  if (!silent && m.act !== row.act) no('act', `plays ${m.act}, not ${row.act}`)
  if (row.kg) {
    const share = shareFor(p, row.kg)
    if (loadOf(share) === 'no') no('heavy', `${row.kg} kilos are more than they lift`)
    else if (m.way && (m.walk ?? 1.1) > p.walk * paceWith(share) + 1e-9) no('heavy', `walks ${m.walk} m/s with ${row.kg} kilos`)
  }
  if (!fits(p, row).who) no('who', `only for a ${row.who}`)
  if (!fits(p, row).life) no('life', `not for a ${p.life}`)
  if (row.months && w.month !== undefined && !row.months.includes(w.month)) no('month', `not in month ${w.month}`)
  if (row.dry && !site?.roof)
    for (const q of told.stirs ?? []) {
      if (q.kind !== 'rain') continue
      const wet = Math.max(q.t + HEEDS, arrives(m))
      if (wet < Math.min(q.to, m.to) - TICK) no('wet', 'in the rain', wet)
    }
}
/** What an offer takes was left by what they did before it; and what is seen in the hand is the offer's, or was taken. */
function hands(w: World, p: Person, l: readonly Move[], say: Say) {
  let held = new Set<string>()
  /** what they hold when a list begins later is not known until they put it away */
  let known = l[0].from <= TICK
  l.forEach((m, k) => {
    const o = byId(w.rows.offers, m.offer)
    const row = o ?? byId(w.rows.scenes, m.scene)
    // (a row that is none is told of already)
    if (!row && !isStop(m)) return
    const own = row?.sign.hand
    if (known && o?.takes && !held.has(o.takes)) say('hand', p.id, m.from, `${o.id} takes a ${o.takes} they do not have`)
    // (stopped, they still hold what was in the hand)
    const kept = isStop(m) ? l[k - 1]?.sign?.hand : undefined
    const hand = m.sign?.hand
    if (known && hand && hand !== own && hand !== kept && !held.has(hand)) say('hand', p.id, m.from, `${m.offer ?? m.scene ?? 'a stop'}: a ${hand} in the hand, from nowhere`)
    if (!o || arrives(m) > m.to) return
    // (stopped in the middle of it: it may be done or not)
    if (isStop(l[k + 1])) return void (o.leaves && held.add(o.leaves))
    if (!o.leaves && !o.takes && m.site !== p.home) return
    held = new Set(o.leaves ? [o.leaves] : [])
    known = true
  })
}
/** Whether a spot is not to be had for one of them at a moment: others are at it or on their way, or somebody stands on it. */
const full = (w: World, s: State, p: Person, q: Site, t: number) => {
  const others = w.people.flatMap((o) => (o !== p && s.lists[o.id]?.length ? [s.lists[o.id]] : []))
  return others.filter((l) => l.some((m) => m.site === q.id && m.from <= t && m.to > t)).length >= q.many || others.some((l) => !hiddenAt(l, t) && dist(whereAt(l, t), q.foot) < WIDE)
}
/** The ground with the boxes that were put down till then. */
const lands = new WeakMap<World, Map<string, Land>>()
function landAt(w: World, told: Told, t: number): Land {
  const more = (told.stirs ?? []).flatMap((q) => (q.kind === 'block' && q.t <= t ? [q.box] : []))
  const of = lands.get(w) ?? new Map<string, Land>()
  const key = JSON.stringify(more)
  lands.set(w, of)
  const land = of.get(key) ?? ground({ ...w, boxes: [...w.boxes, ...more, ...standsOf(w)] })
  of.set(key, land)
  return land
}
/** What always follows a thing is what they do next: where there is a free place for it near, a way to it (follow.ts says so, to the
 *  writer too), and nothing came between. What is done at home is told and not seen, and so is what follows it. */
function follows(w: World, s: State, p: Person, told: Told, say: Say) {
  const l = s.lists[p.id]
  l.forEach((m, k) => {
    const { leads } = byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene) ?? {}
    const next = l[k + 1]
    if (!leads || leads.odds < 1 || !next || isStop(next) || next.offer === leads.offer || byId(w.sites, m.site)?.sort === 'home') return
    if (arrives(m) > m.to || told.stirs?.some((q) => m.to > q.t - TICK && m.to < q.t + HEEDS)) return
    const row = byId(w.rows.offers, leads.offer)
    if (!row) return say('leads', p.id, m.to, `${leads.offer} is no offer`)
    if (!oldEnough(p, row) || !bodyFor(p, row) || !Object.values(fits(p, row)).every(Boolean)) return
    // (on the spot: not where they are not seen)
    if ((row.here && !m.hides) || reached(w, s.lists, landAt(w, told, m.to), p, m, row, m.to).length)
      say('leads', p.id, m.to, `after ${m.offer ?? m.scene} comes ${leads.offer}, and not ${next.offer ?? next.scene}`)
  })
}
/** Who waits at a toilet's door does so while it is taken (also by one on their way in), and not for long. */
function queues(w: World, s: State, p: Person, say: Say) {
  const l = s.lists[p.id].filter((m) => m.offer && byId(w.sites, m.site)?.sort === 'wait')
  let since = 0
  l.forEach((m, k) => {
    const from = arrives(m)
    if (k === 0 || m.way || m.from - l[k - 1].to > TICK) since = from
    if (m.to - since > WAITS && m.from - since <= WAITS) say('queue', p.id, since + WAITS, `waits ${(m.to - since).toFixed(0)} s at ${m.site}`)
    const door = byId(w.sites, m.site)!
    const free = (t: number) => w.sites.some((q) => q.sort === 'toilet' && (q.thing === door.thing || (q.of !== undefined && q.of === door.of)) && !full(w, s, p, q, t))
    let idle = 0
    for (let t = from; t < m.to; t++) if (free(t)) idle++
    // (who goes in next may have let somebody pass between them and the door)
    const next = s.lists[p.id].find((q) => q.from >= m.to - TICK)
    const goes = byId(w.sites, next?.site)?.sort === 'toilet'
    if (idle > (goes ? GRACE.offer + HEEDS : HEEDS)) say('queue', p.id, from, `waits ${idle} s at ${m.site}, and it is free`)
  })
}
/** At three at night: at home, not seen, asleep. */
function asleep(w: World, s: State, p: Person, say: Say) {
  const l = s.lists[p.id]
  for (let t = (Math.ceil(l[0].from / DAY - 3 / 24) + 3 / 24) * DAY; t < Math.min(s.until, l[l.length - 1].to); t += DAY) {
    const m = l[moveAt(l, t)]
    if (byId(w.sites, m.site)?.sort !== byId(w.sites, p.home)?.sort || t < arrives(m) || byId(w.rows.offers, m.offer)?.need !== 'sleep')
      say('awake', p.id, t, `${m.offer ?? m.scene ?? 'a stop'} at ${m.site ?? 'no site'}`)
  }
}
/** Whether each can have a role of their own. */
const cast = (roles: Scene['roles'], who: readonly { p: Person; act?: string }[]): boolean =>
  !who.length || roles.some((r, k) => (!who[0].act || r.act === who[0].act) && Object.values(fits(who[0].p, r)).every(Boolean) && cast(roles.toSpliced(k, 1), who.slice(1)))
/** One of a scene: the others are in it too, at one place, from one moment, and it ends. */
function together(w: World, s: State, p: Person, m: Move, say: Say) {
  const row = byId(w.rows.scenes, m.scene)
  if (!row) return
  const no = (rule: Rule, t: number, what: string) => say(rule, p.id, t, `${row.id}: ${what}`)
  if (m.since === undefined) return no('since', m.from, 'does not say since when')
  // (cut before it began; or it began before all of it is still there)
  if (m.to <= m.since || m.since <= begins(s) - TICK) return
  const mine = s.lists[p.id]
  const back = mine.some((q) => q !== m && q.scene === m.scene && q.since === m.since && q.from < m.from && arrives(q) <= m.since! + TICK)
  if (!back && arrives(m) > m.since + TICK) no('since', m.since, `began ${(arrives(m) - m.since).toFixed(1)} s before they came`)
  if (m.to - m.since > row.secs[1] + LINGERS) no('ends', m.since + row.secs[1], `goes on for ${(m.to - m.since).toFixed(0)} s, and is ${row.secs[1]} at most`)
  const site = byId(w.sites, m.site)
  if (row.couple && !(m.with?.length === 1 && coupled(p, byId(w.people, m.with[0])))) no('couple', m.since, `with ${m.with?.join() ?? 'nobody'}`)
  const others: { p: Person; act?: string }[] = []
  let whole = true
  for (const id of m.with ?? []) {
    const theirs = (s.lists[id] ?? []).filter((q) => q.scene === m.scene && q.with?.includes(p.id) && q.to > m.since! && Math.max(q.from, q.since ?? 0) < m.to)
    let t = m.since
    for (const q of theirs) {
      if (q.from - t > LINGERS) break
      t = Math.max(t, q.to)
    }
    if (!theirs.length || m.to - t > LINGERS) no('alone', t, `${id} is not in it`)
    if (!theirs.length) {
      whole = false
      continue
    }
    const q = theirs[0]
    others.push({ p: byId(w.people, id)!, act: q.act })
    if (Math.abs((q.since ?? Infinity) - m.since) > TICK) no('since', m.since, `not from when ${id} is in it`)
    // (a thing that two carry is at its first place and then at its second: they are at one of them together)
    if (!theirs.some((o) => byId(w.sites, o.site)?.thing === site?.thing)) no('apart', m.since, `${id} is at ${q.site}`)
    const kg = row.haul?.kg
    if (kg && p.id < id) {
      const share = shareOf(kg, joined(mightOf(p), mightOf(byId(w.people, id)!)))
      if (loadOf(share) === 'no') no('heavy', m.since, `${kg} kilos are more than ${p.id} and ${id} lift`)
      const most = Math.min(p.walk, byId(w.people, id)!.walk) * paceWith(share)
      for (const o of [...theirs, m]) if (o.way && o.from >= m.since && (o.walk ?? 1.1) > most + 1e-9) no('heavy', o.from, `carried at ${o.walk} m/s, and under it they go ${most.toFixed(2)} at most`)
    }
  }
  // (told once for them all, by the first of them; an act that is no role is told by itself)
  const acts = row.roles.map((r) => r.act)
  const first = others.every((q) => p.id < q.p.id) && (!m.act || acts.includes(m.act)) && others.every((q) => !q.act || acts.includes(q.act))
  if (whole && (others.length + 1 !== row.roles.length || (first && !cast(row.roles, [{ p, act: m.act }, ...others])))) no('roles', m.since, `${others.length + 1} in it, for ${acts.join(', ')}`)
}

/** Nobody in a box, in the water or off the ground. The step to a seat and from it is let off the boxes. */
function* onGround(w: World, who: string, all: readonly Stretch[], load: ReadonlySet<Move>, told: Told, say: Say): Generator<void, void> {
  // (where a loose thing stands or may stand is hard for all but the two who carry it, and as they walk off from there)
  const stands = standsOf(w)
  const late = (told.stirs ?? []).flatMap((q) => (q.kind === 'block' ? [q] : []))
  const last: Partial<Record<Rule, number>> = {}
  // (one stretch in a wall is one fault, however many looks see it)
  const bad = (rule: Rule, t: number, what: string) => {
    if (t - (last[rule] ?? -Infinity) > 1) say(rule, who, t, what)
    last[rule] = t
  }
  /** out of a box that was put down on them, or never in it: from then on it is a box like any */
  const free = late.map(() => false)
  for (const q of all) {
    if (q.hid) {
      late.forEach((b, k) => (free[k] ||= q.to > b.t))
      continue
    }
    for (let t = q.from; ;) {
      const p = within(q.m, t)
      let gap = w.r - dist(p, w.mid)
      if (gap < 0) bad('off', t, `${(-gap).toFixed(2)} m off the ground`)
      if (w.pond) {
        const g = fromRing(w.pond, p)
        if (g < 0) bad('water', t, `${(-g).toFixed(2)} m into the water`)
        gap = Math.min(Math.abs(gap), Math.abs(g))
      }
      const step = (q.m.seat !== undefined && dist(p, q.m.at) < STEP) || (q.walks && q.was?.seat !== undefined && dist(p, q.was.at) < STEP)
      const box = (b: Box) => {
        const g = fromBox(b, p) - BODY
        if (g < 0 && !step) bad('wall', t, `${(g + BODY).toFixed(2)} m from the box at ${b.at.map((v) => v.toFixed(1)).join()}`)
        gap = Math.min(gap, Math.abs(g))
      }
      w.boxes.forEach(box)
      if (!load.has(q.m)) stands.forEach(box)
      late.forEach((b, k) => {
        if (t < b.t) return void (gap = Math.min(gap, (b.t - t) * q.v))
        free[k] ||= t >= b.t + OUT || fromBox(b.box, p) >= BODY
        if (free[k]) box(b.box)
        else gap = 0
      })
      if (t >= q.to) break
      // (as far as nothing can be reached; standing, only a box put down meanwhile is new)
      const next = q.walks ? t + Math.max(0.04, gap / q.v) : Math.min(...late.flatMap((b) => [b.t, b.t + OUT]).filter((v) => v > t), q.to)
      if (!q.walks && next >= q.to) break
      t = Math.min(next, q.to)
    }
    yield
  }
}
/** The things and scenes one is close by: at their own spot, or on the last step to it or the first from it; and who has not
 *  moved since a scene is close by it still, for the one of it who sets off (another may have begun where they stand). */
function by(w: World, q: Stretch, p: P): string[] {
  const names = (m: Move) => [m.seat !== undefined && `on ${byId(w.sites, m.site)?.thing}`, m.scene && `in ${m.scene} ${m.since}`].filter((v): v is string => !!v)
  return [...(!q.walks || dist(p, q.m.at) < STEP ? names(q.m) : []), ...(q.was && dist(p, q.was.at) < (q.walks ? STEP : SAME) ? names(q.was) : [])]
}
/** Two never through one another. Each look jumps as far ahead as the two of them, at their paces, cannot meet before. */
function meet(w: World, a: { who: string; all: readonly Stretch[] }, b: { who: string; all: readonly Stretch[] }, say: Say) {
  let [i, j, last] = [0, 0, -Infinity]
  while (i < a.all.length && j < b.all.length) {
    const [p, q] = [a.all[i], b.all[j]]
    const [from, to] = [Math.max(p.from, q.from), Math.min(p.to, q.to)]
    if (!p.hid && !q.hid)
      for (let t = from; t <= to;) {
        const [x, y] = [within(p.m, t), within(q.m, t)]
        const d = dist(x, y)
        const still = !p.walks && !q.walks
        if (d < NEAR - 1e-6 && !by(w, p, x).some((v) => by(w, q, y).includes(v))) {
          // (whose it is: who walks into the other; both or none, who set off last)
          const mine = p.walks !== q.walks ? p.walks : p.m.from > q.m.from
          if (t - last > 1) say('through', mine ? a.who : b.who, t, `${d.toFixed(2)} m from ${mine ? b.who : a.who}`)
          last = still ? to : t
        }
        if (still) break
        t += Math.max(0.03, (d - NEAR) / (p.v + q.v))
      }
    if (p.to <= q.to) i++
    if (q.to <= p.to) j++
  }
}
/** Never more at a site than it holds: told of each of them, for a list does not say whose it was. */
function taken(w: World, s: State, people: readonly Person[], say: Say) {
  const at = new Map<string, { who: string; from: number; to: number }[]>()
  for (const { id } of people)
    for (const m of s.lists[id]) {
      if (!m.site || arrives(m) > m.to) continue
      const l = at.get(m.site) ?? []
      at.set(m.site, l)
      // (one and the same who goes on there is there once)
      const own = l.findLast((q) => q.who === id)
      if (own && m.from - own.to < TICK && !m.way) own.to = m.to
      else l.push({ who: id, from: arrives(m), to: m.to })
    }
  for (const [id, l] of at) {
    const site = byId(w.sites, id)
    if (!site || l.length <= site.many) continue
    for (const q of l) {
      const there = l.filter((o) => o.from <= q.from && o.to > q.from + TICK)
      if (there.length > site.many) for (const o of there) say('taken', o.who, q.from, `${there.length} at ${id}, which holds ${site.many}`)
    }
  }
}
/** An open wish is of a person who is, and can be given: it asks for something, and the scene that follows has its place and its people. */
function wish(w: World, s: State, told: Told, say: Say) {
  if (!s.wish) return
  const { event, who, from } = s.wish
  const no = (what: string) => say('wish', who, from, `${event}: ${what}`)
  const [row, p] = [byId(w.rows.events, event), byId(w.people, who)]
  if (!p) return no('of nobody')
  if (!row?.asks) return no('asks for nothing')
  if (row.when.life && row.when.life !== p.life) no(`not of a ${p.life}`)
  const { good, words, thanks, scene } = row.asks
  if ((!good && !row.asks.call) || !words || !thanks) no('no good, no words or no thanks')
  const then = byId(w.rows.scenes, scene)
  if (!then) return no(`no scene ${scene}`)
  // (room for them all at one thing)
  const room = new Map<string, number>()
  for (const q of w.sites) if (then.by.includes(q.sort)) room.set(q.thing, (room.get(q.thing) ?? 0) + q.many)
  if (Math.max(0, ...room.values()) < then.roles.length) no(`no place for ${scene}`)
  const some = (roles: Scene['roles'], left: readonly Person[]): boolean => !roles.length || left.some((q) => Object.values(fits(q, roles[0])).every(Boolean) && some(roles.slice(1), left.filter((o) => o !== q))) // prettier-ignore
  if (!then.roles.some((r, k) => Object.values(fits(p, r)).every(Boolean) && some(then.roles.toSpliced(k, 1), w.people.filter((q) => q !== p)))) no(`nobody for ${scene}`) // prettier-ignore
  if (told.stirs?.some((q) => q.kind === 'give' && q.who === who && q.good === good && q.t >= from)) no('given, and still open')
}

/** What was shown stays true: before `t` everyone was where they were, at what they did. (Not a rule of one state, but of two:
 *  before and after something came.) */
export function changed(was: State, now: State, t: number): Fault[] {
  const out: Fault[] = []
  for (const [who, l] of Object.entries(was.lists)) {
    const next = now.lists[who] ?? []
    // (what is long over may have been let go of: from the first that is still there)
    const gone = Math.max(0, l.findIndex((m) => m.from === next[0]?.from)) // prettier-ignore
    for (const [k, m] of l.entries()) {
      if (m.from >= t - TICK) break
      if (k < gone) continue
      const n = next[k - gone]
      // (the one it came in the middle of may end sooner or later; no other)
      const same = n && JSON.stringify({ ...m, to: 0, since: 0 }) === JSON.stringify({ ...n, to: 0, since: 0 }) && (m.to < t - TICK ? n.to === m.to && n.since === m.since : n.to >= t - TICK)
      if (!same) {
        out.push({ rule: 'past', who, t: m.from, what: `${m.offer ?? m.scene ?? 'a stop'} was written anew, after it was (${hour(t)})` })
        break
      }
    }
  }
  return out
}

// ── what tells a good day from a dull one ──

export type Measures = {
  /** by person, the mean of the days: how many different things they are seen at (so none of the meals and sleep at home) */
  acts: Record<string, number>
  /** by person: what most of that time goes to (what is not seen counts here), and how much of it (0 to 1) */
  most: Record<string, { act: string; share: number }>
  /** by person: walking, of the time they are not asleep (0 to 1) */
  walks: Record<string, number>
  /** scenes that took place, a day */
  scenes: number
  /** by hour of the day: how many are seen, the mean */
  out: number[]
  /** the longest time, from seven to nine in the evening, in which nobody began what they were not yet seen at that day */
  dull: { from: number; secs: number }
  /** the two whose days are most alike: 0, the same things in the same order; 1, nothing in common */
  alike: { a: string; b: string; apart: number } | null
}
/** How many changes make one row of things the other, of the longer one's length. */
function unlike(a: readonly string[], b: readonly string[]): number {
  let row = b.map((_, k) => k + 1)
  a.forEach((x, i) => {
    let [corner, left] = [i, i + 1]
    row = b.map((y, k) => {
      left = Math.min(row[k] + 1, left + 1, corner + (x === y ? 0 : 1))
      corner = row[k]
      return left
    })
  })
  return a.length && b.length ? row[b.length - 1] / Math.max(a.length, b.length) : a.length || b.length ? 1 : 0
}
export function measures(w: World, s: State): Measures {
  // (whole days that are still there)
  const zero = Math.ceil(begins(s) / DAY - 1e-9)
  const days = Math.max(1, Math.floor(s.until / DAY + 1e-9) - zero)
  const start = zero * DAY
  const end = Math.min(s.until, start + days * DAY)
  const m: Measures = { acts: {}, most: {}, walks: {}, scenes: 0, out: Array.from({ length: 24 }, () => 0), dull: { from: 0, secs: 0 }, alike: null }
  /** the first time that day somebody is seen at something */
  const news: number[] = []
  const rows = new Map<string, string[][]>()
  const held = new Set<string>()
  for (const { id } of w.people) {
    const seen = Array.from({ length: days }, () => new Set<string>())
    const order: string[][] = Array.from({ length: days }, () => [])
    const time = new Map<string, number>()
    let [walk, wake] = [0, 0]
    for (const q of stretches(s.lists[id] ?? [])) {
      const [from, to] = [Math.max(q.from, start), Math.min(q.to, end)]
      if (to <= from) continue
      const what = q.m.offer ?? q.m.scene
      // (a meal or a sleep at home is no act of the day; a loaf shared on the bench is one, and so is a look at the clouds)
      const need = (byId(w.rows.offers, q.m.offer) ?? byId(w.rows.scenes, q.m.scene))?.need
      if (!q.hid || need !== 'sleep') wake += to - from
      if (q.walks) walk += to - from
      if (!q.hid) for (let t = from; t < to; ) {
        const next = Math.min(to, (Math.floor(t / HOUR + 1e-9) + 1) * HOUR)
        m.out[Math.floor(t / HOUR + 1e-9) % 24] += (next - t) / HOUR / days
        t = next
      } // prettier-ignore
      if (q.walks || !what) continue
      if (q.m.scene) held.add([q.m.scene, q.m.since, ...[id, ...(q.m.with ?? [])].toSorted()].join())
      if (!q.hid || (need !== 'sleep' && need !== 'food')) time.set(what, (time.get(what) ?? 0) + to - from)
      if (q.hid) continue
      const day = Math.floor(from / DAY) - zero
      if (!seen[day].has(what)) news.push(from)
      seen[day].add(what)
      if (order[day].at(-1) !== what) order[day].push(what)
    }
    m.acts[id] = seen.reduce((n, q) => n + q.size, 0) / days
    const all = [...time.values()].reduce((a, b) => a + b, 0)
    const [act, long] = [...time].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0])
    m.most[id] = { act, share: all ? long / all : 0 }
    m.walks[id] = wake ? walk / wake : 0
    rows.set(id, order)
  }
  m.scenes = held.size / days
  news.sort((a, b) => a - b)
  for (let d = 0; d < days; d++) {
    const [from, to] = [start + d * DAY + 7 * HOUR, Math.min(end, start + d * DAY + 21 * HOUR)]
    const marks = [from, ...news.filter((t) => t > from && t < to), to]
    for (let k = 1; k < marks.length; k++) if (marks[k] - marks[k - 1] > m.dull.secs) m.dull = { from: marks[k - 1], secs: marks[k] - marks[k - 1] }
  }
  const all = [...rows]
  all.forEach(([a, x], k) =>
    all.slice(k + 1).forEach(([b, y]) => {
      const apart = x.reduce((n, q, d) => n + unlike(q, y[d]), 0) / days
      if (!m.alike || apart < m.alike.apart) m.alike = { a, b, apart }
    }),
  )
  return m
}
