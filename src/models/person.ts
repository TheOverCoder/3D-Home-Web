import { BufferAttribute, Color, Group, InstancedMesh, Matrix4, Object3D, type BufferGeometry } from 'three'
import { giveSimpler } from '../lib/sculpt/lod'
import {
  blob,
  ellipsoid,
  fbm3,
  lathe,
  loft,
  merge,
  Parts,
  rgb,
  sculptMaterial,
  Shape,
  shadowPart,
  smoothstep,
  squircle,
  tube,
  withColor2,
  type PartDef,
  type SculptMaterialOptions,
  type V3,
} from '../lib/sculpt'

// A person, in the proportions of the player's own body (1 m of "height" units: the rig scales them to each
// person's height). Each part is built round the joint it hangs from — hips, shoulder, elbow, hip joint, knee,
// neck — and takes its colour from the person through the tint mask: shirts, trousers, skin and hair are painted
// white and coloured per person, so a crowd shares one set of geometry; a hat (the straw hat's band, a cap, a
// beanie) takes the person's hat colour the same way, and the irises the head's second colour, the eyes'. Brows,
// mouth, shoes, the straw and the basket keep their own colours.

/** Where the joints are, in the rig's units (the hips are at 0.885 above the ground, the rest relative to them). */
export const PERSON = {
  hipsY: 0.885,
  hipX: 0.09,
  kneeY: -0.42,
  shoulder: [0.215, 0.5] as [number, number],
  elbowY: -0.29,
  headY: 0.768,
  /** where the head turns, under the head's middle: the foot of its neck, where the neck comes out of the shoulders */
  neckY: -0.19,
}

/** the eyes' colour when a look has none of its own (as every person had before looks had eyes) */
export const EYES = '#1b1714'
const PUPIL = rgb(0x0e0b0a)
const WHITE = rgb(0xf2eee8)
// (shades of the skin they are on: they take its colour)
const BROW: V3 = [0.3, 0.23, 0.2]
const LIP_UP: V3 = [0.8, 0.5, 0.47]
const LIP_LOW: V3 = [0.93, 0.6, 0.56]
const LIP_ROSE: V3 = [0.8, 0.4, 0.4]
const LIP_ROSY: V3 = [0.92, 0.5, 0.49]
const LIP_LINE: V3 = [0.42, 0.24, 0.22]
const SHOE = rgb(0x3a302b)
const SOLE = rgb(0xb9b0a2)
const LACE = rgb(0xd8d0c2)
const STRAW = rgb(0xd9c18a)
const STRAW_DARK = rgb(0xb89a5c)
const TIE = rgb(0x7a2635)
const WICKER = rgb(0xb88a52)
const WICKER_DARK = rgb(0x8a6236)

/** A vertical loft (rings along y, ry front to back). */
const column = (rings: [number, number, number, number?][], o: { seg?: number; steps?: number; round?: [number, number]; shape?: (a: number, t: number) => number; caps?: [boolean, boolean] } = {}) =>
  loft(
    rings.map(([y, rx, ry, z]) => ({ c: [0, y, z ?? 0] as V3, rx, ry })),
    { seg: o.seg ?? 8, steps: o.steps ?? 1, up: [0, 0, 1], round: o.round, shape: o.shape, caps: o.caps },
  )

/** A value given at a few places along a line, smooth in between (and flat beyond the ends). */
const along = (keys: [number, number][]) => (x: number) => {
  const n = keys.length
  if (x <= keys[0][0]) return keys[0][1]
  if (x >= keys[n - 1][0]) return keys[n - 1][1]
  let k = 0
  while (x > keys[k + 1][0]) k++
  const [x0, y0] = keys[k]
  const [x1, y1] = keys[k + 1]
  // the slope at each key: between its neighbours, none at the ends (Hermite)
  const slope = (j: number) => (j <= 0 || j >= n - 1 ? 0 : (keys[j + 1][1] - keys[j - 1][1]) / (keys[j + 1][0] - keys[j - 1][0]))
  const h = x1 - x0
  const t = (x - x0) / h
  const t2 = t * t
  const t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * slope(k) + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * slope(k + 1)
}
/** A soft bump: 1 at its middle, nothing a little over its width away. */
const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2)

/** A closed skin over a grid: `columns` round the vertical axis (angles, 0 in front), `rows` from the bottom up, each
 *  end closing at a point of its own. */
function skin(columns: number[], rows: number, at: (angle: number, row: number) => V3, bottom: V3, top: V3): Shape {
  const s = new Shape()
  const n = columns.length
  for (let r = 0; r < rows; r++) for (const a of columns) s.vertex(...at(a, r))
  const low = s.vertex(...bottom)
  const high = s.vertex(...top)
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n
    s.tri(low, k1, k)
    for (let r = 0; r < rows - 1; r++) {
      const [a, b, c, d] = [r * n + k, r * n + k1, (r + 1) * n + k, (r + 1) * n + k1]
      s.tri(a, b, c)
      s.tri(b, d, c)
    }
    s.tri((rows - 1) * n + k, (rows - 1) * n + k1, high)
  }
  return s
}

/** Hips: the seat of the trousers, up to the waist (under the shirt). */
function pelvis(): Shape {
  return column(
    [
      [-0.055, 0.115, 0.085],
      [-0.03, 0.148, 0.104, -0.004],
      [0.04, 0.142, 0.1, -0.004],
      [0.1, 0.12, 0.085],
    ],
    { seg: 14, round: [0.02, 0], shape: (a) => squircle(a, 2.3) },
  ).shade(() => 0.94)
}

/** The shirt's body: a waist, a chest, and shoulders that slope up to the neck. */
const BODY: Parameters<typeof column>[0] = [
  [-0.05, 0.194, 0.137, -0.002],
  [0.04, 0.179, 0.125, -0.001],
  [0.13, 0.16, 0.107, 0.001],
  [0.24, 0.161, 0.106, 0.004],
  [0.36, 0.179, 0.116, 0.006],
  [0.44, 0.201, 0.114, 0.0],
  [0.495, 0.219, 0.101, -0.005],
  [0.53, 0.207, 0.091, -0.009],
  [0.562, 0.152, 0.081, -0.011],
  [0.588, 0.1, 0.072, -0.01],
  [0.606, 0.071, 0.064, -0.008],
]

function shirtBody(few = false): Shape {
  return column(BODY, {
    seg: 16,
    steps: few ? 1 : undefined,
    round: [0.012, 0.02],
    // a flatter back than chest, and a chest a little fuller
    shape: (a, t) => squircle(a, 2.3 + 0.5 * t) * (1 + 0.05 * Math.max(0, Math.sin(a)) * Math.sin(Math.PI * t) - 0.04 * Math.max(0, -Math.sin(a))),
  })
}

/** The shirt: its body, a collar that stands round the neck and falls to two points in front, the strip its buttons are
 *  on, and the buttons. */
function torso(fine: boolean): Shape {
  const body = shirtBody(!fine)
    // the cloth falls in soft folds from the chest to the hem, deeper at the sides
    .displace((x, y, z) => 0.0035 * Math.sin(Math.atan2(x, z) * 7 + y * 9) * smoothstep(0.34, 0.08, y) * smoothstep(0.03, 0.07, Math.abs(x)))
    .shade((x, y, z) => (0.84 + 0.16 * smoothstep(0.0, 0.3, y)) * (1 - 0.1 * smoothstep(0.34, 0.1, y) * Math.max(0, Math.sin(Math.atan2(x, z) * 7 + y * 9 + Math.PI))))
  const front = (y: number, out: number): V3 => {
    const hit = body.raycast([0, y, 0.4], [0, 0, -1])
    return [0, y, (hit ? hit.point[2] : 0.1) + out]
  }
  const strip = loft(
    [-0.046, 0.04, 0.13, 0.24, 0.36, 0.44, 0.5, 0.532, 0.555].map((y) => ({ c: front(y, -0.001), rx: 0.013, ry: 0.004 })),
    { seg: fine ? 6 : 4, steps: 1, up: [0, 0, 1], shape: (a) => squircle(a, 4), caps: [true, true] },
  ).shade(() => 0.93)
  const buttons = !fine ? [] : [0.03, 0.15, 0.27, 0.39, 0.5].map((y) => ellipsoid(0.0062, 0.0062, 0.0025, 6, 2).place(front(y, 0.003)).fill([0.62, 0.6, 0.57], 1))
  // the collar, from one point round the back to the other: higher behind, its two ends longer and lower
  const collar = loft(
    Array.from({ length: fine ? 13 : 9 }, (_, i) => {
      const k = fine ? i : i * 1.5
      const a = 0.3 + (k / 12) * (Math.PI * 2 - 0.6)
      const ends = Math.abs(k / 6 - 1) ** 3
      return { c: [Math.sin(a) * (0.07 + 0.006 * ends), 0.606 - 0.03 * ends, -0.006 + Math.cos(a) * (0.066 + 0.012 * ends)] as V3, rx: 0.0065, ry: 0.02 + 0.008 * ends }
    }),
    { seg: fine ? 6 : 4, steps: 1, caps: [true, true] },
  ).shade((_x, y) => 0.88 + 0.12 * smoothstep(0.575, 0.615, y))
  return merge(body, strip, collar, ...buttons)
}

/** The sleeve: shoulder (at the origin) to the elbow, its hem turned up. */
function upperArm(): Shape {
  return column(
    [
      [0.012, 0.03, 0.044],
      [-0.012, 0.049, 0.06],
      [-0.055, 0.058, 0.064],
      [-0.15, 0.053, 0.056],
      [-0.238, 0.052, 0.054],
      [-0.244, 0.055, 0.057],
      [-0.282, 0.055, 0.057],
    ],
    // closed at the elbow round the arm: the forearm comes out of it in every pose
    { seg: 12, round: [0.014, 0.03] },
  )
    .shade((_x, y) => 0.88 + 0.12 * smoothstep(-0.25, 0, y))
    .pattern((_x, y) => 0.5 + (0.006 - Math.abs(y + 0.239)) * 90, [0.72, 0.72, 0.72])
}

/** Where the wrist is under the elbow; the palm is this long, and the fingers go on from it. */
export const WRIST = -0.222
const PALM = 0.076
/** The fingers from the one by the thumb to the little one: where across the palm, how long and how thick, and how much
 *  further than the first each closes. */
