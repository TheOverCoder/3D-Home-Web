import { type BufferGeometry } from 'three'
import { fbm3, loft, merge, noise3, random, rgb, Shape, smoothstep, spin, tube, type SculptMaterialOptions, type V3 } from '../lib/sculpt'
import { BEES, LYING_LONG, MILL, OAK, RING_STONES } from '../wilds/sightPlans'
import type { SightId } from '../wilds/worlds'
import { around, box, cuboid } from './boxes'
import { mix, type Structure } from './structures'
import { boulder as rounded, faceted, ROCK_MATERIAL } from './stroll'
import { cluster, CROWN_MATERIAL, leaves, type Greens, type Lump } from './trees'
import { block, tone } from './wildsKit'
import { pool, poolWater } from './wildwood'

// The wild country's four sights (src/wilds/sights.ts), each a shape no other thing out there has, to be known from far
// off: a crown twice as wide as any tree's on a trunk you walk into; a gable and half a wheel; tall stones in a ring;
// three flat clouds of leaves with golden hives under them. One or two draws each, at most 2,500 triangles with its find
// (./wildsWeights.test.ts); their plans, which the walls you bump into share, are src/wilds/sightPlans.ts.
//
//   hollowOak                a giant oak, its trunk split open and hollow: mushrooms on the wall, a lantern on its hook
//   oldMill, millWater       the broken walls of a stone mill, half its wheel, its pond's rim; the pond's water
//   stoneRing                eight tall stones and one that fell
//   beeTree                  an old tree, five wild hives hanging from its limbs, a ladder up to them
//   SIGHT_FINDS              what is found in each, as it lies there

const TAU = Math.PI * 2
const BARK_LIGHT = rgb(0x92785f)
const BARK_DARK = rgb(0x45352a)
const ROT = rgb(0x2b1e16)
const ROT_LIGHT = rgb(0x6d4c33)
const EARTH = rgb(0x4d3a29)
const MOSS = rgb(0x6c8c3a)
const MOSS_LIGHT = rgb(0x94ad4d)
const IRON = rgb(0x33312f)
const WOOD = rgb(0x8c6a45)
const WOOD_GREY = rgb(0x8a7a66)
const CUT = rgb(0xcaa675)
const STONE = rgb(0x8f887b)
const STONE_DARK = rgb(0x6b6763)

const BARK_MATERIAL: SculptMaterialOptions = { roughness: 0.95, surface: { kind: 'bark', size: 0.9 } }
const barkPaint = (x: number, y: number, z: number): V3 => {
  const c = mix(BARK_DARK, BARK_LIGHT, 0.2 + 0.65 * fbm3(x * 2.2, y * 0.7, z * 2.2, 31))
  return mix(c, mix(MOSS, MOSS_LIGHT, noise3(x * 3, y * 2, z * 3, 5)), 0.6 * smoothstep(0.52, 0.7, noise3(x * 1.3, y * 0.8, z * 1.3, 12)) * (1 - smoothstep(1.2, 3.6, y)))
}
/** A shelf of fungus on a wall: its middle at the wall's face. */
const shelf = (at: V3, r: number) => spin([[0, -0.05], [r, 0], [0, 0.06]], 7, { paint: (i) => (i === 1 ? rgb(0xf0dcae) : rgb(0xcb8a4a)) }).place(at).surface(0) // prettier-ignore

// ───────────────────────────── the hollow oak ─────────────────────────────

const OLD_OAK: Greens = { dark: rgb(0x2c4a24), mid: rgb(0x587f33), light: rgb(0xb3bf55) }

/** The trunk as one skin: up its outside, round the cleft's two lips and down the hollow. The columns run from one lip of
 *  the cleft round to the other; above it the first and the last are one. */
