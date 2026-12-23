import { ellipsoid, loft, merge, rgb, Shape, smoothstep, spin, squircle, tube, type V3 } from '../../lib/sculpt'
import { box, cuboid } from '../boxes'
import { mix } from '../structures'
import { tone } from '../wildsKit'
import { COTTAGE_ROOM, HIGH, HX, HZ, jug, OAK, OAK_DARK, OAK_LIGHT, plain, plate, roomOf, SIDE_SOLID, SIDE_STAND, WHITE, WINDOW, type RoomDef } from './kit'

// Esther's room, the cook's: a great iron range behind her under a white hood, her copper pans in a row along it and
// the soup on; sunny yellow and white all round. Onions and garlic hang by the range over a crate from the garden, flour
// stands in sacks under the window, dough lies ready on the counter (to the right as you come in), and the shelves to
// the left hold a summer of jars. On the table a bowl for you, and two spoons: she tastes everything twice.

const SUN = rgb(0xe9ad33)
const LEMON = rgb(0xf3cf5f)
const IRON = rgb(0x474b4e)
const COPPER = rgb(0xcf7440)
const BRASS = rgb(0xe0ad4a)
const SOUP = rgb(0xe07a2c)
const CRUST = rgb(0xb97434)
const SACK = rgb(0xe6d6b2)
const TOMATO = rgb(0xd4432f)
const LEAF = rgb(0x5d8a45)

/** The range: its middle along the back wall and its half width, how far out it stands, its top. */
const RANGE = { x: 0.25, half: 0.95, z: -1.86, top: 0.9 }
/** The counter against the +x wall: its ends along z, how far out it stands, its top. */
const COUNTER = { z0: -1.2, z1: 1.0, x: 2.34, top: 0.9 }
/** The jars' shelves against the -x wall. */
const SHELVES = { z0: -0.55, z1: 1.15, x: -2.54, high: 1.95 }

/** Something made with its back to the -z wall, turned to stand with it to the +x wall (its x runs along the room's z). */
const toRight = (s: Shape) => s.place([0, 0, 0], [0, -Math.PI / 2, 0])

/** A loaf, its top baked darker. */
const loaf = (x: number, y: number, z: number, long: number, turn = 0) =>
  tube([[-long, 0, 0], [-long * 0.62, 0, 0], [long * 0.62, 0, 0], [long, 0, 0]], [long * 0.24, long * 0.5, long * 0.5, long * 0.24], { seg: 6, steps: 1, caps: [true, true] }) // prettier-ignore
    .paint((_x, v) => mix(rgb(0xe3b072), CRUST, smoothstep(-0.3, 0.6, v / (long * 0.48))), 0)
    .place([x, y + long * 0.4, z], [0, turn, 0])

/** A copper pan hanging by its handle from `y`, its bottom to the room. */
function pan(x: number, y: number, z: number, r: number): Shape[] {
  const disc = spin([[0, 0], [r * 0.84, 0], [r, 0.05], [0, 0.05]], 10, { paint: (i) => (i === 0 ? tone(COPPER, 1.35) : i === 1 ? COPPER : tone(COPPER, 0.6)) }) // prettier-ignore
  return [disc.place([x, y - 0.15 - r, z], [-Math.PI / 2, 0, 0]), plain(x - 0.014, x + 0.014, y - 0.17, y + 0.025, z - 0.035, z - 0.015, OAK_DARK)]
}

