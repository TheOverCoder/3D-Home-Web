import { ellipsoid, rgb, Shape, spin, tube, type V3 } from '../../lib/sculpt'
import { cuboid, box } from '../boxes'
import { timber } from '../village/shimon'
import { extrude, planks, tone } from '../wildsKit'
import { chair, COTTAGE_ROOM, CREAM, HX, HZ, OAK, OAK_DARK, OAK_LIGHT, plain, roomOf, SIDE_SOLID, SIDE_STAND, type RoomDef } from './kit'

// Shimon's room, the joiner's: a workshop where everything hangs straight and in its order, from the biggest to the
// smallest. Behind him his green tool board over the bench, a dovetailed board in its vice; along the right wall his
// timber, stood by length and by colour; on the left three chairs hung from a peg rail over a row of wooden ducks, and
// at the table the chair he is still making. What is out of place: the shavings, and the one mallet whose pale shape is
// left on the board, for it lies on the table by the model of his swing for the square (../village/shimon.ts).

const GREEN = rgb(0x4f7a52)
const GREEN_DARK = rgb(0x3d6347)
const GREEN_PALE = rgb(0x7fa37c)
const BEECH = rgb(0xdcb67e)
const RAW = rgb(0xecd0a0)
const STEEL = rgb(0xc3cbd0)
const IRON = rgb(0x46484a)
const YELLOW = rgb(0xf0c040)

/** A curl of shaving lying on its side: a ribbon wound one turn and a half, `r` round. */
function curl(r: number, wide: number): Shape {
  const n = 7
  const s = new Shape()
  const rows = Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * Math.PI * 3
    const [out, inn] = [r * (1 - (k / n) * 0.45), r * (1 - (k / n) * 0.45) - 0.006]
    const c = tone(RAW, 1.06 - (k % 2) * 0.12)
    // (each turn a little along from the last, so the ribbon never runs through itself)
    const x = wide * 0.35 * (k / n)
    return [[-wide / 2, out], [wide / 2, out], [wide / 2, inn], [-wide / 2, inn]].map(([w, q]) => s.vertex(x + w, r * 0.68 + Math.sin(a) * q, Math.cos(a) * q, c, 0)) // prettier-ignore
  })
  for (let k = 0; k < n; k++)
    for (let j = 0; j < 4; j++) {
      const [a, b, c, d] = [rows[k][j], rows[k][(j + 1) % 4], rows[k + 1][(j + 1) % 4], rows[k + 1][j]]
      s.tri(a, b, c)
      s.tri(a, c, d)
    }
  const [f, l] = [rows[0], rows[n]]
  s.tri(f[0], f[2], f[1])
  s.tri(f[0], f[3], f[2])
  s.tri(l[0], l[1], l[2])
  s.tri(l[0], l[2], l[3])
  return s
}

/** A saw hanging by its handle's ring at the origin, `tall` long, its teeth to the left. */
function saw(tall: number): Shape[] {
  const wide = 0.09 + tall * 0.18
  const top = -0.05
  const teeth = 5
  const edge: [number, number][] = []
  // up the straight back on the right, then down the teeth on the left
  edge.push([wide * 0.5, top], [-wide * 0.5, top])
  for (let k = 0; k < teeth; k++) {
    const y = top - ((tall - 0.05) * (k + 1)) / teeth
    const at = (q: number) => -wide * (0.5 - 0.42 * q)
    edge.push([at((k + 0.85) / teeth) - 0.014, y + 0.012], [at((k + 1) / teeth), y])
  }
  edge.push([wide * 0.3, -tall])
  const r = 0.045 + tall * 0.055
  const ring = spin([[r * 0.42, -0.018], [r, -0.018], [r, 0.018], [r * 0.42, 0.018], [r * 0.42, -0.018]], 8).fill(BEECH, 0).place([0, 0, 0.012], [Math.PI / 2, 0, 0]) // prettier-ignore
  return [extrude(edge, 0, 0.012).fill(STEEL, 0), ring]
}

/** A mallet hanging head up, the head's middle at the origin, `k` its size. `flat`: only its shape, painted. */
function mallet(k: number, color?: V3): Shape[] {
  const d = color ? 0.004 : 0.045 * k
  return [
    cuboid(box(-0.115 * k, 0.115 * k, -0.06 * k, 0.06 * k, 0, d * 2), { color: color ?? BEECH }),
    cuboid(box(-0.02 * k, 0.02 * k, -0.4 * k, -0.05 * k, d * 0.7, d * 1.3 + (color ? 0.002 : 0)), { color: color ?? OAK }),
  ]
}

