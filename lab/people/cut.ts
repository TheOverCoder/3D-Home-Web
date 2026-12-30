import { front, type Body } from './body'
import { boneOf } from './bones'
import { blend } from './person'
import { hex, type Kind, type Look, type Piece } from './piece'
import { clamp, curve, mix, smax, smin, smooth, type Sdf, type V3 } from './sdf'

// The tailor's table: what garments are sewn of. A piece of cloth lies on a shape and is cut along lines; every line it is
// cut along is also a line it is sewn along, and the edge of what it covers. Collars, pockets, bands and ruffles are all
// the same thing: cloth lying a little further out than what is under it, cut to its own form.

export type Cloth = { color: string; color2?: string; kind?: Kind }
/** Where on a garment a place is, for a pattern and a thread: [round it, down it, how long the whole way round is]. */
export type Uv = [number, number]
type Along = (x: number, y: number, z: number, uv: Uv, part: number) => number
/** A line cloth is cut along: over 0 there is none. `t`: how far along the line a place is. */
export type Cut = {
  c: Sdf
  t?: Along
  /** ends under something else: neither turned in nor sewn */ bare?: boolean
  /** what it hides ends this far before its edge */ room?: number
  /** turned in, not sewn */ plain?: boolean
}
/** A line two panels meet at: how far from it (one side over 0), and how far along. */
export type Join = (x: number, y: number, z: number, part: number, uv: Uv) => [number, number]

/** a hem is sewn this far from its edge */
const SEWN = 0.008
export const lookOf = (c: Cloth): { kind: Kind; look: V3; look2: V3 } => ({ kind: c.kind ?? 'cloth', look: hex(c.color), look2: hex(c.color2 ?? c.color) })

/** A way round that a whole number of every pattern goes into (they all repeat in 0.0625): no torn flower at the back. */
export const fit = (r: number) => (Math.max(1, Math.round((r * Math.PI * 2) / 0.0625)) * 0.0625) / (Math.PI * 2)
/** Where round the hips the middle of a leg's front is, in the cloth's own metres: a print on a knee is measured from it. */
export const LEG_AT = Math.atan2(0.093, 0.1) * fit(0.155)
/** The way round a hem, `r` its true radius: `own` is the radius its pattern was laid out with. */
export const round = (own: number, r: number): Along => {
  const k = fit(r) / own
  return (_x, _y, _z, uv) => uv[0] * k
}

export type Sewn = Omit<Piece, 'kind' | 'look' | 'look2' | 'seam' | 'sheet'> & {
  cloth: Cloth
  look?: Piece['look']
  cuts?: Cut[]
  join?: Join
  thick?: number
  fill?: number
  lining?: Sdf
}
/** A piece of cloth on the shape `f`. */
export function sew(o: Sewn): Piece {
  const { cloth, cuts = [], join, thick, fill, lining, look, ...rest } = o
  const edges = cuts.filter((c) => !c.bare)
  const lines = edges.filter((c) => !c.plain)
  const l = lookOf(cloth)
  return {
    ...rest,
    ...l,
    look: look ?? l.look,
    sheet: { cuts: edges.map((c) => c.c), bare: cuts.filter((c) => c.bare).map((c) => c.c), thick, fill, lining },
    seam: (x, y, z, part, uv) => {
      let d = 9
      let t = 0
      // (two edges and nothing sewn between them: a line each, or the ridge between them would break the thread)
      const two = !join && lines.length > 1
      for (const q of lines) {
        if (two && q === lines[1]) continue
        const v = -q.c(x, y, z) - SEWN
        if (v < d) {
          d = v
          t = q.t ? q.t(x, y, z, uv, part) : x + y
        }
      }
      const j = join ? join(x, y, z, part, uv) : two ? ([-lines[1].c(x, y, z) - SEWN, lines[1].t?.(x, y, z, uv, part) ?? x + y] as const) : ([9, 0] as const)
      return [d, t, j[0], j[1]]
    },
  }
}
/** The part of a shape inside all its cuts, `in_` metres clear of them: what a garment surely hides. */
export const hidden =
  (base: Sdf, cuts: Cut[], margin = 0.02): Sdf =>
  (x, y, z) => {
    let d = base(x, y, z)
    for (const q of cuts) d = Math.max(d, q.c(x, y, z) + (q.room ?? margin))
    return d
  }

/** A shape in front view (metres), its corners in order. */
export function poly(pts: [number, number][]): (x: number, y: number) => number {
  const n = pts.length
  return (x, y) => {
    let d = Infinity
    let s = 1
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ex, ey] = [pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]]
      const [wx, wy] = [x - pts[i][0], y - pts[i][1]]
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey))
      d = Math.min(d, Math.hypot(wx - ex * h, wy - ey * h))
      const a = y >= pts[i][1]
      const b = y < pts[j][1]
      const c = ex * wy > ey * wx
      if ((a && b && c) || (!a && !b && !c)) s = -s
    }
    return s * d
  }
}
/** How far along a shape's outline the nearest place is, from its first corner. */
export function outline(pts: [number, number][]): (x: number, y: number) => number {
  const n = pts.length
  const at = [0]
  for (let i = 0; i < n; i++) at.push(at[i] + Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]))
  return (x, y) => {
    let best = Infinity
    let t = 0
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i], pts[(i + 1) % n]]
      const [ex, ey] = [b[0] - a[0], b[1] - a[1]]
      const h = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))
      const d = Math.hypot(x - a[0] - ex * h, y - a[1] - ey * h)
      if (d < best) [best, t] = [d, at[i] + (at[i + 1] - at[i]) * h]
    }
    return t
  }
}

