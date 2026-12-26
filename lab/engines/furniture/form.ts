import { Shape, spin, tube, type V3 } from '../../../src/lib/sculpt'

// What a joiner and an upholsterer cut everything from: planks and posts with their edges taken off, boards of any
// outline, turned legs, bent rails, cushions, cloth that hangs. Each is one closed shape for a few dozen triangles.
//
// An edge that was taken off is marked (tint 1) while a piece is being made: bench.ts paints it lighter, or bare wood
// where paint has worn away, and takes the mark off.

type P2 = [number, number]
/** How fine what is being made is (bench.ts: 1 near, 0.3 seen small): far off no edge is taken off, for nobody sees it. */
let level = 1
export function made<T>(fine: number, make: () => T): T {
  const was = level
  level = fine
  try {
    return make()
  } finally {
    level = was
  }
}

/** Turns a shape's triangles outwards (by its volume, its open ends as if closed by `lids`), so nobody has to think which
 *  way round a ring goes. */
function outwards(s: Shape, lids: number[] = []): Shape {
  const n = s.count
  if (!n) return s
  let [cx, cy, cz] = [0, 0, 0]
  for (let k = 0; k < s.p.length; k += 3) {
    cx += s.p[k]
    cy += s.p[k + 1]
    cz += s.p[k + 2]
  }
  cx /= n
  cy /= n
  cz /= n
  let vol = 0
  const q = (i: number, j: number, m: number) => s.p[i * 3 + j] - m
  const all = lids.length ? [...s.i, ...lids] : s.i
  for (let k = 0; k < all.length; k += 3) {
    const [a, b, c] = [all[k], all[k + 1], all[k + 2]]
    const [ax, ay, az, bx, by, bz, dx, dy, dz] = [q(a, 0, cx), q(a, 1, cy), q(a, 2, cz), q(b, 0, cx), q(b, 1, cy), q(b, 2, cz), q(c, 0, cx), q(c, 1, cy), q(c, 2, cz)]
    vol += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx)
  }
  if (vol < 0) for (let k = 0; k < s.i.length; k += 3) [s.i[k + 1], s.i[k + 2]] = [s.i[k + 2], s.i[k + 1]]
  return s
}

export type SkinOptions = {
  /** a crease at every ring, or only a soft roundness along them */
  along?: 'crease' | 'soft'
  /** a crease at every corner of the ring, or round */
  around?: 'crease' | 'soft'
  caps?: [boolean, boolean]
  /** which bands (between rings) and which sides (between a ring's points) are taken-off edges */
  edge?: (band: number, side: number) => boolean
}
/** Rings of the same number of points joined into one skin. */
export function skin(rings: V3[][], o: SkinOptions = {}): Shape {
  const s = new Shape()
  const n = rings[0].length
  const cut = o.around === 'crease'
  const fold = o.along === 'crease'
  const made = new Map<number, number>()
  const at = (ring: number, k: number, band: number, side: number, edge: number) => {
    const key = ((ring * 97 + (fold ? band + 1 : 0)) * 131 + (cut ? side + 1 : 0)) * 257 + k
    let v = made.get(key)
    if (v === undefined) made.set(key, (v = s.vertex(...rings[ring][k], undefined, edge)))
    return v
  }
  for (let b = 0; b + 1 < rings.length; b++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      const e = o.edge?.(b, k) ? 1 : 0
      const [p, q, r, t] = [at(b, k, b, k, e), at(b, j, b, k, e), at(b + 1, j, b, k, e), at(b + 1, k, b, k, e)]
      s.tri(p, q, r)
      s.tri(p, r, t)
    }
  const [first, last] = o.caps ?? [true, true]
  const cap = (ring: V3[], up: boolean) => {
    const v = ring.map((p) => s.vertex(...p, undefined, 0))
    if (n === 4) {
      if (up) s.i.push(v[0], v[1], v[2], v[0], v[2], v[3])
      else s.i.push(v[0], v[2], v[1], v[0], v[3], v[2])
      return
    }
    const m = s.vertex(ring.reduce((a, p) => a + p[0], 0) / n, ring.reduce((a, p) => a + p[1], 0) / n, ring.reduce((a, p) => a + p[2], 0) / n, undefined, 0)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      if (up) s.tri(m, v[k], v[j])
      else s.tri(m, v[j], v[k])
    }
  }
  if (first) cap(rings[0], false)
  if (last) cap(rings[rings.length - 1], true)
  // (an end left open is closed for the reckoning of which way is out)
  const lids: number[] = []
  const end = (b: number, ring: number, up: boolean) => {
    const v = rings[ring].map((_, k) => at(ring, k, b, k, 0))
    for (let k = 1; k + 1 < v.length; k++) lids.push(v[0], up ? v[k] : v[k + 1], up ? v[k + 1] : v[k])
  }
  if (!first) end(0, 0, false)
  if (!last) end(rings.length - 2, rings.length - 1, true)
  return outwards(s, lids)
}

