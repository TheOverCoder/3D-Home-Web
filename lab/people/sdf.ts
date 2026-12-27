import { MeshoptSimplifier } from 'meshoptimizer'

// The people's sculpting clay: a shape is a function that says how far a point is from its surface (below zero inside).
// Shapes made this way melt into each other without a seam, grow a garment by asking for "the same, 12 mm further out",
// and are cut with one line. A finished shape is turned into triangles here, once, on a computer.

export type Sdf = (x: number, y: number, z: number) => number
export type V3 = [number, number, number]

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V3): V3 => {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
export const lerp3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

/** A seeded 0..1 sequence. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

/** A line through keys, smooth in between and flat beyond the ends, looked up from a table. */
export function curve(keys: [number, number][]) {
  const n = keys.length
  const x0 = keys[0][0]
  const x1 = keys[n - 1][0]
  const N = 256
  const table = new Float64Array(N + 2)
  const slope = (j: number) => {
    if (j <= 0 || j >= n - 1) return 0
    const a = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0])
    const b = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0])
    // (no overshoot: flat where the line turns)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  let k = 0
  for (let q = 0; q <= N; q++) {
    const x = x0 + ((x1 - x0) * q) / N
    while (k < n - 2 && x > keys[k + 1][0]) k++
    const h = keys[k + 1][0] - keys[k][0]
    const t = (x - keys[k][0]) / h
    const t2 = t * t
    const t3 = t2 * t
    table[q] = (2 * t3 - 3 * t2 + 1) * keys[k][1] + (t3 - 2 * t2 + t) * h * slope(k) + (3 * t2 - 2 * t3) * keys[k + 1][1] + (t3 - t2) * h * slope(k + 1)
  }
  table[N + 1] = table[N]
  const f = N / (x1 - x0)
  return (x: number) => {
    const q = (x - x0) * f
    if (q <= 0) return table[0]
    if (q >= N) return table[N]
    const i = q | 0
    return table[i] + (table[i + 1] - table[i]) * (q - i)
  }
}

// ── joining and cutting ──

/** The nearer of two, melted into each other over about `k`. */
export const smin = (a: number, b: number, k: number) => {
  const h = k - Math.abs(a - b)
  return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - (h * h) / (4 * k)
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

export const union =
  (k: number, ...s: Sdf[]): Sdf =>
  (x, y, z) => {
    let d = s[0](x, y, z)
    for (let i = 1; i < s.length; i++) d = smin(d, s[i](x, y, z), k)
    return d
  }
export const nearest = (...s: Sdf[]): Sdf => {
  if (!s.length) return () => 1e3
  return (x, y, z) => {
    let d = Infinity
    for (const f of s) {
      const v = f(x, y, z)
      if (v < d) d = v
    }
    return d
  }
}
export const cut =
  (a: Sdf, b: Sdf, k = 0.002): Sdf =>
  (x, y, z) =>
    smax(a(x, y, z), -b(x, y, z), k)
export const within =
  (a: Sdf, b: Sdf, k = 0.002): Sdf =>
  (x, y, z) =>
    smax(a(x, y, z), b(x, y, z), k)
export const grow = (a: Sdf, by: number | Sdf): Sdf => (typeof by === 'number' ? (x, y, z) => a(x, y, z) - by : (x, y, z) => a(x, y, z) - by(x, y, z))
/** The two sides at once: built on +x, the same on −x. */
export const both =
  (a: Sdf): Sdf =>
  (x, y, z) =>
    a(Math.abs(x), y, z)

// ── shapes ──

export const ball =
  (c: V3, r: number): Sdf =>
  (x, y, z) =>
    Math.hypot(x - c[0], y - c[1], z - c[2]) - r

/** An egg, turned by `rot` (radians, about x, then y, then z). */
export function egg(c: V3, r: V3, rot: V3 = [0, 0, 0]): Sdf {
  const m = turn(rot)
  const [ax, ay, az] = r
  const small = Math.min(ax, ay, az)
  return (px, py, pz) => {
    const dx = px - c[0]
    const dy = py - c[1]
    const dz = pz - c[2]
    const x = (m[0] * dx + m[3] * dy + m[6] * dz) / ax
    const y = (m[1] * dx + m[4] * dy + m[7] * dz) / ay
    const z = (m[2] * dx + m[5] * dy + m[8] * dz) / az
    const k0 = Math.sqrt(x * x + y * y + z * z)
    const k1 = Math.sqrt((x / ax) ** 2 + (y / ay) ** 2 + (z / az) ** 2)
    return k1 < 1e-9 ? -small : (k0 * (k0 - 1)) / k1
  }
}
/** A turn's matrix, by rows. */
export function turn([a, b, c]: V3): number[] {
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)]
  return [cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc, cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc, -sb, sa * cb, ca * cb]
}
/** A box with round edges, turned. */
export function block(c: V3, half: V3, r: number, rot: V3 = [0, 0, 0]): Sdf {
  const m = turn(rot)
  return (px, py, pz) => {
    const dx = px - c[0]
    const dy = py - c[1]
    const dz = pz - c[2]
    const x = Math.abs(m[0] * dx + m[3] * dy + m[6] * dz) - half[0] + r
    const y = Math.abs(m[1] * dx + m[4] * dy + m[7] * dz) - half[1] + r
    const z = Math.abs(m[2] * dx + m[5] * dy + m[8] * dz) - half[2] + r
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r
  }
}
/** A ring: `r` round its middle, `t` thick, lying flat before it is turned. */
export function ring(c: V3, r: number, t: number, rot: V3 = [0, 0, 0], squash = 1): Sdf {
  const m = turn(rot)
  return (px, py, pz) => {
    const dx = px - c[0]
    const dy = py - c[1]
    const dz = pz - c[2]
    const x = m[0] * dx + m[3] * dy + m[6] * dz
    const y = m[1] * dx + m[4] * dy + m[7] * dz
    const z = (m[2] * dx + m[5] * dy + m[8] * dz) / squash
    return Math.hypot(Math.hypot(x, z) - r, y) - t
  }
}

