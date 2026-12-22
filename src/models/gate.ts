import { blob, fbm3, merge, noise3, random, rgb, Shape, smoothstep, type V3 } from '../lib/sculpt'
import type { WorldId } from '../wilds/worlds'
import { mix, type Structure } from './structures'
import { block, extrude, tone } from './wildsKit'

// An old gate to a world (src/wilds): a weathered arch of cut stones about 3.6 m wide and 4 m high over a way through
// 1.9 × 2.7 m (you walk through along z), the same three times but for what tells them apart from afar — the crest on
// its top and the band let into its stones, in the world's own colour: the desert a rising sun between two dunes, the
// wild country three leaves, the village its roofs. And the veil that fills the way through, and the paved round it
// stands on.

/** The way through: half its width, where its arch springs, its top (the arch is half a circle). */
export const GATE_OPENING = { half: 0.95, spring: 1.75, top: 2.7 } as const

const STONE = rgb(0xa79d8c)
const STONE_LIGHT = rgb(0xc4baa5)
const STONE_DARK = rgb(0x6f6759)
const MOSS = rgb(0x6d8246)

interface GateLook {
  /** the stones' own cast, what gathers on their tops, the band and the crest, and the crest's second colour */
  stone: V3
  top: V3
  band: V3
  second: V3
}
const LOOKS: Record<WorldId, GateLook> = {
  desert: { stone: rgb(0xc7a678), top: rgb(0xe3c48e), band: rgb(0xffab24), second: rgb(0xf08a2c) },
  nature: { stone: rgb(0x97998a), top: MOSS, band: rgb(0x7fc04f), second: rgb(0x4f9a45) },
  village: { stone: rgb(0xb5a999), top: rgb(0xcfc6b4), band: rgb(0x5f9fd0), second: rgb(0xd0693f) },
}

/** The front and back faces of the gate's stones: how far they are from its middle (m). */
const FACE = 0.48

/** The band: a ribbon of tiles let into both faces, up one pillar, round the arch and down the other. */
function band(color: V3): Shape {
  const s = new Shape()
  const [r0, r1] = [1.23, 1.44]
  const n = 12
  const path: [number, number][][] = [[[r1, 0.5], [r0, 0.5]]] // prettier-ignore
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI
    path.push([
      [Math.cos(a) * r1, GATE_OPENING.spring + Math.sin(a) * r1],
      [Math.cos(a) * r0, GATE_OPENING.spring + Math.sin(a) * r0],
    ])
  }
  path.push([[-r1, 0.5], [-r0, 0.5]]) // prettier-ignore
  for (const side of [-1, 1]) {
    // across: its outer edge in the stone, its face just proud, its inner edge in the stone
    const rows = path.map(([o, i], k) => {
      const c = tone(color, k % 2 ? 1.06 : 0.86)
      return [
        s.vertex(o[0], o[1], side * (FACE - 0.05), c),
        s.vertex(o[0] * 0.995, o[1], side * (FACE + 0.035), c),
        s.vertex(i[0] * 1.005, i[1], side * (FACE + 0.035), c),
        s.vertex(i[0], i[1], side * (FACE - 0.05), c),
      ]
    })
    for (let k = 0; k + 1 < rows.length; k++)
      for (let j = 0; j < 4; j++) {
        const [a, b, c, d] = [rows[k][j], rows[k][(j + 1) % 4], rows[k + 1][(j + 1) % 4], rows[k + 1][j]]
        if (side > 0) {
          s.tri(a, d, b)
          s.tri(b, d, c)
        } else {
          s.tri(a, b, d)
          s.tri(b, c, d)
        }
      }
    // its two feet closed
    for (const [row, flip] of [
      [rows[0], side < 0],
      [rows[rows.length - 1], side > 0],
    ] as [number[], boolean][]) {
      // prettier-ignore
      if (flip) {
        s.tri(row[0], row[2], row[1])
        s.tri(row[0], row[3], row[2])
      } else {
        s.tri(row[0], row[1], row[2])
        s.tri(row[0], row[2], row[3])
      }
    }
  }
  return s
}

