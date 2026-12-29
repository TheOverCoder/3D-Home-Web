import { fbm3, merge, mixRgb, noise3, rgb, Shape, smoothstep, type V3 } from '../../../src/lib/sculpt'
import { faceted } from '../../../src/models/stroll'
import { cluster } from '../../../src/models/trees'
import { dice, type Dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { add, atGround, ball, bent, clamp, cross, deep, GOLDEN, hex, leafOn, pipe, round, shades, sizeOf, sub, tone, unit } from './kit'

// What lies on the ground: rocks of every break, fallen trunks and stumps, mushrooms.

const num = (v: Values, k: string) => v[k] as number
const MOSS = rgb(0x55752f)
const MOSS_LIGHT = rgb(0x86a045)

// ───────────────────────────── rocks ─────────────────────────────

/** Moss and light on a stone: what faces the sky is paler, moss lies on it and in its foot. */
function stonePaint(s: Shape, c: V3, seed: number, moss: number, layered = 0) {
  const n = s.normals()
  let high = 0.01
  for (let k = 1; k < s.p.length; k += 3) high = Math.max(high, s.p[k])
  const light = mixRgb(c, [0.85, 0.83, 0.78], 0.34)
  const dark = tone(c, 0.42)
  for (let k = 0; k < s.count; k++) {
    const [x, y, z] = [s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]]
    const up = n[k * 3 + 1]
    const f = 1.6 / Math.max(0.3, high)
    const t = fbm3(x * f, y * f, z * f, seed)
    let col = mixRgb(mixRgb(c, dark, clamp(1.9 * t - 0.5)), light, clamp(0.12 + up * 0.55) * (0.5 + t * 0.6))
    if (layered) col = mixRgb(col, mixRgb(dark, [0.42, 0.25, 0.14], 0.4), layered * smoothstep(0.52, 0.6, noise3(x * 0.4, (y / high) * 7 + x * 0.3, z * 0.4, seed + 4)) * 0.75)
    col = tone(col, 0.62 + 0.38 * smoothstep(0, high * 0.4, y))
    const green = moss * smoothstep(0.62 - moss * 0.5, 0.9 - moss * 0.35, up * 0.62 + noise3(x * f * 1.7, y * f, z * f * 1.7, seed + 9) * 0.55)
    col = mixRgb(col, mixRgb(MOSS, MOSS_LIGHT, noise3(x * 5, y * 5, z * 5, 4)), Math.min(0.92, green * 1.5))
    for (let j = 0; j < 3; j++) s.c[k * 3 + j] = s.c2[k * 3 + j] = col[j]
    s.t[k] = 0
  }
  return s
}
/** One stone of these half sizes standing at `at`: a lumpy ball, its sides struck flat where `sharp` says. */
function stone(size: V3, at: V3, d: Dice, seed: number, o: { cut: number; sharp: number; sink?: number; tall?: boolean }): Shape {
  const c = cluster(o.cut, [0, 0, 0], [1, 1, 1], [{ c: [0, 0, 0], r: 1 }], 0.01).shape
  // planes that cut it: each point behind one is brought back to it
  const planes: { n: V3; at: number }[] = []
  const many = Math.round(6 + o.sharp * 5)
  for (let i = 0; i < many; i++) {
    const y = 1 - (2 * (i + 0.5)) / many
    const n = unit(add(add(round(i * GOLDEN + d.bell() * 0.7, Math.sqrt(1 - y * y)), [0, y, 0]), [d.bell(), d.bell(), d.bell()], 0.35))
    planes.push({ n, at: 1 - o.sharp * d.in(0.1, 0.5) })
  }
  const turn = d() * 6
  c.warp((x, y, z) => {
    let p: V3 = [x, y, z]
    for (const q of planes) {
      const over = p[0] * q.n[0] + p[1] * q.n[1] + p[2] * q.n[2] - q.at
      if (over > 0) p = add(p, q.n, -over * (0.55 + 0.45 * o.sharp))
    }
    const l = 1 + 0.34 * (noise3(x * 1.6 + 5, y * 1.6, z * 1.6, seed) - 0.5) * (1 - o.sharp * 0.5)
    // (its foot stands in the ground: it does not draw in under itself)
    const foot = p[1] < 0 ? 1 / Math.max(0.62, Math.sqrt(1 - Math.min(0.9, p[1] * p[1]))) : 1
    return [p[0] * l * foot, p[1] * l, p[2] * l * foot]
  })
  c.place([0, 0, 0], [0, turn, 0], size)
  const sink = size[1] * (o.sink ?? 0.35)
  let low = Infinity
  for (let k = 1; k < c.p.length; k += 3) low = Math.min(low, c.p[k])
  // (as deep as asked, and in the ground whatever was struck off its foot)
  const by = Math.min(size[1] - sink, -0.02 - low - size[1] * 0.12)
  c.warp((x, y, z) => [x, Math.max(-0.02, y + by), z])
  c.place([at[0], 0, at[2]])
  if (at[1]) c.place([0, at[1], 0])
  return o.sharp > 0.35 ? faceted(c) : c
}
export function rock(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('rock')
  const form = v.rockForm as string
  const S = num(v, 'rockSize')
  const sharp = num(v, 'sharp')
  const c = hex(v.stone)
  const moss = num(v, 'moss')
  const flat = num(v, 'rockFlat')
  const many = v.rockMany as number
  const pieces: Shape[] = []
  const marks: Mark[] = []
  const solids: Thing['solids'] = []
  const tall = (k: number) => S * k * (0.78 - 0.5 * flat)
  const paint = (s: Shape, tint = 1, layered = 0) => stonePaint(s, tone(c, tint), seed, moss, layered)
  const cutOf = (n: number, most = 4) => clamp(Math.floor(Math.sqrt((455 * (0.15 + 0.85 * fine)) / n / 20)), 1, most)
  if (form === 'crystal') {
    // points of six sides out of one foot, each its own lean
    const g = shades(c, 0.7)
    const s = new Shape()
    const n = Math.min(9, 3 + many)
    for (let i = 0; i < n; i++) {
      const k = Math.sqrt(i / n)
      const a = i * GOLDEN + d.bell() * 0.4
      const l = S * (1.25 - 0.75 * k) * d.in(0.8, 1.1)
      const r = l * d.in(0.13, 0.2)
      const way = unit(add(round(a, 0.15 + k * 0.85), [0, 1, 0]))
      const foot = round(a, S * 0.2 * k, -0.02)
      const at = (t: number) => add(foot, way, l * t)
      const p = pipe([at(0), at(0.76), at(1)], [r * 0.8, r, 0], { seg: 6, foot: -0.02 })
      p.paint((_x, y) => mixRgb(tone(g.dark, 0.85), mixRgb(g.mid, g.light, 0.35), clamp(0.15 + (y / S) * 0.75 + d.bell() * 0.1)), 0)
      s.add(faceted(p))
    }
    // (each face a tone of its own, as cut glass is)
    for (let k = 0; k < s.count; k += 3) {
      const t = 0.75 + 0.5 * noise3(k * 1.7, 0.3, 0.7, seed)
      for (let j = 0; j < 9; j++) s.c[k * 3 + j] = s.c2[k * 3 + j] = Math.min(1, s.c[k * 3 + j] * t)
    }
    atGround(s)
    const foot = paint(merge(...[0, 1, 2].map((i) => stone([S * 0.36, S * 0.2, S * 0.3], round(i * 2.1, S * 0.24), d, seed + i, { cut: 1, sharp: 1, sink: 0.7 }))), 1)
    foot.fill([0.16, 0.15, 0.17], 0)
    const size = sizeOf(s, foot)
    return {
      parts: { crystal: { is: 'glass', shape: s, material: { roughness: 0.18, metalness: 0.05, glow: 0.8 } }, rock: { is: 'stone', shape: foot, material: { roughness: 0.95 } } },
      size,
      solids: [{ at: [0, S * 0.4, 0], half: [S * 0.4, S * 0.4, S * 0.4] }],
    }
  }
  if (form === 'slabs') {
    // broken plates lying on each other, each turned and set back a little
    const n = Math.max(2, Math.min(7, many + 1))
    let y = 0
    let at: V3 = [0, 0, 0]
    for (let i = 0; i < n; i++) {
      const h = (S * (0.62 + 0.5 * (1 - flat)) * d.in(0.7, 1.25)) / n
      const w = S * (1 - 0.34 * (i / n)) * d.in(0.62, 1.1)
      const seg = n > 5 ? 7 : 8
      const turn = d() * 6
      const shape = Array.from({ length: seg }, (_, k) => 0.8 + 0.32 * noise3(k * 3.7, i * 5.1, 1, seed))
      const ring = (yy: number, k: number, tilt: number): V3[] =>
        shape.map((r, q) => {
          const p = add(at, round(turn - (q / seg) * Math.PI * 2, w * r * k))
          return [p[0], yy + tilt * (p[0] - at[0]), p[2] * 0.78 + at[2] * 0.22]
        })
      const tilt = i ? d.bell() * 0.035 : 0
      const [b, m, t] = [ring(y - (i ? h * 0.2 : 0.02), 0.94, tilt), ring(y + h * 0.82, 1, tilt), ring(y + h, 0.9, tilt)]
      const s = new Shape()
      const V = (p: V3) => s.vertex(...p)
      for (let q = 0; q < seg; q++) {
        const j = (q + 1) % seg
        for (const [e, f] of [
          [b, m],
          [m, t],
        ] as const) {
          // prettier-ignore
          s.tri(V(e[q]), V(f[q]), V(e[j]))
          s.tri(V(e[j]), V(f[q]), V(f[j]))
        }
        const mid = (l: V3[]) => [0, 1, 2].map((z) => l.reduce((x, p) => x + p[z], 0) / seg) as V3
        s.tri(V(mid(t)), V(t[j]), V(t[q]))
        s.tri(V(mid(b)), V(b[q]), V(b[j]))
      }
      pieces.push(paint(s, 0.86 + 0.26 * d(), 0.35))
      y += h * 0.96
      at = add(at, [d.bell() * S * 0.22, 0, d.bell() * S * 0.16])
    }
    if (y > 0.25 && y < 0.7) marks.push({ kind: 'sit', at: [at[0], y, at[2]], room: [S * 0.4, S * 0.3] })
    else if (y > 0.7) marks.push({ kind: 'top', at: [at[0], y, at[2]], room: [S * 0.35, S * 0.3] })
    solids.push({ at: [0, y / 2, 0], half: [S * 0.85, y / 2, S * 0.66] })
  } else if (form === 'cliff') {
    // a face of rock: columns side by side, broken off at their own heights, ledges in front
    const H = S * (1.25 - 0.55 * flat)
    const n = clamp(many + 2, 3, 8)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n
      const x = (u - 0.5) * S * 2
      const mid = 1 - Math.abs(u - 0.5) * 1.1
      const h = H * (0.45 + 0.6 * mid) * d.in(0.78, 1.1)
      const w = (S / n) * d.in(1.25, 1.6)
      const z = -S * 0.12 + d.bell() * S * 0.12
      const deepBy = S * d.in(0.34, 0.5)
      const seg = 7
      const line: V3[] = [[x, -0.02, z], [x + d.bell() * w * 0.12, h * 0.42, z - 0.02 * S], [x + d.bell() * w * 0.2, h * 0.86, z - 0.05 * S], [x + d.bell() * w * 0.2, h, z - 0.07 * S]] // prettier-ignore
      const s = pipe(line, [1.12, 1, 0.92, 0.66], { seg, ends: ['open', 'flat'], foot: -0.02, ring: (q, a) => 0.86 + 0.3 * noise3(Math.cos(a) * 1.7 + i * 7, q * 0.9, Math.sin(a) * 1.7, seed) })
      s.warp((a, b, e) => {
        const t = clamp(b / h)
        const m = add(line[0], sub(line[3], line[0]), t)
        return [
          m[0] + (a - m[0]) * w,
          b < 0 ? -0.02 : Math.max(-0.02, Math.min(b, h + (b - h) * 0.12) + (b > h * 0.7 ? 0.09 * h * noise3(a * 3, i, e * 3, seed) - 0.04 * h : 0)),
          m[2] + (e - m[2]) * deepBy,
        ]
      })
      s.s.fill(1)
      pieces.push(paint(faceted(s), 0.85 + 0.3 * d(), 0.55))
    }
    for (let i = 0; i < 3; i++)
      pieces.push(
        paint(stone([S * d.in(0.2, 0.34), S * d.in(0.12, 0.24), S * d.in(0.16, 0.26)], [d.in(-0.8, 0.8) * S, 0, S * d.in(0.32, 0.52)], d, seed + i, { cut: 1, sharp: Math.max(0.6, sharp) }), 0.95),
      )
    solids.push({ at: [0, H * 0.4, -S * 0.1], half: [S * 0.95, H * 0.4, S * 0.4] })
  } else if (form === 'standing') {
    const h = S * 1.7
    const s = pipe([[0, -0.02, 0], [S * 0.03, h * 0.3, 0], [S * d.in(-0.06, 0.08), h * 0.58, 0], [S * d.in(-0.08, 0.1), h * 0.82, 0], [S * d.in(-0.12, 0.16), h * 0.95, 0], [S * d.in(-0.14, 0.2), h, 0]], [S * 0.47, S * 0.44, S * 0.4, S * 0.32, S * 0.2, S * 0.09], { seg: 8, ends: ['open', 'flat'], foot: -0.02, ring: (i, a) => (0.84 + 0.3 * noise3(Math.cos(a) * 1.8, i * 1.1, Math.sin(a) * 1.8, seed)) * (1 - 0.34 * Math.abs(Math.sin(a))) }) // prettier-ignore
    s.s.fill(1)
    pieces.push(paint(atGround(sharp > 0.35 ? faceted(s) : s)))
    for (let i = 0; i < Math.min(5, many); i++) pieces.push(paint(stone([S * 0.2, S * 0.13, S * 0.17], round(i * GOLDEN + 1, S * d.in(0.45, 0.7)), d, seed + i, { cut: 1, sharp }), 0.95))
    solids.push({ at: [0, h / 2, 0], half: [S * 0.42, h / 2, S * 0.32] })
  } else if (form === 'cairn') {
    // flat stones balanced one on another
    const n = clamp(many + 1, 3, 7)
    let y = 0
    for (let i = 0; i < n; i++) {
      const w = S * 0.5 * (1 - 0.68 * (i / n)) * d.in(0.9, 1.1)
      const h = w * d.in(0.34, 0.5)
      const x = i ? d.bell() * w * 0.2 : 0
      const e = cluster(cutOf(n, 2), [0, 0, 0], [1, 1, 1], [{ c: [0, 0, 0], r: 1 }], 0.01).shape
      e.warp((a, b, q) => [a * (1 + 0.3 * (noise3(a * 1.4 + i * 4, b, q * 1.4, seed) - 0.5)), Math.sign(b) * Math.abs(b) ** 0.8, q * (0.86 + 0.2 * noise3(q * 2, i, a, seed))])
      e.place([x, 0, d.bell() * w * 0.12], [0, d() * 6, d.bell() * 0.05], [w, h, w])
      // (each lies a little into the one under it)
      let [low, high] = [Infinity, -Infinity]
      for (let q = 1; q < e.p.length; q += 3) [low, high] = [Math.min(low, e.p[q]), Math.max(high, e.p[q])]
      const lift = i ? y - low - h * 0.14 : -low - 0.02
      pieces.push(
        paint(
          e.warp((a, b, q) => [a, b + lift, q]),
          0.82 + 0.34 * d(),
        ),
      )
      y = high + lift
    }
    solids.push({ at: [0, y / 2, 0], half: [S * 0.4, y / 2, S * 0.4] })
  } else if (form === 'pebbles') {
    const n = clamp(many * 3, 6, 22)
    for (let i = 0; i < n; i++) {
      const k = Math.sqrt((i + 0.3) / n)
      const w = S * 0.24 * (1 - 0.45 * k) * d.in(0.55, 1.25)
      pieces.push(
        paint(
          stone([w, w * d.in(0.5, 0.72), w * d.in(0.7, 1)], round(i * GOLDEN + d.bell() * 0.3, S * 0.95 * k), d, seed + i, { cut: 1, sharp: sharp > 0.35 ? sharp : 0.1, sink: 0.3 }),
          0.72 + 0.6 * d(),
        ),
      )
    }
  } else {
    // a boulder, and smaller ones that broke off it
    const n = form === 'group' ? clamp(many, 2, 8) : 1
    for (let i = 0; i < n; i++) {
      const k = i ? d.in(0.32, 0.66) * (1 - 0.35 * (i / n)) : 1
      const a = i * GOLDEN + 0.7 + d.bell() * 0.3
      const w = S * k * (form === 'group' ? 0.72 : 1)
      const at = i ? round(a, S * (0.72 * 0.72 + k * 0.42)) : ([0, 0, 0] as V3)
      const h = tall(form === 'group' ? 0.72 * k : k) * d.in(0.85, 1.2)
      pieces.push(
        paint(stone([w, h, w * d.in(0.72, 0.95)], at, d, seed + i, { cut: i ? cutOf(n * 1.4, 2) : form === 'group' ? cutOf(n * 0.62, 3) : cutOf(1), sharp, sink: 0.42 }), i ? 0.85 + 0.3 * d() : 1),
      )
      if (!i) solids.push({ at: [0, h * 0.7, 0], half: [w * 0.8, h * 0.7, w * 0.68] })
    }
    const first = pieces[0]
    let y = 0
    for (let q = 0; q < first.p.length; q += 3) if (Math.hypot(first.p[q], first.p[q + 2]) < S * 0.4) y = Math.max(y, first.p[q + 1])
    if (y > 0.3 && y < 0.75) marks.push({ kind: 'sit', at: [0, y * 0.97, 0], room: [S * 0.4, S * 0.35] })
  }
  const shape = merge(...pieces)
  return {
    parts: { rock: { is: 'stone', shape, material: { roughness: 0.95, detail: { scale: 9 / Math.max(0.6, S), bump: 0.05 * Math.min(1, S), shade: 0.25 } }, castShadow: S > 0.15 } },
    size: sizeOf(shape),
    solids,
    marks,
  }
}

