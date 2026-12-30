import { Shape, type V3 } from '../../../src/lib/sculpt'
import { block } from '../../../src/models/wildsKit'
import type { Dice } from '../base/dice'
import type { Mark } from '../base/thing'
import { bent, cross, pipe, unit } from '../nature/kit'
import { LEAF_DARK, LEAF_LIGHT, logBetween, type Look, type PartName } from './dress'
import { as, at, dark, face, mix, stick, turned, WHITE, type Frame, type P2 } from './mesh'

// What the things of a yard (yard.ts) are put together from: beams with their edges taken off, cut stones, ropes, little
// roofs, cloth, hay, crates of fruit, plants.

export type YardPart = PartName | 'wood' | 'brick' | 'metal' | 'cloth' | 'hay' | 'water'
export type Put = Record<YardPart, Shape>
export type Cover = 'shingle' | 'tile' | 'thatch' | 'planks'
const PARTS: YardPart[] = ['wood', 'stone', 'brick', 'roof', 'trim', 'metal', 'cloth', 'hay', 'water', 'glass', 'leaf', 'wall', 'upper']
const fresh = () => Object.fromEntries(PARTS.map((k) => [k, new Shape()])) as Put

export const IRON: V3 = [0.028, 0.03, 0.034]
export const STRAW: V3 = [0.62, 0.43, 0.13]
export const ROPE: V3 = [0.5, 0.36, 0.18]
export const SOIL: V3 = [0.06, 0.036, 0.02]
export const CREAM: V3 = [0.85, 0.76, 0.58]
export const EMBER: V3 = [1, 0.42, 0.08]
export const WATER: V3 = [0.12, 0.34, 0.4]
export const TAU = Math.PI * 2
export const cap = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))

export class Y {
  put = fresh()
  /** wood left as it is, painted or not what stands beside it */
  get raw() {
    return this.painted ? as(this.put, 'wood', 'wood') : this.put.wood
  }
  marks: Mark[] = []
  solids: { at: V3; half: V3 }[] = []
  /** the door, by itself (base/thing.ts, `door`) */
  door: { put: Put; hinge: V3; swing: number } | null = null
  /** what dress.ts asks: how much may be spent on a window */
  rich = 2
  constructor(
    public look: Look,
    public d: Dice,
    /** how much is in it, on it, round it (0 to 1) */
    public full: number,
    public worn: number,
    public painted: boolean,
    public cover: Cover,
    public cloth: 'plain' | 'stripes' | 'check',
    /** seen from afar: less in it */
    public fine: number,
  ) {}
  /** A piece of wood: no two are quite the same (`k`: darker or lighter). */
  w = (k = 1): V3 => dark(this.painted ? mix(this.look.trim, this.look.accent, 0.12) : this.look.wood, k * (1 + this.d.in(-0.07, 0.07) * (1 + this.worn)))
  /** Bare wood, painted or not. */
  bare = (k = 1): V3 => dark(mix(this.look.wood, [0.42, 0.26, 0.12], 0.25), k * (1 + this.d.in(-0.08, 0.08)))
  /** Bricks and clay keep to what bricks and clay are, whatever the walls are painted. */
  brick = (): V3 => mix([0.42, 0.16, 0.085], this.look.wall, 0.22)
  clay = (): V3 => mix([0.66, 0.44, 0.27], this.look.wall, this.look.wall[1] > 0.4 ? 0.8 : 0.35)
  st = (k = 1): V3 => dark(this.look.stone, k * (1 + this.d.in(-0.1, 0.1)))
  /** So many of something: fewer from afar. */
  n = (most: number, least = 1) => Math.max(least, Math.round(most * (this.fine >= 1 ? 1 : 0.35 + this.fine * 0.4)))
  /** Something made at the origin, then put where it stands, turned. */
  sub(p: V3, turn: number, make: () => void, k = 1) {
    const [put, marks, solids] = [this.put, this.marks, this.solids]
    ;[this.put, this.marks, this.solids] = [fresh(), [], []]
    make()
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const to = (q: V3): V3 => [p[0] + (q[0] * c + q[2] * s) * k, p[1] + q[1] * k, p[2] + (q[2] * c - q[0] * s) * k]
    for (const [key, s] of Object.entries(this.put) as [YardPart, Shape][]) if (s.i.length) (put[key] ??= new Shape()).add(s.place(p, [0, turn, 0], k))
    marks.push(...this.marks.map((m) => ({ ...m, at: to(m.at), ...(m.turn === undefined ? {} : { turn: m.turn + turn }) })))
    solids.push(...this.solids.map(({ at: a, half: h }) => ({ at: to(a), half: [Math.abs(h[0] * c) + Math.abs(h[2] * s), h[1], Math.abs(h[2] * c) + Math.abs(h[0] * s)].map((v) => v * k) as V3 })))
    ;[this.put, this.marks, this.solids] = [put, marks, solids]
  }
  /** What hangs on hinges: in the thing, shut, and by itself too, for whoever goes through it. */
  hung(hinge: V3, swing: number, make: () => void) {
    const { put } = this
    this.put = fresh()
    make()
    this.door = { put: this.put, hinge, swing }
    this.put = put
    for (const [key, s] of Object.entries(this.door.put) as [YardPart, Shape][]) if (s.i.length) (put[key] ??= new Shape()).add(s)
  }
  solid(x: number, z: number, hx: number, y1: number, hz: number) {
    this.solids.push({ at: [x, y1 / 2, z], half: [hx, y1 / 2, hz] })
  }
  mark(kind: Mark['kind'], p: V3, turn?: number, room?: [number, number]) {
    this.marks.push({ kind, at: p, ...(turn === undefined ? {} : { turn }), ...(room ? { room } : {}) })
  }
}

// ───────────────────────────── solids ─────────────────────────────

