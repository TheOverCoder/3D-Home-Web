import { lathe, merge, rgb, Shape, smoothstep, tube, type SculptMaterialOptions, type V3 } from '../../lib/sculpt'
import { facing, leafy, LEAVES, onSurface, WOOD, WOOD_DARK } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'

/** A sawn timber or a cut stone: a plain box round `at`, its half sizes given (12 triangles: what casts a shadow). */
export function timber(at: V3, half: V3): Shape {
  const s = new Shape()
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const [u, v] = side > 0 ? [(axis + 1) % 3, (axis + 2) % 3] : [(axis + 2) % 3, (axis + 1) % 3]
      const corner = (a: number, b: number) => {
        const p: V3 = [0, 0, 0]
        p[axis] = side * half[axis]
        p[u] = a * half[u]
        p[v] = b * half[v]
        return s.vertex(...p)
      }
      const [a, b, c, d] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
      s.tri(a, b, c)
      s.tri(a, c, d)
    }
  return s.place(at)
}

/** An open rose, facing up: petals out to `r`, its heart deeper (20 triangles). */
const rose = (r: number, petal: V3, heart: V3) =>
  lathe(
    [
      [0, -0.02],
      [r, 0.012],
      [r * 0.5, r * 0.62],
      [0, r * 0.4],
    ],
    { seg: 5, steps: 1 },
  ).paint((x, _y, z) => mix(heart, petal, smoothstep(r * 0.1, r * 0.9, Math.hypot(x, z))), 0)

/** A climbing rose's leaves, as one lumpy stem of them: points with the radius there, closed at a point where it is 0. */
const vine = (points: [number, number, number, number][], seed: number) =>
  tube(
    points.map(([x, y, z]): V3 => [x, y, z]),
    points.map((p) => p[3]),
    { seg: 7, steps: 1, caps: [points[0][3] > 0, false], shape: (a, t) => 1 + 0.16 * Math.sin(a * 2 + seed * 1.7 + t * 23) },
  )

/** The leaves' own grain, finer than a bush's: on lumps this wide a bush's reads as dark blocks. */
const FINE_LEAVES: SculptMaterialOptions = { ...LEAVES, detail: { scale: 20, bump: 0.22, shade: 0.4 } }

const ROSES: [V3, V3][] = [
  [rgb(0xe8436e), rgb(0x9c1438)],
  [rgb(0xf7a6bd), rgb(0xd0416c)],
  [rgb(0xfbe9dc), rgb(0xf0a898)],
]

/** A pergola to walk through (along z): four posts, two beams, rafters across, 2.4 m high; roses climb three of its
 *  posts and lie along its top. */
