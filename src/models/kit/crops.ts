import { loft, rgb, smoothstep, type Shape, type SculptMaterialOptions, type V3 } from '../../lib/sculpt'

// What the garden's parts share (src/models/crops.ts, the goods, and a crop's own folder in src/content): a leaf's
// shading, a leaflet, a ring of sepals, seeds, the leaves' and the fruit's materials.

export const GREEN = rgb(0x5d8f3c)
export const CALYX = rgb(0x4f8a34)
export const STEM_BROWN = rgb(0x6b5a32)

/** Pale in the middle, darker to the edges, a light midrib: a leaf's own shading under the plant's green. */
export function leafShade(shape: Shape, width: number) {
  return shape.paint((x, _y, z) => {
    const v = Math.min(1, Math.abs(x) / Math.max(0.0001, width))
    const k = 1.1 - 0.28 * v + 0.18 * smoothstep(0.08, 0.0, v) - 0.08 * smoothstep(0.2, 0, z)
    return [k, k, k]
  }, 1)
}

/** Tilts a part (rx, about its own x) and then turns it about the vertical (ry), at a point: a ring of sepals,
 *  husks round a cob. */
export const around = (shape: Shape, tilt: number, turn: number, at: V3 = [0, 0, 0]) => shape.place([0, 0, 0], [tilt, 0, 0]).place(at, [0, turn, 0])

/** A checker over a lathe's or loft's vertices (`seg` round each ring): seeds on a berry, kernels on a cob. */
export const checker = (seg: number) => {
  let k = 0
  return () => {
    const v = (Math.floor(k / seg) + k) % 2
    k++
    return v
  }
}

/** A small closed leaf (a thin lens), for parts on fruit and flowers that are seen from both sides. */
export function leaflet(length: number, width: number, droop = 0, seg = 3): Shape {
  return loft(
    [
      { c: [0, 0, 0], rx: width * 0.25, ry: width * 0.06 },
      { c: [0, droop * 0.3, length * 0.45], rx: width * 0.5, ry: width * 0.07 },
      { c: [0, droop, length], rx: 0.002, ry: 0.002 },
    ],
    { seg, steps: 1 },
  )
}

/** Where each fruit's own stalk ends, in the fruit's units: a grower hangs the fruit so this point is on the plant's
 *  stem (see `hang` in plants.ts), so fruit always grows on the plant, never beside it in the air. */
export const STALK_END = {
  tomato: [0, 0.78, -0.62] as V3,
  strawberry: [0, 0.3, -1.7] as V3,
  cob: [0, -0.1, -0.22] as V3,
  lemon: [0.04, 1.22, 0] as V3,
}

export const LEAF: SculptMaterialOptions = { roughness: 0.62, doubleSided: true, leaf: true }

export const FRUIT: SculptMaterialOptions = { roughness: 0.36 }
