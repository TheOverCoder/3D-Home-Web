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
import { planLand, type LandPlan, type Layer, type Planting } from './plan'

export { fromKeep, planLand } from './plan'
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
      // under a tree the ground is darker and littered
      let dark = 0
      for (const t of crowns) dark = Math.max(dark, 1 - smoothstep(t.r * 0.25, t.r * 1.05, Math.hypot(t.x - x, t.z - z)))
      c = mixRgb(c, tone(mixRgb(c, soil, 0.45), 0.72), dark * 0.62)
      const w = plan.water(x, z)
      if (w) {
        // lusher where it is damp, mud and sand at the edge, dark in the deep
        const sand = mixRgb(soil, hex('#e2cfa0'), sandy ? 0.75 : 0.35)
        if (!sandy) c = mixRgb(c, mixRgb(c, hex('#5f8f42'), 0.5), 1 - smoothstep(0.6, 2.4, w.d))
        c = mixRgb(c, sand, 1 - smoothstep(v.water === 'sea' ? 0.8 : 0.1, v.water === 'sea' ? 3 : 0.75, w.d + (noise3(x * 0.8, 8, z * 0.8, seed) - 0.5) * 0.5))
        c = mixRgb(c, tone(mixRgb(sand, hex(v.waterColour), 0.45), 0.5), smoothstep(0, 1, -w.d))
      }
      const k = s.vertex(x, y, z, c, 0)
      if (!walked) continue
      // the path's edge is found per pixel between the corners, so it runs smooth over a coarse grid
      const q = plan.path(x, z) + (noise3(x * 1.1, 4, z * 1.1, seed + 14) - 0.5) * (slabs ? 0.1 : 0.34)
      const wet = w && w.d < 0 ? 0.6 : 0
      s.m[k] = clamp(0.5 - (q + (slabs ? 0.35 : 0)) / 1.4 - wet)
      const p = tone(slabs ? mixRgb(c, soil, 0.45) : way, 0.88 + 0.2 * noise3(x * 1.7, 3, z * 1.7, seed + 15))
      for (let e2 = 0; e2 < 3; e2++) s.c2[k * 3 + e2] = p[e2]
    }
  const id = (i: number, j: number) => j * (nx + 1) + i
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      s.tri(id(i, j), id(i + 1, j + 1), id(i + 1, j))
      s.tri(id(i, j), id(i, j + 1), id(i + 1, j + 1))
    }
  const parts: Structure = { ground: { shape: s, material: { roughness: 0.96, detail: { scale: 3.4, bump: 0.16, shade: 0.14 } }, castShadow: false } }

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
        known.set(q, (k = sheet.vertex(x, w.level, z, c, 0)))
        // a light line where it meets the land
        sheet.m[k] = clamp(0.5 + (w.d - 0.03) * 1.1)
        const l = mixRgb(deep(g, 0.8), [0.86, 0.93, 0.92], 0.25)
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
    if (sheet.i.length) parts.water = { shape: sheet, material: { roughness: 0.16, metalness: 0.05, doubleSided: true, detail: { scale: 1.6, bump: 0.1, shade: 0 } }, castShadow: false }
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
  if (stones.i.length) parts.steps = { shape: stones, material: { roughness: 0.92, detail: { scale: 9, bump: 0.3, shade: 0.12 } } }
  if (planks.i.length) parts.bridge = { shape: planks, material: { roughness: 0.85, detail: { scale: 8, bump: 0.2, shade: 0.12 } } }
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
export type LandStage = {
  root: Group
  tris: number
  draws: number
  /** every plant's parts, with how much each sways */ plants: { planting: Planting; meshes: InstancedMesh[]; sway: Record<string, number> }[]
}
/** The whole land to walk in. `fine` (1 whole, down to 0.3): how much there is in each plant. */
export function stageLand(plan: LandPlan, fine: number | ((p: Planting) => number) = 1): LandStage {
  const root = new Group()
  let tris = 0
  for (const [k, p] of Object.entries(landGround(plan))) {
    const m = new Mesh(partGeometry(p), sculptMaterial(p.material))
    m.name = k
    m.castShadow = p.castShadow ?? true
    m.receiveShadow = true
    tris += p.shape.triangles()
    root.add(m)
  }
  const plants = plan.plants.map((planting) => {
    const t = grow(planting.recipe.values, planting.recipe.seed, typeof fine === 'number' ? fine : fine(planting))
    const where = matrices(planting)
    const meshes = Object.entries(t.parts)
      .filter(([, p]) => p.shape.i.length)
      .map(([k, p]) => {
        const m = new InstancedMesh(partGeometry(p), sculptMaterial(p.material), where.length)
        m.name = `${planting.recipe.style ?? planting.layer} ${k}`
        m.instanceMatrix.setUsage(DynamicDrawUsage)
        where.forEach((q, i) => m.setMatrixAt(i, q))
        m.castShadow = planting.layer !== 'grass' && planting.layer !== 'water'
        m.receiveShadow = true
        m.computeBoundingSphere()
        tris += p.shape.triangles() * where.length
        root.add(m)
        return m
      })
    return { planting, meshes, sway: t.sway ?? {} }
  })
  return { root, tris, draws: root.children.length, plants }
}

