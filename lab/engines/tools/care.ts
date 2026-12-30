import { blob, loft, merge, spin, squircle, tube, type Shape, type V3 } from '../../../src/lib/sculpt'
import { box, BRASS, dark, ink, mixC, STEEL, type Tool } from './kit'

// What one washes and tidies oneself with, at a basin and before a mirror. What works by an end of its own says it as its
// `mouth`, also where that is no mouth: the `lips` places of a pose bring that end to anywhere on the head (a comb's teeth, a
// razor's edge).

const WHITE: V3 = [0.97, 0.97, 0.95]
const FOAM: V3 = [0.99, 0.99, 1]
/** the way what is in the lips goes in (../../people/engine/hold.ts): a thing with this one stands as the head does */
const AS_HEAD: V3 = [0, 0.2425, -0.9701]

export const CARE: Record<string, Tool> = {
  soap: [
    'סבון',
    ['סגלגל', 'מרובע'],
    (o) => {
      const b = o.big
      const c = mixC(o.main, [1, 0.96, 0.9], 0.45)
      const bar = (k: number, y: number) => loft([0, 0.35, 0.65, 1].map((q) => ({ c: [0, y + q * 0.028 * b, 0] as V3, rx: 0.046 * b * k * (q % 1 ? 1 : 0.86), ry: 0.03 * b * k * (q % 1 ? 1 : 0.82) })), { seg: 18, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => (o.style ? squircle(a, 5) : 1) }) // prettier-ignore
      // (a pressed sign on its top)
      const parts = [bar(1, 0).fill(c), bar(0.5, 0.0035 * b).fill(dark(c, 0.86))]
      return { parts, grip: { at: [0, 0.004, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true } }
    },
  ],
  suds: [
    'קצף סבון',
    ['לבן', 'ורדרד'],
    (o, d) => {
      const b = o.big
      const c = o.style ? ([1, 0.93, 0.96] as V3) : FOAM
      // (one soft heap that lies on the palm and wells up over the thumb's side, where it is seen between two hands, and a few
      // bubbles sunk in it)
      const parts = [
        blob(0.042 * b, 3, (x, y, z) => 0.1 * Math.sin(x * 5 + 1) * Math.sin(z * 6) + 0.06 * Math.sin(y * 7 + x * 4))
          .fill(c)

          .place([0, 0.012 * b, 0], [0, 0, 0], [1.05, 0.34, 0.85]),
      ]
      for (const [x, y, z, r] of [[0.05, 0.016, 0, 0.034], [0.062, 0.024, 0.026, 0.024], [0.06, 0.02, -0.028, 0.026], [0.084, 0.018, 0.006, 0.022], [0.03, 0.03, 0.03, 0.02]]) parts.push(blob(r * b, 2).fill(c).place([x * b, y * b, z * b])) // prettier-ignore
      for (let k = 0; k < 7; k++) {
        const [a, r] = [k * 2.4, 0.026 * b * Math.sqrt((k + 0.5) / 7)]
        parts.push(blob(d.in(0.009, 0.014) * b, 1).fill(mixC(c, [0.8, 0.9, 1], d.in(0.1, 0.4))).place([Math.cos(a) * r * 1.2, (0.026 - 0.25 * r) * b, Math.sin(a) * r], [0, 0, 0], [1, 0.6, 1])) // prettier-ignore
      }
      return { parts, grip: { at: [0, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true } }
    },
  ],
  towel: [
    'מגבת',
    ['פסים', 'חלקה'],
    (o) => {
      // (folded over the hand: longer before than behind, and soft: it falls in waves and comes together below)
      const b = o.big
      const [w, y] = [0.13 * b, 0.29 * b]
      const way: [number, number][] = [[0, 0.03], [0.09, 0.034], [0.18, 0.03], [0.26, 0.024], [0.29, 0.004], [0.26, -0.018], [0.18, -0.028], [0.08, -0.03]] // prettier-ignore
      const c = o.main
      const pale = mixC(c, [1, 1, 0.97], 0.78)
      const s =
        loft(way.map(([q, z], k) => ({ c: [0.004 * Math.sin(k * 2), q * b, z * b] as V3, rx: 0.0065 * b, ry: w * (k === 4 ? 0.62 : k === 3 || k === 5 ? 0.76 : 1) })), { seg: 24, steps: 3, up: [1, 0, 0], caps: [true, true], shape: (a) => squircle(a, 8) }) // prettier-ignore
          .paint((_x, q, z) => {
            const low = q - (z > 0 ? 0 : 0.08 * b)
            return (low > 0.03 * b && low < 0.05 * b) || (o.style ? false : low > 0.075 * b && low < 0.12 * b) ? pale : c
          })
          .warp((x, q, z) => [
            x * (0.8 + 0.2 * (q / y)) + 0.012 * b * Math.sin(q * 26),
            q + 0.014 * b * Math.sin((x / w) * 4 + 1) * (1 - q / y),
            z + 0.018 * b * Math.sin((x / w) * 6 + q * 9) * (1 - q / y),
          ])
      return { parts: [s], grip: { at: [0, y - 0.018 * b, 0.004 * b], along: [1, 0, 0], out: [0, -1, 0] }, hangs: true }
    },
  ],
  toothbrush: [
    'מברשת שיניים',
    ['צבעונית', 'מעץ'],
    (o, d) => {
      // (by the end of its handle, the bristles before the palm: to the teeth)
      const b = o.big
      const L = 0.175 * b
      const paint = ink(d.pick(['#2f8fd0', '#e2574c', '#2fa56f', '#f0a52e']))
      const c = o.style ? mixC(o.wood, [1, 0.85, 0.6], 0.35) : paint
      const parts = [
        tube([[0, 0, 0], [0, L * 0.3, 0.002], [0, L * 0.62, 0], [0, L * 0.8, 0.002], [0, L, 0]], [0.0072 * b, 0.0085 * b, 0.0065 * b, 0.0055 * b, 0.0075 * b], { seg: 9, steps: 3, round: [0.005, 0.004] }).fill(c), // prettier-ignore
        // (a head to be seen beside a mouth: larger than life, long white bristles with a stripe)
        box(0.024 * b, 0.05 * b, 0.009 * b, WHITE, 4).place([0, L - 0.047 * b, 0]),
        box(0.021 * b, 0.044 * b, 0.026 * b, WHITE, 4).place([0, L - 0.044 * b, 0.016 * b]),
        box(0.0216 * b, 0.014 * b, 0.0266 * b, paint, 4).place([0, L - 0.029 * b, 0.0162 * b]),
      ]
      return { parts, grip: { at: [0, L * 0.22, 0], along: [0, 1, 0], out: [0, 0, 1], palm: true }, mouth: { at: [0, L - 0.022 * b, 0.028 * b], along: [0, 0, 1] } }
    },
  ],
  comb: [
    'מסרק',
    ['צבעוני', 'מעץ'],
    (o) => {
      const b = o.big
      const [L, h] = [0.2 * b, 0.036 * b]
      const c = o.style ? o.wood : o.main
      const parts = [
        tube([[0, 0, 0], [0, L * 0.34, 0.002], [0, L * 0.4, 0]], [0.0075 * b, 0.0085 * b, 0.007 * b], { seg: 9, steps: 2, round: [0.006, 0.004] }).fill(c), // prettier-ignore
        box(0.007 * b, L * 0.64, 0.014 * b, c, 6).place([0, L * 0.36, 0]),
      ]
      for (let k = 0; k < 15; k++) parts.push(box(0.0038 * b, 0.0042 * b, h, c, 4).place([0, L * (0.375 + 0.0425 * k), h / 2]))
      return { parts, grip: { at: [0, L * 0.16, 0], along: [0, 1, 0], out: [0, 0, 1], palm: true }, mouth: { at: [0, L * 0.68, h * 0.9], along: [0, 0, 1] } }
    },
  ],
  razor: [
    'סכין גילוח',
    ['צבעונית', 'קלאסית'],
    (o) => {
      const b = o.big
      const L = 0.125 * b
      const handle = tube([[0, 0, 0], [0, L * 0.3, -0.004], [0, L * 0.7, -0.003], [0, L, 0.006]], [0.0075 * b, 0.0085 * b, 0.0062 * b, 0.004 * b], { seg: 10, steps: 3, round: [0.006, 0.002] }) // prettier-ignore
      const head = box(0.052 * b, 0.02 * b, 0.011 * b, o.style ? STEEL : dark(o.main, 0.8), 5).place([0, L - 0.004, 0.01 * b])
      const blades = [0, 1].map((k) => box(0.047 * b, 0.003 * b, 0.0035 * b, STEEL, 6).place([0, L + (0.002 + 0.008 * k) * b, 0.0168 * b]))
      return { parts: [handle.fill(o.style ? BRASS : o.main), ...(o.style ? [] : [head])], metal: [...(o.style ? [head] : []), ...blades], grip: { at: [0, L * 0.34, 0], along: [0, 1, 0], out: [0, 0, 1], palm: true }, mouth: { at: [0, L + 0.006 * b, 0.018 * b], along: [0, 0, 1] } } // prettier-ignore
    },
  ],
  foam: [
    'קצף גילוח',
    ['סמיך', 'דק'],
    (o) => {
      // (round the mouth from cheek to cheek and under the chin; its place is told from the lips, as the head stands)
      const k = o.style ? 1.1 : 1.25
      const soft = (x: number, y: number, z: number) => 1 + 0.07 * Math.sin(x * 150 + y * 90) * Math.sin(z * 130 + y * 70)
      const band = (way: V3[], r: number[]) => tube(way, r.map((q) => q * k), { seg: 14, steps: 4, round: [0.006, 0.006] }) // prettier-ignore
      const both = (l: V3[]): V3[] => [...l.map(([x, y, z]): V3 => [-x, y, z]), ...l.toReversed().slice(l.at(-1)![0] ? 0 : 1)]
      const parts: Shape[] = [
        band(both([[0.067, 0.02, -0.088], [0.062, -0.01, -0.07], [0.046, -0.032, -0.042], [0.024, -0.042, -0.022], [0, -0.045, -0.015]]), [0.015, 0.021, 0.025, 0.027, 0.028, 0.027, 0.025, 0.021, 0.015]), // prettier-ignore
        band(both([[0.04, -0.012, -0.024], [0.03, 0.007, -0.012], [0.014, 0.016, -0.002], [0, 0.015, 0.001]]), [0.014, 0.015, 0.013, 0.01, 0.013, 0.015, 0.014]), // prettier-ignore
        blob(0.021 * k, 2).place([0, -0.026, -0.004], [0, 0, 0], [1.5, 0.8, 0.8]),
      ].map((s) => s.warp((x, y, z) => [x * soft(x, y, z), y * soft(z, x, y), z + 0.006]).fill(FOAM).shade((x, y, z) => 0.95 + 0.05 * soft(x * 2, y * 2, z))) // prettier-ignore
      return { parts: [merge(...parts)], grip: { at: [0, -0.04, -0.018], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, 0, 0], along: AS_HEAD } }
    },
  ],
  lipstick: [
    'שפתון',
    ['זהב', 'שחור'],
    (o, d) => {
      const b = o.big
      const c = ink(d.pick(['#c2203a', '#d6336c', '#a8243a', '#e0574f']))
      const r = 0.0072 * b
      const parts = [
        spin([[0, 0], [r, 0], [r * 1.02, 0.002], [r * 1.02, 0.046 * b], [0, 0.046 * b]], 14).fill(o.style ? [0.12, 0.12, 0.14] : BRASS), // prettier-ignore
        spin([[0, 0.044 * b], [r * 0.86, 0.044 * b], [r * 0.86, 0.06 * b], [0, 0.06 * b]], 14).fill(o.style ? BRASS : [0.94, 0.9, 0.8]), // prettier-ignore
        // (its end is cut aslant)
        tube([[0, 0.057 * b, 0], [0, 0.098 * b, 0], [0, 0.112 * b, 0.002 * b]], [r * 0.7, r * 0.7, r * 0.5], { seg: 12, steps: 2, round: [0.001, r * 0.4] }).fill(c), // prettier-ignore
      ]
      return { parts, grip: { at: [0, 0.03 * b, 0], along: [0, 1, 0], out: [0, 0, 1], pinch: true }, mouth: { at: [0, 0.112 * b, 0.004 * b], along: [0, 1, 0] } }
    },
  ],
  handmirror: [
    'מראת יד',
    ['עגולה', 'סגלגלה'],
    (o) => {
      // (glass on both its sides: whoever looks on sees that it is one)
      const b = o.big
      const [r, y] = [0.07 * b, 0.2 * b]
      const wide: V3 = [o.style ? 0.82 : 1, 1, 1]
      const round = (k: number, h: number, c: V3) => spin([[0, -h], [r * k * 0.97, -h], [r * k, 0], [r * k * 0.97, h], [0, h]], 26).fill(c).place([0, 0, 0], [Math.PI / 2, 0, 0]).place([0, y, 0], [0, 0, 0], wide) // prettier-ignore
      return { parts: [tube([[0, 0, 0], [0, 0.07 * b, 0], [0, y - r * 0.9, 0]], [0.0115 * b, 0.0095 * b, 0.008 * b], { seg: 10, steps: 2, round: [0.006, 0.002] }).fill(o.main), round(1, 0.006, o.main), round(0.86, 0.0075, [0.78, 0.9, 0.97])], grip: { at: [0, 0.055 * b, 0], along: [0, 1, 0], out: [0, 0, 1] } } // prettier-ignore
    },
  ],
  perfume: [
    'בושם',
    ['עגול', 'מרובע'],
    (o, d) => {
      // (by its long foot, so that all of the bottle is seen over the fist; it sprays away from its bulb)
      const b = o.big
      const glass = ink(d.pick(['#d6408a', '#7a4fc0', '#e5781f', '#c93a4e']))
      const [foot, h] = [0.075 * b, 0.155 * b]
      const stem = spin([[0, 0], [0.024 * b, 0], [0.024 * b, 0.004], [0.0125 * b, 0.012 * b], [0.0125 * b, foot * 0.92], [0.02 * b, foot + 0.003], [0, foot + 0.003]], 16).fill(BRASS) // prettier-ignore
      const body = o.style
        ? box(0.076 * b, h - foot, 0.042 * b, glass, 5).place([0, foot, 0])
        : spin([[0, foot], [0.018 * b, foot], [0.042 * b, foot + (h - foot) * 0.42], [0.036 * b, foot + (h - foot) * 0.76], [0.012 * b, h], [0, h]], 18).fill(glass) // prettier-ignore
      const parts = [
        body.shade((_x, y) => 0.8 + (0.3 * y) / h),
        tube([[0, h + 0.016 * b, -0.006 * b], [0, h + 0.02 * b, -0.034 * b], [0, h, -0.055 * b]], 0.0036 * b, { seg: 7, steps: 3, round: [0.002, 0.002] }).fill(BRASS), // prettier-ignore
        blob(0.023 * b, 2)
          .fill(o.main)
          .place([0, h - 0.018 * b, -0.062 * b], [0, 0, 0], [1, 1.2, 1]),
      ]
      const metal = [
        stem,
        spin([[0, h - 0.006], [0.0135 * b, h - 0.006], [0.0135 * b, h + 0.008 * b], [0.009 * b, h + 0.01 * b], [0.009 * b, h + 0.026 * b], [0, h + 0.028 * b]], 12).fill(BRASS), // prettier-ignore
        tube([[0, h + 0.017 * b, 0], [0, h + 0.017 * b, 0.022 * b]], [0.005 * b, 0.0036 * b], { seg: 8, steps: 1, round: [0.002, 0.002] }).fill(BRASS), // prettier-ignore
      ]
      return { parts, metal, grip: { at: [0, foot * 0.55, 0], along: [0, 1, 0], out: [0, 0, 1], palm: true }, mouth: { at: [0, h + 0.017 * b, 0.03 * b], along: [0, 0, 1] } }
    },
  ],
}
