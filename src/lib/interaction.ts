import { useEffect, useRef } from 'react'
import { LANE, isWalkInSpace } from '../data/buildings'
import { busy, useHome, type Nearby } from '../store'
import type { ArtId } from '../ui/art'
import { look, turnTowards } from './look'
import { playerState, type Point3 } from './playerState'
import { stopWalk, walkingTo } from './route/walking'
import { useStick } from './stick'
import { debugSet } from './debug'
import { clearOfWalls, inHouse, roomHere, spaceHere } from './world'

/** What an action does — drawn as a glyph on the action button. (Nothing that spends coins is one: building and buying
 *  are a price tag on the thing itself, see `Tag`.) */
export type Verb = 'pick' | 'water' | 'plant' | 'shear' | 'sell' | 'make' | 'shop' | 'switch' | 'door' | 'watch' | 'dress' | 'talk' | 'drive' | 'wait' | 'drop'

/** The action button's picture: a verb glyph, and (optionally) a small picture of the thing itself, by farm icon id.
 *  Its numbers are what the prompt shows instead of a sentence (src/ui/Hud.tsx): the good and how many (the bottle
 *  of milk ×3), a coin chip where coins change hands, and for a status how long. */
export interface ActionIcon {
  verb: Verb
  item?: string
  /** the one word under the button, when the label's first word is not it ("Other seeds" → Seeds) */
  word?: string
  /** how many of `item` one press takes, makes or sells (all that is ripe in reach together); to water or plant, how
   *  many beds; for a status, how many are on their way; at the gate, how many in the line you can serve */
  count?: number
  /** out of how many, shown after `count` (the gate: 4 of the 7 waiting can be served — 4/7) */
  of?: number
  /** what else the same press takes, when it is more than one good (ripe beds of different crops) */
  also?: { item: string; count: number }[]
  /** the coins that change hands with one press: what it costs (a bed's seeds) or what the buyer offers */
  coins?: number
  /** an action about no good: its picture from the interface's art (the line at the gate) */
  art?: ArtId
  /** a status: whole seconds until it is ready (so it changes once a second, as the label does) */
  seconds?: number
  /** a status at a machine with nothing to work on: what it makes from what (the mill: flour from wheat, sugar from
   *  sugar cane) */
  makes?: { from: string; to: string }[]
  /** a status: what is ready here cannot be taken, its building is full (the silo or the barn: its picture, how full) */
  full?: 'silo' | 'barn'
  /** a status: it is not open yet, the level it opens at (src/farm/unlocks.ts): `item`'s picture beside the ribbon */
  locked?: number
}

export interface InteractableDef {
  id: string
  label: string | (() => string)
  /** 'wait' marks something that only tells you how long: never an action (it is shown as a status instead) */
  icon?: ActionIcon | (() => ActionIcon)
  /** a keyboard shortcut that goes with it, shown beside the label on a computer ("1–9 other seeds") */
  hint?: () => string | undefined
  position: Point3 // where you must stand near (for a thing with a `box`, its middle)
  aim?: Point3 // what you look at in first person (defaults to `position`)
  /** its footprint on the ground, half its size each way round `position` (a bed's frame): reach is measured from
   *  its edge, so a long thing is as near from its end as from its side */
  box?: { x: number; z: number }
  /** how far you can be from it and still use it, on the ground: from the edge of its `box`, or from `position` */
  radius: number
  /** whether it offers anything now (an action, or a status); its tag is shown whatever this says (a plot to build
   *  offers nothing, only its price tag) */
  enabled?: () => boolean
  /** what is ready to take here, for the compass at the top of the screen (a ripe bed, a nest with no room for
   *  another egg, a cow full of milk, a batch out of the oven): null while there is nothing, or less than the most
   *  it holds — a nest with room for more eggs is not worth the walk yet. `alert`: not something to take but a
   *  building that needs you (the barn full while goods wait for room). `name`: what it is, where it is no good to take
   *  (the way home from the wilds: its picture is src/farm/icons.ts's, and one of it shows no number) */
  ready?: () => { item: string; count: number; alert?: boolean; name?: string } | null
  /** what could be started here now, for the compass when nothing on the farm is ready to take (a dry bed, a bed to sow,
   *  a machine with a job's ingredients in store, an order packed to go): its kind — the compass shows the nearest of
   *  each — its picture (src/farm/icons.ts) and its words. Null while there is none. */
  idle?: () => Idle | null
  /** for a status: what is still missing, shown as pictures with how many (the oven's ingredients for a cake, what
   *  the line at the gate wants) */
  needs?: () => { item: string; count: number }[] | null
  /** a thing with a front and a back that stands back to back with another (a place on a shelf island): whether you
   *  stand in front of it. From behind it is not the thing you look at, so its tag never takes the place of the tag of
   *  the one you face (the action button asks `enabled`, which says the same). */
  front?: () => boolean
  /** what it carries on it, apart from the action button, while you look at it (src/ui/ThingTag.tsx): a gear for what
   *  can be set about it, a price tag for what it costs to build or buy; null when there is none right now */
  tag?: () => Tag | null
  /** what one press does, as a key shared by every thing whose press does the same (two ripe beds in reach harvest
   *  both, whichever is pressed): only one of them is offered */
  same?: () => string | undefined
  /** spaces it is in reach from besides its own: the line at the gate stands on the lane and is served over the fence
   *  from the garden (`out`); the kitchen's door, in its doorway, from both rooms it joins (src/scene/Door.tsx) */
  spaces?: string[]
  run: () => void
}

