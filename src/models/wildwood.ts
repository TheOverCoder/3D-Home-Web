import { BufferAttribute, BufferGeometry } from 'three'
import { fbm3, loft, merge, noise3, random, rgb, Shape, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { mix, type Structure } from './structures'
import { boulder as rounded, faceted, ROCK_MATERIAL, STILL_BANK, WATER } from './stroll'
import { feather, grassBlade, tone } from './wildsKit'

// The undergrowth of the wild country (src/wilds/worlds.ts), beside the big trees (./trees.ts), the flowers and reeds
// (./stroll.ts) and the bushes (./fruit.ts):
//
//   fern, wildMushrooms, fallenLog     a rosette of fronds; a cluster of brown caps; a mossy trunk lying along x
//   standingStone, boulder, flatStone  broken grey stone with moss on it, tall, great and flat
//   pool, poolWater                    a round pond: its rim of stones and damp earth, and its water for the park's shader
//   soilPatch                          a glade's four dug rounds in a ragged ring of short grass (SOIL_PLACES)

const FERN_DARK = rgb(0x3f6a2e)
const FERN = rgb(0x6f9c3f)
const FERN_LIGHT = rgb(0xa6c65a)

/** A fern: nine fronds arching out of its middle, about 1.1 m across. */
export function fern(): Structure<'fronds'> {
  const r = random(57)
  const fronds = Array.from({ length: 9 }, (_, k) => {
    const inner = k % 3 === 0
    return feather({ length: inner ? 0.6 : 0.72 + r() * 0.1, width: 0.17, outline: (u) => Math.sin(Math.PI * (0.2 + 0.8 * u)) ** 0.8, pairs: 6, rise: inner ? 1.35 : 1.1, droop: inner ? 0.9 : 1.5, slant: 0.5, hang: 0.15, foot: FERN_DARK, tip: mix(FERN, FERN_LIGHT, inner ? 0.9 : r() * 0.4) }) // prettier-ignore
      .place([0, 0, 0.02])
      .place([0, 0, 0], [0, (k / 9) * Math.PI * 2 + (r() - 0.5) * 0.4, 0])
  })
  return { fronds: { shape: merge(...fronds), material: { roughness: 0.9, doubleSided: true, leaf: true }, castShadow: false, soft: { centre: [0, -0.2, 0], radii: [0.8, 0.6, 0.8], k: 0.45 } } }
}

const CAP = rgb(0xb8683a)
const CAP_LIGHT = rgb(0xdb9a5c)
const GILLS = rgb(0xead9b8)
const STEM = rgb(0xf0e6d0)

/** Five wild mushrooms standing together: pale stems, round chestnut caps. */
export function wildMushrooms(): Structure<'caps'> {
  const out: Shape[] = []
  for (const [x, z, h, r, lean, seg] of [
    [0, 0, 0.21, 0.115, 0.05, 8],
    [0.14, 0.07, 0.14, 0.085, 0.2, 7],
    [-0.13, 0.08, 0.15, 0.08, -0.2, 6],
    [0.04, -0.14, 0.12, 0.07, 0.1, 6],
    [-0.08, -0.09, 0.08, 0.05, -0.15, 5],
  ]) {
    // prettier-ignore
    const tip: V3 = [x + lean * h, h, z]
    out.push(tube([[x, -0.01, z], [x + lean * h * 0.3, h * 0.5, z], tip], [r * 0.4, r * 0.27, r * 0.24], { seg: 5, steps: 1 }).paint((_x, y) => mix(tone(STEM, 0.7), STEM, smoothstep(0, h * 0.5, y)), 0)) // prettier-ignore
    const cap = spin([[0, h * 0.97], [r, h * 0.92], [r * 0.93, h + r * 0.34], [r * 0.5, h + r * 0.72], [0, h + r * 0.82]], seg) // prettier-ignore
    cap.fill(CAP, 0).paint((_x, _y, _z, k) => (k < 1 ? GILLS : k < 1 + seg ? CAP_LIGHT : k < 1 + 2 * seg ? CAP : k < 1 + 3 * seg ? mix(CAP, CAP_LIGHT, 0.4) : CAP_LIGHT), 0)
    // (tipped the way its stem leans)
    out.push(cap.place([lean * h, 0, 0]).place([x, 0, z]).warp((a, b, c) => [a, b - (a - tip[0]) * lean * 1.2, c])) // prettier-ignore
  }
  return { caps: { shape: merge(...out), material: { roughness: 0.7 }, castShadow: false } }
}

const BARK = rgb(0x8f735a)
const BARK_DARK = rgb(0x654d3a)
const CUT = rgb(0xcaa675)
const MOSS = rgb(0x6c8c3a)
const MOSS_LIGHT = rgb(0x94ad4d)

/** A fallen trunk, 1.9 m along x and half a metre thick: moss along its back, a broken limb, its two ends paler, shelves
 *  of fungus on its side. */
export function fallenLog(): Structure<'log'> {
  const seg = 10
  const trunk = loft(
    [
      { c: [-0.95, 0.255, 0.02], rx: 0.26, ry: 0.265 },
      { c: [-0.35, 0.235, -0.02], rx: 0.235, ry: 0.25 },
      { c: [0.35, 0.235, 0.01], rx: 0.245, ry: 0.245 },
      { c: [0.95, 0.215, -0.02], rx: 0.215, ry: 0.225 },
    ],
    { seg, steps: 1, up: [0, 1, 0], shape: (a, t) => 1 + 0.07 * Math.sin(a * 3 + t * 4), caps: [true, true] },
  )
  const ends = trunk.ends!
  trunk
    .paint((x, y, z, k) => {
      if (k >= ends) return Math.hypot(y - 0.235, z) < 0.12 ? tone(CUT, 0.5) : CUT // (hollow with age in its middle)
      return mix(BARK, BARK_DARK, 0.7 * noise3(x * 3, y * 6, z * 6, 9) + 0.3 * (1 - smoothstep(0, 0.25, y)))
    }, 0)
    .pattern(
      (x, y, z) => (y < 0.2 ? 0 : smoothstep(0.25, 0.46, y) * (0.55 + 0.75 * noise3(x * 2.4 + 3, 0, z * 3, 5))),
      (x, _y, z) => mix(MOSS, MOSS_LIGHT, noise3(x * 4, 1, z * 4, 6)),
    )
    .surface((_x, _y, _z, k) => (k < ends ? 1 : 0.2))
  for (let k = ends; k < trunk.count; k++) trunk.m[k] = 0
  const limb = tube([[0.3, 0.34, 0.08], [0.42, 0.56, 0.26], [0.5, 0.66, 0.36]], [0.085, 0.06, 0.045], { seg: 6, steps: 1, caps: [false, true] }) // prettier-ignore
  const cut = limb.ends!
  limb.paint((_x, _y, _z, k) => (k >= cut ? CUT : BARK), 0)
  const shelf = (x: number, y: number, r: number) => spin([[0, y - 0.03], [r, y], [0, y + 0.045]], 7, { paint: (i) => (i === 1 ? rgb(0xf0dcae) : rgb(0xcb8a4a)) }).place([x, 0, 0.22]) // prettier-ignore
  const fungus = merge(shelf(-0.45, 0.3, 0.1), shelf(-0.3, 0.22, 0.08), shelf(-0.58, 0.19, 0.07)).surface(0)
  for (let k = 0; k < fungus.count; k++) fungus.t[k] = 0
  return { log: { shape: merge(trunk, limb, fungus), material: { roughness: 0.95, surface: { kind: 'bark', size: 0.7, turn: true } } } }
}

/** A standing stone, 1.9 m: a rough slab leaning a little, moss up its foot and lichen on its head. */
export function standingStone(): Structure<'rock'> {
  const s = loft(
    [
      { c: [0, -0.03, 0], rx: 0.42, ry: 0.28 },
      { c: [0.01, 0.5, 0.01], rx: 0.45, ry: 0.27 },
      { c: [0.05, 1.2, 0.02], rx: 0.37, ry: 0.23 },
      { c: [0.1, 1.68, 0.02], rx: 0.27, ry: 0.18 },
      { c: [0.16, 1.92, 0.02], rx: 0.1, ry: 0.09 },
    ],
    { seg: 8, steps: 1, up: [0, 0, 1], shape: (a) => 1 + 0.12 * Math.cos(a * 4 + 0.5), caps: [false, true] },
  )
    .displace((x, y, z) => 0.13 * (noise3(x * 3.1, y * 2.4, z * 3.1, 14) - 0.5))
    .warp((x, y, z) => [x, y < 0.1 ? -0.02 : y, z])
    .paint((x, y, z) => {
      const base = mix(rgb(0x9a968e), rgb(0x5f5d5b), 0.1 + 0.75 * fbm3(x * 2, y * 1.6, z * 2, 3))
      const moss = (1 - smoothstep(0.1, 0.95, y)) * smoothstep(0.35, 0.6, noise3(x * 3, y * 2, z * 3, 8)) + 0.6 * smoothstep(1.55, 1.9, y)
      return mix(base, mix(MOSS, MOSS_LIGHT, 0.3), Math.min(0.85, moss))
    }, 0)
    .surface(0)
  return { rock: { shape: faceted(s), material: ROCK_MATERIAL } }
}

/** A great boulder, 1.1 m across and 0.8 high. */
export function boulder(): Structure<'rock'> {
  return { rock: { shape: faceted(rounded([0.56, 0.78, 0.52], [0, 0, 0], 37, 2, 0.75, 0.45)), material: ROCK_MATERIAL } }
}

/** A flat stone in the ground, 0.7 m across: you walk over it. */
export function flatStone(): Structure<'rock'> {
  return { rock: { shape: faceted(rounded([0.38, 0.1, 0.29], [0, 0, 0], 53, 1, 0.35, 0.5)), material: ROCK_MATERIAL, castShadow: false } }
}

// ───────────────────────────── the pool ─────────────────────────────

/** The pool's water (its ragged edge about this far from its middle) and its rim's outside (m). */
export const POOL = { water: 2.72, rim: 3.25, y: 0.03 } as const
const DAMP = rgb(0x6b5a40)
const DAMP_DARK = rgb(0x4a3f2f)

/** How far the pool's edge is from its middle, on the way at angle `a`: not quite a circle. */
const shoreAt = (a: number) => 1 + 0.05 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 5 + 2)

