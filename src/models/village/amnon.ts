import { ellipsoid, merge, rgb, Shape, spin, tube, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import type { Structure } from '../structures'
import { planks, tone } from '../wildsKit'

// Amnon the fiddler's: the gramophone's horn (the one in his room plays, ../rooms/amnon.ts), and the piece he gives the
// farm, an old gramophone that plays no more, with flowers growing out of its horn.

export const BRASS = rgb(0xd9a441)
export const WINE = rgb(0x8f2f44)
export const NAVY = rgb(0x2f4468)

/** A gramophone's horn from the origin up along +y, `long` m, its mouth `r` wide and scalloped: brass outside, `inside`
 *  within. `seg` even. */
export const gramophoneHorn = (long: number, r: number, inside: V3, seg = 12): Shape =>
  spin([[0.09, 0], [0.17, 0.45], [0.42, 0.78], [1, 0.97], [0.98, 1], [0.38, 0.8], [0.1, 0.5], [0, 0.42]].map(([a, y]): [number, number] => [a * r, y * long]), seg, {
    ring: (i, a) => (i === 3 || i === 4 ? 1 + 0.035 * Math.cos((a * seg) / 2) : 1),
    paint: (i) => (i < 4 ? tone(BRASS, 0.8 + i * 0.07) : i === 4 ? tone(BRASS, 1.12) : tone(inside, i === 5 ? 0.85 : 0.5)),
  }) // prettier-ignore

/** The blooming gramophone, 1.45 m high, its horn to +z: on a crate, its turntable still, flowers in its mouth. */
export function bloomingGramophone(): Structure<'things'> {
  const things: Shape[] = []
  const oak = rgb(0x8a5a36)
  // the crate it stands on, and the box with its record and its crank
  things.push(cuboid(box(-0.3, 0.3, 0, 0.04, -0.27, 0.27), { color: tone(oak, 0.6) }), planks(-0.28, 0.28, 0.03, 0.38, -0.25, 0.25, 3, tone(oak, 0.95)))
  things.push(cuboid(box(-0.31, 0.31, 0.37, 0.42, -0.28, 0.28), { color: tone(oak, 1.25) }))
  things.push(cuboid(box(-0.24, 0.24, 0.41, 0.61, -0.21, 0.21), { color: WINE }), cuboid(box(-0.26, 0.26, 0.6, 0.635, -0.23, 0.23), { color: tone(oak, 1.25) }))
  things.push(spin([[0.19, 0.63], [0.19, 0.655], [0.07, 0.656], [0, 0.657]], 10, { paint: (i) => (i < 3 ? rgb(0x26242a) : BRASS) }).place([0, 0, 0.02])) // prettier-ignore
  things.push(tube([[0.23, 0.51, 0], [0.34, 0.51, 0], [0.34, 0.41, 0.03]], 0.017, { seg: 4, steps: 1, caps: [true, true] }).fill(BRASS, 0)) // prettier-ignore
  // the horn on its bent neck, leaning forward
  const lean = 0.62
  const foot: V3 = [0, 0.86, -0.17]
  things.push(tube([[0, 0.62, -0.17], [0, 0.78, -0.2], [0, 0.9, -0.148]], [0.045, 0.038, 0.042], { seg: 5, steps: 1, caps: [true, true] }).fill(tone(BRASS, 0.75), 0)) // prettier-ignore
  things.push(gramophoneHorn(0.5, 0.36, WINE).place(foot, [lean, 0, 0]))
  // what grows in it: a mound of leaves, and flowers standing out of the mound
  const inHorn = (s: Shape) => s.place(foot, [lean, 0, 0])
  things.push(inHorn(ellipsoid(0.3, 0.2, 0.3, 8, 3).place([0, 0.46, 0]).paint((x, y, z) => tone(rgb(0x5d8f42), 0.75 + 1.6 * Math.max(0, y - 0.42) + 0.12 * Math.sin(x * 30 + z * 24)), 0))) // prettier-ignore
  const flower = (a: number, d: number, r: number, color: V3) => {
    // (a full round head: dark under its petals, light on them, a yellow heart)
    const head = spin([[0, -0.05], [r, 0.005], [r * 0.55, r * 0.55], [0, r * 0.62]], 8, { paint: (i) => (i < 2 ? tone(color, 0.8) : i === 2 ? tone(color, 1.12) : rgb(0xf6cf4a)) }) // prettier-ignore
    const up = 0.46 + 0.2 * Math.sqrt(1 - (d / 0.3) ** 2)
    return inHorn(head.place([Math.sin(a) * d, up, Math.cos(a) * d], [Math.cos(a) * d * 3.2, 0, -Math.sin(a) * d * 3.2]))
  }
  things.push(flower(0, 0, 0.12, rgb(0xf4efe2)))
  const colours = [rgb(0xd8475c), rgb(0xf0a030), rgb(0x6f86d6), rgb(0xd8475c), rgb(0xf4efe2), rgb(0x6f86d6)]
  colours.forEach((c, k) => things.push(flower((k / 6) * Math.PI * 2 + 0.3, 0.225, 0.105, c)))
  return { things: { shape: merge(...things), material: { roughness: 0.7 } } }
}
