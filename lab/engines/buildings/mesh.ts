import { mixRgb, rgb, Shape, type V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'

// What the walls and roofs are put together from: flat faces, boxes and flat pieces laid on a wall, polygons cut by lines.
// Every face has corners of its own, so the light lies flat on it.

export type P2 = [number, number]
export const hex = (c: string): V3 => rgb(parseInt(c.slice(1), 16))
/** Back to a colour's text (the numbers are light, the text is as screens write it). */
export const text = (c: V3): string => '#' + c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('') // prettier-ignore
export const dark = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k]
export const mix = mixRgb
export const WHITE: V3 = [1, 1, 1]
export const BLACK: V3 = [0, 0, 0]

/** What is drawn as a part is and is made of something else: the trim's iron, its bare wood. It is a part of its own by it
 *  (`trim-iron`), in the same material, so a place draws no more for it. A closed piece is never cut in two. */
export const as = <K extends string>(put: Record<K, Shape>, part: K, is: Matter): Shape => ((put as Record<string, Shape>)[`${part}-${is}`] ??= new Shape())
/** Of such a name, the part it is drawn as, and what it says it is made of. */
export const drawnAs = <K extends string>(name: string) => name.split('-')[0] as K
/** Is a colour that of wood left as it is? */
export const woody = (c: V3) => {
  const [r, g, b] = c.map(Math.sqrt)
  const hue = (g - b) / (r - b || 1)
  return r > g && g > b && hue > 0.33 && hue < 0.64 && (r - b) / r < 0.7 && r + b < 1.24
}
/** What moves in the wind of a thing's parts: all that is drawn as its leaves are. */
export const swaying = (parts: object, much: number) => {
  const of = Object.keys(parts).filter((k) => drawnAs(k) === 'leaf')
  return of.length ? Object.fromEntries(of.map((k) => [k, much])) : undefined
}
export const madeOf = (name: string) => name.split('-')[1] as Matter | undefined

/** A flat face (counter-clockwise seen from outside, bulging), a fan from its first corner. `surf`: how much of the
 *  material's pattern shows on it. */
export function face(s: Shape, pts: readonly V3[], c: V3 | readonly V3[], surf = 1) {
  const many = typeof c[0] !== 'number'
  const v = pts.map((p, k) => {
    const i = s.vertex(p[0], p[1], p[2], many ? (c as V3[])[k] : (c as V3), 0)
    s.s[i] = surf
    return i
  })
  for (let k = 1; k + 1 < v.length; k++) s.tri(v[0], v[k], v[k + 1])
}

/** A wall to lay things on: a point of it, the way along it (left to right for who looks at it) and the way out. Up is y. */
export type Frame = { o: V3; u: V3; n: V3 }
export const at = (f: Frame, u: number, v: number, d: number): V3 => [f.o[0] + f.u[0] * u + f.n[0] * d, f.o[1] + v, f.o[2] + f.u[2] * u + f.n[2] * d]
/** The same wall, from another point along it, up it and out of it. */
export const moved = (f: Frame, u: number, v = 0, d = 0): Frame => ({ ...f, o: at(f, u, v, d) })
/** A wall facing `angle` round from +z (towards +x), its middle at x z. */
export const facing = (x: number, z: number, angle: number, y = 0): Frame => ({ o: [x, y, z], u: [Math.cos(angle), 0, -Math.sin(angle)], n: [Math.sin(angle), 0, Math.cos(angle)] })

/** A box on a wall, from u0 to u1 along it, v0 to v1 up, d0 to d1 out. `skip`: faces left out where nobody sees them
 *  (k the back, f the front, l r the ends, t b the top and the bottom). */
export function bar(s: Shape, f: Frame, u0: number, u1: number, v0: number, v1: number, d0: number, d1: number, c: V3, skip = '', surf = 0) {
  const p = (u: number, v: number, d: number) => at(f, u, v, d)
  if (!skip.includes('f')) face(s, [p(u0, v0, d1), p(u1, v0, d1), p(u1, v1, d1), p(u0, v1, d1)], c, surf)
  if (!skip.includes('k')) face(s, [p(u1, v0, d0), p(u0, v0, d0), p(u0, v1, d0), p(u1, v1, d0)], c, surf)
  if (!skip.includes('l')) face(s, [p(u0, v0, d0), p(u0, v0, d1), p(u0, v1, d1), p(u0, v1, d0)], c, surf)
  if (!skip.includes('r')) face(s, [p(u1, v0, d1), p(u1, v0, d0), p(u1, v1, d0), p(u1, v1, d1)], c, surf)
  if (!skip.includes('t')) face(s, [p(u0, v1, d1), p(u1, v1, d1), p(u1, v1, d0), p(u0, v1, d0)], c, surf)
  if (!skip.includes('b')) face(s, [p(u0, v0, d0), p(u1, v0, d0), p(u1, v0, d1), p(u0, v0, d1)], dark(c, 0.85), surf)
}
/** A box in the open, by its corners. */
export const boxAt = (s: Shape, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: V3, skip = '', surf = 0) =>
  bar(s, { o: [0, 0, 0], u: [1, 0, 0], n: [0, 0, 1] }, x0, x1, y0, y1, z0, z1, c, skip, surf)