/** The board of tools on the back wall, over the bench: every tool of a kind from the biggest to the smallest. */
function toolBoard(): Shape[] {
  const out: Shape[] = []
  const face = -HZ + 0.045
  out.push(plain(-0.8, 1.98, 1.34, 2.3, -HZ - 0.01, -HZ + 0.03, OAK_LIGHT), plain(-0.76, 1.94, 1.38, 2.26, -HZ, face, GREEN_DARK))
  let x = -0.55
  ;[0.68, 0.58, 0.48, 0.38, 0.29].forEach((tall, k) => {
    out.push(...saw(tall).map((s) => s.place([x, 2.13, face])), plain(x - 0.014, x + 0.014, 2.13, 2.158, face - 0.01, face + 0.05, OAK_DARK))
    x += 0.285 - k * 0.022
  })
  x = 0.78
  ;[1.15, 0.98, 0.82, 0.68].forEach((k, i) => {
    const y = 2.19 - 0.06 * k
    if (i === 1) out.push(...mallet(k, GREEN_PALE).map((s) => s.place([x, y, face - 0.002])))
    else {
      out.push(...mallet(k).map((s) => s.place([x, y, face])))
      for (const s of [-1, 1]) out.push(plain(x + s * 0.05 * k - 0.012, x + s * 0.05 * k + 0.012, y - 0.06 * k - 0.022, y - 0.06 * k + 0.004, face - 0.01, face + 0.07, OAK_DARK))
    }
    x += 0.285 - i * 0.025
  })
  // chisels along a rail
  out.push(plain(0.62, 1.86, 1.6, 1.64, face - 0.01, face + 0.035, BEECH))
  for (let k = 0; k < 7; k++) {
    const [cx, h] = [0.72 + k * 0.172, 1 - k * 0.09]
    out.push(plain(cx - 0.022 * h, cx + 0.022 * h, 1.63 - 0.22 * h, 1.61, face - 0.005, face + 0.022, STEEL))
    out.push(plain(cx - 0.026, cx + 0.026, 1.635, 1.64 + 0.13 * h, face, face + 0.04, k % 2 ? YELLOW : rgb(0xb5482f)))
  }
  return out
}

/** The bench under the board, its front vice with a dovetailed board in it, a plane, and its lamp's foot. */
function bench(): Shape[] {
  const out: Shape[] = []
  out.push(plain(0.72, 2.0, 0.78, 0.89, -HZ + 0.01, -1.8, BEECH), plain(0.8, 1.92, 0.66, 0.79, -HZ + 0.03, -1.86, tone(BEECH, 0.8)))
  for (const x of [0.86, 1.86]) for (const z of [-2.3, -1.9]) out.push(plain(x - 0.055, x + 0.055, 0, 0.7, z - 0.055, z + 0.055, OAK_LIGHT))
  // under it short boards, squared up in a pile
  out.push(plain(0.8, 1.92, 0.17, 0.22, -2.34, -1.86, OAK))
  for (const [k, c] of [BEECH, OAK, RAW, OAK_LIGHT].entries()) out.push(plain(1.0, 1.72 - k * 0.12, 0.215 + k * 0.055, 0.27 + k * 0.055, -2.28, -1.9, c))
  // the vice: its jaw, the screw and its bar
  const v = 0.94
  out.push(plain(v - 0.17, v + 0.17, 0.6, 0.87, -1.755, -1.68, tone(OAK, 1.1)))
  out.push(tube([[v, 0.7, -1.7], [v, 0.7, -1.57]], 0.03, { seg: 6, steps: 1, caps: [true, true] }).fill(IRON, 0)) // prettier-ignore
  out.push(tube([[v - 0.13, 0.7, -1.59], [v + 0.13, 0.7, -1.59]], 0.016, { seg: 5, steps: 1, caps: [true, true] }).fill(BEECH, 0)) // prettier-ignore
  // the board in it, three tails cut in its top
  out.push(plain(v - 0.15, v + 0.15, 0.4, 1.12, -1.805, -1.75, RAW))
  for (const x of [-0.105, 0, 0.105]) out.push(cuboid(box(-1, 1, 0, 0.1, -1.805, -1.75), { color: tone(RAW, 1.04) }).warp((a, y, z) => [v + x + a * (y > 0.05 ? 0.045 : 0.026), 1.115 + y, z]))
  // a plane on the bench, and the curl it has just cut
  out.push(plain(1.28, 1.62, 0.885, 0.96, -2.04, -1.95, OAK), extrude([[1.42, 0.95], [1.47, 0.95], [1.41, 1.06], [1.37, 1.05]], -2.015, -1.975).fill(STEEL, 0)) // prettier-ignore
  out.push(ellipsoid(0.03, 0.045, 0.03, 5, 3).place([1.32, 0.99, -1.995]).fill(GREEN, 0), plain(1.53, 1.57, 0.95, 1.04, -2.01, -1.98, GREEN))
  out.push(curl(0.045, 0.06).place([1.17, 0.888, -1.96], [0, 0.4, 0]))
  // the lamp's foot and cap (its glass glows: `lampGlow`)
  out.push(plain(1.77, 1.89, 0.885, 0.92, -2.26, -2.14, IRON), plain(1.78, 1.88, 1.1, 1.13, -2.25, -2.15, IRON))
  return out
}
const lampGlow = () => spin([[0, 0.915], [0.035, 0.915], [0.05, 0.98], [0.035, 1.105], [0, 1.105]], 6).fill(rgb(0xffd68a), 0).place([1.83, 0, -2.2]) // prettier-ignore