export type Laid = {
  name: string
  cloth: Cloth
  /** what it lies on, and how far over it */
  on: Sdf
  out?: number | Sdf
  lo: V3
  hi: V3
  h?: number
  tris: number
  cuts: Cut[]
  /** in front (1), behind (−1), or all round (0) */
  way?: 1 | -1 | 0
  join?: Join
  mirror?: boolean
  part?: Piece['part']
  uv?: Piece['uv']
  bones?: Piece['bones']
  under?: Sdf[]
  look?: Piece['look']
  /** how far in its edge goes: down to what it lies on, and into it */
  fill?: number
  deep?: number
}
/** Cloth lying on a garment (or on the body): a pocket, a collar, a band, a patch. */
export function lay(o: Laid): Piece {
  const { on, out = 0.0035, way = 0, cuts, fill, h, uv, ...rest } = o
  const f: Sdf = typeof out === 'number' ? (x, y, z) => on(x, y, z) - out : (x, y, z) => on(x, y, z) - out(x, y, z)
  const side: Cut[] = way ? [{ c: (_x, _y, z) => -z * way, bare: true }] : []
  return sew({ ...rest, f, h: h ?? 0.005, cuts: [...cuts, ...side], thick: 0.0022, fill: fill ?? (typeof out === 'number' ? out : 0.006), uv: uv ?? ((x, y) => [x, y]) })
}
type Flat = {
  mirror?: boolean
  way?: 1 | -1 | 0
  out?: number | Sdf
  fill?: number
  part?: Piece['part']
  uv?: Piece['uv']
  bones?: Piece['bones']
  under?: Sdf[]
  deep?: number
  look?: Piece['look']
}
/** a net of places on a surface, and their own ways out */
type Grid = { p: V3[]; n: V3[] }
/** Ready triangles of a flat thing: its face, and its edge down to what it lies on. `ring`: its outline, by number. */
function closed(name: string, cloth: Cloth, g: Grid, face: number[], ring: number[], form: (x: number, y: number) => number, o: Flat): Piece {
  const m = nothing()
  const fill = o.fill ?? 0.006
  for (const [k, p] of g.p.entries()) {
    m.p.push(...p)
    m.n.push(...g.n[k])
  }
  const way = (o.way ?? 1) || 1
  const push = (a: number, b: number, c: number) => {
    const [A, B, C] = [a, b, c].map((k) => [m.p[k * 3], m.p[k * 3 + 1], m.p[k * 3 + 2]])
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]
    const v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const d = q[0] * m.n[a * 3] + q[1] * m.n[a * 3 + 1] + q[2] * m.n[a * 3 + 2]
    if (d >= 0) m.i.push(a, b, c)
    else m.i.push(a, c, b)
  }
  for (let k = 0; k < face.length; k += 3) push(face[k], face[k + 1], face[k + 2])
  const first = m.p.length / 3
  const N = ring.length
  for (const [k, r] of ring.entries()) {
    const [a, b] = [g.p[ring[(k + N - 1) % N]], g.p[ring[(k + 1) % N]]]
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const n = g.n[r]
    let e: V3 = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]
    const l = Math.hypot(...e) || 1
    e = [e[0] / l, e[1] / l, e[2] / l]
    // (over its edge, away from it)
    if (form(g.p[r][0] + e[0] * 0.002, g.p[r][1] + e[1] * 0.002) < form(g.p[r][0] - e[0] * 0.002, g.p[r][1] - e[1] * 0.002)) e = [-e[0], -e[1], -e[2]]
    m.p.push(...g.p[r], g.p[r][0] - n[0] * fill, g.p[r][1] - n[1] * fill, g.p[r][2] - n[2] * fill)
    const w: V3 = [e[0] + n[0] * 0.3, e[1] + n[1] * 0.3, e[2] + n[2] * 0.3]
    const q = Math.hypot(...w)
    for (let z = 0; z < 2; z++) m.n.push(w[0] / q, w[1] / q, w[2] / q)
  }
  for (let k = 0; k < N; k++) {
    const [a, b] = [first + k * 2, first + ((k + 1) % N) * 2]
    push(a, b, b + 1)
    push(a, b + 1, a + 1)
  }
  const box = boxOf(m)
  return {
    name,
    f: (x, y, z) => Math.max(form(x, y), -z * way),
    ...box,
    h: 0.005,
    tris: 0,
    ...lookOf(cloth),
    ...(o.look ? { look: o.look } : {}),
    ready: m,
    // (it lies flat: the line round it is the thread's, not a shadow smeared over the cloth's few corners)
    light: true,
    mirror: o.mirror,
    part: o.part,
    uv: o.uv ?? ((x, y) => [x, y]),
    bones: o.bones,
    under: o.under,
    deep: o.deep,
  }
}
const outAt = (out: number | Sdf, x: number, y: number, z: number) => (typeof out === 'number' ? out : out(x, y, z))
const lift = (on: Sdf, x: number, y: number, way: 1 | -1, out: number | Sdf): { p: V3; n: V3 } => {
  let z = front(on, x, y, way)
  // (past the body's side there is nothing to lie on: it stays at the side)
  for (let k = 0; k < 24 && Math.abs(on(x, y, z)) > 0.004; k++) z = front(on, (x *= 0.96), y, way)
  const n = outOf(on, [x, y, z])
  const h = outAt(out, x, y, z)
  return { p: [x + n[0] * h, y + n[1] * h, z + n[2] * h], n }
}
const shadow =
  (on: Sdf, out: number | Sdf, form: (x: number, y: number) => number, way: number): Sdf =>
  (x, y, z) =>
    Math.max(on(x, y, z) - (typeof out === 'number' ? out : 0.005), form(x, y), -z * way)

/** A narrow strip of cloth laid along a line seen from in front (or behind): a placket, a stripe, a loop. `half`: half its
 *  width. Sewn along both its sides. */
export function ribbon(name: string, cloth: Cloth, on: Sdf, line: [number, number][], half: number, o: Flat & { step?: number; sewn?: 'both' | 'no' | 'left' | 'right' } = {}): Piece {
  const { out = 0.0028, way: w0 = 1, step = 0.024 } = o
  const way = w0 || 1
  const pts: [number, number][] = [line[0]]
  const far = [0]
  for (let k = 1; k < line.length; k++) {
    const l = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])
    const n = Math.max(1, Math.round(l / step))
    for (let q = 1; q <= n; q++) {
      pts.push([mix(line[k - 1][0], line[k][0], q / n), mix(line[k - 1][1], line[k][1], q / n)])
      far.push(far[far.length - 1] + l / n)
    }
  }
  const N = pts.length
  const side = (k: number): [number, number] => {
    const [a, b] = [pts[Math.max(0, k - 1)], pts[Math.min(N - 1, k + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
  }
  const g: Grid = { p: [], n: [] }
  for (let k = 0; k < N; k++)
    for (const q of [-1, 1]) {
      const [sx, sy] = side(k)
      const { p, n } = lift(on, pts[k][0] + sx * half * q, pts[k][1] + sy * half * q, way, out)
      g.p.push(p)
      g.n.push(n)
    }
  const face: number[] = []
  for (let k = 0; k + 1 < N; k++) face.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2)
  const ring = [...Array.from({ length: N }, (_, k) => k * 2), ...Array.from({ length: N }, (_, k) => (N - 1 - k) * 2 + 1)]
  // (across it and along it: from the nearest stretch of the line)
  const local = (x: number, y: number): [number, number, number] => {
    let best = Infinity
    let r: [number, number, number] = [0, 0, 0]
    for (let k = 0; k + 1 < N; k++) {
      const [ex, ey] = [pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]]
      const l = Math.hypot(ex, ey) || 1
      const u = ((x - pts[k][0]) * ex + (y - pts[k][1]) * ey) / l
      const c = clamp(u, 0, l)
      const d = Math.hypot(x - pts[k][0] - (ex / l) * c, y - pts[k][1] - (ey / l) * c)
      if (d < best) {
        best = d
        r = [((x - pts[k][0]) * ey - (y - pts[k][1]) * ex) / l, far[k] + c, Math.max(-u, u - l)]
      }
    }
    return r
  }
  const form = (x: number, y: number) => {
    const [a, , e] = local(x, y)
    return Math.max(Math.abs(a) - half, e)
  }
  const piece = closed(name, cloth, g, face, ring, form, o)
  const sewn = o.sewn ?? 'both'
  const inset = Math.min(0.0045, half * 0.4)
  return {
    ...piece,
    f: shadow(on, out, form, way),
    seam:
      sewn === 'no'
        ? undefined
        : (x, y) => {
            const [a, t] = local(Math.abs(x) * (o.mirror ? 1 : Math.sign(x) || 1), y)
            const [p, q] = [a + half - inset, half - a - inset]
            return sewn === 'both' ? [p, t, q, t] : [sewn === 'left' ? p : q, t, 9, 0]
          },
  }
}
/** A strap over the shoulder: `x` where it runs at a height, in front (z over 0) and behind; from `y0` in front to `y1`
 *  behind. */
