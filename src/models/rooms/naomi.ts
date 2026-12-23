import { ellipsoid, merge, random, rgb, type Shape, spin, tube, type V3 } from '../../lib/sculpt'
import type { Box } from '../../data/buildings'
import { box, cuboid } from '../boxes'
import { tone } from '../wildsKit'
import { COTTAGE_ROOM, CREAM, cup, HEARTH, HEARTH_SOLID, HEARTH_STAND, hearth, hearthFire, HIGH, HX, HZ, OAK, OAK_DARK, OAK_LIGHT, plain, type RoomDef, roomOf, WHITE, WINDOW } from './kit'

// Naomi's room, the herbalist's: a leaf for everything. Bunches of herbs dry over your head, a chest of small drawers
// stands behind her with a leaf painted on each and her jars on top, a wreath hangs over her chair, the window is full
// of pots, and a copper still drips into its bottle under three pressed leaves in their frames.

const SAGE = rgb(0x9bb08a)
const SAGE_DARK = rgb(0x6f8a66)
const LEAF = rgb(0x5f8f48)
const LEAF_DARK = rgb(0x3d6a3c)
const LAVENDER = rgb(0x8d6cc0)
const PLUM = rgb(0x7b5aa6)
const YELLOW = rgb(0xf0c23f)
const ROSE = rgb(0xcf5a56)
const CLAY = rgb(0xc27249)
const SOIL = rgb(0x4a3626)
const COPPER = rgb(0xd9773f)
const CORK = rgb(0xc99a62)
const GLASS = rgb(0xcfe3dc)
const STRAW = rgb(0xd2a95f)
const BRASS = rgb(0xdcb25a)
const PAPER = rgb(0xf4ecd8)

/** A stalk from the origin up along y: its stem, and its head from half its length to its tip. */
const stalk = (tall: number, r: number, stem: V3, head: V3) =>
  spin([[0, 0], [r * 0.4, tall * 0.45], [r, tall * 0.62], [0, tall]], 3, { paint: (i) => (i < 2 ? stem : i < 3 ? head : tone(head, 1.15)) }) // prettier-ignore

/** Stalks fanned out from one point at `at`, `n` of them, leaning out by up to `lean`; `down` hangs them. */
function fan(at: V3, n: number, tall: number, r: number, lean: number, stem: V3, head: V3, seed: number, down = false): Shape[] {
  const die = random(seed)
  return Array.from({ length: n }, (_, k) => {
    // (one up the middle, the others round it)
    const out = k === 0 ? 0 : lean * (0.8 + 0.4 * die())
    const turn = (k / Math.max(1, n - 1)) * Math.PI * 2 + die() * 0.4
    const one = stalk(tall * (0.86 + 0.24 * die()), r, stem, head).place([0, 0, 0], [out, 0, 0])
    return one.place([0, 0, 0], [0, turn, 0]).place(at, [down ? Math.PI : 0, 0, 0])
  })
}

/** The herbs that dry in bunches: how many heads, how thick, and their two colours. */
const HERBS: readonly [n: number, r: number, stem: V3, head: V3][] = [
  [5, 0.042, SAGE_DARK, LAVENDER],
  [5, 0.055, SAGE_DARK, tone(SAGE, 1.12)],
  [5, 0.05, LEAF_DARK, LEAF],
  [5, 0.046, LEAF, YELLOW],
  [5, 0.05, LEAF_DARK, ROSE],
]
/** A bunch drying, head down, from its string at `y`. */
function bunch(x: number, y: number, z: number, herb: number, tall: number, seed: number): Shape[] {
  const [n, r, stem, head] = HERBS[herb]
  const tie = y - 0.1
  return [
    plain(x - 0.007, x + 0.007, tie, y + 0.02, z - 0.007, z + 0.007, CREAM),
    // (the cut ends over the string that ties them)
    spin([[0, -0.05], [0.038, -0.03], [0.042, 0.04], [0, 0.045]], 4, { paint: (i) => (i < 2 ? CREAM : stem) }).place([x, tie, z]), // prettier-ignore
    ...fan([x, tie, z], n, tall, r, 0.33, stem, head, seed, true),
  ]
}

/** A leaf lying flat in the xy plane, its foot at the origin and its tip up. */
const leaf = (long: number, wide: number, color: V3, seg = 4, rings = 2) =>
  ellipsoid(wide / 2, 0.012, long / 2, seg, rings)
    .fill(color, 0)
    .place([0, long / 2, 0], [-Math.PI / 2, 0, 0])

/** A glass jar with a cork, full to three quarters of something of this colour. */
const jar = (x: number, y: number, z: number, r: number, tall: number, fill: V3) =>
  spin([[0, 0], [r, 0], [r, tall * 0.62], [r * 0.74, tall * 0.84], [r * 0.78, tall], [0, tall]], 5, { paint: (i) => (i < 3 ? fill : i < 4 ? GLASS : CORK) }).place([x, y - 0.002, z]) // prettier-ignore

