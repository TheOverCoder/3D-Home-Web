import { settled, surprise } from '../base/engine'
import place from '../place/engine'
import { ALL, EVENT_WORDS } from './events'
import { PEOPLE } from './lives'
import { PARTS } from '../../people/engine/parts'
import type { Card } from '../../people/engine/rules'
import { folk } from './who'
import { worldOf } from './of-place'
import { arrives, within } from '../../../src/life/read'
import { DAY, HOUR, INSIDE, byId, type Box, type Move, type Note, type Offer, type P, type Person, type Scene, type State, type Stir, type World } from '../../../src/life/rows'
import { caresOf } from '../../../src/life/care'
import { faults } from '../../../src/life/rules'
import { everyday, heard, tell } from './tell'
import { begin, stir, write } from '../../../src/life/write'

// The hunter's own tools for the people's line (update-v1/WORLD-PLAN.md, sections 4, 5, 7 and 8). A town out of its number,
// two weeks lived in it with whatever is thrown at it, and a judge of its own for the most basic things, written from the
// plan and not from rules.ts: it reads the lists only through read.ts (the contract of where someone is). What rules.ts says
// of the same days is kept beside it, so the two can be compared. Nothing here mends anything.

// ── a town ──

/** As the page makes it (page/joins.ts): five homes, what its people need, nobody but the five. */
const TOWN = { where: 'town', life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }
const towns = new Map<string, World | string>()
const cards = new Map(PARTS.map((p) => [p.id, p as Card]))
/** A place made to live in as the writer knows it; a text: why nobody can live there. `style`: another kind of place. `many`:
 *  so many random people in place of the five neighbours. `rooms`: its homes have rooms, and one house may be a bar or hold a party. */
export function townOf(n: number, style = 'town', many = 0, rooms = false): World | string {
  const key = `${style} ${n} ${many} ${rooms}`
  const was = towns.get(key)
  if (was) return was
  const plan = place.make(settled(place, { ...surprise(place, n, { style }).values, ...TOWN, where: style }), n)
  const r = worldOf(n, plan, ALL, many ? folk(cards, n, many).people : PEOPLE, rooms)
  const out = r.world ?? r.why
  if (towns.size > 40) towns.clear()
  towns.set(key, out)
  return out
}

// ── what is thrown at it ──

/** One thing that comes from outside, at a part of the whole time (0 to 1). What it is exactly is known only at its moment:
 *  whoever is seen then, a place nobody stands on, the wish that is open. */
export type Thrown = { at: number } & (
  | { does: 'stop'; who: number; secs: number; side: number }
  | { does: 'rain'; secs: number }
  | { does: 'box'; turn: number; far: number; half: P; yaw: number }
  | { does: 'give'; right: boolean }
  /** the state goes to text and comes back */
  | { does: 'text' }
  /** taken back in time: what was written after that moment is written again */
  | { does: 'back'; secs: number }
)
/** How it is called: all at once (0) or in pieces of so many seconds; how far ahead of the moment it is written before
 *  something comes (a page writes ahead); whether the state goes through text between any two calls. */
export type Calls = { piece: number; ahead: number; text: boolean }
export const AT_ONCE: Calls = { piece: 0, ahead: 0, text: false }

export type Lived = {
  w: World
  /** every move of the whole time: a writer lets go of what is long over, so it is gathered here as it goes */
  lists: Record<string, Move[]>
  notes: Note[]
  /** what came, as it was at its moment */
  stirs: Stir[]
  /** every wish that was open at the end of a call: what, whose, since when */
  wishes: { event: string; who: string; from: number; seen: number }[]
  /** the wishes that were answered rightly (the thing given, the one called spoken to), and when */
  gave: { who: string; from: number; t: number }[]
  /** how neglected each thing was at the end of each day (life/care.ts), when the world keeps an account of it */
  cares: { t: number; of: Readonly<Record<string, number>> }[]
  /** what the hunter saw go wrong while it ran: the past written anew, a state that is not text, not written as far as asked */
  wrong: string[]
  /** what rules.ts said of the states as they went, each once */
  ruled: string[]
  /** what could not be thrown: nobody to stop, no wish */
  skipped: number
  until: number
}
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const hour = (t: number) => `day ${Math.floor(t / DAY)} ${((t % DAY) / HOUR).toFixed(2)}h (${t.toFixed(2)})`
const bare = (m: Move) => JSON.stringify({ ...m, to: 0, since: 0 })