const FINGERS = [
  { x: 0.0305, long: 0.068, r: 0.0096, more: 0.9, down: 0.002 },
  { x: 0.0105, long: 0.076, r: 0.01, more: 1, down: -0.002 },
  { x: -0.0098, long: 0.071, r: 0.0095, more: 1.12, down: 0 },
  { x: -0.0285, long: 0.055, r: 0.0082, more: 1.28, down: 0.006 },
]

/** A hand, from its wrist (at the origin) down: the palm towards −z, the thumb on the `side` away from +x (the left
 *  hand's at −x). `curl` closes the fingers: 0.3 hanging at rest, 1.25 round a handle. */
function hand(side: 1 | -1, curl: number, fine: boolean): Shape {
  const palm = loft(
    [
      { c: [0, 0.02, 0], rx: 0.0215, ry: 0.0205 },
      { c: [-side * 0.001, -0.016, 0], rx: 0.0325, ry: 0.021 },
      { c: [-side * 0.001, -0.048, 0.001], rx: 0.0405, ry: 0.0185 },
      { c: [0, -PALM, 0.002], rx: 0.0405, ry: 0.0145 },
    ],
    { seg: fine ? 10 : 6, steps: 1, up: [0, 0, 1], round: [0, 0.01], shape: (a) => squircle(a, 2.5) },
  ).shade((_x, y) => 0.98 - 0.08 * smoothstep(-0.05, -0.08, y))
  const parts = [palm]
  for (const f of FINGERS) {
    // three bones, each turned a little further towards the palm than the last
    const bones = [0.44, 0.31, 0.25]
    const points: V3[] = [[-side * f.x, -PALM + 0.012 - f.down, 0.002]]
    let turn = 0
    bones.forEach((b, k) => {
      turn += curl * f.more * [0.75, 1.05, 0.8][k]
      const [px, py, pz] = points[points.length - 1]
      const long = f.long * b + (k === 0 ? 0.012 : 0)
      points.push([px - side * f.x * 0.06, py - Math.cos(turn) * long, pz - Math.sin(turn) * long])
    })
    parts.push(
      tube(points, [f.r, f.r * 1.02, f.r * 0.95, f.r * 0.8], { seg: fine ? 6 : 4, steps: 1, round: [0, f.r * 0.8] })
        // the knuckles a little redder, the hollows between the fingers darker
        .shade((_x, y) => 1 - 0.14 * smoothstep(-PALM - 0.012, -PALM + 0.006, y)),
    )
  }
  const t = Math.min(1, curl)
  parts.push(
    tube(
      [
        [-side * 0.02, -0.014, -0.004],
        [-side * 0.041, -0.037, -0.008 - 0.006 * t],
        [-side * (0.05 - 0.012 * t), -0.063, -0.014 - 0.016 * t],
        [-side * (0.05 - 0.026 * t), -0.085, -0.018 - 0.02 * t],
      ],
      [0.015, 0.0135, 0.0108, 0.009],
      { seg: fine ? 6 : 4, steps: 1, round: [0, 0.0075] },
    ),
  )
  return merge(...parts)
}

/** How far a hand at rest is turned in from the palm facing back: a natural arm's thumb is half in front. */
const REST = 0.95
/** Where the basket's handle runs through the hand that holds it, and the basket under it. */
const HANDLE = { y: WRIST - PALM - 0.016, z: -0.024 }

/** The basket as it is told by across the yard: its sides, its floor and its handle. */
function plainWicker(): Shape {
  const top = HANDLE.y - 0.09
  const body = lathe(
    [
      [0.0, top - 0.133],
      [0.095, top - 0.133],
      [0.139, top + 0.002],
      [0.0, top - 0.11],
    ],
    { seg: 8, steps: 1 },
  ).paint((_x, y) => (y > top - 0.03 ? WICKER_DARK : WICKER), 0)
  const handle = tube(
    [0, 0.25, 0.75, 1].map((k) => [Math.cos(k * Math.PI) * 0.127, top + Math.min(1, Math.sin(k * Math.PI) * 1.3) * 0.09, 0] as V3),
    0.01,
    { seg: 3, steps: 1 },
  ).fill(WICKER, 0)
  return merge(body, handle)
}

/** A wicker basket hanging from the hand: woven sides, a rim and a handle through the hand; in as many lines
 *  as whoever stands beside it (0), two or three steps off (1) or down the line (2) can tell. */
function wicker(far: 0 | 1 | 2): Shape {
  const top = HANDLE.y - 0.09
  const body = lathe(
    [
      [0.085, top - 0.135],
      [0.1, top - 0.13],
      [0.115, top - 0.075],
      [0.122, top - 0.015],
      [0.13, top],
      // over the rim and down the inside to its floor
      [0.118, top - 0.003],
      [0.106, top - 0.075],
      [0.09, top - 0.12],
      [0.0, top - 0.12],
    ],
    { seg: far < 2 ? 12 : 8, steps: far ? 1 : 2, caps: [true, false] },
  )
  // woven bands round the sides
  body.paint(() => WICKER, 0).pattern((_x, y) => 0.5 + 0.6 * Math.sin(y * 130), WICKER_DARK)
  const round = [16, 12, 8][far]
  const rim = tube(
    Array.from({ length: round + 1 }, (_, k) => {
      const a = (k / round) * Math.PI * 2
      return [Math.cos(a) * 0.13, top, Math.sin(a) * 0.13] as V3
    }),
    0.012,
    // round on itself: its two ends meet, each closed
    { seg: far ? 3 : 4, steps: 1, caps: [true, true] },
  ).fill(WICKER_DARK, 0)
  const bow = [8, 7, 4][far]
  const handle = tube(
    Array.from({ length: bow + 1 }, (_, k) => {
      const a = (k / bow) * Math.PI
      return [Math.cos(a) * 0.125, top + Math.min(1, Math.sin(a) * 1.12) * 0.09, 0] as V3
    }),
    0.009,
    { seg: [5, 4, 3][far], steps: 1 },
  ).fill(WICKER, 0)
  return merge(body, rim, handle)
}

/** Forearm and hand, from the elbow (at the origin); `side` 1 is the left arm (+x), −1 the right. */
function forearm(side: 1 | -1, basket: boolean, fine: boolean): Shape {
  const arm = column(
    [
      [0.02, 0.043, 0.043],
      [-0.06, 0.0435, 0.045, 0.001],
      [-0.14, 0.036, 0.037],
      [-0.2, 0.0275, 0.027],
      [WRIST - 0.006, 0.0268, 0.0262],
    ],
    { seg: fine ? 10 : 7, steps: fine ? undefined : 1, round: [0, 0.018] },
  ).shade((_x, y) => 0.92 + 0.08 * smoothstep(-0.25, 0, y))
  const parts: Shape[] = [arm, hand(side, basket ? 1.35 : 0.3, fine).place([0, WRIST, 0], [0, basket ? 0 : side * REST, 0])]
  if (basket) {
    parts.push(wicker(fine ? 0 : 1).place([0, 0, HANDLE.z]))
  }
  return merge(...parts)
}

/** The thigh, from the hip joint (at the origin) to the knee; `closed`: its ends closed too (seated, the hip and the
 *  knee bend far enough to bring them out of the pelvis and the shin). */
function thigh(closed = false): Shape {
  return column(
    [
      [0.04, 0.05, 0.078],
      [-0.04, 0.073, 0.09, 0.0],
      [-0.12, 0.079, 0.088, 0.002],
      [-0.24, 0.07, 0.074, 0.002],
      [-0.4, 0.0585, 0.0615],
      [-0.45, 0.049, 0.052],
    ],
    { seg: 10, steps: 1, round: closed ? [0.05, 0.05] : undefined },
  ).shade((_x, y) => 0.9 + 0.1 * smoothstep(-0.36, 0, y))
}

/** A shoe, its sole on the ground at −0.465 under the knee: a rounded toe, a heel, laces over the tongue, and a sole of
 *  its own that runs all round. */
function shoe(fine: boolean): Shape {
  const upper = loft(
    [
      { c: [0, -0.421, -0.062], rx: 0.03, ry: 0.032 },
      { c: [0, -0.413, -0.04], rx: 0.0395, ry: 0.043 },
      { c: [0, -0.412, 0.005], rx: 0.0415, ry: 0.046 },
      { c: [0, -0.425, 0.055], rx: 0.0435, ry: 0.034 },
      { c: [0, -0.436, 0.105], rx: 0.047, ry: 0.025 },
      { c: [0, -0.4405, 0.145], rx: 0.0425, ry: 0.021 },
    ],
    // flat underneath, where it stands on the sole
    { seg: fine ? 12 : 8, steps: 1, round: [0.012, 0.028], shape: (a) => (Math.sin(a) < 0 ? squircle(a, 2.8) : 1) },
  )
    .warp((x, y, z) => [x, Math.max(y, -0.453), z])
    .paint(() => SHOE, 0)
    .shade((_x, y, z) => 0.85 + 0.35 * smoothstep(-0.45, -0.4, y) * smoothstep(0.0, 0.1, z))
  const sole = loft(
    [
      { c: [0, -0.4575, -0.06], rx: 0.031, ry: 0.0075 },
      { c: [0, -0.4575, -0.036], rx: 0.0405, ry: 0.0075 },
      { c: [0, -0.4575, 0.02], rx: 0.0415, ry: 0.0075 },
      { c: [0, -0.4575, 0.1], rx: 0.0495, ry: 0.0075 },
      { c: [0, -0.4575, 0.143], rx: 0.0445, ry: 0.0075 },
    ],
    { seg: 8, steps: 1, round: [0.018, 0.033], shape: (a) => squircle(a, 5) },
  ).fill(SOLE, 0)
  const laces = !fine
    ? []
    : [0.036, 0.058, 0.08].map((z) => {
        const over = (x: number): V3 => {
          const hit = upper.raycast([x, 0, z], [0, -1, 0])
          return [x, (hit ? hit.point[1] : -0.39) + 0.0005, z - Math.abs(x) * 0.25]
        }
        return tube([over(-0.021), over(0), over(0.021)], 0.0036, { seg: 4, steps: 1, round: [0.003, 0.003] }).fill(LACE, 0)
      })
  return merge(upper, sole, ...laces)
}

