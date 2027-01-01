import { HELD, RW, type Cage } from '../people/engine/cage'

// How the cloth lies, measured on all of its face and not at its points: for the claims, never for the engine.

/** out of a solid's skin (from, along, 1/length², its round at each end), metres; less than nothing: in it */
function out(x: number, y: number, z: number, c: ArrayLike<number>, k: number) {
  const [px, py, pz] = [x - c[k], y - c[k + 1], z - c[k + 2]]
  const t = Math.min(1, Math.max(0, (px * c[k + 3] + py * c[k + 4] + pz * c[k + 5]) * c[k + 6]))
  return Math.hypot(px - c[k + 3] * t, py - c[k + 4] * t, pz - c[k + 5] * t) - c[k + 7] - c[k + 8] * t
}
/** numbers of one solid, and of one that is flat (../people/engine/cage.ts) */
const W = 9
const FINE = 8
/** How deep the cloth's face is in any of these solids, millimetres of a middle body. */
export const deepIn = (c: Cage, solids: ArrayLike<number>, n = solids.length / W) =>
  Math.max(
    0,
    // (under a thigh that is sat on, flesh is flat: there cloth lies on the seat, and in no one)
    deepest(c, n, (x, y, z, k) => out(x, y, z, solids, k * W) * (y < solids[k * W + 1] ? 1 - c.sat(x, y, z) : 1)),
  )
/** out of a flat one: as out of a rod, aside by no more than half its width */
function flat(x: number, y: number, z: number, c: ArrayLike<number>, o: number) {
  const w = c[o + 12]
  const s = Math.max(-w, Math.min(w, (x - c[o]) * c[o + 9] + (y - c[o + 1]) * c[o + 10] + (z - c[o + 2]) * c[o + 11]))
  return out(x - s * c[o + 9], y - s * c[o + 10], z - s * c[o + 11], c, o)
}
/** The same for hands (`Cage.pressing`); less than nothing: how far the cloth is from them. */
export const deepInHands = (c: Cage, hands: ArrayLike<number>) => deepest(c, hands.length / RW, (x, y, z, k) => flat(x, y, z, hands, k * RW))
/** How far the worst of a hand's two pieces, its palm and its fingers, is from the cloth under it, millimetres (each arm has
 *  three solids, the first of them the forearm). */
export const handFloats = (c: Cage, arm: ArrayLike<number>) => Math.max(...[1, 2].map((k) => -deepInHands(c, Array.from(arm).slice(k * RW, (k + 1) * RW))))
/** How far hands stay from the legs, millimetres (less than nothing: in them). */
export function handsOff(c: Cage, hands: ArrayLike<number>): number {
  let near = 9
  for (let o = 0; o < hands.length; o += RW)
    for (const e of [0, 0.5, 1])
      for (const s of [-1, 0, 1]) {
        const [x, y, z] = [0, 1, 2].map((t) => hands[o + t] + hands[o + 3 + t] * e + hands[o + 9 + t] * hands[o + 12] * s)
        for (let k = 0; k < LEGS; k++) near = Math.min(near, out(x, y, z, c.solids, k * W) - hands[o + 7])
      }
  return near * 1000
}
function deepest(c: Cage, n: number, off: (x: number, y: number, z: number, k: number) => number): number {
  const { x, cell } = c
  let deep = -9
  for (let o = 0; o < cell.length; o += 4)
    for (let a = 0; a <= FINE; a++)
      // (from the last row that goes with the hips' own skin: half way down to the first that hangs)
      for (let b = cell[o] < c.cols * HELD * 3 ? FINE / 2 : 0; b <= FINE; b++) {
        const [s, t] = [a / FINE, b / FINE]
        const [p, q, r] = [0, 1, 2].map((e) => (1 - s) * (1 - t) * x[cell[o] + e] + s * (1 - t) * x[cell[o + 1] + e] + (1 - s) * t * x[cell[o + 2] + e] + s * t * x[cell[o + 3] + e])
        for (let k = 0; k < n; k++) deep = Math.max(deep, -off(p, q, r, k))
      }
  return deep * 1000
}
/** the four solids of the legs, without the hips */
export const LEGS = 4