export function strapOf(name: string, cloth: Cloth, on: Sdf, x: (y: number, z: number) => number, y0: number, y1: number, half: number, o: Flat & { sides?: number; sewn?: boolean } = {}): Piece {
  const out = typeof o.out === 'number' ? o.out : 0.004
  // (rays from inside the chest, turning from the front over the shoulder to the back)
  const c = (y0 + y1) / 2 - 0.02
  const at = (a: number, by: number): { p: V3; n: V3 } => {
    const d: V3 = [0, Math.sin(a), Math.cos(a)]
    let xs = x(1.3, d[2])
    let t = 0.3
    for (let k = 0; k < 3; k++) {
      t = reach(on, [xs + by, c, -0.005], d, 0.45)
      xs = x(c + d[1] * t, d[2] * t - 0.005)
    }
    const p: V3 = [xs + by, c + d[1] * t, -0.005 + d[2] * t]
    const n = outOf(on, p)
    return { p: [p[0] + n[0] * out, p[1] + n[1] * out, p[2] + n[2] * out], n }
  }
  const find = (y: number, from: number, to: number, up: boolean) => {
    let [a, b] = [from, to]
    for (let k = 0; k < 14; k++) {
      const m = (a + b) / 2
      if (at(m, 0).p[1] < y === up) a = m
      else b = m
    }
    return (a + b) / 2
  }
  const a0 = find(y0, -1.2, Math.PI / 2, true)
  const a1 = find(y1, Math.PI / 2, Math.PI + 1.2, false)
  const N = o.sides ?? 16
  const g: Grid = { p: [], n: [] }
  // (evenly along it, however far the shoulder is from the rays' middle)
  const M = 48
  const far = [0]
  let was = at(a0, 0).p
  for (let k = 1; k <= M; k++) {
    const p = at(mix(a0, a1, k / M), 0).p
    far.push(far[k - 1] + Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]))
    was = p
  }
  const turn = (w: number) => {
    const k = Math.max(
      1,
      far.findIndex((v) => v >= w),
    )
    return mix(a0, a1, (k - 1 + (w - far[k - 1]) / (far[k] - far[k - 1] || 1)) / M)
  }
  for (let k = 0; k <= N; k++)
    for (const q of [-1, 1]) {
      const r = at(turn((far[M] * k) / N), q * half)
      g.p.push(r.p)
      g.n.push(r.n)
    }
  const face: number[] = []
  for (let k = 0; k < N; k++) face.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2)
  const ring = [...Array.from({ length: N + 1 }, (_, k) => k * 2), ...Array.from({ length: N + 1 }, (_, k) => (N - k) * 2 + 1)]
  const across = (px: number, y: number, z: number) => Math.abs(px) - x(y, z)
  const piece = closed(name, cloth, g, face, ring, (a) => Math.abs(a), { mirror: true, ...o, way: 1, fill: o.fill ?? out + 0.002 })
  return {
    ...piece,
    f: (a, y, z) => Math.max(on(a, y, z) - out, Math.abs(across(a, y, z)) - half, (z > 0 ? y0 : y1) - y),
    seam:
      o.sewn === false
        ? undefined
        : (a, y, z) => {
            const d = across(a, y, z)
            return [d + half - 0.0045, y, half - d - 0.0045, y]
          },
  }
}
/** A flat thing in one form seen from in front (or behind): sewn all round its edge. A small one is made straight of a few
 *  triangles, its thread between two rings of corners; a large one follows what it lies on. */
export function patch(name: string, cloth: Cloth, on: Sdf, pts: [number, number][], o: Partial<Laid> & { round?: number; mirror?: boolean } = {}): Piece {
  const { round: r = 0, ...more } = o
  const s = r ? roundOff(pts, r) : poly(pts)
  const at = outline(pts)
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const way = o.way ?? 1
  const m = 0.012
  if ((o.tris ?? 90) > 150 || !way) {
    const lo: V3 = [Math.min(...xs) - m, Math.min(...ys) - m, way > 0 ? 0 : way < 0 ? -0.4 : -0.3]
    const hi: V3 = [Math.max(...xs) + m, Math.max(...ys) + m, way > 0 ? 0.42 : way < 0 ? 0 : 0.42]
    return lay({ name, cloth, on, lo, hi, tris: 90, way, cuts: [{ c: (x, y) => s(x, y), plain: true }], join: (x, y) => [-s(x, y) - 0.0045, at(x, y)], ...more })
  }
  // its outline, corner by corner (a round one in three steps)
  const ring: [number, number][] = []
  const n = pts.length
  for (let k = 0; k < n; k++) {
    const [a, b, c] = [pts[(k + n - 1) % n], pts[k], pts[(k + 1) % n]]
    const [la, lc] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])]
    const cut = Math.min(r * 1.1, la * 0.48, lc * 0.48)
    const from: [number, number] = cut ? [mix(b[0], a[0], cut / la), mix(b[1], a[1], cut / la)] : b
    const to: [number, number] = cut ? [mix(b[0], c[0], cut / lc), mix(b[1], c[1], cut / lc)] : b
    ring.push(from)
    if (cut) {
      for (const t of [0.33, 0.67]) ring.push([(1 - t) ** 2 * from[0] + 2 * t * (1 - t) * b[0] + t * t * to[0], (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * b[1] + t * t * to[1]])
      ring.push(to)
    }
    const next = Math.min(r * 1.1, lc * 0.48, Math.hypot(pts[(k + 2) % n][0] - c[0], pts[(k + 2) % n][1] - c[1]) * 0.48)
    const l = lc - cut - next
    const steps = Math.floor(l / 0.03)
    for (let q = 1; q <= steps; q++) ring.push([to[0] + ((c[0] - b[0]) / lc) * l * (q / (steps + 1)), to[1] + ((c[1] - b[1]) / lc) * l * (q / (steps + 1))])
  }
  const form = poly(ring)
  const run = outline(ring)
  const mid: [number, number] = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
  const wide = -form(mid[0], mid[1])
  const inset = Math.min(0.009, wide * 0.7)
  const out = o.out ?? 0.0035
  const g: Grid = { p: [], n: [] }
  const put = (x: number, y: number) => {
    const q = lift(on, x, y, way, out)
    g.p.push(q.p)
    g.n.push(q.n)
    return g.p.length - 1
  }
  const N = ring.length
  for (const p of ring) put(p[0], p[1])
  for (let k = 0; k < N; k++) {
    // (inwards along the middle of its corner)
    const [a, b, c] = [ring[(k + N - 1) % N], ring[k], ring[(k + 1) % N]]
    const e = 0.0005
    const g0 = [form(b[0] + e, b[1]) - form(b[0] - e, b[1]), form(b[0], b[1] + e) - form(b[0], b[1] - e)]
    const [u, v] = [
      [b[1] - a[1], a[0] - b[0]],
      [c[1] - b[1], b[0] - c[0]],
    ].map(([x, y]) => [x / (Math.hypot(x, y) || 1), y / (Math.hypot(x, y) || 1)])
    let w = [u[0] + v[0], u[1] + v[1]]
    if (w[0] * g0[0] + w[1] * g0[1] < 0) w = [-w[0], -w[1]]
    const l = Math.hypot(w[0], w[1]) || 1
    const s2 = inset / Math.max(0.5, l / 2)
    put(b[0] - (w[0] / l) * s2, b[1] - (w[1] / l) * s2)
  }
  const face: number[] = []
  for (let k = 0; k < N; k++) {
    const q = (k + 1) % N
    face.push(k, q, N + q, k, N + q, N + k)
  }
  let last = N
  if (wide > 0.03) {
    // (another ring halfway in: a wide pocket lies round the body, not flat across it)
    for (let k = 0; k < N; k++) put(mix(ring[k][0], mid[0], 0.6), mix(ring[k][1], mid[1], 0.6))
    for (let k = 0; k < N; k++) {
      const q = (k + 1) % N
      face.push(N + k, N + q, 2 * N + q, N + k, 2 * N + q, 2 * N + k)
    }
    last = 2 * N
  }
  const c = put(mid[0], mid[1])
  for (let k = 0; k < N; k++) face.push(last + k, last + ((k + 1) % N), c)
  const piece = closed(
    name,
    cloth,
    g,
    face,
    Array.from({ length: N }, (_, k) => k),
    form,
    { ...o, way, fill: o.fill ?? (typeof out === 'number' ? out + 0.002 : 0.006) },
  )
  return { ...piece, f: shadow(on, out, form, way), seam: (x, y) => [9, 0, -form(o.mirror ? Math.abs(x) : x, y) - inset / 2, run(o.mirror ? Math.abs(x) : x, y)] }
}
/** A form with its corners rounded by `r`. */
export function roundOff(pts: [number, number][], r: number): (x: number, y: number) => number {
  // (each side moved in by r, then the whole grown by it)
  const c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length]
  const n = pts.length
  const inner = pts.map((p, i): [number, number] => {
    const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]]
    const u = [a[0] - p[0], a[1] - p[1]]
    const v = [b[0] - p[0], b[1] - p[1]]
    const [lu, lv] = [Math.hypot(...(u as Uv)) || 1, Math.hypot(...(v as Uv)) || 1]
    const m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv]
    const s = Math.abs(u[0] * v[1] - u[1] * v[0]) / lu / lv || 1
    const k = Math.min(r / s, Math.min(lu, lv) * 0.45)
    const way = Math.sign(m[0] * (c[0] - p[0]) + m[1] * (c[1] - p[1])) || 1
    return [p[0] + m[0] * k * way, p[1] + m[1] * k * way]
  })
  const s = poly(inner)
  return (x, y) => s(x, y) - r
}

