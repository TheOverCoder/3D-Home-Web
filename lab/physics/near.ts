import { Vector3 } from 'three'
import type { Body } from './world'

// How far apart two things are, and where: one formula for every form, when they are apart and when they are in one another.
//   d = the most, over every way n, of [ n·(B − A) − how far A goes along n − how far B goes along −n ]
// Apart it is found by Gilbert, Johnson and Keerthi's walk (1988) between the two without a thin skin (walk); deeper than their
// skins, the least is over one of their sides or where an edge crosses an edge (into). Then where: two sides that lie on one
// another touch in the whole of what they share, and that is known by its corners (shared).

export type Near = { /** metres; less than nothing: so deep */ d: number; /** from a to b */ n: Vector3; /** the place, on a's skin and on b's */ a: Vector3; b: Vector3 }
type Corner = { w: Vector3; a: Vector3; b: Vector3; l: number }

const V = () => new Vector3()
/** the skin that is taken off for the walk: so much of its thinnest half side, and one millimetre at most */
const SKIN = 0.1
const THIN = 0.001
const sgn = (x: number) => (x < 0 ? -1 : 1)
const skinOf = (b: Body) => b.round || Math.min(THIN, SKIN * Math.min(b.size.x, b.size.y, b.size.z))

/** The farthest place of it along n (the world's), without a skin of r. */
function far(b: Body, n: Vector3, r: number, out: Vector3) {
  out.copy(b.at)
  if (b.form === 'ball') return out
  const { x, y, z } = b.size
  const ly = n.dot(b.ay)
  if (b.form === 'rod') return out.addScaledVector(b.ay, sgn(ly) * (y - x))
  out.addScaledVector(b.ay, sgn(ly) * (y - r))
  const [lx, lz] = [n.dot(b.ax), n.dot(b.az)]
  if (b.form === 'box') return out.addScaledVector(b.ax, sgn(lx) * (x - r)).addScaledVector(b.az, sgn(lz) * (z - r))
  const h = Math.hypot(lx, lz)
  return h < 1e-12 ? out : out.addScaledVector(b.ax, (lx / h) * (x - r)).addScaledVector(b.az, (lz / h) * (x - r))
}

/** every choice of so many of 1 to 4 corners */
const SOME = [1, 2, 3, 4].map((n) => Array.from({ length: (1 << n) - 1 }, (_, m) => [0, 1, 2, 3].filter((k) => (m + 1) & (1 << k))).sort((a, b) => a.length - b.length))
const OF = [0, 0, 0, 0]
const V0 = V()
/** The place nearest to nought in what up to four corners hold: V0, and how much of each corner it is (`l`). */
function least(s: Corner[], n: number) {
  let best = Infinity
  for (const c of SOME[n - 1]) {
    let [l0, l1, l2, l3] = [1, 0, 0, 0]
    const A = s[c[0]].w
    if (c.length > 1) {
      const B = s[c[1]].w
      const [bx, by, bz] = [B.x - A.x, B.y - A.y, B.z - A.z]
      const r1 = -(bx * A.x + by * A.y + bz * A.z)
      const g11 = bx * bx + by * by + bz * bz
      if (c.length === 2) {
        if (g11 < 1e-18) continue
        l1 = r1 / g11
      } else {
        const D = s[c[2]].w
        const [dx, dy, dz] = [D.x - A.x, D.y - A.y, D.z - A.z]
        const r2 = -(dx * A.x + dy * A.y + dz * A.z)
        const g22 = dx * dx + dy * dy + dz * dz
        const g12 = bx * dx + by * dy + bz * dz
        if (c.length === 3) {
          const q = g11 * g22 - g12 * g12
          if (q < 1e-14 * g11 * g22) continue
          l1 = (r1 * g22 - r2 * g12) / q
          l2 = (r2 * g11 - r1 * g12) / q
        } else {
          const E = s[c[3]].w
          const [ex, ey, ez] = [E.x - A.x, E.y - A.y, E.z - A.z]
          const q = bx * (dy * ez - dz * ey) - by * (dx * ez - dz * ex) + bz * (dx * ey - dy * ex)
          if (q * q < 1e-12 * g11 * g22 * (ex * ex + ey * ey + ez * ez)) continue
          l1 = (-A.x * (dy * ez - dz * ey) + A.y * (dx * ez - dz * ex) - A.z * (dx * ey - dy * ex)) / q
          l2 = (bx * (-A.y * ez + A.z * ey) - by * (-A.x * ez + A.z * ex) + bz * (-A.x * ey + A.y * ex)) / q
          l3 = (bx * (-dy * A.z + dz * A.y) - by * (-dx * A.z + dz * A.x) + bz * (-dx * A.y + dy * A.x)) / q
        }
      }
      l0 = 1 - l1 - l2 - l3
    }
    if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue
    let [x, y, z] = [0, 0, 0]
    for (let k = 0; k < c.length; k++) {
      const w = s[c[k]].w
      const l = k === 0 ? l0 : k === 1 ? l1 : k === 2 ? l2 : l3
      x += l * w.x
      y += l * w.y
      z += l * w.z
    }
    const d = x * x + y * y + z * z
    if (d >= best - 1e-18) continue
    best = d
    OF.fill(0)
    for (let k = 0; k < c.length; k++) OF[c[k]] = k === 0 ? l0 : k === 1 ? l1 : k === 2 ? l2 : l3
    V0.set(x, y, z)
  }
  for (let k = 0; k < n; k++) s[k].l = OF[k]
}