function hollowTrunk(): Shape {
  const s = new Shape()
  const cols = 19
  // (how far the cleft is open, radians either side of +z: broad at the foot, closing in a point)
  const open = (y: number) => (y >= OAK.top ? 0 : (OAK.gap - 0.1) * Math.sqrt(1 - (y / OAK.top) ** 2))
  const at = (y: number, k: number) => {
    const o = open(y)
    return o + (k / cols) * (TAU - 2 * o)
  }
  const root = (a: number, y: number) => 1 + (0.1 + 0.16 * (1 - smoothstep(0, 1.4, y))) * Math.cos(a * 6 + 0.4) + 0.12 * (noise3(Math.sin(a) * 2, y * 0.5, Math.cos(a) * 2, 7) - 0.5)
  // (nothing bulges into the way in)
  const lip = (a: number) => smoothstep(0.35, 1, Math.min(a, TAU - a))
  const ring = (y: number, r: (a: number) => number, colour: (x: number, y: number, z: number) => V3, bark: number) => {
    const row = Array.from({ length: cols + (open(y) > 0 ? 1 : 0) }, (_, k) => {
      const a = at(y, k)
      const [x, z] = [Math.sin(a) * r(a), Math.cos(a) * r(a)]
      const v = s.vertex(x, y, z, colour(x, y, z), 0)
      s.s[v] = bark
      return v
    })
    return open(y) > 0 ? row : [...row, row[0]]
  }
  const outside: [number, number][] = [[-0.03, 2.75], [0.5, 2.4], [1.3, 2.18], [2.2, 2.1], [2.9, 2.06], [OAK.top, 2.03], [4.4, 1.95], [5.6, 1.85], [6.8, 1.6], [7.8, 1.0]] // prettier-ignore
  const inside: [number, number][] = [[-0.03, OAK.hollow], [0.5, 1.6], [1.3, 1.58], [2.2, 1.45], [2.9, 1.2], [OAK.top, 0.95]] // prettier-ignore
  const out = outside.map(([y, r]) => ring(y, (a) => r * (1 + (root(a, y) - 1) * lip(a)), barkPaint, 1))
  const dark = (x: number, y: number, z: number) => mix(mix(ROT_LIGHT, ROT, smoothstep(0.3, 3, y) * 0.7 + 0.3 * noise3(x * 3, y, z * 3, 3)), ROT_LIGHT, 0.5 * smoothstep(0.4, 1.5, z))
  const hollow = inside.map(([y, r]) => ring(y, (a) => r * (0.97 + 0.08 * noise3(Math.sin(a) * 3, y, Math.cos(a) * 3, 4)), dark, 0))
  const strip = (a: number[], b: number[], flip: boolean) => {
    for (let k = 0; k + 1 < a.length; k++) {
      if (flip) {
        s.tri(a[k], b[k + 1], a[k + 1])
        s.tri(a[k], b[k], b[k + 1])
      } else {
        s.tri(a[k], a[k + 1], b[k + 1])
        s.tri(a[k], b[k + 1], b[k])
      }
    }
  }
  for (let i = 0; i + 1 < out.length; i++) strip(out[i], out[i + 1], false)
  for (let i = 0; i + 1 < hollow.length; i++) strip(hollow[i], hollow[i + 1], true)
  // the hollow closes overhead in the dark, the crown hides where the trunk ends
  const over = s.vertex(0, 3.9, -0.2, ROT, 0)
  s.s[over] = 0
  const last = hollow[hollow.length - 1]
  for (let k = 0; k + 1 < last.length; k++) s.tri(last[k], over, last[k + 1])
  const top = s.vertex(0, 8, 0, BARK_DARK, 0)
  const end = out[out.length - 1]
  for (let k = 0; k + 1 < end.length; k++) s.tri(end[k], end[k + 1], top)
  // the cleft's two lips, from the bark in to the rot, on vertices of their own: a broken edge, paler
  for (const side of [0, 1]) {
    const col = (row: number[]) => (side ? row[row.length - 1] : row[0])
    const lipOf = (v: number, c: V3) => {
      const n = s.vertex(s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2], c, 0)
      s.s[n] = 0
      return n
    }
    const a = hollow.map((_, i) => lipOf(col(out[i]), BARK_LIGHT))
    const b = hollow.map((row) => lipOf(col(row), ROT_LIGHT))
    strip(a, b, side === 1)
  }
  return s
}