// ── bands: a strip laid straight round a trunk, an arm, a leg ──
export type Round = 'trunk' | 'arm' | 'leg'
/** A place round the body at `v` along it (a height; along an arm, its own measure in metres), and the way out there at turn `a`. */
const axisOf =
  (body: Body, r: Round) =>
  (a: number, v: number): { o: V3; d: V3 } => {
    const [s, c] = [Math.sin(a), Math.cos(a)]
    if (r === 'trunk') return { o: [0, v, -0.005], d: [s, 0, c] }
    if (r === 'leg') {
      const l = body.legLine(clamp(body.legT(v)))
      return { o: [l[0], v, l[2]], d: [s, 0, c] }
    }
    const l = body.armLine(v / 0.51)
    return { o: [l[0], l[1], l[2]], d: [-body.dir[1] * s, body.dir[0] * s, c] }
  }
/** the shape's edge along a line from far out to its middle */
const reach = (f: Sdf, o: V3, d: V3, from: number): number => {
  let t = from
  for (let k = 0; k < 40 && t > 0.004; k++) {
    const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t)
    if (Math.abs(v) < 0.0002) break
    t -= v * 0.85
  }
  return Math.max(t, 0.004)
}
export type Band = {
  name: string
  cloth: Cloth
  body: Body
  round: Round
  on: Sdf
  /** its two edges along the body */
  at: [number, number] | ((a: number) => [number, number])
  /** how far out it lies, how full it is in its middle */
  out?: number
  full?: number
  /** how far in its edges go */
  deep?: number
  /** how many sides; from where to where when it is not whole (radians from the front) */
  sides?: number
  arc?: [number, number]
  /** sewn along one edge, both, or not */
  sewn?: 'low' | 'high' | 'both' | 'no'
  mirror?: boolean
  /** its shape under a height, there (a belt keeps straight) */
  part?: Piece['part']
  uv?: Piece['uv']
  bones?: Piece['bones']
  under?: Sdf[]
  far?: number
}
/** A band of cloth or leather: a rib, a cuff, a waistband, a belt. */
export function bandOf(o: Band): Piece {
  const { out = 0.0032, full = 0, deep = 0.008, round: r } = o
  const N = o.sides ?? (r === 'trunk' ? 34 : 14)
  const axis = axisOf(o.body, r)
  const [a0, a1] = o.arc ?? [-Math.PI, Math.PI]
  const whole = !o.arc
  const at = typeof o.at === 'function' ? o.at : () => o.at as [number, number]
  // (across: turned in, its edge, its face, its edge, turned in)
  const rows: [number, number][] = full
    ? [
        [0.004, -deep],
        [0, out * 0.4],
        [0.18, out + full * 0.8],
        [0.5, out + full],
        [0.82, out + full * 0.8],
        [1, out * 0.4],
        [1 - 0.004, -deep],
      ]
    : [
        [0.002, -deep],
        [0, out],
        [1, out],
        [1 - 0.002, -deep],
      ]
  const m = nothing()
  const R = rows.length
  const count = whole ? N : N + 1
  const [lo, hi]: V3[] = [
    [9, 9, 9],
    [-9, -9, -9],
  ]
  const P: V3[][] = []
  for (let k = 0; k < count; k++) {
    const a = mix(a0, a1, k / N)
    const [v0, v1] = at(a)
    P.push(
      rows.map(([v, h]) => {
        const { o: c, d } = axis(a, mix(v0, v1, v))
        const t = reach((x, y, z) => o.on(x, y, z) - h, c, d, o.far ?? (r === 'trunk' ? 0.36 : 0.16))
        return [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t]
      }),
    )
  }
  // (its face and its two turned edges each have their own light: corners where they meet are there twice)
  const strip = (from: number, to: number) => {
    const first = m.p.length / 3
    for (let k = 0; k < count; k++)
      for (let q = from; q <= to; q++) {
        const [a, b] = whole ? [P[(k + N - 1) % N], P[(k + 1) % N]] : [P[Math.max(0, k - 1)], P[Math.min(count - 1, k + 1)]]
        const [c, d] = [P[k][Math.max(from, q - 1)], P[k][Math.min(to, q + 1)]]
        const u: V3 = [b[q][0] - a[q][0], b[q][1] - a[q][1], b[q][2] - a[q][2]]
        const v: V3 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
        const g: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        const l = (Math.hypot(...g) || 1) * way
        m.p.push(...P[k][q])
        m.n.push(g[0] / l, g[1] / l, g[2] / l)
        for (let e = 0; e < 3; e++) {
          lo[e] = Math.min(lo[e], P[k][q][e] - 0.004)
          hi[e] = Math.max(hi[e], P[k][q][e] + 0.004)
        }
      }
    const w = to - from + 1
    for (let k = 0; k < N; k++)
      for (let q = 0; q < w - 1; q++) {
        const [a, b] = [first + k * w + q, first + ((k + 1) % count) * w + q]
        if (way > 0) m.i.push(a, b, b + 1, a, b + 1, a + 1)
        else m.i.push(a, b + 1, b, a, a + 1, b + 1)
      }
  }
  // (which way round faces out: told by the first face)
  let way = 1
  {
    const [A, B, C] = [P[0][1], P[1][1], P[0][R - 2]]
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]
    const v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]
    const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const { d } = axis(a0, at(a0)[0])
    way = g[0] * d[0] + g[1] * d[1] + g[2] * d[2] > 0 ? 1 : -1
  }
  if (full) strip(0, R - 1)
  else {
    strip(0, 1)
    strip(1, R - 2)
    strip(R - 2, R - 1)
  }
  const wide = (a: number) => Math.abs(at(a)[1] - at(a)[0])
  const sewn = o.sewn ?? 'both'
  const along = (x: number, y: number, z: number): [number, number] => {
    if (r === 'trunk') return [Math.atan2(x, z + 0.005), y]
    if (r === 'leg') {
      const l = o.body.legLine(clamp(o.body.legT(y)))
      return [Math.atan2(Math.abs(x) - l[0], z - l[2]), y]
    }
    const t = o.body.armT(x, y, z)
    const l = o.body.armLine(clamp(t))
    return [Math.atan2((Math.abs(x) - l[0]) * -o.body.dir[1] + (y - l[1]) * o.body.dir[0], z - l[2]), t * 0.51]
  }
  const { cloth } = o
  return {
    name: o.name,
    f: (x, y, z) => {
      const [a, v] = along(x, y, z)
      const [v0, v1] = at(a)
      return Math.max(o.on(x, y, z) - out - full * 0.7, Math.abs(v - (v0 + v1) / 2) - wide(a) / 2)
    },
    lo,
    hi,
    h: 0.005,
    tris: 0,
    ...lookOf(cloth),
    ready: m,
    mirror: o.mirror,
    part: o.part,
    uv: o.uv,
    bones: o.bones,
    under: o.under,
    seam:
      sewn === 'no'
        ? undefined
        : (x, y, z, _p, uv) => {
            const [a, v] = along(x, y, z)
            const [v0, v1] = at(a)
            const t = uv[0]
            const [p, q] = [Math.abs(v - v0) - 0.004, Math.abs(v - v1) - 0.004]
            return sewn === 'low' ? [9, 0, p, t] : sewn === 'high' ? [9, 0, q, t] : [p, t, q, t]
          },
  }
}

