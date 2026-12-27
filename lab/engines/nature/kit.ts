import { mixRgb, noise3, rgb, Shape, smoothstep, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import { cluster, type Greens, type Lump } from '../../../src/models/trees'
import type { Dice } from '../base/dice'
import type { Value } from '../base/rows'

// What everything that grows is made of here: a pipe that may bend any way (a trunk, a root, a stalk), a mass of leaves,
// the small leaves that break its outline, and colours in three depths.

// ───────────────────────────── a few sums ─────────────────────────────

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const unit = (a: V3, or: V3 = [0, 1, 0]): V3 => {
  const l = len(a)
  return l < 1e-9 ? or : [a[0] / l, a[1] / l, a[2] / l]
}
export const lerp3 = mixRgb
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
/** Out from the middle, on the way at angle `a` round it (0: to +z). */
export const round = (a: number, r: number, y = 0): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]
export const GOLDEN = Math.PI * (3 - Math.sqrt(5))

// ───────────────────────────── colours ─────────────────────────────

export const hex = (v: Value | undefined): V3 => rgb(parseInt(String(v ?? '#888888').slice(1), 16))
export const tone = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k]
const lum = (c: V3) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722
/** A colour in three depths: in the shade it goes cooler and deeper, in the sun warmer and lighter. */
export function shades(c: V3, sun = 0.5): Greens {
  const l = lum(c)
  const green = clamp((c[1] - Math.max(c[0], c[2])) / (c[1] + 1e-3) + 0.5)
  const dark: V3 = [c[0] * 0.36, c[1] * 0.4 + l * 0.02, c[2] * 0.46 + l * 0.05]
  const up = 1.18 + sun * 0.72
  // (green leaves turn yellow in the light, petals whiter)
  const light: V3 = [c[0] * up + l * 0.3 * green, c[1] * up + l * 0.1, c[2] * up * (1 - 0.18 * green) + l * 0.25 * (1 - green)]
  return { dark, mid: c, light: light.map((x) => Math.min(0.95, x)) as V3 }
}
export const deep = (g: Greens, k: number): V3 => (k < 0.5 ? mixRgb(g.dark, g.mid, k * 2) : mixRgb(g.mid, g.light, k * 2 - 1))

// ───────────────────────────── materials ─────────────────────────────

/** Leaves: masses and single leaves in one part, seen from both sides; `turns`: the season turns them. */
export const leafMaterial = (turns: boolean): SculptMaterialOptions => ({
  roughness: 0.9,
  // (its fine relief breaks every large leaf and the heart of a crown into small ones)
  detail: { scale: 9, bump: 0.07, shade: 0.62 },
  doubleSided: true,
  leaf: true,
  ...(turns ? { foliage: true } : {}),
})
/** Thin things without a relief: grass, petals, fronds. */
export const thinMaterial = (turns = false): SculptMaterialOptions => ({ roughness: 0.85, doubleSided: true, leaf: true, ...(turns ? { foliage: true } : {}) })

// ───────────────────────────── a pipe ─────────────────────────────

