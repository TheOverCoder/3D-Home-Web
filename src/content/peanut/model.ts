import { blade, ellipsoid, loft, merge, noise3, rgb, smoothstep, tube, type Shape, type V3 } from '../../lib/sculpt'
import { LEAF as LEAF_MAT, leafShade } from '../../models/kit/crops'
import { grounded } from '../../models/kit/goods'
import { c, easeOut, hash, LEAF, LEAF_DARK, mixHex, size, smooth } from '../../models/kit/growers'
import { mix, type Structure } from '../../models/structures'
import type { CropPartDef } from '../../models/crops'
import type { Grower } from '../../models/plants'
import type { PictureView } from '../types'

const SHELL = rgb(0xd9ab66)
const SHELL_DARK = rgb(0xa8763a)
const SKIN = rgb(0xa8492c)

/** A peanut in its shell, `long` from end to end along x, its middle at the origin: two swells and a waist, the net of the
 *  shell in its colour. The nut roaster's cone and its mix have them too. */
export function peanut(long: number, seg = 10, steps = 2): Shape {
  const r = long * 0.23
  return loft(
    [
      { c: [-long * 0.42, 0, 0], rx: r * 0.55, ry: r * 0.55 },
      { c: [-long * 0.24, long * 0.012, 0], rx: r, ry: r },
      { c: [long * 0.02, 0, 0], rx: r * 0.74, ry: r * 0.74 },
      { c: [long * 0.25, long * 0.008, 0], rx: r * 0.94, ry: r * 0.94 },
      { c: [long * 0.42, 0, 0], rx: r * 0.42, ry: r * 0.42 },
    ],
    { seg, steps, round: [long * 0.08, long * 0.08] },
  ).paint((x, y, z) => {
    const net = Math.max(Math.abs(Math.sin((x / long) * 26)), Math.abs(Math.cos(Math.atan2(z, y) * 5)))
    return mix(mix(SHELL_DARK, SHELL, 0.55 + 0.45 * smoothstep(0.98, 0.8, net)), SHELL, 0.4 * noise3((x / long) * 9, (y / long) * 9, (z / long) * 9, 5))
  }, 0)
}

/** The good: three in their shells, one lying across the two, and one open with its two nuts in it. */
export function make(): Structure<'shells' | 'nuts'> {
  const whole = (at: V3, turn: number, tip = 0) => peanut(0.17, 16, 3).place([0, 0, 0], [0, turn, tip]).place(at)
  // half a shell, its hollow up: the lower half of one, pressed flat across
  const half = peanut(0.17, 14, 3)
    .warp((x, y, z) => [x, y > 0 ? -y * 0.5 : y, z])
    .place([0, 0, 0], [0, 0.5, 0])
    .place([0.02, 0.039, 0.11])
  const nut = (x: number) => ellipsoid(0.026, 0.024, 0.03, 12, 6).fill(SKIN, 0).place([x, 0.004, 0]).place([0, 0, 0], [0, 0.5, 0]).place([0.02, 0.039, 0.11])
  return grounded({
    shells: {
      shape: merge(whole([-0.06, 0.039, 0.0], 0.9), whole([0.075, 0.039, -0.01], 2.0), whole([0.01, 0.103, -0.025], 0.1, 0.1), half),
      material: { roughness: 0.85, detail: { scale: 190, bump: 0.005, shade: 0.3 } },
    },
    nuts: { shape: merge(nut(-0.04), nut(0.042)), material: { roughness: 0.5 } },
  })
}
export const view: PictureView = { el: 34 }

/** A sprig: four round leaflets in two pairs on one stalk, as the peanut has them. */
function sprig(): Shape {
  const leaf = (z: number, turn: number) =>
    leafShade(blade({ length: 0.62, width: 0.44, outline: (u) => Math.sin(Math.PI * Math.pow(u, 0.85)), fold: 0.25, bend: -0.35, segL: 3, segW: 1 }), 0.14).place([0, 0, z], [-0.12, turn, 0])
  const stalk = tube([[0, 0, -0.03], [0, 0, 0.46]], [0.03, 0.022], { seg: 3, steps: 1, caps: [true, true] }).fill(rgb(0x7fa64e), 0) // prettier-ignore
  return merge(stalk, leaf(0.42, 0.55), leaf(0.42, -0.55), leaf(0.12, 1.25), leaf(0.12, -1.25))
}
/** A flower: a small yellow bean flower, its hood over its lip. */
function flower(): Shape {
  const petal = (tilt: number, l: number) => blade({ length: l, width: l * 0.9, fold: 0.4, bend: 0.5, segL: 2, segW: 1 }).place([0, 0, 0], [tilt, 0, 0])
  return merge(petal(-1.1, 1), petal(0.1, 0.6)).fill([1, 1, 1], 1)
}

export const parts = {
  peanutPod: { make: () => merge(peanut(1, 6, 1), tube([[0.42, 0, 0], [0.62, 0.2, 0]], [0.05, 0.03], { seg: 3, steps: 1, caps: [true, true] }).fill(SHELL_DARK, 0)), max: 750, material: { roughness: 0.85 } }, // prettier-ignore
  peanutSprig: { make: sprig, max: 1550, material: LEAF_MAT },
  peanutFlower: { make: flower, max: 300, material: LEAF_MAT },
} satisfies Record<string, CropPartDef>

/** Its plant, from just sown to ripe: a low round bush; yellow flowers half way, and at the end the pods it has pushed
 *  into the soil lie round its foot. */
export const grow: Grower = (p, x, y, z, g, seed) => {
  const s = 0.2 + 0.8 * easeOut(g)
  const h = 0.3 * s
  p.put('stem', x, y, z, 0, 0, 0, size.set(0.01, h, 0.01), c(0x6f9a45))
  for (let k = 0; k < 10; k++) {
    const up = k / 9
    // (yellowing a little as the pods ripen under it)
    p.put('peanutSprig', x, y + h * (0.18 + 0.8 * up), z, -0.05 - 0.85 * up, k * 2.4 + seed * 6, 0, (0.3 - 0.09 * up) * s, c(mixHex(k % 2 ? LEAF : LEAF_DARK, 0x9aa83e, 0.35 * smooth(0.8, 1, g))))
  }
  const bloom = smooth(0.35, 0.5, g) * (1 - smooth(0.72, 0.85, g))
  if (bloom > 0)
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + seed * 5
      p.put('peanutFlower', x, y + h * 0.985, z, -0.5, a, 0, 0.085 * bloom, c(0xf7c52e))
    }
  const ripe = smooth(0.7, 1, g)
  if (ripe <= 0) return
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26 + seed * 7
    const d = 0.13 + 0.05 * hash(seed, k)
    p.put('peanutPod', x + Math.sin(a) * d, y + 0.014 * ripe, z + Math.cos(a) * d, 0, a * 1.7, 0, 0.1 * ripe, c(0xffffff))
  }
}
