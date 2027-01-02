import { ANKLE, CHIN_Y, HIP, KNEE, makeBody, type Build } from '../body'
import { BONES, type Bone } from '../bones'
import { along, clamp, mix, path, smooth, stack, type V3 } from '../sdf'

// One body, every shape. Everything worn is made once, on one middle body, and a person's own shape is a bending of the
// space round that body: skin, shirt and coat go through the same bending, so what lay on a shoulder lies on it still, and
// what was over stays over. Each number of a shape is one field: how far a place moves for one unit of it. A shape is the
// sum of its fields, so a slider costs a sum, and a new slider needs no garment made again.

/** The middle body all parts are made on. */
export const BASE: Build = { tall: 1, head: 1.18, shoulder: 0.92, chest: 0.92, waist: 0.9, hip: 1, bust: 0, belly: 0, limb: 0.93, neck: 0.88, muscle: 0.2, stoop: 0 }

/** A body's numbers. `tall` (metres over 1.74) scales the whole; the lengths and widths are against the middle body. */
export type Shape = {
  tall: number
  head: number
  legs: number
  trunk: number
  arms: number
  shoulder: number
  chest: number
  waist: number
  hip: number
  bust: number
  belly: number
  limb: number
  muscle: number
  neck: number
  hands: number
  feet: number
  /** really big: a trainer's arms, shoulders, back and thighs, over what `muscle` gives */
  mass: number
  /** a chest that was made round and high (what a surgeon does; `bust` is how large) */
  round: number
  /** a grown woman's chest as it is: a dome, round above and fuller below, wider the more there is of it. `bust` alone is a narrow
   *  hill, and a large one of it came to a point */
  full: number
  /** fuller behind and at the hips, over a narrow waist */
  seat: number
  /** the muscles' own hills and lines on a bare trunk: clothes do not show them */
  cut: number
  /** the apple of a man's throat */
  apple: number
  /** a really big belly, over the belt */
  paunch: number
  /** bent with the years: a way of standing, not a form (see `stand` in `poses.ts`) */
  stoop: number
}
export const FIELDS = [
  'head',
  'legs',
  'trunk',
  'arms',
  'shoulder',
  'chest',
  'waist',
  'hip',
  'bust',
  'belly',
  'limb',
  'muscle',
  'neck',
  'hands',
  'feet',
  'mass',
  'round',
  'seat',
  'cut',
  'apple',
  'paunch',
  'full',
] as const
export type Field = (typeof FIELDS)[number]
export const MIDDLE: Shape = {
  tall: 1,
  head: 1,
  legs: 1,
  trunk: 1,
  arms: 1,
  shoulder: BASE.shoulder,
  chest: BASE.chest,
  waist: BASE.waist,
  hip: BASE.hip,
  bust: 0,
  belly: 0,
  limb: BASE.limb,
  muscle: BASE.muscle,
  neck: BASE.neck,
  hands: 1,
  feet: 1,
  mass: 0,
  round: 0,
  seat: 0,
  cut: 0,
  apple: 0,
  paunch: 0,
  full: 0,
  stoop: 0,
}

/** How a part follows the body: a thing of the head goes with the head alone; what hangs keeps the hips' width down to
 *  its hem and does not cling to a leg; what lies further out (`off`, metres) spans a hollow instead of following it. */
export type Follow = {
  /** the skin of the throat: what swells there is a piece of its own (`apple` in kit.ts), and all but it stays */
  still?: boolean
  /** that piece: under the skin of a thick neck, too */
  apple?: boolean
  head?: boolean
  hang?: boolean
  off?: number
  /** from the head down over the shoulders: long hair, a scarf over the head */ drape?: boolean
  /** bare skin: the muscles' own hills are on it alone */ skin?: boolean
}

const body = makeBody(BASE)
const { S, W, dir } = body
/** the trunk alone, and the arms' and the legs' own lines: which of them a place is nearest to */
const CORE = stack(body.rings(0, 0), { square: 2.35, end: 0.03 })
const line17 = (at: (t: number) => V3, r: (t: number) => number) =>
  path(
    Array.from({ length: 17 }, (_, i) => at(i / 16)),
    Array.from({ length: 17 }, (_, i) => r(i / 16)),
    { steps: 1 },
  )
