import { merge, mixRgb, noise3, Shape, smoothstep, type V3 } from '../../../src/lib/sculpt'
import type { Greens } from '../../../src/models/trees'
import type { Dice } from '../base/dice'
import { add, clamp, cross, deep, dot, inAny, len, skins, sub, unit, type LeafKind, type Mass, type Skin } from './kit'

// A crown of leaves. A mass of it is a small dark heart (what one sees between the leaves) and sprigs standing out of the
// heart: a rib with leaves on both its sides, a triangle a leaf, so its outline against the sky is leaves and not a ball.
// How long a sprig is follows from how many there are, so a crown is as full with a hundred of them as with four hundred.

/** A tree in flower has small bunches of petals for its sprigs. */
export type SprigKind = LeafKind | 'petals'
export type SprigLook = {
  kind: SprigKind
  /** its length */ long: number
  /** how far down it hangs (0 to 1) */ hang: number
  /** how far it stands off its heart (0 lies on it, 1 straight out) */ out: number
}
/** Triangles in one sprig of each leaf. */
export const sprigTris = (k: SprigKind) => ({ needle: 3, star: 6, round: 6, oval: 6, long: 6, petals: 5 })[k]
/** The part of its length by itself that a sprig covers. */
const COVERS: Record<SprigKind, number> = { needle: 0.16, star: 0.4, round: 0.42, oval: 0.4, long: 0.3, petals: 0.62 }
/** How its leaves stand: how far out to the side and how far ahead, and how much narrower they get to its tip. */
const LEAVES: Record<'oval' | 'star' | 'long', { pairs: number; side: number; ahead: number; less: number }> = {
  oval: { pairs: 3, side: 0.42, ahead: 0.16, less: 0.3 },
  star: { pairs: 3, side: 0.52, ahead: 0.2, less: 0.45 },
  long: { pairs: 3, side: 0.3, ahead: 0.32, less: 0.25 },
}
/** One sprig out of `p`, along `t`, its leaves spread to `b`: `col` its colour from its foot (0) to its tips (1). */
export function sprig(s: Shape, p: V3, t: V3, b: V3, up: V3, look: SprigLook, l: number, col: (k: number) => V3, bend = 0, plain = false) {
  if (look.kind === 'needle') {
    // three needles out of one foot
    const w = l * 0.055
    const [f, g] = [s.vertex(...add(p, b, -w), col(0), 0), s.vertex(...add(p, b, w), col(0), 0)]
    for (const [k, r] of [[-0.36, 0.86], [0, 1], [0.36, 0.86]]) s.tri(f, g, s.vertex(...add(add(add(p, t, l * r), b, l * k * r), up, l * (0.12 - bend * 0.4)), col(1), 0)) // prettier-ignore
    return
  }
  const at = (k: number, side: number, lift = 0): V3 => add(add(add(p, t, k * l), b, side * l), up, (lift - bend * k * k) * l)
  const v = (q: V3, c: number) => s.vertex(...q, col(c), 0)
  const foot = v(p, 0)
  if (plain) {
    // from far a whole sprig is one kite
    const [x, y, e] = [v(at(0.5, -0.34, 0.03), 0.6), v(at(0.42, 0.34, 0.03), 0.6), v(at(1, 0, 0.05), 1)]
    s.tri(foot, x, e)
    s.tri(foot, e, y)
    return
  }
  if (look.kind === 'round') {
    // three broad leaves out of one place
    for (const [a, w, r] of [
      [-0.95, 0.26, 0.8],
      [0.95, 0.26, 0.8],
      [0, 0.29, 1],
    ]) {
      // prettier-ignore
      const [c, z] = [Math.cos(a), Math.sin(a)]
      const q = (along: number, side: number, lift: number) => at((along * c - side * z) * r, (along * z + side * c) * r, lift)
      const [x, y] = [v(q(0.62, -w, 0.1), 0.55), v(q(0.62, w, 0.1), 0.55)]
      const e = v(q(1, 0, 0.02), 1)
      s.tri(foot, x, e)
      s.tri(foot, e, y)
    }
    return
  }
  if (look.kind === 'petals') {
    // five petals round their middle, which stands a little out: no two alike
    const c = v(at(0.42, 0, 0.12), 0.35)
    s.tri(foot, v(at(0.3, -0.3, 0.04), 0.6), c)
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 1.4
      const r = 0.48 + 0.16 * Math.sin(i * 2.7 + p[0] * 40)
      s.tri(c, v(at(0.42 + Math.cos(a - 0.5) * r, Math.sin(a - 0.5) * r, 0.02), 0.7), v(at(0.42 + Math.cos(a + 0.5) * r, Math.sin(a + 0.5) * r, 0.06), 1))
    }
    return
  }
  const o = LEAVES[look.kind]
  let last = foot
  for (let i = 0; i < o.pairs; i++) {
    const k = (i + 1) / o.pairs
    const next = v(at(i === o.pairs - 1 ? 1 : k * 0.86, 0, 0.05), i === o.pairs - 1 ? 1 : 0.2 + 0.4 * k)
    const w = o.side * (1 - o.less * k) * (i === 0 ? 0.85 : 1)
    const z = k * 0.86 - 0.12 + o.ahead * (1 - 0.4 * k)
    const [x, y] = [v(at(z, -w, -0.02), 0.55 + 0.35 * k), v(at(z + 0.06, w, -0.02), 0.55 + 0.35 * k)]
    s.tri(last, x, next)
    s.tri(last, next, y)
    last = next
  }
}

