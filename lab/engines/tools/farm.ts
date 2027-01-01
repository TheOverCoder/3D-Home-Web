import { blob, loft, Shape, spin, squircle, tube, type V3 } from '../../../src/lib/sculpt'
import { at, bail, box, BRASS, dark, EDGE, HANG, ink, IRON, mixC, pole, pot, sheet, socket, STEEL, type Grip, type Tool, walls } from './kit'

// Tools of the farm: for the ground, the wood, the animals, and what things are carried in.

export const FARM: Record<string, Tool> = {
  hoe: [
    'מעדר',
    ['ישר', 'לב'],
    (o) => {
      const L = 1.18 * o.long
      const w = 0.075 * o.big
      const blade = sheet([[-w, 0], [w, 0], [w * 0.82, 0.12], [w * 0.3, 0.15], [-w * 0.3, 0.15], [-w * 0.82, 0.12]], 0.005, STEEL).blend(EDGE, (_x, y) => 1 - y / 0.03).place([0, 0, 0.16], [-0.32, 0, 0]) // prettier-ignore
      // (a heart: for furrows)
      const heart = sheet([[0, 0], [w * 0.75, 0.06], [w * 0.95, 0.115], [w * 0.5, 0.15], [-w * 0.5, 0.15], [-w * 0.95, 0.115], [-w * 0.75, 0.06]], 0.005, STEEL).blend(EDGE, (_x, y) => 1 - y / 0.05).place([0, 0, 0.16], [-0.32, 0, 0]) // prettier-ignore
      const neck = tube([[0, 0.13, 0.115], [0, 0.17, 0.06], [0, 0.15, 0.015], [0, 0.1, 0]], [0.009, 0.01, 0.012, 0.014], { seg: 7, steps: 2, round: [0.004, 0.004] }).fill(IRON) // prettier-ignore
      return { parts: [pole(0.1, L, 0.0155, o.wood)], metal: [o.style ? heart : blade, neck], grip: at(L * 0.74), second: at(L * 0.42) }
    },
  ],
  spade: [
    'את חפירה',
    ['מחודד', 'ישר'],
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
    ['שיניים', 'עלים'],
    (o) => {
      const L = 1.3 * o.long
      if (o.style) {
        // for leaves: thin tines that open like a fan
        const metal: Shape[] = [socket(0.33, 0.47, 0.012, 0.0205)]
        const m = 11
        for (let k = 0; k < m; k++) {
          const a = ((k / (m - 1)) * 2 - 1) * 0.62
          const [x, y] = [Math.sin(a) * 0.36 * o.big, 0.35 - Math.cos(a) * 0.32]
          metal.push(tube([[a * 0.012, 0.35, 0], [x * 0.9, y + 0.035, 0.004], [x, y, 0.05]], [0.005, 0.0042, 0.0025], { seg: 5, steps: 2, round: [0.002, 0.002] }).fill(o.main)) // prettier-ignore
        }
        const a = Array.from({ length: 9 }, (_, k): V3 => [Math.sin((k / 4 - 1) * 0.6) * 0.2 * o.big, 0.35 - Math.cos((k / 4 - 1) * 0.6) * 0.178, 0.002])
        metal.push(tube(a, 0.0045, { seg: 5, steps: 1, round: [0.002, 0.002] }).fill(o.main))
        return { parts: [pole(0.38, L, 0.0155, o.wood)], metal, grip: at(L * 0.76), second: at(L * 0.44) }
      }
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
    ['שלוש שיניים', 'ארבע שיניים'],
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
    ['קש', 'מברשת'],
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
    ['להב אחד', 'שני להבים'],
    (o) => {
      const L = 0.66 * o.long
      const h = 0.075 * o.big
      const head = sheet([[-0.035, -h * 0.5], [0.03, -h * 0.42], [0.125 * o.big, -h * 0.95], [0.138 * o.big, 0], [0.125 * o.big, h * 0.8], [0.03, h * 0.42], [-0.035, h * 0.45]], 0.026, IRON).warp((x, y, z) => [x, y, z * (x > 0.03 ? Math.max(0.12, 1 - (x - 0.03) * 9) : 1)]).blend(EDGE, (x) => (x - 0.09 * o.big) * 40) // prettier-ignore
      const two = sheet([[-0.128 * o.big, -h * 0.9], [-0.03, -h * 0.4], [0.03, -h * 0.4], [0.128 * o.big, -h * 0.9], [0.142 * o.big, 0], [0.128 * o.big, h * 0.9], [0.03, h * 0.4], [-0.03, h * 0.4], [-0.128 * o.big, h * 0.9], [-0.142 * o.big, 0]], 0.024, IRON).warp((x, y, z) => [x, y, z * (Math.abs(x) > 0.032 ? Math.max(0.12, 1 - (Math.abs(x) - 0.032) * 9) : 1)]).blend(EDGE, (x) => (Math.abs(x) - 0.095 * o.big) * 40) // prettier-ignore
      return {
        parts: [pole(0.02, L, 0.0165, o.wood, { bend: 0.012, swell: 0.12 })],
        metal: [(o.style ? two : head).place([0, L - 0.055, 0], [0, -Math.PI / 2, 0])],
        grip: at(L * 0.22),
        second: at(L * 0.6),
      }
    },
  ],
  hammer: [
    'פטיש',
    ['מתכת', 'עץ'],
    (o) => {
      const L = 0.31 * o.long
      const y = L - 0.012
      const head = tube([[0, y, 0.062], [0, y, 0.045], [0, y, 0.02], [0, y, -0.02], [0, y + 0.002, -0.05], [0, y - 0.012, -0.085]], [0.0165, 0.0165, 0.0125, 0.0145, 0.011, 0.004], { seg: 10, steps: 2, round: [0.004, 0.002] }).fill(STEEL) // prettier-ignore
      // (a mallet: all of wood)
      if (o.style) return { parts: [pole(0, L - 0.01, 0.0135, o.wood), tube([[0, y - 0.02, -0.062], [0, y - 0.02, 0.062]], 0.036 * o.big, { seg: 12, steps: 1, round: [0.008, 0.008] }).fill(dark(o.wood, 0.85)).blend(o.main, (_x, _y, z) => (Math.abs(Math.abs(z) - 0.042) < 0.012 ? 0.9 : 0))], grip: at(L * 0.28) } // prettier-ignore
      return { parts: [pole(0, L, 0.0135, o.wood).paint((_x, yy) => (yy < L * 0.42 ? o.main : null))], metal: [head], grip: at(L * 0.28) }
    },
  ],
  saw: [
    'מסור',
    ['רחב', 'קשת'],
    (o) => {
      const L = 0.46 * o.long
      // (held by the bar at its back: the thumb up, the knuckles to where it goes)
      const grip: Grip = { at: [-0.006, 0.006, 0], along: [1, 0, 0], out: [0, 1, 0] }
      const teeth = (x: number, from: number): [number, number][] => Array.from({ length: 23 }, (_, k): [number, number] => [x - (k % 2 ? 0.0065 : 0), from + (L * k) / 22])
      if (o.style) {
        // a bow, and the blade that it pulls straight
        const [a, b] = [0.1, 0.1 + L]
        const blade = sheet([[-0.03, a], ...teeth(-0.045, a), [-0.03, b]], 0.0035, EDGE)
        const bow = tube([[-0.036, a - 0.006, 0], [0.05, a, 0], [0.105, a + 0.08, 0], [0.12, a + L * 0.5, 0], [0.105, b - 0.06, 0], [0.04, b, 0], [-0.038, b - 0.004, 0]], 0.0085, { seg: 7, steps: 3, round: [0.005, 0.005] }).fill(o.main) // prettier-ignore
        const back = tube([[0.045, a + 0.004, 0], [0.045, 0.035, 0], [0.02, 0.004, 0], [-0.034, 0.012, 0], [-0.042, 0.05, 0], [-0.038, a, 0]], [0.011, 0.012, 0.0145, 0.013, 0.011, 0.01], { seg: 8, steps: 3, round: [0.006, 0.006] }).fill(o.wood) // prettier-ignore
        return { parts: [back, bow], metal: [blade], grip }
      }
      const blade = sheet([[0.055, 0.115], ...teeth(-0.045, 0.12), [0.0, 0.12 + L]], 0.0035, EDGE)
      const handle = tube([[0.045, 0.13, 0], [0.05, 0.05, 0], [0.02, 0, 0], [-0.035, 0.015, 0], [-0.045, 0.075, 0], [-0.035, 0.13, 0]], [0.012, 0.0165, 0.014, 0.012, 0.012, 0.012], { seg: 8, steps: 3, round: [0.008, 0.008] }).fill(o.wood) // prettier-ignore
      return { parts: [handle, box(0.1, 0.04, 0.02, o.wood).place([0.005, 0.105, 0])], metal: [blade], grip }
    },
  ],
  can: [
    'משפך',
    ['ראש פיזור', 'צינור דק'],
    (o) => {
      const [r, h] = [0.1 * o.big, 0.21 * o.big]
      const body = pot([[r * 0.98, 0], [r, 0.02], [r * 0.96, h * 0.7], [r * 0.84, h]], 0.006, o.main, dark(o.main, 0.3)) // prettier-ignore
      const spout = tube([[0, 0.05, r * 0.8], [0, 0.08, r + 0.05], [0, h * 0.8, r + 0.14], [0, h + 0.045, r + 0.215]], [0.023, 0.019, 0.0135, 0.0125], { seg: 9, steps: 3, round: [0.004, 0.004] }).fill(o.main) // prettier-ignore
      const rose = loft([{ c: [0, h + 0.035, r + 0.2], rx: 0.013, ry: 0.013 }, { c: [0, h + 0.064, r + 0.247], rx: 0.036, ry: 0.036 }], { seg: 12, steps: 1, caps: [true, true] }).fill(BRASS) // prettier-ignore
      const arch = tube([[0, h * 0.25, -r * 0.93], [0, h * 0.55, -r - 0.06], [0, h + 0.05, -r * 0.65], [0, h + 0.085, 0], [0, h + 0.02, r * 0.78]], 0.0088, { seg: 7, steps: 4, round: [0.004, 0.004] }).fill(dark(o.main, 0.8)) // prettier-ignore
      if (o.style) {
        // for the house: a narrow neck, a long thin spout
        const tall = pot([[r * 0.8, 0], [r * 0.95, 0.02], [r * 0.9, h * 0.55], [r * 0.5, h * 0.92], [r * 0.54, h]], 0.006, o.main, dark(o.main, 0.3)) // prettier-ignore
        const thin = tube([[0, 0.03, r * 0.8], [0, 0.05, r + 0.04], [0, h * 0.7, r + 0.1], [0, h + 0.05, r + 0.18], [0, h + 0.04, r + 0.225]], [0.014, 0.011, 0.0085, 0.0075, 0.007], { seg: 8, steps: 3, round: [0.004, 0.003] }).fill(o.main) // prettier-ignore
        const ear = tube([[0, h * 0.2, -r * 0.88], [0, h * 0.4, -r - 0.07], [0, h * 0.95, -r - 0.05], [0, h + 0.06, -r * 0.4], [0, h * 0.94, 0.0 - r * 0.46]], 0.0085, { seg: 7, steps: 4, round: [0.004, 0.004] }).fill(BRASS) // prettier-ignore
        return { parts: [tall, thin, ear], grip: { at: [0, h * 0.7, -r - 0.066], along: [0, 0.94, 0.34], out: [0, 0.34, -0.94] }, hangs: true }
      }
      return { parts: [body, spout, rose, arch], grip: { at: [0, h + 0.082, -0.01], along: [0, 0, 1], out: [0, -1, 0] }, hangs: true }
    },
  ],
  bucket: [
    'דלי',
    ['עץ', 'פח'],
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
    ['קלוע', 'תיבת עץ'],
    (o) => {
      const [r, h] = [0.165 * o.big, 0.15 * o.big]
      if (o.style) {
        // a trug: slats, two ends and a wooden hoop
        const [a, b] = [r * 1.25, r * 0.85]
        const parts: Shape[] = []
        for (let k = 0; k < 7; k++) {
          const t = ((k / 6) * 2 - 1) * 1.25
          parts.push(box(2 * a, 0.008, b * 0.42, mixC(o.wood, [1, 0.95, 0.85], k % 2 ? 0.12 : 0), 9).place([0, h * 0.62 - Math.cos(t) * h * 0.6 + 0.012, Math.sin(t) * b * 0.96], [-t, 0, 0])) // prettier-ignore
        }
        for (const s of [-1, 1]) parts.push(sheet(Array.from({ length: 13 }, (_, k): [number, number] => [Math.sin((k / 12) * 2.7 - 1.35) * b * 1.06, h * 0.62 - Math.cos((k / 12) * 2.7 - 1.35) * h * 0.66 + 0.012]), 0.013, dark(o.wood, 0.85)).place([s * a * 0.97, 0, 0], [0, Math.PI / 2, 0])) // prettier-ignore
        parts.push(tube(Array.from({ length: 11 }, (_, k): V3 => [0, h * 0.4 + Math.sin((k / 10) * Math.PI) ** 0.7 * h * 1.5, -Math.cos((k / 10) * Math.PI) * b * 0.98]), 0.0095, { seg: 7, steps: 1, round: [0.004, 0.004] }).fill(o.main)) // prettier-ignore
        return { parts, grip: { at: [0, h * 1.9, 0], along: [0, 0, 1], out: [0, -1, 0] }, hangs: true }
      }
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
    ['עץ', 'קרטון'],
    (o) => {
      const [w, h, d] = [0.42 * o.big, 0.2 * o.big, 0.29 * o.big]
      if (o.style) {
        // of cardboard: closed, taped, a label on it
        const card = ink('#b98e5e')
        const parts = [
          box(w, h, d, card, 24).shade((x, y) => (Math.abs(y - h) < 0.002 ? 1.08 : 0.94 + 0.05 * Math.sin(x * 700))),
          box(w + 0.003, h + 0.003, 0.05, ink('#d9c08d'), 24).place([0, -0.0005, 0]),
          box(0.09, 0.062, 0.004, ink('#efe6d2'), 14).place([w * 0.25, h * 0.45, d / 2 - 0.0005]),
          box(0.06, 0.012, 0.004, o.main, 14).place([w * 0.25, h * 0.45 + 0.036, d / 2 + 0.001]),
        ]
        return { parts, both: w + 0.02, grip: at(h * 0.4) }
      }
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
    ['יוטה', 'שק מודפס'],
    (o) => {
      const jute = mixC(ink('#c8ab7a'), o.main, 0.12)
      const [w, h] = [0.17 * o.big, 0.5 * o.big]
      const s =
        loft([[0, 0.82, 0.8], [0.08, 1, 1], [0.45, 1.04, 1.02], [0.72, 0.88, 0.9], [0.84, 0.42, 0.46], [0.89, 0.3, 0.34], [1, 0.62, 0.42]].map(([y, a, b]) => ({ c: [0, y * h, 0] as V3, rx: w * a, ry: w * 0.68 * b })), { seg: 18, steps: 2, up: [0, 0, 1], caps: [true, true] }) // prettier-ignore
          .fill(jute)
          .displace((x, y, z) => 0.006 * Math.sin(x * 40 + y * 21) + 0.005 * Math.sin(z * 52 - y * 33))
          .shade((x, y) => 0.9 + 0.12 * (Math.sin(x * 900) * Math.sin(y * 900) > 0 ? 1 : 0))
      if (o.style) {
        // of feed, from the shop: a coloured band and an ear of wheat on it
        const pale = ink('#e6dcc3')
        const shut =
          loft([[0, 0.9, 0.5], [0.03, 1, 0.9], [0.4, 1.02, 1], [0.8, 1, 0.8], [0.96, 1, 0.2], [1, 1, 0.1]].map(([y, a, b]) => ({ c: [0, y * h * 0.94, 0] as V3, rx: w * a, ry: w * 0.6 * b })), { seg: 24, steps: 3, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 3) }) // prettier-ignore
            .paint((_x, y) => {
              const q = y / h
              if (q > 0.86) return dark(o.main, 0.8)
              return Math.abs(q - 0.2) < 0.07 || Math.abs(q - 0.77) < 0.035 ? o.main : pale
            })
            .displace((x, y, z) => 0.004 * Math.sin(x * 40 + y * 21) + 0.004 * Math.sin(z * 52 - y * 33))
        // (a round mark on its front, an ear of wheat in it)
        const gold = ink('#d9a53a')
        const mark = sheet(Array.from({ length: 18 }, (_, k): [number, number] => [Math.sin((k / 18) * Math.PI * 2) * 0.062, h * 0.46 - Math.cos((k / 18) * Math.PI * 2) * 0.062]), 0.012, dark(o.main, 0.75)).place([0, 0, w * 0.58]) // prettier-ignore
        const ear = [tube([[0, h * 0.46 - 0.05, w * 0.58 + 0.007], [0, h * 0.46 + 0.02, w * 0.58 + 0.008]], 0.0022, { seg: 5, steps: 1, round: [0.001, 0.001] }).fill(gold)] // prettier-ignore
        for (let k = 0; k < 7; k++) {
          const s0 = k === 6 ? 0 : k % 2 ? 1 : -1
          ear.push(blob(0.0085, 1).fill(gold).place([s0 * 0.0095, h * 0.46 - 0.012 + Math.floor(k / 2) * 0.0135, w * 0.58 + 0.008], [0, 0, -s0 * 0.6], [0.6, 1.1, 0.45])) // prettier-ignore
        }
        return { parts: [shut, mark, ...ear], both: w * 2.05, full: true, grip: at(h * 0.4) }
      }
      const tie = loft([{ c: [0, h * 0.875, 0], rx: w * 0.35, ry: w * 0.28 }, { c: [0, h * 0.905, 0], rx: w * 0.35, ry: w * 0.28 }], { seg: 12, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(o.main) // prettier-ignore
      return { parts: [s, tie], both: w * 2.05, full: true, grip: at(h * 0.4) }
    },
  ],
  brush: [
    'מברשת לחיות',
    ['סגלגלה', 'עגולה'],
    (o) => {
      const k0 = o.style ? 0.72 : 1
      const wide = (o.style ? 0.05 : 0.034) * o.big
      const line = (z: number, w: number, d: number, k1: number) => [[-0.075, 0.55], [-0.055, 0.88], [0, 1], [0.055, 0.88], [0.075, 0.55]].map(([y, k]) => ({ c: [0, 0.09 + y * k0 * k1, z] as V3, rx: w * k, ry: d })) // prettier-ignore
      const back = loft(line(0, wide, 0.0125, 1), { seg: 12, steps: 2, up: [0, 0, 1], round: [0.008, 0.008] }).fill(o.wood)
      const hair = loft(line(0.024, wide * 0.92, 0.016, 0.93), { seg: 14, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 5) }).fill(dark(o.main, 0.5)).shade((x, y, z) => (z > 0.03 ? 0.75 + 0.6 * Math.abs(Math.sin(x * 330) * Math.sin(y * 330)) : 0.8)) // prettier-ignore
      // (a strap over the hand's back)
      const strap = loft([0, 1, 2, 3, 4].map((k) => ({ c: [0, 0.09 - Math.cos((k / 4) * Math.PI) * 0.062 * k0, -0.008 - Math.sin((k / 4) * Math.PI) * 0.042] as V3, rx: 0.013, ry: 0.0022 })), { seg: 8, steps: 3, up: [1, 0, 0], caps: [true, true], shape: (a) => squircle(a, 6) }).fill(o.main) // prettier-ignore
      return { parts: [back, hair, strap], grip: { at: [0, 0.09, -0.018], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
    },
  ],
  barrow: [
    'מריצה',
    ['עץ', 'פח'],
    (o) => {
      // standing on its wheel and two legs, its handles towards who pushes it (−z)
      const [w, L] = [0.235 * o.big, 0.62 * o.big]
      const r = 0.17
      const axle: V3 = [0, r, 0.62]
      const c = o.style ? o.main : o.wood
      const parts: Shape[] = []
      const metal: Shape[] = []
      // the box: open, wider at its top, its front leaning on over the wheel
      const deep = 0.23
      const tray = new Shape()
      const wall = (k: number, y: number): V3[] => [[-w * k, y, -L * 0.5 * k + 0.12], [w * k, y, -L * 0.5 * k + 0.12], [w * k, y, L * 0.42 * k + 0.14 + (y - 0.36) * 0.5], [-w * k, y, L * 0.42 * k + 0.14 + (y - 0.36) * 0.5]] // prettier-ignore
      const ring = (k: number, y: number, inside: boolean) => wall(k, y).map((v) => tray.vertex(v[0], v[1], v[2], inside ? dark(c, 0.6) : c))
      const rings = [ring(0.78, 0.36, false), ring(1.06, 0.36 + deep, false), ring(1.01, 0.36 + deep, true), ring(0.74, 0.385, true)]
      walls(tray, rings)
      parts.push(tray)
      // what it carries: earth, or what was picked
      if (!o.style)
        parts.push(blob(1, 3, (x, _y, z) => 0.09 * Math.sin(x * 5 + z * 7) + 0.05 * Math.sin(z * 13 - x * 9)).fill(ink('#6a4a30')).shade((x, y, z) => 0.8 + 0.4 * Math.abs(Math.sin(x * 9 + z * 11 + y * 7))).place([0, 0.5, 0.15], [0, 0, 0], [w * 0.9, 0.2, L * 0.4])) // prettier-ignore
      else {
        // (a harvest: pumpkins and greens on straw)
        parts.push(blob(1, 2, (x, _y, z) => 0.06 * Math.sin(x * 5 + z * 7)).fill(ink('#d9b45c')).shade((x, _y, z) => 0.8 + 0.3 * Math.abs(Math.sin(x * 14 + z * 5))).place([0, 0.5, 0.15], [0, 0, 0], [w * 0.88, 0.1, L * 0.39])) // prettier-ignore
        for (const [x, y, z, r] of [
          [-0.09, 0.62, 0.04, 0.1],
          [0.1, 0.61, 0.1, 0.085],
          [-0.06, 0.61, 0.25, 0.085],
        ]) {
          parts.push(blob(r * o.big, 2, (u, _v, t) => 0.05 * Math.cos(Math.atan2(u, t) * 8)).fill(ink('#d9803a')).place([x * o.big, y, z * o.big], [0, x * 9, 0], [1, 0.76, 1])) // prettier-ignore
          parts.push(tube([[x * o.big, y + r * 0.6 * o.big, z * o.big], [x * o.big + 0.01, y + r * o.big, z * o.big]], [0.011, 0.007], { seg: 5, steps: 1, round: [0.002, 0.002] }).fill(ink('#5f7a3c'))) // prettier-ignore
        }
        parts.push(blob(0.07 * o.big, 2, (u, v, t) => 0.12 * Math.sin(u * 9) * Math.sin(t * 8 + v * 5)).fill(ink('#6fa04c')).place([0.09 * o.big, 0.6, 0.27 * o.big])) // prettier-ignore
      }
      for (const s of [-1, 1]) {
        // from the axle under the box and back to the hand
        const rail = tube([[s * 0.055, r, 0.64], [s * 0.12, 0.34, 0.36], [s * w * 0.8, 0.352, 0.0], [s * 0.265, 0.5, -0.36], [s * 0.265, 0.56, -0.62]], [0.0145, 0.0155, 0.0165, 0.0165, 0.0155], { seg: 7, steps: 3, round: [0.005, 0.008] }) // prettier-ignore
        const leg = tube([[s * w * 0.78, 0.36, -0.06], [s * w * 0.86, 0.16, -0.12], [s * w * 0.86, 0.008, -0.14]], [0.0125, 0.0125, 0.0135], { seg: 7, steps: 2, round: [0.004, 0.006] }) // prettier-ignore
        if (o.style)
          metal.push(
            rail.paint((_x, _y, z) => (z < -0.48 ? [0.08, 0.08, 0.09] : IRON)),
            leg.fill(IRON),
          )
        else parts.push(rail.fill(dark(o.wood, 0.85)), leg.fill(dark(o.wood, 0.8)))
      }
      parts.push(tube([[-w * 0.86, 0.16, -0.12], [w * 0.86, 0.16, -0.12]], 0.0105, { seg: 6, steps: 1, round: [0.003, 0.003] }).fill(o.style ? IRON : dark(o.wood, 0.8))) // prettier-ignore
      // the wheel: a tyre, spokes, its axle
      const tyre = tube(Array.from({ length: 25 }, (_, k): V3 => [0, axle[1] + Math.sin((k / 24) * Math.PI * 2) * (r - 0.024), axle[2] + Math.cos((k / 24) * Math.PI * 2) * (r - 0.024)]), 0.024, { seg: 8, steps: 1, up: [1, 0, 0], caps: [true, true] }).fill(o.style ? [0.07, 0.07, 0.08] : dark(o.wood, 0.6)) // prettier-ignore
      parts.push(tyre)
      for (let k = 0; k < 3; k++) metal.push(tube([[0, axle[1] - Math.cos(k * 1.047) * 0.14, axle[2] - Math.sin(k * 1.047) * 0.14], [0, axle[1] + Math.cos(k * 1.047) * 0.14, axle[2] + Math.sin(k * 1.047) * 0.14]], 0.0085, { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(o.style ? STEEL : IRON)) // prettier-ignore
      metal.push(
        tube(
          [
            [-0.075, r, 0.62],
            [0.075, r, 0.62],
          ],
          0.012,
          { seg: 8, steps: 1, round: [0.003, 0.003] },
        ).fill(IRON),
      )
      return { parts, metal, both: 0.53, grip: { at: [0, 0.548, -0.55], along: [0, 0, 1], out: [0, -1, 0] }, rolls: [0, 0, 0.62] }
    },
  ],
  seedbag: [
    'שק זרעים',
    ['בד', 'דלעת'],
    (o) => {
      const b = o.big
      if (o.style) {
        // a dried gourd, cut open, on a cord
        const skin = ink('#c08a45')
        const gourd = pot([[0.03, 0], [0.075 * b, 0.02], [0.095 * b, 0.07], [0.085 * b, 0.115], [0.07 * b, 0.135]], 0.007, skin, dark(skin, 0.5), 18).shade((x, y, z) => 0.9 + 0.12 * Math.sin(x * 40 + y * 60 + z * 25)) // prettier-ignore
        const seeds = spin([[0, 0.085], [0.09 * b - 0.0055, 0.085], [0.09 * b - 0.0055, 0.1], [0, 0.112]], 16).fill(ink('#d9b45c')).shade((x, _y, z) => 0.75 + 0.4 * Math.abs(Math.sin(x * 260) * Math.sin(z * 260))) // prettier-ignore
        return { parts: [gourd, seeds, bail(0.066 * b, 0.112, 0.15, 0.0045, o.main)], grip: HANG(0.261), hangs: true }
      }
      const cloth = mixC(ink('#d8c39a'), o.main, 0.15)
      const bag = pot([[0.055, 0], [0.095 * b, 0.02], [0.105 * b, 0.08], [0.09 * b, 0.15], [0.1 * b, 0.175], [0.088 * b, 0.18]], 0.008, cloth, dark(cloth, 0.6), 20) // prettier-ignore
        .warp((x, y, z) => [x * 1.12, y + 0.008 * Math.sin(Math.atan2(x, z) * 3) * (y / 0.18), z * 0.82])
        .blend(o.main, (_x, y) => (Math.abs(y - 0.12) < 0.011 ? 0.9 : 0))
      const seeds = spin([[0, 0.118], [0.092 * b, 0.118], [0.09 * b, 0.135], [0, 0.152]], 16).fill(ink('#d9b45c')).shade((x, _y, z) => 0.75 + 0.4 * Math.abs(Math.sin(x * 260) * Math.sin(z * 260))).warp((x, y, z) => [x * 1.1, y, z * 0.8]) // prettier-ignore
      return { parts: [bag, seeds, bail(0.1 * b, 0.155, 0.14, 0.0075, dark(cloth, 0.75))], grip: HANG(0.294), hangs: true }
    },
  ],
  hose: [
    'צינור השקיה',
    ['אקדח', 'פייה'],
    (o) => {
      const rubber = o.main
      // the hose itself hangs from the hand and lies on the ground behind it
      const tail = (from: V3) =>
        tube([from, [from[0] + 0.01, from[1] - 0.16, from[2] - 0.05], [0.05, 0.4, -0.16], [0.1, 0.07, -0.22], [0.2, 0.013, -0.36], [0.16, 0.013, -0.62], [-0.1, 0.013, -0.7], [-0.24, 0.013, -0.5], [-0.12, 0.013, -0.3]], 0.0125, { seg: 7, steps: 4, round: [0.004, 0.006] }).fill(rubber).shade((x, y, z) => 0.92 + 0.12 * Math.sin((x + y + z) * 90)) // prettier-ignore
      const y = 0.95
      if (o.style) {
        const pipe = tube([[0, y - 0.05, -0.03], [0, y, 0], [0, y + 0.055, 0.1], [0, y + 0.07, 0.17]], [0.0155, 0.016, 0.014, 0.0085], { seg: 9, steps: 3, round: [0.004, 0.003] }).fill(BRASS) // prettier-ignore
        return { parts: [tail([0, y - 0.04, -0.022])], metal: [pipe], grip: { at: [0, y - 0.005, -0.004], along: [0, 0.45, 0.9], out: [0, -0.9, 0.45] }, hangs: true }
      }
      const gun = [
        tube([[0, y - 0.07, -0.012], [0, y + 0.03, 0.006], [0, y + 0.055, 0.05]], [0.0145, 0.0165, 0.0155], { seg: 9, steps: 3, round: [0.004, 0.006] }).fill(dark(o.main, 0.5)), // prettier-ignore
        tube([[0, y + 0.055, 0.01], [0, y + 0.06, 0.13], [0, y + 0.062, 0.145], [0, y + 0.063, 0.172]], [0.014, 0.0125, 0.0245, 0.026], { seg: 12, steps: 1, round: [0.005, 0.003] }).paint((_x, _y, z) => (z > 0.135 ? o.main : IRON)), // prettier-ignore
        tube([[0, y + 0.045, 0.055], [0, y + 0.0, 0.052], [0, y - 0.05, 0.022]], 0.0048, { seg: 6, steps: 3, round: [0.002, 0.003] }).fill(STEEL), // prettier-ignore
      ]
      return { parts: [tail([0, y - 0.06, -0.01])], metal: gun, grip: { at: [0, y - 0.005, 0], along: [0, 1, 0.2], out: [0, -0.2, 1] }, hangs: true }
    },
  ],
  net: [
    'רשת דיג',
    ['עגולה', 'רחבה'],
    (o) => {
      const L = 1.0 * o.long
      const R = (o.style ? 0.19 : 0.15) * o.big
      const deep = 0.3 * o.big
      const y0 = L + (o.style ? R * 0.72 : R) - 0.01
      const hoop = (a: number, k = 1): V3 => [Math.sin(a) * R * k, y0 + Math.cos(a) * (o.style ? R * 0.72 : R) * k, 0]
      const metal = [tube(Array.from({ length: 25 }, (_, k) => hoop((k / 24) * Math.PI * 2)), 0.0062, { seg: 6, steps: 1, caps: [true, true] }).fill(STEEL), socket(L - 0.1, L + 0.004, 0.017, 0.012)] // prettier-ignore
      const thread = mixC(o.main, [0.92, 0.9, 0.84], 0.55)
      const parts = [pole(0, L - 0.04, 0.0135, o.wood)]
      // a bag of threads: rings that close, and lines down them
      const down = (t: number) => Math.cos(t * 1.45) ** 0.8
      const spot = (a: number, t: number): V3 => {
        const h = hoop(a, Math.max(0.12, down(t)))
        return [h[0], h[1] - 0.09 * t * t, -deep * Math.sin(t * 1.45)]
      }
      for (let k = 0; k < 12; k++) parts.push(tube([0, 0.25, 0.5, 0.75, 1].map((t) => spot((k / 12) * Math.PI * 2 + t * 0.5, t)), 0.0016, { seg: 3, steps: 1, caps: [true, true] }).fill(thread)) // prettier-ignore
      for (let k = 0; k < 12; k++) parts.push(tube([0, 0.25, 0.5, 0.75, 1].map((t) => spot((k / 12) * Math.PI * 2 - t * 0.5, t)), 0.0016, { seg: 3, steps: 1, caps: [true, true] }).fill(thread)) // prettier-ignore
      parts.push(blob(0.028 * o.big, 1).fill(thread).place(spot(0, 1).map((v, i) => (i === 1 ? y0 - 0.09 : i ? v : 0)) as V3, [0, 0, 0], [1, 1, 0.5])) // prettier-ignore
      return { parts, metal, grip: at(L * 0.36), second: at(L * 0.08) }
    },
  ],
  trowel: [
    'כף שתילה',
    ['כף', 'מזלג'],
    (o) => {
      const b = o.big
      const parts = [tube([[0, 0.185, 0], [0, 0.2, 0], [0, 0.24, 0], [0, 0.285, 0], [0, 0.305, 0]], [0.011, 0.0135, 0.016, 0.0145, 0.0145], { seg: 9, steps: 2, round: [0.003, 0.01] }).paint((_x, y) => (y > 0.292 ? o.main : o.wood))] // prettier-ignore
      const neck = tube([[0, 0.11, -0.004], [0, 0.14, -0.018], [0, 0.17, -0.004], [0, 0.2, 0]], [0.006, 0.0062, 0.0062, 0.0065], { seg: 7, steps: 2, round: [0.002, 0.002] }).fill(IRON) // prettier-ignore
      const grip: Grip = { at: [0, 0.245, 0], along: [0, -1, 0], out: [0, 0, 1] }
      if (o.style) {
        const metal = [
          neck,
          tube(
            [
              [-0.026 * b, 0.112, 0],
              [0.026 * b, 0.112, 0],
            ],
            0.0062,
            { seg: 6, steps: 1, round: [0.003, 0.003] },
          ).fill(IRON),
        ]
        for (const s of [-1, 0, 1]) metal.push(tube([[s * 0.026 * b, 0.112, 0], [s * 0.03 * b, 0.06, 0.008], [s * 0.029 * b, 0, 0.004]], [0.0058, 0.0052, 0.0016], { seg: 6, steps: 2, round: [0.002, 0.001] }).fill(STEEL)) // prettier-ignore
        return { parts, metal, grip }
      }
      const w = 0.036 * b
      const blade = sheet([[0, 0], [w * 0.6, 0.02], [w, 0.055], [w, 0.12], [w * 0.4, 0.135], [-w * 0.4, 0.135], [-w, 0.12], [-w, 0.055], [-w * 0.6, 0.02]], 0.0035, STEEL, (x) => 0.012 * (x / w) ** 2).blend(EDGE, (_x, y) => 1 - y / 0.03) // prettier-ignore
      return { parts, metal: [blade, neck], grip }
    },
  ],
  shears: [
    'מזמרה',
    ['מזמרה', 'מספרי דשא'],
    (o) => {
      const k = (o.style ? 1.7 : 1) * o.big
      const parts: Shape[] = []
      const metal: Shape[] = [tube([[0, 0.125, -0.007], [0, 0.125, 0.007]], 0.0085 * Math.sqrt(k), { seg: 9, steps: 1, round: [0.002, 0.002] }).fill(BRASS)] // prettier-ignore
      for (const s of [-1, 1]) {
        parts.push(tube([[s * 0.006, 0.112, s * 0.002], [s * 0.02, 0.07, 0], [s * 0.023, 0.03, 0], [s * 0.017, 0, 0]], [0.006, 0.0085, 0.0088, 0.0075], { seg: 8, steps: 3, round: [0.004, 0.007] }).fill(o.main)) // prettier-ignore
        const line: [number, number][] = s < 0 ? [[-0.007, 0.11], [0.007, 0.112], [0.011, 0.14], [0.016 * k, 0.125 + 0.05 * k], [0.007, 0.125 + 0.066 * k], [-0.004, 0.14]] : [[-0.007, 0.112], [0.007, 0.11], [0.003, 0.14], [-0.006, 0.125 + 0.052 * k], [-0.013 * k, 0.125 + 0.05 * k], [-0.01, 0.14]] // prettier-ignore
        metal.push(sheet(line, 0.0042, s < 0 ? STEEL : EDGE).place([0, 0, s * 0.002]))
      }
      return { parts, metal, grip: { at: [0, 0.045, 0], along: [0, 1, 0], out: [1, 0, 0] } }
    },
  ],
  reins: [
    'מושכות',
    ['עור', 'חבל'],
    (o) => {
      // two straps on from the hands to a bit a horse has in its mouth, and their loop between the hands
      const c = o.style ? ink('#d8c39a') : o.wood
      const r = o.style ? 0.0085 : 0.007
      const one = (s: number) => [[s * 0.115, 0.3, 0.03], [s * 0.112, 0.27, 0.16], [s * 0.1, 0.2, 0.4], [s * 0.085, 0.21, 0.66], [s * 0.075, 0.285, 0.92]] as V3[] // prettier-ignore
      const loop: V3[] = [[-0.115, 0.3, 0.03], [-0.118, 0.27, -0.06], [-0.06, 0.13, -0.1], [0, 0.07, -0.1], [0.06, 0.13, -0.1], [0.118, 0.27, -0.06], [0.115, 0.3, 0.03]] // prettier-ignore
      const parts = [tube([...one(-1)].reverse().concat(loop.slice(1, -1), one(1)), r, { seg: 7, steps: 3, round: [0.002, 0.002] }).fill(c)]
      if (o.style) parts[0].shade((x, y, z) => 0.85 + 0.25 * Math.abs(Math.sin((x + y * 1.3 + z) * 260)))
      const metal = [tube([[-0.09, 0.288, 0.92], [0.09, 0.288, 0.92]], 0.006, { seg: 7, steps: 1, round: [0.003, 0.003] }).fill(STEEL)] // prettier-ignore
      for (const s of [-1, 1]) metal.push(tube(Array.from({ length: 13 }, (_, k): V3 => [s * 0.075, 0.288 + Math.sin((k / 12) * Math.PI * 2) * 0.026, 0.92 + Math.cos((k / 12) * Math.PI * 2) * 0.026]), 0.0042, { seg: 5, steps: 1, up: [1, 0, 0], caps: [true, true] }).fill(BRASS)) // prettier-ignore
      return { parts, metal, both: 0.23, grip: { at: [0, 0.3, 0.02], along: [0, 0, 1], out: [0, -1, 0] } }
    },
  ],
  stool: [
    'שרפרף',
    ['שלוש רגליים', 'קרש'],
    (o) => {
      const h = 0.3
      const w = 0.15 * o.big
      const parts: Shape[] = []
      if (o.style) {
        parts.push(box(w * 2.3, 0.03, w * 1.45, o.wood, 12).place([0, h - 0.03, 0]))
        for (const s of [-1, 1]) parts.push(box(0.026, h - 0.024, w * 1.2, dark(o.wood, 0.85), 14).place([s * w * 0.86, 0, 0]))
        parts.push(box(w * 1.74, 0.05, 0.02, dark(o.wood, 0.8), 14).place([0, h * 0.42, 0]))
        return { parts, grip: { at: [w * 1.13, h - 0.016, 0], along: [0, 0, 1], out: [-1, 0, 0] } }
      }
      parts.push(spin([[0, h - 0.038], [w * 0.9, h - 0.038], [w, h - 0.026], [w, h - 0.006], [w * 0.94, h], [0, h - 0.006]], 22).fill(o.wood).shade((x, _y, z) => 0.92 + 0.1 * Math.sin(Math.hypot(x - 0.03, z) * 260))) // prettier-ignore
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5
        const [sn, cs] = [Math.sin(a), Math.cos(a)]
        parts.push(tube([[sn * w * 0.55, h - 0.02, cs * w * 0.55], [sn * w * 0.75, h * 0.5, cs * w * 0.75], [sn * w * 0.95, 0.006, cs * w * 0.95]], [0.0165, 0.0155, 0.012], { seg: 8, steps: 2, round: [0.003, 0.006] }).fill(dark(o.wood, 0.85))) // prettier-ignore
      }
      return { parts, grip: { at: [w * 0.97, h - 0.016, 0], along: [0, 0, 1], out: [-1, 0, 0] } }
    },
  ],
  wheel: [
    'הגה',
    ['טרקטור', 'משאית'],
    (o) => {
      const R = 0.18
      const seg = 30
      const black: V3 = [0.09, 0.09, 0.1]
      const round = (k: number): V3 => [Math.sin(k) * R, Math.cos(k) * R, 0]
      const rim = tube(Array.from({ length: seg + 1 }, (_, k) => round((k / seg) * Math.PI * 2)), 0.0125, { seg: 8, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(o.style ? o.wood : black) // prettier-ignore
      const metal: Shape[] = []
      const spokes = o.style ? [Math.PI / 2, -Math.PI / 2, Math.PI] : [0, 2.094, 4.189]
      for (const a of spokes) metal.push(tube([[0, 0, 0.03], [Math.sin(a) * R * 0.5, Math.cos(a) * R * 0.5, 0.018], round(a)], [0.0105, 0.0085, 0.0075], { seg: 6, steps: 2, round: [0.003, 0.002] }).fill(o.style ? STEEL : IRON)) // prettier-ignore
      const hub = spin([[0, -0.012], [0.03, -0.012], [0.036, 0], [0.036, 0.014], [0.026, 0.024], [0, 0.026]], 16).fill(o.main).place([0, 0, 0.022], [-Math.PI / 2, 0, 0]) // prettier-ignore
      const post = tube([[0, 0, 0.02], [0, 0, 0.16], [0, 0, 0.34]], [0.0165, 0.0165, 0.018], { seg: 9, steps: 1, round: [0.003, 0.003] }).fill(IRON) // prettier-ignore
      // (it leans on away from who drives: its lower edge is nearer to them)
      const lean = (s: Shape) => s.place([0, 0.3, 0], [0.62, 0, 0])
      return { parts: [rim, hub].map(lean), metal: [...metal, post].map(lean), both: 2 * R, spins: [0, -0.581, 0.814], grip: { at: [0, 0.3, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
}
