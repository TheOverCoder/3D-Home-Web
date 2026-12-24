import { ellipsoid, loft, merge, noise3, rgb, squircle, type Shape, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const PUFF = rgb(0xf8d766)
const PUFF_DARK = rgb(0xe3a92f)
const PAPER = rgb(0xfaf3e2)

/** The colour of what is puffed: paler where it swelled most, a little darker in its dimples. */
export const puffed = (s: Shape, light: V3, dark: V3, seed: number) => s.paint((x, y, z) => mix(dark, light, 0.35 + 0.75 * noise3(x * 90, y * 90, z * 90, seed)), 0)

/** How high the open paper bag of the snacks is, and half its mouth across and deep. */
export const BAG = { h: 0.17, x: 0.085, z: 0.058 } as const
/** The snacks' paper bag, open and full to its mouth: striped in `stripe`, its edge cut in teeth, what is in it (`inside`)
 *  filling its mouth under the pieces that show. */
export function snackBag(stripe: V3, inside: V3): Shape {
  const { h, x, z } = BAG
  const bag = loft(
    [
      { c: [0, 0, 0], rx: x * 0.78, ry: z * 0.8 },
      { c: [0, 0.006, 0], rx: x * 0.84, ry: z * 0.86 },
      { c: [0, h * 0.5, 0], rx: x * 0.95, ry: z * 1.04 },
      { c: [0, h, 0], rx: x, ry: z },
      { c: [0, h, 0], rx: x * 0.95, ry: z * 0.93 },
      { c: [0, h * 0.9, 0], rx: x * 0.9, ry: z * 0.9 },
    ],
    { seg: 48, steps: 1, up: [0, 0, 1], shape: (a) => squircle(a, 5), caps: [true, true] },
  )
  // (the teeth of its cut edge)
  bag.warp((px, py, pz) => [px, py > h * 0.99 ? py + 0.006 * Math.sin((Math.abs(px) > x * 0.8 ? pz : px) * 420) : py, pz])
  const within = (px: number, py: number, pz: number) => py > h * 0.85 && py < h * 0.92 && Math.hypot(px / x, pz / z) < 1.1
  return bag
    .paint((px, py, pz) => (within(px, py, pz) ? inside : PAPER), 0)
    .pattern((px, py, pz) => (within(px, py, pz) || py < 0.002 ? 0 : 0.5 + 0.5 * Math.sin(Math.atan2(pz / z, px / x) * 12 + 0.8)), stripe)
}

/** Where the pieces lie: heaped in the bag's mouth, and a few beside it on the ground (`rest`: how far their middles are
 *  from what they lie on). */
export function snackSpots(rest: number): { at: V3; turn: number; tip: number }[] {
  const { h, x, z } = BAG
  const top = h - 0.012 + rest * 0.4
  const heap: [number, number, number][] = [
    [-0.62, 0.3, 0],
    [-0.1, 0.42, 0.1],
    [0.45, 0.35, 0],
    [0.7, -0.3, 0],
    [0.15, -0.45, 0.1],
    [-0.42, -0.4, 0.1],
    [-0.35, 0.02, 1],
    [0.22, 0.02, 1.1],
  ]
  return [
    ...heap.map(([px, pz, up], k) => ({ at: [px * x, top + up * rest * 1.05, pz * z] as V3, turn: k * 1.9, tip: 0.5 * Math.sin(k * 2.3) })),
    { at: [0.085, rest, 0.095], turn: 0.6, tip: 0 },
    { at: [0.025, rest, 0.112], turn: 2.2, tip: 0 },
  ]
}

/** A striped paper bag full of golden corn balls, two of them beside it. */
export function make(): Structure<'bag' | 'puffs'> {
  const ball = (k: number) => puffed(ellipsoid(0.027 + 0.002 * (k % 3), 0.026, 0.028, 10, 6), PUFF, PUFF_DARK, 20 + k)
  return grounded({
    bag: { shape: snackBag(rgb(0xe2552f), PUFF_DARK), material: { roughness: 0.8 } },
    puffs: { shape: merge(...snackSpots(0.026).map((s, k) => ball(k).place(s.at, [s.tip, s.turn, 0]))), material: { roughness: 0.9, detail: { scale: 260, bump: 0.003, shade: 0.12 } } },
  })
}

/** Down into the bag's mouth. */
export const view: PictureView = { el: 30 }
