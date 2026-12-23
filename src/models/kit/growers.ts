import { Color, Vector3 } from 'three'

// What the growers share (src/models/plants.ts and a crop's own folder in src/content): colours turning as a plant ripens,
// growth easing in and out, a plant's own chance, and hanging a fruit from its stalk.

export const color = new Color()

export const size = new Vector3()

export const mixHex = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, t))
  const ar = (a >> 16) & 255
  const ag = (a >> 8) & 255
  const ab = a & 255
  const br = (b >> 16) & 255
  const bg = (b >> 8) & 255
  const bb = b & 255
  return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k)
}

export const easeOut = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3)

export const smooth = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Deterministic 0..1 per plant and part, so plants keep their shape from one frame to the next. */
export const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Where to put a fruit so the end of its own stalk (`end`, in its units) is at `at` on the plant, the fruit
 *  turned by rx and then ry (as Parts.put turns it) and scaled by `size`. */
export function hang(at: [number, number, number], end: readonly number[], rx: number, ry: number, size: number): [number, number, number] {
  const vx = end[0] * size
  const vy = end[1] * size
  const vz = end[2] * size
  const uy = vy * Math.cos(rx) - vz * Math.sin(rx)
  const uz = vy * Math.sin(rx) + vz * Math.cos(rx)
  const wx = vx * Math.cos(ry) + uz * Math.sin(ry)
  const wz = -vx * Math.sin(ry) + uz * Math.cos(ry)
  return [at[0] - wx, at[1] - uy, at[2] - wz]
}

export const LEAF = 0x5f9a45
export const LEAF_DARK = 0x4a7d36

export const c = (hex: number) => color.setHex(hex)