/** Snow is not white all through: a little blue in it. */
export const SNOW: V3 = [0.86, 0.9, 0.96]
/** What a fruit or a flower out among the sprigs hangs on: one thin triangle from the heart to it. */
export function stalk(s: Shape, from: V3, to: V3, w: number, c: V3) {
  const side = unit(cross(sub(to, from), [0.3, 1, 0.2]), [1, 0, 0])
  const [a, b, e, f] = [s.vertex(...add(from, side, -w), c, 0), s.vertex(...add(from, side, w), c, 0), s.vertex(...add(to, side, -w * 0.6), c, 0), s.vertex(...add(to, side, w * 0.6), c, 0)]
  s.tri(a, b, e)
  s.tri(b, f, e)
}
export type Canopy = { shape: Shape; heart: Skin; /** how long its sprigs are */ long: number }
/** Masses as leaves. `tris`: what all of it may have. */
export function canopy(
  all: readonly Mass[],
  o: {
    tris: number
    kind: SprigKind
    leaf: number
    hang: number
    /** how full: 1 hides its heart */ full: number
    bottom: number
    top: number
    wild: number
    seed: number
    flat: number
    /** how flat its masses are */ plate: number
    one: Greens
    two: Greens
    mixed: number
    d: Dice
    snow?: number
    /** made to be seen from far */ far?: boolean
  },
  /** how large its hearts are (asked again, larger, where its leaves would have had to be huge to hide them) */
  big?: number,
): Canopy {
  const { d, one, two, mixed } = o
  // (few triangles, for whoever stands far: larger hearts and plain sprigs, so it is as full and as wide as it is near)
  const plain = !!o.far
  const k = big ?? (plain ? 0.82 - 0.06 * clamp((o.tris - 300) / 650) : 0.7)
  const heart = skins(
    all.map((m) => ({ ...m, r: [m.r[0] * k, m.r[1] * k * 0.95, m.r[2] * k] as V3 })),
    { cut: all.length > 4 || o.tris < 900 ? 1 : 2, bottom: o.bottom, top: o.top, rough: 0.3 + 0.3 * o.wild, seed: o.seed, flat: o.flat },
  )
  const s = heart.shape
  // (what would be in the ground is pressed flat on it before anything grows out of it)
  if (o.bottom === 0) for (let i = 1; i < s.p.length; i += 3) s.p[i] = Math.max(s.p[i], 0)
  const at = (i: number): V3 => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]]
  const colour = (g: number, h: number) => mixRgb(deep(one, clamp(g)), deep(two, clamp(g)), clamp(h))
  const hueOf = (i: number) => heart.hue[i] * mixed * 2 - (1 - mixed) * 0.3
  for (let i = 0; i < s.count; i++) {
    let c = colour((big ? 0.16 : 0.08) + heart.sun[i] * (big ? 0.62 : 0.5), hueOf(i))
    if (o.snow) c = mixRgb(c, SNOW, o.snow * 0.9 * smoothstep(0.35, 0.75, heart.sun[i]))
    for (let j = 0; j < 3; j++) [s.c[i * 3 + j], s.c2[i * 3 + j]] = [c[j], c[j] * 0.8]
  }
  // each face's share of the sprigs: its size, fewer underneath and few where the next mass covers it
  const face: { a: V3; b: V3; c: V3; n: V3; i: number }[] = []
  const share: number[] = []
  let total = 0
  let area = 0
  for (let i = 0; i < s.i.length; i += 3) {
    const [a, b, c] = [at(s.i[i]), at(s.i[i + 1]), at(s.i[i + 2])]
    const x = cross(sub(b, a), sub(c, a))
    const n = unit(x)
    const mid: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
    const own = heart.of[s.i[i]]
    const hid = inAny(all, mid, 0.8, all[own]) ? 0.12 : 1
    const w = (len(x) / 2) * hid * (n[1] < -0.3 ? 0.65 : n[1] > 0.3 ? 1.35 : 1)
    area += w
    total += w
    share.push(total)
    face.push({ a, b, c, n, i: s.i[i] })
  }
  const needles = o.kind === 'needle'
  const many = Math.max(plain ? all.length * 5 : 6, Math.floor((o.tris - s.triangles()) / (plain && !needles ? 2 : sprigTris(o.kind))))
  const wish = Math.sqrt((o.full * (plain ? 0.8 : 1) * area * 1.6) / (many * (plain && !needles ? 0.34 : COVERS[o.kind]))) * (o.leaf / 0.045) ** 0.3
  // (one kite as long as an arm is a leaf no more: past that the heart is seen between them, larger and as light as they are)
  const most = needles ? 9 : plain ? 0.8 : 1.15
  if (big === undefined && wish > most * 1.1) return canopy(all, o, k + (0.88 - k) * clamp(wish / most - 1))
  const long = clamp(wish, 0.05, Math.min(most, Math.max(...all.map((m) => m.r[0])) * (plain ? 0.62 : o.kind === 'long' ? 0.72 : 0.95)))
  const look: SprigLook = { kind: o.kind, long, hang: o.hang, out: 0.6 }
  const leaves = new Shape()
  for (let q = 0; q < many; q++) {
    const want = ((q + d()) / many) * total
    let [lo, hi] = [0, share.length - 1]
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (share[m] < want) lo = m + 1
      else hi = m
    }
    const f = face[lo]
    let [u, w] = [d(), d()]
    if (u + w > 1) [u, w] = [1 - u, 1 - w]
    ;[u, w] = [0.06 + 0.82 * u, 0.06 + 0.82 * w]
    const p = add(add(f.a, sub(f.b, f.a), u), sub(f.c, f.a), w)
    const m = all[heart.of[f.i]]
    // out from its mass' middle as much as from the face: a coarse heart gives a round crown
    const n = unit(add(f.n, unit([(p[0] - m.c[0]) / m.r[0], (p[1] - m.c[1]) / m.r[1], (p[2] - m.c[2]) / m.r[2]]), 1))
    const any: V3 = [d() * 2 - 1, d() * 2 - 1, d() * 2 - 1]
    const lie = unit(add(any, n, -dot(any, n)), [1, 0, 0])
    const t0 = unit(add(add(lie, n, look.out * d.in(0.7, 1.7)), [0, -1, 0], o.hang * 1.1))
    // (a flat plate's sprigs lie as it does)
    const t = unit([t0[0], t0[1] * (1 - 0.75 * o.plate), t0[2]])
    const b = unit(cross(n, t), [1, 0, 0])
    const up = cross(t, b)
    // light on its tops, dark underneath: by where it is on its mass, and its mass in the crown
    const high = clamp(((p[1] - m.c[1]) / m.r[1] / k + 1) / 2)
    const tall = smoothstep(o.bottom, o.top, p[1])
    const g = 0.1 + 0.5 * smoothstep(0.1, 0.95, high) + 0.3 * tall + d.bell() * 0.13 + (noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3, o.seed + 5) - 0.5) * 0.2
    const h = hueOf(f.i) + d.bell() * 0.3 * mixed
    const white = o.snow ? o.snow * smoothstep(0.42, 0.72, high + d.bell() * 0.2) : 0
    sprig(
      leaves,
      add(p, f.n, -0.002),
      t,
      b,
      up,
      look,
      long * d.in(0.7, 1.25),
      (u) => (white ? mixRgb(colour(g, h), SNOW, white * (0.45 + 0.55 * u)) : colour(g - 0.16 + 0.34 * u, h)),
      0.18 + o.hang * 0.3,
      plain,
    )
  }
  return { shape: merge(s, leaves), heart, long }
}