/** So many days lived, with all of it. Nothing it is given is changed. */
export function live(w: World, days: number, thrown: readonly Thrown[], how: Calls = AT_ONCE, judged = true, same?: readonly Stir[]): Lived {
  const end = days * DAY
  const out: Lived = { w, lists: Object.fromEntries(w.people.map((p) => [p.id, []])), notes: [], stirs: [], wishes: [], gave: [], cares: [], wrong: [], ruled: [], skipped: 0, until: end }
  const ruled = new Set<string>()
  let s = begin(w)
  const text = (why: string) => {
    const a = JSON.stringify(s)
    const back = JSON.parse(a) as State
    if (JSON.stringify(back) !== a) out.wrong.push(`text: the state is not the same there and back (${why})`)
    s = back
  }
  /** What is new goes into the whole lists; what was before `shown` must be as it was: the moment something came (`cut`: the
   *  move that ran then may end otherwise), or as far as it was written before a call that only goes on. */
  const gather = (cut: number | null, why: string, shown: number) => {
    for (const { id } of w.people) {
      const [all, l] = [out.lists[id], s.lists[id] ?? []]
      if (!l.length) {
        out.wrong.push(`hole ${id}: no list at all (${why})`)
        continue
      }
      let k = all.findIndex((m) => m.from >= l[0].from - 1e-9)
      if (k < 0) k = all.length
      if (all.length && k === all.length && Math.abs(all[k - 1].to - l[0].from) > 1e-6)
        out.wrong.push(`hole ${id}: what was let go of ends at ${hour(all[k - 1].to)}, and the list begins at ${hour(l[0].from)} (${why})`)
      for (let i = k; i < all.length; i++) {
        const [was, now] = [all[i], l[i - k]]
        if (was.from >= shown - 1e-9) break
        const running = was.to > shown - 1e-9
        const same = now && bare(was) === bare(now) && (running || (now.to === was.to && now.since === was.since))
        if (!same) {
          out.wrong.push(
            `past ${id}: ${was.offer ?? was.scene ?? 'a stop'} of ${hour(was.from)} was written anew after ${hour(shown)} was shown (${why}): ${JSON.stringify(was)} became ${JSON.stringify(now)}`,
          )
          break
        }
      }
      all.length = k
      all.push(...l)
    }
    // (the state holds the notes of its last days, all of them: before its first one, what was gathered stays)
    const lo = Math.min(cut ?? Infinity, ...s.notes.map((n) => n.t))
    out.notes = [...out.notes.filter((n) => n.t < lo), ...s.notes.filter((n) => n.t >= lo)]
    if (s.wish && !out.wishes.some((q) => q.event === s.wish!.event && q.who === s.wish!.who && q.from === s.wish!.from)) out.wishes.push({ ...s.wish, seen: s.until })
  }
  /** rules.ts, once a day of what is written (its states hold two and a half days) */
  let judgedTo = 0
  const judge = (force = false) => {
    if (!judged || (!force && s.until - judgedTo < DAY)) return
    judgedTo = s.until
    for (const f of faults(w, s, { stirs: out.stirs })) {
      const key = `${f.rule} ${f.who} ${f.t.toFixed(2)}`
      if (ruled.has(key)) continue
      ruled.add(key)
      out.ruled.push(`${f.rule} ${f.who}: ${f.what}`)
    }
  }
  const on = (to: number, why: string) => {
    while (s.until < to) {
      // (a writer lets go of what is over two days and more: a call is a day at most, so that nothing is lost between two)
      const next = Math.min(to, s.until + Math.min(how.piece || DAY, DAY))
      const was = s.until
      s = write(w, s, next)
      if (s.until < next) {
        out.wrong.push(`until: asked to ${hour(next)}, written to ${hour(s.until)} (${why})`)
        break
      }
      if (how.text) text(why)
      gather(null, why, was)
      // (at each midnight that was just written: how the things are kept)
      if (w.left && Math.floor(s.until / DAY) > Math.floor(was / DAY)) {
        const t = Math.floor(s.until / DAY) * DAY
        if (!out.cares.some((c) => c.t === t)) out.cares.push({ t, of: caresOf(w, s, t) })
      }
      judge()
    }
  }
  /** something comes, into what is written */
  const comes = (what: Stir) => {
    const before = s.until
    const frozen = JSON.stringify(what)
    s = stir(w, s, what)
    if (JSON.stringify(what) !== frozen) out.wrong.push(`given: ${frozen} was changed by the writer`)
    if (s.until < Math.min(what.t, before)) out.wrong.push(`until: after ${frozen} written to ${hour(s.until)} only`)
    out.stirs.push(what)
    if (how.text) text(frozen)
    gather(what.t, frozen, what.t)
    judge()
  }
  // (what came to another writing of these days, just as it came there: what is thrown finds a wish by how far it is written)
  for (const what of same ?? []) {
    on(Math.min(end, what.t + how.ahead), 'on')
    comes(what)
  }
  const all = (same ? [] : thrown).map((q) => ({ ...q, t: Math.min(end - 1, Math.max(1, q.at * end)) })).toSorted((a, b) => a.t - b.t)
  for (const q of all) {
    let { t } = q
    on(Math.min(end, t + how.ahead), 'on')
    if (q.does === 'text') {
      text('asked')
      continue
    }
    if (q.does === 'back') {
      // (nothing came, only the clock: what was decided after that goes, and is decided again)
      const to = Math.max(0, t - q.secs)
      s = { ...s, until: Math.min(s.until, to) }
      out.stirs = out.stirs.filter((o) => o.t < to)
      for (const l of Object.values(out.lists)) while (l.length && l[l.length - 1].from >= to) l.pop()
      out.notes = out.notes.filter((n) => n.t < to)
      out.wishes = out.wishes.filter((o) => o.from < to)
      out.gave = out.gave.filter((o) => o.t < to)
      out.cares = out.cares.filter((o) => o.t <= to)
      judgedTo = Math.min(judgedTo, to)
      continue
    }
    let what: Stir | null = null
    if (q.does === 'stop') {
      const seen = w.people.flatMap((p) => {
        const here = hereAt(out.lists[p.id], t)
        return here && !here.hidden ? [{ who: p.id, at: here.at }] : []
      })
      if (seen.length) {
        const { who, at } = seen[q.who % seen.length]
        what = { kind: 'stop', t, who, secs: q.secs, by: [at[0] + Math.sin(q.side * 6.3), at[1] + Math.cos(q.side * 6.3)] }
      }
    } else if (q.does === 'rain') what = { kind: 'rain', t, to: t + q.secs }
    else if (q.does === 'box') {
      const at: P = [w.mid[0] + Math.sin(q.turn * 6.3) * q.far * w.r, w.mid[1] + Math.cos(q.turn * 6.3) * q.far * w.r]
      // (a thing is put down in the way: not on a mark, before a door or on somebody's feet)
      const most = Math.hypot(...q.half) + 0.5
      const near = [...w.sites.map((o) => o.foot), ...w.people.flatMap((p) => hereAt(out.lists[p.id], t)?.at ?? [])]
      if (near.every((p) => dist(p as P, at) >= most)) what = { kind: 'block', t, box: { at, half: q.half, yaw: q.yaw * 3 } }
    } else {
      // (a wish does not come every day: the next one of this day is waited for)
      const open = out.wishes.findLast((o) => o.from <= t + DAY / 2 && !out.gave.some((g) => g.who === o.who && g.from === o.from))
      if (open && s.wish && s.wish.from === open.from) {
        t = Math.max(t, open.from + 1)
        on(Math.min(end, t + how.ahead), 'on')
        const asks = byId(w.rows.events, open.event)?.asks
        const called = asks?.call && w.people.find((p) => p.life === asks.call && p.id !== open.who)
        if (asks?.call) {
          // (someone to call: the player speaks to them, and they come)
          const here = called && hereAt(out.lists[called.id], t)
          if (called && here && !here.hidden && q.right) what = { kind: 'stop', t, who: called.id, secs: 3, by: [here.at[0] + 1, here.at[1]] }
        } else what = { kind: 'give', t, who: open.who, good: q.right ? (asks?.good ?? 'nothing') : 'mud' }
        if (what && q.right && t < end) out.gave.push({ who: open.who, from: open.from, t })
      }
    }
    if (!what || t >= end) {
      out.skipped++
      continue
    }
    comes(what)
  }
  on(end, 'the end')
  judge(true)
  return out
}

// ── where someone is, from the whole lists ──

/** The move that runs at a moment (the last that has begun), by halving. */
const moveAt = (l: readonly Move[], t: number): number => {
  let [a, b] = [0, l.length - 1]
  while (a < b) {
    const k = (a + b + 1) >> 1
    if (l[k].from <= t) a = k
    else b = k - 1
  }
  return a
}
const hereAt = (l: readonly Move[], t: number): { at: P; hidden: boolean; m: Move } | null => {
  if (!l.length) return null
  const m = l[moveAt(l, t)]
  return { at: within(m, t), hidden: !!m.hides && t >= arrives(m), m }
}