/** The range against the back wall, the tiles over it, its hood up to the ceiling and the pans along it. */
function range(): Shape[] {
  const { x: cx, half, z: front, top } = RANGE
  const [x0, x1] = [cx - half, cx + half]
  const out: Shape[] = [plain(x0 + 0.03, x1 - 0.03, 0, top - 0.04, -HZ, front, IRON), plain(x0, x1, top - 0.05, top, -HZ, front + 0.04, tone(IRON, 0.72))]
  // two oven doors in white enamel, a brass handle each; the firebox's grate beside them
  for (const [a, b] of [
    [x0 + 0.1, x0 + 0.62],
    [x0 + 0.7, x0 + 1.22],
  ]) {
    out.push(plain(a, b, 0.2, 0.72, front - 0.01, front + 0.022, WHITE))
    out.push(plain(a + 0.12, b - 0.12, 0.61, 0.645, front + 0.01, front + 0.06, BRASS))
  }
  out.push(plain(x1 - 0.58, x1 - 0.1, 0.2, 0.72, front - 0.01, front + 0.02, tone(IRON, 0.55)), plain(x1 - 0.5, x1 - 0.18, 0.24, 0.33, front, front + 0.04, BRASS))
  for (let k = 0; k < 4; k++) out.push(plain(x1 - 0.5 + k * 0.1, x1 - 0.476 + k * 0.1, 0.37, 0.68, front + 0.01, front + 0.045, tone(IRON, 0.6)))
  // the brass rail along its front
  out.push(tube([[x0 + 0.05, 0.8, front + 0.09], [x1 - 0.05, 0.8, front + 0.09]], 0.016, { seg: 5, steps: 1, caps: [true, true] }).fill(BRASS, 0)) // prettier-ignore
  for (const x of [x0 + 0.1, x1 - 0.1]) out.push(plain(x - 0.015, x + 0.015, 0.785, 0.815, front - 0.01, front + 0.09, BRASS))
  // the tiles over it, white and lemon in turns
  out.push(plain(x0, x1, top - 0.01, 1.92, -HZ - 0.01, -HZ + 0.02, WHITE))
  const tiles = new Shape()
  const [nx, ny] = [10, 5]
  const [w, h] = [(x1 - x0) / nx, 0.2]
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      if ((i + j) % 2) continue
      const [tx, ty] = [x0 + i * w, top + j * h]
      const v = [[tx, ty], [tx + w, ty], [tx + w, ty + h], [tx, ty + h]].map(([a, b]) => tiles.vertex(a, b, -HZ + 0.022, LEMON, 0)) // prettier-ignore
      tiles.tri(v[0], v[1], v[2])
      tiles.tri(v[0], v[2], v[3])
    }
  out.push(tiles)
  // the hood: an oak beam, white plaster drawing in to the flue between the ceiling's beams
  out.push(plain(x0 - 0.04, x1 + 0.04, 1.9, 2.02, -HZ - 0.01, front + 0.02, OAK))
  out.push(cuboid(box(x0, x1, 2.01, 2.44, -HZ - 0.01, front), { color: WHITE }).warp((x, y, z) => (y > 2.2 ? [cx + (x - cx) * 0.4, y, z > -2.2 ? -2.08 : z] : [x, y, z])))
  out.push(plain(cx - half * 0.4, cx + half * 0.4, 2.43, HIGH + 0.01, -HZ - 0.01, -2.08, WHITE))
  // the pans, small to big out from the middle, on their rail under the beam
  const [ry, rz] = [1.87, front + 0.075]
  out.push(tube([[x0 + 0.04, ry + 0.02, rz - 0.04], [x1 - 0.04, ry + 0.02, rz - 0.04]], 0.013, { seg: 5, steps: 1, caps: [true, true] }).fill(BRASS, 0)) // prettier-ignore
  for (const [x, r] of [[-0.54, 0.13], [-0.21, 0.11], [0.12, 0.09], [0.49, 0.12], [0.91, 0.155]]) out.push(...pan(x, ry, rz, r)) // prettier-ignore
  // the soup: a great copper pot, its ladle standing in it
  const pot = spin([[0.2, -0.004], [0.245, 0.05], [0.25, 0.3], [0.28, 0.33], [0.235, 0.33], [0, 0.275]], 12, { paint: (i) => (i > 4 ? SOUP : i > 1 ? tone(COPPER, 1.2) : tone(COPPER, 0.85)) }) // prettier-ignore
  out.push(pot.place([0.76, top, -2.1]))
  for (const s of [-1, 1]) out.push(tube([[0.76 + s * 0.24, top + 0.24, -2.16], [0.76 + s * 0.32, top + 0.25, -2.1], [0.76 + s * 0.24, top + 0.24, -2.04]], 0.016, { seg: 4, steps: 1 }).fill(BRASS, 0)) // prettier-ignore
  out.push(tube([[0.7, top + 0.24, -2.14], [0.55, top + 0.56, -2.2]], [0.014, 0.02], { seg: 5, steps: 1, caps: [true, true] }).fill(OAK_LIGHT, 0)) // prettier-ignore
  // the kettle, in yellow enamel
  const kettle = spin([[0.13, -0.004], [0.155, 0.06], [0.12, 0.17], [0.03, 0.205], [0.03, 0.235], [0, 0.25]], 9, { paint: (i) => (i < 3 ? SUN : OAK_DARK) }) // prettier-ignore
  out.push(kettle.place([-0.42, top, -2.08]))
  out.push(tube([[-0.54, top + 0.07, -2.08], [-0.67, top + 0.2, -2.08]], [0.034, 0.016], { seg: 5, steps: 1, caps: [false, true] }).fill(SUN, 0)) // prettier-ignore
  out.push(tube([[-0.53, top + 0.15, -2.08], [-0.5, top + 0.29, -2.08], [-0.34, top + 0.29, -2.08], [-0.31, top + 0.15, -2.08]], 0.014, { seg: 4, steps: 1 }).fill(IRON, 0)) // prettier-ignore
  return out
}

