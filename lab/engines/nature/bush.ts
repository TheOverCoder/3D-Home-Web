import { merge, mixRgb, noise3, rgb, Shape, smoothstep, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { canopy, SNOW, stalk } from './crown'
import { inSeason } from './seasons'
import {
  add,
  atGround,
  ball,
  clamp,
  cross,
  deep,
  fringe,
  GOLDEN,
  hex,
  inAny,
  leafMaterial,
  leafTris,
  lumps,
  paintSkin,
  pipe,
  round,
  shades,
  sizeOf,
  skins,
  thinMaterial,
  tone,
  unit,
  type LeafKind,
  type Mass,
  type Skin,
} from './kit'

// Bushes: a mound of leafy masses on the ground, an open one on its stems, a clipped ball, cone or block, balls on a stem,
// and a cushion of flowering spikes (lavender, rosemary). What blooms or ripens on them stands on the outside.

type Tones = ReturnType<typeof shades>
const num = (v: Values, k: string) => v[k] as number

/** A place on the outside of a skin that no other mass covers. */
export function outside(k: Skin, masses: readonly Mass[], d: Dice, up = -0.3): { p: V3; n: V3 } {
  const s = k.shape
  const at = (i: number): V3 => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]]
  let last: { p: V3; n: V3 } = { p: [0, 0, 0], n: [0, 1, 0] }
  for (let q = 0; q < 14; q++) {
    const i = Math.floor(d() * (s.i.length / 3)) * 3
    const [a, b, c] = [at(s.i[i]), at(s.i[i + 1]), at(s.i[i + 2])]
    let [u, w] = [d(), d()]
    if (u + w > 1) [u, w] = [1 - u, 1 - w]
    const e: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const f: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    last = { p: add(add(a, e, u), f, w), n: unit(cross(e, f)) }
    if (last.n[1] > up && last.p[1] > 0.05 && !inAny(masses, last.p, 0.97, masses[k.of[s.i[i]]])) return last
  }
  return last
}
/** A little open flower facing out along `n`: petals round a heart. */
export function smallFlower(s: Shape, at: V3, n: V3, r: number, petals: number, g: Tones, heart: V3, turn: number) {
  const side = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n))
  const up = cross(n, side)
  const pt = (a: number, k: number, lift: number): V3 => add(add(add(at, side, Math.cos(a) * k * r), up, Math.sin(a) * k * r), n, lift * r)
  const mid = s.vertex(...add(at, n, -r * 0.2), heart, 0)
  for (let k = 0; k < petals; k++) {
    const a = turn + (k / petals) * Math.PI * 2
    const w = (Math.PI / petals) * 0.95
    const [l, e, q] = [s.vertex(...pt(a - w, 0.72, 0.28), g.mid, 0), s.vertex(...pt(a, 1, 0.42), g.light, 0), s.vertex(...pt(a + w, 0.72, 0.28), g.mid, 0)]
    s.tri(mid, l, e)
    s.tri(mid, e, q)
  }
}
/** A rose: petals wrapped round each other, the outer ones open. */
export function rose(s: Shape, at: V3, n: V3, r: number, g: Tones, turn: number, rows = 3) {
  const side = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n))
  const up = cross(n, side)
  const pt = (a: number, k: number, lift: number): V3 => add(add(add(at, side, Math.cos(a) * k * r), up, Math.sin(a) * k * r), n, lift * r)
  for (let row = 0; row < rows; row++) {
    const k = row / Math.max(1, rows - 1)
    const many = 3 + row
    for (let i = 0; i < many; i++) {
      const a = turn + row * 0.9 + (i / many) * Math.PI * 2
      const w = (Math.PI / many) * 1.25
      const [out, high] = [0.34 + 0.66 * k, 0.86 - 0.42 * k]
      const c = mixRgb(g.dark, g.mid, 0.35 + 0.6 * k)
      const a0 = s.vertex(...pt(a + Math.PI, 0.1, -0.3), tone(c, 0.7), 0)
      const [l, q] = [s.vertex(...pt(a - w, out * 0.9, high * 0.82), c, 0), s.vertex(...pt(a + w, out * 0.9, high * 0.82), c, 0)]
      const e = s.vertex(...pt(a, out * 1.15, high), mixRgb(c, g.light, 0.55), 0)
      s.tri(a0, l, e)
      s.tri(a0, e, q)
    }
  }
}

