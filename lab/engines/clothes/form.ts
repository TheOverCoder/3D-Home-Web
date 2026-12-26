import type { Baked, Way } from '../../people/engine/kit'
import { hex, type Kind, type Piece } from '../../people/piece'
import { clamp, cross, mix, norm, type Sdf, type V3 } from '../../people/sdf'
import { bar, fit, knob, rope } from '../../people/cut'

// Hats and shoes are turned and lasted, not draped: each is a net of places laid row by row round a head or a foot, so a
// brim is as thin as a brim, an edge is an edge, and every triangle is where the form needs one. Nothing is searched for in
// space, so one is made in a few thousandths of a second.

export type Rows = V3[][]
type Told = { uv?: [number, number]; m?: number; seam?: [number, number, number, number] }
export type Laid = {
  /** the columns go all the way round and meet */
  round?: boolean
  /** rows its face breaks at: a hard edge */
  sharp?: number[]
  /** seen from the other side */
  flip?: boolean
  /** a thread along it, this far from its first row (metres): two at most */
  thread?: number[]
  /** what is there: the pattern's place, how much of the second colour, how far a seam is */
  tell?: (row: number, col: number, at: { u: number; v: number; p: V3 }) => Told
  /** the pattern begins here */
  uv0?: [number, number]
}
const NONE: [number, number, number, number] = [9, 0, 9, 0]
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const along3 = (a: V3, n: V3, k: number): V3 => [a[0] + n[0] * k, a[1] + n[1] * k, a[2] + n[2] * k]
export const mid3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

