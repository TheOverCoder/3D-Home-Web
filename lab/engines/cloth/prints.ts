import { light, unlike } from './colour'
import { again, any, at, both, disc, drawn, fat, leaf, less, line, MOTIFS, oval, petals, poly, ring, round, star, twin, way, type Draw, type Motif } from './motifs'

// One drawing at one place on a garment: a big hen on a child's shirt, a number on a back, a star badge on a pocket, a
// patch on a knee with its stitches seen, a flower sewn beside a collar. Not a pattern: it is there once. A garment says
// it in five words (Print), and the material finds the place by the garment's own metres (shader.ts).

const { cos, hypot, min, PI, sin } = Math
/** `round`: it goes round the body, a band of it. `patch`: a plain piece of cloth, that only makes sense sewn on. */
export type Drawing = Motif & { he: string; /** its natural colours: main, detail, leaf; what it lies on as a badge */ own: [string, string, string, string]; round?: true; patch?: true }

const arc = (r: number, w: number): Draw => both(ring(0, -0.24, r, w), (_x, y) => y + 0.24)
const wide =
  (y0: number, y1: number): Draw =>
  (_x, y) =>
    min(y - y0, y1 - y)
/** a square with round corners */
const square = (w: number, h: number, r: number): Draw => (x, y) => {
  const [a, b] = [Math.abs(x) - w + r, Math.abs(y) - h + r]
  return r - hypot(Math.max(a, 0), Math.max(b, 0)) - min(Math.max(a, b), 0)
} // prettier-ignore
const flower = (x: number, y: number, s: number, n = 6) => at(petals(n, 0.25, 0.19, 0.62 / n + 0.02), x, y, s)

/** a full heart with a soft tip */
const plump = any(twin(way(0.1, 0.19, 0.0, -0.3, 0.1, -0.12, 0.175, 0.03, 0.185, 0.14)), line(0, -0.36, 0, 0.0, 0.04, 0.2))
const seven = any(line(-0.22, 0.33, 0.24, 0.33, 0.075), way(0.075, 0.08, 0.24, 0.33, 0.1, 0.08, -0.04, -0.36))
const ten = at(any(line(-0.3, 0.33, -0.3, -0.36, 0.075), line(-0.3, 0.34, -0.42, 0.24, 0.06), less(oval(0.14, -0.01, 0.265, 0.42), oval(0.14, -0.01, 0.12, 0.27))), 0.02, 0, 0.88)
const alef = any(line(-0.27, 0.33, 0.27, -0.33, 0.085), way(0.075, 0.09, 0.25, 0.36, 0.26, 0.16, 0.1, -0.09), way(0.09, 0.08, -0.08, 0.1, -0.24, -0.08, -0.25, -0.35))
const bet = any(way(0.085, 0.085, -0.25, 0.3, 0.02, 0.32, 0.17, 0.22, 0.17, -0.02, 0.17, -0.3), line(-0.3, -0.31, 0.33, -0.31, 0.085))
const shin = any(way(0.075, 0.085, 0.31, 0.32, 0.29, 0.02, 0.14, -0.28, -0.12, -0.31, -0.24, -0.1, -0.3, 0.32), way(0.07, 0.06, 0.02, 0.32, 0.01, 0.1, -0.2, -0.1))
/** a number or a letter with a line round it, as on a shirt for games */
const sign = (d: Draw, he: string): Drawing => ({ he, main: d, leaf: fat(d, 0.045), own: ['#f7efdc', '#e0a63a', '#26344a', '#b5402f'] })

