import { ellipsoid, merge, random, rgb, smoothstep, spin, type Shape, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const KRAFT = rgb(0xc99a63)
const KRAFT_LIGHT = rgb(0xe6c394)
const OAK = rgb(0x9a6b3c)
const OAK_DARK = rgb(0x6d4726)

/** The paper cone's mouth: how high it is, and its radius. */
export const CONE = { y: 0.2, r: 0.078 } as const

/** What the nut roaster fills: a cone of brown paper with a band of `band` round it, standing in a small wooden block, and
 *  what is in it (`fill`: its colour) up to its mouth. */
export function paperCone(band: V3, fill: V3): Shape {
  const { y, r } = CONE
  const paper = spin(
    [
      [0, 0.012],
      [0.012, 0.03],
      [r * 0.5, 0.104],
      [r * 0.53, 0.11],
      [r * 0.8, 0.158],
      [r * 0.83, 0.164],
      [r, y],
      [r * 0.95, y],
      [r * 0.9, y - 0.01],
      [r * 0.5, y + 0.012],
      [0, y + 0.02],
    ],
    28,
  )
    .paint((x, py, z) => (py > y - 0.012 && Math.hypot(x, z) < r * 0.92 ? fill : mix(KRAFT, KRAFT_LIGHT, smoothstep(0.02, y, py))), 0)
    .pattern((_x, py) => (py > 0.107 && py < 0.161 ? 1 : 0), band)
  const block = spin(
    [
      [0, 0],
      [0.062, 0],
      [0.066, 0.006],
      [0.06, 0.04],
      [0.03, 0.044],
      [0, 0.03],
    ],
    20,
  ).paint((x, py, z) => mix(OAK_DARK, OAK, 0.4 + 0.6 * Math.abs(Math.sin(Math.hypot(x, z) * 260 + py * 40))), 0)
  return merge(paper, block)
}

/** Heaps `n` pieces in the cone's mouth, and `by` beside its block: `piece` makes the k-th at the origin, lying flat, its
 *  middle `rest` over what it lies on. */
export function heaped(n: number, by: number, rest: number, piece: (k: number) => Shape, seed: number): Shape {
  const dice = random(seed)
  const out: Shape[] = []
  for (let k = 0; k < n; k++) {
    // (a sunflower's spiral: even, with no two in one place; heaped towards the middle)
    const d = Math.sqrt((k + 0.4) / n)
    const a = k * 2.4
    const at: V3 = [Math.sin(a) * d * CONE.r * 0.84, CONE.y - 0.007 + rest * 0.6 + 0.027 * (1 - d * d), Math.cos(a) * d * CONE.r * 0.84]
    out.push(piece(k).place(at, [(dice() - 0.5) * 0.9, dice() * 6, (dice() - 0.5) * 0.9]))
  }
  for (let k = 0; k < by; k++) {
    const a = 0.1 + k * 0.42
    out.push(piece(n + k).place([Math.sin(a) * (0.1 + 0.014 * (k % 2)), rest, Math.cos(a) * (0.1 + 0.014 * (k % 2))], [0, dice() * 6, 0]))
  }
  return merge(...out)
}

const HULL = rgb(0x2c2622)
const STRIPE = rgb(0xe8dfcc)

/** A roasted sunflower seed in its striped hull: 2.6 cm long, along x. */
export const seed = (long = 0.036): Shape =>
  ellipsoid(long * 0.3, long * 0.2, long * 0.5, 8, 5)
    .warp((x, y, z) => [x * (z > 0 ? 1 - (z / long) * 0.9 : 1), y, z])
    .paint((x) => (Math.abs(Math.abs(x) - long * 0.15) < long * 0.045 ? STRIPE : HULL), 0)

/** A paper cone of roasted sunflower seeds, three of them beside it. */
export function make(): Structure<'cone' | 'nuts'> {
  return grounded({
    cone: { shape: paperCone(rgb(0xf0b429), HULL), material: { roughness: 0.85 } },
    nuts: { shape: heaped(26, 3, 0.0072, () => seed(), 7), material: { roughness: 0.55 } },
  })
}
export const view: PictureView = { el: 34 }
