import { ellipsoid, loft, merge, rgb, Shape, smoothstep, spin, tube, type V3 } from '../../lib/sculpt'
import { canvas, easel, easelAt, EASEL_TILT, farmPicture, on, patch, rect, round, type Point } from '../village/carmela'
import { mix } from '../structures'
import { tone } from '../wildsKit'
import { COTTAGE_ROOM, HX, HZ, jug, OAK, OAK_DARK, OAK_LIGHT, plain, roomOf, SIDE_STAND, type RoomDef } from './kit'

// Carmela's room, the painter's. From the door: the player's farm half painted on a big easel, and a rainbow that
// goes out of it over the wall behind her. To the left the colours in their jars, sheets drying on a line; to the right
// canvases against the wall under a purple cow; by the door a wall she has begun to paint blue. A white cat slept
// through it all, after a walk through the yellow.

const SKY = rgb(0x58aee6)
const SNOW = rgb(0xf6f4ee)
const LEMON = rgb(0xffc928)
const CORAL = rgb(0xf0604a)
const ORANGE = rgb(0xf7902c)
const LEAF = rgb(0x5cb85a)
const PLUM = rgb(0x8f62c9)
const PINK = rgb(0xf08cb0)
const NAVY = rgb(0x2f5fae)
const TIN = rgb(0xb9c2c8)

/** A jar of paint, its lid's cloth white, standing at `y`. */
const jar = (x: number, y: number, z: number, r: number, tall: number, color: V3) =>
  spin([[r * 0.86, -0.006], [r, tall * 0.3], [r * 0.92, tall * 0.8], [r * 0.7, tall * 0.84], [r * 0.7, tall], [0, tall]], 7, { paint: (i) => (i < 3 ? color : SNOW) }).place([x, y, z]) // prettier-ignore

/** A brush from `a` to its bristles at `b`, dipped in `color`. */
const brush = (a: V3, b: V3, color: V3, r = 0.009) => {
  const at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
  return merge(
    tube([a, at(0.78)], r, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_LIGHT, 0),
    tube([at(0.76), at(0.86), b], [r, r * 2, 0], { seg: 4, steps: 1, caps: [true, false] }).fill(color, 0),
  )
}

/** The rainbow over the wall behind her: five bands, each stopping where her arm did. */
function rainbow(): Shape[] {
  const [cx, cy, n] = [0.04, 1.12, 10]
  return [CORAL, ORANGE, LEMON, LEAF, SKY].map((color, band) => {
    const [r1, r0] = [0.9 - band * 0.082, 0.9 - (band + 1) * 0.082 + 0.002]
    const end = Math.PI + [0.02, 0.17, -0.06, 0.1, -0.12][band]
    const s = new Shape()
    // each step of the arc: its four corners (inner and outer, at the wall and before it), and the sides between
    const rings = Array.from({ length: n + 1 }, (_, k) => {
      const [c, d] = [Math.cos((end * k) / n), Math.sin((end * k) / n)]
      return ([[r0, 0.012], [r1, 0.012], [r1, -0.01], [r0, -0.01]] as const).map(([r, z]) => s.vertex(cx + r * c, cy + r * d, -HZ + z, color, 0)) // prettier-ignore
    })
    const quad = (a: number, b: number, c: number, d: number) => {
      s.tri(a, b, c)
      s.tri(a, c, d)
    }
    for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) quad(rings[k][j], rings[k][(j + 1) % 4], rings[k + 1][(j + 1) % 4], rings[k + 1][j])
    const [a, z] = [rings[0], rings[n]]
    quad(a[3], a[2], a[1], a[0])
    quad(z[0], z[1], z[2], z[3])
    return s
  })
}

/** The big easel behind her, turned to the door. */
const bigEasel = (): Shape[] => {
  const k = 0.88
  const picture = farmPicture(false).place(easelAt(0.95), [-EASEL_TILT, 0, 0], [k, k, 1])
  const at = easelAt(0.95)
  const things = [easel(2.05, 0.95), picture, brush([0.2, at[1] - 0.002, at[2] + 0.06], [0.42, at[1] + 0.02, at[2] + 0.055], ORANGE)]
  return things.map((s) => s.place([0.96, 0, -1.86], [0, -0.2, 0]))
}

