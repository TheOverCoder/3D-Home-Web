import { Matrix4, Quaternion, Vector3 } from 'three'
import { blob, fbm3, lathe, loft, merge, noise3, random, rgb, smoothstep, squircle, tube, type Shape, type SculptMaterialOptions, type V3 } from '../../lib/sculpt'
import { mix, type Structure } from '../structures'

// What the decoration's models share (src/models/decor.ts and a piece's own folder in src/content): colours, materials
// (GLASS_MAT and FIRE_MAT glow at night: they go on a part named `glass`), leaves, limbs, beams, flowers and flames.

export const WOOD = rgb(0x8a6440)
export const WOOD_DARK = rgb(0x5e4630)
export const BARK = rgb(0x5a4434)
export const BARK_LIGHT = rgb(0x7a6450)
export const STONE = rgb(0x9c958a)
export const STONE_DARK = rgb(0x77716a)
export const MORTAR = rgb(0xd9cbb4)
export const SHINGLE = rgb(0x46494c)
export const IRON = rgb(0x26332c)
export const IRON_LIGHT = rgb(0x3b4a41)
export const GLASS = rgb(0xffc56a)
export const PAINT = rgb(0xf2ede2)
export const ROPE = rgb(0xb89a68)
export const SOIL = rgb(0x4a3526)
export const WATER = rgb(0x3d6f8a)

/** Leaves: fine bumps finer than any vertex (the lemon tree's crown wears the same). */
export const LEAVES: SculptMaterialOptions = { roughness: 0.85, detail: { scale: 9, bump: 0.3, shade: 0.1 } }

export const IRON_MAT: SculptMaterialOptions = { roughness: 0.45, metalness: 0.35 }

/** The lamps' glass: the warm glow it gives at night, this many times its own colour (see setSculptGlow). */
export const GLASS_MAT: SculptMaterialOptions = { roughness: 0.3, glow: 2.2 }

/** A flame and its embers: not shiny, and glowing less than the glass, so a flame stays orange at night. */
export const FIRE_MAT: SculptMaterialOptions = { roughness: 0.6, glow: 1.3 }

/** A paper lantern's paper: matt, glowing softly, so a painted one glows in its paint's colour and not white. */
export const PAPER_MAT: SculptMaterialOptions = { roughness: 0.9, glow: 1.4 }

/** The paper as it is sold: a warm cream. */
export const PAPER_WHITE = rgb(0xf5dba6)

export const BARK_MAT: SculptMaterialOptions = { roughness: 0.95, surface: { kind: 'bark', size: 0.45 } }

export const WATER_MAT: SculptMaterialOptions = { roughness: 0.06, metalness: 0.1 }

/** A lump of leaves: a ball pushed about by noise, squashed a little (crowns, bushes, hedges of lumps). */
export function lump(r: number, at: V3, seed: number, squash: V3 = [1, 0.86, 1], detail = 2): Shape {
  return blob(r, detail, (x, y, z) => 0.13 * (fbm3(x * 1.8 + seed, y * 1.8, z * 1.8, seed) - 0.5) + 0.03 * Math.sin(x * 6 + y * 5 + seed)).place(at, [0, seed, 0], squash)
}

/** Leaves painted in two greens by noise, darker deep underneath (from `low` up to `high`), lighter on top. */
export function leafy(s: Shape, dark: V3, light: V3, low: number, high: number, seed: number): Shape {
  return s.paint((x, y, z) => mix(dark, light, smoothstep(0.3, 0.75, fbm3(x * 2.5, y * 2.5, z * 2.5, seed))), 0).shade((_x, y) => 0.82 + 0.26 * smoothstep(low, high, y))
}

/** Bark: dark brown, streaked lighter. */
export const barked = (s: Shape, seed: number, light: V3 = BARK_LIGHT, dark: V3 = BARK) => s.paint((x, y, z) => mix(dark, light, 0.3 + 0.35 * noise3(x * 20, y * 6, z * 20, seed)), 0)

/** A limb from a fork up into the crown, thinning, its end rounded (buried in the leaves). */
export const limb = (from: V3, mid: V3, to: V3, r: number) => tube([from, mid, to], [r, r * 0.8, r * 0.6], { seg: 6, steps: 2, round: [0, 0.03] })

export const UP = new Vector3(0, 1, 0)

/** Turns a shape built facing up (+y) to face along `normal`, spun about its own axis first, and moves it to `at`. */
export function facing(s: Shape, at: V3, normal: V3, spin = 0): Shape {
  const q = new Quaternion().setFromUnitVectors(UP, new Vector3(...normal).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, spin))
  return s.transform(new Matrix4().compose(new Vector3(...at), q, new Vector3(1, 1, 1)))
}

/** Sets a structure down: its lowest point `sink` under the ground (a bush's leaves touch the soil). */
export function settle<K extends string>(s: Structure<K>, sink = 0.01): Structure<K> {
  const parts = Object.values(s) as Structure[string][]
  let low = Infinity
  for (const p of parts) for (let k = 1; k < p.shape.p.length; k += 3) low = Math.min(low, p.shape.p[k])
  for (const p of parts) p.shape.place([0, -low - sink, 0])
  return s
}