// ───────────────────────────── the engine: a small model of it ─────────────────────────────

const MOST = 60000
/** What each layer may have of the triangles that are left after the ground. */
const SHARE: Record<Layer, number> = { tree: 0.46, bush: 0.13, flower: 0.15, grass: 0.09, rock: 0.05, shore: 0.05, water: 0.02, fallen: 0.05 }
type Bin = { shape: Shape; material: SculptMaterialOptions }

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
  const marks: Mark[] = []
  const solids: NonNullable<Thing['solids']> = []
  const sum = (Object.keys(SHARE) as Layer[]).filter((l) => plan.plants.some((p) => p.layer === l)).reduce((a, l) => a + SHARE[l], 0)
  let spare = 0
  for (const layer of Object.keys(SHARE) as Layer[]) {
    const all = plan.plants.filter((p) => p.layer === layer)
    const many = all.reduce((a, p) => a + p.places.length, 0)
    if (!many) continue
    const mine = (left * SHARE[layer]) / sum + spare
    let used = 0
    for (const p of all) {
      // as much in each as its layer has room for; past that some of the places are left out, evenly
      const each = mine / many
      const usual = { tree: 2300, bush: 820, flower: 380, grass: 230, rock: 260, shore: 520, water: 280, fallen: 450 }[layer]
      // (a flower is seen from further off here: a bigger head)
      const values = layer === 'flower' ? { ...p.recipe.values, headSize: (p.recipe.values.headSize as number) * 1.35 } : p.recipe.values
      const share = (mine * p.places.length) / many
      let fine = clamp(each / usual, 0.12, 0.9)
      let t = grow(values, p.recipe.seed, fine)
      let tris = trisOf(t)
      // (less in it by as much as it is over, till they all fit)
      for (let q = 0; q < 4 && tris * p.places.length > share && fine > 0.12; q++) {
        fine = Math.max(0.12, fine * Math.min(0.9, share / (tris * p.places.length)))
        t = grow(values, p.recipe.seed, fine)
        tris = trisOf(t)
      }
      const fit = Math.min(p.places.length, Math.floor(share / tris))
      const at = matrices(p, base)
      for (let k = 0; k < fit; k++) {
        const i = Math.floor((k * p.places.length) / fit)
        const m = at[i]
        for (const q of Object.values(t.parts)) {
          const o = q.material ?? {}
          const bin = o.glow ? 'glow' : o.foliage ? 'leaves' : o.leaf ? 'greens' : p.layer === 'rock' ? 'rocks' : 'wood'
          const to = (bins[bin] ??= { shape: new Shape(), material: BINS[bin] })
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
  rocks: { roughness: 0.95, detail: { scale: 7, bump: 0.35, shade: 0.15 } },
  glow: { roughness: 0.5, doubleSided: true, glow: 1.4 },
}
export const land: Engine<Thing> = { id: 'land', title: 'פיסת טבע', v: 1, rows: LAND_ROWS, styles: LAND_STYLES, most: MOST, make }