/** A plaited string hung on the wall at `x`, its bulbs from `y` down, by turns to one side and the other. */
function string(x: number, y: number, n: number, r: number, color: V3, tip: V3): Shape[] {
  const step = r * 0.95
  const out: Shape[] = [tube([[x, y + 0.12, -HZ + 0.05], [x, y - n * step, -HZ + 0.05]], 0.016, { seg: 4, steps: 1, caps: [true, true] }).fill(rgb(0xcdb070), 0)] // prettier-ignore
  for (let k = 0; k < n; k++) {
    const s = k % 2 ? 1 : -1
    const bulb = spin([[0, -r * 0.9], [r * 0.95, -r * 0.4], [r * 0.9, r * 0.4], [0, r * 1.45]], 6, { paint: (i) => (i < 3 ? color : tip) }) // prettier-ignore
    out.push(bulb.place([x + s * r * 0.62, y - (k + 0.6) * step, -HZ + 0.08], [0.25, 0, s * 0.55]))
  }
  return out
}

/** By the range: onions and garlic from a peg board, and a crate from the garden on a bench under them. */
function garden(): Shape[] {
  const out: Shape[] = [plain(1.28, 1.72, 2.02, 2.1, -HZ - 0.01, -HZ + 0.03, OAK)]
  for (const x of [1.37, 1.62]) out.push(plain(x - 0.015, x + 0.015, 2.045, 2.075, -HZ, -HZ + 0.07, OAK_DARK))
  out.push(...string(1.37, 1.95, 7, 0.082, rgb(0xb9592f), rgb(0xd99a55)), ...string(1.62, 1.95, 6, 0.072, WHITE, rgb(0xe3d3bd)))
  // the bench
  out.push(plain(1.34, 2.06, 0.38, 0.43, -2.34, -1.92, OAK_LIGHT))
  for (const x of [1.42, 1.98]) out.push(plain(x - 0.03, x + 0.03, 0, 0.39, -2.3, -1.96, OAK))
  // the crate, two slats to its front, and what is in it
  const [a, b, c, d, y] = [1.4, 2.0, -2.31, -1.95, 0.43]
  out.push(plain(a, b, y - 0.002, y + 0.16, c + 0.01, d - 0.01, tone(OAK_DARK, 0.7)))
  for (const v of [y + 0.01, y + 0.13]) out.push(plain(a - 0.01, b + 0.01, v, v + 0.1, d - 0.02, d, OAK_LIGHT))
  for (const x of [a, b]) out.push(plain(x - 0.015, x + 0.015, y, y + 0.25, c, d + 0.01, OAK))
  for (const [x, z, h] of [[1.48, -2.02, 0.2], [1.61, -2.02, 0.2], [1.54, -2.12, 0.23]]) out.push(spin([[0, -0.055], [0.062, 0], [0.04, 0.045], [0, 0.035]], 5, { paint: (i) => (i < 3 ? TOMATO : LEAF) }).place([x, y + h, z])) // prettier-ignore
  // (ears of corn standing in it)
  for (const [x, z, lean] of [
    [1.73, -2.06, 0.12],
    [1.83, -2.13, -0.05],
    [1.92, -2.05, -0.16],
  ]) {
    out.push(spin([[0.034, 0], [0.042, 0.14], [0, 0.27]], 6).fill(rgb(0xf2c53d), 0).place([x, y + 0.15, z], [0.12, 0, lean])) // prettier-ignore
    out.push(spin([[0.034, 0], [0.062, 0.15], [0, 0.1]], 5).fill(LEAF, 0).place([x, y + 0.14, z], [0.12, 0, lean])) // prettier-ignore
  }
  return out
}