/** Shavings on the floor before the bench. */
const shavings = (): Shape[] =>
  [[0.82, -1.5, 0.05, 0.3], [1.12, -1.62, 0.04, 1.2], [1.34, -1.42, 0.055, -0.5], [1.62, -1.6, 0.045, 0.8], [1.5, -1.24, 0.04, 1.7]].map(([x, z, r, turn]) => curl(r, 0.07).place([x, 0, z], [0, turn, 0])) // prettier-ignore

/** His timber along the right wall: ten boards from the longest to the shortest, from honey to walnut. */
function timberRack(): Shape[] {
  const out: Shape[] = []
  const n = 10
  for (let k = 0; k < n; k++) {
    const tall = 2.3 - k * 0.145
    const z = -1.62 + k * 0.255
    const [pale, dark] = [rgb(0xd09a5c), rgb(0x54321f)]
    const t = k / (n - 1)
    out.push(timber([2.62, 0.05, z], [HX - 0.02, tall, z], 0.05, 0.21, [pale[0] + (dark[0] - pale[0]) * t, pale[1] + (dark[1] - pale[1]) * t, pale[2] + (dark[2] - pale[2]) * t]))
  }
  // the sill they stand on, and the green rail before them
  out.push(plain(2.5, HX, 0, 0.07, -1.8, 0.86, OAK), plain(2.5, 2.56, 0.06, 0.14, -1.8, 0.86, GREEN))
  for (const z of [-1.77, 0.83]) out.push(plain(2.5, 2.56, 0, 0.62, z - 0.03, z + 0.03, GREEN), plain(2.5, HX, 0.56, 0.62, z - 0.03, z + 0.03, GREEN))
  out.push(plain(2.505, 2.555, 0.55, 0.62, -1.8, 0.86, GREEN))
  return out
}

/** A wooden duck on a stand, looking along +x, `k` its size. */
function duck(k: number, color: V3): Shape[] {
  return [
    plain(-0.13, 0.13, 0, 0.03, -0.06, 0.06, OAK_LIGHT),
    ellipsoid(0.085, 0.085, 0.16, 7, 4)
      .place([0, 0.1, 0], [-0.12, Math.PI / 2, 0])
      .fill(color, 0),
    ellipsoid(0.055, 0.06, 0.06, 6, 3).place([0.1, 0.205, 0]).fill(GREEN, 0),
    extrude([[0.13, 0.175], [0.225, 0.185], [0.13, 0.225]], -0.028, 0.028).fill(rgb(0xd9622b), 0), // prettier-ignore
  ].map((s) => s.place([0, 0, 0], [0, 0, 0], k))
}

