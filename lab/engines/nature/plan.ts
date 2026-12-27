import { fbm3, noise3, smoothstep, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import { surprise, type Recipe } from '../base/engine'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import nature, { grow } from './engine'
import { clamp } from './kit'
import { HEROES, LOWS, WOODS, type Low } from './land.rows'

// A piece of land as numbers: how high the ground is everywhere, where its water and its paths run, and a list of plants,
// each with the places it stands at. Nothing is drawn here: `land.ts` makes one small model of it, and a stage that builds
// a whole place asks the same plan (`at` for the ground under a house, `free` for a bench's place) and draws every kind
// of plant as one instanced draw.
//
// Its middle is at 0, 0; `y` 0 is about the ground's height in the middle, before anything stands on it.

type P2 = [x: number, z: number]
/** A place to keep free, for a building or a yard: the land is level under it and nothing grows there. */
export type Keep = {
  x: number
  z: number
  /** half its sides, before it is turned */
  half: P2
  turn?: number
  /** how high its floor is (none: as the land is there) */
  y?: number
  /** how wide the slope round it is (1.5 m) */
  edge?: number
  /** where a path should come to it: a door's step, in the land's own metres */
  door?: P2
}
export type Place = {
  at: V3
  turn: number
  size: number
  /** how light it is among its own kind (about 1) */
  tone: number
}
/** One kind of plant or stone, and everywhere it stands. */
export type Planting = {
  /** tree, bush, flower, grass, rock, shore, water, fallen */
  layer: Layer
  recipe: Recipe
  /** how far it reaches and how high it is at size 1 */
  round: number
  tall: number
  /** how far from its middle it still stands in the ground, at size 1 */
  stand: number
  /** the lowest of its boughs at size 1, at every half metre out from its middle (Infinity: nothing there) */
  low: number[]
  /** the one the eye goes to */
  hero?: boolean
  /** how much it has dropped on the ground under it (0 to 1) */
  fallen?: number
  /** what one bumps into at size 1: a radius (0: walk through it) */
  solid: number
  places: Place[]
}
export type Layer = 'tree' | 'bush' | 'flower' | 'grass' | 'rock' | 'shore' | 'water' | 'fallen'
export type Path = { line: P2[]; wide: number }
/** Where a path crosses water: from bank to bank, and how high the water is under it. */
export type Crossing = { a: V3; b: V3; water: number; wide: number }
export type Underfoot = 'off' | 'water' | 'shore' | 'path' | 'kept' | 'steep' | 'ground'
export type LandPlan = {
  seed: number
  values: Values
  /** half its sides */
  half: P2
  keeps: Keep[]
  /** the ground's mesh is a grid of this many cells each way: `at` is exactly that mesh's height */
  cells: P2
  /** the ground's height at the grid's corners, row after row from −x, −z */
  high: Float32Array
  /** where those corners are (x, z): near water they stand on its edge, so its line runs smooth */
  corners: Float32Array
  at: (x: number, z: number) => number
  /** how far from the water's edge (under 0: in it) and how high the water is there; far off: none */
  water: (x: number, z: number) => { d: number; level: number; steep: number } | null
  /** how far from the nearest path's edge (under 0: on it) */
  path: (x: number, z: number) => number
  underfoot: (x: number, z: number) => Underfoot
  /** nothing here within `r`: not off the land, in water, on a path, in a kept place or in a tree or a rock */
  free: (x: number, z: number, r?: number) => boolean
  paths: Path[]
  crossings: Crossing[]
  /** the one place the eye goes to: what stands there and how wide round it is its own */
  focus: { x: number; z: number; r: number; kind: 'tree' | 'stones' } | null
  plants: Planting[]
}

// ───────────────────────────── lines ─────────────────────────────

const ROUND: P2[] = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]] // prettier-ignore
/** The nearest place on a line: how far, and how far along it (0 to 1). */
function near(line: readonly P2[], x: number, z: number): { d: number; t: number } {
  let best = Infinity
  let t = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i]
    const [dx, dz] = [line[i + 1][0] - ax, line[i + 1][1] - az]
    const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))
    const d = (ax + dx * k - x) ** 2 + (az + dz * k - z) ** 2
    if (d < best) [best, t] = [d, (i + k) / (line.length - 1)]
  }
  return { d: Math.sqrt(best), t }
}
const alongOf = (l: readonly number[], t: number) => {
  const k = clamp(t) * (l.length - 1)
  const i = Math.min(l.length - 2, Math.floor(k))
  return l[i] + (l[i + 1] - l[i]) * (k - i)
}
/** Corners cut off, twice: a way over a grid becomes a walked path. */
function rounded(line: P2[], times = 2): P2[] {
  let l = line
  for (let k = 0; k < times; k++) {
    if (l.length < 3) return l
    const out: P2[] = [l[0]]
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]]
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    out.push(l[l.length - 1])
    l = out
  }
  return l
}
/** How far from a kept place's side (under 0: in it). */
export function fromKeep(k: Keep, x: number, z: number): number {
  const [c, s] = [Math.cos(k.turn ?? 0), Math.sin(k.turn ?? 0)]
  const [dx, dz] = [x - k.x, z - k.z]
  const [qx, qz] = [Math.abs(dx * c - dz * s) - k.half[0], Math.abs(dx * s + dz * c) - k.half[1]]
  return Math.hypot(Math.max(0, qx), Math.max(0, qz)) + Math.min(0, Math.max(qx, qz))
}

// ───────────────────────────── the plan ─────────────────────────────

type Body = { at: (x: number, z: number) => { d: number; level: number; steep: number }; bed: number }