/** A clay pot full of soil, its foot on the origin. */
const pot = (r: number, tall: number, color = CLAY) =>
  spin([[0, -0.002], [r * 0.7, -0.002], [r, tall], [0, tall * 0.86]], 7, { paint: (i) => (i < 2 ? tone(color, 0.85) : i < 3 ? color : SOIL) }) // prettier-ignore

// ───────────────────────────── the chest of drawers ─────────────────────────────

const CHEST = { x0: 0.4, x1: 1.75, front: -2.0, top: 1.42, cols: 5, rows: 4 }
function drawers(): Shape[] {
  const { x0, x1, front, top, cols, rows } = CHEST
  const out: Shape[] = [
    plain(x0, x1, 0.08, top, -HZ, front, OAK),
    plain(x0 + 0.05, x1 - 0.05, 0, 0.09, -HZ, front - 0.05, OAK_DARK),
    plain(x0 - 0.05, x1 + 0.05, top - 0.01, top + 0.04, -HZ, front + 0.05, OAK_LIGHT),
  ]
  const [w, h] = [(x1 - x0 - 0.06) / cols, (top - 0.14) / rows]
  const paints = [LEAF_DARK, LAVENDER, YELLOW, ROSE, LEAF, PLUM, COPPER]
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = x0 + 0.03 + w * (c + 0.5)
      const y = 0.11 + h * (r + 0.5)
      // (one drawer left open, what is in it looking out)
      const open = r === 2 && c === 3
      const z = front + (open ? 0.15 : 0.025)
      // (its back is inside the chest)
      const face = box(x - w / 2 + 0.013, x + w / 2 - 0.013, y - h / 2 + 0.013, y + h / 2 - 0.013, front - 0.02, z)
      out.push(cuboid(face, { color: open ? CREAM : tone(SAGE, (r + c) % 2 ? 1.05 : 1.28) }, (_c, n) => n[2] < 0))
      out.push(leaf(0.16, 0.09, paints[(r * 3 + c * 2) % paints.length]).place([x, y - 0.05, z + 0.004], [0, 0, ((r * 5 + c * 3) % 5) * 0.16 - 0.32]))
      out.push(
        ellipsoid(0.016, 0.016, 0.02, 4, 2)
          .fill(BRASS, 0)
          .place([x, y - 0.105, z + 0.012]),
      )
      if (open) out.push(...fan([x, y + 0.04, front + 0.07], 3, 0.22, 0.05, 0.5, LEAF_DARK, LEAF, 40))
    }
  // her jars along the top, and one shelf of them more over it
  const fills = [YELLOW, LEAF, PLUM, ROSE, SAGE, COPPER, LAVENDER, CREAM]
  ;[0.52, 0.76, 1.0, 1.26, 1.55].forEach((x, k) => out.push(jar(x, top + 0.04, -2.2, k % 2 ? 0.075 : 0.095, k % 2 ? 0.2 : 0.27, fills[k])))
  out.push(plain(x0, x1, 1.83, 1.87, -HZ - 0.01, -2.18, OAK))
  ;[0.6, 0.86, 1.46].forEach((x, k) => out.push(jar(x, 1.87, -2.285, 0.07, k % 2 ? 0.17 : 0.21, fills[(k * 3 + 6) % 8])))
  return out
}

// ───────────────────────────── the rest of it ─────────────────────────────

/** The wreath over her chair: sage leaves round and round, lavender and yellow buttons among them. */
function wreath(x: number, y: number, r: number): Shape[] {
  const out: Shape[] = []
  const n = 16
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2
    const way = a + (k % 2 ? 0.4 : -0.35)
    out.push(leaf(0.23, 0.1, [SAGE, LEAF, SAGE_DARK][k % 3]).place([x + Math.cos(a) * r, y + Math.sin(a) * r, -HZ + 0.02 + (k % 2) * 0.014], [0, 0, way]))
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.2
    out.push(ellipsoid(0.032, 0.032, 0.026, 5, 2).fill(k % 2 ? YELLOW : LAVENDER, 0).place([x + Math.cos(a) * r * 1.02, y + 0.03 + Math.sin(a) * r * 1.02, -HZ + 0.045])) // prettier-ignore
  }
  return out
}