export type PipeOptions = {
  seg?: number
  /** the radius' share at an angle round ring `i` */
  ring?: (i: number, a: number) => number
  /** its two ends: open (buried in something), closed flat with an edge, or drawn to a point */
  ends?: ['open' | 'flat' | 'point', 'open' | 'flat' | 'point']
  colour?: (at: V3, i: number, a: number) => V3
  /** its first ring lies level at this height (a stem that stands in the ground) */
  foot?: number
  /** a cut end's colour from its middle (0) to its edge (1) */
  cut?: (k: number) => V3
}
/** A round pipe along points, its rings carried along the way without a twist, however it turns. */
export function pipe(points: readonly V3[], radii: readonly number[], o: PipeOptions = {}): Shape {
  const s = new Shape()
  const seg = o.seg ?? 6
  const n = points.length
  const [e0, e1] = o.ends ?? ['open', 'point']
  const way = (i: number) => unit(sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]))
  let t = way(0)
  let side = unit(Math.abs(t[1]) > 0.8 ? cross([0, 0, 1], t) : cross([0, 1, 0], t), [1, 0, 0])
  const first: number[] = []
  const rings: V3[][] = []
  for (let i = 0; i < n; i++) {
    t = way(i)
    side = unit(add(side, t, -dot(side, t)), side)
    const up = cross(t, side)
    const p = points[i]
    first.push(s.count)
    if ((i === n - 1 && e1 === 'point') || (i === 0 && e0 === 'point')) {
      s.vertex(...p, o.colour?.(p, i, 0), 0)
      rings.push([])
      continue
    }
    const ring: V3[] = []
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2
      const r = radii[i] * (o.ring?.(i, a) ?? 1)
      const q = add(add(p, side, Math.cos(a) * r), up, Math.sin(a) * r)
      if (i === 0 && o.foot !== undefined) q[1] = o.foot
      ring.push(q)
      s.vertex(...q, o.colour?.(q, i, a), 0)
    }
    rings.push(ring)
  }
  for (let i = 0; i + 1 < n; i++)
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg
      const [a, b] = [first[i], first[i + 1]]
      if (!rings[i].length) s.tri(a, b + j, b + k)
      else if (!rings[i + 1].length) s.tri(a + k, a + j, b)
      else {
        s.tri(a + k, a + j, b + k)
        s.tri(a + j, b + j, b + k)
      }
    }
  const cap = (i: number, out: boolean) => {
    const c = (k: number) => o.cut?.(k) ?? ([0.6, 0.45, 0.28] as V3)
    const m = s.vertex(...points[i], c(0), 0)
    s.s[m] = 0
    const e = rings[i].map((q) => {
      const v = s.vertex(...q, c(1), 0)
      s.s[v] = 0
      return v
    })
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg
      if (out) s.tri(m, e[k], e[j])
      else s.tri(m, e[j], e[k])
    }
  }
  if (e0 === 'flat') cap(0, false)
  if (e1 === 'flat') cap(n - 1, true)
  return s
}
/** Points on a bent line: from `a` over `b` to `c`, `n` steps (both ends in). */
export const bent = (a: V3, b: V3, c: V3, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t]
    return [a[0] * p + b[0] * q + c[0] * r, a[1] * p + b[1] * q + c[1] * r, a[2] * p + b[2] * q + c[2] * r]
  })
/** Nothing deeper in the ground than this. */
export const atGround = (s: Shape, y = -0.02) => s.warp((a, b, c) => [a, Math.max(b, y), c])

// ───────────────────────────── a mass of leaves ─────────────────────────────

export type Mass = { c: V3; r: V3; /** how far it is turned about y */ turn: number; lumps: Lump[]; /** its own place between the crown's two colours */ hue: number }
/** Lumps in a ball of radius 1: one in the middle, others round it and over it. */
export function lumps(d: Dice, n: number, wild: number): Lump[] {
  const out: Lump[] = [{ c: [0, 0, 0], r: 0.7 }]
  const turn = d() * 6
  for (let i = 0; i < n; i++) {
    const a = turn + i * GOLDEN + d.bell() * 0.3 * wild
    const y = n === 1 ? 0.4 : 0.75 - 1.2 * (i / (n - 1))
    const r = 0.46 + d.bell() * 0.13 * (0.4 + wild)
    const out_ = 1.02 - r + d.bell() * 0.1 * wild
    const h = Math.sqrt(Math.max(0, 1 - y * y))
    out.push({ c: [Math.sin(a) * h * out_, y * out_ * 0.95, Math.cos(a) * h * out_], r })
  }
  return out
}
const into = (m: Mass, p: V3): V3 => {
  const [x, y, z] = sub(p, m.c)
  const [c, s] = [Math.cos(m.turn), Math.sin(m.turn)]
  return [(x * c - z * s) / m.r[0], y / m.r[1], (x * s + z * c) / m.r[2]]
}
const inMass = (m: Mass, p: V3, k: number) => {
  const q = into(m, p)
  return m.lumps.some((l) => len(sub(q, l.c)) < l.r * k)
}
/** Is this place inside any of them (`k`: how deep)? */
export const inAny = (all: readonly Mass[], p: V3, k = 1, but?: Mass) => all.some((m) => m !== but && inMass(m, p, k))