export type Way = 'x' | 'y' | 'z'
/** A board between two corners, the edges of the two faces that look along `way` taken off by `e`. `flat`: only the far
 *  face's (its back is against something). 28 triangles, 20 with a flat back. */
export function plank(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, e = 0.005, way: Way = 'y', flat = false): Shape {
  const [a, b, lo, hi] = way === 'y' ? [[x0, x1], [z0, z1], y0, y1] : way === 'z' ? [[x0, x1], [y0, y1], z0, z1] : ([[z0, z1], [y0, y1], x0, x1] as const) // prettier-ignore
  const k = level < 0.5 && e < 0.03 ? 0 : Math.min(e, (hi - lo) * 0.45, (a[1] - a[0]) * 0.45, (b[1] - b[0]) * 0.45)
  const put = (u: number, v: number, w: number): V3 => (way === 'y' ? [u, w, v] : way === 'z' ? [u, v, w] : [w, v, u])
  const ring = (i: number, w: number) => [put(a[0] + i, b[0] + i, w), put(a[1] - i, b[0] + i, w), put(a[1] - i, b[1] - i, w), put(a[0] + i, b[1] - i, w)]
  if (k < 0.0008) return skin([ring(0, lo), ring(0, hi)], { along: 'crease', around: 'crease' })
  const rings = flat ? [ring(0, lo), ring(0, hi - k), ring(k, hi)] : [ring(k, lo), ring(0, lo + k), ring(0, hi - k), ring(k, hi)]
  return skin(rings, { along: 'crease', around: 'crease', edge: (band) => (flat ? band === 1 : band !== 1) })
}
/** The same round its middle, by half sizes. */
export const plankAt = (x: number, y: number, z: number, hx: number, hy: number, hz: number, e = 0.005, way: Way = 'y', flat = false) =>
  plank(x - hx, x + hx, y - hy, y + hy, z - hz, z + hz, e, way, flat)

/** A rectangle with its corners cut, round the origin. */
export const cutRect = (hw: number, hh: number, e: number): P2[] => {
  const k = Math.min(e, hw * 0.8, hh * 0.8)
  return [[hw - k, -hh], [hw, -hh + k], [hw, hh - k], [hw - k, hh], [-hw + k, hh], [-hw, hh - k], [-hw, -hh + k], [-hw + k, -hh]] // prettier-ignore
}
export const circle = (r: number, n: number, ry = r): P2[] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * ry])

export type PostOptions = { e?: number; /** half sizes at the top (as at the foot) */ top?: P2; /** how far its top leans */ lean?: P2; foot?: boolean; cap?: boolean }
/** An upright: four sides and the edges between them taken off, thinner to one end, leaning. Its foot is open on the ground. */
export function post(x: number, z: number, y0: number, y1: number, hx: number, hz: number, o: PostOptions = {}): Shape {
  const e = o.e ?? Math.min(hx, hz) * 0.28
  const [tx, tz] = o.top ?? [hx, hz]
  const [lx, lz] = o.lean ?? [0, 0]
  if (level < 0.5) return skin([[x, z, hx, hz, y0], [x + lx, z + lz, tx, tz, y1]].map(([u, v, w, d, y]): V3[] => [[u + w, y, v - d], [u + w, y, v + d], [u - w, y, v + d], [u - w, y, v - d]]), { along: 'crease', around: 'crease', caps: [o.foot ?? y0 > 0.001, o.cap ?? true] }) // prettier-ignore
  const ring = (w: number, d: number, y: number, dx: number, dz: number) => cutRect(w, d, e).map(([u, v]): V3 => [x + dx + u, y, z + dz + v])
  return skin([ring(hx, hz, y0, 0, 0), ring(tx, tz, y1, lx, lz)], { around: 'crease', caps: [o.foot ?? y0 > 0.001, o.cap ?? true], edge: (_, k) => k % 2 === 0 })
}