/** The hollow oak: 12 m tall and as wide, its way in along +z (OAK, in the plans). */
export function hollowOak(): Structure<'wood' | 'crown'> {
  const trunk = hollowTrunk()
  const limb = (a: number, y: number, out: number, up: number, r: number) =>
    tube([[Math.sin(a) * 1.2, y, Math.cos(a) * 1.2], [Math.sin(a) * (out * 0.55), y + up * 0.35, Math.cos(a) * (out * 0.55)], [Math.sin(a) * out, y + up, Math.cos(a) * out]], [r, r * 0.72, r * 0.5], { seg: 6, steps: 1 }).paint(barkPaint, 0) // prettier-ignore
  // a dead limb, broken off
  const dead = tube([[1.4, 4.1, 0.9], [2.9, 4.5, 1.7], [3.5, 5.3, 2.1]], [0.42, 0.28, 0.2], { seg: 6, steps: 1, caps: [false, true] }) // prettier-ignore
  const cut = dead.ends!
  dead.paint((x, y, z, k) => (k >= cut ? CUT : barkPaint(x, y, z)), 0).surface((_x, _y, _z, k) => (k >= cut ? 0 : 1))
  const floor = spin([[1.9, -0.02], [1.55, 0.015], [0, 0.03]], 12, { paint: (i) => (i ? EARTH : tone(EARTH, 0.8)) }).surface(0) // prettier-ignore
  for (let k = 0; k < floor.count; k++) floor.t[k] = 0
  // the lantern, on its iron hook out of the hollow's wall
  const [hx, hy, hz] = [-0.62, 2.3, -0.62]
  const hook = tube([[hx * 1.75, hy + 0.05, hz * 1.75], [hx * 1.2, hy + 0.16, hz * 1.2], [hx, hy + 0.08, hz], [hx, hy - 0.06, hz]], 0.022, { seg: 5, steps: 1, caps: [true, true] }).fill(IRON, 0) // prettier-ignore
  const lantern = spin([[0, -0.4], [0.1, -0.4], [0.1, -0.35], [0.085, -0.34], [0.085, -0.16], [0.12, -0.14], [0.03, -0.05], [0, -0.03]], 6, { paint: (i) => (i === 3 || i === 4 ? rgb(0xffc65c) : IRON) }).place([hx, hy, hz]) // prettier-ignore
  for (let k = 0; k < lantern.count; k++) lantern.t[k] = 0
  const iron = merge(hook, lantern).surface(0)
  const fungi = [shelf([1.42, 1.0, -0.55], 0.2), shelf([1.36, 1.32, -0.72], 0.15), shelf([1.5, 0.7, -0.3], 0.14), shelf([1.95, 1.7, 1.05], 0.24), shelf([2.0, 1.35, 1.2], 0.18)]
  const wood = merge(trunk, limb(0.6, 5.7, 3.6, 1.6, 0.6), limb(2.3, 5.8, 3.7, 1.9, 0.62), limb(3.9, 5.5, 3.8, 1.7, 0.6), limb(5.4, 5.9, 3.5, 2, 0.56), dead, floor, iron, ...fungi)
  // the crown: wide and low, eight great lumps round one, three on top
  const R = 3.1
  const cy = 8.6
  const r = random(83)
  const lumps: Lump[] = [{ c: [0, cy, 0], r: R }]
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + r() * 0.35
    lumps.push({ c: [Math.sin(a) * (3.5 + r() * 0.7), cy - 0.7 + r() * 0.9, Math.cos(a) * (3.5 + r() * 0.7)], r: 1.75 + r() * 0.45 })
  }
  for (let k = 0; k < 3; k++) lumps.push({ c: [Math.sin(k * 2.1 + 0.6) * 1.7, cy + 1.7 + r() * 0.5, Math.cos(k * 2.1 + 0.6) * 1.7], r: 1.6 + r() * 0.3 })
  const under = cy - 1.7
  const skin = cluster(7, [0, cy, 0], [1.35, 0.9, 1.35], lumps, 0.1)
  skin.shape.displace((x, y, z) => 0.2 * (fbm3(x * 0.9, y * 0.9, z * 0.9, 17) - 0.5))
  const crown = leaves(skin, OLD_OAK, { under, bottom: under - 0.6, top: cy + 3.6, seed: 17, axis: [0, 0, 0], width: 5.4 })
  return {
    wood: { shape: wood, material: BARK_MATERIAL, castShadow: false },
    crown: { shape: crown, material: CROWN_MATERIAL, castShadow: false, soft: { centre: [0, cy, 0], radii: [6, 4, 6], k: 0.42 } },
  }
}

// ───────────────────────────── the fallen mill ─────────────────────────────

/** A wall along x of a ruin, its top broken: heights given at even steps from x0 to x1, outside face at z1; a window left
 *  out of it, if one is given (between its x and y). */
function brokenWall(x0: number, x1: number, z0: number, z1: number, tops: readonly number[]): Shape {
  const s = new Shape()
  const n = tops.length - 1
  const quad = (p: V3[], c: V3) => {
    const v = p.map((q) => s.vertex(...q, tone(c, 0.9 + 0.2 * noise3(q[0] * 1.7, q[1] * 1.7, q[2] * 1.7, 6)), 0))
    s.tri(v[0], v[1], v[2])
    s.tri(v[0], v[2], v[3])
  }
  const x = (k: number) => x0 + ((x1 - x0) * k) / n
  for (let k = 0; k < n; k++) {
    const [a, b, h, i] = [x(k), x(k + 1), tops[k], tops[k + 1]]
    quad([[a, -0.02, z1], [b, -0.02, z1], [b, i, z1], [a, h, z1]], STONE) // prettier-ignore
    quad([[b, -0.02, z0], [a, -0.02, z0], [a, h, z0], [b, i, z0]], tone(STONE, 0.82)) // prettier-ignore
    quad([[a, h, z1], [b, i, z1], [b, i, z0], [a, h, z0]], tone(STONE, 1.12)) // prettier-ignore
  }
  quad([[x0, -0.02, z0], [x0, -0.02, z1], [x0, tops[0], z1], [x0, tops[0], z0]], STONE) // prettier-ignore
  quad([[x1, -0.02, z1], [x1, -0.02, z0], [x1, tops[n], z0], [x1, tops[n], z1]], STONE) // prettier-ignore
  return s.blend(
    (px, py, pz) => mix(MOSS, MOSS_LIGHT, noise3(px * 3, py * 3, pz * 3, 8)),
    (px, py, pz) => 0.75 * (1 - smoothstep(0.1, 1.1, py)) * smoothstep(0.35, 0.6, noise3(px * 1.4, py, pz * 1.4, 9)),
  )
}

