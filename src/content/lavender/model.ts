import { blade, lathe, merge, random, rgb, smoothstep, tube, type Shape, type V3 } from '../../lib/sculpt'
import { LEAF as LEAF_MAT, leafShade } from '../../models/kit/crops'
import { facing } from '../../models/kit/decor'
import { grounded } from '../../models/kit/goods'
import { c, easeOut, hash, mixHex, size, smooth } from '../../models/kit/growers'
import { mix, type Structure } from '../../models/structures'
import type { CropPartDef } from '../../models/crops'
import type { Grower } from '../../models/plants'

// (the violets and the grey-green of the lavender that grows wild round the village: src/models/villageHouse.ts)
const STEM = rgb(0x7f9470)
const VIOLET = rgb(0x7d5cc0)
const PALE = rgb(0xab8ce0)

/** The good: a bunch tied with a cream ribbon, its stalks fanning out to a crown of violet spikes. */
export function make(): Structure<'lavender' | 'ribbon'> {
  const out: Shape[] = []
  const r = random(17)
  const N = 13
  for (let k = 0; k < N; k++) {
    const a = k * 2.4
    const d = Math.sqrt((k + 0.4) / N)
    const [sx, sz] = [Math.sin(a) * d, Math.cos(a) * d]
    const tie: V3 = [sx * 0.012, 0.1, sz * 0.012]
    const top: V3 = [sx * 0.072, 0.205 - d * 0.03 + r() * 0.012, sz * 0.06]
    const dir: V3 = [top[0] - tie[0], top[1] - tie[1], top[2] - tie[2]]
    out.push(tube([[-sx * 0.03, 0, -sz * 0.026], tie, top], 0.0036, { seg: 5, steps: 2, caps: [true, false] }).fill(mix(STEM, rgb(0x5f7a4c), r() * 0.6), 0))
    // the spike: four whorls of flowers, each smaller than the one under it
    const spike = lathe(
      [
        [0, -0.006],
        [0.0135, 0.008],
        [0.0085, 0.017],
        [0.0145, 0.029],
        [0.0085, 0.039],
        [0.0125, 0.05],
        [0.007, 0.059],
        [0.009, 0.068],
        [0, 0.084],
      ],
      { seg: 7, steps: 1 },
    ).paint((_x, y) => mix(mix(VIOLET, PALE, r() * 0.5), rgb(0xc9b2f0), smoothstep(0.03, 0.085, y) * 0.6), 0)
    out.push(facing(spike, top, dir, k))
  }
  const ring = lathe(
    [
      [0.012, 0.086],
      [0.0205, 0.09],
      [0.0205, 0.108],
      [0.012, 0.112],
    ],
    { seg: 16, steps: 1 },
  )
  const loop = (side: number) =>
    tube(
      [
        [0, 0.099, 0.02],
        [side * 0.026, 0.114, 0.026],
        [side * 0.042, 0.1, 0.026],
        [side * 0.026, 0.088, 0.026],
        [0, 0.097, 0.021],
      ],
      [0.004, 0.0065, 0.0075, 0.0065, 0.004],
      { seg: 6, steps: 2, caps: [true, true] },
    )
  const tail = (side: number) =>
    tube(
      [
        [0, 0.098, 0.021],
        [side * 0.014, 0.075, 0.027],
        [side * 0.022, 0.05, 0.026],
      ],
      [0.005, 0.0065, 0.0075],
      { seg: 6, steps: 1, caps: [true, true] },
    )
  return grounded({
    lavender: { shape: merge(...out), material: { roughness: 0.8 } },
    ribbon: { shape: merge(ring, loop(-1), loop(1), tail(-1), tail(1)).fill(rgb(0xfbf0dc), 0), material: { roughness: 0.6 } },
  })
}

export const view = { el: 14 }

/** Seven stalks out of one foot, each with its spike: 1 high, 1 across at the tips. The spikes are white, for the
 *  plant's colour (grey-green in bud, violet in flower), the stalks keep theirs. */
function spikes(): Shape {
  const out: Shape[] = []
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4
    const d = k ? 0.2 + 0.26 * hash(k, 3) : 0.05
    const h = 0.68 - d * 0.35 + 0.08 * hash(k, 7)
    const top: V3 = [Math.sin(a) * d, h, Math.cos(a) * d]
    out.push(tube([[Math.sin(a) * 0.03, -0.03, Math.cos(a) * 0.03], top], [0.022, 0.016], { seg: 3, steps: 1 }).fill(STEM, 0)) // prettier-ignore
    const spike = lathe(
      [
        [0, -0.04],
        [0.056, 0.05],
        [0.034, 0.12],
        [0.05, 0.18],
        [0, 0.34],
      ],
      { seg: 4, steps: 1 },
    ).paint((_x, y) => {
      const t = 0.82 + 0.5 * smoothstep(0, 0.3, y)
      return [t, t, t]
    }, 1)
    out.push(facing(spike, top, [top[0], h, top[2]], k))
  }
  return merge(...out)
}

/** Its foot: a tuft of narrow grey-green leaves, 1 long. */
function tuft(): Shape {
  const out: Shape[] = []
  for (let k = 0; k < 8; k++)
    out.push(
      leafShade(blade({ length: 0.8 + 0.2 * hash(k, 1), width: 0.17, fold: 0.3, bend: -0.5, segL: 2, segW: 1 }), 0.08)
        .place([0, 0, 0], [-0.55 - 0.5 * hash(k, 2), 0, 0])
        .place([0, 0, 0], [0, (k / 8) * Math.PI * 2, 0]),
    )
  return merge(...out)
}

export const parts = {
  lavenderSpikes: { make: spikes, max: 500, material: { roughness: 0.85 } },
  lavenderTuft: { make: tuft, max: 250, material: LEAF_MAT },
} satisfies Record<string, CropPartDef>

/** Its plant, from just sown to ripe: a grey-green tuft that sends up its spikes, green in bud and violet in flower. */
export const grow: Grower = (p, x, y, z, g, seed) => {
  const s = 0.25 + 0.75 * easeOut(g)
  p.put('lavenderTuft', x, y - 0.004, z, 0, seed * 6, 0, 0.17 * s, c(0x8fa77c))
  const f = smooth(0.25, 0.9, g)
  if (f <= 0) return
  const flower = smooth(0.6, 1, g)
  for (let k = 0; k < 2; k++) {
    const h = (0.44 + 0.08 * hash(seed, k)) * (0.35 + 0.65 * f)
    const w = (k ? 0.27 : 0.37) * (0.4 + 0.6 * f)
    p.put('lavenderSpikes', x, y, z, 0, seed * 6 + k * 0.45, 0, size.set(w, k ? h * 1.1 : h * 0.92, w), c(mixHex(0x9aac84, k ? 0x9a7ad6 : 0x7d5cc0, flower)))
  }
}
