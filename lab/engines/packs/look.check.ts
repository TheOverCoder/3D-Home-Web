import { Group, Vector3, type Quaternion } from 'three'
import { tagOf } from '../../../src/life/tags'
import type { Person } from '../../people/engine/assemble'
import { forHand, Holding } from '../../people/engine/hold'
import type { Recipe } from '../base/engine'
import { heldFor } from '../motion/any'
import { shapeOf } from '../../people/engine/people'
import type { Shape as BodyShape } from '../../people/engine/shape'
import type { Built } from '../base/thing'
import type { Act, Rest } from '../motion/act'
import { ACTS } from '../motion/acts'
import { mannequin } from '../motion/figure'
import { inHand, onGround, sideOf } from '../motion/hands'
import { Mover } from '../motion/mover'
import { Swung } from '../motion/open'
import { memberOf, needsOf, pieceFor, refOf, seatFor, thingOf, type Refs } from '../motion/needs'
import { gapOf, handFrom, inHead, offGaze, touchOf } from '../motion/touch'
import { ALSO } from '../motion/ways'
import { armsIn, bad, BODIES, SOFT, watch, type Who } from '../motion/watch.check'
import type { Held } from '../tools/kit'
import type { Pack, PackRows, Shots } from './pack'

// What a new act owes, in numbers: by pack.test.ts, and by `node lab/engines/shoot/pack.mjs`, which prints the same. Each is
// played as it is in the game, its whole round and its seam, on four who are nothing alike; what may be done over a seat
// or a walk is, too.

/** The most there may be: metres, but `jump` (in a sixtieth of a second), `into` and `gaze`, radians. */
export const LIMIT = { slide: 0.01, jump: 0.75, arm: SOFT, hand: 0.06, gap: 0.02, ground: 0.055, mouth: 0.01, into: 0.61, near: 0.025, head: 0.01, gaze: 0.15 }
/** The least: how far some joint turns in a round, and how unlike every other act it is (radians); `way`: a way to do that one. */
export const LEAST = { moves: 0.1, unlike: 0.35, way: 0.15 }
export type Over = Rest | 'walk'
/** What it is done over. */
export const oversOf = (a: Act): Over[] => (!a.upper || a.rest !== 'stand' ? [a.rest] : a.needs ? ['stand'] : ['stand', 'chair', 'walk'])

/** frames a second: standing, and over a seat or a walk (where the same is played again); in how many of them arms and
 *  things are measured once */
const [FPS, AGAIN, EVERY] = [60, 30, 3]
/** Sits, or stands before the piece it needs, or walks: as a stage puts them. */
function placed(a: Act, over: Over, mv: Mover) {
  const piece = pieceFor(a)
  if (piece) mv.before(piece.rim, piece.front)
  // (what stands by them, an ashtray: its own height)
  if (piece && a.needs!.place) mv.tall = piece.thing.marks?.find((m) => m.kind === 'top')?.at[1] ?? piece.thing.size[1]
  mv.rest(over === 'walk' ? 'stand' : over, over === 'chair' && !a.on ? seatFor(a, ACTS.get('sit')!).at[1] : 0)
  if (over === 'walk') mv.go(1.1)
  return piece
}
/** Somebody of their own: a body, and a mover that is told how they move (the page's simulator). */
export type Body = { name: string; shape: BodyShape; mover: () => Mover }
const play = (a: Act, mv: Mover, long?: number) => (ACTS.get(a.id) === a ? mv.do(a.id, { left: false, at: 0, long }) : mv.join(a, long ?? a.long))
/** With what it is done, where that is not the act's own: things of its families (`refs`), any one thing for two hands that
 *  carry (`own`), or nothing (`bare`: only how they move). `heft`: how heavy it is for them, and so long it takes (`long`). */
export type With = { refs?: Refs; own?: Recipe; bare?: boolean; heft?: number; long?: number }