/** Something to start, not to take (InteractableDef's `idle`): its kind, its picture and its words ("Dry beds"). */
export interface Idle {
  kind: 'water' | 'sow' | 'work' | 'send'
  item: string
  name: string
}

/**
 * Something on the thing you look at that opens a card, never the action button's job: a gear for what can be set
 * about it (a bed: what it always grows), or a price tag — a coin and the price — for what it costs to build or buy
 * (a staked-out bed, a field); the card asks before anything is spent. Tapped, or G on a keyboard.
 */
export interface Tag {
  kind: 'gear' | 'price'
  /** its words, for screen readers and the key hint ("Build a bed · 30 coins") */
  label: string
  /** where it floats */
  at: Point3
  /** that is free air over the thing (a bed): it is drawn right there. Left out: its place may be inside the thing (a
   *  machine's body), so it is drawn nearer the eye on the same line */
  floats?: boolean
  /** a price tag's coins */
  price?: number
  /** a price tag of a thing not open yet: the level it opens at, shown instead of the price (it has none) */
  locked?: number
  open: () => void
}

const registry = new Map<string, InteractableDef>()

/** Everything that can be pressed now (for the tests: tests/e2e/25-button holds each to the button's contract). */
export const allInteractables = (): InteractableDef[] => [...registry.values()]

export function registerInteractable(def: InteractableDef) {
  if (registry.size === 0) debugSet('interactables', allInteractables)
  registry.set(def.id, def)
  return () => {
    if (registry.get(def.id) === def) registry.delete(def.id)
  }
}

/** The interactable registered under `id`, if there is one now. */
export const interactable = (id: string): InteractableDef | undefined => registry.get(id)

const labelOf = (def: InteractableDef) => (typeof def.label === 'function' ? def.label() : def.label)

/** What a thing carries on it (its gear or its price tag), or null. */
export const tagOf = (id: string): Tag | null => registry.get(id)?.tag?.() ?? null
const iconOf = (def: InteractableDef) => (typeof def.icon === 'function' ? def.icon() : def.icon)

/**
 * How far (x, z) is from a thing, on the ground: to the nearest point of its footprint (`box`, round `at`), or to `at`
 * itself. Reach is measured this way everywhere — what the button offers, what one press does along with it (the
 * beds round you), what leaves the compass — so "in reach" means one thing.
 */
export function groundDistance(x: number, z: number, at: { x: number; z: number }, box?: { x: number; z: number }) {
  return Math.hypot(Math.max(0, Math.abs(x - at.x) - (box?.x ?? 0)), Math.max(0, Math.abs(z - at.z) - (box?.z ?? 0)))
}
const reachOf = (def: InteractableDef, from: Point3) => groundDistance(from.x, from.z, def.position, def.box)

