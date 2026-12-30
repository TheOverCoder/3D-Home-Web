import { belongs, isPrivate } from './areas'
import type { Land } from './ground'
import { hiddenAt, whereAt } from './read'
import { INSIDE, byId, type Move, type Offer, type P, type Person, type Site, type State, type World } from './rows'

// What always follows a thing (`leads`): where it is done, and whether they can come there now. The writer asks it to know how
// long to wait and when to let it be, and the judge to know whether it was let be rightly: one answer for both.

/** What must follow is done where it can be within so many metres. */
const FOLLOWS = 15
/** So near somebody who stands there nobody goes by (m), and so wide a ring they go round them in. */
const NEAR = 0.55
export const ROUND = 0.72
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** How far a point is from the line between two. */
const fromLine = (p: P, a: P, b: P) => {
  const [x, z] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1)))
  return far(p, [a[0] + x * k, a[1] + z * k])
}

/** A toilet and the place beside its door: of one thing, and in a room two things of one home. */
export const ofDoor = (a: Site | undefined, b: Site) => !!a && (a.thing === b.thing || (a.of !== undefined && a.of === b.of))
/** The spots where that is done after `m`: near by, in nobody else's rooms, and after a closed place in one's own rooms in those
 *  (nobody crosses the yard from their own toilet to a well); and who waits at a door waits for that one. */
export function follows(w: World, p: Person, m: Move, row: Offer): Site[] {
  const was = byId(w.sites, m.site)
  const rooms = was?.of !== undefined && INSIDE.has(was.sort) ? was.of : undefined
  return w.sites.filter(
    (q) =>
      q.sort !== 'home' &&
      row.by.includes(q.sort) &&
      (!row.rooms || q.of !== undefined) &&
      far(q.foot, m.at) < FOLLOWS &&
      (!isPrivate(w, q) || q.of === p.home) &&
      (rooms === undefined || q.of === rooms) &&
      (was?.sort !== 'wait' || q.sort !== 'toilet' || ofDoor(was, q)) &&
      belongs(w, p, row, q, m.to),
  )
}
/** Those of them that are free at a moment, with a way there that nobody stands in. */
export function reached(w: World, lists: State['lists'], land: Land, p: Person, m: Move, row: Offer, t: number): Site[] {
  const others = w.people.flatMap((o) => (o !== p && lists[o.id]?.length ? [lists[o.id]] : []))
  const stand = others.flatMap((l) => (hiddenAt(l, t) ? [] : [whereAt(l, t)]))
  return follows(w, p, m, row).filter((q) => {
    if (others.filter((l) => l.some((o) => o.site === q.id && o.from <= t && o.to > t)).length >= q.many || stand.some((o) => far(o, q.foot) < NEAR)) return false
    return [[], stand.map((at) => ({ at, r: ROUND }))].some((discs) => {
      const way = land.way(m.at, q.foot, discs)
      return !!way && stand.every((o) => way.every((c, k) => !k || fromLine(o, way[k - 1], c) >= NEAR))
    })
  })
}