/** The worst of everything on this body, by the names of LIMIT, and `faults`: a line for each that is too much. */
export type Looked = { faults: string[]; worst: Record<string, number>; /** when each was at its worst (seconds from the beginning), and of what */ when: Record<string, { t: number; more?: string }> }
export const faults = (a: Act, who: Who, over: Over) => looked(a, who, over).faults
export function looked(a: Act, on: Who | Body, over: Over, given: With = {}): Looked {
  const who = typeof on === 'string' ? on : on.name
  const m = mannequin(typeof on === 'string' ? shapeOf(BODIES[on]) : on.shape, 0.12, {})
  const mv = typeof on === 'string' ? new Mover({}, 2) : on.mover()
  mv.meet(m)
  const piece = placed(a, over, mv)
  const names = needsOf(a)
  mv.heft = given.heft ?? 0
  const things = (given.bare ? [] : (a.holds ?? [])).map((h, k) => {
    const held = heldFor((!k && given.own) || refOf(a, names[k], given.refs), m.info.tall)
    if (!k) mv.has(h.hand === 'mouth' ? null : held, h.what)
    const root = { root: new Group() } as unknown as Built
    return { h, k, points: Object.values(held.parts).flatMap((p) => pointsOf(p.shape.p)), hold: new Holding(m as unknown as Person, held, root) }
  })
  const person = m as unknown as Person
  play(a, mv, given.long)
  const worst: Record<string, { v: number; at: number; t: number; more?: string }> = {}
  let secs = 0
  const say = (what: string, v: number, more?: string) => v > (worst[what]?.v ?? 0) && (worst[what] = { v, at: mv.through, t: secs, more })
  // (with nothing in the hand there is nothing for it to bring there)
  const meets = given.bare && a.holds?.length ? [] : (a.meets ?? [])
  const never = new Set(meets.map((_, k) => k))
  const near = meets.map(() => Infinity)
  const nearAt = meets.map(() => 0)
  /** the nearest the hands came to what stands on the ground */
  const onIt = new Map<(typeof things)[number], number>()
  let was = -1
  const long = ((given.long ?? a.long) / 0.9) * 1.12 + 0.7
  const fps = over === a.rest ? FPS : AGAIN
  let frame = 0
  const seen = (t: number) => {
    if (mv.act !== a) return
    secs = t
    const u = mv.through
    // (its moments are looked at exactly, everything else every few frames)
    const now = meets.flatMap((q, k) => (was >= 0 && q.u <= 1 && (was <= u ? was < q.u && q.u <= u : q.u > was || q.u <= u) ? [k] : []))
    was = u
    if (frame++ % EVERY && !now.length) return
    for (const { h, k, hold } of things) {
      hold.side = sideOf(mv, h, k)
      onGround(hold, mv, h.what)
      hold.step()
      inHand(hold, mv, h.what)
    }
    m.root!.updateMatrixWorld(true)
    if (t > 0.7) armsIn(m, mv, (deep, what) => say('arm', deep, what))
    for (const t of things) {
      // (what stands on the ground is nobody's yet: it counts how near the hands come to it)
      if (t.hold.stands) {
        onIt.set(t, Math.min(onIt.get(t) ?? 9, gapOf(mv, t.hold)))
        continue
      }
      say('gap', gapOf(mv, t.hold), t.h.what)
      const held = touchOf(mv, t.hold)
      if (held.mouth !== undefined) say('mouth', held.mouth, t.h.what)
      if (held.into !== undefined) say('into', held.into, t.h.what)
      if (t.hold.group.visible && t.h.hand !== 'mouth') say('head', deepest(mv, person, t.hold, t.points), t.h.what)
    }
    // (a hand it leaves to the seat or the walk is not its own, nor is one that lies along a thigh as far as it goes)
    for (const s of [0, 1] as const) if (mv.has2(a.upper?.arms ?? 'both', s) && !mv.lies(s)) say('hand', mv.miss(s), s ? 'R hand' : 'L hand')
    for (const s of ['L', 'R'] as const) say('head', inHead(mv, person, person.bones[`fingers${s}`].getWorldPosition(new Vector3())), `the ${s} hand`)
    // (the eyes are on it once they have come to it)
    if (a.watches && t > 1 && mv.sees && u > a.watches[0] + 0.5 / (given.long ?? a.long)) say('gaze', offGaze(mv, m, mv.sees))
    for (const k of now) {
      never.delete(k)
      const far = meeting(meets[k])
      if (far < near[k]) [near[k], nearAt[k]] = [far, t]
    }
  }
  /** How near a hand is to what it is to be at, now. */
  function meeting(q: NonNullable<Act['meets']>[number]): number {
    const s = q.hand
    const mine = things.find((t) => (t.hold.side === s || !!t.hold.held.both) && t.hold.group.visible)
    const other = things.find((t) => t !== mine && t.hold.group.visible)
    const { head: h } = mv.figure
    const { head } = person.bones
    if (q.what === 'mouth' && mine?.hold.held.mouth) return touchOf(mv, mine.hold).mouth ?? 1
    const of = (to: Vector3) => Math.min(handFrom(mv, person, s, to), ...(mine ? [nearest(mine.hold, mine.points, to)] : []))
    if (q.what === 'mouth') return of(head.localToWorld(new Vector3(...mv.figure.lips)))
    // (measured on the sculpted head: ../../people)
    const ear = (k: number, y: number, x: number) => of(head.localToWorld(new Vector3(k * x * h, y * h, 0)))
    if (q.what === 'ear') return Math.min(ear(1, 0.08, 0.1), ear(-1, 0.08, 0.1))
    if (q.what === 'neck') return Math.min(ear(1, -0.02, 0.055), ear(-1, -0.02, 0.055))
    if (q.what === 'thing') return other ? Math.min(...other.points.map((p) => of(other.hold.group.localToWorld(p.clone())))) : 1
    if (!piece) return 1
    // (it faces them: its front at the edge they were put before; or it stands by them, where the act has its place)
    const { x, z } = mv.place
    const by = mv.standsAt()
    const boxes = (piece.thing.solids ?? []).map((b) => ({
      at: by ? [x + by[0] + b.at[0], b.at[1], z + by[2] + b.at[2]] : [x - b.at[0], b.at[1], z + piece.front + piece.back - b.at[2]],
      half: b.half,
    }))
    const off = (p: Vector3) => Math.min(...boxes.map((b) => Math.hypot(...p.toArray().map((v, k) => Math.max(0, Math.abs(v - b.at[k]) - b.half[k])))))
    const palm = off(person.bones[`fingers${s}`].getWorldPosition(new Vector3())) - 0.02 * m.info.tall
    // (or what the hand has is at it: ash over a tray)
    return Math.min(palm, ...(mine ? mine.points.map((p) => off(mine.hold.group.localToWorld(p.clone()))) : []))
  }
  const door = piece?.leaf && new Swung(mv, piece.leaf.handle)
  const w = watch(m, mv, long, () => door?.tick(), undefined, seen, fps)
  for (const [t, v] of onIt) say('ground', v, t.h.what)
  const cm = (v: number) => `${(v * 100).toFixed(1)} cm`
  const at = (k: string) => `, at ${worst[k].at.toFixed(2)}`
  const out = bad('', w, LIMIT.jump, a.clip ? 0.015 : LIMIT.slide).map((s) => s.slice(2))
  const much = (k: keyof typeof LIMIT, words: (v: number, more?: string) => string) => worst[k]?.v > LIMIT[k] && out.push(words(worst[k].v, worst[k].more) + at(k))
  much('arm', (v, more) => `${more}, ${cm(v)}`)
  much('hand', (v) => `a hand is ${cm(v)} from where it is sent`)
  much('gap', (v, more) => `the ${more} floats ${cm(v)} from the palm`)
  much('ground', (v, more) => `the hands come no nearer than ${cm(v)} to the ${more} on the ground, which floats`)
  much('mouth', (v, more) => `the ${more} is ${cm(v)} from the lips`)
  much('into', (v, more) => `the ${more} goes into the mouth ${v.toFixed(2)} aslant`)
  much('head', (v, more) => `${more} is ${cm(v)} inside the head`)
  much('gaze', (v) => `the eyes are ${v.toFixed(2)} off what they watch`)
  for (const [k, q] of meets.entries())
    if (never.has(k)) out.push(`the moment ${q.u} of \`meets\` never comes`)
    else if (near[k] > (q.what === 'mouth' && things.some((t) => t.hold.held.mouth) ? LIMIT.mouth : LIMIT.near))
      out.push(`at ${q.u} the ${q.hand} hand is ${near[k] === 1 ? 'not' : cm(near[k])} at the ${q.what}`)
  const met = meets.map((q, k) => [`${q.what} ${q.u}`, near[k]])
  return {
    faults: out.map((s) => `${a.id}, ${who}${over === a.rest ? '' : `, ${over}`}: ${s}`),
    worst: {
      slide: w.slide,
      jump: w.jump,
      ...Object.fromEntries([...Object.entries(worst).map(([k, q]) => [k, q.v]), ...met]),
      ...(w.under > 0 && { under: w.under }),
      ...(w.bend && { bend: w.bend }),
    },
    when: {
      ...Object.fromEntries((['slide', 'under', 'bend'] as const).map((k) => [k, { t: w.when[k] }])),
      jump: { t: w.when.jump, more: w.where.split(' ')[0] },
      ...Object.fromEntries(Object.entries(worst).map(([k, q]) => [k, { t: q.t, ...(q.more && { more: q.more }) }])),
      ...Object.fromEntries(meets.map((q, k) => [`${q.what} ${q.u}`, { t: nearAt[k], more: `${q.hand} hand` }])),
    },
  }
}
/** Not every corner of a thing: enough of them to tell where it is. */
const pointsOf = (p: number[]) => Array.from({ length: Math.min(60, p.length / 3) }, (_, i) => new Vector3().fromArray(p, Math.floor((i * p.length) / 3 / Math.min(60, p.length / 3)) * 3))
const nearest = (h: Holding, points: Vector3[], to: Vector3) => {
  const at = h.group.worldToLocal(to.clone())
  return Math.min(...points.map((p) => p.distanceTo(at)))
}
/** How deep a thing is in the skull; what is at the lips may be in the mouth. */
function deepest(mv: Mover, person: Person, h: Holding, points: Vector3[]) {
  const lips = person.bones.head.localToWorld(new Vector3(...mv.figure.lips))
  let most = 0
  const p = new Vector3()
  for (const q of points) if (h.group.localToWorld(p.copy(q)).distanceTo(lips) > 0.045) most = Math.max(most, inHead(mv, person, p))
  return most
}

