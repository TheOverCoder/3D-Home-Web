import type { Move, P } from './rows'

// Where someone is at a moment, out of their list. The one place that knows how a way is walked (corners cut round, a pace
// that comes and goes): the writer fits ways in time by it, the rules judge by it and the bodies follow it, so all three
// must read it here. Nothing here keeps anything but tracks already worked out.

/** how far before a corner it begins to be cut */
const CORNER = 0.9
/** how fast the pace comes and goes (m/s²) */
const PACE = 1.6
/** radians a second, turning on the spot or into a way */
const TURN = 5

export type Track = { long: number; secs: number; at: (t: number) => P; heads: (t: number) => number }
const kept = new WeakMap<readonly P[], Map<number, Track>>()
const between = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
/** A way as it is walked: `t` from the moment they set off. */
export function track(way: readonly P[], walk: number): Track {
  let by = kept.get(way)
  if (!by) kept.set(way, (by = new Map()))
  const was = by.get(walk)
  if (was) return was
  const line: P[] = [way[0]]
  for (let k = 1; k < way.length - 1; k++) {
    const [a, b, c] = [way[k - 1], way[k], way[k + 1]]
    const [la, lc] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])]
    const r = Math.min(CORNER, la / 2, lc / 2)
    if (r < 0.01) {
      line.push(b)
      continue
    }
    const [p, q] = [between(b, a, r / la), between(b, c, r / lc)]
    for (let i = 0; i <= 8; i++) line.push(between(between(p, b, i / 8), between(b, q, i / 8), i / 8))
  }
  if (way.length > 1) line.push(way[way.length - 1])
  const far = [0]
  for (let k = 1; k < line.length; k++) far.push(far[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]))
  const long = far[far.length - 1]
  const v = Math.min(walk, Math.sqrt(long * PACE))
  const up = v / PACE
  const secs = long > 0 ? long / v + up : 0
  const at = (t: number): P => {
    if (t <= 0 || !secs) return line[0]
    if (t >= secs) return line[line.length - 1]
    const s = t < up ? (PACE * t * t) / 2 : t > secs - up ? long - (PACE * (secs - t) ** 2) / 2 : v * (t - up / 2)
    let k = 1
    while (k < far.length - 1 && far[k] < s) k++
    return between(line[k - 1], line[k], Math.min(1, Math.max(0, (s - far[k - 1]) / (far[k] - far[k - 1] || 1))))
  }
  // (which way they look: along the next steps)
  const heads = (t: number) => {
    const [a, b] = [at(Math.max(0, Math.min(t, secs) - 0.2)), at(Math.min(secs, Math.max(t, 0) + 0.45))]
    return Math.atan2(b[0] - a[0], b[1] - a[1])
  }
  const out = { long, secs, at, heads }
  by.set(walk, out)
  return out
}
/** At which pace a way takes so long (never less than it takes at `walk`). */
export function paceFor(way: readonly P[], walk: number, secs: number): number {
  const q = track(way, walk)
  return secs <= q.secs ? walk : ((secs - Math.sqrt(Math.max(0, secs * secs - (4 * q.long) / PACE))) * PACE) / 2
}
/** When they are there. */
export const arrives = (m: Move) => m.from + (m.way ? track(m.way, m.walk ?? 1.1).secs : 0)
/** Where they are in one move: on its way, or there. */
export const within = (m: Move, t: number): P => (m.way && t < arrives(m) ? track(m.way, m.walk ?? 1.1).at(t - m.from) : m.at)
/** Which move of a list that is (the last that has begun; the first, before it). */
export function moveAt(l: readonly Move[], t: number): number {
  let [a, b] = [0, l.length - 1]
  while (a < b) {
    const k = (a + b + 1) >> 1
    if (l[k].from <= t) a = k
    else b = k - 1
  }
  return a
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** From one turn to another, at a body's rate, `t` seconds into it. */
const turned = (from: number, to: number, t: number) => {
  const by = wrap(to - from)
  const k = Math.min(1, Math.max(0, t / (0.3 + Math.abs(by) / TURN)))
  return from + by * k * k * (3 - 2 * k)
}
/** Which way they looked when a move ended (in the middle of its way, when it was cut). */
const yawEnd = (m: Move | undefined): number | undefined => (m?.way && m.to < arrives(m) ? track(m.way, m.walk ?? 1.1).heads(m.to - m.from) : m?.yaw)
export type Here = { x: number; z: number; yaw: number; /** the move, and which it is */ move: Move; k: number; walks: boolean; /** metres a second */ speed: number; hidden: boolean }
export function read(l: readonly Move[], t: number): Here {
  const k = moveAt(l, t)
  const m = l[k]
  const [x, z] = within(m, t)
  const there = arrives(m)
  const walks = !!m.way && t >= m.from && t < there
  let yaw = m.yaw
  let speed = 0
  if (m.way) {
    const q = track(m.way, m.walk ?? 1.1)
    if (walks) {
      yaw = turned(yawEnd(l[k - 1]) ?? q.heads(0), q.heads(t - m.from), t - m.from)
      const [a, b] = [q.at(t - m.from - 0.05), q.at(t - m.from + 0.05)]
      speed = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1
    } else if (t >= there) yaw = turned(q.heads(q.secs), m.yaw, t - there)
  } else if (k > 0) yaw = turned(yawEnd(l[k - 1])!, m.yaw, t - m.from)
  return { x, z, yaw, move: m, k, walks, speed, hidden: !!m.hides && t >= there }
}
/** Not seen then. */
export const hiddenAt = (l: readonly Move[], t: number) => {
  const m = l[moveAt(l, t)]
  return !!m.hides && t >= arrives(m)
}
export const whereAt = (l: readonly Move[], t: number): P => within(l[moveAt(l, t)], t)
