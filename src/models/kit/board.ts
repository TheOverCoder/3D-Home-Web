import { Shape, type V3 } from '../../lib/sculpt'

// The plainest piece there is: a flat face, and a board of six of them.

export type Paint = V3 | ((x: number, y: number, z: number) => V3)
const colourAt = (paint: Paint, p: V3) => (typeof paint === 'function' ? paint(p[0], p[1], p[2]) : paint)

/** A flat face of four corners, anticlockwise seen from outside, with corners of its own (its edges stay crisp). */
export function face(s: Shape, a: V3, b: V3, c: V3, d: V3, paint: Paint) {
  const [i, j, k, l] = [a, b, c, d].map((p) => s.vertex(p[0], p[1], p[2], colourAt(paint, p), 0))
  s.tri(i, j, k)
  s.tri(i, k, l)
}

/** A board: a box with crisp edges round (x, y, z), by half-sizes. Twelve triangles: what a station
 *  of the kitchen lane and a light piece of the yard are built from. */
export function board(x: number, y: number, z: number, hx: number, hy: number, hz: number, paint: Paint): Shape {
  const s = new Shape()
  const at = (sx: number, sy: number, sz: number): V3 => [x + sx * hx, y + sy * hy, z + sz * hz]
  // the four corners round the bottom and round the top, the same way round
  const ring = (sy: number) => [at(-1, sy, -1), at(1, sy, -1), at(1, sy, 1), at(-1, sy, 1)]
  const b = ring(-1)
  const t = ring(1)
  face(s, t[0], t[3], t[2], t[1], paint)
  face(s, b[0], b[1], b[2], b[3], paint)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    face(s, b[i], t[i], t[j], b[j], paint)
  }
  return s
}
