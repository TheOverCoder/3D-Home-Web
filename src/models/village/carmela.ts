import { merge, rgb, Shape, tube, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import type { Structure } from '../structures'
import { tone } from '../wildsKit'

// What Carmela paints (../rooms/carmela.ts is her room): flat, simple shapes in bright colours, one laid over another
// as cut paper is, so a picture reads from across a room or a yard. Her big one is the player's own farm: a try at it, half done, on
// the easel in her room, and finished on an easel of its own, her gift for the farm.

export type Point = readonly [number, number]

/** The canvas's cloth, and the wood of an easel. */
export const LINEN = rgb(0xf7f3e8)
export const EASEL = rgb(0xc08d55)
const GOLD = rgb(0xe0a83e)

/** A patch of paint: an outline in the xy plane (counter-clockwise seen from +z, bulging), its face at `z1`, closed
 *  behind by a point at `z0`, buried in what it lies on. 2 triangles a point less 2. */
export function patch(points: readonly Point[], z0: number, z1: number, color: V3): Shape {
  const s = new Shape()
  const n = points.length
  const face = points.map(([x, y]) => s.vertex(x, y, z1, color, 0))
  for (let k = 1; k + 1 < n; k++) s.tri(face[0], face[k], face[k + 1])
  const rim = points.map(([x, y]) => s.vertex(x, y, z1, color, 0))
  const back = s.vertex(points.reduce((a, p) => a + p[0], 0) / n, points.reduce((a, p) => a + p[1], 0) / n, z0, color, 0)
  for (let k = 0; k < n; k++) s.tri(back, rim[(k + 1) % n], rim[k])
  return s
}
export const rect = (x0: number, x1: number, y0: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] // prettier-ignore
export const round = (x: number, y: number, rx: number, ry = rx, n = 8): Point[] =>
  Array.from({ length: n }, (_, k): Point => [x + rx * Math.cos(((k + 0.5) / n) * Math.PI * 2), y + ry * Math.sin(((k + 0.5) / n) * Math.PI * 2)])

/** A canvas `w` × `h`, standing on its lower edge at the origin, its face to +z at `THICK`; `on(k)` lays a patch on it
 *  as its k-th layer (1 the lowest). */
export const THICK = 0.03
export const canvas = (w: number, h: number) => cuboid(box(-w / 2, w / 2, 0, h, 0, THICK), { color: LINEN })
export const on = (k: number, points: readonly Point[], color: number) => patch(points, THICK - 0.012, THICK + k * 0.0045, rgb(color))

/** The player's farm as she sees it, 1.2 × 0.9 m: the red barn and its silo, a tree, the beds, a big sun, a purple cow.
 *  Not `done`: the near corner is bare cloth still. */
export function farmPicture(done: boolean): Shape {
  const L = 0.565
  const beds = [0xb5652f, 0x3f8f3a, 0xf08a24, 0x8a4a2a].slice(0, done ? 4 : 2)
  return merge(
    canvas(1.2, 0.9),
    on(1, rect(-L, L, 0.3, 0.865), 0x74c0ea),
    on(2, round(0.37, 0.66, 0.16), 0xffe58f),
    on(3, round(0.37, 0.66, 0.105, 0.105, 10), 0xffb91a),
    on(2, round(-0.42, 0.73, 0.1, 0.045), 0xffffff),
    on(3, round(-0.32, 0.755, 0.085, 0.05), 0xffffff),
    on(2, [[-L, 0.3], [0.3, 0.3], [0.16, 0.42], [-0.02, 0.52], [-0.24, 0.55], [-L, 0.46]], 0x8f9fe0), // prettier-ignore
    on(3, [[-0.1, 0.3], [L, 0.3], [L, 0.45], [0.42, 0.48], [0.24, 0.45], [0.06, 0.38]], 0x4fae8f), // prettier-ignore
    on(4, done ? rect(-L, L, 0.035, 0.34) : [[-L, 0.035], [0.2, 0.035], [L, 0.27], [L, 0.34], [-L, 0.34]], 0x8cc63f), // prettier-ignore
    // the beds, running out to the hills
    ...beds.map((c, k) => on(5, [[-0.02 + k * 0.14, 0.035], [0.085 + k * 0.14, 0.035], [0.16 + k * 0.065, 0.29], [0.115 + k * 0.065, 0.29]], c)), // prettier-ignore
    // the barn: its roof behind its red front, the door, the loft's light
    on(5, [[-0.48, 0.45], [-0.12, 0.45], [-0.17, 0.59], [-0.3, 0.67], [-0.43, 0.59]], 0x6d2b52), // prettier-ignore
    on(6, [[-0.44, 0.25], [-0.16, 0.25], [-0.16, 0.46], [-0.2, 0.56], [-0.3, 0.62], [-0.4, 0.56], [-0.44, 0.46]], 0xe0402f), // prettier-ignore
    on(7, rect(-0.36, -0.24, 0.25, 0.4), 0xfff4dc),
    on(7, rect(-0.33, -0.27, 0.46, 0.52), 0xffd23f),
    on(5, rect(-0.1, -0.01, 0.27, 0.56), 0xdfeaf2),
    on(6, round(-0.055, 0.565, 0.052, 0.045), 0x3f7fc4),
    on(5, rect(0.3, 0.33, 0.3, 0.42), 0x7a4a2a),
    on(6, round(0.315, 0.47, 0.09, 0.085), 0x2f8a4a),
    // the cow, purple
    on(5, rect(-0.37, -0.345, 0.075, 0.14), 0x6a48a8),
    on(5, rect(-0.27, -0.245, 0.075, 0.14), 0x6a48a8),
    on(6, round(-0.31, 0.16, 0.095, 0.055), 0x9a6fd6),
    on(7, round(-0.2, 0.19, 0.042, 0.036), 0x7d55bf),
  )
}

/** How an easel's front legs lean back: this much for each metre up. */
const LEAN = 0.14
export const EASEL_TILT = Math.atan(LEAN)

/** An easel `tall` metres high, its canvas's lower edge to stand at `easelAt(shelf)`: two legs in front leaning
 *  together, one behind, a shelf at height `shelf`. */
export const easelAt = (shelf: number): V3 => [0, shelf + 0.012, 0.15 - LEAN * shelf]
export function easel(tall: number, shelf: number, color: V3 = EASEL): Shape {
  const leg = (a: V3, b: V3) => tube([a, b], 0.03, { seg: 4, steps: 1, caps: [true, true] }).fill(color, 0)
  const z = 0.12
  const [, y, front] = easelAt(shelf)
  return merge(
    leg([-0.47, 0, z], [-0.07, tall, z - LEAN * tall]),
    leg([0.47, 0, z], [0.07, tall, z - LEAN * tall]),
    leg([0, 0, -0.4], [0, tall - 0.05, z - LEAN * tall - 0.02]),
    cuboid(box(-0.56, 0.56, y - 0.045, y + 0.004, front - 0.05, front + 0.085), { color: tone(color, 0.86) }),
  )
}

/** Carmela's gift: the farm's own picture, finished and framed, on an easel out of doors. Its face to +z, 1.95 m high,
 *  within 0.68 × 0.44 m of its middle. A heart on its back, for whoever walks round it. */
export function farmPainting(): Structure<'painting'> {
  const [w, h, f] = [0.6, 0.9, 0.035]
  const rail = (x0: number, x1: number, y0: number, y1: number) => cuboid(box(x0, x1, y0, y1, -0.012, THICK + 0.035), { color: GOLD })
  const heart = [round(-0.045, 0, 0.055, 0.055, 6), round(0.045, 0, 0.055, 0.055, 6), [[-0.092, -0.025], [0, -0.125], [0.092, -0.025]] as Point[]] // prettier-ignore
  const picture = merge(
    farmPicture(true),
    rail(-w - f, w + f, -0.004, f),
    rail(-w - f, w + f, h - f, h + f),
    rail(-w - f, -w + f, f, h - f),
    rail(w - f, w + f, f, h - f),
    ...heart.map((p, k) => patch(p, -0.012, 0.006 + k * 0.002, rgb(0xe8556a)).place([0.34, 0.6, 0], [0, Math.PI, 0])),
  )
  const shape = merge(easel(1.95, 0.72), picture.place(easelAt(0.72), [-EASEL_TILT, 0, 0]))
  return { painting: { shape, material: { roughness: 0.8 } } }
}
