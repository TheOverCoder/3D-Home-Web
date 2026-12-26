import { faceFree, flowTo, ground, hairline, hairPiece, cap, curls, onSkull, plait, shortLocks, sleek, comb, type Lock } from '../hair'
import { fromHead, onNeck, skull } from '../head'
import type { Self } from '../person'
import type { Piece } from '../piece'
import { along, clamp, cord, egg, lumps, mix, path, ring, smax, smin, smooth, stack, type Path, type Sdf, type V3 } from '../sdf'
import { TWO } from './kit'

// More heads of hair. Long hair here is one soft body with its strands drawn along it, not many locks: it hangs from
// the crown, lies on the shoulders, and ends in points.

export type Style = [id: string, name: string, make: (s: Self) => Piece | Piece[], colors?: string[]]

/** Fine grooves across `u` (metres), deeper and shallower down the hair. */
const grooves = (u: number, v: number, every: number, deep: number) => {
  const q = (u / every) * Math.PI
  return deep * (Math.abs(Math.sin(q + 0.9 * lumps(u * 55, v * 12, 0, 3))) - 0.62) + deep * 0.55 * Math.sin(q * 0.41 + 1 + v * 11)
}
type Fall = {
  /** how far down from the eyes' height it ends */
  long: number
  /** how wide it stands off the head (1) */
  wide?: number
  wave?: number
  /** the height of a fringe's edge (none: open from a parting) */
  fringe?: number
  /** where the parting is, sideways (metres); how far down the hair crosses the brow on its fuller side */
  part?: number
  /** none of it before the shoulders */
  behind?: boolean
  /** shorter towards the face */
  layers?: number
  tris?: number
  high?: number
}
/** Long hair: a body round the head that comes to lie on the shoulders. */
export function fall(s: Self, o: Fall): { f: Sdf; flow: (x: number, y: number, z: number) => [number, number]; lo: V3; hi: V3 } {
  const L = -o.long
  const w = o.wide ?? 1
  const on = ground(s, s.body.trunk(0.3, 0.018))
  const part = o.part ?? 0
  const shell = stack([
    [Math.min(L, -0.3) - 0.25, 0.088 * w, 0.05, 0.088, -0.02],
    [-0.2, 0.094 * w, 0.055, 0.094, -0.018],
    [-0.08, 0.1 * w, 0.07, 0.102, -0.014],
    [0.0, 0.098 * w, 0.084, 0.106, -0.012],
    [0.05, 0.0925, 0.089, 0.103, -0.012],
    [0.085, 0.074, 0.075, 0.084, -0.012],
    [0.112, 0.042, 0.044, 0.05, -0.012],
  ])
  const flow = (x: number, y: number, z: number): [number, number] => {
    // from the parting over the crown, then straight down
    const a = Math.atan2(x, z + 0.012)
    const top = smooth(0.055, 0.1, y)
    return [mix(a * 0.095, z * 1.1 + 0.3 * Math.abs(x), top), y + 0.4 * Math.abs(x - part) * top]
  }
  const opening: Sdf = (x, y, z) => {
    const side = x - part
    // (open from the parting: the edge falls away to both sides)
    const top = o.fringe !== undefined ? o.fringe + 2.2 * x * x : 0.0665 + (o.high ?? 0) - 6.5 * (side * (side > 0 ? 0.92 : 1.06)) ** 2 - 0.05 * Math.abs(part) * 4
    const half = 0.0605 - 0.006 * smooth(-0.02, -0.09, y) + 0.004 * smooth(-0.1, -0.2, y)
    const edge = Math.abs(x) - half - 0.0022 * Math.sin(y * 130 + x * 40)
    return Math.max(edge + 0.02 * smooth(top - 0.02, top + 0.006, y), y - top - 0.002 * Math.sin(x * 250 + 1), 0.018 - z)
  }
  const f: Sdf = (x0, y, z0) => {
    const down = smooth(0.0, -0.12, y)
    const a0 = Math.atan2(x0, z0 + 0.012)
    // (a wave goes down it, the two sides not quite together)
    const q = y * 46 + Math.sign(x0) * 0.7 + a0 * 0.8
    const x = x0 - (o.wave ?? 0) * down * Math.sin(q) * (Math.abs(x0) > 0.03 ? Math.sign(x0) : 0)
    const z = z0 - (o.wave ?? 0) * down * 0.8 * Math.cos(q)
    const a = Math.atan2(x, z + 0.012)
    let d = smin(shell(x, y, z), skull(x, y, z) - 0.0125, 0.02)
    if (y < -0.05) {
      // on the shoulders: a layer over what is worn, before them and behind
      const ax = Math.abs(x)
      const front = o.behind ? 1 : Math.max(ax - 0.098, 0.052 + 0.02 * smooth(-0.2, -0.4, y) - ax, -0.005 - z)
      const back = Math.max(ax - 0.108, z - 0.01)
      const at = Math.min(front, back)
      const e = L + (z > 0 ? (o.layers ?? 0) : 0)
      const thick = 0.022 * (0.35 + 0.65 * smooth(e, e + 0.09, y))
      const layer = smax(on(x, y, z) - thick, at, 0.02)
      // (the hanging body itself stays behind the shoulders' front)
      const hang = d + 0.45 * Math.max(0, -0.17 - y)
      // (it comes in slowly under the jaw: no ledge there)
      d = smin(hang, layer + 0.05 * smooth(-0.13, -0.05, y), 0.022)
    }
    const u = a * 0.095
    // (over the crown the strands lie from the parting to the sides)
    const top = smooth(0.06, 0.1, y)
    d -= mix(grooves(u, y, 0.0125, 0.0036), grooves(z * 1.05 + 0.25 * Math.abs(x - part), x, 0.0125, 0.0022), top)
    d += 0.0045 * Math.exp(-(((x - part) / 0.003) ** 2)) * smooth(0.06, 0.09, y) * smooth(-0.06, -0.02, z)
    // points: each lock ends a little lower or higher than the next
    const tip = Math.abs(Math.sin((u / 0.034) * Math.PI + 0.7 * lumps(u * 30, 0, 0, 5)))
    const end = L + (z > 0.0 ? (o.layers ?? 0) * (1 - 0.4 * smooth(0.06, 0.1, Math.abs(x))) : 0) + 0.036 * (1 - tip) ** 1.3 * smooth(0.08, 0.2, o.long) + 0.004 * Math.sin(a * 40)
    d = smax(d, (end - y) * 0.75, 0.012)
    d = smax(d, -opening(x0, y, z0), 0.007)
    return d
  }
  return { f, flow, lo: [-0.17, Math.max(L - 0.02, -0.5), -0.2], hi: [0.17, 0.15, 0.17] }
}
export const falling = (o: Fall) => (s: Self) => {
  const q = fall(s, o)
  return hairPiece(s, { cap: q.f, flow: q.flow, lo: q.lo, hi: q.hi, h: 0.0042, tris: o.tris ?? 4600, tips: TWO, hang: true })
}
/** A tail of hair from its tie: one soft body, fullest a third of the way down, its strands along it. */
export function switchOf(pts: V3[], fat: number, o: { wave?: number; seed?: number } = {}): { f: Sdf; line: Path } {
  const n = pts.length
  const line = path(
    pts,
    pts.map((_, k) => {
      const t = k / (n - 1)
      return fat * (t < 0.3 ? mix(0.42, 1, smooth(0, 0.3, t)) : mix(1, 0.12, smooth(0.3, 1, t) ** 1.5))
    }),
    { steps: 5 },
  )
  const c = cord(line)
  const f: Sdf = (x, y, z) => {
    const d = c(x, y, z)
    if (Math.abs(d) > 0.02) return d
    const q = along(line, x, y, z)
    const i = Math.min(line.n - 2, q.i) * 3
    const m = [0, 1, 2].map((a) => mix(line.p[i + a], line.p[i + 3 + a], q.k))
    const dir = [0, 1, 2].map((a) => line.p[i + 3 + a] - line.p[i + a])
    const l = Math.hypot(...dir) || 1
    // (round the line: which strand it is)
    const v = [x - m[0], y - m[1], z - m[2]]
    const u1 = Math.abs(dir[1] / l) > 0.9 ? [1, 0, 0] : [dir[2] / l, 0, -dir[0] / l]
    const u2 = [(dir[1] * u1[2] - dir[2] * u1[1]) / l, (dir[2] * u1[0] - dir[0] * u1[2]) / l, (dir[0] * u1[1] - dir[1] * u1[0]) / l]
    const a = Math.atan2(v[0] * u1[0] + v[1] * u1[1] + v[2] * u1[2], v[0] * u2[0] + v[1] * u2[1] + v[2] * u2[2])
    return d - 0.0038 * (Math.abs(Math.sin(a * 3.5 + q.t * 3 + (o.seed ?? 0))) - 0.6) - (o.wave ?? 0) * Math.sin(q.t * 26 + a)
  }
  return { f, line }
}
/** A tie, a bow's knot, a ribbon round hair. */
const tie = (s: Self, f: Sdf, lo: V3, hi: V3, tris = 200): Piece => ({
  name: 'bows',
  f: onNeck(s.body, f),
  lo: fromHead(s.body, lo),
  hi: fromHead(s.body, hi),
  h: 0.0028,
  tris,
  kind: 'cloth',
  look: [0, 0, 1],
  bones: s.rigid('head'),
})
const pulled = (to: V3, o: { burn?: number; thick?: number; every?: number; deep?: number } = {}) =>
  sleek({ flow: flowTo(to), thick: () => o.thick ?? 0.0085, line: hairline({ high: 0.001, temple: 0.004, burn: o.burn ?? 0.003 }), deep: o.deep ?? 0.0026, every: o.every ?? 0.0095 })
