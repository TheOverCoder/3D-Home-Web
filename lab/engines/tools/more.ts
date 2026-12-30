import { blob, loft, spin, squircle, tube, type Shape, type V3 } from '../../../src/lib/sculpt'
import { box, dark, EDGE, HANG, ink, IRON, mixC, page, sheet, STEEL, type Told, type Tool } from './kit'

const TAU = Math.PI * 2

// Clothes and what is done with them: held up, folded, ironed, brushed, shined; the towels of wet hair; what is sewn and
// cut; what one has in the mouth when unwell; and a stone for the pond.

const WHITE: V3 = [0.96, 0.96, 0.94]
/** the way what is in the lips goes in (../../people/engine/hold.ts): a thing with this one stands as the head does */
const AS_HEAD: V3 = [0, 0.2425, -0.9701]
/** What is hung between two hands, from one (z 0) to the other (z `w`), thumbs up: a cloth `wide` over them both. */
const between = (s: Shape, w: number, y: number) => ({
  parts: [s.place([0, 0, w / 2], [0, -Math.PI / 2, 0])],
  grip: { at: [0, y, 0] as V3, along: [0, 1, 0] as V3, out: [0, 0, 1] as V3 },
  second: { at: [0, y, w] as V3, along: [0, 1, 0] as V3, out: [0, 0, -1] as V3 },
})
/** Where a towel sits on a head, told from the lips: over the middle of the crown. */
const CROWN: V3 = [0, 0.118, -0.156]

/** A thermometer, long and white: its thin end goes under the tongue, the other one is red. `along`: the way it goes in. */
function fever(o: Told, along: V3) {
  const b = o.big
  const L = 0.24 * b
  const red: V3 = [0.86, 0.1, 0.12]
  const parts = [
    tube([[0, 0, 0], [0, L * 0.72, 0], [0, L * 0.8, 0], [0, L, 0]], [0.0095 * b, 0.0095 * b, 0.0055 * b, 0.0045 * b], { seg: 12, steps: 4, round: [0.005, 0.003] }).paint((_x, y) => (y < L * 0.17 ? red : y > L * 0.93 ? STEEL : WHITE)), // prettier-ignore
    o.style
      ? box(0.0125 * b, L * 0.2, 0.021 * b, [0.3, 0.42, 0.36], 5).place([0, L * 0.34, 0])
      : tube([[0, L * 0.22, 0], [0, L * 0.6, 0]], 0.0102 * b, { seg: 6, steps: 2, round: [0.002, 0.002] }).fill(red).warp((x, y, z) => [x * 0.35, y, z]), // prettier-ignore
  ]
  return { parts, grip: { at: [0, L * 0.12, 0] as V3, along: [0, 1, 0] as V3, out: [0, 0, 1] as V3 }, mouth: { at: [0, L, 0] as V3, along } }
}