export function planLand(v: Values, seed: number, keeps: Keep[] = []): LandPlan {
  const n = (k: string) => v[k] as number
  const d = dice(seed)
  const half: P2 = [n('landWide') / 2, n('landDeep') / 2]
  const small = Math.min(...half)
  const inside = (x: number, z: number, r = 0) => Math.abs(x) <= half[0] - r && Math.abs(z) <= half[1] - r
  const cells = half.map((h) => Math.round(clamp((h * 2) / 0.52, 24, 66))) as P2
  const cell = Math.max((half[0] * 2) / cells[0], (half[1] * 2) / cells[1])

  // ─── the ground as it was before water and people ───
  const dg = d.of('ground')
  const slopeWay = dg() * Math.PI * 2
  const [sx, sz] = [Math.sin(slopeWay) * n('slope') * 0.22, Math.cos(slopeWay) * n('slope') * 0.22]
  const hillAt: P2 = [Math.sin(slopeWay + dg.in(-0.7, 0.7)) * half[0] * n('hillOut') * 0.9, Math.cos(slopeWay + dg.in(-0.7, 0.7)) * half[1] * n('hillOut') * 0.9]
  const hillWide = small * dg.in(0.75, 1.05)
  const hill = n('hill') * hillWide * 0.42
  const steps = n('steps')
  const stepTall = 0.75
  const old = (x: number, z: number) => {
    const wob = (noise3(x * 0.16, 3, z * 0.16, seed) - 0.5) * hillWide * 0.35
    const k = Math.max(0, 1 - ((Math.hypot(x - hillAt[0], z - hillAt[1]) + wob) / hillWide) ** 2)
    let h = x * sx + z * sz + hill * k * k * (3 - 2 * k)
    h += (fbm3(x * 0.13, 7, z * 0.13, seed + 3, 3) - 0.5) * n('rough') * 2.4
    if (steps > 0.02) {
      // (levels with a steep bank between them, as terraces are)
      const f = h / stepTall
      const s = Math.floor(f)
      h += ((s + smoothstep(0.7, 0.96, f - s)) * stepTall - h) * steps
    }
    return h
  }
  const zero = old(0, 0)
  const levels = keeps.map((k) => k.y ?? old(k.x, k.z) - zero)
  const kept = (x: number, z: number, h: number, ease = 1) => {
    keeps.forEach((k, i) => {
      const q = fromKeep(k, x, z)
      const e = (k.edge ?? 1.5) * ease
      if (q < e) h += (levels[i] - h) * (1 - smoothstep(Math.min(cell * 1.42, e * 0.7), e, q))
    })
    return h
  }
  const before = (x: number, z: number) => kept(x, z, old(x, z) - zero)
  const keepGap = (x: number, z: number) => keeps.reduce((a, k) => Math.min(a, fromKeep(k, x, z)), Infinity)

  // ─── the water ───
  const bodies = waters(v, d.of('water'), { half, small, before, keepGap, slopeWay, cell, seed })
  const water = (x: number, z: number) => {
    let best: { d: number; level: number; steep: number } | null = null
    for (const b of bodies) {
      const q = b.at(x, z)
      if (!best || q.d < best.d) best = q
    }
    return best
  }

  // (a kept place by the water stands over it, unless its height was given)
  keeps.forEach((k, i) => {
    if (k.y !== undefined) return
    for (let a = 0; a < 16; a++) {
      const [c, q] = [Math.sin((a / 16) * Math.PI * 2), Math.cos((a / 16) * Math.PI * 2)]
      const w = water(k.x + c * Math.hypot(...k.half), k.z + q * Math.hypot(...k.half))
      if (w && w.d < 5) levels[i] = Math.max(levels[i], w.level + 0.3)
    }
  })

  // ─── the paths ───
  const wide = Math.max(n('pathWide'), 0.9)
  const lines = ways(v, d.of('paths'), { half, before, water, keepGap, keeps, seed, wide })
  const paths: Path[] = lines.map((line) => ({ line, wide }))
  const heights = lines.map((l) => {
    // a path keeps its own even slope
    const h = l.map(([x, z]) => before(x, z))
    for (let k = 0; k < 4; k++) for (let i = 1; i + 1 < h.length; i++) h[i] = (h[i - 1] + h[i] * 2 + h[i + 1]) / 4
    return h
  })
  const path = (x: number, z: number) => paths.reduce((a, p) => Math.min(a, near(p.line, x, z).d - p.wide / 2), Infinity)

  const shaped = (x: number, z: number) => {
    let h = before(x, z)
    paths.forEach((p, i) => {
      const { d: q, t } = near(p.line, x, z)
      const k = 1 - smoothstep(p.wide * 0.4, p.wide * 0.5 + 1.1, q)
      if (k > 0) h += (alongOf(heights[i], t) - 0.035 - h) * k * 0.9
    })
    if (keeps.length) h = kept(x, z, h, 0.7)
    for (const b of bodies) {
      const q = b.at(x, z)
      if (q.d <= 0) h = Math.min(h, q.level - b.bed * smoothstep(0, 1, -q.d / Math.max(0.7, b.bed * 1.7)))
      else {
        // (its bank is higher than it for a cell at least, whatever the land does behind)
        const lip = q.level + 0.05 + 0.13 * smoothstep(0, cell * 1.6, q.d)
        const far = cell * 1.3 + Math.max(1, Math.abs(h - lip) * 1.5)
        // (a kept place stays level right up to its edge)
        const own = keeps.length ? smoothstep(cell * 1.42, cell * 1.42 + 1, keepGap(x, z)) : 1
        h += (lip - h) * (1 - smoothstep(cell * 1.3, far, q.d)) * own
      }
    }
    return h
  }
  const [nx, nz] = cells
  const high = new Float32Array((nx + 1) * (nz + 1))
  const corners = new Float32Array(high.length * 2)
  const least = Math.min((2 * half[0]) / nx, (2 * half[1]) / nz)
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      let [x, z] = [-half[0] + (2 * half[0] * i) / nx, -half[1] + (2 * half[1] * j) / nz]
      const q = j * (nx + 1) + i
      let on = false
      const w0 = bodies.length ? water(x, z)! : null
      if (w0 && Math.abs(w0.d) < least * 0.44) {
        // onto the water's edge, the short way (a corner of the land's rim only along the rim)
        const [x0, z0] = [x, z]
        let e = w0.d
        for (let k = 0; k < 3; k++) {
          const gx = i === 0 || i === nx ? 0 : (water(x + 0.05, z)!.d - water(x - 0.05, z)!.d) / 0.1
          const gz = j === 0 || j === nz ? 0 : (water(x, z + 0.05)!.d - water(x, z - 0.05)!.d) / 0.1
          const l = gx * gx + gz * gz
          if (l < 0.2) break
          x -= (e * gx) / l
          z -= (e * gz) / l
          e = water(x, z)!.d
        }
        on = Math.abs(e) < 0.06 && Math.hypot(x - x0, z - z0) < least * 0.47
        if (!on) [x, z] = [x0, z0]
      }
      if (!on && paths.length && i > 0 && j > 0 && i < nx && j < nz && (!w0 || w0.d > least)) {
        // onto a path's edge in the same way: its line is then the mesh's own, with no steps in it
        const e = path(x, z)
        if (Math.abs(e) < least * 0.4) {
          const [gx, gz] = [(path(x + 0.04, z) - path(x - 0.04, z)) / 0.08, (path(x, z + 0.04) - path(x, z - 0.04)) / 0.08]
          const l = gx * gx + gz * gz
          if (l > 0.5) [x, z] = [x - (e * gx) / l, z - (e * gz) / l]
        }
      }
      corners[q * 2] = x
      corners[q * 2 + 1] = z
      high[q] = on ? water(x, z)!.level - 0.025 : shaped(x, z)
    }
  const at = (x: number, z: number) => {
    // on the very triangles that are drawn (each cell is cut from its −x −z corner to its +x +z one)
    const u = clamp(((x + half[0]) / (2 * half[0])) * nx, 0, nx - 1e-6)
    const w = clamp(((z + half[1]) / (2 * half[1])) * nz, 0, nz - 1e-6)
    const [i, j] = [Math.floor(u), Math.floor(w)]
    // (a corner may stand a little aside of its cell: the cells round this one are asked too)
    let [far, h] = [Infinity, 0]
    for (const [a, b] of ROUND) {
      const [k, l] = [i + a, j + b]
      if (k < 0 || l < 0 || k >= nx || l >= nz) continue
      const q = l * (nx + 1) + k
      for (const [e, f, g] of [
        [q, q + nx + 2, q + 1],
        [q, q + nx + 1, q + nx + 2],
      ]) {
        // prettier-ignore
        const [ex, ez] = [corners[e * 2], corners[e * 2 + 1]]
        const [fx, fz, gx, gz] = [corners[f * 2] - ex, corners[f * 2 + 1] - ez, corners[g * 2] - ex, corners[g * 2 + 1] - ez]
        const all = fx * gz - fz * gx
        if (Math.abs(all) < 1e-9) continue
        const s = ((x - ex) * gz - (z - ez) * gx) / all
        const t = (fx * (z - ez) - fz * (x - ex)) / all
        const out = Math.max(-s, -t, s + t - 1)
        if (out < far) [far, h] = [out, high[e] + (high[f] - high[e]) * s + (high[g] - high[e]) * t]
        if (out <= 1e-7) return h
      }
    }
    return h
  }
  const slope = (x: number, z: number, r = 0.5) => Math.hypot(at(x + r, z) - at(x - r, z), at(x, z + r) - at(x, z - r)) / (2 * r)

  const crossings = paths.flatMap((p) => crossingsOf(p, water, at, inside))

  // ─── what grows ───
  const taken: { x: number; z: number; r: number; layer: Layer }[] = []
  const ground: Ground = { v, seed, half, small, cell, inside, at, slope, water, path, keepGap, crossings, taken }
  const { plants, focus } = growth(ground, d.of('plants'))

  const free = (x: number, z: number, r = 0) => {
    const w = water(x, z)
    return (
      inside(x, z, r) &&
      (!w || w.d > r) &&
      path(x, z) > r &&
      keepGap(x, z) > r &&
      !taken.some((t) => (t.layer === 'tree' || t.layer === 'rock' || t.layer === 'bush' || t.layer === 'fallen') && Math.hypot(t.x - x, t.z - z) < t.r + r)
    )
  }
  const underfoot = (x: number, z: number): Underfoot => {
    if (!inside(x, z)) return 'off'
    if (keepGap(x, z) <= 0) return 'kept'
    const w = water(x, z)
    if (w && w.d < 0) return 'water'
    if (path(x, z) < 0) return 'path'
    if (w && w.d < 0.5) return 'shore'
    return slope(x, z) > 0.75 ? 'steep' : 'ground'
  }
  return { seed, values: v, half, keeps, cells, high, corners, at, water, path, underfoot, free, paths, crossings, focus, plants }
}

// ───────────────────────────── water ─────────────────────────────