export class Hull {
  p: number[] = []
  n: number[] = []
  i: number[] = []
  private told: Told[] = []
  get count() {
    return this.p.length / 3
  }
  /** The ways out of a net's corners, between its hard edges. */
  private static ways(g: Rows, round: boolean, from: number, to: number): V3[][] {
    const K = g[0].length
    const out: V3[][] = []
    for (let r = from; r <= to; r++) {
      const line: V3[] = []
      for (let k = 0; k < K; k++) {
        const [a, b] = round ? [g[r][(k + K - 2) % (K - 1)], g[r][(k + 1) % (K - 1)]] : [g[r][Math.max(0, k - 1)], g[r][Math.min(K - 1, k + 1)]]
        let dk = less(b, a)
        // (at a point where all columns meet: as the row beside it goes)
        if (Math.hypot(...dk) < 1e-5) {
          const q = r === from ? r + 1 : r - 1
          const [c, d] = round ? [g[q][(k + K - 2) % (K - 1)], g[q][(k + 1) % (K - 1)]] : [g[q][Math.max(0, k - 1)], g[q][Math.min(K - 1, k + 1)]]
          dk = less(d, c)
        }
        const dr = less(g[Math.min(to, r + 1)][k], g[Math.max(from, r - 1)][k])
        line.push(norm(cross(dk, dr)))
      }
      // (a point has one way out)
      if (K > 2 && far(g[r][0], g[r][Math.floor(K / 2)]) < 1e-5) {
        const s: V3 = [0, 0, 0]
        for (const n of line) for (let a = 0; a < 3; a++) s[a] += n[a]
        const n = norm(s)
        line.fill(n)
      }
      out.push(line)
    }
    return out
  }
  /** A net laid row by row: going up its outside, its columns run to the left hand (from the front to +x). */
  lay(rows: Rows, o: Laid = {}): this {
    const g = o.round ? rows.map((r) => [...r, [...r[0]] as V3]) : rows
    const [R, K] = [g.length, g[0].length]
    // how long it is down its columns, and round its widest row
    const v = [0]
    for (let r = 1; r < R; r++) {
      let s = 0
      for (let k = 0; k < K; k++) s += far(g[r][k], g[r - 1][k])
      v.push(v[r - 1] + s / K)
    }
    let wide = 0
    let best = 0
    const u = Array.from({ length: K }, () => 0)
    for (let r = 0; r < R; r++) {
      let s = 0
      for (let k = 1; k < K; k++) s += far(g[r][k], g[r][k - 1])
      if (s > wide) [wide, best] = [s, r]
    }
    for (let k = 1; k < K; k++) u[k] = u[k - 1] + far(g[best][k], g[best][k - 1])
    const whole = o.round ? (fit(wide / Math.PI / 2) * Math.PI * 2) / (wide || 1) : 1
    const [u0, v0] = o.uv0 ?? [0, 0]
    const cuts = [0, ...(o.sharp ?? []), R - 1]
    for (let c = 0; c + 1 < cuts.length; c++) {
      const [from, to] = [cuts[c], cuts[c + 1]]
      if (to <= from) continue
      const ways = Hull.ways(g, !!o.round, from, to)
      const first = this.count
      for (let r = from; r <= to; r++)
        for (let k = 0; k < K; k++) {
          const n = ways[r - from][k]
          this.p.push(...g[r][k])
          this.n.push(...((o.flip ? [-n[0], -n[1], -n[2]] : n) as V3))
          const at = { u: u[k] * whole + u0, v: v[r] + v0, p: g[r][k] }
          const t = o.tell?.(r, k, at) ?? {}
          const th = o.thread
          this.told[this.count - 1] = { uv: t.uv ?? [at.u, at.v], m: t.m, seam: t.seam ?? (th ? [v[r] - th[0], at.u, th.length > 1 ? v[r] - th[1] : 9, at.u] : undefined) }
        }
      for (let r = 0; r < to - from; r++)
        for (let k = 0; k + 1 < K; k++) {
          const [a, b, d, e] = [first + r * K + k, first + r * K + k + 1, first + (r + 1) * K + k + 1, first + (r + 1) * K + k]
          for (const t of [
            [a, b, d],
            [a, d, e],
          ]) {
            const [x, y, z] = t.map((q) => [this.p[q * 3], this.p[q * 3 + 1], this.p[q * 3 + 2]] as V3)
            if (far(x, y) < 1e-6 || far(y, z) < 1e-6 || far(z, x) < 1e-6) continue
            if (o.flip) this.i.push(t[0], t[2], t[1])
            else this.i.push(t[0], t[1], t[2])
          }
        }
    }
    return this
  }
  /** Corners in one place take one way out (nets that meet there, or the two ends of one), unless it is a real edge. */
  soften(from = 0, to = this.count, most = 0.5): this {
    const at = new Map<string, number[]>()
    for (let k = from; k < to; k++) {
      const key = [0, 1, 2].map((a) => Math.round(this.p[k * 3 + a] * 2e4)).join()
      const l = at.get(key)
      if (l) l.push(k)
      else at.set(key, [k])
    }
    const was = this.n.slice()
    for (const l of at.values())
      if (l.length > 1)
        for (const k of l) {
          const s: V3 = [0, 0, 0]
          for (const q of l) if (was[k * 3] * was[q * 3] + was[k * 3 + 1] * was[q * 3 + 1] + was[k * 3 + 2] * was[q * 3 + 2] > most) for (let a = 0; a < 3; a++) s[a] += was[q * 3 + a]
          const n = norm(s)
          for (let a = 0; a < 3; a++) this.n[k * 3 + a] = n[a]
        }
    return this
  }
  /** Marks all that is added by `f` (a knob, a cord) as of the second colour, or some of it. */
  mark(m: number, f: () => void): this {
    const from = this.count
    f()
    for (let k = from; k < this.count; k++) this.told[k] = { ...this.told[k], m }
    return this
  }
  knob(at: V3, n: V3, rings: [number, number][], sides = 8): this {
    knob(this, at, norm(n), rings, sides)
    return this
  }
  rope(pts: V3[], r: number, sides = 5, closed = false): this {
    rope(this, pts, r, sides, closed)
    return this
  }
  bar(a: V3, b: V3, n: V3, wide: number, thick: number): this {
    bar(this, a, b, n, wide, thick)
    return this
  }
  /** A round soft thing (a pompom, a loop of a bow): its middle, three half axes. */
  ball(c: V3, x: V3, y: V3, z: V3, o: { sides?: number; rings?: number; lumps?: (a: number, b: number) => number; m?: number } = {}): this {
    const [N, R] = [o.sides ?? 10, o.rings ?? 6]
    const rows: Rows = Array.from({ length: R + 1 }, (_, r) =>
      Array.from({ length: N }, (_q, k) => {
        const [a, b] = [(k / N) * Math.PI * 2, (r / R - 0.5) * Math.PI]
        const s = 1 + (o.lumps && r && r < R ? o.lumps(a, b) : 0)
        const [i, j, l] = [Math.sin(a) * Math.cos(b) * s, Math.sin(b) * s, Math.cos(a) * Math.cos(b) * s]
        return [0, 1, 2].map((q) => c[q] + x[q] * i + y[q] * j + z[q] * l) as V3
      }),
    )
    // (axes the other way round turn it inside out)
    const flip = cross(x, y)[0] * z[0] + cross(x, y)[1] * z[1] + cross(x, y)[2] * z[2] < 0
    return this.lay(rows, { round: true, flip, tell: o.m === undefined ? undefined : () => ({ m: o.m }) })
  }
  /** A ribbon through points, `side` across it: seen from both sides. */
  ribbon(pts: V3[], side: (k: number) => V3, half: (t: number) => number, o: { m?: number; mid?: number } = {}): this {
    const N = pts.length
    for (const way of [1, -1]) {
      const cols = o.mid !== undefined ? [-1, 0, 1] : [-1, 1]
      const rows = pts.map((p, k) => {
        const [s, h] = [side(k), half(k / (N - 1))]
        const t = norm(less(pts[Math.min(N - 1, k + 1)], pts[Math.max(0, k - 1)]))
        const up = norm(cross(s, t))
        return cols.map((c) => along3(along3(p, s, c * h * way), up, (c === 0 ? h * o.mid! : 0) + 0.0004 * way))
      })
      this.lay(rows, { tell: (_r, k, at) => ({ m: o.m ?? 0, uv: [cols[k] * 0.01, at.v] }) })
    }
    return this
  }
  /** A flower lying on a surface: petals round a button. */
  flower(at: V3, n: V3, r: number, o: { petals?: number; m?: number; heart?: number; turn?: number } = {}): this {
    const q = o.petals ?? 5
    const w = norm(n)
    const X = norm(Math.abs(w[1]) < 0.9 ? cross([0, 1, 0], w) : cross([1, 0, 0], w))
    const Y = cross(w, X)
    const N = q * 4
    const ring = (s: number, h: number, wave: number): V3[] =>
      Array.from({ length: N }, (_, k) => {
        const a = (k / N) * Math.PI * 2 + (o.turn ?? 0)
        const lobe = Math.abs(Math.cos((k / N) * Math.PI * q))
        const l = r * s * (1 - wave + wave * lobe ** 0.6)
        return [0, 1, 2].map((e) => at[e] + (X[e] * Math.cos(a) + Y[e] * Math.sin(a)) * l + w[e] * (h + 0.12 * wave * lobe) * r) as V3
      })
    this.lay([ring(1, 0.12, 0.45), ring(0.62, 0.34, 0.16), ring(0.22, 0.2, 0)], { round: true, tell: () => ({ m: o.m ?? 0 }) })
    return this.mark(o.heart ?? 1, () =>
      this.knob(
        at,
        w,
        [
          [0.16 * r, 0.27 * r],
          [0.34 * r, 0.22 * r],
          [0.4 * r, 0.08 * r],
        ],
        6,
      ),
    )
  }
  /** Moved, turned or bent whole, from a corner on. */
  move(f: (p: V3) => V3, from = 0): this {
    for (let k = from; k < this.count; k++) {
      const p = f([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]])
      for (let a = 0; a < 3; a++) this.p[k * 3 + a] = p[a]
    }
    return this
  }
  /** As a piece of a part. `colors`: its first and second; every corner keeps its own place in the pattern. */
  piece(name: string, kind: Kind, colors: [string, string?], o: Partial<Piece> & { way?: Way; place?: (p: V3) => V3 } = {}): Baked {
    const { place, ...rest } = o
    const p: number[] = []
    const known = new Map<string, Told>()
    const [lo, hi]: V3[] = [
      [9, 9, 9],
      [-9, -9, -9],
    ]
    const key = (x: number, y: number, z: number) => `${x},${y},${z}`
    for (let k = 0; k < this.count; k++) {
      const q = [this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]] as V3
      const [x0, y, z] = (place ? place(q) : q).map(Math.fround)
      let x = x0
      // (two corners in one place differ by less than a hair, or one would answer for the other)
      while (known.has(key(x, y, z))) x = Math.fround(x + 1.5e-7)
      known.set(key(x, y, z), this.told[k] ?? {})
      p.push(x, y, z)
      for (const [a, v] of [x, y, z].entries()) {
        lo[a] = Math.min(lo[a], v - 0.003)
        hi[a] = Math.max(hi[a], v + 0.003)
      }
    }
    const [c, c2] = [hex(colors[0]), hex(colors[1] ?? colors[0])]
    const of = (x: number, y: number, z: number) => known.get(key(o.mirror ? Math.abs(x) : x, y, z))
    return {
      name,
      f: fieldOf(p, this.n, lo, hi),
      lo,
      hi,
      h: 0.004,
      tris: 0,
      kind,
      look: (x, y, z) => ({ c, c2, m: clamp(of(x, y, z)?.m ?? 0) }),
      uv: (x, y, z) => of(x, y, z)?.uv ?? [x + z, y],
      seam: (x, y, z) => of(x, y, z)?.seam ?? NONE,
      ready: { p, n: this.n, i: this.i },
      ...rest,
    }
  }
}