export type Skin = { shape: Shape; /** how light each vertex is (0 deep, 1 in the sun) */ sun: number[]; hue: number[]; /** whose mass it is */ of: number[] }
/** Masses as one skin: what lies inside another is left out. `cut`: how finely (2: 80 triangles a mass, 3: 180). */
export function skins(all: readonly Mass[], o: { cut: number; bottom: number; top: number; rough: number; seed: number; flat?: number }): Skin {
  const shape = new Shape()
  const sun: number[] = []
  const hue: number[] = []
  const of: number[] = []
  for (const [k, m] of all.entries()) {
    const c = cluster(o.cut, [0, 0, 0], [1, 1, 1], m.lumps, 0.07)
    c.shape.displace((x, y, z) => o.rough * 0.5 * (noise3(x * 2.7 + k * 3, y * 2.7, z * 2.7, o.seed) - 0.5))
    // (the underside flatter: leaves hang on boughs, they are no balloon)
    const press = o.flat ?? 0.5
    c.shape.warp((x, y, z) => [x, y < -0.25 ? -0.25 + (y + 0.25) * (1 - press) : y, z])
    c.shape.place(m.c, [0, m.turn, 0], m.r)
    const s = c.shape
    const at = (i: number): V3 => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]]
    // (a coarse skin is dropped only where it is well inside the next: the two must still cross)
    const under = Array.from({ length: s.count }, (_, i) => inAny(all, at(i), o.cut < 2 ? 0.5 : 0.88, m))
    const to = new Map<number, number>()
    const keep = (i: number) => {
      let j = to.get(i)
      if (j === undefined) {
        const p = at(i)
        to.set(i, (j = shape.vertex(...p, [1, 1, 1], 0)))
        const up = smoothstep(o.bottom, o.top, p[1])
        const own = smoothstep(-0.75, 0.95, c.lit[i])
        sun.push(clamp(0.04 + 0.42 * up + 0.5 * own - 0.26 * c.crease[i] + (noise3(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7, o.seed + 5) - 0.5) * 0.24))
        hue.push(m.hue)
        of.push(k)
        shape.m[j] = clamp(0.6 * c.crease[i] + 0.55 * (1 - smoothstep(-0.4, 0.25, c.lit[i])))
      }
      return j
    }
    // (what is left of a mass almost swallowed by the next, a scale or two on their own, goes too)
    const faces: number[] = []
    for (let i = 0; i < s.i.length; i += 3) if (!(under[s.i[i]] && under[s.i[i + 1]] && under[s.i[i + 2]])) faces.push(i)
    const root = Array.from({ length: s.count }, (_, i) => i)
    const top = (i: number): number => (root[i] === i ? i : (root[i] = top(root[i])))
    for (const i of faces) for (const j of [1, 2]) root[top(s.i[i + j])] = top(s.i[i])
    const many = new Map<number, number>()
    for (const i of faces) many.set(top(s.i[i]), (many.get(top(s.i[i])) ?? 0) + 1)
    for (const i of faces) if (many.get(top(s.i[i]))! > 5) shape.tri(keep(s.i[i]), keep(s.i[i + 1]), keep(s.i[i + 2]))
  }
  return { shape, sun, hue, of }
}
/** Colours a skin: deep in its creases and underneath, light on top; two colours mixed mass by mass. */
export function paintSkin(k: Skin, one: Greens, two: Greens, mixed: number) {
  const { shape: s, sun, hue } = k
  for (let i = 0; i < s.count; i++) {
    const h = clamp(hue[i] * mixed * 2 - (1 - mixed) * 0.3)
    const c = mixRgb(deep(one, sun[i]), deep(two, sun[i]), h)
    for (let j = 0; j < 3; j++) {
      s.c[i * 3 + j] = c[j]
      s.c2[i * 3 + j] = c[j] * 0.78
    }
  }
}

