import { blade, lathe, merge, rgb, smoothstep, spin, tube, type Shape, type V3 } from '../../lib/sculpt'
import { CALYX, FRUIT, LEAF as LEAF_MAT, leafShade } from '../../models/kit/crops'
import { grounded } from '../../models/kit/goods'
import { c, easeOut, hang, hash, LEAF, LEAF_DARK, mixHex, size, smooth } from '../../models/kit/growers'
import { mix, type Structure } from '../../models/structures'
import type { CropPartDef } from '../../models/crops'
import type { Grower } from '../../models/plants'

const RED = rgb(0xd92b22)
const RED_DEEP = rgb(0xa3161a)
const YELLOW = rgb(0xf9c01e)
const YELLOW_DEEP = rgb(0xe08f12)

/** A whole sweet pepper, about 0.19 m high: broad shoulders round a dimple, four blunt lobes, a thick bent stalk. */
function whole(light: V3, deep: V3, tall: number): { body: Shape; stalk: Shape } {
  const body = spin(
    [
      [0, 0.012],
      [0.026, 0],
      [0.05, 0.012],
      [0.062, 0.05],
      [0.072, 0.1],
      [0.074, 0.13],
      [0.062, 0.152],
      [0.036, 0.156],
      [0, 0.138],
    ].map(([r, y]): [number, number] => [r, y * tall]),
    32,
    { ring: (i, a) => 1 - 0.17 * Math.sin(a * 2) ** 2 * Math.min(1, (8 - i) / 3) },
  ).paint((x, y, z) => mix(deep, light, 0.25 + 0.75 * smoothstep(0.02, 0.1, y) * (0.72 + 0.28 * Math.abs(Math.cos(Math.atan2(z, x) * 2)))), 0)
  const stalk = merge(
    lathe(
      [
        [0, 0.134],
        [0.03, 0.145],
        [0.024, 0.154],
        [0.011, 0.16],
        [0, 0.162],
      ].map(([r, y]): [number, number] => [r, y * tall]),
      { seg: 10, steps: 1, shape: (a) => 1 + 0.16 * Math.cos(a * 5) },
    ),
    tube(
      [
        [0, 0.15 * tall, 0],
        [0.002, 0.18 * tall, 0.001],
        [0.018, 0.21 * tall, 0.004],
      ],
      [0.0095, 0.008, 0.0105],
      { seg: 8, steps: 2, caps: [false, true] },
    ),
  ).fill(CALYX, 0)
  return { body, stalk }
}

/** The good: a red one in front, a yellow one behind its shoulder. */
export function make(): Structure<'peppers' | 'stalks'> {
  const red = whole(RED, RED_DEEP, 1)
  const yellow = whole(YELLOW, YELLOW_DEEP, 1.12)
  for (const s of [red.body, red.stalk]) s.place([-0.045, 0, 0.03], [0, 0.35, 0.1])
  for (const s of [yellow.body, yellow.stalk]) s.place([0, 0, 0], [0, 2.4, 0]).place([0.05, 0.004, -0.035], [0, 0, -0.16])
  return grounded({
    peppers: { shape: merge(red.body, yellow.body), material: { roughness: 0.28 } },
    stalks: { shape: merge(red.stalk, yellow.stalk), material: { roughness: 0.6 } },
  })
}

/** Where the plant's pepper holds on to its stem, in its own units (1 across). */
const STALK: V3 = [0, 0.92, -0.95]

/** The pepper on the plant, 1 across: four lobes (a side in, a side out), its green cap and its stalk to the stem. */
function fruit(): Shape {
  const body = spin(
    [
      [0, -0.62],
      [0.3, -0.6],
      [0.43, -0.2],
      [0.5, 0.24],
      [0.36, 0.45],
      [0, 0.38],
    ],
    8,
    { ring: (_i, a) => 1 - 0.14 * Math.abs(Math.sin(a * 2)) },
  ).paint((_x, y) => {
    const k = 0.84 + 0.22 * smoothstep(-0.6, 0.3, y)
    return [k, k, k]
  }, 1)
  const stalk = tube([[0, 0.34, 0], [0, 0.6, -0.06], [0, 0.82, -0.42], STALK], [0.17, 0.07, 0.055, 0.05], { seg: 4, steps: 1 }).fill(CALYX, 0)
  return merge(body, stalk)
}

/** A sprig: three pointed, glossy leaves from one point, the middle one longest. */
function sprig(): Shape {
  const leaf = (length: number, turn: number, tilt: number) =>
    leafShade(blade({ length, width: length * 0.56, outline: (u) => Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.1 * u), fold: 0.3, bend: -0.7, segL: 3, segW: 1 }), length * 0.26).place(
      [0, 0, 0],
      [tilt, turn, 0],
    )
  return merge(leaf(1, 0, -0.3), leaf(0.78, 1.15, -0.1), leaf(0.78, -1.15, -0.1))
}

export const parts = {
  pepperFruit: { make: fruit, max: 750, material: FRUIT },
  pepperSprig: { make: sprig, max: 1050, material: LEAF_MAT },
} satisfies Record<string, CropPartDef>

/** Its plant, from just sown to ripe: a leafy little bush, the peppers hanging out from under its leaves: green, then
 *  one bush red and the next yellow. */
export const grow: Grower = (p, x, y, z, g, seed) => {
  const s = 0.18 + 0.82 * easeOut(g)
  const h = 0.5 * s
  p.put('stem', x, y, z, 0, 0, 0, size.set(0.011, h, 0.011), c(0x5d8a3a))
  for (let k = 0; k < 7; k++) {
    const up = k / 6
    p.put('pepperSprig', x, y + h * (0.2 + 0.79 * up), z, -0.25 - 0.45 * up, k * 2.4 + seed * 6, 0, (0.21 - 0.07 * up) * s, c(k % 2 ? LEAF : LEAF_DARK))
  }
  const f = smooth(0.42, 1, g)
  if (f <= 0) return
  const ripe = smooth(0.78, 1, g)
  for (let k = 0; k < 5; k++) {
    const a = k * 2.51 + seed * 6 + 0.6
    const d = 0.1 * f * (0.9 + hash(seed, k) * 0.25)
    const [px, py, pz] = hang([x, y + h * (0.46 + 0.1 * (k % 4)), z], STALK, 0, a, d)
    // (one of the five is of the other colour: a bed is never in two plain halves)
    const gold = seed * 7919 - Math.floor(seed * 7919) < 0.5 === k > 0
    p.put('pepperFruit', px, py, pz, 0, a, 0, d, c(mixHex(0x6fa23c, gold ? 0xf7bd1c : 0xdc2c22, ripe)))
  }
}