// ── small hard things: made of a few triangles each ──
type Ready = { p: number[]; n: number[]; i: number[] }
export const nothing = (): Ready => ({ p: [], n: [], i: [] })
/** the way out of a surface */
export const outOf = (f: Sdf, p: V3, e = 0.004): V3 => {
  const g: V3 = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]
  const l = Math.hypot(...g) || 1
  return [g[0] / l, g[1] / l, g[2] / l]
}
/** A turned thing standing on `at`, facing `n`: rings [how far out, how wide] from its foot to its top. */
export function knob(m: Ready, at: V3, n: V3, rings: [number, number][], sides = 8) {
  const u: V3 = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0]
  const lu = Math.hypot(...u) || 1
  const U = u.map((v) => v / lu) as V3
  const V: V3 = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]]
  const first = m.p.length / 3
  for (const [k, [h, r]] of rings.entries()) {
    const [a, b] = [rings[Math.max(0, k - 1)], rings[Math.min(rings.length - 1, k + 1)]]
    // (the slope between its neighbours: how much it faces up)
    const s = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [side, up] = [(b[0] - a[0]) / s, (a[1] - b[1]) / s]
    for (let j = 0; j < sides; j++) {
      const t = (j / sides) * Math.PI * 2
      const d = [0, 1, 2].map((q) => U[q] * Math.cos(t) + V[q] * Math.sin(t))
      m.p.push(...[0, 1, 2].map((q) => at[q] + n[q] * h + d[q] * r))
      m.n.push(...[0, 1, 2].map((q) => d[q] * side + n[q] * up))
    }
  }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let j = 0; j < sides; j++) {
      const [a, b] = [first + k * sides + j, first + k * sides + ((j + 1) % sides)]
      m.i.push(a, b, b + sides, a, b + sides, a + sides)
    }
  const top = first + (rings.length - 1) * sides
  for (let j = 2; j < sides; j++) m.i.push(top, top + j - 1, top + j)
}
/** A cord through points. */
export function rope(m: Ready, pts: V3[], r: number, sides = 5, closed = false) {
  const first = m.p.length / 3
  const n = pts.length
  for (let k = 0; k < n; k++) {
    const a = pts[closed ? (k + n - 1) % n : Math.max(0, k - 1)]
    const b = pts[closed ? (k + 1) % n : Math.min(n - 1, k + 1)]
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l = Math.hypot(...d) || 1
    const D = d.map((v) => v / l) as V3
    // (one side of it always faces the front)
    const u: V3 = Math.abs(D[2]) < 0.9 ? [D[1], -D[0], 0] : [1, 0, 0]
    const lu = Math.hypot(...u) || 1
    const U = u.map((v) => v / lu) as V3
    const V: V3 = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]]
    for (let j = 0; j < sides; j++) {
      const t = (j / sides) * Math.PI * 2
      const o = [0, 1, 2].map((q) => U[q] * Math.cos(t) + V[q] * Math.sin(t))
      m.p.push(...[0, 1, 2].map((q) => pts[k][q] + o[q] * r))
      m.n.push(...o)
    }
  }
  for (let k = 0; k < (closed ? n : n - 1); k++)
    for (let j = 0; j < sides; j++) {
      const [a, b] = [first + k * sides + j, first + k * sides + ((j + 1) % sides)]
      const [c, d] = [first + ((k + 1) % n) * sides + j, first + ((k + 1) % n) * sides + ((j + 1) % sides)]
      m.i.push(a, b, d, a, d, c)
    }
  if (!closed)
    for (const [k, w] of [
      [0, 1],
      [n - 1, 0],
    ])
      for (let j = 2; j < sides; j++) {
        const f = first + k * sides
        if (w) m.i.push(f, f + j, f + j - 1)
        else m.i.push(f, f + j - 1, f + j)
      }
}
/** A flat bar with four sides, its two ends given, `up` its own way out: buckles are made of them. */
export function bar(m: Ready, a: V3, b: V3, n: V3, wide: number, thick: number) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l = Math.hypot(...d) || 1
  const D = d.map((v) => v / l) as V3
  const S: V3 = [D[1] * n[2] - D[2] * n[1], D[2] * n[0] - D[0] * n[2], D[0] * n[1] - D[1] * n[0]]
  const first = m.p.length / 3
  const corner = (p: V3, s: number, u: number, w: V3) => {
    m.p.push(...[0, 1, 2].map((q) => p[q] + S[q] * s * wide + n[q] * u * thick))
    const g = Math.hypot(...w) || 1
    m.n.push(w[0] / g, w[1] / g, w[2] / g)
  }
  for (const p of [a, b]) {
    corner(p, -1, 0, [-S[0], -S[1], -S[2]])
    corner(p, -0.7, 1, [n[0] - S[0] * 0.5, n[1] - S[1] * 0.5, n[2] - S[2] * 0.5])
    corner(p, 0.7, 1, [n[0] + S[0] * 0.5, n[1] + S[1] * 0.5, n[2] + S[2] * 0.5])
    corner(p, 1, 0, S)
  }
  for (let j = 0; j < 3; j++) m.i.push(first + j, first + j + 1, first + j + 5, first + j, first + j + 5, first + j + 4)
}
const boxOf = (m: Ready): { lo: V3; hi: V3 } => {
  const [lo, hi]: V3[] = [
    [1e3, 1e3, 1e3],
    [-1e3, -1e3, -1e3],
  ]
  for (let k = 0; k < m.p.length; k++) {
    lo[k % 3] = Math.min(lo[k % 3], m.p[k] - 0.002)
    hi[k % 3] = Math.max(hi[k % 3], m.p[k] + 0.002)
  }
  return { lo, hi }
}
/** Ready triangles as a piece. `spots`: where its things are, for the shade they throw. */
export function hard(name: string, m: Ready, kind: Kind, color: string, o: Partial<Piece> & { spots?: V3[]; r?: number } = {}): Piece {
  const { spots = [], r = 0.006, ...rest } = o
  const f: Sdf = (x, y, z) => {
    let d = 1e3
    for (const p of spots) d = Math.min(d, Math.hypot(x - p[0], y - p[1], z - p[2]) - r)
    return d
  }
  return { name, f, ...boxOf(m), h: 0.004, tris: 0, kind, look: hex(color), ready: m, light: !spots.length, ...rest }
}