// ── its shape, against every other ──

/** in how many moments of a round two acts are held side by side */
const MOMENTS = 24
type Shape = Quaternion[][]
/** An act as it is written: each joint at so many moments of its round, nothing of anyone's own in it, the eyes still. */
export function shapeIn(a: Act): Shape {
  const m = mannequin(shapeOf(BODIES.strong), 0.12, {})
  const mv = new Mover({}, 2)
  mv.meet(m)
  placed(a, a.rest, mv)
  const h = a.holds?.[0]
  if (h && h.hand !== 'mouth') mv.has(forHand(thingOf(memberOf(needsOf(a)[0].fam, needsOf(a)[0].what!)) as Held, m.info.tall), h.what)
  // (every round in one time, so that all are at the same moments; a quarter of one first, for what comes little by little)
  mv.join({ ...a, loop: true, next: undefined }, MOMENTS * 0.2)
  const out: Shape = []
  for (let i = -MOMENTS / 4; i < MOMENTS; i++) {
    for (let k = 0; k < 2; k++) mv.step(m, 0, 0.1)
    if (i >= 0) out.push(Object.values(m.bones).map((b) => b.quaternion.clone()))
  }
  return out
}
const most = (a: Quaternion[], b: Quaternion[]) => a.reduce((v, q, k) => Math.max(v, q.angleTo(b[k])), 0)
/** How unlike two are: the joint that differs most, over the round (radians). */
export const unlike = (a: Shape, b: Shape) => a.reduce((s, q, k) => s + most(q, b[k]), 0) / a.length
/** How far some joint turns in the round (radians). */
export const movesIn = (a: Shape) => Math.max(...a.map((q) => most(q, a[0])))
let shapes: Map<string, Shape> | null = null
/** How far an act moves, and how unlike each other act it is, the likest first; `way`: they are ways of one. */
export function likest(a: Act): { moves: number; others: { id: string; far: number; way: boolean }[] } {
  shapes ??= new Map([...ACTS.values()].map((q) => [q.id, shapeIn(q)]))
  const own = ACTS.get(a.id) === a ? shapes.get(a.id)! : shapeIn(a)
  const ways = Object.entries(ALSO).filter(([, l]) => l.includes(a.id))
  const others = [...shapes].filter(([id]) => id !== a.id).map(([id, s]) => ({ id, far: unlike(own, s), way: ways.some(([k, l]) => k === id || l.includes(id)) }))
  return { moves: movesIn(own), others: others.sort((p, q) => p.far - q.far) }
}
/** What is wrong with these against every act there is, and with those that hardly move. */
export const alikes = (acts: readonly Act[]): string[] =>
  acts.flatMap((a) => {
    const { moves, others } = likest(a)
    return [
      ...(moves < LEAST.moves && !a.still ? [`${a.id}: hardly moves (${moves.toFixed(2)}); is it meant to be \`still\`?`] : []),
      ...others.filter((q) => q.far < (q.way ? LEAST.way : LEAST.unlike)).map((q) => `${a.id}: too like ${q.id} (${q.far.toFixed(2)}${q.way ? ', a way of it' : ''})`),
    ]
  })

