import { Shape, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, mixed } from './bench'
import { circle, steps } from './form'
import type { Plan } from './looks'

// What is painted: the pictures on the walls, and what one sees out of the windows. Each is flat pieces of colour one
// over another, drawn round the middle: from −1 to 1 up, from −k to k across, `k` as wide as the frame is for its height.

type P2 = [number, number]
export type Patch = { p: P2[]; c: V3 }

type Reach = { x0: number; x1: number; z0: number; z1: number; k: number }
/** Pieces of colour as one sheet, seen from above (x, z). `rise`: how far one lies over those it covers, all of them
 *  together no more than two millimetres. */
export function sheet(list: readonly Patch[], y: number, rise = 0): Shape {
  const s = new Shape()
  const all: Reach[] = []
  if (rise)
    for (const { p } of list) {
      const r: Reach = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, k: 0 }
      for (const [x, z] of p) {
        r.x0 = Math.min(r.x0, x)
        r.x1 = Math.max(r.x1, x)
        r.z0 = Math.min(r.z0, z)
        r.z1 = Math.max(r.z1, z)
      }
      for (const q of all) if (q.k >= r.k && q.x0 < r.x1 - 1e-5 && q.x1 > r.x0 + 1e-5 && q.z0 < r.z1 - 1e-5 && q.z1 > r.z0 + 1e-5) r.k = q.k + 1
      all.push(r)
    }
  const step = Math.min(rise, 0.002 / Math.max(1, ...all.map((r) => r.k)))
  for (const [nth, { p, c }] of list.entries()) {
    const up = rise ? all[nth].k * step : 0
    let area = 0
    p.forEach(([x, z], k) => (area += x * p[(k + 1) % p.length][1] - p[(k + 1) % p.length][0] * z))
    const v = p.map(([x, z]) => s.vertex(x, y + up, z, c, 0))
    for (let k = 1; k + 1 < v.length; k++) {
      if (area > 0) s.i.push(v[0], v[k + 1], v[k])
      else s.i.push(v[0], v[k], v[k + 1])
    }
  }
  return s
}
const SIDES: [axis: 0 | 1, sign: 1 | -1][] = [[0, 1], [0, -1], [1, 1], [1, -1]] // prettier-ignore
/** What of a shape is within a rectangle round the middle. */
function within(p: P2[], w: number, h: number): P2[] {
  let out = p
  for (const [a, sign] of SIDES) {
    const most = a ? h : w
    const from = out
    out = []
    for (let k = 0; k < from.length; k++) {
      const [q, r] = [from[k], from[(k + 1) % from.length]]
      const [dq, dr] = [most - q[a] * sign, most - r[a] * sign]
      if (dq >= 0) out.push(q)
      if (dq >= 0 !== dr >= 0) {
        const t = dq / (dq - dr)
        out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t])
      }
    }
    if (out.length < 3) return []
  }
  // (no two of its corners on one spot)
  return out.filter(([x, y], k) => Math.hypot(x - out[(k + 1) % out.length][0], y - out[(k + 1) % out.length][1]) > 1e-4)
}
export const cropped = (l: readonly Patch[], k: number): Patch[] => l.map(({ p, c }) => ({ p: within(p, k, 1), c })).filter((q) => q.p.length > 2)

const disc = (x: number, y: number, r: number, c: V3, n = 10, ry = r): Patch => ({ p: circle(r, n, ry).map(([u, v]): P2 => [x + u, y + v]), c })
const box = (x0: number, x1: number, y0: number, y1: number, c: V3): Patch => ({ p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c }) // prettier-ignore
const poly = (c: V3, ...p: P2[]): Patch => ({ p, c })
/** Land from below up to a line that rolls. */
const land = (k: number, at: (x: number) => number, c: V3, n = 6): Patch[] => {
  const xs = steps(-k, k, n)
  return xs.slice(1).map((x, i) => ({ p: [[xs[i], -1], [x, -1], [x, at(x)], [xs[i], at(xs[i])]], c })) // prettier-ignore
}
const roll =
  (y: number, r: number, at: number, long = 1.8) =>
  (x: number) =>
    y + r * Math.cos((x - at) * long)