type Before = { half: P2; small: number; before: (x: number, z: number) => number; keepGap: (x: number, z: number) => number; slopeWay: number; cell: number; seed: number }
function waters(v: Values, d: Dice, o: Before): Body[] {
  const kind = v.water as string
  if (kind === 'none') return []
  const n = (k: string) => v[k] as number
  const { half, small, before, keepGap, cell, seed } = o
  const deep = n('waterDeep')
  if (kind === 'sea') {
    // one side of the land goes under a still sea, its line bending
    const a = d.pick([0, 1, 2, 3]) * (Math.PI / 2) + d.bell() * 0.35
    const [ux, uz] = [Math.sin(a), Math.cos(a)]
    const reach = Math.abs(ux) * half[0] + Math.abs(uz) * half[1]
    let line = reach * (1 - 1.15 * n('waterWide'))
    for (const k of [0, 1, 2, 3, 4]) {
      // (it stands back from what is kept)
      const side = (x: number, z: number) => x * ux + z * uz
      let ok = true
      for (let i = -8; i <= 8; i++)
        for (let j = -8; j <= 8; j++) if (side((i / 8) * half[0], (j / 8) * half[1]) > line - 1.4 - n('waterBend') * small * 0.15 && keepGap((i / 8) * half[0], (j / 8) * half[1]) < 0.4) ok = false
      if (ok) break
      line += (reach - line) * 0.35 + (k === 4 ? reach : 0)
    }
    let level = Infinity
    for (let i = -10; i <= 10; i++) {
      const s = (i / 10) * reach
      const [x, z] = [ux * line + uz * s, uz * line - ux * s]
      if (Math.abs(x) <= half[0] && Math.abs(z) <= half[1]) level = Math.min(level, before(x, z) - 0.1)
    }
    if (level === Infinity) return []
    return [
      {
        bed: deep * 1.4,
        at: (x, z) => {
          const s = x * uz - z * ux
          const bend = n('waterBend') * small * 0.34 * (noise3(s * 0.14, 1, 0, seed + 9) - 0.5) + 0.3 * (noise3(s * 0.6, 4, 0, seed + 9) - 0.5)
          return { d: line + bend - (x * ux + z * uz), level, steep: 0 }
        },
      },
    ]
  }
  if (kind === 'pond') {
    const r0 = small * (0.2 + 0.5 * n('waterWide'))
    let best: { c: P2; r: number; good: number } | null = null
    for (let k = 0; k < 26; k++) {
      const r = r0 * (k < 14 ? 1 : 0.7)
      const c: P2 = [d.in(-1, 1) * (half[0] - r * 0.75) * 0.85, d.in(-1, 1) * (half[1] - r * 0.75) * 0.85]
      let gap = Infinity
      const hs: number[] = []
      for (let a = 0; a < 12; a++)
        for (const q of [0.5, 1.15]) {
          const [x, z] = [c[0] + Math.sin(a * 0.5236) * r * q, c[1] + Math.cos(a * 0.5236) * r * q]
          gap = Math.min(gap, keepGap(x, z))
          if (q > 1) hs.push(before(x, z))
        }
      if (gap < 1.3) continue
      // (where the land lies lowest and most level)
      const good = -(Math.max(...hs) - Math.min(...hs)) - (0.35 * hs.reduce((a, b) => a + b, 0)) / hs.length - (k >= 14 ? 1 : 0) + d() * 0.3
      if (!best || good > best.good) best = { c, r, good }
    }
    if (!best) return []
    const { c, r } = best
    const turn = d() * 6
    const bend = n('waterBend')
    const long = 1 + 0.45 * bend * d()
    const edge = (a: number) => r * (1 + bend * 0.5 * (noise3(Math.sin(a) * 1.1 + 5, Math.cos(a) * 1.1, 2, seed + 4) - 0.5) + 0.12 * bend * Math.sin(a * 3 + turn))
    let level = Infinity
    const here = (x: number, z: number) => {
      const [dx, dz] = [x - c[0], z - c[1]]
      const [p, q] = [(dx * Math.cos(turn) - dz * Math.sin(turn)) / long, dx * Math.sin(turn) + dz * Math.cos(turn)]
      return Math.hypot(p, q) - edge(Math.atan2(p, q))
    }
    for (let a = 0; a < 24; a++) {
      const q = edge(a * 0.2618)
      const [p, w] = [Math.sin(a * 0.2618) * q * long, Math.cos(a * 0.2618) * q]
      level = Math.min(level, before(c[0] + p * Math.cos(turn) + w * Math.sin(turn), c[1] - p * Math.sin(turn) + w * Math.cos(turn)))
    }
    level -= 0.12
    return [{ bed: deep, at: (x, z) => ({ d: here(x, z), level, steep: 0 }) }]
  }

  // ─── a stream, down the land from edge to edge; with a pond on its way ───
  const w = 0.7 + 2.6 * n('waterWide')
  const pond = kind === 'both' ? small * (0.22 + 0.24 * n('waterWide')) : 0
  const way = o.slopeWay + Math.PI
  let best: { line: P2[]; good: number } | null = null
  for (let k = 0; k < 28; k++) {
    // (most of them with the slope, a few across it)
    const a = way + d.bell() * (k < 14 ? 0.9 : 3)
    const [ux, uz] = [Math.sin(a), Math.cos(a)]
    const off = d.in(-0.62, 0.62) * small
    const long = Math.abs(ux) * half[0] + Math.abs(uz) * half[1] + 2.5
    const [b1, b2, p1] = [n('waterBend') * small * 0.34 * d.in(0.6, 1.2), n('waterBend') * small * 0.13 * d(), d() * 6]
    const line: P2[] = []
    for (let i = 0; i <= 64; i++) {
      const s = (i / 64) * 2 - 1
      const q = off + b1 * Math.sin(s * 3.1 + p1) + b2 * Math.sin(s * 8.3 + p1 * 2)
      line.push([ux * long * s + uz * q, uz * long * s - ux * q])
    }
    const inland = line.filter(([x, z]) => Math.abs(x) <= half[0] + 0.5 && Math.abs(z) <= half[1] + 0.5)
    if (inland.length < 20) continue
    const gap = inland.reduce((m, [x, z]) => Math.min(m, keepGap(x, z)), Infinity)
    if (gap < w / 2 + 1.2) continue
    const hs = inland.map(([x, z]) => before(x, z))
    let up = 0
    for (let i = 1; i < hs.length; i++) up += Math.max(0, hs[i] - hs[i - 1])
    const good = -up * 1.5 + inland.length * 0.02 - Math.abs(off) * 0.05 + d() * 0.3
    if (!best || good > best.good) best = { line: inland, good }
  }
  if (!best) return []
  const { line } = best
  const m = line.length
  let mid = 0.5
  if (pond) {
    let wideAt = -Infinity
    for (let t = 0.3; t <= 0.7; t += 0.05) {
      const [x, z] = line[Math.round(t * (m - 1))]
      const good = Math.min(keepGap(x, z), 20) - Math.abs(t - 0.5) * 4
      if (good > wideAt) [wideAt, mid] = [good, t]
    }
  }
  const step = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1])
  const long = step * (m - 1)
  const roomHere = pond ? Math.min(pond, keepGap(...line[Math.round(mid * (m - 1))]) - 1.6) : 0
  const halfWide = line.map((_, i) => {
    const t = i / (m - 1)
    const own = (w / 2) * (0.78 + 0.5 * noise3(t * 7, 2, 0, seed + 2))
    const k = Math.max(0, 1 - (((t - mid) * long) / Math.max(0.1, roomHere * 1.05)) ** 2)
    return Math.max(own, roomHere > w * 0.7 ? roomHere * Math.sqrt(k) : 0)
  })
  let level = line.map(([x, z], i) => before(x, z) - 0.14 - Math.abs(halfWide[i] - w / 2) * 0.05)
  for (let i = 1; i < m; i++) level[i] = Math.min(level[i], level[i - 1])
  if (roomHere > 0) {
    const on = level.map((_, i) => Math.abs(i / (m - 1) - mid) * long < roomHere * 1.15)
    const low = Math.min(...level.filter((_, i) => on[i]))
    level = level.map((h, i) => (on[i] ? low : i / (m - 1) > mid ? Math.min(h, low) : h))
  }
  // (no sudden fall: the water would show through the ground's own steps)
  for (let k = 0; k < 6; k++) level = level.map((h, i) => (level[Math.max(0, i - 1)] + h * 2 + level[Math.min(m - 1, i + 1)]) / 4)
  const steep = level.map((_, i) => (level[Math.max(0, i - 1)] - level[Math.min(m - 1, i + 1)]) / (2 * step))
  return [
    {
      bed: Math.min(deep, 0.25 + w * 0.3 + (pond ? 0.2 : 0)),
      at: (x, z) => {
        const q = near(line, x, z)
        return { d: q.d - alongOf(halfWide, q.t) + (noise3(x * 0.9, 5, z * 0.9, seed + 6) - 0.5) * Math.min(0.35, cell * 0.5), level: alongOf(level, q.t), steep: alongOf(steep, q.t) }
      },
    },
  ]
}