/** Shin and shoe: knee (at the origin) to the ground at −0.465 (`closed`: the knee's end rounded off, for a bent
 *  knee). */
function shin(closed = false, fine = true): Shape {
  const leg = column(
    [
      [0.03, 0.049, 0.052],
      [-0.015, 0.0575, 0.0605],
      [-0.12, 0.056, 0.065, -0.008],
      [-0.26, 0.049, 0.054, -0.004],
      [-0.345, 0.05, 0.053, -0.004],
      [-0.362, 0.054, 0.058, -0.002],
      [-0.4, 0.056, 0.062, 0],
      // (the last ring is inside the shoe: the leg goes into it)
      [-0.408, 0.034, 0.038, -0.01],
    ],
    { seg: fine ? 10 : 8, steps: fine ? undefined : 1, round: closed ? [0.05, 0] : undefined },
  )
    .shade((_x, y) => 0.8 + 0.1 * smoothstep(-0.4, -0.1, y))
    // the hem's stitched edge
    .pattern((_x, y) => 0.5 + (0.004 - Math.abs(y + 0.378)) * 120, [0.7, 0.7, 0.7])
  return merge(leg, shoe(fine))
}

// ── the head: one skin with the brow, the nose, the cheeks and the chin in it ──

/** The head's own outline by height: how wide, how deep, and where its middle is (front to back). */
const HEAD_WIDE = along([
  [-0.119, 0.026],
  [-0.108, 0.044],
  [-0.09, 0.0585],
  [-0.065, 0.0715],
  [-0.035, 0.0815],
  [0.0, 0.0885],
  [0.035, 0.093],
  [0.07, 0.092],
  [0.1, 0.0835],
  [0.125, 0.068],
  [0.143, 0.047],
  [0.153, 0.026],
  [0.157, 0.012],
])
const HEAD_DEEP = along([
  [-0.119, 0.03],
  [-0.108, 0.048],
  [-0.09, 0.065],
  [-0.065, 0.081],
  [-0.035, 0.092],
  [0.0, 0.102],
  [0.035, 0.107],
  [0.07, 0.106],
  [0.1, 0.096],
  [0.125, 0.078],
  [0.143, 0.054],
  [0.153, 0.03],
  [0.157, 0.014],
])
const HEAD_MIDDLE = along([
  [-0.119, 0.05],
  [-0.108, 0.04],
  [-0.09, 0.027],
  [-0.065, 0.014],
  [-0.035, 0.005],
  [0.0, -0.001],
  [0.03, -0.004],
  [0.07, -0.008],
  [0.152, -0.014],
])
/** The top of the head. */
const CROWN: V3 = [0, 0.1585, -0.014]

/** A point on the head without its features, `out` over it: `a` round it from the front (towards +x), at height `y`. */
function onHead(a: number, y: number, out = 0): V3 {
  const c = Math.cos(a)
  // the face is a little flatter than an ellipse
  const flat = 1 - 0.045 * Math.max(0, c) ** 5
  return [Math.sin(a) * (HEAD_WIDE(y) + out), y, HEAD_MIDDLE(y) + c * (HEAD_DEEP(y) * flat + out)]
}

/** The angles round the head its skin has a line at: close together over the face, where its features are. */
const ROUND = [0.085, 0.17, 0.265, 0.37, 0.49, 0.64, 0.83, 1.07, 1.36, 1.72, 2.15, 2.64]
const COLUMNS = [0, ...ROUND, Math.PI, ...ROUND.map((a) => Math.PI * 2 - a).reverse()]
/** …and the heights. */
const ROWS = [-0.119, -0.11, -0.098, -0.085, -0.071, -0.058, -0.047, -0.0385, -0.031, -0.0235, -0.014, -0.003, 0.008, 0.019, 0.031, 0.044, 0.06, 0.08, 0.103, 0.125, 0.142, 0.153]
/** The same, fewer: the head seen from a few steps off. */
const ROUND_FEW = [0.12, 0.27, 0.45, 0.72, 1.05, 1.4, 1.8, 2.25, 2.7]
const COLUMNS_FEW = [0, ...ROUND_FEW, Math.PI, ...ROUND_FEW.map((a) => Math.PI * 2 - a).reverse()]
const ROWS_FEW = [-0.119, -0.104, -0.085, -0.062, -0.0385, -0.0235, -0.003, 0.016, 0.04, 0.075, 0.108, 0.135, 0.153]

/** How far the nose stands out of the face, down its bridge to its tip. */
const NOSE = along([
  [-0.041, 0],
  [-0.0335, 0.0125],
  [-0.0245, 0.0215],
  [-0.014, 0.0178],
  [0.004, 0.0105],
  [0.022, 0.0052],
  [0.04, 0],
])
/** What the face's features add to the head in front (z), at a place on it; `soft`: a woman's, a smaller nose and no ridge
 *  over the eyes. */
const features = (x: number, y: number, soft = false) => {
  const w = 0.0085 + 0.005 * smoothstep(0.01, -0.028, y)
  const mirrored = Math.abs(x)
  return (
    (soft ? 0.84 : 1) * NOSE(y) * Math.exp(-((x / (soft ? w * 0.9 : w)) ** 2)) +
    0.0075 * bump(mirrored, y, 0.0125, -0.0295, 0.0055, 0.0065) + // the nostrils' wings
    -0.0105 * bump(mirrored, y, 0.034, 0.012, 0.0165, 0.0125) + // the eyes' sockets
    (soft ? 0.0012 : 0.0035) * bump(mirrored, y, 0.032, 0.037, 0.022, 0.009) + // the brow
    0.0065 * bump(mirrored, y, 0.043, -0.026, 0.021, 0.018) + // the cheeks
    0.0045 * bump(x, y, 0, -0.058, 0.026, 0.016) + // round the mouth
    -0.0035 * bump(x, y, 0, -0.0805, 0.017, 0.006) + // the dip under the lower lip
    0.005 * bump(x, y, 0, -0.1, 0.016, 0.012) // the chin
  )
}

/** The face's outline: a woman's narrows more to a smaller chin. */
const faceAt = (a: number, y: number, soft: boolean): V3 => {
  const [x, y0, z] = onHead(a, y)
  return [soft ? x * (1 - 0.13 * smoothstep(-0.012, -0.105, y)) : x, y0, z]
}

const LASHES = rgb(0x1f1613)

/** The head and neck, round the head joint. `eyes` is the irises' mask for the head's second colour (the eyes' own, per
 *  person): 1 on their vertices, 0 elsewhere. The brows and the lips are shades of the person's own skin. `soft`: a
 *  woman's — a slimmer neck and jaw, a smaller nose, finer brows, longer lashes and fuller lips. */
