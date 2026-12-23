import { ellipsoid, merge, rgb, Shape, spin, tube, type V3 } from '../../lib/sculpt'
import { BRASS, gramophoneHorn, NAVY, WINE } from '../village/amnon'
import { extrude, tone } from '../wildsKit'
import { COTTAGE_ROOM, CREAM, cup, HX, HZ, OAK, OAK_DARK, OAK_LIGHT, plain, roomOf, windowPot, type RoomDef } from './kit'

// Amnon's room, the fiddler's: the double bass standing in the corner, its three small sisters on the wall over his
// head, the fiddle he plays on the table with its bow, the drum under the window, a gramophone and its records, and a
// piano where the others have their hearth. Before the table the floor is bare: somebody may want to dance.

const VARNISH = rgb(0xb5622a)
const BLACK = rgb(0x26211f)
const LAMP = rgb(0xffb950)

/** Half a fiddle's outline, from its foot to its shoulders (its body one metre long). */
const HALF: [number, number][] = [[0.15, 0.005], [0.255, 0.06], [0.295, 0.17], [0.265, 0.29], [0.195, 0.385], [0.155, 0.48], [0.18, 0.6], [0.225, 0.7], [0.235, 0.8], [0.19, 0.92], [0.09, 0.99]] // prettier-ignore

/** A fiddle, its body `long` m and `deep` (a share of it) thick, standing on its foot at the origin, its face to +z:
 *  1.64 bodies tall. A bass is the same shape, larger. */
function fiddle(long: number, color: V3, deep = 0.13): Shape {
  const line: [number, number][] = [...HALF, ...HALF.map(([x, y]): [number, number] => [-x, y]).reverse()]
  const n = line.length
  // (the varnish glows in the middle and is dark along the edge; the belly bulges a little)
  const body = extrude(line, 0, deep).paint((_x, _y, _z, k) => (k < n ? tone(color, 0.8) : k === 2 * n ? tone(color, 1.55) : tone(color, 0.5)), 0)
  body.p[2 * n * 3 + 2] += 0.035
  const f = deep + 0.03
  const slim = (x: number, y: number, tilt: number) => plain(-0.013, 0.013, -0.085, 0.085, 0, f - 0.012, BLACK).place([x, y, 0], [0, 0, tilt])
  const parts = [
    body,
    slim(0.1, 0.46, 0.16),
    slim(-0.1, 0.46, -0.16),
    // the tailpiece, the bridge, the fingerboard up the neck, the head with its pegs and its scroll
    plain(-0.045, 0.045, 0.03, 0.29, deep, f + 0.02, BLACK),
    plain(-0.085, 0.085, 0.4, 0.425, deep, f + 0.05, OAK_LIGHT),
    plain(-0.036, 0.036, 0.62, 1.4, f - 0.005, f + 0.035, BLACK),
    plain(-0.032, 0.032, 0.97, 1.42, deep * 0.45, f, tone(color, 0.75)),
    plain(-0.036, 0.036, 1.39, 1.58, deep * 0.3, f - 0.01, tone(color, 0.62)),
    plain(-0.12, 0.12, 1.44, 1.465, deep * 0.55, deep * 0.75, BLACK),
    plain(-0.12, 0.12, 1.52, 1.545, deep * 0.55, deep * 0.75, BLACK),
    spin([[0, -0.05], [0.062, -0.045], [0.062, 0.045], [0, 0.05]], 8).fill(tone(color, 0.8), 0).place([0, 1.59, deep * 0.6], [0, 0, Math.PI / 2]), // prettier-ignore
  ]
  return merge(...parts).place([0, 0, 0], [0, 0, 0], long)
}

/** The bass in its stand, leaning into the corner. */
function bass(): Shape[] {
  const [x, z] = [1.13, -1.98]
  const wood = OAK_DARK
  return [
    fiddle(1.1, VARNISH, 0.17).place([x, 0.12, z - 0.14], [-0.09, 0, 0]),
    plain(x - 0.3, x + 0.3, 0, 0.07, z - 0.22, z + 0.16, wood),
    plain(x - 0.02, x + 0.02, 0.05, 0.14, z - 0.06, z - 0.02, BLACK),
    ...[-1, 1].map((s) => plain(x + s * 0.27 - 0.03, x + s * 0.27 + 0.03, 0.05, 0.27, z - 0.2, z + 0.1, wood)),
  ]
}

