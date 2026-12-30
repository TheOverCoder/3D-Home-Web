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
      // a wide back that ends in two horns for the palms, towards whoever plays: that outline is what tells it
      const parts = [
        blob(0.05 * b, 3)
          .fill(skin)
          .place([0, 0.014 * b, 0.004 * b], [0, 0, 0], [1.35, 0.42, 0.78]),
      ]
      for (const s of [-1, 1]) parts.push(tube([[s * 0.04 * b, 0.015 * b, 0.02 * b], [s * 0.064 * b, 0.015 * b, 0.004 * b], [s * 0.076 * b, 0.012 * b, -0.034 * b], [s * 0.08 * b, 0.004 * b, -0.082 * b]], [0.02 * b, 0.027 * b, 0.023 * b, 0.014 * b], { seg: 12, steps: 3, round: [0.012, 0.01] }).fill(skin)) // prettier-ignore
      const pale: V3 = [0.92, 0.92, 0.9]
      // two sticks, a cross and four buttons, all of them larger than life
      for (const s of [-1, 1]) {
        const top = tube([[s * 0.027 * b, 0.028 * b, -0.016 * b], [s * 0.027 * b, 0.046 * b, -0.016 * b]], 0.0055 * b, { seg: 8, steps: 1, caps: [true, true] }) // prettier-ignore
        parts.push(top.fill(dark(skin, 0.5)), tube([[s * 0.027 * b, 0.043 * b, -0.016 * b], [s * 0.027 * b, 0.049 * b, -0.016 * b]], 0.013 * b, { seg: 14, steps: 1, caps: [true, true] }).fill(pale)) // prettier-ignore
      }
      for (const [x, z, c] of [[0.058, 0.026, '#e8b43a'], [0.058, 0.004, '#5f9a4c'], [0.069, 0.015, '#d23c34'], [0.047, 0.015, '#3f78c0']] as const) parts.push(blob(0.0075 * b, 1).fill(ink(c)).place([x * b, 0.039 * b, z * b], [0, 0, 0], [1, 0.8, 1])) // prettier-ignore
      for (const [w, d] of [[0.028, 0.0095], [0.0095, 0.028]]) parts.push(box(w * b, 0.007, d * b, pale, 8).place([-0.058 * b, 0.036 * b, 0.015 * b])) // prettier-ignore
      return { parts, both: 0.155 * b, grip: { at: [0, 0.012 * b, -0.045 * b], along: [0, 1, 0], out: [0, 0, 1] } }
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
      // crumpled, held by its thin end between two fingers: all of it is beyond their tips
      const c: V3 = o.style ? [0.98, 0.84, 0.86] : [0.98, 0.98, 0.96]
      const s: Shape = blob(0.034 * o.big, 3, (x, y, z) => 0.2 * Math.sin(x * 7 + z * 3) * Math.sin(y * 6 + 1) + 0.1 * Math.sin(z * 11 + y * 9)).warp((x, y, z) => [
        x * (1 + 9 * Math.max(0, y)),
        y * 1.7,
        z * 0.75,
      ])
      return { parts: [s.fill(c).shade((x, y, z) => 0.9 + 0.1 * Math.sin(x * 260 + y * 190 + z * 210))], grip: { at: [0, -0.046 * o.big, 0], along: [0, 0, 1], out: [0, 1, 0], pinch: true } }
    },
  ],
}
