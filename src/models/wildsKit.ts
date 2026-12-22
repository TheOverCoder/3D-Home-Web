import { merge, rgb, Shape, type V3 } from '../lib/sculpt'
import { box, cuboid } from './boxes'
import { mix } from './structures'

// What the models of the wilds (./desert.ts, ./gate.ts, ./wildwood.ts, ./villageHouse.ts, ./desertDecor.ts) are made
// of beside the kit's own shapes: pieces that read at a glance from far for a few triangles each.
//
//   grassBlade, tuftOf   a blade of three triangles, a clump of them
//   feather              a frond of leaflets, one triangle each, along a bending rib (a palm's, a fern's)
//   block                a cut stone: a box with its edges taken off, lit as one worn block
//   extrude              a flat outline given a thickness (a crest, a sign)
//   houseShell           a building's walls round a plan, with doorways and windows sunk in the front: no solid engine

/** Darkens or lightens a colour. */
export const tone = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k]
export const BLACK: V3 = [0, 0, 0]
export const WHITE: V3 = [1, 1, 1]

/** A blade of grass from the ground at `at`, leaning out along `turn` by `lean` (its tip's way out, m): a quad and a tip.
 *  `tint`: how much of a crowd's own colour it takes. */
export function grassBlade(at: V3, turn: number, tall: number, lean: number, width: number, foot: V3, tip: V3, tint = 0): Shape {
  const s = new Shape()
  const [ox, oz] = [Math.sin(turn), Math.cos(turn)]
  const [wx, wz] = [oz * (width / 2), -ox * (width / 2)]
  const mid = mix(foot, tip, 0.55)
  const a = s.vertex(at[0] - wx, at[1], at[2] - wz, foot, tint)
  const b = s.vertex(at[0] + wx, at[1], at[2] + wz, foot, tint)
  const [mx, mz] = [at[0] + ox * lean * 0.35, at[2] + oz * lean * 0.35]
  const c = s.vertex(mx - wx * 0.8, at[1] + tall * 0.6, mz - wz * 0.8, mid, tint)
  const d = s.vertex(mx + wx * 0.8, at[1] + tall * 0.6, mz + wz * 0.8, mid, tint)
  const e = s.vertex(at[0] + ox * lean, at[1] + tall, at[2] + oz * lean, tip, tint)
  s.tri(a, b, d)
  s.tri(a, d, c)
  s.tri(c, d, e)
  return s
}

export interface FeatherOptions {
  length: number
  /** the widest half-width, and the share of it at u (0 the foot … 1 the tip) */
  width: number
  outline?: (u: number) => number
  /** pairs of leaflets */
  pairs: number
  /** the way it sets out (radians up from level) and how much it bends down along its length */
  rise: number
  droop: number
  /** how far the leaflets lean to the tip (a share of their own length) and hang under the rib (negative: stand up) */
  slant?: number
  hang?: number
  /** the share of its length that is bare stalk */
  bare?: number
  foot: V3
  tip: V3
}

/** A frond along +z from the origin: a rib bending down, a pair of leaflets at each step, each one triangle — so its edge
 *  is a feather's. Drawn from both sides. 2 triangles a pair. */
