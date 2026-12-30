import { blob, spin, tube, type Shape, type V3 } from '../../../src/lib/sculpt'
import { at, box, BRASS, dark, EDGE, ink, mixC, page, pole, STEEL, type Tool } from './kit'

// What one has in the hands at home, for the joy of it: to sing into, to drum on, to blow, to read the news, to knit.

const PAPER = ink('#ece6d6')
const PRINT = ink('#56534e')
/** Printed paper: a heading, a picture, and lines in columns (`u` across and `v` up, 0 to 1). */
const printed = (u: number, v: number, picture: V3): V3 => {
  if (u < 0.05 || u > 0.95 || v < 0.05 || v > 0.95) return PAPER
  if (v > 0.84) return u > 0.14 && u < 0.86 ? ink('#2b2a28') : PAPER
  if (v > 0.44 && v < 0.76 && u > 0.1 && u < 0.42) return picture
  if (Math.abs(((u * 4) % 1) - 0.5) > 0.4) return PAPER
  return Math.round(v * 18) % 2 ? PRINT : PAPER
}
/** A knitting needle up from its knob to its point. */
const needle = (long: number, c: V3): Shape[] => [
  pole(0, long - 0.03, 0.0068, c, { swell: 0 }),
  tube([[0, long - 0.034, 0], [0, long, 0]], [0.007, 0.0014], { seg: 8, steps: 1, round: [0.001, 0.001] }).fill(c), // prettier-ignore
  blob(0.016, 2).fill(dark(c, 0.75)).place([0, 0.004, 0]),
]