/** Half a mill's wheel in the plane x = 0 about its axle: two rims with their paddles between, three spokes left. */
function halfWheel(R: number): Shape {
  const out: Shape[] = []
  const [from, to, n] = [-0.35, Math.PI + 0.1, 9]
  const point = (a: number, r: number, x: number): V3 => [x, Math.sin(a) * r, Math.cos(a) * r]
  for (const x of [-0.42, 0.42]) {
    const s = loft(Array.from({ length: n + 1 }, (_, k) => ({ c: point(from + ((to - from) * k) / n, R, x), rx: 0.085, ry: 0.15 })), { seg: 4, steps: 1, up: [0, 0.3, 1], shape: () => 1.2, caps: [true, true] }) // prettier-ignore
    out.push(s)
    for (const a of [0.25, 1.3, 2.35]) out.push(tube([point(a, 0.05, x), point(a, R, x)], 0.07, { seg: 4, steps: 1, caps: [true, true] }))
  }
  for (let k = 0; k <= n; k++) {
    if (k === 6) continue // (one is gone)
    const a = from + ((to - from) * (k + (k === n ? -0.12 : k ? 0 : 0.12))) / n
    out.push(cuboid(around(0, 0, 0, 0.46, 0.025, 0.24), { color: WOOD }).place([0, 0, 0], [-a, 0, 0]).place(point(a, R + 0.04, 0))) // prettier-ignore
  }
  return merge(...out).paint((x, y, z) => mix(mix(WOOD_GREY, WOOD, noise3(x * 5, y * 5, z * 5, 21)), MOSS, 0.45 * (1 - smoothstep(-0.6, 0.6, y))), 0)
}

/** The fallen mill (MILL, in the plans): its house on the left, the doorway in front, a gable still up at its far end, the
 *  wheel at its other side and the pond the wheel stood in. */