/** Something of one section all along a path (a bent rail, a bow, a rear leg and the back it goes up into). `sec` is the
 *  section at step i: points (sideways, up). */
export function sweep(path: V3[], sec: (i: number, t: number) => P2[], o: { up?: V3; caps?: [boolean, boolean]; round?: boolean; ring?: boolean } = {}): Shape {
  const n = path.length
  const up = o.up ?? [0, 1, 0]
  const rings = path.map((c, i) => {
    const a = o.ring ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)]
    const b = o.ring ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)]
    const T: V3 = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    const d = up[0] * T[0] + up[1] * T[1] + up[2] * T[2]
    let N: V3 = [up[0] - T[0] * d, up[1] - T[1] * d, up[2] - T[2] * d]
    if (Math.hypot(...N) < 1e-4) N = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
    N = unit(N)
    const S: V3 = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]]
    return sec(i, i / (n - 1)).map(([u, v]): V3 => [c[0] + S[0] * u + N[0] * v, c[1] + S[1] * u + N[1] * v, c[2] + S[2] * u + N[2] * v])
  })
  if (o.ring) rings.push(rings[0])
  const eight = !o.round && rings[0].length === 8
  return skin(rings, { around: o.round ? 'soft' : 'crease', caps: o.ring ? [false, false] : o.caps, edge: eight ? (_, k) => k % 2 === 0 : undefined })
}
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
/** A smooth way through a few points (`n` steps between two). */
export function curve(points: V3[], n = 3): V3[] {
  const out: V3[] = []
  const at = (k: number) => points[Math.max(0, Math.min(points.length - 1, k))]
  for (let k = 0; k + 1 < points.length; k++)
    for (let s = 0; s < n; s++) {
      const t = s / n
      const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]
      out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)) as V3)
    }
  out.push(points[points.length - 1])
  return out
}
/** A rail along x whose edges go up and down and in and out: a crest, a scalloped apron, a slat bent for a back.
 *  `at(x)`: its bottom, top, back and front there. */
export function rail(xs: number[], at: (x: number) => [y0: number, y1: number, z0: number, z1: number], e = 0.005, caps: [boolean, boolean] = [true, true]): Shape {
  const rings = xs.map((x) => {
    const [y0, y1, z0, z1] = at(x)
    const k = Math.min(e, (y1 - y0) * 0.4, (z1 - z0) * 0.4)
    return ([[y0, z0 + k], [y0 + k, z0], [y1 - k, z0], [y1, z0 + k], [y1, z1 - k], [y1 - k, z1], [y0 + k, z1], [y0, z1 - k]] as P2[]).map(([y, z]): V3 => [x, y, z]) // prettier-ignore
  })
  return skin(rings, { around: 'crease', caps, edge: (_, k) => k % 2 === 0 })
}
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n)

/** A straight round bar. */
export function rod(a: V3, b: V3, r: number, o: { seg?: number; to?: number; caps?: [boolean, boolean] } = {}): Shape {
  const to = o.to ?? r
  const n = o.seg ?? 6
  const flat = Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2])
  return sweep([a, b], (i) => circle(i ? to : r, n), { up: flat ? [0, 0, 1] : [0, 1, 0], round: true, caps: o.caps })
}
/** A round bar bent through points. */
export const pipe = (points: V3[], r: number | number[], seg = 6, smooth = 1, caps: [boolean, boolean] = [true, true]) => tube(points, r, { seg, steps: smooth, caps }).fill([1, 1, 1], 0)
/** Turned on a lathe: [radius, height] from the bottom to the top. A share of the seat's worth of sides. */
export const turned = (profile: P2[], seg = 8) => {
  // (an end left open is closed)
  const [a, z] = [profile[0], profile[profile.length - 1]]
  const p = [...profile]
  if (a[0] > 0.0004) p.unshift([0, a[1]])
  if (z[0] > 0.0004) p.push([0, z[1]])
  return spin(p, seg).fill([1, 1, 1], 0)
}

