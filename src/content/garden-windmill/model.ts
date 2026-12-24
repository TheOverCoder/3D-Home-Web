import { lathe, merge, noise3, rgb, smoothstep, spin, type Shape } from '../../lib/sculpt'
import { board } from '../../models/kit/board'
import { STONE, STONE_DARK, WOOD, WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const WALL = rgb(0xf4eedd)
const CAP = rgb(0xb5482f)
const CLOTH = rgb(0xfaf4e4)

/** A garden windmill, 2.5 m to the tip of its sails: a white tower of eight sides on a stone foot, a little door and a
 *  window, a red cap, and four sails of cloth on wooden frames that stand still. */
export function make(): Structure<'cap' | 'mill'> {
  const tower = lathe(
    [
      [0.4, 0.26],
      [0.36, 0.7],
      [0.27, 1.5],
    ],
    { seg: 8, steps: 1, caps: [true, true] },
  ).paint((_x, y) => mix(mix(WALL, rgb(0xb8ab8c), 0.5), WALL, smoothstep(0.26, 0.6, y)), 0)
  const foot = spin(
    [
      [0, -0.02],
      [0.5, -0.02],
      [0.5, 0.2],
      [0.43, 0.29],
      [0, 0.29],
    ],
    10,
  ).paint((x, y, z) => mix(STONE_DARK, STONE, noise3(x * 6, y * 14, z * 6, 8)), 0)
  const cap = spin(
    [
      [0, 1.48],
      [0.35, 1.48],
      [0.33, 1.56],
      [0.2, 1.76],
      [0, 1.86],
    ],
    10,
  ).paint(() => CAP, 1)
  // a sail: a spar from the hub and the cloth beside it, two bars across
  const sail = (k: number): Shape =>
    merge(
      board(0, 0.45, 0, 0.018, 0.45, 0.014, WOOD_DARK),
      board(0.085, 0.53, 0.006, 0.075, 0.34, 0.007, CLOTH),
      ...[0.26, 0.53, 0.8].map((y) => board(0.08, y, 0.012, 0.085, 0.01, 0.01, WOOD)),
    ).place([0, 1.6, 0.47], [0, 0, 0.5 + (k * Math.PI) / 2])
  const hub = spin(
    [
      [0, 0.1],
      [0.05, 0.1],
      [0.05, 0.5],
      [0, 0.54],
    ],
    7,
  )
    .fill(WOOD_DARK, 0)
    .place([0, 1.6, 0], [Math.PI / 2, 0, 0])
  return {
    cap: { shape: cap, material: { roughness: 0.7 } },
    mill: {
      shape: merge(
        foot,
        tower,
        hub,
        ...[0, 1, 2, 3].map(sail),
        // the door with its frame, and a window
        board(0, 0.52, 0.37, 0.12, 0.23, 0.03, WOOD),
        board(0, 0.5, 0.385, 0.09, 0.2, 0.025, rgb(0x3f7a5a)),
        board(0, 1.08, 0.305, 0.075, 0.085, 0.02, WOOD),
        board(0, 1.08, 0.314, 0.053, 0.063, 0.018, rgb(0x34505c)),
      ),
      material: { roughness: 0.8 },
    },
  }
}
export const view: PictureView = { az: 26, el: 10 }