export type Path = { p: Float64Array; r: Float64Array; n: number; c: V3; far: number; side?: V3; sides?: Float64Array; flat: number }
/** Where a point is along a path: the nearest place's parameter (0..1), how far off, and its thickness there. */
const at = { t: 0, d: 0, r: 0, i: 0, k: 0 }
export function along(path: Path, x: number, y: number, z: number) {
  const { p, r, n, side, sides, flat } = path
  let best = Infinity
  for (let i = 0; i < n - 1; i++) {
    const j = i * 3
    const ax = p[j]
    const ay = p[j + 1]
    const az = p[j + 2]
    const ux = p[j + 3] - ax
    const uy = p[j + 4] - ay
    const uz = p[j + 5] - az
    const vx = x - ax
    const vy = y - ay
    const vz = z - az
    const h = clamp((ux * vx + uy * vy + uz * vz) / (ux * ux + uy * uy + uz * uz || 1e-12))
    const ox = vx - ux * h
    const oy = vy - uy * h
    const oz = vz - uz * h
    let q = ox * ox + oy * oy + oz * oz
    if (side || sides) {
      // flattened: thinner along its side
      const s = sides ? ox * sides[j] + oy * sides[j + 1] + oz * sides[j + 2] : side ? ox * side[0] + oy * side[1] + oz * side[2] : 0
      q += s * s * (flat * flat - 1)
    }
    const rr = r[i] + (r[i + 1] - r[i]) * h
    const d = Math.sqrt(q) - rr
    if (d < best) {
      best = d
      at.t = (i + h) / (n - 1)
      at.r = rr
      at.i = i
      at.k = h
    }
  }
  at.d = best
  return at
}
/** A smooth line through points, each with its thickness. `side` and `flat`: thinner across that way (flat 2: half as
 *  thick). `steps`: pieces between two points. */
export function path(points: V3[], radii: number | number[], o: { steps?: number; side?: V3; flat?: number } = {}): Path {
  const steps = o.steps ?? 5
  const R = (i: number) => (typeof radii === 'number' ? radii : radii[clamp(i, 0, radii.length - 1)])
  const P = (i: number) => points[clamp(i, 0, points.length - 1)]
  const out: number[] = []
  const rad: number[] = []
  const n = points.length
  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < steps + (i === n - 2 ? 1 : 0); s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      for (let a = 0; a < 3; a++) {
        const [p0, p1, p2, p3] = [P(i - 1)[a], P(i)[a], P(i + 1)[a], P(i + 2)[a]]
        out.push(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3))
      }
      const e = t * t * (3 - 2 * t)
      rad.push(mix(R(i), R(i + 1), typeof radii === 'number' ? 0 : mix(t, e, 0.5)))
    }
  }
  const p = Float64Array.from(out)
  const r = Float64Array.from(rad)
  const c: V3 = [0, 0, 0]
  for (let i = 0; i < r.length; i++) for (let a = 0; a < 3; a++) c[a] += p[i * 3 + a] / r.length
  let far = 0
  for (let i = 0; i < r.length; i++) far = Math.max(far, Math.hypot(p[i * 3] - c[0], p[i * 3 + 1] - c[1], p[i * 3 + 2] - c[2]) + r[i])
  return { p, r, n: r.length, c, far, side: o.side ? norm(o.side) : undefined, flat: o.flat ?? 1 }
}
/** A path as a shape. */
export const cord =
  (a: Path): Sdf =>
  (x, y, z) => {
    // far from all of it: how far it is at least
    const q = Math.hypot(x - a.c[0], y - a.c[1], z - a.c[2]) - a.far
    if (q > 0.04) return q
    const d = along(a, x, y, z).d
    return a.flat > 1 ? d / Math.sqrt(a.flat) : d
  }