export function oldMill(): Structure<'stone'> {
  const { house: h, thick: t, door, wheel, pond, chimney: c } = MILL
  const walls = [
    // the front, either side of the doorway; the back
    brokenWall(h.x0, door.x0, h.z1 - t, h.z1, [2.9, 2.6, 2.75]),
    brokenWall(door.x1, h.x1, h.z1 - t, h.z1, [2.35, 1.5, 1.9]),
    brokenWall(h.x0, h.x1, h.z0, h.z0 + t, [3.1, 3.0, 2.3, 2.5, 1.6, 1.9]),
    // the gable on the left, whole to its peak but for a bite, and the wheel's side, broken low
    brokenWall(-h.z1 + 0.02, -h.z0 - 0.02, 0, t, [2.9, 3.9, 4.9, 5.6, 4.5, 4.1, 3.05]).place([0, 0, 0], [0, -Math.PI / 2, 0]).place([h.x0 + t, 0, 0]), // prettier-ignore
    brokenWall(-h.z1 + 0.02, -h.z0 - 0.02, 0, t, [1.9, 2.2, 2.05, 1.2, 1.6])
      .place([0, 0, 0], [0, -Math.PI / 2, 0])
      .place([h.x1, 0, 0]),
  ]
  // the chimney up the gable, broken at its head
  walls.push(brokenWall(c.x0, c.x1, c.z0, c.z1, [c.top, c.top - 0.75, c.top - 0.35]))
  // the doorway's lintel, still up; the stones that came down; the millstone against the front
  const lintel = cuboid(box(door.x0 - 0.3, door.x1 + 0.3, 2.28, 2.62, h.z1 - t - 0.03, h.z1 + 0.05), { color: tone(STONE, 0.95), surface: 0 })
  const r = random(41)
  const fallen = (
    [
      [-3.2, 2.9],
      [-1.9, 2.75],
      [-0.9, -2.4],
      [-2.2, -2.9],
      [-6.5, 1.2],
      [-2.3, 0.7],
      [-5, 2.7],
    ] as const
  ).map(([x, z], k) => {
    const [a, b, c] = [0.2 + r() * 0.16, 0.15 + r() * 0.08, 0.17 + r() * 0.1]
    return block(a, b, c, 0.05).fill(tone(STONE, 0.85 + r() * 0.25), 0).surface(0).place([x, b - 0.05, z], [0, k * 1.7, (r() - 0.5) * 0.25]).warp((p, y, q) => [p, Math.max(-0.02, y), q]) // prettier-ignore
  })
  const stone = spin([[0.12, 0.13], [0.12, -0.13], [0.74, -0.13], [0.78, 0], [0.74, 0.13], [0.12, 0.13]], 16, { paint: () => tone(STONE, 1.1) }).surface(0).place([0, 0, 0], [Math.PI / 2 - 0.22, 0, 0]).place([-5.35, 0.74, 2.42]) // prettier-ignore
  for (let k = 0; k < stone.count; k++) stone.t[k] = 0
  // two rafters: one still leaning on the gable, one down across the back wall
  const beam = (a: V3, b: V3) => tube([a, b], 0.11, { seg: 4, steps: 1, caps: [true, true] }).paint((x, y, z) => mix(WOOD_GREY, WOOD, noise3(x * 3, y * 3, z * 3, 2)), 0).surface(0) // prettier-ignore
  const beams = [beam([-5.7, 4.85, 0.3], [-1.95, 0.05, -1.25]), beam([-3.6, 0.05, -1.1], [-4.1, 2.75, -2.15])]
  const turning = halfWheel(wheel.r).place([wheel.x, wheel.y, wheel.z]).surface(0)
  const axle = tube([[h.x1 - t - 0.25, wheel.y, wheel.z], [wheel.x + 0.75, wheel.y, wheel.z]], 0.15, { seg: 7, steps: 1, caps: [true, true] }).fill(tone(WOOD, 0.75), 0).surface(0) // prettier-ignore
  // the floor of beaten earth, and the pond's rim
  const floor = cuboid(box(h.x0 + 0.1, h.x1 - 0.1, -0.02, 0.025, h.z0 + 0.1, h.z1 - 0.1), { color: mix(EARTH, STONE_DARK, 0.4) })
  const rim = pool().rim.shape.place([0, 0, 0], [0, 0.4, 0], pond.scale).place([pond.x, 0, pond.z])
  return { stone: { shape: merge(...walls, lintel, ...fallen, stone, ...beams, turning, axle, floor, rim), material: ROCK_MATERIAL, castShadow: false } }
}

/** The mill's pond (./wildwood.ts, poolWater), where the mill has it. */
export const millWater = (): BufferGeometry => poolWater().rotateY(0.4).scale(MILL.pond.scale, 1, MILL.pond.scale).translate(MILL.pond.x, 0, MILL.pond.z)

// ───────────────────────────── the stone ring ─────────────────────────────

/** A tall stone from the ground: a slab broken rough, its broad side along x, moss at its foot, lichen on its head;
 *  `foot`: closed underneath too (one that lies). */
function menhir(tall: number, broad: number, seed: number, foot = false): Shape {
  const s = loft(
    [
      { c: [0, -0.05, 0], rx: broad, ry: broad * 0.62 },
      { c: [0.02, tall * 0.22, 0], rx: broad * 1.06, ry: broad * 0.64 },
      { c: [-0.03, tall * 0.5, 0.02], rx: broad * 0.95, ry: broad * 0.56 },
      { c: [0.04, tall * 0.78, 0], rx: broad * 0.8, ry: broad * 0.48 },
      { c: [0.1, tall * 0.94, 0.02], rx: broad * 0.55, ry: broad * 0.36 },
      { c: [0.16, tall, 0.03], rx: broad * 0.22, ry: broad * 0.18 },
    ],
    { seg: 8, steps: 1, up: [0, 0, 1], shape: (a) => 1 + 0.14 * Math.cos(a * 4 + seed), caps: [foot, true] },
  )
    .displace((x, y, z) => 0.26 * (noise3(x * 1.9 + seed * 7, y * 1.3, z * 1.9, 14) - 0.5))
    .warp((x, y, z) => [x, y < 0.1 ? -0.03 : y, z])
    .paint((x, y, z) => {
      const base = mix(rgb(0x9c968a), rgb(0x4b4843), 0.05 + 0.85 * fbm3(x * 1.4 + seed, y * 1.1, z * 1.4, 3))
      const moss = (1 - smoothstep(0.2, 1.5, y)) * smoothstep(0.32, 0.6, noise3(x * 2 + seed, y * 1.5, z * 2, 8)) + 0.55 * smoothstep(tall * 0.8, tall, y)
      return mix(base, mix(MOSS, MOSS_LIGHT, 0.4), Math.min(0.8, moss))
    }, 0)
    .surface(0)
  return faceted(s)
}

