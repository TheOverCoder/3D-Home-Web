import { ellipsoid, merge, rgb, smoothstep, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { around, box, cuboid } from '../boxes'
import { mix, type Structure } from '../structures'
import { tone } from '../wildsKit'

// Esther's piece of the farm's decoration, given with the last of her wishes (src/farm/village/esther.ts): the table of
// the village's feast, laid.

const SUN = rgb(0xe9ad33)
const WHITE = rgb(0xf1ead9)
const WOOD = rgb(0x9a6a40)
const COPPER = rgb(0xcf7440)

/** A trestle table under a yellow and white cloth, 1.9 m long along x and 0.75 m high, a bench on either side; the soup
 *  pot in its middle, bread, a pie and a jug of flowers round it. Within 1 × 0.78 m of its middle; 1.2 m high. */
export function feastTable(): Structure<'wood' | 'fare'> {
  const wood: Shape[] = []
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: V3) => cuboid(box(x0, x1, y0, y1, z0, z1), { color })
  for (const s of [-1, 1]) {
    // a trestle: two legs crossed
    for (const t of [-1, 1]) wood.push(cuboid(around(0, 0, 0, 0.035, 0.39, 0.04), { color: t > 0 ? WOOD : tone(WOOD, 0.85) }).place([s * 0.72 + t * 0.03, 0.338, 0], [t * 0.62, 0, 0]))
    // a bench
    wood.push(slab(-0.9, 0.9, 0.4, 0.45, s * 0.63 - 0.14, s * 0.63 + 0.14, tone(WOOD, 1.15)))
    for (const x of [-0.7, 0.7]) wood.push(slab(x - 0.03, x + 0.03, 0, 0.41, s * 0.63 - 0.11, s * 0.63 + 0.11, WOOD))
  }
  wood.push(slab(-0.72, 0.72, 0.3, 0.36, -0.03, 0.03, tone(WOOD, 0.8)))
  // the cloth over the table, falling a hand's width all round, three yellow stripes across it
  const fare: Shape[] = [slab(-0.97, 0.97, 0.58, 0.75, -0.4, 0.4, WHITE)]
  for (const x of [-0.78, 0, 0.78]) fare.push(slab(x - 0.13, x + 0.13, 0.576, 0.755, -0.406, 0.406, SUN))
  // the soup
  const top = 0.75
  fare.push(spin([[0.15, 0], [0.19, 0.05], [0.19, 0.24], [0.215, 0.26], [0.17, 0.26], [0, 0.22]], 9, { paint: (i) => (i < 2 ? COPPER : i < 4 ? tone(COPPER, 1.25) : rgb(0xe07a2c)) }).place([0, top, 0])) // prettier-ignore
  for (const s of [-1, 1]) fare.push(cuboid(around(s * 0.21, top + 0.19, 0, 0.035, 0.014, 0.05), { color: rgb(0xe0ad4a) }))
  fare.push(cuboid(around(0, 0, 0, 0.014, 0.17, 0.014), { color: WOOD }).place([0.12, top + 0.3, -0.05], [-0.2, 0, -0.35]))
  // two loaves, a pie with its crust, a jug of flowers
  for (const [x, z, turn] of [
    [-0.42, 0.12, 0.4],
    [-0.45, -0.16, -0.2],
  ]) {
    const loaf = tube([[-0.16, 0, 0], [-0.1, 0, 0], [0.1, 0, 0], [0.16, 0, 0]], [0.04, 0.08, 0.08, 0.04], { seg: 6, steps: 1, caps: [true, true] }) // prettier-ignore
    loaf.paint((_x, y) => mix(rgb(0xe3b072), rgb(0xb06c2e), smoothstep(-0.02, 0.05, y)), 0)
    fare.push(loaf.place([x, top + 0.06, z], [0, turn, 0]))
  }
  fare.push(spin([[0.13, 0], [0.17, 0.06], [0.14, 0.085], [0, 0.1]], 8, { paint: (i) => (i < 1 ? WHITE : i < 2 ? rgb(0xc9853f) : rgb(0xb93a35)) }).place([0.43, top, 0.14])) // prettier-ignore
  fare.push(spin([[0.05, 0], [0.085, 0.09], [0.045, 0.17], [0.06, 0.21], [0, 0.18]], 6, { paint: (i) => (i < 2 ? rgb(0x4f7f96) : WHITE) }).place([0.45, top, -0.18])) // prettier-ignore
  for (const [x, y, z, c] of [[-0.05, 0.27, 0.02, 0xf2c53d], [0.055, 0.28, 0.03, 0xd4432f], [0, 0.285, -0.015, 0xf1ead9], [0.01, 0.24, 0.05, 0x5d8a45]]) fare.push(ellipsoid(0.055, 0.05, 0.055, 6, 2).fill(rgb(c), 0).place([0.45 + x, top + y, -0.18 + z])) // prettier-ignore
  // a plate at each corner
  for (const x of [-0.76, 0.76]) for (const z of [-0.25, 0.25]) fare.push(spin([[0.07, 0], [0.11, 0.022], [0, 0.012]], 6, { paint: (i) => (i === 1 ? rgb(0x4f7f96) : WHITE) }).place([x, top + 0.004, z])) // prettier-ignore
  return {
    wood: { shape: merge(...wood), material: { roughness: 0.85, detail: { scale: 18, bump: 0.006, shade: 0.12 } } },
    fare: { shape: merge(...fare), material: { roughness: 0.75 } },
  }
}