/** Where the viewer's eyes are and which way they point (first person only). */
export interface ViewRay {
  origin: Point3
  dir: Point3
}

/** An interactable must be this close to the centre of the view (cos of the half-angle ≈ 37°). */
const AIM_COS = 0.8

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Among the things within reach (not looked at), what you most likely came for: something ready to take first,
 * then what needs looking after, then the rest.
 */
const RANK: Record<Verb, number> = { pick: 0, shear: 0, water: 1, sell: 1, make: 2, plant: 2, watch: 3, dress: 3, talk: 3, drive: 3, switch: 3, door: 3, shop: 3, drop: 3, wait: 5 }

/** Only tells you how long: shown, never pressed. */
const isInfo = (c: Candidate) => c.icon?.verb === 'wait'

/** How squarely the view looks at a thing's aim point: the cosine of the angle between them (1: dead ahead). */
function aimCos(def: InteractableDef, view: ViewRay) {
  const a = def.aim ?? def.position
  const vx = a.x - view.origin.x
  const vy = a.y - view.origin.y
  const vz = a.z - view.origin.z
  return (vx * view.dir.x + vy * view.dir.y + vz * view.dir.z) / (Math.hypot(vx, vy, vz) || 1e-6)
}

/** A space walled or fenced off from the rest: a walk-in building's room, the lane outside the garden's fence, or the
 *  room behind the village's doors. */
const apart = (space: string) => space === LANE || space === 'cottage' || isWalkInSpace(space)

/** Indoors only what is in the same room is within reach (not the lamp behind the wall); outdoors only what is outdoors.
 *  A thing in reach from more than its own space lists them (`spaces`: the kitchen's door, the line at the gate). */
function sameSpace(def: InteractableDef, here: string) {
  const p = def.position
  if (def.spaces?.includes(here)) return true
  // a walk-in building's room (src/data/buildings.ts) is its own space, and so is the lane: nothing in it is in reach
  // from outside, nor anything outside from in it, however near through the wall or over the fence
  const there = spaceHere(p.x, p.z)
  if (apart(here) || apart(there)) return there === here
  const inside = inHouse(p.x, p.z)
  if (here === 'out') return !inside
  if (!inside) return false
  const room = roomHere(p.x, p.z)
  return room === null || here === 'house' || room === here
}

/** The thing you look at, and a tag, are taken across rooms of the house (a door is in reach from either side), but
 *  never into or out of a walk-in building's room, nor over the garden's fence (unless it says so: `spaces`). */
function seenFrom(def: InteractableDef, here: string) {
  if (def.spaces?.includes(here)) return true
  const there = spaceHere(def.position.x, def.position.z)
  return apart(here) || apart(there) ? there === here : true
}

/** Whether a thing can be the one you look at: in first person across the house's rooms (`seenFrom`) where the line
 *  from your eye to it is clear of the house's walls (through a doorway or a window, never through a wall), in third
 *  person (no view) only in the same room or both outdoors (`sameSpace`): there every thing in reach counts as looked
 *  at, so the lamp behind the wall would be offered. A thing used from two rooms says so (the kitchen's door: `spaces`). */
const aimable = (def: InteractableDef, here: string, view?: ViewRay) =>
  view ? seenFrom(def, here) && (sameSpace(def, here) || clearOfWalls(view.origin, def.aim ?? def.position)) : sameSpace(def, here)

/** Whether a thing is within reach of `from` as the action button measures it (on the ground, from its footprint's
 *  edge, and in the same room or both outdoors), with `margin` metres to spare. */
export function inReach(def: InteractableDef, from: { x: number; z: number }, margin = 0) {
  if (reachOf(def, { x: from.x, y: 0, z: from.z }) > def.radius - margin) return false
  const here = spaceHere(from.x, from.z)
  return sameSpace(def, here)
}

interface Candidate {
  def: InteractableDef
  d: number
  icon: ActionIcon | undefined
}