function head(fine: boolean, soft = false): { shape: Shape; eyes: number[] } {
  const neck = column(
    [
      [-0.215, 0.066, 0.062, -0.006],
      [-0.18, soft ? 0.05 : 0.055, soft ? 0.051 : 0.055, -0.006],
      [-0.1, soft ? 0.044 : 0.05, soft ? 0.047 : 0.052, -0.006],
      [-0.045, soft ? 0.047 : 0.052, soft ? 0.051 : 0.055, -0.01],
    ],
    { seg: fine ? 12 : 9, steps: 1, round: [0.015, 0] },
  ).shade((_x, y, z) => 0.92 - 0.16 * smoothstep(-0.16, -0.1, y) * smoothstep(-0.02, 0.04, z))
  const columns = fine ? COLUMNS : COLUMNS_FEW
  const rows = fine ? ROWS : ROWS_FEW
  const skull = skin(
    columns,
    rows.length,
    (a, r) => {
      const y0 = rows[r]
      const [x, , z] = faceAt(a, y0, soft)
      // the jaw rises from the chin to under the ears
      const y = y0 + Math.max(0, -0.045 - y0) * 0.85 * smoothstep(0.045, -0.02, z)
      const front = smoothstep(0.02, 0.06, z)
      return [x, y, z + features(x, y0, soft) * front]
    },
    [0, -0.1, 0.022],
    CROWN,
  )
  skull
    .shade((_x, y, z) => 0.95 + 0.05 * smoothstep(-0.02, 0.08, z) - 0.1 * smoothstep(-0.075, -0.12, y))
    // a warmer nose, cheeks and chin; darker in the eyes' corners
    .blend([1, 0.8, 0.76], (x, y, z) => (z > 0.04 ? 0.5 * bump(Math.abs(x), y, 0.05, -0.022, 0.02, 0.016) + 0.35 * bump(x, y, 0, -0.026, 0.014, 0.01) : 0))
    .shade((x, y, z) => (z > 0.04 ? 1 - 0.13 * bump(Math.abs(x), y, 0.032, 0.014, 0.017, 0.012) : 1))
  // eyes, brows and lips sit on the face: where a ray from in front meets the skin, set a little into it — so they hold
  // on to it whatever shape the head has
  const onFace = (x: number, y: number, into: number): V3 => {
    const hit = skull.raycast([x, y, 0.4], [0, 0, -1])
    return [x, y, (hit ? hit.point[2] : 0.1) - into]
  }
  const parts: Shape[] = [neck, skull]
  const irises: Shape[] = []
  const EYE = { x: 0.034, y: 0.012 }
  const eyeZ = onFace(EYE.x, EYE.y, 0)[2]
  for (const sx of [-1, 1]) {
    // the eye: a white in the socket, turned out a little as the face turns, and the iris on it — painted white, it takes
    // the person's eye colour (the head's second colour), with a dark pupil in its middle and a point of light
    const turn = sx * 0.2
    const eye = (s: Shape, x: number, y: number, z: number) => s.place([x, y, z]).place([sx * EYE.x, EYE.y, eyeZ - 0.0045], [0, turn, 0])
    parts.push(eye(ellipsoid(0.0165, 0.0112, 0.0092, fine ? 10 : 8, fine ? 6 : 4), 0, 0, 0).paint((_x, y) => (y > EYE.y + 0.0045 ? [0.66, 0.62, 0.6] : WHITE), 0))
    const iris = eye(
      ellipsoid(0.0085, 0.0088, 0.0035, fine ? 10 : 8, 4)
        .fill([1, 1, 1], 0)
        .pattern((x, y) => 0.5 + (0.0039 - Math.hypot(x, y)) * 420, PUPIL),
      -sx * 0.0012,
      -0.0002,
      0.0068,
    )
    irises.push(iris)
    parts.push(iris)
    if (fine) parts.push(eye(ellipsoid(0.0017, 0.0017, 0.0012, 5, 2), -sx * 0.0012 - 0.0026, 0.0032, 0.0099).fill([1, 1, 1], 0))
    // the lids: the upper one's edge dark with lashes, both closing at the corners
    const lid = (ys: number[], out: number, r: number[]) =>
      tube(
        ys.map((y, k) => {
          const x = -0.0172 + (0.0344 * k) / (ys.length - 1)
          return [x, y, out + 0.0088 * Math.sqrt(Math.max(0, 1 - (x / 0.018) ** 2 - (y / 0.0145) ** 2))] as V3
        }),
        r,
        { seg: fine ? 6 : 4, steps: 1, ...(fine ? { round: [0.002, 0.002] as [number, number] } : {}) },
      )
    const up = sx > 0 ? [0.0002, 0.0074, 0.0099, 0.0088, 0.0016] : [0.0016, 0.0088, 0.0099, 0.0074, 0.0002]
    if (fine)
      parts.push(
        eye(
          lid(
            up.map((y) => y + 0.0022),
            0.0002,
            [0.002, 0.0036, 0.004, 0.0037, 0.002],
          ),
          0,
          0,
          0,
        ).shade(() => 0.9),
      )
    // (a woman's lashes: thicker, and swept out past the eye's outer corner)
    const lash = soft ? (sx > 0 ? [0.0008, 0.0016, 0.0021, 0.0026, 0.0016] : [0.0016, 0.0026, 0.0021, 0.0016, 0.0008]) : [0.0009, 0.0014, 0.0016, 0.0016, 0.0011]
    const swept = soft ? up.map((y, k) => y + (k === (sx > 0 ? 4 : 0) ? 0.0026 : 0)) : up
    parts.push(eye(lid(swept, 0.0014, lash), 0, 0, 0).fill(LASHES, 0))
    if (fine) parts.push(eye(lid([-0.001, -0.0078, -0.01, -0.0082, -0.0006], -0.0006, [0.0015, 0.0024, 0.0026, 0.0024, 0.0015]), 0, 0, 0).shade(() => 0.93))
    // the brow: a flat stroke, thick by the nose and thinning outwards
    const brow = [0.0145, 0.026, 0.038, 0.049, 0.057]
    parts.push(
      loft(
        brow.map((x, k) => ({
          c: onFace(sx * x, (soft ? 0.039 : 0.037) + [0, 0.0025, 0.0045, 0.0032, -0.0015][k], 0.0002),
          rx: [0.0028, 0.0036, 0.0034, 0.0026, 0.0014][k] * (soft ? 0.68 : 1),
          ry: 0.002,
        })),
        { seg: fine ? 6 : 4, steps: 1, up: [0, 0, 1], ...(fine ? { round: [0.003, 0.002] as [number, number] } : {}) },
      ).fill(BROW, 1),
    )
    // the ear: a shell hollowed on its outer side, its lobe narrower
    const ear = ellipsoid(0.0105, 0.031, 0.0195, fine ? 10 : 6, fine ? 7 : 5)
      .warp((x, y, z) => [x - sx * 0.0075 * (sx * x > 0 ? bump(z, y, 0.001, 0.005, 0.01, 0.017) : 0), y, z * (y < 0 ? 1 - 0.45 * Math.min(1, -y / 0.03) : 1)])
      .shade((x, y, z) => 0.97 - 0.3 * (sx * x > 0 ? bump(z, y, 0.001, 0.005, 0.008, 0.014) : 0))
      .blend([1, 0.82, 0.78], () => 0.35)
    parts.push(ear.place([sx * 0.092, 0.002, -0.012], [0, sx * -0.45, sx * -0.12]))
  }
  // the lips: the upper one's bow, the fuller lower one, and the line they meet at
  const lip = (xs: number[], ys: number[], out: number, r: [number, number][]) =>
    loft(
      xs.map((x0, k) => ({ x: x0 * (soft ? 0.92 : 1), k })).map(({ x, k }) => ({ c: onFace(x, ys[k], -out), rx: r[k][0] * (soft ? 1.32 : 1), ry: r[k][1] * (soft ? 1.12 : 1) })),
      { seg: fine ? 6 : 4, steps: 1, up: [0, 0, 1], ...(fine ? { round: [0.002, 0.002] as [number, number] } : {}) },
    )
  const across = [-0.0235, -0.013, -0.005, 0, 0.005, 0.013, 0.0235]
  parts.push(
    lip(across, [-0.0535, -0.0543, -0.0532, -0.0542, -0.0532, -0.0543, -0.0535], -0.0006, [
      [0.0012, 0.0018],
      [0.0028, 0.0032],
      [0.0036, 0.0038],
      [0.0034, 0.0036],
      [0.0036, 0.0038],
      [0.0028, 0.0032],
      [0.0012, 0.0018],
    ]).fill(soft ? LIP_ROSE : LIP_UP, 1),
    lip(across, [-0.0545, -0.0604, -0.0628, -0.0634, -0.0628, -0.0604, -0.0545], -0.0004, [
      [0.0012, 0.0018],
      [0.0032, 0.0036],
      [0.0042, 0.0044],
      [0.0044, 0.0046],
      [0.0042, 0.0044],
      [0.0032, 0.0036],
      [0.0012, 0.0018],
    ]).fill(soft ? LIP_ROSY : LIP_LOW, 1),
    lip(
      across,
      [-0.0525, -0.0568, -0.0578, -0.0583, -0.0578, -0.0568, -0.0525],
      0.0016,
      across.map(() => [0.0009, 0.0014] as [number, number]),
    ).fill(LIP_LINE, 1),
  )
  return { shape: merge(...parts), eyes: parts.flatMap((p) => Array<number>(p.count).fill(irises.includes(p) ? 1 : 0)) }
}

// ── hair: a shell over the head from its own hair-line up to the crown ──

/** The hair-line's height round the head, from the middle of the brow to the nape: over the temples, a sideburn before
 *  the ear, over the ear, and down behind it. */
const SHORT_LINE = along([
  [0, 0.0835],
  [0.45, 0.086],
  [0.8, 0.074],
  [1.05, 0.05],
  [1.22, 0.012],
  [1.4, 0.004],
  [1.52, 0.03],
  [1.8, 0.034],
  [2.0, 0.0],
  [2.35, -0.052],
  [Math.PI, -0.07],
])
/** Hair drawn back (a bun, a ponytail): no sideburn, and the nape bare. */
const BACK_LINE = along([
  [0, 0.0905],
  [0.4, 0.095],
  [0.8, 0.079],
  [1.15, 0.05],
  [1.45, 0.036],
  [1.8, 0.03],
  [2.2, -0.015],
  [2.6, -0.045],
  [Math.PI, -0.05],
])
const HAIR_ROUND = [0.2, 0.4, 0.6, 0.8, 0.98, 1.12, 1.25, 1.38, 1.52, 1.68, 1.85, 2.05, 2.3, 2.55, 2.85]
const HAIR_COLUMNS = [0, ...HAIR_ROUND, Math.PI, ...HAIR_ROUND.map((a) => Math.PI * 2 - a).reverse()]
const HAIR_ROWS = 9
/** Hair seen across the yard: fewer lines round, fewer up. */
const FAR_ROUND = [0.45, 0.9, 1.25, 1.55, 2.0, 2.5]
const FAR_COLUMNS = [0, ...FAR_ROUND, Math.PI, ...FAR_ROUND.map((a) => Math.PI * 2 - a).reverse()]
const FAR_ROWS = 4

/** The hair over the head: from the hair-line, tucked into the scalp there, out to `thick(a, y, up)` (`up`: 0 at the
 *  hair-line, 1 at the crown). */
function hairShell(line: (a: number) => number, thick: (a: number, y: number, up: number) => number, columns = HAIR_COLUMNS, rows = HAIR_ROWS): Shape {
  const side = (a: number) => (a > Math.PI ? Math.PI * 2 - a : a)
  const top = CROWN[1]
  const at = (a: number, r: number): V3 => {
    // (closer together by the edge, where it comes out of the scalp)
    const u = (r / rows) ** 1.2
    const from = line(side(a))
    // (and evenly over the crown, which it nears ever more level)
    const y = from + (top - 0.0025 - from) * Math.sin((u * 0.96 * Math.PI) / 2)
    if (r === 0) return onHead(a, y, -0.003)
    // (over the crown its thickness goes up, not out)
    const t = thick(a, y, u)
    const over = smoothstep(0.1, 0.15, y)
    const [x, , z] = onHead(a, y, t * (1 - 0.35 * over))
    return [x, y + t * 0.8 * over, z]
  }
  const crown: V3 = [0, top + thick(0, top, 1) * 0.8, CROWN[2]]
  return skin(columns, rows, at, [0, 0.05, 0], crown)
}

/** Locks: soft ridges that run from the crown down, for hair combed that way (`n` of them round the head). */
const locks = (a: number, n: number, lean: number, y: number) => Math.sin(a * n + y * lean)

/** Short hair, brushed up and to one side in front. */
function hairShort(plain = false): Shape {
  const thick = (a: number, y: number, up: number) => {
    const front = Math.max(0, Math.cos(a)) ** 2
    return 0.0028 + 0.0095 * smoothstep(0, 0.6, up) + 0.0085 * front * smoothstep(0.02, 0.2, up) * smoothstep(0.95, 0.5, up) * (1 + 0.35 * Math.sin(a + 0.6)) + 0.0014 * locks(a, 11, 60, y)
  }
  return hairShell(SHORT_LINE, thick, plain ? FAR_COLUMNS : undefined, plain ? FAR_ROWS : undefined).shade(
    (x, y, z) => (0.8 + 0.2 * smoothstep(-0.05, 0.13, y)) * (0.93 + 0.07 * locks(Math.atan2(x, z), 11, 60, y)),
  )
}

/** The hair of the drawn-back styles, close to the head. */
const drawnBack = (plain: boolean) =>
  hairShell(BACK_LINE, (a, y, up) => 0.003 + 0.0065 * smoothstep(0, 0.5, up) + 0.0011 * locks(a, 13, 30, y), plain ? FAR_COLUMNS : undefined, plain ? FAR_ROWS : undefined).shade(
    (x, y, z) => (0.82 + 0.18 * smoothstep(-0.05, 0.13, y)) * (0.94 + 0.06 * locks(Math.atan2(x, z), 13, 30, y)),
  )