export const PRINTS = {
  hen: {
    he: 'תרנגולת',
    own: ['#fbf3e2', '#d2452f', '#d98a2b', '#8fb8c9'],
    leaf: any(line(-0.03, -0.24, -0.05, -0.42, 0.017), line(0.09, -0.24, 0.1, -0.42, 0.017), ...[-0.05, 0.1].flatMap((x) => [-0.075, 0, 0.075].map((d) => line(x, -0.41, x + d, -0.46, 0.013))), poly(-0.29, 0.28, -0.29, 0.18, -0.43, 0.215)),
    main: any(oval(0.03, -0.09, 0.27, 0.2, 0.2), way(0.15, 0.09, -0.1, -0.02, -0.2, 0.1, -0.22, 0.23), leaf(0.1, -0.05, 0.31, 0.36, 0.09), leaf(0.12, -0.05, 0.42, 0.27, 0.09), leaf(0.12, -0.08, 0.47, 0.13, 0.08)),
    detail: any(disc(-0.285, 0.345, 0.042), disc(-0.22, 0.375, 0.052), disc(-0.145, 0.345, 0.042), oval(-0.3, 0.125, 0.03, 0.055), oval(-0.262, 0.13, 0.024, 0.045)),
    dark: any(disc(-0.24, 0.255, 0.021), way(0.008, 0.013, -0.09, -0.02, -0.03, -0.17, 0.12, -0.19, 0.24, -0.06), way(0.006, 0.009, -0.03, -0.03, 0.03, -0.11, 0.1, -0.06), way(0.006, 0.009, 0.06, -0.02, 0.12, -0.1, 0.2, -0.04), line(0.17, 0.06, 0.28, 0.25, 0.006), line(0.2, 0.02, 0.36, 0.2, 0.006)),
  },
  chick: {
    he: 'אפרוח',
    own: ['#f6cb45', '#e07a2c', '#8fae52', '#a9cbe2'],
    leaf: any(leaf(-0.3, -0.42, -0.42, -0.24, 0.03), leaf(-0.27, -0.42, -0.24, -0.2, 0.03), leaf(0.3, -0.42, 0.4, -0.26, 0.03), line(-0.42, -0.42, 0.42, -0.42, 0.012)),
    main: any(oval(0.04, -0.12, 0.25, 0.22, 0.15), disc(-0.09, 0.17, 0.19), leaf(0.18, -0.08, 0.41, 0.07, 0.07), way(0.018, 0.01, -0.08, 0.34, -0.05, 0.41, 0.01, 0.43), way(0.018, 0.01, -0.1, 0.34, -0.12, 0.42, -0.17, 0.44)),
    detail: any(poly(-0.26, 0.2, -0.25, 0.09, -0.38, 0.14), line(-0.03, -0.32, -0.04, -0.41, 0.015), line(0.1, -0.32, 0.1, -0.41, 0.015), line(-0.09, -0.42, 0.01, -0.42, 0.014), line(0.05, -0.42, 0.15, -0.42, 0.014)),
    dark: any(disc(-0.15, 0.21, 0.026), way(0.008, 0.012, -0.02, -0.06, 0.06, -0.18, 0.2, -0.13)),
  },
  sheep: {
    he: 'כבשה',
    own: ['#fbf5e8', '#4a3a34', '#7fae6a', '#a9cbe2'],
    leaf: any(...[-0.4, -0.3, -0.02, 0.32, 0.41].flatMap((x, k) => [leaf(x, -0.43, x - 0.05, -0.29 + 0.03 * (k % 2), 0.02), leaf(x, -0.43, x + 0.045, -0.27, 0.02)])),
    main: any(oval(0.05, 0.02, 0.27, 0.2), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => disc(0.05 + 0.27 * cos(k * 0.628), 0.02 + 0.19 * sin(k * 0.628), 0.088)), at(any(disc(-0.05, 0, 0.055), disc(0.02, 0.03, 0.06), disc(0.08, 0, 0.05)), -0.27, 0.22)),
    detail: any(oval(-0.29, 0.07, 0.092, 0.13, -0.18), leaf(-0.22, 0.14, -0.08, 0.1, 0.035), line(-0.09, -0.2, -0.09, -0.41, 0.026), line(0.2, -0.2, 0.2, -0.41, 0.026), line(0.03, -0.24, 0.03, -0.38, 0.022), line(0.29, -0.2, 0.29, -0.38, 0.022)),
    dark: any(way(0.007, 0.007, -0.02, 0.1, 0.03, 0.05, 0.08, 0.1), way(0.007, 0.007, 0.13, 0.02, 0.18, -0.03, 0.23, 0.02), way(0.007, 0.007, 0.02, -0.07, 0.07, -0.12, 0.12, -0.07)),
  },
  cat: {
    he: 'חתול',
    own: ['#e39a4c', '#fff3e0', '#c06f2e', '#9ccab4'],
    main: any(oval(0, -0.04, 0.34, 0.29), poly(-0.33, 0.02, -0.33, 0.42, -0.06, 0.2), poly(0.33, 0.02, 0.33, 0.42, 0.06, 0.2)),
    leaf: fat(any(oval(0, -0.04, 0.34, 0.29), poly(-0.33, 0.02, -0.33, 0.42, -0.06, 0.2), poly(0.33, 0.02, 0.33, 0.42, 0.06, 0.2)), 0.02),
    detail: any(oval(-0.07, -0.15, 0.085, 0.07), oval(0.07, -0.15, 0.085, 0.07), twin(poly(0.28, 0.16, 0.285, 0.32, 0.16, 0.22))),
    dark: any(twin(oval(0.14, 0.02, 0.035, 0.05)), fat(poly(-0.03, -0.075, 0.03, -0.075, 0, -0.105), 0.012), twin(way(0.008, 0.006, 0, -0.1, 0.03, -0.155, 0.08, -0.14)), twin(line(0.17, -0.12, 0.42, -0.08, 0.006)), twin(line(0.17, -0.15, 0.41, -0.18, 0.006)), line(0, 0.24, 0, 0.13, 0.012, 0.005), twin(line(0.07, 0.23, 0.05, 0.14, 0.011, 0.005))),
  },
  cow: {
    he: 'פרה',
    own: ['#fbf5ea', '#eda79a', '#5a4038', '#8fae52'],
    leaf: any(leaf(-0.2, 0.17, -0.47, 0.12, 0.075), leaf(0.2, 0.17, 0.47, 0.12, 0.075), twin(way(0.035, 0.014, 0.12, 0.3, 0.2, 0.36, 0.19, 0.46))),
    main: any(oval(0, 0.08, 0.225, 0.27), oval(0, -0.13, 0.19, 0.2)),
    detail: oval(0, -0.23, 0.23, 0.15),
    dark: any(twin(disc(0.095, 0.1, 0.03)), twin(oval(0.09, -0.22, 0.024, 0.034)), way(0.008, 0.008, -0.09, -0.31, 0, -0.335, 0.09, -0.31), both(oval(0.13, 0.17, 0.12, 0.14, 0.4), oval(0, 0.08, 0.225, 0.27), (x, y) => hypot(x - 0.095, y - 0.1) - 0.05)),
  },
  bunny: {
    he: 'ארנב',
    own: ['#f4ece0', '#ee9aa0', '#d8c4b0', '#a78db5'],
    main: any(oval(0, -0.15, 0.26, 0.23), oval(-0.12, 0.22, 0.075, 0.23, 0.12), oval(0.13, 0.21, 0.075, 0.23, -0.2)),
    detail: any(oval(-0.12, 0.22, 0.035, 0.16, 0.12), oval(0.13, 0.21, 0.035, 0.16, -0.2), twin(oval(0.17, -0.2, 0.045, 0.03)), oval(0, -0.155, 0.03, 0.022)),
    dark: any(twin(disc(0.1, -0.1, 0.028)), twin(way(0.007, 0.006, 0, -0.17, 0.025, -0.225, 0.07, -0.21)), twin(line(0.13, -0.22, 0.33, -0.19, 0.005)), twin(line(0.13, -0.24, 0.32, -0.27, 0.005))),
  },
  duck: {
    he: 'ברווז',
    own: ['#f8f1de', '#e8912e', '#5b95b5', '#f2dc94'],
    leaf: any(way(0.018, 0.018, -0.46, -0.3, -0.34, -0.26, -0.22, -0.31, -0.1, -0.26, 0.02, -0.31, 0.14, -0.26, 0.26, -0.31, 0.46, -0.27), way(0.014, 0.014, -0.3, -0.39, -0.16, -0.36, -0.02, -0.4, 0.12, -0.36, 0.3, -0.39)),
    main: any(both(oval(0.06, -0.12, 0.32, 0.22), (_x, y) => y + 0.29), leaf(0.18, -0.1, 0.46, 0.13, 0.1), way(0.11, 0.09, -0.16, -0.1, -0.22, 0.08, -0.2, 0.2), disc(-0.19, 0.24, 0.13)),
    detail: any(oval(-0.36, 0.2, 0.095, 0.036, -0.12)),
    dark: any(disc(-0.23, 0.275, 0.024), way(0.008, 0.014, -0.03, -0.07, 0.06, -0.2, 0.27, -0.13), way(0.006, 0.01, 0.06, -0.05, 0.13, -0.11, 0.25, -0.05)),
  },
  tractor: {
    he: 'טרקטור',
    own: ['#c8392c', '#3a3a42', '#7fae6a', '#f2dc94'],
    leaf: any(line(-0.46, -0.4, 0.46, -0.4, 0.014), leaf(-0.36, -0.4, -0.45, -0.28, 0.02), leaf(0.42, -0.4, 0.46, -0.28, 0.02)),
    main: any(square(0.21, 0.1, 0.04), at(square(0.16, 0.05, 0.03), -0.14, 0.4), line(0.02, 0.4, 0.05, 0.0, 0.017), line(-0.27, 0.4, -0.27, 0.0, 0.017), at(square(0.19, 0.105, 0.03), 0.2, -0.02), at(square(0.16, 0.07, 0.03), -0.16, -0.01)),
    detail: any(less(disc(-0.18, -0.17, 0.22), disc(-0.18, -0.17, 0.095)), less(disc(0.27, -0.26, 0.13), disc(0.27, -0.26, 0.05)), line(0.26, 0.08, 0.26, 0.27, 0.018), line(-0.12, 0.05, -0.05, 0.16, 0.014), line(-0.09, 0.17, -0.01, 0.13, 0.012)),
    dark: any(line(0.12, -0.05, 0.33, -0.05, 0.007), line(0.12, 0, 0.33, 0, 0.007)),
  },
  butterfly: {
    he: 'פרפר',
    own: ['#e8836a', '#f6cb45', '#7a5a96', '#fff3dc'],
    leaf: fat(any(twin(oval(0.22, 0.14, 0.2, 0.15, 0.75)), twin(oval(0.17, -0.17, 0.15, 0.13, -0.9))), 0.028),
    main: any(twin(oval(0.22, 0.14, 0.2, 0.15, 0.75)), twin(oval(0.17, -0.17, 0.15, 0.13, -0.9))),
    detail: any(twin(oval(0.27, 0.2, 0.1, 0.06, 0.75)), twin(disc(0.2, -0.2, 0.062)), twin(disc(0.13, 0.08, 0.03))),
    dark: any(line(0, 0.15, 0, -0.2, 0.03, 0.014), twin(way(0.008, 0.007, 0.0, 0.14, 0.05, 0.3, 0.12, 0.38)), twin(disc(0.125, 0.385, 0.017))),
  },
  bee: {
    he: 'דבורה',
    own: ['#f2b632', '#dcebf0', '#d0a24a', '#9ccab4'],
    detail: any(oval(-0.05, 0.2, 0.1, 0.2, 0.45), oval(0.15, 0.17, 0.09, 0.18, -0.35)),
    main: any(oval(0.04, -0.07, 0.27, 0.175), disc(-0.21, -0.04, 0.13)),
    dark: any(both(oval(0.04, -0.07, 0.27, 0.175), any(line(0.0, 0.2, 0.0, -0.3, 0.036), line(0.13, 0.2, 0.13, -0.3, 0.036), line(0.26, 0.2, 0.26, -0.3, 0.05))), disc(-0.255, -0.02, 0.022), way(0.007, 0.007, -0.285, -0.08, -0.25, -0.105, -0.21, -0.09), way(0.008, 0.008, -0.22, 0.07, -0.25, 0.16, -0.32, 0.19), way(0.008, 0.008, -0.18, 0.07, -0.17, 0.17, -0.23, 0.23)),
    leaf: any(...[0, 1, 2, 3, 4].map((k) => disc(0.36 + 0.09 * sin(k * 1.1), -0.12 - k * 0.075, 0.013))),
  },
  star: { he: 'כוכב', own: ['#f2b632', '#d2452f', '#fff3dc', '#26344a'], main: fat(star(5, 0.43, 0.2), 0.03), leaf: fat(star(5, 0.43, 0.2), 0.065) },
  heart: { he: 'לב', own: ['#cf3b3b', '#f0a0a0', '#fff3dc', '#fff3dc'], main: fat(plump, 0.02), leaf: fat(plump, 0.055), detail: way(0.018, 0.012, -0.3, 0.08, -0.29, 0.19, -0.2, 0.26) },
  sun: {
    he: 'שמש',
    own: ['#f6bf3a', '#e8836a', '#e8912e', '#a9cbe2'],
    main: disc(0, 0, 0.23),
    leaf: round(12, poly(0.28, 0.055, 0.28, -0.055, 0.47, 0), PI / 2),
    detail: twin(disc(0.125, -0.045, 0.036)),
    dark: any(twin(oval(0.075, 0.05, 0.02, 0.03)), way(0.01, 0.01, -0.08, -0.06, 0, -0.115, 0.08, -0.06)),
  },
  rainbow: {
    he: 'קשת בענן',
    own: ['#d2452f', '#f6cb45', '#4d8fb0', '#fff3dc'],
    main: any(arc(0.42, 0.034), arc(0.205, 0.034)),
    detail: arc(0.345, 0.034),
    leaf: arc(0.275, 0.034),
  },
  moon: { he: 'ירח', own: ['#f4d87a', '#fff3dc', '#fff3dc', '#2f3f66'], main: less(disc(-0.04, 0, 0.4), disc(0.14, 0.09, 0.33)), detail: any(at(star(5, 0.4, 0.17), 0.24, 0.16, 0.32), at(star(4, 0.4, 0.12), 0.1, -0.06, 0.2), at(star(4, 0.4, 0.12), 0.38, -0.04, 0.17)) },
  sunflower: {
    he: 'חמנייה',
    own: ['#f2b02a', '#6a4326', '#6d9a4a', '#a9cbe2'],
    leaf: any(way(0.02, 0.024, 0.0, 0.05, 0.03, -0.2, -0.01, -0.48), leaf(0.02, -0.24, 0.3, -0.12, 0.07), leaf(0.01, -0.33, -0.28, -0.2, 0.07)),
    main: any(at(petals(13, 0.3, 0.14, 0.055), 0, 0.15, 0.78), at(petals(13, 0.27, 0.14, 0.055, PI / 2 + PI / 13), 0, 0.15, 0.78)),
    detail: disc(0, 0.15, 0.142),
    dark: any(ring(0, 0.15, 0.115, 0.008), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => disc(0.062 * cos(k * 2.4) * Math.sqrt(k / 5), 0.15 + 0.062 * sin(k * 2.4) * Math.sqrt(k / 5), 0.012))),
  },
  rose: {
    he: 'ורד',
    own: ['#c93f4c', '#e8747a', '#5f8f4c', '#fbf0dc'],
    leaf: any(way(0.02, 0.016, 0.02, 0, 0.05, -0.2, -0.03, -0.47), leaf(0.04, -0.2, 0.32, -0.12, 0.075), leaf(0.02, -0.3, -0.25, -0.2, 0.07), leaf(0.12, 0.0, 0.3, 0.04, 0.05), leaf(-0.12, 0.02, -0.3, 0, 0.05)),
    main: any(at(petals(5, 0.17, 0.165, 0.16), 0, 0.18, 0.86), disc(0, 0.18, 0.18)),
    detail: disc(0, 0.19, 0.1),
    dark: any(way(0.01, 0.007, 0.03, 0.19, 0, 0.23, -0.05, 0.19, -0.01, 0.12, 0.08, 0.15, 0.08, 0.25, -0.02, 0.3), way(0.01, 0.005, 0.14, 0.2, 0.2, 0.27, 0.14, 0.36), way(0.01, 0.005, -0.12, 0.27, -0.2, 0.26, -0.22, 0.16), way(0.01, 0.005, 0, 0.05, 0.09, 0.03, 0.16, 0.09)),
  },
  daisies: {
    he: 'זר חרציות',
    own: ['#fffaf0', '#f0b93a', '#6d9a4a', '#5b87a5'],
    leaf: any(way(0.012, 0.014, -0.2, 0.1, -0.1, -0.15, 0, -0.32), way(0.012, 0.014, 0.21, 0.14, 0.1, -0.15, 0.0, -0.32), way(0.012, 0.014, 0.0, 0.28, 0.02, 0, 0, -0.32), line(0, -0.3, -0.07, -0.46, 0.012), line(0, -0.3, 0.07, -0.46, 0.012), line(0, -0.3, 0.0, -0.47, 0.012), leaf(-0.09, -0.14, -0.33, -0.12, 0.045), leaf(0.08, -0.1, 0.34, -0.08, 0.045)),
    main: any(flower(-0.22, 0.12, 0.4, 9), flower(0.23, 0.14, 0.38, 9), flower(0.0, 0.29, 0.42, 9)),
    detail: any(disc(-0.22, 0.12, 0.052), disc(0.23, 0.14, 0.05), disc(0, 0.29, 0.055), oval(0, -0.31, 0.065, 0.026)),
  },
  sprig: {
    he: 'ענף פורח',
    own: ['#e8836a', '#f0b93a', '#6d9a4a', '#fbf0dc'],
    leaf: any(way(0.016, 0.01, -0.1, -0.47, 0.06, -0.2, -0.04, 0.08, 0.06, 0.4), leaf(0.04, -0.24, 0.32, -0.2, 0.05), leaf(0, -0.32, -0.25, -0.18, 0.05), leaf(-0.02, -0.02, -0.3, 0.03, 0.05), leaf(0.02, 0.15, 0.24, 0.13, 0.045)),
    main: any(flower(0.2, -0.05, 0.42, 5), flower(-0.17, 0.2, 0.42, 5), flower(0.08, 0.33, 0.32, 5), disc(-0.3, -0.14, 0.035), disc(0.3, 0.2, 0.035)),
    detail: any(disc(0.2, -0.05, 0.042), disc(-0.17, 0.2, 0.042), disc(0.08, 0.33, 0.034)),
  },
  wreath: {
    he: 'זר עגול',
    own: ['#e8747a', '#f0b93a', '#6d9a4a', '#fbf0dc'],
    leaf: any(ring(0, 0, 0.33, 0.011), round(12, any(leaf(0.33, 0.0, 0.46, 0.07, 0.028), leaf(0.33, 0.02, 0.22, 0.08, 0.026)), 0.2)),
    main: any(...[0, 1, 2, 3].map((k) => flower(0.33 * cos(k * 1.571 + 0.785), 0.33 * sin(k * 1.571 + 0.785), 0.3, 5))),
    detail: any(...[0, 1, 2, 3].flatMap((k) => [disc(0.33 * cos(k * 1.571 + 0.785), 0.33 * sin(k * 1.571 + 0.785), 0.034), disc(0.33 * cos(k * 1.571), 0.33 * sin(k * 1.571), 0.032)])),
  },
  strawberry: { he: 'תות', own: ['#d63a37', '#fbe6a8', '#5f9a48', '#fff3dc'], ...MOTIFS.strawberry },
  carrot: { he: 'גזר', own: ['#ec7f2c', '#f7b06a', '#6aa04a', '#a9cbe2'], ...MOTIFS.carrot },
  mushroom: { he: 'פטרייה', own: ['#cf3f33', '#fbf0dc', '#6aa04a', '#a9cbe2'], ...MOTIFS.mushroom },
  apple: {
    he: 'תפוח',
    own: ['#cf3b33', '#f3a28c', '#5f9a48', '#f2dc94'],
    main: less(any(twin(oval(0.13, -0.06, 0.23, 0.29, -0.12)), disc(0, -0.05, 0.2)), oval(0, 0.29, 0.1, 0.075)),
    leaf: any(way(0.02, 0.024, 0.0, 0.18, 0.01, 0.3, 0.06, 0.42), leaf(0.03, 0.28, 0.33, 0.4, 0.075)),
    detail: way(0.024, 0.014, -0.27, -0.02, -0.25, 0.1, -0.16, 0.16),
    dark: line(0.06, 0.295, 0.25, 0.366, 0.006),
  },
  anchor: {
    he: 'עוגן',
    own: ['#26406a', '#d2452f', '#26406a', '#fbf0dc'],
    main: any(line(0, 0.24, 0, -0.38, 0.042), line(-0.18, 0.15, 0.18, 0.15, 0.036), ring(0, 0.34, 0.085, 0.028), way(0.03, 0.04, -0.36, -0.12, -0.27, -0.31, 0, -0.41), way(0.03, 0.04, 0.36, -0.12, 0.27, -0.31, 0, -0.41), poly(-0.46, -0.16, -0.25, -0.13, -0.38, 0.02), poly(0.46, -0.16, 0.25, -0.13, 0.38, 0.02)),
    detail: way(0.018, 0.018, 0.08, 0.34, 0.2, 0.24, 0.08, 0.07, -0.13, -0.04, -0.09, -0.19, 0.12, -0.24, 0.2, -0.4),
  },
  boat: { he: 'סירה', own: ['#c0453a', '#fbf3e2', '#3f7fa5', '#f2dc94'], ...MOTIFS.boat },
  smile: {
    he: 'חיוך',
    own: ['#f6cb45', '#e8836a', '#e0a63a', '#fff3dc'],
    main: disc(0, 0, 0.4),
    leaf: disc(0, 0, 0.43),
    detail: twin(disc(0.25, -0.06, 0.055)),
    dark: any(twin(oval(0.13, 0.1, 0.034, 0.06)), way(0.022, 0.022, -0.2, -0.1, -0.11, -0.21, 0, -0.24, 0.11, -0.21, 0.2, -0.1)),
  },
  seven: sign(seven, 'מספר 7'),
  ten: sign(ten, 'מספר 10'),
  alef: sign(alef, 'אות א׳'),
  bet: sign(bet, 'אות ב׳'),
  shin: sign(shin, 'אות ש׳'),
  crest: {
    he: 'סמל בית ספר',
    own: ['#26406a', '#f0b93a', '#fbf0dc', '#fbf0dc'],
    main: any(both(square(0.33, 0.4, 0.03), (_x, y) => y + 0.05), both(oval(0, -0.05, 0.33, 0.4), (_x, y) => 0.02 - y)),
    leaf: fat(any(both(square(0.33, 0.4, 0.03), (_x, y) => y + 0.05), both(oval(0, -0.05, 0.33, 0.4), (_x, y) => 0.02 - y)), 0.035),
    detail: any(at(fat(star(5, 0.4, 0.17), 0.03), 0, -0.13, 0.36), both(square(0.33, 0.4, 0.03), wide(0.11, 0.17)), twin(leaf(0.06, 0.24, 0.22, 0.31, 0.035)), line(0, 0.2, 0, 0.35, 0.016)),
  },
  bands: { he: 'שלושה פסים', own: ['#d2452f', '#f6cb45', '#26406a', '#fbf0dc'], round: true, main: wide(-0.16, 0.16), detail: wide(0.24, 0.4), leaf: wide(-0.4, -0.24) },
  zigzag: {
    he: 'פס זיגזג',
    own: ['#fbf0dc', '#e0a63a', '#c0453a', '#fbf0dc'],
    round: true,
    leaf: wide(-0.42, 0.42),
    main: (x, y) => 0.055 - Math.abs(y - 0.22 + Math.abs((((x * 2 + 1) % 1) + 1) % 1 - 0.5) * 0.88) * 0.75,
    detail: any(wide(0.36, 0.42), wide(-0.42, -0.36)),
  },
  garden: {
    he: 'פס פרחים',
    own: ['#e8747a', '#f0b93a', '#6d9a4a', '#fbf0dc'],
    round: true,
    leaf: again(any(line(-0.5, -0.36, 0.5, -0.36, 0.024), line(-0.25, -0.36, -0.25, 0, 0.018), line(0.25, -0.36, 0.25, 0.1, 0.018), leaf(-0.25, -0.34, -0.07, -0.14, 0.045), leaf(-0.25, -0.34, -0.43, -0.14, 0.045), leaf(0.25, -0.34, 0.43, -0.12, 0.045), leaf(0.25, -0.34, 0.07, -0.12, 0.045)), false),
    main: again(any(flower(-0.25, 0.1, 0.46, 6), leaf(0.25, 0.06, 0.38, 0.4, 0.06), leaf(0.25, 0.06, 0.12, 0.4, 0.06), leaf(0.25, 0.04, 0.25, 0.36, 0.07)), false),
    detail: again(disc(-0.25, 0.1, 0.055), false),
  },
  square: { he: 'טלאי מרובע', own: ['#c98a4a', '#fbf0dc', '#6b3f28', '#c98a4a'], patch: true, main: (x, y) => square(0.42, 0.42, 0.07)(x + 0.03 * y, y - 0.03 * x) },
  oval: { he: 'טלאי עגול', own: ['#8a5a36', '#e0a63a', '#6b3f28', '#8a5a36'], patch: true, main: oval(0, 0, 0.32, 0.44) },
  heartPatch: { he: 'טלאי לב', own: ['#c0453a', '#fbf0dc', '#6b3f28', '#c0453a'], patch: true, main: fat(plump, 0.02) },
} satisfies Record<string, Drawing> // prettier-ignore
export type PrintName = keyof typeof PRINTS
export const PRINT_NAMES = Object.keys(PRINTS) as PrintName[]
export const drawingOf = (n: PrintName): Drawing => PRINTS[n]