const FIR: [number, number, number][] = [[0.14, 0.56, 0.32], [0.4, 0.8, 0.25], [0.64, 1, 0.17]] // prettier-ignore
const fir = (x: number, y: number, h: number, c: V3, snow?: V3): Patch[] => [
  box(x - h * 0.05, x + h * 0.05, y - h * 0.02, y + h * 0.2, hex('#5d4532')),
  ...FIR.flatMap(([a, b, w]) => {
    const l = [poly(c, [x - w * h, y + a * h], [x + w * h, y + a * h], [x, y + b * h])]
    const t = b - (b - a) * 0.42
    if (snow) l.push(poly(snow, [x - w * h * 0.42, y + t * h], [x + w * h * 0.42, y + t * h], [x, y + b * h]))
    return l
  }),
]
const tree = (x: number, y: number, h: number, c: V3): Patch[] => [
  box(x - h * 0.05, x + h * 0.05, y, y + h * 0.5, hex('#6b4a34')),
  disc(x - h * 0.17, y + h * 0.56, h * 0.24, lit(c, 0.9), 9),
  disc(x + h * 0.17, y + h * 0.6, h * 0.23, lit(c, 0.95), 9),
  disc(x, y + h * 0.76, h * 0.26, c, 9),
]
const cottage = (x: number, y: number, w: number, wall: V3, roof: V3, light = hex('#5d7f8c')): Patch[] => [
  box(x - w / 2, x + w / 2, y, y + w * 0.62, wall),
  poly(roof, [x - w * 0.62, y + w * 0.6], [x + w * 0.62, y + w * 0.6], [x + w * 0.3, y + w * 1.05], [x - w * 0.3, y + w * 1.05]),
  box(x - w * 0.08, x + w * 0.1, y, y + w * 0.36, lit(roof, 0.8)),
  box(x + w * 0.2, x + w * 0.38, y + w * 0.22, y + w * 0.42, light),
  box(x - w * 0.36, x - w * 0.18, y + w * 0.22, y + w * 0.42, light),
]
const cloud = (x: number, y: number, r: number, c: V3): Patch[] => [
  disc(x, y, r, c, 9, r * 0.42),
  disc(x + r * 0.8, y - r * 0.08, r * 0.7, c, 8, r * 0.3),
  disc(x + r * 0.2, y + r * 0.25, r * 0.6, c, 8, r * 0.4),
]
const boat = (x: number, y: number, r: number, hull: V3, sail: V3): Patch[] => [
  poly(hull, [x - r, y], [x + r, y], [x + r * 0.7, y - r * 0.4], [x - r * 0.75, y - r * 0.4]),
  poly(sail, [x - r * 0.05, y + r * 0.1], [x - r * 0.05, y + r * 1.7], [x + r * 0.85, y + r * 0.1]),
  poly(lit(sail, 0.88), [x - r * 0.15, y + r * 0.1], [x - r * 0.15, y + r * 1.4], [x - r * 0.7, y + r * 0.1]),
]
const bloom = (x: number, y: number, r: number, c: V3, eye: V3, n = 6): Patch[] => [
  ...Array.from({ length: n }, (_, k) => disc(x + Math.cos((k * 6.2832) / n) * r * 0.62, y + Math.sin((k * 6.2832) / n) * r * 0.62, r * 0.46, k % 2 ? lit(c, 0.92) : c, 7)),
  disc(x, y, r * 0.34, eye, 8),
]
const leafAt = (x: number, y: number, l: number, a: number, c: V3, w = 0.26): Patch => {
  const at = (u: number, v: number): P2 => [x + Math.cos(a) * u * l - Math.sin(a) * v * l, y + Math.sin(a) * u * l + Math.cos(a) * v * l]
  return poly(c, at(0, 0), at(0.35, w), at(0.75, w * 0.6), at(1, 0), at(0.75, -w * 0.6), at(0.35, -w))
}
const bird = (x: number, y: number, r: number, c: V3, beak: V3, way: number): Patch[] => [
  poly(lit(c, 0.8), [x - way * r * 0.8, y + r * 0.1], [x - way * r * 1.7, y + r * 0.5], [x - way * r * 1.5, y - r * 0.05]),
  disc(x, y, r, c, 11, r * 0.78),
  disc(x + way * r * 0.72, y + r * 0.6, r * 0.5, c, 9),
  leafAt(x + way * r * 0.2, y + r * 0.15, r * 1.1, way > 0 ? Math.PI * 1.05 : -0.15, lit(c, 0.72)),
  poly(beak, [x + way * r * 1.15, y + r * 0.72], [x + way * r * 1.6, y + r * 0.56], [x + way * r * 1.14, y + r * 0.44]),
  disc(x + way * r * 0.85, y + r * 0.7, r * 0.08, hex('#2f2a28'), 6),
]

