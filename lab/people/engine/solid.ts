import { Matrix4, Vector3 } from 'three'

// What hair lies on, as it is drawn: for a head, a neck, a chest in whatever they wear, how far every place near it is from its
// nearest triangle (a box of cells, filled once; between cells, what is between them). So nothing lies over a shirt, or in it, by
// more than a cell's corner, and a new shirt needs no word here.

const [A, B, C, AB, AC, Q, N] = Array.from({ length: 7 }, () => new Vector3())
/** how far from it a cell still knows its true distance, in cells */
const BAND = 2
/** A solid as plain numbers, which a Worker hands over. */
export type Raw = { lo: number[]; n: [number, number, number]; cell: number; d: Float32Array<ArrayBuffer> }

/** The place on triangle A B C nearest to Q, in shares of its corners (Ericson, Real-Time Collision Detection 5.1.5). */
function nearest(out: [number, number, number]) {
  const [d1, d2] = [AB.dot(N.copy(Q).sub(A)), AC.dot(N)]
  if (d1 <= 0 && d2 <= 0) return set(out, 1, 0, 0)
  const [d3, d4] = [AB.dot(N.copy(Q).sub(B)), AC.dot(N)]
  if (d3 >= 0 && d4 <= d3) return set(out, 0, 1, 0)
  const [d5, d6] = [AB.dot(N.copy(Q).sub(C)), AC.dot(N)]
  if (d6 >= 0 && d5 <= d6) return set(out, 0, 0, 1)
  const c = d1 * d4 - d3 * d2
  if (c <= 0 && d1 >= 0 && d3 <= 0) return set(out, 1 - d1 / (d1 - d3), d1 / (d1 - d3), 0)
  const b = d5 * d2 - d1 * d6
  if (b <= 0 && d2 >= 0 && d6 <= 0) return set(out, 1 - d2 / (d2 - d6), 0, d2 / (d2 - d6))
  const a = d3 * d6 - d5 * d4
  if (a <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6))
    return set(out, 0, 1 - w, w)
  }
  const s = 1 / (a + b + c)
  return set(out, 1 - b * s - c * s, b * s, c * s)
}
const set = (o: [number, number, number], a: number, b: number, c: number) => ([o[0], o[1], o[2]] = [a, b, c])