/** Where a ray from outside, aimed at `centre` from `dir` (out from it), meets a shape: the point and its outward normal. */
export function onSurface(s: Shape, centre: V3, dir: V3, far = 4): { point: V3; normal: V3 } | null {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1
  const origin: V3 = [centre[0] + (dir[0] / l) * far, centre[1] + (dir[1] / l) * far, centre[2] + (dir[2] / l) * far]
  const hit = s.raycast(origin, [-dir[0], -dir[1], -dir[2]])
  return hit ? { point: hit.point, normal: hit.normal } : null
}

/** A box along x, from x0 to x1: half-sizes hz (across, z) and hy (up), soft edges, closed ends. */
export function beam(x0: number, x1: number, y: number, z: number, hz: number, hy: number, soft = 6, seg = 8): Shape {
  return loft(
    [
      { c: [x0, y, z], rx: hz, ry: hy },
      { c: [x1, y, z], rx: hz, ry: hy },
    ],
    { seg, steps: 1, up: [0, 1, 0], shape: (a) => squircle(a, soft), caps: [true, true] },
  )
}

/** A soft square pyramid (a lamp's roof, a post's cap): its base half-width `half` at y0, its tip at y1 (`seg` 8 for a
 *  small one: its corners on the diagonals all the same). */
export function pyramid(half: number, y0: number, y1: number, rim = 0.02, seg = 16): Shape {
  return lathe(
    [
      [0, y0],
      [half, y0],
      [half, y0 + rim],
      [half * 0.12, y1 - (y1 - y0) * 0.08],
      [0, y1],
    ],
    { seg, steps: 1, shape: (a) => squircle(a, 6) },
  )
}

/** A flower's head: a shallow dome of petals (`petal`) round a centre (`eye`), facing up, its foot a centimetre under. */
export function flowerHead(r: number, petal: V3, eye: V3): Shape {
  return lathe(
    [
      [0, -0.012],
      [r, 0.004],
      [r * 0.72, 0.016],
      [0, 0.02],
    ],
    { seg: 6, steps: 1 },
  )
    .paint(() => petal, 0)
    .pattern((x, _y, z) => smoothstep(r * 0.62, r * 0.4, Math.hypot(x, z)), eye)
}

export const FLOWER_COLOURS: [V3, V3][] = [
  [rgb(0xf3c53a), rgb(0x9a5a1e)], // yellow, a brown eye
  [rgb(0x8c5cc8), rgb(0xf0d060)], // violet
  [rgb(0xf5f1e6), rgb(0xf0c030)], // white, a yellow eye
  [rgb(0xee7aa6), rgb(0xf6e08a)], // pink
  [rgb(0xf08a3a), rgb(0x7a3a18)], // orange
]

export const FLAME_CORE = rgb(0xffd25e)
export const FLAME = rgb(0xff8a1e)
export const FLAME_TIP = rgb(0xe8431a)

/** A flame, `h` tall and `r` at its widest, its foot at the origin: a teardrop with three soft lobes that turn as it
 *  rises, its tip leaning over; pale yellow at its foot, orange, red at its tip. Closed at both ends. */
export function flame(h: number, r: number, seed: number, seg = 6, steps = 1): Shape {
  return lathe(
    [
      [0, 0],
      [r * 0.72, h * 0.07],
      [r, h * 0.24],
      [r * 0.86, h * 0.44],
      [r * 0.5, h * 0.66],
      [r * 0.2, h * 0.87],
      [0, h],
    ],
    { seg, steps, shape: (a, t) => 1 + 0.12 * Math.sin(a * 3 + seed + t * 4) },
  )
    .paint((_x, y) => {
      const t = y / h
      return t < 0.4 ? mix(FLAME_CORE, FLAME, smoothstep(0.05, 0.4, t)) : mix(FLAME, FLAME_TIP, smoothstep(0.4, 0.95, t))
    }, 0)
    .warp((x, y, z) => {
      const t = y / h
      const lean = 0.5 * r * t * t
      return [x + lean * Math.cos(seed * 2.3) + 0.12 * r * Math.sin(t * 6 + seed), y, z + lean * Math.sin(seed * 2.3)]
    })
}

/** Flower heads over a mound of leaves: each looked for straight down onto it and set a centimetre in. */
export function headsOn(mound: Shape, spots: [number, number][], size: number, seed: number): Shape {
  const r = random(seed)
  const heads: Shape[] = []
  spots.forEach(([x, z], k) => {
    const hit = mound.raycast([x, 3, z], [0, -1, 0])
    if (!hit) return
    const [petal, eye] = FLOWER_COLOURS[k % FLOWER_COLOURS.length]
    heads.push(facing(flowerHead(size * (0.85 + 0.3 * r()), petal, eye), [hit.point[0], hit.point[1] + 0.004, hit.point[2]], [hit.normal[0] * 0.5, 1, hit.normal[2] * 0.5], r() * 6))
  })
  return merge(...heads)
}
