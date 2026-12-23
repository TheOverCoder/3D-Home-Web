import { ellipsoid, loft, merge, noise3, rgb, Shape, smoothstep, spin, tube, type V3 } from '../../lib/sculpt'
import { around, box, cuboid } from '../boxes'
import { mix, type Structure } from '../structures'
import { planks, tone } from '../wildsKit'

// The insides of the village's cottages, seen from within, and the pieces they are built from. A villager's own room is
// ./<their id>.ts (one file each, listed in ./index.ts); what every room shares is here: 5.8 × 4.8 m of floor round the
// origin, 2.7 m high, the door in the middle of the +z wall, the window, the table with the villager's chair behind it
// facing the door (where you talk to them: src/wilds/Village.tsx). No shadow falls in here, so the soft dark of the
// corners, under the beams and under the furniture is painted into the vertices. The walls are a part of their own,
// white with that shading: an instance's colour is the plaster's.

export const HX = 2.9
export const HZ = 2.4
export const HIGH = 2.7

/** Where things are in the room (m, from its middle): the chair somebody sits on (its seat's height; it faces +z), the
 *  table (its middle, halves and top) and the chair at its side. */
export const COTTAGE_ROOM = {
  hx: HX,
  hz: HZ,
  high: HIGH,
  door: { x: 0, z: HZ, half: 0.5, high: 2.05 },
  chair: { x: 0, z: -1.35, seat: 0.46 },
  table: { x: 0, z: -0.5, hx: 0.65, hz: 0.4, top: 0.75 },
  side: { x: -1.08, z: -0.42 },
} as const
/** The window, in the back wall to the left of whoever comes in. */
export const WINDOW = { x0: -2.1, x1: -1.2, y0: 1.0, y1: 1.9 }
/** The hearth, against the +x wall: its breast's place along z, and how far out it stands. */
export const HEARTH = { z: -0.2, half: 0.72, x: 2.3 }

export const OAK = rgb(0x8a603b)
export const OAK_DARK = rgb(0x5e3f27)
export const OAK_LIGHT = rgb(0xb58a58)
export const FLOOR = rgb(0xb98a5c)
export const STONE = rgb(0xb5a78f)
export const SOOT = rgb(0x2a221d)
export const BLUE = rgb(0x4f7f96)
export const WHITE = rgb(0xf1ead9)
export const RED = rgb(0xa9443a)
export const CREAM = rgb(0xe9d9b4)

/** How much of the room's light comes to a point near the planes round it (`own`: the plane it lies on is not counted). */
export function corners(x: number, y: number, z: number, own: '' | 'x' | 'y' | 'z'): number {
  const near = (d: number, much: number, reach: number) => 1 - much * Math.exp(-Math.max(0, d) / reach)
  let k = 1
  if (own !== 'x') k *= near(HX - Math.abs(x), 0.4, 0.36)
  if (own !== 'z') k *= near(HZ - Math.abs(z), 0.4, 0.36)
  if (own !== 'y') k *= near(y, 0.3, 0.3) * near(HIGH - y, 0.34, 0.35)
  return k
}
/** Something standing on the floor, as a box round `x`, `z`: `much` how dark it is under and round it (0 to 1). */
export type Stand = [x: number, z: number, hx: number, hz: number, much: number]
/** The table and the villager's chair (in every room), and the standard room's other furniture. */
export const TABLE_STANDS: Stand[] = [
  [0, -0.5, 0.6, 0.36, 0.34],
  [0, -1.35, 0.2, 0.2, 0.3],
]
export const SIDE_STAND: Stand = [-1.08, -0.42, 0.2, 0.2, 0.3]
export const HEARTH_STAND: Stand = [2.6, HEARTH.z, 0.32, 0.74, 0.35]
export const CUPBOARD_STAND: Stand = [1.3, -2.18, 0.6, 0.22, 0.4]
export const CHEST_STAND: Stand = [-2.62, 0.75, 0.24, 0.5, 0.4]
const underfoot = (stands: Stand[], x: number, z: number) =>
  stands.reduce((k, [sx, sz, hx, hz, much]) => k * (1 - much * Math.exp(-Math.hypot(Math.max(0, Math.abs(x - sx) - hx), Math.max(0, Math.abs(z - sz) - hz)) / 0.14)), 1)