/** The pots by the window: three on a bench under it, two on its sill. */
function windowGarden(): Shape[] {
  const mid = (WINDOW.x0 + WINDOW.x1) / 2
  const bench = 0.5
  const out: Shape[] = [plain(-2.3, -0.98, bench - 0.05, bench, -HZ, -1.98, OAK_LIGHT)]
  for (const x of [-2.2, -1.08]) out.push(plain(x - 0.035, x + 0.035, 0, bench - 0.04, -2.36, -2.03, OAK))
  const at = -2.17
  out.push(pot(0.14, 0.2).place([-2.07, bench, at]), ...fan([-2.07, bench + 0.14, at], 6, 0.36, 0.038, 0.42, SAGE_DARK, LAVENDER, 3))
  out.push(pot(0.14, 0.18, SAGE).place([mid, bench, at]), ...fan([mid, bench + 0.13, at], 5, 0.24, 0.062, 0.62, LEAF_DARK, LEAF, 5))
  out.push(pot(0.13, 0.2, WHITE).place([-1.2, bench, at]), ...fan([-1.2, bench + 0.14, at], 5, 0.33, 0.045, 0.45, SAGE_DARK, tone(SAGE, 1.15), 7))
  const sill = WINDOW.y0 + 0.015
  for (const [x, head, seed] of [[mid - 0.24, LEAF, 11], [mid + 0.22, YELLOW, 13]] as const) out.push(pot(0.07, 0.1).place([x, sill, -HZ + 0.03]), ...fan([x, sill + 0.07, -HZ + 0.03], 4, 0.19, 0.04, 0.35, LEAF_DARK, head, seed)) // prettier-ignore
  return out
}

/** The copper still on its bench against the -x wall, dripping into a bottle, and three pressed leaves framed over it. */
function still(): Shape[] {
  const [x, z] = [-2.6, -0.12]
  const top = 0.46
  const out: Shape[] = [plain(-HX + 0.02, -2.32, top - 0.06, top, -0.5, 0.68, OAK_LIGHT)]
  for (const s of [-0.41, 0.59]) out.push(plain(-HX + 0.06, -2.36, 0, top - 0.05, s - 0.035, s + 0.035, OAK))
  // the pot, its waist and its onion; the neck over and down into the bottle
  // (dark at its waist, bright on its shoulders: copper)
  const shine = [0.6, 0.6, 1, 1.3, 0.62, 1, 1.35, 1.2]
  out.push(spin([[0, 0], [0.17, 0], [0.215, 0.13], [0.18, 0.25], [0.075, 0.33], [0.13, 0.44], [0.1, 0.53], [0, 0.57]], 9, { paint: (i) => tone(COPPER, shine[i]) }).place([x, top - 0.002, z])) // prettier-ignore
  out.push(tube([[x, top + 0.52, z], [x, top + 0.66, z + 0.12], [x, top + 0.58, z + 0.36], [x, top + 0.24, z + 0.55]], [0.05, 0.04, 0.03, 0.022], { seg: 6, steps: 1, caps: [true, true] }).fill(tone(COPPER, 1.1), 0)) // prettier-ignore
  out.push(jar(x, top, z + 0.56, 0.095, 0.27, LAVENDER))
  // the frames: a round leaf, a long one, a fern
  const wall = -HX
  const sunk = (b: Box, color: V3) => cuboid(b, { color }, (_c, n) => n[0] < 0)
  const frame = (at: number, y: number, hz: number, hy: number) =>
    out.push(plain(wall - 0.01, wall + 0.03, y - hy, y + hy, at - hz, at + hz, OAK_DARK), sunk(box(wall + 0.01, wall + 0.036, y - hy + 0.04, y + hy - 0.04, at - hz + 0.04, at + hz - 0.04), PAPER))
  const press = (s: Shape, at: number, y: number) => out.push(s.place([wall + 0.04, y, at], [0, Math.PI / 2, 0]))
  frame(-0.46, 1.6, 0.2, 0.28)
  press(merge(leaf(0.3, 0.2, LEAF, 6, 4), plain(-0.007, 0.007, -0.08, 0.27, -0.004, 0.016, LEAF_DARK)), -0.46, 1.5)
  frame(0.06, 1.68, 0.23, 0.33)
  const fern: Shape[] = [plain(-0.008, 0.008, 0, 0.46, -0.006, 0.012, LEAF_DARK)]
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) fern.push(leaf(0.17 - k * 0.026, 0.06, SAGE_DARK).place([0, 0.09 + k * 0.09, 0], [0, 0, -s * 1.05]))
  press(merge(...fern), 0.06, 1.45)
  frame(0.58, 1.6, 0.2, 0.28)
  press(merge(...[-0.75, 0, 0.75].map((a) => leaf(0.24, 0.12, PLUM).place([0, 0, 0], [0, 0, a])), plain(-0.007, 0.007, -0.13, 0.04, -0.004, 0.012, LEAF_DARK)), 0.58, 1.56)
  return out
}