/** A stalk with a flowering spike: a thin stem and kites up it. */
export function spike(s: Shape, foot: V3, top: V3, bend: V3, r: number, from: number, g: Tones, stem: V3, n: number, d: Dice) {
  const at = (t: number): V3 => add(add([foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t], bend, Math.sin(Math.PI * t) * 0.5), [0, 0, 0])
  const w = d() * 3
  const side = round(w, r * 0.22)
  const [a, b] = [s.vertex(...add(foot, side), tone(stem, 0.8), 0), s.vertex(...add(foot, side, -1), tone(stem, 0.8), 0)]
  const m = at(0.5)
  const [p, q] = [s.vertex(...add(m, side, 0.8), stem, 0), s.vertex(...add(m, side, -0.8), stem, 0)]
  const e = s.vertex(...at(1), stem, 0)
  s.tri(a, b, p)
  s.tri(b, q, p)
  s.tri(p, q, e)
  for (let i = 0; i < n; i++) {
    const t = from + (1 - from) * (i / n)
    const c = at(t)
    const up = at(Math.min(1.12, t + ((1 - from) / n) * 1.7))
    const wide = r * (1 - 0.5 * (i / n))
    const x = round(w + i * 1.9, wide)
    const col = deep(g, 0.35 + 0.5 * (i / n) + d() * 0.2)
    const mid: V3 = [(c[0] + up[0]) / 2, c[1] * 0.6 + up[1] * 0.4, (c[2] + up[2]) / 2]
    const [v0, v1, v2, v3] = [s.vertex(...c, tone(col, 0.7), 0), s.vertex(...add(mid, x), col, 0), s.vertex(...up, tone(col, 1.25), 0), s.vertex(...add(mid, x, -1), col, 0)]
    s.tri(v0, v1, v2)
    s.tri(v0, v2, v3)
  }
}