/** A sack of flour, tied at its neck, a yellow band round it. */
function sack(x: number, z: number, tall: number, turn: number): Shape {
  const rings = [[0, 0.17], [0.12, 0.205], [0.5, 0.19], [0.76, 0.13], [0.84, 0.06], [1, 0.12]].map(([y, r]) => ({ c: [0, y * tall, 0] as V3, rx: r * 1.08, ry: r * 0.88 })) // prettier-ignore
  const s = loft(rings, { seg: 8, steps: 1, up: [0, 0, 1], shape: (a) => squircle(a, 2.6), caps: [false, true] })
  return s.paint((_x, y) => (y > tall * 0.8 && y < tall * 0.9 ? SUN : tone(SACK, 0.8 + 0.2 * smoothstep(0, 0.3, y))), 0).place([x, 0, z], [0, turn, 0])
}

/** The counter to the right: dough under the rolling pin, eggs, a crock of wooden spoons; plates over it. */
function counter(): Shape[] {
  const { z0, z1, x, top } = COUNTER
  // (made along the back wall, its x the room's z, and turned)
  const out: Shape[] = [
    plain(z0 + 0.03, z1 - 0.03, 0, 0.1, -HX, -x - 0.06, OAK_DARK),
    plain(z0, z1, 0.09, top - 0.05, -HX, -x, WHITE),
    plain(z0 - 0.03, z1 + 0.03, top - 0.06, top, -HX, -x + 0.04, OAK_LIGHT),
  ]
  const w = (z1 - z0) / 3
  for (let k = 0; k < 3; k++) {
    const a = z0 + k * w + 0.05
    out.push(plain(a, a + w - 0.1, 0.16, 0.78, -x - 0.01, -x + 0.028, k === 1 ? LEMON : SUN))
  }
  // the board: dough rolled out, the pin on it, a round of dough to come
  const y = top + 0.035
  out.push(plain(-0.62, 0.12, top - 0.002, y, -2.82, -2.38, OAK))
  out.push(spin([[0.205, -0.003], [0.18, 0.022], [0, 0.022]], 9, { ring: (_i, a) => 1 + 0.05 * Math.sin(a * 3 + 1) }).fill(rgb(0xf3e3bd), 0).place([-0.32, y, -2.6])) // prettier-ignore
  const pin = spin([[0, -0.29], [0.024, -0.18], [0.046, -0.17], [0.046, 0.17], [0.024, 0.18], [0, 0.29]], 6, { paint: (i) => (i > 1 && i < 4 ? OAK_LIGHT : SUN) }) // prettier-ignore
  out.push(pin.place([-0.3, y + 0.066, -2.56], [0, 0.35, Math.PI / 2]))
  out.push(ellipsoid(0.085, 0.06, 0.08, 7, 3).fill(rgb(0xf6e9c8), 0).place([0.03, y + 0.045, -2.66])) // prettier-ignore
  // eggs in a yellow bowl, the crock of spoons
  out.push(spin([[0.07, top - 0.003], [0.15, top + 0.1], [0.13, top + 0.1], [0, top + 0.05]], 9, { paint: (i) => (i < 2 ? SUN : tone(SUN, 0.7)) }).place([0.36, 0, -2.6])) // prettier-ignore
  for (const [ex, ez, ey] of [[0.31, -2.57, 0.1], [0.41, -2.57, 0.1], [0.36, -2.65, 0.11]]) out.push(ellipsoid(0.04, 0.04, 0.05, 5, 3).fill(ey > 0.105 ? rgb(0xe2b48c) : WHITE, 0).place([ex, top + ey, ez])) // prettier-ignore
  out.push(jug(0.24, WHITE, LEMON).place([-0.86, top, -2.68]))
  for (const [sx, sz, lx, lz] of [
    [-0.88, -2.7, 0.22, -0.1],
    [-0.84, -2.7, -0.18, -0.12],
    [-0.86, -2.66, 0.03, 0.12],
  ]) {
    out.push(tube([[sx, top + 0.12, sz], [sx - lx * 0.4, top + 0.4, sz + lz * 0.4]], 0.012, { seg: 3, steps: 1 }).fill(OAK, 0)) // prettier-ignore
    out.push(ellipsoid(0.034, 0.05, 0.016, 5, 2).fill(OAK_LIGHT, 0).place([sx - lx * 0.44, top + 0.43, sz + lz * 0.44], [0, 0, lx])) // prettier-ignore
  }
  // a shelf over it: blue and yellow plates in a row
  const s = 1.5
  out.push(plain(-0.95, 0.75, s - 0.035, s, -HX - 0.01, -2.66, OAK))
  for (const a of [-0.8, 0.6]) out.push(plain(a - 0.02, a + 0.02, s - 0.17, s - 0.03, -HX - 0.01, -2.72, OAK_DARK))
  ;[-0.65, -0.28, 0.09, 0.46].forEach((a, k) => out.push(plate(a, s - 0.004, -HX + 0.065, 0.14, k % 2 ? rgb(0x4f7f96) : SUN)))
  return out.map(toRight)
}

