import { ellipsoid, lathe, loft, merge, rgb, Shape, smoothstep, tube, type V3 } from '../../lib/sculpt'
import { PAINT, STONE, STONE_DARK } from '../../models/kit/decor'
import { slab, type Structure } from '../../models/structures'

const COPPER = rgb(0xc87a45)
const COPPER_DARK = rgb(0x8a4a28)
const MUZZLE = rgb(0xe8b083)
const VERDIGRIS = rgb(0x5fae98)

/** A flat plate cut to an outline (x, y), `half` thick each way along z, its edges sharp. */
function plate(outline: [number, number][], half: number): Shape {
  const s = new Shape()
  for (const side of [1, -1]) {
    const at = outline.map(([x, y]) => s.vertex(x, y, side * half))
    for (let k = 1; k + 1 < at.length; k++) s.tri(at[0], at[side > 0 ? k : k + 1], at[side > 0 ? k + 1 : k])
  }
  outline.forEach(([x, y], k) => {
    const [x1, y1] = outline[(k + 1) % outline.length]
    const [a, b, c, d] = [s.vertex(x, y, half), s.vertex(x, y, -half), s.vertex(x1, y1, -half), s.vertex(x1, y1, half)]
    s.tri(a, b, c)
    s.tri(a, c, d)
  })
  return s
}

const rod = (from: V3, to: V3, r: number, seg = 4) => tube([from, to], r, { seg, steps: 1, caps: [true, true] })

/** A copper cow, side on, her head to +x, her hooves at y = 0: a metre from nose to tail. */
function cow(): Shape {
  const line = (rings: [number, number, number, number][]) => rings.map(([x, y, rx, ry]) => ({ c: [x, y, 0] as V3, rx, ry }))
  const body = loft(line([[-0.44, 0.48, 0.07, 0.12], [-0.39, 0.45, 0.11, 0.18], [-0.24, 0.43, 0.13, 0.195], [-0.06, 0.42, 0.135, 0.2], [0.12, 0.435, 0.125, 0.19], [0.25, 0.47, 0.1, 0.18], [0.36, 0.55, 0.06, 0.11]]), { seg: 8, steps: 1, caps: [true, true] }) // prettier-ignore
  body.fill(COPPER, 0)
  // (two patches gone green, on her rump and her shoulder)
  body.pattern((x, y) => Math.max(1.15 - Math.hypot((x + 0.33) / 0.2, (y - 0.56) / 0.22), 1.15 - Math.hypot((x - 0.1) / 0.17, (y - 0.56) / 0.2)), VERDIGRIS)
  const head = loft(line([[0.31, 0.655, 0.055, 0.06], [0.39, 0.635, 0.075, 0.09], [0.5, 0.545, 0.05, 0.06], [0.53, 0.52, 0.062, 0.062], [0.585, 0.485, 0.055, 0.05]]), { seg: 7, steps: 1, caps: [true, true] }) // prettier-ignore
  head.fill(COPPER, 0).pattern((x) => (x > 0.515 ? 1 : 0), MUZZLE)
  const legs = ([[-0.37, 0.06], [-0.29, -0.06], [0.17, -0.06], [0.25, 0.05]] as const).map(([x, z]) => tube([[x, 0.42, z * 0.8], [x - 0.01, 0, z]], [0.055, 0.028], { seg: 5, steps: 1, caps: [false, true] })) // prettier-ignore
  const horns = [-1, 1].map((s) => tube([[0.345, 0.65, s * 0.025], [0.34, 0.76, s * 0.1], [0.4, 0.83, s * 0.09]], [0.026, 0.02, 0], { seg: 4, steps: 1 }).fill(MUZZLE, 0)) // prettier-ignore
  const ears = [-1, 1].map((s) => ellipsoid(0.022, 0.03, 0.065, 4, 3).place([0.31, 0.65, s * 0.09], [s * 0.35, 0, 0]))
  const tail = tube([[-0.4, 0.53, 0], [-0.51, 0.5, 0], [-0.53, 0.27, 0], [-0.54, 0.14, 0]], [0.018, 0.015, 0.028, 0], { seg: 4, steps: 1 }) // prettier-ignore
  const udder = ellipsoid(0.065, 0.06, 0.07, 5, 3).place([-0.2, 0.235, 0])
  const rest = merge(...legs, ...ears, tail, udder).fill(COPPER, 0)
  return merge(body, head, ...horns, rest)
}

/** A weather vane, 2.45 m: a white post on a stone foot, two crossed arrows on it, and over them a copper cow riding the
 *  long arrow the wind turns, her patches gone green. */
export function make(): Structure<'post' | 'copper'> {
  const foot = merge(slab(0.26, 0.26, -0.01, 0.13, 6, 8), slab(0.18, 0.18, 0.11, 0.25, 6, 8)).paint((_x, y) => (y > 0.12 && y < 0.14 ? STONE_DARK : STONE), 0)
  const shaft = slab(0.07, 0.07, 0.2, 1.11, 6, 8)
  const cap = lathe([[0, 1.09], [0.13, 1.09], [0.13, 1.15], [0.03, 1.22], [0, 1.22]], { seg: 8, steps: 1 }) // prettier-ignore
  const white = merge(shaft, cap)
    .paint(() => PAINT, 1)
    .shade((_x, y) => 0.82 + 0.18 * smoothstep(0.2, 0.55, y))

  const spindle = rod([0, 1.44, 0], [0, 1.88, 0], 0.022)
  const ball = ellipsoid(0.055, 0.055, 0.055, 6, 4).place([0, 1.555, 0])
  // the crossed arrows, still, on the diagonals: a head at one end of each, a feathered tail at the other
  const crossed = [0.6, 0.6 + Math.PI / 2].map((turn) =>
    merge(
      rod([-0.36, 1.555, 0], [0.34, 1.555, 0], 0.014),
      plate([[0.31, 1.63], [0.31, 1.48], [0.46, 1.555]], 0.012), // prettier-ignore
      plate([[-0.42, 1.62], [-0.38, 1.555], [-0.42, 1.49], [-0.31, 1.49], [-0.27, 1.555], [-0.31, 1.62]], 0.012), // prettier-ignore
    ).place([0, 0, 0], [0, turn, 0]),
  )
  // the arrow the wind turns, along x, the cow on it
  const arrow = merge(
    rod([-0.52, 1.86, 0], [0.5, 1.86, 0], 0.022),
    plate([[0.47, 1.97], [0.47, 1.75], [0.68, 1.86]], 0.016), // prettier-ignore
    plate([[-0.68, 1.97], [-0.6, 1.86], [-0.68, 1.75], [-0.5, 1.75], [-0.42, 1.86], [-0.5, 1.97]], 0.016), // prettier-ignore
  )
  // (the strip her hooves stand on)
  const strip = plate([[-0.46, 1.85], [0.34, 1.85], [0.34, 1.88], [-0.46, 1.88]], 0.08) // prettier-ignore
  const metal = merge(spindle, ball, ...crossed, arrow, strip).paint(() => COPPER_DARK, 0)
  const her = cow()
    .place([0, 1.87, 0])
    .shade((_x, y) => 0.72 + 0.28 * smoothstep(1.87, 2.2, y))
  return {
    post: { shape: merge(foot, white), material: { roughness: 0.8 } },
    copper: { shape: merge(metal, her).place([0, -0.25, 0]), material: { roughness: 0.4, metalness: 0.3 }, castShadow: false },
  }
}