// ───────────────────────────── outlines ─────────────────────────────

/** An outline that can be drawn in by an amount (the plan of a table top, x and z). */
export type Outline = (inset: number) => P2[]
export const squared =
  (hx: number, hz: number, r = 0, seg = 3): Outline =>
  (i) => {
    const [w, d] = [hx - i, hz - i]
    const k = Math.min(Math.max(0.002, r - i), w * 0.999, d * 0.999)
    if (r <= 0) return [[w, -d], [w, d], [-w, d], [-w, -d]] // prettier-ignore
    const out: P2[] = []
    for (const [q, [cx, cz]] of (
      [
        [w - k, d - k],
        [-w + k, d - k],
        [-w + k, -d + k],
        [w - k, -d + k],
      ] as P2[]
    ).entries())
      // prettier-ignore
      for (let s = 0; s <= seg; s++) {
        const a = (q + s / seg) * (Math.PI / 2)
        out.push([cx + Math.cos(a) * k, cz + Math.sin(a) * k])
      }
    return out
  }
export const oval =
  (hx: number, hz: number, n = 20): Outline =>
  (i) =>
    circle(hx - i, n, hz - i)
/** A slab sawn from a trunk: its long edges wander as the tree did. `wave(k)`: how far, by which point. */
export const sawn =
  (hx: number, hz: number, wave: (k: number) => number, n = 7): Outline =>
  (i) => {
    const out: P2[] = []
    for (let k = 0; k <= n; k++) out.push([hx - i - (2 * (hx - i) * k) / n, hz - i + wave(k)])
    for (let k = 0; k <= n; k++) out.push([-hx + i + (2 * (hx - i) * k) / n, -hz + i + wave(k + n + 1)])
    return out
  }

/** A board of any outline lying flat, up through a profile: how far it is drawn in, and the height there. Creased at each
 *  step of the profile unless `soft`. */
export function board(o: Outline, profile: P2[], opt: { soft?: boolean; edges?: number[]; caps?: [boolean, boolean] } = {}): Shape {
  const rings = profile.map(([i, y]) => o(i).map(([x, z]): V3 => [x, y, z]))
  return skin(rings, { along: opt.soft ? 'soft' : 'crease', around: rings[0].length === 4 ? 'crease' : 'soft', caps: opt.caps, edge: (b) => (opt.edges ?? []).includes(b) })
}
/** Stands a flat thing up: what faced up faces +z, what was at its back (−z) is on top. */
export const upright = (s: Shape) => s.place([0, 0, 0], [Math.PI / 2, 0, 0])

// ───────────────────────────── soft things ─────────────────────────────