/** Buttons down (or across) a garment. */
export function buttonsAt(on: Sdf, at: [number, number][], color: string, o: { r?: number; out?: number; kind?: Kind; under?: Sdf[] } = {}): Piece {
  const r = o.r ?? 0.0058
  const m = nothing()
  const spots = at.map(([x, y]): V3 => {
    const p: V3 = [x, y, front(on, x, y)]
    const n = outOf(on, p)
    const h = o.out ?? 0.0018
    knob(
      m,
      [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h],
      n,
      [
        [-0.001, r],
        [r * 0.34, r],
        [r * 0.46, r * 0.72],
        [r * 0.3, r * 0.45],
      ],
      8,
    )
    return p
  })
  return hard('buttons', m, o.kind ?? 'rubber', color, { spots, r, under: o.under })
}
/** A buckle round a belt: a frame and its tongue. */
export function buckleAt(on: Sdf, x: number, y: number, half: number, color: string): Piece {
  const m = nothing()
  const p: V3 = [x, y, front(on, x, y) + 0.0035]
  const n: V3 = [0, 0, 1]
  const [w, h] = [half * 1.15, half + 0.004]
  const c = (a: number, b: number): V3 => [p[0] + a, p[1] + b, p[2]]
  bar(m, c(-w, -h), c(w, -h), n, 0.0034, 0.0035)
  bar(m, c(w, h), c(-w, h), n, 0.0034, 0.0035)
  bar(m, c(-w, h + 0.003), c(-w, -h - 0.003), n, 0.0034, 0.0037)
  bar(m, c(w, -h - 0.003), c(w, h + 0.003), n, 0.0034, 0.0037)
  bar(m, c(-w, 0), c(w * 0.95, 0), n, 0.0016, 0.005)
  return hard('belt', m, 'metal', color, { light: true })
}

// ── necks ──
export type Neck = 'crew' | 'v' | 'scoop' | 'square' | 'boat' | 'heart' | 'keyhole' | 'shirt' | 'high' | 'off' | 'halter' | 'one' | 'none'
const NECK_Z = -0.014
/** Where a neckline cuts: `base` the garment without a neck. `span`: half as wide as it is on the shoulders; `dip`: how far
 *  down in front it goes from there (both in metres; none given: as is usual for its form). */
export function neckCuts(base: Sdf, kind: Neck, o: { span?: number; dip?: number; back?: number; neckR?: number } = {}): Cut[] {
  if (kind === 'none') return []
  const usual: Record<Exclude<Neck, 'none'>, [number, number, number]> = {
    crew: [0.074, 0.068, 0.002],
    keyhole: [0.074, 0.05, 0.002],
    shirt: [0.062, 0.06, -0.006],
    v: [0.072, 0.135, 0.004],
    scoop: [0.084, 0.1, 0.03],
    square: [0.088, 0.092, 0.03],
    boat: [0.112, 0.045, 0.012],
    heart: [0.096, 0.1, 0.045],
    high: [0, 0, 0],
    halter: [0.056, 0.03, 0.02],
    off: [0, 0, 0],
    one: [0, 0, 0],
  }
  const w = o.span ?? usual[kind][0]
  const dip = o.dip ?? usual[kind][1]
  const back = o.back ?? usual[kind][2]
  const rn = fit(w + 0.012)
  const t: Along = (x, _y, z) => Math.atan2(x, z - NECK_Z) * rn
  if (kind === 'high') return [{ c: (_x, y, z) => (y - (1.487 + (o.dip ?? 0)) + 0.24 * (z - NECK_Z)) * 0.97, t }]
  if (kind === 'off') return [{ c: (_x, y, z) => (y - 1.352 + dip + 0.12 * z) * 0.97, t: (x, _y, z) => Math.atan2(x, z) * fit(0.19) }]
  if (kind === 'one') return [{ c: (x, y) => (y - 1.352 + dip - 0.42 * x) * 0.92, t: (x) => x }]
  // the shoulder's height where the neckline crosses it
  let top = 1.56
  while (top > 1.3 && base(w, top, NECK_Z) > 0) top -= 0.0015
  const oval = (a: number, b: number, ra: number, rb: number) => {
    const k0 = Math.hypot(a / ra, b / rb)
    const k1 = Math.hypot(a / ra / ra, b / rb / rb)
    return k1 < 1e-6 ? Math.min(ra, rb) : (k0 * (1 - k0)) / k1
  }
  const y0 = top - dip
  const slant = Math.cos(Math.atan2(w, dip))
  const lobe = (u: number) => y0 + 0.026 * Math.sqrt(Math.max(0, 1 - ((u - w * 0.52) / (w * 0.56)) ** 2)) + 0.05 * smooth(w * 0.7, w * 1.05, u)
  const ahead = (x: number, y: number) => {
    const u = Math.abs(x)
    if (kind === 'v') return y > top ? w - u : Math.min(w - u, ((w * (y - y0)) / dip - u) * slant)
    if (kind === 'square') return smin(w - u - 0.12 * Math.max(0, top - y), y - y0, 0.012)
    if (kind === 'heart') return smin(w - u, (y - lobe(u)) * 0.85, 0.008)
    return oval(x, Math.min(0, y - top), w, dip)
  }
  // (behind it runs level from shoulder to shoulder, `back` lower in its middle)
  const behind = (x: number, y: number) => (y - top + back * Math.max(0, 1 - (x / w) ** 2)) * 0.95
  const cuts: Cut[] = [{ c: (x, y, z) => (z > NECK_Z ? ahead(x, y) : mix(behind(x, y), ahead(x, y), smooth(NECK_Z - 0.03, NECK_Z, z))), t }]
  if (kind === 'keyhole') cuts.push({ c: (x, y, z) => (z > 0 ? 1 : -1) * Math.min(1, z > 0 ? oval(x * 1.35, y - y0 + 0.036, 0.021, 0.026) : 1), t: (x, y) => Math.atan2(x, y0 - 0.036 - y) * 0.02 })
  return cuts
}
/** A band of cloth along an edge (a rib, a facing, a fur trim), `wide` from it inwards. */
export const along = (edge: Cut, wide: number | ((x: number, y: number, z: number) => number)): Cut[] =>
  typeof wide === 'number' ? [edge, { c: (x, y, z) => -edge.c(x, y, z) - wide, t: edge.t }] : [edge, { c: (x, y, z) => -edge.c(x, y, z) - wide(x, y, z), t: edge.t }]