/** A flat outline (bulging, counter-clockwise as seen from outside) laid on a wall and given a thickness. */
export function plate(s: Shape, f: Frame, pts: readonly P2[], d0: number, d1: number, c: V3, skip = '', surf = 0) {
  if (!skip.includes('f')) face(s, pts.map(([u, v]) => at(f, u, v, d1)), c, surf) // prettier-ignore
  if (!skip.includes('k')) face(s, [...pts].reverse().map(([u, v]) => at(f, u, v, d0)), c, surf) // prettier-ignore
  if (skip.includes('s')) return
  pts.forEach((p, k) => {
    const q = pts[(k + 1) % pts.length]
    face(s, [at(f, ...p, d1), at(f, ...p, d0), at(f, ...q, d0), at(f, ...q, d1)], c, surf)
  })
}
/** A stick between two points, square, `r` half its side. Its ends are open where `ends` is false (buried in something). */
export function stick(s: Shape, a: V3, b: V3, r: number, c: V3, ends = true, r2 = r, surf = 0) {
  const w: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l = Math.hypot(...w) || 1
  const t: V3 = [w[0] / l, w[1] / l, w[2] / l]
  const up: V3 = Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]
  const cross = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const x0 = cross(up, t)
  const xl = Math.hypot(...x0)
  const x: V3 = [x0[0] / xl, x0[1] / xl, x0[2] / xl]
  const y = cross(t, x)
  const ring = (p: V3, k: number): V3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((q) => p[q] + (x[q] * i + y[q] * j) * k) as V3) // prettier-ignore
  const [p, q] = [ring(a, r), ring(b, r2)]
  for (let k = 0; k < 4; k++) face(s, [p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]], c, surf)
  if (ends) {
    face(s, [p[3], p[2], p[1], p[0]], c, 0)
    face(s, q, c, 0)
  }
}

/** The part of a bulging polygon to the left of the line a → b. */
export function clip(poly: P2[], a: P2, b: P2): P2[] {
  const side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  const out: P2[] = []
  for (let k = 0; k < poly.length; k++) {
    const [p, q] = [poly[k], poly[(k + 1) % poly.length]]
    const [i, j] = [side(p), side(q)]
    if (i >= -1e-9) out.push(p)
    if ((i > 1e-9 && j < -1e-9) || (i < -1e-9 && j > 1e-9)) {
      const t = i / (i - j)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  }
  return tidy(out)
}
export const near = (a: readonly number[], b: readonly number[], e = 1e-5) => a.every((v, k) => Math.abs(v - b[k]) < e)
/** Without corners that fall on each other. */
export const tidy = <T extends readonly number[]>(poly: T[]): T[] => poly.filter((p, k) => !near(p, poly[(k + poly.length - 1) % poly.length]))

/** A round piece upright at a point: from [radius, height] pairs, bottom to top, with `n` sides; closed where told. */
export function turned(s: Shape, x: number, z: number, profile: readonly P2[], n: number, c: V3 | ((i: number) => V3), o: { top?: boolean; foot?: boolean; surf?: number; spin?: number } = {}) {
  const col = typeof c === 'function' ? c : () => c
  const rows = profile.map(([r, y], i) =>
    r < 1e-6
      ? [s.vertex(x, y, z, col(i), 0)]
      : Array.from({ length: n }, (_, k) => {
          const a = ((k + (o.spin ?? 0)) / n) * Math.PI * 2
          return s.vertex(x + Math.sin(a) * r, y, z + Math.cos(a) * r, col(i), 0)
        }),
  )
  for (const row of rows) for (const k of row) s.s[k] = o.surf ?? 0
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < n; k++) {
      const [a, b] = [rows[i], rows[i + 1]]
      const j = (k + 1) % n
      if (a.length > 1 && b.length > 1) {
        s.tri(a[k], a[j], b[j])
        s.tri(a[k], b[j], b[k])
      } else if (a.length > 1) s.tri(a[k], a[j], b[0])
      else if (b.length > 1) s.tri(a[0], b[j], b[k])
    }
  const lid = (i: number, up: boolean) => {
    const [r, y] = profile[i]
    if (r < 1e-6) return
    const pts = Array.from({ length: n }, (_, k): V3 => {
      const a = ((k + (o.spin ?? 0)) / n) * Math.PI * 2
      return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]
    })
    face(s, up ? pts : pts.reverse(), col(i), o.surf ?? 0)
  }
  if (o.top) lid(profile.length - 1, true)
  if (o.foot) lid(0, false)
}
/** A whole number out of the dice, both ends in. */
export const whole = (d: () => number, from: number, to: number) => from + Math.floor(d() * (to - from + 1) * 0.999999)