/** Long hair: parted in the middle, over the ears and down behind the shoulders. */
function hairLong(plain = false): Shape {
  const cap = hairShell(
    (a) => 0.074 + 0.008 * smoothstep(0.1, 0.5, a) - 0.09 * smoothstep(0.75, 1.25, a) - 0.04 * smoothstep(1.4, 2, a),
    (a, y, up) => 0.0075 + 0.007 * smoothstep(0, 0.35, up) - 0.006 * Math.exp(-((Math.sin(a) / 0.12) ** 2)) * Math.max(0, Math.cos(a)) + 0.0014 * locks(a, 13, 20, y),
    plain ? FAR_COLUMNS : undefined,
    plain ? FAR_ROWS : undefined,
  )
  // the fall: from behind the ears, a thick curtain that narrows to its ends
  const fall = column(
    [
      [0.06, 0.092, 0.06, -0.052],
      [-0.01, 0.103, 0.066, -0.05],
      [-0.09, 0.104, 0.052, -0.062],
      [-0.16, 0.099, 0.041, -0.078],
      [-0.22, 0.084, 0.03, -0.086],
      [-0.255, 0.056, 0.018, -0.086],
    ],
    plain ? { seg: 8, steps: 1, caps: [false, true] } : { seg: 22, round: [0, 0.014], shape: (a, t) => 1 + 0.075 * Math.sin(a * 11) * smoothstep(0.1, 0.7, t) },
  )
  return merge(cap, fall).shade((x, y, z) => (0.76 + 0.24 * smoothstep(-0.2, 0.12, y)) * (0.93 + 0.07 * locks(Math.atan2(x, z + 0.05), 13, 20, y)))
}

function hairBun(plain = false): Shape {
  // coiled: a turn of the lock shows round it
  const bun = blob(0.046, plain ? 1 : 2, (x, y, z) => 0.05 * Math.sin(Math.atan2(y, x) * 2 + z * 120)).place([0, 0.112, -0.108], [-0.7, 0, 0], [1, 1, 0.85])
  return merge(
    drawnBack(plain),
    bun.shade((_x, y) => 0.82 + 0.18 * smoothstep(0.07, 0.15, y)),
  )
}

/** Where the curls are: lumps about 3 cm across (0..1). */
const curl = (x: number, y: number, z: number) => fbm3(x * 34, y * 34, z * 34, 11, 2)

/** Curly hair: a fuller crop of curls over the top, back and sides. */
function hairCurly(plain = false): Shape {
  const columns = plain ? FAR_COLUMNS : Array.from({ length: 30 }, (_, k) => (k / 30) * Math.PI * 2)
  const lump = (a: number, y: number) => {
    const [x, , z] = onHead(a, y)
    return curl(x, y, z)
  }
  return (
    hairShell(SHORT_LINE, (a, y, up) => 0.012 + smoothstep(0, 0.2, up) * (0.004 + 0.034 * (lump(a, y) - 0.36)), columns, plain ? 5 : 11)
      // darker between the curls
      .shade((x, y, z) => (0.85 + 0.15 * smoothstep(-0.05, 0.14, y)) * (0.66 + 0.34 * smoothstep(0.34, 0.6, curl(x, y, z))))
  )
}

/** A ponytail: the hair drawn back over the head and tied behind it, the tail hanging down the neck. */
function hairPony(plain = false): Shape {
  const tie: V3 = [0, 0.045, -0.131]
  const tail = tube([[0, 0.05, -0.1], tie, [0, 0.012, -0.16], [0, -0.06, -0.168], [0, -0.135, -0.155], [0, -0.21, -0.13]], [0.024, 0.0155, 0.031, 0.03, 0.022, 0], {
    seg: plain ? 5 : 10,
    steps: 1,
    round: plain ? undefined : [0.012, 0],
    caps: plain ? [true, false] : undefined,
  })
    // the band round it, a darker shade of the hair
    .pattern((_x, y, z) => 0.5 + (0.007 - Math.hypot(y - tie[1], z - tie[2])) * 160, [0.45, 0.45, 0.45])
  return merge(
    drawnBack(plain),
    tail.shade((_x, y) => 0.82 + 0.18 * smoothstep(-0.2, 0.12, y)),
  )
}

/** A straw sun hat: a wide brim, a round crown and a band (painted white: it takes the person's hat colour). */
function hat(): Shape {
  const brim = lathe(
    [
      [0.1, 0.095],
      [0.15, 0.093],
      [0.21, 0.086],
      [0.215, 0.082],
      [0.205, 0.08],
      [0.15, 0.085],
      [0.1, 0.088],
    ],
    { seg: 18, steps: 1 },
  )
  const crown = lathe(
    [
      [0.11, 0.09],
      [0.114, 0.15],
      [0.1, 0.19],
      [0.06, 0.205],
      [0.0, 0.21],
    ],
    { seg: 14, steps: 1 },
  )
  const straw = merge(brim, crown)
    .paint(() => STRAW, 0)
    .pattern((x, y, z) => 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 300 + y * 200), STRAW_DARK)
  // the band, tight round the crown
  const band = lathe(
    [
      [0.1125, 0.098],
      [0.1145, 0.125],
    ],
    { seg: 14, steps: 1 },
  ).fill([1, 1, 1], 1)
  return merge(straw, band)
}

/** A hat's edge sits higher over the brow than at the nape: the rings low on the crown rise towards the front. */
const overTheBrow =
  (rise: number) =>
  (x: number, y: number, z: number): V3 => [x, y + rise * smoothstep(-0.04, 0.1, z) * (1 - smoothstep(0.06, 0.13, y)), z]
/** The face is flatter than the back of the head: a hat's crown follows it (as the skull's rings do). */
const faceFlat = (a: number) => 1 - 0.07 * Math.max(0, Math.sin(a)) ** 4

/** A cap: a snug crown and a peak over the brow, all in the person's hat colour (the contractor's yellow one is his
 *  hard hat). Its lower edge comes in under itself, into the head, so no gap shows under it. */
function cap(): Shape {
  const crown = column(
    [
      [0.022, 0.093, 0.103, -0.006],
      [0.045, 0.11, 0.123, -0.006],
      [0.11, 0.095, 0.107, -0.01],
    ],
    { seg: 14, steps: 2, round: [0, 0.058], shape: faceFlat },
  ).warp(overTheBrow(0.035))
  const peak = loft(
    [
      { c: [0, 0.086, 0.07], rx: 0.088, ry: 0.006 },
      { c: [0, 0.082, 0.145], rx: 0.082, ry: 0.006 },
      { c: [0, 0.07, 0.2], rx: 0.05, ry: 0.005 },
    ],
    { seg: 12, steps: 2, up: [0, 1, 0], shape: (a) => squircle(a, 5), caps: [true, true] },
  )
    // curved down at its sides
    .warp((x, y, z) => [x, y - 2.4 * x * x, z])
    .shade(() => 0.86)
  return merge(crown, peak)
}

/** A knitted beanie: a dome over the head down to the tops of the ears, a turned-up cuff, ribs, a pompom; in the
 *  person's hat colour (the ribs a darker shade of it). */
function beanie(): Shape {
  const RIB = [0.78, 0.78, 0.78] as V3
  const body = column(
    [
      [0.004, 0.091, 0.101, -0.006],
      [0.02, 0.109, 0.122, -0.006],
      [0.068, 0.112, 0.125, -0.008],
      [0.078, 0.105, 0.118, -0.008],
      [0.13, 0.098, 0.11, -0.012],
      [0.17, 0.068, 0.078, -0.016],
    ],
    { seg: 16, round: [0, 0.032], shape: faceFlat },
  )
    // a rib every two of its sixteen sides
    .pattern((x, _y, z) => 0.5 + 0.7 * Math.sin(Math.atan2(x, z + 0.01) * 8), RIB)
    .shade((_x, y) => (y < 0.072 ? 1 : 0.93))
    .warp(overTheBrow(0.045))
  const pompom = blob(0.032, 1, (x, y, z) => 0.12 * Math.sin(x * 40) * Math.sin(y * 37 + z * 29)).place([0, 0.198, -0.016])
  return merge(body, pompom)
}

/** The manager's tie, down the front of his shirt: a knot under the collar and its blade, lying on the shirt (found
 *  where a ray from in front meets the torso, as the face's features are). */
function tie(): Shape {
  const shirt = shirtBody()
  const front = (y: number, out: number): V3 => {
    const hit = shirt.raycast([0, y, 0.4], [0, 0, -1])
    return [0, y, (hit ? hit.point[2] : 0.1) + out]
  }
  const knot = ellipsoid(0.014, 0.016, 0.01, 8, 4).place(front(0.548, 0.002))
  const ys = [0.535, 0.47, 0.4, 0.33, 0.27, 0.235]
  const widths = [0.01, 0.013, 0.018, 0.023, 0.026, 0]
  const blade = loft(
    ys.map((y, k) => ({ c: front(y, 0.003), rx: widths[k], ry: k === ys.length - 1 ? 0 : 0.0035 })),
    { seg: 6, steps: 1, up: [0, 0, 1], shape: (a) => squircle(a, 4), caps: [true, false] },
  )
  return merge(
    knot.shade(() => 0.85),
    blade,
  ).paint(() => TIE, 0)
}

export type PersonPart =
  | 'pelvis'
  | 'torso'
  | 'upperArm'
  | 'forearmL'
  | 'forearmR'
  | 'forearmRBare'
  | 'thigh'
  | 'shin'
  | 'thighSeated'
  | 'shinSeated'
  | 'head'
  | 'headF'
  | 'hairShort'
  | 'hairLong'
  | 'hairBun'
  | 'hairCurly'
  | 'hairPony'
  | 'hat'
  | 'cap'
  | 'beanie'
  | 'tie'

let made: Record<PersonPart, BufferGeometry> | null = null

// ── the same people across the yard: what is left of each part where a finger or an ear is under a pixel ──

const plainTorso = () =>
  column(
    BODY.filter((_, i) => i !== 1 && i !== 3 && i !== 9),
    { seg: 10, steps: 1, caps: [true, true], shape: (a, t) => squircle(a, 2.3 + 0.5 * t) },
  ).shade((_x, y) => 0.8 + 0.18 * smoothstep(0.0, 0.3, y))

