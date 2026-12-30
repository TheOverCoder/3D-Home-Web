import { fromBox, inRing, type Land } from './ground'
import { HAUL } from './load'
import { arrives, track, within } from './read'
import { byId, type Box, type Move, type P, type Scene, type Site, type State, type World } from './rows'

// A thing that two carry from one of its stands to another (`World.loose`), and that stays where they put it. Nothing keeps
// where it is: it is read from the lists, so a day that is cut or written anew has it where it then was.

type Lists = Pick<State, 'lists' | 'stood'>
/** The boxes of all its stands. They are hard ground also while it stands at another: whoever walks is never in its way. */
export const standsOf = (w: World): Box[] => (w.loose ?? []).flatMap((q) => q.stands.map((id): Box => ({ at: byId(w.sites, id)!.at, half: q.half, yaw: byId(w.sites, id)!.yaw })))
/** Where whoever carries it by an end stands: at its +x end, and at the other. */
export const endsOf = (s: Pick<Site, 'at' | 'yaw'>, apart: number): [P, P] => {
  const [x, z] = [(Math.cos(s.yaw) * apart) / 2, (-Math.sin(s.yaw) * apart) / 2]
  return [[s.at[0] + x, s.at[1] + z], [s.at[0] - x, s.at[1] - z]] // prettier-ignore
}
export type Standing = {
  /** the stand it is at, or was last */
  at: string
  /** it is in somebody's hands, or being put down */
  busy: boolean
  /** they were stopped with it on the way: who walked ahead, and that move */
  cut?: { who: string; m: Move }
}
/** The loose thing two carry in a scene (none: what they carry is no thing of the place, or nothing at all). */
export const looseOf = (w: World, sc: Scene | undefined) => (sc?.haul ? w.loose?.find((q) => q.what === sc.haul!.what) : undefined)
/** Where a loose thing is at a moment. (Only who walks ahead with it has `Move.sets`.) */
export function standing(w: World, s: Lists, what: string, t: number): Standing {
  const thing = w.loose!.find((q) => q.what === what)!
  const out: Standing = { at: s.stood?.[what] ?? thing.stands[0], busy: false }
  const all: { who: string; l: readonly Move[]; k: number }[] = []
  for (const [who, l] of Object.entries(s.lists)) l.forEach((m, k) => m.sets?.what === what && m.from <= t && all.push({ who, l, k }))
  all.sort((a, b) => a.l[a.k].from - b.l[b.k].from)
  for (const { who, l, k } of all) {
    const m = l[k]
    const there = arrives(m)
    delete out.cut
    out.busy = t < Math.min(there, m.to) + HAUL.down
    if (there <= m.to + 1e-6) {
      if (t >= there) out.at = m.site!
      continue
    }
    // (stopped with it, they take it up again; whoever went to do something else let it go, and it is where it was)
    if (t < m.to || l.slice(k + 1).some((q) => q.from <= t && (q.offer || (q.scene && q.scene !== m.scene)))) continue
    out.busy = true
    out.cut = { who, m }
  }
  return out
}
/** Where it lies on the ground at a moment: at its stand, or between the two who were stopped with it. */
export function liesAt(w: World, s: Lists, what: string, t: number): Pick<Site, 'at' | 'yaw'> {
  const now = standing(w, s, what, t)
  const { m } = now.cut ?? {}
  const other = m && s.lists[m.with![0]]?.find((q) => q.scene === m.scene && q.since === m.since && q.from === m.from)
  if (!m || !other) return byId(w.sites, now.at)!
  const [a, b] = [within(m, m.to), within(other, m.to)]
  return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], yaw: Math.atan2(-(a[1] - b[1]), a[0] - b[0]) }
}

// ── the way of two with a thing between them ──

const far = (a: P, b: P) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)
/** A way without its last metres. */
export function short(way: readonly P[], by: number): P[] {
  const out = [...way]
  while (out.length > 1) {
    const [a, b] = [out[out.length - 2], out[out.length - 1]]
    const long = far(a, b)
    if (long > by + 0.05) return [...out.slice(0, -1), [b[0] + ((a[0] - b[0]) * by) / long, b[1] + ((a[1] - b[1]) * by) / long]]
    out.pop()
    by -= long
  }
  return out
}
/** metres straight on, as they set off with it and before they put it down, to have room to turn */
const TURNS = [0, 0.7, 1.4]
/** rather so much further than to come to it at a slant: then the one behind has still to turn as it goes down (m) */
const BENT = 4
/** The way of who walks ahead (`f`; `b`: who is behind) to `end` by `near`, the other end of where it will stand: with room to
 *  turn at both, so that it is never folded back over the one behind, and with both their tracks off all that is `hard`. */
export function turning(land: Land, hard: readonly Box[], pond: readonly P[] | null, b: P, f: P, near: P, end: P): P[] | null {
  const on = (a: P, c: P, by: number): P => [c[0] + ((c[0] - a[0]) * by) / far(a, c), c[1] + ((c[1] - a[1]) * by) / far(a, c)]
  const all: { way: P[]; long: number }[] = []
  for (const out of TURNS)
    for (const last of TURNS) {
      const [p, q] = [out ? on(b, f, out) : f, last ? on(end, near, last) : near]
      // (where they are they are, though a corner that was cut brought them near a wall)
      if ([out ? p : null, last ? q : null].some((o) => o && !(land.clear(o) && land.free(o)))) continue
      const mid = land.way(p, q)
      if (!mid) continue
      const way = [...(out ? [f] : []), ...mid, ...(last ? [near] : []), end]
      const folds = way.some((c, k) => {
        const [a, d] = [way[k - 1] ?? b, way[k + 1]]
        return !!d && (c[0] - a[0]) * (d[0] - c[0]) + (c[1] - a[1]) * (d[1] - c[1]) < -0.2 * far(a, c) * far(c, d)
      })
      if (!folds) all.push({ way, long: way.slice(1).reduce((n, c, k) => n + far(way[k], c), last ? 0 : BENT) })
    }
  return all.toSorted((x, y) => x.long - y.long).find(({ way }) => clears(way, hard, pond) && clears([b, ...short(way, far(f, b))], hard, pond))?.way ?? null
}
/** Its corners are cut as it is walked: that they do not touch anything is looked at again. */
export function clears(way: readonly P[], hard: readonly Box[], pond: readonly P[] | null): boolean {
  const { long, secs, at } = track(way, 1)
  return Array.from({ length: Math.ceil(long / 0.08) }, (_, k) => at((k * 0.08 * secs) / long)).every((p) => hard.every((h) => fromBox(h, ...p) > 0.155) && !(pond && inRing(pond, ...p)))
}
/** What is left of a way one was stopped on. */
export function rest(m: Move): P[] {
  const { secs, at } = track(m.way!, m.walk!)
  const out: P[] = []
  for (let t = m.to - m.from; t < secs - 0.3; t += 0.4) out.push(at(t))
  return [...out, at(secs)]
}