const knots = (n: number, rim = 0.88) => (n < 3 ? [-1, 0, 1] : [-1, ...steps(-rim, rim, n - 2), 1])
export type PillowOptions = {
  nx?: number
  nz?: number
  /** how square its sides stand (2 a lens, 8 a box) */
  square?: number
  /** its corners: drawn in (a seat's) or pulled out (a thrown cushion's ears) */
  corner?: number
  /** how much its middle stands over its edges */
  crown?: number
  /** the under side as flat as this (1: as the upper) */
  under?: number
  /** pressed in or puffed up by position (−1 to 1 each way), metres; only the upper side */
  press?: (u: number, v: number) => number
  /** the second colour's places, by the grid's lines (stripes: i % 2) */
  mark?: (i: number, j: number) => boolean
  /** its marks are spots standing apart: cut through them, so they come out round */
  dots?: boolean
  rim?: number
}
/** A cushion round its middle, by half sizes: two skins sewn at a seam (marked, for its piping). */
export function pillow(hx: number, hy: number, hz: number, o: PillowOptions = {}): Shape {
  const s = new Shape()
  const [us, vs] = [knots(o.nx ?? 5, o.rim), knots(o.nz ?? 5, o.rim)]
  const p = o.square ?? 6
  const c = o.corner ?? 0.06
  const [n, m] = [us.length, vs.length]
  const h = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), p > 3 ? 0.42 : 0.6)
  const seam = new Map<number, number>()
  const side = (up: 1 | -1) => {
    const ids: number[] = []
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const [u, v] = [us[i], vs[j]]
        const rim = i === 0 || j === 0 || i === n - 1 || j === m - 1
        const key = j * n + i
        if (rim && up < 0) {
          ids.push(seam.get(key)!)
          continue
        }
        const x = hx * u * (1 - c * Math.pow(Math.abs(v), 6))
        const z = hz * v * (1 - c * Math.pow(Math.abs(u), 6) * Math.min(3, hx / hz))
        let y = hy * h(u) * h(v) * (1 + (o.crown ?? 0) * (1 - u * u) * (1 - v * v))
        if (up < 0) y *= -(o.under ?? 1)
        else if (!rim && o.press) y += o.press(u, v)
        const id = s.vertex(x, y, z, undefined, rim && !o.mark ? 1 : 0)
        if (o.mark?.(i, j)) s.m[id] = 1
        if (rim) seam.set(key, id)
        ids.push(id)
      }
    for (let j = 0; j + 1 < m; j++)
      for (let i = 0; i + 1 < n; i++) {
        const [a, b, d, e] = [ids[j * n + i], ids[j * n + i + 1], ids[(j + 1) * n + i + 1], ids[(j + 1) * n + i]]
        // (the cut across each square goes to the corner, so the four corners are alike)
        // (a pattern of squares: the cut keeps clear of its marks, so each is whole)
        const mk = (x: number, y: number) => (o.mark!(x, y) ? 1 : 0)
        const back = o.mark && mk(i, j) + mk(i + 1, j + 1) !== mk(i + 1, j) + mk(i, j + 1) ? mk(i, j) + mk(i + 1, j + 1) < mk(i + 1, j) + mk(i, j + 1) === !o.dots : i < (n - 1) / 2 === j < (m - 1) / 2
        const t = back ? [a, d, b, a, e, d] : [a, e, b, b, e, d]
        if (up > 0) s.i.push(...t)
        else for (let k = 0; k < 6; k += 3) s.i.push(t[k], t[k + 2], t[k + 1])
      }
  }
  side(1)
  side(-1)
  return s
}
/** A soft body with rounded edges (a sofa's arm, its base), between two corners. */
export const bolster = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.04, o: { seg?: number } = {}) => {
  const [hx, hy, hz] = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]
  const k = Math.min(r, hx * 0.95, hy * 0.95, hz * 0.95)
  const out = squared(hx, hz, k, o.seg ?? 3)
  const q = 0.29 * k
  return board(out, [[k, -hy], [q, -hy + q], [0, -hy + k], [0, hy - k], [q, hy - q], [k, hy]], { soft: true }).place([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]) // prettier-ignore
}

