import { fbm3, lathe, loft, merge, rgb, Shape, smoothstep, spin, type V3 } from '../../lib/sculpt'
import { STONE, STONE_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'

const FACE = rgb(0xefe6d0)
const GOLD = rgb(0xd99a1e)
const PATINA = rgb(0x2f8a78)

/** The dial: its radius, half its thickness, how far it leans up from lying flat, its middle's height. */
const R = 0.52
const T = 0.05
const LEAN = 0.95
const HIGH = 1.06
/** Where the blade stands from: up the face (in the dial's own frame its face is +y, its top −z). */
const ROOT = -0.2

/** From the dial's frame (lying flat round the origin) to where it stands: its face up and to the front. */
const leaning = (s: Shape) => s.place([0, 0, 0], [LEAN, 0, 0]).place([0, HIGH, 0])

/** Cut stone, eight sided, from a profile [radius, height] bottom to top: every face flat, with edges of its own, and
 *  closed on top. `top` is each corner's height at the last ring (a slanting cut). */
function cut(profile: [number, number][], top: (z: number) => number): Shape {
  const s = new Shape()
  const corner = (i: number, k: number): V3 => {
    const a = ((k + 0.5) / 8) * Math.PI * 2
    const [r, y] = profile[i]
    const z = Math.sin(a) * r
    return [Math.cos(a) * r, i === profile.length - 1 ? top(z) : y, z]
  }
  const last = profile.length - 1
  for (let k = 0; k < 8; k++) {
    for (let i = 0; i < last; i++) {
      const [a, b, c, d] = [corner(i, k), corner(i + 1, k), corner(i, k + 1), corner(i + 1, k + 1)].map((p) => s.vertex(...p))
      s.tri(a, b, c)
      s.tri(c, b, d)
    }
    const [m, a, b] = [[0, top(0), 0] as V3, corner(last, k), corner(last, k + 1)].map((p) => s.vertex(...p))
    s.tri(m, b, a)
  }
  return s
}

/**
 * A stone sundial: a round dial leaning on an octagonal pillar on two steps, a blade of green bronze standing out of its
 * face from a gold sun, the hours in gold round its lower edge. The blade is of the part that casts, so its shadow truly
 * falls among the hours; the gold casts nothing (the sun's budget).
 */
export function make(): Structure<'stone' | 'gold'> {
  // (the pillar's top is cut to the dial's slant, inside its stone)
  const pillar = cut(
    [
      [0.46, -0.01],
      [0.46, 0.13],
      [0.34, 0.13],
      [0.34, 0.26],
      [0.21, 0.26],
      [0.14, 0.36],
      [0.13, 0.8],
      [0.16, HIGH],
    ],
    (z) => HIGH - z * Math.tan(LEAN),
  ).paint((x, y, z) => mix(STONE, STONE_DARK, 0.6 * smoothstep(0.35, 0.8, fbm3(x * 4, y * 4, z * 4, 17))), 0)
  const plate = lathe(
    [
      [R, -T],
      [R, T],
    ],
    { seg: 24, steps: 1, caps: [true, true] },
  )
  const ends = plate.ends ?? plate.count
  plate.paint((_x, y, _z, k) => (k >= ends && y > 0 ? FACE : STONE), 0)
  // the blade: low at its root, standing highest over the hours
  const blade = loft(
    [
      { c: [0, T, ROOT - 0.02], rx: 0.02, ry: 0.012 },
      { c: [0, T + 0.12, 0.18], rx: 0.03, ry: 0.16 },
    ],
    { seg: 4, steps: 1, caps: [true, true] },
  ).fill(PATINA, 0)

  const rim = spin(
    [
      [R - 0.02, T - 0.01],
      [R - 0.045, T + 0.02],
      [R - 0.07, T - 0.01],
    ],
    24,
  )
  const sun = lathe(
    [
      [0.075, T - 0.01],
      [0.06, T + 0.022],
      [0, T + 0.032],
    ],
    { seg: 12, steps: 1 },
  ).place([0, 0, ROOT])
  /** A bar lying on the face from one distance to another out of a point, that way round (0: straight down the face). */
  const bar = (z: number, a: number, from: number, to: number, w0: number, w1: number) =>
    loft(
      [
        { c: [Math.sin(a) * from, T, z + Math.cos(a) * from], rx: w0, ry: 0.012 },
        { c: [Math.sin(a) * to, T, z + Math.cos(a) * to], rx: w1, ry: w1 ? 0.012 : 0 },
      ],
      { seg: 4, steps: 1, caps: [true, true] },
    )
  const rays = Array.from({ length: 8 }, (_, k) => bar(ROOT, ((k + 0.5) / 8) * Math.PI * 2, 0.06, 0.14, 0.026, 0))
  // nine hours round the lower edge, every other one long
  const hours = Array.from({ length: 9 }, (_, k) => bar(0, (k - 4) * 0.42, k % 2 ? 0.35 : 0.28, 0.42, k % 2 ? 0.012 : 0.016, k % 2 ? 0.018 : 0.03))
  return {
    stone: { shape: merge(pillar, leaning(merge(plate, blade))), material: { roughness: 0.9, detail: { scale: 14, bump: 0.03, shade: 0.05 } } },
    gold: { shape: leaning(merge(rim, sun, ...rays, ...hours)).fill(GOLD, 0), material: { roughness: 0.4, metalness: 0.35 }, castShadow: false },
  }
}