const plainUpperArm = () =>
  column(
    [
      [0.022, 0.024, 0.034],
      [-0.03, 0.056, 0.063],
      [-0.15, 0.053, 0.056],
      [-0.31, 0.05, 0.052],
    ],
    { seg: 7, steps: 1, caps: [true, true] },
  ).shade((_x, y) => 0.88 + 0.1 * smoothstep(-0.25, 0, y))

function plainForearm(side: 1 | -1, basket: boolean): Shape {
  const arm = column(
    [
      [0.02, 0.043, 0.043],
      [-0.06, 0.0435, 0.045],
      [-0.2, 0.028, 0.0275],
    ],
    { seg: 6, steps: 1 },
  ).shade((_x, y) => 0.92 + 0.08 * smoothstep(-0.25, 0, y))
  const long = basket ? -0.1 : -0.137
  const palm = loft(
    [
      { c: [0, 0.02, 0], rx: 0.024, ry: 0.022 },
      { c: [-side * 0.004, -0.05, basket ? -0.014 : -0.002], rx: 0.044, ry: basket ? 0.032 : 0.02 },
      { c: [0, long, basket ? -0.024 : -0.018], rx: 0.036, ry: basket ? 0.034 : 0.014 },
    ],
    { seg: 6, steps: 1, up: [0, 0, 1], caps: [true, true] },
  )
    .shade(() => 0.94)
    .place([0, WRIST, 0], [0, basket ? 0 : side * REST, 0])
  return merge(arm, palm, ...(basket ? [plainWicker().place([0, 0, HANDLE.z])] : []))
}

function plainShin(closed = false): Shape {
  const leg = column(
    [
      [closed ? 0.074 : 0.03, closed ? 0.03 : 0.052, closed ? 0.032 : 0.055],
      [-0.015, 0.0575, 0.0605],
      [-0.12, 0.056, 0.065, -0.008],
      [-0.345, 0.05, 0.054, -0.004],
      [-0.4, 0.056, 0.062, 0],
      // (its end is in the shoe)
      [-0.412, 0.035, 0.038, -0.008],
    ],
    { seg: 7, steps: 1, caps: [closed, false] },
  ).shade((_x, y) => 0.8 + 0.1 * smoothstep(-0.4, -0.1, y))
  const foot = loft(
    [
      { c: [0, -0.434, -0.074], rx: 0.034, ry: 0.034 },
      { c: [0, -0.42, 0.0], rx: 0.045, ry: 0.044 },
      { c: [0, -0.443, 0.1], rx: 0.052, ry: 0.025 },
      { c: [0, -0.447, 0.172], rx: 0.03, ry: 0.016 },
    ],
    { seg: 7, steps: 1, caps: [true, true] },
  ).paint((_x, y) => (y < -0.452 ? SOLE : SHOE), 0)
  return merge(leg, foot)
}

// …and between the two, a few steps off, where a hand is a dozen pixels: its fingers one shape, a face with its brows,
// eyes and mouth in a few lines each

const spareTorso = () => {
  const body = column(
    // (its top is closed inside the neck, its hem turned under)
    [[-0.062, 0.17, 0.116, -0.002] as (typeof BODY)[number], ...BODY.filter((_, i) => i !== 1 && i !== 9), [0.622, 0.03, 0.028, -0.007] as (typeof BODY)[number]],
    { seg: 12, steps: 1, caps: [true, true], shape: (a, t) => squircle(a, 2.3 + 0.5 * t) * (1 + 0.05 * Math.max(0, Math.sin(a)) * Math.sin(Math.PI * t) - 0.04 * Math.max(0, -Math.sin(a))) },
  ).shade((_x, y) => 0.82 + 0.17 * smoothstep(0.0, 0.3, y))
  const collar = loft(
    Array.from({ length: 7 }, (_, i) => {
      const a = 0.3 + (i / 6) * (Math.PI * 2 - 0.6)
      const ends = Math.abs(i / 3 - 1) ** 3
      return { c: [Math.sin(a) * (0.072 + 0.006 * ends), 0.606 - 0.03 * ends, -0.006 + Math.cos(a) * (0.068 + 0.012 * ends)] as V3, rx: 0.007, ry: 0.02 + 0.008 * ends }
    }),
    { seg: 3, steps: 1, caps: [true, true] },
  ).shade((_x, y) => 0.88 + 0.12 * smoothstep(0.575, 0.615, y))
  return merge(body, collar)
}

function spareForearm(side: 1 | -1, basket: boolean): Shape {
  const arm = column(
    [
      [0.02, 0.04, 0.04],
      [-0.06, 0.0445, 0.046, 0.001],
      [-0.14, 0.037, 0.038],
      [-0.2, 0.0285, 0.028],
      // (its end is in the hand)
      [-0.236, 0.018, 0.018],
    ],
    { seg: 6, steps: 1, caps: [false, true] },
  ).shade((_x, y) => 0.92 + 0.08 * smoothstep(-0.25, 0, y))
  const palm = loft(
    [
      { c: [0, 0.03, 0], rx: 0.024, ry: 0.022 },
      { c: [-side * 0.001, -0.016, 0], rx: 0.034, ry: 0.0215 },
      { c: [0, -PALM + 0.004, 0.002], rx: 0.042, ry: 0.0165 },
    ],
    { seg: 6, steps: 1, up: [0, 0, 1] },
  ).shade(() => 0.96)
  // the four fingers as one: along the middle of them, as each closes
  const curl = basket ? 1.35 : 0.3
  const line: V3[] = [[0, -PALM + 0.006, 0.002]]
  let turn = 0
  for (const [bone, more] of [
    [0.042, 0.75],
    [0.02, 1.05],
    [basket ? 0.024 : 0.015, 0.8],
  ]) {
    turn += curl * 1.05 * more
    const [, y, z] = line[line.length - 1]
    line.push([side * 0.0005, y - Math.cos(turn) * bone, z - Math.sin(turn) * bone])
  }
  const fingers = loft(
    line.map((c, k) => ({ c, rx: [0.0425, 0.042, 0.0425, 0.0405][k], ry: [0.013, 0.0125, 0.0115, 0.0095][k] })),
    { seg: 6, steps: 1, up: [0, 0, 1], caps: [false, true] },
  ).shade(() => 0.9)
  const t = Math.min(1, curl)
  const thumb = tube(
    [
      [-side * 0.02, -0.014, -0.004],
      [-side * 0.041, -0.037, -0.008 - 0.006 * t],
      [-side * (0.05 - 0.026 * t), -0.09, -0.018 - 0.02 * t],
    ],
    [0.016, 0.0145, 0.0095],
    { seg: 4, steps: 1, caps: [false, true] },
  )
  const held = merge(palm, fingers, thumb).place([0, WRIST, 0], [0, basket ? 0 : side * REST, 0])
  return merge(arm, held, ...(basket ? [wicker(2).place([0, 0, HANDLE.z])] : []))
}

/** The straw hat across the yard: its brim, its crown and the band's colour round the foot of it. */
const plainHat = () => {
  const straw = lathe(
    [
      [0.1, 0.09],
      [0.21, 0.083],
      [0.1125, 0.095],
    ],
    { seg: 12, steps: 1 },
  ).fill(STRAW, 0)
  const band = lathe(
    [
      [0.1135, 0.094],
      [0.1155, 0.126],
    ],
    { seg: 10, steps: 1 },
  ).fill([1, 1, 1], 1)
  const crown = lathe(
    [
      [0.1155, 0.126],
      [0.105, 0.185],
      [0.0, 0.2105],
    ],
    { seg: 10, steps: 1 },
  ).fill(STRAW, 0)
  return merge(straw, band, crown)
}

function spareShin(closed = false): Shape {
  const leg = column(
    [
      [closed ? 0.074 : 0.03, closed ? 0.03 : 0.049, closed ? 0.032 : 0.052],
      [-0.015, 0.0585, 0.0615],
      [-0.12, 0.057, 0.066, -0.008],
      [-0.345, 0.0505, 0.0535, -0.004],
      [-0.4, 0.057, 0.063, 0],
      // (its end is in the shoe)
      [-0.41, 0.034, 0.038, -0.01],
    ],
    { seg: 8, steps: 1, caps: [closed, false] },
  ).shade((_x, y) => 0.8 + 0.1 * smoothstep(-0.4, -0.1, y))
  const upper = loft(
    [
      { c: [0, -0.424, -0.071], rx: 0.031, ry: 0.03 },
      { c: [0, -0.4135, -0.038], rx: 0.041, ry: 0.0445 },
      { c: [0, -0.4125, 0.006], rx: 0.0425, ry: 0.047 },
      { c: [0, -0.431, 0.075], rx: 0.0465, ry: 0.0305 },
      { c: [0, -0.4415, 0.168], rx: 0.03, ry: 0.0175 },
    ],
    { seg: 7, steps: 1, caps: [true, true] },
  )
    .warp((x, y, z) => [x, Math.max(y, -0.4535), z])
    .paint(() => SHOE, 0)
    .shade((_x, y, z) => 0.85 + 0.35 * smoothstep(-0.45, -0.4, y) * smoothstep(0.0, 0.1, z))
  const sole = loft(
    [
      { c: [0, -0.4575, -0.076], rx: 0.026, ry: 0.0078 },
      { c: [0, -0.4575, -0.036], rx: 0.0425, ry: 0.0078 },
      { c: [0, -0.4575, 0.1], rx: 0.0515, ry: 0.0078 },
      { c: [0, -0.4575, 0.172], rx: 0.03, ry: 0.0078 },
    ],
    { seg: 6, steps: 1, caps: [true, true], shape: (a) => squircle(a, 5) },
  ).fill(SOLE, 0)
  return merge(leg, upper, sole)
}

/** The head with its nose, and its eyes as two dark points in the face; no ears, brows or lips of their own. `spare`: with
 *  those too, in as few lines as they can be told by. */
