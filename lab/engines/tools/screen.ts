import { blob, Shape, tube, type V3 } from '../../../src/lib/sculpt'
import { box, dark, ink, mixC, pot, type Tool } from './kit'

// What one has in the hands before a television.

export const SCREEN: Record<string, Tool> = {
  remote: [
    'שלט',
    ['כהה', 'בהיר'],
    (o) => {
      // (in the fist as a torch is: its front goes out by the thumb, its buttons look up when it points ahead)
      const [w, h, d] = [0.046 * o.big, 0.185 * o.big, 0.02]
      const skin: V3 = o.style ? [0.86, 0.85, 0.82] : [0.13, 0.14, 0.16]
      const parts = [box(w, h, d, skin, 7)]
      const key = (x: number, y: number, a: number, b: number, c: V3) => parts.push(box(a, b, 0.004, c, 8).place([x * w, y * h, d / 2]))
      key(0.24, 0.9, 0.01, 0.01, ink('#d23c34'))
      for (let k = 0; k < 9; k++) key(((k % 3) - 1) * 0.27, 0.56 + 0.095 * Math.floor(k / 3), 0.009, 0.01, o.style ? [0.35, 0.36, 0.4] : [0.8, 0.8, 0.78])
      key(0, 0.18, 0.022, 0.045, o.main)
      return { parts, grip: { at: [0, h * 0.34, 0], along: [0, 1, 0], out: [0, 0, -1] } }
    },
  ],
  gamepad: [
    'שלט משחק',
    ['כהה', 'צבעוני'],
    (o) => {
      const b = o.big
      const skin: V3 = o.style ? o.main : [0.16, 0.17, 0.2]
      const parts = [box(0.125 * b, 0.03 * b, 0.062 * b, skin, 4)]
      // two horns for the palms, towards whoever plays
      for (const s of [-1, 1]) parts.push(tube([[s * 0.048 * b, 0.015 * b, 0.008 * b], [s * 0.062 * b, 0.013 * b, -0.025 * b], [s * 0.074 * b, 0.004 * b, -0.068 * b]], [0.019 * b, 0.02 * b, 0.013 * b], { seg: 10, steps: 3, round: [0.008, 0.008] }).fill(skin)) // prettier-ignore
      const on = (r: number, x: number, z: number, c: V3) =>
        parts.push(
          blob(r * b, 1)
            .fill(c)
            .place([x * b, 0.031 * b, z * b], [0, 0, 0], [1, 0.7, 1]),
        )
      for (const s of [-1, 1]) on(0.0105, s * 0.022, -0.014, dark(skin, 0.5))
      for (const [x, z, c] of [[0.044, 0.024, '#e8b43a'], [0.044, 0.004, '#5f9a4c'], [0.054, 0.014, '#d23c34'], [0.034, 0.014, '#3f78c0']] as const) on(0.006, x, z, ink(c)) // prettier-ignore
      parts.push(
        box(0.026 * b, 0.004, 0.008 * b, [0.85, 0.85, 0.83], 8).place([-0.044 * b, 0.029 * b, 0.014 * b]),
        box(0.008 * b, 0.004, 0.026 * b, [0.85, 0.85, 0.83], 8).place([-0.044 * b, 0.0292 * b, 0.014 * b]),
      )
      return { parts, both: 0.145 * b, grip: { at: [0, 0.012 * b, -0.032 * b], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  bowl: [
    'קערת נשנושים',
    ['פופקורן', "צ'יפס"],
    (o, d) => {
      const R = 0.1 * o.big
      const parts = [
        pot([[R * 0.5, 0], [R * 0.86, R * 0.36], [R, R * 0.78]], 0.005, o.main, mixC(o.main, [1, 0.97, 0.9], 0.7), 20), // prettier-ignore
        blob(R * 0.9, 2).fill(o.style ? ink('#dd9a3c') : ink('#f0dca0')).place([0, R * 0.6, 0], [0, 0, 0], [1, 0.34, 1]), // prettier-ignore
      ]
      for (let k = 0; k < 17; k++) {
        const [a, r] = [k * 2.4, R * 0.78 * Math.sqrt((k + 0.4) / 17)]
        const y = R * (0.93 - 0.24 * (r / R) ** 2)
        const c = o.style ? ink(d.pick(['#e8a23c', '#d98a2e', '#f0b956'])) : d.pick<V3>([[0.98, 0.95, 0.85], [0.96, 0.88, 0.64], [1, 0.98, 0.92]]) // prettier-ignore
        parts.push(blob(R * 0.2, 1, (x, yy, z) => 0.2 * Math.sin(x * 9 + k) * Math.sin(z * 8 + yy * 7)).fill(c).place([Math.cos(a) * r, y, Math.sin(a) * r], [d.in(-0.6, 0.6), a, d.in(-0.6, 0.6)], o.style ? [1.25, 0.3, 1] : [1, 0.9, 1])) // prettier-ignore
      }
      return { parts, grip: { at: [0, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  tissue: [
    'ממחטה',
    ['לבנה', 'ורודה'],
    (o) => {
      // crumpled, its corners out of the fist
      const c: V3 = o.style ? [0.98, 0.84, 0.86] : [0.98, 0.98, 0.96]
      const s: Shape = blob(0.034 * o.big, 3, (x, y, z) => 0.2 * Math.sin(x * 7 + z * 3) * Math.sin(y * 6 + 1) + 0.1 * Math.sin(z * 11 + y * 9)).warp((x, y, z) => [
        x * (1 + 9 * Math.max(0, y)),
        y * 1.7,
        z * 0.75,
      ])
      return { parts: [s.fill(c).shade((x, y, z) => 0.9 + 0.1 * Math.sin(x * 260 + y * 190 + z * 210))], grip: { at: [0, 0, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
}