export class Solid {
  private constructor(
    private readonly lo: Vector3,
    private readonly n: [number, number, number],
    private readonly cell: number,
    private readonly d = new Float32Array(n[0] * n[1] * n[2]).fill(Infinity),
  ) {}
  static from = (o: Raw) => new Solid(new Vector3(...o.lo), o.n, o.cell, o.d)
  /** a ball round all of it: its middle, and how big */
  ball(mid: Vector3) {
    mid.set(this.n[0] - 1, this.n[1] - 1, this.n[2] - 1).multiplyScalar(this.cell / 2)
    const r = mid.length()
    mid.add(this.lo)
    return r
  }
  raw = (): Raw => ({ lo: this.lo.toArray(), n: this.n, cell: this.cell, d: this.d })
  /** Of a round that says itself how far a place is from it, in a box. */
  static by(off: (x: number, y: number, z: number) => number, lo: Vector3, hi: Vector3, cell = 0.01): Solid {
    const n = [0, 1, 2].map((a) => Math.ceil((hi.getComponent(a) - lo.getComponent(a)) / cell) + 1) as [number, number, number]
    const s = new Solid(lo, n, cell)
    for (let z = 0, i = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) s.d[i++] = Math.min(BAND * cell, off(lo.x + x * cell, lo.y + y * cell, lo.z + z * cell))
    return s
  }
  /** Of the triangles whose corners `mine` says are of it, where they were made. `at`, `out`: corners and the way out of each. */
  static of(at: ArrayLike<number>, out: ArrayLike<number>, tri: ArrayLike<number>, mine: (v: number) => boolean, cell = 0.01): Solid | null {
    const some: number[] = []
    const [lo, hi] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)]
    for (let k = 0; k < tri.length; k += 3) {
      if (!mine(tri[k]) || !mine(tri[k + 1]) || !mine(tri[k + 2])) continue
      some.push(k)
      for (let j = 0; j < 3; j++) {
        Q.fromArray(at as number[], tri[k + j] * 3)
        lo.min(Q)
        hi.max(Q)
      }
    }
    if (some.length < 20) return null
    lo.subScalar(cell * (BAND + 1))
    hi.addScalar(cell * (BAND + 1))
    const n = [0, 1, 2].map((a) => Math.ceil((hi.getComponent(a) - lo.getComponent(a)) / cell) + 1) as [number, number, number]
    const s = new Solid(lo, n, cell)
    const { d } = s
    const best = new Float32Array(d.length).fill(Infinity)
    const w: [number, number, number] = [0, 0, 0]
    for (const k of some) {
      const [a, b, c] = [tri[k] * 3, tri[k + 1] * 3, tri[k + 2] * 3]
      A.fromArray(at as number[], a)
      B.fromArray(at as number[], b)
      C.fromArray(at as number[], c)
      AB.copy(B).sub(A)
      AC.copy(C).sub(A)
      const from = [0, 1, 2].map((t) => Math.max(0, Math.floor((Math.min(A.getComponent(t), B.getComponent(t), C.getComponent(t)) - lo.getComponent(t)) / cell) - BAND))
      const to = [0, 1, 2].map((t) => Math.min(n[t] - 1, Math.ceil((Math.max(A.getComponent(t), B.getComponent(t), C.getComponent(t)) - lo.getComponent(t)) / cell) + BAND))
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let x = from[0]; x <= to[0]; x++) {
            Q.set(lo.x + x * cell, lo.y + y * cell, lo.z + z * cell)
            nearest(w)
            const go = [0, 1, 2].map((t) => Q.getComponent(t) - w[0] * A.getComponent(t) - w[1] * B.getComponent(t) - w[2] * C.getComponent(t))
            const far = Math.hypot(go[0], go[1], go[2])
            const i = x + n[0] * (y + n[1] * z)
            if (far >= best[i] - 1e-7 || far > BAND * cell) continue
            best[i] = far
            const side = go[0] * (w[0] * out[a] + w[1] * out[b] + w[2] * out[c]) + go[1] * (w[0] * out[a + 1] + w[1] * out[b + 1] + w[2] * out[c + 1]) + go[2] * (w[0] * out[a + 2] + w[1] * out[b + 2] + w[2] * out[c + 2]) // prettier-ignore
            d[i] = side < 0 ? -far : far
          }
    }
    s.fill()
    return s
  }
  /** What no triangle is near to is outside if the outside reaches it, and inside otherwise (an open end, a neck's, counts as in). */
  private fill() {
    const { d, n, cell } = this
    const far = BAND * cell
    const todo: number[] = []
    const go = (i: number) => {
      if (d[i] !== Infinity) return
      d[i] = far
      todo.push(i)
    }
    const [X, Y, Z] = n
    for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (const x of [0, X - 1]) go(x + X * (y + Y * z))
    for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) for (const y of [0, Y - 1]) go(x + X * (y + Y * z))
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) for (const z of [0, Z - 1]) go(x + X * (y + Y * z))
    while (todo.length) {
      const i = todo.pop()!
      const [x, y, z] = [i % X, Math.floor(i / X) % Y, Math.floor(i / X / Y)]
      if (x) go(i - 1)
      if (x < X - 1) go(i + 1)
      if (y) go(i - X)
      if (y < Y - 1) go(i + X)
      if (z) go(i - X * Y)
      if (z < Z - 1) go(i + X * Y)
    }
    // (deep in, each cell is a cell deeper than the one beside it, so that from everywhere there is a way out)
    let edge: number[] = []
    for (let i = 0; i < d.length; i++) if (d[i] < 0) edge.push(i)
    while (edge.length) {
      const next: number[] = []
      for (const i of edge)
        for (const j of [i - 1, i + 1, i - X, i + X, i - X * Y, i + X * Y])
          if (d[j] === Infinity) {
            d[j] = d[i] - cell
            next.push(j)
          }
      edge = next
    }
    for (let i = 0; i < d.length; i++) if (d[i] === Infinity) d[i] = -far
  }
  /** the way out at the place that was asked last */
  readonly out = new Vector3()
  /** How far a place is from it (under 0: inside), where it was made; more than it knows: 9. */
  off(x: number, y: number, z: number): number {
    const { lo, n, cell, d, out } = this
    const [u, v, w] = [(x - lo.x) / cell, (y - lo.y) / cell, (z - lo.z) / cell]
    if (!(u >= 0 && v >= 0 && w >= 0 && u < n[0] - 1 && v < n[1] - 1 && w < n[2] - 1)) return 9
    const [i, j, k] = [Math.floor(u), Math.floor(v), Math.floor(w)]
    const [a, b, c] = [u - i, v - j, w - k]
    const at = i + n[0] * (j + n[1] * k)
    const [Y, Z] = [n[0], n[0] * n[1]]
    const [d0, d1, d2, d3, d4, d5, d6, d7] = [d[at], d[at + 1], d[at + Y], d[at + Y + 1], d[at + Z], d[at + Z + 1], d[at + Z + Y], d[at + Z + Y + 1]]
    const [e0, e1, e2, e3] = [d0 + (d1 - d0) * a, d2 + (d3 - d2) * a, d4 + (d5 - d4) * a, d6 + (d7 - d6) * a]
    const [f0, f1] = [e0 + (e1 - e0) * b, e2 + (e3 - e2) * b]
    out.set(((d1 - d0) * (1 - b) + (d3 - d2) * b) * (1 - c) + ((d5 - d4) * (1 - b) + (d7 - d6) * b) * c, (e1 - e0) * (1 - c) + (e3 - e2) * c, f1 - f0)
    const l = out.length()
    if (l > 1e-9) out.multiplyScalar(1 / l)
    return f0 + (f1 - f0) * c
  }
}