const twoWays = (at: V3) => {
  const [l, r] = [flowTo(at), flowTo([-at[0], at[1], at[2]])]
  return sleek({
    flow: (x, y, z) => (x > 0 ? l(x, y, z) : r(x, y, z)),
    thick: (x, y) => 0.0082 - 0.0066 * Math.exp(-((x / 0.0022) ** 2)) * smooth(-0.02, 0.03, y),
    line: hairline({ high: 0.002, temple: 0.004 }),
    deep: 0.0024,
    every: 0.0092,
  })
}
/** A coil of hair standing on the head: its middle, which way it looks, how big. */
const coil = (c: V3, n: V3, R: number, high: number): Sdf => {
  const l = Math.hypot(...n)
  const m: V3 = [n[0] / l, n[1] / l, n[2] / l]
  const a: V3 = Math.abs(m[0]) > 0.7 ? [0, 1, 0] : [1, 0, 0]
  const d0 = a[0] * m[0] + a[1] * m[1] + a[2] * m[2]
  const u0: V3 = [a[0] - m[0] * d0, a[1] - m[1] * d0, a[2] - m[2] * d0]
  const ul = Math.hypot(...u0)
  const u: V3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul]
  const v: V3 = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]]
  return (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]]
    const [pu, pv, pn] = [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * v[0] + p[1] * v[1] + p[2] * v[2], p[0] * m[0] + p[1] * m[1] + p[2] * m[2]]
    const rho = Math.hypot(pu, pv)
    const wind = Math.abs(Math.sin(Math.atan2(pv, pu) * 0.5 + rho * (6.6 / R) + pn * 40))
    return (Math.hypot(rho / R, pn / high) - 1) * Math.min(R, high) - 0.0032 * (wind - 0.5)
  }
}
/** Hair on the top of a head only, its sides close: `lift` how high in front, combed `way`. */
const crown = (o: { lift: number; back: number; flow: (x: number, y: number, z: number) => [number, number]; side?: number; edge?: number; deep?: number; burn?: number }) => {
  const line = hairline({ high: 0.001, temple: 0.006, burn: o.burn ?? 0.012, nape: 0.004 })
  const edge = o.edge ?? 0.052
  return cap(
    (x, y, z) => {
      const top = smooth(edge - 0.012, edge + 0.016, y + 0.12 * Math.min(0, z) + (o.side ?? 0) * x)
      const [u, v] = o.flow(x, y, z)
      const high = mix(o.back, o.lift, smooth(-0.07, 0.06, z)) * (1 - 0.3 * smooth(0.02, 0.07, Math.abs(x)))
      return 0.0042 + top * (high + grooves(u, v, 0.0128, o.deep ?? 0.004)) + (1 - top) * 0.0007 * lumps(x * 190, y * 190, z * 190, 3)
    },
    line,
    0.005,
  )
}
const back = (x: number, y: number, z: number): [number, number] => [x + 0.12 * Math.max(0, 0.03 - y) * Math.sign(x) + 0.1 * z * x, -z + y * 0.3]
const DARK = ['#241712', '#4a2f1e']
const RIBBON = ['#7a4520', '#a0642f', '#d23f36']