// ── hems ──
export type Hem = 'flat' | 'tail' | 'highlow' | 'slant' | 'points' | 'scallop' | 'curve'
/** How much a hem is raised at each place round it. `n`: how many points it has. */
export function hemUp(kind: Hem, by: number, n = 6): (x: number, z: number) => number {
  if (kind === 'flat' || !by) return () => 0
  return (x, z) => {
    const a = Math.atan2(x, (z + 0.004) * 1.25)
    if (kind === 'tail') return by * smooth(0.55, 1, Math.abs(Math.sin(a)))
    if (kind === 'curve') return by * 0.5 * (1 - Math.cos(2 * a))
    if (kind === 'highlow') return by * (0.5 + 0.5 * Math.cos(a)) ** 0.8
    if (kind === 'slant') return by * (0.5 + 0.5 * Math.sin(a + 0.35))
    // (straight from point to point, as a row of flags; on strips of cloth each second strip ends in one)
    if (kind === 'points') return by * 2 * Math.abs((((((Math.atan2(x, z) * n) / (Math.PI * 2) + 0.25) % 1) + 1) % 1) - 0.5)
    return by * (1 - Math.abs(Math.sin(a * 9)) ** 0.6)
  }
}

// ── collars ──
export type CollarKind = 'shirt' | 'camp' | 'round' | 'stand' | 'roll' | 'sailor' | 'ruffle' | 'wing'
export type CollarWish = { big?: number; open?: number; top?: number; off?: number; under?: Sdf[]; tris?: number }
/** A collar round the neck, lying on what is under it. */
export function collarOf(body: Body, on: Sdf, kind: CollarKind, c: Cloth, o: CollarWish = {}): Piece {
  const big = o.big ?? 1
  const z0 = NECK_Z + 0.03 * body.b.stoop
  const yT = (o.top ?? 1.487) + (kind === 'round' ? -0.012 : 0)
  const off = o.off ?? 0.0045
  const open = o.open ?? 0
  const base: Sdf = (x, y, z) => smin(on(x, y, z), body.neck(x, y, z) - off, 0.016)
  const rn = fit(0.08)
  const t: Along = (x, _y, z) => Math.atan2(x, z - z0) * rn
  const bones: Piece['bones'] = (x, y, z) => blend(body.move(x, y, z), [[boneOf('chest'), 1]], 0.7)
  const uv: Piece['uv'] = (x, y, z) => [Math.atan2(x, z - z0) * rn, y, rn * Math.PI * 2] as unknown as Uv
  const drop = (y: number, z: number) => yT - 0.3 * (z - z0) - y
  const top: Cut = { c: (_x, y, z) => -drop(y, z) * 0.95, t, plain: true }
  const box = { lo: [-0.2, 1.3, -0.2] as V3, hi: [0.2, 1.54, 0.24] as V3 }
  const common = { name: 'collar', cloth: c, ...box, uv, bones, under: o.under }
  const gap = 0.006 + open * 0.02
  if (kind === 'stand' || kind === 'roll') {
    const high = kind === 'stand' ? 0.034 * big : 0.036 * big
    const tall = kind === 'roll' ? 0.004 : 0
    const cuts: Cut[] = [
      { ...top, c: (x, y, z) => top.c(x, y, z) - tall, plain: kind === 'roll' },
      { c: (_x, y, z) => (drop(y, z) - high) * 0.95, t },
    ]
    if (kind === 'stand') cuts.push({ c: (x, y, z) => (z > z0 ? gap * 0.7 + Math.max(0, drop(y, z)) * 0.16 * (1 + open) - Math.abs(x) : -1), t: (_x, y) => y })
    return lay({
      ...common,
      on: base,
      out: kind === 'roll' ? (_x, y, z) => 0.0055 + 0.004 * Math.sin(clamp((drop(y, z) + 0.004) / high) * Math.PI) : 0.003,
      h: 0.0045,
      tris: o.tris ?? 260,
      cuts,
      fill: kind === 'roll' ? 0.007 : 0.004,
    })
  }
  // how far it falls: longest at its points, by the front
  const long =
    kind === 'round'
      ? () => 0.062 * big
      : kind === 'ruffle'
        ? () => 0.05 * big
        : kind === 'wing'
          ? (a: number) => 0.034 * big + 0.012 * Math.exp(-(((a - 0.3) / 0.2) ** 2))
          : (a: number) => (0.043 + (kind === 'camp' ? 0.034 : 0.036) * Math.exp(-(((a - 0.42) / 0.24) ** 2))) * big
  const spread = kind === 'camp' ? 1.35 : kind === 'round' ? 0.3 : 0.75
  const low = (x: number, y: number, z: number) => {
    const a = Math.abs(Math.atan2(x, z - z0))
    const l = long(a)
    return Math.max((Math.hypot(x, z - z0) - 0.03 - l - 0.05 * body.b.neck) * 0.9, (drop(y, z) - l * 1.15) * 0.85)
  }
  const mouth = (x: number, y: number, z: number) => (z > z0 ? (gap + Math.max(0, drop(y, z)) * spread * (1 + open * 0.35) - Math.abs(x)) * 0.8 : -1)
  const wave = (x: number, z: number) => Math.sin(Math.atan2(x, z - z0) * 17)
  const cuts: Cut[] =
    kind === 'round'
      ? [top, { c: (x, y, z) => smax(low(x, y, z), mouth(x, y, z), 0.045), t }]
      : kind === 'ruffle'
        ? [top, { c: (x, y, z) => low(x, y, z) - 0.004 * wave(x, z), t }, { c: mouth, t: (_x, y) => y }]
        : [top, { c: low, t }, { c: mouth, t: (_x, y) => y }]
  const out: number | Sdf = kind === 'ruffle' ? (x, y, z) => 0.006 + (0.004 + 0.005 * wave(x, z)) * smooth(0.012, 0.055, drop(y, z)) : (_x, y, z) => mix(0.0035, 0.0075, smooth(0, 0.025, drop(y, z)))
  return lay({ ...common, on: base, out, h: 0.0048, tris: o.tris ?? 420, cuts, fill: 0.0065 })
}
/** A sailor's collar: a square on the back, its two ends running down a V. */
export function sailorCollar(on: Sdf, neck: Cut, c: Cloth, o: { big?: number; tape?: string } = {}): Piece[] {
  const w = 0.13 * (o.big ?? 1)
  const edge: Cut = {
    c: (x, y, z) => {
      const u = Math.abs(x)
      const behind = Math.max(u - w, 1.262 - y)
      // (in front it is as wide as on the shoulder, and runs out where the V ends)
      const ahead = Math.max(u - w * smooth(1.27, 1.44, y) - 0.012, 1.285 - y)
      return z < NECK_Z ? behind : mix(behind, ahead, smooth(NECK_Z, 0.02, z))
    },
    t: (x, y) => x + y,
  }
  const box = { on, lo: [-0.18, 1.2, -0.2] as V3, hi: [0.18, 1.53, 0.24] as V3, h: 0.0055, uv: (x: number, y: number) => [x, y] as Uv }
  const out = [lay({ name: 'collar', cloth: c, out: 0.005, tris: 520, cuts: [neck, edge], ...box })]
  // (the tape along its edge)
  if (o.tape)
    out.push(
      lay({
        name: 'trim',
        cloth: { color: o.tape },
        out: 0.0066,
        tris: 240,
        cuts: [
          { c: (x, y, z) => edge.c(x, y, z) + 0.0125, t: edge.t, plain: true },
          { c: (x, y, z) => -edge.c(x, y, z) - 0.0215, plain: true },
          { c: (x, y, z) => neck.c(x, y, z) + 0.002, bare: true },
        ],
        ...box,
        h: 0.0046,
      }),
    )
  return out
}