/** A jar, 0.19 m high: what is in it, its cloth lid. */
const jar = (color: V3, lid: V3) => spin([[0.066, -0.003], [0.074, 0.125], [0.085, 0.14], [0.056, 0.18], [0, 0.185]], 6, { paint: (i) => (i < 2 ? color : lid) }) // prettier-ignore

/** The shelves to the left: jam, pickles and marmalade, loaves over them, a pumpkin and a cheese under. */
function jars(): Shape[] {
  const { z0, z1, x, high } = SHELVES
  const out: Shape[] = []
  for (const z of [z0, z1]) out.push(plain(-HX - 0.01, x, 0, high, z - 0.025, z + 0.025, OAK))
  const boards = [0.16, 0.66, 1.08, 1.5, high - 0.02]
  for (const y of boards) out.push(plain(-HX - 0.01, x + 0.015, y - 0.035, y, z0, z1, OAK_LIGHT))
  const fill = [0xb92f35, 0xe58a1f, 0x6f8f3c, 0xf0c13c, 0x5b3a72, 0xd4432f].map(rgb)
  for (const [row, y] of [[0, boards[1]], [1, boards[2]]]) for (let k = 0; k < 5; k++) out.push(jar(fill[(k * (row ? 5 : 1) + row * 2) % 6], k % 2 ? WHITE : SUN).place([-2.7 + 0.03 * (k % 2), y, z0 + 0.25 + k * 0.3])) // prettier-ignore
  out.push(loaf(-2.71, boards[3], z0 + 0.45, 0.19, 1.3), jug(0.3, SUN, WHITE).place([-2.7, boards[3], z0 + 1.2]))
  // below: a pumpkin, a wheel of cheese
  const pumpkin = spin([[0.08, 0.0], [0.19, 0.09], [0.13, 0.21], [0, 0.19]], 16, { ring: (_i, a) => 1 + 0.07 * Math.cos(a * 8) }).fill(rgb(0xe07b2a), 0) // prettier-ignore
  out.push(pumpkin.place([-2.7, boards[0] - 0.004, z0 + 0.36]), tube([[-2.7, boards[0] + 0.17, z0 + 0.36], [-2.68, boards[0] + 0.27, z0 + 0.35]], [0.024, 0.016], { seg: 5, steps: 1, caps: [true, true] }).fill(LEAF, 0)) // prettier-ignore
  out.push(spin([[0.18, -0.003], [0.19, 0.06], [0.18, 0.13], [0, 0.13]], 9, { paint: (i) => (i < 3 ? SUN : LEMON) }).place([-2.71, boards[0], z0 + 1.15])) // prettier-ignore
  return out
}