/** A flat grid over `us` × `vs`, each point put by `at` in its colour, the cells `hole` names left out. `flip` turns
 *  its face. */
export function sheet(us: number[], vs: number[], at: (u: number, v: number) => V3, color: (p: V3) => V3, tint: number, flip: boolean, hole?: (u: number, v: number) => boolean): Shape {
  const s = new Shape()
  const row = (v: number) =>
    us.map((u) => {
      const p = at(u, v)
      return s.vertex(p[0], p[1], p[2], color(p), tint)
    })
  const rows = vs.map(row)
  for (let i = 0; i + 1 < vs.length; i++)
    for (let k = 0; k + 1 < us.length; k++) {
      if (hole?.((us[k] + us[k + 1]) / 2, (vs[i] + vs[i + 1]) / 2)) continue
      const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]
      if (flip) {
        s.tri(a, c, b)
        s.tri(a, d, c)
      } else {
        s.tri(a, b, c)
        s.tri(a, c, d)
      }
    }
  return s
}

function walls(): Shape {
  const xs = [-HX, -2.6, WINDOW.x0, WINDOW.x1, -0.5, 0.5, 2.0, 2.55, HX]
  const ys = [0, 0.3, WINDOW.y0, WINDOW.y1, COTTAGE_ROOM.door.high, 2.4, HIGH]
  const zs = [-HZ, -2.05, -1.0, 1.0, 2.05, HZ]
  // (the daylight in the window's reveal and the fire's warmth are shared by every plaster: a touch lighter there)
  const lit =
    (own: 'x' | 'y' | 'z') =>
    (p: V3): V3 => {
      const k = corners(p[0], p[1], p[2], own) * (0.97 + 0.05 * noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3, 5))
      return [k, k, k]
    }
  const inWindow = (x: number, y: number) => x > WINDOW.x0 && x < WINDOW.x1 && y > WINDOW.y0 && y < WINDOW.y1
  const inDoor = (x: number, y: number) => Math.abs(x) < 0.5 && y < COTTAGE_ROOM.door.high
  return merge(
    sheet(xs, ys, (x, y) => [x, y, -HZ], lit('z'), 1, false, inWindow),
    sheet(xs, ys, (x, y) => [x, y, HZ], lit('z'), 1, true, inDoor),
    sheet(zs, ys, (z, y) => [-HX, y, z], lit('x'), 1, true),
    sheet(zs, ys, (z, y) => [HX, y, z], lit('x'), 1, false),
    sheet(xs, zs, (x, z) => [x, HIGH, z], lit('y'), 1, false),
  )
}

function floor(stands: Stand[], fire: boolean, boards: V3): Shape {
  const line = (half: number, n: number) => Array.from({ length: n + 1 }, (_, k) => -half + (2 * half * k) / n)
  return sheet(
    line(HX, 14),
    line(HZ, 11),
    (x, z) => [x, 0, z],
    ([x, , z]) => {
      // the window's light lying on the boards, soft at its edges
      const [u, v] = [x - (-1.45 + (z + HZ) * 0.2), z + 1.1]
      const sun = (1 - smoothstep(0.3, 0.65, Math.abs(u))) * (1 - smoothstep(0.35, 0.75, Math.abs(v)))
      // (and the hearth's glow before it)
      const warm = !fire ? 0 : Math.exp(-Math.hypot(x - 1.9, z - HEARTH.z) / 0.5)
      const c = tone(boards, corners(x, 0, z, 'y') * underfoot(stands, x, z) * (1 + 0.55 * sun))
      return mix(c, [c[0] * 1.2, c[1] * 0.98, c[2] * 0.8], warm * 0.7)
    },
    0,
    true,
  )
}

