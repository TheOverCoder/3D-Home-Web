import { lathe, merge, rgb, smoothstep, tube, type V3 } from '../../lib/sculpt'
import { GLASS_MAT } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'

const BRASS = rgb(0xd39c50)
const BRASS_LIGHT = rgb(0xf0c468)
const BRASS_DARK = rgb(0x866240)
const AMBER = rgb(0xffc05a)
const RUBY = rgb(0xe06a48)

const SIDES = 8
const METAL = { roughness: 0.38, metalness: 0.35 }

/** A big brass lantern to stand on the ground, 1.1 m high: a stepped foot, a belly of amber and red glass behind eight
 *  brass ribs, a dome with a ring to carry it by. */
export function make(): Structure<'brass' | 'ribs' | 'glass'> {
  const polished =
    (low: number, high: number) =>
    (_x: number, y: number): V3 =>
      mix(BRASS_DARK, BRASS, smoothstep(low, high, y))
  const foot = lathe([[0, 0], [0.29, 0], [0.29, 0.05], [0.17, 0.12], [0.2, 0.24], [0.24, 0.27], [0, 0.28]], { seg: SIDES, steps: 1 }).paint(polished(0, 0.2), 0) // prettier-ignore
  const dome = lathe([[0, 0.8], [0.28, 0.81], [0.2, 0.92], [0.07, 1.0], [0.05, 1.06], [0, 1.08]], { seg: SIDES, steps: 1 }).paint(polished(0.76, 0.9), 0) // prettier-ignore
  const belly: [number, number][] = [
    [0.2, 0.26],
    [0.275, 0.42],
    [0.275, 0.64],
    [0.2, 0.82],
  ]
  const ribs = Array.from({ length: SIDES }, (_, k) => {
    const a = (k / SIDES) * Math.PI * 2
    return tube(
      belly.map(([r, y]): V3 => [Math.cos(a) * (r + 0.004), y, Math.sin(a) * (r + 0.004)]),
      0.013,
      { seg: 3, steps: 1 },
    ).fill(BRASS_LIGHT, 0)
  })
  const ring = tube(
    Array.from({ length: 9 }, (_, k): V3 => {
      const a = -Math.PI / 2 + (k / 8) * Math.PI * 2
      return [Math.cos(a) * 0.07, 1.13 + Math.sin(a) * 0.07, 0]
    }),
    0.013,
    { seg: 4, steps: 1 },
  ).fill(BRASS_LIGHT, 0)
  const glass = lathe(
    belly.map(([r, y]): [number, number] => [r - 0.012, y]),
    { seg: SIDES, steps: 1 },
  ).paint((x, _y, z) => {
    // (from amber to red and back from rib to rib)
    return (Math.round((Math.atan2(z, x) / (Math.PI * 2)) * SIDES) + SIDES) % 2 ? RUBY : AMBER
  }, 0)
  return {
    brass: { shape: merge(foot, dome), material: METAL },
    ribs: { shape: merge(...ribs, ring), material: METAL, castShadow: false },
    glass: { shape: glass, material: GLASS_MAT, castShadow: false },
  }
}