// ── the judge of its own ──

/** How far a point is inside a box (above nothing: outside it). Measured here anew. */
function inBox(b: Box, p: P): number {
  const [dx, dz, c, s] = [p[0] - b.at[0], p[1] - b.at[1], Math.cos(b.yaw), Math.sin(b.yaw)]
  return Math.max(Math.abs(dx * c - dz * s) - b.half[0], Math.abs(dx * s + dz * c) - b.half[1])
}
/** Whether a point is inside a ring of points (crossings counted). */
function inRing(ring: readonly P[], p: P): boolean {
  let inside = false
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
    const [a, b] = [ring[j], ring[k]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1])) inside = !inside
  }
  return inside
}
/** Nearer than this, two middles are through one another (the plan, 5.6). */
export const NEAR = 0.44
/** The last step to their own seat or scene, and the first away from it (the plan lets seats of one thing and the roles of one
 *  scene off; a body gets there and leaves by one step). */
const STEP = 0.8
/** A body's middle may be this far inside a box before it is "through" it: nothing. The grid keeps 0.22 m. */
const IN = 0
/** How often a body is looked at (seconds). At 1.3 m/s two who walk towards each other come 0.13 m nearer in one look. */
const LOOK = 0.05
/** What comes from outside is heeded within this (5.13: "within two seconds"). */
const HEEDS = 2
/** A stop lasts this at most (5.13). */
const STAYS = 8
/** How long one may stay in a scene after the others left, or a scene may go on over its time (5.3: the round is finished). */
const LINGERS = 12
/** How long one who stood where a thing is put down has to come out of it. */
const OUT = 10

export type Found = { rule: string; who: string; t: number; what: string }
type Run = { p: Person; l: readonly Move[]; k: number; m: Move; there: number; at: P; has?: boolean; hidden: boolean; walks: boolean }