function plainHeadShape(soft: boolean, spare = false): { shape: Shape; eyes: number[] } {
  const around = spare ? [0.13, 0.31, 0.55, 0.9, 1.35, 1.85, 2.45] : [0.2, 0.55, 1.05, 1.65, 2.35]
  const rows = spare ? [-0.119, -0.102, -0.076, -0.0445, -0.0245, 0.008, 0.04, 0.08, 0.118, 0.148] : [-0.119, -0.09, -0.05, -0.0245, 0.012, 0.06, 0.11, 0.145]
  const neck = column(
    [
      spare ? [-0.222, 0.06, 0.056, -0.006] : [-0.23, 0.05, 0.047, -0.006],
      spare ? [-0.18, soft ? 0.051 : 0.056, soft ? 0.052 : 0.056, -0.006] : [-0.19, soft ? 0.054 : 0.059, soft ? 0.053 : 0.057, -0.006],
      [-0.045, soft ? 0.047 : 0.052, soft ? 0.05 : 0.054, -0.008],
    ],
    { seg: spare ? 8 : 6, steps: 1, caps: [true, false] },
  ).shade(() => 0.85)
  const skull = skin(
    [0, ...around, Math.PI, ...around.map((a) => Math.PI * 2 - a).reverse()],
    rows.length,
    (a, r) => {
      const [x, , z] = faceAt(a, rows[r], soft)
      const y = rows[r] + Math.max(0, -0.045 - rows[r]) * 0.85 * smoothstep(0.045, -0.02, z)
      return [x, y, z + features(x, rows[r], soft) * smoothstep(0.02, 0.06, z)]
    },
    [0, -0.1, 0.022],
    CROWN,
  ).shade((_x, y) => 0.96 - 0.1 * smoothstep(-0.075, -0.12, y))
  const eyes = [-1, 1].map((sx) =>
    ellipsoid(0.014, 0.0085, 0.006, 5, 2)
      .place([sx * 0.034, 0.0125, 0.0865], [0, sx * 0.25, 0])
      .paint(() => rgb(0x6e625a), 0),
  )
  if (!spare) {
    const parts = [neck, skull, ...eyes]
    return { shape: merge(...parts), eyes: parts.flatMap((p) => Array<number>(p.count).fill(0)) }
  }
  const onFace = (x: number, y: number, into: number): V3 => {
    const hit = skull.raycast([x, y, 0.4], [0, 0, -1])
    return [x, y, (hit ? hit.point[2] : 0.1) - into]
  }
  const parts = [neck, skull]
  const irises: Shape[] = []
  for (const sx of [-1, 1]) {
    const [, , z] = onFace(sx * 0.034, 0.012, 0)
    const eye = (s: Shape, out: number) => s.place([sx * 0.034, 0.012, z + out], [0, sx * 0.2, 0])
    parts.push(eye(ellipsoid(0.0165, 0.011, 0.008, 6, 4), -0.002).paint((_x, y) => (y > 0.016 ? LASHES : WHITE), 0))
    const iris = eye(ellipsoid(0.0085, 0.0088, 0.003, 5, 2), 0.0053).fill([0.6, 0.6, 0.6], 0)
    irises.push(iris)
    parts.push(iris)
    parts.push(
      loft(
        [0.0145, 0.036, 0.057].map((x, k) => ({ c: onFace(sx * x, (soft ? 0.039 : 0.037) + [0, 0.0042, -0.0015][k], 0), rx: [0.0032, 0.0036, 0.0015][k] * (soft ? 0.7 : 1), ry: 0.0022 })),
        { seg: 3, steps: 1, up: [0, 0, 1], caps: [true, true] },
      ).fill(BROW, 1),
      ellipsoid(0.0105, 0.031, 0.0195, 5, 4)
        .warp((x, y, z0) => [x, y, z0 * (y < 0 ? 1 - 0.45 * Math.min(1, -y / 0.03) : 1)])
        .place([sx * 0.092, 0.002, -0.012], [0, sx * -0.45, sx * -0.12])
        .shade(() => 0.88)
        .blend([1, 0.82, 0.78], () => 0.35),
    )
  }
  parts.push(
    loft(
      [-0.0225, 0, 0.0225].map((x, k) => ({ c: onFace(x, k === 1 ? -0.0588 : -0.054, -0.0004), rx: k === 1 ? 0.0085 : 0.0015, ry: 0.0035 })),
      { seg: 4, steps: 1, up: [0, 0, 1], caps: [true, true] },
    ).fill(soft ? LIP_ROSY : LIP_LOW, 1),
  )
  return { shape: merge(...parts), eyes: parts.flatMap((p) => Array<number>(p.count).fill(irises.includes(p) ? 1 : 0)) }
}

/** Every part of a person (built once, then shared by the crowd). */
export function personGeometries(): Record<PersonPart, BufferGeometry> {
  if (made) return made
  const headOf = (soft: boolean) => line(withEyes(head(true, soft)), [withEyes(head(false, soft)), 0.0055], [withEyes(plainHeadShape(soft, true)), 0.0113], [withEyes(plainHeadShape(soft)), 0.022])
  const withEyes = (h: { shape: Shape; eyes: number[] }) => {
    const g = h.shape.geometry()
    // where the head's second colour (the eyes') applies
    g.setAttribute('tint2', new BufferAttribute(new Float32Array(h.eyes), 1))
    return g
  }
  /** A part with plainer ones for whoever stands further off, each with the most it differs from the part (m; far
   *  copies: lod.ts). */
  const line = (g: BufferGeometry, ...plainer: [BufferGeometry, number][]) => {
    giveSimpler(g, ...plainer.map(([geometry, error]) => ({ geometry, error })))
    return g
  }
  /** A part, the same with less in it for whoever stands two or three steps off, a spare one for those in the line, and a
   *  plain one for across the yard. */
  const all = (make: (fine: boolean) => Shape, few: number, spare: Shape, middle: number, plain: Shape, further: number) =>
    line(make(true).geometry(), [make(false).geometry(), few], [spare.geometry(), middle], [plain.geometry(), further])
  made = {
    pelvis: pelvis().geometry(),
    torso: all((fine) => torso(fine), 0.007, spareTorso(), 0.0112, plainTorso(), 0.024),
    upperArm: line(upperArm().geometry(), [plainUpperArm().geometry(), 0.014]),
    forearmL: all((fine) => forearm(1, false, fine), 0.0055, spareForearm(1, false), 0.0125, plainForearm(1, false), 0.0223),
    forearmR: all((fine) => forearm(-1, true, fine), 0.0068, spareForearm(-1, true), 0.014, plainForearm(-1, true), 0.024),
    // the right hand with no basket (the tractor's driver: both hands on the wheel)
    forearmRBare: all((fine) => forearm(-1, false, fine), 0.0055, spareForearm(-1, false), 0.0125, plainForearm(-1, false), 0.0223),
    thigh: thigh().geometry(),
    shin: all((fine) => shin(false, fine), 0.006, spareShin(), 0.012, plainShin(), 0.0165),
    // a seated person's legs (the tractor's driver), their ends rounded off
    thighSeated: thigh(true).geometry(),
    shinSeated: all((fine) => shin(true, fine), 0.006, spareShin(true), 0.012, plainShin(true), 0.0165),
    head: headOf(false),
    headF: headOf(true),
    hairShort: line(hairShort().geometry(), [hairShort(true).geometry(), 0.012]),
    hairLong: line(hairLong().geometry(), [hairLong(true).geometry(), 0.015]),
    hairBun: line(hairBun().geometry(), [hairBun(true).geometry(), 0.012]),
    hairCurly: line(hairCurly().geometry(), [hairCurly(true).geometry(), 0.0165]),
    hairPony: line(hairPony().geometry(), [hairPony(true).geometry(), 0.0145]),
    hat: line(hat().geometry(), [plainHat().geometry(), 0.012]),
    cap: cap().geometry(),
    beanie: beanie().geometry(),
    tie: tie().geometry(),
  }
  return made
}

/** The hair styles, in the order of a look's `hairStyle`: short, long, a bun, curly, a ponytail. */
export const HAIR_PARTS: PersonPart[] = ['hairShort', 'hairLong', 'hairBun', 'hairCurly', 'hairPony']

// ───────────────────────────── drawing and posing ─────────────────────────────

/** Cloth (the shirt, the trousers, the beanie), with a fine weave; a hat or a cap is smoother (HAT). */
export const CLOTH = { roughness: 0.88, detail: { scale: 700, bump: 0.0004, shade: 0.09 } }
export const HAT = { roughness: 0.9 }
const SKIN = { roughness: 0.7 }
const HAIR = { roughness: 0.55, detail: { scale: 420, bump: 0.0007, shade: 0.2 } }

/** Each part's surface: the skin's, the hair's, a hat's; cloth unless it is said here. The skin is the head's colour, the
 *  eyes its second. */
const SURFACE: Partial<Record<PersonPart, SculptMaterialOptions>> = {
  forearmL: SKIN,
  forearmR: SKIN,
  forearmRBare: SKIN,
  tie: SKIN,
  head: { ...SKIN, tint2: true },
  headF: { ...SKIN, tint2: true },
  hairShort: HAIR,
  hairLong: HAIR,
  hairBun: HAIR,
  hairCurly: HAIR,
  hairPony: HAIR,
  hat: HAT,
  cap: HAT,
}

/** One person drawn on their own — you (src/scene/Avatar.tsx) —: a mesh for each part, hung on the rig's joints, so
 *  posing them is all there is to do. They cast shadows, and there is no soft one on the ground. */
export function wearRig(rig: PersonRig): () => void {
  const g = personGeometries()
  const made: InstancedMesh[] = []
  for (const p of rig.pieces) {
    if (p.part === 'shadow') continue
    const part = p.part as PersonPart
    const second = p.color2 ? withColor2(g[part], 1) : null
    const m = new InstancedMesh(second?.geometry ?? g[part], sculptMaterial(SURFACE[part] ?? CLOTH), 1)
    m.name = `you-${part}`
    m.setMatrixAt(0, new Matrix4())
    m.setColorAt(0, p.color ?? new Color(1, 1, 1))
    if (second && p.color2) p.color2.toArray(second.color2.array)
    m.computeBoundingSphere()
    m.castShadow = m.receiveShadow = true
    p.node.add(m)
    made.push(m)
  }
  return () => {
    for (const m of made) {
      m.removeFromParent()
      m.dispose()
    }
  }
}

/** Instanced draws for a crowd of up to `max` people, `seated` of them at most with the seated legs (a look's
 *  `seated`). A part nobody in view wears (a hair style, a hat, the tie) is not drawn. */
