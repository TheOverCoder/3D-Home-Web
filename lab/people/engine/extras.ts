import { front } from '../body'
import { hex } from '../piece'
import { ball, block, clamp, cord, cross, mix, norm, path, smax, smin, smooth, type Sdf, type V3 } from '../sdf'
import { along3, Hull, mid3 } from '../../engines/clothes/form'
import { band, sleeveless } from '../wear'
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
/** A strap laid on the trunk along the places `at` (near it is near enough), each found on the cloth: a flat band `half` wide
 *  each way. Where the trunk is hollow it goes straight across, as a strap that carries something does. */
function strap(name: string, on: Sdf, at: ArrayLike<number>, half: number, thick: number, kind: 'cloth' | 'leather', mirror: boolean, bones: Baked['bones'], round = false): Baked {
  const e = 0.002
  const out = (p: V3): V3 => norm([on(p[0] + e, p[1], p[2]) - on(p[0] - e, p[1], p[2]), on(p[0], p[1] + e, p[2]) - on(p[0], p[1] - e, p[2]), on(p[0], p[1], p[2] + e) - on(p[0], p[1], p[2] - e)])
  /** to `off` metres over the cloth (`least`: only if it lies lower) */
  const onto = (p: V3, off: number, least = false): V3 => {
    let q = p
    for (let k = 0; k < 12; k++) {
      const d = off - on(...q)
      if (least && d <= 0) break
      q = along3(q, out(q), d * 0.8)
    }
    return q
  }
  const lies = OFF - 0.0125
  let line: V3[] = Array.from({ length: at.length / 3 }, (_, k) => onto([at[k * 3], at[k * 3 + 1], at[k * 3 + 2]], lies))
  const n = line.length
  const by = (k: number) => (round ? (k + n) % n : clamp(k, 0, n - 1))
  for (let pass = 0; pass < 14; pass++) line = line.map((p, k) => (!round && (k === 0 || k === n - 1) ? p : onto(mid3(p, mid3(line[by(k - 1)], line[by(k + 1)], 0.5), 0.6), lies, true)))
  const rows = [
    [-1, -0.003],
    [-1, thick * 0.6],
    [-0.86, thick],
    [0.86, thick],
    [1, thick * 0.6],
    [1, -0.003],
  ].map(([w, up]) =>
    line.map((p, k) => {
      const [a, b] = [line[by(k - 1)], line[by(k + 1)]]
      const side = norm(cross(out(p), [b[0] - a[0], b[1] - a[1], b[2] - a[2]]))
      const q = onto(along3(p, side, w * half), lies, true)
      return along3(q, out(q), up)
    }),
  )
  const h = new Hull().lay(rows, { round, sharp: [1, 4], tell: (_r, _k, q) => ({ uv: [q.v, q.u], seam: [Math.min(q.v, half * 2 + thick * 2 - q.v) - thick - 0.003, q.u, 9, 0] }) })
  return h.piece(name, kind, [TWO], { mirror, bones })
}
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
  // (from the bag's top over the shoulder, down beside the chest, and under the arm back to the bag's foot)
  const way: V3[] = [
    [0.07 * w, 1.36, z0 - 0.03],
    [0.076 * w, 1.43, -0.03],
    [0.084 * w, 1.38, 0.06],
    [0.1 * w, 1.29, 0.1],
    [0.118 * w, 1.21, 0.1],
    [0.15 * w, 1.145, 0.05],
    [0.16 * w, 1.11, -0.03],
    [0.115 * w, 1.09, z0 - 0.02],
  ]
  const line = path(
    way,
    way.map(() => 1),
    { steps: 5 },
  )
  const all: Baked[] = [
    strap('straps', on, line.p, 0.0165, 0.005, 'cloth', true, sleeveless(body)),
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
  // from the right shoulder down round the left hip to the bag, which hangs behind the hip: beside it hangs a hand
  const turn = 2.42
  const [sx, sz] = [Math.sin(turn), Math.cos(turn)]
  const y0 = 0.945
  let far = 0.3
  for (let k = 0; k < 40; k++) far -= (on(sx * far, y0 + 0.04, sz * far) - OFF + 0.006) * 0.7
  const [top, foot]: V3[] = [
    [-0.088, 1.43, -0.025],
    [sx * far, y0 + 0.085, sz * far],
  ]
  const m = mid3(top, foot, 0.5)
  const N = 56
  const at = Array.from({ length: N }, (_, k) => {
    const a = (k / N) * Math.PI * 2
    const [c, z] = [Math.cos(a) * 1.05, Math.sin(a) * 0.2]
    return [m[0] + (top[0] - m[0]) * c - z * 0.25, m[1] + (top[1] - m[1]) * c, m[2] + (top[2] - m[2]) * c + z] as V3
  }).flat()
  /** the bag's own space: `x` out from the body, `z` along it */
  const own =
    (f: Sdf): Sdf =>
    (x, y, z) =>
      f(x * sx + z * sz - far, y, z * sx - x * sz)
  const bag = block([0.03, y0, 0], [0.026, 0.074, 0.1], 0.016)
  const flap: Sdf = (x, y, z) => smax(bag(x, y, z) - 0.0075, y0 - 0.022 - 0.02 * Math.cos(z * 16) - y, 0.003)
  const lo = (r: number, y: number): V3 => [sx * (far + 0.03) - r, y0 - y, sz * (far + 0.03) - r]
  const hi = (r: number, y: number): V3 => [sx * (far + 0.03) + r, y0 + y, sz * (far + 0.03) + r]
  const uv = (x: number, y: number, z: number): [number, number] => [z * sx - x * sz, y]
  const bones = s.rigid('hips')
  const buckle = block([0.065, y0 - 0.03, 0], [0.003, 0.011, 0.009], 0.002)
  const all: Baked[] = [
    strap('strap', on, at, 0.0145, 0.0045, 'leather', false, sleeveless(body), true),
    { name: 'bag', f: own(bag), lo: lo(0.115, 0.09), hi: hi(0.115, 0.09), h: 0.0056, tris: 520, kind: 'leather', look: hex(ONE), uv, bones },
    { name: 'flap', f: own(flap), lo: lo(0.12, 0.09), hi: hi(0.12, 0.095), h: 0.0052, tris: 420, kind: 'leather', look: hex(ONE), uv, bones },
    { name: 'buckle', f: own(buckle), lo: lo(0.06, 0.05), hi: hi(0.06, 0.02), h: 0.0027, tris: 80, kind: 'metal', look: hex(THREE), uv, bones, way: { whole: true } },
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