// ───────────────────────────── paths ─────────────────────────────

type Walk = Pick<Before, 'half' | 'before' | 'keepGap' | 'seed'> & { water: LandPlan['water']; keeps: Keep[]; wide: number }
/** The ways over the land: each found as a foot finds it, round what is steep, wet or built, over water where it is short. */
function ways(v: Values, d: Dice, o: Walk): P2[][] {
  const { half, before, keepGap, water, keeps } = o
  const kind = v.paths as string
  const cell = clamp(Math.max(...half) / 18, 0.7, 1.2)
  const [nx, nz] = half.map((h) => Math.max(8, Math.round((h * 2) / cell))) as P2
  const xy = (i: number, j: number): P2 => [-half[0] + ((i + 0.5) / nx) * half[0] * 2, -half[1] + ((j + 0.5) / nz) * half[1] * 2]
  const size = nx * nz
  const dn = d.of('cost')
  const phase = dn() * 50
  const bend = v.pathBend as number
  const cost = new Float32Array(size)
  const high = new Float32Array(size)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [x, z] = xy(i, j)
      const q = j * nx + i
      high[q] = before(x, z)
      const w = water(x, z)
      const k = keepGap(x, z)
      const wet = w ? (w.d < o.wide * 0.6 ? 9 : w.d < o.wide * 1.3 ? 2.5 : 0) : 0
      const near_ = half[0] - Math.abs(x) < o.wide * 1.2 || half[1] - Math.abs(z) < o.wide * 1.2 ? 2.2 : 0
      cost[q] = 1 + bend * 9 * Math.max(0, noise3(x * 0.17, phase, z * 0.17, o.seed + 8) - 0.42) + wet + near_ + (k < o.wide * 0.55 ? 400 : k < o.wide * 0.8 ? 3 : 0)
    }
  const cellAt = (p: P2) => Math.round(clamp(((p[1] + half[1]) / (2 * half[1])) * nz - 0.5, 0, nz - 1)) * nx + Math.round(clamp(((p[0] + half[0]) / (2 * half[0])) * nx - 0.5, 0, nx - 1))
  const route = (from: P2, to: (q: number) => boolean): P2[] | null => {
    const far = new Float32Array(size).fill(Infinity)
    const back = new Int32Array(size).fill(-1)
    const done = new Uint8Array(size)
    const open: number[] = [cellAt(from)]
    far[open[0]] = 0
    while (open.length) {
      let at = 0
      for (let k = 1; k < open.length; k++) if (far[open[k]] < far[open[at]]) at = k
      const q = open[at]
      open[at] = open[open.length - 1]
      open.pop()
      if (done[q]) continue
      done[q] = 1
      if (to(q)) {
        const out: P2[] = []
        for (let k = q; k >= 0; k = back[k]) out.push(xy(k % nx, Math.floor(k / nx)))
        return out.reverse()
      }
      const [i, j] = [q % nx, Math.floor(q / nx)]
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          if ((!a && !b) || i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz) continue
          const m = q + a + b * nx
          if (done[m]) continue
          const l = a && b ? 1.414 : 1
          const up = Math.abs(high[m] - high[q]) / (l * cell)
          const c = far[q] + l * ((cost[q] + cost[m]) / 2 + up * up * 22)
          if (c < far[m]) {
            far[m] = c
            back[m] = q
            open.push(m)
          }
        }
    }
    return null
  }
  const lines: P2[][] = []
  const lay = (l: P2[] | null, from?: P2, to?: P2) => {
    if (!l || l.length < 2) return
    // (every second place is enough: what is left out rounds the way)
    const thin = l.filter((_, i) => i % 2 === 0 || i === l.length - 1)
    if (from) thin[0] = from
    if (to) thin[thin.length - 1] = to
    lines.push(rounded(thin, 2))
  }
  const edge = (side: number, k: number): P2 => (side % 2 ? [half[0] * (side === 1 ? 1 : -1), half[1] * k] : [half[0] * k, half[1] * (side === 0 ? 1 : -1)])
  const dry = (side: number): P2 => {
    // a place on this side that is not in water or beside a house
    let best: P2 = edge(side, 0)
    let good = -Infinity
    for (let k = 0; k < 12; k++) {
      const p = edge(side, d.in(-0.62, 0.62))
      const w = water(...p)
      const g = Math.min(2.5, w ? w.d : 9) + Math.min(2, keepGap(...p)) + d()
      if (g > good) [best, good] = [p, g]
    }
    return best
  }
  const to = (p: P2) => {
    const q = cellAt(p)
    return (k: number) => k === q
  }
  const first = d.pick([0, 1, 2, 3])
  const middle = (): P2 => {
    let best: P2 = [0, 0]
    let good = -Infinity
    for (let k = 0; k < 16; k++) {
      const p: P2 = [d.in(-0.3, 0.3) * half[0], d.in(-0.3, 0.3) * half[1]]
      const w = water(...p)
      const g = Math.min(3, w ? w.d : 9) + Math.min(3, keepGap(...p)) + d()
      if (g > good) [best, good] = [p, g]
    }
    return best
  }
  if (kind === 'through' || kind === 'cross') {
    const [a, b] = [dry(first), dry((first + 2) % 4)]
    lay(route(a, to(b)), a, b)
  }
  if (kind === 'cross') {
    // the second one leaves the first
    const main = lines[0]
    if (main) {
      const on = new Set(main.map(cellAt))
      for (const side of [1, 3]) {
        const a = dry((first + side) % 4)
        const l = route(a, (q) => on.has(q))
        if (l) lay(l, a, main[near2(main, l[l.length - 1])])
      }
    }
  }
  if (kind === 'into' || kind === 'ring') {
    const c = middle()
    const a = dry(first)
    if (kind === 'into') lay(route(a, to(c)), a, c)
    else {
      const [rx, rz] = [half[0] * d.in(0.42, 0.55), half[1] * d.in(0.42, 0.55)]
      const stops = Array.from({ length: 6 }, (_, k): P2 => [Math.sin((k / 6) * Math.PI * 2) * rx, Math.cos((k / 6) * Math.PI * 2) * rz])
      const all: P2[] = []
      stops.forEach((p, k) => {
        const l = route(p, to(stops[(k + 1) % 6]))
        if (l) all.push(...l.slice(0, -1).filter((_, i) => i % 2 === 0))
      })
      if (all.length > 5) {
        const loop = rounded([...all, all[0]], 2)
        lines.push(loop)
        const on = new Set(loop.map(cellAt))
        const l = route(a, (q) => on.has(q))
        if (l) lay(l, a, loop[near2(loop, l[l.length - 1])])
      }
    }
  }
  // every door has its way: to the nearest path, or off the land
  for (const k of keeps) {
    if (!k.door) continue
    const [dx, dz] = [k.door[0] - k.x, k.door[1] - k.z]
    const out = unit2(dx, dz, k)
    let start: P2 = [...k.door]
    while (fromKeep(k, ...start) < o.wide * 0.8 && Math.hypot(start[0] - k.x, start[1] - k.z) < 60) start = [start[0] + out[0] * 0.4, start[1] + out[1] * 0.4]
    const on = new Set(lines.flat().map(cellAt))
    const l = route(start, (q) => (on.size ? on.has(q) : q % nx === 0 || q % nx === nx - 1 || q < nx || q >= size - nx))
    if (!l) continue
    const last = l[l.length - 1]
    const main = lines.length ? lines.reduce((a, b) => (near(a, ...last).d < near(b, ...last).d ? a : b)) : null
    const end: P2 = main ? main[near2(main, last)] : half[0] - Math.abs(last[0]) < half[1] - Math.abs(last[1]) ? [Math.sign(last[0]) * half[0], last[1]] : [last[0], Math.sign(last[1]) * half[1]]
    const thin = l.filter((_, i) => i % 2 === 0)
    lines.push(rounded([k.door, start, ...thin.slice(1), end], 2))
  }
  return lines
}
const near2 = (l: readonly P2[], p: P2) => l.reduce((a, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(l[a][0] - p[0], l[a][1] - p[1]) ? i : a), 0)
/** Out of a kept place through the side its door is on. */
function unit2(dx: number, dz: number, k: Keep): P2 {
  const [c, s] = [Math.cos(k.turn ?? 0), Math.sin(k.turn ?? 0)]
  const [x, z] = [(dx * c - dz * s) / k.half[0], (dx * s + dz * c) / k.half[1]]
  const [ux, uz] = Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z) || 1]
  return [ux * c + uz * s, -ux * s + uz * c]
}
function crossingsOf(p: Path, water: LandPlan['water'], at: LandPlan['at'], inside: (x: number, z: number) => boolean): Crossing[] {
  const out: Crossing[] = []
  let from = -1
  const wet = (i: number) => (water(...p.line[i])?.d ?? 1) < 0.12
  for (let i = 0; i < p.line.length; i++) {
    if (wet(i)) {
      if (from < 0) from = i
      if (i < p.line.length - 1) continue
    }
    if (from < 0) continue
    // (a step onto the bank each side)
    let [a, b] = [from, i]
    from = -1
    const long = (k: number, e: number) => Math.hypot(p.line[k][0] - p.line[e][0], p.line[k][1] - p.line[e][1])
    const [a0, b0] = [a, b]
    while (a > 0 && long(a, a0) < 0.55) a--
    while (b < p.line.length - 1 && long(b, b0) < 0.55) b++
    const [q, r] = [p.line[a], p.line[b]]
    if (!inside(...q) || !inside(...r) || long(a, b) < 0.8 || (water(...q)?.d ?? 1) < 0 || (water(...r)?.d ?? 1) < 0) continue
    const mid = water((q[0] + r[0]) / 2, (q[1] + r[1]) / 2)
    out.push({ a: [q[0], at(...q), q[1]], b: [r[0], at(...r), r[1]], water: mid?.level ?? at(...q), wide: p.wide })
  }
  return out
}