function describe(c: Candidate, reach: boolean, view?: ViewRay): Nearby {
  const out: Nearby = { id: c.def.id, label: labelOf(c.def) }
  if (c.icon) out.icon = c.icon
  const hint = c.def.hint?.()
  if (hint) out.hint = hint
  if (reach) out.reach = true
  if (view) {
    const a = c.def.aim ?? c.def.position
    const rel = wrap(Math.atan2(-(a.x - view.origin.x), -(a.z - view.origin.z)) - look.yaw)
    const r = Math.abs(rel)
    out.side = r < 0.6 ? 'ahead' : r > 2.35 ? 'back' : rel > 0 ? 'left' : 'right'
  }
  return out
}

/**
 * What to offer, best first. In first person the first is what you look at — within its radius and inside a
 * narrow cone around the view, the most centred first — and when you look at nothing, the nearest thing you
 * can do from where you stand (using it turns you towards it). The rest are other things within reach, for the
 * touch screen's smaller action buttons. Third person: the nearest first, and only in the room you are in, never behind
 * a wall (a thing used from two rooms lists them: the kitchen's door, `spaces`). `reach: false` (while carrying
 * something) keeps it to what you look at, so E with nothing in view still puts the thing down.
 *
 * Never on offer: what only tells you how long (a growing bed, a working mill — see findStatus), and nothing that
 * spends coins (a bed to build, a field to buy: its price tag, see findTag), so the button you press to water is
 * never the one that buys. Reach is measured on the ground, from the edge of a thing's footprint (groundDistance).
 */
export function findActions(from: Point3, view?: ViewRay, opts: { reach?: boolean; max?: number } = {}): Nearby[] {
  const max = opts.max ?? 3
  const reach = opts.reach ?? true
  const here = spaceHere(from.x, from.z)
  let aimed: Candidate | null = null
  let aimedScore = Infinity
  const near: Candidate[] = []
  for (const def of registry.values()) {
    if (def.enabled && !def.enabled()) continue
    const d = reachOf(def, from)
    if (d > def.radius) continue
    const icon = iconOf(def)
    let score = d
    let inCone = true
    if (view) {
      const cos = aimCos(def, view)
      inCone = cos >= AIM_COS
      score = (1 - cos) * 10 + d * 0.1
    }
    const c = { def, d, icon }
    if (isInfo(c)) continue
    if (inCone && score < aimedScore && aimable(def, here, view)) {
      aimed = c
      aimedScore = score
    }
    if (sameSpace(def, here)) near.push(c)
  }
  const rank = (c: Candidate) => RANK[c.icon?.verb ?? 'pick'] * 10 + c.d
  near.sort((a, b) => rank(a) - rank(b))
  const out: Nearby[] = []
  // one press can do several things at once (every ripe bed within reach): they all offer the same, once is enough —
  // told by what the press does where the thing says (the beds it takes), else by its words and its picture
  const seen = new Set<string>()
  const key = (c: Candidate, n: Nearby) => c.def.same?.() ?? `${n.label}|${n.icon?.verb}|${n.icon?.item}`
  if (aimed) {
    const first = describe(aimed, false, view)
    out.push(first)
    seen.add(key(aimed, first))
  }
  if (!reach) return out
  for (const c of near) {
    if (out.length >= max) break
    if (c.def === aimed?.def) continue
    const n = describe(c, !!view, view)
    if (seen.has(key(c, n))) continue
    seen.add(key(c, n))
    out.push(n)
  }
  return out
}

/**
 * When there is nothing to do here, what is on its way: the thing you look at that only tells you how long (a
 * growing bed, the oven baking), or else the nearest such thing within reach — shown as a status, not a button.
 */
export function findStatus(from: Point3, view?: ViewRay): Nearby | null {
  const here = spaceHere(from.x, from.z)
  let best: { def: InteractableDef; score: number } | null = null
  for (const def of registry.values()) {
    if (def.enabled && !def.enabled()) continue
    const d = reachOf(def, from)
    if (d > def.radius || !sameSpace(def, here) || iconOf(def)?.verb !== 'wait') continue
    let score = d
    if (view && aimCos(def, view) >= AIM_COS) score -= 100 // looked at: that one
    if (!best || score < best.score) best = { def, score }
  }
  if (!best) return null
  const out: Nearby = { id: best.def.id, label: labelOf(best.def), icon: iconOf(best.def) }
  const needs = best.def.needs?.()
  if (needs?.length) out.needs = needs
  return out
}