/** On the table: a yellow runner, the big bowl of soup, one for you with its two spoons, bread on a board. */
function supper(): Shape[] {
  const { table: t } = COTTAGE_ROOM
  const out: Shape[] = []
  out.push(plain(t.x - t.hx - 0.012, t.x + t.hx + 0.012, t.top - 0.16, t.top + 0.005, t.z - 0.19, t.z + 0.19, SUN))
  for (const s of [-1, 1]) out.push(plain(t.x - t.hx - 0.014, t.x + t.hx + 0.014, t.top - 0.16, t.top + 0.007, t.z + s * 0.15 - 0.014, t.z + s * 0.15 + 0.014, WHITE))
  const bowl = (r: number, color: V3, seg: number) =>
    spin([[r * 0.5, -0.003], [r * 0.94, r * 0.45], [r, r * 0.62], [r * 0.86, r * 0.5], [0, r * 0.5]], seg, { paint: (i) => (i < 2 ? color : i < 3 ? WHITE : SOUP) }) // prettier-ignore
  out.push(bowl(0.17, rgb(0x4f7f96), 12).place([-0.4, t.top + 0.004, t.z + 0.0]))
  for (const [x, z, c] of [[-0.45, 0.03, LEAF], [-0.36, 0.05, TOMATO]] as [number, number, V3][]) out.push(ellipsoid(0.022, 0.014, 0.022, 5, 2).fill(c, 0).place([x, t.top + 0.086, t.z + z])) // prettier-ignore
  out.push(bowl(0.1, WHITE, 8).place([0.02, t.top + 0.004, t.z + 0.2]))
  // (the spoons, side by side)
  for (const [x, turn] of [
    [0.17, 0.1],
    [0.225, 0.2],
  ]) {
    const spoon = merge(ellipsoid(0.021, 0.01, 0.032, 6, 3), plain(-0.007, 0.007, -0.003, 0.007, 0.02, 0.15, OAK_LIGHT)).fill(OAK, 0)
    out.push(spoon.place([x, t.top + 0.008, t.z + 0.16], [0, turn, 0]))
  }
  // the bread: a loaf on its board, a slice off it
  out.push(plain(0.27, 0.61, t.top, t.top + 0.024, t.z - 0.13, t.z + 0.16, OAK_DARK), loaf(0.42, t.top + 0.012, t.z - 0.03, 0.14, 0.12))
  const slice = spin([[0.066, -0.012], [0.07, 0.01], [0.054, 0.012], [0, 0.012]], 8, { paint: (i) => (i < 2 ? CRUST : rgb(0xf3e0b4)) }) // prettier-ignore
  out.push(slice.place([0.52, t.top + 0.034, t.z + 0.09], [0.12, 0, -0.1]))
  return out
}

