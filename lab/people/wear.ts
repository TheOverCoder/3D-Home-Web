import { ANKLE, HIP, KNEE, front, type Body } from './body'
import { boneOf } from './bones'
import {
  along,
  bandOf,
  ribbon,
  blocked,
  buckleAt,
  buttonsAt,
  collarOf,
  fit,
  hard,
  knob,
  bar,
  hemUp,
  hidden,
  lay,
  lookOf,
  neckCuts,
  NECK_Z,
  nothing,
  patch,
  pocket,
  poly,
  rope,
  round,
  sailorCollar,
  sew,
  strapOf,
  type Cloth,
  type CollarKind,
  LEG_AT,
  type Cut,
  type Hem,
  type Join,
  type Neck,
  type PocketKind,
  type Uv,
} from './cut'
import { fromHead } from './head'
import { hex, type Kind, type Piece } from './piece'
import { blend, type Self } from './person'
import { both, clamp, curve, dot, egg, lumps, mix, path, cord, ring, smax, smin, smooth, stack, tube, type Sdf, type V3 } from './sdf'

// Clothes, cut from the body itself: a shirt is the trunk and the arms a little further out, cut at a hem and two
// sleeves; a jacket the same further still and open in front; a skirt hangs from the hips by itself. Whatever the body's
// numbers are, it fits. What each is sewn of (collars, pockets, bands) is in cut.ts. Each says what it covers, so what is
// under it is not drawn.

/** `round`: its trunk alone, without its sleeves: what a belt goes round */
export type Worn = { pieces: Piece[]; cover: Sdf[]; surface?: Sdf; round?: Sdf }

/** What a garment covers may reach a little over its own surface: a thicker thing under it is hidden too, not half out.
 *  (The engine sets it while it works out what covers what.) */
export const SLACK = { by: 0 }

/** the radii a trunk's, an arm's, a leg's and a skirt's patterns are laid out on */
const [RT, RA, RL, RS] = [fit(0.155), fit(0.058), fit(0.075), fit(0.2)]
/** On which part of a garment a place is: 0 the trunk, 1 and 2 the arms, 3 and 4 the legs. */
/** What has no sleeves stays on the trunk when an arm goes up: it only gives a little at the armhole. */
export const sleeveless = (body: Body): Piece['bones'] => {
  const arms = new Set((['armL', 'armR', 'elbowL', 'elbowR', 'wristL', 'wristR'] as const).map((b) => boneOf(b)))
  return (x, y, z) => {
    const w = body.move(x, y, z)
    const arm = w.reduce((a, [b, v]) => a + (arms.has(b) ? v : 0), 0)
    if (!arm) return w
    return [...w.map(([b, v]): [number, number] => [b, arms.has(b) ? v * 0.3 : v]), [boneOf('chest'), arm * 0.7] as [number, number]].reduce<[number, number][]>((out, [b, v]) => {
      const q = out.find((e) => e[0] === b)
      if (q) q[1] += v
      else out.push([b, v])
      return out
    }, [])
  }
}
export function partsOf(body: Body, o: { legs?: boolean; arms?: boolean; kind?: Kind } = {}) {
  const arm = body.arm((t) => body.ARM(t))
  const part = (x: number, y: number, z: number) => {
    if (o.arms !== false && body.armT(x, y, z) > 0.03 && y > 0.9) {
      const a = arm(Math.abs(x), y, z)
      if (a < body.core(x, y, z)) return x > 0 ? 1 : 2
    }
    if (o.legs && y < 0.86) return x > 0 ? 3 : 4
    return 0
  }
  const uv = (x: number, y: number, z: number, p: number): Uv => {
    if (p === 1 || p === 2) {
      const t = body.armT(x, y, z)
      return [armTurn(body, x, y, z, t) * RA, -t * 0.51, RA * Math.PI * 2] as unknown as Uv
    }
    if (p >= 3) {
      // (a leg's cloth runs on from the hips': the middle of its front and of its back is where they have it, and it is cut
      // inside the leg, so stripes and checks do not meet at the fork in a point)
      const c = body.legLine(clamp(body.legT(y)))
      const a = Math.atan2(Math.abs(x) - c[0], z - c[2])
      const u = (a < -Math.PI / 2 ? a + Math.PI * 2 : a) * RL + LEG_AT
      const hips = Math.atan2(Math.abs(x), z + 0.005) * RT
      return [(x < 0 ? -1 : 1) * mix(u, hips, smooth(0.8, 0.86, y)), y, RL * Math.PI * 2] as unknown as Uv
    }
    return [Math.atan2(x, z + 0.005) * RT, y, RT * Math.PI * 2] as unknown as Uv
  }
  return { part, uv }
}
/** round the arm: 0 in front, a quarter up its outer side, minus a quarter under it */
const armTurn = (body: Body, x: number, y: number, z: number, t = body.armT(x, y, z)) => {
  const c = body.armLine(clamp(t))
  return Math.atan2((Math.abs(x) - c[0]) * -body.dir[1] + (y - c[1]) * body.dir[0], z - c[2])
}
/** The seams of what goes round a trunk, an arm and a leg: down both sides, under the arm, inside and outside the leg.
 *  (`front`: another seam down the middle, half as wide as this from it) */