/**
 * The tag on the thing you look at — its gear, or its price tag — or null when that thing carries none. The thing
 * you look at is found as the action button finds it: within its reach and inside the narrow cone round the view,
 * the most centred (third person: the nearest within reach, in the room you are in). Something that offers nothing
 * right now still counts when it carries a tag (a plot to build has no action, only its price tag); a thing seen from
 * behind (`front`) never does.
 */
export function findTag(from: Point3, view?: ViewRay): { id: string; tag: Tag } | null {
  let best: InteractableDef | null = null
  let bestScore = Infinity
  const here = spaceHere(from.x, from.z)
  for (const def of registry.values()) {
    if (!def.tag && def.enabled && !def.enabled()) continue
    if (def.front && !def.front()) continue
    if (!aimable(def, here, view)) continue
    const d = reachOf(def, from)
    if (d > def.radius) continue
    let score = d
    if (view) {
      const cos = aimCos(def, view)
      if (cos < AIM_COS) continue
      score = (1 - cos) * 10 + d * 0.1
    }
    if (score < bestScore) {
      best = def
      bestScore = score
    }
  }
  const tag = best?.tag?.()
  return best && tag ? { id: best.id, tag } : null
}

/** A job for the compass: something ready to take somewhere you cannot reach from here. Several of a kind (three
 *  ripe lettuce beds, two cows full of milk) are one mark, counted together, pointing at the nearest. */
export interface FarMark {
  /** the nearest one's interactable (where the mark points, and what it marks when tapped) */
  id: string
  item: string
  count: number
  d: number
  /** a building that needs you (full, with goods waiting), not something to take */
  alert?: boolean
  /** what it is, where it is no good to take */
  name?: string
  /** something to start, not to take (`idle`): the quiet mark */
  idle?: boolean
}

/**
 * What is ready to take on the farm and out of reach, nearest first. What is within reach is the action button's
 * (it is left off the compass until you walk away from it again, still not taken).
 *
 * `idle`: with nothing at all ready to take, in reach or out of it, what could be started instead (findIdle), so a
 * farm all collected does not look finished. A place that only calls (its mark has a `name`: an old gate) is nothing to
 * take, nor is what a full store has no room for (`alert`): neither holds these back.
 */
export function findFar(from: Point3, { idle = false } = {}): FarMark[] {
  const here = spaceHere(from.x, from.z)
  let taking = false
  const byItem = new Map<string, FarMark>()
  for (const def of registry.values()) {
    if (!def.ready || (def.enabled && !def.enabled())) continue
    const r = def.ready()
    if (!r || r.count <= 0) continue
    if (!r.name && !r.alert) taking = true
    const d = reachOf(def, from)
    if (d <= def.radius && sameSpace(def, here)) continue
    const m = byItem.get(r.item)
    if (!m) byItem.set(r.item, { id: def.id, item: r.item, count: r.count, d, ...(r.alert ? { alert: true } : {}), ...(r.name ? { name: r.name } : {}) })
    else {
      m.count += r.count
      if (d < m.d) Object.assign(m, { id: def.id, d })
    }
  }
  const marks = [...byItem.values()]
  if (idle && !taking) marks.push(...findIdle(from, here))
  return marks.sort((a, b) => a.d - b.d)
}

/** What could be started now, out of reach: the nearest of each kind (the one you are walking to keeps its mark
 *  until you get there, whatever you pass on the way). */
function findIdle(from: Point3, here: string): FarMark[] {
  const byKind = new Map<Idle['kind'], FarMark>()
  for (const def of registry.values()) {
    if (!def.idle || (def.enabled && !def.enabled())) continue
    const is = def.idle()
    if (!is) continue
    const d = reachOf(def, from)
    if (d <= def.radius && sameSpace(def, here)) continue
    const was = byKind.get(is.kind)
    if (!was || walkingTo(def.id) || (d < was.d && !walkingTo(was.id))) byKind.set(is.kind, { id: def.id, item: is.item, count: 1, d, name: is.name, idle: true })
  }
  return [...byKind.values()]
}