export const MORE_HAIR: Style[] = [
  ['straight', 'ארוך וחלק', falling({ long: 0.33, wide: 0.98 }), ['#2a1c14', '#4a2f1e']],
  ['waves', 'גלים ארוכים', falling({ long: 0.3, wide: 1.07, wave: 0.0125, part: -0.026, layers: 0.03, tris: 5200 }), ['#b07a3c', '#dcae68']],
  ['fringe-long', 'ארוך עם פוני', falling({ long: 0.27, fringe: 0.037 }), ['#17131a', '#2c2632']],
  ['shoulder', 'עד הכתפיים', falling({ long: 0.175, wide: 1.03, wave: 0.0035, part: 0.024, tris: 4000 })],
  ['swept-behind', 'ארוך מאחור', falling({ long: 0.31, behind: true, wide: 0.95, wave: 0.004, high: 0.004, tris: 4200 }), DARK],
  [
    'half-up',
    'חצי אסוף',
    (s) => {
      const q = fall(s, { long: 0.28, wide: 1.0, wave: 0.005, high: 0.003 })
      const knot = coil([0, 0.108, -0.082], [0, 0.75, -0.66], 0.03, 0.023)
      return hairPiece(s, { cap: q.f, flow: q.flow, more: [knot], lo: q.lo, hi: [q.hi[0], 0.175, q.hi[2]], h: 0.0042, tris: 5000, tips: TWO, hang: true })
    },
  ],
  [
    'high-pony',
    'קוקו גבוה',
    (s) => {
      const to: V3 = [0, 0.092, -0.09]
      const t = switchOf([[0, 0.094, -0.092], [0, 0.135, -0.128], [0, 0.125, -0.168], [0.006, 0.05, -0.186], [0.012, -0.05, -0.172], [0.016, -0.15, -0.156]], 0.034, { wave: 0.0012 }) // prettier-ignore
      return [
        hairPiece(s, { ...pulled(to), more: [t.f], tris: 4200, lo: [-0.12, -0.18, -0.24], hi: [0.12, 0.19, 0.12], h: 0.0036, melt: 0.003, tips: TWO, hang: true }),
        tie(s, ring([0, 0.104, -0.1], 0.0165, 0.0055, [Math.PI / 2 - 0.9, 0, 0]), [-0.03, 0.07, -0.13], [0.03, 0.135, -0.065]),
      ]
    },
    ['#241712', '#4a2f1e', '#e0a63a'],
  ],
  [
    'low-pony',
    'קוקו נמוך',
    (s) => {
      const to: V3 = [0, -0.035, -0.108]
      const t = switchOf([[0, -0.036, -0.108], [0, -0.05, -0.135], [0.004, -0.1, -0.152], [0.008, -0.17, -0.158], [0.01, -0.26, -0.156]], 0.029, { seed: 2 }) // prettier-ignore
      return [
        hairPiece(s, { ...pulled(to, { burn: 0.006 }), more: [t.f], tris: 3900, lo: [-0.12, -0.3, -0.21], hi: [0.12, 0.15, 0.12], h: 0.0036, melt: 0.003, tips: TWO, hang: true }),
        tie(s, ring([0, -0.043, -0.12], 0.0145, 0.0055, [Math.PI / 2 + 0.9, 0, 0]), [-0.03, -0.075, -0.15], [0.03, -0.01, -0.09]),
      ]
    },
    ['#4a2c1a', '#7a4d2c', '#2f6f8f'],
  ],
  [
    'side-plait',
    'צמה על הכתף',
    (s) => {
      const to: V3 = [0.062, -0.075, -0.066]
      const line: V3[] = [[0.06, -0.07, -0.066], [0.098, -0.115, -0.022], [0.1, -0.165, 0.045], [0.086, -0.23, 0.088], [0.078, -0.31, 0.106]] // prettier-ignore
      return [
        hairPiece(s, {
          ...pulled(to, { thick: 0.0095, deep: 0.003 }),
          locks: plait(line, 0.0225, 4),
          tris: 4400,
          lo: [-0.13, -0.34, -0.14],
          hi: [0.15, 0.15, 0.16],
          h: 0.0036,
          melt: 0.003,
          tips: TWO,
          hang: true,
        }),
        tie(s, ring([0.077, -0.318, 0.107], 0.0088, 0.0052, [0.35, 0, 0]), [0.05, -0.34, 0.08], [0.1, -0.295, 0.135], 160),
      ]
    },
    ['#8a3d1c', '#c06a34', '#3f7a52'],
  ],
  [
    'pigtails',
    'שני קוקואים',
    (s) => {
      const at: V3 = [0.084, 0.035, -0.045]
      const tails = [1, -1].map((k) => switchOf([[0.084 * k, 0.035, -0.045], [0.118 * k, 0.05, -0.05], [0.146 * k, 0.015, -0.046], [0.15 * k, -0.05, -0.03], [0.136 * k, -0.115, -0.012]], 0.0265, { seed: k }).f) // prettier-ignore
      return [
        hairPiece(s, { ...twoWays(at), more: tails, tris: 4400, lo: [-0.19, -0.14, -0.13], hi: [0.19, 0.15, 0.12], h: 0.0036, tips: TWO, melt: 0.003 }),
        tie(s, (x, y, z) => ring([0.097, 0.042, -0.047], 0.0135, 0.0055, [0, 0, 1.15])(Math.abs(x), y, z), [-0.12, 0.015, -0.075], [0.12, 0.07, -0.02], 320),
      ]
    },
    RIBBON,
  ],
  [
    'space-buns',
    'שני גולגולים',
    (s) => {
      const at: V3 = [0.062, 0.088, -0.03]
      const buns = [1, -1].map((k) => coil([0.07 * k, 0.108, -0.032], [0.62 * k, 0.78, -0.05], 0.034, 0.028))
      return hairPiece(s, { ...twoWays(at), more: buns, tris: 4000, lo: [-0.14, -0.12, -0.13], hi: [0.14, 0.17, 0.12], h: 0.0035, tips: TWO, melt: 0.004 })
    },
    RIBBON,
  ],
  [
    'puffs',
    'שני פונפונים',
    (s) => {
      const at: V3 = [0.066, 0.078, -0.035]
      const puff: Sdf = (x, y, z) => egg([0.087, 0.112, -0.042], [0.052, 0.05, 0.05])(Math.abs(x), y, z) - 0.0042 * lumps(x * 95, y * 95, z * 95, 2) - 0.0024 * lumps(x * 190, y * 190, z * 190, 5)
      return [
        hairPiece(s, { ...twoWays(at), more: [puff], tris: 4600, lo: [-0.17, -0.12, -0.13], hi: [0.17, 0.19, 0.12], h: 0.0036, melt: 0.004 }),
        tie(s, (x, y, z) => ring([0.064, 0.085, -0.036], 0.0205, 0.0055, [0, 0, 0.85])(Math.abs(x), y, z), [-0.1, 0.05, -0.07], [0.1, 0.125, 0.0], 320),
      ]
    },
    ['#1b1411', '#3a2a22', '#e0a63a'],
  ],
  [
    'crown-plait',
    'צמה מסביב',
    (s) => {
      const round: V3[] = Array.from({ length: 23 }, (_, k) => {
        const a = (k / 22) * Math.PI * 2 + 0.15
        return onSkull(a, 0.5 - 0.2 * Math.cos(a), 0.0085)
      })
      const to: V3 = [0, 0.1, -0.05]
      return hairPiece(s, {
        ...pulled(to, { thick: 0.0075 }),
        locks: plait(round, 0.0165, 15),
        tris: 5400,
        lo: [-0.13, -0.12, -0.14],
        hi: [0.13, 0.16, 0.13],
        h: 0.0033,
        melt: 0.0025,
        tips: TWO,
      })
    },
    ['#d9b878', '#f0dca8'],
  ],
  [
    'low-bun',
    'גולגול נמוך',
    (s) =>
      hairPiece(s, {
        ...pulled([0, -0.03, -0.105], { burn: 0.004 }),
        more: [coil([0, -0.035, -0.121], [0, -0.1, -1], 0.04, 0.028)],
        tris: 3500,
        lo: [-0.12, -0.12, -0.17],
        hi: [0.12, 0.15, 0.12],
        h: 0.0034,
        melt: 0.004,
        tips: TWO,
      }),
    DARK,
  ],
  [
    'pixie',
    'קצר מאוד עם פוני צד',
    (s) => {
      const line = hairline({ burn: 0.01, nape: 0.004, temple: 0.002 })
      const flow = (x: number, y: number, z: number): [number, number] => {
        const a = Math.atan2(x - 0.03, z + 0.03)
        return [a * 0.085, y - 0.3 * z]
      }
      const body = cap((x, y, z) => {
        const [u, v] = flow(x, y, z)
        return 0.0095 + 0.0075 * smooth(0.03, 0.09, y) + grooves(u, v, 0.0135, 0.0042)
      }, line)
      const locks: Lock[] = []
      // (a fringe laid across the brow, from the parting to the other side)
      for (let k = 0; k < 8; k++) {
        const root = onSkull(mix(0.42, -0.35, k / 7), 1.0 - 0.02 * k, 0.012)
        locks.push(comb(root, [-0.9, -0.45, 0.15], { long: 0.066 + 0.008 * (k % 3), w: 0.0125, off: [0.007, 0.003], fall: 0.85, flat: 2.2, steps: 10, shape: [0.8, 1, 0.12] }, skull))
      }
      return hairPiece(s, { cap: body, flow, locks, tris: 3300, h: 0.0032, tips: TWO, melt: 0.006 })
    },
    ['#d9b878', '#f0dca8'],
  ],
  ['quiff', 'בלורית', (s) => hairPiece(s, { cap: crown({ lift: 0.036, back: 0.009, flow: back, deep: 0.0052 }), flow: back, tris: 3300, h: 0.0032, hi: [0.13, 0.18, 0.14], tips: TWO }), DARK],
  [
    'side-part',
    'שביל בצד',
    (s) => {
      const flow = (x: number, y: number, z: number): [number, number] => (x > 0.034 ? [z + 0.2 * y, x] : [z * 0.95 + 0.25 * y, -x])
      const base = crown({ lift: 0.017, back: 0.011, flow, deep: 0.0036 })
      const f: Sdf = (x, y, z) => base(x, y, z) + 0.0062 * Math.exp(-(((x - 0.034) / 0.0026) ** 2)) * smooth(0.05, 0.07, y) * smooth(-0.06, -0.03, z)
      return hairPiece(s, { cap: f, flow, tris: 3200, h: 0.0031, tips: TWO })
    },
    ['#6b4128', '#96643c'],
  ],
  [
    'spiky',
    'קוצים',
    (s) => {
      const locks = shortLocks({ rows: [[1.35, 8, 0.05], [1.05, 15, 0.052], [0.74, 18, 0.044]], way: (a, b) => [Math.sin(a) * 0.45, 0.9 - 0.5 * (1.2 - b), Math.cos(a) * 0.45 + 0.35], w: 0.013, lift: 0.035, fall: 0.02, tip: 0.06, seed: 5 }).filter((l) => l.p[1] > 0.062) // prettier-ignore
      return hairPiece(s, {
        cap: cap((_x, y) => 0.0055 + 0.006 * smooth(0.03, 0.07, y), hairline({ burn: 0.01, temple: 0.003, nape: 0.003 })),
        locks,
        tris: 3400,
        h: 0.0032,
        hi: [0.13, 0.18, 0.14],
        melt: 0.005,
        tips: TWO,
      })
    },
    ['#b07a3c', '#dcae68'],
  ],
  [
    'crest',
    'רצועה באמצע',
    (s) => {
      const f: Sdf = (x, y, z) => {
        const high = 0.036 * smooth(-0.105, -0.03, z) + 0.006 * Math.sin(z * 120) * smooth(-0.08, 0, z)
        const fin = smax(skull(x, y, z) - 0.01 - high * smooth(0.024, 0.006, Math.abs(x)), Math.abs(x) - 0.021, 0.008)
        return fin - 0.0024 * (Math.abs(Math.sin(z * 260 + y * 60)) - 0.6)
      }
      const close = cap((x, y, z) => 0.0032 + 0.0007 * lumps(x * 190, y * 190, z * 190, 3), hairline({ burn: 0.004, temple: 0.004 }), 0.004)
      const line = hairline({ high: 0.001 })
      return hairPiece(s, { cap: (x, y, z) => Math.min(close(x, y, z), smax(f(x, y, z), line(x, z) - y, 0.006)), flow: (_x, y, z) => [z, y], tris: 3000, h: 0.0032, hi: [0.12, 0.18, 0.13], tips: TWO })
    },
    ['#8a3d1c', '#c06a34'],
  ],
  [
    'man-bun',
    'גולגול גברי',
    (s) =>
      hairPiece(s, {
        ...pulled([0, 0.075, -0.1], { burn: 0.014, deep: 0.003 }),
        more: [coil([0, 0.096, -0.108], [0, 0.55, -0.83], 0.028, 0.024)],
        tris: 3300,
        lo: [-0.12, -0.12, -0.17],
        hi: [0.12, 0.16, 0.12],
        h: 0.0033,
        melt: 0.004,
        tips: TWO,
      }),
    DARK,
  ],
  ['tucked', 'חצי ארוך', falling({ long: 0.135, behind: true, wide: 0.96, wave: 0.0045, part: 0.02, high: 0.004, tris: 3600 }), ['#c08a42', '#ecc67c']],
  [
    'rows',
    'צמות צמודות',
    (s) => {
      // rows from the brow to the nape, each a little plait of its own
      const flow = (x: number, y: number, z: number): [number, number] => {
        const v = Math.atan2(y - 0.01, z + 0.012)
        return [Math.asin(clamp(x / 0.083, -1, 1)) * 0.083, v * 0.09]
      }
      const f = cap(
        (x, y, z) => {
          const [u, v] = flow(x, y, z)
          const q = u / 0.0172
          const c = Math.abs(q - Math.round(q)) * 2
          const beads = Math.abs(Math.sin((v / 0.0105) * Math.PI + (Math.round(q) % 2) * 1.2))
          return 0.0016 + 0.0082 * Math.sqrt(Math.max(0, 1 - c * c * 1.25)) * (0.72 + 0.28 * beads)
        },
        hairline({ high: 0.002, temple: 0.005 }),
        0.003,
      )
      const tails: Lock[] = []
      for (let k = -3; k <= 3; k++) {
        const x = k * 0.0165
        tails.push(...plait([[x * 0.9, -0.04, -0.078 + 1.8 * x * x], [x * 1.1, -0.09, -0.1], [x * 1.25, -0.14, -0.108], [x * 1.45, -0.175 - 0.03 * Math.abs(Math.cos(k * 1.3)), -0.112]], 0.0085, 4)) // prettier-ignore
      }
      return hairPiece(s, { cap: f, flow, locks: tails, tris: 5600, lo: [-0.12, -0.22, -0.16], hi: [0.12, 0.14, 0.12], h: 0.0028, melt: 0.0015, tips: TWO, hang: true })
    },
    ['#1b1411', '#3a2a22'],
  ],
  [
    'thin-plaits',
    'צמות ארוכות דקות',
    (s) => {
      const free = faceFree(0.062, 0.062)
      const on = ground(s, s.body.trunk(0.3, 0.02))
      const g: Sdf = (x, y, z) => Math.min(on(x, y, z), free(x, y, z) + 0.004)
      const locks: Lock[] = []
      for (const [b, n, long, from] of [
        [1.15, 11, 0.4, 0.75],
        [0.78, 19, 0.36, 0.8],
        [0.4, 17, 0.31, 1.0],
        [0.0, 13, 0.25, 1.5],
        [-0.35, 9, 0.2, 2.0],
      ] as const)
        // prettier-ignore
        for (let k = 0; k < n; k++) {
          const a = mix(from, Math.PI * 2 - from, k / (n - 1))
          locks.push(comb(onSkull(a, b, 0.005), [Math.sin(a), -0.1, Math.cos(a) - 0.25], { long: long * (0.96 + 0.08 * ((k * 0.618) % 1)), w: 0.0082, fall: 0.95, drag: 0.35, within: 0.1, off: [0.007, 0.011 + 0.005 * ((k * 0.38) % 1)], flat: 1.15, steps: 22, shape: [0.85, 1, 0.8] }, g)) // prettier-ignore
        }
      return hairPiece(s, { cap: cap(() => 0.0055, hairline({ high: 0.003 })), locks, tris: 6400, lo: [-0.19, -0.42, -0.2], hi: [0.19, 0.15, 0.17], h: 0.0036, melt: 0.0015, tips: TWO, hang: true })
    },
    ['#1b1411', '#5a3a24'],
  ],
  [
    'top-curls',
    'תלתלים למעלה',
    (s) => {
      const line = hairline({ burn: 0.012, temple: 0.004, nape: 0.003 })
      const top = curls({ count: 150, r: 0.0155, off: 0.014, seed: 3, down: () => 0.052, more: (_a, b) => 0.02 * smooth(0.5, 1.2, b) })
      return hairPiece(s, { cap: cap((_x, y) => 0.0042 + 0.012 * smooth(0.045, 0.07, y), line, 0.004), more: top, tris: 4600, h: 0.0034, hi: [0.14, 0.19, 0.15], melt: 0.004, tips: TWO })
    },
    ['#241712', '#4a2f1e'],
  ],
  [
    'long-curls',
    'תלתלים ארוכים',
    (s) => {
      const q = fall(s, { long: 0.2, wide: 1.12, high: 0.004 })
      const f: Sdf = (x, y, z) => q.f(x, y, z) - 0.008 * smooth(0.09, 0.02, y) * lumps(x * 62, y * 62, z * 62, 2) - 0.0055 * lumps(x * 120, y * 120, z * 120, 5) - 0.003
      return hairPiece(s, { cap: f, flow: q.flow, tris: 5800, lo: [-0.19, -0.25, -0.2], hi: [0.19, 0.17, 0.17], h: 0.0042, tips: TWO, hang: true })
    },
    ['#4a2c1a', '#96643c'],
  ],
]