const ARMP = line17(body.armLine, body.ARM)
const LEGP = line17(body.legLine, body.LEG)
const ARMD = (x: number, y: number, z: number) => along(ARMP, x, y, z).d
const bell = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2))
/** a wide hill: 1 between `a` and `b`, gone `soft` further */
const hill = (v: number, a: number, b: number, soft: number) => smooth(a - soft, a, v) * smooth(b + soft, b, v)
/** to the surface as it is, and no further: what lies off it keeps its distance */
const reach = (u: number) => u / (1 + Math.abs(u) ** 5) ** 0.2
const side = (x: number) => Math.sign(x) * smooth(0, 0.09, Math.abs(x))

/** Where the apple of a throat is, 0 to 1: a soft hill, a little longer below than above. */
const APPLE = 1.452
export const appleAt = (ax: number, y: number, z: number) => bell(y, APPLE, y < APPLE ? 0.015 : 0.0115) * bell(ax, 0, 0.013) * smooth(0.01, 0.03, z)
/** Its own shade under it and its light on top, 0 to 1: from in front, where no outline tells of it, it is known by these. */
export const appleShade = (ax: number, y: number): [number, number] => [bell(y, APPLE - 0.0085, 0.0065) * bell(ax, 0, 0.011), bell(y, APPLE + 0.002, 0.005) * bell(ax, 0, 0.006)]