export const MORE: Record<string, Tool> = {
  shirt: [
    'חולצה',
    ['פסים', 'חלקה עם כיס'],
    (o) => {
      // by its two shoulders: sleeves out, the body straight down from under them
      const b = o.big
      const [w, h] = [0.4 * b, 0.56 * b]
      const c = o.main
      const pale = mixC(c, [1, 1, 0.97], 0.8)
      const half = (q: number) => (q < 0.6 ? 0.5 : q < 0.63 ? 0.86 : 0.86 - ((q - 0.63) / 0.37) * 0.62)
      // (its columns closer together at the middle, where the buttons are)
      const s = page(w, h, 0.012, c, 18, 38).warp((x, y, z) => [Math.sign(x) * (w / 2) * Math.abs((2 * x) / w) ** 1.6, y, z])
      s.paint((x, y) => {
        const [u, q] = [x / w, y / h]
        if (o.style) {
          // (a pale collar, cuffs and strip down the front, dark buttons on it, a pocket)
          if (Math.abs(u) < 0.047) return Math.abs(((q * 7) % 1) - 0.5) < 0.17 && Math.abs(u) < 0.02 ? dark(c, 0.4) : pale
          if (q > 0.955 || q < 0.04) return pale
          return Math.abs(u - 0.2) < 0.09 && q > 0.66 && q < 0.8 ? (q > 0.77 ? pale : dark(c, 0.75)) : null
        }
        if (q > 0.965 || (q > 0.62 && q < 0.655) || q < 0.03) return dark(c, 0.72)
        return Math.sin(q * 44) > 0.25 ? pale : null
      })
      // (thicker where a body goes, with a few soft folds down it)
      s.warp((x, y, z) => {
        const q = y / h
        const k = half(q) * 2
        return [
          x * k,
          y - 0.05 * b * Math.max(0, Math.abs(x / w) * 2 - 0.75) * (q > 0.6 ? 1 : 0),
          z * (1 + 1.6 * (1 - (2 * x) / w) * (1 + (2 * x) / w)) + 0.007 * Math.sin((x / w) * 19 + q * 3) * (1 - q),
        ]
      })
      const apart = 0.27 * b
      return between(s, apart, h * 0.93)
    },
  ],
  bedsheet: [
    'סדין',
    ['פסים', 'פרחים'],
    (o) => {
      const b = o.big
      const [w, h] = [0.88 * b, 0.72 * b]
      const c = mixC(o.main, WHITE, 0.82)
      const deep = mixC(o.main, WHITE, 0.25)
      const s = page(w, h, 0.004, c, 28, 23)
      s.paint((x, y) => {
        const [u, v] = [x / w, y / h]
        if (o.style) return Math.hypot(((u * 7 + 20.5 + (Math.floor(v * 6) % 2) * 0.5) % 1) - 0.5, ((v * 6) % 1) - 0.5) < 0.24 ? deep : null
        return Math.abs(((u * 6 + 20) % 1) - 0.5) < 0.16 ? deep : null
      })
      // (its top sinks between the hands; below them it falls in waves)
      s.warp((x, y, z) => {
        const [u, v] = [(2 * x) / w, y / h]
        return [x * (0.94 + 0.06 * v), y - 0.07 * b * (1 - u * u) * v, z + (0.045 * b * Math.sin(u * 7 + v * 1.5) + 0.02 * b * Math.sin(u * 15)) * (1 - 0.8 * v)]
      })
      return between(s, w * 0.96, h * 0.97)
    },
  ],
  folded: [
    'חולצה מקופלת',
    ['פסים', 'חלקה'],
    (o) => {
      // it lies under a palm: two folds one on another, a collar on the upper one
      const b = o.big
      const pale = mixC(o.main, [1, 1, 0.97], 0.8)
      const slab = (y: number, k: number, c = o.main) =>
        box(0.27 * b * k, 0.026 * b, 0.21 * b * k, c, 5)
          .paint((x, _q, z) => (o.style ? (Math.abs(x / b) < 0.018 && z < 0.09 * b ? pale : null) : Math.sin((x / b) * 150) > 0.3 ? pale : null))
          .place([0, y, 0])
      const collar = tube([[-0.05 * b, 0.052 * b, -0.075 * b], [0, 0.056 * b, -0.045 * b], [0.05 * b, 0.052 * b, -0.075 * b]], 0.0085 * b, { seg: 8, steps: 4, round: [0.004, 0.004] }).fill(o.style ? pale : dark(o.main, 0.72)) // prettier-ignore
      const buttons = [-0.03, 0.02, 0.07].map((z) =>
        blob(0.0075 * b, 1)
          .fill(dark(o.main, 0.4))
          .place([0, 0.052 * b, z * b], [0, 0, 0], [1, 0.5, 1]),
      )
      return { parts: [slab(0, 1, o.style ? pale : o.main), slab(0.025 * b, 0.97), collar, ...buttons], grip: { at: [0, 0.052 * b, 0.02 * b], along: [1, 0, 0], out: [0, -1, 0], palm: true } }
    },
  ],
  iron: [
    'מגהץ',
    ['פלסטיק', 'ישן, מברזל'],
    (o) => {
      const b = o.big * 1.12
      const c = o.style ? IRON : o.main
      // (a boat with its bow at +x)
      const bow = (x: number, y: number, z: number): V3 => [x, y, z * (1 - 0.8 * Math.max(0, x / (0.12 * b)) ** 1.7)]
      const hull = (rings: [number, number, number][], col: V3) =>
        loft(rings.map(([y, rx, ry]) => ({ c: [-0.004 * b, y * b, 0] as V3, rx: rx * b, ry: ry * b })), { seg: 26, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 3) }).warp(bow).fill(col) // prettier-ignore
      // (its handle stands high over it, longer than a fist and of another colour)
      const bar = o.style ? mixC(o.wood, [0.9, 0.66, 0.36], 0.5) : mixC(o.main, WHITE, 0.85)
      const parts = [
        hull([[0, 0.114, 0.058], [0.008, 0.118, 0.06], [0.014, 0.114, 0.057]], EDGE), // prettier-ignore
        hull([[0.012, 0.106, 0.052], [0.035, 0.1, 0.05], [0.05, 0.08, 0.038]], c), // prettier-ignore
        tube([[-0.082 * b, 0.04 * b, 0], [-0.086 * b, 0.1 * b, 0], [-0.066 * b, 0.122 * b, 0], [0.052 * b, 0.122 * b, 0], [0.074 * b, 0.1 * b, 0], [0.062 * b, 0.04 * b, 0]], [0.012 * b, 0.0125 * b, 0.013 * b, 0.013 * b, 0.0125 * b, 0.012 * b], { seg: 10, steps: 4, round: [0.003, 0.003] }).fill(bar), // prettier-ignore
      ]
      if (!o.style) parts.push(tube([[-0.088 * b, 0.1 * b, 0], [-0.14 * b, 0.13 * b, 0.01 * b], [-0.17 * b, 0.08 * b, 0.03 * b], [-0.2 * b, 0.012 * b, 0.05 * b]], 0.004 * b, { seg: 6, steps: 5, round: [0.002, 0.002] }).fill(ink('#2b2b30'))) // prettier-ignore
      return { parts, grip: { at: [-0.007 * b, 0.122 * b, 0], along: [1, 0, 0], out: [0, -0.3, 0.95] } }
    },
  ],
  coat: [
    'מעיל על קולב',
    ['עם כפתורים', 'עם צעיף'],
    (o) => {
      const b = o.big
      const c = o.main
      const H = 0.7 * b
      // (its top is the hook in the hand: all of it hangs from there)
      const trunk = loft(
        [[-H, 0.21, 0.05], [-H * 0.6, 0.19, 0.046], [-H * 0.3, 0.185, 0.044], [-0.115, 0.19, 0.038], [-0.075, 0.12, 0.03], [-0.05, 0.05, 0.026]].map(([y, rx, ry]) => ({ c: [0, y, 0] as V3, rx: rx * b, ry: ry * b })), // prettier-ignore
        { seg: 26, steps: 3, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 3) },
      )
        .fill(c)
        .paint((x, y, z) => (Math.abs(x) < 0.006 * b && Math.abs(z) > 0.01 ? dark(c, 0.55) : y < -H * 0.62 && y > -H * 0.68 && Math.abs(Math.abs(x) - 0.11 * b) < 0.055 * b ? dark(c, 0.7) : null))
        .warp((x, y, z) => [x, y, z * (1 + 0.22 * Math.sin((x / b) * 40) * Math.max(0, -y / H - 0.3))])
      const sleeve = (s: number) =>
        tube([[s * 0.165 * b, -0.115 * b, 0], [s * 0.225 * b, -0.25 * b, 0.004], [s * 0.245 * b, -0.42 * b, 0.018 * b], [s * 0.24 * b, -0.55 * b, 0.034 * b]], [0.045 * b, 0.046 * b, 0.042 * b, 0.04 * b], { seg: 12, steps: 3, round: [0.02, 0.006] }) // prettier-ignore
          .fill(c)
          .paint((_x, y) => (y < -0.52 * b ? dark(c, 0.7) : null))
      const collar = tube([[-0.055 * b, -0.13 * b, 0.04 * b], [-0.06 * b, -0.06 * b, 0.01 * b], [0, -0.045 * b, -0.03 * b], [0.06 * b, -0.06 * b, 0.01 * b], [0.055 * b, -0.13 * b, 0.04 * b]], [0.012 * b, 0.02 * b, 0.02 * b, 0.02 * b, 0.012 * b], { seg: 8, steps: 4, round: [0.006, 0.006] }).fill(dark(c, 0.7)) // prettier-ignore
      const hook = tube([[0, -0.07 * b, 0], [0, -0.01, 0], [0.012, 0.012, 0], [0, 0.03, 0], [-0.016, 0.018, 0]], 0.004, { seg: 7, steps: 4, round: [0.002, 0.002] }).fill(STEEL) // prettier-ignore
      const parts = [trunk, sleeve(1), sleeve(-1), collar, hook]
      if (o.style)
        parts.push(tube([[-0.05 * b, -0.36 * b, 0.05 * b], [-0.058 * b, -0.16 * b, 0.05 * b], [-0.04 * b, -0.05 * b, 0.02 * b], [0.045 * b, -0.05 * b, 0.02 * b], [0.055 * b, -0.18 * b, 0.05 * b], [0.045 * b, -0.42 * b, 0.05 * b]], 0.021 * b, { seg: 8, steps: 4, round: [0.006, 0.006] }).fill(mixC(c, [1, 0.95, 0.85], 0.7))) // prettier-ignore
      else
        for (let k = 0; k < 4; k++)
          parts.push(
            blob(0.012 * b, 1)
              .fill(mixC(c, WHITE, 0.75))
              .place([0.024 * b, (-0.19 - 0.1 * k) * b, 0.046 * b], [0, 0, 0], [1, 1, 0.5]),
          )
      return { parts, grip: HANG(0.006), hangs: true }
    },
  ],
  shoe: [
    'נעל',
    ['עור', 'מגף'],
    (o) => {
      // it lies on a palm, its toe at +x
      const b = o.big
      const c = o.style ? ink('#2e2a2b') : mixC(o.wood, [0.45, 0.2, 0.1], 0.5)
      const top = o.style ? 0.2 : 0.1
      const rings: [number, number, number, number][] = [[0.016, 0.01, 0.13, 0.044], [0.032, 0.01, 0.13, 0.045], [0.055, 0.002, 0.118, 0.041], [0.078, -0.038, 0.076, 0.036], [top * 0.94, -0.062, 0.056, 0.035], [top, -0.062, 0.055, 0.034]] // prettier-ignore
      const upper =
        loft(rings.map(([y, x, rx, ry]) => ({ c: [x * b, y * b, 0] as V3, rx: rx * b, ry: ry * b })), { seg: 24, steps: 3, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 2.6) }) // prettier-ignore
          .fill(c)
          // (the light of a good shine on its toe; dark inside)
          .paint((x, y, z) => (y > top * b * 0.995 ? dark(c, 0.3) : Math.hypot((x - 0.095 * b) / 2, z - 0.012 * b) < 0.014 * b && y > 0.04 * b ? mixC(c, WHITE, 0.75) : null))
      const sole = loft([0, 0.018].map((y) => ({ c: [0.01 * b, y * b, 0] as V3, rx: 0.136 * b, ry: 0.049 * b })), { seg: 24, steps: 1, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 2.6) }).fill(dark(c, 0.35)) // prettier-ignore
      const heel = box(0.07 * b, 0.022 * b, 0.08 * b, dark(c, 0.3), 5).place([-0.08 * b, -0.02 * b, 0])
      const parts = [upper, sole, heel]
      for (let k = 0; k < 3; k++) parts.push(tube([[(0.036 - k * 0.022) * b, (0.066 + k * 0.012) * b, -0.022 * b], [(0.036 - k * 0.022) * b, (0.077 + k * 0.012) * b, 0], [(0.036 - k * 0.022) * b, (0.066 + k * 0.012) * b, 0.022 * b]], 0.0042 * b, { seg: 6, steps: 3, round: [0.002, 0.002] }).fill(mixC(c, WHITE, 0.6))) // prettier-ignore
      return { parts, grip: { at: [0.01 * b, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true } }
    },
  ],
  hairtowel: [
    'מגבת על הראש',
    ['פסים', 'חלקה'],
    (o) => {
      // over the crown and down to the shoulders, open before the face
      const b = Math.max(1, Math.min(1.06, o.big))
      const c = mixC(o.main, [0.98, 0.95, 0.88], 0.9)
      const [r, t] = [0.176 * b, 0.012]
      const over: [number, number][] = [[0.4, 0.156], [0.75, 0.138], [0.96, 0.1], [1.05, 0.055], [1.1, 0.005], [1.16, -0.06], [1.2, -0.105], [1.21, -0.115], [1.25, -0.16], [1.26, -0.17], [1.28, -0.2], [1.3, -0.215], [1.32, -0.245], [1.34, -0.27]] // prettier-ignore
      const s =
        // (from under its middle out to the hem, and back up over it)
        spin([[0, 0.162 - t], ...over.map(([k, y]): [number, number] => [k * r - t * (k > 0.8 ? 1 : 0.6), y - (k > 1 ? 0 : t)]), ...over.toReversed().map(([k, y]): [number, number] => [k * r, y]), [0, 0.162]], 40) // prettier-ignore
          .paint((_x, y) => ((o.style ? y < -0.11 && y > -0.165 : y < -0.02 && Math.sin(y * 75) > 0.35) || y < -0.235 ? o.main : c))
          // (lifted from the face to the brow; waves where it hangs)
          .warp((x, y, z) => {
            const [a, low] = [Math.atan2(x, z), Math.max(0, 0.07 - y) / 0.3]
            const open = Math.max(0, Math.min(1, (1.15 - Math.abs(a)) / 0.35))
            const k = 1 + (0.02 + low * 0.1) * Math.sin(a * 9)
            return [x * k, y + open * Math.max(0, 0.07 - y), z * k]
          })
          // (dark in its folds, all the way up)
          .shade((x, y, z) => 1 - (0.1 + 0.16 * Math.max(0, Math.min(1, (0.12 - y) / 0.25))) * (0.5 - 0.5 * Math.sin(Math.atan2(x, z) * 9)))
      return { parts: [s.place(CROWN)], grip: { at: [0, 0.3, CROWN[2]], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, 0, 0], along: AS_HEAD } }
    },
  ],
  turban: [
    'מגבת מגולגלת על השיער',
    ['חלקה', 'פסים'],
    (o) => {
      // wound round from the brow to the nape, its end twisted and laid back over the crown
      const b = Math.max(1, Math.min(1.06, o.big))
      const c = mixC(o.main, [0.98, 0.95, 0.88], 0.9)
      const line = o.main
      const r = 0.18 * b
      const way: [number, number][] = [[0, 0.145], [0.6, 0.12], [0.9, 0.06], [0.94, 0.015], [1, -0.01], [1.09, 0.01], [1.1, 0.055], [1, 0.11], [0.75, 0.15], [0.4, 0.168], [0, 0.174]] // prettier-ignore
      const wound = spin(
        way.map(([k, y]): [number, number] => [k * r, y]),
        36,
      )
        .fill(c) // prettier-ignore
        // (a stripe goes round with the winding, and each fold is dark under the next)
        .paint((x, y, z) => (Math.sin(Math.atan2(x, z) * 3 + y * 62 + 1.2) > (o.style ? 0.72 : 0.9) ? line : c))
        .shade((x, y, z) => 0.86 + 0.15 * Math.sin(Math.atan2(x, z) * 3 + y * 62))
        // (deeper at the nape than at the brow; the folds go round it aslant)
        .warp((x, y, z) => {
          const k = 1 + 0.04 * Math.sin(Math.atan2(x, z) * 3 + y * 62)
          return [x * k, y - 0.45 * Math.max(0, -z) * Math.max(0, 1 - y / 0.15), z * k]
        })
      // (thick over the brow, and thinner as it goes back)
      const rope =
        tube([[0.012, 0.045, r * 1.08], [0.006, 0.125, r * 0.98], [0, 0.18, r * 0.55], [-0.004, 0.2, -0.01], [-0.008, 0.175, -r * 0.62], [-0.01, 0.1, -r * 1.05], [-0.01, 0.01, -r * 1.12]], [0.03, 0.048, 0.058, 0.055, 0.045, 0.034, 0.018], { seg: 16, steps: 5, round: [0.02, 0.012] }) // prettier-ignore
          .paint((x, y, z) => (Math.sin(Math.atan2(y - 0.06, z) * 9 + x * 60) > 0.6 ? line : c))
          .shade((x, y, z) => 0.84 + 0.16 * Math.sin(Math.atan2(y - 0.06, z) * 9 + x * 40))
          .warp((x, y, z) => [x * (1 + 0.16 * Math.sin(Math.atan2(y - 0.06, z) * 9 + x * 40)), y, z])
      return { parts: [wound, rope].map((s) => s.place(CROWN)), grip: { at: [0, 0.3, CROWN[2]], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, 0, 0], along: AS_HEAD } }
    },
  ],
  bigphone: [
    'טלפון גדול',
    ['שיחת וידאו', 'הודעה קולית'],
    (o) => {
      // large and flat, black behind with its two lenses, and lit in front: a face on it, or the line of a voice
      const b = o.big
      const black: V3 = [0.02, 0.022, 0.03]
      const [w, h, d] = [0.1 * b, 0.2 * b, 0.011]
      const lit = page(w * 0.92, h * 0.93, 0.002, [0.55, 0.75, 0.95], 14, 24).place([0, h * 0.04, d / 2])
      lit.paint((x, y) => {
        const [u, v] = [x / w, y / h - 0.52]
        if (o.style) return Math.abs(v) < 0.05 + 0.13 * Math.abs(Math.sin(u * 23)) && Math.sin(u * 60) > -0.2 ? WHITE : [0.2, 0.62, 0.5]
        // (hair, a face, a jumper, on a lit wall)
        if (Math.hypot(u, (v - 0.06) * 1.9) < 0.2) return [0.96, 0.76, 0.6]
        if (Math.hypot(u, (v - 0.1) * 1.8) < 0.3) return [0.93, 0.93, 0.95]
        return v < -0.12 && Math.abs(u) < 0.36 ? [0.75, 0.3, 0.42] : [0.98, 0.93, 0.72]
      })
      const lens = [0.83, 0.92].map((k) => blob(0.0085 * b, 1).fill([0.62, 0.68, 0.76]).place([w * 0.26, h * k, -d / 2], [0, 0, 0], [1, 1, 0.4])) // prettier-ignore
      return { parts: [box(w, h, d, black, 8), ...lens], fire: [lit], grip: { at: [0, h * 0.4, -0.013], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
    },
  ],
  pebble: [
    'אבן שטוחה',
    ['אפורה', 'חומה'],
    (o) => {
      const c = o.style ? ink('#9a7a5c') : ink('#7f868a')
      const s = blob(0.046 * o.big, 2, (x, _y, z) => 1 + 0.08 * Math.sin(x * 3 + 1) * Math.cos(z * 4))
        .place([0, 0.012, 0], [0, 0, 0], [1.1, 0.34, 0.9])
        .paint((x, _y, z) => (Math.abs(x * 0.8 + z - 0.006) < 0.004 ? mixC(c, WHITE, 0.6) : c))
      return { parts: [s], grip: { at: [0, 0.002, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true } }
    },
  ],
  thermometer: ['מדחום', ['כספית', 'דיגיטלי'], (o) => fever(o, [0, 1, 0])],
  // (the same one, held by the lips alone: it sticks out to their right)
  feverstick: ['מדחום בפה', ['כספית', 'דיגיטלי'], (o) => fever(o, [-0.421, 0.865, 0.272])],
  spoonful: [
    'כף תרופה',
    ['סירופ אדום', 'סירופ חום'],
    (o) => {
      const b = o.big
      const L = 0.23 * b
      // (a big one, and level: the syrup stands a little over the bowl, on both its sides)
      const arm = tube([[0, 0, 0], [0, L * 0.4, 0.003], [0, L * 0.74, 0.002], [0, L * 0.8, 0]], [0.0062 * b, 0.0048 * b, 0.0034 * b, 0.004 * b], { seg: 8, steps: 3, round: [0.003, 0.002] }).fill(STEEL) // prettier-ignore
      const bowl = loft([[0.72, 0.25], [0.78, 0.8], [0.88, 1], [0.96, 0.75], [1, 0.3]].map(([y, k]) => ({ c: [0, y * L, 0] as V3, rx: 0.034 * k * b, ry: 0.009 * b })), { seg: 14, steps: 3, up: [0, 0, 1], round: [0.003, 0.002] }).fill(STEEL) // prettier-ignore
      const syrup = blob(0.026 * b, 2)
        .fill(o.style ? ink('#6b3a16') : ink('#b3202e'))
        .place([0, L * 0.87, 0], [0, 0, 0], [0.95, 1.2, 0.72])
      return { parts: [syrup], metal: [arm, bowl], grip: { at: [0, L * 0.22, 0], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, L, 0], along: [0, 1, 0] } }
    },
  ],
  syrup: [
    'בקבוק תרופה',
    ['סירופ אדום', 'סירופ חום'],
    (o) => {
      // held by its long neck, so that all of its white label shows, a red cross on that; a white cap
      const b = o.big * 1.2
      const red: V3 = [0.85, 0.12, 0.14]
      const body =
        spin([[0, 0], [0.034 * b, 0], [0.037 * b, 0.006 * b], [0.037 * b, 0.016 * b], [0.037 * b, 0.02 * b], [0.037 * b, 0.078 * b], [0.037 * b, 0.082 * b], [0.036 * b, 0.092 * b], [0.017 * b, 0.112 * b], [0.0155 * b, 0.12 * b], [0.0155 * b, 0.19 * b], [0, 0.19 * b]], 24) // prettier-ignore
          .fill(o.style ? ink('#b5691f') : ink('#b3202e'))
          .paint((_x, y) => (y > 0.018 * b && y < 0.08 * b ? WHITE : null))
      const cap = spin([[0, 0.186 * b], [0.02 * b, 0.186 * b], [0.02 * b, 0.21 * b], [0.017 * b, 0.213 * b], [0, 0.213 * b]], 18).fill(WHITE) // prettier-ignore
      const cross = [-1, 1].flatMap((s) => [box(0.028 * b, 0.009 * b, 0.004 * b, red).place([0, 0.0445 * b, s * 0.036 * b]), box(0.009 * b, 0.028 * b, 0.004 * b, red).place([0, 0.035 * b, s * 0.036 * b])]) // prettier-ignore
      return { parts: [body, cap, ...cross], thick: 0.031 * b, grip: { at: [0, 0.152 * b, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  scissors: [
    'מספריים',
    ['לנייר', 'של ילדים'],
    (o) => {
      const b = o.big
      const c = o.style ? o.main : dark(o.main, 0.7)
      const tip = o.style ? 0.1 : 0.125
      // a little open: two blades that cross at their pin, a ring for the thumb and one for the fingers
      const half = (s: number) => {
        const blade = loft([[-0.02, 0.0065], [0.02, 0.0085], [0.07, 0.007], [tip, o.style ? 0.005 : 0.0016]].map(([y, k]) => ({ c: [0, y * b, s * 0.0014 * b] as V3, rx: k * b, ry: 0.0013 * b })), { seg: 10, steps: 2, up: [0, 0, 1], caps: [true, true] }).fill(STEEL) // prettier-ignore
        const ring = tube(
          Array.from({ length: 11 }, (_, k) => {
            const a = (k / 10) * TAU
            return [(s * 0.016 + Math.sin(a) * 0.017) * b, (-0.052 + Math.cos(a) * 0.026) * b, 0] as V3
          }),
          0.0052 * b,
          { seg: 8, steps: 2, round: [0.004, 0.004] },
        ).fill(c)
        const shank = tube([[0, 0.004 * b, 0], [s * 0.004 * b, -0.016 * b, 0], [s * 0.013 * b, -0.032 * b, 0]], [0.004 * b, 0.0042 * b, 0.005 * b], { seg: 8, steps: 3, round: [0.002, 0.002] }).fill(c) // prettier-ignore
        return [blade.place([0, 0, 0], [0, 0, s * 0.13]), ring, shank]
      }
      const pin = blob(0.0048 * b, 1).fill(dark(STEEL, 0.6))
      return { parts: [...half(1), ...half(-1), pin], grip: { at: [0, -0.05 * b, 0], along: [0, 1, 0], out: [1, 0, 0] } }
    },
  ],
  cutout: [
    'צורה גזורה מנייר',
    ['לב', 'כוכב'],
    (o) => {
      const b = o.big
      const n = 40
      const line = Array.from({ length: n }, (_, k): [number, number] => {
        const a = (k / n) * TAU
        if (o.style) {
          // (straight from point to dent)
          const q = Math.abs((((a / TAU) * 5) % 1) - 0.5) * 2
          const r = (0.05 + 0.055 * q ** 1.4) * b
          return [Math.sin(a) * r, Math.cos(a) * r]
        }
        return [0.0062 * b * 16 * Math.sin(a) ** 3, 0.0062 * b * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]
      })
      // (white paper, with the pencil line one cut along still on it)
      const s = sheet(line, 0.003, [0.97, 0.97, 0.95], (x, y) => 0.006 * Math.sin((x / b) * 22 + (y / b) * 9)).shade((x, y) => (Math.hypot(x, y) > 0.07 * b ? 0.93 : 1))
      return { parts: [s], grip: { at: [0.045 * b, -0.02 * b, 0], along: [0, 1, 0], out: [-1, 0, 0] } }
    },
  ],
  sewneedle: [
    'מחט וחוט',
    ['חוט אדום', 'חוט כחול'],
    (o) => {
      // (larger than life, or nobody sees it) its thread falls from the eye in a bow
      const b = o.big
      const c = o.style ? ink('#2f5fa8') : ink('#c8323c')
      const steel = tube([[0, -0.012 * b, 0], [0, 0.03 * b, 0], [0, 0.07 * b, 0]], [0.0024, 0.0022, 0.0007], { seg: 7, steps: 2, round: [0.001, 0.0005] }).fill(EDGE) // prettier-ignore
      const thread = tube([[0, -0.01 * b, 0], [0.012 * b, -0.05 * b, 0.004], [0.03 * b, -0.1 * b, 0], [0.018 * b, -0.16 * b, -0.006], [0.034 * b, -0.21 * b, 0]], 0.0019, { seg: 6, steps: 5, round: [0.001, 0.001] }).fill(c) // prettier-ignore
      return { parts: [thread], metal: [steel], grip: { at: [0, 0.008 * b, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  sewn: [
    'בד עם כפתור',
    ['משבצות', 'חלק'],
    (o) => {
      // held by its upper edge: a cloth with one large button on it, its four holes already full of thread
      const b = o.big
      const [w, h] = [0.24 * b, 0.21 * b]
      const s = page(w, h, 0.006, o.main, 22, 26)
      const pale = mixC(o.main, WHITE, o.style ? 0.85 : 0.55)
      s.paint((x, y) => {
        const [u, v] = [x / w, y / h]
        // (a pale strip for the buttons with a seam of stitches down both its sides)
        if (o.style) return Math.abs(Math.abs(u - 0.08) - 0.2) < 0.022 ? ((v * 9) % 1 > 0.45 ? dark(o.main, 0.45) : pale) : Math.abs(u - 0.08) < 0.24 ? pale : null
        return Math.sin(u * 25) > 0.1 !== Math.sin(v * 22) > 0.1 ? pale : null
      })
      s.warp((x, y, z) => [x * (0.9 + (0.1 * y) / h), y - h, z + 0.016 * b * Math.sin((x / w) * 9 + 1) * (1 - (0.7 * y) / h)])
      const at: V3 = [0.02 * b, -0.075 * b, 0.014 * b]
      // (one that is on already over it, and the one being sewn)
      const button = (y: number) =>
        spin([[0, 0], [0.021 * b, 0], [0.023 * b, 0.003 * b], [0.021 * b, 0.007 * b], [0.015 * b, 0.0055 * b], [0, 0.0055 * b]], 18) // prettier-ignore
          .fill(mixC(o.main, [0.16, 0.1, 0.1], 0.85))
          .place([at[0], y, at[2]], [Math.PI / 2, 0, 0])
      const holes = [-1, 1].map((k) => box(0.003 * b, 0.014 * b, 0.004 * b, WHITE).place([at[0] + k * 0.004 * b, at[1] - 0.007 * b, at[2] + 0.0055 * b]))
      return { parts: [s, button(at[1]), button(at[1] - 0.085 * b), ...holes], grip: { at: [0.075 * b, -0.014 * b, 0], along: [0, 1, 0], out: [-1, 0, 0] } }
    },
  ],
}
