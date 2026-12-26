// Turns and places in flat arrays: a person is posed every frame, so nothing here makes an object.
// A turn is four numbers (x y z w) and a place three, each at an offset in its array.

export type Arr = Float64Array
export const arr = (n: number) => new Float64Array(n)

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const TAU = Math.PI * 2
/** An angle brought to −π…π. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU)
export const frac = (v: number) => v - Math.floor(v)
/** How much of a gap is closed in `dt` when half of it goes in `half` seconds (the same at any frame rate). */
export const closing = (half: number, dt: number) => 1 - Math.pow(2, -dt / Math.max(1e-4, half))

/** A slow wandering between −1 and 1, never the same twice and with no jump (`k` names the wanderer). */
export function drift(t: number, k: number): number {
  const i = Math.floor(t)
  const f = t - i
  const s = f * f * f * (f * (f * 6 - 15) + 10)
  return mix(spot(i, k), spot(i + 1, k), s)
}
const spot = (i: number, k: number) => {
  let h = Math.imul(i ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul((k * 7919) | 0, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h ^= h >>> 13
  return ((h >>> 0) / 4294967296) * 2 - 1
}

export function qSet(o: Arr, i: number, x: number, y: number, z: number, w: number) {
  o[i] = x
  o[i + 1] = y
  o[i + 2] = z
  o[i + 3] = w
}
export function qCopy(o: Arr, i: number, a: Arr, j: number) {
  o[i] = a[j]
  o[i + 1] = a[j + 1]
  o[i + 2] = a[j + 2]
  o[i + 3] = a[j + 3]
}
/** o = a · b (b first, then a). May write over either. */
export function qMul(o: Arr, i: number, a: Arr, j: number, b: Arr, k: number) {
  const ax = a[j]
  const ay = a[j + 1]
  const az = a[j + 2]
  const aw = a[j + 3]
  const bx = b[k]
  const by = b[k + 1]
  const bz = b[k + 2]
  const bw = b[k + 3]
  o[i] = aw * bx + ax * bw + ay * bz - az * by
  o[i + 1] = aw * by - ax * bz + ay * bw + az * bx
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw
  o[i + 3] = aw * bw - ax * bx - ay * by - az * bz
}
/** o = a⁻¹ · b */
export function qInvMul(o: Arr, i: number, a: Arr, j: number, b: Arr, k: number) {
  const ax = -a[j]
  const ay = -a[j + 1]
  const az = -a[j + 2]
  const aw = a[j + 3]
  const bx = b[k]
  const by = b[k + 1]
  const bz = b[k + 2]
  const bw = b[k + 3]
  o[i] = aw * bx + ax * bw + ay * bz - az * by
  o[i + 1] = aw * by - ax * bz + ay * bw + az * bx
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw
  o[i + 3] = aw * bw - ax * bx - ay * by - az * bz
}
/** o = a · b⁻¹ */
export function qMulInv(o: Arr, i: number, a: Arr, j: number, b: Arr, k: number) {
  const ax = a[j]
  const ay = a[j + 1]
  const az = a[j + 2]
  const aw = a[j + 3]
  const bx = -b[k]
  const by = -b[k + 1]
  const bz = -b[k + 2]
  const bw = b[k + 3]
  o[i] = aw * bx + ax * bw + ay * bz - az * by
  o[i + 1] = aw * by - ax * bz + ay * bw + az * bx
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw
  o[i + 3] = aw * bw - ax * bx - ay * by - az * bz
}
const T = arr(8)
/** o = o turned further, in its own axes: about x, y or z (axis 0, 1, 2). */
export function qTurn(o: Arr, i: number, axis: 0 | 1 | 2, by: number) {
  const s = Math.sin(by / 2)
  qSet(T, 0, axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(by / 2))
  qMul(o, i, o, i, T, 0)
}
/** Pitch, yaw and roll as people think of them: turned, then bent forward, then tipped to a side. */
export function qBody(o: Arr, i: number, pitch: number, yaw: number, roll: number) {
  const cx = Math.cos(pitch / 2)
  const sx = Math.sin(pitch / 2)
  const cy = Math.cos(yaw / 2)
  const sy = Math.sin(yaw / 2)
  const cz = Math.cos(roll / 2)
  const sz = Math.sin(roll / 2)
  o[i] = sx * cy * cz + cx * sy * sz
  o[i + 1] = cx * sy * cz - sx * cy * sz
  o[i + 2] = cx * cy * sz - sx * sy * cz
  o[i + 3] = cx * cy * cz + sx * sy * sz
}
export function qUnit(o: Arr, i: number) {
  const l = Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3])
  if (!(l > 1e-9)) return qSet(o, i, 0, 0, 0, 1)
  o[i] /= l
  o[i + 1] /= l
  o[i + 2] /= l
  o[i + 3] /= l
}
/** From a towards b by t, the short way (near enough to an even turn at the steps used here). */
export function qMix(o: Arr, i: number, a: Arr, j: number, b: Arr, k: number, t: number) {
  const d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3]
  // (a small mend to the straight line between them, so wide turns do not rush in their middle)
  const ad = Math.abs(d)
  const m = t + t * (t - 0.5) * (t - 1) * (0.931872 + ad * (-1.25654 + ad * 0.331442)) * 2.05
  const s = d < 0 ? -m : m
  const r = 1 - m
  o[i] = a[j] * r + b[k] * s
  o[i + 1] = a[j + 1] * r + b[k + 1] * s
  o[i + 2] = a[j + 2] * r + b[k + 2] * s
  o[i + 3] = a[j + 3] * r + b[k + 3] * s
  qUnit(o, i)
}
/** The turn as an axis times an angle, and back. */
export function qLog(o: Arr, i: number, a: Arr, j: number) {
  const s = a[j + 3] < 0 ? -1 : 1
  const l = Math.hypot(a[j], a[j + 1], a[j + 2])
  const k = l < 1e-9 ? 2 * s : (2 * Math.atan2(l, a[j + 3] * s) * s) / l
  o[i] = a[j] * k
  o[i + 1] = a[j + 1] * k
  o[i + 2] = a[j + 2] * k
}
export function qExp(o: Arr, i: number, x: number, y: number, z: number) {
  const l = Math.hypot(x, y, z)
  const k = l < 1e-9 ? 0.5 : Math.sin(l / 2) / l
  qSet(o, i, x * k, y * k, z * k, Math.cos(l / 2))
}
/** How far it turns (radians). */
export const qAngle = (a: Arr, j: number) => 2 * Math.atan2(Math.hypot(a[j], a[j + 1], a[j + 2]), Math.abs(a[j + 3]))