/** The crest over the arch, standing on its keystone at height `y`: as [the glowing pieces, the stone ones]. */
function crest(world: WorldId, y: number, look: GateLook): [Shape[], Shape[]] {
  if (world === 'desert') {
    // half a sun over its keystone, five rays round it, a dune at either side
    const rim = Array.from({ length: 9 }, (_, k): [number, number] => [Math.cos((k / 8) * Math.PI) * 0.4, y + Math.sin((k / 8) * Math.PI) * 0.4])
    const sun = [extrude([...rim, [-0.4, y - 0.1], [0.4, y - 0.1]], -0.14, 0.14).fill(look.band, 0)]
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (0.1 + 0.2 * k)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const at = (r: number, w: number): [number, number] => [c * r - s * w, y + s * r + c * w]
      sun.push(extrude([at(0.37, -0.095), at(0.66, 0), at(0.37, 0.095)], -0.08, 0.08).fill(look.second, 0))
    }
    const hill = (x: number, flip: number) => extrude((flip > 0 ? [[-0.5, -0.3], [0.62, -0.3], [0.5, -0.08], [0.16, 0.17], [-0.08, 0.26], [-0.3, 0.14]] : [[-0.62, -0.3], [0.5, -0.3], [0.3, 0.14], [0.08, 0.26], [-0.16, 0.17], [-0.5, -0.08]]).map(([a, b]): [number, number] => [x + a * 0.92, y - 0.28 + b]), -0.33, 0.33).fill(look.top, 0) // prettier-ignore
    return [sun, [hill(-0.72, -1), hill(0.72, 1)]]
  }
  if (world === 'nature') {
    // three plump leaves fanned from the keystone, a rib down each
    const leaf = (turn: number, size: number, c: V3) => {
      const half: [number, number][] = [[0.0, -0.12], [0.17, 0.1], [0.23, 0.3], [0.16, 0.52], [0, 0.76]] // prettier-ignore
      const pts = [...half, ...half.slice(1, -1).reverse().map(([x, v]): [number, number] => [-x, v])] // prettier-ignore
      const body = extrude(pts, -0.06, 0.06).fill(c, 0)
      const rib = extrude([[-0.018, 0], [0.018, 0], [0, 0.62]], -0.085, 0.085).fill(tone(look.second, 0.7), 0) // prettier-ignore
      return merge(body, rib).place([0, y - 0.02, 0], [0, 0, turn], [size * 1.3, size, 1])
    }
    return [[leaf(0, 0.82, look.band), leaf(1.0, 0.86, look.second), leaf(-1.0, 0.86, look.second)], []]
  }
  // the village: three little houses side by side, their roofs in tile red, the middle one the taller
  const glow: Shape[] = []
  const stone: Shape[] = []
  for (const [x, w, h, d] of [
    [0, 0.27, 0.3, 0.26],
    [-0.6, 0.24, 0.14, 0.22],
    [0.6, 0.24, 0.14, 0.22],
  ]) {
    const foot = y - 0.02 - (x ? 0.22 : 0.1)
    stone.push(extrude([[x - w, foot], [x + w, foot], [x + w, y + h], [x, y + h + w * 0.8], [x - w, y + h]], -d, d).fill(rgb(0xe8dcc4), 0)) // prettier-ignore
    for (const s of [-1, 1]) {
      // each slope a slab from the ridge out over the wall
      const [e, r]: [number, number][] = [[x + s * (w + 0.09), y + h - 0.07], [x, y + h + w * 0.8 + 0.01]] // prettier-ignore
      const pts: [number, number][] = s > 0 ? [e, [e[0], e[1] + 0.09], [r[0], r[1] + 0.09], r] : [r, [r[0], r[1] + 0.09], [e[0], e[1] + 0.09], e]
      stone.push(extrude(pts, -d - 0.05, d + 0.05).fill(tone(look.second, s > 0 ? 1.05 : 0.9), 0))
    }
    if (!x) for (const s of [-1, 1]) glow.push(extrude([[x - 0.07, y + h - 0.2], [x + 0.07, y + h - 0.2], [x + 0.07, y + h - 0.02], [x, y + h + 0.06], [x - 0.07, y + h - 0.02]], s > 0 ? d - 0.05 : -d - 0.02, s > 0 ? d + 0.02 : -d + 0.05).fill(look.band, 0)) // prettier-ignore
  }
  return [glow, stone]
}