const sideSeams = (body: Body, o: { placket?: number } = {}): Join => {
  return (x, y, z, part, uv) => {
    if (part === 1 || part === 2) {
      // (over the arm it only grows: the thread runs under it, and never comes back over the top)
      const t = body.armT(x, y, z)
      const c = body.armLine(clamp(t))
      const a = uv[0] / RA + Math.PI / 2
      const d = z - c[2]
      return [(Math.abs(a) < Math.PI / 2 ? d : Math.sign(a) * (0.14 - Math.abs(d))) - 0.009, t * 0.51]
    }
    if (part >= 3) return [z - body.legLine(clamp(body.legT(y)))[2] - 0.009, y]
    const side = z + 0.005 - 0.009
    if (o.placket !== undefined && z > 0) {
      const p = Math.abs(x) - o.placket
      return p < side ? [p, y] : [side, y]
    }
    return [side, y]
  }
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
      d += o.arms * el * (1 - 0.7 * smooth(0.9, 1, t)) * Math.sin(t * 74 + 5 * lumps(x * 9, y * 9, z * 14, seed))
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
/** Down in rows: how much further out a quilted coat stands at a height (metres along it). */
const quilted = (at: number, row: number, by: number) => by * (Math.abs(Math.sin((at / row) * Math.PI)) ** 0.55 - 0.45)

/** From a little under a surface to `top` over it: never thinner than the grid it is made at. */
const slab = (d: number, top: number) => Math.max(d - top, -d - 0.006)
/** A layer of cloth lying on `base`, `out` off it, where `shape` (seen from in front, or behind: way −1) is. */
export const layer =
  (base: Sdf, out: number, thick: number, shape: (x: number, y: number, z: number) => number, way: 1 | -1 | 0 = 1): Sdf =>
  (x, y, z) =>
    smax(smax(slab(base(x, y, z), out + thick), shape(x, y, z), 0.0025), way ? -z * way : -1, 0.002)
/** A band round a shape, where `plane` is under `half` (a cuff, a hem, a belt): a flat roll with soft edges, not a cut. */
export const band = (base: Sdf, out: number, thick: number, plane: Sdf, half: number): Sdf => {
  const [c, a] = [(out + thick - 0.006) / 2, (out + thick + 0.006) / 2]
  return (x, y, z) => roll((base(x, y, z) - c) / a, plane(x, y, z) / half) * Math.min(a, half)
}
/** a square with round corners, −1 in its middle and 0 at its edge */
const roll = (u: number, v: number) => (Math.abs(u) ** 3.2 + Math.abs(v) ** 3.2) ** (1 / 3.2) - 1

/** What stands out at the hem, a cuff or a neck: gathered cloth, its edge in waves. */
export type Frill = { at: ('neck' | 'cuff' | 'hem' | 'front')[]; color: string; long?: number; kind?: Kind }
export type Opening = {
  kind: 'buttons' | 'half' | 'zip' | 'laces' | 'wrap' | 'toggles' | 'double'
  /** the colour of its buttons, zip or cord */
  color: string
  count?: number
  /** the strip it is on */
  strip?: string
}
/** Where a second colour is (a garment's own `color2`). */
export type Block = 'none' | 'yoke' | 'sides' | 'raglan' | 'drop' | 'half' | 'hem' | 'chest' | 'slant' | 'front' | 'cuffs'
export type PocketWish = { kind: PocketKind; at: 'chest' | 'chest-one' | 'hips' | 'low' | 'front' | 'back' | 'thigh'; color: string; button?: string; size?: number }

/** The line between two colours on a top or a jacket: over 0 the second one. */
function blockLine(body: Body, block: Block, o: { sleeve: Sdf | null; trunk: Sdf; hem: number; t1: number }): Sdf {
  // (+: on the sleeve, −: on the trunk)
  const onArm: Sdf = (x, y, z) => (o.sleeve ? o.trunk(x, y, z) - o.sleeve(Math.abs(x), y, z) : -1)
  switch (block) {
    case 'yoke':
      // (to where the sleeve is sewn in)
      return (x, y, z) => Math.min((z > 0 ? y - 1.292 - 0.12 * Math.abs(x) : y - 1.3) + 0.0001, 0.02 - onArm(x, y, z))
    case 'sides':
      return (x, y) => (Math.abs(x) - 0.086 - 0.05 * smooth(1.1, 1.36, y)) * 0.95
    case 'raglan': {
      // from beside the neck to under the arm
      const [ax, ay, bx, by] = [0.062, 1.47, 0.142, 1.235]
      const l = Math.hypot(bx - ax, by - ay)
      return (x, y) => ((Math.abs(x) - ax) * (ay - by) + (y - ay) * (bx - ax)) / l
    }
    case 'drop':
      return (x, y, z) => Math.min((body.armT(x, y, z) - 0.05) * 0.51, onArm(x, y, z) + 0.02)
    case 'half':
      return (x) => x
    case 'hem':
      return (x, y, z) => Math.min(o.hem + 0.1 - y, -onArm(x, y, z))
    case 'chest':
      return (_x, y) => 0.045 - Math.abs(y - 1.2)
    case 'slant':
      return (x, y) => ((y - 1.2) * 0.8 + x * 0.6) * 1
    case 'front':
      return (x, _y, z) => Math.min(0.066 - Math.abs(x), z)
    case 'cuffs':
      return (x, y, z) => Math.min((body.armT(x, y, z) - o.t1 + 0.2) * 0.51, onArm(x, y, z))
    default:
      return () => -1
  }
}

export type TopWish = Cloth & {
  /** how far down the arm: 0.2 a T-shirt's, 0.45 to the elbow, 1.02 to the wrist, 0 none */
  sleeve: number
  /** 0 follows the waist, 1 hangs straight */
  loose?: number
  hem?: number
  ease?: number
  /** how much wider than the arm the sleeve is: at the shoulder, at its end */
  wide?: [number, number]
  /** the same all down it [along it 0 to 1, metres], for a puff, a bell, a lantern */
  puff?: [number, number][]
  /** how deep the gathers of a full sleeve are */
  gather?: number
  neck?: Neck
  span?: number
  dip?: number
  collar?: { kind: CollarKind; color: string; color2?: string; big?: number; open?: number }
  buttons?: string
  opening?: Opening
  cuff?: string
  cuffWide?: number
  rib?: string
  fold?: number
  tris?: number
  /** of its usual triangles, how many */
  less?: number
  /** tucked in: no hem of its own */
  tuck?: boolean
  /** its collar's size */
  big?: number
  hemShape?: Hem
  hemBy?: number
  /** wider to the hem (metres), and in folds */
  swing?: number
  /** it goes on down as a skirt of the same cloth, with no seam at the waist: a shift, a tunic, a gown */
  tail?: { hem: number; flare: number; folds?: number; deep?: number; fall?: Fall; slit?: SkirtWish['slit']; /** how much it still goes in at the waist (0 to 1) */ waist?: number }
  /** how far in the armhole of a sleeveless one is cut (metres; less: wider shoulders) */
  armhole?: number
  /** small folds stitched down on the chest */
  tucks?: boolean
  block?: Block
  frill?: Frill
  pockets?: PocketWish[]
  /** patches on the elbows */
  elbows?: string
  /** worn under something: not drawn there */
  under?: Sdf[]
  seed?: number
  open?: number
}

/** A sleeve's width all along it, and its gathers. */
function sleeveOf(body: Body, t1: number, wide: [number, number], puff?: [number, number][], gather = 0): Sdf {
  const W = puff ? curve(puff.map(([t, v]) => [t * t1, v])) : null
  const line = body.arm((t) => body.ARM(clamp(t, 0, 1)) + (W ? W(Math.min(t, t1)) : mix(wide[0], wide[1], clamp(t / t1))) + 0.002, -0.02, t1 + 0.07)
  if (!gather) return line
  return (x, y, z) => {
    const d = line(x, y, z)
    if (d > 0.05) return d
    const t = body.armT(x, y, z)
    const k = 0.35 + 0.65 * Math.max(Math.exp(-(((t - t1) / 0.12) ** 2)), Math.exp(-(((t - 0.04) / 0.07) ** 2)))
    return d - gather * k * Math.sin(armTurn(body, x, y, z, t) * 11 + 2 * Math.sin(t * 9))
  }
}
/** Where a sleeve ends, and where a trunk's hem is: each cuts only its own part. */
const sleeveEnd = (body: Body, t1: number, trunk: Sdf, sleeve: Sdf, r: number): Cut => ({
  room: 0.012,
  c: (x, y, z) => {
    const v = (body.armT(x, y, z) - t1) * 0.51
    return v < -0.05 ? v : Math.min(v, trunk(x, y, z) - sleeve(Math.abs(x), y, z) + 0.012)
  },
  t: round(RA, r),
})
const hemCut = (hem: number, up: (x: number, z: number) => number, trunk: Sdf, sleeve: Sdf | null, r: number): Cut => ({
  c: (x, y, z) => {
    const v = hem + up(x, z) - y
    return !sleeve || v < -0.05 ? v : Math.min(v, sleeve(Math.abs(x), y, z) - trunk(x, y, z) + 0.01)
  },
  t: round(RT, r),
})
const armholeCut = (body: Body, by: number): Cut => ({
  c: (x, y) => (by - Math.hypot(Math.abs(x) - body.S[0] - 0.034, (y - 1.36) * 0.62)) * 0.9,
  t: (_x, y, z) => Math.atan2(y - 1.36, z) * fit(0.09),
})

/** A top: a T-shirt, a shirt, a jersey, a tank top, a tunic. */
export function top(s: Self, o: TopWish): Worn {
  const { body } = s
  const ease = o.ease ?? 0.009
  const close = body.trunk(o.loose ?? 0.6, ease)
  // (one cut close would lie in the waistband: it goes round that too)
  const [from, till, clear] = (o.loose ?? 0.6) < 0.2 ? [1.055, 1.1, 0.0225] : [1.0, 1.12, 0.0185]
  // (worn out, it hangs clear of the widest trousers under it: at the hips it is them it goes round, not the body)
  const legsUnder = o.tuck || o.tail ? null : body.leg((t) => body.LEG(Math.min(1, t)) + 0.0175, -0.02, 0.4)
  const hipsUnder = o.tuck || o.tail ? null : body.trunk(0, clear)
  const hem = o.hem ?? 0.93
  const swing = o.swing ?? 0
  // (what is tucked in and is not close falls a little over the band that holds it, gathered there)
  const full = o.tuck ? 0.0105 * smooth(0.05, 0.3, o.loose ?? 0.6) : 0
  const blouse: Sdf = (x, y, z) => {
    const k = smooth(1.08, 1.098, y) * smooth(1.19, 1.11, y)
    const a = Math.atan2(x, z + 0.01)
    return k && full * k * (1 + 0.15 * Math.sin(a * 19 + 1.6 * Math.sin(a * 3)))
  }
  // (tucked in, however loose it is over the ribs, it is drawn in to the waist)
  const drawn = o.tuck && (ease > 0.0078 || (o.loose ?? 0.6) > 0) ? body.trunk(0, Math.min(ease, 0.0075)) : null
  const drawnIn = (y: number) => (drawn ? smooth(1.14, 1.085, y) : 0)
  const trunk0: Sdf = drawn
    ? (x, y, z) => {
        const k = drawnIn(y)
        return k <= 0 ? close(x, y, z) : k >= 1 ? drawn(x, y, z) : mix(close(x, y, z), drawn(x, y, z), k)
      }
    : legsUnder && hipsUnder
      ? (x, y, z) => {
          const d = close(x, y, z)
          return y > till ? d : smin(d, smin(hipsUnder(x, y, z), legsUnder(Math.abs(x), y, z), 0.03) + 0.05 * smooth(from, till, y), 0.02)
        }
      : close
  const trunk1: Sdf = swing
    ? (x, y, z) => {
        const d = trunk0(x, y, z)
        const k = smooth(1.2, hem, y)
        return k > 0 && d < 0.12 ? d - k * swing * (1 + 0.3 * Math.sin(Math.atan2(x, z) * 9 + 1.2 * Math.sin(Math.atan2(x, z) * 2))) : d
      }
    : trunk0
  const T = o.tail
  const low = T?.hem ?? hem
  const long = T
    ? skirtSide(body, { color: '', waist: 1.17, hem: T.hem, flare: T.flare, folds: T.folds ?? 8, deep: T.deep ?? 0.016, fall: T.fall, ease: ease + 0.004, straight: 1 - (T.waist ?? 0.5) })
    : null
  // (from under the arms down the skirt takes over)
  const trunk: Sdf = long ? (x, y, z) => (y > 1.24 ? trunk1(x, y, z) : smin(trunk1(x, y, z) + 0.06 * smooth(1.0, 0.9, y), smax(long(x, y, z), y - 1.17, 0.03), 0.035)) : trunk1
  const t1 = o.sleeve
  const sleeve = t1 > 0 ? sleeveOf(body, t1, o.wide ?? [0.008, 0.012], o.puff, o.gather) : null
  const fold = creases(body, { arms: t1 > 0.4 && !o.puff ? 0.0042 * (o.fold ?? 1) : 0, trunk: 0.005 * (o.fold ?? 1), seed: o.seed })
  const kind = o.neck ?? 'crew'
  const bare: Sdf = sleeve ? (x, y, z) => smin(trunk(x, y, z), sleeve(Math.abs(x), y, z), 0.035) : trunk
  const neckT = kind === 'high' ? body.neck : null
  const tucks: Sdf | null = o.tucks ? (x, y, z) => (z > 0 && y > 1.12 && Math.abs(x) < 0.072 ? 0.0016 * Math.sin(x * 480) * smooth(0.072, 0.066, Math.abs(x)) * smooth(1.12, 1.14, y) : 0) : null
  const f: Sdf = (x, y, z) => {
    let d = bare(x, y, z)
    if (d > 0.06) return d
    if (neckT) d = smin(d, neckT(x, y, z) - 0.006, 0.02)
    d -= fold(x, y, z) * (1 - 0.8 * drawnIn(y))
    if (full) d -= blouse(x, y, z)
    if (tucks) d -= tucks(x, y, z)
    return d
  }
  // ── where it is cut ──
  const necks = neckCuts(bare, kind, { span: o.span, dip: o.dip })
  const up = hemUp(o.tuck ? 'flat' : (o.hemShape ?? 'flat'), o.hemBy ?? 0.05)
  const slit = T?.slit
  const bottom: Cut = T ? { c: (x, y, z) => low + up(x, z) - y, t: round(RT, 0.16 * T.flare * 1.1) } : hemCut(hem, up, trunk, sleeve, 0.17 + ease + swing)
  const arms: Cut = sleeve ? sleeveEnd(body, t1, trunk, sleeve, body.ARM(clamp(t1)) + (o.wide?.[1] ?? 0.012)) : armholeCut(body, o.armhole ?? 0.07)
  const cuts: Cut[] = [...necks, o.tuck ? { ...bottom, bare: true } : bottom, arms]
  if (slit) cuts.push(slitCut(slit, low))
  const bones = T ? skirtBones(body, low) : t1 ? undefined : sleeveless(body)
  const { part, uv } = partsOf(body, { kind: o.kind })
  const op: Opening | undefined = o.opening ?? (o.buttons || kind === 'shirt' ? { kind: 'buttons', color: o.buttons ?? o.color, count: o.buttons ? 6 : 0 } : undefined)
  const cloth: Cloth = { color: o.color, color2: o.color2, kind: o.kind }
  const line = o.block && o.block !== 'none' ? blockLine(body, o.block, { sleeve, trunk, hem: low, t1 }) : null
  const wideHem = T ? 0.2 * Math.max(1, T.flare) * body.b.hip + 0.06 : 0.27
  // (a short bodice may have long sleeves)
  const lo: V3 = [-0.6, Math.min(low - 0.03, t1 ? body.armLine(clamp(t1))[1] - 0.12 : 9), -wideHem - swing]
  const hi: V3 = [0.6, 1.54, wideHem + 0.05 + swing]
  const pieces: Piece[] = [
    sew({
      name: 'top',
      f,
      lo,
      hi,
      h: 0.0072,
      tris: o.tris ? o.tris * 0.6 : (sleeve ? 1650 : 1000) * (o.less ?? 1) + (T ? 750 : 0),
      cloth,
      look: line ? blocked(cloth, line) : undefined,
      cuts,
      join: sideSeams(body),
      fill: 0.0085,
      bones,
      lining: T ? (_x, y) => y - (low + 0.15 + (slit ? slit.high : 0) + (o.hemShape && o.hemShape !== 'flat' ? (o.hemBy ?? 0.05) : 0)) : undefined,
      part,
      uv,
      under: o.under,
    }),
  ]
  const side = { part, uv, under: o.under, bones }
  const rib = o.rib
  if (rib && kind !== 'shirt' && kind !== 'high' && necks[0] && !o.collar)
    pieces.push(
      lay({
        name: 'trim',
        cloth: { color: rib, kind: 'knit' },
        on: (x, y, z) => Math.min(bare(x, y, z), f(x, y, z)),
        out: 0.0036,
        lo: [-0.2, 1.24, -0.16],
        hi: [0.2, 1.52, 0.22],
        h: 0.0052,
        tris: 360,
        cuts: along(necks[0], 0.0155),
        ...side,
      }),
    )
  if (rib && kind !== 'scoop' && !o.tuck && !T && !o.swing && (o.hemShape ?? 'flat') === 'flat')
    pieces.push(
      bandOf({
        name: 'trim',
        cloth: { color: rib, kind: 'knit' },
        body,
        round: 'trunk',
        on: (x, y, z) => trunk(x, Math.max(y, hem + 0.004), z),
        at: [hem - 0.0015, hem + 0.034],
        out: 0.002,
        full: 0.003,
        deep: 0.011,
        sewn: 'high',
        ...side,
      }),
    )
  const cuff = o.cuff ?? (rib && t1 > 0.8 ? rib : undefined)
  if (cuff && sleeve) {
    const wide = o.cuffWide ?? (t1 > 0.8 ? 0.034 : 0.022)
    // (over the gathers it holds)
    const held: Sdf = o.gather ? (x, y, z) => sleeve(x, y, z) - o.gather! * 1.2 : sleeve
    pieces.push(cuffOf(body, held, t1, wide, { color: cuff, kind: rib ? 'knit' : (o.kind ?? 'cloth'), color2: o.color2 }, side))
  }
  // ── how it opens ──
  if (op)
    pieces.push(
      ...openingOf(f, op, cloth, {
        lo: op.kind === 'half' || op.kind === 'laces' ? Math.min(1.23, (necks.length ? topOfFront(f, necks) : 1.44) - 0.13) : low,
        bones,
        up,
        hi: necks.length ? topOfFront(f, necks) : 1.44,
        under: o.under,
      }),
    )
  const c = o.collar ?? (kind === 'shirt' ? { kind: 'shirt' as const, color: o.color, color2: o.color2, big: o.big ?? 0.9, open: o.open } : undefined)
  if (c) {
    const of: Cloth = { color: c.color, color2: c.color2 ?? o.color2, kind: o.kind }
    if (c.kind === 'sailor') {
      pieces.push(...sailorCollar(bare, necks[0], { ...of, color2: undefined }, { big: c.big, tape: c.color2 }))
      if (c.color2)
        pieces.push(...bowOf((x, y, z) => f(x, y, z) - 0.006, 0, topOfFront(f, necks) - 0.012, { color: c.color2 }, 0.95, 0.075).map((q) => ({ ...q, bones: () => [[boneOf('chest'), 1]] }) as Piece))
    } else pieces.push(collarOf(body, bare, c.kind, of, { big: c.big, open: c.open, under: o.under }))
  }
  pieces.push(...frills(body, o.frill, { f: bare, sleeve, necks, bottom, arms, t1, hem: low, up, r: T ? 0.16 * T.flare * 1.2 : 0.17 + ease + swing }, side))
  // (a tail's folds are coarse: what lies on them lies a little off)
  const outer: Sdf = T ? (x, y, z) => f(x, y, z) - 0.0035 : f
  for (const p of o.pockets ?? []) pieces.push(...pocketAt(p, outer, { hem: low, kind: o.kind, color2: o.color2, under: o.under }).map((q) => (bones ? { ...q, bones } : q)))
  if (o.elbows && t1 > 0.75) pieces.push(elbowsOf(body, (x, y, z) => f(x, y, z), o.elbows, side))
  // (of a skirt only its top surely hides the legs; the hips of trousers are hidden all the same, and what is sewn on them)
  const more = (o.hemBy ?? 0) + (slit ? slit.high : 0)
  const shown = Math.min(legsFrom(low, more), Math.max(low + more + 0.05, 0.84))
  const over = hidden((x, y, z) => bare(x, y, z) - SLACK.by, T ? [...necks, arms, { c: (_x, y) => shown - y }] : cuts, 0.021)
  return { pieces, cover: [over], surface: f, round: trunk }
}
/** how high a garment's front goes, at the middle */
function topOfFront(f: Sdf, necks: Cut[]): number {
  let y = 1.5
  while (y > 1.15) {
    const z = front(f, 0, y)
    if (necks.every((q) => q.c(0, y, z) < -0.006)) break
    y -= 0.004
  }
  return y
}
/** all the way round but for an opening in front, this wide (half) */
const ribArc = (on: Sdf, y: number, half: number): [number, number] => {
  const a = Math.atan2(half, front(on, half, y) + 0.005)
  return [a, Math.PI * 2 - a]
}
type Side = Pick<Piece, 'part' | 'uv' | 'under' | 'bones'>
/** A cuff round a sleeve's end; `hold`: a rib, that holds it in. */
const cuffOf = (body: Body, sleeve: Sdf, t1: number, wide: number, cloth: Cloth, side: Side): Piece =>
  bandOf({
    name: 'trim',
    cloth,
    body,
    round: 'arm',
    on: (x, y, z) => sleeve(Math.abs(x), y, z),
    at: [t1 * 0.51 - wide, t1 * 0.51 + 0.0015],
    out: 0.003,
    full: cloth.kind === 'knit' ? 0.0025 : 0,
    deep: 0.009,
    sewn: cloth.kind === 'knit' ? 'low' : 'both',
    mirror: true,
    ...side,
  })
const elbowsOf = (body: Body, on: Sdf, color: string, side: Side): Piece => {
  const c: Sdf = (x, y, z) => {
    const t = body.armT(x, y, z)
    const a = armTurn(body, x, y, z, t)
    const back = Math.PI - Math.abs(a)
    return Math.hypot(((t - 0.545) * 0.51) / 0.056, (back * 0.052) / 0.036) * 0.045 - 0.045
  }
  return lay({
    name: 'pockets',
    cloth: { color, kind: 'leather' },
    on,
    out: 0.0052,
    lo: [0.24, 1.03, -0.13],
    hi: [0.43, 1.26, 0.0],
    h: 0.006,
    tris: 90,
    cuts: [{ c, plain: true }],
    join: (x, y, z) => [-c(x, y, z) - 0.0045, Math.atan2(x - 0.33, y - 1.15) * 0.05],
    mirror: true,
    ...side,
  })
}
const pocketAt = (p: PocketWish, on: Sdf, o: { hem: number; kind?: Kind; color2?: string; under?: Sdf[] }): Piece[] => {
  const c: Cloth = { color: p.color, color2: o.color2, kind: o.kind }
  const more = { size: p.size, button: p.button, under: o.under }
  if (p.at === 'chest') return pocket(p.kind, c, on, 0.078, 1.222, { ...more, size: p.size ?? 0.82 })
  if (p.at === 'chest-one') return pocket(p.kind, c, on, 0.078, 1.222, { ...more, size: p.size ?? 0.82, both: false })
  if (p.at === 'front') return pocket(p.kind, c, on, 0, Math.max(o.hem + 0.085, 0.99), more)
  if (p.at === 'back') return pocket(p.kind, c, on, 0.078, 0.925, { ...more, way: -1 })
  if (p.at === 'low') return pocket(p.kind, c, on, 0.105, Math.max(o.hem + 0.07, 0.8), more)
  return pocket(p.kind, c, on, 0.1, Math.max(o.hem + 0.068, 0.985), more)
}
/** What is on the front where it opens. */
function openingOf(on: Sdf, o: Opening, cloth: Cloth, at: { lo: number; hi: number; up?: (x: number, z: number) => number; under?: Sdf[]; big?: number; bones?: Piece['bones'] }): Piece[] {
  const { lo, hi } = at
  const y0 = lo + (at.up?.(0, 0.12) ?? 0)
  const strip = (w: number, a: number, b: number, c: Cloth, out: number | Sdf = at.bones ? 0.005 : 0.0022, x = 0) =>
    ribbon(
      'trim',
      c,
      on,
      [
        [x, a],
        [x, b],
      ],
      w,
      { out, under: at.under, uv: (px, y) => [px, y], bones: at.bones },
    )
  const own: Cloth = { ...cloth, color: o.strip ?? cloth.color }
  const down = (n: number, a: number, b: number) => Array.from({ length: n }, (_, k) => (n > 1 ? mix(a, b, k / (n - 1)) : b))
  const r = at.big ?? 0.0058
  if (o.kind === 'buttons' || o.kind === 'half') {
    const a = o.kind === 'half' ? Math.max(y0, hi - 0.15) : y0 + 0.001
    const n = o.count ?? (o.kind === 'half' ? 3 : 6)
    const out = [strip(0.0145, a, hi, own)]
    if (n) {
      // (a few of them are up where it is closed, never one alone at the hem)
      const ys = down(n, Math.max(a + (o.kind === 'half' ? 0.022 : 0.045), hi - 0.02 - (n - 1) * 0.12), hi - 0.02)
      out.push(
        buttonsAt(
          (x, y, z) => on(x, y, z) - 0.0024,
          ys.map((y): [number, number] => [0, y]),
          o.color,
          { r, under: at.under },
        ),
      )
      // (each in its hole: the thread round it is seen over and under the button)
      const m = nothing()
      const rise = at.bones ? 0.0045 : 0.0025
      for (const y of ys) {
        const [p, q] = [y - r * 1.9, y + r * 1.9]
        bar(m, [0, p, front(on, 0, p) + rise], [0, q, front(on, 0, q) + rise], [0, 0, 1], 0.0011, 0.0004)
      }
      out.push(hard('cords', m, 'cloth', o.color, { under: at.under }))
    }
    return out
  }
  if (o.kind === 'double') {
    const n = Math.max(2, Math.round((o.count ?? 6) / 2))
    return [
      { ...strip(0.0035, y0 + 0.001, hi, own, 0.0026, -0.06), seam: undefined },
      buttonsAt(
        (x, y, z) => on(x, y, z) - 0.001,
        down(n, Math.max(y0 + 0.06, 1.0), Math.min(hi - 0.03, 1.3)).flatMap((y): [number, number][] => [
          [0.042, y],
          [-0.042, y],
        ]),
        o.color,
        { r: Math.max(r, 0.0075), kind: 'metal', under: at.under },
      ),
    ]
  }
  if (o.kind === 'zip') {
    const m = nothing()
    const z = front(on, 0, hi - 0.02) + 0.006
    rope(
      m,
      [
        [0, hi - 0.012, z - 0.002],
        [0, hi - 0.024, z + 0.001],
        [0, hi - 0.046, front(on, 0, hi - 0.046) + 0.007],
      ],
      0.0034,
      4,
    )
    // (it goes straight over the hollow of the chest, as the cloth under it does)
    const over =
      (d: number): Sdf =>
      (_x, y) =>
        d + 0.0065 * Math.exp(-(((y - 1.235) / 0.05) ** 2))
    return [
      strip(0.0115, y0 + 0.001, hi, { color: o.strip ?? o.color }, over(0.003)),
      { ...strip(0.0042, y0 + 0.002, hi, { color: o.color, kind: 'metal' }, over(0.005)), seam: undefined },
      hard('buttons', m, 'metal', o.color),
    ]
  }
  if (o.kind === 'laces') {
    const a = Math.max(y0 + 0.02, hi - 0.19)
    const w = 0.019
    const n = 5
    const P = (x: number, y: number): V3 => [x, y, front(on, x, y) + 0.0035]
    const m = nothing()
    for (let k = 0; k < n; k++) {
      const [p, q] = [mix(a, hi - 0.012, k / n), mix(a, hi - 0.012, (k + 1) / n)]
      rope(m, [P(-w, p), P(0, (p + q) / 2), P(w, q)], 0.0021, 4)
      rope(m, [P(w, p), [0, (p + q) / 2, P(0, (p + q) / 2)[2] + 0.002], P(-w, q)], 0.0021, 4)
    }
    const b = hi - 0.012
    for (const k of [1, -1]) {
      rope(m, [P(0, b), P(0.022 * k, b + 0.006), P(0.034 * k, b - 0.008), P(0.016 * k, b - 0.012), P(0, b - 0.002)], 0.0021, 4)
      rope(m, [P(0, b), P(0.01 * k, b - 0.03), P(0.015 * k, b - 0.07)], 0.0021, 4)
    }
    return [{ ...strip(0.0135, a - 0.01, hi + 0.004, { color: o.strip ?? '#0000ff' }, 0.0008), seam: undefined }, hard('cords', m, 'cloth', o.color)]
  }
  if (o.kind === 'toggles') {
    const n = o.count ?? 4
    const m = nothing()
    const loops = nothing()
    for (const y of down(n, Math.max(y0 + 0.06, 0.96), hi - 0.05)) {
      const P = (x: number, v = y): V3 => [x, v, front(on, x, v) + 0.0052]
      rope(m, [P(-0.019, y), P(0.0, y), P(0.019, y)], r * 0.95, 6)
      for (const k of [1, -1]) rope(loops, [P(0.011 * k, y + 0.004), P(0.04 * k, y + 0.008), P(0.048 * k), P(0.04 * k, y - 0.008), P(0.011 * k, y - 0.004)], 0.0024, 4)
    }
    return [strip(0.017, y0 + 0.001, hi, own), hard('cords', loops, 'cloth', o.strip ?? cloth.color2 ?? cloth.color), hard('buttons', m, 'leather', o.color)]
  }
  // a wrap: one side over the other, from the neck to the other hip
  const end = Math.max(y0 + 0.012, 1.0)
  return [
    ribbon(
      'trim',
      own,
      on,
      [
        [0.0, hi + 0.004],
        [0.03, mix(hi, end, 0.3)],
        [0.066, mix(hi, end, 0.62)],
        [0.094, end],
      ],
      0.0085,
      { out: 0.0026, under: at.under, uv: (px, y) => [px, y], bones: at.bones },
    ),
  ]
}
type FrillOn = { f: Sdf; sleeve: Sdf | null; necks: Cut[]; bottom: Cut; arms: Cut; t1: number; hem: number; up: (x: number, z: number) => number; r: number }
function frills(body: Body, o: Frill | undefined, on: FrillOn, side: Side): Piece[] {
  if (!o) return []
  const out: Piece[] = []
  const long = o.long ?? 0.045
  const cloth: Cloth = { color: o.color, kind: o.kind }
  // (its waves are told by the way round: as many as go in whole)
  const wavy = (turn: (x: number, y: number, z: number) => number, n: number, down: (x: number, y: number, z: number) => number, lift: number): Sdf => {
    return (x, y, z) => 0.003 + smooth(0, long, down(x, y, z)) * (lift + lift * 0.9 * Math.sin(turn(x, y, z) * n))
  }
  if (o.at.includes('neck') && on.necks[0]) {
    const edge = on.necks[0]
    const down: Sdf = (x, y, z) => -edge.c(x, y, z)
    const turn = (x: number, _y: number, z: number) => Math.atan2(x, z - NECK_Z)
    out.push(
      lay({
        name: 'trim',
        cloth,
        on: on.f,
        out: wavy(turn, 15, down, 0.0065),
        lo: [-0.36, 1.12, -0.2],
        hi: [0.36, 1.52, 0.27],
        h: 0.0056,
        tris: 900,
        cuts: [edge, { c: (x, y, z) => down(x, y, z) - long + 0.004 * Math.sin(turn(x, y, z) * 15), t: edge.t }],
        fill: 0.004,
        ...side,
      }),
    )
  }
  if (o.at.includes('front'))
    for (const k of [1, -1]) {
      const c: Sdf = (x, y) => Math.max(0.017 - x * k, x * k - 0.017 - long * 0.85 - 0.003 * Math.sin(y * 260), Math.max(on.hem + 0.09, 1.09) - y)
      out.push(
        lay({
          name: 'trim',
          cloth,
          on: on.f,
          out: (x, y) => 0.0025 + smooth(0.017, 0.017 + long * 0.85, x * k) * (0.007 + 0.006 * Math.sin(y * 260)),
          lo: [k > 0 ? 0.01 : -0.075, 1.05, 0],
          hi: [k > 0 ? 0.075 : -0.01, 1.48, 0.3],
          h: 0.0058,
          tris: 260,
          way: 1,
          cuts: [{ c, t: (_x, y) => y }, ...on.necks.map((q) => ({ ...q, bare: true }))],
          fill: 0.004,
          ...side,
        }),
      )
    }
  if (o.at.includes('cuff') && on.sleeve) {
    const { sleeve, t1 } = on
    const c = body.armLine(clamp(t1 + 0.04))
    const down: Sdf = (x, y, z) => (body.armT(x, y, z) - t1) * 0.51 + 0.008
    const longer = body.arm((t) => body.ARM(clamp(t, 0, 1)) + 0.011 + 0.012 * smooth(t1 - 0.02, t1 + long * 2, t), t1 - 0.1, t1 + 0.16)
    void sleeve
    out.push(
      sew({
        name: 'trim',
        cloth,
        f: (x, y, z) => longer(Math.abs(x), y, z) - smooth(0, long, down(x, y, z)) * (0.004 + 0.0075 * Math.sin(armTurn(body, x, y, z) * 8)),
        lo: [c[0] - 0.12, c[1] - 0.12, c[2] - 0.11],
        hi: [c[0] + 0.12, c[1] + 0.12, c[2] + 0.11],
        h: 0.0058,
        tris: 420,
        cuts: [
          { c: (x, y, z) => -down(x, y, z), plain: true },
          { c: (x, y, z) => down(x, y, z) - long, t: round(RA, 0.06) },
        ],
        thick: 0.0025,
        lining: () => -1,
        mirror: true,
        ...side,
      }),
    )
  }
  if (o.at.includes('hem')) {
    const down: Sdf = (x, y, z) => on.hem + on.up(x, z) + 0.012 - y
    out.push(hemFrill(on.f, down, long, cloth, on.r, on.hem, side))
  }
  return out
}
/** A gathered strip round a hem, hanging under it. */
function hemFrill(f: Sdf, down: Sdf, long: number, cloth: Cloth, r: number, hem: number, side: Side, n = 26): Piece {
  const g: Sdf = (x, y, z) => {
    const v = down(x, y, z)
    const y2 = Math.max(y, y + v - 0.004)
    return f(x, y2, z) - 0.003 - smooth(0, long, v) * (0.007 + 0.0085 * Math.sin(Math.atan2(x, z) * n))
  }
  return sew({
    name: 'trim',
    cloth,
    f: g,
    lo: [-r - 0.1, hem - long - 0.03, -r - 0.1],
    hi: [r + 0.1, hem + 0.16, r + 0.14],
    h: 0.0072,
    tris: 640,
    cuts: [
      { c: (x, y, z) => -down(x, y, z), plain: true },
      { c: (x, y, z) => down(x, y, z) - long, t: round(RT, r) },
    ],
    thick: 0.003,
    lining: () => -1,
    ...side,
  })
}

/** Buttons down a front. */
export function buttons(s: Self, on: Sdf, ys: number[], color: string, o: { x?: number; out?: number; r?: number; under?: Sdf[]; pair?: boolean } = {}): Piece {
  void s
  const at = ys.flatMap((y): [number, number][] =>
    o.pair
      ? [
          [o.x ?? 0.04, y],
          [-(o.x ?? 0.04), y],
        ]
      : [[o.x ?? 0, y]],
  )
  return buttonsAt(on, at, color, { r: o.r, out: o.out, under: o.under })
}
/** A shirt's collar: it stands round the neck, turns over, and lies on the shirt with its two points. */
export const collar = (s: Self, on: Sdf, c: Cloth, o: { big?: number; under?: Sdf[]; open?: number; top?: number; off?: number } = {}): Piece => collarOf(s.body, on, 'shirt', c, o)

export type LegWish = Cloth & {
  waist?: number
  /** to: 1 the ankle, 0.45 over the knee */
  to?: number
  /** how much wider than the leg, down it */
  wide?: [number, number][]
  cuff?: string
  /** the cuff a rib that holds the leg in */
  ribbed?: boolean
  belt?: { color: string; buckle?: string }
  fold?: number
  tris?: number
  under?: Sdf[]
  ease?: number
  seam?: string
  band?: boolean
  bandColor?: string
  pockets?: boolean
  /** two pressed folds under the waistband, and a crease down each leg */
  pleats?: boolean
  crease?: boolean
  loops?: boolean
  cargo?: { color: string; button?: string }
  /** a stripe down the outside */
  stripe?: string
  knees?: string
  tie?: string
  hemShape?: Hem
  hemBy?: number
  /** the seat hangs this low (metres) */
  drop?: number
  quilt?: number
  frill?: string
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
  const drop = o.drop ?? 0
  const bag = drop ? egg([0, HIP[1] - 0.02 - drop * 0.5, -0.002], [0.12, 0.09 + drop * 0.6, 0.085]) : null
  const bare: Sdf = (x, y, z) => {
    // (two legs, however wide: never one cloth between them)
    // (and as far from each other as the mesh can tell them apart, or it hangs rags between the knees)
    const l = smax(leg(Math.abs(x), y, z), 0.0085 - Math.abs(x) - 3 * Math.max(0, y - 0.76 + drop), 0.008)
    let d = smin(hips(x, y, z), l, 0.03)
    if (bag) d = smin(d, bag(x, y, z), 0.05)
    return d
  }
  const pressed: Sdf = (x, y, z) => {
    if (y > waist - 0.03 || z < -0.02) return 0
    const u = Math.abs(x)
    let d = 0
    // (each fold deepest at the band, gone at the thigh; the crease goes on down the shin)
    if (o.pleats) for (const c of [0.062, 0.092]) d += 0.0042 * Math.exp(-(((u - c) / 0.006) ** 2)) * smooth(0.84, waist - 0.04, y)
    if (o.crease) d += 0.0035 * Math.exp(-(((u - body.legLine(clamp(body.legT(y)))[0]) / 0.008) ** 2)) * smooth(0.98, 0.82, y)
    return d
  }
  const f: Sdf = (x, y, z) => {
    let d = bare(x, y, z)
    if (d > 0.05) return d
    if (y < 0.95) d -= fold(x, y, z) * smooth(yEnd - 0.01, yEnd + 0.07, y)
    if (o.pleats || o.crease) d -= pressed(x, y, z)
    if (o.quilt && y < waist - 0.05) d -= quilted(y - yEnd, 0.072, o.quilt)
    return d
  }
  const { part, uv } = partsOf(body, { legs: true, arms: false, kind: o.kind })
  const thread = o.kind === 'denim' ? hex(o.color2 ?? '#d8a45a') : undefined
  const up = hemUp(o.hemShape ?? 'flat', o.hemBy ?? 0)
  const rl = body.LEG(clamp(to)) + wide(to)
  const legUp = (x: number, z: number) => (o.hemShape === 'slant' ? (o.hemBy ?? 0) * smooth(-0.02, 0.07, Math.abs(x) - body.legLine(clamp(to))[0]) : up(Math.abs(x) - 0.095, z))
  // (over a knitted cuff it ends higher, and hangs over the cuff's edge)
  const yCut = yEnd + (o.cuff && o.ribbed ? 0.036 : 0)
  const end: Cut = { c: (x, y, z) => yCut + legUp(x, z) - y, t: round(RL, rl) }
  const topCut: Cut = { c: (_x, y) => y - waist, t: round(RT, 0.15) }
  const cuts = [end, topCut]
  const cloth: Cloth = { color: o.color, color2: o.color2, kind: o.kind }
  const pieces: Piece[] = [
    sew({
      name: 'trousers',
      f,
      lo: [-0.32, yEnd - 0.03, -0.25],
      hi: [0.32, waist + 0.03, 0.29],
      h: 0.0075,
      tris: o.tris ? o.tris * 0.7 : 1500,
      cloth,
      cuts,
      join: sideSeams(body),
      fill: 0.009,
      part,
      uv,
      under: o.under,
    }),
  ]
  const side = { part, uv, under: o.under, deep: -0.007 }
  const seamed = (thread || o.seam) && o.pockets !== false
  if (seamed) {
    // the pockets' mouths, raised a thread's width, and two pockets behind
    const c = o.seam ?? o.color
    const mouth = [
      [0.153, waist - 0.101],
      [0.13, waist - 0.087],
      [0.111, waist - 0.064],
      [0.101, waist - 0.03],
    ].map(([x, y]): [number, number] => [x * body.b.hip, y])
    pieces.push(ribbon('seams', { color: c, kind: o.kind }, f, mouth, 0.0052, { mirror: true, out: 0.0022, part, uv, under: o.under, deep: -0.007 }))
    const back: [number, number][] = [
      [0.045, waist - 0.075],
      [0.115, waist - 0.075],
      [0.112, waist - 0.15],
      [0.08, waist - 0.168],
      [0.048, waist - 0.15],
    ]
    pieces.push(patch('seams', { color: c, kind: o.kind, color2: o.color2 }, f, back, { mirror: true, way: -1, tris: 70, part, uv, under: o.under, deep: -0.007 }))
  }
  if (o.cargo) pieces.push(...sidePocket(body, f, o.cargo, o.kind, side))
  if (o.stripe) {
    const c: Sdf = (x, y, z) => Math.max(Math.abs(z - body.legLine(clamp(body.legT(y)))[2]) - 0.011, body.legLine(clamp(body.legT(y)))[0] - Math.abs(x))
    pieces.push(
      lay({
        name: 'seams',
        cloth: { color: o.stripe },
        on: f,
        out: 0.0016,
        lo: [0.06, yEnd - 0.01, -0.08],
        hi: [0.3, waist, 0.08],
        h: 0.0062,
        tris: 170,
        mirror: true,
        cuts: [{ c, plain: true }, end, { c: (_x, y) => y - waist + 0.03, bare: true }],
        ...side,
      }),
    )
  }
  if (o.knees && to > 0.75)
    pieces.push(
      patch(
        'seams',
        { color: o.knees, kind: o.kind },
        f,
        [
          [0.052, KNEE[1] - 0.045],
          [0.142, KNEE[1] - 0.05],
          [0.14, KNEE[1] + 0.055],
          [0.054, KNEE[1] + 0.05],
        ],
        { mirror: true, tris: 80, round: 0.01, part, uv, under: o.under, deep: -0.007 },
      ),
    )
  if (o.cuff) {
    const w = o.ribbed ? 0.045 : 0.036
    const on: Sdf = o.ribbed ? body.leg((t) => body.LEG(Math.min(1, t)) + 0.0085, to - 0.2, Math.min(1.1, to + 0.1)) : leg
    // (this leg alone: a line inwards must not end at the other)
    pieces.push(
      bandOf({
        name: 'cuffs',
        cloth: { color: o.cuff, kind: o.ribbed ? 'knit' : o.kind },
        body,
        round: 'leg',
        on: (x, y, z) => smax(on(x, y, z), 0.003 - x, 0.002),
        at: [yEnd - 0.002, yEnd + w],
        out: 0.0038,
        full: o.ribbed ? 0.003 : 0,
        deep: 0.011,
        sides: 18,
        far: 0.2,
        sewn: o.ribbed ? 'high' : 'both',
        mirror: true,
        part,
        uv,
        under: o.under,
      }),
    )
  }
  if (o.frill) {
    const on: Sdf = (x, y, z) => leg(Math.abs(x), y, z)
    const down: Sdf = (_x, y) => yEnd + 0.012 - y
    const g: Sdf = (x, y, z) => on(x, Math.max(y, yEnd + 0.008), z) - 0.003 - smooth(0, 0.04, down(x, y, z)) * (0.006 + 0.007 * Math.sin(Math.atan2(Math.abs(x) - 0.095, z) * 13))
    pieces.push(
      sew({
        name: 'cuffs',
        cloth: { color: o.frill, kind: o.kind },
        f: (x, y, z) => smax(g(x, y, z), 0.003 - Math.abs(x), 0.002),
        lo: [0.0035, yEnd - 0.05, -0.2],
        hi: [0.32, yEnd + 0.03, 0.2],
        h: 0.0065,
        tris: 460,
        mirror: true,
        cuts: [
          { c: (x, y, z) => -down(x, y, z), plain: true },
          { c: (x, y, z) => down(x, y, z) - 0.042, t: round(RL, rl + 0.01) },
        ],
        thick: 0.0025,
        lining: () => -1,
        ...side,
      }),
    )
  }
  // the waistband, and the fly's edge
  if (to > 0.3 && o.band !== false) {
    const bandIn: Cloth = { color: o.bandColor ?? o.color, kind: o.tie ? 'knit' : o.kind, color2: o.color2 }
    pieces.push(waistband(body, bare, o.belt ? waist - 0.005 : waist, o.tie ? 0.036 : 0.031, bandIn, side))
    if (o.tie) pieces.push(drawstring(bare, waist - 0.018, o.tie))
    else
      pieces.push(
        patch(
          'seams',
          { color: o.color, kind: o.kind, color2: o.color2 },
          f,
          [
            [0.006, waist - 0.125],
            [0.013, waist - 0.128],
            [0.024, waist - 0.105],
            [0.025, waist - 0.028],
            [0.006, waist - 0.028],
          ],
          { tris: 40, out: 0.0016, h: 0.0042, part, uv, under: o.under, deep: -0.007 },
        ),
      )
    if (o.loops)
      for (const [x, way] of [
        [0.072, 1],
        [0.08, -1],
      ] as const)
        pieces.push({
          ...patch(
            'seams',
            { color: o.color, kind: o.kind },
            (a, b, c) => bare(a, clamp(b, 0, waist - 0.004), c),
            [
              [x - 0.0055, waist - 0.036],
              [x + 0.0055, waist - 0.036],
              [x + 0.0055, waist + 0.004],
              [x - 0.0055, waist + 0.004],
            ],
            { mirror: true, way, tris: 24, out: 0.0085, fill: 0.004, h: 0.0044, part, uv, under: o.under, deep: -0.007 },
          ),
          seam: undefined,
        })
  }
  if (o.belt) pieces.push(...belt(s, bare, waist - 0.016, o.belt, o.under))
  // (laces and buckles stand out of a shoe: over them the cloth hides a little more)
  return { pieces, cover: [hidden((x, y, z) => bare(x, y, z) - SLACK.by - 0.009 * smooth(0.26, 0.14, y), cuts, 0.012)], surface: f }
}
const waistband = (body: Body, on: Sdf, waist: number, wide: number, cloth: Cloth, side: Side & { deep?: number }): Piece => ({
  ...bandOf({
    name: 'waistband',
    cloth,
    body,
    round: 'trunk',
    on: (x, y, z) => on(x, clamp(y, 0, waist - 0.004), z),
    at: [waist - wide, waist + 0.002],
    out: 0.0028,
    deep: 0.007,
    part: side.part,
    uv: side.uv,
    bones: side.bones,
    under: side.under,
  }),
  deep: side.deep,
})
/** The two ends of a cord tied in front. */
function drawstring(on: Sdf, y: number, color: string): Piece {
  const m = nothing()
  const P = (x: number, v: number, o = 0.005): V3 => [x, v, front(on, x, v) + o]
  for (const k of [1, -1]) {
    rope(m, [P(0, y), P(0.02 * k, y + 0.008, 0.009), P(0.034 * k, y - 0.004, 0.007), P(0.018 * k, y - 0.01, 0.008), P(0, y)], 0.0026, 5)
    rope(m, [P(0, y), P(0.01 * k, y - 0.04, 0.007), P(0.016 * k, y - 0.09)], 0.0026, 5)
  }
  return hard('cords', m, 'cloth', color)
}
/** A big pocket on the outside of each thigh. */
function sidePocket(body: Body, on: Sdf, o: { color: string; button?: string }, kind: Kind | undefined, side: Side & { deep?: number }): Piece[] {
  const cz = (y: number) => body.legLine(clamp(body.legT(y)))[2]
  const form = (a: number, b: number, c: number) => {
    const q = poly([
      [-0.05, a],
      [0.05, a],
      [0.05, b],
      [-0.05, b],
    ])
    return (x: number, y: number, z: number) => Math.max(q(z - cz(y) - 0.004, y), c - Math.abs(x))
  }
  const [bag, flap] = [form(0.58, 0.685, 0.1), form(0.657, 0.698, 0.1)]
  const cloth: Cloth = { color: o.color, kind }
  const box = { lo: [0.09, 0.56, -0.09] as V3, hi: [0.32, 0.72, 0.09] as V3, mirror: true, h: 0.0058 }
  const join =
    (c: Sdf): Join =>
    (x, y, z) => [-c(x, y, z) - 0.0045, y + z]
  const out: Piece[] = [
    lay({ name: 'pockets', cloth, on, out: (x, y, z) => 0.0035 + 0.011 * smooth(0, 0.018, -bag(x, y, z)), fill: 0.005, tris: 130, cuts: [{ c: bag, plain: true }], join: join(bag), ...box, ...side }),
    lay({ name: 'pockets', cloth, on, out: 0.0155, fill: 0.013, tris: 70, cuts: [{ c: flap, plain: true }], join: join(flap), ...box, ...side }),
  ]
  return out
}
export function belt(s: Self, on: Sdf, y: number, o: { color: string; buckle?: string; half?: number; out?: number; kind?: Kind; bow?: boolean }, under?: Sdf[]): Piece[] {
  const h = o.half ?? 0.016
  const { uv } = partsOf(s.body, { arms: false })
  // (round the trunk alone: a coat's sleeves come down past it)
  const solid: Sdf = (x, yy, z) => Math.max(on(x, clamp(yy, y - 0.03, y - 0.002), z), Math.abs(x) - 0.23)
  const out: Piece[] = [
    bandOf({
      name: 'belt',
      cloth: { color: o.color, kind: o.kind ?? 'leather' },
      body: s.body,
      round: 'trunk',
      on: solid,
      at: [y - h, y + h],
      out: (o.out ?? 0.003) + 0.0036,
      deep: 0.006,
      sides: 36,
      uv,
      under,
    }),
  ]
  if (o.buckle) out.push(buckleAt((x, yy, z) => solid(x, yy, z) - (o.out ?? 0.003) - 0.002, 0, y, h, o.buckle))
  if (o.bow) out.push(...bowOf((x, yy, z) => on(x, Math.max(yy, y - 0.2), z) - (o.out ?? 0.003) - 0.0045, 0.045, y, { color: o.color, kind: o.kind ?? 'cloth' }, 0.8, 0.15))
  return out
}
/** A bow of ribbon: two loops, a knot, two ends. */
export function bowOf(on: Sdf, x0: number, y0: number, c: Cloth, size = 1, ends = 0.09): Piece[] {
  const z = front(on, x0, y0)
  const S = size
  const wing: Sdf = (x, y, zz) => {
    const [u, v, w] = [Math.abs(x - x0) / S, (y - y0) / S - 0.0 + 0.1 * Math.abs(x - x0), (zz - z) / S - 0.0095]
    const tall = 0.0065 + 0.0205 * smooth(0, 0.04, u)
    const d = smax(Math.max(Math.abs(v) - tall, u - 0.05) * 0.8, Math.abs(w - 0.005 * Math.sin(u * 62)) - 0.0065, 0.007)
    return Math.min(d, egg([0, 0, 0.003], [0.0098, 0.0118, 0.0088])(u, v, w)) * S
  }
  const out: Piece[] = [
    {
      name: 'tie',
      f: wing,
      lo: [x0 - 0.062 * S, y0 - 0.045 * S, z - 0.012],
      hi: [x0 + 0.062 * S, y0 + 0.04 * S, z + 0.034 * S],
      h: 0.0036 * S,
      tris: 300,
      ...lookOf(c),
      uv: (x, y) => [x, y],
      sheet: {},
    },
  ]
  if (ends)
    out.push({
      ...patch(
        'tie',
        c,
        on,
        [
          [x0 - 0.004, y0],
          [x0 + 0.004, y0],
          [x0 + 0.034 * S, y0 - ends],
          [x0 + 0.018 * S, y0 - ends + 0.008],
          [x0 + 0.008 * S, y0 - ends - 0.004],
          [x0, y0 - 0.03],
          [x0 - 0.012 * S, y0 - ends * 0.86],
          [x0 - 0.02 * S, y0 - ends * 0.86 + 0.01],
          [x0 - 0.036 * S, y0 - ends * 0.84],
        ],
        { tris: 90, out: 0.0045, h: 0.0048 },
      ),
    })
  return out
}

/** What a skirt is: how it falls. */
export type Fall = 'folds' | 'pleats' | 'pencil' | 'tiers' | 'wrap' | 'godets' | 'bubble' | 'panels' | 'tulle'
export type SkirtWish = Cloth & {
  waist?: number
  hem: number
  /** how wide at the hem, of the hips */ flare: number
  folds?: number
  deep?: number
  tris?: number
  /** of its usual triangles, how many (under a bodice it is half of a garment) */
  less?: number
  under?: Sdf[]
  trim?: string
  trimKind?: Kind
  ease?: number
  split?: number
  fall?: Fall
  tiers?: number
  /** the second colour at the hem, this high; or on every other panel or tier */
  border?: number
  hemShape?: Hem
  hemBy?: number
  slit?: { x: number; high: number }
  /** 0 it follows the waist, 1 it hangs straight from its top */
  straight?: number
  frill?: string
  band?: string
  buttons?: string
  count?: number
  pockets?: PocketWish[]
  apron?: string
}
/** A skirt's own shape: it hangs from the waist, wider and in deeper folds to the hem. */
export function skirtShape(body: Body, o: SkirtWish): Sdf {
  const side = skirtSide(body, o)
  const waist = o.waist ?? 1.06
  return (x, y, z) => {
    const d = side(x, y, z)
    // hollow from under the hem
    const hollow = smax(-(d + 0.014), y - (o.hem + 0.1), 0.01)
    return smax(smax(d, Math.max(o.hem - y, y - waist), 0.005), hollow < 0 ? -1 : -Math.max(d + 0.014, y - (o.hem + 0.1)), 0.003)
  }
}
/** Its outer face alone, from the waist down past the hem. */
function skirtSide(body: Body, o: SkirtWish): Sdf {
  const waist = o.waist ?? 1.06
  const e = o.ease ?? 0.008
  const rs = [...body.rings(0, e)].sort((a, b) => a[0] - b[0])
  const line = [1, 2, 3].map((k) => curve(rs.map((r) => [r[0], (r[k] ?? r[2]) as number])))
  const at = (y: number, k: 1 | 2 | 3) => line[k - 1](y)
  const hipY = 0.93
  const { hem, flare } = o
  const fall = o.fall ?? 'folds'
  // (a bubble is widest over its hem, where it is gathered in again)
  const bubble = fall === 'bubble'
  const low = bubble ? hem + (hipY - hem) * 0.42 : hem
  const ends = (k: number, w: number): [number, number][] =>
    bubble
      ? [
          [hem, w * 0.8 * k],
          [hem + (hipY - hem) * 0.16, w * 0.97 * k],
        ]
      : []
  const W = curve([
    ...ends(1, at(hipY, 1) * flare),
    [low, at(hipY, 1) * flare],
    [mix(low, hipY, 0.55), at(hipY, 1) * mix(1, flare, 0.5) + 0.006],
    [hipY, at(hipY, 1) + 0.01],
    [mix(hipY, waist, 0.5), at(mix(hipY, waist, 0.5), 1) + 0.008],
    [waist, at(waist, 1) + 0.002],
  ])
  const F = curve([
    ...ends(1, at(hipY, 2) * flare * 1.2),
    [low, at(hipY, 2) * flare * 1.25],
    [mix(low, hipY, 0.55), at(hipY, 2) * mix(1, flare * 1.2, 0.5) + 0.006],
    [hipY, at(hipY, 2) + 0.012],
    [waist, at(waist, 2)],
  ])
  const B = curve([
    ...ends(1, at(hipY, 3) * flare * 1.08),
    [low, at(hipY, 3) * flare * 1.1],
    [mix(low, hipY, 0.55), at(hipY, 3) * mix(1, flare * 1.1, 0.5) + 0.006],
    [hipY, at(hipY, 3) + 0.006],
    [waist, at(waist, 3)],
  ])
  const n = o.folds ?? 9
  const deep = o.deep ?? 0.02
  // (hanging straight: never narrower than the line from its top to the hips)
  const st = o.straight ?? 0
  const plumb = (at: (y: number) => number, y: number) => (st && y > hipY ? mix(at(y), Math.max(at(y), mix(at(hipY), at(waist), (y - hipY) / (waist - hipY))), st) : at(y))
  return (x, y, z) => {
    const q = clamp(y, hem - 0.05, waist)
    const f = plumb(z > 0 ? F : B, q)
    const w = plumb(W, q)
    const k0 = Math.hypot(x / w, z / f)
    const k1 = Math.hypot(x / w / w, z / f / f)
    const side = k1 < 1e-6 ? -0.1 : (k0 * (k0 - 1)) / k1
    if (side > 0.09) return side * 0.82
    const a = Math.atan2(x / w, z / f)
    const down = smooth(waist - 0.03, hem, q)
    let fold: number
    if (fall === 'pleats') {
      // pressed: a flat face and a quick turn under, the same all round
      const u = ((((a * n) / (Math.PI * 2)) % 1) + 1) % 1
      fold = deep * (0.35 + 0.65 * down) * smooth(waist, waist - 0.05, q) * (u < 0.78 ? u / 0.78 - 0.5 : 0.5 - (u - 0.78) / 0.22)
    } else if (fall === 'godets') fold = deep * smooth(mix(waist, hem, 0.45), hem, q) * 2.1 * (0.5 + 0.5 * Math.cos(a * n)) ** 2
    else if (fall === 'pencil') fold = deep * 0.12 * down * Math.sin(a * 5 + 1)
    else if (fall === 'bubble')
      fold = deep * 0.8 * (0.25 + 0.75 * Math.max(down ** 2, smooth(hipY + 0.02, waist - 0.05, q))) * smooth(waist - 0.008, waist - 0.035, q) * Math.sin(a * n + Math.sin(a * 3))
    else fold = deep * down * (Math.sin(a * n + 1.3 * Math.sin(a * 2 + 1)) * 0.75 + 0.35 * Math.sin(a * (n * 2 - 1) + 2))
    return (side - fold) * 0.82
  }
}
/** From what height a skirt surely hides the legs: the thighs' tops, and of a long one the knees too (they would come through
 *  when sitting). */
const legsFrom = (hem: number, more: number) => (hem + more < 0.42 ? Math.max(hem + more + 0.25, 0.47) : Math.max(hem + more + 0.14, 0.8))
export const skirtBones = (body: Body, hem: number) => (x: number, y: number, z: number) => body.move(x, y, z, { skirt: smooth(0.96, 0.8, y) * (hem < 0.8 ? 1 : 0.5) })
const slitCut = (o: { x: number; high: number }, hem: number): Cut => ({
  c: (x, y, z) => {
    const top = hem + o.high
    const w = 0.004 + 0.13 * Math.max(0, top - y)
    return z > 0 ? Math.min(w - Math.abs(x - o.x), top - y) : -1
  },
  t: (_x, y) => y,
})
export function skirt(s: Self, o: SkirtWish): Worn {
  const { body } = s
  const waist = o.waist ?? 1.06
  const f = skirtSide(body, o)
  const uv = (x: number, y: number, z: number) => [Math.atan2(x, z) * RS, y, RS * Math.PI * 2] as unknown as Uv
  const bones = skirtBones(body, o.hem)
  const big = 0.2 * Math.max(1, o.flare) * body.b.hip + 0.1 + (o.deep ?? 0.02)
  const rHem = 0.155 * o.flare * 1.1
  const shape = hemUp(o.hemShape ?? 'flat', o.hemBy ?? 0, o.fall === 'panels' ? (o.folds ?? 8) : undefined)
  const slit = o.slit
  const up = (x: number, z: number) => shape(x, z)
  const t = round(RS, rHem)
  const hemC: Cut = { c: (x, y, z) => o.hem + up(x, z) - y, t }
  // (no hem up here: a border woven along the hem has nothing to do at the waist)
  const waistC: Cut = { c: (_x, y) => y - waist, plain: true }
  // (a sewn-on edge takes the cloth's place, it does not lie over it: two coarse sheets a hair apart show through each other)
  const ring = o.trim && !['tiers', 'tulle'].includes(o.fall ?? 'folds') ? 0.027 : 0
  const cuts: Cut[] = [ring ? { c: (x, y, z) => hemC.c(x, y, z) + ring - 0.0015, t, bare: true } : hemC, waistC]
  if (slit) cuts.push(slitCut(slit, o.hem))
  // (only the trunk and the thighs' tops are surely under it: the legs may step out)
  const shown = legsFrom(o.hem, (o.hemBy ?? 0) + (slit ? slit.high : 0))
  const cloth: Cloth = { color: o.color, color2: o.color2, kind: o.kind }
  const seams: Join = (_x, y, z) => [z - 0.009, y]
  // (an inner face as far up as an eye sees under it)
  const lining: Sdf = (_x, y) => y - (o.hem + 0.15 + (o.hemBy ?? 0) + (slit ? slit.high : 0))
  const long = clamp((waist - o.hem) / 0.45, 0.8, 1.7)
  const tris = o.tris ? o.tris * 0.7 : Math.round((o.fall === 'pleats' ? 1500 : 1000) * long * (o.less ?? 1))
  const fall = o.fall ?? 'folds'
  // (of layers of net, all move as the outer one does: none comes through another on one who sits)
  const asOne = (x: number, y: number, z: number) => {
    const k = 0.17 / Math.max(0.02, Math.hypot(x, z))
    return bones(x * k, y, z * k)
  }
  const side = { uv, bones: fall === 'tulle' || fall === 'tiers' ? asOne : bones, under: o.under }
  const pieces: Piece[] = []
  if (fall === 'tiers' || fall === 'tulle') {
    // each tier is gathered on under the one over it, and wider (of tulle: one skirt, and under its edge the edges of
    // others, all in the same close waves, so that none comes through another)
    const net = fall === 'tulle'
    const n = o.tiers ?? 3
    const rows = net ? [waist, ...Array.from({ length: n }, (_, k) => mix(waist, o.hem, mix(0.62, 1, k / (n - 1))))] : Array.from({ length: n + 1 }, (_, k) => mix(waist, o.hem, k / n))
    for (let k = 0; k < n; k++) {
      const [y1, y0] = [rows[k], rows[k + 1]]
      const high = net && k ? 0.06 : y1 - y0
      const g: Sdf = (x, y, z) => {
        const d = f(x, y, z)
        if (d > 0.08) return d
        const v = clamp((y1 - y) / high)
        const a = Math.atan2(x, z)
        // (gathered at its top, full at its foot; the next one starts under its edge, and goes further in there: it may not
        // come through on one who sits)
        return d - 0.013 * v ** 0.7 + (k ? (net ? 0.012 : 0.009) + 0.4 * Math.max(0, y - y1) : 0) - (net ? 0.0055 * v : 0.0042 * (k ? 1 : v)) * Math.sin(net ? a * 16 : a * (17 + 5 * k) + k)
      }
      const c: Cut[] = [{ c: (x, y, z) => y0 + (k === n - 1 ? up(x, z) : 0) - y, t }, k ? { c: (_x, y) => y - y1 - 0.05, bare: true } : waistC]
      const alt: Cloth = o.border && k % 2 ? { ...cloth, color: o.color2 ?? o.color, color2: o.color } : cloth
      pieces.push({
        ...sew({
          name: 'skirt',
          cloth: alt,
          f: g,
          lo: [-big, y0 - 0.02, -big],
          hi: [big, y1 + 0.09, big + 0.07],
          h: 0.0085,
          tris: Math.round(tris * (net ? (k ? 0.4 : 0.6) : 0.9 / n + 0.1 * (k - 1))),
          cuts: c,
          join: seams,
          thick: 0.004,
          fill: k === n - 1 ? 0 : 0.012,
          lining: k === n - 1 ? lining : undefined,
          ...side,
        }),
        // (in two colours: under the one over it, it is of that one's)
        ...(k && o.border && o.color2
          ? { look: (_x: number, y: number) => ({ c: hex(k % 2 ? o.color2! : o.color), c2: hex(k % 2 ? o.color : o.color2!), m: clamp(0.5 + (y - y1 - 0.002) * 150) }) }
          : {}),
        // (where two lie one over the other, both follow the bend of one who sits: finer there; and what is under is as light
        // as what is over it, if a corner shows all the same)
        care: (_x, y) => (Math.abs(y - y0 - 0.02) < 0.045 || (k && y > y1 - 0.01) ? 2.6 : 1),
        air: (_x, y) => (k ? 0.9 * smooth(y1 - 0.012, y1 + 0.008, y) : 0),
      })
    }
  } else {
    const panels = fall === 'panels' || (o.border && o.border < 0)
    const n = o.folds ?? 8
    const line: Sdf | null = panels
      ? (x, _y, z) => (Math.abs((((((Math.atan2(x, z) * n) / (Math.PI * 2) + 0.25) % 1) + 1) % 1) - 0.5) - 0.25) * ((Math.PI * 2) / n) * Math.max(0.1, Math.hypot(x, z))
      : o.border
        ? (x, y, z) => o.hem + up(x, z) + o.border! - y
        : null
    const sheet = { name: 'skirt', f, lo: [-big, o.hem - 0.02, -big] as V3, hi: [big, waist + 0.02, big + 0.07] as V3, h: 0.0085, join: seams, thick: 0.004, fill: 0.006, lining, ...side }
    if (panels && line) {
      // (each strip cut out for itself: its edges are lines)
      pieces.push(sew({ ...sheet, cloth, tris: tris * 0.6, cuts: [...cuts, { c: line, t: (_x, y) => y, plain: true }], join: undefined }))
      pieces.push(
        sew({
          ...sheet,
          cloth: { ...cloth, color: o.color2 ?? o.color, color2: o.color },
          tris: tris * 0.6,
          // (it ends under the others' turned edges, a hair lower: no light between them)
          f: (x, y, z) => f(x, y, z) + 0.0008,
          cuts: [...cuts, { c: (x, y, z) => -line(x, y, z) - 0.003, bare: true }],
          join: undefined,
        }),
      )
    } else pieces.push(sew({ ...sheet, cloth, tris, look: line ? blocked(cloth, line) : undefined, cuts }))
  }
  if (fall === 'wrap') {
    // its free edge comes round to the front, a little off the thigh
    const edge = (y: number) => mix(0.075, 0.02, smooth(o.hem, waist, y))
    const c: Cut[] = [{ c: (x, y) => (edge(y) - 0.028 - x) * 0.95, t: (_x, y) => y }, hemC, { ...waistC, bare: true }, { c: (x, y) => (x - edge(y) - 0.0) * 0.95, bare: true }]
    pieces.push(lay({ name: 'trim', cloth, on: f, out: 0.005, lo: [-0.02, o.hem - 0.02, 0], hi: [0.14, waist + 0.02, big + 0.07], h: 0.0072, tris: 170, way: 1, cuts: c, fill: 0.005, ...side }))
  }
  if (ring)
    pieces.push(
      sew({
        name: 'trim',
        cloth: { color: o.trim!, kind: o.trimKind },
        f: o.trimKind === 'fur' ? (x, y, z) => f(x, y, z) - 0.002 - 0.012 * Math.sin(clamp(-hemC.c(x, y, z) / ring) * Math.PI) ** 0.6 : (x, y, z) => f(x, y, z) - 0.0012,
        lo: [-big, o.hem - 0.02, -big],
        hi: [big, o.hem + 0.05 + (o.hemBy ?? 0), big + 0.07],
        h: 0.0085,
        tris: o.trimKind === 'fur' ? 560 : 420,
        cuts: [hemC, { c: (x, y, z) => -hemC.c(x, y, z) - ring, plain: true }, ...(slit ? [{ ...slitCut(slit, o.hem), plain: true }] : [])],
        thick: 0.004,
        fill: 0.003,
        lining: () => -1,
        ...side,
      }),
    )
  if (o.frill) pieces.push(hemFrill(f, (x, y, z) => o.hem + up(x, z) + 0.012 - y, 0.06, { color: o.frill, kind: o.kind }, rHem + 0.03, o.hem, { ...side }, 30))
  if (o.band) pieces.push(waistband(body, f, waist, 0.032, { color: o.band, kind: o.kind, color2: o.color2 }, { under: o.under, uv }))
  if (o.buttons) {
    const y0 = o.hem + 0.05
    const n = o.count ?? Math.max(4, Math.round((waist - o.hem) / 0.065))
    pieces.push(
      {
        ...patch(
          'trim',
          cloth,
          f,
          [
            [-0.0165, o.hem + 0.001],
            [0.0165, o.hem + 0.001],
            [0.0165, waist - 0.002],
            [-0.0165, waist - 0.002],
          ],
          { tris: 90, out: 0.0024, uv },
        ),
        bones,
      },
      {
        ...buttonsAt(
          (x, y, z) => f(x, y, z) - 0.0026,
          Array.from({ length: n }, (_, k): [number, number] => [0, mix(y0, waist - 0.018, k / (n - 1))]),
          o.buttons,
          { r: 0.0068 },
        ),
        bones,
      },
    )
  }
  for (const p of o.pockets ?? [])
    pieces.push(...pocket(p.kind, { color: p.color, color2: o.color2, kind: o.kind }, f, 0.092, Math.max(o.hem + 0.1, 0.915), { size: p.size, button: p.button }).map((q) => ({ ...q, bones })))
  const cover = hidden((x, y, z) => f(x, y, z) - SLACK.by, [{ c: (_x, y) => shown - 0.016 - y }, waistC], 0.016)
  return { pieces, cover: [cover], surface: f }
}

export type JacketWish = Cloth & {
  hem: number
  sleeve?: number
  ease?: number
  loose?: number
  /** how far open: at the hem, at the chest (half widths) */
  open: [number, number] | [number, number][]
  lapel?: { color: string; kind?: Kind; wide?: number; low?: number; form?: 'notch' | 'peak' | 'shawl' }
  collar?: { color: string; kind?: Kind; big?: number; open?: number; form?: CollarKind }
  rib?: string
  pockets?: string
  pocketKind?: PocketKind
  chest?: PocketKind
  lining?: string
  buttons?: { color: string; at: number[]; x: number; pair?: boolean }
  opening?: Opening
  wide?: [number, number]
  puff?: [number, number][]
  gather?: number
  sleeveColor?: string
  sleeveKind?: Kind
  tris?: number
  /** a long coat's skirts */
  coat?: { hem: number; flare: number; fall?: Fall }
  fold?: number
  under?: Sdf[]
  /** in rows of down, this full */
  quilt?: number
  block?: Block
  hemShape?: Hem
  hemBy?: number
  /** a fur (or other) edge all along the opening and the neck, this wide */
  edge?: { color: string; kind?: Kind; wide: number }
  shoulders?: string
  /** padded shoulders (metres) */
  pads?: number
  cuff?: string
  cuffWide?: number
  elbows?: string
}
/** A jacket, a cardigan, a waistcoat (no sleeves), a coat: open in front. */
export function jacket(s: Self, o: JacketWish): Worn {
  const { body } = s
  const ease = o.ease ?? 0.024
  const t1 = o.sleeve ?? 1.0
  const trunk0 = body.trunk(o.loose ?? 0.75, ease)
  const pad = o.pads ? both(egg([body.S[0] - 0.022, body.S[1] + 0.036, body.S[2]], [0.052, 0.016 + o.pads, 0.045], [0, 0, -0.28])) : null
  const trunk: Sdf = pad ? (x, y, z) => smin(trunk0(x, y, z), pad(x, y, z), 0.04) : trunk0
  // (over a shirt's cuff there is room)
  const wide: [number, number] = [(o.wide ?? [0.018, 0.022])[0], (o.wide ?? [0.018, 0.022])[1] + (t1 > 0.9 ? 0.0035 : 0)]
  const sleeve = t1 > 0 ? sleeveOf(body, t1, wide, o.puff, o.gather) : null
  const fold = creases(body, { arms: o.quilt ? 0 : 0.0042 * (o.fold ?? 1), trunk: o.quilt ? 0 : 0.0045 * (o.fold ?? 1), seed: 4 })
  const hem = o.coat ? 0.9 : o.hem
  const tail = o.coat ? skirtSide(body, { color: '', hem: o.coat.hem, flare: o.coat.flare, waist: 1.1, ease: ease + 0.004, folds: 7, deep: 0.014, fall: o.coat.fall }) : null
  const tailTop = tail ? (x: number, y: number, z: number) => smax(tail(x, y, z), y - 1.1, 0.01) : null
  const [g0, g1] = typeof o.open[0] === 'number' ? (o.open as [number, number]) : [0, 0]
  const low = o.coat?.hem ?? o.hem
  const chestY = o.lapel?.low ?? 1.12
  const shut = typeof o.open[0] === 'number' && !g0 && !g1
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
  const outer: Sdf = (x, y, z) => {
    let d = trunk(x, y, z)
    if (sleeve) d = smin(d, sleeve(Math.abs(x), y, z), 0.035)
    if (tailTop && y < 1.2) d = smin(d, tailTop(x, y, z), 0.03)
    return d
  }
  const wedge: Sdf = (x, y, z) => (z > 0 ? (gap(y) - Math.abs(x)) * 0.96 : -1)
  const f: Sdf = (x, y, z) => {
    let d = outer(x, y, z)
    if (d > 0.06) return d
    d -= fold(x, y, z) * smooth(0.004, 0.035, Math.abs(wedge(x, y, z)))
    if (o.quilt) {
      const t = body.armT(x, y, z)
      const arm = sleeve && t > 0.05 ? smooth(-0.02, 0.02, trunk(x, y, z) - sleeve(Math.abs(x), y, z)) : 0
      d -= mix(quilted(y - low, 0.07, o.quilt), quilted(t * 0.51, 0.066, o.quilt), arm)
    }
    return d
  }
  // ── where it is cut ──
  const neck: Cut = { c: (_x, y, z) => (y + 0.2 * (z - NECK_Z) - 1.462) * 0.95, t: (x, _y, z) => Math.atan2(x, z - NECK_Z) * fit(0.08) }
  // (two fronts buttoned together are turned in, not sewn: where they meet there is no edge for a thread to follow)
  const meets = [1.0, 1.05, 1.1].some((y) => gap(y) < 0.003)
  const mouth: Cut = { c: wedge, t: (_x, y) => y, plain: meets }
  const up = hemUp(o.hemShape ?? 'flat', o.hemBy ?? 0)
  const bottom = tail ? { c: (x: number, y: number, z: number) => low + up(x, z) - y, t: round(RT, 0.2 * (o.coat?.flare ?? 1)) } : hemCut(hem, up, trunk, sleeve, 0.18)
  const arms: Cut = sleeve
    ? sleeveEnd(body, t1, tailTop ? (x, y, z) => Math.min(trunk(x, y, z), tailTop(x, y, z)) : trunk, sleeve, body.ARM(clamp(t1)) + wide[1])
    : { ...armholeCut(body, 0.074), c: (x, y) => (0.074 - Math.hypot(Math.abs(x) - body.S[0] - 0.026, (y - 1.35) * 0.66)) * 0.9 }
  const cuts: Cut[] = [neck, bottom, arms, ...(shut ? [] : [mouth])]
  const { part, uv } = partsOf(body)
  const cloth: Cloth = { color: o.color, color2: o.color2, kind: o.kind }
  const big = tail ? 0.2 * (o.coat?.flare ?? 1) * body.b.hip + 0.12 : 0.29
  const bones = tail ? skirtBones(body, low) : sleeve ? undefined : sleeveless(body)
  const line = o.block && o.block !== 'none' ? blockLine(body, o.block, { sleeve, trunk, hem: low, t1 }) : null
  // (the tail hangs open: it has an inside too)
  const lining: Sdf | undefined = tail ? (_x, y) => y - (shut || o.lapel ? Math.min(0.86, low + 0.2) : 0.86) : undefined
  const main = { f, part, uv, bones, join: sideSeams(body), thick: 0.0035, fill: 0.013, h: 0.0078, lining }
  const side = { part, uv, bones, under: o.under }
  const box = { lo: [-0.6, low - 0.03, -big] as V3, hi: [0.6, 1.54, big + 0.08] as V3 }
  const long = tail ? 1.08 : 1
  const count = o.tris ? o.tris * 0.55 : (sleeve ? 1750 : 1150) * long * (o.quilt ? 1.15 : 1)
  const pieces: Piece[] = []
  // (what is sewn onto a stuffed one lies on its rolls)
  const thickOf = (o.quilt ?? 0) * 0.5
  const face: Sdf = thickOf ? (x, y, z) => outer(x, y, z) - thickOf * 0.75 : f
  if (o.sleeveColor && sleeve) {
    // the sleeves in their own colour: pieces of their own, sewn in where the arm leaves the trunk
    // (under the armpit by which of the two it is on: a trunk is as wide as the place of the seam there)
    const seam: Sdf = (x, y, z) => mix(trunk(x, y, z) - sleeve(Math.abs(x), y, z), Math.abs(x) - body.S[0] + 0.004, smooth(1.24, 1.36, y))
    pieces.push(
      sew({
        name: 'jacket',
        cloth,
        ...main,
        ...box,
        tris: count * 0.62,
        look: line ? blocked(cloth, line) : undefined,
        cuts: [neck, bottom, ...(shut ? [] : [mouth]), { c: seam, t: (_x, y) => y }],
        under: o.under,
      }),
      sew({
        name: 'sleeves',
        cloth: { color: o.sleeveColor, kind: o.sleeveKind ?? o.kind },
        ...main,
        lining: undefined,
        lo: [0.1, 0.86, -0.17],
        hi: [0.6, 1.5, 0.15],
        tris: count * 0.5,
        cuts: [arms, neck, { c: (x, y, z) => -seam(x, y, z) - 0.001, t: (_x, y) => y }],
        mirror: true,
        under: o.under,
      }),
    )
  } else pieces.push(sew({ name: 'jacket', cloth, ...main, ...box, tris: count, look: line ? blocked(cloth, line) : undefined, cuts, under: o.under }))
  if (o.rib) {
    const ribIn: Cloth = { color: o.rib, kind: 'knit' }
    pieces.push(
      bandOf({
        name: 'rib',
        cloth: ribIn,
        body,
        round: 'trunk',
        on: trunk,
        at: [hem - 0.002, hem + 0.048],
        out: 0.0035 + thickOf,
        full: 0.0035,
        deep: 0.013,
        sewn: 'high',
        arc: shut ? undefined : ribArc(trunk, hem + 0.024, gap(hem + 0.024)),
        ...side,
      }),
    )
    // (round the neck too, when no collar is sewn there)
    if (!o.collar && !o.lapel)
      pieces.push(
        lay({
          name: 'rib',
          cloth: ribIn,
          on: outer,
          out: 0.003 + thickOf,
          lo: [-0.17, 1.3, -0.16],
          hi: [0.17, 1.52, 0.24],
          h: 0.0056,
          tris: 230,
          cuts: [...along(neck, 0.021), ...(shut ? [] : [mouth])],
          fill: 0.006,
          ...side,
        }),
      )
    if (sleeve) pieces.push(cuffOf(body, thickOf ? (x, y, z) => sleeve(x, y, z) - thickOf : sleeve, t1, 0.044, ribIn, side))
  }
  if (o.cuff && sleeve) pieces.push(cuffOf(body, (x, y, z) => sleeve(x, y, z) - 0.001 - thickOf, t1, o.cuffWide ?? 0.05, { color: o.cuff, color2: o.color2, kind: o.kind }, side))
  if (o.edge) {
    const e = o.edge
    const cut: Cut = shut ? neck : { c: (x, y, z) => smax(neck.c(x, y, z), wedge(x, y, z), 0.03), t: (x, y) => x + y }
    const w = e.wide
    pieces.push(
      lay({
        name: 'lapel',
        cloth: { color: e.color, kind: e.kind ?? 'fur' },
        on: outer,
        out: (x, y, z) => (e.kind === 'fur' || !e.kind ? 0.003 : 0.0055) + (e.kind === 'fur' || !e.kind ? 0.011 : 0.0015) * Math.sin(clamp(-cut.c(x, y, z) / w) * Math.PI) ** 0.6,
        lo: [-0.2, low - 0.02, -0.2],
        hi: [0.2, 1.53, big + 0.08],
        h: 0.0066,
        tris: 620,
        cuts: [...along(cut, w), { ...bottom, plain: true }],
        fill: 0.006,
        ...side,
      }),
    )
  }
  if (o.lapel) {
    const l = o.lapel
    const w = l.wide ?? 1
    const y0 = chestY
    const g = (y: number) => gap(y) - 0.0015
    const cl: Cloth = { color: l.color, kind: l.kind ?? o.kind }
    if (l.form === 'shawl') {
      const cut: Cut = { c: (x, y, z) => smax(neck.c(x, y, z), wedge(x, y, z), 0.035) - 0.001, t: (x, y) => x + y }
      const wideAt: Sdf = (_x, y, z) => (z > 0 ? 0.058 * w * smooth(y0 - 0.005, 1.33, y) : 0.052 * w) + 0.001
      pieces.push(
        lay({
          name: 'lapel',
          cloth: cl,
          on: outer,
          out: 0.0062,
          lo: [-0.2, y0 - 0.02, -0.2],
          hi: [0.2, 1.53, 0.32],
          h: 0.006,
          tris: 560,
          cuts: [...along(cut, wideAt), { c: (_x, y, z) => (z > 0 ? y0 - y : -1), plain: true }],
          fill: 0.006,
          ...side,
        }),
      )
    } else {
      const peak = l.form === 'peak' ? 0.03 : 0
      const pts: [number, number][] = [
        [g(y0), y0],
        [g(mix(y0, 1.36, 0.5)) + 0.034 * w, mix(y0, 1.36, 0.5)],
        [g(1.345) + 0.06 * w, 1.345 + peak],
        [g(1.355) + 0.034 * w, 1.362],
        [g(1.38) + 0.05 * w, 1.396],
        [0.1, 1.44],
        [0.06, 1.475],
        // (down along the jacket's own edge, a little over it: a straight line would leave the edge bare)
        ...[1.42, 1.36, 1.3, 1.25, 1.2, 1.16].filter((y) => y > y0 + 0.02).map((y): [number, number] => [g(y) - 0.0045, y]),
        [g(y0) - 0.003, y0 + 0.004],
      ]
      pieces.push(
        patch('lapel', cl, outer, pts, {
          mirror: true,
          tris: 260,
          out: 0.0084,
          fill: 0.007,
          h: 0.0052,
          // (its thread runs out where it narrows to its foot: there is no room for two rows of it)
          join: (x, y) => [-poly(pts)(x, y) - 0.0045 - 0.03 * smooth(y0 + 0.13, y0 + 0.09, y), y],
          ...side,
        }),
        collarOf(body, outer, 'shirt', cl, { big: 0.95, open: 2.2, off: 0.0145, top: 1.48, under: o.under }),
      )
    }
  }
  if (o.collar)
    pieces.push(
      collarOf(
        body,
        outer,
        o.collar.form ?? 'shirt',
        { color: o.collar.color, kind: o.collar.kind ?? o.kind },
        { big: o.collar.big ?? 1.2, open: o.collar.open ?? 1.5, off: 0.0135, top: 1.486, under: o.under },
      ),
    )
  if (o.pockets) {
    const y0 = o.coat ? 0.93 : hem + 0.055
    const kind = o.pocketKind ?? 'welt'
    const at = kind === 'welt' ? y0 + 0.015 : Math.max(o.coat ? 0.88 : hem + 0.075, low + 0.09)
    pieces.push(
      ...pocket(kind, { color: o.pockets, color2: o.color2, kind: o.kind }, face, 0.112, at, { size: 1, button: o.buttons?.color ?? o.opening?.color, under: o.under }).map((q) => ({
        ...q,
        bones,
      })),
    )
  }
  if (o.chest)
    pieces.push(
      ...pocket(o.chest, { color: o.pockets ?? o.color, color2: o.color2, kind: o.kind }, face, Math.max(0.09, gap(1.23) + 0.05), 1.225, {
        size: 0.78,
        button: o.buttons?.color,
        both: o.chest !== 'welt',
        under: o.under,
      }),
    )
  if (o.shoulders)
    pieces.push(
      lay({
        name: 'pockets',
        cloth: { color: o.shoulders, kind: o.kind },
        on: f,
        out: 0.0045,
        lo: [0.05, 1.34, -0.05],
        hi: [0.21, 1.5, 0.03],
        h: 0.0055,
        tris: 60,
        mirror: true,
        cuts: [{ c: (x, _y, z) => Math.max(Math.abs(z + 0.012) - 0.0165 - 0.004 * smooth(0.09, 0.15, Math.abs(x)), 0.078 - Math.abs(x), Math.abs(x) - 0.158), plain: true }],
        join: (x, _y, z) => [0.0125 - Math.abs(z + 0.012), x],
        ...side,
      }),
    )
  if (o.elbows && t1 > 0.75) pieces.push(elbowsOf(body, f, o.elbows, side))
  if (o.buttons) pieces.push(buttons(s, f, o.buttons.at, o.buttons.color, { x: o.buttons.x, pair: o.buttons.pair, r: 0.0085, out: 0.0015, under: o.under }))
  if (o.opening) {
    const hi = o.lapel ? chestY + 0.01 : 1.425
    pieces.push(...openingOf(face, o.opening, cloth, { lo: low, hi, up, big: 0.0078, under: o.under }).map((q) => (bones ? { ...q, bones } : q)))
  }
  // (of a coat's tail the top surely hides the legs; a skirt under it, which stands far from them, is hidden nearly to its hem)
  const seen = tail ? Math.max(low + 0.14, 0.8) : low
  const legs = tail ? body.leg((t) => body.LEG(Math.min(1, t)), 0, 1) : null
  const ends: Cut[] = [neck, arms, ...(shut ? [] : [{ c: (x: number, y: number, z: number) => wedge(x, y, z) - 0.004 }])]
  const solid: Sdf = (x, y, z) => outer(x, y, z) - SLACK.by
  const cover = [hidden(solid, [...ends, tail ? { c: (_x, y) => seen - 0.022 - y } : bottom], 0.021)]
  if (legs) cover.push(hidden(solid, [...ends, { c: (_x, y) => low + 0.045 - y }, { c: (x, y, z) => 0.045 - legs(Math.abs(x), y, z), room: 0 }], 0.021))
  return { pieces, cover, surface: f, round: tailTop ? (x, y, z) => smin(trunk(x, y, z), y < 1.2 ? tailTop(x, y, z) : 1, 0.03) : trunk }
}

/** What hangs from the shoulders without sleeves: a cloak behind, a short cape, a poncho over the arms. */
export type CapeWish = Cloth & {
  form: 'cloak' | 'capelet' | 'poncho'
  long: number
  trim?: string
  trimKind?: Kind
  frill?: string
  clasp?: string
  collar?: { kind: CollarKind; color: string; kindOf?: Kind }
  border?: number
  fold?: number
  /** open in front, this wide at its foot (half, metres): a shawl */
  open?: number
}
export function cape(s: Self, o: CapeWish): Worn {
  const { body } = s
  const cloth: Cloth = { color: o.color, color2: o.color2, kind: o.kind }
  const neck: Cut = { c: (_x, y, z) => (y + 0.2 * (z - NECK_Z) - 1.462) * 0.95, t: (x, _y, z) => Math.atan2(x, z - NECK_Z) * fit(0.08) }
  if (o.form === 'cloak') {
    const hem = mix(1.0, 0.16, o.long)
    const shape = stack(
      [
        [hem - 0.06, 0.285, 0.2, 0.225, -0.05],
        [mix(hem, 1.2, 0.45), 0.262, 0.17, 0.182, -0.04],
        [1.22, 0.24, 0.13, 0.142, -0.03],
        [1.33, 0.222, 0.115, 0.122, -0.018],
        [1.395, 0.178, 0.1, 0.108, -0.012],
        [1.44, 0.11, 0.09, 0.094, -0.012],
        [1.475, 0.076, 0.078, 0.08, -0.012],
        [1.5, 0.066, 0.07, 0.075, -0.012],
      ],
      { end: 0.004 },
    )
    const back = body.trunk(0.8, 0.0275)
    // (over the round of the shoulders too, or a sleeve comes through it)
    const round2 = body.arm((t) => body.ARM(clamp(t)) + 0.0265, -0.02, 0.07)
    const on: Sdf = (x, y, z) => smin(back(x, y, z), round2(Math.abs(x), y, z), 0.05)
    const f: Sdf = (x, y, z) => {
      const d = smin(shape(x, y, z), on(x, y, z), 0.03)
      if (d > 0.06) return d
      const a = Math.atan2(x, -z - 0.02)
      return d - smooth(1.4, 0.9, y) * 0.017 * (o.fold ?? 1) * Math.sin(a * 9 + 0.8 * Math.sin(a * 3))
    }
    // its two edges come forward over the collar bones and fall behind the arms
    const edge = (y: number) => mix(-0.062, 0.05, smooth(1.33, 1.43, y))
    const cuts: Cut[] = [neck, { c: (_x, y) => hem - y, t: (x) => x }, { c: (_x, y, z) => (z - edge(y)) * 0.92, t: (_x, y) => y }]
    const bones: Piece['bones'] = (_x, y) =>
      y > 1.1 ? blend([[boneOf('spine'), 1]], [[boneOf('chest'), 1]], smooth(1.1, 1.24, y)) : blend([[boneOf('hips'), 1]], [[boneOf('spine'), 1]], smooth(0.92, 1.1, y))
    const uv = (x: number, y: number, z: number) => [Math.atan2(x, -z) * RS, y] as Uv
    const line: Sdf | undefined = o.border ? (_x, y) => hem + o.border! - y : undefined
    const base = { lo: [-0.34, hem - 0.03, -0.34] as V3, hi: [0.34, 1.53, 0.14] as V3, bones, uv }
    const edgeOf = o.trimKind === 'fur' ? 0.05 : 0.026
    const pieces: Piece[] = [
      sew({
        name: 'cape',
        cloth,
        f,
        ...base,
        h: 0.0088,
        tris: Math.round(700 + 700 * o.long),
        look: line ? blocked(cloth, line) : undefined,
        cuts: o.trim ? [{ ...neck, c: (x, y, z) => neck.c(x, y, z) + edgeOf - 0.002, bare: true }, cuts[1], cuts[2]] : cuts,
        thick: 0.0045,
        fill: 0,
        lining: (_x, y) => y - 1.4,
      }),
    ]
    if (o.trim)
      pieces.push(
        lay({
          name: 'trim',
          cloth: { color: o.trim, kind: o.trimKind },
          on: f,
          out: o.trimKind === 'fur' ? (x, y, z) => 0.003 + 0.012 * Math.sin(clamp(-neck.c(x, y, z) / 0.05) * Math.PI) ** 0.6 : 0.002,
          lo: [-0.2, 1.3, -0.2],
          hi: [0.2, 1.53, 0.14],
          h: 0.0066,
          tris: 380,
          cuts: [...along(neck, edgeOf), cuts[2]],
          fill: 0.006,
          bones,
          uv,
        }),
      )
    if (o.collar) pieces.push({ ...collarOf(body, f, o.collar.kind, { color: o.collar.color, kind: o.collar.kindOf ?? o.kind }, { open: 2.6, off: 0.018, top: 1.5, big: 1.2 }) })
    if (o.clasp) pieces.push(claspOf((x, y, z) => Math.min(f(x, y, z), on(x, y, z)), 1.405, 0.052, o.clasp))
    // (the back of what is under it, never the arms, which come out from it)
    return {
      pieces,
      cover: [hidden((x, y, z) => f(x, y, z) - SLACK.by, [neck, { c: (_x, y) => 1.02 - y }, { c: cuts[2].c, room: 0.035 }, { c: (x, y, z) => (body.armT(x, y, z) - 0.1) * 0.51 }], 0.03)],
      surface: f,
    }
  }
  const poncho = o.form === 'poncho'
  // (round the neck, close to it: over the shoulders it slopes down from there)
  const ringed: Cut = { ...neck, c: (x, y, z) => Math.min(0.086 - Math.hypot(x * 0.95, z - NECK_Z - (z > NECK_Z ? 0.012 : 0)), y - 1.36) }
  const t1 = poncho ? mix(0.4, 0.66, o.long) : mix(0.2, 0.46, o.long)
  const arm = body.arm((t) => body.ARM(clamp(t)) + 0.014 + 0.018 * smooth(0, 0.2, t) + 0.03 * t, -0.02, t1 + 0.12)
  const trunk = body.trunk(0.7, 0.03)
  const f: Sdf = (x, y, z) => {
    const ax = Math.abs(x)
    // (the arms draw it out at the sides only: in the middle it hangs from the chest)
    const d = smin(trunk(x, y, z), arm(ax, y, z) + 0.2 * smooth(0.17, 0.03, ax), 0.12) + 0.004
    if (d > 0.06) return d
    const a = Math.atan2(x, z)
    return d - 0.0055 * (o.fold ?? 1) * smooth(1.4, 1.1, y) * Math.sin(a * 11 + 1.1 * Math.sin(a * 2))
  }
  const end = body.armLine(t1)
  const mid = poncho ? mix(1.02, 0.86, o.long) : end[1] - 0.075
  const slant = (end[1] - 0.05 - mid) / end[0]
  const low: Cut = poncho
    ? { c: (x, y) => (mid + slant * Math.abs(x) - y) * Math.cos(Math.atan(slant)), t: (x) => x * 1.2 }
    : { c: (x, y, z) => Math.hypot(x * 0.92, y - 1.46, z * 0.8) - Math.hypot(end[0] * 0.92, end[1] - 1.46) - 0.02, t: (x, _y, z) => Math.atan2(x, z) * fit(0.3) }
  const gap: Cut[] = o.open ? [{ c: (x, y, z) => (z > 0 ? (0.004 + o.open! * smooth(1.42, mid, y) - Math.abs(x)) * 0.9 : -1), t: (_x, y) => y }] : []
  const bones: Piece['bones'] = (x, y, z) => {
    // (between the arm and the side the cloth belongs a little to each: it sinks between them when the arm hangs)
    const t = body.armT(x, y, z)
    const near = trunk(x, y, z) - arm(Math.abs(x), y, z)
    const a = smooth(0.02, 0.3, t) * smooth(-0.015, 0.06, near)
    const own = body.move(x * 0.25, Math.max(y, 0.99), z)
    const bone = boneOf(x > 0 ? 'armL' : 'armR')
    return blend(own, [[bone, 1]], a * 0.94)
  }
  const lowEdge = o.trimKind === 'fur' ? 0.035 : 0.024
  const { part, uv } = partsOf(body, { arms: false })
  const line: Sdf | undefined = o.border ? (x, y, z) => low.c(x, y, z) + o.border! : undefined
  const base = { lo: [-0.56, mid - 0.03, -0.28] as V3, hi: [0.56, 1.53, 0.32] as V3, part, uv, bones }
  const pieces: Piece[] = [
    sew({
      name: 'cape',
      cloth,
      f,
      ...base,
      h: 0.0085,
      tris: poncho ? 1700 : 1200,
      look: line ? blocked(cloth, line) : undefined,
      cuts: [ringed, o.trim ? { ...low, c: (x, y, z) => low.c(x, y, z) + lowEdge - 0.002, bare: true } : low, ...gap],
      thick: 0.0045,
      fill: 0.018,
    }),
  ]
  if (o.trim)
    pieces.push(
      lay({
        name: 'trim',
        cloth: { color: o.trim, kind: o.trimKind },
        on: f,
        out: o.trimKind !== 'fur' ? 0.001 : (x, y, z) => 0.003 + 0.01 * Math.sin(clamp(-low.c(x, y, z) / 0.035) * Math.PI) ** 0.6,
        ...base,
        h: 0.0085,
        tris: 620,
        cuts: [...along(low, lowEdge), ...gap],
        fill: 0.01,
      }),
    )
  if (o.collar) pieces.push(collarOf(body, f, o.collar.kind, { color: o.collar.color, kind: o.collar.kindOf ?? o.kind }, { open: 1, off: 0.018, top: 1.49, big: 1.1 }))
  if (o.clasp)
    pieces.push(
      buttonsAt(
        f,
        [
          [0, 1.4],
          [0, 1.35],
          [0, 1.3],
        ],
        o.clasp,
        { r: 0.0085 },
      ),
    )
  return { pieces, cover: [hidden((x, y, z) => f(x, y, z) - SLACK.by, [ringed, low, ...gap, { c: (x, y, z) => (body.armT(x, y, z) - t1 + 0.06) * 0.51 }], 0.03)], surface: f }
}
/** Two studs and a chain across the collar bones. */
function claspOf(on: Sdf, y: number, x: number, color: string): Piece {
  const m = nothing()
  const P = (a: number, b: number, o = 0.003): V3 => [a, b, front(on, a, b) + o]
  rope(m, [P(-x, y), P(-x * 0.5, y - 0.012, 0.005), P(0, y - 0.017, 0.005), P(x * 0.5, y - 0.012, 0.005), P(x, y)], 0.0028, 5)
  for (const k of [1, -1]) rope(m, [P(x * k, y - 0.004, 0.001), P(x * k, y + 0.001, 0.007), P(x * k, y + 0.006, 0.002)], 0.009, 7)
  return hard('clips', m, 'metal', color)
}

/** An apron: a bib and a skirt in front, tied behind. */
export type ApronWish = Cloth & { form?: 'bib' | 'waist' | 'cross'; long?: number; round?: number; pocket?: PocketKind; frill?: string; border?: string }
export function apron(s: Self, o: ApronWish): Worn {
  const { body } = s
  const c2 = o.color2 ?? o.color
  const [t0, l0] = [body.trunk(0.6, 0.0205), body.leg((t) => body.LEG(Math.min(1, t)) + 0.034, -0.02, 0.6)]
  const legsOn: Sdf = (x, y, z) => smin(t0(x, y, z), l0(Math.abs(x), y, z) + 0.06 * smooth(0.95, 1.05, y), 0.09)
  // (it is worn over skirts too: from the waist it falls as they do)
  const over = skirtSide(body, { color: '', waist: 1.09, hem: 0.47, flare: 1.56, folds: 8, deep: 0.014, ease: 0.024 })
  const on: Sdf = (x, y, z) => (y > 1.12 ? legsOn(x, y, z) : smin(legsOn(x, y, z), over(x, y, z) + 0.04 * smooth(1.06, 1.12, y), 0.03))
  const y0 = 0.62 + 0.22 * (1 - (o.long ?? 1))
  const bibOn = o.form !== 'waist'
  const pts: [number, number][] = bibOn
    ? [
        [-0.17, y0],
        [0.17, y0],
        [0.178, 0.95],
        [0.15, 1.06],
        [0.098, 1.11],
        [0.085, 1.3],
        [-0.085, 1.3],
        [-0.098, 1.11],
        [-0.15, 1.06],
        [-0.178, 0.95],
      ]
    : [
        [-0.165, y0],
        [0.165, y0],
        [0.172, 0.95],
        [0.15, 1.06],
        [-0.15, 1.06],
        [-0.172, 0.95],
      ]
  const main = patch('apron', { color: o.color, color2: c2, kind: o.kind }, on, pts, { out: 0.0055, tris: 620, h: 0.0085, round: o.round ?? 0, fill: 0.004 })
  const pieces: Piece[] = [main]
  if (o.pocket !== undefined)
    pieces.push(...pocket(o.pocket, { color: c2, kind: o.pocket === 'heart' ? undefined : o.kind }, (x, y, z) => on(x, y, z) - 0.0085, o.pocket === 'kangaroo' ? 0 : 0.082, 0.86, {}))
  else
    pieces.push(
      patch(
        'pocket',
        { color: c2 },
        (x, y, z) => on(x, y, z) - 0.0085,
        [
          [-0.09, 0.8],
          [0.09, 0.8],
          [0.09, 0.915],
          [-0.09, 0.915],
        ],
        { tris: 90 },
      ),
    )
  if (o.frill) {
    const down: Sdf = (_x, y) => y0 + 0.012 - y
    const g: Sdf = (x, y, z) => on(x, Math.max(y, y0), z) - 0.007 - smooth(0, 0.05, down(x, y, z)) * (0.006 + 0.007 * Math.sin(x * 210))
    pieces.push(
      sew({
        name: 'trim',
        cloth: { color: o.frill, kind: o.kind },
        f: g,
        lo: [-0.2, y0 - 0.06, 0],
        hi: [0.2, y0 + 0.03, 0.34],
        h: 0.0066,
        tris: 420,
        cuts: [
          { c: (x, y, z) => -down(x, y, z), plain: true },
          { c: (x, y, z) => down(x, y, z) - 0.05, t: (x) => x },
          { c: (x) => Math.abs(x) - 0.166, t: (_x, y) => y },
          { c: (_x, _y, z) => 0.02 - z, bare: true },
        ],
        thick: 0.0025,
        lining: () => -1,
        uv: (x, y) => [x, y],
      }),
    )
  }
  if (bibOn) {
    const cross = o.form === 'cross'
    const xs = (y: number, z: number) => (cross && z < 0 ? mix(0.02, 0.094, smooth(1.12, 1.42, y)) : z > 0 ? mix(0.072, 0.09, smooth(1.28, 1.42, y)) : 0.09)
    pieces.push(strapOf('straps', { color: c2 }, on, xs, 1.272, cross ? 1.07 : 1.42, 0.0125, { out: 0.0085, sides: cross ? 18 : 12 }))
  }
  // (its band lies on the sheet in front, and behind on whatever is worn under it: not out where a wide skirt would be)
  const back = body.trunk(0, 0.016)
  const round: Sdf = (x, y, z) => mix(back(x, y, z), on(x, y, z), smooth(0, 0.07, z))
  pieces.push(...belt(s, round, 1.055, { color: c2, half: 0.0125, out: 0.0065, kind: 'cloth' }))
  // (it hangs as one sheet when the legs walk under it)
  const bones = skirtBones(body, y0)
  for (const [k, p] of pieces.entries()) if (['apron', 'pocket', 'pockets', 'trim', 'buttons'].includes(p.name)) pieces[k] = { ...p, bones }
  // (a wide skirt would stand out through it: what is a little before it, within its outline, is hidden too. What is well
  // behind it stays: it stands off the chest and the knees, and is seen from the side)
  const inside = poly(pts)
  const cover: Sdf = (x, y, z) => {
    const d = on(x, y, z)
    return Math.max(d - 0.11 * smooth(1.02, 0.86, y), -0.022 - d, mix(0.004, 0.022, smooth(1.0, 1.12, y)) + inside(x, y), 0.02 - z)
  }
  return { pieces, cover: [cover], surface: on }
}

/** Dungarees' bib and straps, over a top. `form`: a heart's top, or a high round one. */
export function bib(
  s: Self,
  on: Sdf,
  c: Cloth,
  o: { waist: number; high?: number; metal?: string; under?: Sdf[]; pocket?: PocketKind | null; form?: 'square' | 'heart' | 'round'; straps?: 'back' | 'cross' | 'wide'; frill?: string },
): Worn {
  const { body } = s
  const y1 = o.high ?? 1.285
  const w = body.b.chest
  const { part, uv } = partsOf(body, { arms: false })
  const side = { part, uv, under: o.under }
  const form = o.form ?? 'square'
  const brow: [number, number][] =
    form === 'heart'
      ? [
          [0.09 * w, y1 - 0.012],
          [0.07 * w, y1 + 0.006],
          [0.045 * w, y1 + 0.004],
          [0.018 * w, y1 - 0.014],
        ]
      : form === 'round'
        ? [
            [0.09 * w, y1 - 0.035],
            [0.077 * w, y1 - 0.01],
            [0.05 * w, y1],
          ]
        : [[0.088 * w, y1]]
  const right: [number, number][] = [[0.15 * w, o.waist - 0.01], [0.118 * w, o.waist + 0.045], [0.096 * w, o.waist + 0.11], ...brow]
  const middle: [number, number][] = form === 'heart' ? [[0, y1 - 0.026]] : []
  const shape = [...right, ...middle, ...[...right].reverse().map(([x, y]): [number, number] => [-x, y])]
  const back: [number, number][] = [
    [-0.15 * w, o.waist - 0.01],
    [0.15 * w, o.waist - 0.01],
    [0.05, o.waist + 0.1],
    [-0.05, o.waist + 0.1],
  ]
  // (its foot goes in under the waistband)
  const under: Sdf = (_x, y) => 0.0062 - 0.013 * smooth(o.waist + 0.05, o.waist + 0.012, y)
  const cross = o.straps === 'cross'
  const half = o.straps === 'wide' ? 0.021 : 0.0145
  const xs = (y: number, z: number) => (z > 0 ? mix(0.074 * w, 0.094, smooth(1.28, 1.44, y)) : mix(0.094, cross ? 0.006 : 0.03, smooth(1.4, o.waist + 0.08, y)))
  const pieces: Piece[] = [
    patch('bib', c, on, shape, { tris: 330, h: 0.0068, out: under, fill: 0.005, ...side }),
    patch('bib', c, on, back, { way: -1, tris: 160, h: 0.0068, out: under, fill: 0.005, ...side }),
    strapOf('straps', c, on, xs, y1 - 0.024, o.waist + (cross ? 0.05 : 0.07), half, { out: 0.0088, ...side }),
  ]
  const over: Sdf = (x, y, z) => on(x, y, z) - 0.0062
  if (o.pocket !== null)
    pieces.push(
      ...(o.pocket
        ? pocket(o.pocket, c, over, 0, y1 - 0.088, { both: false, under: o.under })
        : [
            patch(
              'pocket',
              c,
              over,
              [
                [-0.05 * w, y1 - 0.045],
                [0.05 * w, y1 - 0.045],
                [0.048 * w, y1 - 0.115],
                [0, y1 - 0.13],
                [-0.048 * w, y1 - 0.115],
              ],
              side,
            ),
          ]),
    )
  if (o.frill)
    pieces.push(
      lay({
        name: 'trim',
        cloth: { color: o.frill, kind: c.kind },
        on,
        out: (x, y, z) => 0.008 + 0.017 * smooth(0, 0.035, Math.abs(x) - xs(y, z) - half) + 0.005 * Math.sin((y + z) * 150) * smooth(0, 0.02, Math.abs(x) - xs(y, z) - half),
        lo: [0.04, 1.18, -0.2],
        hi: [0.2, 1.54, 0.26],
        h: 0.0066,
        tris: 700,
        mirror: true,
        fill: 0.004,
        cuts: [
          { c: (x, y, z) => xs(y, z) + half * 0.6 - Math.abs(x), plain: true },
          { c: (x, y, z) => Math.abs(x) - xs(y, z) - half - 0.034 * Math.sin(clamp((y - 1.2) / 0.2) * Math.PI * 0.5) },
          { c: (_x, y) => 1.215 - y, plain: true },
        ],
        ...side,
      }),
    )
  // the buckles: a square of wire and its button
  const m = nothing()
  const y = y1 - 0.02
  const z = front(on, 0.074 * w, y) + 0.0095
  const h = half + 0.001
  for (const k of [1, -1]) {
    const x = 0.074 * w * k
    const P = (a: number, b: number): V3 => [x + a, y + b, z - 0.12 * b]
    rope(m, [P(-h, -0.012), P(h, -0.012), P(h, 0.012), P(-h, 0.012)], 0.0019, 4, true)
    knob(
      m,
      [x, y - 0.004, z - 0.001],
      [0, 0, 1],
      [
        [0, 0.0056],
        [0.0032, 0.0056],
        [0.0042, 0.0036],
      ],
    )
  }
  pieces.push(hard('clips', m, 'metal', o.metal ?? '#c9a24a', { under: o.under }))
  return { pieces, cover: [], surface: on }
}
export function braces(s: Self, on: Sdf, color: string, waist: number): Piece[] {
  const { body } = s
  const w = body.b.chest
  const xs = (y: number, z: number) => (z > 0 ? mix(0.09 * w, 0.096, smooth(waist, 1.4, y)) + 0.01 * smooth(1.38, 1.44, y) : mix(0.106, 0.02, smooth(1.42, 1.18, y)) + 0.055 * smooth(1.18, waist, y))
  return [strapOf('braces', { color }, on, xs, waist - 0.005, waist - 0.005, 0.0125, { out: 0.0055, sides: 24, uv: (x, y) => [x, y] })]
}

/** A tie or a bow under the collar. */
export function tie(_s: Self, on: Sdf, c: Cloth & { long?: number; bow?: boolean; under?: Sdf[]; wide?: number; big?: number; ends?: number; ribbon?: boolean }): Piece[] {
  const y0 = 1.428
  const z = Math.max(front(on, 0, y0), 0.045) + 0.004
  // (the knot stands in front of the collar's stand)
  const at: Sdf = (x, y, zz) => Math.min(on(x, y, zz), zz - z + 0.004 + Math.abs(x) * 0.2)
  if (c.bow) return bowOf(at, 0, y0, c, c.big ?? 1.2, c.ends ?? 0)
  const y1 = c.long ?? 1.06
  const k = c.wide ?? 1
  const l = lookOf(c)
  const g = mix(y0, y1, 0.5)
  return [
    ...(c.ribbon
      ? []
      : [
          {
            ...patch(
              'tie',
              c,
              on,
              [
                [-0.0105, y0 - 0.008],
                [0.0105, y0 - 0.008],
                [0.0205 * k, g],
                [0.03 * k, y1 + 0.03],
                [0, y1],
                [-0.03 * k, y1 + 0.03],
                [-0.0205 * k, g],
              ],
              { tris: 151, h: 0.0062, out: 0.0072, fill: 0.004, uv: (x, y) => [x + y * 0.7, y - x * 0.7], under: c.under },
            ),
            tris: 130,
          },
        ]),
    {
      name: 'tie',
      f: (x, y, zz) => smax(egg([0, y0 - 0.002, z + 0.004], [0.0165, 0.0155, 0.0095])(x, y, zz), Math.max(y0 - 0.0155 - y, Math.abs(x) - 0.0095 - 0.32 * (y - y0 + 0.0155)), 0.003),
      lo: [-0.025, y0 - 0.022, z - 0.012],
      hi: [0.025, y0 + 0.02, z + 0.02],
      h: 0.0034,
      tris: 90,
      ...l,
      uv: (x, y) => [x + y * 0.7, y - x * 0.7],
      sheet: {},
    },
  ]
}

/** A hood lying on the back, and its cords. */
export function hood(s: Self, c: Cloth, cords?: string, o: { /** how far off the body the cloth under it is */ off?: number; ears?: string } = {}): Piece[] {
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
    const on = body.trunk(0.8, o.off ?? 0.022)
    const cy = [1.425, 1.385, 1.34, 1.3]
    const g = tube(
      cy.map((y, k) => [0.032 + 0.003 * k, y, front(on, 0.032 + 0.003 * k, y) + 0.003] as V3),
      [0.0028, 0.0028, 0.0028, 0.0042],
      { steps: 3 },
    )
    out.push({ name: 'cords', f: (x, y, z) => g(Math.abs(x), y, z), lo: [0.015, 1.28, 0], hi: [0.06, 1.45, 0.24], h: 0.0026, tris: 160, kind: 'cloth', look: hex(cords), mirror: true, light: true })
  }
  // (a beast's ears on its back, seen when the hood is down)
  if (o.ears) {
    const e = egg([0.07, 1.372, -0.166], [0.027, 0.034, 0.015], [0.3, 0.3, -0.7])
    out.push({
      name: 'hood',
      f: (x, y, z) => e(Math.abs(x), y, z),
      lo: [0.02, 1.32, -0.21],
      hi: [0.12, 1.43, -0.12],
      h: 0.005,
      tris: 150,
      ...lookOf({ ...c, color: o.ears }),
      mirror: true,
      uv: (x, y) => [x, y],
      bones: () => [[boneOf('chest'), 1]],
    })
  }
  return out
}

