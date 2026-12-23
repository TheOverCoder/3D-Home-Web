import { ellipsoid, merge, random, rgb, type Shape, spin, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import { mix, type Structure } from '../structures'
import { tone } from '../wildsKit'

// Naomi's gift for the farm, won with her last wish (src/farm/village/naomi.ts): the village's garden made small, a
// herb spiral.

const STONE = rgb(0xc2b59c)
const STONE_DARK = rgb(0x94866f)
const SOIL = rgb(0x5a4230)
const SAGE = rgb(0xa9bd97)
const LEAF = rgb(0x5f9a48)
const LEAF_DARK = rgb(0x3d6f3c)
const LAVENDER = rgb(0x8d6cc0)
const YELLOW = rgb(0xf0c23f)

/** A herb spiral: a wall of field stones winding up round a mound from the ground to its top, 1.6 m across and 0.9 m
 *  high with its herbs: some all the way up it, and a crown of lavender. */
export function herbSpiral(): Structure<'garden'> {
  const die = random(47)
  const out: Shape[] = []
  // the way up: at `t` (0 the foot … 1 the top) how far out, how far round, how high
  const TURNS = 1.9
  const way = (t: number) => {
    const r = 0.72 - 0.53 * t
    const a = t * TURNS * Math.PI * 2
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, a, r, y: 0.13 + 0.4 * t }
  }
  // the mound, drawn in as its wall is on the first turn; bare earth low down, green all over its top
  const mound = spin(
    [
      [0, 0],
      [0.72, 0],
      [0.7, 0.09],
      [0.37, 0.29],
      [0.17, 0.47],
      [0, 0.52],
    ],
    8,
    {
      ring: (i, a) => (i < 3 ? way(a / (TURNS * Math.PI * 2)).r / 0.72 : 1),
      paint: (i, a) => (i < 3 ? SOIL : mix(LEAF_DARK, LEAF, 0.35 + 0.35 * Math.sin(a * 3 + i))),
    },
  )
  out.push(mound)
  // the stones, each as long as its share of the way (their turn: along the wall)
  const stones = 20
  const long = (0.5 * (0.72 + 0.19) * TURNS * Math.PI * 2) / stones
  let t = 0
  for (let k = 0; k < stones; k++) {
    // (even steps along the wall: a stone's share of a turn grows as the way winds in)
    const share = (r: number) => long / (TURNS * Math.PI * 2 * r)
    const p = way(t + share(way(t).r) / 2)
    t += share(p.r)
    const high = p.y + (die() - 0.5) * 0.05
    const deep = Math.max(0, high - 0.3)
    const wide = 0.062 + die() * 0.02
    const color = mix(STONE_DARK, STONE, 0.25 + die() * 0.75)
    const h = long * 0.52
    out.push(
      cuboid(box(-wide, wide, deep, high, -h, h), (n) => ({ color: tone(color, n[1] > 0 ? 1.12 : 1) }))
        // (worn: narrower at the top)
        .warp((x, y, z) => (y > deep + 0.01 ? [x * 0.8, y, z * 0.88] : [x, y, z]))
        .place([p.x, 0, p.z], [(die() - 0.5) * 0.08, -p.a, 0]),
    )
  }
  // what grows on the mound: `a` round, half-way between the wall's first turn and its second
  const between = (a: number) => (way(a / (TURNS * Math.PI * 2)).r + way((a / (Math.PI * 2) + 1) / TURNS).r) / 2
  const ground = (r: number) => (r > 0.36 ? 0.28 - ((r - 0.36) / 0.3) * 0.2 : 0.28 + ((0.36 - r) / 0.19) * 0.18)
  const stalk = (x: number, y: number, z: number, tall: number, thick: number, lean: number, turn: number, stem: V3, head: V3) =>
    out.push(
      spin([[0, 0], [thick * 0.4, tall * 0.4], [thick, tall * 0.6], [0, tall]], 3, { paint: (i) => (i < 2 ? stem : i < 3 ? head : tone(head, 1.15)) }) // prettier-ignore
        .place([0, 0, 0], [lean, 0, 0])
        .place([x, y, z], [0, turn, 0]),
    )
  // the crown of lavender
  for (let k = 0; k < 7; k++) stalk(0, 0.48, 0, 0.38 + die() * 0.06, 0.044, k ? 0.5 : 0, k * 1.05, tone(SAGE, 0.8), LAVENDER)
  const herb = (a: number, n: number, tall: number, thick: number, stem: V3, head: V3) => {
    const r = between(a)
    for (let k = 0; k < n; k++) stalk(Math.cos(a) * r, ground(r) - 0.02, Math.sin(a) * r, tall * (0.9 + 0.2 * die()), thick, 0.55, (k / n) * Math.PI * 2 + a, stem, head)
  }
  herb(0.55, 4, 0.3, 0.066, LEAF_DARK, LEAF)
  herb(2.5, 4, 0.3, 0.052, LEAF, YELLOW)
  herb(4.2, 4, 0.3, 0.07, tone(SAGE, 0.8), SAGE)
  // cushions of thyme and mint low down
  for (const [a, c] of [[1.5, SAGE], [3.3, LEAF], [5.75, SAGE]] as const) out.push(ellipsoid(0.13, 0.1, 0.13, 5, 3).fill(c, 0).place([Math.cos(a) * between(a), ground(between(a)) + 0.03, Math.sin(a) * between(a)])) // prettier-ignore
  return { garden: { shape: merge(...out), material: { roughness: 0.9, detail: { scale: 16, bump: 0.01, shade: 0.14 } } } }
}
