import { blob, fbm3, merge, noise3, rgb, smoothstep, spin, tube, type V3 } from '../../lib/sculpt'
import { CREAM, grounded } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const SKIN = rgb(0xb98246)
const SKIN_DARK = rgb(0x7d4f25)
const FLESH = rgb(0xfbe7a6)
const CHIVE = rgb(0x4f9a3a)

/** A baked potato on a small plate: its skin browned, split along its top on the soft yellow inside, a spoon of cream in
 *  the split and chives on it. */
export function make(): Structure<'potato' | 'plate'> {
  const [L, H, W] = [0.115, 0.05, 0.08]
  // how far a point of its top is inside the split: 1 along the middle line, 0 past its edges
  const split = (x: number, z: number) => smoothstep(1, 0.55, Math.hypot(x / (L * 0.8), (z + 0.006 * Math.sin(x * 40)) / (W * 0.52)))
  const potato = blob(1, 4, (x, y, z) => 0.07 * (fbm3(x * 1.6, y * 1.6, z * 1.6, 12) - 0.5))
    .place([0, 0, 0], [0, 0, 0], [L, H, W])
    .warp((x, y, z) => {
      if (y <= 0) return [x, y, z]
      const s = split(x, z)
      // (the inside swells up, crumbly, out of the split)
      return [x, y - 0.012 * smoothstep(0, 0.35, s) + s * (0.008 + 0.014 * noise3(x * 90, 1, z * 90, 3)), z * (1 + 0.1 * smoothstep(0, 0.4, s))]
    })
    .paint(
      (x, y, z) => (y > 0 && split(x, z) > 0.12 ? mix(FLESH, rgb(0xfff6d2), noise3(x * 60, y * 60, z * 60, 9)) : mix(SKIN_DARK, SKIN, smoothstep(0.25, 0.75, noise3(x * 34, y * 34, z * 34, 4)))),
      0,
    )
    .place([0, H + 0.004, 0])
  const cream = blob(0.03, 2, (x, _y, z) => 0.1 * Math.sin(Math.atan2(z, x) * 3))
    .place([0, 0, 0], [0, 0, 0], [1.25, 0.55, 0.95])
    .fill(CREAM, 0)
    .place([0.005, H * 2 + 0.01, 0])
  const chives = Array.from({ length: 9 }, (_, k) => {
    const a = k * 2.4
    const d = 0.026 * Math.sqrt(k / 9)
    const at: V3 = [0.005 + Math.sin(a) * d * 1.2, H * 2 + 0.01 + 0.0155 - 14 * d * d, Math.cos(a) * d]
    return tube([[-0.006, 0, 0], [0.006, 0, 0]], 0.0028, { seg: 5, steps: 1, caps: [true, true] }).fill(CHIVE, 0).place(at, [0, a * 1.7, 0]) // prettier-ignore
  })
  const plate = spin(
    [
      [0, 0],
      [0.07, 0],
      [0.08, 0.004],
      [0.112, 0.012],
      [0.135, 0.018],
      [0.133, 0.023],
      [0.112, 0.016],
      [0.085, 0.011],
      [0, 0.009],
    ],
    36,
  )
    .fill(rgb(0xf6f1e4), 0)
    .pattern((x, y, z) => (y > 0.012 && Math.hypot(x, z) > 0.12 ? 1 : 0), rgb(0x4a78b4))
  return grounded({
    potato: { shape: merge(potato, cream, ...chives), material: { roughness: 0.7, detail: { scale: 120, bump: 0.003, shade: 0.2 } } },
    plate: { shape: plate, material: { roughness: 0.3 } },
  })
}
export const view: PictureView = { el: 34 }