// ───────────────────────────── what grows where ─────────────────────────────

type Ground = {
  v: Values
  seed: number
  half: P2
  small: number
  cell: number
  inside: (x: number, z: number, r?: number) => boolean
  at: LandPlan['at']
  slope: (x: number, z: number, r?: number) => number
  water: LandPlan['water']
  path: LandPlan['path']
  keepGap: (x: number, z: number) => number
  crossings: Crossing[]
  taken: { x: number; z: number; r: number; layer: Layer }[]
}
/** How much room its foot takes: a trunk or a stone, not a crown. */
const footOf = (t: Thing) => t.solids?.reduce((a, s) => Math.max(a, Math.hypot(s.at[0], s.at[2]) + Math.max(s.half[0], s.half[2])), 0) ?? 0

/** How far out it touches the ground: every stem's foot, a stone's whole underside. */
const standOf = (t: Thing) => {
  let r = 0.05
  for (const { shape } of Object.values(t.parts)) for (let i = 0; i < shape.p.length; i += 3) if (shape.p[i + 1] < 0.012) r = Math.max(r, Math.hypot(shape.p[i], shape.p[i + 2]))
  return r
}
/** How low its boughs hang, at every half metre out from its middle. */
const lowOf = (t: Thing) => {
  const low: number[] = []
  for (const { shape } of Object.values(t.parts))
    for (let i = 0; i < shape.p.length; i += 3) {
      if (shape.p[i + 1] < 0.3) continue
      const k = Math.floor(Math.hypot(shape.p[i], shape.p[i + 2]) * 2)
      low[k] = Math.min(low[k] ?? Infinity, shape.p[i + 1])
    }
  return Array.from(low, (h) => h ?? Infinity)
}
/** The headroom over a path: no bough and no strand hangs lower there. */
export const HEADROOM = 2.15
const sizes = (t: Thing) => ({ low: lowOf(t), round: Math.max(t.size[0], t.size[2]), tall: t.size[1], stand: standOf(t) })

