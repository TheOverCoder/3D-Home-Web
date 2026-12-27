import type { Shape, V3 } from '../../../src/lib/sculpt'
import { at, dark, face, type Frame, type P2 } from './mesh'

// A building's walls round a bulging plan, storey by storey, their doors and windows sunk in: every edge of a hole is an
// edge of the wall's own, so nothing has to be cut out. Closed but for the holes (their panes and doors close them).

export type Open = {
  kind: 'win' | 'door' | 'shop' | 'barn' | 'loft'
  u0: number
  u1: number
  v0: number
  v1: number
  /** how deep it is sunk */
  deep: number
  /** its top is round: how high the round part is */
  arch: number
  floor: number
  /** how many flats each half of its round top has (4) */
  seg?: number
}
/** One side of a plan: its frame (u 0 at its middle, y as it is), how long, and where its corners go when it moves out. */
export type Side = { f: Frame; half: number; miter: number }

/** The four sides of a box: front, right, back, left. */
export const boxSides = (x: number, z: number, hw: number, hd: number): Side[] => [
  { f: { o: [x, 0, z + hd], u: [1, 0, 0], n: [0, 0, 1] }, half: hw, miter: 1 },
  { f: { o: [x + hw, 0, z], u: [0, 0, -1], n: [1, 0, 0] }, half: hd, miter: 1 },
  { f: { o: [x, 0, z - hd], u: [-1, 0, 0], n: [0, 0, -1] }, half: hw, miter: 1 },
  { f: { o: [x - hw, 0, z], u: [0, 0, 1], n: [-1, 0, 0] }, half: hd, miter: 1 },
]
/** The sides of a round tower with `n` flats, `r` to its corners, the first looking to +z. */
export const roundSides = (x: number, z: number, r: number, n: number): Side[] =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2
    const d = r * Math.cos(Math.PI / n)
    return {
      f: { o: [x + Math.sin(a) * d, 0, z + Math.cos(a) * d], u: [Math.cos(a), 0, -Math.sin(a)], n: [Math.sin(a), 0, Math.cos(a)] },
      half: r * Math.sin(Math.PI / n),
      miter: Math.tan(Math.PI / n),
    }
  })

export type Storey = {
  y0: number
  y1: number
  /** heights between them and how far the wall stands out there (rounded logs); none: flat */
  bulge?: P2[]
  color: V3
  /** the foot and the head of the wall, a little darker */
  foot?: number
  head?: number
  surf: number
  /** a floor under it (it stands over another storey, or on posts) */
  floor: boolean
  holes: Open[][]
  /** more upright lines in each side (those of the storeys under and over it) */
  lines?: number[][]
  /** the colour of the sides of its holes */
  reveal: V3
  /** its flats are lit as one round wall */
  round?: boolean
}
const uniq = (list: number[]) => list.sort((a, b) => a - b).filter((v, k, l) => !k || v - l[k - 1] > 1e-4)

