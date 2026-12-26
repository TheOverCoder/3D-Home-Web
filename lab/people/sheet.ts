import { clamp, type Sdf, type V3 } from './sdf'

// Cloth has two faces and an edge. A garment's surface is followed cell by cell (only where it is, never the space round
// it), cut exactly along its hems, cuffs and necklines, and the cut edge is turned in like a sewn one: thin, even, and
// closed inside so nobody looks through. A tee is a few hundredths of a second this way, and its hem a clean line.

export type Sheet = {
  /** kept where every one of these is under 0; the edge lies exactly where they are 0 */
  cuts?: Sdf[]
  /** how thick the turned edge is, and how far in it is closed after that (0: not) */
  thick?: number
  fill?: number
  /** where it has an inner face too (under 0): seen from below, or where it hangs open */
  lining?: Sdf
  /** cuts that only end it (under another piece): no turned edge there */
  bare?: Sdf[]
}
/** corners, their own way out, and what of them lies on which cut (bits, by the cuts' order) */
export type Net = { p: number[]; n: number[]; i: number[]; edge: number[] }

const grad = (f: Sdf, p: ArrayLike<number>, o: number, e: number): V3 => [
  (f(p[o] + e, p[o + 1], p[o + 2]) - f(p[o] - e, p[o + 1], p[o + 2])) / e / 2,
  (f(p[o], p[o + 1] + e, p[o + 2]) - f(p[o], p[o + 1] - e, p[o + 2])) / e / 2,
  (f(p[o], p[o + 1], p[o + 2] + e) - f(p[o], p[o + 1], p[o + 2] - e)) / e / 2,
]
/** a corner moved onto a surface, `lim` at most */
const onto = (f: Sdf, p: number[], o: number, e: number, lim: number) => {
  const d = f(p[o], p[o + 1], p[o + 2])
  if (Math.abs(d) < 2e-5) return
  const g = grad(f, p, o, e)
  const l = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]
  if (l < 0.01) return
  const m = clamp(d, -lim, lim) / l
  for (let a = 0; a < 3; a++) p[o + a] -= g[a] * m
}

const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7]
/** The surface of `f` as a net of cells `h` wide, found by walking along it. `keep`: not walked where this is over 0. */
export function follow(f: Sdf, lo: V3, hi: V3, h: number, keep: Sdf[] = []): Net {
  const [nx, ny, nz] = [0, 1, 2].map((a) => Math.max(3, Math.ceil((hi[a] - lo[a]) / h) + 1))
  const [sy, sz] = [nx, nx * ny]
  const v = new Float32Array(nx * ny * nz).fill(NaN)
  const cell = new Int32Array(nx * ny * nz).fill(-1)
  const at = (q: number, i: number, j: number, k: number) => {
    let d = v[q]
    if (d !== d) v[q] = d = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
    return d
  }
  const p: number[] = []
  const n: number[] = []
  const cells: number[] = []
  const queue: number[] = []
  const c = [0, 0, 0, 0, 0, 0, 0, 0]
  const visit = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return
    const q = i + sy * j + sz * k
    if (cell[q] !== -1) return
    cell[q] = -2
    queue.push(i, j, k)
  }
  // where to begin: a coarse look at the whole box, and from each place near the surface straight onto it
  const S = Math.max(2, Math.min(7, Math.floor(Math.min(nx, ny, nz) / 2)))
  const reach = S * h * 0.87 * 1.7
  for (let k = S >> 1; k < nz + S - 1; k += S)
    for (let j = S >> 1; j < ny + S - 1; j += S)
      for (let i = S >> 1; i < nx + S - 1; i += S) {
        const s = [lo[0] + Math.min(i, nx - 1) * h, lo[1] + Math.min(j, ny - 1) * h, lo[2] + Math.min(k, nz - 1) * h]
        if (Math.abs(f(s[0], s[1], s[2])) > reach) continue
        for (let t = 0; t < 3; t++) onto(f, s, 0, h * 0.5, reach)
        const [a, b, d] = s.map((x, m) => Math.floor((x - lo[m]) / h))
        visit(a, b, d)
      }
  while (queue.length) {
    const k = queue.pop()!
    const j = queue.pop()!
    const i = queue.pop()!
    const q = i + sy * j + sz * k
    let inside = 0
    for (let b = 0; b < 8; b++) {
      c[b] = at(q + (b & 1) + (b & 2 ? sy : 0) + (b & 4 ? sz : 0), i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))
      if (c[b] < 0) inside++
    }
    if (inside === 0 || inside === 8) continue
    let [x, y, z, m] = [0, 0, 0, 0]
    for (let e = 0; e < 24; e += 2) {
      const [a, b] = [EDGES[e], EDGES[e + 1]]
      const [va, vb] = [c[a], c[b]]
      if (va < 0 === vb < 0) continue
      const t = va / (va - vb)
      x += (a & 1) + ((b & 1) - (a & 1)) * t
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
      m++
    }
    const P = [lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h]
    let gone = false
    for (const g of keep) if (g(P[0], P[1], P[2]) > h * 2.2) gone = true
    if (gone) continue
    const g: V3 = [
      (c[1] - c[0] + c[3] - c[2] + c[5] - c[4] + c[7] - c[6]) / h / 4,
      (c[2] - c[0] + c[3] - c[1] + c[6] - c[4] + c[7] - c[5]) / h / 4,
      (c[4] - c[0] + c[5] - c[1] + c[6] - c[2] + c[7] - c[3]) / h / 4,
    ]
    const l2 = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] || 1
    const d = clamp(f(P[0], P[1], P[2]), -h * 0.5, h * 0.5) / l2
    const l = Math.sqrt(l2)
    cell[q] = cells.length / 3
    cells.push(i, j, k)
    p.push(P[0] - g[0] * d, P[1] - g[1] * d, P[2] - g[2] * d)
    n.push(g[0] / l, g[1] / l, g[2] / l)
    const s = (a: number, b: number, e: number, o: number) => {
      const t = c[a] < 0
      return t !== c[b] < 0 || t !== c[e] < 0 || t !== c[o] < 0
    }
    if (s(0, 2, 4, 6)) visit(i - 1, j, k)
    if (s(1, 3, 5, 7)) visit(i + 1, j, k)
    if (s(0, 1, 4, 5)) visit(i, j - 1, k)
    if (s(2, 3, 6, 7)) visit(i, j + 1, k)
    if (s(0, 1, 2, 3)) visit(i, j, k - 1)
    if (s(4, 5, 6, 7)) visit(i, j, k + 1)
  }
  const tri: number[] = []
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => {
    if (a < 0 || b < 0 || d < 0 || e < 0) return
    // (along its shorter way across)
    const w = (x: number, y: number) => (p[x * 3] - p[y * 3]) ** 2 + (p[x * 3 + 1] - p[y * 3 + 1]) ** 2 + (p[x * 3 + 2] - p[y * 3 + 2]) ** 2
    if (w(a, d) <= w(b, e)) tri.push(...(flip ? [a, d, b, a, e, d] : [a, b, d, a, d, e]))
    else tri.push(...(flip ? [a, e, b, b, e, d] : [a, b, e, b, d, e]))
  }
  for (let m = 0; m < cells.length; m += 3) {
    const [i, j, k] = [cells[m], cells[m + 1], cells[m + 2]]
    const q = i + sy * j + sz * k
    const a = v[q] < 0
    const self = cell[q]
    if (j && k && a !== v[q + 1] < 0) quad(cell[q - sy - sz], cell[q - sz], self, cell[q - sy], !a)
    if (i && k && a !== v[q + sy] < 0) quad(cell[q - 1 - sz], cell[q - 1], self, cell[q - sz], !a)
    if (i && j && a !== v[q + sz] < 0) quad(cell[q - 1 - sy], cell[q - sy], self, cell[q - 1], !a)
  }
  return { p, n, i: tri, edge: Array.from({ length: p.length / 3 }, () => 0) }
}

