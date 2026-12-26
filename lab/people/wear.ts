import { ANKLE, HIP, KNEE, front, type Body } from './body'
import { boneOf } from './bones'
import { fromHead } from './head'
import { hex, tone, type Kind, type Look, type Piece } from './piece'
import { blend, type Self } from './person'
import { block, both, clamp, curve, dot, egg, lumps, mix, path, cord, ring, smax, smin, smooth, stack, tube, type Sdf, type V3 } from './sdf'

// Clothes, cut from the body itself: a shirt is the trunk and the arms a little further out, cut at a hem and two
// sleeves; a jacket the same further still, hollow, and open in front; a skirt hangs from the hips by itself. Whatever
// the body's numbers are, it fits. Each says what it covers, so the skin under it is not drawn.

export type Cloth = { color: string; color2?: string; kind?: Kind }
export type Worn = { pieces: Piece[]; cover: Sdf[]; surface?: Sdf }

const NECK_Z = -0.014
/** What a garment covers may reach a little over its own surface: a thicker thing under it is hidden too, not half out.
 *  (The engine sets it while it works out what covers what.) */
export const SLACK = { by: 0 }

/** A way round that a whole number of every pattern goes into (they all repeat in 0.0625): no torn flower at the back. */
const fit = (r: number) => (Math.max(1, Math.round((r * Math.PI * 2) / 0.0625)) * 0.0625) / (Math.PI * 2)
/** On which part of a garment a place is: 0 the trunk, 1 and 2 the arms, 3 and 4 the legs. */
export function partsOf(body: Body, o: { legs?: boolean; arms?: boolean; kind?: Kind } = {}) {
  const [rt, ra, rl] = [fit(0.155), fit(0.058), fit(0.075)]
  const arm = body.arm((t) => body.ARM(t))
  const part = (x: number, y: number, z: number) => {
    if (o.arms !== false && body.armT(x, y, z) > 0.03 && y > 0.9) {
      const a = arm(Math.abs(x), y, z)
      if (a < body.core(x, y, z)) return x > 0 ? 1 : 2
    }
    if (o.legs && y < 0.86) return x > 0 ? 3 : 4
    return 0
  }
  const uv = (x: number, y: number, z: number, p: number): [number, number] => {
    if (p === 1 || p === 2) {
      const ax = Math.abs(x)
      const t = body.armT(x, y, z)
      const c = body.armLine(clamp(t))
      // round the arm: across it in the picture's plane, and to the front
      const across = (ax - c[0]) * -body.dir[1] + (y - c[1]) * body.dir[0]
      return [Math.atan2(across, z - c[2]) * ra, -t * 0.51, ra * Math.PI * 2] as unknown as [number, number]
    }
    if (p >= 3) {
      const c = body.legLine(clamp(body.legT(y)))
      return [Math.atan2(Math.abs(x) - c[0], z - c[2]) * rl, y, rl * Math.PI * 2] as unknown as [number, number]
    }
    return [Math.atan2(x, z + 0.005) * rt, y, rt * Math.PI * 2] as unknown as [number, number]
  }
  return { part, uv }
}

/** Soft creases: where cloth gathers. */
function creases(body: Body, o: { arms?: number; trunk?: number; legs?: number; seed?: number }): Sdf {
  const seed = o.seed ?? 1
  return (x, y, z) => {
    let d = 0
    const t = body.armT(x, y, z)
    const ax = Math.abs(x)
    const out = ax - 0.16
    if (o.arms && t > 0.05 && out > 0) {
      const inner = z < 0.02 ? 1 : 0.35
      const el = Math.exp(-(((t - 0.52) / 0.1) ** 2)) * inner + 0.5 * Math.exp(-(((t - 0.12) / 0.07) ** 2)) + 0.75 * smooth(0.75, 0.95, t)
      d += o.arms * el * Math.sin(t * 74 + 5 * lumps(x * 9, y * 9, z * 14, seed))
    }
    if (o.trunk && y < 1.36 && t < 0.35) {
      const k = 0.35 + 0.65 * smooth(1.2, 1.02, y)
      d += o.trunk * k * lumps(x * 13 + y * 6 * Math.sign(x), y * 9, z * 13, seed + 3) * 1.4
      // pulled from the armpits
      d += o.trunk * 0.7 * Math.exp(-(((ax - 0.13) / 0.05) ** 2) - ((y - 1.25) / 0.07) ** 2) * Math.sin((y * 0.9 + ax * 0.7) * 120)
    }
    if (o.legs && y < 0.9) {
      const kn = Math.exp(-(((y - KNEE[1] + 0.01) / 0.06) ** 2)) * (z < 0.01 ? 1 : 0.5)
      const an = smooth(0.3, 0.12, y)
      const hi = Math.exp(-(((y - 0.84) / 0.05) ** 2)) * 0.7
      d += o.legs * (kn + an + hi * 0.4) * Math.sin(y * 150 + 4 * lumps(x * 14, y * 10, z * 14, seed + 5) + (z > 0 ? 1 : 0))
    }
    return d
  }
}

/** A shape in front view (metres), its corners in order. */
export function poly(pts: [number, number][]): (x: number, y: number) => number {
  const n = pts.length
  return (x, y) => {
    let d = Infinity
    let s = 1
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ex, ey] = [pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]]
      const [wx, wy] = [x - pts[i][0], y - pts[i][1]]
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey))
      d = Math.min(d, Math.hypot(wx - ex * h, wy - ey * h))
      const a = y >= pts[i][1]
      const b = y < pts[j][1]
      const c = ex * wy > ey * wx
      if ((a && b && c) || (!a && !b && !c)) s = -s
    }
    return s * d
  }
}
/** From a little under a surface to `top` over it: never thinner than the grid it is made at. */
const slab = (d: number, top: number) => Math.max(d - top, -d - 0.006)
/** A layer of cloth lying on `base`, `out` off it, where `shape` (seen from in front, or behind: way −1) is. */
export const layer =
  (base: Sdf, out: number, thick: number, shape: (x: number, y: number, z: number) => number, way: 1 | -1 | 0 = 1): Sdf =>
  (x, y, z) =>
    smax(smax(slab(base(x, y, z), out + thick), shape(x, y, z), 0.0025), way ? -z * way : -1, 0.002)
/** How far a place is from where `plane` cuts `base`, along the surface (over a sloping shoulder that is not how far it is
 *  from the plane). */
const along =
  (plane: Sdf, base: Sdf): Sdf =>
  (x, y, z) => {
    const d = plane(x, y, z)
    if (Math.abs(d) > 0.04) return d
    const g = slope3(plane, x, y, z)
    const n = slope3(base, x, y, z)
    const l = Math.hypot(...n) || 1
    const k = (g[0] * n[0] + g[1] * n[1] + g[2] * n[2]) / l / l
    return d / Math.max(0.42, Math.hypot(g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k))
  }
const slope3 = (f: Sdf, x: number, y: number, z: number, e = 0.003): V3 => [
  (f(x + e, y, z) - f(x - e, y, z)) / e / 2,
  (f(x, y + e, z) - f(x, y - e, z)) / e / 2,
  (f(x, y, z + e) - f(x, y, z - e)) / e / 2,
]

/** A band round a shape, where `plane` is under `half` (a cuff, a hem, a belt): a flat roll with soft edges, not a cut. */
export const band = (base: Sdf, out: number, thick: number, plane: Sdf, half: number): Sdf => {
  const [c, a] = [(out + thick - 0.006) / 2, (out + thick + 0.006) / 2]
  return (x, y, z) => roll((base(x, y, z) - c) / a, plane(x, y, z) / half) * Math.min(a, half)
}
/** a square with round corners, −1 in its middle and 0 at its edge */
const roll = (u: number, v: number) => (Math.abs(u) ** 3.2 + Math.abs(v) ** 3.2) ** (1 / 3.2) - 1

