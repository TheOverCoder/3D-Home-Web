import { blob, lathe, merge, rgb, Shape, spin, tube, type V3 } from '../../lib/sculpt'
import { leafy, lump, PAINT } from '../../models/kit/decor'
import { mix, type Structure } from '../../models/structures'
import type { PictureView } from '../types'

const ROOF = rgb(0x3f8582)
const FLOOR = rgb(0xb98a5a)
const FLOOR_EDGE = rgb(0x8f673f)
const GOLD = rgb(0xe0a83a)
const ROSES = [rgb(0xe8628c), rgb(0xf7b3c6), rgb(0xf4e3df)]

/** The six corners, `r` out at a height, one on each side of the front (+z). */
const corner = (k: number, r: number, y: number): V3 => [Math.cos((k / 6) * Math.PI * 2) * r, y, Math.sin((k / 6) * Math.PI * 2) * r]
/** A flat face through these points, with corners of its own (so its edges are sharp), facing `out`. */
function face(s: Shape, points: V3[], out: V3) {
  const [a, b, c] = points
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const facing = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2]
  const at = points.map((p) => s.vertex(...p))
  for (let k = 1; k + 1 < at.length; k++) s.tri(at[0], at[facing > 0 ? k : k + 1], at[facing > 0 ? k + 1 : k])
}

const POSTS = 1.25
/** The roof's line from its eave to its point: how far out, how high. */
const LINE: [number, number][] = [
  [1.62, 2.18],
  [0.78, 2.66],
  [0.07, 3.3],
]

/** The panel over an opening, cut to an arch from post to post, 4 cm thick; its top is up inside the roof. */
function arch(k: number): Shape {
  const s = new Shape()
  const [a, b] = [corner(k, POSTS, 0), corner(k + 1, POSTS, 0)]
  const mid = (k + 0.5) * (Math.PI / 3)
  const n: V3 = [Math.cos(mid), 0, Math.sin(mid)]
  const at = (t: number, y: number, side: number): V3 => [a[0] + (b[0] - a[0]) * t + n[0] * side * 0.02, y, a[2] + (b[2] - a[2]) * t + n[2] * side * 0.02]
  const low = (t: number) => 2.08 - 0.36 * Math.abs(2 * t - 1) ** 2.4
  const cuts = [0, 0.14, 0.5, 0.86, 1]
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [t0, t1] = [cuts[i], cuts[i + 1]]
    for (const side of [1, -1]) face(s, [at(t0, low(t0), side), at(t1, low(t1), side), at(t1, 2.32, side), at(t0, 2.32, side)], [n[0] * side, 0, n[2] * side])
    face(s, [at(t0, low(t0), 1), at(t1, low(t1), 1), at(t1, low(t1), -1), at(t0, low(t0), -1)], [0, -1, 0])
  }
  for (const t of [0, 1]) face(s, [at(t, low(t), 1), at(t, low(t), -1), at(t, 2.32, -1), at(t, 2.32, 1)], [(b[0] - a[0]) * (t - 0.5), 0, (b[2] - a[2]) * (t - 0.5)])
  return s
}

/** A garden house, six-sided and open all round, 3.7 m to its gilt point: white posts and arches on a floor of boards laid
 *  flat on the grass (you walk in), a pointed roof of teal shingles, a rose bush at the foot of each post. */