export const tube = (points: V3[], radii: number | number[], o: { steps?: number; side?: V3; flat?: number } = {}) => cord(path(points, radii, o))

/** Rings one over the other: at a height, how wide, how deep in front, how deep behind, and where its middle is. */
export type Ring = [y: number, wide: number, front: number, back?: number, z?: number]
export function stack(rings: Ring[], o: { square?: number; end?: number } = {}): Sdf {
  const W = curve(rings.map((r) => [r[0], r[1]]))
  const F = curve(rings.map((r) => [r[0], r[2]]))
  const B = curve(rings.map((r) => [r[0], r[3] ?? r[2]]))
  const Z = curve(rings.map((r) => [r[0], r[4] ?? 0]))
  const y0 = rings[0][0]
  const y1 = rings[rings.length - 1][0]
  const e = o.square ?? 2.2
  const end = o.end ?? 0.02
  return (x, y, z) => {
    const q = clamp(y, y0, y1)
    const w = W(q)
    const dz = z - Z(q)
    const f = dz > 0 ? F(q) : B(q)
    const ax = Math.abs(x) / w
    const az = Math.abs(dz) / f
    const k0 = (ax ** e + az ** e) ** (1 / e)
    const k1 = Math.hypot(ax / w, az / f)
    const side = k1 < 1e-6 ? -Math.min(w, f) : (k0 * (k0 - 1)) / k1
    return smax(side, Math.max(y0 - y, y - y1), end)
  }
}

export const above =
  (y0: number): Sdf =>
  (_x, y) =>
    y0 - y
export const below =
  (y0: number): Sdf =>
  (_x, y) =>
    y - y0

// ── from a shape to triangles ──

export type Mesh = { p: Float32Array; n: Float32Array; i: Uint32Array }

export function slope(f: Sdf, x: number, y: number, z: number, e: number): V3 {
  // (four corners of a small tetrahedron)
  const a = f(x + e, y - e, z - e)
  const b = f(x - e, y - e, z + e)
  const c = f(x - e, y + e, z - e)
  const d = f(x + e, y + e, z + e)
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d])
}

/** Soft bumps in space, −1..1. */
export function lumps(x: number, y: number, z: number, seed = 0) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const [fx, fy, fz] = [x - xi, y - yi, z - zi]
  const [u, v, w] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)]
  const h = (a: number, b: number, c: number) => {
    let q = Math.imul(xi + a, 374761393) + Math.imul(yi + b, 668265263) + Math.imul(zi + c, 1440662683) + Math.imul(seed, 974634879)
    q = Math.imul(q ^ (q >>> 13), 1274126177)
    return ((q ^ (q >>> 16)) >>> 0) / 2147483648 - 1
  }
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w)
}

