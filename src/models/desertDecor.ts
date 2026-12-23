import { ellipsoid, merge, noise3, rgb, Shape, smoothstep, spin, tube, type V3 } from '../lib/sculpt'
import { box, cuboid } from './boxes'
import { camelShape } from './camel'
import { clayJar, palmFronds, palmTrunk } from './desert'
import { mix, type Structure } from './structures'
import { tone } from './wildsKit'

// The desert's first four pieces of the farm's decoration, won in the wilds and stood on the farm (src/farm/decor.ts has their
// rows): painted jars, a palm in a pot, a striped shade with cushions under it, a camel in sandstone.

const RED = rgb(0xb5482f)
const OCHRE = rgb(0xe2a03f)
const BLUE = rgb(0x2f7f8c)
const CREAM = rgb(0xf0e2c2)
const CLAY = rgb(0xc4764a)
const WOOD = rgb(0x8a6240)

/** Three painted clay jars standing together, within 0.3 m of their middle; the tallest 0.68 m. */
export function clayJarDecor(): Structure<'clay'> {
  const jar = (tall: number, x: number, z: number, base: V3, band: V3, seg: number) => {
    const s = clayJar(tall, seg, base, band)
    // (a second band low on its belly: the ring over its foot)
    for (let v = seg; v < 2 * seg; v++) s.m[v] = 1
    return s.place([x, 0, z])
  }
  const shape = merge(jar(0.68, -0.03, -0.06, CLAY, BLUE, 11), jar(0.42, 0.13, 0.12, OCHRE, RED, 10), jar(0.3, -0.16, 0.17, rgb(0xd9c39a), BLUE, 9))
  return { clay: { shape, material: { roughness: 0.75, detail: { scale: 22, bump: 0.006, shade: 0.1 } } } }
}

/** A young date palm in a painted pot, 1.9 m to its top. */
export function pottedPalm(): Structure<'pot' | 'fronds'> {
  const pot = spin([[0.17, -0.005], [0.26, 0.2], [0.29, 0.4], [0.32, 0.41], [0.32, 0.47], [0.26, 0.47], [0.25, 0.42], [0, 0.43]], 10) // prettier-ignore
  const seg = 10
  pot.paint((_x, y, _z, k) => (k >= 6 * seg ? rgb(0x4a3626) : k >= 3 * seg ? tone(CLAY, 1.12) : mix(tone(CLAY, 0.7), CLAY, smoothstep(0, 0.12, y))), 0)
  // (a blue band round its belly)
  pot.pattern(() => 0, BLUE)
  for (let v = seg; v < 2 * seg; v++) pot.m[v] = 1
  const trunk = palmTrunk(1.08, 0.062, 0.05, 6).place([0, 0.42, 0])
  const fronds = palmFronds([0.05, 1.52, 0], [[4, 1.2, 1.5, 0.78], [7, 0.75, 1.9, 0.82]], 9, 0.24, 12) // prettier-ignore
  return {
    pot: { shape: merge(pot, trunk), material: { roughness: 0.85, detail: { scale: 18, bump: 0.008, shade: 0.12 } } },
    fronds: { shape: fronds, material: { roughness: 0.85, doubleSided: true, leaf: true } },
  }
}