export function bush(given: Values, seed: number, fine = 1): Thing {
  const { v, snow } = inSeason(given, seed)
  const d = dice(seed).of('bush')
  const form = v.form as string
  const H = num(v, 'bushTall')
  const wide = H * num(v, 'bushWide') * 0.5
  const one = shades(hex(v.leaf), num(v, 'sun'))
  const two = shades(hex(v.leaf2), num(v, 'sun'))
  const mixed = num(v, 'mixed')
  const g = shades(hex(v.bloom), 0.6)
  const kind = v.bushLeaf as LeafKind
  const wild = num(v, 'bushWild')
  const most = 870
  const wood: Shape[] = []
  const masses: Mass[] = []
  const dm = d.of('masses')
  const bark = rgb(0x6a5140)
  if (form === 'spikes') return cushion(v, d, H, wide, one, two, g, mixed, fine)
  const grown = (c: V3, r: V3, n = 5): Mass => ({ c, r, turn: dm() * 6, lumps: lumps(dm, n, 0.3 + wild * 0.7), hue: dm() })
  let cut = 2
  const flat = form === 'mound' || form === 'open' ? 0.3 : 0
  if (form === 'mound') {
    const n = Math.round(3 + 2.4 * wild + (wide / H > 0.9 ? 1 : 0))
    masses.push(grown([0, H * 0.22, 0], [wide * 0.62, H * 0.9, wide * 0.62], 6))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + dm.bell() * 0.5
      const r = wide * (0.44 + dm.bell() * 0.14 * wild)
      const high = H * (0.36 + dm.bell() * 0.12 * wild)
      masses.push(grown(add(round(a, wide - r), [0, high * 0.24, 0]), [r, high * 1.3, r]))
    }
  } else if (form === 'open') {
    // stems out of one foot, a mass on each
    const n = Math.round(4 + 2 * wild)
    for (let i = 0; i < n; i++) {
      const a = i * GOLDEN + dm.bell() * 0.3
      const k = i === 0 ? 0 : 0.55 + 0.4 * dm()
      const r = wide * (0.42 + dm.bell() * 0.12)
      const c = add(round(a, Math.max(0, wide - r) * k), [0, H * (0.92 - 0.34 * k * (0.6 + dm() * 0.5)) - r * 0.6, 0])
      masses.push(grown(c, [r, Math.min(r * 0.85, H * 0.32), r]))
      wood.push(
        pipe([round(a, wide * 0.06, -0.015), round(a, wide * 0.12, H * 0.16), add([c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], [0, 0, 0]), c], [H * 0.022, H * 0.018, H * 0.014, 0.002], {
          seg: 4,
          foot: -0.015,
        }).fill(bark, 0),
      )
    }
  } else if (form === 'pom') {
    // clipped balls up one stem
    const n = H > 1.4 ? 3 : 2
    let y = H * 0.24
    for (let i = 0; i < n; i++) {
      const r = Math.min(wide, ((H * 0.76) / (n * 1.75)) * (1.25 - i * 0.24))
      masses.push({ c: [0, y + r * 0.95, 0], r: [r, r, r], turn: i, lumps: [{ c: [0, 0, 0], r: 1 }], hue: dm() * 0.4 })
      y += r * 2.06 + H * 0.045
    }
    wood.push(pipe([[0, -0.015, 0], [0, H * 0.05, 0], [0, y - H * 0.12, 0]], [H * 0.03, H * 0.018, H * 0.014], { seg: 5 }).fill(bark, 0)) // prettier-ignore
    cut = n > 2 ? 3 : 4
  } else {
    // clipped: one ball, pressed to its form
    masses.push({ c: [0, H * 0.5, 0], r: [wide, H * 0.52, wide], turn: d() * 6, lumps: [{ c: [0, 0, 0], r: 1 }], hue: 0.3 })
    cut = 4
  }
  const clipped = form === 'ball' || form === 'cone' || form === 'block' || form === 'pom'
  const leafyOne = form === 'open' || form === 'mound'
  const size = clamp(H * (v.bushLeafSize as number), 0.03, 0.4)
  const bloomKind = v.blooms as string
  const blooming = bloomKind === 'none' ? 0 : num(v, 'bloomMany')
  const each = { berries: 21, small: 11, roses: 25, balls: 43, none: 1 }[bloomKind] ?? 11
  const woodTris = wood.reduce((a, b) => a + b.triangles(), 0)
  const asked = Math.round(blooming * ({ berries: 26, small: 32, roses: 14, balls: 10 }[bloomKind] ?? 0) * (0.4 + 0.6 * fine))
  // an open one and a wild mound are sprigs round small hearts, as a tree's crown is; a clipped one is its skin
  const made = leafyOne
    ? canopy(masses, {
        far: fine < 0.5,
        tris: Math.max(140, (most - woodTris - Math.min(asked * each, bloomKind === 'berries' ? 480 : 380)) * fine * (0.55 + 0.45 * num(v, 'bushFringe'))),
        kind, leaf: clamp(v.bushLeafSize as number, 0.03, 0.2) * 0.45, hang: kind === 'long' ? 0.4 : 0.1, full: 1.5, plate: 0, bottom: 0, top: H, wild, seed, flat, one, two, mixed, d: d.of('fringe'), snow }) // prettier-ignore
    : null
  const skin = made?.heart ?? skins(masses, { cut: fine < 0.6 ? Math.min(form === 'cone' || form === 'ball' ? 3 : 2, cut) : cut, bottom: 0, top: H, rough: 0.08, seed, flat })
  const s = skin.shape
  if (form === 'cone' || form === 'block')
    s.warp((x, y, z) => {
      const u = clamp(y / (H * 1.02))
      if (form === 'cone') {
        const r = Math.hypot(x, z) || 1
        const want = wide * (1 - u) ** 0.9 * smoothstep(-0.02, 0.05, u + 0.03) + wide * 0.03
        const now = wide * Math.sqrt(Math.max(0.0001, 1 - ((y - H * 0.5) / (H * 0.52)) ** 2))
        const k = Math.min(1.6, want / now)
        return [(x / r) * r * k, y, (z / r) * r * k]
      }
      // a ball swelled to the block round it
      const q = [x / wide, (y - H * 0.5) / (H * 0.52), z / wide].map((c) => Math.sign(c) * Math.abs(c) ** 0.55)
      const big = Math.max(1, Math.hypot(...q) / 1.5)
      return [clamp((q[0] / big) * 1.12, -1, 1) * wide, H * 0.5 + clamp((q[1] / big) * 1.12, -1, 1) * H * 0.5, clamp((q[2] / big) * 1.12, -1, 1) * wide]
    })
  if (!made) paintSkin(skin, one, two, mixed)
  const taken = made ? made.shape.triangles() : s.triangles()
  const want = Math.min(Math.floor((most - taken - woodTris) / each), asked)
  let leaves = made?.shape as Shape
  if (!made) {
    const room = most - taken - woodTris - want * each
    const many = Math.round(clamp((room / leafTris(kind)) * num(v, 'bushFringe'), 0, 420) * fine)
    leaves = merge(s, fringe(skin, many, { kind, size: size * 0.75, hang: 0.3, lift: 0.18 }, one, two, mixed, d.of('fringe'), []))
  }
  if (snow && !made)
    for (let i = 0; i < leaves.count; i++) {
      const t = 0.95 * smoothstep(0.5, 0.8, leaves.p[i * 3 + 1] / H)
      for (let j = 0; j < 3; j++) leaves.c[i * 3 + j] = leaves.c2[i * 3 + j] = leaves.c[i * 3 + j] * (1 - t) + SNOW[j] * t
    }
  atGround(leaves, -0.015)
  const extra: Shape[] = []
  const db = d.of('blooms')
  let spot: { p: V3; n: V3 } = { p: [0, 0, 0], n: [0, 1, 0] }
  for (let i = 0; i < want; i++) {
    // (berries stand in bunches of four)
    if (bloomKind !== 'berries' || i % 4 === 0) spot = outside(skin, clipped ? [] : masses, db, bloomKind === 'berries' ? -0.3 : -0.05)
    const n = spot.n
    const r = num(v, 'bloomSize')
    let p = spot.p
    if (made) {
      // out among the sprigs, on a stalk from the heart
      const q = i % 4
      p = add(p, n, made.long * ({ berries: 0.62, small: 0.36 }[bloomKind] ?? 0.5))
      if (bloomKind === 'berries') p = add(add(p, unit(cross(n, [0.1, 1, 0]), [1, 0, 0]), ((q % 2) - 0.5) * r * 2.1), [0, 1, 0], (0.5 - (q >> 1)) * r * 1.7)
      const h = new Shape()
      stalk(h, add(spot.p, n, -0.002), add(p, n, r * 0.12), r * 0.12, one.dark)
      extra.push(h)
    }
    if (p[1] < 0.04) continue
    if (bloomKind === 'berries') extra.push(ball(add(p, n, r * 0.35), r, mixRgb(g.mid, g.light, db() * 0.4), 5, 3, 1.35))
    else if (bloomKind === 'small') {
      const f = new Shape()
      smallFlower(f, add(p, n, r * 0.05), n, r, 5, g, rgb(0xf2c53a), db() * 6)
      extra.push(f)
    } else if (bloomKind === 'roses') {
      const f = new Shape()
      rose(f, add(p, n, r * 0.1), n, r, g, db() * 6)
      extra.push(f)
    } else {
      // a ball of many small flowers: each side of it a shade of its own
      const b = ball(add(p, n, r * 0.35), r, g.mid, 7, 4, 1.2)
      for (let k = 0; k < b.count; k++) {
        const c = deep(g, 0.4 + 0.5 * noise3(k * 7.3, i * 3.1, 0.5, seed))
        for (let j = 0; j < 3; j++) b.c[k * 3 + j] = b.c2[k * 3 + j] = c[j]
      }
      extra.push(b.displace((x, y, z) => r * 0.3 * (noise3(x * 30, y * 30, z * 30, 3) - 0.5)))
    }
  }
  for (const s of extra) atGround(s, 0)
  const parts: Thing['parts'] = {}
  if (wood.length) parts.wood = { is: 'bark', shape: merge(...wood), material: { roughness: 0.95 } }
  parts.leaves = { is: 'leaf', shape: leaves, material: leafMaterial(v.evergreen !== true), soft: { centre: [0, H * 0.3, 0], radii: [wide * 1.15, H * 0.75, wide * 1.15], k: 0.45 } }
  if (extra.length) parts.extra = { is: 'leaf', shape: merge(...extra), material: { roughness: 0.6, doubleSided: true, leaf: true } }
  return {
    parts,
    size: sizeOf(...Object.values(parts).map((q) => q.shape)),
    solids: H > 0.6 ? [{ at: [0, H * 0.4, 0], half: [wide * 0.7, H * 0.4, wide * 0.7] }] : [],
    sway: { leaves: clipped ? 0.006 : 0.025, extra: clipped ? 0.006 : 0.025 },
  }
}
/** Lavender, rosemary, sage: a cushion of narrow leaves and a cloud of spikes over it. */
function cushion(v: Values, d: Dice, H: number, wide: number, one: Tones, two: Tones, g: Tones, mixed: number, fine: number): Thing {
  const s = new Shape()
  const n = Math.round((26 + 26 * num(v, 'bloomMany')) * (0.4 + 0.6 * fine))
  const leaves = Math.round(44 * (0.4 + 0.6 * fine))
  for (let i = 0; i < leaves; i++) {
    // short leaves out of the middle, every way
    const a = i * GOLDEN
    const k = Math.sqrt((i + 0.5) / leaves)
    const tip = round(a, wide * (0.25 + 0.72 * k), H * (0.62 - 0.36 * k) * d.in(0.8, 1.1))
    const foot = round(a, wide * 0.42 * k)
    const w = round(a + Math.PI / 2, wide * 0.075)
    const c = mixRgb(deep(one, 0.35 + 0.35 * d()), deep(two, 0.5 + 0.35 * d()), mixed)
    const m = add([foot[0] * 0.5 + tip[0] * 0.5, tip[1] * 0.62, foot[2] * 0.5 + tip[2] * 0.5], [0, 0, 0])
    const [f, l, r, e] = [s.vertex(...foot, tone(c, 0.45), 0), s.vertex(...add(m, w), c, 0), s.vertex(...add(m, w, -1), c, 0), s.vertex(...tip, tone(c, 1.35), 0)]
    s.tri(f, l, r)
    s.tri(l, e, r)
  }
  if (v.blooms !== 'none')
    for (let i = 0; i < n; i++) {
      const a = i * GOLDEN + 0.5
      const k = Math.sqrt((i + 0.5) / n)
      const top = round(a, wide * k * 0.95, H * (1 - 0.32 * k * k) * d.in(0.86, 1.04))
      spike(s, round(a, wide * 0.35 * k), top, round(a, wide * 0.12), num(v, 'bloomSize') * 0.62, 0.62, g, one.mid, 3, d)
    }
  for (let k = 0; k < s.p.length; k += 3) s.p[k + 1] = Math.max(0, s.p[k + 1])
  return {
    parts: { clump: { is: 'leaf', shape: s, material: thinMaterial(false), castShadow: true, soft: { centre: [0, -H * 0.3, 0], radii: [wide * 1.1, H * 1.4, wide * 1.1], k: 0.85 } } },
    size: sizeOf(s),
    sway: { clump: 0.05 },
  }
}
