import { ellipsoid, lathe, merge, rgb, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { GLASS_MAT } from './kit/decor'
import { mix, type Structure } from './structures'

// A lamp of the caravan's trail (src/wilds/Lamps.tsx): a bent pole wedged in three stones, a brass lantern hung from
// its hook, 2.4 m high. Its glass is white here and takes its colour as it is put: dark while it is out, warm once lit.

const POLE = rgb(0x6e4e34)
const POLE_LIGHT = rgb(0x97744f)
// (never a deep yellow with next to no blue in it: the picture's grading takes the little there is below nothing, and
// the shaded side comes out as a black hole)
const BRASS = rgb(0xc8964c)
const BRASS_DARK = rgb(0x7d5f3c)
const ROCK = rgb(0xa98c66)
const ROCK_DARK = rgb(0x836a4c)

/** The middle of its glass, in its own frame (m). */
export const TRAIL_GLASS = { x: 0.44, y: 1.72 } as const

export function trailLamp(): Structure<'post' | 'glass'> {
  const { x, y } = TRAIL_GLASS
  const pole = tube(
    [
      [-0.05, 0, 0],
      [0, 1.1, 0],
      [0.02, 2.05, 0],
      [0.14, 2.36, 0],
      [0.34, 2.38, 0],
      [x, 2.2, 0],
    ],
    [0.055, 0.045, 0.038, 0.034, 0.03, 0.022],
    { seg: 6, steps: 1, caps: [true, true] },
  ).paint((_x, h) => mix(POLE, POLE_LIGHT, smoothstep(0.2, 2.3, h)), 0)
  const stone = (sx: number, sz: number, r: number, turn: number) =>
    ellipsoid(r, r * 0.72, r * 0.85, 6, 3)
      .place([sx, r * 0.5, sz], [0, turn, 0])
      .paint((_a, h) => mix(ROCK_DARK, ROCK, smoothstep(0, r, h)), 0)
  const stones = [stone(0.15, 0.06, 0.16, 0.4), stone(-0.13, 0.12, 0.14, 1.7), stone(-0.08, -0.14, 0.15, 2.9)]
  // the lantern: a tray under the glass, a pointed roof over it, a ring up to the hook
  const metal = (_x: number, h: number): V3 => mix(BRASS_DARK, BRASS, smoothstep(y - 0.25, y - 0.12, h))
  const foot = lathe([[0, y - 0.19], [0.15, y - 0.19], [0.18, y - 0.13], [0, y - 0.12]], { seg: 6, steps: 1 }).paint(metal, 0) // prettier-ignore
  const roof = lathe([[0, y + 0.1], [0.19, y + 0.12], [0.09, y + 0.25], [0.02, y + 0.33], [0, y + 0.49]], { seg: 6, steps: 1 }).paint(metal, 0) // prettier-ignore
  const glass = spin([[0.1, -0.145], [0.135, 0], [0.105, 0.135]], 6) // prettier-ignore
    .place([x, y, 0])
    .paint(() => [1, 1, 1], 1)
  return {
    post: { shape: merge(pole, ...stones, foot.place([x, 0, 0]), roof.place([x, 0, 0])), material: { roughness: 0.7 }, castShadow: false },
    glass: { shape: glass, material: GLASS_MAT, castShadow: false, receiveShadow: false },
  }
}
