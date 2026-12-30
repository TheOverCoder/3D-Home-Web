import { front } from '../body'
import { hex } from '../piece'
import { ball, block, clamp, cord, mix, path, smax, smin, smooth, type Sdf, type V3 } from '../sdf'
import { band, layer } from '../wear'
import { ONE, THREE, TWO, type Baked, type Spec } from './kit'

// What is worn beside clothes: on the hands, a wrist, round the neck and on the back.

type S = Parameters<Spec['make']>[0]
/** how far along an arm its hand begins (body.armT) */
const WRIST = 0.97

function gloves(s: S, o: { thick: number; from: number; knit?: boolean }): ReturnType<Spec['make']> {
  const { body } = s
  const at = body.armLine(1)
  const hand: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    return smin(body.handIn(ax, y, z), smax(body.bare(ax, y, z), (0.86 - body.armT(ax, y, z)) * 0.5, 0.002), 0.004)
  }
  const cuff = (x: number, y: number, z: number) => smooth(o.from + 0.075, o.from + 0.06, body.armT(x, y, z))
  const f: Sdf = (x, y, z) => smax(hand(x, y, z) - o.thick - 0.0022 * cuff(x, y, z), (o.from - body.armT(x, y, z)) * 0.51, 0.003)
  return {
    pieces: [
      {
        name: 'gloves',
        f,
        lo: [at[0] - 0.09, at[1] - 0.2, at[2] - 0.075],
        hi: [at[0] + 0.19, at[1] + 0.1, at[2] + 0.095],
        h: 0.0034,
        tris: 1900,
        kind: o.knit ? 'knit' : 'leather',
        look: (x, y, z) => ({ c: hex(ONE), c2: hex(TWO), m: clamp(0.5 + (o.from + 0.062 - body.armT(x, y, z)) * 60) }),
        uv: (x, y, z) => [Math.abs(x) * 0.7 + z, y * 1.2],
        mirror: true,
      },
    ],
    // (the arms are far out where they are made; the legs lie beyond their end too)
    cover: [(x, y, z) => (Math.abs(x) > 0.33 && body.armT(x, y, z) > o.from + 0.02 ? hand(x, y, z) - o.thick + 0.0015 : 1)],
  }
}
/** Round one wrist (the left), `t` along the arm. */
function onWrist(s: S, t: number, half: number, thick: number, out = 0.001): Sdf {
  const { body } = s
  const arm: Sdf = (x, y, z) => body.arm(body.ARM)(x, y, z)
  const plane: Sdf = (x, y, z) => (body.armT(x, y, z) - t) * 0.51
  const f = band(arm, out, thick, plane, half)
  return (x, y, z) => (x > 0 ? f(x, y, z) : 1)
}
const wristBox = (s: S, t: number): { lo: V3; hi: V3 } => {
  const c = s.body.armLine(t)
  return { lo: [c[0] - 0.06, c[1] - 0.06, c[2] - 0.06], hi: [c[0] + 0.06, c[1] + 0.06, c[2] + 0.06] }
}
function watch(s: S): ReturnType<Spec['make']> {
  const { body } = s
  const c = body.armLine(WRIST - 0.05)
  // (the face is on the back of the wrist: outwards, as the arm hangs)
  const d: V3 = [body.dir[0], body.dir[1], body.dir[2]]
  const up: V3 = [-d[1], d[0], 0]
  const l = Math.hypot(...up)
  const n: V3 = [up[0] / l, up[1] / l, 0]
  let r = 0.06
  const arm = body.arm(body.ARM)
  for (let k = 0; k < 30; k++) r -= arm(c[0] + n[0] * r, c[1] + n[1] * r, c[2]) * 0.8
  const m: V3 = [c[0] + n[0] * (r + 0.004), c[1] + n[1] * (r + 0.004), c[2]]
  const face =
    (R: number, h: number, out: number): Sdf =>
    (x, y, z) => {
      const q = [x - m[0] - n[0] * out, y - m[1] - n[1] * out, z - m[2]]
      const a = q[0] * n[0] + q[1] * n[1]
      const b = Math.hypot(q[0] - n[0] * a, q[1] - n[1] * a, q[2])
      return smax(Math.abs(a) - h, b - R, 0.0015)
    }
  const near = { lo: m.map((v) => v - 0.026) as V3, hi: m.map((v) => v + 0.026) as V3 }
  return {
    pieces: [
      { name: 'strap', f: onWrist(s, WRIST - 0.05, 0.0085, 0.0032), ...wristBox(s, WRIST - 0.05), h: 0.003, tris: 300, kind: 'leather', look: hex(ONE), uv: (x, y, z) => [x + z, y] },
      { name: 'watch', f: face(0.0165, 0.0034, 0), ...near, h: 0.0019, tris: 260, kind: 'metal', look: hex(TWO), uv: (x, y) => [x, y] },
      { name: 'glass', f: face(0.013, 0.0012, 0.0033), ...near, h: 0.0017, tris: 120, kind: 'rubber', look: hex(THREE), uv: (x, y) => [x, y] },
    ],
    cover: [],
  }
}
function bangles(s: S): ReturnType<Spec['make']> {
  return {
    pieces: [0, 1, 2].map((k) => {
      const t = WRIST - 0.05 - k * 0.026
      return {
        name: `bangle ${k}`,
        f: onWrist(s, t, 0.0034, 0.004, 0.0032),
        ...wristBox(s, t),
        h: 0.0026,
        tris: 260,
        kind: 'metal' as const,
        look: hex([ONE, TWO, ONE][k]),
        uv: (x: number, y: number): [number, number] => [x, y],
      }
    }),
    cover: [],
  }
}
/** A line round the neck lying on what is there: over the shoulders behind, down to `low` in front. */
function neckLine(on: Sdf, low: number, out: number, wide = 0.062): V3[] {
  const pts: V3[] = []
  const n = 40
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2
    const c = Math.cos(a)
    const fr = Math.max(0, c)
    const y = mix(1.435, 1.4, smooth(0, 1, fr)) - (1.4 - low) * fr ** 2.2 + 0.012 * Math.max(0, -c)
    const x = Math.sin(a) * wide * (1 - 0.25 * fr ** 3)
    // (from far out in to what it lies on)
    const d: V3 = [Math.sin(a) * 0.35, 0.25 * (1 - fr), c]
    const l = Math.hypot(...d)
    let r = 0.2
    const at = (q: number): V3 => [x + (d[0] / l) * q, y + (d[1] / l) * q, (d[2] / l) * q]
    for (let j = 0; j < 40; j++) r -= (on(...at(r)) - out) * 0.7
    pts.push(at(r))
  }
  return [...pts, pts[0], pts[1]]
}
function necklace(s: S, o: { low: number; beads?: number; pendant?: boolean; out: number }): ReturnType<Spec['make']> {
  const on = s.body.bare
  const line = neckLine(on, o.low, o.out)
  const pieces: Baked[] = []
  const box = { lo: [-0.13, o.low - 0.05, -0.13] as V3, hi: [0.13, 1.52, 0.26] as V3 }
  if (o.beads) {
    // evenly along the line
    const len = [0]
    for (let k = 1; k < line.length - 1; k++) len.push(len[k - 1] + Math.hypot(...line[k].map((v, a) => v - line[k - 1][a])))
    const all = len[len.length - 1]
    const n = Math.round(all / (o.beads * 2.05))
    const at = Array.from({ length: n }, (_, j) => {
      const w = (j / n) * all
      const k = Math.max(
        1,
        len.findIndex((v) => v >= w),
      )
      const t = (w - len[k - 1]) / (len[k] - len[k - 1])
      return line[k - 1].map((v, a) => mix(v, line[k][a], t)) as V3
    })
    const balls = at.map((c) => ball(c, o.beads!))
    pieces.push({
      name: 'beads',
      f: (x, y, z) => {
        let d = 1
        for (const b of balls) d = Math.min(d, b(x, y, z))
        return d
      },
      ...box,
      h: 0.0028,
      tris: 1500,
      kind: 'rubber',
      look: (x, y, z) => {
        let [best, k] = [9, 0]
        for (const [j, b] of balls.entries()) {
          const d = b(x, y, z)
          if (d < best) [best, k] = [d, j]
        }
        return { c: hex([ONE, TWO, ONE, THREE][k % 4]) }
      },
      uv: (x, y) => [x, y],
    })
  } else pieces.push({ name: 'chain', f: cord(path(line, 0.0021)), ...box, h: 0.0026, tris: 700, kind: 'metal', look: hex(ONE), uv: (x, y) => [x, y] })
  if (o.pendant) {
    const y = o.low - 0.012
    const z = front(on, 0, y) + 0.004
    pieces.push({
      name: 'pendant',
      f: block([0, y, z], [0.0105, 0.013, 0.003], 0.0028, [0, 0, 0.785]),
      lo: [-0.03, y - 0.03, z - 0.012],
      hi: [0.03, y + 0.03, z + 0.012],
      h: 0.0019,
      tris: 160,
      kind: 'metal',
      look: hex(TWO),
      uv: (x, yy) => [x, yy],
      way: { whole: true },
    })
  }
  return { pieces, cover: [] }
}
const OFF = 0.019
function backpack(s: S): ReturnType<Spec['make']> {
  const { body } = s
  const on = body.trunk(0.45, 0.0125)
  const w = body.b.chest
  const zAt = (y: number) => {
    let z = -0.3
    for (let k = 0; k < 40; k++) z += on(0.05, y, z) * 0.8
    return z
  }
  const z0 = zAt(1.25) - 0.012
  const bag = smoothBag([0, 1.215, z0 - 0.062], [0.128, 0.165, 0.062], 0.038)
  const pocket = smoothBag([0, 1.135, z0 - 0.13], [0.096, 0.072, 0.024], 0.02)
  const lid: Sdf = (x, y, z) => smax(bag(x, y, z) - 0.006, 1.305 + 0.03 * (Math.abs(x) / 0.13) ** 2 - y, 0.004)
  const strap = (x: number, y: number, z: number) => {
    const xs = mix(z > -0.02 ? mix(0.105 * w, 0.08 * w, smooth(1.1, 1.36, y)) + 0.075 * smooth(1.22, 1.08, y) : 0.078 * w, 0.115, smooth(-0.02, -0.09, z) * smooth(1.24, 1.1, y))
    return Math.max(Math.abs(Math.abs(x) - xs) - 0.0185, 1.06 - y, z < -0.02 ? (y > 1.2 ? 1.3 - y : y - 1.12) : -1)
  }
  const all: Baked[] = [
    { name: 'straps', f: layer(on, OFF - 0.0125, 0.006, strap, 0), lo: [0, 1.03, -0.26], hi: [0.2, 1.5, 0.3], h: 0.0052, tris: 900, kind: 'cloth', look: hex(TWO), mirror: true, uv: (x, y) => [x, y] },
    {
      name: 'bag',
      f: (x, y, z) => smin(bag(x, y, z), pocket(x, y, z), 0.004),
      lo: [-0.15, 1.02, z0 - 0.18],
      hi: [0.15, 1.42, z0 + 0.02],
      h: 0.0068,
      tris: 1100,
      kind: 'cloth',
      look: hex(ONE),
      uv: (x, y, z) => [x + z, y],
    },
    { name: 'lid', f: lid, lo: [-0.16, 1.28, z0 - 0.15], hi: [0.16, 1.43, z0 + 0.02], h: 0.0062, tris: 420, kind: 'leather', look: hex(TWO), uv: (x, y, z) => [x, y + z] },
    {
      name: 'buckle',
      f: block([0, 1.205, z0 - 0.156], [0.013, 0.0095, 0.004], 0.002),
      lo: [-0.03, 1.18, z0 - 0.17],
      hi: [0.03, 1.23, z0 - 0.14],
      h: 0.0028,
      tris: 90,
      kind: 'metal',
      look: hex(THREE),
      uv: (x, y) => [x, y],
      way: { whole: true },
    },
  ]
  return { pieces: all.map((q) => ({ ...q, bones: q.name === 'straps' ? undefined : s.rigid('chest'), way: { ...q.way, off: OFF } })), cover: [] }
}
const smoothBag = (c: V3, h: V3, r: number): Sdf => block(c, h, r)
function satchel(s: S): ReturnType<Spec['make']> {
  const { body } = s
  const on = body.trunk(0.45, 0.0125)
  // from the right shoulder down to the left hip
  let side = 0.3
  for (let k = 0; k < 40; k++) side -= (on(side, 0.96, -0.03) - OFF + 0.004) * 0.7
  const y0 = 0.93
  const strap = (x: number, y: number) => {
    const t = clamp((x + 0.075) / (side + 0.06))
    const at = mix(1.4, 1.0, t)
    return Math.max(Math.abs(y - at) * 0.8 - 0.014, -0.115 - x, x - side - 0.02)
  }
  const bag = block([side + 0.036, y0, -0.03], [0.03, 0.078, 0.104], 0.016)
  const flap: Sdf = (x, y, z) => smax(bag(x, y, z) - 0.005, y0 - 0.022 - 0.02 * Math.cos((z + 0.03) * 16) - y, 0.003)
  const all: Baked[] = [
    { name: 'strap', f: layer(on, OFF - 0.0125, 0.005, strap, 0), lo: [-0.2, 0.94, -0.26], hi: [0.27, 1.5, 0.32], h: 0.0056, tris: 1000, kind: 'leather', look: hex(TWO), uv: (x, y) => [x, y] },
    {
      name: 'bag',
      f: bag,
      lo: [side - 0.02, y0 - 0.1, -0.12],
      hi: [side + 0.1, y0 + 0.1, 0.14],
      h: 0.0056,
      tris: 520,
      kind: 'leather',
      look: hex(ONE),
      uv: (_x, y, z) => [z, y],
      bones: s.rigid('hips'),
    },
    {
      name: 'flap',
      f: flap,
      lo: [side - 0.02, y0 - 0.08, -0.13],
      hi: [side + 0.1, y0 + 0.1, 0.15],
      h: 0.0052,
      tris: 420,
      kind: 'leather',
      look: hex(ONE),
      uv: (_x, y, z) => [z, y],
      bones: s.rigid('hips'),
    },
    {
      name: 'buckle',
      f: block([side + 0.072, y0 - 0.03, -0.03], [0.003, 0.011, 0.009], 0.002),
      lo: [side + 0.055, y0 - 0.05, -0.01],
      hi: [side + 0.075, y0 - 0.01, 0.035],
      h: 0.0027,
      tris: 80,
      kind: 'metal',
      look: hex(THREE),
      uv: (_x, y, z) => [z, y],
      bones: s.rigid('hips'),
      way: { whole: true },
    },
  ]
  return { pieces: all.map((q) => ({ ...q, way: { off: OFF, whole: q.name !== 'strap' } })), cover: [] }
}
export const EXTRAS: Spec[] = [
  { id: 'gloves', slot: 'hands', name: 'כפפות עבודה', colors: ['#3f5a48', '#2c4235'], make: (s) => gloves(s, { thick: 0.0034, from: 0.885 }) },
  { id: 'gloves-wool', slot: 'hands', name: 'כפפות צמר', colors: ['#c8473f', '#f4ecdc'], cloth: true, make: (s) => gloves(s, { thick: 0.0042, from: 0.86, knit: true }) },
  { id: 'watch', slot: 'wrist', name: 'שעון', colors: ['#5a3420', '#d9b04a', '#f4efe4'], make: watch },
  { id: 'bangles', slot: 'wrist', name: 'צמידים', colors: ['#d9b04a', '#c8473f'], make: bangles },
  { id: 'chain', slot: 'jewel', name: 'שרשרת', colors: ['#d9b04a', '#c8473f'], make: (s) => necklace(s, { low: 1.305, pendant: true, out: 0.003 }) },
  { id: 'beads', slot: 'jewel', name: 'חרוזים', colors: ['#c8473f', '#e0a63a', '#2f7f7b'], make: (s) => necklace(s, { low: 1.31, beads: 0.0078, out: 0.0075 }) },
  { id: 'backpack', slot: 'back', name: 'תרמיל', colors: ['#47678c', '#8a5a34', '#d9b04a'], cloth: true, make: backpack },
  { id: 'satchel', slot: 'back', name: 'תיק צד', colors: ['#8a5a34', '#5a3820', '#d9b04a'], make: satchel },
]