/** The rug under the table: stripes across it, in the shade of what stands on it (a sheet a finger over the boards). */
function rug(stands: Stand[], stripes: V3[]): Shape {
  const w = 3 / stripes.length
  return merge(
    ...stripes.map((color, k) =>
      sheet(
        [-1.5 + k * w, -1.5 + (k + 1) * w],
        [-1.45, -1.05, -0.7, -0.3, 0.05, 0.45],
        (x, z) => [x, 0.014, z],
        ([x, , z]) => tone(color, corners(x, 0.3, z, 'y') * underfoot(stands, x, z)),
        0,
        true,
      ),
    ),
  ).surface(0)
}

export const plain = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: V3) => cuboid(box(x0, x1, y0, y1, z0, z1), { color })

/** A chair facing +z, its seat's top at 0.46 m: a rush seat, four legs, a ladder back. */
export function chair(): Shape {
  const out: Shape[] = [plain(-0.22, 0.22, 0.41, 0.46, -0.21, 0.21, rgb(0xd9b878))]
  for (const x of [-0.19, 0.19]) {
    out.push(plain(x - 0.024, x + 0.024, 0, 0.42, 0.15, 0.198, OAK), plain(x - 0.024, x + 0.024, 0, 0.98, -0.21, -0.162, OAK))
  }
  for (const y of [0.58, 0.74, 0.9]) out.push(plain(-0.18, 0.18, y - 0.035, y + 0.035, -0.2, -0.175, OAK))
  return merge(...out)
}

/** A plate standing against the wall behind it, its face to +z. */
export const plate = (x: number, y: number, z: number, r: number, color: V3) =>
  spin([[0, 0.012], [r * 0.6, 0.012], [r, 0.03], [0, -0.008]], 8, { paint: (i) => (i < 2 ? WHITE : color) }) // prettier-ignore
    .place([x, y + r, z], [Math.PI / 2 - 0.16, 0, 0])

export const cup = (x: number, y: number, z: number, r: number, color: V3) => spin([[r * 0.7, y - 0.002], [r, y + r * 1.8], [0, y + r * 0.9]], 5, { paint: (i) => (i < 2 ? color : tone(color, 0.5)) }).place([x, 0, z]) // prettier-ignore

/** A jug or a jar, `tall` high: a belly, a neck, dark in its mouth. */
export const jug = (tall: number, color: V3, neck = color) =>
  spin([[0.27, -0.01], [0.4, 0.38], [0.2, 0.78], [0.28, 1], [0, 0.8]].map(([r, y]): [number, number] => [r * tall, y * tall]), 6, { paint: (i) => (i < 2 ? color : i < 4 ? neck : tone(color, 0.35)) }) // prettier-ignore

// ───────────────────────────── the pieces ─────────────────────────────

/** The ceiling's beams. */
export function beams(): Shape[] {
  const out: Shape[] = []
  // the ceiling's beams, and the long one they lie on
  for (const x of [-2.15, -0.75, 0.75, 2.15]) out.push(plain(x - 0.08, x + 0.08, HIGH - 0.17, HIGH + 0.01, -HZ - 0.01, HZ + 0.01, OAK_DARK))
  out.push(plain(-HX - 0.01, HX + 0.01, HIGH - 0.32, HIGH - 0.16, -0.09, 0.09, tone(OAK_DARK, 0.9)))
  return out
}

/** A skirting round the foot of the walls. */
export function skirting(): Shape[] {
  const out: Shape[] = []
  const { door } = COTTAGE_ROOM
  // a skirting round the foot of the walls
  for (const s of [-1, 1]) {
    out.push(plain(s < 0 ? -HX - 0.01 : HX - 0.025, s < 0 ? -HX + 0.025 : HX + 0.01, 0, 0.11, -HZ, HZ, OAK))
    out.push(plain(s < 0 ? -HX : door.half + 0.08, s < 0 ? -door.half - 0.08 : HX, 0, 0.11, HZ - 0.025, HZ + 0.01, OAK))
  }
  out.push(plain(-HX, HX, 0, 0.11, -HZ - 0.01, -HZ + 0.025, OAK))
  return out
}

