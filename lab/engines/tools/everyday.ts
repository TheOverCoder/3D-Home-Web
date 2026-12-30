import { blob, Shape, tube, type V3 } from '../../../src/lib/sculpt'
import { box, BRASS, dark, EDGE, HANG, ink, STEEL, type Tool } from './kit'

// Small things everybody has about them: in a pocket, on the nose, on the wrist.

/** A thin ring about z, a little out of round where asked. */
const hoop = (rx: number, ry: number, r: number, c: V3, seg = 6, n = 20): Shape =>
  tube(
    Array.from({ length: n + 1 }, (_, k): V3 => [Math.sin((k / n) * Math.PI * 2) * rx, Math.cos((k / n) * Math.PI * 2) * ry, 0]),
    r,
    { seg, steps: 1, up: [0, 0, 1], caps: [true, true] },
  ).fill(c)

export const EVERYDAY: Record<string, Tool> = {
  keys: [
    'צרור מפתחות',
    ['עם תג', 'עם לב'],
    (o) => {
      // (a little larger than life, or nobody sees on a phone what was found)
      const b = o.big * 1.5
      const R = 0.02 * b
      const parts = [
        hoop(R, R, 0.0022 * b, STEEL).place([0, 0.085 * b, 0]),
        // what hangs with them and is seen from far
        ...(o.style
          ? [-1, 1].map((s) => blob(0.0125 * b, 2).fill(ink('#d23c34')).place([s * 0.0065 * b, 0.05 * b, 0.007 * b], [0, 0, s * 0.7], [0.85, 1.35, 0.5])) // prettier-ignore
          : [box(0.026 * b, 0.05 * b, 0.007 * b, o.main, 5).place([0, 0.016 * b, 0.007 * b])]),
      ]
      const key = (turn: number, z: number, c: V3) => {
        const bits = [
          hoop(0.0105 * b, 0.0105 * b, 0.0038 * b, c).place([0, -0.012 * b, 0]),
          box(0.006 * b, 0.05 * b, 0.0035 * b, c).place([0, -0.071 * b, 0]),
          ...[0, 1, 2].map((k) => box(0.009 * b, 0.0045 * b, 0.0035 * b, c).place([0.006 * b, (-0.069 + 0.009 * k) * b, 0])),
        ]
        for (const s of bits) parts.push(s.place([Math.sin(turn) * R, 0.085 * b - Math.cos(turn) * R + 0.004 * b, z * b], [0, 0, turn]))
      }
      key(-0.75, -0.004, BRASS)
      key(0.7, 0.002, EDGE)
      return { parts, grip: HANG(0.085 * b + R * 0.8), hangs: true }
    },
  ],
  spectacles: [
    'משקפיים',
    ['עגולים', 'רחבים'],
    (o) => {
      // (open: whoever has them on looks out through them)
      const b = o.big
      const c = o.style ? dark(o.main, 0.7) : ink('#2a2320')
      const [r, x, side] = [0.029 * b, 0.038 * b, 0.074 * b]
      const parts = [-1, 1].flatMap((s) => [
        hoop(o.style ? r * 1.12 : r, o.style ? r * 0.86 : r, 0.0034 * b, c).place([s * x, 0, 0]),
        tube([[s * (x + r * 0.9), 0.006 * b, 0], [s * side, 0.007 * b, -0.004 * b], [s * (side + 0.012 * b), 0.007 * b, -0.055 * b], [s * (side + 0.013 * b), -0.006 * b, -0.085 * b]], 0.0028 * b, { seg: 6, steps: 2, round: [0.001, 0.002] }).fill(c), // prettier-ignore
      ])
      parts.push(tube([[-0.012 * b, 0.004 * b, 0], [0, 0.009 * b, 0.002 * b], [0.012 * b, 0.004 * b, 0]], 0.003 * b, { seg: 6, steps: 2, caps: [true, true] }).fill(c)) // prettier-ignore
      return { parts, grip: { at: [-side - 0.004 * b, 0, -0.012 * b], along: [0, 0, -1], out: [1, 0, 0], palm: true } }
    },
  ],
  watch: [
    'שעון יד',
    ['עגול', 'מרובע'],
    (o) => {
      // it is not in the hand but on its wrist: so far up the arm from the hand's middle, its face on the hand's back
      const up = -0.062
      // (dark: a strap as warm as skin is not seen on it)
      const strap = o.style ? ink('#1d3f73') : ink('#22242b')
      const band = new Shape()
      const n = 20
      const ring = (k: number, z: number) =>
        Array.from({ length: n }, (_, i) => band.vertex(0.02 + Math.cos((i / n) * Math.PI * 2) * 0.034 * k, Math.sin((i / n) * Math.PI * 2) * 0.039 * k, up + z, strap))
      const [a, q, e, g] = [ring(1, -0.01), ring(1.1, -0.009), ring(1.1, 0.009), ring(1, 0.01)]
      for (const [s, t] of [
        [a, q],
        [q, e],
        [e, g],
        [g, a],
      ])
        // prettier-ignore
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          band.tri(s[i], s[j], t[i])
          band.tri(s[j], t[j], t[i])
        }
      const face = (r: number, x: number, h: number, c: V3): Shape =>
        o.style ? box(r * 1.8, h, r * 1.8, c, 6).place([x, 0, up], [0, 0, -Math.PI / 2]) : tube([[x, 0, up], [x + h, 0, up]], r, { seg: 18, steps: 1, caps: [true, true] }).fill(c) // prettier-ignore
      return { parts: [band, face(0.021, 0.054, 0.008, STEEL), face(0.017, 0.0615, 0.0025, [0.95, 0.95, 0.92])], grip: { at: [0, 0, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
}