/** The old gate to a world, along x, the ground under its middle at the origin: its stones, and what of it glows (the
 *  band and the crest's own pieces: their colour by day). */
export function oldGate(world: WorldId): Structure<'stone' | 'glow'> {
  const look = LOOKS[world]
  const r = random(world === 'desert' ? 11 : world === 'nature' ? 29 : 47)
  const stones: Shape[] = []
  const cut = (s: Shape, seed: number, topY: number, tall: number) => {
    const shade = 0.86 + r() * 0.26
    stones.push(
      s.paint((x, y, z) => {
        const worn = fbm3(x * 1.8, y * 1.8, z * 1.8, seed)
        const base = mix(mix(STONE, look.stone, 0.75), worn > 0.5 ? STONE_LIGHT : STONE_DARK, Math.abs(worn - 0.5) * 1.1)
        // what gathers on a ledge, and the damp at the foot
        const ledge = smoothstep(topY - tall * 0.25, topY, y) * smoothstep(0.35, 0.65, noise3(x * 2.3, y, z * 2.3, seed + 5))
        return tone(mix(mix(base, look.top, ledge * 0.55), STONE_DARK, 0.45 * (1 - smoothstep(0, 0.6, y))), shade)
      }, 0),
    )
  }
  // the pillars: a broad foot and three courses either side, each a little out of line with the next
  const inner = GATE_OPENING.half
  for (const side of [-1, 1]) {
    let y = -0.02
    ;[0.4, 0.48, 0.42, 0.47].forEach((h, k) => {
      const outer = k === 0 ? 1.8 : 1.68 + r() * 0.07
      const hx = (outer - inner) / 2
      const deep = k === 0 ? 0.6 : FACE - 0.01 + r() * 0.03
      // (their inner faces stay in one plane: the veil fills the way between them)
      const s = block(hx, h / 2 + 0.004, deep, 0.045).place([side * (inner + hx), y + h / 2, 0])
      cut(s, k * 7 + side, y + h, h)
      y += h
    })
  }
  // the arch: nine wedges round it, the keystone the tallest
  const n = 9
  for (let k = 0; k < n; k++) {
    const mid = ((k + 0.5) / n) * Math.PI
    const half = Math.PI / n / 2
    const key = k === (n - 1) / 2
    const outer = key ? 1.86 : 1.62 + r() * 0.13
    const deep = key ? 0.56 : FACE - 0.01 + r() * 0.03
    const s = block(half + 0.003, (outer - inner) / 2, deep, 0.04)
    // (a block's edges are taken off by a length; round the arch that length is an angle)
    s.warp((x, y, z) => {
      const rho = (outer + inner) / 2 + y
      const a = mid - (Math.abs(x) > half ? x : Math.sign(x) * (half - 0.04 / rho))
      return [Math.cos(a) * rho, GATE_OPENING.spring + Math.sin(a) * rho, z]
    })
    cut(s, 40 + k, GATE_OPENING.spring + Math.sin(mid) * outer, 0.5)
  }
  // two stones fallen by its feet
  const fallen = (x: number, z: number, size: V3, seed: number) => cut(blob(1, 1, (a, b, c) => 0.35 * (noise3(a * 2 + seed, b * 2, c * 2, seed) - 0.5)).warp((a, b, c) => [a, b < 0 ? b * 0.1 : b, c]).place([x, 0, z], [0, seed, 0], size), seed, size[1], size[1]) // prettier-ignore
  fallen(1.62, 0.78, [0.24, 0.24, 0.2], 3)
  fallen(-1.7, -0.75, [0.2, 0.19, 0.24], 8)
  const [glow, own] = crest(world, GATE_OPENING.spring + 1.8, look)
  return {
    stone: { shape: merge(...stones, ...own), material: { roughness: 0.95, detail: { scale: 7, bump: 0.035, shade: 0.24 } } },
    glow: { shape: merge(band(look.band), ...glow), material: { roughness: 0.6, glow: 1.1 }, castShadow: false },
  }
}

