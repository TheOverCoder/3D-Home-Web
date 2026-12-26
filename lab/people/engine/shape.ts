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
  /** bent with the years: a way of standing, not a form (see `stand` in `poses.ts`) */
  stoop: number
}
export const FIELDS = ['head', 'legs', 'trunk', 'arms', 'shoulder', 'chest', 'waist', 'hip', 'bust', 'belly', 'limb', 'muscle', 'neck', 'hands', 'feet'] as const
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
  stoop: 0,
}

/** How a part follows the body: a thing of the head goes with the head alone; what hangs keeps the hips' width down to
 *  its hem and does not cling to a leg; what lies further out (`off`, metres) spans a hollow instead of following it. */
export type Follow = { head?: boolean; hang?: boolean; off?: number; /** from the head down over the shoulders: long hair, a scarf over the head */ drape?: boolean }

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
  const be = (y > 1.03 ? bell(ty, 1.03, 0.135) : bell(ty, 1.03, o.hang ? 0.2 : 0.1)) * r
  add(F('belly'), be * 0.03 * ux, 0, be * (0.092 * smooth(-0.03, 0.085, z) * bell(x, 0, 0.17) - 0.006 * smooth(0.02, -0.08, z)))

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
  }
  if (o.hang && y < 1) {
    const th = body.LEG(0.14)
    const w = r * smooth(1, 0.86, y)
    const l = Math.hypot(x / 0.15, z / 0.1) || 1e-6
    const q = (w * reach(l)) / l
    add(F('limb'), (x / 0.15) * q * th, 0, (z / 0.1) * q * th)
    add(F('muscle'), (x / 0.15) * q * th * 0.08, 0, (z / 0.1) * q * th * 0.08)
  }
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