/** Turns you to face a thing and marks it in the world until you get there: a compass mark tapped when there is no way
 *  to walk to it (src/lib/route/walker.ts), or you are already there. */
export function guideTo(id: string) {
  const target = registry.get(id)
  if (!target) return
  turnTowards({ x: playerState.position.x, y: playerState.eye.y, z: playerState.position.z }, target.aim ?? target.position)
  useHome.getState().setGuide(target.id)
}

/** The single thing to offer (kept for callers that only need one). */
export function findNearest(from: Point3, view?: ViewRay): Nearby | null {
  return findActions(from, view, { max: 1 })[0] ?? null
}

export function dropPosition(): [number, number, number] {
  const p = playerState.position
  const f = playerState.facing
  return [p.x + f.x * 0.9, p.y + 0.2, p.z + f.z * 0.9]
}

/** Where the eye should rest on an interactable (its aim point), or null if it is not registered. */
export function aimPointOf(id: string): Point3 | null {
  const def = registry.get(id)
  return def ? (def.aim ?? def.position) : null
}

/** How much farther than its reach a thing may be when the finger that went down on its button lifts (m), and for how
 *  long an offer you have just walked away from stays on the button (ms): what a tap takes, at a run. */
export const REACH_GRACE = 1
export const KEPT_MS = 150
/** The touch screen's *Put down*: an offer of no thing (carrying something, with nothing else to do here). */
export const PUT_DOWN = 'drop'

/** What a finger is down on (an action button of the touch screen): the offer as it was then, and which button. */
let finger: { offer: Nearby; place: number } | null = null
/** The offer you have just walked away from, and until when it stays (performance.now()). */
const leaving = { id: '', until: 0 }

/** A finger went down on an action button (0: the big one, then the smaller ones), or it is up again (null). */
export function holdOffer(offer: Nearby | null, place = 0) {
  finger = offer && { offer, place }
}

/** An offer made a moment ago, as it stands now: still on offer (`offers`), or no more than a step out of reach
 *  (REACH_GRACE), and still the same thing to do there (a bed harvested meanwhile is one to sow). Null: not any more. */
function standing(was: Nearby, offers: readonly Nearby[], from: { x: number; z: number }, view?: ViewRay): Nearby | null {
  const def = registry.get(was.id)
  if (!def || (def.enabled && !def.enabled())) return null
  const icon = iconOf(def)
  if (icon?.verb !== was.icon?.verb) return null
  return offers.find((a) => a.id === was.id) ?? (inReach(def, from, -REACH_GRACE) ? describe({ def, d: 0, icon }, !!was.reach, view) : null)
}

/**
 * What the touch screen's buttons show, from what is on offer now (`next`): a button a finger is down on keeps its
 * offer, on the same button, for as long as lifting the finger would do it; and the big button's stays a moment after
 * you walk away from it, so a tap already on its way still finds it — unless the next one looks the same there.
 */
export function keepOffer(next: Nearby[], from: { x: number; z: number }, view?: ViewRay, now = performance.now()): Nearby[] {
  const { actions, carrying } = useHome.getState()
  let kept: Nearby | null = null
  if (finger?.offer.id === PUT_DOWN) return carrying ? [] : next
  if (finger) kept = standing(finger.offer, next, from, view)
  const was = actions[0]
  if (!kept && was && !next.some((a) => a.id === was.id || (a.icon?.verb === was.icon?.verb && a.icon?.item === was.icon?.item))) {
    if (leaving.id !== was.id) Object.assign(leaving, { id: was.id, until: now + KEPT_MS })
    if (now < leaving.until) kept = standing(was, next, from, view)
    if (kept) return [kept, ...next].slice(0, 3)
  }
  leaving.id = ''
  if (!kept) return next
  const others = next.filter((a) => a.id !== kept.id)
  others.splice(finger!.place, 0, kept)
  return others.slice(0, 3)
}

/** When the action button (or E) was last pressed, performance.now(): a card that opens by itself waits for a pause
 *  (src/ui/useGameFree.ts). */
