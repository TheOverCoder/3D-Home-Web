import type { Matter } from '../../../src/lib/sculpt/matter'
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { fbm3, mixRgb, noise3, sculptMaterial, Shape, smoothstep, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import { partGeometry, type Structure } from '../../../src/models/structures'
import { dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Values } from '../base/rows'
import type { Mark, Thing } from '../base/thing'
import { grow } from './engine'
import { clamp, deep, hex, leafMaterial, pipe, round, shades, thinMaterial, tone } from './kit'
import { LAND_ROWS, LAND_STYLES } from './land.rows'
import { fromKeep, planLand, type LandPlan, type Layer, type Place, type Planting } from './plan'

export { fromKeep, HEADROOM, planLand } from './plan'
export type { Crossing, Keep, LandPlan, Layer, Path, Place, Planting, Underfoot } from './plan'

// A piece of land, drawn two ways from the same plan (plan.ts): `stageLand`, for a place one walks in — the ground, the
// water, the bridges, and every kind of plant as one instanced draw — and the engine's own Thing, a small model of it
// cut out of the earth, its plants plainer and joined into a few parts.

const P = (a: V3): V3 => a
// ───────────────────────────── the ground ─────────────────────────────

/** The ground, the water in it, and the stones, slabs and bridges of its paths; `cut`: with the earth under it, down to
 *  this height (a model standing by itself). */
export function landGround(plan: LandPlan, cut?: number): Structure {
  const { values: v, seed, half, cells, high, corners } = plan
  const n = (k: string) => v[k] as number
  const [nx, nz] = cells
  const [one, two] = [hex(v.grass), hex(v.grass2)]
  const soil = hex(v.soil)
  const way = hex(v.pathColour)
  const dry = mixRgb(hex(v.grass2), hex('#d2b878'), 0.7)
  const slabs = v.pathKind === 'slabs'
  const sandy = one[0] > one[1] * 1.05
  const snowy = v.season === 'snow'
  const trees = plan.plants.filter((p) => p.layer === 'tree')
  const crowns = trees.flatMap((p) => p.places.map((q) => ({ x: q.at[0], z: q.at[2], r: Math.min(p.round, 4) * q.size })))
  const walked = plan.paths.length > 0

  const s = new Shape()
  const at = (i: number, j: number): V3 => [corners[(j * (nx + 1) + i) * 2], high[j * (nx + 1) + i], corners[(j * (nx + 1) + i) * 2 + 1]]
  const cell = Math.max((2 * half[0]) / nx, (2 * half[1]) / nz)
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, y, z] = at(i, j)
      const [e, f] = [at(Math.min(nx, i + 1), j)[1] - at(Math.max(0, i - 1), j)[1], at(i, Math.min(nz, j + 1))[1] - at(i, Math.max(0, j - 1))[1]]
      const steep = Math.hypot(e, f) / (2 * cell)
      // two greens in wide drifts, dry patches, bare earth where it is steep
      let c = mixRgb(one, two, smoothstep(0.35, 0.65, fbm3(x * 0.16, 1, z * 0.16, seed + 11, 2)))
      c = mixRgb(c, dry, n('patches') * smoothstep(0.5, 0.68, fbm3(x * 0.24, 6, z * 0.24, seed + 12, 2)) * 0.9)
      c = mixRgb(c, soil, smoothstep(0.42, 0.85, steep) * 0.85)
      c = tone(c, 0.9 + 0.2 * noise3(x * 0.9, 2, z * 0.9, seed + 13))
      const q0 = walked ? plan.path(x, z) : 9
      // worn thin beside a path, a little here and more there
      if (q0 < 0.9) c = mixRgb(c, mixRgb(way, soil, 0.35), (1 - smoothstep(0.05, 0.75, q0)) * (0.2 + 0.55 * noise3(x * 0.8, 6, z * 0.8, seed + 16)))
      if (snowy) c = mixRgb(c, [0.88, 0.91, 0.97], 0.94 * smoothstep(0.3, 0.42, fbm3(x * 0.3, 2, z * 0.3, seed + 17, 2) + 0.14 - steep * 0.2))
      // under a tree the ground is darker and littered
      let dark = 0
      for (const t of crowns) dark = Math.max(dark, 1 - smoothstep(t.r * 0.25, t.r * 1.05, Math.hypot(t.x - x, t.z - z)))
      c = mixRgb(c, tone(mixRgb(c, soil, snowy ? 0.15 : 0.45), 0.72), dark * (snowy ? 0.35 : 0.62))
      const w = plan.water(x, z)
      if (w) {
        // lusher where it is damp, mud and sand at the edge, dark in the deep
        const sand = mixRgb(soil, hex('#e2cfa0'), sandy ? 0.75 : 0.35)
        if (!sandy) c = mixRgb(c, mixRgb(c, hex('#5f8f42'), 0.5), 1 - smoothstep(0.6, 2.4, w.d))
        c = mixRgb(c, sand, 1 - smoothstep(v.water === 'sea' ? 0.8 : 0.1, v.water === 'sea' ? 3 : 0.75, w.d + (noise3(x * 0.8, 8, z * 0.8, seed) - 0.5) * 0.5))
        // (wet, so dark, where the water has just been)
        c = tone(c, 1 - 0.34 * (1 - smoothstep(0.12, 0.6, w.d)))
        c = mixRgb(c, tone(mixRgb(sand, hex(v.waterColour), 0.45), 0.5), smoothstep(0.25, 1.3, -w.d))
      }
      const k = s.vertex(x, y, z, c, 0)
      if (!walked) continue
      // the path's edge is found per pixel between the corners, so it runs smooth over a coarse grid
      // (not cut off at its two ends: cut, the line between two corners would jump from cell to cell)
      const q = q0 + (noise3(x * 0.55, 4, z * 0.55, seed + 14) - 0.5) * (slabs ? 0.08 : 0.2)
      const wet = w && w.d < 0 ? 0.6 : 0
      s.m[k] = 0.5 - (q + (slabs ? 0.35 : 0)) / 1.4 - wet
      // its middle trodden light, its sides darker
      const p = tone(
        slabs ? mixRgb(c, soil, 0.45) : snowy ? mixRgb(way, [0.86, 0.9, 0.96], 0.6) : mixRgb(way, soil, 0.35 * smoothstep(-0.55, 0, q0)),
        0.86 + 0.24 * noise3(x * 1.7, 3, z * 1.7, seed + 15),
      )
      for (let e2 = 0; e2 < 3; e2++) s.c2[k * 3 + e2] = p[e2]
    }
  const id = (i: number, j: number) => j * (nx + 1) + i
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      s.tri(id(i, j), id(i + 1, j + 1), id(i + 1, j))
      s.tri(id(i, j), id(i, j + 1), id(i + 1, j + 1))
    }
  const parts: Structure = { ground: { is: 'earth', shape: s, material: { roughness: 0.96, detail: { scale: 9, bump: 0.05, shade: 0.3 } }, castShadow: false } }

  // ─── the water: the same cells, level, wherever the ground goes under it ───
  if (v.water !== 'none') {
    const g = shades(hex(v.waterColour), 0.6)
    const sheet = new Shape()
    const known = new Map<number, number>()
    const corner = (i: number, j: number) => {
      const q = id(i, j)
      let k = known.get(q)
      if (k === undefined) {
        const [x, , z] = at(i, j)
        const w = plan.water(x, z)!
        const under = clamp((w.level - high[q]) / Math.max(0.3, n('waterDeep')))
        const quick = smoothstep(0.06, 0.24, w.steep)
        const c = mixRgb(deep(g, 0.72 - 0.42 * under + 0.12 * (noise3(x * 0.6, 1, z * 0.6, seed) - 0.5)), [0.82, 0.88, 0.88], quick * 0.45 * noise3(x * 1.7, 2, z * 1.7, seed))
        // shallow water shows its bed
        const shoal = mixRgb(deep(g, 0.85), mixRgb(soil, hex('#e2cfa0'), 0.6), 0.45)
        const s0 = 1 - smoothstep(0.02, 0.4, under)
        for (let e = 0; e < 3; e++) c[e] += (shoal[e] - c[e]) * 0.7 * s0
        known.set(q, (k = sheet.vertex(x, w.level, z, c, 0)))
        // a light line where it meets the land
        sheet.m[k] = 0.5 + (w.d + 0.02) * 1.1
        const l = mixRgb(c, [0.86, 0.93, 0.92], 0.3)
        for (let e = 0; e < 3; e++) sheet.c2[k * 3 + e] = l[e]
      }
      return k
    }
    // (only by its own bed: land further off may lie lower than it, behind its bank)
    const level = (i: number, j: number) => plan.water(at(i, j)[0], at(i, j)[2])?.level ?? -Infinity
    const wets = new Uint8Array((nx + 1) * (nz + 1))
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const w = plan.water(at(i, j)[0], at(i, j)[2])
        if (w && w.d < cell * 0.8 && high[id(i, j)] < w.level) wets[id(i, j)] = 1
      }
    const wet = (i: number, j: number) => wets[id(i, j)] > 0
    const rim: [number, number, number, number][] = []
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const [a, b, c, e] = [wet(i, j), wet(i + 1, j), wet(i, j + 1), wet(i + 1, j + 1)]
        if (a || e || b) sheet.tri(corner(i, j), corner(i + 1, j + 1), corner(i + 1, j))
        if (a || c || e) sheet.tri(corner(i, j), corner(i, j + 1), corner(i + 1, j + 1))
        if (j === 0 && (a || b)) rim.push([i, j, i + 1, j])
        if (j === nz - 1 && (c || e)) rim.push([i + 1, nz, i, nz])
        if (i === 0 && (a || c)) rim.push([i, j + 1, i, j])
        if (i === nx - 1 && (b || e)) rim.push([nx, j, nx, j + 1])
      }
    if (cut !== undefined)
      for (const [i, j, k, l] of rim) {
        // where the land is cut the water shows its depth
        const [p, q] = [at(i, j), at(k, l)]
        const [a, b] = [level(i, j), level(k, l)]
        const face = tone(deep(g, 0.35), 0.9)
        const V = (c: V3, col: V3) => {
          const m = sheet.vertex(...c, col, 0)
          return m
        }
        const [da, db] = [a - p[1], b - q[1]]
        const mix = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, a + (b - a) * t, p[2] + (q[2] - p[2]) * t]
        const [ta, tb] = [da > 0 ? 0 : da / (da - db), db > 0 ? 1 : da / (da - db)]
        const top = [V(mix(ta), deep(g, 0.6)), V(mix(tb), deep(g, 0.6))]
        const bed = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
        const low = [V(bed(ta), face), V(bed(tb), face)]
        sheet.tri(top[0], top[1], low[0])
        sheet.tri(top[1], low[1], low[0])
      }
    if (sheet.i.length) parts.water = { is: 'none', shape: sheet, material: { roughness: 0.16, metalness: 0.05, doubleSided: true, detail: { scale: 1.6, bump: 0.1, shade: 0 } }, castShadow: false }
  }

  // ─── where it is cut: turf, earth with its layers, rock ───
  if (cut !== undefined) {
    const side = new Shape()
    const stone = tone(hex(v.stone), 0.8)
    const edge: [number, number][] = [
      ...Array.from({ length: nx }, (_, i): [number, number] => [i, nz]),
      ...Array.from({ length: nz }, (_, j): [number, number] => [nx, nz - j]),
      ...Array.from({ length: nx }, (_, i): [number, number] => [nx - i, 0]),
      ...Array.from({ length: nz }, (_, j): [number, number] => [0, j]),
    ]
    const rows = edge.map(([i, j], e) => {
      const [x, y, z] = at(i, j)
      const w = plan.water(x, z)
      const c = P([s.c[id(i, j) * 3], s.c[id(i, j) * 3 + 1], s.c[id(i, j) * 3 + 2]])
      const turf = w && w.d < 0 ? 0.03 : 0.1 + 0.06 * noise3(x * 1.3, 1, z * 1.3, seed)
      const tall = y - turf - cut
      const seam = 0.36 + 0.24 * (noise3((x + z) * 0.35, 5, (x - z) * 0.35, seed) - 0.5)
      const e1 = tone(soil, 0.72 + 0.16 * noise3(e * 0.7, 1, 0, seed))
      return [
        side.vertex(x, y, z, tone(c, 0.85), 0),
        side.vertex(x, y - turf, z, tone(c, 0.6), 0),
        side.vertex(x, y - turf, z, e1, 0),
        side.vertex(x, cut + tall * seam, z, tone(e1, 0.78), 0),
        side.vertex(x, cut + tall * seam, z, tone(stone, 0.75 + 0.2 * noise3(e * 0.9, 2, 0, seed)), 0),
        side.vertex(x, cut, z, tone(stone, 0.5), 0),
      ]
    })
    for (let e = 0; e < rows.length; e++) {
      const [a, b] = [rows[e], rows[(e + 1) % rows.length]]
      for (const k of [0, 2, 4]) {
        side.tri(a[k], a[k + 1], b[k])
        side.tri(b[k], a[k + 1], b[k + 1])
      }
    }
    // (its underside, so it is a whole thing from below as well)
    const under = side.vertex(0, cut, 0, tone(stone, 0.45), 0)
    for (let e = 0; e < rows.length; e++) side.tri(under, rows[(e + 1) % rows.length][5], rows[e][5])
    // (one part with the ground over it: together they are closed)
    s.add(side)
  }

  // ─── stones to step on, and bridges ───
  const stones = new Shape()
  const planks = new Shape()
  const d = dice(seed).of('steps')
  const slab = (x: number, y: number, z: number, r: number, thick: number) => {
    const c = tone(hex(v.stone), 0.85 + 0.3 * d())
    const [a0, seg] = [d() * 6, 7]
    const ring = Array.from({ length: seg }, (_, k) => round(a0 + (k / seg) * Math.PI * 2, r * (0.8 + 0.34 * d())))
    const mid = stones.vertex(x, y, z, c, 0)
    const top = ring.map((q) => stones.vertex(x + q[0] * 0.9, y - 0.004, z + q[2] * 0.9, tone(c, 1.06), 0))
    const side = ring.map((q) => stones.vertex(x + q[0], y - thick * 0.3, z + q[2], tone(c, 0.8), 0))
    const foot = ring.map((q) => stones.vertex(x + q[0] * 0.96, y - thick, z + q[2] * 0.96, tone(c, 0.55), 0))
    const low = stones.vertex(x, y - thick, z, tone(c, 0.5), 0)
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg
      stones.tri(mid, top[k], top[j])
      for (const [e, f] of [
        [top, side],
        [side, foot],
      ] as const) {
        // prettier-ignore
        stones.tri(e[k], f[k], e[j])
        stones.tri(e[j], f[k], f[j])
      }
      stones.tri(low, foot[j], foot[k])
    }
  }
  for (const c of plan.crossings) {
    if (v.bridge === 'stones') {
      const long = Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2])
      const m = Math.max(2, Math.round(long / 0.62))
      for (let k = 0; k < m; k++) {
        const t = (k + 0.5) / m
        const e = (k % 2 ? 1 : -1) * 0.1
        const [x, z] = [c.a[0] + (c.b[0] - c.a[0]) * t + ((c.b[2] - c.a[2]) / long) * e, c.a[2] + (c.b[2] - c.a[2]) * t - ((c.b[0] - c.a[0]) / long) * e]
        const bed = plan.at(x, z)
        const top = Math.max(plan.water(x, z)?.level ?? bed, bed) + 0.07
        slab(x, top, z, d.in(0.26, 0.34), top - bed + 0.1)
      }
    } else bridge(planks, c.a, c.b, c.water, c.wide, d.of(`bridge ${c.a[0]}`))
  }
  if (slabs)
    for (const p of plan.paths) {
      const gap = 0.62
      let left = 0.3
      for (let i = 0; i + 1 < p.line.length; i++) {
        const [[ax, az], [bx, bz]] = [p.line[i], p.line[i + 1]]
        const l = Math.hypot(bx - ax, bz - az)
        while (left < l) {
          const t = left / l
          const over = p.wide > 1.7 ? [-0.26, 0.26] : [d.bell() * 0.12]
          for (const e of over) {
            const q = e * p.wide + d.bell() * 0.05
            const [x, z] = [ax + (bx - ax) * t + ((bz - az) / l) * q, az + (bz - az) * t - ((bx - ax) / l) * q]
            const r = Math.min(0.32, p.wide * 0.24) * d.in(0.85, 1.12)
            const w = plan.water(x, z)
            if (Math.abs(x) > half[0] - r * 1.2 || Math.abs(z) > half[1] - r * 1.2 || (w && w.d < r + 0.1)) continue
            const ys = [0, 1.57, 3.14, 4.71].map((a) => plan.at(x + Math.sin(a) * r * 0.8, z + Math.cos(a) * r * 0.8))
            slab(x, Math.max(plan.at(x, z), ys.reduce((a, b) => a + b, 0) / 4) + 0.035, z, r, 0.12 + Math.max(...ys) - Math.min(...ys))
          }
          left += gap * d.in(0.9, 1.12)
        }
        left -= l
      }
    }
  if (stones.i.length) parts.steps = { is: 'stone', shape: stones, material: { roughness: 0.92, detail: { scale: 9, bump: 0.3, shade: 0.12 } } }
  if (planks.i.length) parts.bridge = { is: 'wood', shape: planks, material: { roughness: 0.85, detail: { scale: 8, bump: 0.2, shade: 0.12 } } }
  return parts
}