export function feather(o: FeatherOptions): Shape {
  const s = new Shape()
  const outline = o.outline ?? ((u) => Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.7)
  const slant = o.slant ?? 0.45
  const hang = o.hang ?? 0.25
  const bare = o.bare ?? 0
  // the rib: points along an arc whose way falls from `rise` by `droop`
  const rib: V3[] = [[0, 0, 0]]
  const way: [number, number][] = []
  const n = o.pairs
  for (let i = 0; i < n; i++) {
    const a = o.rise - o.droop * ((i + 0.5) / n)
    const step = i === 0 ? o.length * Math.max(1 / n, bare) : (o.length * (1 - Math.max(1 / n, bare))) / (n - 1)
    way.push([Math.sin(a), Math.cos(a)])
    const p = rib[i]
    rib.push([0, p[1] + Math.sin(a) * step, p[2] + Math.cos(a) * step])
  }
  const spine = rib.map((p, i) => s.vertex(...p, mix(o.foot, o.tip, (i / n) * 0.6), 0))
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n
    const w = o.width * outline(u)
    const [uy, uz] = way[i]
    const [p, q] = [rib[i], rib[i + 1]]
    // (the first pair of a long bare stalk is a narrow blade along it)
    const half = i === 0 && bare > 0 ? Math.min(w, o.length * 0.02) : w
    for (const side of [-1, 1]) {
      const y = q[1] + uy * w * slant - uz * half * hang
      const z = q[2] + uz * w * slant + uy * half * hang
      const t = s.vertex(side * half, i === 0 && bare > 0 ? (p[1] + q[1]) / 2 : y, i === 0 && bare > 0 ? (p[2] + q[2]) / 2 : z, mix(o.foot, o.tip, 0.35 + u * 0.65), 0)
      if (side > 0) s.tri(spine[i], spine[i + 1], t)
      else s.tri(spine[i], t, spine[i + 1])
    }
  }
  return s
}

/** A cut stone about the origin, of these half-sizes, its edges taken off by `edge`: 44 triangles, its corners shared,
 *  so it is lit as one worn block. */
export function block(hx: number, hy: number, hz: number, edge: number): Shape {
  const s = new Shape()
  // three vertices a corner, one on each face that meets there
  const at = (sx: number, sy: number, sz: number, face: 0 | 1 | 2) => (((sx + 1) / 2) * 4 + ((sy + 1) / 2) * 2 + (sz + 1) / 2) * 3 + face
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        s.vertex(sx * hx, sy * (hy - edge), sz * (hz - edge))
        s.vertex(sx * (hx - edge), sy * hy, sz * (hz - edge))
        s.vertex(sx * (hx - edge), sy * (hy - edge), sz * hz)
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) {
      s.tri(a, c, b)
      s.tri(a, d, c)
    } else {
      s.tri(a, b, c)
      s.tri(a, c, d)
    }
  }
  for (const k of [-1, 1]) {
    quad(at(k, -1, -1, 0), at(k, 1, -1, 0), at(k, 1, 1, 0), at(k, -1, 1, 0), k < 0)
    quad(at(-1, k, -1, 1), at(-1, k, 1, 1), at(1, k, 1, 1), at(1, k, -1, 1), k < 0)
    quad(at(-1, -1, k, 2), at(1, -1, k, 2), at(1, 1, k, 2), at(-1, 1, k, 2), k < 0)
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      // the edges along z, x and y
      quad(at(a, b, -1, 0), at(a, b, -1, 1), at(a, b, 1, 1), at(a, b, 1, 0), a * b < 0)
      quad(at(-1, a, b, 1), at(-1, a, b, 2), at(1, a, b, 2), at(1, a, b, 1), a * b < 0)
      quad(at(a, -1, b, 2), at(a, -1, b, 0), at(a, 1, b, 0), at(a, 1, b, 2), a * b < 0)
      for (const c of [-1, 1]) {
        const [p, q, r] = [at(a, b, c, 0), at(a, b, c, 1), at(a, b, c, 2)]
        if (a * b * c > 0) s.tri(p, q, r)
        else s.tri(p, r, q)
      }
    }
  return s
}

/** An outline in the xy plane (counter-clockwise seen from +z, bulging: a fan from its middle fills it), from z0 to z1,
 *  its faces flat and its edge sharp. */
export function extrude(points: readonly (readonly [number, number])[], z0: number, z1: number): Shape {
  const s = new Shape()
  const n = points.length
  const mx = points.reduce((a, p) => a + p[0], 0) / n
  const my = points.reduce((a, p) => a + p[1], 0) / n
  const front = points.map(([x, y]) => s.vertex(x, y, z1))
  const back = points.map(([x, y]) => s.vertex(x, y, z0))
  const f = s.vertex(mx, my, z1)
  const b = s.vertex(mx, my, z0)
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    s.tri(f, front[k], front[j])
    s.tri(b, back[j], back[k])
    const [p, q] = [points[k], points[j]]
    const v = s.vertex(p[0], p[1], z1)
    s.vertex(p[0], p[1], z0)
    s.vertex(q[0], q[1], z0)
    s.vertex(q[0], q[1], z1)
    s.tri(v, v + 1, v + 2)
    s.tri(v, v + 2, v + 3)
  }
  return s
}