/** The door out, in its frame. */
export function frontDoor(): Shape[] {
  const out: Shape[] = []
  const { door } = COTTAGE_ROOM
  // the door in its frame: planks, two iron bands, a latch
  out.push(planks(-door.half, door.half, 0, door.high, HZ + 0.02, HZ + 0.06, 5, OAK_LIGHT))
  for (const s of [-1, 1]) out.push(plain(s < 0 ? -door.half - 0.09 : door.half - 0.015, s < 0 ? -door.half + 0.015 : door.half + 0.09, 0, door.high + 0.015, HZ - 0.05, HZ + 0.07, OAK_DARK))
  out.push(plain(-door.half - 0.09, door.half + 0.09, door.high - 0.015, door.high + 0.1, HZ - 0.06, HZ + 0.07, OAK_DARK))
  out.push(plain(-door.half, door.half, 0, 0.022, HZ - 0.05, HZ + 0.05, OAK_DARK))
  for (const y of [0.4, 1.65]) out.push(plain(-door.half, door.half - 0.12, y - 0.03, y + 0.03, HZ + 0.005, HZ + 0.035, rgb(0x35322f)))
  out.push(plain(0.33, 0.4, 1.0, 1.05, HZ - 0.03, HZ + 0.03, rgb(0x35322f)))
  return out
}

/** The window's frame, sill and curtains. */
export function windowFrame(curtain: V3 = rgb(0xd9694f)): Shape[] {
  const out: Shape[] = []
  // the window's frame and cross, its sill with a pot on it, a curtain at either side from a rod
  const w = WINDOW
  const wx = (w.x0 + w.x1) / 2
  for (const s of [-1, 1]) out.push(plain((s < 0 ? w.x0 : w.x1) - 0.05, (s < 0 ? w.x0 : w.x1) + 0.05, w.y0 - 0.04, w.y1 + 0.05, -HZ - 0.14, -HZ + 0.03, WHITE))
  out.push(plain(w.x0 - 0.05, w.x1 + 0.05, w.y1 - 0.02, w.y1 + 0.06, -HZ - 0.14, -HZ + 0.035, WHITE))
  out.push(plain(w.x0 - 0.1, w.x1 + 0.1, w.y0 - 0.05, w.y0 + 0.015, -HZ - 0.14, -HZ + 0.13, OAK_LIGHT))
  out.push(plain(wx - 0.02, wx + 0.02, w.y0, w.y1, -HZ - 0.12, -HZ - 0.07, WHITE), plain(w.x0, w.x1, 1.47, 1.51, -HZ - 0.12, -HZ - 0.075, WHITE))
  out.push(tube([[w.x0 - 0.3, w.y1 + 0.14, -HZ + 0.09], [w.x1 + 0.3, w.y1 + 0.14, -HZ + 0.09]], 0.018, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_DARK, 0)) // prettier-ignore
  for (const s of [-1, 1]) {
    // (a curtain: a slab in folds, drawn in at its middle)
    const at = s < 0 ? w.x0 - 0.12 : w.x1 + 0.12
    const folds = loft([[w.y0 - 0.12, 0.15], [w.y0 + 0.3, 0.09], [w.y1 + 0.16, 0.17]].map(([y, r]) => ({ c: [at + s * (0.17 - r) * 0.6, y, -HZ + 0.085] as V3, rx: r, ry: 0.045 })), { seg: 8, steps: 1, up: [0, 0, 1], shape: (a) => 1 + 0.16 * Math.cos(a * 4), caps: [true, true] }) // prettier-ignore
    out.push(folds.paint((x) => tone(curtain, 0.86 + 0.14 * Math.cos((x - at) * 60)), 0))
  }
  return out
}

