// A closed way on the ground: a smooth loop through a few points (a centripetal Catmull-Rom curve, as the drive film's
// ways are: src/film/drive.ts), kept as points about a metre apart with the distance along it at each. Pure: the
// circuit's road, its gates, the run's rules and the scripted driver all ask it (./circuit.ts, ./run.ts, ./driver.ts).

export type Pt = readonly [number, number]

export interface Loop {
  xs: Float64Array
  zs: Float64Array
  /** the distance along the loop at each point (the first 0) */
  at: Float64Array
  /** once round */
  length: number
}

/** A point of the loop: where, and the way it runs there (radians about y, 0 along +z, as a vehicle's heading). */
export interface OnLoop {
  x: number
  z: number
  heading: number
}

const STEPS = 28

/** The loop through `points` (in order, the last joined to the first). */
export function loopOf(points: readonly Pt[]): Loop {
  const n = points.length
  const xs: number[] = []
  const zs: number[] = []
  const knot = (a: Pt, b: Pt) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]))
  for (let i = 0; i < n; i++) {
    const p0 = points[(i + n - 1) % n]
    const p1 = points[i]
    const p2 = points[(i + 1) % n]
    const p3 = points[(i + 2) % n]
    const t1 = knot(p0, p1)
    const t2 = t1 + knot(p1, p2)
    const t3 = t2 + knot(p2, p3)
    for (let k = 0; k < STEPS; k++) {
      const t = t1 + ((t2 - t1) * k) / STEPS
      const out = [0, 0]
      for (const c of [0, 1] as const) {
        const a1 = (p0[c] * (t1 - t)) / t1 + (p1[c] * t) / t1
        const a2 = (p1[c] * (t2 - t)) / (t2 - t1) + (p2[c] * (t - t1)) / (t2 - t1)
        const a3 = (p2[c] * (t3 - t)) / (t3 - t2) + (p3[c] * (t - t2)) / (t3 - t2)
        const b1 = (a1 * (t2 - t)) / t2 + (a2 * t) / t2
        const b2 = (a2 * (t3 - t)) / (t3 - t1) + (a3 * (t - t1)) / (t3 - t1)
        out[c] = (b1 * (t2 - t)) / (t2 - t1) + (b2 * (t - t1)) / (t2 - t1)
      }
      xs.push(out[0])
      zs.push(out[1])
    }
  }
  const at = new Float64Array(xs.length)
  let length = 0
  for (let i = 0; i < xs.length; i++) {
    at[i] = length
    const j = (i + 1) % xs.length
    length += Math.hypot(xs[j] - xs[i], zs[j] - zs[i])
  }
  return { xs: Float64Array.from(xs), zs: Float64Array.from(zs), at, length }
}

/** A distance along the loop, brought into once round. */
export const wrap = (loop: Loop, s: number) => ((s % loop.length) + loop.length) % loop.length

/** The point `s` metres along the loop (any `s`: it goes round). */
export function along(loop: Loop, s: number): OnLoop {
  const d = wrap(loop, s)
  const n = loop.xs.length
  // the last point at or before d
  let lo = 0
  let hi = n - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (loop.at[mid] <= d) lo = mid
    else hi = mid - 1
  }
  const j = (lo + 1) % n
  const span = (j === 0 ? loop.length : loop.at[j]) - loop.at[lo]
  const u = span > 0 ? (d - loop.at[lo]) / span : 0
  const dx = loop.xs[j] - loop.xs[lo]
  const dz = loop.zs[j] - loop.zs[lo]
  return { x: loop.xs[lo] + dx * u, z: loop.zs[lo] + dz * u, heading: Math.atan2(dx, dz) }
}

/** The loop's point nearest (x, z): how far along it is, and how far the point lies to its right (below 0: its left). */
export function nearest(loop: Loop, x: number, z: number): { s: number; off: number } {
  const n = loop.xs.length
  let best = Infinity
  let s = 0
  let off = 0
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const ax = loop.xs[i]
    const az = loop.zs[i]
    const dx = loop.xs[j] - ax
    const dz = loop.zs[j] - az
    const len2 = dx * dx + dz * dz || 1
    const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2))
    const px = ax + dx * u - x
    const pz = az + dz * u - z
    const d2 = px * px + pz * pz
    if (d2 < best) {
      best = d2
      const len = Math.sqrt(len2)
      s = loop.at[i] + len * u
      // the right of a way running along +z is −x (a heading turns from +z towards +x)
      off = ((x - ax) * -dz + (z - az) * dx) / len
    }
  }
  return { s: wrap(loop, s), off }
}

/** The tightest bend of the loop: its radius, m. */
export function tightest(loop: Loop): number {
  const n = loop.xs.length
  let least = Infinity
  // over a few points each side, so a point's own roughness does not count
  const k = 3
  for (let i = 0; i < n; i++) {
    const a = (i + n - k) % n
    const c = (i + k) % n
    const ax = loop.xs[i] - loop.xs[a]
    const az = loop.zs[i] - loop.zs[a]
    const bx = loop.xs[c] - loop.xs[i]
    const bz = loop.zs[c] - loop.zs[i]
    const cross = Math.abs(ax * bz - az * bx)
    const chord = Math.hypot(loop.xs[c] - loop.xs[a], loop.zs[c] - loop.zs[a])
    if (cross > 1e-9) least = Math.min(least, (Math.hypot(ax, az) * Math.hypot(bx, bz) * chord) / (2 * cross))
  }
  return least
}