// ───────────────────────────── mushrooms ─────────────────────────────

/** One mushroom out of a place, leaning `way`: a stem and a cap turned to it. */
export function mushroomAt(s: Shape, at: V3, h: number, r: number, lean: V3, look: { cap: string; colour: V3; under: V3; stem: V3; spots: number; ring: boolean }, seg: number, d: Dice) {
  const top = add(add(at, [0, h, 0]), lean, h)
  const w = r * (look.cap === 'cone' ? 0.24 : look.cap === 'flat' ? 0.2 : 0.3)
  // (its stem ends in the thick of the cap)
  const half = add(add(at, lean, h * 0.22), [0, h * 0.5, 0])
  const into = add(top, unit(add([0, 1, 0], lean, 0.8)), r * ({ cone: 0.45, flat: 0.12, cup: -0.24, ball: 0.35 }[look.cap] ?? 0.3))
  s.add(pipe([at, half, into], [w * 1.35, w, w * 0.9], { seg: Math.max(4, seg - 2), ends: ['open', 'open'], foot: at[1] }).paint((_x, y) => mixRgb(tone(look.stem, 0.65), look.stem, smoothstep(at[1], at[1] + h * 0.6, y)), 0)) // prettier-ignore
  const n = unit(add([0, 1, 0], lean, 0.8))
  const x = unit(cross(Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], n))
  const z = cross(x, n)
  // from under its middle out to its rim and over to its top
  const rows: [number, number][] =
    look.cap === 'cone' ? [[0.18, -0.1], [0.92, -0.42], [1, -0.3], [0.62, 0.42], [0.24, 0.98], [0, 1.2]]
    : look.cap === 'flat' ? [[0.16, -0.12], [0.9, 0.02], [1, 0.1], [0.68, 0.27], [0.25, 0.34], [0, 0.4]]
    : look.cap === 'cup' ? [[0.16, -0.5], [0.7, 0.1], [1, 0.42], [0.86, 0.44], [0.4, 0.1], [0, -0.12]]
    : look.cap === 'ball' ? [[0.2, -0.28], [0.8, -0.24], [1, 0.12], [0.85, 0.62], [0.42, 0.96], [0, 1.06]]
    : [[0.16, -0.08], [0.88, -0.14], [1, 0.02], [0.78, 0.44], [0.36, 0.7], [0, 0.76]] // prettier-ignore
  const put = (q: number, u: number, a: number): V3 => add(add(add(top, x, Math.sin(a) * q * r), z, Math.cos(a) * q * r), n, u * r)
  const light = tone(look.colour, 1.35)
  const ids = rows.map(([q, u], i) => {
    const c = i < 2 ? (i ? look.under : tone(look.under, 0.55)) : i === 2 ? tone(look.colour, look.cap === 'cup' ? 1 : 0.8) : mixRgb(look.colour, light, (i - 2) / 4)
    if (!q) return [s.vertex(...put(0, u, 0), look.cap === 'cup' ? tone(look.colour, 0.6) : c, 0)]
    return Array.from({ length: seg }, (_, k) => s.vertex(...put(q * (i === 2 ? 0.96 + 0.08 * d() : 1), u, (k / seg) * Math.PI * 2), c, 0))
  })
  const mid = s.vertex(...put(0, rows[0][1], 0), tone(look.under, 0.5), 0)
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg
    s.tri(mid, ids[0][j], ids[0][k])
    for (let i = 0; i + 1 < rows.length; i++) {
      if (ids[i + 1].length === 1) s.tri(ids[i][k], ids[i][j], ids[i + 1][0])
      else {
        s.tri(ids[i][k], ids[i][j], ids[i + 1][k])
        s.tri(ids[i][j], ids[i + 1][j], ids[i + 1][k])
      }
    }
  }
  if (look.ring) {
    const c = add(half, sub(top, half), 0.45)
    const e = Array.from({ length: seg }, (_, k) => s.vertex(...add(c, round((k / seg) * 6.283, w * 2, -w * 0.7)), look.stem, 0))
    const m = s.vertex(...add(c, [0, w * 0.35, 0]), tone(look.stem, 1.1), 0)
    for (let k = 0; k < seg; k++) {
      s.tri(m, e[k], e[(k + 1) % seg])
      s.tri(m, e[(k + 1) % seg], e[k])
    }
  }
  // spots: little warts on the cap
  const pale: V3 = [0.92, 0.88, 0.78]
  const spots = look.cap === 'cup' ? 0 : look.spots
  for (let k = 0; k < spots; k++) {
    const t = 0.15 + 0.8 * Math.sqrt((k + 0.5) / spots)
    const a = k * GOLDEN + 0.5
    // where the cap is that far out: between two of its rings
    let i = rows.length - 1
    while (i > 3 && rows[i - 1][0] < t) i--
    const [p, q] = [rows[i], rows[i - 1]]
    const f = clamp((t - p[0]) / (q[0] - p[0] || 1))
    const c = put(t, p[1] + (q[1] - p[1]) * f, a)
    // (between two of its corners the rim is further in)
    const step = (Math.PI * 2) / seg
    const sag = Math.cos(step / 2) / Math.cos((a % step) - step / 2)
    const out = unit(add(add(add([0, 0, 0], x, Math.sin(a) * t), z, Math.cos(a) * t), n, 1.15 - t * 0.7))
    const e = add(add(top, n, (p[1] + (q[1] - p[1]) * f) * r), sub(c, add(top, n, (p[1] + (q[1] - p[1]) * f) * r)), sag)
    s.add(
      ball(e, r * (0.1 + 0.05 * d()), pale, 4, 2, 1).warp((X, Y, Z) => {
        const over = (X - e[0]) * out[0] + (Y - e[1]) * out[1] + (Z - e[2]) * out[2]
        return add([X, Y, Z], out, -over * 0.5)
      }),
    )
  }
}
export function mushroom(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('mushroom')
  const n = v.capMany as number
  const H = num(v, 'capTall')
  const R = H * num(v, 'capWide')
  const s = new Shape()
  const look = { cap: v.capForm as string, colour: hex(v.capColour), under: hex(v.stemColour), stem: hex(v.stemColour), spots: 0, ring: v.capRing === true && n < 5 }
  const seg = Math.round(clamp((n > 6 ? 6 : n > 3 ? 7 : 10) * (0.5 + 0.5 * fine), 5, 10))
  const spots = Math.round(num(v, 'spots') * clamp(26 / n, 3, 12))
  const at: [V3, number][] = []
  for (let i = 0; i < n; i++) {
    const k = i ? d.in(0.42, 0.85) * (1 - 0.3 * (i / n)) : 1
    const a = i * GOLDEN + d.bell() * 0.4
    let out = i ? R * 0.9 : 0
    while (at.some(([p, q]) => Math.hypot(Math.sin(a) * out - p[0], Math.cos(a) * out - p[2]) < (q + k * R) * 0.72)) out += R * 0.12
    const p = round(a, out)
    at.push([p, k * R])
    mushroomAt(s, [p[0], -0.012, p[2]], H * k * d.in(0.85, 1.1) - R * k * 0.4, R * k, round(a, i ? 0.1 + 0.18 * d() : 0.05), { ...look, spots, colour: tone(look.colour, 0.85 + 0.35 * d()) }, seg, d)
  }
  atGround(s, -0.012)
  const glow = v.capGlow === true
  return {
    parts: { caps: { is: 'food', shape: s, material: { roughness: 0.6, ...(glow ? { glow: 1.4 } : {}) }, castShadow: H > 0.2 } },
    size: sizeOf(s),
    marks: H > 1 && look.cap === 'flat' ? [] : H > 0.3 && H < 0.65 && n < 3 ? [{ kind: 'sit', at: [0, H, 0], room: [R * 0.6, R * 0.6] }] : [],
    solids: H > 0.6 ? [{ at: [0, H / 2, 0], half: [R * 0.35, H / 2, R * 0.35] }] : [],
  }
}