/** A pot of flowers on its sill. */
export function windowPot(): Shape[] {
  const out: Shape[] = []
  const w = WINDOW
  const wx = (w.x0 + w.x1) / 2
  out.push(jug(0.17, rgb(0xb9683f)).place([wx + 0.24, w.y0 + 0.013, -HZ + 0.04]))
  for (let k = 0; k < 3; k++) out.push(ellipsoid(0.05, 0.05, 0.05, 5, 3).place([wx + 0.2 + k * 0.04, w.y0 + 0.2 + (k % 2) * 0.05, -HZ + 0.04 + (k % 2) * 0.03]).fill(k === 1 ? rgb(0xf0c040) : rgb(0x5d8a45), 0)) // prettier-ignore
  return out
}

/** The hearth against the +x wall, its logs, and what stands on its mantel (its fire is `hearthFire`). */
export function hearth(): Shape[] {
  const out: Shape[] = []
  // the hearth: a stone breast up to the ceiling over a black mouth, an oak mantel, a slab before it
  const h = HEARTH
  const stone = (x0: number, y0: number, y1: number, z0: number, z1: number, k = 1) => plain(x0, HX + 0.01, y0, y1, h.z + z0, h.z + z1, tone(STONE, k))
  // (the mouth's own sides are black with smoke)
  for (const s of [-1, 1]) out.push(cuboid(box(h.x, HX + 0.01, 0, 1.05, h.z + (s < 0 ? -h.half : 0.42), h.z + (s < 0 ? -0.42 : h.half)), (n) => ({ color: n[2] === -s ? tone(STONE, 0.32) : STONE })))
  out.push(stone(h.x + 0.02, 0.86, 1.05, -0.43, 0.43, 0.9))
  out.push(plain(HX - 0.1, HX + 0.01, 0, 0.9, h.z - 0.43, h.z + 0.43, SOOT))
  out.push(plain(h.x - 0.1, HX, 1.03, 1.13, h.z - h.half - 0.08, h.z + h.half + 0.08, OAK_DARK))
  // (the breast narrows to the ceiling)
  out.push(
    cuboid(box(h.x + 0.08, HX + 0.01, 1.12, HIGH + 0.01, h.z - 0.6, h.z + 0.6), { color: tone(STONE, 1.05) }).warp((x, y, z) =>
      y > 2 ? [x < HX ? x + 0.18 : x, y, h.z + (z - h.z) * 0.78] : [x, y, z],
    ),
  )
  out.push(plain(h.x - 0.38, HX, 0, 0.045, h.z - h.half - 0.05, h.z + h.half + 0.05, tone(STONE, 0.82)))
  // stones set in it, lighter and darker, just proud
  for (const [y, z, a, b, k] of [[0.2, -0.57, 0.12, 0.13, 1.1], [0.55, -0.58, 0.14, 0.12, 0.88], [0.24, 0.57, 0.14, 0.12, 0.9], [0.62, 0.58, 0.13, 0.15, 1.08], [1.45, -0.25, 0.16, 0.11, 0.9], [1.75, 0.22, 0.17, 0.12, 1.1], [2.1, -0.12, 0.15, 0.11, 0.93]]) out.push(plain(y > 1.1 ? h.x + 0.05 + (y - 1.12) * 0.115 : h.x - 0.02, h.x + 0.4, y - b, y + b, h.z + z - a, h.z + z + a, tone(STONE, k))) // prettier-ignore
  // logs on the hearth, the pot by it, what stands on the mantel
  for (const [z, y, turn] of [[-0.1, 0.1, 0.25], [0.12, 0.1, -0.2], [0.0, 0.2, 0.05]]) out.push(tube([[-0.02, 0, -0.26], [0.02, 0, 0.26]], 0.058, { seg: 6, steps: 1, caps: [true, true] }).fill(rgb(0x4a3022), 0).place([2.55 + z * 0.8, y, h.z], [0, turn, 0])) // prettier-ignore
  out.push(jug(0.3, rgb(0x4f7f8a)).place([h.x + 0.05, 1.125, h.z - 0.62]), jug(0.22, rgb(0xc98a4a)).place([h.x + 0.04, 1.125, h.z - 0.36]))
  out.push(cup(h.x, 1.13, h.z + 0.6, 0.05, BLUE), cup(h.x + 0.02, 1.13, h.z + 0.44, 0.045, WHITE))
  return out
}