/** The shelves of colours against the -x wall, sunflowers on top, and sheets drying over them. */
function colours(): Shape[] {
  const out: Shape[] = []
  const [z0, z1, x1] = [-0.75, 0.75, -2.5]
  for (const z of [z0, z1]) out.push(plain(-HX - 0.01, x1, 0, 1.0, z - 0.03, z + 0.03, SNOW))
  for (const y of [0.14, 0.56, 1.0]) out.push(plain(-HX - 0.01, x1 + 0.02, y - 0.04, y, z0 - 0.05, z1 + 0.05, SNOW))
  const row = (y: number, colors: V3[], r: number, tall: number) =>
    colors.forEach((c, k) =>
      out.push(jar(-2.66 + (k % 2) * 0.03, y, z0 + 0.17 + (k * (z1 - z0 - 0.34)) / (colors.length - 1), r * (1 - 0.08 * ((k * 2) % 3)), tall * (1 - 0.13 * ((k * 3) % 4) * 0.6), c)),
    )
  row(0.56, [CORAL, ORANGE, LEMON, LEAF, SKY, PLUM], 0.095, 0.27)
  row(0.14, [NAVY, PINK, SNOW, SKY, LEMON], 0.115, 0.27)
  out.push(jar(-2.66, 1.0, 0.18, 0.08, 0.19, SKY), jar(-2.68, 1.0, 0.42, 0.07, 0.15, CORAL))
  // the sunflowers she painted, in their jug
  out.push(jug(0.3, SKY, SNOW).place([-2.68, 1.0, -0.35]))
  for (const [y, z, r] of [
    [1.5, -0.5, 0.1],
    [1.6, -0.32, 0.115],
    [1.45, -0.18, 0.095],
  ]) {
    const at: V3 = [-2.6, y, z]
    out.push(tube([[-2.68, 1.2, -0.35], [at[0] - 0.02, y, z]], 0.012, { seg: 3, steps: 1, caps: [true, true] }).fill(LEAF, 0)) // prettier-ignore
    const head = merge(
      spin([[0, -0.02], [r, 0], [0, 0.02]], 14, { ring: (i, a) => (i === 1 && Math.round((a / Math.PI) * 7) % 2 ? 0.72 : 1) }).fill(LEMON, 0),
      spin([[r * 0.5, 0], [r * 0.4, 0.035], [0, 0.04]], 6).fill(rgb(0x6b3f20), 0),
    ) // prettier-ignore
    out.push(head.place(at, [0, 0, -1.25]))
  }
  // sheets on a line, a colour or two on each
  const line = (z: number) => 2.12 - 0.09 * (1 - (z / 1.15) ** 2)
  out.push(tube([[-HX - 0.01, line(-1.15), -1.15], [-HX + 0.07, line(-0.55), -0.55], [-HX + 0.07, line(0), 0], [-HX + 0.07, line(0.55), 0.55], [-HX - 0.01, line(1.15), 1.15]], 0.008, { seg: 3, steps: 1, caps: [true, true] }).fill(OAK_DARK, 0)) // prettier-ignore
  const sheets: [number, number, (add: (points: readonly Point[], c: V3) => Shape) => Shape[]][] = [
    [-0.8, 0.05, (add) => [add(round(0, -0.2, 0.1), CORAL)]],
    [-0.27, -0.04, (add) => [add([[-0.12, -0.31], [0.12, -0.31], [0.03, -0.09]], NAVY), add(round(0.07, -0.1, 0.035, 0.035, 6), LEMON)]], // prettier-ignore
    [0.27, 0.03, (add) => [add(round(0, -0.19, 0.11, 0.075), LEMON), add([[0.02, -0.12], [0.09, -0.09], [0.07, -0.05]], LEAF)]], // prettier-ignore
    [0.8, -0.05, (add) => [add(rect(-0.12, 0.12, -0.31, -0.2), PLUM), add(rect(-0.12, 0.12, -0.2, -0.13), PINK), add(rect(-0.12, 0.12, -0.13, -0.05), ORANGE)]], // prettier-ignore
  ]
  for (const [z, swing, draw] of sheets) {
    const sheet = merge(plain(-0.16, 0.16, -0.36, 0.005, -0.004, 0.004, SNOW), ...draw((points, c) => patch(points, 0, 0.01, c)))
    out.push(sheet.place([-HX + 0.072, line(z), z], [0, Math.PI / 2 + swing, 0]))
  }
  return out
}