/** Pots of herbs on the window's sill. */
function herbs(): Shape[] {
  const out: Shape[] = []
  for (const [x, k, c] of [
    [0.24, 1, 0x5d8a45],
    [0.67, 1.15, 0x7ba650],
  ]) {
    const at: V3 = [WINDOW.x0 + x, WINDOW.y0 + 0.012, -HZ + 0.045]
    out.push(spin([[0.042, -0.002], [0.066, 0.1], [0, 0.095]], 6, { paint: () => rgb(0xc4713f) }).place(at)) // prettier-ignore
    for (const [dx, dy, r] of [[-0.03, 0.14, 0.055], [0.03, 0.17, 0.055]]) out.push(ellipsoid(r, r * k, r * 0.8, 5, 3).fill(tone(rgb(c), 0.85 + dy), 0).place([at[0] + dx, at[1] + dy * k, at[2]])) // prettier-ignore
  }
  return out
}

/** A stool at the table's side, its cushion yellow. */
function stool(): Shape[] {
  const { x, z } = COTTAGE_ROOM.side
  const out: Shape[] = [spin([[0.17, 0.4], [0.18, 0.445], [0.205, 0.475], [0.17, 0.505], [0, 0.51]], 8, { paint: (i) => (i < 2 ? OAK : i < 3 ? SUN : LEMON) }).place([x, 0, z])] // prettier-ignore
  for (const a of [0.5, 2.6, 4.7]) out.push(tube([[x + Math.cos(a) * 0.19, 0, z + Math.sin(a) * 0.19], [x + Math.cos(a) * 0.12, 0.42, z + Math.sin(a) * 0.12]], [0.018, 0.024], { seg: 5, steps: 1, caps: [true, false] }).fill(OAK, 0)) // prettier-ignore
  return out
}

/** The fire behind the range's grate. */
const grate = () =>
  cuboid(box(RANGE.x + RANGE.half - 0.51, RANGE.x + RANGE.half - 0.17, 0.36, 0.69, RANGE.z - 0.005, RANGE.z + 0.026), { color: rgb(0xf58a24), band: { y: 0.47, color: rgb(0xffc94a) } })

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...range(), ...garden(), sack(-1.5, -2.08, 0.62, 0.2), sack(-2.02, -2.02, 0.7, -0.3), ...counter(), ...jars(), ...supper(), ...herbs(), ...stool()],
      light: [grate()],
      stands: [
        SIDE_STAND,
        [RANGE.x, -2.13, RANGE.half - 0.05, 0.25, 0.4],
        [1.7, -2.13, 0.33, 0.2, 0.3],
        [-1.76, -2.06, 0.42, 0.14, 0.35],
        [2.62, (COUNTER.z0 + COUNTER.z1) / 2, 0.24, (COUNTER.z1 - COUNTER.z0) / 2 - 0.04, 0.4],
        [-2.72, (SHELVES.z0 + SHELVES.z1) / 2, 0.16, (SHELVES.z1 - SHELVES.z0) / 2, 0.35],
      ],
      rug: [SUN, WHITE, LEMON, WHITE, SUN, WHITE, LEMON, WHITE, SUN],
      curtain: LEMON,
      boards: rgb(0xc79763),
    }),
  solids: [
    SIDE_SOLID,
    [RANGE.x, 1.3, -2.1, RANGE.half + 0.04, 1.3, 0.35],
    [1.7, 0.45, -2.13, 0.38, 0.45, 0.24],
    [-1.76, 0.35, -2.1, 0.5, 0.35, 0.3],
    [2.62, 0.75, (COUNTER.z0 + COUNTER.z1) / 2, 0.34, 0.75, (COUNTER.z1 - COUNTER.z0) / 2 + 0.04],
    [-2.72, 1, (SHELVES.z0 + SHELVES.z1) / 2, 0.2, 1, (SHELVES.z1 - SHELVES.z0) / 2 + 0.03],
  ],
  weight: 4959,
}
