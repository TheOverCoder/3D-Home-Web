import { blob, loft, merge, rgb, Shape, spin, squircle, tube, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Thing } from '../base/thing'
import type { Values } from '../base/rows'

// What a hand holds: farm tools, a kitchen's, things to carry and things of leisure. Each knows where it is held.

/** Where a hand takes it: the place, which way the thumb points along it, and which way the fingers' knuckles look. */
export type Grip = { at: V3; along: V3; out: V3 }
export type Held = Thing & {
  grip: Grip
  /** the other hand's place, for a tool of two hands */
  second?: Grip
  /** it hangs from the hand and stays upright (a bucket), or two hands carry it before the body: how far apart */
  hangs?: boolean
  both?: number
}
type Make = (o: Told, d: Dice) => { parts: Shape[]; metal?: Shape[]; grip?: Grip; second?: Grip; hangs?: boolean; both?: number }
type Told = { long: number; big: number; wood: V3; main: V3; worn: number; style: number }

const UP: Grip = { at: [0, 0, 0], along: [0, 1, 0], out: [0, 0, 1] }
const at = (y: number, z = 0): Grip => ({ ...UP, at: [0, y, z] })
const ink = (c: string) => rgb(parseInt(c.slice(1), 16))
const STEEL = ink('#8f979c')
const EDGE = ink('#c3c9cc')
const IRON = ink('#4a4e52')
const BRASS = ink('#c79a45')
const mixC = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const dark = (c: V3, k = 0.6): V3 => [c[0] * k, c[1] * k, c[2] * k]

/** A round stick up from y0 to y1, a little thinner and thicker as wood is, its ends rounded. */
function pole(y0: number, y1: number, r: number, c: V3, o: { bend?: number; end?: V3; swell?: number } = {}): Shape {
  const n = 7
  const s = loft(
    Array.from({ length: n }, (_, k) => {
      const t = k / (n - 1)
      const w = r * (1 + (o.swell ?? 0.08) * Math.sin(t * 7 + 1) + (t > 0.86 ? 0.12 : 0))
      return { c: [0, y0 + (y1 - y0) * t, (o.bend ?? 0) * Math.sin(t * Math.PI)] as V3, rx: w, ry: w }
    }),
    { seg: 8, steps: 1, up: [0, 0, 1], round: [r * 0.5, r * 0.7] },
  )
  return s.fill(c).shade((x, y) => 0.9 + 0.16 * Math.sin(y * 60 + x * 400) ** 2 * 0.6)
}
/** A flat sheet: an outline (x, y) `thick` in z, a little rounded; `dish` bends it back at its middle. */
function sheet(outline: [number, number][], thick: number, c: V3, dish: (x: number, y: number) => number = () => 0): Shape {
  const s = new Shape()
  const mid: V3 = [outline.reduce((q, v) => q + v[0], 0) / outline.length, outline.reduce((q, v) => q + v[1], 0) / outline.length, 0]
  const ring = (k: number, z: number) => outline.map(([x, y]) => s.vertex(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, z + dish(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k), c))
  const n = outline.length
  const h = thick / 2
  const rings = [ring(0.5, h), ring(1, h), ring(1, -h), ring(0.5, -h)]
  const a = s.vertex(mid[0], mid[1], h + dish(mid[0], mid[1]), c)
  const b = s.vertex(mid[0], mid[1], -h + dish(mid[0], mid[1]), c)
  let area = 0
  for (let k = 0; k < n; k++) area += outline[k][0] * outline[(k + 1) % n][1] - outline[(k + 1) % n][0] * outline[k][1]
  const tri = (p: number, q: number, r: number) => (area > 0 ? s.tri(p, q, r) : s.tri(p, r, q))
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    tri(a, rings[0][k], rings[0][j])
    for (let q = 0; q < 3; q++) {
      tri(rings[q][k], rings[q + 1][k], rings[q][j])
      tri(rings[q][j], rings[q + 1][k], rings[q + 1][j])
    }
    tri(b, rings[3][j], rings[3][k])
  }
  return s
}
const box = (w: number, h: number, d: number, c: V3, r = 6): Shape =>
  loft(
    [
      { c: [0, 0, 0], rx: w / 2, ry: d / 2 },
      { c: [0, h, 0], rx: w / 2, ry: d / 2 },
    ],
    { seg: 16, steps: 1, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, r) },
  ).fill(c)
/** Round and open: walls out from the bottom up and back down inside. */
const pot = (rs: [number, number][], thick: number, c: V3, inside: V3, seg = 18): Shape => {
  const top = rs[rs.length - 1]
  const prof: [number, number][] = [
    [0, rs[0][1]],
    ...rs,
    [top[0] - thick, top[1]],
    ...rs
      .slice(0, -1)
      .reverse()
      .map(([r, y]): [number, number] => [r - thick, y + thick]),
    [0, rs[0][1] + thick],
  ]
  return spin(prof, seg).paint((x, y, z) => (Math.hypot(x, z) < top[0] - thick * 0.6 && y > rs[0][1] + thick * 0.6 && y < top[1] - 0.002 ? inside : c))
}
/** A bar bent over a pot from side to side: a bucket's handle; the hand takes its middle. */
const bail = (w: number, y: number, up: number, r: number, c: V3) =>
  tube(
    Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * Math.PI
      return [-Math.cos(a) * w, y + Math.sin(a) ** 0.8 * up, 0] as V3
    }),
    r,
    { seg: 6, steps: 1, round: [r, r] },
  ).fill(c)
