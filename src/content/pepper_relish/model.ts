import { blob, lathe, merge, random, rgb, smoothstep, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { CALYX, grounded } from '../../models/kit/goods'
import { mix, slab, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const GOLD = rgb(0xf9b91c)
const GOLD_DEEP = rgb(0xdf8412)
const RED = rgb(0xdb2f22)

/** A pepper's four blunt lobes. */
const lobes = (a: number) => 1 - 0.15 * Math.sin(a * 2) ** 2

/** The relish served in a yellow pepper with its top cut off: chopped red, green and cream heaped over the rim, the
 *  top with its stalk leaning at its foot. */
export function make(): Structure<'cup' | 'relish' | 'stalk'> {
  const skin = (s: Shape) => s.paint((x, y, z) => mix(GOLD_DEEP, GOLD, 0.2 + 0.8 * smoothstep(0, 0.07, y) * (0.75 + 0.25 * Math.abs(Math.cos(Math.atan2(z, x) * 2)))), 0)
  const cup = skin(
    spin(
      [
        [0, 0.008],
        [0.05, 0],
        [0.078, 0.014],
        [0.092, 0.05],
        [0.1, 0.092],
        [0.099, 0.112],
        [0.09, 0.114],
        [0.086, 0.1],
        [0, 0.096],
      ],
      32,
      { ring: (_i, a) => lobes(a) },
    ),
  )
  const heap = blob(0.086, 2, (x, y, z) => 0.05 * Math.sin(x * 90 + y * 40) * Math.cos(z * 80))
    .place([0, 0.106, 0], [0, 0, 0], [0.96, 0.46, 0.96])
    .fill(rgb(0xc92a1e), 0)
  // the dice on it, each sunk into the heap
  const r = random(23)
  const colours: V3[] = [RED, rgb(0xf0512c), rgb(0x6fae3a), rgb(0xfbe9b8), RED, rgb(0x6fae3a), rgb(0xf08a24)]
  const dice: Shape[] = []
  for (let k = 0; k < 30; k++) {
    const d = Math.sqrt((k + 0.3) / 30) * 0.88
    const a = k * 2.4
    const y = 0.106 + 0.0395 * Math.sqrt(1 - d * d)
    dice.push(
      slab(0.0085, 0.0085, -0.0075, 0.0085, 5, 8)
        .place([0, 0, 0], [r() * 1.2, r() * 3, r() * 1.2])
        .place([Math.sin(a) * d * 0.083, y, Math.cos(a) * d * 0.083])
        .fill(colours[k % colours.length], 0),
    )
  }
  // the top that was cut off, leaning on the cup
  const lean = (s: Shape) => s.place([0, 0, 0], [0.95, 0, 0]).place([0.075, 0.056, 0.098], [0, 0.55, 0])
  const lid = lean(
    spin(
      [
        [0, 0],
        [0.066, 0],
        [0.068, 0.008],
        [0.054, 0.026],
        [0.03, 0.031],
        [0, 0.022],
      ],
      28,
      { ring: (i, a) => (i < 4 ? lobes(a) : 1) },
    ).paint((_x, y) => (y < 0.002 ? rgb(0xfde08a) : mix(GOLD_DEEP, GOLD, smoothstep(0, 0.02, y))), 0),
  )
  const stalk = lean(
    merge(
      lathe(
        [
          [0, 0.018],
          [0.026, 0.026],
          [0.02, 0.034],
          [0, 0.038],
        ],
        { seg: 10, steps: 1, shape: (a) => 1 + 0.16 * Math.cos(a * 5) },
      ),
      tube(
        [
          [0, 0.03, 0],
          [0, 0.05, 0.001],
          [0.012, 0.072, 0.003],
        ],
        [0.009, 0.0075, 0.01],
        { seg: 8, steps: 2, caps: [false, true] },
      ),
    ).fill(CALYX, 0),
  )
  return grounded({
    cup: { shape: merge(cup, lid), material: { roughness: 0.3 } },
    relish: { shape: merge(heap, ...dice), material: { roughness: 0.35 } },
    stalk: { shape: stalk, material: { roughness: 0.6 } },
  })
}

export const view: PictureView = { az: 20, el: 34 }