/** How far a place moves for one unit of each field, into `out` (FIELDS × 3) from `at`. */
export function fieldsAt(x: number, y: number, z: number, o: Follow, out: Float32Array, at = 0) {
  out.fill(0, at, at + FIELDS.length * 3)
  const add = (f: number, dx: number, dy: number, dz: number) => {
    out[at + f * 3] += dx
    out[at + f * 3 + 1] += dy
    out[at + f * 3 + 2] += dz
  }
  const F = (n: Field) => FIELDS.indexOf(n)
  const ax = Math.abs(x)
  const sx = Math.sign(x) || 1
  const off = o.off ?? 0
  // how much of the head's, of an arm's and of a leg's a place is
  const headW = o.head ? 1 : o.drape ? smooth(1.4, 1.475, y) : smooth(CHIN_Y - 0.03, CHIN_Y + 0.012, y + (z - body.headAt[2]) * 0.35) * smooth(0.2, 0.1, ax)
  const t = body.armT(x, y, z)
  let a = 0
  if (!o.head && !o.drape) {
    const dt = Math.min(CORE(x, y, z), along(LEGP, ax, y, z).d)
    const da = ARMD(ax, y, z)
    a = smooth(-0.1, 0.17, t) * smooth(-0.5, 0.75, (dt - da) / Math.max(0.05, Math.abs(dt) + Math.abs(da)))
  }
  const r = 1 - a
  // the head's size, from under the chin
  add(F('head'), (o.head || o.drape ? x : sx * Math.min(ax, 0.1)) * headW, (y - CHIN_Y) * headW, (z - 0.004) * headW)
  // lengths: each stretches what is between its two ends, and carries what is over (or past) it
  const span = (v: number, a0: number, a1: number) => clamp((v - a0) / (a1 - a0)) * (a1 - a0)
  add(F('legs'), 0, span(y, 0.13, HIP[1] - 0.02) * (1 - a) + a * (HIP[1] - 0.15), 0)
  const tl = o.head ? 1.4 - 0.98 : mix(span(y, 0.98, 1.4), 1.4 - 0.98, a)
  add(F('trunk'), 0, tl, 0)
  if (o.head) return
  const armLen = a * clamp(t, 0, 1) * 0.51
  add(F('arms'), sx * dir[0] * armLen, dir[1] * armLen, 0)

  // ── the trunk's widths: at the surface as much as the ring there grows, in the middle nothing ──
  const ty = o.hang ? Math.max(y, 0.885) : y
  const ux = reach(x / 0.15)
  const uz = reach((z + 0.005) / 0.1)
  const sh = smooth(1.03, 1.24, y) * smooth(1.475, 1.4, y)
  add(F('shoulder'), 0.163 * (a * sx + r * sh * reach(x / 0.15)), 0, 0)
  const ch = hill(ty, 1.17, 1.36, 0.1)
  const chS = 0.16 * reach(S[0] / 0.15)
  add(F('chest'), r * ch * 0.16 * ux + a * sx * chS, 0, r * ch * 0.06 * uz)
  // (arms hang outside a broad waist and broad hips, not through them)
  const aside = a * sx * smooth(0.05, 0.55, t)
  const wa = hill(ty, 1.03, 1.08, 0.13)
  add(F('waist'), r * wa * 0.135 * ux + aside * 0.055, 0, r * wa * 0.055 * uz)
  const hi = hill(ty, 0.84, 0.95, 0.12)
  const below = o.hang ? 0 : smooth(0.9, 0.7, y)
  add(
    F('hip'),
    r * (hi * (o.hang ? mix(0.155, 0.06, smooth(0.9, 0.74, y)) : 0.155) * ux + (1 - hi) * below * 0.045 * side(x)) + aside * 0.12,
    0,
    r * hi * 0.075 * uz * mix(1.25, 0.55, smooth(-0.06, 0.06, z)),
  )
  // two hills on the chest; cloth further off spans them
  const bw = 0.042 + off * 0.9
  const sep = 0.064 - Math.min(0.03, off)
  const hills = Math.min(1, bell(ax, sep, bw) + (off > 0.01 ? 0.5 * bell(ax, 0, 0.05) : 0))
  const bh = hills * (y > 1.245 ? bell(y, 1.245, 0.062) : bell(y, 1.245, 0.044 + off * 1.6)) * smooth(-0.01, 0.075, z) * r
  add(F('bust'), 0.006 * bh * reach(x / 0.08), -0.004 * bh, 0.05 * bh)
  // (it swells every way and not only forward: pushed forward alone, however round its edge, it came out a cone)
  const mid = 0.068 - Math.min(0.03, off)
  const du = (ax - mid) / (0.066 + off * 0.9)
  const dv = (y - 1.238) / (y > 1.238 ? 0.074 + off : 0.056 + off * 1.6)
  const dw = (ax + mid) / (0.066 + off * 0.9)
  const dome = (u: number) => Math.exp(-(Math.hypot(u, dv) ** 3.6))
  const dh = Math.min(1, dome(du) + (off > 0.01 ? dome(dw) : 0)) * smooth(-0.03, 0.055, z) * r
  add(F('full'), 0.014 * dh * sx * Math.max(-0.5, du) * smooth(0, 0.03, ax), (0.013 * dv - 0.009) * dh, 0.047 * dh)
  // (made round: the slope over them is filled and they sit higher and nearer; the cloth lies over it as over any chest)
  const rh = hills * bell(y, 1.285, 0.045 + off) * smooth(-0.01, 0.075, z) * r
  add(F('round'), 0, 0.005 * bh, 0.024 * rh + 0.006 * bh)
  const be = (y > 1.03 ? bell(ty, 1.03, 0.135) : bell(ty, 1.03, o.hang ? 0.2 : 0.125)) * r
  add(F('belly'), be * 0.03 * ux, 0, be * (0.092 * smooth(-0.03, 0.085, z) * bell(x, 0, 0.17) - 0.006 * smooth(0.02, -0.08, z)))
  // a really big belly is round, not deep at one height
  const ph = hill(ty, 1.09, 1.13, y > 1.1 ? 0.19 : o.hang ? 0.2 : 0.135) * r
  add(F('paunch'), ph * 0.03 * ux, 0, ph * (0.1 * smooth(-0.04, 0.08, z) * bell(x, 0, 0.2) - 0.016 * smooth(0.02, -0.08, z)))

  // behind and at the sides, over the thighs' tops; the small of the back goes in a little
  const beh = hill(ty, 0.9, 0.95, y > 0.93 ? 0.12 : o.hang ? 0.2 : 0.13) * r
  add(F('seat'), beh * 0.018 * ux, 0, -beh * 0.043 * smooth(0.05, -0.06, z) * (0.76 + 0.24 * bell(ax, 0.07, 0.05)) + 0.006 * bell(y, 1.08, 0.05) * smooth(0, -0.07, z) * r)

  // ── really big: the back broad under the arms, the chest deep, the slope from neck to shoulder full ──
  const lat = hill(ty, 1.2, 1.3, 0.09) * r
  const trap = bell(y, 1.43, 0.035) * bell(ax, 0.075, 0.04) * r
  add(
    F('mass'),
    lat * 0.02 * ux + a * sx * (0.02 + 0.012 * smooth(0, 0.5, t)),
    0.012 * trap,
    r * (0.02 * bell(y, 1.29, 0.08) * smooth(0, 0.08, z) * bell(ax, 0.065, 0.075) - 0.012 * lat * smooth(-0.02, -0.09, z)),
  )
  if (o.skin && r > 0) {
    // what a trained trunk shows: two plates on the chest with an edge under them, three pairs down the belly with a line
    // between, and the hollow from the hips' bones inwards
    const fr = smooth(0.02, 0.06, z) * r
    const plate = smooth(1.195, 1.232, y) * smooth(1.385, 1.33, y) * smooth(0.004, 0.026, ax) * smooth(0.145, 0.115, ax)
    const under = bell(y, 1.19, 0.014) * smooth(0.14, 0.09, ax)
    let rows = 0
    for (const at of [1.152, 1.1, 1.046]) rows += bell(y, at, 0.019) * bell(ax, 0.036, 0.02)
    const line = smooth(1.2, 1.17, y) * smooth(0.96, 1.0, y)
    const mid = line * bell(ax, 0, 0.0105) + 0.7 * line * bell(ax, 0.078, 0.013)
    const vee = bell(ax - 0.062 - (y - 0.955) * 0.75, 0, 0.012) * hill(y, 0.945, 1.0, 0.02)
    add(F('cut'), 0, 0, fr * (0.0085 * plate - 0.0035 * under + 0.0052 * rows - 0.0042 * mid - 0.0045 * vee))
  }
  // (in the middle of the bare throat, below the chin; the skin round it stays, its corners are too far apart: see `Follow`)
  if (!o.hang && !o.still) add(F('apple'), 0, 0.001 * appleAt(ax, y, z), 0.0155 * appleAt(ax, y, z))

  // ── limbs: thicker round their own line ──
  if (a > 0) {
    const c = body.armLine(clamp(t, 0, 1))
    const d: V3 = [ax - c[0], y - c[1], z - c[2]]
    const along = d[0] * dir[0] + d[1] * dir[1]
    d[0] -= dir[0] * along
    d[1] -= dir[1] * along
    const l = Math.hypot(...d) || 1e-6
    const R = body.ARM(clamp(t, 0, 1))
    const g = (a * R * reach(l / R)) / l
    const hand = smooth(0.95, 1.06, t)
    const root = smooth(0.1, 0.35, t)
    const lim = g * (1 - hand) * root
    add(F('limb'), sx * d[0] * lim, d[1] * lim, d[2] * lim)
    const mus = ((a * reach(l / R)) / l) * (0.011 * bell(t, 0.24, 0.15) + 0.007 * bell(t, 0.64, 0.12) + 0.008 * bell(t, 0.02, 0.12))
    add(F('muscle'), sx * d[0] * mus, d[1] * mus, d[2] * mus)
    const big = ((a * reach(l / R)) / l) * (0.0145 * bell(t, 0.27, 0.15) + 0.0105 * bell(t, 0.65, 0.12) + 0.014 * bell(t, 0.03, 0.12))
    add(F('mass'), sx * d[0] * big, d[1] * big, d[2] * big)
    add(F('hands'), sx * (ax - W[0]) * a * hand, (y - W[1]) * a * hand, (z - W[2]) * a * hand)
  }
  add(F('muscle'), (r * ux + a * sx * reach(S[0] / 0.15)) * hill(mix(y, S[1], a), 1.24, 1.38, 0.08) * 0.016, 0, r * bell(y, 1.29, 0.075) * 0.016 * smooth(0, 0.08, z) * bell(ax, 0.07, 0.07))
  if (!o.hang && y < 0.95) {
    const lt = body.legT(y)
    const c = body.legLine(clamp(lt))
    const d: [number, number] = [ax - c[0], z - c[2]]
    const l = Math.hypot(...d) || 1e-6
    const R = body.LEG(clamp(lt))
    const g = (r * smooth(0.95, 0.8, y) * smooth(0.03, 0.11, y) * R * reach(l / R)) / l
    // (the two legs do not grow into each other)
    const free = smooth(0, 0.09, ax)
    add(F('limb'), sx * d[0] * g * free, 0, d[1] * g)
    add(F('muscle'), sx * d[0] * g * free * 0.08, 0, d[1] * g * 0.08)
    const calf = 0.13 * bell(lt, 0.2, 0.16) + 0.16 * bell(lt, 0.68, 0.1)
    add(F('mass'), sx * d[0] * g * free * calf, 0, d[1] * g * calf)
  }
  if (o.hang && y < 1) {
    const th = body.LEG(0.14)
    const w = r * smooth(1, 0.86, y)
    const l = Math.hypot(x / 0.15, z / 0.1) || 1e-6
    const q = (w * reach(l)) / l
    add(F('limb'), (x / 0.15) * q * th, 0, (z / 0.1) * q * th)
    add(F('muscle'), (x / 0.15) * q * th * 0.08, 0, (z / 0.1) * q * th * 0.08)
  }
  if (o.apple) add(F('neck'), 0, 0, -0.009)
  const nk = hill(y, 1.445, 1.5, 0.04) * (1 - headW) * smooth(0.13, 0.07, ax)
  add(F('neck'), nk * 0.05 * reach(x / 0.05), 0, nk * 0.05 * reach((z + 0.012) / 0.05))
  // the feet, from the ankle's own foot on the ground
  const ft = o.hang ? 0 : smooth(0.2, 0.09, y) * r
  add(F('feet'), sx * (ax - ANKLE[0]) * ft, Math.min(y, 0.12) * ft, (z - ANKLE[2]) * ft)
}