/** The big drum under the window: wine red with a zigzag of cream cord, its sticks on its skin. */
function drum(): Shape[] {
  const [x, z, r, tall] = [-1.38, -1.98, 0.3, 0.54]
  const seg = 14
  const hoop = (y: number) => spin([[r - 0.01, y - 0.035], [r + 0.025, y - 0.035], [r + 0.025, y + 0.035], [r - 0.01, y + 0.035]], seg).fill(NAVY, 0) // prettier-ignore
  const out = [
    spin([[r, 0], [r, tall], [0, tall]], seg, { paint: (i) => (i < 1 ? tone(WINE, 0.9) : tone(WINE, 1.1)) }), // prettier-ignore
    spin([[r + 0.004, tall], [r + 0.004, tall + 0.012], [0, tall + 0.014]], seg).fill(rgb(0xf3ead6), 0), // prettier-ignore
    hoop(0.05),
    hoop(tall - 0.03),
  ]
  // the cord: up and down between the hoops, on the side you see
  for (let k = 0; k < 9; k++) {
    const p = (j: number): V3 => {
      const a = -1.5 + (j / 9) * 3
      return [Math.sin(a) * (r + 0.004), j % 2 ? tall - 0.05 : 0.07, Math.cos(a) * (r + 0.004)]
    }
    out.push(tube([p(k), p(k + 1)], 0.014, { seg: 3, steps: 1 }).fill(CREAM, 0))
  }
  for (const s of [-1, 1]) {
    out.push(tube([[s * 0.16, tall + 0.03, 0.16], [s * -0.05, tall + 0.03, -0.14]], 0.014, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_LIGHT, 0)) // prettier-ignore
    out.push(ellipsoid(0.034, 0.03, 0.034, 6, 3).place([s * -0.05, tall + 0.038, -0.14]).fill(OAK, 0)) // prettier-ignore
  }
  return out.map((s) => s.place([x, 0, z]))
}

/** The gramophone on its cabinet of records against the -x wall, singing into the room. */
function gramophone(): Shape[] {
  const [x, z] = [-2.6, -0.45]
  const [hx, hz] = [0.25, 0.32]
  const out = [
    // the cabinet, open to the room: its sides, its back, its shelf and its records
    plain(x - hx, x + hx, 0.02, 0.09, z - hz, z + hz, OAK_DARK),
    plain(x - hx, x - hx + 0.05, 0.05, 0.6, z - hz, z + hz, OAK_DARK),
    ...[-1, 1].map((s) => plain(x - hx, x + hx, 0, 0.6, z + s * (hz - 0.03) - 0.03, z + s * (hz - 0.03) + 0.03, OAK)),
    plain(x - hx - 0.03, x + hx + 0.03, 0.59, 0.64, z - hz - 0.03, z + hz + 0.03, OAK_LIGHT),
    // the box, its record, its crank
    plain(x - 0.21, x + 0.21, 0.63, 0.79, z - 0.22, z + 0.22, WINE),
    plain(x - 0.23, x + 0.23, 0.78, 0.81, z - 0.24, z + 0.24, OAK_LIGHT),
    spin([[0.18, 0.8], [0.18, 0.83], [0.065, 0.831], [0, 0.832]], 14, { paint: (i) => (i < 3 ? BLACK : BRASS) }).place([x + 0.02, 0, z]), // prettier-ignore
    tube([[x, 0.71, z + 0.2], [x, 0.71, z + 0.32], [x + 0.03, 0.6, z + 0.32]], 0.014, { seg: 4, steps: 1, caps: [true, true] }).fill(BRASS, 0), // prettier-ignore
    // the horn on its bent neck, over the record to the room and the door
    tube([[x - 0.17, 0.79, z], [x - 0.2, 0.96, z], [x - 0.13, 1.1, z]], [0.04, 0.034, 0.04], { seg: 6, steps: 2, caps: [true, true] }).fill(tone(BRASS, 0.75), 0), // prettier-ignore
    gramophoneHorn(0.58, 0.36, WINE)
      .place([0, 0, 0], [0, 0, -0.95])
      .place([x - 0.16, 1.06, z], [0, -0.35, 0]),
  ]
  // the records on edge, each in its sleeve
  ;[WINE, CREAM, NAVY, BRASS, tone(WINE, 1.3), NAVY, CREAM].forEach((c, k) => {
    const at = z - 0.23 + k * 0.066
    out.push(plain(x - 0.2, x + 0.2 - (k % 3) * 0.03, 0.08, 0.47 + (k % 2) * 0.03, at, at + 0.04, c))
  })
  return out
}

