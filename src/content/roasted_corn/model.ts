import { ellipsoid, rgb, smoothstep, type Shape } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'
import { heaped, paperCone } from '../roasted_seeds/model'

const GOLD = rgb(0xf6c03a)
const TOAST = rgb(0xb4661c)
const TIP = rgb(0xfbe9b8)

/** A roasted kernel: a rounded wedge, pale at its tip and browned at its crown. */
export const kernel = (r = 0.0155): Shape =>
  ellipsoid(r, r * 0.66, r * 1.05, 8, 5)
    .warp((x, y, z) => [x * (1 - 0.32 * smoothstep(-r, r, z)), y, z])
    .paint((_x, y, z) => mix(mix(GOLD, TOAST, 0.75 * smoothstep(0, -r, z) + 0.2 * smoothstep(0, r * 0.6, y)), TIP, smoothstep(r * 0.55, r, z)), 0)

/** A paper cone of roasted corn, three kernels beside it. */
export function make(): Structure<'cone' | 'nuts'> {
  return grounded({
    cone: { shape: paperCone(rgb(0x4f9a4a), TOAST), material: { roughness: 0.85 } },
    nuts: { shape: heaped(24, 3, 0.0095, () => kernel(), 11), material: { roughness: 0.4 } },
  })
}
export const view: PictureView = { el: 34 }