const S: Corner[] = Array.from({ length: 5 }, () => ({ w: V(), a: V(), b: V(), l: 0 }))
const [D, E] = [V(), V()]
/** Between two that are apart, or in one another by their skins alone. False: deeper. */
function walk(a: Body, b: Body, out: Near): boolean {
  const [ra, rb] = [skinOf(a), skinOf(b)]
  const v = D.copy(a.at).sub(b.at)
  if (v.lengthSq() < 1e-12) return false
  let n = 0
  for (let k = 0; k < 40; k++) {
    const c = S[n]
    far(a, E.copy(v).negate(), ra, c.a)
    far(b, v, rb, c.b)
    c.w.subVectors(c.a, c.b)
    if (n && v.lengthSq() - v.dot(c.w) <= 1e-8 * v.lengthSq()) break
    let again = false
    for (let i = 0; i < n; i++) again ||= S[i].w.distanceToSquared(c.w) < 1e-20
    if (again) break
    least(S, ++n)
    let m = 0
    for (let i = 0; i < n; i++) if (S[i].l > 0) [S[m++], S[i]] = [S[i], S[m]]
    n = m
    v.copy(V0)
    if (v.lengthSq() < 1e-14 || n === 4) return false
  }
  const d = v.length()
  out.n.copy(v).divideScalar(-d)
  out.a.copy(out.n).multiplyScalar(ra)
  out.b.copy(out.n).multiplyScalar(-rb)
  for (let i = 0; i < n; i++) {
    out.a.addScaledVector(S[i].a, S[i].l)
    out.b.addScaledVector(S[i].b, S[i].l)
  }
  out.d = d - ra - rb
  return true
}