const lookOf = (c: Cloth): Pick<Piece, 'kind' | 'look' | 'look2'> => ({ kind: c.kind ?? 'cloth', look: hex(c.color), look2: hex(c.color2 ?? c.color) })
const BOX: { lo: V3; hi: V3 } = { lo: [-0.42, 0.7, -0.24], hi: [0.42, 1.52, 0.3] }

export type TopWish = Cloth & {
  /** how far down the arm: 0.2 a T-shirt's, 0.45 to the elbow, 1.02 to the wrist, 0 none */
  sleeve: number
  /** 0 follows the waist, 1 hangs straight */
  loose?: number
  hem?: number
  ease?: number
  /** how much wider than the arm the sleeve is: at the shoulder, at its end */
  wide?: [number, number]
  neck?: 'crew' | 'v' | 'shirt' | 'high' | 'scoop' | 'none'
  buttons?: string
  cuff?: string
  rib?: string
  fold?: number
  tris?: number
  /** tucked in: no hem of its own */
  tuck?: boolean
  /** its collar's size */
  big?: number
  /** worn under something: not drawn there */
  under?: Sdf[]
  seed?: number
  open?: number
}

/** A top: a T-shirt, a shirt, a jersey, a tank top. */
export function top(s: Self, o: TopWish): Worn {
  const { body } = s
  const ease = o.ease ?? 0.009
  const [w0, w1] = o.wide ?? [0.008, 0.012]
  const close = body.trunk(o.loose ?? 0.6, ease)
  // (worn out, it hangs clear of the widest trousers under it: at the hips it is them it goes round, not the body)
  const legsUnder = o.tuck ? null : body.leg((t) => body.LEG(Math.min(1, t)) + 0.0175, -0.02, 0.4)
  const hipsUnder = o.tuck ? null : body.trunk(0, 0.0185)
  const trunk: Sdf =
    legsUnder && hipsUnder
      ? (x, y, z) => {
          const d = close(x, y, z)
          return y > 1.12 ? d : smin(d, smin(hipsUnder(x, y, z), legsUnder(Math.abs(x), y, z), 0.03) + 0.05 * smooth(1.0, 1.12, y), 0.02)
        }
      : close
  const t1 = o.sleeve
  const hem = o.hem ?? 0.93
  const sleeve = t1 > 0 ? body.arm((t) => body.ARM(Math.min(1, t)) + mix(w0, w1, clamp(t / t1)) + 0.002, -0.02, t1 + 0.06) : null
  const fold = creases(body, { arms: t1 > 0.4 ? 0.0032 * (o.fold ?? 1) : 0, trunk: 0.0042 * (o.fold ?? 1), seed: o.seed })
  const kind = o.neck ?? 'crew'
  const hole: Sdf =
    kind === 'none'
      ? () => 1e3
      : kind === 'high'
        ? (_x, y) => 1.485 - y
        : kind === 'shirt'
          ? (_x, y, z) => (1.462 - y - 0.16 * (z - NECK_Z)) * 0.95
          : kind === 'scoop'
            ? (x, y, z) => smin((1.448 - y - 0.42 * (z - NECK_Z)) * 0.9, Math.max(Math.hypot(x, y - 1.425) - 0.076, -z), 0.02)
            : (_x, y, z) => (1.45 - y - 0.3 * (z - NECK_Z)) * 0.94
  const vee: Sdf = kind === 'v' ? (x, y, z) => Math.max((Math.abs(x) - (y - 1.31) * 0.52) * 0.88, -z) : () => 1e3
  const bare: Sdf = (x, y, z) => {
    // (a tank top has no sleeve: cut at the shoulder)
    let d = trunk(x, y, z)
    if (sleeve) {
      const a = smax(sleeve(Math.abs(x), y, z), (body.armT(x, y, z) - t1) * 0.51, 0.005)
      d = smin(d, a, 0.035)
    } else d = smax(d, (Math.hypot(Math.abs(x) - body.S[0] - 0.034, (y - 1.36) * 0.62) - 0.07) * -0.9, 0.006)
    return d
  }
  const neckT = kind === 'high' ? body.neck : null
  const f0: Sdf = (x, y, z) => {
    let d = bare(x, y, z)
    if (neckT) d = smin(d, neckT(x, y, z) - 0.006, 0.02)
    d -= fold(x, y, z)
    // (the hem cuts the trunk; a long sleeve hangs lower than it)
    if (!(sleeve && body.armT(x, y, z) > 0.3 && Math.abs(x) > 0.2)) d = smax(d, hem - y, 0.006)
    d = smax(d, -hole(x, y, z), 0.005)
    if (kind === 'v') d = smax(d, -vee(x, y, z), 0.005)
    return d
  }
  const { part, uv } = partsOf(body, { kind: o.kind })
  const pieces: Piece[] = [{ name: 'top', f: f0, ...BOX, lo: [-0.56, hem - 0.03, -0.25], hi: [0.56, 1.53, 0.31], h: 0.0062, tris: o.tris ?? 2600, ...lookOf(o), part, uv, under: o.under }]
  const trim = (name: string, f: Sdf, c: Cloth, lo: V3, hi: V3, tris: number, h = 0.004) => pieces.push({ name, f, lo, hi, h, tris, ...lookOf(c), part, uv, under: o.under })
  const rib = o.rib
  if ((kind === 'crew' || kind === 'scoop') && rib)
    trim('trim', band(bare, 0.0022, 0.0042, along(hole, bare), 0.0092), { color: rib, kind: 'knit' }, [-0.16, 1.33, -0.12], [0.16, 1.49, 0.15], 1000, 0.0024)
  if (kind === 'v' && rib)
    trim(
      'trim',
      band(bare, 0.0005, 0.0035, (x, y, z) => smin(hole(x, y, z), vee(x, y, z), 0.004), 0.007),
      { color: rib, kind: 'knit' },
      [-0.16, 1.28, -0.12],
      [0.16, 1.49, 0.16],
      460,
      0.0035,
    )
  if (rib && kind !== 'scoop' && !o.tuck)
    trim(
      'trim',
      band(
        (x, y, z) => trunk(x, y, z),
        0.0015,
        0.0045,
        (_x, y) => y - hem - 0.012,
        0.022,
      ),
      { color: rib, kind: 'knit' },
      [-0.25, hem - 0.03, -0.2],
      [0.25, hem + 0.05, 0.27],
      420,
      0.005,
    )
  const cuff = o.cuff ?? (rib && t1 > 0.8 ? rib : undefined)
  if (cuff && sleeve) {
    const wide = t1 > 0.8 ? 0.02 : 0.014
    const f = band(
      (x, y, z) => sleeve(Math.abs(x), y, z),
      0.002,
      0.0045,
      (x, y, z) => (body.armT(x, y, z) - t1) * 0.51 + wide * 0.7,
      wide,
    )
    const c = body.armLine(clamp(t1))
    pieces.push({
      name: 'trim',
      f,
      lo: [c[0] - 0.11, c[1] - 0.11, c[2] - 0.1],
      hi: [c[0] + 0.11, c[1] + 0.11, c[2] + 0.1],
      h: 0.0042,
      tris: 560,
      ...lookOf({ color: cuff, kind: rib ? 'knit' : (o.kind ?? 'cloth'), color2: o.color2 }),
      part,
      uv,
      mirror: true,
      under: o.under,
    })
  }
  if (kind === 'shirt') {
    pieces.push(collar(s, bare, { color: o.color, color2: o.color2, kind: o.kind }, { under: o.under, open: o.open, big: o.big ?? 0.9 }))
    trim(
      'trim',
      layer(f0, 0.0012, 0.0022, (x, y) => Math.max(Math.abs(x) - 0.0145, hem + 0.004 - y, y - 1.44)),
      o,
      [-0.03, hem - 0.01, 0.02],
      [0.03, 1.46, 0.31],
      160,
      0.0038,
    )
    if (o.buttons)
      pieces.push(
        buttons(
          s,
          f0,
          Array.from({ length: 6 }, (_, k) => mix(hem + 0.05, 1.405, k / 5)),
          o.buttons,
          { out: 0.0045, under: o.under },
        ),
      )
  }
  return {
    pieces,
    cover: [
      (x, y, z) =>
        Math.max(
          bare(x, y, z) - SLACK.by,
          hem + (o.tuck ? 0.022 : 0.012) - y,
          0.022 - Math.min(hole(x, y, z), vee(x, y, z)),
          t1 > 0 ? (body.armT(x, y, z) - t1) * 0.51 + 0.022 : 0.022 - 0.9 * (Math.hypot(Math.abs(x) - body.S[0] - 0.034, (y - 1.36) * 0.62) - 0.07),
        ),
    ],
    surface: f0,
  }
}