// ───────────────────────────── fallen trunks and stumps ─────────────────────────────

const WOOD = { cut: rgb(0xd9b67e), ring: rgb(0xa97b48), rot: rgb(0x4a3120) }
/** A cut end: rings of the years round its middle, on a face of its own. */
function rings(s: Shape, c: V3, edge: V3[], inward: V3, hollow: number, n: number) {
  const flip = (a: number, b: number, e: number, f: boolean) => (f ? s.tri(a, e, b) : s.tri(a, b, e))
  const nor = cross(sub(edge[1], c), sub(edge[0], c))
  const f = nor[0] * inward[0] + nor[1] * inward[1] + nor[2] * inward[2] < 0
  const seg = edge.length
  let last: number[] | null = null
  const from = hollow > 0.05 ? hollow : 0
  for (let i = 0; i <= n; i++) {
    const k = from + (1 - from) * (i / n)
    const row = edge.map((p) => {
      const q = s.vertex(...add(c, sub(p, c), Math.max(k, 0.02)), i % 2 ? WOOD.cut : mixRgb(WOOD.cut, WOOD.ring, 0.8), 0)
      s.s[q] = 0
      s.m[q] = i % 2
      for (let j = 0; j < 3; j++) [s.c[q * 3 + j], s.c2[q * 3 + j]] = [WOOD.cut[j] * (i === n ? 0.7 : 1), mixRgb(WOOD.cut, WOOD.ring, 0.75)[j]]
      return q
    })
    if (last)
      for (let q = 0; q < seg; q++) {
        const j = (q + 1) % seg
        flip(last[q], row[q], row[j], f)
        flip(last[q], row[j], last[j], f)
      }
    else if (!from) {
      const m = s.vertex(...c, WOOD.ring, 0)
      s.s[m] = 0
      for (let q = 0; q < seg; q++) flip(m, row[q], row[(q + 1) % seg], f)
    } else {
      // hollow: its wall goes in, to a dark end
      const back = edge.map((p) => {
        const q = s.vertex(...add(add(c, sub(p, c), from * 0.85), inward, len3(sub(edge[0], c)) * 1.3), [0.03, 0.02, 0.014], 0)
        s.s[q] = 0
        return q
      })
      const m = s.vertex(...add(c, inward, len3(sub(edge[0], c)) * 1.35), [0.02, 0.014, 0.01], 0)
      s.s[m] = 0
      const lip = edge.map((p) => {
        const q = s.vertex(...add(c, sub(p, c), from), WOOD.rot, 0)
        s.s[q] = 0
        return q
      })
      for (let q = 0; q < seg; q++) {
        const j = (q + 1) % seg
        flip(m, back[q], back[j], f)
        flip(back[q], lip[q], lip[j], f)
        flip(back[q], lip[j], back[j], f)
      }
    }
    last = row
  }
}
const len3 = (a: V3) => Math.hypot(...a)
const bark = (c: V3, seed: number) => (x: number, y: number, z: number) => mixRgb(tone(c, 0.66), mixRgb(c, [0.8, 0.74, 0.62], 0.16), noise3(x * 4, y * 4, z * 4, seed))
const mossOn = (s: Shape, amount: number, seed: number, high: number) =>
  amount > 0.03 &&
  s.blend(
    (x, y, z) => mixRgb(MOSS, MOSS_LIGHT, noise3(x * 5, y * 5, z * 5, 6)),
    (x, y, z) => smoothstep(1.02 - amount * 0.75, 1.2 - amount * 0.6, y / high + 0.5 * noise3(x * 3, y * 2, z * 3, seed)) * 0.95,
  )