/** The stone ring (RING_STONES, in the plans): eight standing, one on the grass where it fell. */
export function stoneRing(): Structure<'rock'> {
  const stones = RING_STONES.map(
    (s, k) =>
    s.tall > 0
      ? menhir(s.tall, s.broad, k + 1).place([0, 0, 0], [s.lean, 0, s.lean * 0.6]).warp((x, y, z) => [x, y < 0.12 ? -0.02 : y, z]).place([s.x, 0, s.z], [0, s.a + Math.PI, 0]) // prettier-ignore
      : // (laid along its way out, sunk a little in the ground: its flat side up)
        menhir(LYING_LONG, s.broad, k + 1, true).place([0, 0, 0], [Math.PI / 2, 0, 0]).place([0, 0.26, 0]).warp((x, y, z) => [x, Math.max(-0.02, y), z]).place([s.x, 0, s.z], [0, s.a, 0]), // prettier-ignore
  )
  // the hole it stood in, its packing stones about it
  const fell = RING_STONES.find((s) => s.tall === 0)!
  const packing = [-0.5, 0.1, 0.62].map((d, k) => faceted(rounded([0.24, 0.2, 0.2], [0, 0, 0], 21 + k, 0, 0.4, 0.4)).place([fell.x + Math.cos(fell.a) * d - Math.sin(fell.a) * 0.45, 0, fell.z - Math.sin(fell.a) * d - Math.cos(fell.a) * 0.45], [0, k * 2, 0])) // prettier-ignore
  return { rock: { shape: merge(...stones, ...packing), material: ROCK_MATERIAL, castShadow: false } }
}

// ───────────────────────────── the bee tree ─────────────────────────────

const HONEY_LEAF: Greens = { dark: rgb(0x4a6326), mid: rgb(0x84993a), light: rgb(0xdcc75a) }
const WAX = rgb(0xe0a53a)
const WAX_DARK = rgb(0xa8681f)

/** A wild hive hanging from `at`: a drop of combs in rings, its way in near the foot. */
function hive(at: V3, size: number): Shape {
  const s = spin([[0, -1], [0.3, -0.9], [0.5, -0.6], [0.47, -0.5], [0.58, -0.3], [0.52, -0.2], [0.4, 0], [0.1, 0.16], [0, 0.2]], 8, { paint: (i) => (i === 3 || i === 5 || i === 0 ? WAX_DARK : mix(WAX, rgb(0xf6cd6b), i / 8)) }) // prettier-ignore
  for (let k = 0; k < s.count; k++) s.t[k] = 0
  const door = spin([[0, 0], [0.13, 0], [0, 0.03]], 6, { paint: () => rgb(0x2a1a0c) }).place([0, -0.62, 0.47], [Math.PI / 2 - 0.35, 0, 0]) // prettier-ignore
  for (let k = 0; k < door.count; k++) door.t[k] = 0
  return merge(s, door).place([0, 0, 0], [0, 0, 0], size).place(at).surface(0)
}

/** The bee tree: a thick old trunk forking low, three flat clouds of leaves on its limbs, five hives under them and the
 *  beekeeper's ladder against it (BEES, in the plans). */