/** A box any way round: from `o`, along three ways at right angles (u × v = n). */
export function box3(s: Shape, o: V3, u: V3, v: V3, n: V3, a: P2, b: P2, d: P2, c: V3, surf = 0.6, skip = '') {
  const p = (i: number, j: number, k: number): V3 => [0, 1, 2].map((q) => o[q] + u[q] * a[i] + v[q] * b[j] + n[q] * d[k]) as V3
  const f = (l: string, pts: V3[], k = 1) => !skip.includes(l) && face(s, pts, k === 1 ? c : dark(c, k), surf)
  f('f', [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)])
  f('k', [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)])
  f('l', [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)])
  f('r', [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)])
  f('t', [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)])
  f('b', [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)])
}
/** A beam from a point to another, its long edges taken off so they catch the light. `hx` half its width, `hy` half its
 *  height. */
export function beam(s: Shape, a: V3, b: V3, hx: number, hy: number, c: V3, surf = 0.6, edge = Math.min(hx, hy) * 0.3) {
  const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
  const x = unit(cross(Math.abs(t[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], t))
  const y = cross(t, x)
  const sec: P2[] = [[-hx + edge, -hy], [hx - edge, -hy], [hx, -hy + edge], [hx, hy - edge], [hx - edge, hy], [-hx + edge, hy], [-hx, hy - edge], [-hx, -hy + edge]] // prettier-ignore
  const spot = (p: V3) => sec.map(([i, j]) => [0, 1, 2].map((q) => p[q] + x[q] * i + y[q] * j) as V3)
  const [p, q] = [spot(a), spot(b)]
  sec.forEach((_, k) => {
    const j = (k + 1) % 8
    face(s, [p[k], p[j], q[j], q[k]], k % 2 ? dark(c, 1.12) : c, surf)
  })
  face(s, [...p].reverse(), dark(c, 1.1), 0)
  face(s, q, dark(c, 1.1), 0)
}
/** A post standing from the ground (or `y0`), square with its edges off. */
export const post = (y: Y, x: number, z: number, h: number, r = 0.06, c = y.w(), y0 = 0, lean: P2 = [0, 0]) => beam(y.put.wood, [x, y0, z], [x + lean[0], y0 + h, z + lean[1]], r, r, c)
/** A round pole. */
export const pole = (s: Shape, a: V3, b: V3, r: number, c: V3, n = 6) => logBetween(s, a, b, r, c, mix(c, CREAM, 0.35), n, '', 0.3, 0.6)
/** A cut stone, its edges worn. */
export function stone(y: Y, p: V3, h: V3, turn = 0, c = y.st(), s = y.put.stone, edge = Math.min(...h) * 0.32) {
  const b = block(h[0], h[1], h[2], edge).fill(c)
  if (y.fine < 0.6) {
    const a: Frame = { o: p, u: [Math.cos(turn), 0, -Math.sin(turn)], n: [Math.sin(turn), 0, Math.cos(turn)] }
    box3(s, a.o, a.u, [0, 1, 0], a.n, [-h[0], h[0]], [-h[1], h[1]], [-h[2], h[2]], c, 0.9)
  } else s.add(b.surface(0.9).place(p, [0, turn, 0]))
}
/** Courses of stones round a middle, a wall `t` thick from `y0` up to `y1`. */
export function round(y: Y, r: number, y0: number, y1: number, rows: number, t = 0.16, x = 0, z = 0, s = y.put.stone, tone = 1) {
  const h = (y1 - y0) / rows
  const n = Math.max(6, Math.round((r * 6.28) / 0.36))
  // (a plain core behind them, so no light comes through)
  turned(s, x, z, [[r - t + 0.03, y0], [r - 0.03, y0], [r - 0.03, y1 - 0.02], [r - t + 0.03, y1 - 0.02], [r - t + 0.03, y0]], 16, dark(y.look.stone, 0.55 * tone), { surf: 1 }) // prettier-ignore
  if (y.fine < 0.45)
    turned(s, x, z, [[r - t, y0], [r, y0], [r, y1], [r - t, y1], [r - t, y0]], 12, dark(y.look.stone, tone), { surf: 1 }) // prettier-ignore
  else
    for (let i = 0; i < rows; i++)
      for (let k = 0; k < n; k++) {
        const a = ((k + (i % 2) * 0.5) / n) * Math.PI * 2 + y.d.in(-0.03, 0.03)
        const w = (r * Math.PI) / n
        const q = r - t / 2
        stone(y, [x + Math.sin(a) * q, y0 + h * (i + 0.5), z + Math.cos(a) * q], [w * 0.97, h * 0.49, t * (0.5 + y.d.in(-0.03, 0.05))], a, y.st(tone), s)
      }
}
/** A bent bar or a rope through points. */
export const tube = (s: Shape, pts: readonly V3[], r: number, c: V3, seg = 5) => void s.add(pipe(pts, pts.map(() => r), { seg, ends: ['flat', 'flat'], colour: () => c, cut: () => c })) // prettier-ignore
export const rope = (y: Y, a: V3, b: V3, sag: number, r = 0.012, c = ROPE, s = as(y.put, 'trim', 'rope'), n = 6) =>
  tube(s, sag ? bent(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2], b, y.n(n, 3)) : [a, b], r, c, 4)
