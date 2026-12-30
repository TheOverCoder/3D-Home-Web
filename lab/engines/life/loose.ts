import { fromBox, ground } from '../../../src/life/ground'
import { endsOf, turning } from '../../../src/life/loose'
import type { Box, P, Site, World } from '../../../src/life/rows'
import { apartFor } from '../motion/two'
import { BENCH } from '../tools/heavy'

// The bench of a place that two carry: by a wall, where it belongs, and in the shade of a tree or two. Where it can stand
// is found once, as the place is made (src/life/loose.ts reads where it is at a moment).

/** half its length and its depth, how high one sits on it, and how far to each side of its middle (tools/heavy.ts) */
const HALF: P = [BENCH / 2, 0.15]
const HIGH = 0.44
const SIDE = 0.31
/** the feet before the seat; the air behind it, at a wall; how far from a trunk's middle it stands in the shade */
const FEET = 0.5
const AIR = 0.12
const SHADE = [1, 1.25, 1.5, 1.75]
/** how far along a wall from where one stands before it */
const ALONG = [1.5, 1.8, 2.1, 2.5, 3, 3.5]
/** the least from a foot of it to another spot's, and to a door or the end of a way */
const APART = 0.62
const DOOR = 1.3
/** how far it is carried, metres of way */
const FAR = [3, 18]
/** in the shade of so many trees */
const TREES = 2
/** the ground is measured anew so often at most (it takes a while) */
const TRIES = 8

type Ways = readonly { line: readonly P[]; wide: number }[]
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const step = ([x, z]: P, yaw: number, by: number): P => [x + Math.sin(yaw) * by, z + Math.cos(yaw) * by]
const fromLine = (p: P, a: P, b: P) => {
  const [x, z] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1)))
  return far(p, [a[0] + x * k, a[1] + z * k])
}
/** The place's bench and the spots it brings (its stands, and two seats at each), a little at a time. None where there is no room for one. */
export function* benchIn(w: Pick<World, 'boxes' | 'pond' | 'mid' | 'r'>, sites: readonly Site[], ways: Ways): Generator<void, { loose: NonNullable<World['loose']>; sites: Site[] }> {
  const land = ground(w)
  const apart = apartFor(BENCH)
  const free = (p: P) => land.free(p) && land.clear(p)
  const boxOf = (s: Pick<Site, 'at' | 'yaw'>): Box => ({ at: s.at, half: HALF, yaw: s.yaw })
  /** what stands there, facing that way: its stand and its two seats; null when something is in the way */
  const put = (id: string, at: P, yaw: number): Site[] | null => {
    const ends = endsOf({ at, yaw }, apart)
    const seats = endsOf({ at, yaw }, SIDE * 2)
    const feet = seats.map((q) => step(q, yaw, FEET))
    if (![...ends, ...feet].every(free)) return null
    // (the bench itself: nothing hard in it, nor another's feet)
    const all = Array.from({ length: 7 }, (_, k): P => endsOf({ at, yaw }, BENCH * (k / 3 - 1))[0])
    if (w.boxes.some((b) => all.some((p) => fromBox(b, ...p) < HALF[1] + 0.03)) || (w.pond ?? []).some((p) => far(p, at) < 1.4)) return null
    if (sites.some((s) => fromBox(boxOf({ at, yaw }), ...s.foot) < 0.4 || [...ends, ...feet].some((p) => far(p, s.foot) < (['home', 'step', 'road'].includes(s.sort) ? DOOR : APART)))) return null
    const base = { thing: id, yaw, many: 1 }
    return [{ ...base, id, sort: 'stand', foot: ends[0], at, many: 2 }, ...seats.map((q, k): Site => ({ ...base, id: `${id}:sit${k}`, sort: 'seat', foot: feet[k], at: q, seat: HIGH, on: id }))]
  }
  const reached = sites.filter((s) => land.free(s.foot))
  let tries = TRIES
  /** whether every spot is still come to, with all those stands as hard ground */
  const holds = (more: readonly Site[]): boolean => {
    if (tries-- <= 0) return false
    const then = ground({ ...w, boxes: [...w.boxes, ...more.filter((s) => s.sort === 'stand').map(boxOf)] })
    return [...reached, ...more].every((s) => then.free(s.foot))
  }
  /** the way it is carried from one to the other, whichever end goes ahead, in metres */
  const long = (a: Site, b: Site) => {
    const [from, to] = [endsOf(a, apart), endsOf(b, apart)]
    return Math.min(
      ...[0, 1].map((k) => {
        const way = turning(land, w.boxes, w.pond, from[1 - k], from[k], to[1 - k], to[k])
        return way ? way.slice(1).reduce((n, p, j) => n + far(way[j], p), 0) : Infinity
      }),
    )
  }
  // (beside the spot one stands at before a wall, along it)
  let out: Site[] = []
  for (const s of sites.filter((q) => q.sort === 'wall' && !q.of))
    for (const by of ALONG.flatMap((k) => [k, -k])) {
      if (out.length) break
      const got = put('bench:0', step([s.at[0] + Math.cos(s.yaw) * by, s.at[1] - Math.sin(s.yaw) * by], s.yaw, -(HALF[1] + AIR)), s.yaw + Math.PI)
      if (!got) continue
      yield
      if (holds(got)) out = got
    }
  // (round a tree, looking away from it, on no way)
  const clear = (at: P) => ways.every((q) => q.line.slice(1).every((p, k) => fromLine(at, q.line[k], p) > q.wide / 2 + 0.6))
  for (const s of out.length ? sites.filter((q) => q.sort === 'tree') : []) {
    const id = `bench:${out.length / 3}`
    if (out.length > TREES * 3) break
    spot: for (const r of SHADE)
      for (let k = 0; k < 12; k++) {
        const yaw = s.yaw + (k * Math.PI) / 6
        const at = step(s.at, yaw, r)
        const got = clear(at) && far(at, out[0].at) > FAR[0] && put(id, at, yaw)
        const way = got ? Math.max(long(out[0], got[0]), long(got[0], out[0])) : 0
        if (!got || way < FAR[0] || way > FAR[1]) continue
        yield
        if (!holds([...out, ...got])) continue
        out.push(...got)
        break spot
      }
  }
  if (out.length < 6) return { loose: [], sites: [] }
  return { loose: [{ what: 'bench', half: HALF, stands: out.filter((s) => s.sort === 'stand').map((s) => s.id) }], sites: out }
}
