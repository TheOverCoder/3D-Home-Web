import { blob, loft, spin, tube, type V3 } from '../../../src/lib/sculpt'
import { box, ink, mixC, pot, sheet, STEEL, type Tool } from './kit'

// What one eats and drinks out of the hand, and what food is made with. What goes to a mouth has its own mouth point.

const BREAD = ink('#c98a45')
const CRUMB = ink('#f1dcae')
const NOODLE = ink('#f0cf7a')

export const FOOD: Record<string, Tool> = {
  icecream: [
    'גלידה בגביע',
    ['כדור', 'שני כדורים'],
    (o, d) => {
      const b = o.big
      const [r, h] = [0.036 * b, 0.115 * b]
      const cone = spin([[0, 0], [0.004 * b, 0.002], [0.029 * b, h], [0.031 * b, h + 0.004], [0.026 * b, h + 0.004], [0, h - 0.01]], 16) // prettier-ignore
        .fill(ink('#d79a55'))
        .shade((x, y, z) => {
          const a = (Math.atan2(z, x) / (Math.PI * 2)) * 8
          const k = (y / h) * 6
          return Math.abs(((a + k + 40) % 1) - 0.5) > 0.4 || Math.abs(((a - k + 40) % 1) - 0.5) > 0.4 ? 0.78 : 1.04
        })
      const tastes = [ink('#f07f9c'), ink('#7a4527'), ink('#fbeec9'), ink('#8fc98a')]
      const first = d.pick([0, 1, 2, 3])
      const scoop = (y: number, c: V3) =>
        blob(r, 3, (x, q, z) => 0.05 * Math.sin(x * 7 + z * 5) * Math.sin(q * 6 + 1) + (q < -0.35 ? 0.1 * Math.sin(Math.atan2(z, x) * 7) : 0)).fill(c).place([0, y, 0], [0, 0, 0], [1, 0.95, 1]) // prettier-ignore
      const low = h + r * 0.62
      const parts = [cone, scoop(low, tastes[first])]
      // (it has begun to run down the cone)
      parts.push(
        blob(0.008 * b, 2)
          .fill(tastes[first])
          .place([0, h - 0.006 * b, 0.027 * b], [0.2, 0, 0], [0.9, 2, 0.6]),
      )
      if (o.style) parts.push(scoop(low + r * 1.25, tastes[(first + 1) % 4]))
      const top = o.style ? low + r * 1.25 : low
      return { parts, grip: { at: [0, h * 0.5, 0], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true, mouth: { at: [0, top, 0], along: [0, 1, 0], rim: r * 0.97 } }
    },
  ],
  sandwich: [
    'כריך',
    ['לחם', 'לחם שחור'],
    (o) => {
      // (it stands on its side: one hand has this end of it, the other the far one; its front goes into the mouth)
      const b = o.big
      const [w, z] = [0.17 * b, 0.1 * b]
      const crust = o.style ? ink('#7d4c26') : BREAD
      const crumb = o.style ? ink('#c39560') : CRUMB
      const slab = (x: number, t: number, out: number, c: V3, wave = 0, edge?: V3) => {
        const s = loft([0, 0.12, 0.5, 0.88, 1].map((k) => ({ c: [x + wave * Math.sin(k * 19), (0.5 + (k - 0.5) * (1 + out)) * w, 0] as V3, rx: t / 2, ry: (z / 2) * (1 + out) * (k % 1 === 0 ? 0.93 : 1) })), { seg: 14, steps: 3, up: [0, 0, 1], caps: [true, true], shape: (a) => 1 / Math.max(Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6, 1e-6) ** (1 / 6) }).fill(c) // prettier-ignore
        return edge ? s.paint((_x, y, q) => (Math.abs(q) > z * 0.46 || y < w * 0.02 || y > w * 0.98 ? edge : null)) : s
      }
      const parts = [
        slab(-0.02 * b, 0.021 * b, 0, crumb, 0, crust),
        slab(-0.0075 * b, 0.007 * b, 0.1, ink('#6fb548'), 0.002),
        slab(-0.001 * b, 0.009 * b, 0.02, ink('#d9402f')),
        slab(0.006 * b, 0.007 * b, 0.05, ink('#f6c945')),
        slab(0.0185 * b, 0.021 * b, 0, crumb, 0, crust),
      ]
      return { parts, grip: { at: [0, -0.004, -0.012 * b], along: [0, 0, 1], out: [0, 1, 0], palm: true }, mouth: { at: [0, w / 2, z * 0.5], along: [0, 0, 1] } }
    },
  ],
  noodles: [
    'קערת אטריות',
    ['אטריות', 'אטריות וירק'],
    (o, d) => {
      const R = 0.078 * o.big
      const at = R * 0.8
      const parts = [
        pot([[R * 0.42, 0], [R * 0.46, R * 0.1], [R * 0.84, R * 0.5], [R, R]], 0.005, o.main, mixC(o.main, [1, 0.97, 0.9], 0.7), 20), // prettier-ignore
        spin([[0, R * 0.4], [R * 0.72, R * 0.42], [R * 0.88, at], [0, at]], 16).fill(ink('#c98638')), // prettier-ignore
      ]
      // loops of them, each its own way round
      for (let k = 0; k < 7; k++) {
        const [q, a] = [R * (0.34 + 0.06 * (k % 4)), k * 0.9]
        const [x, z] = [Math.cos(a * 2.3) * R * 0.18, Math.sin(a * 2.3) * R * 0.18]
        parts.push(tube(Array.from({ length: 9 }, (_, i): V3 => [x + Math.cos(a + i * 0.62) * q, at + 0.003 + 0.004 * (k % 3) + 0.002 * Math.sin(i * 2 + k), z + Math.sin(a + i * 0.62) * q]), 0.0042 * o.big, { seg: 6, steps: 1, round: [0.003, 0.003] }).fill(mixC(NOODLE, [1, 1, 0.9], d.in(0, 0.35)))) // prettier-ignore
      }
      if (o.style) for (const [a, c] of [[0.5, '#5f9a4c'], [2.7, '#d9402f'], [4.4, '#5f9a4c']] as const) parts.push(blob(R * 0.2, 1).fill(ink(c)).place([Math.cos(a) * R * 0.52, at + 0.006, Math.sin(a) * R * 0.52], [0, a, 0], [1.3, 0.5, 1])) // prettier-ignore
      return { parts, grip: { at: [0, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  chopsticks: [
    'מקלות אכילה',
    ['מעץ', 'צבעוניים'],
    (o) => {
      // (level, their ends out by the thumb, and what they picked up hangs down from there however the hand turns)
      const [L, low, b] = [0.215 * o.big, 0.062 * o.big, o.big]
      const c = o.style ? o.main : o.wood
      const parts = [-1, 1].map((s) => tube([[s * 0.0065 * b, low + 0.004, 0], [s * 0.004 * b, low + 0.002, L * 0.5], [s * 0.0022 * b, low, L]], [0.0042, 0.0036, 0.0024], { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(c)) // prettier-ignore
      for (let k = 0; k < 6; k++) {
        const [x, z] = [((k % 3) - 1) * 0.0075 * b, L - 0.012 + (k < 3 ? -0.005 : 0.004) * b]
        parts.push(tube([[x * 0.4, low + 0.005, z], [x * 0.9, low * 0.7, z + 0.002 * (k % 2)], [x * 1.3, low * 0.35, z + 0.005 * Math.sin(k * 2)], [x, 0.002 * (k % 3), z - 0.004 * Math.cos(k)]], 0.0042 * b, { seg: 6, steps: 2, round: [0.003, 0.003] }).fill(mixC(NOODLE, [1, 1, 0.9], 0.12 * (k % 3)))) // prettier-ignore
      }
      return { parts, grip: { at: [0, low + 0.003, L * 0.24], along: [0, 0, 1], out: [0, 1, 0] }, hangs: true, mouth: { at: [0, low - 0.004, L - 0.012], along: [0, 0, 1], rim: 0.008 } }
    },
  ],
  pizza: [
    'משולש פיצה',
    ['עגבנייה', 'זיתים'],
    (o) => {
      // (folded along its middle, the crust in the fist, its tip out by the thumb)
      const b = o.big
      const [L, W] = [0.23 * b, 0.085 * b]
      const up = (x: number) => 0.5 * Math.abs(x)
      const slab = (y: number, t: number, k: number, c: V3, z0: number) => {
        const s = loft([0, 0.2, 0.4, 0.6, 0.8, 0.94, 1].map((q) => ({ c: [0, y, z0 + (L - z0) * q] as V3, rx: Math.max(0.004, W * k * (1 - (z0 + (L - z0) * q) / L) + 0.004), ry: t / 2 })), { seg: 18, steps: 1, caps: [true, true], up: [0, 1, 0], shape: (a) => 1 / Math.max(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 1e-6) ** 0.2 }) // prettier-ignore
        return s.warp((x, yy, z) => [x * 0.86, yy + up(x), z]).fill(c)
      }
      const parts = [slab(0.008, 0.009 * b, 1, ink('#d59b52'), 0.012), slab(0.0135, 0.006 * b, 0.9, ink('#f7c33f'), 0.028)]
      const x = W * 0.86
      parts.push(tube([[-x, 0.012 + up(x), 0.012], [-x * 0.4, 0.011 + up(x * 0.4), 0.006], [0, 0.0125, 0.004], [x * 0.4, 0.011 + up(x * 0.4), 0.006], [x, 0.012 + up(x), 0.012]], 0.0115 * b, { seg: 9, steps: 2, round: [0.009, 0.009] }).fill(BREAD)) // prettier-ignore
      for (const [u, z] of [[-0.42, 0.055], [0.4, 0.062], [-0.02, 0.092], [-0.24, 0.11], [0.2, 0.122]] as const) parts.push(blob(0.0135 * b, 1).fill(o.style ? ink('#3a3140') : ink('#cf3324')).place([u * W * (1 - (z * b) / L) * 1.5, 0.0165 + up(u * W * (1 - (z * b) / L) * 1.5), z * b], [0, 0, 0.55 * Math.sign(u)], [1, 0.32, 1])) // prettier-ignore
      return { parts, grip: { at: [0, 0.014, 0.016 * b], along: [0, 0, 1], out: [0, 1, 0] }, mouth: { at: [0, 0.012, L * 0.97], along: [0, 0, 1] } }
    },
  ],
  knife: [
    'סכין מטבח',
    ['עץ', 'שחור'],
    (o) => {
      // (in the fist, its blade on from the thumb, the edge down)
      const L = 0.19 * o.big
      const c = o.style ? ([0.14, 0.14, 0.16] as V3) : o.wood
      const handle = tube([[0, 0.034, -0.1], [0, 0.037, -0.05], [0, 0.035, 0.012]], [0.0125, 0.0115, 0.0105], { seg: 9, steps: 2, round: [0.007, 0.004] }).fill(c) // prettier-ignore
      const blade = sheet([[0.004, 0.044], [0.004, 0.004], [L * 0.5, 0], [L * 0.86, 0.01], [L, 0.034], [L * 0.6, 0.044]], 0.0028, STEEL).place([0, 0, 0], [0, -Math.PI / 2, 0]) // prettier-ignore
      return { parts: [handle], metal: [blade], grip: { at: [0, 0.037, -0.045], along: [0, 0, 1], out: [0, -1, 0] }, hangs: true }
    },
  ],
  board: [
    'קרש חיתוך',
    ['מלפפון', 'גזר'],
    (o) => {
      // (the hand on it holds the vegetable: what is cut already lies on the other side)
      const b = o.big
      const skin = o.style ? ink('#ea7a24') : ink('#3f8a3c')
      const flesh = o.style ? ink('#f6a04a') : ink('#d6eeb0')
      const [t, r] = [0.018, 0.021 * b]
      const plank = box(0.36 * b, t, 0.22 * b, mixC(o.wood, [1, 0.9, 0.7], 0.25), 9)
      const root = tube([[0.012 * b, t + r * 0.92, 0], [0.09 * b, t + r * 0.94, 0], [0.155 * b, t + r * 0.8, 0]], [r, r, r * 0.72], { seg: 12, steps: 2, caps: [true, false], round: [0, 0.012] }) // prettier-ignore
      root.paint((x) => (x < 0.0125 * b ? flesh : skin))
      const parts = [plank, root]
      for (let k = 0; k < 7; k++) {
        const s = spin([[0, 0], [r * 0.96, 0], [r, 0.0035], [r * 0.96, 0.007], [0, 0.007]], 12).paint((x, _y, z) => (Math.hypot(x, z) > r * 0.9 ? skin : flesh)) // prettier-ignore
        parts.push(s.place([(-0.03 - 0.021 * k) * b, t - 0.0005 + (k % 2) * 0.004, 0.024 * Math.sin(k * 2.4) * b], [k % 2 ? 0.12 : 0, 0, k % 2 ? 0.2 : 0]))
      }
      return { parts, grip: { at: [0.105 * b, t + r * 1.9, 0], along: [-1, 0, 0], out: [0, -1, 0], palm: true }, hangs: true }
    },
  ],
  salt: [
    'קערית מלח',
    ['חרס', 'עץ'],
    (o, d) => {
      const r = 0.042 * o.big
      const c = o.style ? o.wood : o.main
      const parts = [
        pot([[r * 0.55, 0], [r * 0.6, r * 0.12], [r * 0.95, r * 0.6], [r, r]], 0.005, c, mixC(c, [1, 1, 1], 0.5), 16), // prettier-ignore
        spin([[0, r * 0.4], [r * 0.6, r * 0.42], [r * 0.9, r * 0.82], [r * 0.45, r * 1.12], [0, r * 1.25]], 14, { lift: (i) => (i === 3 ? d.in(0, 0.002) : 0) }).fill([0.97, 0.97, 0.96]), // prettier-ignore
      ]
      return { parts, grip: { at: [0, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  'salt-fall': [
    'קמצוץ מלח',
    ['דק', 'גס'],
    (o) => {
      // (what falls from between the fingers: grains, more of them near the hand and wider apart below)
      const [L, b] = [0.42 * o.big, o.big]
      const at = Array.from({ length: 34 }, (_, k): V3 => {
        const u = (k / 33) ** 1.3
        const [a, r] = [k * 2.4, (0.004 + 0.022 * u) * b]
        return [Math.cos(a) * r, -L * u, Math.sin(a) * r]
      })
      const parts = at.map((p) => blob((o.style ? 0.0062 : 0.005) * b, 0).fill([1, 1, 1]).place(p)) // prettier-ignore
      // (a hair through them all makes them one thing; too thin to be seen)
      parts.push(tube(at, 0.0006 * b, { seg: 3, steps: 1 }).fill([1, 1, 1]))
      return { parts, grip: { at: [0, 0.004, 0], along: [1, 0, 0], out: [0, -1, 0], palm: true }, hangs: true }
    },
  ],
  bottle: [
    'בקבוק מים',
    ['ספורט', 'שקוף'],
    (o) => {
      const b = o.big
      const [r, h] = [0.034 * b, 0.2 * b]
      const c: V3 = o.style ? [0.62, 0.84, 0.93] : o.main
      const parts = [
        spin([[0, 0], [r * 0.9, 0], [r, 0.008], [r, h * 0.3], [r * 0.86, h * 0.42], [r * 0.86, h * 0.56], [r, h * 0.66], [r * 0.97, h * 0.74], [r * 0.5, h * 0.86], [r * 0.42, h * 0.9], [0, h * 0.9]], 18).fill(c), // prettier-ignore
        spin([[0, h * 0.87], [r * 0.52, h * 0.87], [r * 0.52, h * 0.94], [r * 0.3, h * 0.955], [r * 0.28, h], [0, h]], 14).fill(o.style ? ink('#2f6f8f') : [0.96, 0.96, 0.94]), // prettier-ignore
      ]
      return { parts, grip: { at: [0, h * 0.49, 0], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, h, 0], along: [0, 1, 0] } }
    },
  ],
}
