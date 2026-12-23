import { CatmullRomCurve3, Vector3 } from 'three'
import { loft, merge, rgb, squircle, tube, type Ring, type Shape, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import type { PictureView } from '../types'

const BERRY = rgb(0xc8344c)
const HONEY = rgb(0xf4bd52)

/** How it lies: one end at the front, once round, over itself, the other end at the front. */
const WAY: V3[] = [
  [-0.088, 0.02, 0.16],
  [-0.045, 0.02, 0.095],
  [0.035, 0.021, 0.035],
  [0.088, 0.022, -0.045],
  [0.05, 0.022, -0.12],
  [-0.05, 0.022, -0.12],
  [-0.088, 0.03, -0.045],
  [-0.035, 0.058, 0.035],
  [0.045, 0.034, 0.095],
  [0.088, 0.02, 0.16],
]
const STRIPES = 9
const RINGS = 60

/** A knitted scarf laid in a loop, its two ends side by side in front: broad stripes across it, a fringe at each end. */
export const make = () => {
  const way = new CatmullRomCurve3(WAY.map((p) => new Vector3(...p)))
  const points = way.getSpacedPoints(RINGS)
  const rings = points.map((p): Ring => ({ c: [p.x, p.y, p.z], rx: 0.044, ry: 0.02 }))
  const SEG = 14
  const band = loft(rings, { seg: SEG, steps: 1, up: [0, 1, 0], shape: (a) => squircle(a, 3), caps: [true, true] }).fill(BERRY, 0)
  // the stripes: the pattern crosses its half between two rings, so each edge is drawn crisp (the caps come last)
  for (let k = 0; k < band.count; k++) {
    const ring = k < (RINGS + 1) * SEG ? Math.floor(k / SEG) : k < (RINGS + 1) * SEG + SEG + 1 ? 0 : RINGS
    band.m[k] = 0.5 - 0.5 * Math.cos((ring / RINGS) * (STRIPES - 1) * Math.PI)
    for (let j = 0; j < 3; j++) band.c2[k * 3 + j] = HONEY[j]
  }
  const fringe: Shape[] = []
  for (const [end, before] of [
    [points[0], points[1]],
    [points[RINGS], points[RINGS - 1]],
  ]) {
    const out = end.clone().sub(before).setY(0).normalize()
    const side = new Vector3(out.z, 0, -out.x)
    for (let k = 0; k < 5; k++) {
      const s = (k - 2) * 0.0165
      const at = (far: number, y: number, spread = 1): V3 => [end.x + out.x * far + side.x * s * spread, y, end.z + out.z * far + side.z * s * spread]
      fringe.push(tube([at(-0.006, 0.02), at(0.014, 0.018), at(0.046, 0.007, 1.15)], [0.0075, 0.0085, 0.006], { seg: 6, steps: 1, caps: [true, true] }).fill(HONEY, 0))
    }
  }
  return grounded({ scarf: { shape: merge(band, ...fringe), material: { roughness: 0.95, detail: { scale: 240, bump: 0.004, shade: 0.2 } } } })
}

export const view: PictureView = { az: -18, el: 50 }