/** A bridge of planks on two bowed beams, with a rail each side, from bank to bank. */
function bridge(s: Shape, a: V3, b: V3, water: number, wide: number, d: ReturnType<typeof dice>) {
  const wood = hex('#9c7550')
  const long = Math.hypot(b[0] - a[0], b[2] - a[2])
  const [fx, fz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long]
  const bow = clamp(long * 0.09, 0.12, 0.45) + Math.max(0, water + 0.4 - Math.max(a[1], b[1]))
  const w = Math.max(0.55, wide * 0.46)
  // (a place on it: along from bank to bank, across, and over its deck)
  const at = (t: number, across: number, up: number): V3 => [a[0] + fx * long * t + fz * across, a[1] + (b[1] - a[1]) * t + bow * 4 * t * (1 - t) + 0.05 + up, a[2] + fz * long * t - fx * across]
  const box = (c: V3[], col: V3) => {
    // eight corners: four below, four above, each round the same way
    const v = c.map((q) => q)
    const face = (i: number, j: number, k: number, l: number, g: number) => {
      const [p, q, r, u] = [i, j, k, l].map((m) => s.vertex(...v[m], tone(col, g), 0))
      s.tri(p, q, r)
      s.tri(p, r, u)
    }
    face(4, 5, 6, 7, 1.05)
    face(3, 2, 1, 0, 0.6)
    for (let k = 0; k < 4; k++) face(k, (k + 1) % 4, 4 + ((k + 1) % 4), 4 + k, 0.8)
  }
  const bar = (p: V3, q: V3, r: number, col: V3) => s.add(pipe([p, q], [r, r], { seg: 4, ends: ['flat', 'flat'], cut: () => tone(col, 1.1) }).fill(col, 0))
  const m = Math.max(4, Math.round(long / 0.27))
  for (let k = 0; k < m; k++) {
    const [t0, t1] = [(k + 0.05) / m, (k + 0.94) / m]
    const [l, r] = [-w - 0.05 * d(), w + 0.05 * d()]
    const e = 0.008 * d.bell()
    box([at(t0, r, e - 0.045), at(t1, r, e - 0.045), at(t1, l, e - 0.045), at(t0, l, e - 0.045), at(t0, r, e), at(t1, r, e), at(t1, l, e), at(t0, l, e)], tone(wood, 0.82 + 0.36 * d()))
  }
  const bends = Math.max(4, Math.round(long / 0.8))
  for (const e of [-1, 1]) {
    const line = Array.from({ length: bends + 1 }, (_, k) => at(-0.06 + 1.12 * (k / bends), e * w * 0.72, -0.085))
    s.add(pipe(line, line.map(() => 0.075), { seg: 4, ends: ['flat', 'flat'], cut: () => tone(wood, 0.8) }).fill(tone(wood, 0.6), 0)) // prettier-ignore
    const posts = Math.max(2, Math.round(long / 1.1))
    const top: V3[] = []
    for (let k = 0; k <= posts; k++) {
      const t = 0.03 + 0.94 * (k / posts)
      const [p, q] = [at(t, e * w * 0.93, -0.16), at(t, e * w * 0.98, 0.72)]
      bar(p, q, 0.042, tone(wood, 0.78))
      top.push([q[0], q[1] - 0.02, q[2]])
    }
    s.add(pipe(top, top.map(() => 0.04), { seg: 5, ends: ['flat', 'flat'], cut: () => tone(wood, 1.1) }).fill(tone(wood, 0.95), 0)) // prettier-ignore
  }
}

