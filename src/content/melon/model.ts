import { lathe, merge, noise3, rgb, smoothstep, tube, type Shape, type V3 } from '../../lib/sculpt'
import { STEM_BROWN } from '../../models/kit/crops'
import { grounded } from '../../models/kit/goods'
import { c, easeOut, hash, LEAF, LEAF_DARK, mixHex, smooth } from '../../models/kit/growers'
import { mix, type Structure } from '../../models/structures'
import type { CropPartDef } from '../../models/crops'
import type { Grower } from '../../models/plants'

/** A melon: round, its ribs faint, a pale net over its green-gold skin, the stub of its stalk on top with a curl. */
export function make(): Structure<'melon' | 'stalk'> {
  const R = 0.1
  const body = lathe(
    [
      [0, -0.95 * R],
      [0.45 * R, -0.88 * R],
      [0.8 * R, -0.62 * R],
      [R, -0.2 * R],
      [R, 0.2 * R],
      [0.8 * R, 0.62 * R],
      [0.45 * R, 0.88 * R],
      [0, 0.95 * R],
    ],
    { seg: 36, steps: 2, shape: (a) => 1 - 0.03 * Math.pow(Math.abs(Math.sin(a * 5)), 0.5) },
  )
    .paint((x, y, z) => mix(rgb(0x6f9a3c), rgb(0xa9c45a), 0.5 + 0.4 * smoothstep(-R, R, y) + 0.1 * noise3(x * 60, y * 60, z * 60, 2)), 0)
    .pattern((x, _y, z) => smoothstep(0.93, 0.985, Math.abs(Math.cos(Math.atan2(z, x) * 5))), rgb(0xe6e8b0))
  const stalk = tube(
    [
      [0, 0.9 * R, 0],
      [0.004, 1.08 * R, 0.002],
      [0.012, 1.18 * R, 0.006],
    ],
    [0.007, 0.0055, 0.005],
    { seg: 7, steps: 2, caps: [false, true] },
  ).fill(rgb(0x6f8a3a), 0)
  const curl: V3[] = []
  for (let j = 0; j <= 18; j++) {
    const t = j / 18
    curl.push([0.012 + 0.04 * t + 0.008 * Math.cos(t * Math.PI * 4), 1.17 * R + 0.008 * Math.sin(t * Math.PI * 4), 0.006 + 0.008 * Math.sin(t * Math.PI * 4)])
  }
  const tendril = tube(curl, 0.0018, { seg: 5, steps: 1, caps: [false, false], round: [0, 0.0015] }).fill(rgb(0x7aa64a), 0)
  return grounded({ melon: { shape: body, material: { roughness: 0.55 } }, stalk: { shape: merge(stalk, tendril), material: { roughness: 0.7 } } })
}

/** A melon: round, a little long, with pale stripes from end to end, and the stub of its stalk on top. */
function fruit(): Shape {
  const body = lathe(
    [
      [0, -0.5],
      [0.3, -0.45],
      [0.47, -0.24],
      [0.52, 0.0],
      [0.47, 0.24],
      [0.3, 0.45],
      [0, 0.5],
    ],
    { seg: 14, steps: 1 },
  ).paint((x, _y, z) => {
    const k = 0.86 + 0.16 * Math.pow(Math.abs(Math.cos(Math.atan2(z, x) * 5)), 6)
    return [k, k, k]
  }, 1)
  const stub = tube(
    [
      [0, 0.44, 0],
      [0.01, 0.56, 0.01],
    ],
    [0.05, 0.035],
    { seg: 5, steps: 1, caps: [false, true] },
  ).fill(STEM_BROWN, 0)
  return merge(body, stub)
}

export const parts = {
  melon: { make: fruit, max: 60, material: { roughness: 0.55 } },
} satisfies Record<string, CropPartDef>

/** Its plant, from just sown to ripe: a vine of round leaves (the pumpkin's), the melon growing in the middle. */
export const grow: Grower = (p, x, y, z, g, seed) => {
  const s = 0.2 + 0.8 * easeOut(g)
  // a vine of round leaves along the soil, the melon in the middle of them
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + seed * 3
    const r = (0.05 + hash(seed, k) * 0.05) * s
    p.put('pumpkinLeaf', x + Math.sin(a) * r, y, z + Math.cos(a) * r, -0.05, a, 0, 0.26 * s, c(k % 2 ? LEAF : LEAF_DARK))
  }
  const f = smooth(0.35, 1, g)
  if (f <= 0) return
  const r = 0.21 * f
  p.put('melon', x, y + r * 0.47, z, Math.PI / 2, seed * 6, 0, r, c(mixHex(0x6f9a3a, 0xe0be6a, smooth(0.75, 1, g))))
}