export function buttons(s: Self, on: Sdf, ys: number[], color: string, o: { x?: number; out?: number; r?: number; under?: Sdf[]; pair?: boolean } = {}): Piece {
  const r = o.r ?? 0.0058
  const spots: V3[] = []
  for (const y of ys) for (const x of o.pair ? [o.x ?? 0.04, -(o.x ?? 0.04)] : [o.x ?? 0]) spots.push([x, y, front(on, x, y) + (o.out ?? 0.002)])
  const f: Sdf = (x, y, z) => {
    let d = 1e3
    for (const p of spots) d = Math.min(d, Math.max(Math.hypot(x - p[0], y - p[1], (z - p[2]) * 1.0) - r, Math.abs(z - p[2]) - r * 0.42))
    return d
  }
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  void s
  return {
    name: 'buttons',
    f,
    lo: [-(Math.abs(o.x ?? 0) + 0.02), y0 - 0.015, 0],
    hi: [Math.abs(o.x ?? 0) + 0.02, y1 + 0.015, 0.34],
    h: 0.0019,
    tris: spots.length * 26,
    kind: 'rubber',
    look: hex(color),
    under: o.under,
  }
}

/** A shirt's collar: it stands round the neck, turns over, and lies on the shirt with its two points. */
export function collar(s: Self, on: Sdf, c: Cloth, o: { big?: number; under?: Sdf[]; open?: number; top?: number; off?: number } = {}): Piece {
  const { body } = s
  const big = o.big ?? 1
  const z0 = NECK_Z + 0.03 * body.b.stoop
  const yT = o.top ?? 1.487
  const off = o.off ?? 0.007
  const gap = 0.006 + (o.open ?? 0) * 0.02
  const base: Sdf = (x, y, z) => smin(on(x, y, z), body.neck(x, y, z) - off, 0.022)
  const f: Sdf = (x, y, z) => {
    const dz = z - z0
    const a = Math.abs(Math.atan2(x, dz))
    const rho = Math.hypot(x, dz)
    const y1 = yT - 0.3 * dz
    const drop = y1 - y
    // how far it falls: longest at its points, by the front
    const long = (0.05 + 0.036 * Math.exp(-(((a - 0.42) / 0.24) ** 2))) * big
    const reach = 0.03 + long + 0.05 * body.b.neck
    let d = smax(slab(base(x, y, z), 0.0095), Math.max(-drop, (rho - reach) * 0.8, (drop - long * 1.15) * 0.8), 0.0065)
    // open in front, wider the lower
    d = smax(d, z > z0 ? (gap + Math.max(0, drop) * 0.75 * (1 + (o.open ?? 0) * 0.35) - Math.abs(x)) * 0.8 : -1, 0.0055)
    return d
  }
  return {
    name: 'collar',
    f,
    lo: [-0.19, 1.34, -0.17],
    hi: [0.19, 1.53, 0.19],
    h: 0.0036,
    tris: 1100,
    ...lookOf(c),
    uv: (x, y, z) => [Math.atan2(x, z - z0) * 0.08, y],
    under: o.under,
    bones: (x, y, z) => blend(body.move(x, y, z), [[boneOf('chest'), 1]], 0.7),
  }
}

export type LegWish = Cloth & {
  waist?: number
  /** to: 1 the ankle, 0.45 over the knee */
  to?: number
  /** how much wider than the leg, down it */
  wide?: [number, number][]
  cuff?: string
  belt?: { color: string; buckle?: string }
  fold?: number
  tris?: number
  under?: Sdf[]
  ease?: number
  seam?: string
  band?: boolean
  pockets?: boolean
}
/** Trousers, shorts, leggings. */
export function trousers(s: Self, o: LegWish): Worn {
  const { body } = s
  const to = o.to ?? 1.0
  const wide = curve(
    o.wide ?? [
      [0, 0.008],
      [0.3, 0.012],
      [0.6, 0.02],
      [1, 0.03],
    ],
  )
  const waist = o.waist ?? 1.05
  const ease = o.ease ?? 0.0105
  const leg = body.leg((t) => body.LEG(Math.min(1, t)) + wide(t), -0.02, Math.min(1.07, to + 0.1))
  const hips = body.trunk(0, ease)
  const fold = creases(body, { legs: 0.0036 * (o.fold ?? 1), seed: 8 })
  const yEnd = HIP[1] - to * (HIP[1] - ANKLE[1])
  const bare: Sdf = (x, y, z) => {
    // (two legs, however wide: never one cloth between them)
    const l = smax(smax(leg(Math.abs(x), y, z), 0.0035 - Math.abs(x) - 3 * Math.max(0, y - 0.76), 0.003), yEnd - y, 0.006)
    return smax(smin(hips(x, y, z), l, 0.03), y - waist, 0.005)
  }
  const f: Sdf = (x, y, z) => bare(x, y, z) - (y < 0.95 ? fold(x, y, z) * smooth(yEnd - 0.01, yEnd + 0.07, y) : 0)
  const { part, uv } = partsOf(body, { legs: true, arms: false, kind: o.kind })
  const thread = o.kind === 'denim' ? hex(o.color2 ?? '#d8a45a') : undefined
  const pieces: Piece[] = [{ name: 'trousers', f, lo: [-0.29, yEnd - 0.03, -0.22], hi: [0.29, waist + 0.03, 0.26], h: 0.0066, tris: o.tris ?? 2300, ...lookOf(o), part, uv, under: o.under }]
  const on = (g: Sdf, name: string, c: Cloth, y0: number, y1: number, tris: number, h = 0.0045, mirror = false) =>
    pieces.push({ name, f: g, lo: [-0.3, y0, -0.24], hi: [0.3, y1, 0.3], h, tris, ...lookOf(c), part, uv, under: o.under, deep: -0.007, mirror })
  if ((thread || o.seam) && o.pockets !== false) {
    // the pockets' mouths and the fly, raised a thread's width
    const c = o.seam ?? o.color
    const pocket = (x: number, y: number) => Math.abs(Math.hypot((Math.abs(x) - 0.175 * body.b.hip) * 0.85, y - (waist - 0.015)) - 0.075) - 0.0042
    on(
      layer(bare, 0.0008, 0.0026, (x, y) => Math.max(pocket(x, y), y - waist + 0.012, Math.abs(x) - 0.158 * body.b.hip)),
      'seams',
      { color: c, kind: o.kind },
      waist - 0.13,
      waist + 0.01,
      300,
      0.0036,
      true,
    )
    const back = poly([
      [0.045, waist - 0.075],
      [0.115, waist - 0.075],
      [0.112, waist - 0.15],
      [0.08, waist - 0.168],
      [0.048, waist - 0.15],
    ])
    on(
      layer(bare, 0.0022, 0.0028, (x, y) => back(Math.abs(x), y), -1),
      'seams',
      { color: c, kind: o.kind, color2: o.color2 },
      waist - 0.19,
      waist - 0.05,
      160,
      0.0045,
      true,
    )
  }
  if (o.cuff) {
    const g = band(
      (x, y, z) => leg(Math.abs(x), y, z),
      0.003,
      0.0055,
      (_x, y) => y - yEnd - 0.016,
      0.02,
    )
    on(g, 'cuffs', { color: o.cuff, kind: o.kind }, yEnd - 0.02, yEnd + 0.05, 520, 0.0048, true)
  }
  // the waistband, and the fly's edge
  if (to > 0.3 && o.band !== false) {
    on(
      band(
        (x, y, z) => bare(x, clamp(y, 0, waist - 0.004), z),
        0.0008,
        0.003,
        (_x, y) => y - waist + 0.0135,
        0.0185,
      ),
      'waistband',
      { color: o.color, kind: o.kind, color2: o.color2 },
      waist - 0.05,
      waist + 0.01,
      420,
      0.005,
    )
    on(
      layer(bare, 0.0002, 0.0026, (x, y) => Math.max(Math.abs(x - 0.012) - 0.0035, y - waist + 0.034, waist - 0.17 + 9 * (x - 0.012) ** 2 - y)),
      'seams',
      { color: o.color, kind: o.kind, color2: o.color2 },
      waist - 0.2,
      waist - 0.02,
      60,
      0.0036,
    )
  }
  if (o.belt) pieces.push(...belt(s, bare, waist - 0.018, o.belt, o.under))
  return { pieces, cover: [(x, y, z) => Math.max(bare(x, y, z) - SLACK.by, y - waist + 0.016, yEnd + 0.022 - y)], surface: bare }
}
export function belt(s: Self, on: Sdf, y: number, o: { color: string; buckle?: string; half?: number; out?: number }, under?: Sdf[]): Piece[] {
  const h = o.half ?? 0.016
  const { uv } = partsOf(s.body, { arms: false })
  const plane: Sdf = (_x, yy) => yy - y
  const solid: Sdf = (x, yy, z) => on(x, clamp(yy, y - 0.03, y - 0.002), z)
  const out: Piece[] = [
    {
      name: 'belt',
      f: band(solid, o.out ?? 0.003, 0.0042, plane, h),
      lo: [-0.29, y - h - 0.02, -0.24],
      hi: [0.29, y + h + 0.02, 0.32],
      h: 0.0048,
      tris: 460,
      kind: 'leather',
      look: hex(o.color),
      uv,
      under,
    },
  ]
  if (o.buckle) {
    const z = front(solid, 0, y) + 0.006
    out.push({
      name: 'belt',
      f: (x, yy, zz) => smax(block([0, y, z], [0.021, h + 0.004, 0.0032], 0.002)(x, yy, zz), -block([0.001, y, z], [0.0135, h - 0.004, 0.01], 0.002)(x, yy, zz), 0.001),
      lo: [-0.03, y - 0.03, z - 0.012],
      hi: [0.03, y + 0.03, z + 0.012],
      h: 0.0022,
      tris: 150,
      kind: 'metal',
      look: hex(o.buckle),
      under,
    })
  }
  return out
}

