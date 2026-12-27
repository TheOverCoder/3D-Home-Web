import type { Shape, V3 } from '../../../src/lib/sculpt'
import { ball, cross, pipe, unit } from '../nature/kit'
import { dark, face, mix, WHITE } from './mesh'

// The small animals that sit about: a bird, a cat, a hen. A few dozen triangles each, for a sill, a ridge, a rim.

type Turn = (x: number, y: number, z: number) => V3
/** From the animal's own place (its nose to +z) to where it sits. */
const seat = (p: V3, turn: number, k: number): Turn => {
  const [c, s] = [Math.cos(turn) * k, Math.sin(turn) * k]
  return (x, y, z) => [p[0] + x * c + z * s, p[1] + y * k, p[2] + z * c - x * s]
}
const lump = (s: Shape, t: Turn, turn: number, at: V3, r: V3, c: V3, seg = 7, rings = 4) => {
  // (a ball made in its own place, then turned with the animal)
  const b = ball([0, 0, 0], r, c, seg, rings)
  s.add(b.place(t(...at), [0, turn, 0]))
}
const tri = (s: Shape, a: V3, b: V3, c: V3, col: V3) => {
  // a thin closed kite: seen from both sides
  const n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]))
  const o = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3 - n[q] * 0.012) as V3
  face(s, [a, b, c], col, 0)
  face(s, [b, a, o], dark(col, 0.7), 0)
  face(s, [c, b, o], dark(col, 0.7), 0)
  face(s, [a, c, o], dark(col, 0.7), 0)
}
export const FEATHERS: V3[] = [[0.12, 0.27, 0.5], [0.5, 0.13, 0.06], [0.32, 0.2, 0.11], [0.62, 0.42, 0.08], [0.25, 0.27, 0.3], [0.82, 0.78, 0.7]] // prettier-ignore
/** A small round bird. Its feet at `p`, its beak the way it is turned (`near` false: without what is only seen from close by). */
export function bird(s: Shape, p: V3, turn: number, c: V3, k = 1, near = true) {
  const t = seat(p, turn, k)
  const pale = mix(c, WHITE, 0.55)
  lump(s, t, turn, [0, 0.062, 0], [0.048 * k, 0.05 * k, 0.066 * k], c, near ? 7 : 6, near ? 4 : 3)
  lump(s, t, turn, [0, 0.052, 0.022], [0.042 * k, 0.042 * k, 0.05 * k], pale, near ? 6 : 5, near ? 3 : 2)
  lump(s, t, turn, [0, 0.118, 0.045], [0.036 * k, 0.035 * k, 0.036 * k], c, 6, near ? 4 : 3)
  tri(s, t(-0.012, 0.115, 0.0725), t(0.012, 0.115, 0.0725), t(0, 0.11, 0.108), [0.75, 0.38, 0.05])
  if (near) for (const m of [-1, 1]) lump(s, t, turn, [m * 0.024, 0.126, 0.068], [0.007 * k, 0.007 * k, 0.007 * k], [0.01, 0.01, 0.01], 4, 2)
  tri(s, t(0.018, 0.064, -0.0445), t(-0.018, 0.064, -0.0445), t(0, 0.085, -0.135), dark(c, 0.7))
  for (const m of [-1, 1]) tri(s, t(m * 0.043, 0.085, 0.016), t(m * 0.046, 0.045, 0.0), t(m * 0.03, 0.06, -0.085), dark(c, 0.75))
  s.add(pipe([t(-0.018, -0.004, 0.012), t(-0.012, 0.03, 0.008)], [0.004, 0.005], { seg: 3, ends: ['flat', 'open'], colour: () => [0.5, 0.25, 0.06] }))
  s.add(pipe([t(0.018, -0.004, 0.012), t(0.012, 0.03, 0.008)], [0.004, 0.005], { seg: 3, ends: ['flat', 'open'], colour: () => [0.5, 0.25, 0.06] }))
}
export const FURS: [V3, V3][] = [
  [
    [0.62, 0.28, 0.08],
    [0.85, 0.72, 0.55],
  ],
  [
    [0.03, 0.03, 0.035],
    [0.05, 0.05, 0.055],
  ],
  [
    [0.3, 0.29, 0.28],
    [0.75, 0.72, 0.68],
  ],
  [
    [0.82, 0.77, 0.68],
    [0.85, 0.82, 0.76],
  ],
  [
    [0.26, 0.17, 0.1],
    [0.68, 0.55, 0.4],
  ],
]
/** A cat that sits, its tail round it (`near` false: without its paws' and its face's small things). */
export function cat(s: Shape, p: V3, turn: number, [c, pale]: [V3, V3], k = 1, near = true) {
  const t = seat(p, turn, k)
  s.add(pipe([t(0, -0.002, -0.04), t(0, 0.07, -0.045), t(0, 0.17, -0.005), t(0, 0.262, 0.034)], [0.085, 0.095, 0.066, 0.045].map((r) => r * k), { seg: near ? 8 : 7, ends: ['flat', 'open'], colour: (_, i) => dark(c, 0.8 + i * 0.09), cut: () => c })) // prettier-ignore
  lump(s, t, turn, [0, 0.15, 0.045], [0.042 * k, 0.07 * k, 0.035 * k], pale, near ? 6 : 5, near ? 4 : 3)
  for (const m of [-1, 1]) {
    s.add(pipe([t(m * 0.026, 0.135, 0.034), t(m * 0.032, 0.012, 0.075)], [0.022 * k, 0.019 * k], { seg: 5, ends: ['flat', 'flat'], colour: () => c, cut: () => c }))
    if (near) lump(s, t, turn, [m * 0.032, 0.013, 0.088], [0.021 * k, 0.014 * k, 0.027 * k], pale, 5, 3)
    tri(s, t(m * 0.018, 0.335, 0.045), t(m * 0.058, 0.32, 0.045), t(m * 0.05, 0.392, 0.04), dark(c, 0.9))
    lump(s, t, turn, [m * 0.024, 0.3, 0.098], [0.009 * k, 0.012 * k, 0.006 * k], [0.35, 0.5, 0.08], near ? 5 : 4, near ? 3 : 2)
  }
  lump(s, t, turn, [0, 0.29, 0.05], [0.064 * k, 0.054 * k, 0.056 * k], c, near ? 8 : 6, near ? 5 : 4)
  lump(s, t, turn, [0, 0.273, 0.098], [0.026 * k, 0.019 * k, 0.018 * k], pale, 6, 3)
  if (near) lump(s, t, turn, [0, 0.283, 0.115], [0.008 * k, 0.006 * k, 0.006 * k], [0.5, 0.18, 0.16], 4, 2)
  s.add(pipe([t(0.04, 0.03, -0.11), t(0.12, 0.022, -0.05), t(0.125, 0.02, 0.05), t(0.07, 0.018, 0.12)], [0.026, 0.022, 0.02, 0.014].map((r) => r * k), { seg: 5, ends: ['flat', 'flat'], colour: () => dark(c, 0.92), cut: () => c })) // prettier-ignore
}
/** A hen, sitting or standing. */
export function hen(s: Shape, p: V3, turn: number, c: V3, sits = false) {
  const t = seat(p, turn, 1)
  const h = sits ? 0.1 : 0.2
  lump(s, t, turn, [0, h, 0], [0.105, 0.1, 0.15], c, 8, 5)
  s.add(pipe([t(0, h + 0.04, 0.08), t(0, h + 0.14, 0.13), t(0, h + 0.21, 0.135)], [0.07, 0.045, 0.034], { seg: 6, ends: ['open', 'open'], colour: () => dark(c, 1.08) })) // prettier-ignore
  lump(s, t, turn, [0, h + 0.22, 0.14], [0.036, 0.038, 0.042], dark(c, 1.1), 6, 4)
  tri(s, t(-0.014, h + 0.218, 0.172), t(0.014, h + 0.218, 0.172), t(0, h + 0.208, 0.215), [0.75, 0.4, 0.05])
  for (const [y, z] of [[0.262, 0.165], [0.272, 0.14], [0.262, 0.115]]) lump(s, t, turn, [0, h + y, z], [0.008, 0.02, 0.016], [0.6, 0.03, 0.02], 4, 3) // prettier-ignore
  lump(s, t, turn, [0, h + 0.175, 0.176], [0.01, 0.022, 0.01], [0.6, 0.03, 0.02], 4, 3)
  for (const m of [-1, 1]) {
    lump(s, t, turn, [m * 0.03, h + 0.232, 0.158], [0.007, 0.008, 0.008], [0.01, 0.01, 0.01], 4, 2)
    lump(s, t, turn, [m * 0.09, h + 0.015, -0.015], [0.024, 0.06, 0.1], dark(c, 0.8), 6, 3)
    if (!sits) s.add(pipe([t(m * 0.04, h - 0.07, 0.01), t(m * 0.042, 0, 0.015)], [0.01, 0.01], { seg: 4, ends: ['open', 'flat'], colour: () => [0.65, 0.36, 0.05] }))
    if (!sits) tri(s, t(m * 0.042 - 0.03, 0.012, 0.06), t(m * 0.042 + 0.03, 0.012, 0.06), t(m * 0.042, 0.012, -0.01), [0.65, 0.36, 0.05])
  }
  for (let k = -1; k <= 1; k++) tri(s, t(k * 0.02 - 0.02, h + 0.02, -0.1), t(k * 0.02 + 0.02, h + 0.02, -0.1), t(k * 0.035, h + 0.17 - Math.abs(k) * 0.03, -0.2), dark(c, 0.72))
}
