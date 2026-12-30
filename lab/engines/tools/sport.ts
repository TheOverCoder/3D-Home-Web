import { tube, type V3 } from '../../../src/lib/sculpt'
import { at, dark, ink, mixC, pole, STEEL, type Tool } from './kit'

// What one has in the hands to move for the joy of it.

/** How far under the hands a skipping rope goes, and how far apart they have it (metres). */
const [DEEP, WIDE] = [1, 0.72]
export const SPORT: Record<string, Tool> = {
  dumbbell: [
    'משקולת',
    ['ברזל', 'צבעונית'],
    (o) => {
      // (up along its bar, as the fist has it; the heads have six sides, so it does not roll)
      const [bar, r, h] = [0.128, 0.06 * o.big, 0.075 * o.big]
      const skin: V3 = o.style ? o.main : [0.2, 0.21, 0.23]
      const parts = [0, h + bar].flatMap((y) => [
        tube([[0, y, 0], [0, y + h, 0]], r, { seg: 6, steps: 1, round: [0.008, 0.008] }).fill(skin), // prettier-ignore
        tube([[0, y - 0.002, 0], [0, y + h + 0.002, 0]], r * 0.55, { seg: 12, steps: 1, caps: [true, true] }).fill(o.style ? mixC(skin, [1, 1, 1], 0.45) : dark(skin, 1.7)), // prettier-ignore
      ])
      return { parts, metal: [pole(h - 0.004, h + bar + 0.004, 0.014, STEEL, { swell: 0 })], grip: at(h + bar / 2) }
    },
  ],
  'skipping-rope': [
    'חבל קפיצה',
    ['חלק', 'חרוזים'],
    (o) => {
      // it hangs from two hands in one wide bow, flat at the bottom: there two feet go over it
      const n = 44
      const end = WIDE / 2 + 0.055
      const line = Array.from({ length: n + 1 }, (_, k): V3 => {
        const a = (k / n) * Math.PI
        const [c, s] = [Math.cos(a), Math.sin(a)]
        return [end * Math.sign(c) * Math.abs(c) ** 0.7, DEEP * (1 - s ** 0.62), 0]
      })
      const parts = [tube(line, 0.012, { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(o.style ? mixC(o.main, [1, 1, 1], 0.55) : o.main)]
      if (o.style) for (let k = 3; k < n - 2; k += 2) parts.push(tube([line[k], line[k + 1]], 0.017, { seg: 6, steps: 1, round: [0.003, 0.003] }).fill(k % 4 === 1 ? o.main : ink('#f3ead6')))
      // (the handles lie across, out of the fists by the thumbs)
      for (const s of [-1, 1]) parts.push(tube([[s * (WIDE / 2 - 0.06), DEEP, 0], [s * (WIDE / 2 + 0.075), DEEP, 0]], [0.012, 0.0125], { seg: 8, steps: 1, round: [0.006, 0.006] }).fill(o.wood)) // prettier-ignore
      return { parts, both: WIDE, grip: { at: [0, DEEP, 0], along: [0, 1, 0], out: [0, 0, 1] }, hangs: true }
    },
  ],
}