/** All that is wrong in what was lived, from `from` to `to`: the most basic things, each told once a stretch. */
export function judged(v: Lived, from = 0, to = v.until): Found[] {
  const { w } = v
  const out: Found[] = []
  const last = new Map<string, number>()
  /** one stretch of a fault is told once, however many looks see it */
  const say = (rule: string, who: string, t: number, what: string, gap = 1) => {
    const key = `${rule} ${who}`
    if (t - (last.get(key) ?? -Infinity) > gap) out.push({ rule, who, t, what: `${what} at ${hour(t)}` })
    last.set(key, t)
  }
  const site = new Map(w.sites.map((q) => [q.id, q]))
  const offer = new Map(w.rows.offers.map((q) => [q.id, q]))
  const scene = new Map(w.rows.scenes.map((q) => [q.id, q]))
  const people = w.people.filter((p) => v.lists[p.id]?.length)
  for (const p of w.people) if (!v.lists[p.id]?.length) out.push({ rule: 'hole', who: p.id, t: 0, what: 'no list' })

  // ── each list by itself ──
  for (const p of people) {
    const l = v.lists[p.id]
    if (l[0].from > 1e-6) say('hole', p.id, 0, `the list begins at ${l[0].from}`)
    if (l[l.length - 1].to < to - 1e-6) say('hole', p.id, l[l.length - 1].to, `the list ends before ${hour(to)}`)
    let held = new Set<string>()
    l.forEach((m, k) => {
      const next = l[k + 1]
      for (const [name, x] of Object.entries({ from: m.from, to: m.to, yaw: m.yaw, x: m.at?.[0], z: m.at?.[1], walk: m.walk ?? 1, since: m.since ?? 0, seat: m.seat ?? 0 }))
        if (typeof x !== 'number' || !Number.isFinite(x)) say('number', p.id, m.from || 0, `${name} of move ${k} is ${x}`, -1)
      for (const q of m.way ?? []) if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) say('number', p.id, m.from, `a corner of move ${k} is ${q.join()}`, -1)
      if (m.to < m.from) say('back', p.id, m.from, `move ${k} ends before it begins`, -1)
      if (next && Math.abs(next.from - m.to) > 1e-6) say('hole', p.id, m.to, `move ${k} ends at ${m.to} and the next begins at ${next.from}`, -1)
      // (a jump: the next begins where they were when this one ended, on its way or there)
      if (next) {
        const was = within(m, m.to)
        const off = dist(next.way?.[0] ?? next.at, was)
        if (off > 0.02) say('jump', p.id, next.from, `${(off * 100).toFixed(0)} cm from where they were, into ${next.offer ?? next.scene ?? 'a stop'}`, -1)
      }
      if (m.way && m.way.length > 1 && dist(m.way[m.way.length - 1], m.at) > 0.02)
        say('jump', p.id, m.from, `the way of ${m.offer ?? m.scene ?? 'a stop'} ends ${dist(m.way[m.way.length - 1], m.at).toFixed(2)} m from where they stand`, -1)
      if (m.to < from || m.from > to) return
      if (!m.why) say('why', p.id, m.from, `${m.offer ?? m.scene ?? 'a stop'} has no why`, -1)
      if (!m.sign || !(m.sign.hand || m.sign.picture || m.sign.line)) say('sign', p.id, m.from, `${m.offer ?? m.scene ?? 'a stop'} shows nothing`, -1)
      const [o, sc, at] = [offer.get(m.offer ?? ''), scene.get(m.scene ?? ''), site.get(m.site ?? '')]
      if ((m.offer && !o) || (m.scene && !sc)) return say('row', p.id, m.from, `no such row: ${m.offer ?? m.scene}`, -1)
      if (o?.here && (at || m.way || m.hides)) say('where', p.id, m.from, `${o.id} is done on the spot, and not at ${m.site ?? 'the end of a way'}`, -1)
      if ((o || sc) && !at && !o?.here) say('row', p.id, m.from, `${m.offer ?? m.scene} at a site that is none: ${m.site}`, -1)
      // (seen in the open, not seen inside)
      if (!!at && INSIDE.has(at.sort) !== !!m.hides) say('hides', p.id, m.from, `${m.offer ?? m.scene} at ${at.id}: ${m.hides ? 'not seen in the open' : 'seen inside'}`, -1)
      if (!at && m.hides) say('hides', p.id, m.from, 'not seen, at no site', -1)
      const done = arrives(m) <= m.to
      // (a party and a bar: nobody young in a bar, nobody at all while it is shut but who lives there, and what is only for
      // such a place is done in no other)
      const hall = w.areas?.find((a) => a.of !== undefined && a.of === at?.of && a.tags.some((id) => id === 'party' || id === 'bar'))
      const act = (o ?? sc)?.id
      /** hours since five in the afternoon: a party begins then, and a bar is shut at two, but for who had set off */
      const evening = ((m.from % DAY) / HOUR + 7) % 24
      if (hall?.tags.includes('bar') && at?.of !== p.home && (p.age ?? 0) < 18) say('area', p.id, m.from, `${act} in a bar, ${p.age ?? 'of no age'}`, -1)
      if (hall && at?.of !== p.home && evening > 9.9) say('area', p.id, m.from, `${act} at ${at?.id}, and it is shut`, -1)
      if (!hall && at && at.sort !== 'home' && (o ?? sc)?.in?.every((id) => id === 'party' || id === 'bar')) say('area', p.id, m.from, `${act} at ${at.id}, which is no such place`, -1)
      if (o && at) {
        // (5.27: an act that belongs to a thing happens only there; whoever has no house does at the road what is done at home)
        if (!o.by.includes(at.sort) && !(at.id === p.home && o.by.includes('home'))) say('where', p.id, m.from, `${o.id} at a ${at.sort} (${at.id})`, -1)
        if (!(m.hides && !m.act) && m.act !== o.act) say('act', p.id, m.from, `${o.id} is played as ${m.act}, not ${o.act}`, -1)
        if (o.who && (o.who === 'kid') !== !!p.kid) say('child', p.id, m.from, `${o.id} is only for a ${o.who}`, -1)
        if (o.life && !o.life.includes(p.life)) say('life', p.id, m.from, `${o.id} is not for a ${p.life}`, -1)
        if ((at.sort === 'home' && at.id !== p.home) || (at.of !== undefined && at.of !== p.home && !hall)) say('house', p.id, m.from, `${o.id} in ${at.id}, and lives in ${p.home}`, -1)
        if (o.months && w.month !== undefined && !o.months.includes(w.month)) say('month', p.id, m.from, `${o.id} in month ${w.month}`, -1)
        if (dist(m.at, at.foot) > 0.02) say('where', p.id, m.from, `${o.id}: stands ${dist(m.at, at.foot).toFixed(2)} m from ${at.id}`, -1)
        // (5.14: what needs dry weather is not done in the rain, but under a roof, two seconds after it began)
        if (o.dry && done && !at.roof)
          for (const r of v.stirs) {
            if (r.kind !== 'rain') continue
            const wet = Math.max(r.t + HEEDS, arrives(m))
            if (wet < Math.min(r.to, m.to) - 0.01) say('wet', p.id, wet, `${o.id} in the rain, for ${(Math.min(r.to, m.to) - wet).toFixed(1)} s`, -1)
          }
        // (hands: what it takes was left by something done before)
        if (o.takes && !held.has(o.takes)) say('hand', p.id, m.from, `${o.id} takes a ${o.takes} that nothing left in their hands`, -1)
        if (done && m.to - arrives(m) > 1) {
          if (o.takes) held.delete(o.takes)
          if (o.leaves) held.add(o.leaves)
        }
      }
      // (what is seen in the hand is the row's own, or was taken)
      const hand = m.sign?.hand
      const kept = !o && !sc ? l[k - 1]?.sign?.hand : undefined
      if (hand && hand !== (o ?? sc)?.sign.hand && hand !== kept && !held.has(hand)) say('hand', p.id, m.from, `${m.offer ?? m.scene ?? 'a stop'}: a ${hand} in the hand, from nowhere`, -1)
      if (at?.sort === 'home' && done && o && !o.leaves) held = new Set()
      if (sc && at) {
        const roles = sc.roles.filter((r) => (m.hides && !m.act) || r.act === m.act)
        if (!roles.length) say('act', p.id, m.from, `${sc.id}: ${m.act} is none of its roles`, -1)
        else if (!roles.some((r) => !r.who || (r.who === 'kid') === !!p.kid)) say('child', p.id, m.from, `${sc.id}: ${m.act} is a role for a ${roles[0].who}`, -1)
        else if (!roles.some((r) => !r.life || r.life === p.life)) say('life', p.id, m.from, `${sc.id}: ${m.act} is a role for a ${roles[0].life}`, -1)
        if (!sc.by.includes(at.sort)) say('where', p.id, m.from, `${sc.id} at a ${at.sort} (${at.id})`, -1)
        together(v, p, m, sc, say)
      }
    })
    // (a stop: within two seconds they stand and look at who spoke; eight seconds at most)
    for (const q of v.stirs) {
      if (q.kind !== 'stop' || q.who !== p.id || q.t < from || q.t > to - 20) continue
      if (v.stirs.some((o) => o !== q && o.t >= q.t - 0.01 && o.t < q.t + 12)) continue
      // (the stop itself: a move that is no row's, begun within two seconds)
      const m = l.find((o) => o.from >= q.t - 0.01 && o.from <= q.t + HEEDS && !o.offer && !o.scene)
      if (!m) {
        say('stop', p.id, q.t, `stopped, and goes on with ${((o) => o.offer ?? o.scene)(l[moveAt(l, q.t + HEEDS)])}`, -1)
        continue
      }
      const here = within(m, m.from)
      if (m.way) say('stop', p.id, q.t, 'stopped, and walks', -1)
      if (dist(here, within(l[moveAt(l, q.t)], q.t)) > 1.3 * HEEDS) say('stop', p.id, q.t, 'stopped far from where they were spoken to', -1)
      if (Math.cos(Math.atan2(q.by[0] - here[0], q.by[1] - here[1]) - m.yaw) < 0.8) say('stop', p.id, q.t, 'stopped, and does not turn to who spoke', -1)
      if (m.to - m.from > STAYS + 0.01) say('stop', p.id, q.t, `stays ${(m.to - m.from).toFixed(1)} s, and eight is the most`, -1)
    }
  }
  // (how things are kept is a number from 0 to 1, of a thing that is there)
  const names = new Set([...w.sites.map((q) => q.thing), ...w.sites.map((q) => /^([a-z]+\d+\.\d+):/.exec(q.thing)?.[1] ?? q.thing)])
  for (const c of v.cares)
    for (const [name, x] of Object.entries(c.of)) {
      if (!Number.isFinite(x) || x < 0 || x > 1) say('care', name, c.t, `kept at ${x}`, -1)
      if (!names.has(name)) say('care', name, c.t, 'an account of a thing that is not there', -1)
    }
  daily(v, people, from, to, say)
  bodies(v, people, from, to, say)
  crowded(v, people, from, to, say)
  wished(v, say)
  return out.toSorted((a, b) => a.t - b.t)
}
type Say = (rule: string, who: string, t: number, what: string, gap?: number) => void