/** Where on a garment: what it is called, how high (the garment's own metres; below 0 is along an arm), and how large. */
export const PLACES = {
  chest: { he: 'חזה', y: 1.245, size: 0.19, x: 0 },
  heart: { he: 'על הלב', y: 1.3, size: 0.07, x: 0.075 },
  bib: { he: 'החזה של הסינר והאוברול', y: 1.165, size: 0.125, x: 0 },
  back: { he: 'גב', y: 1.27, size: 0.23, x: 0 },
  neck: { he: 'ליד הצווארון', y: 1.405, size: 0.07, x: 0.085 },
  sleeve: { he: 'שרוול', y: -0.088, size: 0.075, x: 0.094 },
  elbows: { he: 'מרפקים', y: -0.265, size: 0.1, x: 0 },
  pocket: { he: 'כיס המכנסיים', y: 0.945, size: 0.065, x: 0.09 },
  skirt: { he: 'חצאית', y: 0.74, size: 0.16, x: 0.06 },
  low: { he: 'שולי חצאית ארוכה', y: 0.41, size: 0.17, x: 0.08 },
  knee: { he: 'ברך אחת', y: 0.5, size: 0.11, x: 0 },
  knees: { he: 'שתי הברכיים', y: 0.5, size: 0.11, x: 0 },
  shin: { he: 'למטה במכנס', y: 0.27, size: 0.13, x: 0.045 },
} as const
export type PlaceName = keyof typeof PLACES
export const PLACE_NAMES = Object.keys(PLACES) as PlaceName[]
/** its size against what is usual at that place */
export const SIZES = [0.7, 1, 1.35, 1.75] as const
/** how it is made: printed, sewn with thread, a badge or a patch sewn on, or knitted into a jumper */
export const MADE = ['print', 'sewn', 'patch', 'knit'] as const
/** its colours: its own natural ones; the garment's second, third or thread first; or all of it in one */
export const PAINTS = ['own', 'second', 'third', 'thread', 'light', 'dark', 'oneSecond', 'oneThird'] as const
export type Print = { of: PrintName; at: PlaceName; size?: 0 | 1 | 2 | 3; as?: (typeof MADE)[number]; in?: (typeof PAINTS)[number] }