/** The left wall: three chairs hung in a row from a peg rail, a long chest under them, a family of ducks on it. */
function leftWall(): Shape[] {
  const out: Shape[] = []
  const w = -HX
  out.push(plain(w - 0.01, w + 0.035, 1.93, 2.02, -1.75, 0.85, GREEN))
  let z = -1.3
  for (const [k, wood, seat] of [
    [1, OAK, CREAM],
    [0.8, GREEN, BEECH],
    [0.62, OAK, CREAM],
  ] as const) {
    // (hung by its back's top slat on two pegs)
    out.push(
      chair()
        .paint((_x, _y, _z, v) => (v < 24 ? seat : wood), 0)
        .place([w + 0.045 + 0.21 * k, 1.965 - 0.865 * k, z], [0, Math.PI / 2, 0], k),
    )
    for (const s of [-1, 1]) out.push(plain(w, w + 0.13, 1.93, 1.967, z + s * 0.1 * k - 0.016, z + s * 0.1 * k + 0.016, OAK_DARK))
    z += k === 1 ? 0.88 : 0.72
  }
  out.push(plain(w + 0.01, -2.46, 0.03, 0.44, -1.6, 0.7, GREEN), plain(w, -2.42, 0.43, 0.49, -1.64, 0.74, BEECH), plain(w, -2.5, 0, 0.04, -1.55, 0.65, OAK_DARK))
  for (const d of [-0.83, -0.07]) out.push(plain(-2.47, -2.445, 0.08, 0.4, d - 0.012, d + 0.012, tone(GREEN, 0.7)))
  for (const d of [-1.21, -0.45, 0.31]) out.push(plain(-2.47, -2.43, 0.25, 0.29, d - 0.07, d + 0.07, BEECH))
  z = -1.25
  for (const [k, color] of [
    [1.3, RAW],
    [1, OAK_LIGHT],
    [0.78, RAW],
    [0.58, OAK_LIGHT],
  ] as const) {
    // (each looks after the one before it)
    out.push(...duck(k, color).map((s) => s.place([-2.66, 0.488, z], [0, Math.PI / 2, 0])))
    z += 0.56 * k
  }
  return out
}

/** The chair he is making: legs, rails and one slat, no seat yet; a green clamp holds it square. */
function halfChair(): Shape[] {
  const out: Shape[] = []
  for (const x of [-0.19, 0.19])
    out.push(plain(x - 0.026, x + 0.026, 0, 0.45, 0.15, 0.202, RAW), plain(x - 0.026, x + 0.026, 0, 0.98, -0.212, -0.16, RAW), plain(x - 0.018, x + 0.018, 0.36, 0.42, -0.17, 0.16, BEECH))
  for (const z of [-0.186, 0.176]) out.push(plain(-0.18, 0.18, 0.36, 0.42, z - 0.018, z + 0.018, BEECH))
  out.push(plain(-0.18, 0.18, 0.55, 0.62, -0.2, -0.175, BEECH))
  // the clamp across its back: a bar and its two jaws
  out.push(plain(-0.27, 0.27, 0.8, 0.84, -0.155, -0.115, GREEN))
  for (const s of [-1, 1]) out.push(plain(s * 0.24 - 0.025, s * 0.24 + 0.025, 0.77, 0.87, -0.22, -0.11, GREEN))
  return out.map((s) => s.place([COTTAGE_ROOM.side.x, 0, COTTAGE_ROOM.side.z], [0, Math.PI / 2 - 0.25, 0]))
}

/** The model of the swing he is building for the square (its small sister: ../village/shimon.ts), 0.37 m wide. */
function swingModel(): Shape[] {
  const out: Shape[] = [plain(-0.18, 0.18, 0.31, 0.33, -0.01, 0.01, GREEN)]
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) out.push(timber([s * 0.16, 0, t * 0.1], [s * 0.16, 0.33, t * 0.008], 0.018, 0.018, GREEN))
    out.push(timber([s * 0.115, 0.08, 0], [s * 0.115, 0.32, 0], 0.008, 0.008, CREAM))
    // (its roof: a board a side, meeting at the ridge)
    out.push(plain(-0.2, 0.2, 0, 0.012, -0.12, 0.004, tone(OAK, s > 0 ? 1.15 : 0.95)).place([0, 0.375, 0], [-0.52, 0, 0]).place([0, 0, 0], [0, s > 0 ? Math.PI : 0, 0])) // prettier-ignore
    out.push(extrude([[-0.09, 0.32], [0.09, 0.32], [0, 0.378]], -0.004, 0.004).fill(GREEN, 0).place([s * 0.16, 0, 0], [0, Math.PI / 2, 0])) // prettier-ignore
  }
  out.push(plain(-0.12, 0.12, 0.08, 0.092, -0.035, 0.04, OAK_DARK), plain(-0.12, 0.12, 0.085, 0.17, -0.04, -0.028, OAK))
  return out
}