/** Shelves of fungus on a side. */
function shelf(s: Shape, at: V3, out: V3, r: number, c: V3) {
  const side = unit(cross([0, 1, 0], out), [1, 0, 0])
  const seg = 5
  const top = s.vertex(...add(add(at, out, -r * 0.2), [0, r * 0.3, 0]), tone(c, 0.75), 0)
  const low = s.vertex(...add(add(at, out, -r * 0.2), [0, -r * 0.28, 0]), rgb(0xe8d6b0), 0)
  const rim = Array.from({ length: seg + 1 }, (_, k) => {
    const a = (k / seg) * Math.PI
    return s.vertex(...add(add(add(at, side, Math.cos(a) * r), out, Math.sin(a) * r * 0.95 - r * 0.15), [0, 0, 0]), rgb(0xf0dcae), 0)
  })
  for (let k = 0; k < seg; k++) {
    s.tri(top, rim[k + 1], rim[k])
    s.tri(low, rim[k], rim[k + 1])
  }
  s.tri(top, rim[0], low)
  s.tri(top, low, rim[seg])
}
export function log(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('log')
  const L = num(v, 'logLong')
  const r = num(v, 'logThick')
  const c = hex(v.barkColour)
  const seg = fine < 0.6 ? 8 : 11
  const bow = d.bell() * L * 0.05
  const lobes = d() * 6
  const y = r * 0.93
  const pts: V3[] = [0, 0.25, 0.5, 0.75, 1].map((t) => [(t - 0.5) * L, y * (1 - 0.1 * t), Math.sin(t * Math.PI) * bow])
  const rs = [1.06, 0.98, 0.97, 0.92, 0.86].map((k) => k * r)
  const body = pipe(pts, rs, { seg, ends: ['open', 'open'], ring: (i, a) => 1 + 0.06 * Math.sin(a * 3 + lobes + i * 0.8) })
  body.paint(bark(c, seed), 0)
  mossOn(body, num(v, 'moss'), seed, r * 2)
  const hollow = v.logHollow === true ? 0.62 : 0
  const ringAt = (i: number) => Array.from({ length: seg }, (_, k) => [0, 1, 2].map((j) => body.p[(i * seg + k) * 3 + j]) as V3)
  const [a, b] = [ringAt(0), ringAt(4)]
  rings(body, pts[0], a, [1, 0, 0], hollow, 4)
  rings(body, pts[4], b, [-1, 0, 0], hollow, 4)
  const out: Shape[] = [body]
  const limbs = v.logLimbs as number
  for (let i = 0; i < limbs; i++) {
    const t = 0.2 + (0.6 * (i + 0.5)) / limbs
    const w = d.in(-1.1, 1.1) + (i % 2 ? 0.4 : -0.4)
    const way = unit([d.in(0.2, 0.6), Math.cos(w), Math.sin(w)])
    const from: V3 = add([(t - 0.5) * L, y, Math.sin(t * Math.PI) * bow], way, r * (hollow ? 0.75 : 0.5))
    const l = r * d.in(1.7, 2.8)
    const q = r * d.in(0.24, 0.36)
    out.push(pipe(bent(from, add(from, way, l * 0.6), add(add(from, way, l), [l * 0.12, l * 0.05, 0]), 2), [q * 1.3, q, q * 0.8], { seg: 6, ends: ['flat', 'flat'], cut: (k) => mixRgb(WOOD.cut, WOOD.ring, k) }).paint((x, Y, z) => (Math.hypot(x - from[0], Y - from[1], z - from[2]) < l * 0.97 ? bark(c, seed)(x, Y, z) : null), 0)) // prettier-ignore
  }
  const fungi = Math.round(num(v, 'fungi') * 7)
  const extra = new Shape()
  for (let i = 0; i < fungi; i++) {
    const t = 0.25 + 0.5 * d()
    const w = d.in(1, 1.7)
    const e = d.yes(0.75) ? 1 : -1
    const n: V3 = [0, Math.cos(w), Math.sin(w) * e]
    shelf(extra, add([(t - 0.5) * L, y, Math.sin(t * Math.PI) * bow], n, r * 0.86), [0, 0, e], r * d.in(0.28, 0.48), rgb(0xcb8a4a))
  }
  extra.surface(0)
  for (const s of out) atGround(s, 0)
  const shape = merge(...out, extra)
  return {
    parts: { log: { is: 'bark', shape, material: { roughness: 0.95, surface: { kind: 'bark', size: 0.7, turn: true, bump: 1.4 } } } },
    size: sizeOf(shape),
    solids: [{ at: [0, r, 0], half: [L / 2, r, r] }],
    marks:
      r * 2 > 0.28 && r * 2 < 0.7
        ? [-1, 1]
            .slice(0, L > 1.5 ? 2 : 1)
            .map((e) => ({ kind: 'sit' as const, at: [L > 1.5 ? e * L * 0.22 : 0, y + r * 0.92, Math.sin(0.72 * Math.PI) * bow] as V3, turn: 0, room: [0.3, r] as [number, number] }))
        : [],
  }
}
export function stump(v: Values, seed: number, fine = 1): Thing {
  const d = dice(seed).of('stump')
  const r = num(v, 'stumpThick')
  const h = num(v, 'stumpTall')
  const c = hex(v.barkColour)
  const seg = fine < 0.6 ? 9 : 14
  const lobes = 4 + Math.round(d() * 2)
  const turn = d() * 6
  const roots = num(v, 'stumpRoots')
  const slope = num(v, 'stumpSlope') * 0.6
  const body = pipe([[0, -0.015, 0], [0, h * 0.16, 0], [0, h * 0.45, 0], [0, h, 0]], [r * (1.25 + 0.35 * roots), r * 1.12, r, r * 0.95], { seg, ends: ['open', 'open'], foot: -0.015, ring: (i, a) => 1 + [0.3 * roots + 0.05, 0.14 * roots + 0.04, 0.05, 0.04][i] * Math.cos(a * lobes + turn) + 0.05 * noise3(Math.cos(a) * 3, i, Math.sin(a) * 3, seed) }) // prettier-ignore
  // (its top on a slant, as an axe leaves it)
  body.warp((x, y, z) => [x, y > h * 0.9 ? y + (x * Math.cos(turn) + z * Math.sin(turn)) * slope * Math.min(1, h / (r * 1.5)) : y, z])
  body.paint(bark(c, seed), 0)
  mossOn(body, num(v, 'moss') * 0.8, seed, h * 1.15)
  const top = Array.from({ length: seg }, (_, k) => [0, 1, 2].map((j) => body.p[(3 * seg + k) * 3 + j]) as V3)
  const mid = top.reduce((a, p) => add(a, p, 1 / seg), [0, 0, 0] as V3)
  rings(body, add(mid, [d.bell() * r * 0.1, 0, d.bell() * r * 0.1]), top, [0, -1, 0], v.stumpHollow === true ? 0.5 : 0, 5)
  const out: Shape[] = [body]
  const many = roots > 0.35 ? lobes : 0
  for (let i = 0; i < many; i++) {
    const a = ((i * Math.PI * 2 - turn) / lobes) * -1 + Math.PI / 2 + d.bell() * 0.25
    const l = r * (0.4 + 0.9 * roots * d.in(0.6, 1.1))
    const q = Math.min(r * 0.4, h * 0.42)
    const p: V3[] = [
      round(a, r * (v.stumpHollow === true ? 0.74 : 0.5), Math.min(h * 0.45, r * 0.7)),
      round(a, r * 1.1, q * 0.62),
      round(a + d.bell() * 0.2, r + l * 0.6, q * 0.3),
      round(a + d.bell() * 0.3, r + l, -0.012),
    ]
    out.push(pipe(p, [q * 0.8, q * 0.9, q * 0.55, 0], { seg: 5, ends: ['flat', 'point'], cut: () => tone(c, 0.6) }).paint(bark(c, seed), 0))
  }
  const extra = new Shape()
  const fungi = Math.round(num(v, 'fungi') * 6)
  for (let i = 0; i < fungi; i++) {
    const a = d() * 6.3
    const n = round(a, 1)
    if (i % 3 === 2)
      mushroomAt(extra, round(a, r * 1.45, -0.01), r * 0.35, r * 0.16, round(a, 0.2), { cap: 'dome', colour: rgb(0xb8683a), under: rgb(0xead9b8), stem: rgb(0xf0e6d0), spots: 0, ring: false }, 6, d)
    else shelf(extra, add(round(a, r * 0.82), [0, h * d.in(0.35, 0.8), 0]), n, r * d.in(0.2, 0.34), rgb(0xcb8a4a))
  }
  extra.surface(0)
  for (const s of out) atGround(s, -0.015)
  const parts: Thing['parts'] = { wood: { is: 'bark', shape: merge(...out, extra), material: { roughness: 0.95, surface: { kind: 'bark', size: 0.6, bump: 1.4 } } } }
  const sprouts = Math.round(num(v, 'sprout') * 4)
  if (sprouts) {
    // it lives: young shoots out of its rim
    const s = new Shape()
    const g = shades(rgb(0x6fa044), 0.6)
    for (let i = 0; i < sprouts; i++) {
      const a = d() * 6.3
      // (in the wood, though its top slants down there)
      const lip = h + r * 0.8 * Math.sin(a + turn) * slope * Math.min(1, h / (r * 1.5))
      const foot = round(a, r * 0.8, Math.min(h * d.in(0.4, 0.75), lip * 0.85))
      const l = r * d.in(1, 1.9)
      const line = bent(foot, add(foot, round(a, r * 0.6, l * 0.4)), add(foot, round(a, r * 0.7, l)), 3)
      s.add(pipe(line, [r * 0.035, r * 0.03, r * 0.02, r * 0.01], { seg: 3 }).fill(g.dark, 0))
      for (let k = 0; k < 9; k++) {
        const p = line[1 + (k % 3)]
        const w = k * GOLDEN
        const n = unit(add(round(w, -0.55), [0, 1, 0]))
        const t = unit(add(round(w, 1), [0, 0.55, 0]))
        leafOn(s, add(p, n, r * 0.012), n, t, { kind: 'oval', size: r * 0.42, hang: 0, lift: 0.2 }, r * 0.42, deep(g, 0.4), deep(g, 0.85))
      }
    }
    parts.leaves = {
      is: 'leaf',
      shape: s,
      material: { roughness: 0.85, doubleSided: true, leaf: true, foliage: true },
      castShadow: false,
      soft: { centre: [0, 0, 0], radii: [r * 2, h * 2, r * 2], k: 0.4 },
    }
  }
  const level = Math.abs(slope) < 0.12
  return {
    parts,
    size: sizeOf(...Object.values(parts).map((q) => q.shape)),
    solids: [{ at: [0, h / 2, 0], half: [r, h / 2, r] }],
    marks: h > 0.28 && h < 0.65 ? [{ kind: 'sit', at: [0, h, 0], room: [r, r] }, ...(level ? [{ kind: 'top' as const, at: [0, h, 0] as V3, room: [r * 0.7, r * 0.7] as [number, number] }] : [])] : [],
    sway: { leaves: 0.03 },
  }
}