// ───────────────────────────── for a stage: every kind one instanced draw ─────────────────────────────

/** Where each of its places is, as an instanced mesh wants it (`lift`: added to the height). */
export function matrices(p: Planting, lift = 0): Matrix4[] {
  const up = new Vector3(0, 1, 0)
  return p.places.map((q) => new Matrix4().compose(new Vector3(q.at[0], q.at[1] + lift, q.at[2]), new Quaternion().setFromAxisAngle(up, q.turn), new Vector3(q.size, q.size, q.size)))
}
/** How much of a plant is worth drawing from how far (metres): what it leaves out is then under half a pixel or so wide on
 *  a phone. A small plant is plain sooner than a tree. */
export function fineAt(far: number, layer: Layer = 'tree'): number {
  const k = far * (layer === 'tree' ? 1 : layer === 'grass' || layer === 'flower' ? 3 : 1.7)
  return k < 12 ? 1 : k < 20 ? 0.7 : k < 32 ? 0.45 : k < 50 ? 0.28 : 0.15
}
/** What covers the ground close by: blades of grass and small stones, thick at a path's edge and thin on it. */
export type Cover = { kind: 'blades' | 'pebbles'; at: V3; turn: number; size: number; colour: V3 }
export function coverOf(plan: LandPlan, ground: Shape, most = 1500): Cover[] {
  const { values: v, seed, half, cells } = plan
  const d = dice(seed).of('cover')
  const out: Cover[] = []
  const one = hex(v.grass)
  const sandy = one[0] > one[1] * 1.05
  const snowy = v.season === 'snow'
  const green = sandy || snowy ? 0.12 : 0.5 + 0.5 * (v.tufts as number)
  const step = Math.max(0.4, Math.sqrt((4 * half[0] * half[1]) / most) * 0.82)
  const [a, b] = half.map((h) => Math.floor((h * 2) / step))
  const colourAt = (x: number, z: number): V3 => {
    const i = Math.round(((x + half[0]) / (2 * half[0])) * cells[0])
    const j = Math.round(((z + half[1]) / (2 * half[1])) * cells[1])
    const q = (j * (cells[0] + 1) + i) * 3
    return [ground.c[q], ground.c[q + 1], ground.c[q + 2]]
  }
  const add = (kind: Cover['kind'], x: number, z: number, size: number, colour: V3) =>
    out.push({ kind, at: [x, plan.at(x, z) - 0.01, z], turn: d() * 6.283, size, colour: tone(colour, d.in(0.88, 1.18)) })
  const stone = hex(v.stone)
  for (let j = 0; j < b; j++)
    for (let i = 0; i < a; i++) {
      const [x, z] = [-half[0] + (i + d()) * step, -half[1] + (j + d()) * step]
      if (Math.abs(x) > half[0] - 0.1 || Math.abs(z) > half[1] - 0.1 || plan.keeps.some((k) => fromKeep(k, x, z) < 0.05)) continue
      const w = plan.water(x, z)
      if (w && w.d < 0.15) continue
      const q = plan.path(x, z)
      const shore = w ? 1 - smoothstep(0.3, 0.9, w.d) : 0
      if (q < 0.02) {
        // a few stones lie on the path too
        if (q > -0.35 && d.yes(0.16)) add('pebbles', x, z, d.in(0.25, 0.7), stone)
        continue
      }
      // (in patches: a lawn all alike is a carpet)
      const thick = smoothstep(0.34, 0.6, fbm3(x * 0.3, 5, z * 0.3, seed + 31, 2))
      const verge = 1 - smoothstep(0.1, 0.7, q)
      if (d.yes(green * (0.18 + 0.75 * thick + 0.5 * verge) * (1 - shore)))
        add('blades', x, z, d.in(0.6, 1.15) * (1 + 0.35 * thick + 0.2 * verge), snowy ? tone(mixRgb(one, hex('#c9b878'), 0.6), 0.9) : colourAt(x, z))
      else if (d.yes(0.03 + 0.12 * verge + 0.35 * shore + (sandy ? 0.09 : 0))) add('pebbles', x, z, d.in(0.3, 1) ** 1.6 + 0.15, stone)
    }
  return out
}
/** The leaves and petals that lie under the trees, on the ground as it goes. `most`: how many in all. */
export function litterOf(plan: LandPlan, most = 700): Shape {
  const s = new Shape()
  const under = plan.plants.filter((p) => p.fallen)
  const asked = under.reduce((a, p) => a + p.fallen! * 110 * p.places.length, 0)
  for (const [k, p] of under.entries()) {
    const d = dice(plan.seed).of(`fallen ${k}`)
    const v = p.recipe.values
    const petals = (v.blossom as number) > 0.05
    const [one, two] = petals ? [hex(v.bloom), tone(hex(v.bloom), 1.12)] : [hex(v.leaf), hex(v.leaf2)]
    for (const q of p.places)
      for (let i = Math.round(p.fallen! * 110 * Math.min(1, most / asked)); i > 0; i--) {
        const r = (p.solid * 1.3 + (p.round * 1.15 - p.solid) * Math.sqrt(d()) * d.in(0.55, 1)) * q.size
        const a = d() * 6.283
        const [x, z] = [q.at[0] + Math.sin(a) * r, q.at[2] + Math.cos(a) * r]
        const w = plan.water(x, z)
        if (Math.abs(x) > plan.half[0] - 0.2 || Math.abs(z) > plan.half[1] - 0.2 || (w && w.d < 0.15) || plan.keeps.some((e) => fromKeep(e, x, z) < 0.1)) continue
        const l = clamp(p.tall * q.size * (v.leafSize as number) * 0.9, 0.07, 0.2) * d.in(0.7, 1.3)
        const b = d() * 6.283
        const c = tone(mixRgb(one, two, d()), d.in(0.72, 1.12))
        const at = (g: number, e: number, y: number) => {
          const [u, w2] = [x + Math.sin(b) * g * l + Math.cos(b) * e * l, z + Math.cos(b) * g * l - Math.sin(b) * e * l]
          return s.vertex(u, plan.at(u, w2) + 0.002 + y * l, w2, tone(c, 1 + y), 0)
        }
        const [f, h, t, o] = [at(-0.5, 0, 0), at(0.05, -0.32, 0.14), at(0.5, 0, 0.02), at(0.05, 0.32, 0.1)]
        s.tri(f, h, t)
        s.tri(f, t, o)
      }
  }
  return s
}
/** A tuft of the ground's own grass, and a small stone: white-ish, coloured by whoever sets them. */
export const blades = () => {
  // ten blades, one triangle each, dark at the foot and light at the tip
  const s = new Shape()
  const d = dice(5).of('blades')
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4
    const p = round(a, 0.015 + 0.13 * Math.sqrt(i / 10))
    const side = round(a + 1.2 + d(), 0.013)
    const tip = round(a + d.bell(), d.in(0.03, 0.13), d.in(0.1, 0.27))
    s.tri(
      s.vertex(p[0] - side[0], 0, p[2] - side[2], [0.62, 0.66, 0.56], 0),
      s.vertex(p[0] + side[0], 0, p[2] + side[2], [0.62, 0.66, 0.56], 0),
      s.vertex(p[0] + tip[0], tip[1], p[2] + tip[2], [1.32, 1.36, 0.98], 0),
    )
  }
  return s
}
export const pebble = () => {
  const s = new Shape()
  const ring = Array.from({ length: 5 }, (_, k) => round(k * 1.2566 + 0.3 * Math.sin(k * 5), 0.055 + 0.018 * Math.sin(k * 3.1)))
  const top = s.vertex(0.008, 0.045, 0.004, [1.1, 1.1, 1.1], 0)
  const mid = ring.map((q) => s.vertex(q[0], 0.018, q[2], [0.92, 0.92, 0.92], 0))
  const low = ring.map((q) => s.vertex(q[0] * 0.8, -0.02, q[2] * 0.8, [0.6, 0.6, 0.6], 0))
  for (let k = 0; k < 5; k++) {
    const j = (k + 1) % 5
    s.tri(mid[k], mid[j], top)
    s.tri(low[k], low[j], mid[k])
    s.tri(low[j], mid[j], mid[k])
  }
  return s
}