/** A doorway or a window sunk in the front (+z) of a shell: its box on the face, how deep, and the colours of its sides
 *  and of its back. */
export interface Hole {
  x0: number
  x1: number
  y0: number
  y1: number
  deep: number
  side: V3
  back: V3
}

export interface ShellOptions {
  /** half-sizes of the plan, and the round of its corners (0: square, sharp corners) */
  hx: number
  hz: number
  round: number
  /** heights, each with how far the walls stand in there */
  levels: readonly (readonly [number, number])[]
  holes?: readonly Hole[]
  /** closed on top with a flat roof at the last level */
  roof?: boolean
  color: V3
}

/** A building's walls round a plan of rounded (or square) corners, up through its levels, its doorways and windows sunk
 *  in the front: their edges are the walls' own, so no engine has to cut them. Closed but for its foot. */
export function houseShell(o: ShellOptions): Shape {
  const s = new Shape()
  const holes = o.holes ?? []
  const eps = 1e-6
  const uniq = (list: number[]) => [...new Set(list.map((v) => Math.round(v * 1e5) / 1e5))].sort((a, b) => a - b)
  // the heights: the levels', and the holes' own edges between them
  const inset = (y: number) => {
    const l = o.levels
    for (let k = 0; k + 1 < l.length; k++) if (y <= l[k + 1][0] + eps) return l[k + 1][0] - l[k][0] < eps ? l[k + 1][1] : l[k][1] + ((l[k + 1][1] - l[k][1]) * (y - l[k][0])) / (l[k + 1][0] - l[k][0])
    return l[l.length - 1][1]
  }
  const extra = uniq(holes.flatMap((h) => [h.y0, h.y1])).filter((y) => !o.levels.some((l) => Math.abs(l[0] - y) < 1e-4))
  const levels = o.levels.map((l): [number, number] => [l[0], l[1]])
  for (const y of extra) {
    const k = levels.findIndex((l) => l[0] > y)
    levels.splice(k < 0 ? levels.length : k, 0, [y, inset(y)])
  }
  const cuts = uniq(holes.flatMap((h) => [h.x0, h.x1]))
  // the plan at an inset, as runs of columns: one closed run with round corners, four with square ones
  const plan = (i: number): [number, number][][] => {
    const [x, z] = [o.hx - i, o.hz - i]
    if (o.round <= 0) {
      return [
        [[-x, z], ...cuts.map((c): [number, number] => [c, z]), [x, z]],
        [
          [x, z],
          [x, -z],
        ],
        [
          [x, -z],
          [-x, -z],
        ],
        [
          [-x, -z],
          [-x, z],
        ],
      ]
    }
    const r = o.round
    const n = 3
    const arc = (cx: number, cz: number, from: number): [number, number][] =>
      Array.from({ length: n + 1 }, (_, k) => [cx + Math.sin(from + (k / n) * (Math.PI / 2)) * r, cz + Math.cos(from + (k / n) * (Math.PI / 2)) * r])
    const run = [...cuts.map((c): [number, number] => [c, z]), ...arc(x - r, z - r, 0), ...arc(x - r, -z + r, Math.PI / 2), ...arc(-x + r, -z + r, Math.PI), ...arc(-x + r, z - r, Math.PI * 1.5)]
    return [[...run, run[0]]]
  }
  const plans = levels.map(([, i]) => plan(i))
  const round = o.round > 0
  plans[0].forEach((run, r) => {
    const ids = levels.map(([y], l) => {
      const row = plans[l][r]
      const made = (round ? row.slice(0, -1) : row).map(([x, z]) => s.vertex(x, y, z, o.color, 0))
      return round ? [...made, made[0]] : made
    })
    for (let l = 0; l + 1 < levels.length; l++)
      for (let c = 0; c + 1 < run.length; c++) {
        const [a, b] = [plans[l][r][c], plans[l][r][c + 1]]
        const front = Math.abs(a[1] - b[1]) < 1e-4 && a[1] > 0
        const [ym, xm] = [(levels[l][0] + levels[l + 1][0]) / 2, (a[0] + b[0]) / 2]
        const inHole = front && levels[l + 1][0] > levels[l][0] + eps && holes.some((h) => xm > h.x0 && xm < h.x1 && ym > h.y0 && ym < h.y1)
        if (inHole) continue
        s.tri(ids[l][c], ids[l][c + 1], ids[l + 1][c + 1])
        s.tri(ids[l][c], ids[l + 1][c + 1], ids[l + 1][c])
      }
  })
  // the holes' sides and backs, on vertices of their own (their edges are sharp)
  for (const h of holes) {
    const front = (y: number) => o.hz - inset(y)
    const back = Math.min(front(h.y0), front(h.y1)) - h.deep
    const quad = (p: V3[], c: V3[]) => {
      const v = p.map((q, k) => s.vertex(...q, c[k], 0))
      s.tri(v[0], v[1], v[2])
      s.tri(v[0], v[2], v[3])
    }
    // (each side is cut where the wall's own columns and levels are, so no edge has a gap in it)
    const ys = uniq([h.y0, h.y1, ...levels.map((l) => l[0]).filter((y) => y > h.y0 + 1e-4 && y < h.y1 - 1e-4)])
    const xs = uniq([h.x0, h.x1, ...cuts.filter((x) => x > h.x0 + 1e-4 && x < h.x1 - 1e-4)])
    const inner = mix(h.side, h.back, 0.5)
    const edge = [h.side, h.side, inner, inner]
    for (let k = 0; k + 1 < ys.length; k++) {
      const [y0, y1] = [ys[k], ys[k + 1]]
      quad([[h.x0, y1, front(y1)], [h.x0, y0, front(y0)], [h.x0, y0, back], [h.x0, y1, back]], edge) // prettier-ignore
      quad([[h.x1, y0, front(y0)], [h.x1, y1, front(y1)], [h.x1, y1, back], [h.x1, y0, back]], edge) // prettier-ignore
    }
    for (let k = 0; k + 1 < xs.length; k++) {
      const [x0, x1] = [xs[k], xs[k + 1]]
      quad([[x1, h.y1, front(h.y1)], [x0, h.y1, front(h.y1)], [x0, h.y1, back], [x1, h.y1, back]], edge) // prettier-ignore
      if (h.y0 > levels[0][0] + eps) quad([[x0, h.y0, front(h.y0)], [x1, h.y0, front(h.y0)], [x1, h.y0, back], [x0, h.y0, back]], edge) // prettier-ignore
      for (let j = 0; j + 1 < ys.length; j++) quad([[x0, ys[j], back], [x1, ys[j], back], [x1, ys[j + 1], back], [x0, ys[j + 1], back]], [h.back, h.back, h.back, h.back]) // prettier-ignore
    }
  }
  if (o.roof) {
    const last = plans[plans.length - 1].flat()
    const y = levels[levels.length - 1][0]
    const mid = s.vertex(0, y, 0, o.color, 0)
    const rim = last.map(([x, z]) => s.vertex(x, y, z, o.color, 0))
    for (let k = 0; k + 1 < rim.length; k++) if (Math.hypot(last[k][0] - last[k + 1][0], last[k][1] - last[k + 1][1]) > 1e-4) s.tri(mid, rim[k], rim[k + 1])
    if (!round) s.tri(mid, rim[rim.length - 1], rim[0])
  }
  return s
}

/** The dark of a window with no light behind it. */
export const PANE = rgb(0x2b2723)

/** A panel of `n` upright planks, each its own shade and every other a little back. */
export const planks = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number, color: V3): Shape => {
  const w = (x1 - x0) / n
  return merge(...Array.from({ length: n }, (_, k) => cuboid(box(x0 + k * w, x0 + (k + 1) * w, y0, y1, z0, z1 - (k % 2) * 0.012), { color: tone(color, [1.05, 0.88, 0.98, 0.82][k % 4]) })))
}