/** A round pond's rim: a ring of damp earth running out into the ground, and stones of every size along the water. */
export function pool(): Structure<'rim'> {
  const s = new Shape()
  const seg = 28
  // from under the water, over the bank, out to a ragged edge in the ground
  const rings: [number, number, V3][] = [[2.3, -0.012, DAMP_DARK], [2.72, 0.045, DAMP_DARK], [2.98, 0.075, DAMP], [3.32, -0.015, mix(DAMP, rgb(0x7f8a4c), 0.65)]] // prettier-ignore
  const rows = rings.map(([r, y, c], i) =>
    Array.from({ length: seg }, (_, k) => {
      const a = (k / seg) * Math.PI * 2
      const rr = r * shoreAt(a) * (i === 3 ? 0.97 + 0.07 * noise3(Math.sin(a) * 6, 0, Math.cos(a) * 6, 3) : 1)
      return s.vertex(Math.sin(a) * rr, y, Math.cos(a) * rr, tone(c, 0.88 + 0.24 * noise3(Math.sin(a) * 5, i, Math.cos(a) * 5, 4)), 0)
    }),
  )
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg
      s.tri(rows[i][k], rows[i + 1][k], rows[i][j])
      s.tri(rows[i][j], rows[i + 1][k], rows[i + 1][j])
    }
  s.surface(0)
  const r = random(19)
  const stones: Shape[] = []
  // most of the way round, in runs: a gap to the south (+z) where one steps down to the water
  let a = 0.42
  while (a < Math.PI * 2 - 0.42) {
    const big = r() < 0.3
    const size = big ? 0.3 + r() * 0.1 : 0.2 + r() * 0.08
    const out = 2.82 * shoreAt(a) + (r() - 0.5) * 0.14
    stones.push(faceted(rounded([size * (1 + r() * 0.35), size * (0.6 + r() * 0.35), size], [Math.sin(a) * out, 0, Math.cos(a) * out], 60 + stones.length, big ? 1 : 0, 0.45, 0.4)))
    a += (size * 2.1) / out + (r() < 0.18 ? 0.22 : 0.02)
  }
  return { rim: { shape: merge(s, ...stones), material: ROCK_MATERIAL, castShadow: false } }
}