/** The piano against the +x wall, a song open on it, its lamp (its light is `lamps`), and the red stool. */
const PIANO = { z: -0.3, half: 0.72, x: 2.48 }
function piano(): Shape[] {
  const { z, half, x } = PIANO
  const wood = rgb(0x6e412a)
  const out = [
    plain(x, HX - 0.03, 0.04, 1.22, z - half, z + half, wood),
    plain(x - 0.03, HX - 0.02, 1.21, 1.26, z - half - 0.03, z + half + 0.03, tone(wood, 1.35)),
    // the panels, over the keys and under them
    plain(x - 0.015, x + 0.02, 0.86, 1.16, z - half + 0.08, z + half - 0.08, tone(wood, 1.3)),
    plain(x - 0.015, x + 0.02, 0.14, 0.58, z - half + 0.08, z + half - 0.08, tone(wood, 1.2)),
    // the shelf of keys between its cheeks, on two legs
    plain(x - 0.3, x + 0.02, 0.64, 0.71, z - half, z + half, tone(wood, 1.1)),
    plain(x - 0.27, x, 0.7, 0.735, z - half + 0.05, z + half - 0.05, rgb(0xf6efdf)),
    ...[-1, 1].flatMap((s) => [
      plain(x - 0.3, x + 0.02, 0.7, 0.79, z + s * (half - 0.03) - 0.03, z + s * (half - 0.03) + 0.03, wood),
      plain(x - 0.27, x - 0.2, 0, 0.65, z + s * (half - 0.06) - 0.035, z + s * (half - 0.06) + 0.035, wood),
      plain(x - 0.09, x + 0.02, 0.05, 0.08, z + s * 0.07 - 0.025, z + s * 0.07 + 0.025, BRASS),
    ]),
    // the song on its rest: two pages and a few round notes
    plain(x - 0.05, x, 0.84, 0.87, z - 0.3, z + 0.3, wood),
  ]
  const whites = 21
  const w = (2 * half - 0.1) / whites
  for (let k = 0; k < whites; k++)
    if (![2, 6].includes(k % 7) && k < whites - 1) out.push(plain(x - 0.18, x, 0.73, 0.762, z - half + 0.05 + (k + 1) * w - 0.017, z - half + 0.05 + (k + 1) * w + 0.017, BLACK))
  for (const s of [-1, 1]) out.push(plain(-0.006, 0.006, 0, 0.27, -0.105, 0.105, rgb(0xf7f1e2)).place([x - 0.035, 0.865, z + s * 0.108], [0, 0, -0.06]))
  for (const [dz, y] of [[-0.17, 1.07], [-0.12, 1.02], [-0.06, 1.05], [0.05, 0.98], [0.11, 1.03], [0.17, 1.08], [-0.14, 0.93], [0.08, 0.91]]) out.push(ellipsoid(0.008, 0.015, 0.02, 5, 2).place([x - 0.04 + (y - 0.865) * 0.06, y, z + dz]).fill(BLACK, 0)) // prettier-ignore
  // on its lid: the lamp's foot, and the clicking pyramid that keeps the time
  out.push(spin([[0.085, 1.255], [0.08, 1.285], [0.022, 1.31], [0.022, 1.5], [0, 1.5]], 8).fill(BRASS, 0).place([2.66, 0, z - 0.5])) // prettier-ignore
  out.push(spin([[0.11, 1.255], [0.045, 1.5], [0, 1.51]], 4).fill(OAK_LIGHT, 0).place([2.66, 0, z + 0.46])) // prettier-ignore
  out.push(plain(-0.006, 0.006, 0, 0.2, -0.007, 0.007, BRASS).place([2.575, 1.28, z + 0.46], [0.2, 0, -0.27]))
  // the stool, its seat turned down on its screw
  out.push(spin([[0.19, 0.44], [0.2, 0.48], [0.17, 0.53], [0, 0.545]], 12).fill(WINE, 0).place([1.84, 0, z])) // prettier-ignore
  out.push(spin([[0.17, 0.41], [0.19, 0.42], [0.19, 0.45], [0, 0.45]], 12).fill(OAK_DARK, 0).place([1.84, 0, z]), spin([[0, 0.1], [0.045, 0.25], [0.03, 0.42]], 6).fill(OAK, 0).place([1.84, 0, z])) // prettier-ignore
  for (const a of [0.4, 2.5, 4.6]) out.push(tube([[0, 0.22, 0], [Math.sin(a) * 0.19, 0.02, Math.cos(a) * 0.19]], 0.024, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK, 0).place([1.84, 0, z])) // prettier-ignore
  return out
}

/** On the table: the fiddle he plays and its bow, a song, his lamp and his tea. */
function table(): Shape[] {
  const { top } = COTTAGE_ROOM.table
  return [
    fiddle(0.44, rgb(0xc26a2c)).place([-0.08, top, -0.36], [-Math.PI / 2, 0, -1.2]),
    tube([[-0.12, top + 0.016, -0.2], [0.24, top + 0.026, -0.18], [0.56, top + 0.016, -0.19]], 0.011, { seg: 4, steps: 1, caps: [true, true] }).fill(OAK_DARK, 0), // prettier-ignore
    plain(-0.11, 0.54, top - 0.001, top + 0.01, -0.176, -0.158, CREAM),
    spin([[0.075, top - 0.002], [0.07, top + 0.03], [0.03, top + 0.05], [0.05, top + 0.09], [0, top + 0.09]], 8).fill(BRASS, 0).place([-0.46, 0, -0.42]), // prettier-ignore
    cup(-0.27, top, -0.3, 0.045, NAVY),
  ]
}