/** A print that is seen on this cloth and could be made on it: a pale hen on a pale shirt becomes a badge, and only a
 *  knitted thing is knitted into. */
export function seenOn(p: Print, ground: string, knitted: boolean): Print {
  const q = { ...p }
  const d = drawingOf(q.of)
  if (d.patch) q.as = 'patch'
  else if ((q.as === 'knit' && !knitted) || (d.round && q.as === 'patch')) delete q.as
  if (q.in === 'light' && light(ground) > 0.72) q.in = 'dark'
  else if (q.in === 'dark' && light(ground) < 0.45) q.in = 'light'
  if (q.as !== 'patch' && !q.in && unlike(d.own[0], ground) < 0.13) {
    if (d.round) q.in = light(ground) > 0.6 ? 'dark' : 'light'
    else q.as = 'patch'
  }
  return q
}
/** What the material reads: a number to add to the cloth's own on every corner (whole 128s), and six bits beside the thread. */
export function printBytes(p: Print | undefined): [number, number] {
  const k = p ? PRINT_NAMES.indexOf(p.of) : -1
  const a = p ? PLACE_NAMES.indexOf(p.at) : -1
  if (!p || k < 0 || a < 0) return [0, 0]
  return [128 * (1 + k * PLACE_NAMES.length + a), (p.size ?? 1) + 4 * Math.max(0, MADE.indexOf(p.as ?? 'print')) + 16 * Math.max(0, PAINTS.indexOf(p.in ?? 'own'))]
}
/** A recipe's words on a print, mended (nothing: it says none that is known). */
export function readPrint(x: unknown): Print | undefined {
  if (!x || typeof x !== 'object') return undefined
  const o = x as Record<string, unknown>
  const [of, where] = [PRINT_NAMES.find((n) => n === o.of), PLACE_NAMES.find((n) => n === o.at)]
  if (!of || !where) return undefined
  const out: Print = { of, at: where }
  if (o.size === 0 || o.size === 2 || o.size === 3) out.size = o.size
  const as = MADE.find((n) => n === o.as)
  const ink = PAINTS.find((n) => n === o.in)
  if (as && as !== 'print') out.as = as
  if (ink && ink !== 'own') out.in = ink
  return out
}

/** A side of a print's picture: larger than a pattern's, for it is seen larger. */
export const PRINT_SIDE = 128
export const LAYERS = PRINT_NAMES.length
/** The pictures of the prints: drawn only when somebody wears one. `true`: a new one was drawn. */
export function want(out: Uint8Array, had: Set<number>, k: number): boolean {
  if (k < 0 || k >= LAYERS || had.has(k)) return false
  had.add(k)
  drawn(PRINTS[PRINT_NAMES[k]], out, k * PRINT_SIDE * PRINT_SIDE * 4, PRINT_SIDE)
  return true
}
