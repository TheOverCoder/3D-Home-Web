import { merge, rgb, Shape, tube, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import type { Structure } from '../structures'
import { block, extrude, tone } from '../wildsKit'

// Shimon's piece for the farm, given with his last wish and never sold: a swing seat for two under a little shingled roof,
// the small sister of the one he builds for the village's square. (A model of it stands on his table: ../rooms/shimon.ts.)

const GREEN = rgb(0x4f7a52)
const BEECH = rgb(0xdcb67e)
const SHINGLE = rgb(0xa9744a)
const ROPE = rgb(0xe6d6b0)
const CREAM = rgb(0xf0e6cc)

/** A squared timber from `a` up to `b`, `w` and `d` thick (x and z), its ends level. */
export function timber(a: V3, b: V3, w: number, d: number, color: V3): Shape {
  const tall = b[1] - a[1]
  return cuboid(box(-w / 2, w / 2, 0, tall, -d / 2, d / 2), { color }).warp((x, y, z) => [a[0] + x + ((b[0] - a[0]) * y) / tall, a[1] + y, a[2] + z + ((b[2] - a[2]) * y) / tall])
}

/** The garden swing: 2.2 m along x, 1.24 m deep, 2.25 m high, its seat facing +z. `frame`: what a paint would cover. */
export function gardenSwing(): Structure<'frame' | 'wood'> {
  const frame: Shape[] = []
  const wood: Shape[] = []
  const plain = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: V3) => cuboid(box(x0, x1, y0, y1, z0, z1), { color })

  // two pairs of legs leaning together, a rail across each, the beam on top, a brace in each corner of it
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) frame.push(timber([s * 0.95, 0, t * 0.56], [s * 0.95, 1.95, t * 0.05], 0.09, 0.09, tone(GREEN, t > 0 ? 1.06 : 0.92)))
    frame.push(plain(s * 0.95 - 0.03, s * 0.95 + 0.03, 0.38, 0.46, -0.47, 0.47, tone(GREEN, 0.86)))
    frame.push(timber([s * 0.93, 1.5, 0], [s * 0.62, 1.86, 0], 0.09, 0.06, tone(GREEN, 0.9)))
  }
  frame.push(plain(-1.02, 1.02, 1.84, 1.95, -0.055, 0.055, GREEN))
  // a gable at each end, closed with a board, and the beam's own ends out past them
  for (const s of [-1, 1]) frame.push(extrude([[-0.56, 1.82], [0.56, 1.82], [0, 2.15]], -0.02, 0.02).fill(tone(GREEN, 1.1), 0).place([s * 0.95, 0, 0], [0, Math.PI / 2, 0])) // prettier-ignore
  // the roof over the beam: three courses of shingles a side, each lapping the one under it, and a ridge
  for (const turn of [0, Math.PI])
    for (let k = 0; k < 3; k++) {
      const [y0, z0] = [1.8 + k * 0.125, 0.6 - k * 0.2]
      const w = 1.1 - k * 0.012
      const course = cuboid(box(-w, w, 0, 0.045, 0, 0.25), { color: tone(SHINGLE, [0.84, 1, 1.14][k]) }).warp((x, y, z) => [x, y0 + y + z * 0.56, z - z0])
      wood.push(course.place([0, 0, 0], [0, turn, 0]))
    }
  wood.push(plain(-1.13, 1.13, 2.17, 2.25, -0.06, 0.06, tone(SHINGLE, 0.72)))

  // the seat: slats, a back of upright slats in a soft arch, an arm at each end on its post
  for (let k = 0; k < 3; k++) wood.push(plain(-0.68, 0.68, 0.46, 0.5, -0.2 + k * 0.15, -0.07 + k * 0.15, tone(BEECH, k % 2 ? 0.92 : 1)))
  for (const x of [-0.6, 0.6]) wood.push(plain(x - 0.03, x + 0.03, 0.4, 0.465, -0.24, 0.24, tone(BEECH, 0.72)))
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) * 0.2
    const top = 1.06 - 0.02 * (k - 3) ** 2
    wood.push(timber([x, 0.43, -0.23], [x, top, -0.34], 0.13, 0.03, tone(BEECH, k % 2 ? 0.9 : 1.02)))
  }
  wood.push(plain(-0.7, 0.7, 0.74, 0.8, -0.3, -0.255, tone(BEECH, 0.78)))
  for (const s of [-1, 1]) {
    wood.push(plain(s * 0.68 - 0.04, s * 0.68 + 0.04, 0.72, 0.76, -0.3, 0.25, tone(BEECH, 1.05)), plain(s * 0.66 - 0.025, s * 0.66 + 0.025, 0.42, 0.73, 0.16, 0.21, tone(BEECH, 0.85)))
    // the ropes, from the beam to the arm's two ends
    for (const z of [-0.24, 0.2]) wood.push(tube([[s * 0.68, 0.74, z], [s * 0.68, 1.88, z * 0.16]], 0.02, { seg: 4, steps: 1 }).fill(ROPE, 0)) // prettier-ignore
  }
  // a long cushion, and a small one in a corner of it
  wood.push(block(0.6, 0.04, 0.19, 0.03).place([0, 0.535, 0.01]).fill(CREAM, 0))
  wood.push(block(0.15, 0.13, 0.05, 0.04).place([-0.4, 0.69, -0.14], [-0.25, 0, 0.12]).fill(tone(GREEN, 1.25), 0))
  return {
    frame: { shape: merge(...frame), material: { roughness: 0.7 } },
    wood: { shape: merge(...wood), material: { roughness: 0.8 } },
  }
}