/** A ring of a round bar, standing in a wall's plane or lying flat. */
export function hoop(s: Shape, p: V3, r: number, t: number, c: V3, way: V3 = [0, 1, 0], n = 12, seg = 4) {
  const x = unit(cross(Math.abs(way[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], way))
  const y = cross(way, x)
  const ids: number[][] = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2
    const o = [0, 1, 2].map((q) => x[q] * Math.cos(a) + y[q] * Math.sin(a)) as V3
    ids.push(
      Array.from({ length: seg }, (_, j) => {
        const e = (j / seg) * Math.PI * 2 + 0.78
        const [i, u] = [r + Math.cos(e) * t, Math.sin(e) * t]
        return s.vertex(p[0] + o[0] * i + way[0] * u, p[1] + o[1] * i + way[1] * u, p[2] + o[2] * i + way[2] * u, c, 0)
      }),
    )
  }
  for (let k = 0; k < n; k++)
    for (let j = 0; j < seg; j++) {
      const [a, b, e, f] = [ids[k][j], ids[(k + 1) % n][j], ids[(k + 1) % n][(j + 1) % seg], ids[k][(j + 1) % seg]]
      s.tri(a, b, e)
      s.tri(a, e, f)
    }
}
/** A wheel with spokes, its axle along `way`. */
export function wheel(y: Y, p: V3, r: number, way: V3, c: V3, spokes = 8, s = y.put.wood) {
  const n = 4 * Math.max(2, Math.round(y.n(16, 8) / 4))
  hoop(s, p, r - 0.035, 0.045, c, way, n)
  hoop(y.put.metal, p, r - 0.002, 0.024, IRON, way, n)
  const x = unit(cross([0, 1, 0], way))
  for (let k = 0; k < spokes / 2; k++) {
    const a = (k / spokes) * Math.PI * 2 + 0.2
    const o = [0, 1, 2].map((q) => (x[q] * Math.cos(a) + (q === 1 ? Math.sin(a) : 0)) * (r - 0.05)) as V3
    stick(s, [p[0] - o[0], p[1] - o[1], p[2] - o[2]], [p[0] + o[0], p[1] + o[1], p[2] + o[2]], 0.017, dark(c, 1.08))
  }
  const e = (k: number): V3 => [p[0] + way[0] * k, p[1] + way[1] * k, p[2] + way[2] * k]
  logBetween(s, e(-0.075), e(0.075), 0.06, dark(c, 0.8), c, 7)
}
/** Something round and little: a fruit, a knob, a bead. */
export const bead = (s: Shape, p: V3, r: number, c: V3, tall = 1, n = 6) =>
  turned(s, p[0], p[2], [[0, p[1] - r * tall], [r * 0.86, p[1] - r * 0.5 * tall], [r * 0.95, p[1] + r * 0.3 * tall], [r * 0.5, p[1] + r * 0.86 * tall], [0, p[1] + r * tall]], n, (i) => dark(c, 0.62 + i * 0.13)) // prettier-ignore
/** The same with a third of its triangles: what lies under others, or is seen from far. */
export const nut = (s: Shape, p: V3, r: number, c: V3, tall = 1, n = 5) =>
  turned(s, p[0], p[2], [[0, p[1] - r * tall], [r * 0.98, p[1]], [0, p[1] + r * tall]], n, (i) => dark(c, 0.7 + i * 0.35)) // prettier-ignore
/** Water lying in something round. */
export const pool = (y: Y, x: number, z: number, r: number, h: number, n = 14) => turned(y.put.water, x, z, [[r, h - 0.03], [r, h], [r * 0.55, h + 0.001], [0, h + 0.001]], n, (i) => mix(WATER, [0.42, 0.66, 0.68], i > 1 ? 0.45 : 0.1), { foot: true }) // prettier-ignore

// ───────────────────────────── little roofs ─────────────────────────────

