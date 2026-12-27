import type { Shape, V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'

// A house out of a tale: its walls swell, its ridge sags like an old horse's back, its roof leans the way its walls do
// not. The space it stands in is bent, not its parts one by one: along a few levels and a few lines across its ridge the
// bend changes, between them it is straight. Every face is first cut along those, so what lies on a wall or on a roof
// still lies on it once bent.

export type Bend = {
  /** its middle */ x: number
  z: number
  /** where the walls end, and the top of the roof */ eave: number
  top: number
  /** half its length along the ridge, which goes along z (true) or x */ long: number
  alongZ: boolean
}

/** A line through points [at, value], straight between them and on past its ends. */
const line = (l: [number, number][]) => (t: number) => {
  let k = 0
  while (k + 2 < l.length && t > l[k + 1][0]) k++
  const [[a, p], [b, q]] = [l[k], l[k + 1]]
  return p + ((q - p) * (t - a)) / (b - a)
}

/** Cuts every triangle of a mesh that goes through the plane where coordinate `axis` is `at`. A corner nearer to it than
 *  `e` counts as on it: the bend there is a few degrees, so what is small needs no cut. */
function cut(s: Shape, axis: number, at: number, e: number) {
  const side = (v: number) => (s.p[v * 3 + axis] > at + e ? 1 : s.p[v * 3 + axis] < at - e ? -1 : 0)
  const made = new Map<number, number>()
  const n0 = s.count
  const between = (a: number, b: number) => {
    const [i, j] = a < b ? [a, b] : [b, a]
    const key = i * n0 + j
    let v = made.get(key)
    if (v !== undefined) return v
    // (from the same end on both sides of a seam, so the two copies of an edge are cut at the very same place)
    const [p, q] = s.p[i * 3 + axis] < s.p[j * 3 + axis] ? [i, j] : [j, i]
    const t = (at - s.p[p * 3 + axis]) / (s.p[q * 3 + axis] - s.p[p * 3 + axis])
    const of = (l: number[], w: number) => Array.from({ length: w }, (_, k) => l[p * w + k] + (l[q * w + k] - l[p * w + k]) * t)
    const point = of(s.p, 3)
    point[axis] = at
    s.p.push(...point)
    s.c.push(...of(s.c, 3))
    s.c2.push(...of(s.c2, 3))
    s.m.push(...of(s.m, 1))
    s.t.push(...of(s.t, 1))
    s.s.push(...of(s.s, 1))
    v = s.count - 1
    made.set(key, v)
    return v
  }
  const out: number[] = []
  for (let k = 0; k < s.i.length; k += 3) {
    const t = [s.i[k], s.i[k + 1], s.i[k + 2]]
    const d = t.map(side)
    if (!(d.includes(1) && d.includes(-1))) {
      out.push(...t)
      continue
    }
    // the part on each side of it, as a fan
    for (const m of [1, -1]) {
      const poly: number[] = []
      for (let j = 0; j < 3; j++) {
        const [a, b, da, db] = [t[j], t[(j + 1) % 3], d[j], d[(j + 1) % 3]]
        if (da !== -m) poly.push(a)
        if (da * db < 0) poly.push(between(a, b))
      }
      for (let j = 1; j + 1 < poly.length; j++) out.push(poly[0], poly[j], poly[j + 1])
    }
  }
  s.i = out
}

/** Bends a building's meshes, and gives back what moves any other point with it. `k`: how much, up to 1. */
export function crook(shapes: Shape[], b: Bend, k: number, d: Dice, thrift = 0): (p: V3) => V3 {
  const E = b.eave
  const T = Math.max(b.top, E + 0.4)
  const [s, r] = [d.yes() ? 1 : -1, d.in(-0.35, 0.35)]
  // how far each level goes aside: a little one way up the walls, then back over and on with the roof
  const a = d.in(0.05, 0.085) * k * s
  const back = d.in(0.1, 0.19) * k * -s
  const R = T - E
  const levels: [number, number][] = [[0, 0], [E * 0.45, E * 0.45 * a * 1.5], [E, E * a], [E + R * 0.5, E * a + R * 0.5 * back * 0.5], [T, E * a + R * back * 0.85]] // prettier-ignore
  const aside = line(levels)
  const deep = line(levels.map(([y, v]) => [y, v * r]))
  // how much it swells at each level
  const swell = line([[0, 1], [E * 0.45, 1 + 0.045 * k], [E, 1 + 0.012 * k], [E + 1, 1 + 0.012 * k]]) // prettier-ignore
  // the sag: all of it from the eaves up, none at the ground; most of it a little off the middle
  const L = b.long
  const sag = Math.min(0.42, L * 0.095) * k * d.in(0.8, 1.15)
  const m = d.in(-0.22, 0.22) * L
  const along: [number, number][] = [[-L, 0], [(m - L) / 2, 0.74], [m, 1], [(m + L) / 2, 0.74], [L, 0]] // prettier-ignore
  const sink = line(along.map(([t, v]) => [t, v * sag]))
  const down = line([[0, 0], [E * 0.45, 0.2], [E, 1], [E + 1, 1]]) // prettier-ignore
  const ax = b.alongZ ? 2 : 0
  const mid = b.alongZ ? b.z : b.x
  const e = 0.018 + thrift * 0.018
  for (const q of shapes) {
    if (!q.i.length) continue
    for (const [y] of levels.slice(1, 4)) cut(q, 1, y, e)
    for (const [t] of along.slice(1, 4)) cut(q, ax, mid + t, e)
  }
  const move = ([x, y, z]: V3): V3 => {
    const g = swell(y)
    return [b.x + (x - b.x) * g + aside(y), y - sink((b.alongZ ? z : x) - mid) * down(y), b.z + (z - b.z) * g + deep(y)]
  }
  for (const q of shapes) q.warp((x, y, z) => move([x, y, z]))
  return move
}