// ───────────────────────────── single leaves ─────────────────────────────

export type LeafKind = 'oval' | 'long' | 'needle' | 'star' | 'round'
export type LeafLook = { kind: LeafKind; size: number; /** down they hang (1) or any way (0) */ hang: number; /** how far they stand off */ lift: number }
/** One leaf out of a surface at `p` (its outside to `n`), its tip along `t`. */
export function leafOn(s: Shape, p: V3, n: V3, t: V3, look: LeafLook, size: number, foot: V3, tip: V3) {
  const b = cross(n, t)
  const at = (along: number, side: number, up: number): V3 => add(add(add(p, t, along * size), b, side * size), n, up * size)
  const L = look.lift
  const v = (q: V3, c: V3) => s.vertex(...q, c, 0)
  const mid = lerp3(foot, tip, 0.5)
  if (look.kind === 'needle') {
    // three thin needles from one place
    for (const k of [-0.55, 0, 0.55]) {
      const e = at(Math.cos(k), Math.sin(k), L * (k ? 0.8 : 1.25))
      s.tri(v(at(-0.03, 0.12 + k * 0.12, -0.05), foot), v(at(-0.03, -0.12 + k * 0.12, -0.05), foot), v(e, tip))
    }
    return
  }
  if (look.kind === 'star') {
    // a leaf of three points
    const a = v(at(-0.02, 0, -0.035), foot)
    const [l, r, e] = [v(at(0.42, -0.62, L * 0.5), tip), v(at(0.42, 0.62, L * 0.5), tip), v(at(1, 0, L), tip)]
    const [x, y] = [v(at(0.3, -0.2, L * 0.35), mid), v(at(0.3, 0.2, L * 0.35), mid)]
    s.tri(a, y, r)
    s.tri(a, x, y)
    s.tri(a, l, x)
    s.tri(x, e, y)
    return
  }
  if (look.kind === 'round') {
    // five corners: broad at its tip
    const a = v(at(-0.02, 0, -0.035), foot)
    const [l, r] = [v(at(0.42, -0.42, L * 0.45), mid), v(at(0.42, 0.42, L * 0.45), mid)]
    const [m, e] = [v(at(0.9, -0.24, L * 0.95), tip), v(at(0.9, 0.24, L * 0.95), tip)]
    s.tri(a, l, m)
    s.tri(a, m, e)
    s.tri(a, e, r)
    return
  }
  const [wide, where] = look.kind === 'long' ? [0.17, 0.42] : [0.34, 0.42]
  // (its foot just under the skin it stands on, so it holds to it however that bends)
  const a = v(at(-0.02, 0, -0.035), foot)
  const l = v(at(where, -wide, L * 0.45), mid)
  const r = v(at(where, wide, L * 0.45), mid)
  const e = v(at(look.kind === 'long' ? 1.35 : 0.98, 0, L), tip)
  s.tri(a, e, r)
  s.tri(a, l, e)
}
export const leafTris = (k: LeafKind) => ({ needle: 3, star: 4, round: 3, oval: 2, long: 2 })[k]
/** `n` leaves standing out of a skin: they break its edge against the sky and its smooth faces from near. */
export function fringe(k: Skin, n: number, look: LeafLook, one: Greens, two: Greens, mixed: number, d: Dice, all: readonly Mass[] = []): Shape {
  const out = new Shape()
  const s = k.shape
  const at = (i: number): V3 => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]]
  const area: number[] = []
  let total = 0
  for (let i = 0; i < s.i.length; i += 3) {
    const [a, b, c] = [at(s.i[i]), at(s.i[i + 1]), at(s.i[i + 2])]
    total += len(cross(sub(b, a), sub(c, a)))
    area.push(total)
  }
  if (!total) return out
  let i = 0
  let again = false
  // (spread evenly: one in each equal share of the skin)
  for (let q = 0; q < n; q++) {
    const want = (again ? d() : (q + d()) / n) * total
    i = 0
    let hi = area.length - 1
    while (i < hi) {
      const m = (i + hi) >> 1
      if (area[m] < want) i = m + 1
      else hi = m
    }
    const [x, y, z] = [s.i[i * 3], s.i[i * 3 + 1], s.i[i * 3 + 2]]
    const [a, b, c] = [at(x), at(y), at(z)]
    let [u, w] = [d(), d()]
    if (u + w > 1) [u, w] = [1 - u, 1 - w]
    // (not on its very edge: the next one may be hidden, and not there)
    ;[u, w] = [0.07 + 0.79 * u, 0.07 + 0.79 * w]
    const p = add(add(a, sub(b, a), u), sub(c, a), w)
    // (where one mass runs into the next no leaf is seen: two tries at most, so a crown keeps its count)
    if (!again && all.length && inAny(all, p, 0.96, all[k.of[x]])) {
      again = true
      q--
      continue
    }
    again = false
    const nor = unit(cross(sub(b, a), sub(c, a)))
    const any: V3 = [d() * 2 - 1, d() * 2 - 1 - look.hang * 2.2, d() * 2 - 1]
    const t = unit(add(any, nor, -dot(any, nor)), [1, 0, 0])
    const light = clamp(k.sun[x] * (1 - u - w) + k.sun[y] * u + k.sun[z] * w + 0.05 + d.bell() * 0.17)
    const h = clamp(k.hue[x] * mixed * 2 - (1 - mixed) * 0.3 + d.bell() * 0.35 * mixed)
    const col = (g: number) => mixRgb(deep(one, clamp(g)), deep(two, clamp(g)), h)
    leafOn(out, p, nor, t, look, look.size * (0.75 + d() * 0.5), col(light - 0.08), col(light + 0.2))
  }
  return out
}
/** A small ball (a berry, an apple): round for its few triangles, its top lighter. */
export function ball(at: V3, r: number | V3, c: V3, seg = 6, rings = 4, top = 1.25): Shape {
  const s = new Shape()
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r
  const rows: number[][] = []
  for (let i = 0; i <= rings; i++) {
    const t = (i / rings) * Math.PI
    const k = i === 0 || i === rings ? 1 : seg
    rows.push(
      Array.from({ length: k }, (_, j) => {
        const a = ((j + (i % 2) * 0.5) / seg) * Math.PI * 2
        const y = Math.cos(t)
        return s.vertex(at[0] + Math.sin(a) * Math.sin(t) * rx, at[1] + y * ry, at[2] + Math.cos(a) * Math.sin(t) * rz, tone(c, 0.72 + (top - 0.72) * (y * 0.5 + 0.5)), 0)
      }),
    )
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const n = (j + 1) % seg
      const [a, b] = [rows[i], rows[i + 1]]
      if (a.length === 1) s.tri(a[0], b[j], b[n])
      else if (b.length === 1) s.tri(a[j], b[0], a[n])
      else if (i % 2) {
        // (the rows stand half a step from each other)
        s.tri(a[j], b[n], a[n])
        s.tri(a[j], b[j], b[n])
      } else {
        s.tri(a[j], b[j], a[n])
        s.tri(a[n], b[j], b[n])
      }
    }
  return s
}
/** Bounds of a few shapes: half its width and depth from the origin, and its height. */
export function sizeOf(...shapes: Shape[]): V3 {
  let [x, y, z] = [0.02, 0.02, 0.02]
  for (const s of shapes)
    for (let i = 0; i < s.p.length; i += 3) {
      x = Math.max(x, Math.abs(s.p[i]))
      y = Math.max(y, s.p[i + 1])
      z = Math.max(z, Math.abs(s.p[i + 2]))
    }
  return [x, y, z]
}