// ── pockets ──
export type PocketKind = 'patch' | 'flap' | 'welt' | 'kangaroo' | 'cargo' | 'heart' | 'round'
/** A pocket (and its mirror on the other side, unless it lies on the middle): `x`, `y` its middle. */
export function pocket(kind: PocketKind, c: Cloth, on: Sdf, x: number, y: number, o: { size?: number; button?: string; both?: boolean; way?: 1 | -1; under?: Sdf[]; flap?: Cloth } = {}): Piece[] {
  const s = o.size ?? 1
  const mirror = o.both !== false && kind !== 'kangaroo'
  const more = { mirror, way: o.way ?? 1, under: o.under } as const
  const at = (l: [number, number][]) => l.map(([a, b]): [number, number] => [x + a * s, y + b * s])
  const out: Piece[] = []
  if (kind === 'welt')
    return [
      ribbon(
        'pockets',
        c,
        on,
        at([
          [-0.037, 0],
          [0.036, 0.006],
        ]),
        0.0082 * s,
        { ...more, out: 0.0032 },
      ),
    ]
  if (kind === 'kangaroo')
    return [
      patch(
        'pockets',
        c,
        on,
        at([
          [-0.092, -0.05],
          [0.092, -0.05],
          [0.092, -0.012],
          [0.056, 0.052],
          [-0.056, 0.052],
          [-0.092, -0.012],
        ]),
        { ...more, tris: 150, out: 0.0055 },
      ),
    ]
  if (kind === 'heart') {
    const heart = (px: number, py: number) => {
      const [a, b] = [Math.abs(px - x) / s, (py - y) / s]
      return smin(Math.hypot(a - 0.0155, b - 0.012) - 0.0205, Math.max((a + (-b - 0.006) * 0.95 - 0.034) * 0.72, b - 0.012, -a - 0.03), 0.004) * s
    }
    return [
      lay({
        name: 'pockets',
        cloth: c,
        on,
        out: 0.004,
        lo: [x - 0.045 * s, y - 0.05 * s, 0],
        hi: [x + 0.045 * s, y + 0.045 * s, 0.4],
        tris: 110,
        h: 0.004,
        ...more,
        cuts: [{ c: heart, plain: true }],
        join: (a, b) => [-heart(a, b) - 0.0045, Math.atan2(a - x, b - y) * 0.03],
      }),
    ]
  }
  const cargo = kind === 'cargo'
  const body: [number, number][] = cargo
    ? [
        [-0.044, -0.05],
        [0.044, -0.05],
        [0.044, 0.05],
        [-0.044, 0.05],
      ]
    : kind === 'round'
      ? [
          [-0.042, -0.05],
          [0.042, -0.05],
          [0.044, 0.042],
          [-0.044, 0.042],
        ]
      : [
          [-0.04, -0.03],
          [0, -0.05],
          [0.04, -0.03],
          [0.042, 0.042],
          [-0.042, 0.042],
        ]
  const form = poly(at(body))
  const bulge: Sdf = (a, b) => 0.0035 + 0.009 * smooth(0, 0.016, -form(a, b))
  out.push(patch('pockets', c, on, at(body), { ...more, tris: cargo ? 110 : 80, round: kind === 'round' ? 0.024 * s : 0, out: cargo ? bulge : 0.0038, fill: cargo ? 0.005 : undefined }))
  if (kind === 'flap' || cargo) {
    const lie = cargo ? 0.0135 : 0.0065
    out.push(
      patch(
        'pockets',
        o.flap ?? c,
        on,
        at(
          cargo
            ? [
                [-0.047, 0.018],
                [0.047, 0.018],
                [0.047, 0.056],
                [-0.047, 0.056],
              ]
            : [
                [-0.045, 0.026],
                [0, 0.01],
                [0.045, 0.026],
                [0.045, 0.052],
                [-0.045, 0.052],
              ],
        ),
        { ...more, tris: 60, out: lie, fill: cargo ? 0.012 : 0.005 },
      ),
    )
    if (o.button) {
      const by: [number, number] = [x, y + (cargo ? 0.028 : 0.022) * s]
      const m = buttonsAt((a, b, d) => on(a, b, d) - lie, mirror ? [by, [-by[0], by[1]]] : [by], o.button, { r: 0.0052 })
      out.push(m)
    }
  }
  return out
}
/** Two colours in one cloth: over 0 the second one, the line between them as straight as `d` is. */
export const blocked = (c: Cloth, d: Sdf): ((x: number, y: number, z: number) => Look) => {
  const [a, b] = [hex(c.color), hex(c.color2 ?? c.color)]
  return (x, y, z) => ({ c: a, c2: b, m: clamp(0.5 + d(x, y, z) * 8, 0, 1) })
}
export { curve, NECK_Z }