type ScarfForm = 'scarf' | 'loop' | 'kerchief'
/** The rolls of what is wound round the neck: how high each lies, how thick it is (up, and out), how it climbs to a side. */
const ROLLS: Record<ScarfForm, { at: number; r: number; out: number; up: (a: number) => number }[]> = {
  scarf: [
    { at: 1.4335, r: 0.0255, out: 0.0235, up: (a) => -0.004 * Math.sin(a + 0.5) },
    { at: 1.4625, r: 0.0215, out: 0.0185, up: (a) => 0.005 * Math.sin(a + 0.5) - 0.007 * Math.cos(a) },
  ],
  loop: [
    { at: 1.413, r: 0.027, out: 0.0285, up: (a) => 0.005 * Math.sin(a * 2) - 0.008 * Math.cos(a) },
    { at: 1.44, r: 0.0255, out: 0.0255, up: (a) => 0.005 * Math.sin(a * 2 + 2.4) - 0.01 * Math.cos(a) },
    { at: 1.463, r: 0.022, out: 0.0205, up: (a) => 0.005 * Math.sin(a * 2 + 4.8) - 0.012 * Math.cos(a) },
  ],
  kerchief: [{ at: 1.451, r: 0.0125, out: 0.0105, up: () => 0 }],
}
type Roll = { r: number; out: number; /** its middle at an angle: how far from the neck's middle, and how high */ mid: (a: number) => [number, number] }
/** Each roll laid on what is under it: out to the cloth in front and behind, up on the shoulders at the sides. */
function rollsOf(s: Self, on: Sdf, form: ScarfForm): Roll[] {
  const { body } = s
  const base: Sdf = (x, y, z) => smin(on(x, y, z), body.neck(x, y, z) - 0.006, 0.03)
  const n = 64
  return ROLLS[form].map(({ at, r, out, up }) => {
    let R = Array.from({ length: n }, () => 0)
    let Y = Array.from({ length: n }, () => 0)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const [sn, cs] = [Math.sin(a), Math.cos(a)]
      const most = mix(0.082, 0.2, smooth(0.45, 0.9, Math.abs(cs)))
      let d = 0.03
      const high = () => at + up(a) - 0.32 * d * cs
      while (d < most && base(d * sn, high(), NECK_Z + d * cs) < 0) d += 0.002
      let y = high()
      while (y < 1.5 && base(d * sn, y, NECK_Z + d * cs) < 0) y += 0.002
      R[k] = d + out * 0.3
      Y[k] = y > high() ? Math.max(high(), y - 0.008) : y
    }
    // (no corners where it goes from the chest up on the shoulder)
    for (let t = 0; t < 5; t++) [R, Y] = [R, Y].map((q) => q.map((v, k) => v * 0.5 + (q[(k + 1) % n] + q[(k + n - 1) % n]) * 0.25))
    return {
      r,
      out,
      mid: (a) => {
        const q = ((a / (Math.PI * 2) + 1) % 1) * n
        const k = Math.floor(q) % n
        const t = q - Math.floor(q)
        return [mix(R[k], R[(k + 1) % n], t), mix(Y[k], Y[(k + 1) % n], t)]
      },
    }
  })
}
/** What a scarf, a loop or a kerchief hides of what is worn under it: collars, straps, a jacket's edge. */
export function scarfCover(s: Self, on: Sdf, form: ScarfForm = 'scarf'): Sdf[] {
  const rolls = rollsOf(s, on, form)
  // (a little further out than it is itself: over a coat it goes out with it)
  const wound: Sdf = (x, y, z) => {
    const a = Math.atan2(x, z - NECK_Z)
    const d = Math.hypot(x, z - NECK_Z)
    let q = 1
    for (const o of rolls) {
      const [R, Y] = o.mid(a)
      q = Math.min(q, Math.max(Math.abs(y - Y) - o.r * 0.72, d - R - o.out * 0.6))
    }
    return q
  }
  const front = (pts: [number, number][], by: number): Sdf => {
    const d = poly(pts)
    return (x, y, z) => Math.max(d(x, y) + by, 0.02 - z, on(x, y, z) - 0.03)
  }
  if (form === 'kerchief') return [wound, front(KERCHIEF, 0.004)]
  return form === 'scarf' ? [wound, front(SCARF_END, 0.004)] : [wound]
}
/** the triangle in front, and a scarf's hanging end */
const KERCHIEF: [number, number][] = [
  [-0.088, 1.452],
  [0.088, 1.452],
  [0.066, 1.398],
  [0, 1.318],
  [-0.066, 1.398],
]
const SCARF_END: [number, number][] = [
  [0.012, 1.43],
  [0.064, 1.43],
  [0.074, 1.16],
  [0.018, 1.16],
]