const HANG = (y: number): Grip => ({ at: [0, y, 0], along: [1, 0, 0], out: [0, -1, 0] })
const socket = (y0: number, y1: number, r0: number, r1: number) => tube([[0, y0, 0], [0, y1, 0]], [r0, r1], { seg: 8, steps: 1, round: [0.002, 0.004] }).fill(IRON) // prettier-ignore

const TOOLS: Record<string, [label: string, make: Make]> = {
  hoe: [
    'מעדר',
    (o) => {
      const L = 1.18 * o.long
      const w = 0.075 * o.big
      const blade = sheet([[-w, 0], [w, 0], [w * 0.82, 0.12], [w * 0.3, 0.15], [-w * 0.3, 0.15], [-w * 0.82, 0.12]], 0.005, STEEL).blend(EDGE, (_x, y) => 1 - y / 0.03).place([0, 0, 0.16], [-0.32, 0, 0]) // prettier-ignore
      const neck = tube([[0, 0.13, 0.115], [0, 0.17, 0.06], [0, 0.15, 0.015], [0, 0.1, 0]], [0.009, 0.01, 0.012, 0.014], { seg: 7, steps: 2, round: [0.004, 0.004] }).fill(IRON) // prettier-ignore
      return { parts: [pole(0.1, L, 0.0155, o.wood)], metal: [blade, neck], grip: at(L * 0.74), second: at(L * 0.42) }
    },
  ],
  spade: [
    'את חפירה',
    (o) => {
      const L = 1.02 * o.long
      const [w, h] = [0.095 * o.big, 0.27 * o.big]
      const tip = o.style < 0.5
      const line: [number, number][] = tip ? [[0, 0], [w * 0.62, 0.05], [w, 0.12], [w, h], [-w, h], [-w, 0.12], [-w * 0.62, 0.05]] : [[-w * 0.9, 0], [w * 0.9, 0], [w, h], [-w, h]] // prettier-ignore
      const blade = sheet(line, 0.005, STEEL, (x, y) => 0.028 * (1 - (x / w) ** 2) * (0.4 + y / h)).blend(EDGE, (_x, y) => 1 - y / 0.05)
      const y = h - 0.02
      const parts = [pole(y + 0.08, L, 0.0165, o.wood)]
      // (a handle across the top)
      parts.push(tube([[-0.055, L + 0.015, 0], [0, L + 0.02, 0], [0.055, L + 0.015, 0]], [0.014, 0.0165, 0.014], { seg: 8, steps: 2, round: [0.01, 0.01] }).fill(o.wood)) // prettier-ignore
      return { parts, metal: [blade, socket(y - 0.03, y + 0.16, 0.014, 0.021).place([0, 0, 0.012])], grip: { at: [0, L + 0.018, 0], along: [1, 0, 0], out: [0, -1, 0] }, second: at(L * 0.55) }
    },
  ],
  rake: [
    'מגרפה',
    (o) => {
      const L = 1.3 * o.long
      const n = Math.round(9 * o.big)
      const w = 0.19 * o.big
      const metal: Shape[] = [tube([[-w, 0.075, 0], [w, 0.075, 0]], 0.008, { seg: 6, steps: 1, round: [0.004, 0.004] }).fill(IRON)] // prettier-ignore
      for (let k = 0; k < n; k++) {
        const x = -w + 0.008 + ((2 * w - 0.016) * k) / (n - 1)
        metal.push(tube([[x, 0.078, 0], [x, 0.05, 0.008], [x, 0, 0.03]], [0.0052, 0.005, 0.0022], { seg: 5, steps: 1, round: [0.002, 0.002] }).fill(STEEL)) // prettier-ignore
      }
      metal.push(socket(0.07, 0.2, 0.012, 0.0205))
      return { parts: [pole(0.12, L, 0.0155, o.wood)], metal, grip: at(L * 0.76), second: at(L * 0.44) }
    },
  ],
  fork: [
    'קלשון',
    (o) => {
      const L = 1.2 * o.long
      const n = o.style < 0.5 ? 3 : 4
      const w = 0.085 * o.big
      const metal: Shape[] = [socket(0.27, 0.42, 0.013, 0.0205)]
      for (let k = 0; k < n; k++) {
        const x = -w + (2 * w * k) / (n - 1)
        metal.push(tube([[0, 0.29, 0], [x * 0.8, 0.27, 0.004], [x, 0.23, 0.01], [x, 0.1, 0.03], [x * 0.98, 0, 0.012]], [0.0085, 0.008, 0.0075, 0.0062, 0.002], { seg: 6, steps: 2, round: [0.003, 0.002] }).fill(STEEL)) // prettier-ignore
      }
      return { parts: [pole(0.34, L, 0.0165, o.wood)], metal, grip: at(L * 0.86), second: at(L * 0.52) }
    },
  ],
  broom: [
    'מטאטא',
    (o, d) => {
      const L = 1.32 * o.long
      const straw = ink('#c9a45a')
      const parts = [pole(0.26, L, 0.0145, o.wood)]
      if (o.style < 0.55) {
        // straw, tied and flared
        const w = 0.13 * o.big
        parts.push(
          loft([[0, 1, 0.032], [0.1, 0.86, 0.034], [0.2, 0.52, 0.032], [0.27, 0.25, 0.026], [0.33, 0.14, 0.017]].map(([y, k, z]) => ({ c: [0, y, 0] as V3, rx: w * k, ry: z })), { seg: 18, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => 1 + 0.05 * Math.sin(a * 9) }) // prettier-ignore
            .paint((x, y, z) => mixC(straw, dark(straw, 0.55), 0.5 + 0.5 * Math.sin(x * 420 + Math.sin(y * 9) * 2 + z * 200))),
        )
        for (const y of [0.225, 0.25]) parts.push(loft([{ c: [0, y - 0.006, 0], rx: w * 0.45, ry: 0.034 }, { c: [0, y + 0.006, 0], rx: w * 0.42, ry: 0.034 }], { seg: 14, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(o.main)) // prettier-ignore
      } else {
        const w = 0.17 * o.big
        parts.push(box(2 * w, 0.035, 0.05, o.main).place([0, 0.075, 0]))
        parts.push(tube([[0, 0.09, 0], [0, 0.29, 0]], [0.021, 0.018], { seg: 8, steps: 1, round: [0.004, 0.004] }).fill(o.main)) // prettier-ignore
        parts.push(box(2 * w * 0.98, 0.08, 0.046, dark(o.main, 0.45), 5).warp((x, y, z) => [x * (1.04 - y * 0.6), y, z * (1.25 - y * 3)]).shade((x) => 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(x * 700)))) // prettier-ignore
      }
      void d
      return { parts, grip: at(L * 0.78), second: at(L * 0.5) }
    },
  ],
  axe: [
    'גרזן',
    (o) => {
      const L = 0.66 * o.long
      const h = 0.075 * o.big
      const head = sheet([[-0.035, -h * 0.5], [0.03, -h * 0.42], [0.125 * o.big, -h * 0.95], [0.138 * o.big, 0], [0.125 * o.big, h * 0.8], [0.03, h * 0.42], [-0.035, h * 0.45]], 0.026, IRON).warp((x, y, z) => [x, y, z * (x > 0.03 ? Math.max(0.12, 1 - (x - 0.03) * 9) : 1)]).blend(EDGE, (x) => (x - 0.09 * o.big) * 40) // prettier-ignore
      return { parts: [pole(0.02, L, 0.0165, o.wood, { bend: 0.012, swell: 0.12 })], metal: [head.place([0, L - 0.055, 0], [0, -Math.PI / 2, 0])], grip: at(L * 0.22), second: at(L * 0.6) }
    },
  ],
  hammer: [
    'פטיש',
    (o) => {
      const L = 0.31 * o.long
      const y = L - 0.012
      const head = tube([[0, y, 0.062], [0, y, 0.045], [0, y, 0.02], [0, y, -0.02], [0, y + 0.002, -0.05], [0, y - 0.012, -0.085]], [0.0165, 0.0165, 0.0125, 0.0145, 0.011, 0.004], { seg: 10, steps: 2, round: [0.004, 0.002] }).fill(STEEL) // prettier-ignore
      return { parts: [pole(0, L, 0.0135, o.wood).paint((_x, yy) => (yy < L * 0.42 ? o.main : null))], metal: [head], grip: at(L * 0.28) }
    },
  ],
  saw: [
    'מסור',
    (o) => {
      const L = 0.46 * o.long
      const teeth: [number, number][] = []
      for (let k = 0; k <= 22; k++) teeth.push([-0.045 - (k % 2 ? 0.0065 : 0), 0.12 + (L * k) / 22])
      const blade = sheet([[0.055, 0.115], ...teeth.map(([x, y]): [number, number] => [x, y]), [0.0, 0.12 + L]], 0.0035, EDGE)
      const grip = tube([[0.045, 0.13, 0], [0.05, 0.05, 0], [0.02, 0, 0], [-0.035, 0.015, 0], [-0.045, 0.075, 0], [-0.035, 0.13, 0]], [0.012, 0.0165, 0.014, 0.012, 0.012, 0.012], { seg: 8, steps: 3, round: [0.008, 0.008] }).fill(o.wood) // prettier-ignore
      const web = box(0.1, 0.04, 0.02, o.wood).place([0.005, 0.105, 0])
      return { parts: [grip, web], metal: [blade], grip: { at: [0.045, 0.055, 0], along: [0, 1, 0], out: [-1, 0, 0] } }
    },
  ],
  can: [
    'משפך',
    (o) => {
      const [r, h] = [0.1 * o.big, 0.21 * o.big]
      const body = pot([[r * 0.98, 0], [r, 0.02], [r * 0.96, h * 0.7], [r * 0.84, h]], 0.006, o.main, dark(o.main, 0.3)) // prettier-ignore
      const spout = tube([[0, 0.05, r * 0.8], [0, 0.08, r + 0.05], [0, h * 0.8, r + 0.14], [0, h + 0.045, r + 0.215]], [0.023, 0.019, 0.0135, 0.0125], { seg: 9, steps: 3, round: [0.004, 0.004] }).fill(o.main) // prettier-ignore
      const rose = loft([{ c: [0, h + 0.035, r + 0.2], rx: 0.013, ry: 0.013 }, { c: [0, h + 0.064, r + 0.247], rx: 0.036, ry: 0.036 }], { seg: 12, steps: 1, caps: [true, true] }).fill(BRASS) // prettier-ignore
      const arch = tube([[0, h * 0.25, -r * 0.93], [0, h * 0.55, -r - 0.06], [0, h + 0.05, -r * 0.65], [0, h + 0.085, 0], [0, h + 0.02, r * 0.78]], 0.0088, { seg: 7, steps: 4, round: [0.004, 0.004] }).fill(dark(o.main, 0.8)) // prettier-ignore
      return { parts: [body, spout, rose, arch], grip: { at: [0, h + 0.082, -0.01], along: [0, 0, 1], out: [0, -1, 0] }, hangs: true }
    },
  ],
  bucket: [
    'דלי',
    (o) => {
      const [r, h] = [0.125 * o.big, 0.22 * o.big]
      const wood = o.style < 0.5
      const c = wood ? o.wood : o.main
      const body = pot([[r * 0.78, 0], [r * 0.9, h * 0.55], [r, h]], 0.009, c, dark(c, 0.45), 20) // prettier-ignore
      if (wood) body.shade((x, _y, z) => (Math.abs(Math.sin(Math.atan2(x, z) * 8)) < 0.22 ? 0.7 : 1))
      const metal = [bail(r * 0.98, h * 0.93, h * 0.62, 0.0042, IRON)]
      if (wood)
        for (const y of [0.22, 0.75]) {
          const q = r * (y < 0.55 ? 0.78 + (0.12 * y) / 0.55 : 0.9 + (0.1 * (y - 0.55)) / 0.45) + 0.001
          metal.push(tube(Array.from({ length: 25 }, (_, k) => [Math.sin((k / 24) * Math.PI * 2) * q, h * y, Math.cos((k / 24) * Math.PI * 2) * q] as V3), 0.005, { seg: 5, steps: 1, round: [0.001, 0.001] }).fill(IRON)) // prettier-ignore
        }
      const roll = tube([[-0.045, h * 1.55, 0], [0.045, h * 1.55, 0]], 0.0105, { seg: 8, steps: 1, round: [0.003, 0.003] }).fill(o.wood) // prettier-ignore
      return { parts: [body, roll], metal, grip: HANG(h * 1.55), hangs: true }
    },
  ],
  basket: [
    'סל',
    (o) => {
      const [r, h] = [0.165 * o.big, 0.15 * o.big]
      const w = ink('#b98a4e')
      const body = pot([[r * 0.72, 0], [r * 0.95, h * 0.5], [r, h]], 0.012, mixC(w, o.wood, 0.4), dark(w, 0.5), 24).warp((x, y, z) => [x * 1.12, y, z * 0.84]) // prettier-ignore
      body.shade((x, y, z) => 0.8 + 0.32 * (Math.sin(y * 420) * Math.sin(Math.atan2(x, z) * 24) > 0 ? 1 : 0.25))
      const rim = tube(Array.from({ length: 25 }, (_, k) => [Math.sin((k / 24) * Math.PI * 2) * r * 1.1, h, Math.cos((k / 24) * Math.PI * 2) * r * 0.825] as V3), 0.0115, { seg: 6, steps: 1, round: [0.003, 0.003] }).fill(dark(w, 0.8)) // prettier-ignore
      const parts = [body, rim, bail(r * 1.08, h * 0.6, h * 1.35 + 0.05, 0.0105, dark(w, 0.85))]
      return { parts, grip: HANG(h * 1.95 + 0.05), hangs: true }
    },
  ],
  crate: [
    'ארגז',
    (o) => {
      const [w, h, d] = [0.42 * o.big, 0.2 * o.big, 0.29 * o.big]
      const parts: Shape[] = [box(w - 0.008, 0.02, d - 0.008, dark(o.wood, 0.8), 14).place([0, 0.006, 0])]
      const n = 3
      for (let k = 0; k < n; k++) {
        const [y, t] = [0.008 + (k * h) / n, h / n - 0.014]
        for (const s of [-1, 1]) {
          parts.push(box(w, t, 0.012, o.wood, 9).place([0, y, (s * d) / 2]).shade(() => 0.92 + 0.12 * ((k * 3 + s) % 2 ? 1 : 0))) // prettier-ignore
          parts.push(box(0.012, t, d, o.wood, 9).place([(s * w) / 2, y, 0]).shade(() => 0.86 + 0.1 * (k % 2))) // prettier-ignore
        }
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.028, h, 0.028, dark(o.wood, 0.85)).place([a * (w / 2 - 0.018), 0, b * (d / 2 - 0.018)]))
      return { parts, both: w + 0.02, grip: at(h * 0.4) }
    },
  ],
  sack: [
    'שק',
    (o) => {
      const jute = mixC(ink('#c8ab7a'), o.main, 0.12)
      const [w, h] = [0.17 * o.big, 0.5 * o.big]
      const s =
        loft([[0, 0.82, 0.8], [0.08, 1, 1], [0.45, 1.04, 1.02], [0.72, 0.88, 0.9], [0.84, 0.42, 0.46], [0.89, 0.3, 0.34], [1, 0.62, 0.42]].map(([y, a, b]) => ({ c: [0, y * h, 0] as V3, rx: w * a, ry: w * 0.68 * b })), { seg: 18, steps: 2, up: [0, 0, 1], caps: [true, true] }) // prettier-ignore
          .fill(jute)
          .displace((x, y, z) => 0.006 * Math.sin(x * 40 + y * 21) + 0.005 * Math.sin(z * 52 - y * 33))
          .shade((x, y) => 0.9 + 0.12 * (Math.sin(x * 900) * Math.sin(y * 900) > 0 ? 1 : 0))
      const tie = loft([{ c: [0, h * 0.875, 0], rx: w * 0.35, ry: w * 0.28 }, { c: [0, h * 0.905, 0], rx: w * 0.35, ry: w * 0.28 }], { seg: 12, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(o.main) // prettier-ignore
      return { parts: [s, tie], both: w * 2.05, grip: at(h * 0.4) }
    },
  ],
  brush: [
    'מברשת לחיות',
    (o) => {
      const back = loft([[-0.075, 0.6], [-0.05, 0.95], [0, 1], [0.05, 0.95], [0.075, 0.6]].map(([y, k]) => ({ c: [0, 0.09 + y, 0] as V3, rx: 0.034 * k * o.big, ry: 0.0125 })), { seg: 12, steps: 2, up: [0, 0, 1], round: [0.008, 0.008] }).fill(o.wood) // prettier-ignore
      const hair = loft([[-0.068, 0.6], [-0.045, 0.92], [0, 0.96], [0.045, 0.92], [0.068, 0.6]].map(([y, k]) => ({ c: [0, 0.09 + y, 0.024] as V3, rx: 0.03 * k * o.big, ry: 0.016 })), { seg: 14, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 5) }).fill(dark(o.main, 0.5)).shade((x, y, z) => (z > 0.03 ? 0.75 + 0.6 * Math.abs(Math.sin(x * 330) * Math.sin(y * 330)) : 0.8)) // prettier-ignore
      return { parts: [back, hair], grip: { at: [0, 0.09, -0.004], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  spoon: [
    'כף עץ',
    (o) => {
      const L = 0.32 * o.long
      const bowl = loft([[0, 0.5, 0], [0.018, 0.95, 0.006], [0.045, 1, 0.007], [0.07, 0.5, 0.002], [0.085, 0.26, 0]].map(([y, k, z]) => ({ c: [0, y, z] as V3, rx: 0.028 * k * o.big, ry: 0.0068 })), { seg: 12, steps: 3, up: [0, 0, 1], round: [0.006, 0.003] }).fill(o.wood).shade((x, y, z) => (z < 0.004 && y > 0.008 && y < 0.065 && Math.abs(x) < 0.02 ? 0.78 : 1)) // prettier-ignore
      return { parts: [bowl, pole(0.075, L, 0.0068, o.wood)], grip: at(L * 0.72) }
    },
  ],
  pan: [
    'מחבת',
    (o) => {
      const r = 0.115 * o.big
      const body = pot([[r * 0.8, 0], [r, 0.042]], 0.005, IRON, dark(IRON, 0.7), 24) // prettier-ignore
      const arm = tube([[0, 0.034, r * 0.95], [0, 0.05, r + 0.05], [0, 0.056, r + 0.2]], [0.009, 0.0105, 0.0125], { seg: 8, steps: 2, round: [0.004, 0.008] }).fill(o.wood) // prettier-ignore
      return { parts: [arm], metal: [body], grip: { at: [0, 0.054, r + 0.13], along: [0, 0, -1], out: [0, -1, 0] } }
    },
  ],
  cup: [
    'ספל',
    (o) => {
      const [r, h] = [0.04 * o.big, 0.088 * o.big]
      const body = pot([[r * 0.86, 0], [r, 0.012], [r, h]], 0.0048, o.main, mixC(o.main, [1, 0.97, 0.9], 0.7), 18) // prettier-ignore
      const tea = spin([[0, h * 0.72], [r - 0.004, h * 0.72], [r - 0.004, h * 0.8], [0, h * 0.8]], 14).fill(ink('#5a3218')) // prettier-ignore
      const ear = tube([[0, h * 0.82, r * 0.95], [0, h * 0.86, r + 0.024], [0, h * 0.5, r + 0.035], [0, h * 0.2, r + 0.018], [0, h * 0.2, r * 0.93]], 0.0055, { seg: 7, steps: 3, round: [0.003, 0.003] }).fill(o.main) // prettier-ignore
      return { parts: [body, tea, ear], grip: { at: [0, h * 0.5, 0.012], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true }
    },
  ],
  book: [
    'ספר',
    (o) => {
      const [w, h, t] = [0.145 * o.big, 0.205 * o.big, 0.026]
      // open like a bird
      const half = (s: 1 | -1) => {
        const cover = box(w, h, 0.005, o.main, 14).place([(s * w) / 2, 0, -0.004])
        const leaves = box(w * 0.94, h * 0.95, t * 0.62, ink('#efe6d2'), 14).place([(s * w * 0.94) / 2, h * 0.025, t * 0.3])
        for (let k = 0; k < 9; k++) {
          const y = h * (0.18 + 0.075 * k)
          leaves.blend(ink('#8d8474'), (x, yy, z) => (z > t * 0.55 && Math.abs(yy - y) < 0.003 && Math.abs(Math.abs(x) - w / 2) < w * 0.33 ? 0.6 : 0))
        }
        return merge(cover, leaves).place([0, 0, 0], [0, -s * 0.34, 0])
      }
      return { parts: [half(1), half(-1), box(0.014, h, 0.012, dark(o.main, 0.8), 6).place([0, 0, -0.004])], grip: at(h * 0.35, -0.012), both: w * 1.5 }
    },
  ],
  pencil: ['עיפרון', (o) => ({ parts: [pole(0.022, 0.17, 0.0044, o.main, { swell: 0 }), tube([[0, 0.024, 0], [0, 0.002, 0]], [0.0044, 0.0008], { seg: 7, steps: 1, round: [0.001, 0.001] }).paint((_x, y) => (y < 0.008 ? [0.05, 0.05, 0.05] : ink('#d8b684')))], grip: { ...at(0.05), along: [0, -1, 0] } })], // prettier-ignore
  paint: [
    'מכחול',
    (o) => {
      const tip = loft([[0, 0.25], [0.012, 0.8], [0.03, 1], [0.045, 0.8]].map(([y, k]) => ({ c: [0, y, 0] as V3, rx: 0.0105 * k * o.big, ry: 0.0085 * k * o.big })), { seg: 9, steps: 2, up: [0, 0, 1], round: [0.004, 0.003] }).paint((_x, y) => (y < 0.024 ? o.main : ink('#6b4a30'))) // prettier-ignore
      return { parts: [tip, pole(0.07, 0.26 * o.long, 0.0062, o.wood)], metal: [tube([[0, 0.04, 0], [0, 0.08, 0]], [0.0092 * o.big, 0.0068], { seg: 9, steps: 1, round: [0.002, 0.002] }).fill(BRASS)], grip: { ...at(0.12), along: [0, -1, 0] } } // prettier-ignore
    },
  ],
  rod: [
    'חכה',
    (o) => {
      const L = 1.75 * o.long
      const stick = tube([[0, 0, 0], [0, 0.35, 0], [0, L * 0.6, 0.02], [0, L, 0.13]], [0.0135, 0.0115, 0.0065, 0.0022], { seg: 7, steps: 4, round: [0.006, 0.002] }).paint((_x, y) => (y < 0.3 ? ink('#b58a5a') : Math.abs((y * 5) % 1) < 0.08 ? BRASS : o.main)) // prettier-ignore
      const reel = tube([[-0.018, 0.33, 0.035], [0.018, 0.33, 0.035]], 0.026, { seg: 14, steps: 1, caps: [true, true] }).fill(IRON) // prettier-ignore
      const foot = tube([[0, 0.33, 0], [0, 0.33, 0.03]], 0.006, { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(IRON) // prettier-ignore
      return { parts: [stick], metal: [reel, foot], grip: at(0.2), second: at(0.08) }
    },
  ],
  umbrella: [
    'מטרייה',
    (o) => {
      const R = 0.47 * o.big
      const top = 0.98
      const n = 8
      const seg = 32
      const dip = (r: number, a: number) => top - 0.16 * r * r - 0.12 * r ** 4 - 0.035 * r * r * Math.abs(Math.sin((a * n) / 2)) ** 1.4
      const s = new Shape()
      for (const side of [0, 1]) {
        const base = s.count
        for (let i = 0; i <= 6; i++)
          for (let k = 0; k < seg; k++) {
            const a = (k / seg) * Math.PI * 2
            const r = i / 6
            const scallop = 1 - 0.05 * r ** 3 * Math.abs(Math.sin((a * n) / 2))
            s.vertex(
              Math.sin(a) * R * r * scallop,
              dip(r, a) - side * 0.003,
              Math.cos(a) * R * r * scallop,
              side ? dark(o.main, 0.55) : o.style > 0.6 && Math.floor((a / Math.PI / 2) * n) % 2 ? [0.9, 0.87, 0.78] : o.main,
            )
          }
        for (let i = 0; i < 6; i++)
          for (let k = 0; k < seg; k++) {
            const [a, b, c, d] = [base + i * seg + k, base + i * seg + ((k + 1) % seg), base + (i + 1) * seg + k, base + (i + 1) * seg + ((k + 1) % seg)]
            if (side) s.i.push(a, d, c, a, b, d)
            else s.i.push(a, c, d, a, d, b)
          }
        // (the rim joins the two)
        if (side)
          for (let k = 0; k < seg; k++) {
            const j = (k + 1) % seg
            const o0 = 6 * seg
            s.i.push(o0 + k, base + o0 + k, base + o0 + j, o0 + k, base + o0 + j, o0 + j)
          }
      }
      const hook = tube([[0, 0.12, 0], [0, 0.05, 0], [0, 0.012, 0.012], [0, 0, 0.036], [0, 0.012, 0.06], [0, 0.04, 0.066]], 0.0098, { seg: 8, steps: 3, round: [0.004, 0.006] }).fill(o.wood) // prettier-ignore
      return { parts: [s, hook], metal: [pole(0.1, top + 0.045, 0.0052, IRON, { swell: 0 })], grip: at(0.13) }
    },
  ],
  lantern: [
    'פנס',
    (o) => {
      const h = 0.2 * o.big
      const r = 0.062 * o.big
      const glass = spin([[0, 0.034], [r * 0.72, 0.034], [r * 0.86, h * 0.45], [r * 0.62, h * 0.74], [0, h * 0.74]], 14).fill([1.5, 1.05, 0.42]) // prettier-ignore
      const base = spin([[0, 0], [r, 0], [r, 0.02], [r * 0.7, 0.036], [0, 0.036]], 14).fill(o.main) // prettier-ignore
      const lid = spin([[0, h * 0.72], [r * 0.78, h * 0.72], [r * 0.86, h * 0.77], [r * 0.4, h * 0.9], [r * 0.32, h], [0, h]], 14).fill(o.main) // prettier-ignore
      const metal = [bail(r * 0.84, h * 0.74, h * 0.7, 0.0036, IRON)]
      for (let k = 0; k < 4; k++) metal.push(tube([[0, 0.02, r * 0.93], [0, h * 0.45, r * 1.02], [0, h * 0.76, r * 0.8]], 0.003, { seg: 5, steps: 1, round: [0.001, 0.001] }).fill(IRON).place([0, 0, 0], [0, (k * Math.PI) / 2 + Math.PI / 4, 0])) // prettier-ignore
      return { parts: [glass, base, lid], metal, grip: HANG(h * 1.44), hangs: true }
    },
  ],
  flowers: [
    'זר פרחים',
    (o, d) => {
      const parts: Shape[] = []
      const green = ink('#4f7a3a')
      const inks = [o.main, ink(d.pick(['#e8b43a', '#f1ead8', '#c8558a', '#7a62b0'])), ink(d.pick(['#f1ead8', '#d8604a', '#8fb0d8']))]
      const n = Math.round(9 * o.big)
      for (let k = 0; k < n; k++) {
        const a = k * 2.4
        const r = 0.085 * Math.sqrt(k / n) * o.big
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
        const y = 0.3 - r * 0.6 + d.in(-0.02, 0.02)
        parts.push(tube([[x * 0.12, 0, z * 0.12], [x * 0.15, 0.1, z * 0.15], [x, y, z]], 0.0032, { seg: 5, steps: 2, round: [0.001, 0.001] }).fill(green)) // prettier-ignore
        const c = inks[k % 3]
        const petals = 6
        const f = loft([{ c: [0, 0, 0], rx: 0.006, ry: 0.006 }, { c: [0, 0.006, 0], rx: 0.026, ry: 0.026 }, { c: [0, 0.012, 0], rx: 0.024, ry: 0.024 }, { c: [0, 0.009, 0], rx: 0.004, ry: 0.004 }], { seg: petals * 3, steps: 1, caps: [true, true], shape: (q, t) => (t > 0.2 && t < 0.9 ? 0.78 + 0.26 * Math.cos(q * petals) : 1) }).fill(c) // prettier-ignore
        const eye = blob(0.0075, 1).fill(k % 3 === 1 ? ink('#8a5a24') : ink('#e8b43a')).place([0, 0.011, 0], [0, 0, 0], [1, 0.7, 1]) // prettier-ignore
        parts.push(merge(f, eye).place([x, y, z], [z * 6, 0, -x * 6], d.in(0.95, 1.3)))
      }
      parts.push(loft([{ c: [0, 0.075, 0], rx: 0.017, ry: 0.017 }, { c: [0, 0.1, 0], rx: 0.0185, ry: 0.0185 }], { seg: 10, steps: 1, caps: [true, true] }).fill(ink('#d8604a'))) // prettier-ignore
      return { parts, grip: at(0.05) }
    },
  ],
  ball: [
    'כדור',
    (o) => {
      const R = 0.105 * o.big
      const s = blob(R, 3).fill(o.main).pattern((x, _y, z) => 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3) * Math.min(1, (Math.hypot(x, z) / R) * 1.5), [0.88, 0.85, 0.78]) // prettier-ignore
      return { parts: [s.place([0, R, 0])], grip: at(R), both: 2 * R }
    },
  ],
}
const WOODS = ['#b08455', '#8a6440', '#c9a06a', '#6b4a30', '#a47c52']
const INKS = ['#c8473f', '#2f6f8f', '#3f7a52', '#e0a63a', '#5b4a72', '#d9734e', '#47678c', '#8c3548', '#2f7f7b', '#e8dcc4']
const SLIDE = { kind: 'range', as: '%' } as const
const LONG = ['hoe', 'spade', 'rake', 'fork', 'broom', 'axe', 'hammer', 'saw', 'spoon', 'paint', 'rod']
/** where another look of the same tool is hidden */
const TWO: Record<string, [string, string]> = { spade: ['מחודד', 'ישר'], fork: ['שלוש שיניים', 'ארבע שיניים'], broom: ['קש', 'מברשת'], bucket: ['עץ', 'פח'], umbrella: ['צבע אחד', 'שני צבעים'] }
const engine: Engine<Held> = {
  id: 'tools',
  title: 'כלים ביד',
  v: 1,
  rows: [
    { kind: 'choice', key: 'what', label: 'מה', group: 'כלי', options: Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), usual: 'can' },
    { ...SLIDE, key: 'long', label: 'אורך', group: 'כלי', min: 0.82, max: 1.18, usual: 1, when: (v) => LONG.includes(String(v.what)) },
    { ...SLIDE, key: 'big', label: 'גודל', group: 'כלי', min: 0.82, max: 1.22, usual: 1 },
    { kind: 'choice', key: 'look', label: 'סוג', group: 'כלי', options: [['a', 'ראשון'], ['b', 'שני']], usual: 'a', when: (v) => String(v.what) in TWO }, // prettier-ignore
    { kind: 'colour', key: 'main', label: 'צבע', group: 'צבעים', from: INKS, usual: INKS[1] },
    { kind: 'colour', key: 'wood', label: 'עץ', group: 'צבעים', from: WOODS, usual: WOODS[0] },
    { ...SLIDE, key: 'worn', label: 'משומש', group: 'צבעים', min: 0, max: 1, usual: 0.3 },
  ],
  styles: Object.entries(TOOLS).map(([k, v]) => ({
    id: k,
    label: v[0],
    set: { what: k, look: { any: ['a', 'b'] }, worn: { from: 0, to: 0.8 }, main: { any: INKS }, wood: { any: WOODS }, long: { from: 0.88, to: 1.12 }, big: { from: 0.86, to: 1.18 } },
  })),
  most: 3000,
  make: (v: Values, seed: number) => {
    const d = dice(seed).of('tool')
    const worn = v.worn as number
    const fade = (c: V3, k: number) => mixC(c, [0.32, 0.29, 0.25], worn * k)
    const o: Told = { long: v.long as number, big: v.big as number, wood: fade(ink(v.wood as string), 0.4), main: fade(ink(v.main as string), 0.3), worn, style: v.look === 'b' ? 1 : 0 }
    const m = TOOLS[v.what as string][1](o, d)
    const parts: Thing['parts'] = { wood: { shape: merge(...m.parts), material: { roughness: 0.72 } } }
    if (m.metal?.length) {
      const s = merge(...m.metal)
      // (rust where it was used)
      if (worn > 0.15) s.blend(ink('#7a4528'), (x, y, z) => (worn - 0.15) * 0.7 * Math.max(0, Math.sin(x * 61 + y * 37 + 2) * Math.sin(y * 83 + z * 47 + 1)))
      parts.metal = { shape: s, material: { roughness: 0.42, metalness: 0.35 } }
    }
    let [w, h, b, low] = [0, 0, 0, 9]
    for (const p of Object.values(parts))
      for (let k = 0; k < p.shape.p.length; k += 3) {
        w = Math.max(w, Math.abs(p.shape.p[k]))
        h = Math.max(h, p.shape.p[k + 1])
        low = Math.min(low, p.shape.p[k + 1])
        b = Math.max(b, Math.abs(p.shape.p[k + 2]))
      }
    const up = <T extends Grip | undefined>(g: T): T => (g ? { ...g, at: [g.at[0], g.at[1] - low, g.at[2]] } : g) as T
    if (low) for (const p of Object.values(parts)) p.shape.place([0, -low, 0])
    return { parts, size: [w, b, h - low], grip: up(m.grip ?? UP), second: up(m.second), hangs: m.hangs, both: m.both }
  },
}
export default engine
/** One tool by its name, for a hand. */
export const toolOf = (what: string, seed = 1, values: Values = {}): Held => {
  const from = dice(seed).of('look')
  return engine.make({ what, long: 1, big: 1, look: from.yes() ? 'a' : 'b', main: from.pick(INKS), wood: from.pick(WOODS), worn: from.in(0, 0.6), ...values }, seed)
}
export const TOOL_NAMES = Object.keys(TOOLS)