/** Against the +x wall: two big canvases leaning, a purple cow over them. Each faces -x. */
function canvases(): Shape[] {
  const wall = (s: Shape, x: number, y: number, z: number, lean = 0) => s.place([0, 0, 0], [-lean, 0, 0]).place([x, y, z], [0, -Math.PI / 2, 0])
  // the sea at evening
  const sea = merge(
    canvas(1.0, 1.15),
    on(1, rect(-0.46, 0.46, 0.45, 1.11), 0xf7902c),
    on(2, rect(-0.46, 0.46, 0.9, 1.11), 0xf08cb0),
    on(2, round(-0.12, 0.5, 0.21, 0.21, 10), 0xffe066),
    on(3, rect(-0.46, 0.46, 0.04, 0.47), 0x2f5fae),
    on(4, rect(-0.3, 0.06, 0.34, 0.38), 0xffe066),
    on(4, rect(-0.22, -0.02, 0.22, 0.26), 0xffe066),
  )
  // half a lemon, bigger than she is wide
  const lemon = merge(
    canvas(0.85, 0.8),
    on(1, rect(-0.39, 0.39, 0.035, 0.765), 0x58aee6),
    on(2, round(0, 0.4, 0.31, 0.31, 12), 0xffb81c),
    on(3, round(0, 0.4, 0.27, 0.27, 12), 0xfff3c0),
    ...Array.from({ length: 6 }, (_, k) => {
      const a = (k / 6) * Math.PI * 2 + 0.3
      const p = (r: number, t: number): [number, number] => [r * Math.cos(t), 0.4 + r * Math.sin(t)]
      return on(4, [p(0.035, a), p(0.235, a - 0.4), p(0.25, a), p(0.235, a + 0.4)], 0xffd84a)
    }),
  )
  const cow = merge(
    canvas(1.1, 0.86),
    on(1, rect(-0.51, 0.51, 0.04, 0.82), 0xffd23f),
    on(2, [[-0.26, 0.04], [0.26, 0.04], [0.2, 0.3], [-0.2, 0.3]], 0x7247ad), // prettier-ignore
    on(2, round(-0.27, 0.56, 0.13, 0.06), 0x7247ad),
    on(2, round(0.27, 0.56, 0.13, 0.06), 0x7247ad),
    on(2, [[-0.17, 0.66], [-0.1, 0.66], [-0.17, 0.79]], 0xfff4dc), // prettier-ignore
    on(2, [[0.1, 0.66], [0.17, 0.66], [0.17, 0.79]], 0xfff4dc), // prettier-ignore
    on(3, [[-0.13, 0.26], [0.13, 0.26], [0.18, 0.5], [0.17, 0.66], [0.08, 0.72], [-0.08, 0.72], [-0.17, 0.66], [-0.18, 0.5]], 0x9a6fd6), // prettier-ignore
    on(4, round(0, 0.29, 0.16, 0.1), 0xf7a8c4),
    on(5, round(-0.06, 0.29, 0.022, 0.03, 6), 0x7a3a5a),
    on(5, round(0.06, 0.29, 0.022, 0.03, 6), 0x7a3a5a),
    ...[-0.09, 0.09].flatMap((x) => [on(4, round(x, 0.53, 0.048, 0.055), 0xffffff), on(5, round(x + 0.008, 0.52, 0.025, 0.032, 6), 0x22304a)]),
  )
  return [wall(sea, 2.62, 0, -0.95, 0.2), wall(lemon, 2.52, 0, -0.02, 0.33), wall(cow, HX + 0.005, 1.42, -0.42)]
}

/** The wall by the door she has begun to paint blue, its bucket, and the steps she stands on. */
function begun(): Shape[] {
  const out: Shape[] = []
  ;[[1.08, 1.02, 2.02], [1.26, 0.86, 2.12], [1.44, 0.95, 2.06], [1.62, 0.8, 2.14], [1.8, 1.08, 1.98]].forEach(([x, y0, y1], k) => out.push(plain(x - 0.095, x + 0.095, y0, y1, HZ - 0.012 - (k % 2) * 0.004, HZ + 0.01, tone(SKY, [1, 0.9, 1.06][k % 3])))) // prettier-ignore
  // the steps: two sides, three treads
  for (const s of [-1, 1]) {
    out.push(tube([[2.3 + s * 0.24, 0, 1.72], [2.3 + s * 0.18, 1.02, 2.06]], 0.028, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK, 0)) // prettier-ignore
    out.push(tube([[2.3 + s * 0.24, 0, 2.32], [2.3 + s * 0.18, 1.0, 2.1]], 0.024, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_DARK, 0)) // prettier-ignore
  }
  for (const [y, z] of [[0.33, 1.82], [0.66, 1.93], [1.02, 2.08]]) out.push(plain(2.09, 2.51, y - 0.035, y, z - 0.08, z + 0.08, OAK_LIGHT)) // prettier-ignore
  out.push(bucket(2.3, 1.02, 2.08, SKY), brush([2.36, 1.1, 2.06], [2.42, 1.42, 2.0], SKY, 0.013))
  return out
}
const bucket = (x: number, y: number, z: number, color: V3) =>
  spin([[0.075, -0.004], [0.1, 0.17], [0.088, 0.17], [0, 0.14]], 8, { paint: (i) => (i < 2 ? TIN : color) }).place([x, y, z]) // prettier-ignore