/** Cuts a net along where `c` is 0 and drops what is over it; the corners on the edge lie on it and on the surface. */
export function trim(m: Net, f: Sdf, c: Sdf, bit: number, h: number) {
  const { p, n, i, edge } = m
  const count = p.length / 3
  const d = new Float64Array(count)
  const settle = (k: number) => {
    for (let t = 0; t < 2; t++) {
      onto(c, p, k * 3, h * 0.15, h)
      onto(f, p, k * 3, h * 0.3, h * 0.5)
    }
    onto(c, p, k * 3, h * 0.15, h * 0.2)
    edge[k] |= bit
  }
  for (let k = 0; k < count; k++) d[k] = c(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])
  // (a corner beside the edge goes onto it: no slivers)
  for (let k = 0; k < count; k++)
    if (Math.abs(d[k]) < h * 0.24 && !edge[k]) {
      settle(k)
      d[k] = 0
    }
  const mid = new Map<number, number>()
  const cross = (a: number, b: number) => {
    const key = a < b ? a * 4194304 + b : b * 4194304 + a
    let k = mid.get(key)
    if (k !== undefined) return k
    const t = d[a] / (d[a] - d[b])
    k = p.length / 3
    for (let q = 0; q < 3; q++) p.push(p[a * 3 + q] + (p[b * 3 + q] - p[a * 3 + q]) * t)
    const g: V3 = [0, 1, 2].map((q) => n[a * 3 + q] + (n[b * 3 + q] - n[a * 3 + q]) * t) as V3
    const l = Math.hypot(...g) || 1
    n.push(g[0] / l, g[1] / l, g[2] / l)
    edge.push(edge[a] & edge[b])
    settle(k)
    mid.set(key, k)
    return k
  }
  const out: number[] = []
  for (let t = 0; t < i.length; t += 3) {
    const q = [i[t], i[t + 1], i[t + 2]]
    const over = q.filter((k) => d[k] > 0).length
    const under = q.filter((k) => d[k] < 0).length
    if (!under) continue
    if (!over) {
      out.push(...q)
      continue
    }
    const poly: number[] = []
    for (let a = 0; a < 3; a++) {
      const [x, y] = [q[a], q[(a + 1) % 3]]
      if (d[x] <= 0) poly.push(x)
      if ((d[x] < 0 && d[y] > 0) || (d[x] > 0 && d[y] < 0)) poly.push(cross(x, y))
    }
    for (let a = 2; a < poly.length; a++) out.push(poly[0], poly[a - 1], poly[a])
  }
  m.i = out
}