export function personParts(max: number, seated = 2): Parts {
  const g = personGeometries()
  const defs: Record<string, PartDef> = {
    pelvis: { geometry: g.pelvis, max, material: CLOTH },
    torso: { geometry: g.torso, max, material: CLOTH },
    upperArm: { geometry: g.upperArm, max: max * 2, material: CLOTH },
    forearmL: { geometry: g.forearmL, max, material: SKIN },
    forearmR: { geometry: g.forearmR, max, material: SKIN },
    // a right hand with no basket: the tractor's driver, the manager, the contractor (anyone the crowd draws may be one)
    forearmRBare: { geometry: g.forearmRBare, max, material: SKIN },
    thigh: { geometry: g.thigh, max: max * 2, material: CLOTH },
    shin: { geometry: g.shin, max: max * 2, material: CLOTH },
    // (the tractor's driver and the estate agent; on the farm also the strollers who sit on a bench on their round:
    // more than a part holds are not drawn, so a crowd says how many may wear them)
    thighSeated: { geometry: g.thighSeated, max: seated * 2, material: CLOTH },
    shinSeated: { geometry: g.shinSeated, max: seated * 2, material: CLOTH },
    // the skin is the head's colour, the eyes its second
    head: { geometry: g.head, max, material: { ...SKIN, tint2: true } },
    headF: { geometry: g.headF, max, material: { ...SKIN, tint2: true } },
    hairShort: { geometry: g.hairShort, max, material: HAIR },
    hairLong: { geometry: g.hairLong, max, material: HAIR },
    hairBun: { geometry: g.hairBun, max, material: HAIR },
    hairCurly: { geometry: g.hairCurly, max, material: HAIR },
    hairPony: { geometry: g.hairPony, max, material: HAIR },
    hat: { geometry: g.hat, max, material: HAT },
    cap: { geometry: g.cap, max, material: HAT },
    beanie: { geometry: g.beanie, max, material: CLOTH },
    tie: { geometry: g.tie, max, material: SKIN },
    shadow: shadowPart(max, 0.24),
  }
  return new Parts(defs, 'people')
}

/** A hat, and which: `true` is the straw hat (as saves from before kept it), `false` none. */
export type HatKind = 'straw' | 'cap' | 'beanie'

/** How a person looks. The first fields are what every save has; the rest are the people engine's
 *  (src/models/look.ts: rollLook makes them, sanitizeLook fills in what an older save lacks) and each has a default. */
export interface PersonLook {
  shirt: Color | number | string
  trousers: Color | number | string
  skin: Color | number | string
  hair: Color | number | string
  /** 0 short, 1 long, 2 a bun, 3 curly, 4 a ponytail */
  hairStyle: number
  hat: boolean | HatKind
  /** 1 is the player's own size */
  height: number
  /** a basket on the right arm (the buyers'; the tractor's driver has none) */
  basket?: boolean
  /** sits (the tractor's driver, the estate agent): legs whose ends are closed, for knees and hips bent far */
  seated?: boolean
  /** the face ('f': a softer one), and the build's roll: 'f' a little narrower at the shoulders and wider at the hips */
  sex?: 'f' | 'm'
  /** the shoulders', the hips' and the head's size against the built one (1) */
  shoulders?: number
  hips?: number
  head?: number
  /** the eyes' colour */
  eyes?: Color | number | string
  /** the hat's colour: the straw hat's band, the whole of a cap or a beanie */
  hatBand?: Color | number | string
  /** something worn for work: the manager's tie */
  extra?: 'tie'
}

/** The hat's colour when a look has none of its own (the straw hat's band, as it always was). */
export const HAT_BAND = '#8a4b3a'
/** Over hair a hat sits a little larger, over curls a size up; and the hair under it lies flatter. */
const OVER_HAIR = 1.03
const OVER_CURLS = 1.125
const UNDER_HAT = 0.965

/** One person's joints (posed by turning them) and the parts that hang from them. The look's sizes are the joints'
 *  scales: the height scales the whole body from the hips; `hips` widens the pelvis and spreads the legs (the hip
 *  joints, thighs and shins scaled across, so they keep fitting it); `shoulders` widens the shirt and sets the arms
 *  further out; `head` scales the head, its hair and its hat. */
export class PersonRig {
  readonly root = new Group()
  readonly hips: Group
  readonly head: Group
  readonly thighL: Group
  readonly thighR: Group
  readonly kneeL: Group
  readonly kneeR: Group
  readonly armL: Group
  readonly armR: Group
  readonly elbowL: Group
  readonly elbowR: Group
  /** what hangs from which joint, in which colours */
  readonly pieces: { node: Object3D; part: string; color?: Color; color2?: Color }[] = []

  constructor(look: PersonLook) {
    const shirt = new Color(look.shirt)
    const trousers = new Color(look.trousers)
    const skin = new Color(look.skin)
    const hair = new Color(look.hair)
    const eyes = new Color(look.eyes ?? EYES)
    const wide = { hips: look.hips ?? 1, shoulders: look.shoulders ?? 1, head: look.head ?? 1 }
    const joint = (parent: Object3D, x: number, y: number, z: number) => {
      const g = new Group()
      g.position.set(x, y, z)
      parent.add(g)
      return g
    }
    const piece = (node: Object3D, part: string, color?: Color, color2?: Color) => this.pieces.push({ node, part, color, color2 })
    this.hips = joint(this.root, 0, PERSON.hipsY * look.height, 0)
    this.hips.scale.setScalar(look.height)
    const seat = joint(this.hips, 0, 0, 0)
    seat.scale.x = wide.hips
    piece(seat, 'pelvis', trousers)
    const chest = joint(this.hips, 0, 0, 0)
    chest.scale.x = wide.shoulders
    piece(chest, 'torso', shirt)
    if (look.extra === 'tie') piece(chest, 'tie')
    const leg = (side: 1 | -1) => {
      const thigh = joint(this.hips, side * PERSON.hipX * wide.hips, 0, 0)
      // (across only: the thigh turns about x, so the knee and the shin under it stay in proportion)
      thigh.scale.x = wide.hips
      piece(thigh, look.seated ? 'thighSeated' : 'thigh', trousers)
      const knee = joint(thigh, 0, PERSON.kneeY, 0)
      piece(knee, look.seated ? 'shinSeated' : 'shin', trousers)
      return [thigh, knee]
    }
    ;[this.thighL, this.kneeL] = leg(1)
    ;[this.thighR, this.kneeR] = leg(-1)
    const arm = (side: 1 | -1) => {
      const shoulder = joint(this.hips, side * PERSON.shoulder[0] * wide.shoulders, PERSON.shoulder[1], 0)
      piece(shoulder, 'upperArm', shirt)
      const elbow = joint(shoulder, 0, PERSON.elbowY, 0)
      piece(elbow, side > 0 ? 'forearmL' : look.basket === false ? 'forearmRBare' : 'forearmR', skin)
      return [shoulder, elbow]
    }
    ;[this.armL, this.elbowL] = arm(1)
    ;[this.armR, this.elbowR] = arm(-1)
    // the head turns at the foot of its neck, so a nod or a tilt keeps the neck in the collar (turned about the head's
    // middle, the neck swung out through the shirt); at rest it stands where it always did
    this.head = joint(this.hips, 0, PERSON.headY + PERSON.neckY, 0)
    const skull = joint(this.head, 0, -PERSON.neckY, 0)
    skull.scale.setScalar(wide.head)
    piece(skull, look.sex === 'f' ? 'headF' : 'head', skin, eyes)
    const style = HAIR_PARTS[look.hairStyle % HAIR_PARTS.length]
    const hatted = look.hat ? joint(skull, 0, 0, 0) : skull
    // (a hat presses the hair down under it)
    if (look.hat) hatted.scale.setScalar(UNDER_HAT)
    piece(hatted, style, hair)
    const hat = look.hat === 'cap' || look.hat === 'beanie' ? look.hat : look.hat ? 'hat' : null
    if (hat) {
      const crown = joint(skull, 0, 0, 0)
      crown.scale.setScalar(style === 'hairCurly' ? OVER_CURLS : OVER_HAIR)
      piece(crown, hat, new Color(look.hatBand ?? HAT_BAND))
    }
    // a soft shadow on the ground (people do not draw into the sun's shadow map: it would redraw every frame)
    const shadow = joint(this.root, 0, 0.006, 0)
    shadow.scale.set(0.3, 1, 0.26)
    piece(shadow, 'shadow')
  }

  /** Copies the posed parts into the crowd's draws. */
  write(parts: Parts) {
    this.root.updateMatrixWorld(true)
    parts.at(0, 0, 0)
    for (const p of this.pieces) parts.putMatrix(p.part, p.node.matrixWorld, p.color, p.color2)
  }
}

/** Sitting on a chair at a desk (the estate agent), as joint angles: the hips just over the seat, the thighs along it,
 *  the shins down to the floor, the upper arms forward and the forearms on the desk in front (its top about 0.27 m
 *  under the shoulders' height less a forearm's thickness). `hips`: how high the hips' joint is over the seat. */
export const SITTING = { hips: 0.075, forward: 0.02, thigh: -1.5, thighOut: 0.06, knee: 1.42, arm: -0.62, armOut: 0.16, elbow: -0.98 } as const

/** Sits a person at a desk on a seat `seatY` high (in their own frame: their root on the floor under the seat's middle),
 *  as the estate agent sits behind his. Looks `look` to the side (radians). */
export function sitAtDesk(rig: PersonRig, seatY: number, look = 0) {
  const s = SITTING
  rig.hips.position.set(0, seatY + s.hips, s.forward)
  rig.hips.rotation.set(0, 0, 0)
  rig.thighL.rotation.set(s.thigh, 0, s.thighOut)
  rig.thighR.rotation.set(s.thigh, 0, -s.thighOut)
  rig.kneeL.rotation.set(s.knee, 0, 0)
  rig.kneeR.rotation.set(s.knee, 0, 0)
  rig.armL.rotation.set(s.arm, 0, s.armOut)
  rig.armR.rotation.set(s.arm, 0, -s.armOut)
  rig.elbowL.rotation.set(s.elbow, 0, 0)
  rig.elbowR.rotation.set(s.elbow, 0, 0)
  rig.head.rotation.set(0.08, look, 0)
}