/** Whose hair chance gives to whom: hers, his, a child's not, and what suits tight curls. */
export const HERS =
  'long straight waves fringe-long shoulder swept-behind half-up high-pony low-pony side-plait pigtails space-buns puffs crown-plait low-bun pixie rows thin-plaits long-curls bob bob-open plaits bun ponytail curls afro short'.split(
    ' ',
  )
export const HIS = 'swept short crop curls afro locs ponytail quiff side-part spiky crest man-bun tucked rows thin-plaits top-curls'.split(' ')
export const GROWN_HAIR = 'bun swept low-bun man-bun crest quiff'.split(' ')
export const YOUNG_HAIR = 'pigtails space-buns plaits crest spiky'.split(' ')
export const TIGHT = 'afro locs curls plaits crop bun puffs rows thin-plaits top-curls long-curls low-bun high-pony'.split(' ')
/** the drawers a player looks for a style in */
export const HAIR_KINDS: [string, string[]][] = [
  ['ארוך', 'long straight waves fringe-long shoulder swept-behind half-up long-curls thin-plaits tucked'.split(' ')],
  ['אסוף', 'ponytail high-pony low-pony side-plait plaits pigtails space-buns puffs crown-plait bun low-bun man-bun rows'.split(' ')],
  ['קצר', 'bob bob-open pixie short swept crop quiff side-part spiky crest ring'.split(' ')],
  ['מתולתל', 'curls afro locs top-curls long-curls puffs thin-plaits rows'.split(' ')],
]