/** On the table: the model of the swing, an egg in its cup, his folding rule, and the mallet the board is short of. */
function tableThings(): Shape[] {
  const out: Shape[] = []
  const { top, z } = COTTAGE_ROOM.table
  out.push(plain(-0.63, -0.21, top - 0.004, top + 0.015, z - 0.17, z + 0.15, OAK))
  out.push(...swingModel().map((s) => s.place([-0.42, top + 0.013, z - 0.01], [0, 0.2, 0])))
  out.push(...mallet(0.98).map((s) => s.place([0.36, top, z + 0.02], [-Math.PI / 2, 0, -0.5])))
  // the rule, opened in a zigzag
  const rule: [number, number][] = [[-0.12, 0.3], [-0.02, 0.17], [0.08, 0.3], [0.18, 0.17], [0.28, 0.3]] // prettier-ignore
  for (let k = 0; k + 1 < rule.length; k++) {
    const [[x0, z0], [x1, z1]] = [rule[k], rule[k + 1]]
    const long = Math.hypot(x1 - x0, z1 - z0)
    const y = top + (k % 2) * 0.007
    out.push(plain(-0.012, long + 0.012, -0.003, 0.009, -0.018, 0.018, k % 2 ? tone(YELLOW, 0.9) : YELLOW).place([x0, y, z + z0], [0, Math.atan2(-(z1 - z0), x1 - x0), 0]))
  }
  out.push(spin([[0.035, top - 0.002], [0.014, top + 0.03], [0.036, top + 0.075], [0, top + 0.05]], 7, { paint: () => GREEN }).place([0.08, 0, z - 0.02])) // prettier-ignore
  out.push(
    ellipsoid(0.029, 0.04, 0.029, 7, 4)
      .place([0.08, top + 0.09, z - 0.02])
      .fill(rgb(0xf6e3cb), 0),
  )
  return out
}

/** Round the door: a measuring post with its sliding block for whoever comes in, and his apron and broom. */
function byTheDoor(): Shape[] {
  const out: Shape[] = []
  const f = HZ
  out.push(plain(0.86, 1.06, 0.02, 2.12, f - 0.04, f + 0.01, CREAM), plain(0.8, 1.12, 0, 0.06, f - 0.2, f, OAK))
  for (let k = 1; k <= 13; k++) out.push(plain(k % 2 ? 0.98 : 0.92, 1.05, k * 0.15 - 0.008, k * 0.15 + 0.008, f - 0.046, f - 0.03, IRON))
  out.push(plain(0.84, 1.08, 1.7, 1.76, f - 0.22, f - 0.02, GREEN))
  out.push(plain(-1.9, -0.85, 1.7, 1.78, f - 0.035, f + 0.01, GREEN))
  for (const x of [-1.72, -1.36, -1.0]) out.push(plain(x - 0.016, x + 0.016, 1.715, 1.75, f - 0.11, f - 0.02, OAK_DARK))
  // the apron, its bib and its pocket, by a loop on its peg
  out.push(plain(-1.39, -1.33, 1.5, 1.735, f - 0.085, f - 0.065, CREAM))
  out.push(cuboid(box(-1.52, -1.2, 0.75, 1.52, f - 0.1, f - 0.03), { color: GREEN }).warp((x, y, z) => [y > 1 ? -1.36 + (x + 1.36) * 0.62 : -1.36 + (x + 1.36) * 1.25, y, z]))
  out.push(plain(-1.47, -1.25, 0.95, 1.12, f - 0.115, f - 0.08, GREEN_DARK))
  // the broom, stood straight
  out.push(tube([[-1.72, 0.2, f - 0.09], [-1.72, 1.6, f - 0.09]], 0.017, { seg: 5, steps: 1, caps: [true, true] }).fill(BEECH, 0)) // prettier-ignore
  out.push(planks(-1.86, -1.58, 0, 0.24, f - 0.13, f - 0.05, 4, YELLOW))
  return out
}

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...toolBoard(), ...bench(), ...shavings(), ...timberRack(), ...leftWall(), ...halfChair(), ...tableThings(), ...byTheDoor()],
      light: [lampGlow()],
      stands: [SIDE_STAND, [1.36, -2.1, 0.6, 0.28, 0.4], [2.72, -0.47, 0.2, 1.3, 0.4], [-2.68, -0.45, 0.22, 1.15, 0.4]],
      rug: [GREEN, CREAM, GREEN_PALE, CREAM, GREEN, CREAM, GREEN_PALE, CREAM, GREEN],
      curtain: GREEN,
      boards: rgb(0xd2ab78),
    }),
  solids: [SIDE_SOLID, [1.36, 1, -2, 0.68, 1, 0.42], [2.7, 1.1, -0.47, 0.22, 1.1, 1.36], [-2.65, 1, -0.45, 0.26, 1, 1.22], [-1.65, 0.8, 2.3, 0.25, 0.8, 0.12], [0.98, 1.1, 2.29, 0.16, 1.1, 0.1]],
  weight: 4985,
}