export function beeTree(): Structure<'wood' | 'crown'> {
  const trunk = loft(
    [
      { c: [0, -0.03, 0], rx: 0.98, ry: 0.94 },
      { c: [0, 0.5, 0], rx: 0.7, ry: 0.68 },
      { c: [0.05, 1.8, 0], rx: 0.58, ry: 0.56 },
      { c: [-0.05, 3.1, 0], rx: 0.6, ry: 0.56 },
      { c: [0.05, 4.3, -0.05], rx: 0.42, ry: 0.42 },
      { c: [0.35, 6.4, -0.1], rx: 0.2, ry: 0.2 },
    ],
    { seg: 10, steps: 1, up: [0, 0, 1], shape: (a, t) => 1 + 0.16 * (1 - t) * Math.cos(a * 5 + 1) },
  )
  // where each limb ends, and the cloud it holds: [x, y, z, how broad]
  const clouds: [number, number, number, number][] = [
    [-2.7, 5.1, 0.5, 1.75],
    [2.5, 4.7, 0.9, 1.6],
    [0.4, 7.2, -0.3, 2.3],
    [0.6, 5.5, -2.5, 1.5],
  ]
  const limbs = clouds.map(
    ([x, y, z], k) =>
    k === 2
      ? new Shape()
      : tube([[0, 2.9 + k * 0.2, 0], [x * 0.42, 3.7 + k * 0.15, z * 0.42], [x * 0.8, y - 0.75, z * 0.8], [x * 1.02, y - 0.1, z]], [0.34, 0.27, 0.19, 0.13], { seg: 7, steps: 1 }), // prettier-ignore
  )
  const bark = merge(trunk, ...limbs).paint(barkPaint, 0)
  const hives = [hive([-1.75, 3.95, 0.5], 0.95), hive([-2.55, 4.4, 0.25], 0.72), hive([1.75, 3.75, 0.72], 0.9), hive([2.35, 4.1, 0.85], 0.62), hive([0.42, 4.35, 0.42], 0.75)]
  const { foot, top } = BEES.ladder
  const rung = (t: number): [number, number] => [top.y * t, foot.z + (top.z - foot.z) * t]
  const rail = (x: number) => tube([[x, -0.02, foot.z], [x * 0.85, top.y + 0.25, top.z - 0.06]], 0.042, { seg: 5, steps: 1, caps: [true, true] }) // prettier-ignore
  const rungs = Array.from({ length: 9 }, (_, k) => {
    const [y, z] = rung((k + 1) / 9.6)
    const half = 0.27 - k * 0.004
    return cuboid(around(0, y, z, half, 0.022, 0.03), { color: WOOD })
  })
  const ladder = merge(rail(-0.27), rail(0.27), ...rungs).paint((x, y, z) => mix(tone(WOOD, 0.85), tone(WOOD, 1.25), noise3(x * 8, y * 3, z * 8, 6)), 0).surface(0) // prettier-ignore
  const skins = clouds.map(([x, y, z, w], k) => {
    const r = random(50 + k)
    const lumps: Lump[] = [{ c: [x, y, z], r: w * 0.62 }]
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + r() * 0.5
      lumps.push({ c: [x + Math.sin(a) * w * 0.6, y - 0.1 + r() * 0.25, z + Math.cos(a) * w * 0.6], r: w * (0.36 + r() * 0.12) })
    }
    const skin = cluster(k === 2 ? 4 : 3, [x, y, z], [1.4, 0.75, 1.4], lumps, 0.08)
    skin.shape.displace((a, b, c) => 0.18 * (fbm3(a * 1.4, b * 1.4, c * 1.4, 9 + k) - 0.5))
    return leaves(skin, HONEY_LEAF, { under: y - w * 0.18, bottom: y - w * 0.4, top: y + w * 0.62, seed: 9 + k, axis: [x, 0, z], width: w * 1.1 })
  })
  return {
    wood: { shape: merge(bark, ...hives, ladder), material: BARK_MATERIAL, castShadow: false },
    crown: { shape: merge(...skins), material: CROWN_MATERIAL, castShadow: false, soft: { centre: [0, 3.6, 0], radii: [4.2, 4, 4.2], k: 0.3 } },
  }
}

// ───────────────────────────── what is found there ─────────────────────────────

