import { BufferAttribute, BufferGeometry, Mesh, type Matrix4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { material, STITCHES } from '../../people/draw'
import { KIND } from '../../people/piece'
import { bytesOf, rgbOf } from './bytes'
import { ALL_ROUND, EDGES, type EdgeName } from './patterns'
import { PLACES } from './prints'
import type { Fabric } from './swatch'

// The same cloths for what is not a garment: a rug, a curtain, a cushion, a tablecloth. Any geometry whose `uv` is in
// metres on the cloth takes one (`cover`), and is drawn with the people's own material: patterns, weave, sewing, one
// print (its middle at uv 0, 0). What is cloth in a room may be put together into one mesh (`together`): one draw,
// however many cloths. It costs that draw and, once, a program of its own (the people's without bones).

export type Cover = {
  /** its size in metres round uv 0, 0, so that its sides can be sewn (the shapes below know theirs) */
  edges?: { w: number; h: number }
  /** everything on it this much larger (a rug's drawings are larger than a shirt's) */
  grow?: number
  /** how open each corner is to the light (0 to 1) */
  open?: (k: number) => number
}
/** Farther from a seam than anything is sewn; the most that is told of it is this. */
const NEVER = 2.04
/** A border's drawings come round after this. */
const P = 0.0625
const whole = (long: number) => Math.max(1, Math.round(long / P)) * P
const int16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v)))
/** Gives a geometry this cloth: writes what the material reads beside position, normal and uv. */
export function cover<G extends BufferGeometry>(g: G, q: Fabric, o: Cover = {}): G {
  const n = g.getAttribute('position').count
  const at = g.getAttribute('uv')
  const seam = g.getAttribute('seam')
  const grow = o.grow ?? 1
  const print = q.cloth.print && { ...q.cloth.print, at: 'chest' as const }
  const b = bytesOf({ ...q.cloth, print })
  const border = Object.hasOwn(EDGES, q.cloth.stitch ?? '')
  const stitch = border && (seam || o.edges) ? STITCHES[q.cloth.stitch as EdgeName] + ALL_ROUND : b.aT[2]
  const same: [string, number[], boolean][] = [
    ['aB', [...rgbOf(q.colors[1] ?? q.colors[0]), 0], true],
    ['aT', [b.aT[0], b.aT[1], stitch, b.aT[3]], false],
    ['aC', b.aC, true],
    ['aE', b.aE, true],
  ]
  for (const [name, v, part] of same) {
    const a = new Uint8Array(n * 4)
    for (let k = 0; k < n; k++) a.set(v, k * 4)
    g.setAttribute(name, new BufferAttribute(a, 4, part))
  }
  const one = rgbOf(q.colors[0])
  const up = print ? PLACES.chest.y : 0
  const A = new Uint8Array(n * 4)
  const U = new Int16Array(n * 3)
  const S = new Int16Array(n * 4)
  for (let k = 0; k < n; k++) {
    const x = at.getX(k)
    const y = at.getY(k)
    A.set([...one, Math.round(255 * (o.open?.(k) ?? 1))], k * 4)
    U.set([int16((x / grow) * 4000), int16((y / grow + up) * 4000), KIND[q.kind] + b.add], k * 3)
    const s = seam ? [seam.getX(k), seam.getY(k), seam.getZ(k), seam.getW(k)] : o.edges ? sides(x, y, o.edges.w, o.edges.h) : [NEVER, 0, NEVER, 0]
    // (the sewing is a finger in from the very edge)
    for (let a = 0; a < 4; a++) S[k * 4 + a] = int16(Math.min(NEVER, a % 2 ? s[a] / grow : s[a] / grow - 0.009) * 16000)
  }
  g.deleteAttribute('seam')
  g.setAttribute('aA', new BufferAttribute(A, 4, true))
  g.setAttribute('aUv', new BufferAttribute(U, 3))
  g.setAttribute('aS', new BufferAttribute(S, 4))
  return g
}
/** How far from the two nearest sides of a sheet, and along them. */
const sides = (x: number, y: number, w: number, h: number) => [h / 2 - Math.abs(y), x, w / 2 - Math.abs(x), y]
/** A covered geometry to stand in a scene. */
export function clothMesh(g: BufferGeometry): Mesh {
  const m = new Mesh(g, material())
  m.castShadow = m.receiveShadow = true
  return m
}
/** Many covered geometries as one, each where it stands: a room's cloths in one draw. */
export function together(list: readonly { g: BufferGeometry; at?: Matrix4 }[]): BufferGeometry {
  const flat = list.some(({ g }) => !g.index)
  const all = list.map(({ g, at }) => {
    const q = flat && g.index ? g.toNonIndexed() : g.clone()
    return at ? q.applyMatrix4(at) : q
  })
  const one = mergeGeometries(all)
  if (!one) throw new Error('cloths of different makes: cover each of them first')
  return one
}