export type DrapeOptions = {
  nx?: number
  nz?: number
  /** how far its folds stand out */
  fold?: number
  /** puffed up by position (−1 to 1 each way) */
  puff?: (u: number, v: number) => number
  mark?: (i: number, j: number, hang: number) => boolean
  /** how low it hangs on each side (from `low` up to the top: 0 to 1): front +z, back −z, right, left */
  hang?: (u: number, v: number) => number
  round?: number
}
/** A cloth over something flat: lies on it and hangs down round it in folds. */
export function drape(hx: number, hz: number, top: number, low: number, o: DrapeOptions = {}): Shape {
  const s = new Shape()
  const nx = o.nx ?? 8
  const nz = o.nz ?? 8
  const r = o.round ?? 0.03
  const [us, vs] = [steps(-1, 1, nx), steps(-1, 1, nz)]
  const ids: number[] = []
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const rim = i === 0 || j === 0 || i === nx || j === nz
      const [u, v] = [us[i], vs[j]]
      const id = s.vertex(u * (hx - r * 0.4), top - (rim ? r * 0.3 : 0) + (rim ? 0 : (o.puff?.(u, v) ?? 0)), v * (hz - r * 0.4), undefined, 0)
      if (o.mark?.(i, j, 0)) s.m[id] = 1
      ids.push(id)
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [a, b, d, e] = [ids[j * (nx + 1) + i], ids[j * (nx + 1) + i + 1], ids[(j + 1) * (nx + 1) + i + 1], ids[(j + 1) * (nx + 1) + i]]
      if ((i + j) % 2) s.i.push(a, d, b, a, e, d)
      else s.i.push(a, e, b, b, e, d)
    }
  // round its edge, and down
  const round: [number, number][] = []
  for (let i = 0; i < nx; i++) round.push([i, 0])
  for (let j = 0; j < nz; j++) round.push([nx, j])
  for (let i = nx; i > 0; i--) round.push([i, nz])
  for (let j = nz; j > 0; j--) round.push([0, j])
  let last = round.map(([i, j]) => ids[j * (nx + 1) + i])
  const f = o.fold ?? 0.02
  for (const [q, share] of [0.12, 0.55, 1].entries()) {
    const row = round.map(([i, j], k) => {
      const [u, v] = [us[i], vs[j]]
      const [ox, oz] = [Math.abs(u) === 1 ? u : 0, Math.abs(v) === 1 ? v : 0]
      const corner = ox && oz ? 0.75 : 1
      const out = (q === 0 ? 0 : (k % 2 ? 1 : 0.06) * f * share) + r * 0.25
      const way = o.hang?.(u, v) ?? 1
      const id = s.vertex(u * hx + ox * out * corner, top - r - (top - r - low) * share * way, v * hz + oz * out * corner, undefined, q === 2 ? 1 : 0)
      if (o.mark?.(i, j, q + 1)) s.m[id] = 1
      return id
    })
    for (let k = 0; k < row.length; k++) {
      const j = (k + 1) % row.length
      s.i.push(last[k], last[j], row[j], last[k], row[j], row[k])
    }
    last = row
  }
  // closed underneath, where nobody looks
  const m = s.vertex(0, low + (top - low) * 0.5, 0)
  s.t[m] = 0
  for (let k = 0; k < last.length; k++) s.i.push(m, last[k], last[(k + 1) % last.length])
  return outwards(s)
}
/** A cloth hanging in folds from a rail, gathered as `wide(t)` says from its top (0) to its hem (1). About x 0, hanging
 *  from y1 to y0. */