/** How far a place is from a net's nearest corner, less than 0 inside: worked out once, on a grid of a centimetre. */
function fieldOf(p: number[], n: number[], lo: V3, hi: V3): Sdf {
  const room = 0.07
  const step = 0.0095
  const size = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a] + room * 2) / step) + 2)
  let grid: Float32Array | null = null
  const build = () => {
    const g = new Float32Array(size[0] * size[1] * size[2]).fill(room)
    const near = new Float32Array(g.length).fill(1e3)
    // (each corner tells the places round it: a net's corners are a centimetre or so apart)
    const reach = Math.ceil(0.068 / step)
    for (let k = 0; k < p.length; k += 3) {
      const at = [0, 1, 2].map((a) => (p[k + a] - lo[a] + room) / step)
      const [cx, cy, cz] = at.map(Math.round)
      for (let z = Math.max(0, cz - reach); z <= Math.min(size[2] - 1, cz + reach); z++)
        for (let y = Math.max(0, cy - reach); y <= Math.min(size[1] - 1, cy + reach); y++)
          for (let x = Math.max(0, cx - reach); x <= Math.min(size[0] - 1, cx + reach); x++) {
            const [dx, dy, dz] = [(x - at[0]) * step, (y - at[1]) * step, (z - at[2]) * step]
            const d = Math.hypot(dx, dy, dz)
            const j = (z * size[1] + y) * size[0] + x
            if (d >= near[j]) continue
            near[j] = d
            const out = dx * n[k] + dy * n[k + 1] + dz * n[k + 2]
            const by = Math.sqrt(Math.max(0, d * d - out * out))
            g[j] = by < 0.009 ? out : Math.sign(out || 1) * d
          }
    }
    grid = g
  }
  return (x, y, z) => {
    const q = [x, y, z].map((v, a) => (v - lo[a] + room) / step)
    if (q.some((v, a) => v < 0 || v >= size[a] - 1)) return room
    if (!grid) build()
    const [i, j, k] = q.map(Math.floor)
    const [a, b, c] = [q[0] - i, q[1] - j, q[2] - k]
    const at = (u: number, v: number, w: number) => grid![((k + w) * size[1] + j + v) * size[0] + i + u]
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), a), mix(at(0, 1, 0), at(1, 1, 0), a), b), mix(mix(at(0, 0, 1), at(1, 0, 1), a), mix(at(0, 1, 1), at(1, 1, 1), a), b), c)
  }
}