/** A cover laid on one slope: `o` the middle of its top edge, `v` the way down it, `n` out of it; `w` half its width. */
export function slope(y: Y, o: V3, v: V3, n: V3, w: number, long: number, cover = y.cover) {
  const u = cross(v, n)
  const { d } = y
  const base = y.look.roof
  const s = y.put.roof
  box3(y.raw, o, u, v, n, [-w, w], [-0.01, long], [-0.05, 0.004], y.bare(0.8), 0.6)
  if (cover === 'planks') {
    const m = Math.max(3, Math.round((w * 2) / 0.17))
    for (let k = 0; k < m; k++)
      box3(
        s,
        o,
        u,
        v,
        n,
        [-w + (2 * w * k) / m + 0.004, -w + (2 * w * (k + 1)) / m - 0.004],
        [-0.012, long + 0.03 + d() * 0.05 * (0.4 + y.worn)],
        [0, 0.026 + (k % 2) * 0.012],
        dark(base, d.in(0.86, 1.08)),
        1,
      )
    return
  }
  const straw = cover === 'thatch'
  const rows = y.fine < 0.8 ? Math.max(2, Math.round(long / 0.34)) : straw ? Math.max(2, Math.round(long / 0.3)) : Math.max(2, Math.round(long / (cover === 'tile' ? 0.24 : 0.17)))
  const size = straw ? 0.15 : cover === 'tile' ? 0.17 : 0.18
  const m = Math.max(3, Math.round((w * 2) / size / (y.fine < 0.7 ? 3 : y.fine < 1 ? 2 : 1)))
  const thick = straw ? 0.1 : 0.034
  const own: V3 = straw ? mix(base, STRAW, 0.6) : base
  for (let i = 0; i < rows; i++)
    for (let k = 0; k <= m; k++) {
      const shift = i % 2 && !(cover === 'tile') ? 0.5 : 0
      const u0 = Math.max(-w, -w + (2 * w * (k - shift)) / m)
      const u1 = Math.min(w, -w + (2 * w * (k + 1 - shift)) / m)
      if (u1 - u0 < 0.02) continue
      if (!straw && y.worn > 0.55 && d.yes((y.worn - 0.5) * 0.12)) continue
      const v0 = Math.max(0, (long * i) / rows - 0.03)
      const v1 = (long * (i + 1)) / rows + (straw ? d.in(0, 0.1) : d.in(0, 0.015 + y.worn * 0.03)) + (i === rows - 1 ? 0.03 : 0)
      const c = dark(own, d.in(0.82, 1.12) * (straw ? 0.75 + (0.3 * (i + 1)) / rows : 1))
      const g = 0.004
      if (cover === 'tile') barrel3(s, o, u, v, n, u0 + g, u1 - g, v0, v1, c)
      else wedge(s, o, u, v, n, u0 + (straw ? 0 : g), u1 - (straw ? 0 : g), v0, v1, straw ? thick * d.in(0.8, 1.1) : thick, c)
    }
}
/** A shingle: nothing at its top, `t` thick at its foot. */
function wedge(s: Shape, o: V3, u: V3, v: V3, n: V3, u0: number, u1: number, v0: number, v1: number, t: number, c: V3) {
  const p = (a: number, b: number, d: number): V3 => [0, 1, 2].map((q) => o[q] + u[q] * a + v[q] * b + n[q] * d) as V3
  const [a, b, e, f, g, h] = [p(u0, v0, 0.003), p(u1, v0, 0.003), p(u0, v1, t), p(u1, v1, t), p(u0, v1, -0.002), p(u1, v1, -0.002)]
  face(s, [a, b, f, e], c, 1)
  face(s, [e, f, h, g], dark(c, 0.62), 0.4)
  face(s, [a, g, h, b], dark(c, 0.6), 0)
  face(s, [a, e, g], dark(c, 0.8), 0)
  face(s, [b, h, f], dark(c, 0.8), 0)
}
/** A round tile, a little higher at its foot. */
function barrel3(s: Shape, o: V3, u: V3, v: V3, n: V3, u0: number, u1: number, v0: number, v1: number, c: V3) {
  const p = (a: number, b: number, d: number): V3 => [0, 1, 2].map((q) => o[q] + u[q] * a + v[q] * b + n[q] * d) as V3
  const w = u1 - u0
  const sec = (b: number, d: number, k: number) => [p(u0 + w * k, b, -0.002), p(u0 + w * 0.26, b, d), p(u1 - w * 0.26, b, d), p(u1 - w * k, b, -0.002)]
  const [a, e] = [sec(v0, 0.035, 0.06), sec(v1, 0.062, 0)]
  for (let k = 0; k < 4; k++) face(s, [a[k], a[(k + 1) % 4], e[(k + 1) % 4], e[k]], dark(c, [0.82, 1.06, 0.88, 0.5][k]), 0.6)
  face(s, [...a].reverse(), c, 0)
  face(s, e, dark(c, 0.55), 0)
}
/** A roof of two slopes, its ridge along z: `hw` half its width at the eaves, `hd` half its length, from `y0` up `rise`. */
export function gable(y: Y, hw: number, hd: number, y0: number, rise: number, cover = y.cover, x = 0, z = 0) {
  const l = Math.hypot(hw, rise)
  for (const m of [-1, 1]) slope(y, [x, y0 + rise, z], [(m * hw) / l, -rise / l, 0], [(m * rise) / l, hw / l, 0], hd, l, cover)
  const c = cover === 'thatch' ? mix(y.look.roof, STRAW, 0.45) : dark(y.look.roof, 0.85)
  const r = cover === 'thatch' ? 0.085 : 0.045
  logBetween(y.put.roof, [x, y0 + rise + r * 0.35, z - hd - 0.02], [x, y0 + rise + r * 0.35, z + hd + 0.02], r, c, dark(c, 0.8), 6, '', 0.5, 1)
}
/** The triangle under a roof's end, both sides of it. */
export const gableEnd = (s: Shape, hw: number, y0: number, rise: number, z: number, t: number, c: V3, x = 0) => {
  const p = (d: number): V3[] => [[x - hw, y0, z + d], [x + hw, y0, z + d], [x, y0 + rise, z + d]] // prettier-ignore
  const [a, b] = [p(t), p(-t)]
  face(s, a, c, 0.7)
  face(s, [...b].reverse(), c, 0.7)
  for (let k = 0; k < 3; k++) face(s, [b[k], b[(k + 1) % 3], a[(k + 1) % 3], a[k]], dark(c, 0.85), 0.5)
}
/** The wall under a roof's end, up into the roof: `[hw, y0, rise]` the roof's own, `w` the wall's half width, `lo` its foot. */
export const gableWall = (s: Shape, [hw, y0, rise]: V3, w: number, lo: number, z: number, t: number, c: V3) => {
  const [up, mid] = [y0 + rise * (1 - w / hw) - 0.03, y0 + rise - 0.03]
  const p = (d: number): V3[] => [[-w, lo, z + d], [w, lo, z + d], [w, up, z + d], [0, mid, z + d], [-w, up, z + d]] // prettier-ignore
  const [a, b] = [p(t), p(-t)]
  face(s, a, c, 0.7)
  face(s, [...b].reverse(), c, 0.7)
  for (let k = 0; k < 5; k++) face(s, [b[k], b[(k + 1) % 5], a[(k + 1) % 5], a[k]], dark(c, 0.85), 0.5)
}
/** A roof with a tip over something round (or with `n` sides). */
export function tip(y: Y, r: number, y0: number, rise: number, n = 10, x = 0, z = 0, cover = y.cover, spin = 0) {
  const straw = cover === 'thatch'
  const base = straw ? mix(y.look.roof, STRAW, 0.6) : y.look.roof
  turned(
    y.raw,
    x,
    z,
    [
      [r * 0.97, y0],
      [0, y0 + rise * 0.97],
    ],
    n,
    y.bare(0.7),
    { foot: true, spin },
  )
  const rows = Math.max(2, Math.round(Math.hypot(r, rise) / (straw ? 0.28 : 0.2)))
  for (let i = 0; i < rows; i++) {
    const [t0, t1] = [i / rows, (i + 1) / rows]
    const [r0, r1] = [r * t0, r * t1]
    const t = straw ? 0.075 : 0.03
    const c = dark(base, y.d.in(0.88, 1.1) * (straw ? 0.8 + t1 * 0.3 : 1))
    const [h0, h1] = [y0 + rise * (1 - t0), y0 + rise * (1 - t1)]
    const lay: P2[] = [[Math.max(0, r1 - 0.05), h1 + 0.01], [r1 + t * 0.6, h1 - 0.02], [r1 + t * 0.7, h1 + t], [i ? r0 : 0, h0 + (i ? 0.012 : t * 1.4)]] // prettier-ignore
    turned(y.put.roof, x, z, lay, n, (k) => dark(c, k < 2 ? 0.6 : 1 + k * 0.02), { foot: true, top: i > 0, surf: 1, spin })
  }
  bead(y.put.trim, [x, y0 + rise + 0.06, z], 0.05, y.look.accent, 1.3)
}