export type SkirtWish = Cloth & {
  waist?: number
  hem: number
  /** how wide at the hem, of the hips */ flare: number
  folds?: number
  deep?: number
  tris?: number
  under?: Sdf[]
  trim?: string
  ease?: number
  split?: number
}
/** A skirt's own shape: it hangs from the waist, wider and in deeper folds to the hem. */
export function skirtShape(body: Body, o: SkirtWish): Sdf {
  const waist = o.waist ?? 1.06
  const e = o.ease ?? 0.008
  const rs = body.rings(0, e)
  const at = (y: number, k: 1 | 2 | 3) => curve([...rs].sort((a, b) => a[0] - b[0]).map((r) => [r[0], r[k] ?? r[2]] as [number, number]))(y)
  const hipY = 0.93
  const W = curve([
    [o.hem, at(hipY, 1) * o.flare],
    [mix(o.hem, hipY, 0.55), at(hipY, 1) * mix(1, o.flare, 0.5) + 0.006],
    [hipY, at(hipY, 1) + 0.01],
    [mix(hipY, waist, 0.5), at(mix(hipY, waist, 0.5), 1) + 0.008],
    [waist, at(waist, 1) + 0.002],
  ])
  const F = curve([
    [o.hem, at(hipY, 2) * o.flare * 1.25],
    [mix(o.hem, hipY, 0.55), at(hipY, 2) * mix(1, o.flare * 1.2, 0.5) + 0.006],
    [hipY, at(hipY, 2) + 0.012],
    [waist, at(waist, 2)],
  ])
  const B = curve([
    [o.hem, at(hipY, 3) * o.flare * 1.1],
    [mix(o.hem, hipY, 0.55), at(hipY, 3) * mix(1, o.flare * 1.1, 0.5) + 0.006],
    [hipY, at(hipY, 3) + 0.006],
    [waist, at(waist, 3)],
  ])
  const n = o.folds ?? 9
  const deep = o.deep ?? 0.02
  return (x, y, z) => {
    const q = clamp(y, o.hem, waist)
    const f = z > 0 ? F(q) : B(q)
    const w = W(q)
    const a = Math.atan2(x / w, z / f)
    const k0 = Math.hypot(x / w, z / f)
    const k1 = Math.hypot(x / w / w, z / f / f)
    const side = k1 < 1e-6 ? -0.1 : (k0 * (k0 - 1)) / k1
    const down = smooth(waist - 0.03, o.hem, q)
    const fold = deep * down * (Math.sin(a * n + 1.3 * Math.sin(a * 2 + 1)) * 0.75 + 0.35 * Math.sin(a * (n * 2 - 1) + 2))
    const d = (side - fold) * 0.82
    // hollow from under the hem
    const hollow = smax(-(d + 0.014), y - (o.hem + 0.1), 0.01)
    return smax(smax(d, Math.max(o.hem - y, y - waist), 0.005), hollow < 0 ? -1 : -Math.max(d + 0.014, y - (o.hem + 0.1)), 0.003)
  }
}
export const skirtBones = (body: Body, hem: number) => (x: number, y: number, z: number) => body.move(x, y, z, { skirt: smooth(0.96, 0.8, y) * (hem < 0.8 ? 1 : 0.5) })
export function skirt(s: Self, o: SkirtWish): Worn {
  const { body } = s
  const f = skirtShape(body, o)
  const r = fit(0.2)
  const uv = (x: number, y: number, z: number) => [Math.atan2(x, z) * r, y, r * Math.PI * 2] as unknown as [number, number]
  const bones = skirtBones(body, o.hem)
  const big = 0.2 * o.flare * body.b.hip + 0.08
  const box = { lo: [-big, o.hem - 0.02, -big] as V3, hi: [big, (o.waist ?? 1.06) + 0.02, big + 0.06] as V3 }
  const pieces: Piece[] = [{ name: 'skirt', f, ...box, h: 0.0072, tris: o.tris ?? 2200, ...lookOf(o), uv, bones, under: o.under }]
  if (o.trim)
    pieces.push({
      name: 'trim',
      f: band(
        (x, y, z) => f(x, Math.max(y, o.hem + 0.014), z),
        0.001,
        0.004,
        (_x, y) => y - o.hem - 0.012,
        0.013,
      ),
      ...box,
      hi: [big, o.hem + 0.05, big + 0.06],
      h: 0.0062,
      tris: 700,
      kind: 'cloth',
      look: hex(o.trim),
      uv,
      bones,
      under: o.under,
    })
  // (only the trunk and the thighs' tops are surely under it: the legs may step out)
  return { pieces, cover: [(x, y, z) => Math.max(f(x, y, z) - SLACK.by, Math.max(o.hem + 0.14, 0.8) - y, y - (o.waist ?? 1.06) + 0.016)], surface: f }
}

