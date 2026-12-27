import { blob, loft, merge, Shape, squircle, tube, type V3 } from '../../../src/lib/sculpt'
import { at, box, BRASS, dark, EDGE, ink, IRON, mixC, page, pole, sheet, STEEL, type Grip, type Tool } from './kit'

// Things of leisure: to read and write, to play, to give, to take a picture.

export const PLAY: Record<string, Tool> = {
  book: [
    'ספר',
    ['ספר', 'ספר תמונות'],
    (o) => {
      const [w, h, t] = [0.145 * o.big, 0.205 * o.big, 0.026]
      // open like a bird
      const half = (s: 1 | -1) => {
        const cover = box(w, h, 0.005, o.main, 14).place([(s * w) / 2, 0, -0.004])
        const leaves = (o.style ? page(w * 0.94, h * 0.95, t * 0.62, ink('#efe6d2')) : box(w * 0.94, h * 0.95, t * 0.62, ink('#efe6d2'), 14)).place([(s * w * 0.94) / 2, h * 0.025, t * 0.3])
        if (o.style) {
          // (pictures: a green hill, a sun, a house)
          const [cx, cy] = [(s * w) / 2, h * 0.55]
          leaves.paint((x, y, z) => {
            if (z < t * 0.5 || Math.abs(x - cx) > w * 0.38 || Math.abs(y - cy) > h * 0.34) return null
            const [u, q] = [(x - cx) / (w * 0.38), (y - cy) / (h * 0.34)]
            if (s > 0 && Math.hypot(u - 0.4, q - 0.45) < 0.32) return ink('#e8b43a')
            if (s < 0 && Math.abs(u) < 0.4 && q < 0.25 + 0.4 * (0.4 - Math.abs(u)) && q > -0.45) return q > 0.1 ? ink('#c8473f') : ink('#f1ead8')
            return q < -0.35 + 0.18 * Math.sin(u * 3 + s) ? ink('#5f9a4c') : ink('#8fc0dc')
          })
        }
        for (let k = 0; k < (o.style ? 0 : 9); k++) {
          const y = h * (0.18 + 0.075 * k)
          leaves.blend(ink('#8d8474'), (x, yy, z) => (z > t * 0.55 && Math.abs(yy - y) < 0.003 && Math.abs(Math.abs(x) - w / 2) < w * 0.33 ? 0.6 : 0))
        }
        return merge(cover, leaves).place([0, 0, 0], [0, -s * 0.34, 0])
      }
      return { parts: [half(1), half(-1), box(0.014, h, 0.012, dark(o.main, 0.8), 6).place([0, 0, -0.004])], grip: at(h * 0.35, -0.012), both: w * 1.5 }
    },
  ],
  pencil: [
    'עיפרון',
    ['עיפרון', 'עט'],
    (o) => {
      const grip: Grip = { ...at(0.05), along: [0, -1, 0] }
      const body = pole(0.022, 0.165, o.style ? 0.0052 : 0.0044, o.main, { swell: 0 })
      if (o.style) {
        const nib = tube([[0, 0.026, 0], [0, 0.006, 0], [0, 0, 0]], [0.0046, 0.002, 0.0008], { seg: 8, steps: 1, round: [0.001, 0.0005] }).fill(BRASS) // prettier-ignore
        const clip = tube([[0, 0.16, 0.004], [0, 0.158, 0.0085], [0, 0.118, 0.0072]], 0.0013, { seg: 5, steps: 2, round: [0.001, 0.001] }).fill(BRASS) // prettier-ignore
        return { parts: [body.blend(BRASS, (_x, y) => (Math.abs(y - 0.105) < 0.004 ? 1 : 0))], metal: [nib, clip], grip }
      }
      const tip = tube([[0, 0.024, 0], [0, 0.002, 0]], [0.0044, 0.0008], { seg: 7, steps: 1, round: [0.001, 0.001] }).paint((_x, y) => (y < 0.008 ? [0.05, 0.05, 0.05] : ink('#d8b684'))) // prettier-ignore
      const rubber = tube([[0, 0.163, 0], [0, 0.178, 0]], 0.0046, { seg: 8, steps: 1, round: [0.002, 0.002] }).paint((_x, y) => (y < 0.169 ? BRASS : ink('#d98a8a'))) // prettier-ignore
      return { parts: [body, tip, rubber], grip }
    },
  ],
  paint: [
    'מכחול',
    ['עגול', 'שטוח'],
    (o) => {
      const tip = loft([[0, 0.25], [0.012, 0.8], [0.03, 1], [0.045, 0.8]].map(([y, k]) => ({ c: [0, y, 0] as V3, rx: 0.0105 * k * o.big, ry: 0.0085 * k * o.big })), { seg: 9, steps: 2, up: [0, 0, 1], round: [0.004, 0.003] }).paint((_x, y) => (y < 0.024 ? o.main : ink('#6b4a30'))) // prettier-ignore
      if (o.style) {
        // a wall's: wide and flat
        const w = 0.042 * o.big
        const hair = loft([[0, 0.94, 0.5], [0.02, 1, 0.8], [0.06, 0.96, 1]].map(([y, a, b]) => ({ c: [0, y, 0] as V3, rx: w * a, ry: 0.012 * b })), { seg: 16, steps: 2, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, 5) }).paint((x, y) => (y < 0.03 + 0.006 * Math.sin(x * 260) ? o.main : ink('#5a4030'))) // prettier-ignore
        const handle = loft([[0.085, 0.9, 0.9], [0.1, 0.5, 0.9], [0.13, 0.24, 1], [0.18, 0.3, 1.1], [0.215, 0.2, 0.8]].map(([y, a, b]) => ({ c: [0, y * (0.6 + 0.4 * o.long), 0] as V3, rx: w * a, ry: 0.0085 * b })), { seg: 10, steps: 2, up: [0, 0, 1], round: [0.003, 0.005] }).fill(o.wood) // prettier-ignore
        return { parts: [hair, handle], metal: [box(2 * w * 1.02, 0.036, 0.027, STEEL, 9).place([0, 0.054, 0])], grip: { ...at(0.13), along: [0, -1, 0] } }
      }
      return { parts: [tip, pole(0.07, 0.26 * o.long, 0.0062, o.wood)], metal: [tube([[0, 0.04, 0], [0, 0.08, 0]], [0.0092 * o.big, 0.0068], { seg: 9, steps: 1, round: [0.002, 0.002] }).fill(BRASS)], grip: { ...at(0.12), along: [0, -1, 0] } } // prettier-ignore
    },
  ],
  rod: [
    'חכה',
    ['עם סליל', 'במבוק'],
    (o) => {
      const L = 1.75 * o.long
      const stick = tube([[0, 0, 0], [0, 0.35, 0], [0, L * 0.6, 0.02], [0, L, 0.13]], [0.0135, 0.0115, 0.0065, 0.0022], { seg: 7, steps: 4, round: [0.006, 0.002] }).paint((_x, y) => (y < 0.3 ? ink('#b58a5a') : Math.abs((y * 5) % 1) < 0.08 ? BRASS : o.main)) // prettier-ignore
      if (o.style) {
        // a bamboo cane, the line wound on its tip and hanging with a float
        const cane = tube(Array.from({ length: 8 }, (_, k): V3 => [0, (L * k) / 7, 0.1 * (k / 7) ** 3]), Array.from({ length: 8 }, (_, k) => 0.0135 - 0.0105 * (k / 7)), { seg: 7, steps: 2, round: [0.006, 0.002] }).fill(ink('#c9a45a')).shade((_x, y) => (Math.abs((y * 6) % 1) < 0.07 ? 0.6 : 1)) // prettier-ignore
        const line = tube([[0, L - 0.012, 0.098], [0, L - 0.04, 0.115], [0, L - 0.62, 0.12]], 0.0011, { seg: 4, steps: 2, round: [0.0005, 0.0005] }).fill([0.85, 0.85, 0.82]) // prettier-ignore
        const cork = blob(0.017, 2)
          .paint((_x, y) => (y > 0 ? o.main : [0.92, 0.9, 0.84]))
          .place([0, L - 0.62, 0.12], [0, 0, 0], [1, 1.35, 1])
        return { parts: [cane, line, cork], grip: at(0.2), second: at(0.08) }
      }
      const reel = tube([[-0.018, 0.33, 0.035], [0.018, 0.33, 0.035]], 0.026, { seg: 14, steps: 1, caps: [true, true] }).fill(IRON) // prettier-ignore
      const foot = tube([[0, 0.33, 0], [0, 0.33, 0.03]], 0.006, { seg: 6, steps: 1, round: [0.002, 0.002] }).fill(IRON) // prettier-ignore
      return { parts: [stick], metal: [reel, foot], grip: at(0.2), second: at(0.08) }
    },
  ],
  flowers: [
    'זר פרחים',
    ['זר מעורב', 'חרציות'],
    (o, d) => {
      const parts: Shape[] = []
      const green = ink('#4f7a3a')
      const inks = [o.main, ink(d.pick(['#e8b43a', '#f1ead8', '#c8558a', '#7a62b0'])), ink(d.pick(['#f1ead8', '#d8604a', '#8fb0d8']))]
      if (o.style) {
        // daisies: white rays, a full yellow eye, leaves among them
        const m = Math.round(7 * o.big)
        for (let k = 0; k < m; k++) {
          const a = k * 2.4
          const q = 0.085 * Math.sqrt(k / m) * o.big
          const [x, z] = [Math.sin(a) * q, Math.cos(a) * q]
          const y = 0.31 - q * 0.6 + d.in(-0.02, 0.02)
          parts.push(tube([[x * 0.12, 0, z * 0.12], [x * 0.15, 0.1, z * 0.15], [x, y, z]], 0.0032, { seg: 5, steps: 2, round: [0.001, 0.001] }).fill(green)) // prettier-ignore
          const rays = loft([[0, 0.009], [0.004, 0.036], [0.009, 0.037], [0.007, 0.006]].map(([h, w]) => ({ c: [0, h, 0] as V3, rx: w, ry: w })), { seg: 22, steps: 1, caps: [true, true], shape: (w, t) => (t > 0.2 && t < 0.9 ? 0.86 + 0.16 * Math.cos(w * 11) : 1) }).fill([0.95, 0.93, 0.87]) // prettier-ignore
          const eye = blob(0.0125, 1).fill(ink('#e0a02c')).place([0, 0.008, 0], [0, 0, 0], [1, 0.6, 1])
          parts.push(merge(rays, eye).place([x, y, z], [z * 6, 0, -x * 6], d.in(0.9, 1.2)))
          if (k % 2) parts.push(sheet([[0, 0], [0.012, 0.03], [0.008, 0.07], [0, 0.09], [-0.008, 0.07], [-0.012, 0.03]], 0.003, green).place([x * 0.3, 0.12, z * 0.3], [z * 5, a, -x * 5])) // prettier-ignore
        }
        parts.push(loft([{ c: [0, 0.07, 0], rx: 0.019, ry: 0.019 }, { c: [0, 0.1, 0], rx: 0.021, ry: 0.021 }], { seg: 10, steps: 1, caps: [true, true] }).fill(o.main)) // prettier-ignore
        return { parts, grip: at(0.05) }
      }
      const n = Math.round(9 * o.big)
      for (let k = 0; k < n; k++) {
        const a = k * 2.4
        const r = 0.085 * Math.sqrt(k / n) * o.big
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
        const y = 0.3 - r * 0.6 + d.in(-0.02, 0.02)
        parts.push(tube([[x * 0.12, 0, z * 0.12], [x * 0.15, 0.1, z * 0.15], [x, y, z]], 0.0032, { seg: 5, steps: 2, round: [0.001, 0.001] }).fill(green)) // prettier-ignore
        const c = inks[k % 3]
        const petals = 6
        const f = loft([{ c: [0, 0, 0], rx: 0.006, ry: 0.006 }, { c: [0, 0.006, 0], rx: 0.026, ry: 0.026 }, { c: [0, 0.012, 0], rx: 0.024, ry: 0.024 }, { c: [0, 0.009, 0], rx: 0.004, ry: 0.004 }], { seg: petals * 3, steps: 1, caps: [true, true], shape: (q, t) => (t > 0.2 && t < 0.9 ? 0.78 + 0.26 * Math.cos(q * petals) : 1) }).fill(c) // prettier-ignore
        const eye = blob(0.0075, 1).fill(k % 3 === 1 ? ink('#8a5a24') : ink('#e8b43a')).place([0, 0.011, 0], [0, 0, 0], [1, 0.7, 1]) // prettier-ignore
        parts.push(merge(f, eye).place([x, y, z], [z * 6, 0, -x * 6], d.in(0.95, 1.3)))
      }
      parts.push(loft([{ c: [0, 0.075, 0], rx: 0.017, ry: 0.017 }, { c: [0, 0.1, 0], rx: 0.0185, ry: 0.0185 }], { seg: 10, steps: 1, caps: [true, true] }).fill(ink('#d8604a'))) // prettier-ignore
      return { parts, grip: at(0.05) }
    },
  ],
  ball: [
    'כדור',
    ['פסים', 'נקודות'],
    (o) => {
      const R = 0.105 * o.big
      const s = blob(R, 3).fill(o.main).pattern((x, _y, z) => 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3) * Math.min(1, (Math.hypot(x, z) / R) * 1.5), [0.88, 0.85, 0.78]) // prettier-ignore
      if (o.style) {
        const dots = Array.from({ length: 14 }, (_, k): V3 => {
          const y = 1 - (2 * (k + 0.5)) / 14
          return [Math.sin(k * 2.4) * Math.sqrt(1 - y * y), y, Math.cos(k * 2.4) * Math.sqrt(1 - y * y)]
        })
        s.fill(o.main).blend([0.93, 0.9, 0.82], (x, y, z) => (Math.max(...dots.map((q) => (q[0] * x + q[1] * y + q[2] * z) / R)) - 0.93) * 60)
      }
      return { parts: [s.place([0, R, 0])], grip: at(R), both: 2 * R }
    },
  ],
  guitar: [
    'גיטרה',
    ['קלאסית', 'קטנה'],
    (o) => {
      // up along its neck; strings to +z
      const k = (o.style ? 0.74 : 0.92) * o.big
      const pale = o.style ? mixC(o.main, [1, 0.93, 0.8], 0.25) : ink('#d09a52')
      const deep = o.style ? dark(o.main, 0.7) : dark(o.wood, 0.75)
      const half = 0.045 * k
      const wide = (t: number) => {
        // the waist: two rounds, the lower one wider
        const low = 0.185 * Math.sqrt(Math.max(0, 1 - ((t - 0.3) / 0.3) ** 2))
        const up = 0.138 * Math.sqrt(Math.max(0, 1 - ((t - 0.77) / 0.23) ** 2))
        const mid = t > 0.35 && t < 0.72 ? 0.112 + 0.075 * ((t - 0.57) / 0.2) ** 2 : 0
        return Math.max(low, up, Math.min(mid, 0.186)) * k
      }
      const H = 0.47 * k
      const side: [number, number][] = []
      for (let q = 0; q <= 16; q++) side.push([Math.max(0.03 * k, wide(0.5 - 0.5 * Math.cos((q / 16) * Math.PI))), (0.5 - 0.5 * Math.cos((q / 16) * Math.PI)) * H])
      const s = new Shape()
      const line = [
        ...side,
        ...side
          .slice()
          .reverse()
          .map(([x, y]): [number, number] => [-x, y]),
      ]
      const n = line.length
      const ring = (z: number, q: number, c: V3) => line.map(([x, y]) => s.vertex(x * q, H * 0.48 + (y - H * 0.48) * q, z, c))
      const rs = [ring(half * 0.97, 0.45, pale), ring(half, 0.97, pale), ring(half * 0.93, 1, deep), ring(-half * 0.93, 1, deep), ring(-half, 0.97, deep), ring(-half, 0.45, deep)]
      const [a, b] = [s.vertex(0, H * 0.48, half * 0.97, pale), s.vertex(0, H * 0.48, -half, deep)]
      for (let q = 0; q < n; q++) {
        const j = (q + 1) % n
        s.tri(a, rs[0][q], rs[0][j])
        for (let g = 0; g < 5; g++) {
          s.tri(rs[g][q], rs[g + 1][q], rs[g][j])
          s.tri(rs[g][j], rs[g + 1][q], rs[g + 1][j])
        }
        s.tri(b, rs[5][j], rs[5][q])
      }
      const hole = tube([[0, H * 0.62, half * 0.95], [0, H * 0.62, half + 0.0012]], 0.043 * k, { seg: 20, steps: 1, caps: [true, true] }).fill([0.09, 0.06, 0.04]) // prettier-ignore
      const rose = tube(Array.from({ length: 21 }, (_, q): V3 => [Math.sin((q / 20) * Math.PI * 2) * 0.048 * k, H * 0.62 + Math.cos((q / 20) * Math.PI * 2) * 0.048 * k, half + 0.0005]), 0.0032, { seg: 5, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(o.main) // prettier-ignore
      const bridge = box(0.105 * k, 0.018 * k, 0.012, deep, 9).place([0, H * 0.24, half + 0.004])
      const top = H + 0.36 * k
      const neck = loft([{ c: [0, H * 0.74, half * 0.75], rx: 0.028 * k, ry: 0.0145 * k }, { c: [0, H, half * 0.62], rx: 0.0265 * k, ry: 0.0145 * k }, { c: [0, top, half * 0.62], rx: 0.0225 * k, ry: 0.0125 * k }], { seg: 10, steps: 1, up: [0, 0, 1], caps: [true, true] }).fill(deep) // prettier-ignore
      const board = box(0.049 * k, top - H * 0.72, 0.006, [0.12, 0.08, 0.06], 12).place([0, H * 0.72, half * 0.62 + 0.0145 * k])
      board.blend(BRASS, (_x, y) => (Math.abs(((y - H) / (0.045 * k)) % 1) < 0.1 ? 0.8 : 0))
      const head = box(0.066 * k, 0.12 * k, 0.017, deep, 7).place([0, top - 0.012, half * 0.6 - 0.004], [-0.22, 0, 0])
      const parts = [s, hole, rose, bridge, neck, board, head]
      const metal: Shape[] = []
      for (let q = 0; q < 6; q++) {
        const x = (q - 2.5) * 0.0062 * k
        metal.push(tube([[x * 1.35, H * 0.24 + 0.008, half + 0.0115], [x, top, half * 0.62 + 0.0145 * k + 0.007]], 0.0007, { seg: 3, steps: 1, caps: [true, true] }).fill([0.9, 0.88, 0.8])) // prettier-ignore
        const [px, py] = [(q < 3 ? -1 : 1) * 0.033 * k, top + (0.018 + 0.032 * (q % 3)) * k]
        metal.push(tube([[px * 0.7, py, half * 0.6 - (py - top) * 0.21], [px * 1.42, py, half * 0.6 - (py - top) * 0.21]], [0.0035, 0.0058], { seg: 6, steps: 1, round: [0.002, 0.003] }).fill(EDGE)) // prettier-ignore
      }
      return {
        parts,
        metal,
        solid: { at: [0, H * 0.46, 0], half: [0.165 * k, H * 0.46, half] },
        second: { at: [0, H * 0.58, half + 0.03], along: [0, 1, 0], out: [-1, 0, 0] },
        grip: { at: [0, H + 0.24 * k, half * 0.5], along: [0, -1, 0], out: [-1, 0, 0] },
      }
    },
  ],
  phone: [
    'טלפון',
    ['חכם', 'עם מקשים'],
    (o) => {
      if (o.style) {
        // one with keys and a short aerial
        const [w, h, d] = [0.05 * o.big, 0.118 * o.big, 0.019]
        const body = box(w, h, d, o.main, 9)
        const glass = box(w * 0.74, h * 0.26, 0.002, [0.62, 0.74, 0.5], 10).place([0, h * 0.62, d / 2])
        const keys: ReturnType<typeof box>[] = []
        for (let k = 0; k < 12; k++) keys.push(box(w * 0.2, h * 0.072, 0.003, [0.93, 0.92, 0.88], 10).place([((k % 3) - 1) * w * 0.27, h * (0.1 + 0.115 * Math.floor(k / 3)), d / 2]))
        const aerial = tube([[-w * 0.33, h * 0.95, 0], [-w * 0.33, h * 1.2, 0]], [0.0052, 0.0044], { seg: 8, steps: 1, round: [0.001, 0.003] }).fill(dark(o.main, 0.6)) // prettier-ignore
        return { parts: [body, glass, ...keys, aerial], grip: { at: [0, h * 0.42, -0.016], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
      }
      const [w, h, d] = [0.068 * o.big, 0.142 * o.big, 0.009]
      const body = box(w, h, d, o.main, 9)
      const glass = box(w * 0.93, h * 0.95, 0.002, [0.05, 0.07, 0.1], 10).place([0, h * 0.025, d / 2])
      // (lit: a line of icons)
      const lit = page(w * 0.86, h * 0.87, 0.0016, [0.32, 0.5, 0.72]).place([0, h * 0.065, d / 2 + 0.0008])
      lit.paint((x, y, z) =>
        z < d / 2 + 0.001 ? null : Math.sin((x / w) * 24 + 1.5) > 0.35 && y < h * 0.5 && Math.sin((y / h) * 40) > 0.2 ? ([1, 0.95, 0.8] as V3) : mixC([0.25, 0.45, 0.72], [0.9, 0.62, 0.45], y / h),
      )
      const eye = tube([[w * 0.28, h * 0.88, -d / 2 + 0.002], [w * 0.28, h * 0.88, -d / 2 - 0.0025]], 0.0068, { seg: 10, steps: 1, round: [0.001, 0.001] }).fill([0.06, 0.06, 0.08]) // prettier-ignore
      return { parts: [body, glass, lit, eye], grip: { at: [0, h * 0.42, -0.012], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
    },
  ],
  camera: [
    'מצלמה',
    ['ישנה', 'חדשה'],
    (o) => {
      const b = o.big
      const [w, h, d] = [0.135 * b, 0.082 * b, 0.045 * b]
      const black: V3 = [0.08, 0.08, 0.09]
      const skin = o.style ? black : o.wood
      const parts = [box(w, h * 0.62, d, skin, 7).place([0, h * 0.06, 0])]
      const metal = [box(w * 0.995, h * 0.1, d * 0.98, o.style ? black : STEEL, 7), box(w * 0.995, h * 0.3, d * 0.98, o.style ? black : EDGE, 7).place([0, h * 0.66, 0])]
      const lens = [
        [0.031, 0.02, 0],
        [0.028, 0.042, 1],
        [0.023, 0.052, 0],
      ]
      for (const [q, z, k] of lens) metal.push(tube([[0, h * 0.42, d * 0.3], [0, h * 0.42, d / 2 + z * b]], q * b, { seg: 18, steps: 1, round: [0.002, 0.003] }).fill(k ? (o.style ? o.main : STEEL) : black)) // prettier-ignore
      parts.push(tube([[0, h * 0.42, d / 2 + 0.04 * b], [0, h * 0.42, d / 2 + 0.0555 * b]], 0.0175 * b, { seg: 16, steps: 1, round: [0.002, 0.005] }).fill([0.16, 0.2, 0.36])) // prettier-ignore
      metal.push(box(0.045 * b, 0.02 * b, d * 0.8, o.style ? black : EDGE, 6).place([0, h * 0.94, 0]))
      metal.push(tube([[w * 0.34, h * 0.93, 0], [w * 0.34, h * 1.07, 0]], 0.0095 * b, { seg: 10, steps: 1, round: [0.002, 0.002] }).fill(o.style ? o.main : STEEL)) // prettier-ignore
      metal.push(tube([[-w * 0.33, h * 0.93, 0], [-w * 0.33, h * 1.04, 0]], 0.0125 * b, { seg: 12, steps: 1, round: [0.002, 0.002] }).fill(IRON)) // prettier-ignore
      return { parts, metal, both: w, grip: { at: [0, h * 0.45, -0.004], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
  balloon: [
    'בלון',
    ['עגול', 'לב'],
    (o) => {
      const R = 0.125 * o.big
      const y = 0.95 * o.long
      const line = tube([[0, 0, 0], [0.008, 0.2, 0], [-0.012, 0.5, 0.006], [0, y - R * (o.style ? 0.95 : 1.2), 0]], 0.0013, { seg: 4, steps: 5, round: [0.0005, 0.0005] }).fill([0.93, 0.92, 0.88]) // prettier-ignore
      const s = blob(R, 3)
      if (o.style) s.warp((x, yy, z) => [x * 1.12, yy * 1.05 + (Math.abs(x) * 0.62 - 0.03) * (yy > -R * 0.4 ? 1 : 0.4), z * 0.62])
      else s.warp((x, yy, z) => [x, yy * (yy < 0 ? 1.32 : 1.04), z])
      s.fill(o.main).blend([1, 1, 1], (x, yy, z) => 0.75 * Math.max(0, 1 - Math.hypot(x + R * 0.38, yy - R * 0.42, (z - R * (o.style ? 0.5 : 0.8)) * 0.6) / (R * 0.24)))
      const knot = tube([[0, -R * (o.style ? 1.0 : 1.24), 0], [0, -R * (o.style ? 1.18 : 1.38), 0]], [0.004, 0.011], { seg: 8, steps: 1, round: [0.002, 0.001] }).fill(dark(o.main, 0.8)) // prettier-ignore
      return { parts: [line, merge(s, knot).place([0, y + R * 0.12, 0])], grip: { at: [0, 0.02, 0], along: [0, 1, 0], out: [0, 0, 1] }, hangs: true }
    },
  ],
  kite: [
    'עפיפון',
    ['מעוין', 'משולש'],
    (o, d) => {
      // a reel in the hand, the line up to it, and it high up in the wind
      const [y, z] = [1.75 * o.long, 1.5 * o.long]
      const w = 0.27 * o.big
      const line = tube([[0, 0.03, 0], [0, y * 0.38, z * 0.5], [0, y, z]], 0.0014, { seg: 4, steps: 7, round: [0.0005, 0.0005] }).fill([0.94, 0.93, 0.9]) // prettier-ignore
      const reel = tube([[-0.055, 0.015, 0], [-0.035, 0.015, 0], [-0.03, 0.015, 0], [0.03, 0.015, 0], [0.035, 0.015, 0], [0.055, 0.015, 0]], [0.0105, 0.0105, 0.018, 0.018, 0.0105, 0.0105], { seg: 9, steps: 1, round: [0.004, 0.004] }).paint((x) => (Math.abs(x) < 0.031 ? [0.94, 0.93, 0.9] : o.wood)) // prettier-ignore
      const other = ink(d.pick(['#e8b43a', '#f1ead8', '#c8558a', '#8fb0d8']))
      const out: [number, number][] = o.style
        ? [
            [-w * 1.35, -w * 0.5],
            [0, -w * 0.25],
            [w * 1.35, -w * 0.5],
            [0, w * 0.85],
          ]
        : [
            [0, -w * 1.45],
            [w, w * 0.2],
            [0, w],
            [-w, w * 0.2],
          ]
      // (each edge in small steps, so that its colours have clean edges)
      const fine = out.flatMap(([x, yy], k): [number, number][] => {
        const [nx, ny] = out[(k + 1) % out.length]
        return [0, 1, 2, 3].map((q) => [x + ((nx - x) * q) / 4, yy + ((ny - yy) * q) / 4])
      })
      const sail = sheet(fine, 0.004, o.main, (x) => -0.12 * Math.abs(x)).paint((x, yy) => (x > 0.001 === yy > w * 0.12 ? other : o.main))
      const bones = [tube([[0, out[o.style ? 1 : 0][1] + 0.004, 0.003], [0, out[o.style ? 3 : 2][1] - 0.004, 0.003]], 0.0042, { seg: 5, steps: 1, round: [0.002, 0.002] }).fill(o.wood)] // prettier-ignore
      const end = out[o.style ? 1 : 0][1]
      const tail = tube(Array.from({ length: 9 }, (_, k): V3 => [Math.sin(k * 0.9) * 0.04 * (k / 8), end + 0.01 - k * 0.075, k * 0.012]), 0.0021, { seg: 4, steps: 2, round: [0.001, 0.001] }).fill(o.wood) // prettier-ignore
      for (let k = 1; k <= 4; k++) for (const s of [-1, 1]) bones.push(sheet([[0, -0.004], [s * 0.045, -0.02], [s * 0.045, 0.02], [0, 0.004]], 0.004, k % 2 ? other : o.main).place([Math.sin(k * 1.8) * 0.04 * (k / 4), end + 0.01 - k * 0.15, k * 0.024])) // prettier-ignore
      const up = merge(sail, tail, ...bones).place([0, y, z], [-0.75, 0, 0])
      return { parts: [reel, line, up], grip: { at: [0, 0.015, 0], along: [1, 0, 0], out: [0, -1, 0] }, hangs: true }
    },
  ],
  letter: [
    'מכתב',
    ['מעטפה', 'דף'],
    (o) => {
      const [w, h] = [0.155 * o.big, 0.105 * o.big]
      if (o.style) {
        const s = page(h * 1.15, w * 1.15, 0.0022, ink('#f3ead6'), 10, 16)
        s.paint((x, y, z) => (z > 0 && Math.abs(x) < h * 0.45 && y > w * 0.12 && y < w * 1.02 && Math.cos((y / (w * 1.15)) * Math.PI * 16) > 0 ? ink('#8a94a0') : null))
        s.warp((x, y, z) => [x, y, z + 0.9 * x * x + 0.006 * Math.sin(y * 30)])
        return { parts: [s], grip: { at: [0, w * 0.2, -0.004], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
      }
      const paper = mixC(ink('#f1e6cc'), o.main, 0.08)
      const s = box(w, h, 0.005, paper, 24)
      const flap = sheet(
        [
          [-w * 0.49, h * 0.985],
          [0, h * 0.42],
          [w * 0.49, h * 0.985],
        ],
        0.0024,
        dark(paper, 0.93),
      ).place([0, 0, 0.0032])
      const wax = tube(
        [
          [0, h * 0.46, 0.002],
          [0, h * 0.46, 0.0068],
        ],
        0.0115,
        { seg: 12, steps: 1, round: [0.002, 0.002] },
      ).fill(o.main)
      return { parts: [s, flap, wax], grip: { at: [0, h * 0.2, -0.004], along: [0, 1, 0], out: [0, 0, 1], palm: true } }
    },
  ],
  cane: [
    'מקל הליכה',
    ['כפוף', 'ענף'],
    (o) => {
      const L = 0.86
      if (o.style) {
        // a branch: crooked, a knob at its top
        const s = tube([[0.012, 0, 0], [-0.008, L * 0.25, 0.006], [0.014, L * 0.5, -0.006], [-0.006, L * 0.75, 0.004], [0, L * 0.96, 0], [0, L, 0]], [0.0095, 0.0115, 0.0125, 0.0135, 0.0165, 0.024], { seg: 8, steps: 4, round: [0.004, 0.018] }).fill(o.wood).shade((x, y, z) => 0.85 + 0.2 * Math.sin(y * 70 + x * 200) * Math.sin(z * 300 + y * 20)) // prettier-ignore
        const twig = tube([[0.008, L * 0.55, 0], [0.034, L * 0.6, 0.008], [0.044, L * 0.63, 0.012]], [0.0065, 0.0048, 0.003], { seg: 6, steps: 2, round: [0.002, 0.002] }).fill(dark(o.wood, 0.85)) // prettier-ignore
        return { parts: [s, twig], grip: { at: [0, L, 0], along: [0, 0, 1], out: [0, -1, 0] } }
      }
      const hook = tube([[0, 0.02, 0], [0, L * 0.5, 0], [0, L - 0.05, 0], [0, L - 0.005, 0.014], [0, L + 0.012, 0.05], [0, L - 0.004, 0.088], [0, L - 0.035, 0.1]], [0.0095, 0.0105, 0.0115, 0.0125, 0.0135, 0.0125, 0.011], { seg: 9, steps: 3, round: [0.002, 0.006] }).fill(o.wood) // prettier-ignore
      const foot = tube([[0, 0.002, 0], [0, 0.032, 0]], 0.0125, { seg: 9, steps: 1, round: [0.002, 0.003] }).fill([0.1, 0.1, 0.11]) // prettier-ignore
      return { parts: [hook, foot], grip: { at: [0, L + 0.01, 0.046], along: [0, 0, 1], out: [0, -1, 0] } }
    },
  ],
}