// ───────────────────────────── on the walls ─────────────────────────────

/** `c`: a colour, paler by a share, as the paint of an old picture is. */
type Paint = (k: number, d: Dice, c: (h: string, pale?: number) => V3, p: Plan) => Patch[]
const PAPER = '#f4ecdb'
export const PAINTINGS: Record<string, Paint> = {
  hills: (k, d, c, p) => [
    box(-k, k, -1, 1, c(p.wall, 0.3)),
    disc(k * d.in(-0.4, 0.5), 0.45, 0.24, c(p.accent)),
    ...land(k, roll(0, 0.24, -0.5), lit(c(p.cloth, 0.35), 0.9)),
    ...land(k, roll(-0.28, 0.2, 0.5), lit(c(p.cloth, 0.1), 0.78)),
    ...land(k, roll(-0.62, 0.16, -0.3), lit(c(p.paint), 0.62)),
  ],
  sea: (k, d, c, p) => [
    box(-k, k, -1, 0, c('#5f9db0', 0.1)),
    box(-k, k, 0, 1, c('#f1dfc0')),
    disc(k * 0.45, 0.42, 0.2, c(p.accent)),
    box(-k, k, -0.42, -0.36, c('#7fb4c0')),
    box(-k, k, -0.74, -0.68, c('#7fb4c0')),
    ...boat(k * d.in(-0.5, 0), -0.12, 0.38, c('#7a4a34'), c('#fbf5e6')),
  ],
  shapes: (k, _d, c, p) => [
    box(-k, k, -1, 1, c('#f2e8d4')),
    disc(-0.2 * k, 0.32, 0.44, c(p.accent)),
    box(-0.72 * k, 0.2 * k, -0.75, 0.1, c(p.cloth)),
    disc(0.4 * k, -0.2, 0.32, c(p.second)),
    box(0.14 * k, 0.8 * k, -0.86, -0.72, c(p.paint)),
  ],
  flower: (k, _d, c, p) => [
    box(-k, k, -1, 1, c(p.wall, 0.4)),
    box(-0.03, 0.03, -0.55, 0.3, c('#5f7f45')),
    leafAt(0, -0.32, 0.46, 0.7, c('#6f8f4c')),
    leafAt(0, -0.3, 0.46, Math.PI - 0.7, c('#7f9f58')),
    ...bloom(0, 0.36, 0.42, c(p.accent), c('#f0c04a')),
    poly(c(p.cloth), [-0.24, -0.5], [0.24, -0.5], [0.17, -0.92], [-0.17, -0.92]),
  ],
  arches: (k, _d, c, p) => [
    box(-k, k, -1, 1, c('#f3e9d6')),
    ...[p.accent, '#f3e9d6', p.cloth, '#f3e9d6', p.paint].map((q, i): Patch => {
      const r = Math.min(0.78, k * 0.8) * (1 - i * 0.19)
      return { p: [[-r, -0.8], [r, -0.8], ...steps(0, Math.PI, 10).map((t): P2 => [Math.cos(t) * r, Math.sin(t) * r])], c: c(q) } // prettier-ignore
    }),
  ],
  field: (k, d, c) => [
    box(-k, k, -1, 1, c('#cfe0dc')),
    ...cloud(-k * 0.5, 0.6, 0.2, c('#ffffff')),
    ...land(k, roll(-0.2, 0.12, 0.2), c('#c9b25a')),
    ...land(k, roll(-0.52, 0.14, -0.6), c('#8fa05a')),
    ...tree(k * 0.45, -0.2, 0.9, c('#5f8048')),
    ...cottage(-k * d.in(0.3, 0.5), -0.34, 0.46, c('#f2e6d0'), c('#b5563c')),
  ],
  mountains: (k, _d, c, p) => [
    box(-k, k, -1, 1, c(p.second, 0.35)),
    disc(k * 0.4, 0.5, 0.22, c('#fbf3dd')),
    poly(c(p.cloth, 0.3), [-k * 1.2, -0.6], [k * 0.4, -0.6], [-k * 0.4, 0.62]),
    poly(c('#f8f3e6'), [-k * 0.57, 0.35], [-k * 0.23, 0.35], [-k * 0.4, 0.62]),
    poly(c(p.cloth), [-k * 0.3, -0.7], [k * 1.3, -0.7], [k * 0.45, 0.34]),
    poly(c('#f8f3e6'), [k * 0.31, 0.12], [k * 0.63, 0.12], [k * 0.45, 0.34]),
    ...land(k, roll(-0.62, 0.07, 0), lit(c(p.paint), 0.7)),
  ],
  forest: (k, d, c) => [
    box(-k, k, -1, 1, c('#dfe6d6')),
    disc(-k * 0.3, 0.5, 0.2, c('#f2d08a')),
    ...land(k, roll(-0.4, 0.06, 0), c('#a9b98a')),
    ...steps(-k * 0.9, k * 0.9, 4).flatMap((x, i) => fir(x, -0.62 - (i % 2) * 0.1, d.of(i).in(0.9, 1.35), c(i % 2 ? '#3f6650' : '#5b8264'))),
    ...land(k, roll(-0.72, 0, 0), c('#7f9a68'), 1),
  ],
  bird: (k, d, c, p) => [
    box(-k, k, -1, 1, c(PAPER)),
    poly(c('#7a5a42'), [-k, -0.5], [k, -0.28], [k, -0.2], [-k, -0.4]),
    leafAt(k * 0.45, -0.26, 0.5, 0.9, c('#7f9f58')),
    leafAt(-k * 0.6, -0.4, 0.46, 2, c('#6f8f4c')),
    leafAt(k * 0.7, -0.24, 0.42, -0.9, c('#8fae5a')),
    ...bird(0, 0.04, Math.min(0.42, k * 0.42), c(d.pick([p.accent, p.cloth, '#4f7f9a'])), c('#e0a03c'), d.pick([-1, 1])),
  ],
  lemons: (k, _d, c) => [
    box(-k, k, -1, 1, c('#dfe9e4')),
    ...([[-0.35, 0.35], [0.3, 0.05], [-0.15, -0.45]] as P2[]).flatMap(([x, y], i): Patch[] => [
      leafAt(x * k, y + 0.2, 0.5, i % 2 ? 0.4 : 2.6, c('#5f8a45')),
      leafAt(x * k, y + 0.22, 0.42, i % 2 ? 1.5 : 1.2, c('#7fa050')),
      disc(x * k, y, 0.26, c('#f0c63a'), 11, 0.32),
      disc(x * k - 0.08, y + 0.08, 0.07, c('#fae58c'), 7),
    ]), // prettier-ignore
  ],
  fish: (k, d, c, p) => [
    box(-k, k, -1, 1, c('#d9e8e6')),
    ...[0.5, 0, -0.5].flatMap((y, i): Patch[] => {
      const w = i % 2 ? -1 : 1
      const x = k * d.of(i).in(-0.18, 0.18)
      const q = c([p.accent, p.cloth, '#e08a4a'][i])
      return [poly(lit(q, 0.8), [x - w * 0.3, y], [x - w * 0.62, y + 0.2], [x - w * 0.62, y - 0.2]), disc(x, y, 0.38, q, 11, 0.17), disc(x + w * 0.24, y + 0.04, 0.035, c('#2f2a28'), 6)]
    }),
  ],
  leaves: (k, d, c) => [
    box(-k, k, -1, 1, c(PAPER)),
    box(-0.018, 0.018, -0.85, 0.7, c('#5f7f45')),
    ...Array.from({ length: 9 }, (_, i) =>
      leafAt(0, -0.6 + i * 0.16, Math.min(0.62, k * 0.75) * (1 - i * 0.045), i % 2 ? 0.55 : Math.PI - 0.55, c(d.of(i).pick(['#6f8f4c', '#5f8a55', '#87a565'])), 0.2),
    ),
  ],
  vase: (k, d, c, p) => [
    box(-k, k, -1, 1, c(p.wall, 0.3)),
    box(-k, k, -1, -0.62, c(p.second)),
    ...[-0.32, 0, 0.32].flatMap((x, i): Patch[] => {
      const y = 0.4 + (i % 2) * 0.2
      return [poly(c('#5f7f45'), [-0.02, -0.1], [0.02, -0.1], [x + 0.02, y], [x - 0.02, y]), ...bloom(x, y + 0.02, 0.24, c([p.accent, '#f3e6d0', p.paint][i]), c('#f0c04a'), 5)]
    }),
    poly(c(d.pick([p.cloth, p.accent])), [-0.14, 0], [0.14, 0], [0.26, -0.4], [0.16, -0.76], [-0.16, -0.76], [-0.26, -0.4]),
  ],
  cat: (k, d, c, p) => {
    const q = c(d.pick(['#5a4a44', '#d08a4a', '#8a8a88', '#3f4650']))
    const eye = (x: number) => [disc(x, 0.16, 0.055, c('#f0d060'), 7), disc(x, 0.16, 0.025, c('#2a2422'), 5, 0.05)]
    return [
      box(-k, k, -1, 1, c(p.second)),
      disc(0, -0.1, Math.min(0.78, k * 0.9), c(p.accent, 0.35), 16),
      disc(0, -0.62, 0.42, q, 12, 0.5),
      poly(q, [-0.3, 0.2], [-0.27, 0.56], [-0.04, 0.34]),
      poly(q, [0.3, 0.2], [0.27, 0.56], [0.04, 0.34]),
      disc(0, 0.12, 0.33, q, 12, 0.29),
      ...eye(-0.12),
      ...eye(0.12),
      poly(c('#d98f94'), [-0.04, 0.06], [0.04, 0.06], [0, 0.01]),
    ]
  },
  balloon: (k, _d, c, p) => [
    box(-k, k, -1, 1, c('#cfe2ea')),
    ...cloud(-k * 0.6, -0.3, 0.24, c('#ffffff')),
    ...cloud(k * 0.3, 0.74, 0.18, c('#ffffff')),
    poly(c(p.accent), [-0.4, 0.12], [0.4, 0.12], [0.1, -0.36], [-0.1, -0.36]),
    disc(0, 0.28, 0.46, c(p.accent), 14),
    poly(c('#f6ead0'), [-0.2, 0.05], [0.2, 0.05], [0.05, -0.36], [-0.05, -0.36]),
    disc(0, 0.28, 0.22, c('#f6ead0'), 12, 0.46),
    box(-0.1, 0.1, -0.66, -0.5, c('#8a5a36')),
  ],
  sun: (k, _d, c, p) => {
    const w = Math.min(1, k)
    return [
      box(-k, k, -1, 1, c('#f3e6cc')),
      ...Array.from({ length: 9 }, (_, i): Patch => {
        const a = (i / 8) * Math.PI
        const q = (o: number, r: number): P2 => [Math.cos(a + o) * r * w, -0.4 + Math.sin(a + o) * r]
        return poly(c(i % 2 ? p.accent : p.cloth), q(-0.1, 0.5), q(-0.12, 1.15), q(0.12, 1.15), q(0.1, 0.5))
      }),
      disc(0, -0.4, 0.42 * w, c(p.accent), 14, 0.42),
      box(-k, k, -1, -0.4, c(p.paint)),
      box(-k, k, -0.72, -0.66, c('#f3e6cc')),
    ]
  },
  portrait: (k, d, c, p) => [
    box(-k, k, -1, 1, c('#5a5244')),
    disc(0, 0.1, Math.min(0.7, k * 0.9), c('#7a705c'), 14, 0.9),
    disc(0, 0.16, 0.29, c(d.of('hair').pick(['#5a3a2a', '#8a8078', '#3a2a24'])), 12, 0.42),
    poly(c(d.of('coat').pick([p.cloth, p.paint, '#4a3f52'])), [-0.62, -1], [0.62, -1], [0.44, -0.44], [0.14, -0.26], [-0.14, -0.26], [-0.44, -0.44]),
    poly(c('#f1e8d6'), [-0.12, -0.24], [0.12, -0.24], [0, -0.66]),
    box(-0.09, 0.09, -0.32, -0.08, c('#d9a684')),
    disc(0, 0.1, 0.21, c('#e6b592'), 12, 0.28),
  ],
  map: (k, d, c) => [
    box(-k, k, -1, 1, c('#e4d6b0')),
    box(-k * 0.92, k * 0.92, -0.9, 0.9, c('#b9d0cc')),
    ...Array.from({ length: 5 }, (_, i): Patch => {
      const q = d.of(i)
      const [x, y] = [k * (-0.6 + i * 0.3), q.in(-0.5, 0.5)]
      const p = Array.from({ length: 9 }, (_v, j): P2 => {
        const r = q.of(j).in(0.18, 0.34)
        return [x + Math.cos(j * 0.698) * r, y + Math.sin(j * 0.698) * r]
      })
      return { p, c: c(['#d8b878', '#a9b078', '#c9a868', '#d09a6a', '#b9b888'][i]) }
    }),
  ],
  weave: (k, _d, c, p) => [
    box(-k, k, -1, 1, c(PAPER)),
    ...[0, 1, 2, 3].flatMap((i): Patch[] => {
      const y = 0.75 - i * 0.5
      const q = c([p.cloth, p.accent, p.paint, p.second][i])
      if (i % 2) return [box(-k, k, y - 0.2, y + 0.16, q)]
      return steps(-k, k, 4).slice(1).map((x): Patch => poly(q, [x - k / 2, y - 0.2], [x, y - 0.2], [x - k / 4, y + 0.2])) // prettier-ignore
    }),
  ],
  mushrooms: (k, _d, c, p) => [
    box(-k, k, -1, 1, c('#e6ead6')),
    ...land(k, roll(-0.6, 0.06, 0.2), c('#8fa05a')),
    ...([[-0.34, 0.9], [0.28, 0.66], [0.62, 0.42]] as P2[]).flatMap(([u, h], i): Patch[] => {
      const x = u * k
      return [
        poly(c('#f3e8d2'), [x - h * 0.1, -0.68], [x + h * 0.1, -0.68], [x + h * 0.07, -0.68 + h * 0.8], [x - h * 0.07, -0.68 + h * 0.8]),
        { p: steps(0, Math.PI, 8).map((t): P2 => [x + Math.cos(t) * h * 0.42, -0.68 + h * 0.62 + Math.sin(t) * h * 0.4]), c: c(i === 1 ? '#c98a4a' : p.accent) },
        disc(x - h * 0.12, -0.68 + h * 0.82, h * 0.06, c('#fbf4e4'), 7),
        disc(x + h * 0.14, -0.68 + h * 0.76, h * 0.05, c('#fbf4e4'), 7),
      ]
    }), // prettier-ignore
  ],
  moon: (k, _d, c, p) => [
    box(-k, k, -1, 1, c('#34465f')),
    disc(0.1 * k, 0.3, 0.36, c('#f4e8c0'), 14),
    disc(0.1 * k + 0.16, 0.4, 0.3, c('#34465f'), 13),
    ...Array.from({ length: 7 }, (_, i) => disc(k * (((i * 0.618) % 1) * 1.8 - 0.9), 0.85 - ((i * 0.37) % 1) * 1.2, 0.03, c('#f4e8c0'), 5)),
    ...land(k, roll(-0.5, 0.16, 0.4), c(p.cloth)),
    ...land(k, roll(-0.76, 0.1, -0.5), c('#27364a')),
  ],
}
/** Which pictures suit a child's room, a kitchen, a sick room; else what the look likes. */
const OF: Record<string, string[]> = {
  child: ['balloon', 'cat', 'fish', 'moon', 'mushrooms', 'bird', 'sun', 'flower', 'sea', 'mountains', 'forest'],
  kitchen: ['lemons', 'vase', 'leaves', 'fish', 'mushrooms', 'field', 'flower', 'bird'],
}
for (const [k, like] of [['farm', 'kitchen'], ['bakery', 'kitchen'], ['cafe', 'kitchen'], ['playroom', 'child'], ['classroom', 'child']]) OF[k] = OF[like] // prettier-ignore
const OLD = ['portrait', 'field', 'sea', 'vase', 'map', 'hills', 'mountains', 'bird', 'leaves', 'forest']
const NEW = ['shapes', 'arches', 'sun', 'weave', 'leaves', 'mountains', 'moon', 'hills', 'cat', 'lemons', 'fish']
export const kindOfArt = (look: string, room: string | undefined, d: Dice): string => {
  const list = (room && OF[room]) || (['classic', 'royal', 'rustic', 'cottage'].includes(look) ? OLD : look === 'play' ? OF.child : NEW)
  return d.pick(d.yes(0.2) ? Object.keys(PAINTINGS).filter((q) => q !== 'portrait') : list)
}
/** All there are, in an order of this room's own: first what suits it and the look, then the rest. */
export const artsFor = (look: string, room: string, d: Dice): string[] => {
  const list = OF[room] ?? (['classic', 'royal', 'rustic', 'cottage'].includes(look) ? OLD : look === 'play' ? OF.child : NEW)
  const by = (l: string[]) => l.slice().sort((a, b) => d.of(a)() - d.of(b)())
  return [...by(list), ...by(Object.keys(PAINTINGS).filter((q) => !list.includes(q) && q !== 'portrait'))]
}
export const painted = (kind: string, k: number, d: Dice, p: Plan): Patch[] =>
  cropped(
    PAINTINGS[kind](k, d, (h, pale = 0) => mixed(hex(h), hex('#f2e6cf'), pale), p),
    k,
  )