const [PA, PB, QA, QB, N, T1, T2] = [V(), V(), V(), V(), V(), V(), V()]
/** how deep two are in one another along n */
function over(a: Body, b: Body, n: Vector3, pa: Vector3, pb: Vector3) {
  far(a, n, 0, pa).addScaledVector(n, a.round)
  far(b, E.copy(n).negate(), 0, pb).addScaledVector(n, -b.round)
  return E.subVectors(pa, pb).dot(n)
}
/** Two that are deep in one another: the shortest way out. `from`: the way of a moment ago. */
function into(a: Body, b: Body, from: Vector3 | null, out: Near) {
  const n = out.n.set(0, 1, 0)
  let d = Infinity
  const one = (u: Vector3) => {
    const l = u.length()
    if (l < 1e-4) return
    u.divideScalar(l)
    for (let k = 0; k < 2; k++, u.negate()) {
      const e = over(a, b, u, QA, QB)
      // (of two as near, the way of a moment ago)
      if (e >= d - (from && u.dot(from) > 0.999 ? -1e-4 : 0)) continue
      d = e
      n.copy(u)
      PA.copy(QA)
      PB.copy(QB)
    }
  }
  const to = T1.subVectors(b.at, a.at)
  for (const o of [a, b]) for (const u of [o.ax, o.ay, o.az]) one(N.copy(u))
  one(N.copy(to))
  for (const o of [a, b]) if (o.form === 'rod' || o.form === 'drum') one(N.copy(to).addScaledVector(o.ay, -to.dot(o.ay)))
  for (const u of [a.ax, a.ay, a.az]) for (const v of [b.ax, b.ay, b.az]) one(N.crossVectors(u, v))
  if (from) one(N.copy(from))
  // (what is round has a side everywhere: on from the best of these, in the way the two places come nearer over one another)
  for (let k = 0, step = 0.3; k < 24 && step > 1e-3; k++) {
    const g = T1.subVectors(PA, PB)
    g.addScaledVector(n, -g.dot(n))
    const l = g.length()
    if (l < 1e-7) break
    const e = over(a, b, N.copy(n).addScaledVector(g, -step / l).normalize(), QA, QB) // prettier-ignore
    if (e < d) {
      d = e
      n.copy(N)
      PA.copy(QA)
      PB.copy(QB)
    } else step /= 2
  }
  // (where: a side is as far in every place of it, so the farthest place says nothing. The two are drawn just apart, and asked again)
  const gap = d + THIN
  N.copy(n)
  T2.copy(a.at)
  a.at.addScaledVector(n, -gap)
  const found = walk(a, b, out)
  a.at.copy(T2)
  if (found) out.a.addScaledVector(N, gap)
  else {
    PA.add(PB).multiplyScalar(0.5)
    out.a.copy(PA).addScaledVector(N, d / 2)
    out.b.copy(PA).addScaledVector(N, -d / 2)
  }
  out.n.copy(N)
  out.d = -d
}
export const nearOf = (): Near => ({ d: 0, n: V(), a: V(), b: V() })
export function near(a: Body, b: Body, from: Vector3 | null, out: Near) {
  if (!walk(a, b, out)) into(a, b, from, out)
  return out
}