/** A striped shade on four poles, 2.6 × 2.6 m and 2.4 m high, a rug, cushions and a low table with tea under it. */
export function tentCanopy(): Structure<'cloth' | 'things'> {
  const H = 1.3
  const cloth = new Shape()
  const stripes = 9
  const zs = [-H, -0.75, -0.25, 0.25, 0.75, H]
  // up to its middle, sagging between the poles
  const high = (x: number, z: number) => {
    const [u, v] = [Math.abs(x) / H, Math.abs(z) / H]
    return 2.4 - 0.36 * Math.max(u, v) ** 1.2 - 0.09 * (1 - u * v) * Math.max(u, v)
  }
  const at = (k: number) => -H + (2 * H * k) / stripes
  const quad = (a: number, b: number, c: number, d: number) => {
    cloth.tri(a, b, c)
    cloth.tri(a, c, d)
  }
  for (let k = 0; k < stripes; k++) {
    // each stripe with points of its own, so its edges are clean
    const c = k % 2 ? CREAM : RED
    const [x0, x1] = [at(k), at(k + 1)]
    const rows = zs.map((z) => [cloth.vertex(x0, high(x0, z), z, c, 0), cloth.vertex(x1, high(x1, z), z, c, 0)])
    for (let i = 0; i + 1 < rows.length; i++) quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1])
    // the hem hanging in points in front and behind
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? rows[rows.length - 1] : rows[0]
      const tip = cloth.vertex((x0 + x1) / 2, high((x0 + x1) / 2, H) - 0.26, s * (H + 0.02), tone(c, 0.92), 0)
      if (s > 0) cloth.tri(a, tip, b)
      else cloth.tri(a, b, tip)
    }
  }
  for (const s of [-1, 1])
    for (let k = 0; k < stripes; k++) {
      const [z0, z1] = [at(k), at(k + 1)]
      const c = k % 2 ? CREAM : RED
      const y = (z: number) => {
        // (on the cloth's own edge, which is straight between its rows)
        const i = Math.min(zs.length - 2, Math.max(0, zs.findIndex((q) => q >= z - 1e-9) - 1))
        return high(H, zs[i]) + ((high(H, zs[i + 1]) - high(H, zs[i])) * (z - zs[i])) / (zs[i + 1] - zs[i])
      }
      const [a, b, tip] = [cloth.vertex(s * H, y(z0), z0, c, 0), cloth.vertex(s * H, y(z1), z1, c, 0), cloth.vertex(s * (H + 0.02), y((z0 + z1) / 2) - 0.26, (z0 + z1) / 2, tone(c, 0.92), 0)]
      if (s > 0) cloth.tri(a, b, tip)
      else cloth.tri(a, tip, b)
    }
  const things: Shape[] = []
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const [px, pz] = [x * 1.22, z * 1.22]
      things.push(tube([[px, 0, pz], [px, high(px, pz) + 0.08, pz]], 0.038, { seg: 5, steps: 1, caps: [true, true] }).fill(WOOD, 0)) // prettier-ignore
      things.push(ellipsoid(0.055, 0.055, 0.055, 5, 2).place([px, high(px, pz) + 0.1, pz]).fill(OCHRE, 0)) // prettier-ignore
    }
  // the rug: a red field in a cream border
  things.push(
    cuboid(box(-0.95, 0.95, 0, 0.012, -0.8, 0.8), { color: CREAM }),
    cuboid(box(-0.86, 0.86, 0, 0.018, -0.71, 0.71), { color: tone(BLUE, 0.9) }),
    cuboid(box(-0.72, 0.72, 0, 0.023, -0.57, 0.57), { color: RED }),
  )
  // the low table: a round tray on a foot, a pot of tea and two cups
  things.push(spin([[0.2, 0.01], [0.12, 0.14], [0.12, 0.24], [0.33, 0.26], [0.33, 0.3], [0, 0.3]], 8, { paint: (i) => (i < 3 ? WOOD : OCHRE) })) // prettier-ignore
  things.push(clayJar(0.2, 6, BLUE).place([0.03, 0.3, -0.06]))
  for (const [x, z] of [[0.17, 0.09], [-0.13, 0.12]]) things.push(spin([[0.022, 0.297], [0.036, 0.36], [0, 0.34]], 5, { paint: (i) => (i < 2 ? CREAM : tone(WOOD, 0.7)) }).place([x, 0, z])) // prettier-ignore
  // four cushions round it, stuffed square
  const cushion = (x: number, z: number, turn: number, c: V3) =>
    ellipsoid(0.23, 0.095, 0.23, 8, 3)
      .warp((a, b, d) => {
        const [u, v] = [a / 0.23, d / 0.23]
        const k = 1 / Math.max(0.72, Math.hypot(u, v) ? Math.max(Math.abs(u), Math.abs(v)) / Math.hypot(u, v) : 1)
        return [a * (0.72 * k + 0.2), b, d * (0.72 * k + 0.2)]
      })
      .place([x, 0.105, z], [0, turn, 0])
      .paint((_x, y) => tone(c, 0.72 + 0.28 * smoothstep(0.02, 0.14, y)), 0)
  things.push(cushion(-0.66, 0.05, 0.1, OCHRE), cushion(0.66, -0.05, -0.15, CREAM), cushion(0.05, -0.56, 0.2, BLUE), cushion(-0.05, 0.58, -0.1, OCHRE))
  return {
    cloth: { shape: cloth, material: { roughness: 0.9, doubleSided: true } },
    things: { shape: merge(...things), material: { roughness: 0.8 } },
  }
}

const SAND_STONE = rgb(0xd9b884)
const SAND_DARK = rgb(0xa9855a)

/** A camel carved in sandstone on its plinth, side on (its length along x, its head to +x), 1.5 m high. */
export function camelStatue(): Structure<'stone'> {
  const k = 0.53
  const camel = camelShape({ carved: true })
    .paint(() => SAND_STONE, 0)
    .place([0, 0.235, 0], [0, Math.PI / 2, 0], k)
    .place([-0.1, 0, 0])
  const plinth = merge(cuboid(box(-0.6, 0.6, 0, 0.1, -0.35, 0.35), { color: SAND_STONE }), cuboid(box(-0.54, 0.54, 0.09, 0.24, -0.29, 0.29), { color: SAND_STONE }))
  const shape = merge(camel, plinth).paint((x, y, z) => {
    // weathered: darker in its folds and low down, pale on top
    const worn = noise3(x * 6, y * 6, z * 6, 9)
    return mix(mix(SAND_STONE, SAND_DARK, 0.25 + 0.5 * worn), rgb(0xecd2a2), 0.7 * smoothstep(0.9, 1.4, y))
  }, 0)
  return { stone: { shape, material: { roughness: 0.95, detail: { scale: 14, bump: 0.012, shade: 0.2 } } } }
}
