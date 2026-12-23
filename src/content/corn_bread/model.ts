import { fbm3, lathe, merge, rgb, smoothstep, squircle, type V3 } from '../../lib/sculpt'
import { mix } from '../../models/structures'
import { grounded } from '../../models/kit/goods'
import type { PictureView } from '../types'

const CRUST = rgb(0xe2932a)
const BROWNED = rgb(0xb5661c)
const CRUMB = rgb(0xffd552)
const IRON = rgb(0x2e3338)

/** A square of corn bread, `R` half across: a browned golden top over a yellow crumb, its foot at the origin. */
const square = (R: number, h: number, at: V3, rot: V3 = [0, 0, 0]) =>
  lathe(
    [
      [0, 0],
      [R, 0],
      [R, h * 0.76],
      [R * 0.985, h * 0.94],
      [R * 0.9, h],
      [0, h * 1.06],
    ],
    { seg: 24, steps: 1, shape: (a) => squircle(a, 9) },
  )
    .paint((x, y, z) => (y > h * 0.8 ? mix(CRUST, BROWNED, 0.75 * smoothstep(0.35, 0.65, fbm3((x + at[0]) * 26, y, (z + at[2]) * 26, 83))) : CRUMB), 0)
    .place(at, rot)

/** Corn bread: four golden squares in their black iron pan, the front one lifted out onto the others with a pat of
 *  butter melting on it. */
export const make = () => {
  const pan = lathe(
    [
      [0, 0],
      [0.112, 0],
      [0.128, 0.034],
      [0.134, 0.034],
      [0.119, 0.006],
      [0, 0.006],
    ],
    { seg: 32, steps: 1, shape: (a) => squircle(a, 7) },
  ).fill(IRON, 0)
  const R = 0.052
  const H = 0.056
  const step = 0.0545
  const squares = [square(R, H, [-step, 0.004, -step]), square(R, H, [step, 0.004, -step]), square(R, H, [-step, 0.004, step]), square(R, H, [step, 0.004, step])]
  const top = square(R, H, [0.004, 0.058, -0.004], [0, 0.6, 0])
  const pat = lathe(
    [
      [0, 0],
      [0.022, 0],
      [0.022, 0.012],
      [0.018, 0.016],
      [0, 0.016],
    ],
    { seg: 16, steps: 1, shape: (a) => squircle(a, 6) },
  )
    .fill(rgb(0xfff3b0), 0)
    .place([0.004, 0.114, -0.004], [0, 0.2, 0])
  return grounded({
    bread: { shape: merge(...squares, top, pat), material: { roughness: 0.75, detail: { scale: 190, bump: 0.003, shade: 0.12 } } },
    pan: { shape: pan, material: { roughness: 0.5, metalness: 0.3 } },
  })
}

/** Where its picture is taken from. */
export const view: PictureView = { el: 34 }