/** a side leans no more than this (radians) off the way of the touch, and it lies on the other */
const FLAT = 0.03
type Flat = { /** how many corners: 1, 2 (an edge), or a side */ n: number; at: Vector3[]; /** how it rises along n as one goes along t1 and t2 */ up: [number, number] }
const flat = (): Flat => ({ n: 0, at: Array.from({ length: 8 }, V), up: [0, 0] })
const [FA, FB] = [flat(), flat()]
/** What of it lies towards n: a corner, an edge, or a whole side. */
function faces(b: Body, n: Vector3, t1: Vector3, t2: Vector3, o: Flat) {
  const { x, y, z } = b.size
  const c = o.at
  const ly = n.dot(b.ay)
  let side: Vector3 | null = null
  o.n = 1
  if (b.form === 'rod' || b.form === 'drum') {
    if (Math.abs(ly) < FLAT) {
      const long = b.form === 'rod' ? y - x : y
      N.copy(n).addScaledVector(b.ay, -ly).normalize()
      for (const k of [0, 1]) c[k].copy(b.at).addScaledVector(b.ay, k ? long : -long).addScaledVector(N, x) // prettier-ignore
      o.n = 2
    } else if (b.form === 'drum' && Math.abs(ly) > 1 - (FLAT * FLAT) / 2) {
      for (let k = 0; k < 8; k++)
        c[k]
          .copy(b.at)
          .addScaledVector(b.ay, sgn(ly) * y)
          .addScaledVector(b.ax, Math.cos((k * Math.PI) / 4) * x)
          .addScaledVector(b.az, Math.sin((k * Math.PI) / 4) * x)
      o.n = 8
      side = b.ay
    }
  } else if (b.form === 'box') {
    const [lx, lz] = [n.dot(b.ax), n.dot(b.az)]
    const [fx, fy, fz] = [Math.abs(lx) < FLAT, Math.abs(ly) < FLAT, Math.abs(lz) < FLAT]
    const many = +fx + +fy + +fz
    if (many) {
      // (round its corners in order, so that it is a side and not a bow)
      for (let k = 0; k < 1 << many; k++) {
        let bit = many === 2 ? k ^ (k >> 1) : k
        const of = (free: boolean, l: number, s: number) => {
          if (!free) return sgn(l) * s
          const q = bit & 1 ? s : -s
          bit >>= 1
          return q
        }
        c[k].copy(b.at).addScaledVector(b.ax, of(fx, lx, x)).addScaledVector(b.ay, of(fy, ly, y)).addScaledVector(b.az, of(fz, lz, z)) // prettier-ignore
      }
      o.n = 1 << many
      side = many === 1 ? null : !fx ? b.ax : !fy ? b.ay : b.az
    }
  }
  if (side) {
    const up = side.dot(n)
    o.up[0] = -side.dot(t1) / up
    o.up[1] = -side.dot(t2) / up
  } else if (o.n === 2) {
    N.subVectors(c[1], c[0])
    const [u, v] = [N.dot(t1), N.dot(t2)]
    const k = N.dot(n) / (u * u + v * v)
    o.up[0] = k * u
    o.up[1] = k * v
  }
}
/** the places two share: along t1, along t2, from where they are nearest */
let CUT: number[] = []
let NEXT: number[] = []
export const PLACES = { n: 0, at: Array.from({ length: 4 }, V), d: [0, 0, 0, 0], /** how far from their middle what is pressed lies, against its corners */ spread: 1, mid: V() }
/** Where two touch, in up to four places (PLACES: in the middle between the two skins), and how far apart they are in each. */
export function shared(a: Body, b: Body, r: Near, t1: Vector3, t2: Vector3) {
  const P = PLACES
  P.n = 1
  P.spread = 1
  P.d[0] = r.d
  P.mid.copy(P.at[0].addVectors(r.a, r.b).multiplyScalar(0.5))
  if (a.form === 'ball' || b.form === 'ball') return
  const n = T1.copy(r.n)
  faces(a, n, t1, t2, FA)
  if (FA.n === 1) return
  faces(b, T2.copy(n).negate(), t1, t2, FB)
  if (FB.n === 1) return
  // (it was asked the other way round)
  FB.up[0] *= -1
  FB.up[1] *= -1
  const [o1, o2, on] = [P.mid.dot(t1), P.mid.dot(t2), P.mid.dot(n)]
  const [one, two] = FA.n <= FB.n ? [FA, FB] : [FB, FA]
  CUT.length = 0
  for (let k = 0; k < one.n; k++) CUT.push(one.at[k].dot(t1) - o1, one.at[k].dot(t2) - o2)
  if (two.n > 2) {
    // (cut by each edge of the other)
    const q = two.at
    let round = 0
    const at = (k: number) => [q[k % two.n].dot(t1) - o1, q[k % two.n].dot(t2) - o2]
    for (let k = 0; k < two.n; k++) {
      const [x0, y0] = at(k)
      const [x1, y1] = at(k + 1)
      round += x0 * y1 - x1 * y0
    }
    for (let k = 0; k < two.n && CUT.length; k++) {
      const [x0, y0] = at(k)
      const [x1, y1] = at(k + 1)
      const s = sgn(round)
      const inside = (x: number, y: number) => s * ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0))
      NEXT.length = 0
      const m = CUT.length / 2
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m
        const [x, y, u, v] = [CUT[2 * i], CUT[2 * i + 1], CUT[2 * j], CUT[2 * j + 1]]
        const [p, q] = [inside(x, y), inside(u, v)]
        if (p >= 0) NEXT.push(x, y)
        if (p >= 0 !== q >= 0 && !(m === 2 && i === 1)) {
          const t = p / (p - q)
          NEXT.push(x + (u - x) * t, y + (v - y) * t)
        }
      }
      ;[CUT, NEXT] = [NEXT, CUT]
    }
  } else {
    // (two edges: only where they run together)
    const [x0, y0, x1, y1] = CUT
    const long = Math.hypot(x1 - x0, y1 - y0)
    const [dx, dy] = [(x1 - x0) / long, (y1 - y0) / long]
    const [p, q] = [two.at[0], two.at[1]].map((o) => [o.dot(t1) - o1 - x0, o.dot(t2) - o2 - y0])
    const other = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (Math.abs(dx * (q[1] - p[1]) - dy * (q[0] - p[0])) > FLAT * other) return
    const [u, v] = [p[0] * dx + p[1] * dy, q[0] * dx + q[1] * dy]
    const [lo, hi] = [Math.max(0, Math.min(u, v)), Math.min(long, Math.max(u, v))]
    CUT.length = 0
    if (hi > lo) CUT.push(x0 + dx * lo, y0 + dy * lo, x0 + dx * hi, y0 + dy * hi)
  }
  const m = CUT.length / 2
  if (m < 2) return
  const high = (f: Flat, x: number, y: number) => f.at[0].dot(n) - on + f.up[0] * (x - f.at[0].dot(t1) + o1) + f.up[1] * (y - f.at[0].dot(t2) + o2)
  const gap = (k: number) => high(FB, CUT[2 * k], CUT[2 * k + 1]) - high(FA, CUT[2 * k], CUT[2 * k + 1])
  // (four of them hold as well as all: the nearest, the farthest from it, and the farthest to either side of the line between)
  const pick = [0]
  if (m <= 4) for (let k = 1; k < m; k++) pick.push(k)
  else {
    for (let k = 1; k < m; k++) if (gap(k) < gap(pick[0]) - 1e-6) pick[0] = k
    const [x, y] = [CUT[2 * pick[0]], CUT[2 * pick[0] + 1]]
    const most = (f: (k: number) => number) => {
      let best = -1
      for (let k = 0; k < m; k++) if (!pick.includes(k) && (best < 0 || f(k) > f(best) + 1e-9)) best = k
      pick.push(best)
    }
    most((k) => Math.hypot(CUT[2 * k] - x, CUT[2 * k + 1] - y))
    const [u, v] = [CUT[2 * pick[1]] - x, CUT[2 * pick[1] + 1] - y]
    const off = (k: number) => u * (CUT[2 * k + 1] - y) - v * (CUT[2 * k] - x)
    most(off)
    most((k) => -off(k))
  }
  let [cx, cy] = [0, 0]
  for (const k of pick) {
    cx += CUT[2 * k] / pick.length
    cy += CUT[2 * k + 1] / pick.length
  }
  // (how far what is pressed is from the middle, in all: of a three-cornered bit from the middle to an edge, two thirds of its edge's)
  let [sum, all, corners] = [0, 0, 0]
  for (let k = 0; k < m; k++) {
    const j = (k + 1) % m
    const [x, y, u, v] = [CUT[2 * k] - cx, CUT[2 * k + 1] - cy, CUT[2 * j] - cx, CUT[2 * j + 1] - cy]
    const size = m === 2 ? 1 : Math.abs(x * v - u * y)
    sum += (size * (Math.hypot(x, y) + 4 * Math.hypot((x + u) / 2, (y + v) / 2) + Math.hypot(u, v))) / 9
    all += size
  }
  for (const k of pick) corners += Math.hypot(CUT[2 * k] - cx, CUT[2 * k + 1] - cy) / pick.length
  P.spread = m === 2 ? 0.5 : all > 1e-12 && corners > 1e-9 ? Math.min(1, sum / all / corners) : 1
  P.n = pick.length
  for (const [i, k] of pick.entries()) {
    const [x, y] = [CUT[2 * k], CUT[2 * k + 1]]
    const [p, q] = [high(FA, x, y), high(FB, x, y)]
    P.d[i] = q - p
    P.at[i]
      .copy(P.mid)
      .addScaledVector(t1, x)
      .addScaledVector(t2, y)
      .addScaledVector(n, (p + q) / 2)
  }
  P.mid.addScaledVector(t1, cx).addScaledVector(t2, cy)
}