export const HOME_PACK: Record<string, Tool> = {
  mic: [
    'מיקרופון',
    ['כהה', 'צבעוני'],
    (o) => {
      // (its head over the fist; a little larger than life, or on a phone it is an ice cream)
      const b = o.big * 1.15
      const skin: V3 = o.style ? o.main : [0.1, 0.1, 0.12]
      const y = 0.2 * b
      const net = blob(0.031 * b, 3)
        .fill([0.62, 0.64, 0.68])
        .shade((x, q, z) => (Math.sin(x * 900) * Math.sin(z * 900) * Math.sin(q * 900) > 0 ? 0.7 : 1.05))
      return {
        parts: [
          tube([[0, 0, 0], [0, 0.11 * b, 0], [0, 0.167 * b, 0]], [0.0125 * b, 0.0165 * b, 0.022 * b], { seg: 14, steps: 2, round: [0.004, 0.003] }).fill(skin), // prettier-ignore
          box(0.008 * b, 0.02 * b, 0.006 * b, o.style ? EDGE : ink('#d23c34')).place([0, 0.12 * b, 0.0165 * b]),
        ],
        metal: [net.place([0, y, 0]), tube([[0, y - 0.005 * b, 0], [0, y + 0.005 * b, 0]], 0.033 * b, { seg: 16, steps: 1, caps: [true, true] }).fill(o.style ? BRASS : STEEL)], // prettier-ignore
        grip: at(0.06 * b),
        // (sung into from two fingers off, not bitten)
        mouth: { at: [0, y + 0.031 * b + 0.032, 0], along: [0, 1, 0] },
      }
    },
  ],
  darbuka: [
    'תוף דרבוקה',
    ['פסים', 'משובץ'],
    (o) => {
      // it lies along the lap, its skin ahead: the hand lies on its rim, and it looks where the fingers of that hand point
      const b = o.big
      const [R, long] = [0.14 * b, 0.38 * b]
      const band = o.style ? mixC(o.main, [1, 0.95, 0.85], 0.75) : BRASS
      const body = spin([[0, 0], [0.086 * b, 0], [0.08 * b, 0.02 * b], [0.052 * b, 0.12 * b], [0.056 * b, 0.17 * b], [0.13 * b, 0.28 * b], [R, 0.32 * b], [R, long], [0, long]], 24) // prettier-ignore
      body.paint((x, y, z) => {
        const a = Math.atan2(z, x)
        if (y < 0.022 * b || y > 0.32 * b) return band
        if (y > 0.2 * b) return Math.sin(a * 6) * (o.style ? Math.sin(y * 70) : 1) > 0 ? band : o.main
        return dark(o.main, 0.85)
      })
      const skin = tube([[0, long - 0.004, 0], [0, long + 0.004, 0]], R * 0.93, { seg: 24, steps: 1, round: [0.001, 0.003] }).fill(ink('#f3ecda')) // prettier-ignore
      const lie = (s: Shape) => s.place([0, 0, 0], [Math.PI / 2, 0, 0])
      return { parts: [lie(body), lie(skin)], hangs: true, grip: { at: [0, R, long - 0.045 * b], along: [1, 0, 0], out: [0, 0, 1] } }
    },
  ],
  flute: [
    'חליל צד',
    ['כסף', 'עץ'],
    (o) => {
      // up along it to the end that is blown: over a hole in its side, so whichever side of it is at the lips will do
      const r = 0.0125
      const long = 0.6 * o.big
      const lips = long - 0.085 * o.big
      const skin: V3 = o.style ? o.wood : [0.8, 0.82, 0.86]
      const ring = (y: number, w = 0.012) => tube([[0, y, 0], [0, y + w, 0]], r * 1.28, { seg: 12, steps: 1, round: [0.002, 0.002] }).fill(o.style ? BRASS : STEEL) // prettier-ignore
      const metal = [ring(0), ring(long - 0.012), ring(lips - 0.075 * o.big), ring(long * 0.27)]
      for (let k = 0; k < 7; k++) {
        const y = long * (0.32 + 0.062 * k)
        metal.push(tube([[0, y, 0], [0, y, r + 0.005]], 0.0085, { seg: 10, steps: 1, round: [0.001, 0.002] }).fill(o.style ? BRASS : EDGE)) // prettier-ignore
      }
      return {
        parts: [tube([[0, 0.002, 0], [0, long - 0.002, 0]], r, { seg: 12, steps: 1, caps: [true, true] }).fill(skin)], // prettier-ignore
        metal,
        thick: r * 2,
        grip: at(long * 0.2),
        mouth: { at: [0, lips, 0], along: [0, 0, -1], rim: r },
      }
    },
  ],
  newspaper: [
    'עיתון',
    ['יומי', 'סוף שבוע'],
    (o) => {
      // open from hand to hand, each at an edge of it; both its sides are printed, so either hand may be the first
      const [w, h] = [0.66 * o.big, 0.44 * o.big]
      const picture = mixC(o.main, [0.75, 0.75, 0.72], o.style ? 0.15 : 0.45)
      const leaf = page(w, h, 0.003, PAPER, 24, 18)
      leaf.paint((x, y) => {
        const u = (x / w + 0.5) * 2
        return Math.abs(u - 1) < 0.04 ? mixC(PAPER, PRINT, 0.35) : printed(u % 1, y / h, picture)
      })
      // (its fold a little back from the hands)
      leaf.warp((x, y, z) => [x, y, z + 0.16 * (Math.abs(x) - w / 2) + 0.004 * Math.sin(y * 22)])
      leaf.place([0, 0, w / 2], [0, -Math.PI / 2, 0])
      const y = h * 0.46
      return { parts: [leaf], grip: { at: [0, y, 0.022], along: [0, 1, 0], out: [0, 0, 1] }, second: { at: [0, y, w - 0.022], along: [0, 1, 0], out: [0, 0, -1] } }
    },
  ],
  leaf: [
    'דף של עיתון',
    ['יומי', 'סוף שבוע'],
    (o) => {
      // the one leaf that is turned: from the hand on to the fold
      const [w, h] = [0.25 * o.big, 0.41 * o.big]
      const s = page(w, h, 0.0025, PAPER, 10, 18)
      s.paint((x, y) => printed(x / w + 0.5, y / h, mixC(o.main, [0.75, 0.75, 0.72], 0.4)))
      s.warp((x, y, z) => [x, y, z + 1.2 * (x / w) ** 2 * w * 0.12])
      s.place([0, 0, w / 2], [0, -Math.PI / 2, 0])
      return { parts: [s], grip: { at: [0, h * 0.46, 0.015], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  crossword: [
    'תשבץ',
    ['עיתון מקופל', 'חוברת'],
    (o) => {
      // it stands aslant on a hand, the squares on both its sides (the page is folded): whoever looks on sees them too
      const [w, h] = [0.24 * o.big, 0.27 * o.big]
      const q = (w * 0.84) / 7
      const flat = (a: number, b: number, d: number, c: V3, x: number, z: number, y: number) => box(a, d, b, c, 12).place([x, y, z])
      const parts = [flat(w, h, 0.007, dark(PAPER, o.style ? 0.7 : 0.86), 0, 0, 0), flat(w * 0.97, h * 0.97, 0.013, PAPER, 0, 0, -0.003)]
      for (let k = 1; k < 7; k++) {
        const e = (k - 3.5) * q
        parts.push(flat(0.0024, 7 * q, 0.0156, PRINT, e, 0, -0.0043), flat(7 * q, 0.0024, 0.0156, PRINT, 0, e, -0.0043))
      }
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 3 + j * 5 + i * j) % 7 < 2) parts.push(flat(q * 0.98, q * 0.98, 0.016, [0.12, 0.12, 0.13], (i - 3) * q, (j - 3) * q, -0.0045))
      for (const s of parts) s.place([0, 0, 0], [-0.95, 0, 0])
      return { parts, hangs: true, grip: { at: [0, -0.33 * h, -0.24 * h], along: [1, 0, 0], out: [0, 0, 1] } }
    },
  ],
  needle: ['מסרגה', ['עץ', 'צבעונית'], (o) => ({ parts: needle(0.36 * o.big, o.style ? o.main : o.wood), thick: 0.0136, grip: at(0.13 * o.big) })],
  knitting: [
    'סריגה',
    ['פסים', 'פס רחב'],
    (o) => {
      // a needle out by the thumb and a little up, and off it hangs what is knitted so far, its ball of wool beside it
      const b = o.big
      const up = 0.8
      const wood = o.style ? mixC(o.main, [1, 1, 1], 0.5) : o.wood
      const second = mixC(o.main, [1, 0.94, 0.82], 0.72)
      const [n, m] = [10, 11]
      const [wide, long] = [0.13 * b, 0.2 * b]
      const wool: V3 = [0.0, -0.17 * b, -0.075 * b]
      const cloth = page(wide, long, 0.012, o.main, 2 * n, 2 * m)
      cloth.paint((_x, y) => ((o.style ? Math.abs(y / long - 0.45) < 0.2 : Math.floor((y / long) * 8) % 2) ? second : o.main))
      cloth.shade((x, y) => 0.8 + 0.24 * Math.cos((x / wide) * Math.PI * n) * (0.6 + 0.4 * Math.cos((y / long) * Math.PI * m)))
      // (its top goes up with the needle, its end curls)
      cloth.warp((x, y, z) => [x, y - long + (y / long) * (0.085 * b + x) * up, z + 0.014 * Math.sin(y * 24) * (1 - y / long)])
      cloth.place([0, 0, 0.085 * b], [0, -Math.PI / 2, 0])
      return {
        parts: [...needle(0.36 * b, wood).map((s) => s.place([0, 0, 0], [Math.PI / 2 - Math.atan(up), 0, 0]).place([0, -0.12 * b * up, -0.12 * b])), cloth, tube([[0, 0, 0], [0.01, -0.07 * b, -0.05 * b], wool], 0.0028, { seg: 5, steps: 3 }).fill(o.main), blob(0.056 * b, 3, (x, y, z) => 0.05 * Math.sin((x + y * 0.7 + z * 0.4) * 22)).fill(o.main).place(wool)], // prettier-ignore
        hangs: true,
        thick: 0.0136,
        grip: { at: [0, 0, 0], along: [0, 0, 1], out: [0, 1, 0] },
      }
    },
  ],
}