export const lastPress = { at: -Infinity }

/**
 * Runs an offered action — the first one, the one with this id, or the one a finger went down on (the offer as it was
 * then: it runs that one or, if it no longer stands, nothing — never what took its place meanwhile). Something
 * offered because it is within reach turns the view towards it as it runs. With nothing to run, E puts down what you
 * carry, and so does *Put down*. While a confirm card is open, any press only closes it.
 */
export function triggerInteraction(pressed?: string | Nearby) {
  lastPress.at = performance.now()
  const state = useHome.getState()
  const { nearby, actions, carrying, drop } = state
  if (busy(state)) return
  // the offer is refreshed a few times a second: it can still name something that just went away
  // (the item you picked up) or was switched off — then E falls through to dropping what you carry
  // a confirm card is open (a machine about to take its ingredients): the button again only closes it, so a
  // second tap by mistake never uses them up
  if (state.confirm) {
    state.setConfirm(null)
    return
  }
  const offer = pressed === undefined ? nearby : typeof pressed === 'string' ? actions.find((a) => a.id === pressed) : standing(pressed, actions, playerState.position)
  const def = offer ? registry.get(offer.id) : undefined
  if (offer && def && (!def.enabled || def.enabled())) {
    // you came for it: walking on by itself stops here, as does walking to a mark
    useStick.getState().setCruise(false)
    stopWalk('used')
    // turn from where the body stands (the same place the offer was worked out from), at eye height
    if (offer.reach && state.view === 'first') turnTowards({ x: playerState.position.x, y: playerState.eye.y, z: playerState.position.z }, def.aim ?? def.position)
    // (what it did is felt with its sound: farmSound in src/audio/sound.ts, through haptic in ./device.ts)
    def.run()
    return
  }
  if (carrying && (pressed === undefined || (typeof pressed === 'object' && pressed.id === PUT_DOWN))) drop(dropPosition())
}

/** Registers an interactable for the lifetime of the component; `run`/`label`/`icon` may close over fresh state. */
export function useInteractable(def: Omit<InteractableDef, 'position' | 'aim'> & { position: [number, number, number]; aim?: [number, number, number] }) {
  const latest = useRef(def)
  latest.current = def
  const [x, y, z] = def.position
  const ax = def.aim?.[0]
  const ay = def.aim?.[1]
  const az = def.aim?.[2]
  const bx = def.box?.x
  const bz = def.box?.z
  const hasIcon = def.icon !== undefined
  const hasReady = def.ready !== undefined
  const hasIdle = def.idle !== undefined
  const hasTag = def.tag !== undefined
  const hasFront = def.front !== undefined
  const spaces = def.spaces?.join(',')
  useEffect(() => {
    const entry: InteractableDef = {
      id: def.id,
      position: { x, y, z },
      aim: ax === undefined || ay === undefined || az === undefined ? undefined : { x: ax, y: ay, z: az },
      box: bx === undefined || bz === undefined ? undefined : { x: bx, z: bz },
      radius: def.radius,
      label: () => {
        const l = latest.current.label
        return typeof l === 'function' ? l() : l
      },
      icon: hasIcon
        ? () => {
            const i = latest.current.icon!
            return typeof i === 'function' ? i() : i
          }
        : undefined,
      enabled: () => latest.current.enabled?.() ?? true,
      hint: () => latest.current.hint?.(),
      ready: hasReady ? () => latest.current.ready?.() ?? null : undefined,
      idle: hasIdle ? () => latest.current.idle?.() ?? null : undefined,
      needs: () => latest.current.needs?.() ?? null,
      tag: hasTag ? () => latest.current.tag?.() ?? null : undefined,
      front: hasFront ? () => latest.current.front?.() ?? true : undefined,
      same: () => latest.current.same?.(),
      spaces: spaces ? spaces.split(',') : undefined,
      run: () => latest.current.run(),
    }
    return registerInteractable(entry)
  }, [def.id, def.radius, x, y, z, ax, ay, az, bx, bz, hasIcon, hasReady, hasIdle, hasTag, hasFront, spaces])
}