/** The fields of every corner of a part. */
export function fieldsOf(p: ArrayLike<number>, o: Follow): Float32Array {
  const n = p.length / 3
  const out = new Float32Array(n * FIELDS.length * 3)
  for (let k = 0; k < n; k++) fieldsAt(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], o, out, k * FIELDS.length * 3)
  return out
}
/** How much of each field a shape is. */
export const amounts = (s: Shape): Float32Array => Float32Array.from(FIELDS, (f) => s[f] - MIDDLE[f])

/** Places moved by a shape. */
export function bend(p: ArrayLike<number>, fields: Float32Array, k: Float32Array, out: Float32Array) {
  const n = p.length / 3
  const live = [...k.keys()].filter((i) => Math.abs(k[i]) > 1e-5)
  const K = FIELDS.length * 3
  for (let v = 0; v < n; v++) {
    let [x, y, z] = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]
    for (const i of live) {
      const j = v * K + i * 3
      x += fields[j] * k[i]
      y += fields[j + 1] * k[i]
      z += fields[j + 2] * k[i]
    }
    out[v * 3] = x
    out[v * 3 + 1] = y
    out[v * 3 + 2] = z
  }
}

/** The skeleton of a shape. */
export function jointsOf(s: Shape): Record<Bone, V3> {
  const k = amounts(s)
  const out = {} as Record<Bone, V3>
  for (const b of BONES) {
    const p = body.joints[b]
    // (a joint is on its limb's own line: it goes where the line goes)
    const q = new Float32Array(3)
    bend(p, fieldsOf(p, { head: b === 'head' }), k, q)
    out[b] = [q[0], q[1], q[2]]
  }
  return out
}
export { body as baseBody, KNEE }
