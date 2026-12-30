import { blob, loft, type Shape, type V3 } from '../../../src/lib/sculpt'
import { at, box, dark, ink, mixC, type Tool } from './kit'

// What is heavy: a log, a big stone, and a bench that two carry by its ends. How heavy for whom is src/life/load.ts's.

/** how long the bench is (metres, at its usual size): whoever carries one end of it stands so far from the other */
export const BENCH = 1.25
export const HEAVY: Record<string, Tool> = {
  log: [
    'בול עץ',
    ['אלון', 'לבנה'],
    (o) => {
      const [l, r] = [0.56 * o.big, 0.105 * o.big]
      const bark = o.style ? ink('#e4e0d4') : dark(o.wood, 0.42)
      const pale = mixC(ink('#e2c592'), o.wood, 0.25)
      // lying on its side, from hand to hand; a little thicker at one end, as a trunk is
      const s = loft([-1, -0.5, 0, 0.5, 1].map((k) => ({ c: [(k * l) / 2, r, 0] as V3, rx: r * (1 + 0.05 * k), ry: r * (1 + 0.05 * k) })), { seg: 14, steps: 4, up: [0, 1, 0], caps: [true, true] }) // prettier-ignore
        .displace((x, y, z) => (Math.abs(x) < l / 2 - 0.004 ? 0.006 * Math.sin(x * 37 + Math.atan2(y - r, z) * 5) : 0))
        .paint((x, y, z) => {
          const far = Math.hypot(y - r, z) / r
          // (the cut ends: rings of the years; the bark: cracks along it, and a birch's dark marks across)
          if (Math.abs(x) > l / 2 - 0.004 && far < 0.9) return mixC(pale, dark(pale, 0.8), 0.5 + 0.5 * Math.sin(far * 21))
          const a = Math.atan2(y - r, z)
          if (o.style) return Math.sin(x * 43 + Math.sin(a * 3) * 2) > 0.86 ? ink('#3b3833') : bark
          return mixC(bark, dark(bark, 0.7), 0.5 + 0.5 * Math.sin(a * 9 + Math.sin(x * 30) * 1.5))
        })
      return { parts: [s], both: l * 0.72, grip: at(r * 0.45) }
    },
  ],
  stone: [
    'אבן גדולה',
    ['אפורה', 'אבן חול'],
    (o) => {
      const r = 0.18 * o.big
      const c = o.style ? ink('#c2a878') : ink('#8d8f8c')
      // a field stone: lumpy, flat underneath, wider than it is high
      const s = blob(r, 2, (x, y, z) => 1 + 0.09 * Math.sin(x * 4.3 + 1) * Math.sin(z * 5.1) + 0.07 * Math.sin(y * 6.7 + x * 3) + 0.04 * Math.sin(z * 11 + y * 9))
        .warp((x, y, z) => [x, Math.max(y, -r * 0.62) * 0.72 + r * 0.45, z * 0.82])
        .paint((x, y, z) => mixC(c, dark(c, 0.72), 0.5 + 0.5 * Math.sin(x * 23 + y * 31) * Math.sin(z * 27 + y * 17)))
      // (moss where it lay in the shade; a sandstone's layers)
      if (o.style) s.shade((_x, y) => 0.9 + 0.12 * Math.sin(y * 160))
      else s.blend(ink('#6f8250'), (x, y, z) => (y > r * 0.5 ? 0.55 * Math.max(0, Math.sin(x * 14 + 2) * Math.sin(z * 12)) : 0))
      return { parts: [s], both: r * 1.78, grip: at(r * 0.22) }
    },
  ],
  bench: [
    'ספסל',
    ['קרשים', 'צבוע'],
    (o) => {
      const [l, h, d] = [BENCH * o.big, 0.44 * o.big, 0.3 * o.big]
      const c = o.style ? o.main : o.wood
      const parts: Shape[] = []
      // two boards for a seat, a leg board near each end, a rail between them: what a hand takes is the seat's end
      for (const s of [-1, 1]) {
        parts.push(box(l, 0.034, d / 2 - 0.006, c, 12).place([0, h - 0.034, (s * d) / 4]).shade((x) => 0.93 + 0.08 * Math.sin(x * 55 + s))) // prettier-ignore
        parts.push(box(0.036, h - 0.03, d * 0.9, dark(c, 0.86), 14).place([s * (l / 2 - 0.16), 0, 0]))
        parts.push(box(0.05, 0.03, d, dark(c, 0.8), 14).place([s * (l / 2 - 0.16), h - 0.062, 0]))
      }
      parts.push(box(l - 0.3, 0.07, 0.024, dark(c, 0.8), 14).place([0, h * 0.42, 0]))
      return { parts, both: 0.62, grip: at(h - 0.02), ends: l }
    },
  ],
}
