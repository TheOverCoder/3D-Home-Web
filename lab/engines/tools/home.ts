import { blob, loft, Shape, spin, squircle, tube, type V3 } from '../../../src/lib/sculpt'
import { at, bail, box, dark, HANG, ink, IRON, mixC, pole, pot, sheet, STEEL, type Grip, tub, type Tool, walls } from './kit'

// Things of the house: the kitchen, a lantern, what one goes out with.

export const HOME: Record<string, Tool> = {
  spoon: [
    'כף עץ',
    ['כף', 'מצקת'],
    (o) => {
      const L = 0.32 * o.long
      const bowl = loft([[0, 0.5, 0], [0.018, 0.95, 0.006], [0.045, 1, 0.007], [0.07, 0.5, 0.002], [0.085, 0.26, 0]].map(([y, k, z]) => ({ c: [0, y, z] as V3, rx: 0.028 * k * o.big, ry: 0.0068 })), { seg: 12, steps: 3, up: [0, 0, 1], round: [0.006, 0.003] }).fill(o.wood).shade((x, y, z) => (z < 0.004 && y > 0.008 && y < 0.065 && Math.abs(x) < 0.02 ? 0.78 : 1)) // prettier-ignore
      if (o.style) {
        // a ladle: a deep bowl, across its handle
        const deep = pot([[0.012, 0], [0.032 * o.big, 0.01], [0.044 * o.big, 0.034]], 0.004, STEEL, dark(STEEL, 0.75), 14).place([0, 0, 0.034]) // prettier-ignore
        const arm = tube([[0, 0.03, -0.006], [0, 0.07, -0.012], [0, L * 0.7, -0.004], [0, L, 0]], [0.005, 0.0052, 0.006, 0.0075], { seg: 7, steps: 2, round: [0.003, 0.005] }).paint((_x, y) => (y > L * 0.55 ? o.wood : STEEL)) // prettier-ignore
        return { parts: [arm], metal: [deep], grip: at(L * 0.72) }
      }
      return { parts: [bowl, pole(0.075, L, 0.0068, o.wood)], grip: at(L * 0.72) }
    },
  ],
  pan: [
    'מחבת',
    ['מחבת', 'סיר'],
    (o) => {
      const r = 0.115 * o.big
      if (o.style) {
        // a pot: soup in it, a long handle and a little ear
        const h = 0.1 * o.big
        const deep = pot([[r * 0.84, 0], [r * 0.88, h]], 0.005, o.main, dark(IRON, 0.8), 22) // prettier-ignore
        const soup = spin([[0, h * 0.55], [r * 0.835, h * 0.55], [r * 0.835, h * 0.68], [0, h * 0.68]], 18).fill(ink('#c9782f')).shade((x, _y, z) => 0.9 + 0.2 * Math.sin(x * 90) * Math.sin(z * 80)) // prettier-ignore
        const bar = tube([[0, h * 0.82, r * 0.84], [0, h * 0.86, r + 0.05], [0, h * 0.9, r + 0.19]], [0.0085, 0.0105, 0.0125], { seg: 8, steps: 2, round: [0.004, 0.008] }).fill(o.wood) // prettier-ignore
        const ear = tube([[-0.03, h * 0.84, -r * 0.8], [-0.026, h * 0.86, -r - 0.02], [0.026, h * 0.86, -r - 0.02], [0.03, h * 0.84, -r * 0.8]], 0.006, { seg: 6, steps: 3, round: [0.003, 0.003] }).fill(dark(o.main, 0.8)) // prettier-ignore
        return { parts: [bar, soup, deep, ear], grip: { at: [0, h * 0.89, r + 0.12], along: [0, 0, -1], out: [0, -1, 0] } }
      }
      const body = pot([[r * 0.8, 0], [r, 0.042]], 0.005, IRON, dark(IRON, 0.7), 24) // prettier-ignore
      const arm = tube([[0, 0.034, r * 0.95], [0, 0.05, r + 0.05], [0, 0.056, r + 0.2]], [0.009, 0.0105, 0.0125], { seg: 8, steps: 2, round: [0.004, 0.008] }).fill(o.wood) // prettier-ignore
      return { parts: [arm], metal: [body], grip: { at: [0, 0.054, r + 0.13], along: [0, 0, -1], out: [0, -1, 0] } }
    },
  ],
  cup: [
    'ספל',
    ['ספל', 'כוס תה'],
    (o) => {
      const [r, h] = [0.04 * o.big, 0.088 * o.big]
      if (o.style) {
        // for tea: wide and low (no saucer: it would tip with the cup, and the fingers go through it)
        const [q, t] = [r * 1.12, h * 0.74]
        const bowl = pot([[q * 0.5, 0.0025], [q * 0.78, 0.02], [q, t]], 0.0036, o.main, mixC(o.main, [1, 0.97, 0.9], 0.8), 18) // prettier-ignore
        const drink = spin([[0, t * 0.66], [q * 0.875, t * 0.66], [q * 0.885, t * 0.76], [0, t * 0.76]], 14).fill(ink('#8a4a1c')) // prettier-ignore
        const loop = tube([[0, t * 0.82, q * 0.9], [0, t * 0.84, q + 0.022], [0, t * 0.5, q + 0.026], [0, t * 0.36, q * 0.8]], 0.0045, { seg: 7, steps: 3, round: [0.003, 0.003] }).fill(o.main) // prettier-ignore
        return { parts: [bowl, drink, loop], grip: { at: [0, t * 0.5, 0.012], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true, mouth: { at: [0, t, 0], along: [0, 1, 0], rim: q } }
      }
      const body = pot([[r * 0.86, 0], [r, 0.012], [r, h]], 0.0048, o.main, mixC(o.main, [1, 0.97, 0.9], 0.7), 18) // prettier-ignore
      const tea = spin([[0, h * 0.72], [r - 0.004, h * 0.72], [r - 0.004, h * 0.8], [0, h * 0.8]], 14).fill(ink('#5a3218')) // prettier-ignore
      const ear = tube([[0, h * 0.82, r * 0.95], [0, h * 0.86, r + 0.024], [0, h * 0.5, r + 0.035], [0, h * 0.2, r + 0.018], [0, h * 0.2, r * 0.93]], 0.0055, { seg: 7, steps: 3, round: [0.003, 0.003] }).fill(o.main) // prettier-ignore
      return { parts: [body, tea, ear], grip: { at: [0, h * 0.5, 0.012], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true, mouth: { at: [0, h, 0], along: [0, 1, 0], rim: r } }
    },
  ],
  lantern: [
    'פנס',
    ['עגול', 'בית קטן'],
    (o) => {
      const h = 0.2 * o.big
      const r = 0.062 * o.big
      if (o.style) {
        // four panes under a roof, a candle in it
        const [w, t] = [r * 1.5, h * 0.72]
        const parts = [box(w * 1.16, 0.016, w * 1.16, o.main, 12), box(w * 0.86, t, w * 0.86, [1.45, 1.0, 0.45], 12).place([0, 0.012, 0])]
        for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(box(0.012, t + 0.01, 0.012, o.main).place([a * w * 0.46, 0.008, b * w * 0.46]))
        for (const y of [0.45]) for (const s of [0, 1]) parts.push(box(s ? w * 0.98 : 0.006, 0.006, s ? 0.006 : w * 0.98, o.main).place([0, t * y, 0]), box(s ? w * 0.92 : 0.98 * w, 0.006, s ? 0.98 * w : w * 0.92, o.main, 14).place([0, t * y + (s ? 0.001 : 0), 0])) // prettier-ignore
        parts.push(loft([[t + 0.01, 0.74], [t + 0.018, 0.76], [t + 0.075, 0.2], [t + 0.1, 0.14]].map(([y, k]) => ({ c: [0, y, 0] as V3, rx: w * k, ry: w * k })), { seg: 16, steps: 1, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 12) }).fill(o.main).shade((_x, y) => 1.1 - (y - t) * 2)) // prettier-ignore
        return { parts, metal: [bail(w * 0.32, t + 0.05, h * 0.62, 0.0036, IRON)], grip: HANG(t + 0.05 + h * 0.61), hangs: true }
      }
      const glass = spin([[0, 0.034], [r * 0.72, 0.034], [r * 0.86, h * 0.45], [r * 0.62, h * 0.74], [0, h * 0.74]], 14).fill([1.5, 1.05, 0.42]) // prettier-ignore
      const base = spin([[0, 0], [r, 0], [r, 0.02], [r * 0.7, 0.036], [0, 0.036]], 14).fill(o.main) // prettier-ignore
      const lid = spin([[0, h * 0.72], [r * 0.78, h * 0.72], [r * 0.86, h * 0.77], [r * 0.4, h * 0.9], [r * 0.32, h], [0, h]], 14).fill(o.main) // prettier-ignore
      const metal = [bail(r * 0.84, h * 0.74, h * 0.7, 0.0036, IRON)]
      for (let k = 0; k < 4; k++) metal.push(tube([[0, 0.02, r * 0.93], [0, h * 0.45, r * 1.02], [0, h * 0.76, r * 0.8]], 0.003, { seg: 5, steps: 1, round: [0.001, 0.001] }).fill(IRON).place([0, 0, 0], [0, (k * Math.PI) / 2 + Math.PI / 4, 0])) // prettier-ignore
      return { parts: [glass, base, lid], metal, grip: HANG(h * 1.44), hangs: true }
    },
  ],
  umbrella: [
    'מטרייה',
    ['צבע אחד', 'שני צבעים'],
    (o) => {
      const R = 0.47 * o.big
      const top = 0.98
      const n = 8
      const seg = 32
      const dip = (r: number, a: number) => top - 0.16 * r * r - 0.12 * r ** 4 - 0.035 * r * r * Math.abs(Math.sin((a * n) / 2)) ** 1.4
      const s = new Shape()
      for (const side of [0, 1]) {
        const base = s.count
        for (let i = 0; i <= 6; i++)
          for (let k = 0; k < seg; k++) {
            const a = (k / seg) * Math.PI * 2
            const r = i / 6
            const scallop = 1 - 0.05 * r ** 3 * Math.abs(Math.sin((a * n) / 2))
            s.vertex(
              Math.sin(a) * R * r * scallop,
              dip(r, a) - side * 0.003,
              Math.cos(a) * R * r * scallop,
              side ? dark(o.main, 0.55) : o.style > 0.6 && Math.floor((a / Math.PI / 2) * n) % 2 ? [0.9, 0.87, 0.78] : o.main,
            )
          }
        for (let i = 0; i < 6; i++)
          for (let k = 0; k < seg; k++) {
            const [a, b, c, d] = [base + i * seg + k, base + i * seg + ((k + 1) % seg), base + (i + 1) * seg + k, base + (i + 1) * seg + ((k + 1) % seg)]
            if (side) s.i.push(a, d, c, a, b, d)
            else s.i.push(a, c, d, a, d, b)
          }
        // (the rim joins the two)
        if (side)
          for (let k = 0; k < seg; k++) {
            const j = (k + 1) % seg
            const o0 = 6 * seg
            s.i.push(o0 + k, base + o0 + k, base + o0 + j, o0 + k, base + o0 + j, o0 + j)
          }
      }
      const hook = tube([[0, 0.12, 0], [0, 0.05, 0], [0, 0.012, 0.012], [0, 0, 0.036], [0, 0.012, 0.06], [0, 0.04, 0.066]], 0.0098, { seg: 8, steps: 3, round: [0.004, 0.006] }).fill(o.wood) // prettier-ignore
      return { parts: [s, hook], metal: [pole(0.1, top + 0.045, 0.0052, IRON, { swell: 0 })], grip: at(0.13) }
    },
  ],
  teapot: [
    'קומקום',
    ['חרס', 'אמייל'],
    (o) => {
      const b = o.big
      const c = o.style ? o.main : mixC(ink('#a5623c'), o.main, 0.25)
      const line: [number, number][] = o.style ? [[0, 0], [0.062, 0], [0.078, 0.02], [0.07, 0.085], [0.05, 0.13], [0.034, 0.138], [0, 0.14]] : [[0, 0], [0.045, 0], [0.076, 0.03], [0.084, 0.065], [0.07, 0.1], [0.04, 0.12], [0, 0.124]] // prettier-ignore
      const body = spin(
        line.map(([r, y]): [number, number] => [r * b, y * b]),
        20,
      ).fill(c)
      if (!o.style) body.blend(mixC(c, [1, 0.95, 0.85], 0.7), (_x, y) => (Math.abs(y - 0.065 * b) < 0.008 ? 0.8 : 0))
      const top = (o.style ? 0.136 : 0.118) * b
      const lid = spin([[0, top - 0.004], [0.038 * b, top - 0.004], [0.036 * b, top + 0.004], [0.01, top + 0.014], [0.007, top + 0.02], [0.012, top + 0.03], [0, top + 0.036]], 16).fill(dark(c, 0.85)) // prettier-ignore
      const spout = tube([[0, 0.045 * b, 0.066 * b], [0, 0.06 * b, 0.11 * b], [0, 0.105 * b, 0.135 * b], [0, 0.125 * b, 0.157 * b]], [0.019, 0.0145, 0.0105, 0.0095], { seg: 9, steps: 3, round: [0.004, 0.003] }).fill(c) // prettier-ignore
      const ear = tube([[0, 0.1 * b, -0.062 * b], [0, 0.118 * b, -0.1 * b], [0, 0.075 * b, -0.128 * b], [0, 0.032 * b, -0.1 * b], [0, 0.034 * b, -0.068 * b]], [0.008, 0.0092, 0.0092, 0.0085, 0.007], { seg: 8, steps: 4, round: [0.003, 0.003] }).fill(o.style ? [0.1, 0.1, 0.11] : dark(c, 0.85)) // prettier-ignore
      return { parts: [body, lid, spout, ear], grip: { at: [0, 0.076 * b, -0.124 * b], along: [0, 1, 0], out: [0, 0, 1] }, hangs: true }
    },
  ],
  tray: [
    'מגש',
    ['תה', 'עוגיות'],
    (o) => {
      const [w, d] = [0.4 * o.big, 0.27 * o.big]
      const flat = (k: number, y: number): [number, number, number] => [(w / 2) * k, y, (d / 2) * k]
      const parts: Shape[] = [
        tub([flat(0.93, 0), flat(0.99, 0.029), flat(0.985, 0.032), flat(0.965, 0.032), flat(0.95, 0.029), flat(0.9, 0.009)], 6, o.wood, 32), // prettier-ignore
      ]
      for (const s of [-1, 1]) parts.push(tube([[s * w * 0.48, 0.02, -0.05], [s * (w * 0.5 + 0.022), 0.034, -0.035], [s * (w * 0.5 + 0.022), 0.034, 0.035], [s * w * 0.48, 0.02, 0.05]], 0.0082, { seg: 7, steps: 3, round: [0.003, 0.003] }).fill(dark(o.wood, 0.75))) // prettier-ignore
      const pale = mixC(o.main, [1, 0.97, 0.9], 0.75)
      if (o.style) {
        parts.push(spin([[0, 0.006], [0.06, 0.006], [0.098, 0.022], [0.09, 0.024], [0.058, 0.013], [0, 0.013]], 22).fill(pale)) // prettier-ignore
        for (let k = 0; k < 8; k++) {
          const [a, q, y] = k < 7 ? [k * 0.898, 0.056, 0.012] : [0, 0, 0.019]
          parts.push(spin([[0, 0], [0.025, 0], [0.029, 0.007], [0.022, 0.014], [0, 0.016]], 11).fill(ink('#c98f4c')).blend(ink('#5a3218'), (x, _y, z) => (Math.sin(x * 330 + k) * Math.sin(z * 330 + k * 2) > 0.45 ? 0.9 : 0)).place([Math.sin(a) * q, y, Math.cos(a) * q], [k < 7 ? Math.cos(a) * 0.14 : 0, 0, k < 7 ? -Math.sin(a) * 0.14 : 0])) // prettier-ignore
        }
      } else
        for (const [x, z] of [
          [-0.11, 0.03],
          [0.02, -0.035],
          [0.12, 0.045],
        ]) {
          parts.push(spin([[0, 0.006], [0.026, 0.006], [0.044, 0.014], [0, 0.0125]], 14).fill(pale).place([x * o.big, 0, z * o.big])) // prettier-ignore
          parts.push(pot([[0.02, 0.0115], [0.03, 0.03], [0.032, 0.066]], 0.0035, o.main, pale, 14).place([x * o.big, 0, z * o.big])) // prettier-ignore
          parts.push(spin([[0, 0.05], [0.0295, 0.05], [0.0295, 0.057], [0, 0.057]], 12).fill(ink('#8a4a1c')).place([x * o.big, 0, z * o.big])) // prettier-ignore
        }
      return { parts, both: w + 0.044, grip: { at: [0, 0.03, 0], along: [0, 0, 1], out: [0, -1, 0] } }
    },
  ],
  plate: [
    'צלחת אוכל',
    ['ארוחה', 'עוגה'],
    (o) => {
      const R = 0.115 * o.big
      const pale = mixC(o.main, [1, 0.97, 0.9], 0.8)
      const parts: Shape[] = [spin([[0, 0], [R * 0.6, 0], [R, 0.019], [R * 0.97, 0.024], [R * 0.6, 0.008], [0, 0.008]], 24).fill(pale).blend(o.main, (x, _y, z) => (Math.abs(Math.hypot(x, z) - R * 0.88) < 0.004 ? 1 : 0))] // prettier-ignore
      if (o.style) {
        // a wedge of cake: two layers and cream
        const cake = new Shape()
        const at0 = (y: number, k: number) => [cake.vertex(0, y, -0.05 * k), cake.vertex(0.036 * k, y, 0.045 * k), cake.vertex(-0.036 * k, y, 0.045 * k)]
        const ys = [0.006, 0.022, 0.022, 0.03, 0.03, 0.046, 0.046, 0.058]
        const rings = ys.map((y) => at0(y, 1))
        const skins = ys.map((_, k) => (Math.floor(k / 2) % 2 ? ([0.97, 0.93, 0.84] as V3) : ink('#a5642f')))
        walls(cake, rings)
        cake.paint((_x, _y, _z, k) => skins[Math.floor(k / 3)])
        const cherry = blob(0.0115, 2).fill(ink('#c02f38')).place([0, 0.066, 0.015])
        parts.push(cake, cherry)
      } else {
        parts.push(blob(0.034, 2, (x, y, z) => 0.06 * Math.sin(x * 9 + z * 7 + y * 5)).fill(ink('#a5642f')).place([-0.03, 0.02, 0.012], [0, 0.4, 0], [1.1, 0.6, 0.85])) // prettier-ignore
        for (let k = 0; k < 7; k++) parts.push(blob(0.012, 1).fill(k % 2 ? ink('#e08a3a') : ink('#5f9a4c')).place([0.028 + 0.016 * Math.sin(k * 2.4), 0.0145, -0.028 + 0.018 * Math.cos(k * 2.4)])) // prettier-ignore
        parts.push(blob(0.028, 2, (x, _y, z) => 0.09 * Math.sin(x * 11) * Math.sin(z * 12)).fill([0.95, 0.9, 0.7]).place([0.03, 0.0155, 0.034], [0, 0, 0], [1, 0.5, 0.9])) // prettier-ignore
      }
      return { parts, grip: { at: [0, 0.0, 0.03], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  pin: [
    'מערוך',
    ['עם ידיות', 'חלק'],
    (o) => {
      const [L, r] = [0.13 * o.long, 0.026 * o.big]
      const c = o.wood
      const line: [number, number][] = o.style
        ? [[-L - 0.09, 0.009], [-L - 0.05, r * 0.62], [-L * 0.5, r * 0.82], [0, r * 0.86], [L * 0.5, r * 0.82], [L + 0.05, r * 0.62], [L + 0.09, 0.009]] // prettier-ignore
        : [[-L - 0.002, r * 0.94], [-L + 0.006, r], [0, r], [L - 0.006, r], [L + 0.002, r * 0.94]] // prettier-ignore
      const roll = loft(line.map(([x, q]) => ({ c: [x, r, 0] as V3, rx: q, ry: q })), { seg: 14, steps: 2, up: [0, 1, 0], round: [0.003, 0.003] }).fill(c).shade((x, y, z) => 0.93 + 0.1 * Math.sin(Math.atan2(y - r, z) * 5 + x * 9)) // prettier-ignore
      const parts = [roll]
      if (!o.style) for (const s of [-1, 1]) parts.push(tube([[s * (L - 0.005), r, 0], [s * (L + 0.012), r, 0], [s * (L + 0.05), r, 0], [s * (L + 0.092), r, 0]], [0.007, 0.009, 0.0135, 0.011], { seg: 9, steps: 3, round: [0.002, 0.007] }).fill(o.main)) // prettier-ignore
      return { parts, both: 2 * L + (o.style ? 0.09 : 0.105), grip: { at: [0, r, 0], along: [1, 0, 0], out: [0, 0, 1] } }
    },
  ],
  dough: [
    'בצק',
    ['כדור', 'חלה'],
    (o) => {
      const c = ink('#ecd9ae')
      const b = o.big
      if (o.style) {
        // plaited, three ropes over and under
        const parts = [0, 1, 2].map(
          (k) =>
          tube(Array.from({ length: 15 }, (_, i): V3 => {
            const t = i / 14
            const w = Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.94 + 0.03))) ** 0.6
            const a = t * Math.PI * 5 + (k * Math.PI * 2) / 3
            return [(t - 0.5) * 0.3 * b, 0.028 + 0.013 * w * Math.sin(2 * a), 0.034 * w * Math.sin(a) * b]
          }), Array.from({ length: 15 }, (_, i) => 0.0125 + 0.0105 * Math.sin((i / 14) * Math.PI)), { seg: 8, steps: 1, round: [0.008, 0.008] }).fill(c).shade((_x, y) => 0.86 + y * 3.4), // prettier-ignore
        )
        return { parts, both: 0.2 * b, grip: { at: [0, 0.05, 0], along: [0, 0, 1], out: [0, -1, 0] } }
      }
      const lump = blob(0.1 * b, 3, (x, y, z) => 0.05 * Math.sin(x * 4 + z * 3) + 0.035 * Math.sin(z * 9 - x * 5 + y * 4)).warp((x, y, z) => [x * 1.12, Math.max(y, -0.045) * 0.62, z * 0.9]).fill(c).shade((x, y, z) => 0.93 + 0.08 * Math.sin(x * 60 + y * 30) * Math.sin(z * 50)).place([0, 0.028, 0]) // prettier-ignore
      return { parts: [lump], both: 0.17 * b, grip: { at: [0, 0.075, 0], along: [0, 0, 1], out: [0, -1, 0] } }
    },
  ],
  bread: [
    'לחם',
    ['כיכר', 'באגט'],
    (o) => {
      const crust = ink('#b06f32')
      const long = o.style === 1
      const [L, r] = long ? [0.27 * o.big, 0.031] : [0.115 * o.big, 0.06 * o.big]
      const loaf =
        loft([-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((t) => ({ c: [0, L + t * L, 0] as V3, rx: r * Math.sqrt(Math.max(0.05, 1 - t ** 4 * 0.95)), ry: r * (long ? 0.86 : 0.8) * Math.sqrt(Math.max(0.05, 1 - t ** 4 * 0.95)) })), { seg: 14, steps: 4, up: [0, 0, 1], round: [0.008, 0.008] }) // prettier-ignore
          .fill(crust)
          .blend(ink('#e6c184'), (x, y, z) => {
            // (cut across before it went into the oven)
            const cut = Math.abs((((y + x * 0.7) / (long ? 0.075 : 0.062)) % 1) - 0.5)
            return z > r * 0.25 && cut < 0.13 ? 0.85 : 0
          })
          .shade((x, y, z) => 0.9 + 0.12 * Math.sin(x * 70 + y * 33) * Math.sin(z * 60 + y * 21))
      const mouth = { at: [0, L * 1.97, 0] as V3, along: [0, 1, 0] as V3 }
      return { parts: [loaf], grip: { at: [0, L * (long ? 1 : 0.85), long ? 0 : -r * 0.35], along: [0, 1, 0], out: [0, 0, 1], palm: true }, mouth }
    },
  ],
  apple: [
    'תפוח',
    ['שלם', 'נגוס'],
    (o) => {
      const R = 0.036 * o.big
      const red = o.main
      const s = spin([[0, 0.12], [0.35, 0.02], [0.72, 0.16], [0.98, 0.62], [1, 1.05], [0.82, 1.5], [0.5, 1.72], [0.2, 1.62], [0, 1.45]].map(([r, y]): [number, number] => [r * R, y * R]), 20) // prettier-ignore
        .fill(red)
        .blend(ink('#e6c25a'), (x, y, z) => 0.6 * Math.max(0, (x * 0.6 + z * 0.8) / R) ** 2 * Math.min(1, y / R))
      if (o.style) {
        // (a bite: the white inside where the round is pushed in)
        const [bx, by, bz, br] = [0, R * 1.05, R * 1.35, R * 0.85]
        const bitten = (x: number, y: number, z: number) => Math.hypot(x - bx, y - by, z - bz) < br
        s.warp((x, y, z) => {
          const d = Math.hypot(x - bx, y - by, z - bz)
          return d < br ? [x, y, bz - Math.sqrt(Math.max(0, br * br - (x - bx) ** 2 - (y - by) ** 2))] : [x, y, z]
        })
        s.paint((x, y, z) => (bitten(x, y, z - 0.002) || Math.abs(Math.hypot(x - bx, y - by, z - bz) - br) < 0.0015 ? ink('#f3e6bd') : null))
      }
      const stem = tube([[0, R * 1.4, 0], [0.001, R * 1.75, 0], [0.005, R * 2.05, 0]], [0.0018, 0.0018, 0.0024], { seg: 5, steps: 2, round: [0.001, 0.001] }).fill(ink('#5a4030')) // prettier-ignore
      const leaf = sheet([[0, 0], [0.007, 0.007], [0.006, 0.018], [0, 0.026], [-0.006, 0.018], [-0.007, 0.007]], 0.0016, ink('#5f9a4c')).place([0.001, R * 1.85, 0], [0.5, 0.4, -1.2]) // prettier-ignore
      // (bitten where it was bitten before)
      const mouth = { at: [0, R * 1.05, R * (o.style ? 0.62 : 0.96)] as V3, along: [0, 0, 1] as V3 }
      // (its stem out of the palm, the side one bites between the thumb and the fingers)
      return { parts: [s, stem, leaf], grip: { at: [0, R * 0.4, 0], along: [0, 0, 1], out: [0, 1, 0], palm: true }, mouth }
    },
  ],
  teaspoon: [
    'כף אוכל',
    ['כף', 'מזלג'],
    (o) => {
      // (level: the bowl on the thumb's side)
      const L = 0.19 * o.long
      const arm = tube([[0, 0.03, 0.003], [0, 0.06, 0.007], [0, L * 0.7, 0.003], [0, L, 0]], [0.0022, 0.0022, 0.0034, 0.005], { seg: 7, steps: 3, round: [0.001, 0.003] }).fill(STEEL) // prettier-ignore
      const grip: Grip = { at: [0, L * 0.72, 0], along: [0, -1, 0], out: [1, 0, 0] }
      if (o.style) {
        const metal = [arm, sheet([[-0.009, 0.026], [0.009, 0.026], [0.0085, 0.036], [0.003, 0.05], [-0.003, 0.05], [-0.0085, 0.036]], 0.0024, STEEL).place([0, 0, 0.003])] // prettier-ignore
        for (const x of [-0.0075, -0.0025, 0.0025, 0.0075]) metal.push(tube([[x, 0.03, 0.003], [x, 0.014, 0.002], [x * 0.95, 0, 0.004]], [0.0013, 0.0013, 0.0008], { seg: 5, steps: 2, round: [0.0005, 0.0005] }).fill(STEEL)) // prettier-ignore
        return { parts: [blob(0.009, 1).fill(ink('#d98a3a')).place([0, 0.008, 0.005])], metal, grip }
      }
      const bowl = loft([[0, 0.4], [0.008, 0.85], [0.022, 1], [0.034, 0.7], [0.043, 0.25]].map(([y, k]) => ({ c: [0, y, 0] as V3, rx: 0.0145 * k * o.big, ry: 0.0045 })), { seg: 12, steps: 2, up: [0, 0, 1], round: [0.003, 0.002] }).fill(STEEL) // prettier-ignore
      return { parts: [blob(0.011, 2).fill(ink('#c9782f')).place([0, 0.021, 0.003], [0, 0, 0], [0.95, 1.25, 0.5])], metal: [arm, bowl], grip }
    },
  ],
  bag: [
    'שקית קניות',
    ['נייר', 'בד'],
    (o) => {
      const [w, h, d] = [0.26 * o.big, 0.3 * o.big, 0.13 * o.big]
      const c = o.style ? mixC(o.main, [1, 0.96, 0.88], 0.35) : ink('#c79f6a')
      const open = (k: number, y: number): [number, number, number] => [(w / 2) * k, y, (d / 2) * k]
      const q = o.style ? 3.2 : 12
      const body =
        tub([open(0.97, 0), open(1, 0.02), open(1, h * 0.36), open(1, h * 0.37), open(1, h * 0.63), open(1, h * 0.64), open(o.style ? 0.96 : 1, h), open(0.965 * (o.style ? 0.96 : 1), h), open(0.955, h * 0.5), open(0.93, 0.012)], q, c) // prettier-ignore
          .shade((x, y, z) => (Math.hypot(x / w, z / d) < 0.42 && y > 0.02 ? 0.72 : 0.94 + 0.08 * Math.sin(y * 45 + x * 30)))
      if (!o.style) body.blend(o.main, (x, y, z) => (Math.abs(y - h * 0.5) < h * 0.135 && Math.hypot(x / w, z / d) > 0.49 ? 0.85 : 0))
      const parts: Shape[] = [body]
      for (const s of [-1, 1]) parts.push(tube(Array.from({ length: 9 }, (_, k): V3 => [Math.cos((k / 8) * Math.PI) * w * 0.22, h * 0.94 + Math.sin((k / 8) * Math.PI) ** 0.7 * (0.075 + (o.style ? 0.05 : 0)), s * d * 0.475 * (1 - 0.86 * Math.sin((k / 8) * Math.PI))]), o.style ? 0.0072 : 0.0042, { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(o.style ? dark(c, 0.8) : dark(c, 0.7))) // prettier-ignore
      // what was bought looks out: a loaf, greens, a red fruit
      parts.push(tube([[-w * 0.2, h * 0.4, 0], [-w * 0.24, h + 0.07, 0.004]], [0.03, 0.026], { seg: 10, steps: 2, round: [0.01, 0.018] }).fill(ink('#b9763a')).shade((x, y) => (Math.abs(((y + x) * 26) % 1) < 0.3 ? 1.25 : 1))) // prettier-ignore
      for (let k = 0; k < 4; k++) parts.push(tube([[w * 0.12 + k * 0.012, h * 0.5, 0.012 * (k - 1.5)], [w * 0.16 + k * 0.014, h + 0.05 + 0.018 * (k % 3), 0.014 * (k - 1.5)], [w * (0.18 + 0.06 * k), h + 0.09, 0.02 * (k - 1.5)]], [0.006, 0.0095, 0.004], { seg: 6, steps: 2, round: [0.002, 0.004] }).fill(ink(k % 2 ? '#5f9a4c' : '#79b05a'))) // prettier-ignore
      parts.push(
        blob(0.03, 2)
          .fill(ink('#c8473f'))
          .place([w * 0.3, h * 0.97, 0]),
      )
      parts.push(box(w * 0.86, 0.02, d * 0.8, dark(c, 0.55)).place([0, h * 0.86, 0]))
      return { parts, grip: { at: [0, h * 0.94 + 0.072 + (o.style ? 0.05 : 0), 0], along: [1, 0, 0], out: [0, -1, 0] }, hangs: true }
    },
  ],
  jug: [
    'כד',
    ['חרס', 'חלב'],
    (o) => {
      const b = o.big
      const c = o.style ? STEEL : mixC(ink('#b0683f'), o.main, 0.15)
      const line: [number, number][] = o.style ? [[0.07, 0], [0.08, 0.012], [0.08, 0.15], [0.05, 0.19], [0.05, 0.225], [0.06, 0.235]] : [[0.05, 0], [0.085, 0.05], [0.0945, 0.085], [0.095, 0.0875], [0.095, 0.107], [0.0945, 0.1095], [0.075, 0.16], [0.042, 0.2], [0.05, 0.235]] // prettier-ignore
      const body = pot(
        line.map(([r, y]): [number, number] => [r * b, y * b]),
        0.006,
        c,
        o.style ? [0.96, 0.94, 0.88] : dark(c, 0.5),
        20,
      )
      if (!o.style) body.blend(mixC(c, [1, 0.95, 0.85], 0.65), (_x, y) => (y > 0.086 * b && y < 0.1085 * b ? 0.9 : 0))
      // (its lip: drawn out in front)
      body.warp((x, y, z) => [x, y, z + (z > 0 && y > 0.19 * b ? ((y - 0.19 * b) / (0.045 * b)) * 0.022 * (z / 0.05) ** 2 : 0)])
      const ear = tube([[0, 0.205 * b, -0.04 * b], [0, 0.22 * b, -0.085 * b], [0, 0.17 * b, -0.125 * b], [0, 0.1 * b, -0.115 * b], [0, 0.07 * b, -0.075 * b]], [0.0085, 0.01, 0.0105, 0.0095, 0.008], { seg: 8, steps: 3, round: [0.003, 0.003] }).fill(o.style ? IRON : c) // prettier-ignore
      return { parts: o.style ? [] : [body, ear], metal: o.style ? [body, ear] : [], grip: { at: [0, 0.155 * b, -0.12 * b], along: [0, 1, 0], out: [0, 0, 1] }, hangs: true }
    },
  ],
  rag: [
    'מטלית',
    ['משבצות', 'פסים'],
    (o) => {
      const [n, m] = [12, 10]
      const R = 0.085 * o.big
      const s = new Shape()
      const high = (u: number, v: number) => 0.014 + 0.008 * Math.sin(u * 5 + v * 3) + 0.007 * Math.sin(v * 7 - u * 2) + 0.014 * Math.max(0, 1 - Math.hypot(u, v) * 1.6)
      const top: number[][] = []
      const low: number[][] = []
      for (const [list, y] of [
        [top, 1],
        [low, 0],
      ] as const)
        for (let i = 0; i <= n; i++) {
          list.push([])
          for (let j = 0; j <= m; j++) {
            const [u, v] = [(i / n) * 2 - 1, (j / m) * 2 - 1]
            const far = 1 + 0.12 * Math.sin(Math.atan2(u, v) * 5)
            const check = o.style ? (j % 3 === 0 ? 1 : 0) : ((i % 4 < 2 ? 1 : 0) + (j % 4 < 2 ? 1 : 0)) / 2
            list[i].push(s.vertex(u * R * far, y ? high(u, v) : high(u, v) - 0.006, v * R * 0.8 * far, mixC([0.94, 0.92, 0.86], o.main, check)))
          }
        }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          s.tri(top[i][j], top[i][j + 1], top[i + 1][j])
          s.tri(top[i + 1][j], top[i][j + 1], top[i + 1][j + 1])
          s.tri(low[i][j], low[i + 1][j], low[i][j + 1])
          s.tri(low[i + 1][j], low[i + 1][j + 1], low[i][j + 1])
        }
      const edge = (a: number, b: number, c: number, d: number) => {
        s.tri(a, b, c)
        s.tri(b, d, c)
      }
      for (let i = 0; i < n; i++) {
        edge(top[i][0], top[i + 1][0], low[i][0], low[i + 1][0])
        edge(top[i + 1][m], top[i][m], low[i + 1][m], low[i][m])
      }
      for (let j = 0; j < m; j++) {
        edge(top[0][j + 1], top[0][j], low[0][j + 1], low[0][j])
        edge(top[n][j], top[n][j + 1], low[n][j], low[n][j + 1])
      }
      return { parts: [s], grip: { at: [0, 0.042, 0], along: [0, 0, 1], out: [0, -1, 0], palm: true } }
    },
  ],
}