/** The white cat asleep on the stool, its paws yellow. */
function catOnStool(): Shape[] {
  const [x, z] = [-1.22, -0.2]
  const out: Shape[] = [spin([[0, 0.43], [0.2, 0.435], [0.21, 0.48], [0, 0.485]], 10).fill(SKY, 0).place([x, 0, z])] // prettier-ignore
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * (Math.PI / 2)
    out.push(tube([[x + Math.cos(a) * 0.19, 0, z + Math.sin(a) * 0.19], [x + Math.cos(a) * 0.12, 0.45, z + Math.sin(a) * 0.12]], 0.02, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_LIGHT, 0)) // prettier-ignore
  }
  const cat = [
    ellipsoid(0.17, 0.085, 0.13, 8, 5).place([0, 0.07, 0]),
    ellipsoid(0.08, 0.066, 0.066, 8, 4).place([0.13, 0.095, 0.09]),
    ...[-1, 1].map((s) => spin([[0.034, 0], [0, 0.075]], 4).place([0.13 + s * 0.047, 0.132, 0.085], [0, 0, -s * 0.25])),
    tube([[-0.14, 0.03, 0.03], [-0.1, 0.025, 0.135], [0.03, 0.025, 0.165]], [0.022, 0.026, 0.018], { seg: 5, steps: 1, caps: [true, true] }),
  ].map((s) => s.fill(SNOW, 0)) // prettier-ignore
  cat[2].fill(ORANGE, 0)
  // a patch of orange on its back, sleeping eyes, the yellow paws under its chin
  cat[0].paint((_x, _y, d) => mix(SNOW, ORANGE, smoothstep(0.02, -0.04, d)), 0)
  for (const s of [-1, 1]) cat.push(plain(0.13 + s * 0.034 - 0.015, 0.13 + s * 0.034 + 0.015, 0.098, 0.106, 0.14, 0.153, rgb(0x3a3030)))
  for (const s of [-1, 1])
    cat.push(
      ellipsoid(0.028, 0.02, 0.036, 5, 3)
        .place([0.13 + s * 0.032, 0.02, 0.135])
        .fill(LEMON, 0),
    )
  return [...out, ...cat.map((s) => s.place([x - 0.02, 0.48, z - 0.02], [0, 0.35, 0]))]
}

/** Paint lying on the floor: `points` seen from above, `high` over the boards. */
const lying = (points: readonly Point[], x: number, z: number, turn: number, color: V3, high = 0.007) =>
  patch(points, 0, high, color)
    .place([0, 0, 0], [-Math.PI / 2, 0, 0])
    .place([x, 0, z], [0, turn, 0])

/** What she dropped, and where the cat went. */
function splashes(): Shape[] {
  const out: Shape[] = []
  const blot = (x: number, z: number, r: number, color: V3, turn: number) => {
    out.push(lying(round(0, 0, r, r * 0.78, 9), x, z, turn, color))
    out.push(lying(round(0, 0, r * 0.28, r * 0.24, 6), x + r * 1.25 * Math.cos(turn), z - r * 1.25 * Math.sin(turn), 0, color))
    out.push(lying(round(0, 0, r * 0.17, r * 0.17, 5), x + r * 1.3 * Math.cos(turn + 1.9), z - r * 1.3 * Math.sin(turn + 1.9), 0, color))
  }
  blot(-1.95, 0.98, 0.17, LEMON, 0.4)
  blot(0.98, 0.95, 0.12, SKY, 2.4)
  blot(-0.86, 1.02, 0.09, CORAL, 0.9)
  blot(1.92, 0.62, 0.13, PLUM, -0.6)
  blot(1.8, -0.95, 0.12, LEAF, 1.2)
  // the cat's steps from the yellow to its stool
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.6) / 6
    const [x, z] = [-1.86 + 0.5 * t, 0.88 - 0.92 * t]
    const s = k % 2 ? 1 : -1
    const [px, pz] = [x + s * 0.05, z + s * 0.028]
    const high = Math.abs(px) < 1.52 && pz < 0.47 ? 0.02 : 0.007
    const c = tone(LEMON, 1 - 0.04 * k)
    out.push(lying(round(0, 0, 0.035, 0.028, 6), px, pz, 0, c, high))
    for (const a of [-0.55, 0.05, 0.65]) out.push(lying(round(0, 0, 0.014, 0.014, 4), px + 0.056 * Math.sin(0.5 + a), pz - 0.056 * Math.cos(0.5 + a), 0, c, high))
  }
  return out
}