/** A scene: everyone of it is there when it begins, each in a role of their own, at one thing; and it ends. */
function together(v: Lived, p: Person, m: Move, sc: Scene, say: Say) {
  if (m.since === undefined) return say('scene', p.id, m.from, `${sc.id} does not say since when`, -1)
  // (cut before it began: it was not)
  if (m.to <= m.since + 0.01) return
  const mine = v.lists[p.id]
  // (cut in the middle and gone on with: the first part of it tells)
  if (mine.some((q) => q !== m && q.scene === m.scene && q.since === m.since && q.from < m.from)) return
  if (arrives(m) > m.since + 0.01) say('scene', p.id, m.since, `${sc.id} began ${(arrives(m) - m.since).toFixed(1)} s before they came`, -1)
  const all = [p.id, ...(m.with ?? [])]
  if (new Set(all).size !== sc.roles.length) say('scene', p.id, m.since, `${sc.id} with ${all.length} of them, and it has ${sc.roles.length} roles`, -1)
  const acts: { p: Person; act?: string }[] = [{ p, act: m.act }]
  let end = Math.max(...mine.filter((q) => q.scene === m.scene && q.since === m.since).map((q) => q.to))
  for (const id of m.with ?? []) {
    const o = byId(v.w.people, id)
    const theirs = (v.lists[id] ?? []).filter((q) => q.scene === m.scene && q.since === m.since && q.with?.includes(p.id))
    if (!o || !theirs.length || theirs[0].to <= m.since + 0.01) {
      say('scene', p.id, m.since, `${sc.id}: ${id} is not in it`, -1)
      continue
    }
    const q = theirs[0]
    acts.push({ p: o, act: q.act })
    if (arrives(q) > m.since + 0.01) say('scene', p.id, m.since, `${sc.id}: began ${(arrives(q) - m.since).toFixed(1)} s before ${id} came`, -1)
    const [a, b] = [v.w.sites.find((x) => x.id === m.site), v.w.sites.find((x) => x.id === q.site)]
    if (a?.thing !== b?.thing) say('scene', p.id, m.since, `${sc.id}: at ${m.site}, and ${id} at ${q.site}`, -1)
    // (as far apart as the row says, give or take: at one spot they stand round it, at seats each on their own)
    const far = dist(m.at, q.at)
    // (round one long table each has a seat of their own: as far as the table is long)
    if (far > Math.max(sc.apart * sc.roles.length, a && a.thing === b?.thing && (a.sort === 'table' || a.sort === 'seat') ? 4.5 : 3) + 0.05)
      say('scene', p.id, m.since, `${sc.id}: ${far.toFixed(2)} m from ${id}`, -1)
    const theirEnd = Math.max(...theirs.map((x) => x.to))
    if (end - theirEnd > LINGERS + 0.01 && p.id < id) say('alone', p.id, theirEnd, `${sc.id}: goes on ${(end - theirEnd).toFixed(0)} s after ${id} left`, -1)
    end = Math.max(end, theirEnd)
  }
  const cast = (roles: Scene['roles'], who: typeof acts): boolean =>
    !who.length ||
    roles.some(
      (r, k) => (!who[0].act || r.act === who[0].act) && (!r.who || (r.who === 'kid') === !!who[0].p.kid) && (!r.life || r.life === who[0].p.life) && cast(roles.toSpliced(k, 1), who.slice(1)),
    )
  if (acts.length === sc.roles.length && all.every((id) => p.id <= id) && !cast(sc.roles, acts))
    say('scene', p.id, m.since, `${sc.id}: ${acts.map((q) => `${q.p.id} ${q.act}`).join(', ')} are not its roles`, -1)
  if (m.to - m.since > sc.secs[1] + LINGERS + 0.01) say('ends', p.id, m.since + sc.secs[1], `${sc.id} goes on for ${(m.to - m.since).toFixed(0)} s, and is ${sc.secs[1]} at most`, -1)
}

/** Every day everyone sleeps at home and eats. */
function daily(v: Lived, people: readonly Person[], from: number, to: number, say: Say) {
  const need = (m: Move) => (byId(v.w.rows.offers, m.offer) ?? byId(v.w.rows.scenes, m.scene))?.need
  for (const p of people) {
    const l = v.lists[p.id]
    for (let d = Math.ceil(from / DAY); (d + 1) * DAY <= to + 1e-6; d++) {
      // (asleep at three at night, at home)
      const t = d * DAY + 3 * HOUR
      const m = l[moveAt(l, t)]
      const at = v.w.sites.find((q) => q.id === m.site)
      if (need(m) !== 'sleep' || t < arrives(m) || !m.hides || at?.id !== p.home) say('awake', p.id, t, `at three at night: ${m.offer ?? m.scene ?? 'a stop'} at ${m.site ?? 'no site'}`, -1)
      const day = l.filter((q) => q.to > d * DAY && q.from < (d + 1) * DAY)
      const secs = (what: string) => day.filter((q) => need(q) === what).reduce((n, q) => n + Math.max(0, Math.min(q.to, (d + 1) * DAY) - Math.max(arrives(q), d * DAY)), 0)
      if (secs('sleep') < 4 * HOUR) say('sleep', p.id, d * DAY, `sleeps ${(secs('sleep') / HOUR).toFixed(1)} hours in day ${d}`, -1)
      const meals = day.filter((q) => need(q) === 'food' && q.to - Math.max(arrives(q), q.since ?? 0) > 3).length
      if (!meals) say('hungry', p.id, d * DAY, `eats nothing in day ${d}`, -1)
    }
  }
}

/** Bodies: never through one another, in a box, in the water or off the ground. Looked at every twentieth of a second while
 *  somebody walks. */