/** The pool's water, for the park's water material (./stroll.ts, waterGeometry: the same attributes, all of it `still`):
 *  a flat sheet at 0.03 m reaching in under the rim's bank, deep in its middle. */
export function poolWater(): BufferGeometry {
  const deep = rgb(0x2f6f86)
  const shallow = rgb(0x5fa3ad)
  const p: number[] = []
  const c: number[] = []
  const f: number[] = []
  const idx: number[] = []
  const vertex = (x: number, z: number, colour: V3, bank = 0) => {
    p.push(x, POOL.y, z)
    c.push(...colour)
    f.push(x, z, WATER.still + STILL_BANK * bank)
    return p.length / 3 - 1
  }
  const seg = 28
  const mid = vertex(0, 0, deep)
  const ring = (r: number, colour: V3, bank: number) =>
    Array.from({ length: seg }, (_, k) => {
      const a = (k / seg) * Math.PI * 2
      return vertex(Math.sin(a) * r * shoreAt(a), Math.cos(a) * r * shoreAt(a), colour, bank)
    })
  const inner = ring(POOL.water * 0.55, deep, 0.55)
  const outer = ring(POOL.water * 0.98, shallow, 0.9)
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg
    idx.push(mid, inner[k], inner[j], inner[k], outer[k], inner[j], inner[j], outer[k], outer[j])
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3))
  g.setAttribute('flow', new BufferAttribute(new Float32Array(f), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

// ───────────────────────────── the glade's ground ─────────────────────────────

/** Where a glade's four plants go, from its middle: the middles of its dug rounds (x, the soil's top, z; m). */
export const SOIL_PLACES: readonly V3[] = [
  [-0.75, 0.08, -0.75],
  [0.75, 0.08, -0.75],
  [-0.75, 0.08, 0.75],
  [0.75, 0.08, 0.75],
]
const SOIL = rgb(0x4b3323)
const SOIL_LIGHT = rgb(0x6e4e35)

/** A glade's four dug rounds of dark soil, 0.62 m across, in a ragged ring of short grass. */
export function soilPatch(): Structure<'patch'> {
  const r = random(23)
  const mounds = SOIL_PLACES.map(([x, y, z], k) =>
    spin([[0.32, -0.012], [0.27, 0.05], [0.15, y + 0.006], [0, y]], 9, { ring: (i, a) => (i < 2 ? 0.93 + 0.14 * noise3(Math.cos(a) * 2 + k * 3, i, Math.sin(a) * 2, 7) : 1), lift: (i, a) => (i === 2 ? 0.012 * Math.sin(a * 4 + k) : 0) }) // prettier-ignore
      .paint((mx, my, mz) => mix(SOIL, SOIL_LIGHT, 0.7 * noise3(mx * 14 + k, my * 9, mz * 14, 11) * smoothstep(0, 0.05, my)), 0)
      .place([x, 0, z]),
  )
  const dry = rgb(0x4c6e2c)
  const fresh = rgb(0x9dbd52)
  const blades: Shape[] = []
  const n = 51
  for (let k = 0; k < n; k++) {
    // a ring round all four, broken where the dice say, in tufts of two and three
    const a = ((k - (k % 3)) / n) * Math.PI * 2 + (r() - 0.5) * 0.16
    const out = 1.32 + 0.2 * Math.abs(Math.sin(a * 2)) + (r() - 0.5) * 0.24
    blades.push(grassBlade([Math.sin(a) * out, 0, Math.cos(a) * out], a + (r() - 0.5) * 3, 0.15 + r() * 0.15, 0.06 + r() * 0.09, 0.075, dry, mix(dry, fresh, 0.4 + r() * 0.6)))
  }
  return { patch: { shape: merge(...mounds, ...blades), material: { roughness: 1, doubleSided: true, leaf: true }, castShadow: false, soft: { centre: [0, -2.2, 0], radii: [2, 2, 2], k: 0.6 } } }
}

// ───────────────────────────── what covers the ground ─────────────────────────────

/** A clump of grass as the ground near you is covered with (src/wilds/Cover.tsx): seven short blades leaning every way,
 *  pale, for the ground's own colour to be laid over them; darker at the foot. */
export function coverClump(): Structure<'clump'> {
  const r = random(23)
  const out: Shape[] = []
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + r() * 0.5
    const at: V3 = [Math.sin(a) * 0.16 * r(), 0, Math.cos(a) * 0.16 * r()]
    out.push(grassBlade(at, a, 0.17 + r() * 0.15, 0.06 + r() * 0.1, 0.045 + r() * 0.02, [0.66, 0.66, 0.66], [1.25, 1.25, 1.12], 1))
  }
  return {
    clump: {
      shape: merge(...out),
      material: { roughness: 0.95, doubleSided: true, leaf: true },
      castShadow: false, // (lit as the ground it stands on is, whichever way a blade leans)
      soft: { centre: [0, -4, 0], radii: [4, 4, 4], k: 1 },
    },
  }
}
