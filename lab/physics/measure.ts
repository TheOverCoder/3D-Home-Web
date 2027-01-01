import type { Cage } from '../people/engine/cage'

// How the cloth lies, measured on all of its face and not at its points: for the claims, never for the engine.

/** out of a solid's skin (from, along, 1/length², its round at each end), metres; less than nothing: in it */
function out(x: number, y: number, z: number, c: ArrayLike<number>, k: number) {
  const [px, py, pz] = [x - c[k], y - c[k + 1], z - c[k + 2]]
  const t = Math.min(1, Math.max(0, (px * c[k + 3] + py * c[k + 4] + pz * c[k + 5]) * c[k + 6]))
  return Math.hypot(px - c[k + 3] * t, py - c[k + 4] * t, pz - c[k + 5] * t) - c[k + 7] - c[k + 8] * t
}
/** numbers of one solid */
const W = 9
const FINE = 8
/** How deep the cloth's face is in any of these solids, millimetres of a middle body. */
export function deepIn(c: Cage, solids: ArrayLike<number>, n = solids.length / W): number {
  const { x, cell } = c
  let deep = 0
  for (let o = 0; o < cell.length; o += 4)
    for (let a = 0; a <= FINE; a++)
      for (let b = 0; b <= FINE; b++) {
        const [s, t] = [a / FINE, b / FINE]
        const [p, q, r] = [0, 1, 2].map((e) => (1 - s) * (1 - t) * x[cell[o] + e] + s * (1 - t) * x[cell[o + 1] + e] + (1 - s) * t * x[cell[o + 2] + e] + s * t * x[cell[o + 3] + e])
        for (let k = 0; k < n; k++) deep = Math.max(deep, -out(p, q, r, solids, k * W))
      }
  return deep * 1000
}
/** the four solids of the legs, without the hips */
export const LEGS = 4