function bodies(v: Lived, people: readonly Person[], from: number, to: number, say: Say) {
  const { w } = v
  const boxes = w.boxes.map((b) => ({ b, r: Math.hypot(b.half[0], b.half[1]) }))
  const stands = (w.loose ?? []).flatMap((l) => l.stands.map((id) => ({ b: { ...w.sites.find((q) => q.id === id)!, half: l.half }, r: Math.hypot(...l.half) })))
  const late = v.stirs.flatMap((q) => (q.kind === 'block' ? [{ t: q.t, b: q.box, r: Math.hypot(q.box.half[0], q.box.half[1]), free: new Set<string>() }] : []))
  const site = new Map(w.sites.map((q) => [q.id, q]))
  const runs: Run[] = people.map((p) => {
    const l = v.lists[p.id]
    const k = moveAt(l, from)
    return { p, l, k, m: l[k], there: arrives(l[k]), at: l[k].at, hidden: false, walks: false }
  })
  /** what they are close by: their own seat's thing and scene, on the last step to it and the first from it; not moved since, what was before too */
  const by = (r: Run): string[] => {
    const names = (m: Move) => [m.seat !== undefined && `on ${site.get(m.site ?? '')?.thing}`, m.scene && `in ${m.scene} ${m.since}`].filter((x): x is string => !!x)
    const was = r.l[r.k - 1]
    return [...(!r.walks || dist(r.at, r.m.at) < STEP ? names(r.m) : []), ...(was && dist(r.at, was.at) < (r.walks ? STEP : 0.02) ? names(was) : [])]
  }
  const ground = (r: Run, t: number) => {
    const p = r.at
    if (dist(p, w.mid) > w.r + 0.01) say('off', r.p.id, t, `${(dist(p, w.mid) - w.r).toFixed(2)} m off the ground`)
    if (w.pond && inRing(w.pond, p)) say('water', r.p.id, t, `in the water (${r.m.offer ?? r.m.scene ?? 'a stop'})`)
    const was = r.l[r.k - 1]
    // (the plan, 5.7: the last step on to a seat is let off the walls; and the first one off it)
    const step = (r.m.seat !== undefined && dist(p, r.m.at) < STEP) || (r.walks && was?.seat !== undefined && dist(p, was.at) < STEP)
    if (step) return
    // (where a bench is carried to is as hard, but for the two who have it between them)
    if (r.m.scene && w.rows.scenes.find((q) => q.id === r.m.scene)?.haul && r.m.from > r.m.since!) r.has = true
    else if (r.m.offer || (r.m.scene && r.m.from <= r.m.since! && r.walks)) r.has = false
    for (const { b, r: reach } of r.has ? boxes : [...boxes, ...stands]) {
      if (Math.abs(p[0] - b.at[0]) > reach || Math.abs(p[1] - b.at[1]) > reach) continue
      const g = inBox(b, p)
      if (g < -IN) say('box', r.p.id, t, `${(-g).toFixed(2)} m inside the box at ${b.at.map((x) => x.toFixed(1)).join()} (${r.m.offer ?? r.m.scene ?? 'a stop'})`)
    }
    for (const q of late) {
      if (t < q.t) continue
      const g = inBox(q.b, p)
      // (whoever stood there when it was put down has ten seconds to come out; from then on it is a box like any)
      if (g >= 0 || t > q.t + OUT) q.free.add(r.p.id)
      if (g < -IN && (q.free.has(r.p.id) || t > q.t + OUT)) say('box', r.p.id, t, `${(-g).toFixed(2)} m inside the box put down at ${hour(q.t)}`)
    }
  }
  let still = false
  for (let n = Math.ceil(from / LOOK); n * LOOK <= to; n++) {
    const t = n * LOOK
    let moved = false
    for (const r of runs) {
      let turned = false
      while (r.k < r.l.length - 1 && r.l[r.k + 1].from <= t) {
        r.k++
        turned = true
      }
      if (turned) {
        r.m = r.l[r.k]
        r.there = arrives(r.m)
      }
      const walks = !!r.m.way && t < r.there
      const hidden = !!r.m.hides && t >= r.there
      if (walks || turned || r.walks || hidden !== r.hidden) {
        r.at = walks ? within(r.m, t) : r.m.at
        // (cut on its way: they stand where they were)
        if (!walks && r.m.way && r.m.to < r.there) r.at = within(r.m, Math.min(t, r.m.to))
        moved = true
        r.walks = walks
        r.hidden = hidden
        if (!hidden) ground(r, t)
      }
    }
    if (!moved && still) {
      // (a box put down among those who stand)
      for (const q of late) if (Math.abs(t - q.t - OUT) < LOOK || Math.abs(t - q.t) < LOOK) for (const r of runs) if (!r.hidden) ground(r, t)
      continue
    }
    still = !moved
    for (let a = 0; a < runs.length; a++) {
      const p = runs[a]
      if (p.hidden) continue
      for (let b = a + 1; b < runs.length; b++) {
        const q = runs[b]
        if (q.hidden) continue
        const d = Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1])
        if (d >= NEAR - 1e-6) continue
        const mine = by(p)
        if (by(q).some((x) => mine.includes(x))) continue
        // (whose it is: who walks into the other; both or none, who set off last)
        const first = p.walks !== q.walks ? p.walks : p.m.from > q.m.from
        const [x, y] = first ? [p, q] : [q, p]
        say(
          'through',
          x.p.id,
          t,
          `${d.toFixed(2)} m from ${y.p.id} (${x.walks ? 'walking to ' : ''}${x.m.offer ?? x.m.scene ?? 'a stop'}, and ${y.walks ? 'walking to ' : ''}${y.m.offer ?? y.m.scene ?? 'a stop'})`,
        )
      }
    }
  }
}

/** Never more at a spot than it holds, from when they are there until they leave. */
function crowded(v: Lived, people: readonly Person[], from: number, to: number, say: Say) {
  const at = new Map<string, { who: string; from: number; to: number }[]>()
  for (const { id } of people)
    for (const m of v.lists[id]) {
      if (!m.site || arrives(m) >= m.to || m.to < from || m.from > to) continue
      const l = at.get(m.site) ?? []
      at.set(m.site, l)
      const own = l.findLast((q) => q.who === id)
      if (own && m.from - own.to < 0.01 && !m.way) own.to = m.to
      else l.push({ who: id, from: arrives(m), to: m.to })
    }
  for (const [id, l] of at) {
    const s = v.w.sites.find((q) => q.id === id)
    if (!s || INSIDE.has(s.sort) || l.length <= s.many) continue
    for (const q of l) {
      const there = l.filter((o) => o.from <= q.from && o.to > q.from + 0.01)
      if (there.length > s.many) say('two', q.who, q.from, `${there.length} at ${id}, which holds ${s.many}: ${there.map((o) => o.who).join(', ')}`, -1)
    }
  }
}