export type LandStage = {
  root: Group
  tris: number
  draws: number
  /** every plant's parts, with how much each sways, and how finely it is made */ plants: { planting: Planting; meshes: InstancedMesh[]; sway: Record<string, number>; fine: number }[]
}
export type StageAsk = {
  /** where one stands (its middle): what is far from there is made plainer */
  eye?: readonly [x: number, z: number]
  /** triangles in all (90,000) */
  most?: number
  /** without the blades and pebbles on the ground */
  bald?: boolean
}
/** The whole land to walk in. `ask`: how much there is in every plant (1 whole, down to 0.3), or a number for each kind of
 *  plant, or where one stands and what it all may cost: then each kind is drawn in two, whole near and plain far. */
export function stageLand(plan: LandPlan, ask: number | ((p: Planting) => number) | StageAsk = 1): LandStage {
  const root = new Group()
  let tris = 0
  const structure = landGround(plan)
  for (const [k, p] of Object.entries(structure)) {
    const m = new Mesh(partGeometry(p), sculptMaterial(p.material))
    m.name = k
    m.castShadow = p.castShadow ?? true
    m.receiveShadow = true
    tris += p.shape.triangles()
    root.add(m)
  }
  const byEye = typeof ask === 'object' ? ask : null
  const litter = litterOf(plan)
  if (litter.i.length) {
    const m = new Mesh(partGeometry({ shape: litter, material: thinMaterial(false) }), sculptMaterial(thinMaterial(false)))
    m.name = 'ground litter'
    m.receiveShadow = true
    tris += litter.triangles()
    root.add(m)
  }
  if (!byEye?.bald) {
    const all = coverOf(plan, structure.ground.shape)
    // (one mesh each: every blade in the colour of the ground it stands in)
    for (const kind of ['blades', 'pebbles'] as const) {
      const one = kind === 'blades' ? blades() : pebble()
      const shape = new Shape()
      for (const c of all) {
        if (c.kind !== kind) continue
        const [co, si] = [Math.cos(c.turn) * c.size, Math.sin(c.turn) * c.size]
        const first = shape.count
        for (let i = 0; i < one.count; i++) {
          const [x, y, z] = [one.p[i * 3], one.p[i * 3 + 1], one.p[i * 3 + 2]]
          shape.vertex(c.at[0] + x * co + z * si, c.at[1] + y * c.size, c.at[2] - x * si + z * co, [c.colour[0] * one.c[i * 3], c.colour[1] * one.c[i * 3 + 1], c.colour[2] * one.c[i * 3 + 2]], 0)
        }
        for (const i of one.i) shape.i.push(first + i)
      }
      if (!shape.i.length) continue
      const soft = { centre: [0, -60, 0] as V3, radii: [60, 60, 60] as V3, k: 0.9 }
      const material = kind === 'blades' ? thinMaterial(false) : { roughness: 0.9 }
      const m = new Mesh(partGeometry({ shape, material, ...(kind === 'blades' ? { soft } : {}) }), sculptMaterial(material))
      m.name = `ground ${kind}`
      m.receiveShadow = true
      tris += shape.triangles()
      root.add(m)
    }
  }
  // which of its places are drawn how finely
  type Group_ = { planting: Planting; places: Place[]; far: number; fine: number; near?: boolean }
  const known = new Map<string, Thing>()
  const makeOf = (g: Group_) => {
    const key = `${plan.plants.indexOf(g.planting)} ${g.fine.toFixed(3)}`
    let t = known.get(key)
    if (!t) known.set(key, (t = grow(g.planting.recipe.values, g.planting.recipe.seed, g.fine)))
    return t
  }
  let groups: Group_[] = []
  let made: Thing[] = []
  if (!byEye) {
    groups = plan.plants.map((planting) => ({ planting, places: planting.places, far: 0, fine: typeof ask === 'number' ? ask : (ask as (p: Planting) => number)(planting) }))
    made = groups.map(makeOf)
  } else {
    const [ex, ez] = byEye.eye ?? [0, 0]
    const far = (q: Place) => Math.hypot(q.at[0] - ex, q.at[2] - ez)
    const most = (byEye.most ?? 90000) - tris
    const cost = () => groups.reduce((a, g, i) => a + trisOf(made[i]) * g.places.length, 0)
    // (two draws of a kind at most: whole for what one can walk up to in a moment, plainer for the rest. What is on the
    //  ground loses its leaves to the eye much sooner than a tree. Too much of it all: the ring of whole ones is drawn in)
    for (const ring of [1, 0.75, 0.55, 0.4]) {
      groups = []
      for (const planting of plan.plants) {
        const edge = { tree: 13, bush: 8, fallen: 8, rock: 8, shore: 7, water: 6, flower: 6, grass: 5 }[planting.layer] * ring
        const sorted = [...planting.places].sort((a, b) => far(a) - far(b))
        const cut = sorted.filter((q) => far(q) < edge).length
        // (a few left over are drawn with the others)
        const at = cut && sorted.length - cut < 3 && planting.layer !== 'tree' ? sorted.length : cut
        for (const [i, places] of [sorted.slice(0, at), sorted.slice(at)].entries())
          if (places.length) {
            const own = far(places[0])
            groups.push({ planting, places, near: !i, far: own, fine: !i ? 1 : Math.max(fineAt(own + 2, planting.layer), planting.hero ? 0.7 : 0) })
          }
      }
      made = groups.map(makeOf)
      // over the whole land's share: what is far gives way first, a little at a time
      for (let k = 0; k < 8; k++) {
        const over = cost() / most
        if (over <= 1) break
        made = groups.map((g, i) => {
          const tree = g.planting.layer === 'tree'
          const least = g.near ? (ring > 0.4 ? 1 : tree ? 0.75 : 0.6) : g.planting.hero ? 0.55 : g.far < (tree ? 15 : 9) ? (ring > 0.4 ? (tree ? 0.5 : 0.34) : 0.2) : 0.1
          if (g.fine <= least || trisOf(made[i]) * g.places.length < most * 0.004) return made[i]
          g.fine = Math.max(least, g.fine * clamp(1 / over, 0.7, 0.92))
          return makeOf(g)
        })
      }
      if (cost() <= most) break
    }
    // what is left over goes back to the nearest
    let left = most - cost()
    for (const i of groups.map((_, k) => k).sort((a, b) => groups[a].far - groups[b].far)) {
      const g = groups[i]
      const wish = g.near ? 1 : Math.max(g.fine, fineAt(g.far, g.planting.layer))
      for (const fine of [wish, (wish + g.fine) / 2]) {
        if (fine < g.fine + 0.08) break
        const t = makeOf({ ...g, fine })
        const more = (trisOf(t) - trisOf(made[i])) * g.places.length
        if (more > left) continue
        left -= more
        g.fine = fine
        made[i] = t
        break
      }
    }
  }
  const plants = groups.map(({ planting, places, fine }, i) => {
    const t = made[i]
    const where = matrices({ ...planting, places })
    const meshes = Object.entries(t.parts)
      .filter(([, p]) => p.shape.i.length)
      .map(([k, p]) => {
        const m = new InstancedMesh(partGeometry(p), sculptMaterial(p.material), where.length)
        m.name = `${planting.recipe.style ?? planting.layer} ${k}`
        m.instanceMatrix.setUsage(DynamicDrawUsage)
        where.forEach((q, j) => m.setMatrixAt(j, q))
        m.castShadow = planting.layer !== 'grass' && planting.layer !== 'water'
        m.receiveShadow = true
        m.computeBoundingSphere()
        tris += p.shape.triangles() * where.length
        root.add(m)
        return m
      })
    return { planting, meshes, sway: t.sway ?? {}, fine }
  })
  return { root, tris, draws: root.children.length, plants }
}