function growth(g: Ground, d: Dice): { plants: Planting[]; focus: LandPlan['focus'] } {
  const { v, half, small, taken, at, slope, water, path, keepGap, inside } = g
  const n = (k: string) => v[k] as number
  const low: Low = LOWS[v.low as string] ?? LOWS.meadow
  const kinds = n('kinds')
  const out: Planting[] = []
  const grass = String(v.grass)
  const grass2 = String(v.grass2)

  const made = (layer: Layer, style: string, name: string, over: Values = {}): Planting => {
    const r = surprise(nature, (Math.floor(d.of(name)() * 1e6) + 1) | 0, { style })
    const recipe = { ...r, values: { ...r.values, ...over } }
    // (what a tree has dropped lies on this ground, up and down with it: the land lays it, not the tree)
    const fallen = layer === 'tree' ? ((recipe.values.fallen as number) ?? 0) : 0
    if (fallen) recipe.values.fallen = 0
    // (a clump stands wider when all its flowers are there)
    const t = grow(recipe.values, recipe.seed, layer === 'flower' ? 1 : 0.35)
    const solid = layer === 'tree' || layer === 'rock' || layer === 'fallen' ? footOf(t) : 0
    const p: Planting = { layer, recipe, ...sizes(t), solid, ...(fallen > 0.05 && recipe.values.leafKind !== 'spikes' && recipe.values.crown !== 'palm' ? { fallen } : {}), places: [] }
    if (layer === 'flower' || layer === 'grass') p.stand *= 1.25
    out.push(p)
    return p
  }
  const few = <T>(l: readonly T[], k: number, dd: Dice): T[] => {
    const left = [...l]
    const got: T[] = []
    while (left.length && got.length < k) got.push(...left.splice(Math.floor(dd() * left.length), 1))
    return got
  }
  /** its foot at the lowest ground under it, so no side of it hangs in the air (none: the ground falls too fast for it) */
  const put = (p: Planting, x: number, z: number, size: number, turn: number, y?: number): boolean => {
    let h = y ?? at(x, z)
    if (y === undefined) {
      const mid = h
      const foot = p.stand * size
      for (const [r, m] of foot > g.cell * 0.5 ? [[1, 10], [0.55, 6]] : [[1, 8]]) for (let k = 0; k < m; k++) h = Math.min(h, at(x + Math.sin((k / m) * 6.2832) * foot * r, z + Math.cos((k / m) * 6.2832) * foot * r)) // prettier-ignore
      if (mid - h > Math.max(0.12, p.tall * size * (p.layer === 'rock' ? 0.45 : 0.2))) return false
      h -= 0.012
    }
    p.places.push({ at: [x, h, z], turn, size, tone: 0.9 + 0.2 * d.of(`tone ${p.places.length} ${p.layer}`)() })
    return true
  }
  const clear = (x: number, z: number, r: number, shy: Partial<Record<Layer, number>>) => taken.every((t) => Math.hypot(t.x - x, t.z - z) >= (t.r + r) * (shy[t.layer] ?? 0))
  /** a grid of places, each moved in its cell: spread over all of it and never in rows */
  const spread = (cell: number, dd: Dice, each: (x: number, z: number, k: number) => void) => {
    const [a, b] = [Math.ceil((half[0] * 2) / cell), Math.ceil((half[1] * 2) / cell)]
    let k = 0
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) each(-half[0] + (i + 0.08 + 0.84 * dd()) * ((half[0] * 2) / a), -half[1] + (j + 0.08 + 0.84 * dd()) * ((half[1] * 2) / b), k++)
  }
  const dryGround = (x: number, z: number, r: number, gap = 0.25) => {
    const w = water(x, z)
    return inside(x, z, Math.min(r, 0.9) * 0.8 + 0.15) && (!w || w.d > r * 0.5 + gap) && path(x, z) > r * 0.45 + 0.2 && keepGap(x, z) > r * 0.6 + 0.35
  }
  /** middles that a kind keeps together round: how deep in its clump a place is (0 at its edge and outside) and whose */
  const clumps = (many: number, wide: number, dd: Dice) => {
    const c = Array.from({ length: Math.max(1, many) }, (_, i) => ({ x: dd.in(-0.92, 0.92) * half[0], z: dd.in(-0.92, 0.92) * half[1], r: wide * dd.in(0.65, 1.3), i }))
    return (x: number, z: number) => {
      let best = { k: 0, i: 0 }
      let nearest = Infinity
      for (const q of c) {
        const e = Math.hypot(q.x - x, q.z - z) / q.r + (noise3(x * 0.5, q.i, z * 0.5, g.seed) - 0.5) * 0.4
        if (e < nearest) [nearest, best] = [e, { k: clamp(1 - e), i: q.i }]
      }
      return best
    }
  }

  // (where things stand thick and where hardly at all: a land all alike has nothing to look at)
  const full = (x: number, z: number) => 0.12 + 1.3 * smoothstep(0.38, 0.62, fbm3(x * 0.13, 11, z * 0.13, g.seed + 21, 2))
  /** may a tree's boughs hang there: over a path only higher than a head */
  const overPath = (p: Planting, x: number, z: number, size: number) => {
    const gap = path(x, z)
    return p.low.every((h, k) => ((k + 1) / 2) * size < gap || h * size > HEADROOM)
  }
  const season = v.season as string
  const inTime: Values = season === 'usual' ? {} : { season, ...(season === 'autumn' ? { fallen: 0.7 } : season === 'bare' ? { fallen: 0.45 } : {}) }

  // ─── the one thing the eye goes to, and what stands round it: tall, middle and low ───
  const wood = WOODS[v.wood as string] ?? WOODS.leafy
  let focus: LandPlan['focus'] = null
  if (v.focus !== 'none') {
    const df = d.of('focus')
    const hero = HEROES[v.wood as string] ?? HEROES.leafy
    const stones = v.focus === 'stones'
    const tree = df.pick(hero.trees)
    const tall = Math.min(small * 1.1, 11)
    const many = stones ? 1 : (hero.many ?? 1)
    const main = Array.from({ length: many > 1 ? 2 : 1 }, (_, i) => {
      if (stones) return made('rock', low.rocks.includes('cliff') ? 'cliff' : 'boulder', 'focus stones', { stone: String(v.stone), rockSize: 1.5, ...(low.dry ? { moss: 0 } : {}) })
      const p = made('tree', tree, `focus ${i}`, { ...inTime, tall: tall * (i ? 0.72 : 1), age: 0.85, stems: 1, ...(tree === 'winter' ? { bare: true } : {}) })
      return p
    })
    const p = main[0]
    for (const q of main) q.hero = true
    // (stones seen from the other end of the land are great ones)
    const whole = stones ? clamp((small * 0.15) / p.round, 1, 1.9) : Math.min(1, (small * 0.58) / p.round)
    let big = whole
    let r = 0
    let best: { x: number; z: number; good: number } | null = null
    // (no room for it whole: a smaller one)
    for (let k = 0; k < 150 && (k % 50 || !best); k++) {
      if (k % 50 === 0) {
        big = whole * [1, 0.75, 0.52][k / 50]
        r = stones ? p.round * big : Math.min(p.round * big, 5)
      }
      const [x, z] = [df.in(-0.62, 0.62) * half[0], df.in(-0.62, 0.62) * half[1]]
      const w = water(x, z)
      const gap = path(x, z)
      const foot = Math.max(0.4, p.solid * big) + 0.5
      if ((w && w.d < foot + 0.8) || gap < foot + 0.4 || keepGap(x, z) < r * 0.9 + 1 || slope(x, z, 1) > 0.4) continue
      if (!stones && !overPath(p, x, z, big)) continue
      if (g.crossings.some((c) => Math.hypot((c.a[0] + c.b[0]) / 2 - x, (c.a[2] + c.b[2]) / 2 - z) < r + 1.5)) continue
      // (by the path but not on it, near the middle but not in it, on a rise)
      const good = -Math.abs(Math.min(gap, 9) - r * 0.8) * 0.35 - Math.abs(Math.hypot(x, z) / small - 0.3) * 1.6 + at(x, z) * 0.35 + df() * 0.3
      if (!best || good > best.good) best = { x, z, good }
    }
    if (best && put(p, best.x, best.z, big, df() * 6.283)) {
      const { x, z } = best
      taken.push({ x, z, r, layer: stones ? 'rock' : 'tree' })
      focus = { x, z, r, kind: stones ? 'stones' : 'tree' }
      const side = df() * 6.283
      const around = (q: Planting, a: number, far: number, size: number, layer: Layer): boolean => {
        const [e, f] = [x + Math.sin(a) * far, z + Math.cos(a) * far]
        const s = q.round * size
        const w = water(e, f)
        const own = layer === 'tree' ? Math.max(0.3, q.solid) : Math.min(s, 1)
        if (!inside(e, f, own + 0.1) || (w && w.d < own + 0.3) || path(e, f) < own + 0.15 || keepGap(e, f) < s + 0.4 || slope(e, f) > 0.6) return false
        if (layer === 'tree' && !overPath(q, e, f, size)) return false
        if (!taken.every((t) => (t.x === x && t.z === z) || Math.hypot(t.x - e, t.z - f) > (t.r + s) * (layer === 'tree' ? 0.3 : 0.7))) return false
        if (!put(q, e, f, size, df() * 6.283)) return false
        taken.push({ x: e, z: f, r: layer === 'tree' ? s : own, layer })
        return true
      }
      if (many > 1) for (const [i, a] of [side + 1.2, side + 3.6].entries()) around(main[1], a, r * df.in(0.4, 0.62), i ? 0.8 : 1, 'tree')
      if (stones || low.dry) {
        // in a dry land the tall ones are cacti, and stones lie at its foot
        const few3 = low.fallen.find((s) => s === 'saguaro' || s === 'sabra' || s === 'giant-caps')
        if (few3) {
          const q = made('fallen', few3, 'focus tall')
          for (let k = 0; k < 3; k++) around(q, side + (k - 1) * 0.55, r * df.in(1.05, 1.5) + q.round * 0.5, [1.15, 0.85, 0.6][k] * Math.min(1.3, 3 / q.tall), 'fallen')
        }
      }
      const rock = made('rock', low.rocks[0], 'focus rocks', { stone: String(v.stone), ...(low.dry ? { moss: 0 } : {}) })
      for (let k = 0; k < 4; k++) around(rock, side + 2.4 + k * 0.5, (stones ? r * 1.05 : Math.max(0.7, p.solid * 1.8)) + df.in(0.1, 0.8), clamp(df.in(0.35, 0.95) / rock.round, 0.25, 1.4), 'rock')
      if (low.bushes.length) {
        const q = made('bush', low.bushes[Math.floor(df() * low.bushes.length)], 'focus bush', inTime)
        for (let k = 0; k < 4; k++) around(q, side + Math.PI + (k - 1.5) * 0.42, r * df.in(0.75, 1.15), df.in(0.65, 1.05), 'bush')
      }
      if (n('flowers') > 0.03 && season !== 'snow') {
        const q = made('flower', low.flowers[Math.floor(df() * low.flowers.length)], 'focus flowers')
        for (let k = 0; k < 34; k++) around(q, side + 0.9 + df.bell() * 1.5, r * (0.5 + 0.85 * Math.sqrt(df())), df.in(0.75, 1.15), 'flower')
      }
    }
  }

  // ─── trees ───
  const trees = n('trees')
  const how = v.treesHow as string
  if (trees > 0.01 && wood.length) {
    const dt = d.of('trees')
    const ids = few(wood, Math.min(how === 'rows' ? Math.min(2, kinds) : kinds, wood.length), dt.of('kinds'))
    const turned = [
      ['#d9a03a', '#c8643a'],
      ['#c8643a', '#a8402f'],
      ['#e0b84a', '#b0a040'],
    ]
    const plants = ids.map((id, i) => {
      // (what is green the rest of the year has turned here too)
      const p = made('tree', id, `tree ${i} ${id}`, v.wood === 'autumn' && id !== 'maple' ? { leaf: turned[i % 3][0], leaf2: turned[i % 3][1], mixed: 0.7, ...inTime } : inTime)
      // (no tree here is taller than the land bears)
      const most = Math.max(4, Math.min(small * 0.95, 11))
      const over: Values = {}
      if ((p.recipe.values.tall as number) > most) over.tall = most * dt.in(0.8, 1)
      if (how === 'rows') over.tall = Math.min((over.tall ?? p.recipe.values.tall) as number, 4.4)
      if (Object.keys(over).length) {
        p.recipe = { ...p.recipe, values: { ...p.recipe.values, ...over } }
        const t = grow(p.recipe.values, p.recipe.seed, 0.35)
        Object.assign(p, { ...sizes(t), solid: footOf(t) })
      }
      return p
    })
    const crown = plants.reduce((a, p) => a + Math.min(p.round, 4), 0) / plants.length
    const plant = (p: Planting, x: number, z: number, size: number) => {
      const r = Math.min(p.round, 5) * size
      const w = water(x, z)
      const foot = Math.max(0.25, p.solid) * size
      if (!inside(x, z, Math.min(r * 0.45, 1.6) + 0.2) || (w && w.d < foot + 0.35) || path(x, z) < foot + 0.35 || keepGap(x, z) < Math.max(foot + 0.6, r * 0.75) || slope(x, z) > 0.75) return
      if (g.crossings.some((c) => Math.hypot((c.a[0] + c.b[0]) / 2 - x, (c.a[2] + c.b[2]) / 2 - z) < Math.hypot(c.a[0] - c.b[0], c.a[2] - c.b[2]) / 2 + 1)) return
      if (!overPath(p, x, z, size) || !clear(x, z, r, { tree: how === 'rows' ? 0.78 : 0.62, rock: 0.35, fallen: 0.4, bush: 0.3 })) return
      if (put(p, x, z, size, dt() * Math.PI * 2)) taken.push({ x, z, r, layer: 'tree' })
    }
    if (how === 'rows') {
      // as people plant them: in rows, the same way from each other
      const gap = clamp(crown * 2.15, 2.4, 5.5) * (1.5 - 0.5 * trees)
      const a = dt.pick([0, 0, Math.PI / 2]) + dt.bell() * 0.16
      const reach = Math.hypot(...half)
      for (let i = -Math.ceil(reach / gap); i <= reach / gap; i++)
        for (let j = -Math.ceil(reach / gap); j <= reach / gap; j++) {
          const [p, q] = [i * gap + dt.bell() * 0.12, j * gap + dt.bell() * 0.12]
          const kind = plants[(((i >> 1) % plants.length) + plants.length) % plants.length]
          plant(kind, p * Math.cos(a) + q * Math.sin(a), -p * Math.sin(a) + q * Math.cos(a), dt.in(0.86, 1.06))
        }
    } else {
      const groves = clumps(Math.round(2 + kinds + small * 0.12), small * (0.35 + 0.35 * trees), dt.of('groves'))
      spread(Math.max(1.5, crown * 1.02), dt.of('spread'), (x, z) => {
        const { k, i } = groves(x, z)
        // (round the land's edge with a glade in its middle, in groves, or here and there)
        const rim = Math.max(Math.abs(x) / half[0], Math.abs(z) / half[1]) + (noise3(x * 0.2, 9, z * 0.2, g.seed) - 0.5) * 0.35
        const odds = how === 'edge' ? smoothstep(0.42, 0.72, rim) * (0.35 + trees) : how === 'groves' ? (k > 0.06 ? 0.3 + trees : 0.05 * trees) : trees * 0.62 * full(x, z)
        if (!dt.yes(clamp(odds))) return
        const p = plants[(dt.yes(0.86) ? i : Math.floor(dt() * 97)) % plants.length]
        // smaller to the edge of its grove, now and then a young one
        plant(p, x, z, (how === 'groves' ? 0.72 + 0.4 * smoothstep(0, 0.6, k) : 0.92) * dt.in(0.84, 1.12) * (dt.yes(0.12) ? 0.6 : 1))
      })
    }
    // by the water one that drinks
    if (v.water !== 'none' && v.water !== 'sea' && low.bank && trees > 0.1) {
      const p = made('tree', low.bank, 'bank tree', inTime)
      const db = d.of('bank tree')
      if ((p.recipe.values.tall as number) > small * 0.8) {
        p.recipe = { ...p.recipe, values: { ...p.recipe.values, tall: Math.max(3, small * 0.8) } }
        const t = grow(p.recipe.values, p.recipe.seed, 0.35)
        Object.assign(p, { ...sizes(t), solid: footOf(t) })
      }
      for (let k = 0; k < 90 && p.places.length < 1 + Math.round(small / 9); k++) {
        const [x, z] = [db.in(-0.9, 0.9) * half[0], db.in(-0.9, 0.9) * half[1]]
        const w = water(x, z)
        if (w && w.d > 0.7 && w.d < 1.9) plant(p, x, z, db.in(0.8, 1.05))
      }
    }
  }
  const treesHere = taken.filter((t) => t.layer === 'tree')
  /** how near a tree's edge a place is: under a crown 1, further off 0 */
  const shade = (x: number, z: number) => treesHere.reduce((a, t) => Math.max(a, 1 - smoothstep(t.r * 0.6, t.r * 1.35, Math.hypot(t.x - x, t.z - z))), 0)

  // ─── rocks ───
  const rocks = n('rocks')
  if (rocks > 0.02) {
    const dr = d.of('rocks')
    const ids = few(low.rocks, Math.min(kinds, 3, low.rocks.length), dr.of('kinds'))
    const stone = String(v.stone)
    const plants = ids.map((id, i) => made('rock', id, `rock ${i} ${id}`, { stone, ...(v.water === 'sea' || low.dry ? { moss: 0 } : {}) }))
    const groups = clumps(Math.round(2 + rocks * 5 + small * 0.1), small * 0.3, dr.of('groups'))
    spread(1.7, dr.of('spread'), (x, z) => {
      const { k, i } = groups(x, z)
      const steep = slope(x, z)
      const w = water(x, z)
      if (w && w.d < 0) return
      const wet = w ? Math.exp(-(((w.d - 0.35) / 0.6) ** 2)) : 0
      if (!dr.yes(clamp(rocks * (0.04 + 0.6 * smoothstep(0.1, 0.6, k) + 0.9 * smoothstep(0.35, 0.8, steep) + 0.5 * wet) * (0.4 + 0.6 * full(x, z))))) return
      const p = plants[(dr.yes(0.75) ? i : Math.floor(dr() * 97)) % plants.length]
      // big ones in the middle of a group, small ones round them
      const size = clamp((0.3 + 0.95 * smoothstep(0.1, 0.75, k) + 0.3 * steep) * dr.in(0.6, 1.25), 0.22, 1.5) * (p.round > 1.2 ? 1.2 / p.round : 1)
      const r = p.round * size
      if (!inside(x, z, r + 0.1) || path(x, z) < r + 0.12 || keepGap(x, z) < r + 0.4 || !clear(x, z, r, { tree: 0.28, rock: 0.92 })) return
      if (put(p, x, z, size, dr() * Math.PI * 2)) taken.push({ x, z, r, layer: 'rock' })
    })
  }

  // ─── the banks of its levels held by stones ───
  if (n('steps') > 0.3) {
    const dr = d.of('walls')
    const p = made('rock', 'boulder', 'wall', { stone: String(v.stone), rockSize: 0.5, sharp: 0.7, rockFlat: 0.35, moss: low.dry ? 0 : 0.2 })
    spread(0.62, dr.of('spread'), (x, z) => {
      if (slope(x, z, 0.35) < 0.62 || !dr.yes(0.85)) return
      const size = dr.in(0.55, 1.05) * (0.42 / p.round)
      const r = p.round * size
      if (!inside(x, z, r + 0.05) || path(x, z) < r + 0.05 || keepGap(x, z) < r + 0.2 || (water(x, z)?.d ?? 9) < r || !clear(x, z, r, { tree: 0.12, rock: 0.72 })) return
      if (put(p, x, z, size, dr() * 6.283)) taken.push({ x, z, r, layer: 'rock' })
    })
  }

  // ─── at the water and on it ───
  const wetGrown = n('waterPlants')
  if (v.water !== 'none' && wetGrown > 0.02) {
    const ds = d.of('shore')
    if (low.shore.length && v.water !== 'sea') {
      const plants = few(low.shore, Math.min(2, kinds), ds.of('kinds')).map((id, i) => made('shore', id, `shore ${i} ${id}`))
      const beds = clumps(Math.round(3 + 6 * wetGrown), small * 0.34, ds.of('beds'))
      spread(0.72, ds.of('spread'), (x, z) => {
        const w = water(x, z)
        if (!w || w.d < -0.75 || w.d > 0.35 || path(x, z) < 0.45 || keepGap(x, z) < 0.6) return
        const { k, i } = beds(x, z)
        if (!ds.yes(clamp(smoothstep(0.02, 0.35, k) * (0.35 + 0.6 * wetGrown)))) return
        const p = plants[i % plants.length]
        const size = (0.62 + 0.45 * k) * ds.in(0.85, 1.15) * Math.min(1, 1.9 / p.tall)
        const r = Math.min(0.45, p.round * size)
        if (!inside(x, z, 0.3) || !clear(x, z, r, { rock: 0.9, shore: 0.8, tree: 0.12 })) return
        if (put(p, x, z, size, ds() * 6.283)) taken.push({ x, z, r, layer: 'shore' })
      })
    }
    if (low.water.length && v.water !== 'sea' && season !== 'snow') {
      const p = made('water', ds.pick(low.water), 'lilies')
      const beds = clumps(Math.round(2 + 3 * wetGrown), small * 0.3, ds.of('pads'))
      spread(Math.max(0.9, p.round * 1.5), ds.of('lilies'), (x, z) => {
        const w = water(x, z)
        const size = ds.in(0.7, 1.05)
        const r = p.round * size
        if (!w || w.d > -r - 0.15 || Math.abs(w.steep) > 0.003 || path(x, z) < r || !inside(x, z, r + 0.1)) return
        if (!ds.yes(clamp(smoothstep(0, 0.3, beds(x, z).k) * (0.3 + 0.7 * wetGrown))) || !clear(x, z, r, { rock: 1, shore: 0.8, water: 0.85 })) return
        if (put(p, x, z, size, ds() * 6.283, w.level)) taken.push({ x, z, r, layer: 'water' })
      })
    }
  }

  // ─── what lies and grows under the trees ───
  const fallen = n('fallen')
  if (fallen > 0.02 && low.fallen.length) {
    const df = d.of('fallen')
    const plants = few(low.fallen, Math.min(4, kinds + 1), df.of('kinds')).map((id, i) => made('fallen', id, `fallen ${i} ${id}`))
    spread(1.6, df.of('spread'), (x, z) => {
      const under = shade(x, z)
      const p = plants[Math.floor(noise3(x * 0.35, 4, z * 0.35, g.seed + 1) * 2.2 * plants.length) % plants.length]
      const big = p.recipe.values.kind === 'log' || p.recipe.values.kind === 'stump'
      if (!df.yes(clamp(fallen * (0.05 + 0.55 * under) * (big ? 0.35 : 1) * (0.3 + full(x, z))))) return
      const size = df.in(0.75, 1.15)
      const r = p.round * size
      if (!dryGround(x, z, r) || path(x, z) < r + 0.1 || slope(x, z) > 0.45 || !clear(x, z, r, { tree: 0.2, rock: 0.9, fallen: 0.8, shore: 0.8 })) return
      if (treesHere.some((t) => Math.hypot(t.x - x, t.z - z) < r + 0.5)) return
      if (put(p, x, z, size, df() * 6.283)) taken.push({ x, z, r, layer: 'fallen' })
    })
  }

  // ─── bushes: at the wood's edge, along the paths, in groups ───
  const bushes = n('bushes')
  if (bushes > 0.02) {
    const db = d.of('bushes')
    const plants = few(low.bushes, Math.min(3, kinds, low.bushes.length), db.of('kinds')).map((id, i) => made('bush', id, `bush ${i} ${id}`, inTime))
    const groups = clumps(Math.round(2 + bushes * 6 + small * 0.12), small * 0.32, db.of('groups'))
    spread(1.15, db.of('spread'), (x, z) => {
      const { k, i } = groups(x, z)
      const s = shade(x, z)
      const edge = s * (1 - s) * 4
      const side = path(x, z)
      const odds = bushes * (0.04 + 0.7 * smoothstep(0.05, 0.4, k) + 0.3 * edge * 0.6 + (low.tidy ? 0.75 * Math.exp(-(((side - 0.7) / 0.35) ** 2)) : 0))
      if (!db.yes(clamp(odds * full(x, z)))) return
      const p = plants[(db.yes(0.88) ? i : Math.floor(db() * 97)) % plants.length]
      const size = (0.62 + 0.45 * smoothstep(0, 0.5, k)) * db.in(0.8, 1.15)
      const r = p.round * size
      if (!dryGround(x, z, r) || path(x, z) < r * 0.75 + 0.1 || slope(x, z) > 0.7 || !clear(x, z, r, { tree: 0.3, bush: 0.72, rock: 0.75, fallen: 0.9, shore: 0.8 })) return
      if (treesHere.some((t) => Math.hypot(t.x - x, t.z - z) < r * 0.8 + 0.3)) return
      if (put(p, x, z, size, db() * 6.283)) taken.push({ x, z, r: r * 0.9, layer: 'bush' })
    })
  }

  // ─── flowers: drifts of one kind, thinning out to their edge ───
  const flowers = n('flowers')
  if (flowers > 0.02 && season !== 'snow') {
    const dw = d.of('flowers')
    const plants = few(low.flowers, Math.min(4, kinds + 1, low.flowers.length), dw.of('kinds')).map((id, i) => made('flower', id, `flower ${i} ${id}`))
    const drifts = clumps(Math.round(3 + flowers * 7 + small * 0.2), small * (0.2 + 0.2 * flowers), dw.of('drifts'))
    spread(0.62, dw.of('spread'), (x, z) => {
      const { k, i } = drifts(x, z)
      const side = path(x, z)
      const odds = smoothstep(0.02, 0.5, k) * (0.25 + 0.6 * flowers) + 0.03 * flowers + (low.tidy ? 0.5 * flowers * Math.exp(-(((side - 0.4) / 0.25) ** 2)) : 0)
      if (!dw.yes(clamp(odds * (1 - 0.75 * shade(x, z)) * (0.35 + 0.75 * full(x, z))))) return
      const p = plants[(dw.yes(0.9) ? i : Math.floor(dw() * 97)) % plants.length]
      const size = (0.72 + 0.4 * smoothstep(0, 0.5, k)) * dw.in(0.82, 1.15)
      const r = Math.min(0.3, p.round * size * 0.6)
      if (
        !dryGround(x, z, r, 0.4) ||
        slope(x, z) > 0.55 ||
        !clear(x, z, r, { bush: 0.8, rock: 0.95, flower: 0.85, fallen: 0.9, shore: 0.8 }) ||
        treesHere.some((t) => Math.hypot(t.x - x, t.z - z) < 0.5)
      )
        return
      if (put(p, x, z, size, dw() * 6.283)) taken.push({ x, z, r, layer: 'flower' })
    })
  }

  // ─── grass between it all, in the ground's own colours ───
  const tufts = n('tufts')
  if (tufts > 0.02) {
    const dw = d.of('tufts')
    const plants = few(low.grass, Math.min(3, kinds, low.grass.length), dw.of('kinds')).map((id, i) => {
      const dry = ['dry', 'wheat', 'pampas'].includes(id)
      return made('grass', id, `grass ${i} ${id}`, dry ? {} : { leaf: lighter(grass, 1.05), leaf2: lighter(grass2, 1.1), mixed: 0.8 })
    })
    const beds = clumps(Math.round(4 + tufts * 8), small * 0.4, dw.of('beds'))
    spread(0.66, dw.of('spread'), (x, z) => {
      const { k, i } = beds(x, z)
      const side = path(x, z)
      const by = Math.exp(-(((side - 0.35) / 0.3) ** 2)) * 0.35
      if (!dw.yes(clamp(tufts * (0.12 + 0.5 * smoothstep(0, 0.5, k) + by) * (0.35 + 0.75 * full(x, z))))) return
      const p = plants[(dw.yes(0.85) ? i : Math.floor(dw() * 97)) % plants.length]
      const size = (0.65 + 0.45 * k) * dw.in(0.75, 1.2)
      const r = Math.min(0.28, p.round * size * 0.5)
      const w = water(x, z)
      if (!inside(x, z, 0.2) || (w && w.d < 0.2) || side < 0.12 || keepGap(x, z) < 0.3 || slope(x, z) > 1.1) return
      if (!clear(x, z, r, { bush: 0.7, rock: 0.85, flower: 0.7, grass: 0.8, fallen: 0.8, shore: 0.6 }) || treesHere.some((t) => Math.hypot(t.x - x, t.z - z) < 0.35)) return
      if (put(p, x, z, size, dw() * 6.283)) taken.push({ x, z, r, layer: 'grass' })
    })
  }
  return { plants: out.filter((p) => p.places.length), focus }
}
/** A `#rrggbb` colour made lighter or darker, still a colour a row holds. */
function lighter(c: string, k: number): string {
  const q = parseInt(c.slice(1), 16)
  return `#${[16, 8, 0].map((s) => Math.round(clamp(((q >> s) & 255) * k, 0, 255)).toString(16).padStart(2, '0')).join('')}` // prettier-ignore
}