/** On the walls: three fiddles over his head, a tambourine past the gramophone, a strap of bells on the door. */
function hung(): Shape[] {
  const out = [plain(-0.75, 0.75, 2.33, 2.39, -HZ - 0.01, -HZ + 0.035, OAK_DARK)]
  const row: [number, number, V3][] = [[-0.5, 0.56, VARNISH], [0.02, 0.49, rgb(0x9a4a2a)], [0.48, 0.42, rgb(0xc98238)]] // prettier-ignore
  for (const [x, long, c] of row) out.push(fiddle(long, c).place([x, 2.35 - long * 1.6, -HZ + 0.005]))
  // the tambourine: a hoop, its skin, brass jingles, two ribbons
  const [y, z] = [1.72, -1.25]
  const flat = (s: Shape) => s.place([-HX, y, z], [0, 0, -Math.PI / 2])
  out.push(flat(spin([[0, -0.01], [0.235, 0], [0.235, 0.075], [0.205, 0.075], [0.2, 0.05], [0, 0.05]], 16, { paint: (i) => (i < 4 ? WINE : rgb(0xf3ead6)) }))) // prettier-ignore
  for (let k = 0; k < 6; k++) out.push(flat(ellipsoid(0.03, 0.022, 0.03, 6, 2).place([Math.sin(k * 1.047 + 0.5) * 0.24, 0.04, Math.cos(k * 1.047 + 0.5) * 0.24]).fill(BRASS, 0))) // prettier-ignore
  for (const [s, c] of [[-1, WINE], [1, NAVY]] as [number, V3][]) out.push(plain(-0.003, 0.014, -0.34, 0, -0.022, 0.022, c).place([-HX + 0.02, y - 0.2, z + s * 0.05], [s * -0.16, 0, 0])) // prettier-ignore
  // the bells on the door: they ring whoever comes in
  out.push(plain(-0.035, 0.035, 0.98, 1.66, HZ - 0.005, HZ + 0.03, WINE))
  for (let k = 0; k < 4; k++) out.push(ellipsoid(0.055, 0.055, 0.05, 8, 4).place([0, 1.06 + k * 0.145, HZ - 0.03]).paint((_x, q) => tone(BRASS, q < 1.045 + k * 0.145 ? 0.7 : 1.1), 0)) // prettier-ignore
  return out
}

/** The piano's lamp in its shade, and the one on the table. */
const lamps = (): Shape[] => {
  const { top } = COTTAGE_ROOM.table
  return [
    spin([[0.15, 1.44], [0.085, 1.64], [0, 1.64]], 10).place([2.66, 0, PIANO.z - 0.5]).fill(LAMP, 0), // prettier-ignore
    spin([[0, 1.44], [0.15, 1.44]], 10).place([2.66, 0, PIANO.z - 0.5]).fill(LAMP, 0), // prettier-ignore
    spin([[0.03, top + 0.085], [0.052, top + 0.14], [0.028, top + 0.25], [0, top + 0.25]], 8).place([-0.46, 0, -0.42]).fill(LAMP, 0), // prettier-ignore
  ]
}

export const room: RoomDef = {
  make: () =>
    roomOf({
      things: [...windowPot(), ...bass(), ...drum(), ...gramophone(), ...piano(), ...table(), ...hung()],
      light: lamps(),
      stands: [[1.13, -2.05, 0.3, 0.2, 0.4], [-1.38, -1.98, 0.24, 0.24, 0.4], [-2.6, -0.45, 0.25, 0.32, 0.4], [2.6, PIANO.z, 0.36, 0.72, 0.4], [1.84, PIANO.z, 0.13, 0.13, 0.35]], // prettier-ignore
      rug: [NAVY, CREAM, WINE, BRASS, WINE, BRASS, WINE, CREAM, NAVY],
      curtain: WINE,
      boards: rgb(0xb07f50),
    }),
  solids: [
    [1.13, 1, -2.05, 0.38, 1, 0.33],
    [-1.38, 0.3, -1.98, 0.33, 0.3, 0.33],
    [-2.6, 0.7, -0.45, 0.3, 0.7, 0.36],
    [2.54, 0.65, PIANO.z, 0.38, 0.65, 0.76],
    [1.84, 0.28, PIANO.z, 0.2, 0.28, 0.2],
  ],
  weight: 4907,
}