// ───────────────────────────── cloth ─────────────────────────────

/** The colour of cloth at a place of it. */
export const weave = (y: Y, a: V3, b: V3, i: number, j: number): V3 => (y.cloth === 'plain' ? a : y.cloth === 'stripes' ? (i % 2 ? b : a) : (i + j) % 2 ? mix(a, b, i % 2 ? 0.9 : 0.5) : a)
/** A sheet over a grid of points: `f` gives the point at (0..1, 0..1). Seen from both sides. */
export function sheet(y: Y, nu: number, nv: number, f: (s: number, t: number) => V3, c: (i: number, j: number) => V3, s = y.put.cloth) {
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const [a, b, e, g] = [f(i / nu, j / nv), f((i + 1) / nu, j / nv), f((i + 1) / nu, (j + 1) / nv), f(i / nu, (j + 1) / nv)]
      face(s, [a, b, e, g], c(i, j), 0)
    }
}
/** A cloth's hanging edge in scallops, from a to b, `h` deep. */
export function scallops(y: Y, a: V3, b: V3, n: number, h: number, c: (i: number) => V3) {
  for (let k = 0; k < n; k++) {
    const p = (t: number, d: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d, a[2] + (b[2] - a[2]) * t]
    const [q, r] = [k / n, (k + 1) / n]
    face(y.put.cloth, [p(q, 0), p(q, h * 0.6), p((q + r) / 2, h), p(r, h * 0.6), p(r, 0)], c(k), 0)
  }
}

// ───────────────────────────── hay ─────────────────────────────