/** A wish is somebody's, asks for something, and what follows it can be played here; one that was given is not asked again. */
function wished(v: Lived, say: Say) {
  const { w } = v
  for (const q of v.wishes) {
    const no = (what: string) => say('wish', q.who, q.from, `${q.event}: ${what}`, -1)
    const [e, p] = [byId(w.rows.events, q.event), byId(w.people, q.who)]
    if (!p) {
      no('of nobody')
      continue
    }
    if (!e?.asks) {
      no('asks for nothing')
      continue
    }
    if (e.when.life && e.when.life !== p.life) no(`not a wish of a ${p.life}`)
    if ((!e.asks.good && !e.asks.call) || !e.asks.words || !e.asks.thanks) no('no good and nobody to call, no words or no thanks')
    if (e.asks.call && !w.people.some((o) => o.life === e.asks!.call && o.id !== q.who)) no(`asks to call a ${e.asks.call}, and there is none`)
    const then = byId(w.rows.scenes, e.asks.scene)
    if (!then) {
      no(`the scene ${e.asks.scene} is none`)
      continue
    }
    const room = new Map<string, number>()
    for (const s of w.sites) if (then.by.includes(s.sort) && !INSIDE.has(s.sort)) room.set(s.thing, (room.get(s.thing) ?? 0) + s.many)
    if (Math.max(0, ...room.values()) < then.roles.length) no(`nowhere for ${then.id}, which follows it`)
    const fits = (o: Person, r: Scene['roles'][number]) => (!r.who || (r.who === 'kid') === !!o.kid) && (!r.life || r.life === o.life)
    const fill = (roles: Scene['roles'], left: readonly Person[]): boolean => !roles.length || left.some((o) => fits(o, roles[0]) && fill(roles.slice(1), left.filter((x) => x !== o))) // prettier-ignore
    if (!then.roles.some((r, k) => fits(p, r) && fill(then.roles.toSpliced(k, 1), w.people.filter((o) => o !== p)))) no(`nobody for ${then.id}, which follows it`) // prettier-ignore
    // (given the right thing: it is not open any more, and what was promised comes that day)
    const given = v.gave.find((g) => g.who === q.who && g.from === q.from)
    if (!given) continue
    const again = v.wishes.find((o) => o !== q && o.event === q.event && o.who === q.who && o.from === q.from && o.seen > given.t + 1)
    if (again) no('given, and still open')
    // (what was promised comes: by the end of the next day, for a gift late in the evening finds them going to bed)
    // (it is out of doors: a rain of a day and more, which only a hunt throws, holds it up until it is over)
    const dry = v.stirs.reduce((t, r) => (r.kind === 'rain' && r.t < (Math.floor(t / DAY) + 2) * DAY ? Math.max(t, r.to) : t), given.t)
    const by = (Math.floor(dry / DAY) + 2) * DAY
    if (by <= v.until && !v.lists[q.who].some((m) => m.scene === then.id && m.from >= given.t && m.from < by && m.to > (m.since ?? Infinity)))
      say('thanks', q.who, given.t, `${q.event} was given, and ${then.id} did not follow by the end of the next day`, -1)
  }
}

// ── what is told ──

/** What is told of the days is what happened, in words that are whole: nothing of a pattern left in them, nobody named who was
 *  not there, and each note has its move. */