/** A jar of honey as it stands under the bee tree, big enough to be seen from the path. */
function jar(at: V3, size: number): Shape {
  const s = spin([[0, 0], [0.12, 0], [0.135, 0.04], [0.135, 0.17], [0.1, 0.2], [0.125, 0.2], [0.125, 0.26], [0, 0.275]], 9, { paint: (i) => (i < 4 ? mix(rgb(0xb86a10), rgb(0xf0a92a), i / 4) : i < 5 ? rgb(0xf5d9a0) : rgb(0xc9463a)) }) // prettier-ignore
  for (let k = 0; k < s.count; k++) s.t[k] = 0
  return s.place(at, [0, at[0] * 9, 0], size)
}
/** A sunflower in full flower, its head a little under your eyes. */
function wildSunflower(at: V3, tall: number, turn: number, seed: number): Shape {
  const green = rgb(0x5f8a35)
  const stem = tube([[0, -0.02, 0], [0, tall * 0.55, 0], [0, tall, 0]], [0.03, 0.024, 0.02], { seg: 5, steps: 1 }).fill(green, 0) // prettier-ignore
  const s = new Shape()
  // the head: a ring of petals round a disc, both from both sides
  const n = 13
  const mid = s.vertex(0, 0, 0.06, rgb(0x6b4420), 0)
  const seeds = Array.from({ length: n }, (_, k) => s.vertex(Math.sin((k / n) * TAU) * 0.12, Math.cos((k / n) * TAU) * 0.12, 0.035, rgb(0x3d2410), 0))
  const back = s.vertex(0, 0, -0.05, green, 0)
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    s.tri(mid, seeds[j], seeds[k])
    s.tri(back, seeds[k], seeds[j])
    const a = ((k + 0.5) / n) * TAU
    const out = 0.29 + 0.03 * noise3(k, seed, 0, 2)
    const p = [a - 0.27, a + 0.27].map((b) => s.vertex(Math.sin(b) * 0.2, Math.cos(b) * 0.2, 0.045, rgb(0xf7b51c), 0))
    const root = s.vertex(Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0.028, rgb(0xd98a10), 0)
    const tip = s.vertex(Math.sin(a) * out, Math.cos(a) * out, 0.05, rgb(0xffd22e), 0)
    s.tri(root, p[0], p[1])
    s.tri(p[0], tip, p[1])
  }
  const leaf = (y: number, a: number) => {
    const l = new Shape()
    const v = ([[0, 0, 0], [-0.11, 0.05, 0.16], [0, 0.03, 0.17], [0.11, 0.05, 0.16], [0, -0.05, 0.36]] as V3[]).map((q, k) => l.vertex(...q, k === 4 ? rgb(0x86b04e) : green, 0)) // prettier-ignore
    l.tri(v[0], v[1], v[2])
    l.tri(v[0], v[2], v[3])
    l.tri(v[1], v[4], v[2])
    l.tri(v[2], v[4], v[3])
    return l.place([0, y, 0], [0, a, 0])
  }
  return merge(stem, s.place([0, tall, 0.02], [0.15, 0, 0]), leaf(tall * 0.35, seed), leaf(tall * 0.5, seed + 2.4), leaf(tall * 0.68, seed + 4.4)).place(at, [0, turn, 0])
}
/** A wild mushroom, big and brown, its cap `r` across its half. */
function cep(at: V3, h: number, r: number): Shape {
  const stem = tube([[0, -0.01, 0], [0, h, 0]], [r * 0.45, r * 0.3], { seg: 6, steps: 1 }).fill(rgb(0xf0e6d0), 0) // prettier-ignore
  const cap = spin([[0, h * 0.96], [r, h * 0.9], [r * 0.85, h + r * 0.4], [0, h + r * 0.75]], 8, { paint: (i) => [rgb(0xead9b8), rgb(0xdb9a5c), rgb(0xc27742), rgb(0xd98f55)][i] }) // prettier-ignore
  for (let k = 0; k < cap.count; k++) cap.t[k] = 0
  return merge(stem, cap).place(at, [0, at[0] * 7, 0])
}

/** What lies in each sight until it is taken, about the find's own place (src/wilds/sights.ts, SIGHTS): as many as the bag gets. */
export const SIGHT_FINDS: Record<SightId, () => Structure<string>> = {
  'hollow-oak': () => ({
    caps: {
      shape: merge(...([[0, 0, 0.26, 0.17], [0.27, 0.06, 0.17, 0.12], [-0.25, 0.1, 0.2, 0.13], [0.08, 0.27, 0.13, 0.1], [-0.1, -0.22, 0.17, 0.11], [0.3, -0.2, 0.12, 0.09], [-0.42, -0.1, 0.12, 0.09], [-0.15, 0.36, 0.1, 0.075]] as const).map(([x, z, h, r]) => cep([x, 0, z], h, r))), // prettier-ignore
      material: { roughness: 0.7 },
      castShadow: false,
    },
  }),
  'old-mill': () => ({
    planks: {
      shape: merge(...([[0, 0, 0.03], [0.26, 0, -0.05], [0.12, 0.063, 0.02], [0.16, 0.126, 0.2]] as const).map(([x, y, a], k) => cuboid(around(0, 0, 0, 0.115, 0.032, 0.85), (n) => ({ color: tone(n[2] ? CUT : rgb(0xb98a55), [1, 0.88, 1.08, 0.95][k]) })).place([x, y + 0.03, 0], [0, a, 0]))), // prettier-ignore
      material: { roughness: 0.85 },
      castShadow: false,
    },
  }),
  'stone-ring': () => ({
    flowers: {
      shape: merge(wildSunflower([0, 0, 0.1], 1.4, 0.1, 1), wildSunflower([-0.38, 0, -0.18], 1.15, -0.5, 2), wildSunflower([0.4, 0, -0.14], 1.25, 0.6, 3)),
      material: { roughness: 0.75, doubleSided: true, leaf: true },
      castShadow: false,
    },
  }),
  'bee-tree': () => ({
    jars: { shape: merge(jar([0, 0, 0], 1.25), jar([0.36, 0, 0.1], 1.25), jar([0.14, 0, 0.36], 1.25)), material: { roughness: 0.25 }, castShadow: false }, // prettier-ignore
  }),
}