/** Loose straws standing out of something: about `p`, out to `r`. */
export function straws(y: Y, p: V3, r: V3, n: number, size = 0.14) {
  const { d } = y
  for (let k = 0; k < y.n(n, 0); k++) {
    const [a, e] = [d() * TAU, d.in(-0.2, 1.3)]
    const o: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
    const q: V3 = [p[0] + o[0] * r[0] * 0.86, r[1] < 0.05 ? 0 : p[1] + o[1] * r[1] * 0.86, p[2] + o[2] * r[2] * 0.86]
    const l = r[1] < 0.05 ? size * d.in(0.6, 1.4) : Math.min(...r) * 0.16 + size * d.in(0.6, 1.4)
    const t: V3 = [q[0] + o[0] * l + d.in(-0.05, 0.05), Math.max(0.01, q[1] + o[1] * l - 0.03), q[2] + o[2] * l + d.in(-0.05, 0.05)]
    face(y.put.hay, [[q[0] - o[2] * 0.012, q[1], q[2] + o[0] * 0.012], [q[0] + o[2] * 0.012, q[1], q[2] - o[0] * 0.012], t], dark(STRAW, d.in(0.8, 1.35)), 0) // prettier-ignore
  }
}
/** A bale: straw pressed into a block, two strings round it. */
export function bale(y: Y, p: V3, h: V3, turn: number) {
  const { d } = y
  const c = dark(STRAW, d.in(0.88, 1.08))
  y.sub(p, turn, () => {
    const s = y.put.hay
    // layers of straw, each a little in or out
    const n = y.n(4, 1)
    for (let k = 0; k < n; k++) {
      const [y0, y1] = [(h[1] * 2 * k) / n, (h[1] * 2 * (k + 1)) / n]
      const e = d.in(-0.012, 0.012)
      s.add(
        block(h[0] + e, (y1 - y0) / 2 + 0.004, h[2] + e, 0.022)
          .fill(dark(c, d.in(0.86, 1.1)))
          .surface(1)
          .place([0, (y0 + y1) / 2, 0]),
      )
    }
    for (const m of [-0.42, 0.42])
      box3(as(y.put, 'trim', 'rope'), [h[0] * m, h[1], 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [-0.012, 0.012], [-h[1] + 0.012, h[1] + 0.016], [-h[2] - 0.022, h[2] + 0.022], [0.42, 0.16, 0.06], 0)
    straws(y, [0, h[1], 0], [h[0] * 0.98, h[1], h[2] * 0.98], 14)
  })
}

// ───────────────────────────── what is sold, what is planted ─────────────────────────────

/** Leaves laid over a round core like shingles, their tips lifted: a clump of a tree's crown. `dense`: how many to a metre, `l`: how long one is. */
export function crown(y: Y, p: V3, r: number, d: Dice, dense: number, l: number) {
  const s = y.put.leaf
  const green = (e: number) => mix([0.085, 0.18, 0.04], [0.25, 0.42, 0.1], Math.max(0, Math.min(1, 0.5 + e * 0.5)))
  turned(s, p[0], p[2], [[0, p[1] - r * 0.68], [r * 0.7, p[1] - r * 0.4], [r * 0.82, p[1] + r * 0.05], [r * 0.6, p[1] + r * 0.5], [0, p[1] + r * 0.72]], 8, (i) => dark(green(i / 2 - 1), 0.85)) // prettier-ignore
  const n = Math.max(12, Math.round(r * r * dense))
  for (let k = 0; k < n; k++) {
    const e = 1 - (2 * (k + 0.5)) / n
    const a = k * 2.4 + d.in(-0.25, 0.25)
    const q = Math.sqrt(1 - e * e)
    const o: V3 = [Math.sin(a) * q, e, Math.cos(a) * q]
    const t: V3 = [Math.cos(a), 0, -Math.sin(a)]
    // (down over the clump, not down to the ground)
    const m: V3 = [-Math.sin(a) * e, q, -Math.cos(a) * e]
    const long = Math.min(l, r * 0.7) * d.in(0.8, 1.2)
    const w = (u: number, up: number, out: number): V3 => [0, 1, 2].map((i) => p[i] + (o[i] * r * out + t[i] * u + m[i] * up) * (i === 1 ? 0.88 : 1)) as V3
    face(s, [w(-long * 0.5, 0, 0.72), w(d.in(-0.1, 0.1) * long, -long * 0.6, 0.9), w(long * 0.5, 0, 0.72), w(0, long * 0.4, 0.58)], green(e + d.in(-0.35, 0.35)), 0) // prettier-ignore
  }
}

export type Good = 'apple' | 'orange' | 'tomato' | 'cabbage' | 'carrot' | 'lemon' | 'melon' | 'bread' | 'egg' | 'plum' | 'jar' | 'flower'
const GOODS: Record<Good, [V3, V3, number, number]> = {
  apple: [[0.62, 0.05, 0.035], [0.5, 0.42, 0.06], 0.052, 0.9],
  orange: [[0.82, 0.3, 0.03], [0.75, 0.24, 0.02], 0.056, 1],
  tomato: [[0.7, 0.07, 0.03], [0.62, 0.1, 0.03], 0.05, 0.8],
  cabbage: [[0.3, 0.48, 0.16], [0.22, 0.38, 0.12], 0.1, 0.85],
  carrot: [[0.85, 0.28, 0.04], [0.78, 0.24, 0.03], 0.03, 1],
  lemon: [[0.85, 0.65, 0.08], [0.8, 0.6, 0.06], 0.046, 1.2],
  melon: [[0.12, 0.3, 0.08], [0.2, 0.38, 0.1], 0.125, 0.95],
  bread: [[0.56, 0.3, 0.1], [0.66, 0.38, 0.14], 0.075, 0.7],
  egg: [[0.86, 0.72, 0.55], [0.72, 0.5, 0.34], 0.034, 1.25],
  plum: [[0.17, 0.05, 0.2], [0.24, 0.07, 0.2], 0.042, 1.05],
  jar: [[0.75, 0.32, 0.03], [0.5, 0.05, 0.05], 0.066, 1],
  flower: [[0.8, 0.2, 0.3], [0.9, 0.7, 0.2], 0.05, 1],
}
/** Goods lying in a heap over a rectangle, their middle at `p` (on what they lie). */
export function heap(y: Y, p: V3, hx: number, hz: number, good: Good, n = 12, s = as(y.put, 'trim', 'food')) {
  const { d } = y
  const [a, b, r, tall] = GOODS[good]
  if (good === 'flower') {
    for (let k = 0; k < y.n(n * 0.6); k++) bloom(y, [p[0] + d.in(-hx, hx), p[1] - 0.02, p[2] + d.in(-hz, hz)], d.in(0.16, 0.26), d.pick([y.look.flower, mix(y.look.flower, WHITE, 0.6), a, b]))
    return
  }
  if (good === 'carrot') {
    const m = y.n(Math.min(n, 9))
    for (let k = 0; k < m; k++) {
      const x = p[0] - hx * 0.8 + (hx * 1.6 * k) / Math.max(1, m - 1)
      const q: V3 = [x, p[1] + 0.012 + (k % 2) * 0.008, p[2] + hz * 0.75]
      s.add(pipe([[x + d.in(-0.02, 0.02), q[1], p[2] - hz * 0.5], q], [0.004, 0.03], { seg: 5, ends: ['flat', 'flat'], colour: () => dark(a, d.in(0.85, 1.1)), cut: () => a }))
      for (let i = 0; i < 2; i++) face(y.put.leaf, [[q[0] - 0.012, q[1], q[2] - 0.02], [q[0] + 0.012, q[1], q[2] - 0.02], [q[0] + d.in(-0.05, 0.05), q[1] + 0.03 + i * 0.03, q[2] + 0.13]], mix(LEAF_DARK, LEAF_LIGHT, 0.6)) // prettier-ignore
    }
    return
  }
  const cols = Math.max(1, Math.floor(hx / r))
  const deep = Math.max(1, Math.floor(hz / r))
  let left = y.n(n, 3)
  for (let layer = 0; layer < 3 && left > 0; layer++) {
    const [cx, cz] = [cols - layer, deep - layer]
    // (dark between them, and what carries the next layer)
    if (cx > 0 && cz > 0 && good !== 'jar')
      box3(
        s,
        p,
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [-cx * r * 0.86, cx * r * 0.86],
        [r * tall * (layer ? 0.5 + layer * 1.2 : -0.2), r * tall * (1.15 + layer * 1.2)],
        [-cz * r * 0.86, cz * r * 0.86],
        dark(a, 0.32),
        0,
      )
    for (let i = 0; i < cx; i++)
      for (let k = 0; k < cz && left > 0; k++, left--) {
        const q: V3 = [p[0] + (i - (cx - 1) / 2) * r * 2.02 + d.in(-0.004, 0.004), p[1] + r * tall * (0.88 + layer * 1.2), p[2] + (k - (cz - 1) / 2) * r * 2.02]
        const c = mix(a, b, d())
        if (good === 'jar') {
          // (jam, and a cloth over its lid)
          const [e, lid] = [p[1] + layer * 0.121, (i + k) % 2 ? y.look.accent : CREAM]
          turned(s, q[0], q[2], [[r * 0.8, e], [r * 0.84, e + 0.088], [r * 0.95, e + 0.09], [r * 0.7, e + 0.128]], y.fine < 1 ? 5 : 6, (j) => (j > 1 ? lid : c), { foot: true, top: true }) // prettier-ignore
          if (layer) left = 0
        } else if (y.fine < 0.8 || (y.fine < 1 && !layer)) nut(s, q, r, c, tall)
        else bead(s, q, r, c, tall, good === 'cabbage' || good === 'melon' ? 7 : 5)
      }
  }
}
/** An open crate of boards with goods in it, its middle on what it stands. */
export function crate(y: Y, p: V3, hx: number, h: number, hz: number, good: Good, tilt = 0) {
  y.sub(p, tilt, () => {
    const c = y.bare(1.25)
    const s = y.raw
    const t = 0.012
    box3(s, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [-hx, hx], [0, h * 0.6], [-hz + t, hz - t], dark(c, 0.5), 0.5)
    const m = y.fine < 0.9 ? 1 : 2
    for (let k = 0; k < m; k++) {
      const [a, b] = [(h * k) / m + 0.004, (h * (k + 0.86)) / m]
      for (const z of [-1, 1]) box3(s, [0, 0, z * hz], [1, 0, 0], [0, 1, 0], [0, 0, 1], [-hx - t, hx + t], [a, b], [-t, t], dark(c, y.d.in(0.9, 1.1)))
      for (const x of [-1, 1]) box3(s, [x * hx, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [-t, t], [a, b], [-hz + t, hz - t], dark(c, y.d.in(0.9, 1.1)))
    }
    heap(y, [0, h * 0.6, 0], hx - 0.02, hz - 0.02, good, 14)
  })
}
/** A round basket. */
export function basket(y: Y, p: V3, r: number, h: number, good: Good | null) {
  const c: V3 = mix([0.45, 0.28, 0.1], y.look.wood, 0.2)
  const t = y.raw
  turned(t, p[0], p[2], [[r * 0.72, p[1]], [r * 0.95, p[1] + h * 0.5], [r, p[1] + h], [r * 0.9, p[1] + h], [r * 0.8, p[1] + h * 0.7]], 9, (i) => dark(c, [0.7, 0.95, 1.15, 1.1, 0.5][i]), { foot: true, top: true, surf: 1 }) // prettier-ignore
  hoop(t, [p[0], p[1] + h, p[2]], r * 0.96, 0.018, dark(c, 1.2), [0, 1, 0], 9)
  if (good) heap(y, [p[0], p[1] + h * 0.68, p[2]], r * 0.55, r * 0.55, good, 6)
}
/** A flower on its stem: petals round a yellow middle. */
export function bloom(y: Y, p: V3, h: number, c: V3, r = 0.05) {
  const { d } = y
  const s = y.put.leaf
  const t: V3 = [p[0] + d.in(-0.05, 0.05), p[1] + h, p[2] + d.in(-0.05, 0.05)]
  face(s, [[p[0] - 0.008, p[1], p[2]], [p[0] + 0.008, p[1], p[2]], t], LEAF_DARK, 0)
  const a = d() * 6
  const on = (k: number): V3 => [p[0] + (t[0] - p[0]) * k, p[1] + h * k, p[2] + (t[2] - p[2]) * k]
  face(s, [on(0.25), [p[0] + Math.sin(a) * 0.05 - 0.02, p[1] + h * 0.45, p[2] + Math.cos(a) * 0.05], [p[0] + Math.sin(a) * 0.11, p[1] + h * 0.62, p[2] + Math.cos(a) * 0.11]], mix(LEAF_DARK, LEAF_LIGHT, d()), 0) // prettier-ignore
  turned(s, t[0], t[2], [[r * 0.3, t[1] - 0.012], [r, t[1] + 0.012]], 5, (i) => dark(c, i ? 1.1 : 0.7), { spin: d(), foot: true }) // prettier-ignore
  turned(s, t[0], t[2], [[r * 0.6, t[1] - 0.004], [0, t[1] + 0.022]], 4, [0.75, 0.48, 0.06]) // prettier-ignore
}
/** Leaves in a tuft out of the ground. */
export function tuft(y: Y, p: V3, h: number, spread: number, n: number, c = 0.5, wide = 0.03) {
  const { d } = y
  for (let k = 0; k < y.n(n, 3); k++) {
    const a = (k / n) * TAU + d.in(-0.3, 0.3)
    const l = h * d.in(0.75, 1.15)
    const [x, z] = [Math.sin(a), Math.cos(a)]
    const g = mix(LEAF_DARK, LEAF_LIGHT, cap(c + d.in(-0.3, 0.3)))
    const m: V3 = [p[0] + x * spread * 0.45, p[1] + l * 0.7, p[2] + z * spread * 0.45]
    const s = y.put.leaf
    const i = [
      s.vertex(p[0], p[1] - 0.01, p[2], dark(g, 0.45), 0),
      s.vertex(m[0] - z * wide, m[1], m[2] + x * wide, g, 0),
      s.vertex(m[0] + z * wide, m[1], m[2] - x * wide, g, 0),
      s.vertex(p[0] + x * spread, p[1] + l * d.in(0.7, 1), p[2] + z * spread, dark(g, 1.25), 0),
    ]
    s.tri(i[0], i[1], i[2])
    s.tri(i[1], i[3], i[2])
  }
}
/** What grows in a bed: one plant. */
export function crop(y: Y, p: V3, kind: string) {
  const { d, look } = y
  const s = as(y.put, 'trim', 'food')
  if (kind === 'cabbage') {
    bead(s, [p[0], p[1] + 0.07, p[2]], 0.085, [0.34, 0.5, 0.18], 0.85)
    tuft(y, p, 0.12, 0.17, 7, 0.7, 0.06)
  } else if (kind === 'lettuce') tuft(y, p, 0.15, 0.12, 9, 0.95, 0.045)
  else if (kind === 'carrot') {
    tuft(y, p, 0.26, 0.11, 7, 0.55, 0.018)
    bead(s, [p[0], p[1] + 0.005, p[2]], 0.026, GOODS.carrot[0], 1, 5)
  } else if (kind === 'tomato') {
    stick(y.raw, [p[0], p[1] - 0.02, p[2]], [p[0], p[1] + 0.72, p[2]], 0.011, y.bare(1.2))
    for (const h of [0.14, 0.32, 0.5]) tuft(y, [p[0], p[1] + h, p[2]], 0.14, 0.15, 5, 0.4, 0.04)
    for (let k = 0; k < y.n(5); k++)
      bead(s, [p[0] + d.in(-0.02, 0.02), p[1] + 0.16 + k * 0.1, p[2] + d.pick([-1, 1]) * d.in(0.015, 0.028)], 0.034, k % 4 === 3 ? [0.6, 0.5, 0.08] : GOODS.tomato[0], 0.9, 5)
  } else if (kind === 'pumpkin') {
    tuft(y, p, 0.18, 0.22, 6, 0.4, 0.07)
    bead(s, [p[0] + 0.05, p[1] + 0.09, p[2] + 0.06], 0.11, [0.8, 0.3, 0.04], 0.78, 8)
  } else if (kind === 'sun') {
    const h = d.in(0.75, 1.1)
    stick(y.put.leaf, [p[0], p[1] - 0.02, p[2]], [p[0], p[1] + h, p[2]], 0.012, LEAF_LIGHT, false)
    for (const t of [0.3, 0.6]) tuft(y, [p[0], p[1] + h * t, p[2]], 0.06, 0.16, 3, 0.5, 0.05)
    const q: V3 = [p[0], p[1] + h, p[2] + 0.012]
    y.put.leaf.add(new Shape().add((() => { const o = new Shape(); turned(o, 0, 0, [[0.06, 0], [0.13, 0.015]], 9, [0.85, 0.55, 0.04], { foot: true }); turned(o, 0, 0, [[0.062, 0.004], [0, 0.03]], 7, [0.12, 0.06, 0.02]); return o })().place(q, [1.15, d.in(-0.4, 0.4), 0]))) // prettier-ignore
  } else {
    // flowers in a bunch
    tuft(y, p, 0.14, 0.12, 5, 0.4, 0.03)
    const c = kind === 'lavender' ? ([0.32, 0.2, 0.55] as V3) : d.pick([look.flower, mix(look.flower, WHITE, 0.6), mix(look.flower, [0.9, 0.6, 0.1], 0.6)])
    for (let k = 0; k < y.n(3); k++) bloom(y, [p[0] + d.in(-0.07, 0.07), p[1], p[2] + d.in(-0.07, 0.07)], d.in(0.17, 0.3), c, 0.048)
  }
}
export const CROPS = ['cabbage', 'lettuce', 'carrot', 'tomato', 'pumpkin', 'flower', 'lavender', 'sun']
/** A stem along points, its leaves on all sides of it and flowers among them. */
export function vine(y: Y, pts: readonly V3[], n: number, bloomy: number, size = 0.15) {
  const { d, look } = y
  tube(y.put.leaf, pts, 0.014, [0.14, 0.085, 0.045], 4)
  const s = y.put.leaf
  for (let k = 0; k < y.n(n, 4); k++) {
    const u = d() * (pts.length - 1)
    const e = Math.min(pts.length - 2, Math.floor(u))
    const p = [0, 1, 2].map((q) => pts[e][q] + (pts[e + 1][q] - pts[e][q]) * (u - e)) as V3
    const [a, b] = [d() * TAU, d.in(-0.8, 0.9)]
    const o: V3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]
    const l = size * d.in(0.7, 1.3)
    const w: V3 = [Math.cos(a) * l * 0.42, 0, -Math.sin(a) * l * 0.42]
    const petal = d.yes(bloomy)
    const c = petal ? mix(look.flower, WHITE, d.in(0, 0.4)) : mix(LEAF_DARK, LEAF_LIGHT, d.in(0.1, 1))
    const at2 = (t: number, side: number, up: number): V3 => [p[0] + o[0] * l * t + w[0] * side, Math.max(0.01, p[1] + o[1] * l * t + up), p[2] + o[2] * l * t + w[2] * side]
    const i = [s.vertex(...p, dark(c, 0.55), 0), s.vertex(...at2(0.5, 1, 0.02), c, 0), s.vertex(...at2(1, 0, -0.03), dark(c, 1.2), 0), s.vertex(...at2(0.5, -1, 0.02), c, 0)]
    s.tri(i[0], i[1], i[2])
    s.tri(i[0], i[2], i[3])
  }
}
/** Grass and a flower or two at a thing's foot, so it stands in the ground and not on it. */
export function footGrass(y: Y, r: number, n: number, rz = r) {
  const { d } = y
  for (let k = 0; k < y.n(n * (0.4 + y.full * 0.8), 0); k++) {
    const a = d() * TAU
    const p: V3 = [Math.sin(a) * r * d.in(0.95, 1.15), 0, Math.cos(a) * rz * d.in(0.95, 1.15)]
    if (d.yes(0.18)) bloom(y, p, d.in(0.1, 0.2), d.yes(0.6) ? y.look.flower : [0.85, 0.82, 0.7], 0.035)
    else tuft(y, p, d.in(0.08, 0.17), 0.07, 4, 0.45, 0.01)
  }
}
/** A lantern hanging at `p` (its hook), lit at night. */
export function lantern(y: Y, p: V3, k = 1, c = IRON) {
  const m = y.put.metal
  const g = y.put.glass
  stick(m, p, [p[0], p[1] - 0.09 * k, p[2]], 0.007, c)
  turned(m, p[0], p[2], [[0.085 * k, p[1] - 0.17 * k], [0.03 * k, p[1] - 0.09 * k], [0, p[1] - 0.08 * k]], 6, c, { foot: true }) // prettier-ignore
  turned(g, p[0], p[2], [[0.045 * k, p[1] - 0.33 * k], [0.062 * k, p[1] - 0.165 * k]], 6, [0.9, 0.55, 0.2], { foot: true, top: true }) // prettier-ignore
  turned(m, p[0], p[2], [[0.045 * k, p[1] - 0.36 * k], [0.062 * k, p[1] - 0.34 * k], [0.062 * k, p[1] - 0.325 * k]], 6, c, { foot: true, top: true }) // prettier-ignore
  y.mark('light', [p[0], p[1] - 0.25 * k, p[2]])
}
/** Something `turned` that is a band round something else: its inside is closed too. */
export const band = (s: Shape, x: number, z: number, profile: readonly P2[], n: number, c: V3) => turned(s, x, z, [...profile, profile[0]], n, c)
export { as, at, dark, face, mix, stick, turned, WHITE, bent, pipe, logBetween, LEAF_DARK, LEAF_LIGHT, type Frame, type P2 }