// ───────────────────────────── out of the window ─────────────────────────────

export type ViewId = 'garden' | 'hills' | 'sea' | 'street' | 'forest' | 'field' | 'mountains' | 'snow' | 'night'
export const VIEWS: [ViewId, string][] = [['garden', 'גינה'], ['hills', 'גבעות'], ['sea', 'ים'], ['street', 'רחוב'], ['forest', 'יער'], ['field', 'שדה'], ['mountains', 'הרים'], ['snow', 'שלג'], ['night', 'לילה']] // prettier-ignore
/** `x`: where along the wall this window is, so that two of them show two parts of one place. */
export function seen(kind: ViewId, k: number, x: number, d: Dice): Patch[] {
  const l: Patch[] = []
  const at = (u: number) => u * k
  const q = d.of(Math.round(x * 10))
  const sky = (top: string, low: string, ground: string, y = -0.2) => {
    const n = 4
    for (let i = 0; i < n; i++) l.push(box(-k, k, y + ((1 - y) * i) / n, y + ((1 - y) * (i + 1)) / n, mixed(hex(low), hex(top), i / (n - 1))))
    l.push(box(-k, k, -1, y, hex(ground)))
  }
  const hill = (y: number, r: number, c: string, long = 1.3) => l.push(...land(k, (u) => y + r * Math.sin((u + x * 0.8) * long), hex(c)))
  if (kind === 'garden') {
    sky('#a9d6ea', '#d4ecf2', '#dfeeda')
    l.push(...cloud(at(q.in(-0.6, 0.2)), 0.68, 0.2, hex('#f4fafb')))
    hill(-0.12, 0.08, '#a9c48a')
    l.push(...tree(at(q.in(-0.7, 0.7)), -0.3, q.in(0.9, 1.2), hex(q.pick(['#6f9a52', '#7fa85a', '#8fb05e']))))
    hill(-0.42, 0.05, '#6f9a58', 4)
    hill(-0.62, 0.03, '#8db86a')
    for (let i = 0; i < 6; i++) l.push(disc(at(-0.9 + i * 0.36), -0.66 - (i % 2) * 0.16, 0.055, hex(q.of(i).pick(['#e8707a', '#f2c84a', '#f6f0e4', '#c98fc4', '#ef8f4a'])), 6))
  } else if (kind === 'hills') {
    sky('#a9d6ea', '#d4ecf2', '#d8ecdc')
    hill(-0.05, 0.12, '#b3cfb0')
    hill(-0.35, 0.14, '#95bd86', 1.8)
    l.push(...cottage(at(q.in(-0.5, 0.5)), -0.46, 0.26, hex('#f4ead6'), hex('#c0684a')))
    hill(-0.62, 0.08, '#7fae6c', 2.4)
  } else if (kind === 'sea') {
    sky('#9fd2ea', '#d9eef2', '#5fa6ba', -0.05)
    l.push(...cloud(at(q.in(-0.5, 0.4)), 0.55, 0.22, hex('#f7fbfb')), box(-k, k, -0.3, -0.26, hex('#86c0cc')), box(-k, k, -0.52, -0.46, hex('#86c0cc')))
    if (q.yes(0.7)) l.push(...boat(at(q.in(-0.5, 0.5)), -0.1, 0.17, hex('#a8493a'), hex('#fbf6ea')))
    hill(-0.72, 0.05, '#ecd9ae', 2)
  } else if (kind === 'street') {
    sky('#a9d6ea', '#dcebee', '#cfc6b8', -0.55)
    let u = -1.05 - q.in(0, 0.3)
    for (let i = 0; u < 1; i++) {
      const e = q.of(`house ${i}`)
      const wide = e.in(0.5, 0.8) / Math.max(0.7, k)
      const [x0, x1, h] = [at(u), at(u + wide), e.in(0.05, 0.4)]
      l.push(box(x0, x1, -0.6, h, hex(e.pick(['#e8c9a0', '#e6b0a0', '#c9d4c0', '#f0e2c4', '#a9bcc6', '#d99a7a']))))
      l.push(poly(hex(e.pick(['#a8553f', '#7a5a4a', '#5f6f78'])), [x0 - 0.04, h], [x1 + 0.04, h], [x1 - 0.12, h + 0.26], [x0 + 0.12, h + 0.26]))
      for (const a of [0.2, 0.58]) for (const y of [h - 0.22, h - 0.56]) if (y > -0.5) l.push(box(x0 + (x1 - x0) * a, x0 + (x1 - x0) * (a + 0.24), y - 0.07, y + 0.13, hex('#587886')))
      u += wide
    }
    l.push(box(-k, k, -0.72, -0.6, hex('#d8d0c2')), box(-k, k, -1, -0.72, hex('#8f9294')))
  } else if (kind === 'forest') {
    sky('#b5dce6', '#e2efe2', '#b9cfa6')
    hill(-0.1, 0.05, '#a3bf98', 3)
    for (let i = 0; i < 5; i++) l.push(...fir(at(-0.9 + i * 0.45 + q.of(i).in(-0.1, 0.1)), -0.62 - (i % 2) * 0.1, q.of(i).in(0.8, 1.3), hex(i % 2 ? '#4c7a58' : '#648f66')))
    hill(-0.62, 0.04, '#86a868', 2)
  } else if (kind === 'field') {
    sky('#a6d4ea', '#e6eee0', '#e6cf86')
    l.push(...cloud(at(q.in(-0.5, 0.3)), 0.6, 0.24, hex('#f7fbfb')))
    hill(-0.1, 0.06, '#9dbb80')
    hill(-0.3, 0.05, '#e3c468')
    l.push(...tree(at(q.in(-0.6, 0.6)), -0.34, 0.6, hex('#6f9450')))
    for (const y of [-0.5, -0.68, -0.86]) hill(y, 0.03, y === -0.68 ? '#d8b452' : '#cfa848', 2)
  } else if (kind === 'mountains') {
    sky('#a3cfe8', '#dcecf0', '#c5d8c0')
    for (const [u, h, c] of [[-0.55, 0.62, '#8fa6b8'], [0.45, 0.4, '#7b95a8'], [1.1, 0.55, '#9ab0bf']] as const) {
      l.push(poly(hex(c), [at(u) - 0.8, -0.35], [at(u) + 0.8, -0.35], [at(u), h]))
      const t = 0.24 / (h + 0.35)
      l.push(poly(hex('#f6f9fa'), [at(u) - 0.8 * t, h - 0.24], [at(u) + 0.8 * t, h - 0.24], [at(u), h]))
    } // prettier-ignore
    hill(-0.3, 0.1, '#92b484')
    l.push(...fir(at(q.in(-0.7, 0.7)), -0.66, 0.6, hex('#4c7a58')))
    hill(-0.62, 0.05, '#7da66c')
  } else if (kind === 'snow') {
    sky('#b9cede', '#dfe8ee', '#eef3f6')
    hill(-0.1, 0.1, '#dbe6ee')
    for (let i = 0; i < 3; i++) l.push(...fir(at(-0.75 + i * 0.72 + q.of(i).in(-0.1, 0.1)), -0.56, q.of(i).in(0.7, 1.15), hex('#5b8073'), hex('#f4f8fb')))
    hill(-0.48, 0.07, '#f3f7fa', 2)
    for (let i = 0; i < 14; i++) l.push(disc(at(((i * 0.618 + q.of('s')()) % 1) * 1.9 - 0.95), ((i * 0.37) % 1) * 1.6 - 0.6, 0.026, hex('#ffffff'), 5))
  } else {
    sky('#22345a', '#35507e', '#1f2f4a')
    for (let i = 0; i < 9; i++) l.push(disc(at(((i * 0.618 + q.of('s')()) % 1) * 1.9 - 0.95), ((i * 0.37) % 1) * 1.1 - 0.1, 0.02, hex('#f4ecc8'), 4))
    if (d.of('moon').yes(0.6) && x < 0.6) l.push(disc(at(0.3), 0.55, 0.17, hex('#f6ecc2'), 12), disc(at(0.3) + 0.07, 0.6, 0.14, hex('#22345a'), 11))
    hill(-0.22, 0.1, '#2a4460')
    l.push(...cottage(at(q.in(-0.5, 0.4)), -0.5, 0.34, hex('#3a4a62'), hex('#27324a'), hex('#f8d27a')))
    hill(-0.52, 0.05, '#1d3042', 2)
  }
  return cropped(l, k)
}