/** A solid that goes with a bone: where it is now, and where it was. */
export class Moving {
  /** to the world from where it was made, now and a step ago, and back */
  readonly m = new Matrix4()
  readonly back = new Matrix4()
  private readonly was = new Matrix4()
  private size = 1
  private fresh = true
  constructor(readonly of: Solid) {}
  /** Where it is now. `still`: it was there before too. */
  place(m: Matrix4, still = false) {
    if (still || this.fresh) this.was.copy(m)
    else this.was.copy(this.m)
    this.fresh = false
    this.m.copy(m)
    this.back.copy(m).invert()
    this.size = m.getMaxScaleOnAxis()
    this.r = (this.of.ball(this.mid) * this.size) ** 2
    this.mid.applyMatrix4(m)
  }
  private readonly mid = new Vector3()
  private r = 0
  /** A place is so far that nothing is known of it. */
  beyond(x: number, y: number, z: number) {
    return (x - this.mid.x) ** 2 + (y - this.mid.y) ** 2 + (z - this.mid.z) ** 2 > this.r
  }
  /** How far a place of the world is from it, in metres (9: far); in `o` the way out, and how far that place of it went. */
  off(x: number, y: number, z: number, o: Float64Array): number {
    const e = this.back.elements
    const [a, b, c] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]
    const d = this.of.off(a, b, c)
    if (d === 9) return 9
    const { x: u, y: v, z: w } = this.of.out
    const [m, p] = [this.m.elements, this.was.elements]
    for (let t = 0; t < 3; t++) {
      o[t] = (m[t] * u + m[4 + t] * v + m[8 + t] * w) / this.size
      o[3 + t] = (m[t] - p[t]) * a + (m[4 + t] - p[4 + t]) * b + (m[8 + t] - p[8 + t]) * c + m[12 + t] - p[12 + t]
    }
    return d * this.size
  }
}