export function make(): Structure<'wood' | 'roses'> {
  const frame: Shape[] = []
  for (const x of [-0.86, 0.86]) {
    for (const z of [-0.74, 0.74]) {
      frame.push(timber([x, 1.09, z], [0.065, 1.11, 0.065]))
      // a brace from the post up to its beam
      frame.push(timber([0, 0, 0], [0.032, 0.25, 0.032]).place([x, 1.99, z - Math.sign(z) * 0.18], [-Math.sign(z) * 0.79, 0, 0]))
    }
    frame.push(timber([x, 2.24, 0], [0.045, 0.075, 1.04]))
  }
  for (let k = 0; k < 6; k++) frame.push(timber([0, 2.35, -0.9 + k * 0.36], [1.16, 0.055, 0.036]))
  const wood = merge(...frame)
    .paint((_x, y) => mix(WOOD, WOOD_DARK, 0.25 * smoothstep(0.5, 0, y)), 1)
    .surface(0)

  // the leaves: up three posts from the ground, along both sides of the top and across its front
  const green = merge(
    vine([[-0.87, 0, 0.76, 0.1], [-0.92, 0.36, 0.8, 0.19], [-0.86, 0.72, 0.79, 0.12], [-0.9, 1.12, 0.8, 0.2], [-0.86, 1.5, 0.78, 0.15], [-0.9, 1.92, 0.78, 0.25], [-0.86, 2.3, 0.74, 0]], 1), // prettier-ignore
    vine([[0.87, 0, 0.76, 0.09], [0.91, 0.42, 0.8, 0.16], [0.86, 0.86, 0.79, 0.11], [0.91, 1.3, 0.8, 0.18], [0.86, 1.66, 0.79, 0.14], [0.91, 2.0, 0.78, 0.25], [0.86, 2.3, 0.74, 0]], 2), // prettier-ignore
    vine([[0.87, 0, -0.76, 0.1], [0.92, 0.5, -0.8, 0.18], [0.87, 0.95, -0.78, 0.13], [0.91, 1.5, -0.8, 0.2], [0.87, 2.3, -0.74, 0]], 3), // prettier-ignore
    vine([[-0.94, 2.32, 1.12, 0], [-0.96, 2.36, 0.84, 0.27], [-0.9, 2.4, 0.42, 0.19], [-0.96, 2.4, 0.02, 0.26], [-0.9, 2.4, -0.42, 0.17], [-0.95, 2.38, -0.76, 0.22], [-0.92, 2.34, -1.08, 0]], 4), // prettier-ignore
    vine([[0.94, 2.32, 1.1, 0], [0.97, 2.36, 0.8, 0.26], [0.91, 2.4, 0.38, 0.18], [0.97, 2.4, -0.08, 0.27], [0.92, 2.4, -0.5, 0.18], [0.95, 2.38, -0.82, 0.23], [0.92, 2.34, -1.1, 0]], 5), // prettier-ignore
    vine([[-0.8, 2.42, 0.86, 0], [-0.52, 2.43, 0.9, 0.2], [-0.16, 2.4, 0.88, 0.14], [0.2, 2.44, 0.9, 0.2], [0.5, 2.41, 0.88, 0.14], [0.82, 2.42, 0.86, 0]], 6), // prettier-ignore
  )
  const leaves = leafy(green, rgb(0x376a30), rgb(0x7ab04e), 0.1, 2.5, 223)

  // the roses: each from a point inside the leaves, on the side it looks out to
  const spots: [V3, V3][] = [
    [
      [-0.92, 0.34, 0.8],
      [-0.4, 0.2, 1],
    ],
    [
      [-0.88, 0.95, 0.8],
      [0.5, 0.2, 1],
    ],
    [
      [-0.9, 1.2, 0.8],
      [-0.8, 0.2, 0.6],
    ],
    [
      [-0.87, 1.6, 0.78],
      [0.3, 0.1, 1],
    ],
    [
      [-0.9, 1.98, 0.78],
      [-0.5, 0.1, 1],
    ],
    [
      [0.92, 1.36, 0.8],
      [-0.2, 0.1, 1],
    ],
    [
      [0.9, 1.94, 0.78],
      [0.5, 0.1, 1],
    ],
    [
      [0.9, 0.42, 0.8],
      [-0.4, 0.1, 1],
    ],
    [
      [0.89, 0.92, 0.79],
      [0.6, 0.1, 1],
    ],
    [
      [0.92, 0.55, -0.8],
      [1, 0.2, 0.2],
    ],
    [
      [0.91, 1.5, -0.8],
      [0.8, 0.2, 0.7],
    ],
    [
      [-0.96, 2.38, 0.84],
      [0.1, 0.5, 1],
    ],
    [
      [-0.96, 2.4, 0.3],
      [-1, 0.5, 0],
    ],
    [
      [-0.96, 2.4, -0.3],
      [-0.8, 0.9, 0],
    ],
    [
      [-0.5, 2.43, 0.9],
      [0, 0.3, 1],
    ],
    [
      [-0.15, 2.4, 0.88],
      [0, 0.8, 0.8],
    ],
    [
      [0.22, 2.44, 0.9],
      [0, 0.15, 1],
    ],
    [
      [0.5, 2.41, 0.88],
      [0.1, 0.7, 0.9],
    ],
    [
      [0.97, 2.37, 0.78],
      [0.2, 0.3, 1],
    ],
    [
      [0.97, 2.4, -0.05],
      [1, 0.4, 0],
    ],
  ]
  const roses = spots.flatMap(([from, dir], k) => {
    const hit = onSurface(green, from, dir, 0.6)
    if (!hit) return []
    const [petal, heart] = ROSES[k % 3]
    return [facing(rose(0.088 + 0.014 * (k % 2), petal, heart), hit.point, [dir[0], dir[1] + 0.25, dir[2]], k)]
  })
  return {
    wood: { shape: wood, material: { roughness: 0.8 } },
    // (the frame makes the shadow: the leaves lie along it)
    roses: { shape: merge(leaves, ...roses), material: FINE_LEAVES, castShadow: false },
  }
}