/** On the table: the mortar and its pestle, a tied bunch of lavender, a cup of tea. */
function tableHerbs(): Shape[] {
  const { table: t } = COTTAGE_ROOM
  const stone = rgb(0xe4e0d4)
  const [x, z] = [0.4, t.z + 0.02]
  const out: Shape[] = [plain(0.2, 0.6, t.top - 0.002, t.top + 0.012, t.z - 0.22, t.z + 0.24, SAGE)]
  out.push(spin([[0, 0], [0.085, 0], [0.06, 0.035], [0.12, 0.1], [0.135, 0.18], [0.11, 0.18], [0, 0.11]], 8, { paint: (i) => (i < 6 ? stone : LEAF) }).place([x, t.top + 0.01, z])) // prettier-ignore
  out.push(tube([[x - 0.01, t.top + 0.12, z], [x + 0.13, t.top + 0.31, z - 0.05]], [0.034, 0.022], { seg: 5, steps: 1, caps: [true, true] }).fill(tone(stone, 0.94), 0)) // prettier-ignore
  // (the bunch lies along the table: the hanging kind, laid down)
  const lying = merge(...bunch(0, 0.1, 0, 0, 0.27, 21).slice(1)).place([-0.52, t.top + 0.075, t.z + 0.1], [0, 0.35, Math.PI / 2], [0.55, 1, 0.9])
  out.push(lying, cup(-0.44, t.top, t.z - 0.2, 0.05, PLUM))
  return out
}

/** The basket she gathers in, full, on the floor at the table's side. */
function basket(x: number, z: number): Shape[] {
  return [
    spin([[0, 0], [0.18, 0], [0.24, 0.13], [0.23, 0.25], [0, 0.21]], 8, { paint: (i) => (i < 4 ? tone(STRAW, i % 2 ? 0.85 : 1.05) : LEAF_DARK) }).place([x, 0, z]), // prettier-ignore
    ...fan([x - 0.05, 0.16, z], 4, 0.32, 0.046, 0.5, SAGE_DARK, LAVENDER, 31),
    ...fan([x + 0.07, 0.16, z + 0.03], 4, 0.27, 0.055, 0.6, LEAF_DARK, LEAF, 33),
  ]
}

/** What dries overhead: along the long beam, and on a pole under the beams before the back wall. */
function drying(): Shape[] {
  const out: Shape[] = []
  const pole = HIGH - 0.185
  out.push(tube([[-2.3, pole, -1.78], [2.3, pole, -1.78]], 0.022, { seg: 5, steps: 1, caps: [true, true] }).fill(OAK, 0)) // prettier-ignore
  ;[[-0.95, 1], [0.42, 4], [0.92, 2], [1.42, 0]].forEach(([x, herb], k) => out.push(...bunch(x, pole, -1.78, herb, 0.3 + (k % 2) * 0.05, 50 + k))) // prettier-ignore
  ;[[-1.5, 3], [-0.46, 0], [0.4, 2], [1.2, 1]].forEach(([x, herb], k) => out.push(...bunch(x, HIGH - 0.32, 0, herb, 0.3 + ((k + 1) % 2) * 0.05, 60 + k))) // prettier-ignore
  return out
}

/** A copper cauldron of something green on its hook over the fire. */
function cauldron(): Shape[] {
  const [x, z] = [2.46, HEARTH.z]
  const shine = [0.55, 0.6, 1.15, 0.7, 1.35]
  return [
    spin([[0, 0.45], [0.13, 0.48], [0.18, 0.58], [0.13, 0.67], [0.17, 0.71], [0, 0.69]], 8, { paint: (i) => (i < 5 ? tone(COPPER, shine[i]) : LEAF) }).place([x, 0, z]), // prettier-ignore
    plain(x - 0.01, x + 0.01, 0.68, 0.9, z - 0.01, z + 0.01, OAK_DARK),
  ]
}

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...drawers(), ...wreath(-0.2, 1.82, 0.23), ...windowGarden(), ...still(), ...hearth(), ...cauldron(), ...tableHerbs(), ...basket(-1.12, -0.5), ...drying()],
      light: hearthFire(),
      stands: [[1.08, -2.2, 0.66, 0.2, 0.4], [-1.64, -2.2, 0.64, 0.18, 0.35], [-2.62, 0.09, 0.26, 0.56, 0.35], [-1.12, -0.5, 0.17, 0.17, 0.35], HEARTH_STAND],
      rug: [SAGE_DARK, CREAM, SAGE, PLUM, SAGE, CREAM, SAGE_DARK],
      curtain: rgb(0xa88bd0),
      fire: true,
    }),
  solids: [[1.08, 1, -2.18, 0.73, 1, 0.26], [-1.64, 0.5, -2.18, 0.68, 0.5, 0.24], [-2.62, 0.5, 0.09, 0.3, 0.5, 0.6], [-1.12, 0.25, -0.5, 0.24, 0.25, 0.24], HEARTH_SOLID],
  weight: 4995,
}