/** The veil over the way through: a flat sheet in the plane z = 0 filling the opening exactly (a fan from the arch's
 *  middle), white, for a shader of its own. */
export function gateVeil(): Structure<'veil'> {
  const s = new Shape()
  const { half, spring } = GATE_OPENING
  const mid = s.vertex(0, spring, 0, [1, 1, 1], 1)
  const n = 18
  const rim = [s.vertex(-half, 0, 0), s.vertex(half, 0, 0)]
  for (let k = 0; k <= n; k++) rim.push(s.vertex(Math.cos((k / n) * Math.PI) * half, spring + Math.sin((k / n) * Math.PI) * half, 0))
  for (let k = 0; k < rim.length; k++) s.tri(mid, rim[k], rim[(k + 1) % rim.length])
  return { veil: { shape: s, material: { roughness: 0.5, doubleSided: true }, castShadow: false, receiveShadow: false } }
}

const SLAB = rgb(0xb6ab97)
const SLAB_DARK = rgb(0x8d8370)
const RING = rgb(0xcdc2ab)

/** The gates' radius of paving (m). */
export const PLAZA_RADIUS = 5.6

/** The round of old paving the gates stand on: flat (its top at 0.018 m), slabs by its material, a paler ring let into
 *  it, its rim worn ragged and grown over. */
export function plaza(): Structure<'paving'> {
  const s = new Shape()
  const seg = 40
  const y = 0.018
  // (each ring: its radius, and the pattern there: the paler ring shows between half way up to its middle and half down)
  const rings: [number, number][] = [[3.1, 0], [3.65, 1], [4.2, 0], [PLAZA_RADIUS, 0]] // prettier-ignore
  const colour = (x: number, z: number, out: number): V3 => {
    const worn = fbm3(x * 0.55, 0, z * 0.55, 13)
    const c = mix(SLAB, SLAB_DARK, 0.15 + 0.6 * smoothstep(0.35, 0.7, worn))
    return mix(c, rgb(0x7f7a5a), 0.6 * smoothstep(0.86, 1, out))
  }
  const add = (x: number, z: number, out: number, ring: number, h = y) => {
    const v = s.vertex(x, h, z, colour(x, z, out), 0)
    s.m[v] = ring
    const c = mix(RING, SLAB, 0.35 * noise3(x, 0, z, 4))
    for (let j = 0; j < 3; j++) s.c2[v * 3 + j] = c[j]
    return v
  }
  const mid = add(0, 0, 0, 0)
  const rows = rings.map(([r, m], i) =>
    Array.from({ length: seg }, (_, k) => {
      const a = (k / seg) * Math.PI * 2
      const last = i === rings.length - 1
      const rr = last ? r * (0.972 + 0.028 * noise3(Math.cos(a) * 4, 0, Math.sin(a) * 4, 6)) : r
      return add(Math.sin(a) * rr, Math.cos(a) * rr, rr / PLAZA_RADIUS, m)
    }),
  )
  const foot = rows[rows.length - 1].map((v) => add(s.p[v * 3] * 1.005, s.p[v * 3 + 2] * 1.005, 1, 0, -0.01))
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg
    s.tri(mid, rows[0][k], rows[0][j])
    for (const [a, b] of [...rows.slice(1).map((b, i): [number[], number[]] => [rows[i], b]), [rows[rows.length - 1], foot] as [number[], number[]]]) {
      s.tri(a[k], b[k], a[j])
      s.tri(a[j], b[k], b[j])
    }
  }
  return { paving: { shape: s, material: { roughness: 0.95, surface: { kind: 'stone', size: 2.1, tone: 0.45, bump: 0.6 }, detail: { scale: 20, bump: 0.004, shade: 0.12 } }, castShadow: false } }
}