// ── who may ──

/** What is for the grown says so itself: a row's `who` only keeps children out of it, not one of fifteen. A row is for the
 *  grown also where one of its acts is. */
export function ages(acts: readonly Act[], { offers, scenes }: PackRows, all: ReadonlyMap<string, Act> = ACTS): string[] {
  const grown = (r: { from?: number; tags?: readonly string[] }) => (r.from ?? 0) >= 18
  const wants = (tags: readonly string[] = []) => tags.some((t) => (tagOf(t)?.from ?? 0) >= 18)
  const rows = [...offers.map((o) => ({ ...o, does: [o.act] })), ...scenes.map((s) => ({ ...s, does: s.roles.map((r) => r.act) }))]
  return [
    ...acts.filter((a) => wants(a.tags) && !grown(a)).map((a) => `${a.id}: is for the grown alone and does not say \`from: 18\``),
    ...rows.filter((r) => (wants(r.tags) || r.does.some((id) => grown(all.get(id) ?? {}))) && !grown(r)).map((r) => `row ${r.id}: is for the grown alone and does not say \`from: 18\``),
  ]
}
/** A pack as a whole: its names are its own, all of it is played by somebody, and its pictures are of its own acts. */
export function whole({ acts, also = {}, carried = {}, used = {} }: Pack, { offers, scenes }: PackRows, shots: Shots): string[] {
  const played = new Set([
    ...offers.map((o) => o.act),
    ...scenes.flatMap((s) => s.roles.map((r) => r.act)),
    ...Object.values(also).flat(),
    ...Object.values(carried),
    ...Object.values(used),
    ...acts.map((a) => a.next),
  ])
  return [
    ...acts.filter((a) => ACTS.get(a.id) !== a).map((a) => `${a.id}: another act has this name`),
    ...acts.filter((a) => !played.has(a.id)).map((a) => `${a.id}: no row of the pack names it, so nobody does it`),
    ...Object.entries(shots).flatMap(([id, l]) => (!acts.some((a) => a.id === id) ? [`shots: no act ${id}`] : l.length > 4 ? [`shots: more than four of ${id}`] : [])),
  ]
}