/** The cupboard in the back corner with its loaf, and the shelves of crockery over it. */
export function cupboard(): Shape[] {
  const out: Shape[] = []
  // the cupboard in the back corner: two doors, a loaf and a bowl on it; two shelves of crockery over it
  out.push(plain(0.7, 1.9, 0.06, 0.84, -HZ, -1.97, tone(OAK, 0.92)), plain(0.66, 1.94, 0.83, 0.88, -HZ, -1.93, OAK_LIGHT), plain(0.74, 1.86, 0, 0.07, -HZ, -2.02, OAK_DARK))
  for (const s of [0, 1]) {
    const x0 = 0.75 + s * 0.56
    out.push(planks(x0, x0 + 0.53, 0.13, 0.78, -1.98, -1.945, 3, rgb(0x6d9a93)))
    out.push(ellipsoid(0.02, 0.02, 0.02, 4, 2).place([1.29 + (s ? 0.09 : -0.07), 0.5, -1.935]).fill(OAK_DARK, 0)) // prettier-ignore
  }
  out.push(ellipsoid(0.17, 0.085, 0.1, 7, 4).place([1.05, 0.93, -2.14], [0, 0.3, 0]).paint((_x, y) => mix(rgb(0xa8642c), rgb(0xdfa660), smoothstep(0.92, 1.0, y)), 0)) // prettier-ignore
  out.push(cup(1.55, 0.88, -2.16, 0.11, WHITE))
  for (const y of [1.36, 1.8]) {
    out.push(plain(0.68, 1.92, y - 0.035, y, -HZ - 0.01, -2.17, OAK))
    for (const x of [0.82, 1.78]) out.push(plain(x - 0.02, x + 0.02, y - 0.17, y - 0.03, -HZ - 0.01, -2.26, OAK_DARK))
  }
  ;[0.9, 1.18, 1.46].forEach((x, k) => out.push(plate(x, 1.355, -2.335, 0.115, k % 2 ? RED : BLUE)))
  out.push(jug(0.24, rgb(0xd7b98a), BLUE).place([1.73, 1.36, -2.28]))
  ;[0.82, 0.98, 1.14].forEach((x, k) => out.push(cup(x, 1.8, -2.28, 0.052, [BLUE, WHITE, RED][k])))
  out.push(plate(1.42, 1.795, -2.335, 0.12, BLUE), jug(0.2, rgb(0x9a5638)).place([1.72, 1.8, -2.28]))
  return out
}

/** The table, bare, and the villager's chair behind it: in every room, where they are. */
export function tableAndChair(): Shape[] {
  const out: Shape[] = []
  const { table: t, chair: c } = COTTAGE_ROOM
  // the table, and the villager's chair behind it
  out.push(plain(t.x - t.hx, t.x + t.hx, t.top - 0.05, t.top, t.z - t.hz, t.z + t.hz, OAK_LIGHT))
  for (const sz of [-1, 1]) out.push(plain(t.x - t.hx + 0.09, t.x + t.hx - 0.09, t.top - 0.14, t.top - 0.04, t.z + sz * (t.hz - 0.08) - 0.015, t.z + sz * (t.hz - 0.08) + 0.015, OAK))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(cuboid(around(t.x + sx * (t.hx - 0.08), 0.355, t.z + sz * (t.hz - 0.08), 0.038, 0.355, 0.038), { color: OAK }))
  out.push(chair().place([c.x, 0, c.z]))
  return out
}

