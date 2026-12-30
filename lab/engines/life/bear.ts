import type { Object3D } from 'three'
import { ACTS, carryOf, type Mover } from '../motion/engine'
import { liftOf, liftSecs } from '../motion/load'
import { smooth } from '../motion/math'
import { Shared } from '../motion/two'
import { TOOL_NAMES } from '../tools/engine'
import { mightOf, shareFor, shareOf, together } from '../../../src/life/load'
import { liesAt } from '../../../src/life/loose'
import { arrives, type Here } from '../../../src/life/read'
import { byId, type Move, type P, type Person, type State, type World } from '../../../src/life/rows'

// What the bodies of the living world do with weight: how heavy a move's thing is for whoever has it (the writer's own
// number), the lift before they walk off with it, and one thing that two carry. All of it is read from the lists alone.

/** How heavy what a move carries is for them (a share, src/life/load.ts): an offer's kilos, or their half of a thing for two. */
export function heftOf(w: World, p: Person | undefined, m: Move): number {
  if (!p) return 0
  const haul = byId(w.rows.scenes, m.scene)?.haul
  if (haul) return shareOf(haul.kg, together(mightOf(p), mightOf(byId(w.people, m.with?.[0]) ?? p)))
  return shareFor(p, byId(w.rows.offers, m.offer)?.kg)
}
/** The lift that comes before a way with something heavy: which act, with what, and how long it takes them. */
export function liftFor(w: World, p: Person | undefined, next: Move): { act: string; hand: string; secs: number; heft: number } | null {
  const hand = next.sign?.hand
  if (!next.way || !next.offer || !hand || !TOOL_NAMES.includes(hand)) return null
  const heft = heftOf(w, p, next)
  const secs = liftSecs(heft)
  const act = liftOf(ACTS.get(carryOf(hand)))
  return act && secs > 0 ? { act, hand, secs, heft } : null
}
/** so long before the other comes, one tries alone (s) */
const TRIES = 5
/** how long the putting down itself takes, of the seconds that the writer leaves for it */
const DOWN = 2.4
/** What one of two who carry a thing does at a moment of their move of it; null: the move is no such thing. `back`: they
 *  walk backwards. Whoever is there first tries alone, and it does not come. */
export function haulAt(w: World, m: Move, t: number): { act: string | null; long?: number; back?: boolean; on: boolean } | null {
  const row = byId(w.rows.scenes, m.scene)
  if (!row?.haul || m.since === undefined) return null
  // (nothing to carry: two who walk one way together, ./touching.ts)
  if (!row.haul.what) return t < m.since || t > arrives(m) + DOWN ? { act: null, on: false } : { act: m.act ?? null, on: true }
  const front = m.act === row.roles[0].act
  if (m.from <= m.since) {
    if (t < arrives(m)) return { act: null, on: false }
    // (whoever is at it first, and long enough before the other, tries it alone)
    if (t < m.since) return { act: m.since - arrives(m) > TRIES ? 'heave' : null, on: false }
    return { act: 'end-lift', long: m.to - m.since, on: t > m.since + 0.12 * (m.to - m.since) }
  }
  // (down as soon as both are there: one of them may stand on a while, the other not)
  const there = arrives(m)
  if (t < there) return { act: m.act ?? null, back: front, on: true }
  return t < there + DOWN ? { act: 'end-down', long: DOWN, on: t < there + DOWN * 0.85 } : { act: null, on: false }
}
/** How far up the thing is at a moment of such a move (0: on the ground, 1: carried). */
const upAt = (m: Move, t: number) => {
  if (m.from <= m.since!) return smooth(0.6, 0.94, (t - m.since!) / Math.max(0.1, m.to - m.since!))
  return 1 - smooth(0.2, 0.72, (t - arrives(m)) / DOWN)
}

type One = { id: string; body: { p: { root?: Object3D | null }; mover: Mover }; told: { here: Here; act?: string | null } | null }
/** The things that two carry, drawn where their two are; and a loose one (`World.loose`) where it stands, all the time. */
export class Hauls {
  private readonly things = new Map<string, { thing: Shared; front?: One; back?: One }>()
  step(w: World, all: readonly One[], s: Pick<State, 'lists' | 'stood'>, t: number, dt: number) {
    const seen = new Set<string>()
    const parent = all.find((q) => q.body.p.root?.parent)?.body.p.root?.parent
    if (!parent) return
    const take = (key: string, what: string) => {
      seen.add(key)
      let has = this.things.get(key)
      if (!has) this.things.set(key, (has = { thing: new Shared(what, w.n, parent) }))
      return has
    }
    for (const q of all) {
      const m = q.told?.here.move
      const row = byId(w.rows.scenes, m?.scene)
      const other = all.find((o) => o.id === m?.with?.[0])
      if (!m || !row?.haul?.what || m.since === undefined || m.act !== row.roles[0].act || !other || q.told!.here.hidden) continue
      // (the other one's move of it at this moment, or the first of them: where they will stand)
      const theirs = (s.lists[other.id] ?? []).filter((o) => o.scene === m.scene && o.since === m.since)
      const o = theirs.findLast((k) => k.from <= t) ?? theirs[0]
      if (!o) continue
      const { what } = row.haul
      const loose = w.loose?.find((l) => l.what === what)
      const has = take(loose ? what : `${q.id} ${m.scene} ${m.since}`, what)
      // (whoever came late has the hands on it once they are at it, not before)
      const on = (one: One, k: Move) => !!haulAt(w, k, t)?.on && one.told!.act !== null
      const [mine, yours] = [on(q, m), other.told?.here.move === o && on(other, o)]
      // (who tries alone has the hands on it while they pull)
      const tries = ({ mover }: One['body']) => mover.act?.id === 'heave' && mover.through > 0.15 && mover.through < 0.54
      let ends = [q, other]
      let hands: [boolean, boolean] = [mine || tries(q.body), yours || tries(other.body)]
      const mid: P = [(m.at[0] + o.at[0]) / 2, (m.at[1] + o.at[1]) / 2]
      let yaw = Math.atan2(m.at[0] - o.at[0], m.at[1] - o.at[1])
      // (a loose one is never turned about in their hands: who walks ahead has the end that will be theirs where it is put)
      const c = loose && (s.lists[q.id].find((k) => k.sets && k.since === m.since) ?? m)
      const to = byId(w.sites, c?.site)
      if (c && to && (c.at[0] - to.at[0]) * Math.cos(to.yaw) - (c.at[1] - to.at[1]) * Math.sin(to.yaw) < 0) {
        ends = [other, q]
        hands = [hands[1], hands[0]]
        yaw += Math.PI
      }
      ;[has.front, has.back] = ends
      has.thing.step(ends[0].body, ends[1].body, upAt(m, t), hands, { x: mid[0], z: mid[1], yaw })
    }
    for (const { what } of w.loose ?? []) {
      if (seen.has(what)) continue
      const has = take(what, what)
      has.thing.free(has.front?.body, has.back?.body)
      has.front = has.back = undefined
      has.thing.rest(this.lies(w, s, what, t), dt)
    }
    for (const [key, has] of this.things)
      if (!seen.has(key)) {
        has.thing.drop(has.front?.body, has.back?.body)
        this.things.delete(key)
      }
  }
  /** Where it lies: its middle, and which way its +x end looks. */
  private lies(w: World, s: Pick<State, 'lists' | 'stood'>, what: string, t: number) {
    const { at, yaw } = liesAt(w, s, what, t)
    return { x: at[0], z: at[1], yaw: yaw + Math.PI / 2 }
  }
}