export function hanging(hw: number, y0: number, y1: number, o: { folds?: number; deep?: number; rows?: number; wide?: (t: number) => number; shift?: (t: number) => number } = {}): Shape {
  const n = (o.folds ?? 5) * 2
  const deep = o.deep ?? 0.035
  const rows = o.rows ?? 5
  const rings = steps(0, 1, rows).map((t) => {
    const w = hw * (o.wide?.(t) ?? 1)
    const dx = o.shift?.(t) ?? 0
    const k = deep * (0.55 + 0.45 * t) * Math.min(1.25, 0.6 + 0.4 * (hw / Math.max(0.02, w)))
    const row: V3[] = []
    for (let i = 0; i <= n; i++) row.push([dx - w + (2 * w * i) / n, y1 + (y0 - y1) * t, (i % 2 ? 1 : -1) * k + 0.006])
    for (let i = n; i >= 0; i--) row.push([dx - w + (2 * w * i) / n, y1 + (y0 - y1) * t, (i % 2 ? 1 : -1) * k - 0.006])
    return row
  })
  const s = skin(rings, { caps: [false, false] })
  // (its top and its hem, closed fold by fold)
  for (const [r, up] of [
    [0, true],
    [rows, false],
  ] as const) {
    const v = rings[r].map((p) => s.vertex(...p, undefined, 0))
    for (let i = 0; i < n; i++) {
      const q = [v[i], v[i + 1], v[2 * n - i], v[2 * n + 1 - i]]
      if (up) s.i.push(q[0], q[1], q[2], q[0], q[2], q[3])
      else s.i.push(q[0], q[2], q[1], q[0], q[3], q[2])
    }
  }
  return s
}
/** A strip of cloth thrown over something: `path` in the y–z plane, `hw` half its width. */
export function thrown(path: P2[], hw: number, o: { nx?: number; thick?: number; wave?: (i: number, k: number) => number; mark?: (i: number, k: number) => boolean } = {}): Shape {
  const nx = o.nx ?? 5
  const t = o.thick ?? 0.012
  const s = new Shape()
  const n = path.length
  const rows: [number[], number[]][] = path.map(([y, z], k) => {
    const [a, b] = [path[Math.max(0, k - 1)], path[Math.min(n - 1, k + 1)]]
    const [ty, tz] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(ty, tz) || 1
    const [ny, nz] = [-tz / l, ty / l]
    const line = (lift: number, edge: number) =>
      steps(-1, 1, nx).map((u, i) => {
        const w = o.wave?.(i, k) ?? 0
        const id = s.vertex(u * hw * (1 + 0.3 * w), y + ny * (lift + w * t), z + nz * (lift + w * t), undefined, edge)
        if (o.mark?.(i, k)) s.m[id] = 1
        return id
      })
    return [line(t, k === 0 || k === n - 1 ? 1 : 0), line(0, 0)]
  })
  const quad = (a: number, b: number, c: number, d: number) => s.i.push(a, b, c, a, c, d)
  for (let k = 0; k + 1 < n; k++) {
    const [p, q] = [rows[k], rows[k + 1]]
    for (let i = 0; i < nx; i++) {
      quad(p[0][i], p[0][i + 1], q[0][i + 1], q[0][i])
      quad(p[1][i], q[1][i], q[1][i + 1], p[1][i + 1])
    }
    quad(p[0][0], q[0][0], q[1][0], p[1][0])
    quad(p[0][nx], p[1][nx], q[1][nx], q[0][nx])
  }
  for (let i = 0; i < nx; i++) {
    quad(rows[0][0][i], rows[0][1][i], rows[0][1][i + 1], rows[0][0][i + 1])
    quad(rows[n - 1][0][i], rows[n - 1][0][i + 1], rows[n - 1][1][i + 1], rows[n - 1][1][i])
  }
  return outwards(s)
}
/** Something flat laid on a surface, a hair over it (a vein in marble, a picture's shape): an outline in x and z. */
export function inlay(points: P2[], y: number): Shape {
  const s = new Shape()
  const v = points.map(([x, z]) => s.vertex(x, y, z, undefined, 0))
  for (let k = 1; k + 1 < v.length; k++) s.tri(v[0], v[k + 1], v[k])
  // (upwards, whichever way round it was drawn)
  const [a, b, c] = [points[0], points[1], points[2]]
  if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) for (let k = 0; k < s.i.length; k += 3) [s.i[k + 1], s.i[k + 2]] = [s.i[k + 2], s.i[k + 1]]
  return s
}
/** What of a shape lies on one side of a plane that stands along z: where nx·x + ny·y is no more than `most`. Its cut is left
 *  open, for something laid against it. */
export function cutOff(s: Shape, nx: number, ny: number, most: number): Shape {
  const out = new Shape()
  const over = (k: number) => nx * s.p[k * 3] + ny * s.p[k * 3 + 1] - most
  const kept = new Map<number, number>()
  const KEYS = ['c', 'c2'] as const
  const copy = (k: number) => {
    let v = kept.get(k)
    if (v === undefined) {
      kept.set(k, (v = out.vertex(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2], undefined, s.t[k])))
      for (const q of KEYS) for (let j = 0; j < 3; j++) out[q][v * 3 + j] = s[q][k * 3 + j]
      out.m[v] = s.m[k]
      out.s[v] = s.s[k]
    }
    return v
  }
  const between = (a: number, b: number) => {
    const t = over(a) / (over(a) - over(b))
    const mix = (l: number[], n: number, j: number) => l[a * n + j] + (l[b * n + j] - l[a * n + j]) * t
    const v = out.vertex(mix(s.p, 3, 0), mix(s.p, 3, 1), mix(s.p, 3, 2), undefined, mix(s.t, 1, 0))
    for (const q of KEYS) for (let j = 0; j < 3; j++) out[q][v * 3 + j] = mix(s[q], 3, j)
    out.m[v] = mix(s.m, 1, 0)
    out.s[v] = mix(s.s, 1, 0)
    return v
  }
  for (let t = 0; t < s.i.length; t += 3) {
    const l: number[] = []
    for (let j = 0; j < 3; j++) {
      const [a, b] = [s.i[t + j], s.i[t + ((j + 1) % 3)]]
      if (over(a) <= 0) l.push(copy(a))
      if (over(a) <= 0 !== over(b) <= 0) l.push(between(a, b))
    }
    for (let j = 1; j + 1 < l.length; j++) out.i.push(l[0], l[j], l[j + 1])
  }
  return out
}