const BLOCK = 6
/** The surface of `f` inside a box, as triangles `h` apart (surface nets: one corner a cell, moved onto the surface). */
export function skinOf(f: Sdf, lo: V3, hi: V3, h: number): { p: number[]; i: number[] } {
  const [nx, ny, nz] = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / h / BLOCK) * BLOCK + 1)
  const v = new Float32Array(nx * ny * nz).fill(NaN)
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  const live: V3[] = []
  const reach = h * BLOCK * 0.87 * 1.7
  for (let k = 0; k < nz - 1; k += BLOCK)
    for (let j = 0; j < ny - 1; j += BLOCK)
      for (let i = 0; i < nx - 1; i += BLOCK) {
        const m = BLOCK / 2
        const d = f(lo[0] + (i + m) * h, lo[1] + (j + m) * h, lo[2] + (k + m) * h)
        if (Math.abs(d) < reach) live.push([i, j, k])
      }
  for (const [bi, bj, bk] of live)
    for (let k = bk; k <= bk + BLOCK; k++)
      for (let j = bj; j <= bj + BLOCK; j++)
        for (let i = bi; i <= bi + BLOCK; i++) {
          const q = id(i, j, k)
          if (Number.isNaN(v[q])) v[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
        }
  const p: number[] = []
  const tri: number[] = []
  const cell = new Map<number, number>()
  const corner = [0, 0, 0, 0, 0, 0, 0, 0]
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]
  for (const [bi, bj, bk] of live)
    for (let k = bk; k < bk + BLOCK; k++)
      for (let j = bj; j < bj + BLOCK; j++)
        for (let i = bi; i < bi + BLOCK; i++) {
          let inside = 0
          for (let q = 0; q < 8; q++) {
            corner[q] = v[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]
            if (corner[q] < 0) inside++
          }
          if (inside === 0 || inside === 8) continue
          let [sx, sy, sz, c] = [0, 0, 0, 0]
          for (const [a, b] of edges) {
            const [va, vb] = [corner[a], corner[b]]
            if (va < 0 === vb < 0) continue
            const t = va / (va - vb)
            sx += mix(a & 1, b & 1, t)
            sy += mix((a >> 1) & 1, (b >> 1) & 1, t)
            sz += mix(a >> 2, b >> 2, t)
            c++
          }
          const start: V3 = [lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h]
          let [x, y, z] = start
          for (let s = 0; s < 2; s++) {
            const d = f(x, y, z)
            const g = slope(f, x, y, z, h * 0.3)
            const m = clamp(d, -h * 0.5, h * 0.5)
            x -= g[0] * m
            y -= g[1] * m
            z -= g[2] * m
          }
          // (never out of its own cell's neighbourhood: a fold there would turn a triangle over)
          const lim = h * 0.7
          cell.set(id(i, j, k), p.length / 3)
          p.push(clamp(x, start[0] - lim, start[0] + lim), clamp(y, start[1] - lim, start[1] + lim), clamp(z, start[2] - lim, start[2] + lim))
        }
  const quad = (a?: number, b?: number, c?: number, d?: number, flip?: boolean) => {
    if (a === undefined || b === undefined || c === undefined || d === undefined) return
    if (flip) tri.push(a, c, b, a, d, c)
    else tri.push(a, b, c, a, c, d)
  }
  for (const [bi, bj, bk] of live)
    for (let k = bk; k < bk + BLOCK; k++)
      for (let j = bj; j < bj + BLOCK; j++)
        for (let i = bi; i < bi + BLOCK; i++) {
          const a = v[id(i, j, k)] < 0
          const near = (di: number, dj: number, dk: number) => (i - di < 0 || j - dj < 0 || k - dk < 0 ? undefined : cell.get(id(i - di, j - dj, k - dk)))
          if (a !== v[id(i + 1, j, k)] < 0) quad(near(0, 1, 1), near(0, 0, 1), near(0, 0, 0), near(0, 1, 0), !a)
          if (a !== v[id(i, j + 1, k)] < 0) quad(near(1, 0, 1), near(1, 0, 0), near(0, 0, 0), near(0, 0, 1), !a)
          if (a !== v[id(i, j, k + 1)] < 0) quad(near(1, 1, 0), near(0, 1, 0), near(0, 0, 0), near(1, 0, 0), !a)
        }
  return { p, i: tri }
}

/** Fewer triangles: the surface moves at most `error` (metres), where a turn of the surface or an edge of colour
 *  (`marks`, a few numbers a corner) weighs too. */
export function lighter(
  p: Float32Array,
  n: Float32Array,
  i: Uint32Array,
  marks: Float32Array,
  width: number,
  want: number,
  error: number,
  turnWeight = 0.012,
  fixed: Uint8Array | null = null,
): Uint32Array {
  const count = p.length / 3
  const stride = 3 + width
  const a = new Float32Array(count * stride)
  for (let k = 0; k < count; k++) {
    for (let q = 0; q < 3; q++) a[k * stride + q] = n[k * 3 + q]
    for (let q = 0; q < width; q++) a[k * stride + 3 + q] = marks[k * width + q]
  }
  const w = [turnWeight, turnWeight, turnWeight, ...Array.from({ length: width }, () => turnWeight * 0.8)]
  const [out] = MeshoptSimplifier.simplifyWithAttributes(i, p, 3, a, stride, w, fixed, Math.min(i.length, Math.max(12, Math.round(want) * 3)), error, ['ErrorAbsolute', 'Prune', 'Regularize'])
  return out
}
export const ready = MeshoptSimplifier.ready