/** o = v turned by q */
export function vTurn(o: Arr, i: number, q: Arr, j: number, x: number, y: number, z: number) {
  const qx = q[j]
  const qy = q[j + 1]
  const qz = q[j + 2]
  const qw = q[j + 3]
  const tx = 2 * (qy * z - qz * y)
  const ty = 2 * (qz * x - qx * z)
  const tz = 2 * (qx * y - qy * x)
  o[i] = x + qw * tx + qy * tz - qz * ty
  o[i + 1] = y + qw * ty + qz * tx - qx * tz
  o[i + 2] = z + qw * tz + qx * ty - qy * tx
}
/** o = v turned back by q */
export function vBack(o: Arr, i: number, q: Arr, j: number, x: number, y: number, z: number) {
  const qx = -q[j]
  const qy = -q[j + 1]
  const qz = -q[j + 2]
  const qw = q[j + 3]
  const tx = 2 * (qy * z - qz * y)
  const ty = 2 * (qz * x - qx * z)
  const tz = 2 * (qx * y - qy * x)
  o[i] = x + qw * tx + qy * tz - qz * ty
  o[i + 1] = y + qw * ty + qz * tx - qx * tz
  o[i + 2] = z + qw * tz + qx * ty - qy * tx
}
export function vUnit(o: Arr, i: number, or = 1) {
  const l = Math.hypot(o[i], o[i + 1], o[i + 2])
  if (!(l > 1e-9)) {
    o[i] = 0
    o[i + 1] = or
    o[i + 2] = 0
    return 0
  }
  o[i] /= l
  o[i + 1] /= l
  o[i + 2] /= l
  return l
}
const M = arr(18)
/** The turn whose x axis goes to `a` and y axis to `b` (made square: `a` is kept, `b` leans to it). */
export function qAxes(o: Arr, i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const la = Math.hypot(ax, ay, az) || 1
  ax /= la
  ay /= la
  az /= la
  const d = ax * bx + ay * by + az * bz
  bx -= ax * d
  by -= ay * d
  bz -= az * d
  const lb = Math.hypot(bx, by, bz) || 1
  bx /= lb
  by /= lb
  bz /= lb
  const cx = ay * bz - az * by
  const cy = az * bx - ax * bz
  const cz = ax * by - ay * bx
  const t = ax + by + cz
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2
    qSet(o, i, (bz - cy) / s, (cx - az) / s, (ay - bx) / s, s / 4)
  } else if (ax > by && ax > cz) {
    const s = Math.sqrt(1 + ax - by - cz) * 2
    qSet(o, i, s / 4, (bx + ay) / s, (cx + az) / s, (bz - cy) / s)
  } else if (by > cz) {
    const s = Math.sqrt(1 + by - ax - cz) * 2
    qSet(o, i, (bx + ay) / s, s / 4, (cy + bz) / s, (cx - az) / s)
  } else {
    const s = Math.sqrt(1 + cz - ax - by) * 2
    qSet(o, i, (cx + az) / s, (cy + bz) / s, s / 4, (ay - bx) / s)
  }
}
/** The turn that takes one pair of directions to another: `a`→`A` exactly, `b` as near to `B` as it can. (a, b, A, B are
 *  offsets of three numbers each in one array.) */
export function qPair(o: Arr, i: number, v: Arr, a: number, b: number, A: number, B: number) {
  qAxes(M, 0, v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2])
  qAxes(M, 4, v[A], v[A + 1], v[A + 2], v[B], v[B + 1], v[B + 2])
  qMulInv(o, i, M, 4, M, 0)
}
/** A turn as its twist about the y axis (returned, radians) and what is left (o = swing, with q = swing · twist). */
export function qTwistY(o: Arr, i: number, q: Arr, j: number): number {
  const a = 2 * Math.atan2(q[j + 1], q[j + 3])
  const t = wrap(a)
  const s = Math.sin(t / 2)
  qSet(T, 4, 0, s, 0, Math.cos(t / 2))
  qMulInv(o, i, q, j, T, 4)
  return t
}