/** On the table: her palette, brushes in a jar, a lemon and the little picture she makes of it. */
function onTable(): Shape[] {
  const { table: t } = COTTAGE_ROOM
  const out: Shape[] = []
  const board = [[-0.2, -0.05], [-0.1, -0.13], [0.06, -0.14], [0.19, -0.07], [0.21, 0.04], [0.12, 0.12], [-0.02, 0.13], [-0.15, 0.09]] as const // prettier-ignore
  const flat = (points: readonly Point[], x: number, z: number, y0: number, y1: number, c: V3) => patch(points, y0, y1, c).place([x, 0, z], [-Math.PI / 2, 0, 0])
  out.push(flat(board, 0.1, -0.3, t.top - 0.003, t.top + 0.016, OAK))
  ;[CORAL, ORANGE, LEMON, LEAF, SKY, PLUM].forEach((c, k) => {
    const a = -0.35 + k * 0.72
    out.push(flat(round(0, 0, 0.034, 0.028, 6), 0.1 + 0.135 * Math.cos(a), -0.3 - 0.075 * Math.sin(a), t.top + 0.01, t.top + 0.026, c))
  })
  // the brushes
  const [bx, bz] = [0.5, -0.56]
  out.push(jug(0.2, SNOW, SKY).place([bx, t.top, bz]))
  for (const [dx, dz, up, c] of [[-0.075, 0.02, 0.4, CORAL], [0.0, -0.04, 0.45, LEMON], [0.07, 0.03, 0.39, PLUM], [0.03, 0.06, 0.34, LEAF]] as [number, number, number, V3][]) out.push(brush([bx - dx * 0.3, t.top + 0.1, bz - dz * 0.3], [bx + dx, t.top + up, bz + dz], c, 0.01)) // prettier-ignore
  // the lemon sitting for its picture
  const lemon = (x: number, z: number) => loft([[-0.062, 0], [-0.045, 0.02], [0, 0.042], [0.045, 0.02], [0.062, 0]].map(([a, r]) => ({ c: [a, 0, 0] as V3, rx: r, ry: r })), { seg: 7, steps: 1 }).fill(LEMON, 0).place([x, t.top + 0.045, z], [0, 0.5, 0]) // prettier-ignore
  out.push(spin([[0.06, t.top - 0.002], [0.085, t.top + 0.012], [0, t.top + 0.006]], 8).fill(SKY, 0).place([-0.24, 0, -0.33]), lemon(-0.24, -0.33)) // prettier-ignore
  const small = merge(canvas(0.27, 0.23), on(1, rect(-0.12, 0.12, 0.015, 0.215), 0xf08cb0), on(2, round(0, 0.11, 0.078, 0.05), 0xffc928), on(3, [[0.03, 0.15], [0.085, 0.175], [0.05, 0.19]], 0x5cb85a)) // prettier-ignore
  out.push(small.place([0, 0, 0], [-0.25, 0, 0]).place([-0.47, t.top + 0.001, -0.6], [0, 0.35, 0]))
  // what holds it up behind
  out.push(tube([[-0.47, t.top + 0.17, -0.625], [-0.5, t.top, -0.72]], 0.009, { seg: 3, steps: 1, caps: [true, true] }).fill(OAK, 0)) // prettier-ignore
  return out
}

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...rainbow(), ...bigEasel(), ...colours(), ...canvases(), ...begun(), ...catOnStool(), ...splashes(), ...onTable()],
      stands: [SIDE_STAND, [0.96, -1.86, 0.4, 0.3, 0.3], [-2.7, 0, 0.2, 0.75, 0.45], [2.75, -0.55, 0.12, 0.9, 0.4], [2.3, 2.05, 0.22, 0.25, 0.3]],
      rug: [SKY, SNOW, LEMON, SNOW, CORAL, SNOW, SKY, SNOW, LEAF, SNOW, SKY].map((c) => tone(c, 0.94)),
      curtain: SKY,
      boards: rgb(0xd2bd9c),
    }),
  solids: [
    [0.96, 0.9, -1.88, 0.56, 0.9, 0.42],
    [-2.68, 0.55, 0, 0.22, 0.55, 0.8],
    [2.64, 0.6, -0.5, 0.25, 0.6, 0.97],
    [2.3, 0.6, 2.02, 0.28, 0.6, 0.33],
    [-1.22, 0.35, -0.2, 0.22, 0.35, 0.22],
  ],
  weight: 4979,
}