export function make(): Structure<'wood' | 'roof'> {
  const floor = new Shape()
  const rim = Array.from({ length: 6 }, (_, k) => k)
  face(floor, rim.map((k) => corner(k, 1.42, 0.025)), [0, 1, 0]) // prettier-ignore
  floor.fill(FLOOR, 0)
  const edge = new Shape()
  for (const k of rim) face(edge, [corner(k, 1.42, 0.025), corner(k + 1, 1.42, 0.025), corner(k + 1, 1.45, -0.01), corner(k, 1.45, -0.01)], corner(k + 0.5, 1, 0))
  edge.fill(FLOOR_EDGE, 0).surface(0)

  const posts = rim.map((k) => {
    const at = corner(k, POSTS, 0)
    return lathe([[0.11, 0], [0.11, 0.34], [0.07, 0.4], [0.07, 2.3]], { seg: 4, steps: 1 }).place(at, [0, Math.PI / 4 - (k / 6) * Math.PI * 2, 0]) // prettier-ignore
  })
  const white = merge(...posts, ...rim.map(arch))
    .paint(() => PAINT, 1)
    .shade((_x, y) => (y > 1.5 ? 0.97 : 0.84 + 0.13 * Math.min(1, y / 0.5)))
    .surface(0)

  // a rose bush in bloom at the foot of each post (none between them: every side is a way in)
  const bushes: Shape[] = []
  const blooms: Shape[] = []
  for (const k of rim) {
    const [x, , z] = corner(k, POSTS + 0.02, 0)
    const r = 0.25 + 0.03 * Math.sin(k * 2.2)
    bushes.push(lump(r, [x, r * 0.95, z], 40 + k * 7, [1, 0.95, 1], 1))
    // four on each: three round its shoulders, one near its top
    for (let i = 0; i < 4; i++) {
      const a = (k / 6) * Math.PI * 2 + 0.5 + i * 2.1
      const up = i === 3 ? 1.1 : 0.45
      blooms.push(
        blob(0.07, 0)
          .place([x + Math.cos(a) * Math.cos(up) * r, r * 0.95 + Math.sin(up) * r * 0.95, z + Math.sin(a) * Math.cos(up) * r], [a, i, 0])
          .fill(ROSES[(i + k) % 3], 0),
      )
    }
  }
  const green = leafy(merge(...bushes), rgb(0x3f6e33), rgb(0x6a9a46), 0, 0.45, 9)
  const roses = merge(green, ...blooms).surface(0)

  const shell = new Shape()
  for (const k of rim) {
    const out = corner(k + 0.5, 1, 1)
    for (let i = 0; i + 1 < LINE.length; i++) face(shell, [corner(k, ...LINE[i]), corner(k + 1, ...LINE[i]), corner(k + 1, ...LINE[i + 1]), corner(k, ...LINE[i + 1])], out)
  }
  shell.paint((_x, y) => mix(ROOF, rgb(0x2f6a69), y < 2.3 ? 0.35 : 0), 0)
  // its white edge, and its ceiling
  const trim = new Shape()
  for (const k of rim) face(trim, [corner(k, 1.62, 2.18), corner(k + 1, 1.62, 2.18), corner(k + 1, 1.62, 2.1), corner(k, 1.62, 2.1)], corner(k + 0.5, 1, 0))
  for (const k of rim) face(trim, [corner(k, 1.62, 2.1), corner(k + 1, 1.62, 2.1), [0, 2.56, 0]], [0, -1, 0])
  const ribs = rim.map((k) => tube(LINE.map(([r, y]) => corner(k, r, y)), [0.035, 0.03, 0.03], { seg: 3, steps: 1, caps: [true, false] })) // prettier-ignore
  const pale = merge(trim, ...ribs)
    .paint(() => PAINT, 0)
    .surface(0)
  const finial = spin([[0.11, 3.22], [0.11, 3.3], [0.045, 3.35], [0.1, 3.45], [0.03, 3.55], [0, 3.74]], 6).fill(GOLD, 0).surface(0) // prettier-ignore
  return {
    wood: { shape: merge(floor, edge, white, roses), material: { roughness: 0.75, surface: { kind: 'boards', size: 0.6, tone: 0.35 } }, castShadow: false },
    roof: { shape: merge(shell, pale, finial), material: { roughness: 0.7, surface: { kind: 'shingle', size: 0.9, tone: 0.45 } } },
  }
}

export const view: PictureView = { az: -20, el: 9 }
