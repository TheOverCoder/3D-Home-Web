import { blob, spin, tube, type V3 } from '../../../src/lib/sculpt'
import { bail, dark, ink, IRON, mixC, pot, type Tool } from './kit'

// What a merry evening holds: beer in a mug and in a bottle, a glass of wine, and a pail that is no longer for water.

const FOAM: V3 = [1, 0.98, 0.93]
const BEER = ink('#e39a1f')
const GLASS: V3 = [0.86, 0.92, 0.93]
/** the way what is in the lips goes in (../../people/engine/hold.ts): a thing with this one stands as the head does */
const AS_HEAD: V3 = [0, 0.2425, -0.9701]

export const FUNNY: Record<string, Tool> = {
  beer: [
    'כוס בירה',
    ['ספל עם ידית', 'כוס גבוהה'],
    (o, d) => {
      const b = o.big
      const [r, h] = [0.042 * b, 0.13 * b]
      const c = mixC(BEER, ink('#8a4a14'), d.in(0, 0.45))
      // (the beer is seen through the glass: a thick foot, amber, foam, and clear again at its edge; two rings where one meets
      // the next, so that they do not run into each other)
      const wide = (y: number) => r * (o.style ? 0.7 + (0.3 * y) / h : 1)
      const bands: [number, V3][] = [[0.1, GLASS], [0.74, c], [0.93, FOAM], [1, GLASS]] // prettier-ignore
      const rings = bands.flatMap(([to], k): [number, number][] => [k ? bands[k - 1][0] * h + 0.0004 : 0, to * h].map((y) => [wide(y), y]))
      const tint = (_x: number, y: number) => bands.find(([to]) => y <= to * h + 0.0002)?.[1] ?? GLASS
      const parts = [
        pot(rings, 0.004, c, FOAM, 18).paint(tint), // prettier-ignore
        spin([[0, h * 0.7], [r - 0.004, h * 0.7], [r - 0.004, h * 0.93], [r * 0.5, h * 0.98], [0, h * 0.99]], 14).fill(FOAM), // prettier-ignore
      ]
      if (!o.style) parts.push(tube([[0, h * 0.84, r * 0.95], [0, h * 0.86, r + 0.026], [0, h * 0.5, r + 0.036], [0, h * 0.18, r + 0.02], [0, h * 0.18, r * 0.93]], 0.0065, { seg: 7, steps: 3, round: [0.003, 0.003] }).fill(GLASS)) // prettier-ignore
      return { parts, grip: { at: [0, h * 0.46, 0.012], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true, mouth: { at: [0, h, 0], along: [0, 1, 0], rim: r } }
    },
  ],
  beerbottle: [
    'בקבוק בירה',
    ['חום', 'ירוק'],
    (o) => {
      const b = o.big
      const [r, h] = [0.03 * b, 0.23 * b]
      const c = o.style ? ink('#2f6a3c') : ink('#6b3a16')
      const parts = [
        spin([[0, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.54], [r * 0.86, h * 0.62], [r * 0.5, h * 0.73], [r * 0.43, h * 0.94], [r * 0.5, h * 0.95], [r * 0.5, h * 0.99], [r * 0.4, h], [0, h]], 18).fill(c), // prettier-ignore
        spin([[r * 0.9, h * 0.16], [r * 1.025, h * 0.165], [r * 1.025, h * 0.46], [r * 0.9, h * 0.465]], 18).paint((_x, y) => (y > h * 0.26 && y < h * 0.36 ? o.main : [0.96, 0.92, 0.8])), // prettier-ignore
        spin([[r * 0.3, h * 0.79], [r * 0.52, h * 0.79], [r * 0.48, h * 0.9], [r * 0.3, h * 0.9]], 14).fill(ink('#d8b45a')), // prettier-ignore
      ]
      // (by its shoulder, as one has a microphone: what is over the fist is thin)
      return { parts, grip: { at: [0, h * 0.62, 0], along: [0, 1, 0], out: [0, 0, 1] }, mouth: { at: [0, h, 0], along: [0, 1, 0] } }
    },
  ],
  wineglass: [
    'כוס יין',
    ['יין אדום', 'יין ורוד'],
    (o) => {
      const b = o.big
      const [r, h] = [0.034 * b, 0.2 * b]
      const wine = o.style ? ink('#d8586a') : ink('#6e1026')
      const [low, top] = [h * 0.47, h * 0.72]
      const parts = [
        spin([[0, 0], [r * 1.05, 0], [r * 1.05, 0.003], [0.0055, 0.011], [0.0042, h * 0.2], [0.0042, h * 0.42], [r * 0.5, low], [0, low + 0.004]], 16).fill(GLASS), // prettier-ignore
        pot([[r * 0.5, low - 0.002], [r * 0.9, h * 0.53], [r * 1.12, h * 0.6], [r * 1.18, h * 0.68], [r * 1.18, top], [r * 1.18, top + 0.0004], [r * 1.12, h * 0.86], [r, h]], 0.0025, GLASS, GLASS, 18).paint((_x, y) => (y > low - 0.001 && y < top + 0.0002 ? wine : GLASS)), // prettier-ignore
        spin([[0, top - 0.012], [r * 1.09, top - 0.012], [r * 1.09, top], [0, top]], 14).fill(wine), // prettier-ignore
      ]
      return { parts, grip: { at: [0, h * 0.29, 0], along: [0, 1, 0], out: [0, 0, 1] }, hangs: true, mouth: { at: [0, h, 0], along: [0, 1, 0], rim: r } }
    },
  ],
  pailhat: [
    'דלי על הראש',
    ['פח', 'עץ'],
    (o) => {
      // Upside down over the crown, its edge at the brow and its handle fallen behind; its place is told from the lips, as the
      // head stands. (Wide enough for a child, whose head is large for so small a pail.)
      const b = Math.max(1, Math.min(1.06, o.big))
      const [r, h] = [0.18 * b, 0.225]
      const c = o.style ? o.wood : mixC(o.main, [0.75, 0.78, 0.8], 0.25)
      const band = o.style ? IRON : dark(c, 0.72)
      const wide = (y: number) => r * (0.8 + (0.2 * y) / h)
      // (its hoops, each between two rings of points: a colour does not run)
      const hoops = [[0.32, 0.4], [0.92, 1]] // prettier-ignore
      const rings = [0, 0.03, ...hoops.flatMap(([p, q]) => [p - 0.002, p, q, ...(q < 1 ? [q + 0.002] : [])])].map((q): [number, number] => [wide(q * h) - (q ? 0 : 0.004), q * h])
      const wall = pot(rings, 0.005, c, dark(c, 0.35), 22).paint((x, y, z) => (Math.hypot(x, z) < wide(y) - 0.0045 && y > 0.004 ? dark(c, 0.35) : hoops.some(([p, q]) => y > (p - 0.001) * h && y < (q + 0.001) * h) ? band : c)) // prettier-ignore
      // (all of it as it stands, then turned over in one; the handle hangs back from its two sides)
      const hoop = bail(r * 0.985, 0, r * 1.02, 0.0045, o.style ? IRON : dark(c, 0.5)).place([0, h - 0.008, 0], [1.05, 0, 0])
      const hold = blob(0.013, 1).fill(dark(o.wood, 0.8)).place([0, h - 0.008 + r * 1.02 * Math.cos(1.05), r * 1.02 * Math.sin(1.05)], [0, 0, 0], [3, 0.9, 0.9]) // prettier-ignore
      return {
        parts: [wall, hoop, hold].map((s) => s.place([0, -h, 0]).place([0, 0.118, -0.156], [Math.PI + 0.06, 0, 0.1])),
        grip: { at: [0, 0.2, -0.156], along: [0, 1, 0], out: [0, 0, 1] },
        mouth: { at: [0, 0, 0], along: AS_HEAD },
      }
    },
  ],
}