// ── the four shapes cloth takes in a room ──
type Sheet = { p: number[]; uv: number[]; i: number[]; seam?: number[] }
const { cos, max, min, PI, sin } = Math
/** A net of `nx` by `ny` squares, each corner told where it is and where on the cloth. */
function net(s: Sheet, nx: number, ny: number, at: (u: number, v: number) => [number, number, number, number, number], turned = false) {
  const from = s.p.length / 3
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, y, z, a, b] = at(i / nx, j / ny)
      s.p.push(x, y, z)
      s.uv.push(a, b)
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = from + j * (nx + 1) + i
      const [b, c, d] = [a + 1, a + nx + 1, a + nx + 2]
      s.i.push(...(turned ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
    }
}
const done = (s: Sheet, w: number, h: number) => {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(s.p), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(s.uv), 2))
  const n = s.uv.length / 2
  const seam = new Float32Array(s.seam ?? Array.from({ length: n }, (_v, k) => sides(s.uv[k * 2], s.uv[k * 2 + 1], w, h)).flat())
  g.setAttribute('seam', new BufferAttribute(seam, 4))
  g.setIndex(s.i)
  g.computeVertexNormals()
  return g
}
/** On the floor, `w` along x and `h` along z, its edges a little lower than its middle. */
export function rug(w: number, h: number, thick = 0.012): BufferGeometry {
  const s: Sheet = { p: [], uv: [], i: [] }
  // (corners close to the edges and in the middle: that is all it needs)
  const steps = (l: number) => [-l / 2, -l / 2 + 0.004, -l / 2 + 0.018, 0, l / 2 - 0.018, l / 2 - 0.004, l / 2]
  const [X, Z] = [steps(w), steps(h)]
  net(s, 6, 6, (u, v) => {
    const [i, j] = [Math.round(u * 6), 6 - Math.round(v * 6)]
    const e = min(i, 6 - i, j, 6 - j)
    return [X[i], [0, thick * 0.75, thick, thick][e], Z[j], X[i], -Z[j]]
  })
  return done(s, w, h)
}
/** Hung from a rail: `w` metres of rail, `h` down from y 0, `full` times as much cloth as rail. Seen from both sides. */
export function curtain(w: number, h: number, o: { full?: number; folds?: number; deep?: number } = {}): BufferGeometry {
  const s: Sheet = { p: [], uv: [], i: [] }
  const full = o.full ?? 1.6
  const folds = o.folds ?? max(2, Math.round(w / 0.11))
  const deep = o.deep ?? 0.035
  for (const side of [1, -1])
    net(
      s,
      folds * 8,
      6,
      (u, v) => {
        const down = 1 - v
        const a = u * folds * PI * 2
        // (tight at the rail, looser and a little uneven lower down)
        const z = deep * (0.55 + 0.45 * down) * (cos(a) + 0.22 * down * sin(a * 0.5 + 1.3) + 0.12 * down * sin(a * 0.27))
        const x = (u - 0.5) * w * (1 - 0.03 * sin(PI * v)) + 0.18 * deep * sin(a * 2)
        return [x, -h * down, z, (u - 0.5) * w * full, -h * down + h / 2]
      },
      side < 0,
    )
  return done(s, w * full, h)
}
/** Lying flat, `w` by `h`, `thick` in its middle: put it where it leans. */
export function cushion(w: number, h: number, thick = 0.13): BufferGeometry {
  const s: Sheet = { p: [], uv: [], i: [] }
  const N = 12
  for (const side of [1, -1])
    net(
      s,
      N,
      N,
      (u, v) => {
        // (corners stand closer near the seam, where it turns)
        const [a, b] = [sin((u - 0.5) * PI), sin((v - 0.5) * PI)]
        const high = ((1 - a ** 4) * (1 - b ** 4)) ** 0.6
        // (its sides are drawn in between the corners)
        const [x, y] = [a * (1 - 0.055 * (1 - b * b)), b * (1 - 0.055 * (1 - a * a))]
        return [(x * w) / 2, side * (thick / 2) * high * (0.9 + 0.1 * cos(a * 5) * cos(b * 4)), (-y * h) / 2, (a * w) / 2, (b * h) / 2]
      },
      side < 0,
    )
  return done(s, w, h)
}
/** Over a table `w` by `h` with corners of radius `round` (a round table: half its width), hanging `drop` down from y 0. */
export function tablecloth(w: number, h: number, drop: number, round = 0.03): BufferGeometry {
  const s: Sheet = { p: [], uv: [], i: [] }
  const r = max(0.02, min(round, w / 2, h / 2))
  const [a, b] = [w / 2 - r, h / 2 - r]
  const quarter = (PI / 2) * (r + drop * 0.5)
  const around = 4 * (a + b) + 4 * quarter
  // a place on the way round the table's edge, and which way is out
  const edge = (t: number): [number, number, number, number, number] => {
    let l = (((t % 1) + 1) % 1) * around
    const sides: [number, number, number, number, number, number][] = [
      [a + r, -b, 0, 1, 2 * b, 0],
      [a, b + r, -1, 0, 2 * a, PI / 2],
      [-a - r, b, 0, -1, 2 * b, PI],
      [-a, -b - r, 1, 0, 2 * a, PI * 1.5],
    ]
    for (const [k, [x, z, dx, dz, long, turn]] of sides.entries()) {
      if (l <= long) return [x + dx * l, z + dz * l, cos(turn), sin(turn), 0]
      l -= long
      if (l <= quarter || k === 3) {
        const q = turn + (l / quarter) * (PI / 2)
        const [cx, cz] = [[a, b], [-a, b], [-a, -b], [a, -b]][k] // prettier-ignore
        return [cx + r * cos(q), cz + r * sin(q), cos(q), sin(q), sin((l / quarter) * PI)]
      }
      l -= quarter
    }
    return [a + r, -b, 1, 0, 0]
  }
  const circle = a + b < 0.02
  const waves = Math.round(around / 0.24)
  const hem = 2 * (w + h - 4 * r) + 2 * PI * (r + drop)
  // (a border goes along it there and back, no more than two metres each: that much a corner can tell)
  const turns = 2 * Math.ceil(hem / 4)
  const leg = Math.ceil(max(32, around / 0.055) / turns)
  const n = leg * turns
  const along = (i: number) => whole(hem / turns) * ((i / leg) % 2 > 1 ? 2 - ((i / leg) % 2) : (i / leg) % 2)
  // (from the middle out to the edge, over it, and down)
  const rows = [0, 0.5, 0.97, 1, 1.12, 1.4, 1.7, 2]
  const seam = rows.flatMap((k) => Array.from({ length: n + 1 }, (_v, i) => [(2 - k) * drop + (k < 1 ? (1 - k) * r : 0), along(i), NEVER, 0]).flat())
  s.seam = [...seam, ...seam]
  const lie = (u: number, v: number): [number, number, number, number, number] => {
    const k = rows[Math.round(v * (rows.length - 1))]
    const [x, z, nx, nz, corner] = edge(u)
    if (k <= 1) return [x * k, 0, z * k, x * k, -z * k]
    const down = (k - 1) * drop
    const wave = (circle ? 1 : 0.35 + 0.9 * corner) * sin(u * waves * PI * 2) + (circle ? 0.3 * sin(u * 5 * PI * 2 + 1) : 0)
    // (the corners of a square one fall in a fold that stands out)
    const out = 0.006 + down * (0.07 + 0.11 * wave + (circle ? 0 : 0.1 * corner))
    return [x + nx * out, -down, z + nz * out, x + nx * down, -(z + nz * down)]
  }
  // (its under side too: it is seen from below, and a sheet of one side throws no shadow)
  net(s, n, rows.length - 1, lie)
  net(s, n, rows.length - 1, lie, true)
  const g = done(s, w, h)
  // (it closes on itself: no line in the light where it does, nor at its very middle)
  const N = g.getAttribute('normal')
  for (const [k, up] of [1, -1].entries())
    for (let j = 0; j < rows.length; j++) {
      const from = (k * rows.length + j) * (n + 1)
      if (j) N.setXYZ(from + n, N.getX(from), N.getY(from), N.getZ(from))
      else for (let i = 0; i <= n; i++) N.setXYZ(from + i, 0, up, 0)
    }
  return g
}
