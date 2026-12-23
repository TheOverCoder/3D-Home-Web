import { blob, ellipsoid, lathe, loft, merge, rgb, type Shape, type V3 } from '../../lib/sculpt'
import { leafy } from '../../models/kit/decor'
import type { Structure } from '../../models/structures'

const DARK = rgb(0x47803a)
const LIGHT = rgb(0x7db750)
const ROSES = [rgb(0xe8628c), rgb(0xf7b3c6)]
const CLIPPED = { roughness: 0.85, detail: { scale: 13, bump: 0.3, shade: 0.12 } }

/** Rings up a spine, each [y, z, half across, half along]. */
const rise = (rings: [number, number, number, number][], x = 0): { c: V3; rx: number; ry: number }[] => rings.map(([y, z, rx, ry]) => ({ c: [x, y, z], rx, ry }))

/** A hedge clipped into a rabbit sitting up on a round of box, his ears up and roses round his neck, facing +z: 1.8 m. */
export function make(): Structure<'rabbit' | 'round'> {
  const body = loft(rise([[0.26, -0.1, 0.24, 0.25], [0.46, -0.1, 0.32, 0.34], [0.68, -0.06, 0.29, 0.29], [0.9, 0, 0.2, 0.2], [1.1, 0.04, 0.13, 0.13]]), { seg: 10, steps: 1, up: [0, 0, 1], caps: [true, false] }) // prettier-ignore
  const head = ellipsoid(0.2, 0.185, 0.24, 10, 5).place([0, 1.2, 0.1], [0.12, 0, 0])
  const ears = [-1, 1].map((s) =>
    loft(
      [
        { c: [s * 0.07, 1.3, 0.02], rx: 0.045, ry: 0.035 },
        { c: [s * 0.115, 1.5, -0.03], rx: 0.085, ry: 0.045 },
        { c: [s * 0.14, 1.68, -0.08], rx: 0.065, ry: 0.035 },
        { c: [s * 0.15, 1.82, -0.13], rx: 0, ry: 0 },
      ],
      { seg: 6, steps: 1, up: [0, 0, 1], caps: [true, false] },
    ),
  )
  const rabbit = leafy(merge(body, head, ...ears), DARK, LIGHT, 0.2, 1.5, 21)

  const box = lathe([[0.5, -0.01], [0.52, 0.22], [0.47, 0.29], [0, 0.3]], { seg: 14, steps: 1 }) // prettier-ignore
  const round = leafy(box, rgb(0x2f5a2a), rgb(0x47763a), -0.1, 0.35, 5)
  const limbs: Shape[] = [ellipsoid(0.12, 0.12, 0.12, 6, 3).place([0, 0.44, -0.44])]
  for (const s of [-1, 1]) {
    limbs.push(ellipsoid(0.13, 0.2, 0.24, 8, 5).place([s * 0.25, 0.47, 0.04]))
    limbs.push(ellipsoid(0.075, 0.065, 0.16, 6, 3).place([s * 0.23, 0.34, 0.26]))
    limbs.push(loft(rise([[0.29, 0.24, 0.06, 0.08], [0.5, 0.21, 0.065, 0.07], [0.76, 0.1, 0.06, 0.06]], s * 0.09), { seg: 6, steps: 1, up: [0, 0, 1], caps: [true, false] })) // prettier-ignore
  }
  const clipped = leafy(merge(...limbs), DARK, LIGHT, 0.1, 1.1, 33)
  const face = merge(...[-1, 1].map((s) => ellipsoid(0.028, 0.036, 0.028, 5, 3).place([s * 0.155, 1.25, 0.215])), ellipsoid(0.035, 0.026, 0.026, 5, 3).place([0, 1.19, 0.335])).fill(rgb(0x2b2320), 0)
  const roses = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + 0.17
    return blob(0.075, 0)
      .place([Math.sin(a) * 0.185, 0.98 - 0.03 * Math.cos(a), 0.025 + Math.cos(a) * 0.185], [a * 2, a, 0])
      .fill(ROSES[k % 2], 0)
  })
  return {
    rabbit: { shape: rabbit, material: CLIPPED },
    round: { shape: merge(round, clipped, face, ...roses), material: CLIPPED, castShadow: false },
  }
}