/** What the turned edge adds: new corners (each a copy of one there, moved and facing its own way) and triangles. */
export type Turned = { from: number[]; p: number[]; n: number[]; shade: number[]; i: number[] }
/** The edge turned in, and the inner face: made after the sheet has its last triangles, so it costs two or four a hem's
 *  piece. `n` are the corners' true ways out. */
export function turnIn(p: ArrayLike<number>, n: ArrayLike<number>, i: ArrayLike<number>, edge: ArrayLike<number>, o: Sheet, h: number): Turned {
  const count = p.length / 3
  const out: Turned = { from: [], p: [], n: [], shade: [], i: [] }
  const thick = o.thick ?? 0.003
  const fill = o.fill ?? 0
  const cuts = o.cuts ?? []
  const put = (from: number, q: V3, g: V3, shade: number) => {
    const l = Math.hypot(...g) || 1
    out.from.push(from)
    out.p.push(...q)
    out.n.push(g[0] / l, g[1] / l, g[2] / l)
    out.shade.push(shade)
    return count + out.from.length - 1
  }
  /** the way out over the edge, along the cloth */
  const over = (k: number): V3 => {
    const g: V3 = [0, 0, 0]
    for (const [b, c] of cuts.entries())
      if (edge[k] & (1 << b)) {
        const q = grad(c, p, k * 3, h * 0.2)
        const l = Math.hypot(...q) || 1
        for (let a = 0; a < 3; a++) g[a] += q[a] / l
      }
    const s = g[0] * n[k * 3] + g[1] * n[k * 3 + 1] + g[2] * n[k * 3 + 2]
    for (let a = 0; a < 3; a++) g[a] -= n[k * 3 + a] * s
    const l = Math.hypot(...g) || 1
    return [g[0] / l, g[1] / l, g[2] / l]
  }
  const N = (k: number): V3 => [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]]
  const P = (k: number, by: number): V3 => [p[k * 3] - n[k * 3] * by, p[k * 3 + 1] - n[k * 3 + 1] * by, p[k * 3 + 2] - n[k * 3 + 2] * by]
  // ── the inner face ──
  const inner = new Map<number, number>()
  const lined = new Set<number>()
  if (o.lining) {
    const l = o.lining
    const back = (k: number) => {
      let q = inner.get(k)
      if (q === undefined) {
        const g = N(k)
        const e = edge[k] ? over(k) : [0, 0, 0]
        inner.set(k, (q = put(k, P(k, thick), [e[0] * 0.8 - g[0], e[1] * 0.8 - g[1], e[2] * 0.8 - g[2]], edge[k] ? 0.85 : 0.55)))
      }
      return q
    }
    for (let t = 0; t < i.length; t += 3) {
      const [a, b, c] = [i[t], i[t + 1], i[t + 2]]
      const mid = [0, 1, 2].map((q) => (p[a * 3 + q] + p[b * 3 + q] + p[c * 3 + q]) / 3)
      if (l(mid[0], mid[1], mid[2]) > 0) continue
      out.i.push(back(a), back(c), back(b))
      lined.add(t)
    }
  }
  // ── the edge ──
  const once = new Map<number, number>()
  const key = (a: number, b: number) => a * 1048576 + b
  for (let t = 0; t < i.length; t += 3) for (let a = 0; a < 3; a++) once.set(key(i[t + a], i[t + ((a + 1) % 3)]), t)
  const rim = new Map<number, number>()
  const deep = new Map<number, number>()
  const rimOf = (k: number) => {
    let q = rim.get(k)
    if (q === undefined) {
      const g = over(k)
      rim.set(k, (q = put(k, P(k, thick), [g[0] - n[k * 3] * 0.25, g[1] - n[k * 3 + 1] * 0.25, g[2] - n[k * 3 + 2] * 0.25], 0.85)))
    }
    return q
  }
  const deepOf = (k: number) => {
    let q = deep.get(k)
    if (q === undefined) {
      const g = over(k)
      const s = P(k, thick + fill)
      deep.set(k, (q = put(k, [s[0] - g[0] * 0.003, s[1] - g[1] * 0.003, s[2] - g[2] * 0.003], g, 0.22)))
    }
    return q
  }
  for (const [e, t] of once) {
    const a = Math.floor(e / 1048576)
    const b = e % 1048576
    if (once.has(key(b, a)) || !(edge[a] & edge[b])) continue
    const [ra, rb] = lined.has(t) ? [inner.get(a)!, inner.get(b)!] : [rimOf(a), rimOf(b)]
    out.i.push(b, a, ra, b, ra, rb)
    if (fill && !lined.has(t)) {
      const [da, db] = [deepOf(a), deepOf(b)]
      out.i.push(rb, ra, da, rb, da, db)
    }
  }
  return out
}