export function toldWrong(v: Lived, days: number): Found[] {
  const { w } = v
  const out: Found[] = []
  const s: State = { until: v.until, lists: v.lists, notes: v.notes, wish: null, minds: null }
  for (const p of w.people) {
    for (let d = 0; d < days; d++) {
      let lines: string[]
      try {
        lines = tell(w, s, p.id, d)
      } catch (x) {
        out.push({ rule: 'told', who: p.id, t: d * DAY, what: `day ${d} cannot be told: ${x instanceof Error ? x.message : String(x)}` })
        continue
      }
      if (!lines.length) out.push({ rule: 'told', who: p.id, t: d * DAY, what: `nothing is told of day ${d}` })
      const day = v.lists[p.id].filter((m) => m.to > d * DAY && m.from < (d + 1) * DAY + 2 * HOUR)
      const met = new Set(day.flatMap((m) => m.with ?? []))
      // (what was in the square one hears of, and may tell that it was: only that)
      const heardOf = v.notes.flatMap((n) => {
        const words = n.t >= d * DAY - 2 * HOUR && n.t < (d + 1) * DAY + 2 * HOUR ? EVENT_WORDS.get(n.did)?.others : null
        return words ? [{ who: n.who, words }] : []
      })
      for (const text of lines) {
        const left = text.match(/[{}|[\]#&@]|undefined|NaN|null| {2}| [.,]|,,/)
        if (left) out.push({ rule: 'told', who: p.id, t: d * DAY, what: `day ${d}: "${left[0]}" left in: ${text}` })
        for (const o of w.people)
          if (heardOf.some((q) => q.who === o.id && text.includes(q.words.replace('$', o.name)))) continue
          else if (o.id !== p.id && new RegExp(`(^|[^א-ת])[ולמשכהב]{0,2}${o.name}($|[^א-ת])`).test(text) && !met.has(o.id))
            out.push({ rule: 'told', who: p.id, t: d * DAY, what: `day ${d} names ${o.id}, with whom nothing was done: ${text}` })
      }
    }
  }
  // (a note is of something that is in the lists, or came from outside)
  for (const n of v.notes) {
    const l = v.lists[n.who]
    const has =
      n.did === 'give' || n.did === 'stop'
        ? v.stirs.some((q) => (q.kind === n.did || q.kind === 'stop') && q.t === n.t)
        : byId(w.rows.events, n.did)
          ? true
          : l?.some((m) => Math.abs(m.from - n.t) < 0.01 && (m.scene ?? m.offer ?? 'stop') === n.did)
    if (!l || !has) out.push({ rule: 'note', who: n.who, t: n.t, what: `a note of ${n.did} at ${hour(n.t)}, and no such thing in the lists` })
  }
  return out
}

// ── variety, as it is seen ──

export type Seen = {
  /** by person and day: the things they were seen at, in order (each time it begins anew) */
  order: Record<string, string[][]>
  /** by person and day: how many different things */
  acts: Record<string, number[]>
  /** by person and day: the most of their time outside meals and sleep that went to one thing (0 to 1), and which */
  most: Record<string, { share: number; act: string }[]>
  /** by hour of the day: how many are seen, the mean of the days */
  out: number[]
  /** seconds between 7 and 21 with nobody to be seen, a day */
  empty: number
  /** the longest time between 7 and 21 in which nobody began anything, and in which nobody began what they were not yet seen at that day */
  quiet: { secs: number; t: number }
  dull: { secs: number; t: number }
  /** scenes a day */
  scenes: number
  /** lines said twice within seven days: which, how many times, the least time between two (days) */
  twice: { line: string; times: number; gap: number }[]
  lines: number
  /** how often a day of one is taken for another's by what they were seen at alone (leaving that day out): 0 to 1 */
  mistaken: number
  /** the two most alike, and how often one is taken for the other */
  alike: { a: string; b: string; share: number } | null
  /** the same without what only one life does */
  mistakenFree: number
  /** how many days of a person had no meal, one, two, three and more */
  meals: [number, number, number, number]
  /** traits whose own offer was never seen in all the days */
  unseen: string[]
}
/** How the days look to someone who watches. */
export function seen(v: Lived, days: number): Seen {
  const { w } = v
  const out: Seen = {
    order: {},
    acts: {},
    most: {},
    out: Array.from({ length: 24 }, () => 0),
    empty: 0,
    quiet: { secs: 0, t: 0 },
    dull: { secs: 0, t: 0 },
    scenes: 0,
    twice: [],
    lines: 0,
    mistaken: 0,
    alike: null,
    mistakenFree: 0,
    meals: [0, 0, 0, 0],
    unseen: [],
  }
  const row = (m: Move): Offer | Scene | undefined => byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene)
  const begun: number[] = []
  const news: number[] = []
  const said: { line: string; t: number }[] = []
  const scenes = new Set<string>()
  for (const p of w.people) {
    const l = v.lists[p.id]
    const order: string[][] = Array.from({ length: days }, () => [])
    const time: Map<string, number>[] = Array.from({ length: days }, () => new Map())
    for (const m of l) {
      const what = m.offer ?? m.scene
      const from = Math.max(arrives(m), m.since ?? 0)
      const d = Math.floor(from / DAY)
      if (d >= days || d < 0) continue
      const r = row(m)
      // (a yawn makes no day any richer)
      if (!what || m.to - from <= 1 || everyday(w, m)) continue
      // (meals and sleep are not what a day is told apart by)
      if (!(m.hides && (r?.need === 'sleep' || r?.need === 'food'))) time[d].set(what, (time[d].get(what) ?? 0) + m.to - from)
      if (m.hides) continue
      if (!order[d].includes(what)) news.push(from)
      if (order[d].at(-1) !== what) order[d].push(what)
      begun.push(from)
      if (m.sign?.line) said.push({ line: m.sign.line, t: from })
      const sc = byId(w.rows.scenes, m.scene)
      if (sc) {
        const all = [p.id, ...(m.with ?? [])].toSorted()
        scenes.add(`${sc.id} ${m.since} ${all.join()}`)
        // (what is said in it, as the page shows it: one every thirteen seconds, each in turn)
        if (all[0] === p.id) for (let k = 0; from + 1.5 + k * 13 <= m.to; k++) ((line) => line && said.push({ line, t: from + 1.5 + k * 13 }))(heard(w.n, sc, m, k))
      }
    }
    out.order[p.id] = order
    for (let d = 0; d < days; d++)
      out.meals[Math.min(3, l.filter((m) => row(m)?.need === 'food' && m.to - Math.max(arrives(m), m.since ?? 0) > 3 && Math.floor(Math.max(arrives(m), m.since ?? 0) / DAY) === d).length)]++
    out.acts[p.id] = order.map((q) => new Set(q).size)
    out.most[p.id] = time.map((q) => {
      const all = [...q.values()].reduce((a, b) => a + b, 0)
      const [act, secs] = [...q].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0])
      return { act, share: all ? secs / all : 0 }
    })
    for (const id of p.traits) {
      const t = byId(w.rows.traits, id)
      if (t && !order.some((q) => q.includes(t.offer))) out.unseen.push(`${p.id}: ${id} (${t.offer})`)
    }
  }
  out.scenes = scenes.size / days
  // (how many are out, a tenth of an hour at a time)
  const step = HOUR / 10
  let none = 0
  for (let t = step / 2; t < days * DAY; t += step) {
    const n = w.people.filter((p) => !hereAt(v.lists[p.id], t)?.hidden).length
    const h = Math.floor((t % DAY) / HOUR)
    out.out[h] += n / 10 / days
    if (!n && h >= 7 && h < 21) none += step
  }
  out.empty = none / days
  const gaps = (l: number[]) => {
    let best = { secs: 0, t: 0 }
    l.sort((a, b) => a - b)
    for (let d = 0; d < days; d++) {
      const [a, b] = [d * DAY + 7 * HOUR, d * DAY + 21 * HOUR]
      const marks = [a, ...l.filter((t) => t > a && t < b), b]
      for (let k = 1; k < marks.length; k++) if (marks[k] - marks[k - 1] > best.secs) best = { secs: marks[k] - marks[k - 1], t: marks[k - 1] }
    }
    return best
  }
  out.quiet = gaps(begun)
  out.dull = gaps(news)
  // (no line twice in seven days: 5.17)
  out.lines = said.length
  const by = new Map<string, number[]>()
  for (const q of said) by.set(q.line, [...(by.get(q.line) ?? []), q.t])
  for (const [line, ts] of by) {
    ts.sort((a, b) => a - b)
    let [times, gap] = [0, Infinity]
    for (let k = 1; k < ts.length; k++)
      if (ts[k] - ts[k - 1] < 7 * DAY) {
        times++
        gap = Math.min(gap, (ts[k] - ts[k - 1]) / DAY)
      }
    if (times) out.twice.push({ line, times: times + 1, gap })
  }
  out.twice.sort((a, b) => b.times - a.times)
  // (told apart by acts alone: each day is given to whoever's other days it is most like)
  const guess = (free: boolean) => {
    const ok = (id: string) => !free || !byId(w.rows.offers, id)?.life
    const bag = (q: readonly string[]) => {
      const m = new Map<string, number>()
      for (const id of q) if (ok(id)) m.set(id, (m.get(id) ?? 0) + 1)
      return m
    }
    const days_ = w.people.flatMap((p) => out.order[p.id].map((q, d) => ({ who: p.id, d, bag: bag(q) })))
    const wrong = new Map<string, number>()
    let [bad, all] = [0, 0]
    for (const one of days_) {
      if (!one.bag.size) continue
      let best = { who: '', far: Infinity }
      for (const p of w.people) {
        const rest = days_.filter((q) => q.who === p.id && q !== one)
        if (!rest.length) continue
        const keys = new Set([...one.bag.keys(), ...rest.flatMap((q) => [...q.bag.keys()])])
        let far = 0
        for (const k of keys) far += ((one.bag.get(k) ?? 0) - rest.reduce((n, q) => n + (q.bag.get(k) ?? 0), 0) / rest.length) ** 2
        if (far < best.far) best = { who: p.id, far }
      }
      all++
      if (best.who !== one.who) {
        bad++
        const key = [one.who, best.who].toSorted().join(' ')
        wrong.set(key, (wrong.get(key) ?? 0) + 1)
      }
    }
    return { share: all ? bad / all : 0, wrong, all }
  }
  const g = guess(false)
  out.mistaken = g.share
  const worst = [...g.wrong].toSorted((a, b) => b[1] - a[1])[0]
  if (worst) out.alike = { a: worst[0].split(' ')[0], b: worst[0].split(' ')[1], share: worst[1] / ((g.all / w.people.length) * 2) }
  out.mistakenFree = guess(true).share
  return out
}

/** What a failure says, so that it is seen again in one command. */
export const again = (n: number, days: number, thrown: readonly Thrown[], how: Calls, more: { left?: number | null; month?: number; many?: number; rooms?: boolean } = {}, style = 'town') =>
  `HUNT_AGAIN='${JSON.stringify({ n, days, thrown, how, ...(more.left === null || more.left === undefined ? {} : { left: more.left }), ...(more.month ? { month: more.month } : {}), ...(more.many ? { many: more.many } : {}), ...(more.rooms ? { rooms: true } : {}), ...(style === 'town' ? {} : { style }) })}' npx vitest run lab/engines/life/hunt.property.test.ts -t again`