/** One storey of walls. Returns each side's top edge, left to right, for what closes it. */
export function storey(s: Shape, sides: Side[], q: Storey): V3[][] {
  const flat = q.bulge ?? []
  const out = (y: number) => {
    for (let k = 0; k + 1 < flat.length; k++) if (y <= flat[k + 1][0] + 1e-6) return flat[k][1] + ((flat[k + 1][1] - flat[k][1]) * (y - flat[k][0])) / Math.max(1e-6, flat[k + 1][0] - flat[k][0])
    return 0
  }
  const ys = uniq([q.y0, q.y1, ...flat.map((l) => l[0]), ...q.holes.flat().flatMap((h) => [h.v0, h.v1])]).filter((y) => y >= q.y0 - 1e-6 && y <= q.y1 + 1e-6)
  const tops: V3[][] = []
  const feet: V3[][] = []
  // (a wall's foot is in the splash of the rain, its head in the shade of the eaves)
  const col = (y: number) => {
    const t = (y - q.y0) / (q.y1 - q.y0)
    const a = t < 0.35 ? (q.foot ?? 1) + (1 - (q.foot ?? 1)) * (t / 0.35) : 1
    const b = t > 0.75 ? 1 + ((q.head ?? 1) - 1) * ((t - 0.75) / 0.25) : 1
    return dark(q.color, a * b)
  }
  let first: number[] | null = null
  let prev: number[] | null = null
  sides.forEach((side, w) => {
    // (a hole's edge a hair from a log's own line is that line)
    const snap = (y: number) => ys.find((v) => Math.abs(v - y) < 2e-4) ?? y
    const holes = (q.holes[w] ?? []).map((h) => ({ ...h, v0: snap(h.v0), v1: snap(h.v1) }))
    const xs = uniq([-side.half, side.half, ...holes.flatMap((h) => [h.u0, h.u1]), ...(q.lines?.[w] ?? [])])
    const point = (u: number, y: number): V3 => {
      const o = out(y)
      return at(side.f, Math.abs(Math.abs(u) - side.half) < 1e-5 ? u + Math.sign(u) * o * side.miter : u, y, o)
    }
    const grid = xs.map((u, i) =>
      ys.map((y, j) => {
        if (q.round && i === 0 && prev) return prev[j]
        if (q.round && w === sides.length - 1 && i === xs.length - 1) return first![j]
        const v = s.vertex(...point(u, y), col(y), 0)
        s.s[v] = q.surf
        return v
      }),
    )
    if (w === 0) first = grid[0]
    prev = grid[xs.length - 1]
    for (let i = 0; i + 1 < xs.length; i++)
      for (let j = 0; j + 1 < ys.length; j++) {
        const [u, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2]
        if (holes.some((h) => u > h.u0 && u < h.u1 && y > h.v0 && y < h.v1)) continue
        s.tri(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1])
        s.tri(grid[i][j], grid[i + 1][j + 1], grid[i][j + 1])
      }
    for (const h of holes) {
      const c = q.reveal
      const deepC = dark(c, 0.8)
      const P = (u: number, y: number, d: number) => at(side.f, u, y, d)
      const my = ys.filter((y) => y > h.v0 - 1e-5 && y < h.v1 + 1e-5)
      const mx = xs.filter((x) => x > h.u0 - 1e-5 && x < h.u1 + 1e-5)
      const cc = [c, c, deepC, deepC]
      for (let j = 0; j + 1 < my.length; j++) {
        const [a, b] = [my[j], my[j + 1]]
        face(s, [P(h.u0, b, out(b)), P(h.u0, a, out(a)), P(h.u0, a, -h.deep), P(h.u0, b, -h.deep)], cc, 0.25)
        face(s, [P(h.u1, a, out(a)), P(h.u1, b, out(b)), P(h.u1, b, -h.deep), P(h.u1, a, -h.deep)], cc, 0.25)
      }
      for (let i = 0; i + 1 < mx.length; i++) {
        const [a, b] = [mx[i], mx[i + 1]]
        face(s, [P(b, h.v1, out(h.v1)), P(a, h.v1, out(h.v1)), P(a, h.v1, -h.deep), P(b, h.v1, -h.deep)], cc, 0.25)
        face(s, [P(a, h.v0, out(h.v0)), P(b, h.v0, out(h.v0)), P(b, h.v0, -h.deep), P(a, h.v0, -h.deep)], cc, 0.25)
      }
      if (h.arch > 0.01) archIn(s, side.f, h, q)
    }
    tops.push(xs.map((u) => point(u, q.y1)))
    feet.push(xs.map((u) => point(u, q.y0)))
  })
  if (q.floor) {
    const mid: V3 = [0, 0, 0]
    for (const r of feet) for (let k = 0; k < 3; k++) mid[k] += r[0][k] / feet.length
    for (const r of feet) for (let i = 0; i + 1 < r.length; i++) face(s, [mid, r[i + 1], r[i]], dark(q.reveal, 0.5), 0)
  }
  return tops
}

/** The round top of a hole: points from its left springing to its right one. */
export function arc(h: { u0: number; u1: number; v1: number; arch: number; seg?: number }, grow = 0): P2[] {
  const ARC = h.seg ?? 4
  const [m, r] = [(h.u0 + h.u1) / 2, (h.u1 - h.u0) / 2 + grow]
  return Array.from({ length: ARC * 2 + 1 }, (_, k): P2 => {
    const a = Math.PI * (1 - k / (ARC * 2))
    return [m + Math.cos(a) * r, h.v1 - h.arch + Math.sin(a) * (h.arch + grow)]
  })
}
/** The two corners over a round top, walled up. */
function archIn(s: Shape, f: Frame, h: Open, q: Storey) {
  const pts = arc(h)
  const ARC = h.seg ?? 4
  for (const side of [0, 1]) {
    const run = side ? pts.slice(ARC) : pts.slice(0, ARC + 1)
    const corner: P2 = [side ? h.u1 : h.u0, h.v1]
    for (let k = 0; k + 1 < run.length; k++) {
      const [a, b] = [run[k], run[k + 1]]
      face(s, [at(f, ...corner, 0), at(f, ...a, 0), at(f, ...b, 0)], q.color, q.surf)
      face(s, [at(f, ...corner, -h.deep), at(f, ...b, -h.deep), at(f, ...a, -h.deep)], q.reveal, 0)
      face(s, [at(f, ...a, 0), at(f, ...a, -h.deep), at(f, ...b, -h.deep), at(f, ...b, 0)], [q.reveal, dark(q.reveal, 0.8), dark(q.reveal, 0.8), q.reveal], 0.25)
    }
    // (its two straight sides lie against the hole's own)
    const [p, r] = side ? [run[0], run[run.length - 1]] : [run[run.length - 1], run[0]]
    const quad = (a: P2, b: P2) => face(s, [at(f, ...a, 0), at(f, ...a, -h.deep), at(f, ...b, -h.deep), at(f, ...b, 0)], q.reveal, 0)
    if (side) {
      quad(corner, p)
      quad(r, corner)
    } else {
      quad(p, corner)
      quad(corner, r)
    }
  }
}

/** What closes a side over its top edge: the edge, then the corners after it, right to left. */
export function closeOver(s: Shape, run: V3[], rest: V3[], c: V3, surf: number) {
  const m = Math.floor((rest.length - 1) / 2 + 0.01)
  const list = [...rest.slice(m + 1), ...run, ...rest.slice(0, m)]
  const hub = rest[m]
  for (let k = 0; k + 1 < list.length; k++) face(s, [hub, list[k], list[k + 1]], c, surf)
}