/** On the table: a runner with a bowl of fruit, a jug and a cup. */
export function tableFare(): Shape[] {
  const out: Shape[] = []
  const { table: t } = COTTAGE_ROOM
  out.push(plain(0.3, 0.56, t.top - 0.002, t.top + 0.006, t.z - 0.24, t.z + 0.24, WHITE))
  out.push(spin([[0.06, t.top + 0.002], [0.15, t.top + 0.08], [0.13, t.top + 0.08], [0, t.top + 0.035]], 8, { paint: (i) => (i < 2 ? BLUE : tone(BLUE, 0.6)) }).place([0.43, 0, t.z])) // prettier-ignore
  for (const [x, z, y, fruit] of [[0.38, 0.03, 0.09, 0xd4432f], [0.48, 0.04, 0.09, 0xe9a03a], [0.43, -0.05, 0.095, 0xb9c24a], [0.43, 0.01, 0.15, 0xd4432f]]) out.push(ellipsoid(0.045, 0.043, 0.045, 6, 3).place([x, t.top + y, t.z + z]).fill(rgb(fruit), 0)) // prettier-ignore
  out.push(jug(0.24, rgb(0xb9683f), CREAM).place([-0.44, t.top + 0.003, t.z - 0.13]), cup(-0.3, t.top, t.z + 0.12, 0.042, WHITE))
  return out
}

/** A second chair, at the table's side. */
export const sideChair = (): Shape[] => [chair().place([COTTAGE_ROOM.side.x, 0, COTTAGE_ROOM.side.z], [0, Math.PI / 2 - 0.25, 0])]

/** A chest with its blanket against the -x wall, and a picture over it. */
export function chestAndPicture(): Shape[] {
  const out: Shape[] = []
  // a chest under the coats' pegs, its blanket folded on it, and a picture over it
  out.push(plain(-HX + 0.02, -2.4, 0.05, 0.46, 0.25, 1.25, OAK), plain(-HX + 0.02, -2.37, 0.45, 0.51, 0.22, 1.28, OAK_LIGHT))
  for (const z of [0.42, 1.08]) out.push(plain(-HX + 0.02, -2.385, 0, 0.5, z - 0.03, z + 0.03, rgb(0x4a4038)))
  out.push(plain(-2.82, -2.46, 0.505, 0.57, 0.42, 1.0, BLUE), plain(-2.8, -2.48, 0.565, 0.62, 0.46, 0.96, CREAM))
  out.push(plain(-HX - 0.01, -HX + 0.03, 1.25, 1.8, 0.4, 1.1, OAK_DARK), plain(-HX, -HX + 0.036, 1.3, 1.75, 0.45, 1.05, rgb(0xa9cfe0)))
  out.push(plain(-HX, -HX + 0.042, 1.3, 1.47, 0.45, 1.05, rgb(0x8fae5c)), plain(-HX, -HX + 0.046, 1.42, 1.56, 0.62, 0.8, rgb(0xf0e2c4)), plain(-HX, -HX + 0.05, 1.55, 1.61, 0.59, 0.83, rgb(0xc56f45)))
  return out
}

/** The day in the window's panes. */
const daylight = () => {
  const w = WINDOW
  return cuboid(box(w.x0 - 0.02, w.x1 + 0.02, w.y0 - 0.02, w.y1 + 0.02, -HZ - 0.13, -HZ - 0.1), { color: rgb(0xd9ecf5) })
}
/** The fire on the hearth. */
export function hearthFire(): Shape[] {
  const flame = (z: number, r: number, tall: number, color: V3) => spin([[0, 0.12], [r, 0.12 + tall * 0.28], [r * 0.55, 0.12 + tall * 0.65], [0, 0.12 + tall]], 5).fill(color, 0).place([2.55, 0, HEARTH.z + z]) // prettier-ignore
  return [flame(0, 0.13, 0.46, rgb(0xf58a24)), flame(-0.14, 0.09, 0.3, rgb(0xf06a1c)), flame(0.15, 0.09, 0.34, rgb(0xf06a1c)), flame(0.02, 0.08, 0.3, rgb(0xffd257)).place([-0.09, 0, 0])]
}

// ───────────────────────────── a room ─────────────────────────────

