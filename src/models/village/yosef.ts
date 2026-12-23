import { ellipsoid, loft, merge, rgb, smoothstep, spin, tube, type V3 } from '../../lib/sculpt'
import type { Structure } from '../structures'
import { tone } from '../wildsKit'

// What Yosef gives when the big kiln is opened (src/farm/village/yosef.ts, his last wish): the hen on his table grown
// up into a rooster.

const CLAY = rgb(0xc4683f)
const GLAZE = rgb(0xf4ead2)
const TEAL = rgb(0x2f827e)
const OCHRE = rgb(0xe3a13c)
const RED = rgb(0xb8392c)
const DARK = rgb(0x2b2320)

/** A big glazed clay rooster, 0.98 m to his tail, facing +z: a bell of a foot in bare terracotta, cream glaze run down
 *  over it, a tail of five painted plumes. */
export function clayRooster(): Structure<'clay'> {
  const foot = spin([[0.235, -0.005], [0.24, 0.05], [0.165, 0.12], [0.12, 0.22], [0.13, 0.36]], 11).paint((_x, y) => tone(CLAY, 0.72 + 0.28 * smoothstep(0, 0.1, y)), 0) // prettier-ignore
  // (the glaze stops in a wavy line over the bare clay)
  foot.pattern((x, y, z) => 0.5 + (y - 0.17 - 0.035 * Math.sin(Math.atan2(z, x) * 4)) * 4, GLAZE)
  // his body from the tail's root over his back, his breast out, his neck up
  const body = loft(
    [[-0.25, 0.56, 0.05, 0.06], [-0.13, 0.46, 0.14, 0.15], [0.03, 0.43, 0.165, 0.17], [0.14, 0.58, 0.115, 0.115], [0.155, 0.78, 0.062, 0.062]].map(([z, y, rx, ry]) => ({ c: [0, y, z] as V3, rx, ry })), // prettier-ignore
    { seg: 10, steps: 2, caps: [true, false] },
  ).fill(GLAZE, 0)
  // (a collar of ochre where the neck begins)
  body.paint((_x, y, z) => (z > 0.05 && y > 0.6 && y < 0.7 ? OCHRE : null))
  const parts = [foot, body, ellipsoid(0.08, 0.08, 0.085, 7, 4).place([0, 0.8, 0.165]).fill(GLAZE, 0)]
  parts.push(spin([[0.034, 0], [0, 0.095]], 5).fill(OCHRE, 0).place([0, 0.8, 0.232], [Math.PI / 2, 0, 0])) // prettier-ignore
  for (const [y, z, r] of [[0.89, 0.215, 0.034], [0.908, 0.16, 0.042], [0.88, 0.102, 0.034]]) parts.push(ellipsoid(r * 0.62, r * 1.25, r, 4, 3).place([0, y, z]).fill(RED, 0)) // prettier-ignore
  for (const s of [-1, 1]) {
    parts.push(
      ellipsoid(0.02, 0.042, 0.02, 4, 3)
        .place([s * 0.022, 0.722, 0.235])
        .fill(RED, 0),
    )
    parts.push(
      ellipsoid(0.013, 0.015, 0.015, 4, 2)
        .place([s * 0.073, 0.818, 0.195])
        .fill(DARK, 0),
    )
    // a wing laid along his side, teal with an ochre edge
    parts.push(ellipsoid(0.04, 0.085, 0.15, 6, 4).paint((_x, y) => (y < -0.03 ? OCHRE : TEAL), 0).place([s * 0.15, 0.46, -0.03], [0.28, -s * 0.12, 0])) // prettier-ignore
  }
  // the tail: plumes up and over, the middle one the tallest
  for (const [side, tall, back, color] of [
    [0, 0.98, -0.36, TEAL],
    [-0.055, 0.9, -0.42, OCHRE],
    [0.055, 0.9, -0.42, OCHRE],
    [-0.1, 0.78, -0.44, RED],
    [0.1, 0.78, -0.44, RED],
  ] as [number, number, number, V3][])
    parts.push(
      tube([[side * 0.3, 0.52, -0.2], [side * 0.8, 0.52 + (tall - 0.52) * 0.62, -0.27], [side, tall - 0.02, back + 0.02], [side * 1.1, tall - 0.12, back - 0.05]], [0.04, 0.05, 0.042, 0], { seg: 5, steps: 1 }).fill(color, 0), // prettier-ignore
    )
  return { clay: { shape: merge(...parts), material: { roughness: 0.5, detail: { scale: 16, bump: 0.004, shade: 0.06 } } } }
}