export type JacketWish = Cloth & {
  hem: number
  sleeve?: number
  ease?: number
  loose?: number
  /** how far open: at the hem, at the chest (half widths) */
  open: [number, number] | [number, number][]
  lapel?: { color: string; kind?: Kind; wide?: number; low?: number }
  collar?: { color: string; kind?: Kind; big?: number; open?: number }
  rib?: string
  pockets?: string
  lining?: string
  buttons?: { color: string; at: number[]; x: number; pair?: boolean }
  wide?: [number, number]
  sleeveColor?: string
  sleeveKind?: Kind
  tris?: number
  /** a long coat's skirts */
  coat?: { hem: number; flare: number }
  fold?: number
  under?: Sdf[]
}
/** A jacket, a cardigan, a waistcoat (no sleeves), a coat: hollow, open in front. */
export function jacket(s: Self, o: JacketWish): Worn {
  const { body } = s
  const ease = o.ease ?? 0.024
  const t1 = o.sleeve ?? 1.0
  const trunk = body.trunk(o.loose ?? 0.75, ease)
  const [w0, w1] = o.wide ?? [0.018, 0.022]
  const sleeve = t1 > 0 ? body.arm((t) => body.ARM(Math.min(1, t)) + mix(w0, w1, clamp(t / t1)), -0.03, t1 + 0.06) : null
  const fold = creases(body, { arms: 0.0042 * (o.fold ?? 1), trunk: 0.0045 * (o.fold ?? 1), seed: 4 })
  const hem = o.coat ? 0.9 : o.hem
  const tail = o.coat ? skirtShape(body, { color: '', hem: o.coat.hem, flare: o.coat.flare, waist: 1.1, ease: ease + 0.004, folds: 7, deep: 0.014 }) : null
  const [g0, g1] = typeof o.open[0] === 'number' ? (o.open as [number, number]) : [0, 0]
  const low = o.coat?.hem ?? o.hem
  const chestY = o.lapel?.low ?? 1.12
  const gap = curve(
    typeof o.open[0] !== 'number'
      ? (o.open as [number, number][])
      : [
          [low, g0],
          [Math.max(low + 0.02, chestY), mix(g0, g1, 0.4)],
          [1.36, g1],
          [1.44, g1 + 0.012],
        ],
  )
  const armhole: Sdf = (x, y) => (Math.hypot(Math.abs(x) - body.S[0] - 0.026, (y - 1.35) * 0.66) - 0.074) * 0.9
  const outer: Sdf = (x, y, z) => {
    let d = trunk(x, y, z)
    if (sleeve) d = smin(d, smax(sleeve(Math.abs(x), y, z), (body.armT(x, y, z) - t1) * 0.51, 0.005), 0.035)
    if (tail) d = smin(d, tail(x, y, z), 0.03)
    return d
  }
  const wedge: Sdf = (x, y, z) => Math.max((Math.abs(x) - gap(y)) * 0.96, -z)
  const neck: Sdf = (_x, y, z) => (1.462 - y - 0.2 * (z - NECK_Z)) * 0.95
  const end = body.armLine(clamp(t1))
  // (whole inside, but where it is open: there it is cut down to the body, and what is worn under it shows)
  const under = body.trunk(0, -0.012)
  const inner: Sdf = (x, y, z) => smax(under(x, y, z), y - 1.392, 0.004)
  // (that cut-down core is inside the body: nobody sees it, so it is not kept)
  const core: Sdf = (x, y, z) => under(x, y, z) - 0.009
  const f: Sdf = (x, y, z) => {
    let d = outer(x, y, z) - fold(x, y, z) * smooth(0.004, 0.035, Math.abs(wedge(x, y, z)))
    if (!tail) d = smax(d, hem - y, 0.006)
    const away = Math.min(smin(wedge(x, y, z), neck(x, y, z), 0.01), sleeve ? 1 : armhole(x, y, z))
    return smax(d, -Math.max(away, -inner(x, y, z)), 0.005)
  }
  const { part, uv } = partsOf(body)
  const main = lookOf(o)
  const lining = hex(o.lining ?? o.color)
  const sc = o.sleeveColor ? hex(o.sleeveColor) : null
  const look = (x: number, y: number, z: number): Look => {
    const inside = outer(x, y, z) < -0.0065 && y > low + 0.02
    if (sc && part(x, y, z) > 0) return { c: sc, c2: main.look2 as V3 }
    return { c: inside ? tone(lining, 0.7) : (main.look as V3), c2: main.look2 as V3, m: 0 }
  }
  const big = tail ? 0.2 * (o.coat?.flare ?? 1) * body.b.hip + 0.1 : 0.27
  const bones = tail ? skirtBones(body, low) : undefined
  const pieces: Piece[] = [
    {
      name: 'jacket',
      f,
      lo: [-0.58, low - 0.03, -big],
      hi: [0.58, 1.53, big + 0.08],
      h: 0.0062,
      tris: o.tris ?? 3600,
      care: (x, y, z) => 1 + 1.6 * Math.exp(-((wedge(x, y, z) / 0.012) ** 2)) + 1.2 * Math.exp(-(((y - low) / 0.012) ** 2)),
      ...main,
      look,
      part,
      uv,
      bones,
      under: [...(o.under ?? []), core],
    },
  ]
  if (sc) {
    // the sleeves in their own colour: a piece of their own, sewn in where the arm leaves the trunk
    const seam: Sdf = (x, y) => Math.abs(x) - mix(0.166 * body.b.chest + ease * 0.7, body.S[0] - 0.004, smooth(1.25, 1.42, y))
    pieces[0].f = (x, y, z) => smax(f(x, y, z), Math.abs(x) > 0.1 ? seam(x, y, z) : -1, 0.002)
    pieces.push({
      name: 'sleeves',
      f: (x, y, z) => smax(f(x, y, z) + 0.0006, -seam(x, y, z) - 0.002, 0.002),
      lo: [0.1, 0.9, -0.12],
      hi: [0.58, 1.46, 0.12],
      h: 0.0062,
      tris: 1500,
      kind: o.sleeveKind ?? o.kind ?? 'cloth',
      look: sc,
      part,
      uv,
      mirror: true,
      under: o.under,
    })
  }
  const trim = (name: string, g: Sdf, c: Cloth, lo: V3, hi: V3, tris: number, h = 0.0042, mirror = false) =>
    pieces.push({ name, f: g, lo, hi, h, tris, ...lookOf(c), part, uv, bones, mirror, under: o.under })
  if (o.rib) {
    trim(
      'rib',
      (x, y, z) => smax(band(trunk, 0.002, 0.0075, (_x, yy) => yy - hem - 0.018, 0.028)(x, y, z), -wedge(x, y, z), 0.004),
      { color: o.rib, kind: 'knit' },
      [-0.29, hem - 0.03, -0.24],
      [0.29, hem + 0.07, 0.3],
      700,
      0.0052,
    )
    if (sleeve)
      trim(
        'rib',
        band(
          (x, y, z) => sleeve(Math.abs(x), y, z),
          0.002,
          0.005,
          (x, y, z) => (body.armT(x, y, z) - t1) * 0.51 + 0.012,
          0.026,
        ),
        { color: o.rib, kind: 'knit' },
        [end[0] - 0.1, end[1] - 0.1, end[2] - 0.09],
        [end[0] + 0.1, end[1] + 0.1, end[2] + 0.09],
        560,
        0.0045,
        true,
      )
    trim('rib', (x, y, z) => smax(band(outer, 0.001, 0.0065, neck, 0.0115)(x, y, z), -wedge(x, y, z), 0.004), { color: o.rib, kind: 'knit' }, [-0.16, 1.4, -0.14], [0.16, 1.52, 0.16], 460, 0.004)
  }
  if (o.lapel) {
    const w = o.lapel.wide ?? 1
    const y0 = chestY
    const g = (y: number) => gap(y) - 0.002
    const shape = poly([
      [g(y0), y0],
      [g(mix(y0, 1.36, 0.5)) + 0.034 * w, mix(y0, 1.36, 0.5)],
      [g(1.355) + 0.058 * w, 1.352],
      [g(1.355) + 0.036 * w, 1.362],
      [g(1.38) + 0.052 * w, 1.392],
      [0.1, 1.44],
      [0.06, 1.47],
      [g(1.42) - 0.004, 1.42],
      [g(1.3) - 0.003, 1.3],
    ])
    trim(
      'lapel',
      layer(outer, 0.0032, 0.0036, (x, y) => shape(Math.abs(x), y)),
      { color: o.lapel.color, kind: o.lapel.kind ?? o.kind },
      [-0.16, y0 - 0.02, 0],
      [0.16, 1.5, 0.3],
      620,
      0.0036,
      true,
    )
    pieces.push(collar(s, outer, { color: o.lapel.color, kind: o.lapel.kind ?? o.kind }, { big: 0.95, open: 2.2, off: 0.0145, top: 1.48, under: o.under }))
  }
  if (o.collar)
    pieces.push(collar(s, outer, { color: o.collar.color, kind: o.collar.kind ?? o.kind }, { big: o.collar.big ?? 1.2, open: o.collar.open ?? 1.5, off: 0.0135, top: 1.486, under: o.under }))
  if (o.pockets) {
    const y0 = o.coat ? 0.93 : hem + 0.045
    const shape = poly([
      [0.075, y0],
      [0.15, y0 + 0.006],
      [0.148, y0 + 0.034],
      [0.073, y0 + 0.028],
    ])
    trim(
      'pockets',
      layer(outer, 0.003, 0.0035, (x, y) => shape(Math.abs(x), y)),
      { color: o.pockets, kind: o.kind },
      [-0.17, y0 - 0.02, 0],
      [0.17, y0 + 0.06, 0.32],
      200,
      0.0044,
      true,
    )
  }
  if (o.buttons) pieces.push(buttons(s, outer, o.buttons.at, o.buttons.color, { x: o.buttons.x, pair: o.buttons.pair, r: 0.0085, out: 0.004, under: o.under }))
  const cover: Sdf = (x, y, z) => {
    let d = Math.max(outer(x, y, z) - SLACK.by, 0.016 - wedge(x, y, z), 0.022 - neck(x, y, z), (tail ? Math.max(low + 0.14, 0.8) : low + 0.022) - y)
    if (sleeve) d = Math.max(d, (body.armT(x, y, z) - t1) * 0.51 + 0.022)
    else d = Math.max(d, 0.02 - armhole(x, y, z))
    return d
  }
  return { pieces, cover: [cover], surface: outer }
}