export type RoomModel = Structure<'walls' | 'floor' | 'things' | 'light'>

/** What a room is made of, beside its walls, floor, beams, skirting, door, table and chair (every room's). */
export interface RoomPlan {
  /** everything that stands in it, painted at its full brightness: the room's soft dark is laid over it */
  things: Shape[]
  /** what gives light (glows): the window's day is there already */
  light?: Shape[]
  /** the ground each piece of furniture covers, for the soft dark under it (the table's is there already) */
  stands: Stand[]
  /** the rug's stripes from left to right, or none */
  rug: V3[] | null
  curtain?: V3
  boards?: V3
  /** a fire burns on the hearth: its glow lies on the boards before it */
  fire?: boolean
}

/** Something solid in a room (a box: its middle and its halves, m, from the room's middle). */
export type RoomSolid = [x: number, y: number, z: number, hx: number, hy: number, hz: number]

/** A villager's room (./<their id>.ts). */
export interface RoomDef {
  make: () => RoomModel
  /** what you cannot walk through, beside the walls, the table and the villager's chair */
  solids: RoomSolid[]
  /** the triangles it draws, and may never pass ROOM_MOST (./rooms.test.ts) */
  weight: number
}
/** The most triangles a room may draw. */
export const ROOM_MOST = 6000

/** The solid boxes of the standard furniture. */
export const SIDE_SOLID: RoomSolid = [-1.08, 0.5, -0.42, 0.25, 0.5, 0.25]
export const HEARTH_SOLID: RoomSolid = [2.45, 1.4, -0.2, 0.45, 1.4, 0.74]
export const CUPBOARD_SOLID: RoomSolid = [1.3, 1, -2.18, 0.66, 1, 0.26]
export const CHEST_SOLID: RoomSolid = [-2.62, 0.4, 0.75, 0.28, 0.4, 0.54]

/** A room from its plan: its walls and ceiling (an instance's colour is their plaster), its boards, what stands in it,
 *  and what gives light. */
export function roomOf(plan: RoomPlan): RoomModel {
  const still = { castShadow: false, receiveShadow: false }
  const stands = [...TABLE_STANDS, ...plan.stands]
  // the soft dark of the room over it all: by its corners, and low down
  const things = merge(...beams(), ...skirting(), ...frontDoor(), ...windowFrame(plan.curtain), ...tableAndChair(), ...plan.things).shade(
    (x, y, z) => 0.35 + 0.65 * corners(x, y, z, '') * (0.86 + 0.14 * smoothstep(0, 0.5, y)),
  )
  const boards = floor(stands, !!plan.fire, plan.boards ?? FLOOR)
  return {
    walls: { shape: walls(), material: { roughness: 0.95, detail: { scale: 9, bump: 0.007, shade: 0.07 } }, ...still },
    floor: { shape: plan.rug ? merge(boards, rug(stands, plan.rug)) : boards, material: { roughness: 0.85, surface: { kind: 'boards', size: 0.6, tone: 0.35 } }, ...still },
    things: { shape: things, material: { roughness: 0.85 }, ...still },
    light: { shape: merge(daylight(), ...(plan.light ?? [])), material: { roughness: 0.6, glow: 1.3 }, ...still },
  }
}

/** The room as every cottage had it at first: a hearth, a cupboard, a chest, a second chair. A villager's room starts
 *  from it and becomes their own. */
export const STANDARD_ROOM: RoomDef = {
  make: () =>
    roomOf({
      things: [...windowPot(), ...hearth(), ...cupboard(), ...tableFare(), ...sideChair(), ...chestAndPicture()],
      light: hearthFire(),
      stands: [SIDE_STAND, HEARTH_STAND, CUPBOARD_STAND, CHEST_STAND],
      rug: [CREAM, RED, CREAM, BLUE, RED, BLUE, CREAM, RED, CREAM],
      fire: true,
    }),
  solids: [SIDE_SOLID, HEARTH_SOLID, CUPBOARD_SOLID, CHEST_SOLID],
  weight: 2899,
}