// ───────────────────────────── the engine: a small model of it ─────────────────────────────

const MOST = 60000
/** What each layer may have of the triangles that are left after the ground. */
const SHARE: Record<Layer, number> = { tree: 0.46, bush: 0.13, flower: 0.15, grass: 0.09, rock: 0.05, shore: 0.05, water: 0.02, fallen: 0.05 }
type Bin = { shape: Shape; material: SculptMaterialOptions; is: Matter }

const trisOf = (t: Thing) => Object.values(t.parts).reduce((a, q) => a + q.shape.triangles(), 0)

function make(v: Values, seed: number): Thing {
  const plan = planLand(v, seed)
  // (its lowest ground stands on a base of earth)
  const deepest = plan.high.reduce((a, b) => Math.min(a, b), Infinity)
  const base = 0.55 + Math.min(...plan.half) * 0.035 - deepest
  const parts = landGround(plan, -base)
  let left = MOST - 200
  for (const p of Object.values(parts)) {
    p.shape.place([0, base, 0])
    left -= p.shape.triangles()
  }
  const bins: Record<string, Bin> = {}
  const litter = litterOf(plan, 450)
  if (litter.i.length) {
    bins.greens = { shape: litter.place([0, base, 0]), material: BINS.greens, is: 'leaf' }
    left -= litter.triangles()
  }
  const marks: Mark[] = []
  const solids: NonNullable<Thing['solids']> = []
  const sum = (Object.keys(SHARE) as Layer[]).filter((l) => plan.plants.some((p) => p.layer === l)).reduce((a, l) => a + SHARE[l], 0)
  let spare = 0
  for (const layer of Object.keys(SHARE) as Layer[]) {
    const all = plan.plants.filter((p) => p.layer === layer)
    // (the one the eye goes to has as much as five others)
    const others = all.reduce((a, p) => a + p.places.length, 0)
    const weight = (p: Planting) => (p.hero ? Math.max(5, others / 6) : 1)
    const many = all.reduce((a, p) => a + p.places.length * weight(p), 0)
    if (!many) continue
    const mine = (left * SHARE[layer]) / sum + spare
    let used = 0
    for (const p of all) {
      // as much in each as its layer has room for; past that some of the places are left out, evenly
      const each = (mine / many) * weight(p)
      const usual = { tree: 2300, bush: 820, flower: 380, grass: 230, rock: 260, shore: 520, water: 280, fallen: 450 }[layer]
      // (a flower is seen from further off here: a bigger head)
      const values = layer === 'flower' ? { ...p.recipe.values, headSize: (p.recipe.values.headSize as number) * 1.35 } : p.recipe.values
      const share = (mine * p.places.length * weight(p)) / many
      const least = p.hero && layer === 'tree' ? 0.5 : 0.12
      let fine = clamp(each / usual, least, 0.9)
      let t = grow(values, p.recipe.seed, fine)
      let tris = trisOf(t)
      // (less in it by as much as it is over, till they all fit)
      for (let q = 0; q < 4 && tris * p.places.length > share && fine > least; q++) {
        fine = Math.max(least, fine * Math.min(0.9, share / (tris * p.places.length)))
        t = grow(values, p.recipe.seed, fine)
        tris = trisOf(t)
      }
      const fit = Math.min(p.places.length, Math.max(p.hero ? 1 : 0, Math.floor(share / tris)))
      const at = matrices(p, base)
      for (let k = 0; k < fit; k++) {
        const i = Math.floor((k * p.places.length) / fit)
        const m = at[i]
        for (const q of Object.values(t.parts)) {
          const o = q.material ?? {}
          const bin = o.glow ? 'glow' : o.foliage ? 'leaves' : o.leaf ? 'greens' : p.layer === 'rock' ? 'rocks' : o.doubleSided ? 'twigs' : 'wood'
          const to = (bins[bin] ??= { shape: new Shape(), material: BINS[bin], is: MADE[bin] ?? 'leaf' })
          const one = q.shape.clone().transform(m)
          const light = p.places[i].tone
          for (let c = 0; c < one.c.length; c++) {
            one.c[c] *= light
            one.c2[c] *= light
          }
          to.shape.add(one)
        }
        used += tris
        const place = p.places[i]
        for (const q of t.marks ?? []) {
          if (q.kind !== 'sit' || marks.length > 9) continue
          const c = new Vector3(...q.at).applyMatrix4(m)
          marks.push({ ...q, at: [c.x, c.y, c.z], turn: (q.turn ?? 0) + place.turn, ...(q.room ? { room: [q.room[0] * place.size, q.room[1] * place.size] as [number, number] } : {}) })
        }
        if (p.solid > 0.1 && solids.length < 60)
          solids.push({
            at: [place.at[0], place.at[1] + base + Math.min(1, p.tall * place.size * 0.5), place.at[2]],
            half: [p.solid * place.size, Math.min(1, p.tall * place.size * 0.5), p.solid * place.size],
          })
      }
    }
    spare = Math.max(0, mine - used)
  }
  const sway: Record<string, number> = {}
  let tall = 0
  for (const [k, b] of Object.entries(bins)) {
    parts[k] = b
    if (k === 'leaves' || k === 'greens') sway[k] = 0.03
  }
  for (const p of Object.values(parts)) for (let i = 1; i < p.shape.p.length; i += 3) tall = Math.max(tall, p.shape.p[i])
  return { parts, size: [plan.half[0], tall, plan.half[1]], solids, marks, sway }
}
const BINS: Record<string, SculptMaterialOptions> = {
  leaves: leafMaterial(true),
  greens: thinMaterial(false),
  wood: { roughness: 0.9, detail: { scale: 7, bump: 0.3, shade: 0.15 } },
  twigs: { roughness: 0.9, doubleSided: true, detail: { scale: 7, bump: 0.3, shade: 0.15 } },
  rocks: { roughness: 0.95, detail: { scale: 7, bump: 0.35, shade: 0.15 } },
  glow: { roughness: 0.5, doubleSided: true, glow: 1.4 },
}
const MADE: Record<string, Matter> = { wood: 'bark', twigs: 'bark', rocks: 'stone' }
export const land: Engine<Thing> = { id: 'land', title: 'פיסת טבע', v: 1, rows: LAND_ROWS, styles: LAND_STYLES, most: MOST, make }