/** Dungarees' bib and straps, over a top. */
export function bib(s: Self, on: Sdf, c: Cloth, o: { waist: number; high?: number; metal?: string; under?: Sdf[] }): Worn {
  const { body } = s
  const y1 = o.high ?? 1.285
  const w = body.b.chest
  const shape = poly([
    [-0.15 * w, o.waist - 0.01],
    [0.15 * w, o.waist - 0.01],
    [0.105 * w, o.waist + 0.06],
    [0.088 * w, y1],
    [-0.088 * w, y1],
    [-0.105 * w, o.waist + 0.06],
  ])
  const back = poly([
    [-0.15 * w, o.waist - 0.01],
    [0.15 * w, o.waist - 0.01],
    [0.05, o.waist + 0.11],
    [-0.05, o.waist + 0.11],
  ])
  const pocket = poly([
    [-0.05 * w, y1 - 0.045],
    [0.05 * w, y1 - 0.045],
    [0.048 * w, y1 - 0.115],
    [0, y1 - 0.13],
    [-0.048 * w, y1 - 0.115],
  ])
  const { part, uv } = partsOf(body)
  const strap = (x: number, y: number, z: number) => {
    const xs = z > 0 ? 0.074 * w : mix(0.076 * w, 0.028, smooth(1.4, o.waist + 0.08, y))
    return Math.max(Math.abs(Math.abs(x) - xs) - 0.0165, (z > 0 ? y1 - 0.03 : o.waist + 0.06) - y)
  }
  const look = lookOf(c)
  const f: Sdf = (x, y, z) => Math.min(layer(on, 0.004, 0.0042, (a, b) => shape(a, b))(x, y, z), layer(on, 0.004, 0.0042, (a, b) => back(a, b), -1)(x, y, z))
  const base = { ...look, part, uv, under: o.under }
  const lo: V3 = [-0.19, o.waist - 0.03, -0.2]
  const m = hex(o.metal ?? '#c9a24a')
  const clip = (y: number): V3 => [0.074 * w, y, front(on, 0.074 * w, y) + 0.0125]
  const k = clip(y1 - 0.02)
  return {
    pieces: [
      { name: 'bib', f, lo, hi: [0.19, y1 + 0.03, 0.3], h: 0.0052, tris: 900, ...base },
      { name: 'straps', f: layer(on, 0.0062, 0.0036, strap, 0), lo: [0, o.waist + 0.04, -0.2], hi: [0.16, 1.5, 0.3], h: 0.0042, tris: 900, ...base, mirror: true },
      { name: 'pocket', f: layer(on, 0.0098, 0.003, (a, b) => pocket(a, b)), lo: [-0.08, y1 - 0.16, 0], hi: [0.08, y1, 0.32], h: 0.004, tris: 200, ...base },
      {
        name: 'clips',
        f: (x, y, z) => block(k, [0.0125, 0.0125, 0.0028], 0.002, [-0.2, 0, 0])(Math.abs(x), y, z),
        lo: [0.03, y1 - 0.05, 0.02],
        hi: [0.12, y1 + 0.02, 0.3],
        h: 0.0028,
        tris: 90,
        kind: 'metal',
        look: m,
        mirror: true,
      },
    ],
    cover: [],
    surface: on,
  }
}
export function braces(s: Self, on: Sdf, color: string, waist: number): Piece[] {
  const { body } = s
  const w = body.b.chest
  const strap = (x: number, y: number, z: number) => {
    const xs = z > 0 ? mix(0.092 * w, 0.076 * w, smooth(waist, 1.35, y)) : mix(0.078 * w, 0.02, smooth(1.42, 1.18, y)) + 0.055 * smooth(1.18, waist, y)
    return Math.max(Math.abs(Math.abs(x) - xs) - 0.0125, waist - y)
  }
  return [
    {
      name: 'braces',
      f: layer(on, 0.0035, 0.003, strap, 0),
      lo: [0, waist - 0.02, -0.22],
      hi: [0.17, 1.5, 0.34],
      h: 0.0042,
      tris: 1100,
      kind: 'cloth',
      look: hex(color),
      mirror: true,
      uv: (x, y) => [x, y],
    },
  ]
}

/** A tie or a bow under the collar. */
export function tie(_s: Self, on: Sdf, c: Cloth & { long?: number; bow?: boolean; under?: Sdf[] }): Piece[] {
  const y0 = 1.428
  const z = Math.max(front(on, 0, y0), 0.045) + 0.004
  const look = lookOf(c)
  if (c.bow) {
    const f = both((x, y, zz) => {
      const wing = Math.max(Math.abs(y - y0) - (0.008 + 0.018 * smooth(0, 0.045, x)), x - 0.05, -x) * 0.8
      return Math.min(smax(wing, Math.abs(zz - z - 0.006 - 0.004 * Math.sin(x * 60)) - 0.0062, 0.005), egg([0, y0, z + 0.009], [0.0095, 0.0115, 0.008])(x, y, zz))
    })
    return [{ name: 'tie', f, lo: [-0.065, y0 - 0.045, z - 0.02], hi: [0.065, y0 + 0.045, z + 0.035], h: 0.003, tris: 320, ...look, uv: (x, y) => [x, y], mirror: true }]
  }
  const y1 = c.long ?? 1.06
  const shape = poly([
    [-0.0115, y0 - 0.012],
    [0.0115, y0 - 0.012],
    [0.03, y1 + 0.03],
    [0, y1],
    [-0.03, y1 + 0.03],
  ])
  const f: Sdf = (x, y, zz) => Math.min(layer(on, 0.0055, 0.0036, (a, b) => shape(a, b))(x, y, zz), smax(egg([0, y0 - 0.003, z + 0.004], [0.0165, 0.0145, 0.0095])(x, y, zz), y0 - 0.015 - y, 0.003))
  return [{ name: 'tie', f, lo: [-0.05, y1 - 0.02, 0], hi: [0.05, y0 + 0.025, 0.32], h: 0.0038, tris: 320, ...look, uv: (x, y) => [x + y * 0.7, y - x * 0.7], under: c.under }]
}