/** A scarf round the neck with one end down the front; a loop with no ends; a kerchief: a triangle and its knot. */
export function scarf(s: Self, c: Cloth, on: Sdf, form: ScarfForm = 'scarf'): Piece[] {
  const { body } = s
  const thin = form === 'kerchief'
  const base: Sdf = (x, y, z) => smin(on(x, y, z), body.neck(x, y, z) - (thin ? 0.004 : 0.008), 0.03)
  const bones: Piece['bones'] = (x, y, z) => blend(s.body.move(x, y, z), [[boneOf('chest'), 1]], 0.75)
  // wound twice (a loop: three soft rolls): one winding lies on the other, each a round roll with its own small folds
  const rolls = rollsOf(s, on, form)
  const f: Sdf = (x, y, z) => {
    const a = Math.atan2(x, z - NECK_Z)
    const d = Math.hypot(x, z - NECK_Z)
    let q = 1
    for (const [k, o] of rolls.entries()) {
      const [R, Y] = o.mid(a)
      const w = y - Y
      const e = (Math.hypot(w / o.r, (d - R) / o.out) - 1) * Math.min(o.r, o.out)
      const folds = thin ? 0.0014 * Math.sin(w * 420 + a * 3) : 0.0026 * Math.sin(w * 260 + a * (k % 2 ? 3 : -2) + 1.6 * Math.sin(a * 2 + k)) + 0.0014 * Math.sin(a * 11 + w * 90)
      q = smin(q, e - folds, 0.003)
    }
    return q
  }
  const out: Piece[] = [
    {
      name: 'scarf',
      f,
      lo: [-0.15, 1.36, -0.16],
      hi: [0.15, 1.53, 0.24],
      h: 0.0055,
      tris: thin ? 520 : 1000,
      ...lookOf(c),
      uv: (x, y, z) => [Math.atan2(x, z) * fit(0.09), y, fit(0.09) * Math.PI * 2] as unknown as Uv,
      bones,
      sheet: {},
    },
  ]
  if (form === 'scarf') {
    out.push({ ...patch('scarf', c, on, SCARF_END, { tris: 151, h: 0.0072, out: (x, y) => 0.0145 + 0.0025 * Math.sin(x * 210 + y * 8), fill: 0.007 }), bones, tris: 220 })
    // (its fringe)
    const m = nothing()
    for (let k = 0; k < 9; k++) {
      const x = mix(0.021, 0.071, k / 8)
      const P = (y: number): V3 => [x + (1.16 - y) * 0.06 * (k - 4), y, front(on, x, y) + 0.0125]
      rope(m, [P(1.163), P(1.147), P(1.128 - 0.003 * (k % 2))], 0.0023, 3)
    }
    out.push(hard('scarf', m, c.kind ?? 'cloth', c.color, { bones, light: true }))
  }
  if (thin) {
    out.unshift({ ...patch('scarf', c, base, KERCHIEF, { tris: 151, h: 0.0066, out: (x, y) => 0.0075 + 0.001 * Math.sin(x * 160 + y * 60), fill: 0.004 }), bones, tris: 170 })
  }
  return out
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
  // (the foot goes with the ankle, its instep too; the shaft above it with the shin alone, its front as its back: else a boot's
  // front was lifted off the leg by a bent foot)
  const bones = (x: number, y: number, z: number): [number, number][] => {
    const q = x > 0 ? 'L' : 'R'
    const foot = Math.max(smooth(0.12, 0.075, y), smooth(0.02, 0.045, z) * smooth(0.17, 0.11, y))
    return [[boneOf(`ankle${q}`), foot], [boneOf(`knee${q}`), 1 - foot]] // prettier-ignore
  }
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
    // (a low shoe's vamp goes over the foot that is in it)
    if (o.kind === 'flat') d = smin(d, smax(body.footIn(Math.abs(x), y, z) - 0.0045, y - 0.046 - 0.014 * smooth(-0.01, -0.045, z) - 0.03 * smooth(0.035, 0.085, z), 0.004), 0.006)
    if (o.kind === 'flat') d = smax(d, -egg([ax, 0.082, 0.022], [0.03, 0.045, 0.062])(Math.abs(x), y, z), 0.004)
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
    // (sewn to its sole, and its opening's edge)
    seam: (x, y, z) => {
      const [lx, lz] = local(x, z)
      return [shaft - y - (o.kind === 'flat' ? 0.02 : 0.008), Math.atan2(lx, lz) * 0.05, y - thick - heel * smooth(0.03, -0.02, lz) - 0.007, Math.atan2(lx, lz - 0.05) * 0.08]
    },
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
/** Socks between a shoe and a hem. `top`: a rib, a turned-down cuff or a frill at their edge; `thick`: woollen ones. */
export function socks(s: Self, c: Cloth, high: number, o: { top?: 'rib' | 'turned' | 'frill'; color?: string; thick?: number } = {}): Worn {
  const { body } = s
  const out = 0.0045 + (o.thick ?? 0)
  const leg = body.leg((t) => body.LEG(Math.min(1, t)) + out, 0, 1.05)
  // (the foot too: it shows in a sandal and in a low shoe)
  const on: Sdf = (x, y, z) => (y > 0.13 ? leg(Math.abs(x), y, z) : smin(leg(Math.abs(x), y, z), body.footIn(Math.abs(x), y, z) - 0.0056 - (o.thick ?? 0) / 2, 0.006))
  const solid: Sdf = (x, y, z) => smax(on(x, y, z), y - high, 0.004)
  const { uv, part } = partsOf(body, { legs: true, arms: false })
  const end: Cut = { c: (_x, y) => y - high, t: round(RL, 0.05) }
  const pieces: Piece[] = [
    sew({
      name: 'socks',
      cloth: c,
      f: on,
      lo: [0.004, -0.01, -0.13],
      hi: [0.2, high + 0.02, 0.2],
      h: 0.0062,
      tris: Math.round(560 + 700 * high),
      cuts: [end],
      join: (_x, y, _z, _p, q) => [y - 0.1, q[0]],
      fill: 0.005,
      part,
      uv,
      mirror: true,
    }),
  ]
  const color = o.color ?? c.color
  const side = { body, part, uv, mirror: true, sides: 14 } as const
  if (o.top === 'rib' || o.top === 'turned')
    pieces.push(
      bandOf({
        name: 'cuffs',
        cloth: { color, kind: 'knit' },
        round: 'leg',
        on: leg,
        at: [high - (o.top === 'rib' ? 0.03 : 0.042), high + 0.001],
        out: o.top === 'rib' ? 0.0018 : 0.0045,
        full: o.top === 'rib' ? 0.0012 : 0.0025,
        deep: 0.004,
        sewn: 'no',
        ...side,
      }),
    )
  if (o.top === 'frill')
    pieces.push(
      sew({
        name: 'cuffs',
        cloth: { color, kind: c.kind },
        f: (x, y, z) => on(x, y, z) - 0.003 - smooth(0, 0.022, high - y) * (0.007 + 0.005 * Math.sin(Math.atan2(Math.abs(x) - body.legLine(clamp(body.legT(y)))[0], z) * 9)),
        lo: [0.004, high - 0.05, -0.14],
        hi: [0.22, high + 0.02, 0.13],
        h: 0.006,
        tris: 420,
        cuts: [
          { c: (_x, y) => y - high + 0.002, plain: true },
          { c: (_x, y) => high - 0.028 - y, t: round(RL, 0.06) },
        ],
        thick: 0.0022,
        fill: 0.004,
        part,
        uv,
        mirror: true,
      }),
    )
  return { pieces, cover: [solid] }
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
export type { Block as BlockKind, Cloth, CollarKind, Hem, Neck, PocketKind }
export { poly }