/** A hood lying on the back, and its cords. */
export function hood(s: Self, c: Cloth, cords?: string): Piece[] {
  const { body } = s
  const z0 = NECK_Z
  const roll = path(
    [
      [0.042, 1.437, 0.07],
      [0.082, 1.462, 0.035],
      [0.098, 1.478, -0.03],
      [0.066, 1.475, -0.092],
      [0, 1.468, -0.112],
    ],
    [0.011, 0.02, 0.025, 0.03, 0.034],
    { steps: 5 },
  )
  const bag = egg([0, 1.405, -0.128], [0.098, 0.078, 0.036], [0.18, 0, 0])
  const f: Sdf = (x, y, z) => smin(cord(roll)(Math.abs(x), y, z), bag(x, y, z), 0.03) - 0.002 * lumps(x * 30, y * 30, z * 30, 2)
  const out: Piece[] = [
    { name: 'hood', f, lo: [-0.15, 1.3, -0.2], hi: [0.15, 1.53, 0.11], h: 0.0055, tris: 1000, ...lookOf(c), uv: (x, y, z) => [Math.atan2(x, z - z0) * 0.1, y], bones: () => [[boneOf('chest'), 1]] },
  ]
  if (cords) {
    const on = body.trunk(0.8, 0.022)
    const cy = [1.425, 1.385, 1.34, 1.3]
    const g = tube(
      cy.map((y, k) => [0.032 + 0.003 * k, y, front(on, 0.032 + 0.003 * k, y) + 0.003] as V3),
      [0.0028, 0.0028, 0.0028, 0.0042],
      { steps: 3 },
    )
    out.push({ name: 'cords', f: (x, y, z) => g(Math.abs(x), y, z), lo: [0.015, 1.28, 0], hi: [0.06, 1.45, 0.24], h: 0.0026, tris: 160, kind: 'cloth', look: hex(cords), mirror: true })
  }
  return out
}

/** A scarf round the neck, one end down the front. */
export function scarf(s: Self, c: Cloth, on: Sdf): Piece[] {
  const { body } = s
  const base: Sdf = (x, y, z) => smin(on(x, y, z), body.neck(x, y, z) - 0.008, 0.03)
  // wound twice: a thick band round the neck, with the folds of its windings
  const wound: Sdf = (x, y, z) => {
    const a = Math.atan2(x, z - NECK_Z)
    const v = y + 0.32 * (z - NECK_Z) - 1.452
    const ridge = 0.0055 * Math.sin(v * 190 + 1.6 * Math.sin(a + 0.6)) + 0.002 * Math.sin(a * 13 + v * 120)
    const d = base(x, y, z)
    return smax(Math.max(d - 0.019 - ridge, -d - 0.006), Math.abs(v) - 0.031, 0.014)
  }
  const endShape = poly([
    [0.012, 1.42],
    [0.062, 1.42],
    [0.07, 1.16],
    [0.02, 1.16],
  ])
  const f: Sdf = (x, y, z) => smin(wound(x, y, z), layer(on, 0.011, 0.007, (p, q) => endShape(p, q))(x, y, z), 0.008)
  return [
    {
      name: 'scarf',
      f,
      lo: [-0.12, 1.13, -0.13],
      hi: [0.12, 1.5, 0.3],
      h: 0.0052,
      tris: 1300,
      ...lookOf(c),
      uv: (x, y, z) => [y, Math.atan2(x, z) * 0.08 + (y < 1.4 ? y : 0)],
      bones: (x, y, z) => blend(s.body.move(x, y, z), [[boneOf('chest'), 1]], 0.75),
    },
  ]
}

// ── on the feet ──
export type ShoeWish = { kind: 'sneaker' | 'boot' | 'leather' | 'sandal' | 'welly' | 'flat'; color: string; sole?: string; lace?: string; accent?: string; high?: number }
export function shoes(s: Self, o: ShoeWish): Worn {
  const { body } = s
  const [ax, , az] = ANKLE
  const lk = mix(1, body.b.limb, 0.6)
  // the foot's outline from above, a little turned out
  const turnOut = 0.1
  const local = (x: number, z: number): [number, number] => {
    const dx = Math.abs(x) - ax
    const dz = z - az
    return [dx * Math.cos(turnOut) - dz * Math.sin(turnOut), dx * Math.sin(turnOut) + dz * Math.cos(turnOut)]
  }
  const pointy = o.kind === 'leather' || o.kind === 'boot' ? 0.8 : 1
  const half = curve([
    [-0.062, 0.012],
    [-0.052, 0.026],
    [-0.02, 0.0345],
    [0.04, 0.037],
    [0.095, 0.0455],
    [0.135, 0.041 * mix(1, pointy, 0.5)],
    [0.162, 0.027 * pointy],
    [0.174, 0.01],
  ])
  const outline = (lx: number, lz: number, grow: number) => {
    const c = 0.004 * smooth(0.02, 0.14, lz) - 0.004 * smooth(0.13, 0.17, lz)
    const q = clamp(lz, -0.062, 0.174)
    return Math.max((Math.abs(lx - c) - half(q) * lk - grow) * 0.85, Math.max(-0.062 - lz, lz - 0.174) - grow)
  }
  const thick = { sneaker: 0.026, boot: 0.024, leather: 0.013, sandal: 0.015, welly: 0.022, flat: 0.008 }[o.kind]
  const heel = { sneaker: 0.004, boot: 0.014, leather: 0.012, sandal: 0.004, welly: 0.012, flat: 0.004 }[o.kind]
  const lift = 0.004
  const top = curve([
    [-0.062, 0.062],
    [-0.03, 0.088],
    [0.01, 0.092],
    [0.045, 0.074],
    [0.085, 0.055],
    [0.13, 0.044],
    [0.174, 0.032],
  ])
  const sole: Sdf = (x, y, z) => {
    const [lx, lz] = local(x, z)
    const under = lift * smooth(0.1, 0.17, lz) + (heel > 0.008 && lz > -0.012 && lz < 0.05 ? heel * smooth(-0.012, -0.006, lz) * smooth(0.05, 0.03, lz) * 0.6 : 0)
    return smax(outline(lx, lz, o.kind === 'flat' ? 0.0015 : 0.004), Math.max(under - y, y - thick - heel * smooth(0.03, -0.02, lz)), 0.004)
  }
  const foot: Sdf = (x, y, z) => {
    const [lx, lz] = local(x, z)
    const q = clamp(lz, -0.062, 0.174)
    const h = (top(q) + thick * 0.55) * (o.kind === 'flat' ? 0.72 : 1)
    const w = half(q) * lk + 0.0015
    // rounded over: a superellipse from the sole up
    const u = Math.abs(lx - 0.004 * smooth(0.02, 0.14, lz)) / w
    const v = Math.max(0, y - thick * 0.4) / (h - thick * 0.4)
    const k = (u ** 2.6 + v ** 2.4) ** (1 / 2.5)
    return smax((k - 1) * Math.min(w, h) * 0.8, Math.max(-0.062 - lz, lz - 0.174, thick * 0.5 - y), 0.012)
  }
  const box = { lo: [0.03, -0.004, -0.11] as V3, hi: [0.19, 0.16, 0.19] as V3 }
  const uv = (x: number, y: number, z: number): [number, number] => [z, y + Math.abs(x) * 0.5]
  const bones = (x: number, y: number, z: number) => (y < 0.075 || z > 0.03 ? ([[boneOf(x > 0 ? 'ankleL' : 'ankleR'), 1]] as [number, number][]) : body.move(x, y, z))
  const base = hex(o.color)
  const out: Piece[] = [{ name: 'soles', f: sole, ...box, hi: [0.19, 0.06, 0.19], h: 0.0046, tris: 420, kind: 'rubber', look: hex(o.sole ?? '#efe9dc'), uv, bones, mirror: true }]
  const shaft = o.high ?? { sneaker: 0.112, boot: 0.26, leather: 0.095, sandal: 0, welly: 0.36, flat: 0.06 }[o.kind]
  if (o.kind === 'sandal') {
    const strap: Sdf = (x, y, z) => {
      const [, lz] = local(x, z)
      const f = body.footIn(Math.abs(x), y - thick, z)
      const a = Math.abs(lz - 0.085 + (y - 0.03) * 0.2) - 0.012
      const b = Math.abs(lz + 0.0 - (y - 0.06) * 0.7) - 0.009
      return smax(Math.abs(f - 0.0025) - 0.0028, Math.min(a, b), 0.002)
    }
    out.push({ name: 'shoes', f: strap, ...box, h: 0.0038, tris: 620, kind: 'leather', look: base, uv, bones, mirror: true })
    return { pieces: out, cover: [] }
  }
  const legR = (y: number) => body.LEG(body.legT(y))
  const tubeOn: Sdf = (x, y, z) => {
    const c = body.legLine(clamp(body.legT(y)))
    const r = legR(y) + (o.kind === 'welly' ? 0.018 : o.kind === 'boot' ? 0.012 : 0.0075)
    return Math.hypot(Math.abs(x) - c[0], (z - c[2]) * 0.96) - r
  }
  const upper: Sdf = (x, y, z) => {
    let d = foot(x, y, z)
    const l = smax(tubeOn(x, y, z), Math.max(0.05 - y, y - shaft - (o.kind === 'boot' ? 0.012 * Math.cos((z - az) * 60) : 0)), 0.005)
    d = smin(d, l, 0.022)
    if (o.kind === 'flat') d = smax(d, -egg([ax, 0.082, 0.025], [0.027, 0.045, 0.062])(Math.abs(x), y, z), 0.004)
    else d = smax(d, -Math.max(tubeOn(x, y, z) + 0.007, shaft - 0.02 - y), 0.003)
    return d
  }
  const accent = o.accent ? hex(o.accent) : undefined
  out.push({
    name: 'shoes',
    f: upper,
    ...box,
    hi: [0.19, shaft + 0.04, 0.19],
    h: 0.0045,
    tris: o.kind === 'boot' || o.kind === 'welly' ? 1500 : 1150,
    kind: o.kind === 'welly' || o.kind === 'sneaker' ? 'rubber' : 'leather',
    look: (x, y, z) => {
      const [, lz] = local(x, z)
      if (o.kind === 'sneaker' && accent) return { c: base, c2: accent, m: clamp(0.5 + (0.008 - Math.abs(lz - 0.03 - (y - 0.05) * 0.8)) * 60) * (y < 0.085 ? 1 : 0) }
      if (o.kind === 'welly' && accent) return { c: base, c2: accent, m: clamp(0.5 + (y - shaft + 0.022) * 80) }
      return { c: base }
    },
    uv,
    bones,
    mirror: true,
  })
  if (o.lace) {
    const rows = o.kind === 'boot' ? 6 : 4
    const f: Sdf = (x, y, z) => {
      const [lx, lz] = local(x, z)
      const u = upper(x, y, z)
      if (u > 0.02) return u
      // bars across the instep, up it
      const q = o.kind === 'boot' && y > 0.09 ? y - 0.09 + 0.062 : 0.098 - lz + (y - 0.05) * 0.25
      const n = clamp(Math.round((q - 0.012) / 0.0165), 0, rows - 1)
      return Math.max(Math.hypot((q - 0.012 - n * 0.0165) * 0.8, u - 0.001) - 0.0033, Math.abs(lx) - 0.0185, 0.03 - y, -lz - 0.01) * 0.8
    }
    out.push({ name: 'laces', f, ...box, hi: [0.19, shaft + 0.02, 0.19], h: 0.0027, tris: 380, kind: 'cloth', look: hex(o.lace), uv, bones, mirror: true })
  }
  return { pieces: out, cover: shaft > 0.15 ? [(x, y, z) => Math.max(tubeOn(x, y, z) - SLACK.by, y - shaft + 0.03, 0.03 - y)] : [] }
}
/** Socks between a shoe and a hem. */
export function socks(s: Self, c: Cloth, high: number): Worn {
  const { body } = s
  const leg = body.leg((t) => body.LEG(Math.min(1, t)) + 0.0045, 0.3, 1.05)
  const f: Sdf = (x, y, z) => smax(leg(Math.abs(x), y, z), Math.max(y - high, 0.06 - y), 0.004)
  return {
    pieces: [
      { name: 'socks', f, lo: [0.02, 0.05, -0.1], hi: [0.18, high + 0.02, 0.1], h: 0.005, tris: 520, ...lookOf(c), uv: (x, y, z) => [Math.atan2(Math.abs(x) - ANKLE[0], z) * 0.04, y], mirror: true },
    ],
    cover: [f],
  }
}

// ── on the head ──
export function glasses(s: Self, o: { color: string; r?: number; square?: number; metal?: boolean }): Piece[] {
  const { head, body } = s
  const H = body.b.head
  const r = o.r ?? 0.0205
  const e = o.square ?? 2
  const [ex] = head.eyeAt
  const z0 = 0.0995
  const f: Sdf = (px, py, pz) => {
    const x = Math.abs(px - body.headAt[0]) / H
    const y = (py - body.headAt[1]) / H
    const z = (pz - body.headAt[2]) / H
    const bendZ = z0 - 4.4 * Math.max(0, x - 0.01) ** 2
    const q = (Math.abs((x - ex - 0.001) / 1.08) ** e + Math.abs(y + 0.002) ** e) ** (1 / e) - r
    let d = Math.hypot(q, z - bendZ) - (o.metal ? 0.0014 : 0.0021)
    // the bridge, and the arms to the ears
    d = Math.min(d, Math.hypot(y - 0.004 - 0.003 * Math.cos(x * 200), z - bendZ, Math.max(0, x - (ex - r))) - (o.metal ? 0.0013 : 0.0018))
    const side = mix(ex + r * 1.08, 0.0835, smooth(z0 - 0.012, 0.03, z))
    d = Math.min(d, Math.hypot(x - side, y - 0.005, Math.max(0, z - bendZ, -0.018 - z)) - (o.metal ? 0.0013 : 0.0017))
    return d * H
  }
  return [
    {
      name: 'glasses',
      f,
      lo: fromHead(body, [-0.1, -0.035, -0.03]),
      hi: fromHead(body, [0.1, 0.035, 0.11]),
      h: 0.0013 * H,
      tris: 1300,
      kind: o.metal ? 'metal' : 'rubber',
      look: hex(o.color),
      bones: s.rigid('head'),
      mirror: true,
      light: true,
    },
  ]
}
export function earrings(s: Self, o: { color: string; r: number }): Piece[] {
  const { head, body } = s
  const [x, y, z] = head.E
  const f = ring([x + 0.002, y - 0.032 - o.r, z + 0.008], o.r, 0.0016, [0, 0.35, Math.PI / 2])
  const g: Sdf = (px, py, pz) => f(Math.abs(px - body.headAt[0]) / body.b.head, (py - body.headAt[1]) / body.b.head, (pz - body.headAt[2]) / body.b.head) * body.b.head
  return [
    {
      name: 'earrings',
      f: g,
      lo: fromHead(body, [0.05, -0.12, -0.05]),
      hi: fromHead(body, [0.12, -0.02, 0.05]),
      h: 0.0019,
      tris: 320,
      kind: 'metal',
      look: hex(o.color),
      bones: s.rigid('head'),
      mirror: true,
      light: true,
    },
  ]
}
export { dot, stack, tube }
