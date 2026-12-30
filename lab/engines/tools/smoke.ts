import type { Dice } from '../base/dice'
import { loft, Shape, spin, tube, type V3 } from '../../../src/lib/sculpt'
import { box, BRASS, dark, ink, mixC, STEEL, type Grip, type Tool } from './kit'

// What people smoke, and what they light it with. Every number makes another one: how long, how thin, how much of it is
// left, its paper, its wood, its ring. No name and no writing on any of them. The end for the mouth is down, at y 0. What
// glows is a part of its own (`fire`), so that it can be dark before it was lit and after it was put out.

type P2 = [number, number]
/** Over 1, as the lantern's flame. */
const EMBER: V3 = [1.25, 0.2, 0.02]
const FLAME: V3 = [2.2, 1.35, 0.4]
const ASH = ink('#aaa59d')
const CHAR = ink('#3a332d')
const INTO: V3 = [0, -1, 0]
const TOBACCO = ink('#7a5230')
/** Between the first two fingers, `y` from the mouth: it comes out on the palm's side, where the face is. */
const between = (y: number): Grip => ({ at: [0, y, 0], along: INTO, out: [0, 0, 1], pinch: true })
/** Round, by its half widths and heights, each run of one colour with an edge of its own. */
const round = (prof: P2[], c: V3, seg = 9) => spin(prof, seg).fill(c)
/** Bent a little, as a hand made it: aside by `k` in its middle. */
function bend(L: number, k: number, ...all: Shape[]) {
  for (const s of all)
    for (let i = 0; i < s.p.length; i += 3) {
      const t = Math.min(1, s.p[i + 1] / L)
      s.p[i] += k * 4 * t * (1 - t)
    }
}
/** The end that burns, from `y` up: a black line where the leaf goes, the ember, and the ash over it. */
function burning(r: number, y: number, ash: number, d: Dice): { cold: Shape; fire: Shape } {
  const [p, q] = [d.in(0, 6), d.in(1500, 2300)]
  const cold = round([[0, y - 0.0016], [r * 1.01, y - 0.0016], [r * 1.02, y], [r * 0.9, y + 0.0006], [0, y + 0.0006]], CHAR) // prettier-ignore
  cold.add(
    round([[r * 0.8, y + 0.0014], [r * 0.93, y + 0.0024], [r * 0.86, y + 0.0024 + ash * 0.6], [r * 0.5, y + 0.0026 + ash], [0, y + 0.0026 + ash]], ASH).shade((x, h, z) => 0.8 + 0.34 * Math.sin(x * q + p) * Math.sin(z * q + h * 1900)), // prettier-ignore
  )
  return { cold, fire: round([[r * 0.96, y + 0.0002], [r * 1.0, y + 0.0012], [r * 0.86, y + 0.0027], [0, y + 0.0028]], EMBER) } // prettier-ignore
}

export const SMOKE: Record<string, Tool> = {
  cigarette: [
    'סיגריה',
    ['רגילה', 'דקה'],
    (o, d) => {
      const r = (o.style ? 0.0029 : 0.004) * o.big
      const L = (o.style ? d.in(0.08, 0.096) : d.in(0.066, 0.084)) * o.long
      const tip = o.style ? 0.03 : d.in(0.02, 0.027)
      const end = ink(d.pick(['#c98d4b', '#c98d4b', '#b9793a', '#f1ebdf', '#d9c9a8']))
      const paper = ink(d.pick(['#f6f2ea', '#f6f2ea', '#f2e8d2', '#5b3a26', '#33302f'], [3, 3, 2, 1, 1]))
      const ring = d.yes(0.6) ? mixC(o.main, end, 0.25) : BRASS
      const { cold, fire } = burning(r, L, d.in(0.001, 0.007), d)
      const parts = [
        round([[0, 0], [r * 0.95, 0], [r * 1.03, 0.0006], [r * 1.03, tip], [r, tip]], end).shade((x, y, z) => (y < 0.0004 ? 1.12 : 0.93 + 0.12 * Math.sin(x * 3100 + y * 900) * Math.sin(z * 2700 + y * 1300))), // prettier-ignore
        round(
          [
            [r * 1.05, tip - 0.003],
            [r * 1.05, tip - 0.0018],
          ],
          ring,
        ),
        round(
          [
            [r, tip],
            [r, L],
          ],
          paper,
        ),
        cold,
      ]
      const k = d.in(-0.0012, 0.0012)
      bend(L, k, ...parts, fire)
      return { parts, fire: [fire], grip: between(Math.min(0.043, L - 0.028)), mouth: { at: [0, 0.004, 0], along: INTO }, burns: [0, L + 0.004, 0] }
    },
  ],
  rolled: [
    'סיגריה מגולגלת',
    ['ישרה', 'קצת עקומה'],
    (o, d) => {
      const L = d.in(0.066, 0.082) * o.long
      const [thin, thick] = [0.003 * o.big, d.in(0.0036, 0.0046) * o.big]
      const paper = ink(d.pick(['#f1e9d8', '#f7f3ea', '#c9a878', '#b98f5c', '#e6d9bd']))
      const rough = d.in(0, 6)
      const wide = (t: number) => (thin + (thick - thin) * t) * (1 + 0.07 * Math.sin(t * 17 + rough) + 0.05 * Math.sin(t * 31 + rough * 2))
      const { cold, fire } = burning(wide(1), L, d.in(0.001, 0.006), d)
      const parts = [
        // (a roll of card for the lips, seen at its end)
        round(
          [
            [0, 0.0012],
            [thin * 0.6, 0.0012],
            [thin * 0.86, 0],
            [thin * 0.94, 0.0005],
            [thin * 0.94, 0.004],
          ],
          ink('#d8c7a2'),
        ),
        // (the paper's edge goes round it as it was licked down)
        round(
          Array.from({ length: 12 }, (_, k): P2 => [wide(k / 11), 0.002 + (k / 11) * (L - 0.002)]),
          paper,
        ).shade((x, y, z) => 0.9 + 0.13 * Math.sin(Math.atan2(z, x) + y * 95 + rough) ** 8 * -2 + 0.08 * Math.sin(y * 700 + x * 900)),
        cold,
      ]
      bend(L, (o.style ? d.in(0.003, 0.0048) : d.in(0, 0.0012)) * (d.yes(0.5) ? 1 : -1), ...parts, fire)
      return { parts, fire: [fire], grip: between(Math.min(0.043, L - 0.028)), mouth: { at: [0, 0.004, 0], along: INTO }, burns: [0, L + 0.004, 0] }
    },
  ],
  cigar: [
    'סיגר',
    ['חום', 'כהה'],
    (o, d) => {
      const L = d.in(0.098, 0.128) * o.long
      const r = d.in(0.0068, 0.0084) * o.big
      const leaf = ink(o.style ? d.pick(['#4a2f1f', '#3b271c', '#54331f']) : d.pick(['#8a5a34', '#7a4c2b', '#96683f', '#a0764a']))
      const [turn, vein] = [d.in(70, 110), d.in(0, 6)]
      const { cold, fire } = burning(r * 0.97, L, d.in(0.004, 0.014), d)
      const b = d.in(0.026, 0.034)
      const parts = [
        // (its leaf is wound: a dark line goes round and round it)
        round([[0, 0], [r * 0.5, 0.0004], [r * 0.78, 0.004], [r * 0.95, 0.012], [r, 0.022], ...Array.from({ length: 7 }, (_, k): P2 => [r * (1 + 0.012 * Math.sin(k * 2 + vein)), 0.024 + ((L - 0.024) * (k + 1)) / 7]), [0, L]], leaf, 11).shade((x, y, z) => 1.04 - 0.24 * Math.max(0, Math.sin(Math.atan2(z, x) + y * turn + vein)) ** 6), // prettier-ignore
        round(
          [
            [0, b - 0.0065],
            [r * 1.01, b - 0.0065],
            [r * 1.05, b - 0.006],
            [r * 1.05, b + 0.006],
            [r * 1.01, b + 0.0065],
            [0, b + 0.0065],
          ],
          mixC(o.main, dark(leaf, 0.7), 0.15),
          11,
        ),
        ...[-1, 1].map((k) => round([[r * 1.04, b + k * 0.0052 - 0.0009], [r * 1.08, b + k * 0.0052], [r * 1.04, b + k * 0.0052 + 0.0009]], BRASS, 11)), // prettier-ignore
        cold,
      ]
      return { parts, fire: [fire], grip: between(0.05), mouth: { at: [0, 0.006, 0], along: INTO }, burns: [0, L + 0.006, 0] }
    },
  ],
  smokepipe: [
    'מקטרת',
    ['ישרה', 'כפופה'],
    (o, d) => {
      const big = d.in(0.92, 1.06) * o.big
      const [R, H] = [0.0185 * big, d.in(0.042, 0.05) * big]
      const L = d.in(0.104, 0.122) * o.long
      const wood = mixC(o.wood, ink(d.pick(['#6b2f1d', '#4a2418', '#7d4a28', '#2f2320'])), 0.75)
      const grain = d.in(0, 6)
      const bite = ink(d.pick(['#1d1b1a', '#1d1b1a', '#7a3a18']))
      // the bowl stands along y, its bottom at 0, and the stem goes back from it (−z) to the mouth
      const belly = d.in(0.98, 1.12)
      const bowl = spin([[0, 0], [R * 0.55, 0.001], [R * 0.9, 0.007], [R * belly, H * 0.42], [R * 0.93, H * 0.85], [R * 0.86, H], [R * 0.62, H + 0.0006], [R * 0.58, H - 0.007], [0, H - 0.008]], 14) // prettier-ignore
        .paint((x, y, z) => (Math.hypot(x, z) < R * 0.6 && y > H * 0.7 ? ink('#241c17') : wood))
        .shade((x, y, z) => 1 + 0.16 * Math.sin(y * 420 + Math.sin(x * 160 + grain) * 2.4 + z * 90))
      // (a straight one still rises a little to the mouth; the other goes down out of its bowl and up again)
      const low = 0.0125
      const way: V3[] = o.style
        ? [[0, low, -R * 0.75], [0, low + 0.001, -R - 0.012], [0, low + 0.016, -L * 0.52], [0, low + 0.041, -L * 0.82], [0, low + 0.05, -L]]
        : [[0, low, -R * 0.75], [0, low + 0.003, -R - 0.012], [0, low + 0.011, -L * 0.5], [0, low + 0.019, -L * 0.8], [0, low + 0.022, -L]] // prettier-ignore
      const joint = R + 0.02
      const stem = tube(way, [0.0066 * big, 0.0064 * big, 0.0048, 0.0036, 0.0037], { seg: 9, steps: 4, round: [0, 0.0014] }).paint((_x, _y, z) => (z > -joint ? wood : bite)) // prettier-ignore
      const t = (joint - R * 0.75) / (L - R * 0.75)
      const ring = tube([[0, low + (o.style ? 0.0035 : 0.0036) + t * 0.004, -joint + 0.0024], [0, low + (o.style ? 0.0042 : 0.004) + t * 0.004, -joint - 0.0024]], 0.0072 * big, { seg: 10, steps: 1 }).fill(d.yes(0.5) ? BRASS : STEEL) // prettier-ignore
      const fire = spin([[0, H - 0.0074], [R * 0.56, H - 0.0074], [R * 0.4, H - 0.0046], [0, H - 0.004]], 10).fill(EMBER).shade((x, _y, z) => 0.55 + 0.45 * Math.sin(x * 1100 + grain) * Math.sin(z * 900)) // prettier-ignore
      const end = way[way.length - 1]
      // (the bowl in the palm, the thumb by its rim, and the stem out over the hand's root to the face)
      const k = Math.SQRT1_2
      return { parts: [bowl, stem, ring], fire: [fire], grip: { at: [0, H * 0.45, 0.001], along: [0, k, -k], out: [0, k, k] }, mouth: { at: [end[0], end[1], end[2] + 0.004], along: [0, o.style ? 0 : 0.1, -1] }, burns: [0, H, 0] } // prettier-ignore
    },
  ],
  vape: [
    'סיגריה אלקטרונית',
    ['עט', 'קופסה'],
    (o, d) => {
      const metal = ink(d.pick(['#2b2d30', '#8f979c', '#d8d5cc', '#6c4a3a']))
      const tint = mixC(o.main, metal, d.pick([0, 0.35, 1]))
      const lamp: V3 = d.pick([[0.1, 0.7, 1.1], [0.15, 1, 0.3], [1.1, 0.5, 0.05], [0.7, 0.15, 1.1]]) // prettier-ignore
      if (o.style) {
        // a small box with a round mouthpiece on its corner
        const [w, h, t] = [d.in(0.034, 0.042) * o.big, d.in(0.056, 0.068) * o.long, 0.019 * o.big]
        const y = 0.027
        const x = w * 0.18
        const body = box(w, h, t, tint, 7).place([-x, y, 0])
        const parts = [
          round(
            [
              [0, 0],
              [0.0042, 0.0002],
              [0.0048, 0.002],
              [0.0044, 0.012],
              [0.0066, 0.018],
              [0.0074, y + 0.001],
              [0, y + 0.001],
            ],
            ink('#1f2022'),
            10,
          ),
          body,
          box(w * 1.012, 0.004, t * 1.03, dark(metal, 0.8), 7).place([-x, y + 0.006, 0]),
          box(w * 1.012, 0.003, t * 1.03, dark(metal, 0.8), 7).place([-x, y + h - 0.006, 0]),
        ]
        const fire = box(0.005, 0.0036, 0.001, lamp, 4).place([-x, y + h * 0.3, t / 2 + 0.0004])
        return { parts, fire: [fire], thick: 0.026, grip: { at: [-x, y + h * 0.55, 0], along: INTO, out: [0, 0, 1] }, mouth: { at: [0, 0.005, 0], along: INTO } }
      }
      const L = d.in(0.104, 0.122) * o.long
      const r = d.in(0.0058, 0.0072) * o.big
      const parts = [
        round(
          [
            [0, 0],
            [r * 0.6, 0.0002],
            [r * 0.68, 0.002],
            [r * 0.6, 0.012],
            [r * 0.92, 0.021],
            [0, 0.021],
          ],
          ink('#1f2022'),
          10,
        ),
        round(
          [
            [0, 0.021],
            [r * 0.92, 0.021],
            [r, 0.022],
            [r, L - 0.002],
            [r * 0.8, L],
            [0, L],
          ],
          tint,
          12,
        ),
        ...[0.023, L * 0.62, L - 0.006].map((y) => round([[r, y - 0.0014], [r * 1.07, y - 0.001], [r * 1.07, y + 0.001], [r, y + 0.0014]], metal, 12)), // prettier-ignore
      ]
      const fire = box(0.0044, 0.0044, 0.0012, lamp, 3).place([0, L * 0.7, r])
      return { parts, fire: [fire], grip: { at: [0, 0.064, 0], along: INTO, out: [0, 0, 1] }, mouth: { at: [0, 0.005, 0], along: INTO } }
    },
  ],
  hosepipe: [
    'פומית של נרגילה',
    ['עץ', 'מתכת'],
    (o, d) => {
      const L = d.in(0.18, 0.21) * o.long
      const r = 0.0088 * o.big
      const m = d.pick([BRASS, STEEL])
      const c = o.style ? m : mixC(o.wood, ink('#5a2f1c'), 0.45)
      const [a, b] = [d.in(0.9, 1.12), d.in(0.8, 0.95)]
      // turned: a thin end for the lips, rings, a belly for the hand, and the hose out of its other end
      const parts = [
        round(
          [
            [0, 0],
            [0.0042, 0.0003],
            [0.005, 0.003],
            [0.0044, 0.016],
            [0.0062, 0.036],
            [0, 0.036],
          ],
          ink(d.pick(['#e9dfc6', '#c98a3a', '#1f2022'])),
          10,
        ),
        round([[0, 0.036], [0.0062, 0.036], [r * 1.02, 0.041], [r * 0.8, 0.047], [r * b, 0.07], [r * a, L * 0.6], [r * b, L * 0.86], [r * 1.18, L * 0.94], [r * 0.9, L], [0, L]], c, 12).shade((x, y, z) => (o.style ? 1 : 0.95 + 0.1 * Math.sin(y * 500 + x * 700 + z * 300))), // prettier-ignore
        ...[0.041, L * 0.92].map((y) => round([[r * 0.9, y - 0.003], [r * 1.24, y - 0.0016], [r * 1.24, y + 0.0016], [r * 0.9, y + 0.003]], o.style ? dark(o.main, 0.9) : m, 12)), // prettier-ignore
      ]
      return { parts, grip: { at: [0, 0.092, 0], along: INTO, out: [0, 0, 1] }, mouth: { at: [0, 0.005, 0], along: INTO }, hose: { at: [0, L, 0], c: mixC(o.main, [0.25, 0.1, 0.12], 0.35) } } // prettier-ignore
    },
  ],
  lighter: [
    'מצית',
    ['מצית', 'גפרור'],
    (o, d) => {
      if (o.style) {
        // a match, lit
        const L = 0.05
        const parts = [
          box(0.0026, L, 0.0026, ink('#d9b98a'), 14),
          round(
            [
              [0, L - 0.004],
              [0.0021, L - 0.003],
              [0.0023, L - 0.0005],
              [0, L + 0.0015],
            ],
            ink('#2a2320'),
            7,
          ),
        ]
        return { parts, fire: [flame(L - 0.004, 0.021, d)], grip: { at: [0, 0.012, 0], along: [0, 1, 0], out: [0, 0, 1] }, flame: [0, L + 0.012, 0] }
      }
      const [w, h, t] = [0.024, d.in(0.052, 0.062), 0.0115]
      const brass = d.yes(0.4)
      const parts = [
        box(w, h, t, brass ? mixC(BRASS, o.main, 0.15) : o.main, brass ? 8 : 3.4),
        box(w * 0.94, 0.011, t * 0.9, STEEL, 5).place([0, h, 0]),
        spin([[0, -0.0036], [0.0042, -0.0036], [0.0042, 0.0036], [0, 0.0036]], 9).fill(dark(STEEL, 0.6)).place([w * 0.2, h + 0.0125, 0], [Math.PI / 2, 0, 0]), // prettier-ignore
      ]
      return { parts, fire: [flame(h + 0.01, 0.024, d).place([-w * 0.2, 0, 0])], grip: { at: [0, h * 0.35, 0], along: [0, 1, 0], out: [0, 0, 1] }, flame: [-w * 0.2, h + 0.025, 0] }
    },
  ],
  papers: [
    'נייר לגלגול',
    ['לבן', 'חום'],
    (o, d) => {
      // a leaf of paper bent to a gutter along x, the tobacco in it
      const [L, w] = [0.036, 0.0095]
      const c = ink(o.style ? d.pick(['#c9a878', '#b98f5c']) : d.pick(['#f7f3ea', '#f1e9d8']))
      const s = new Shape()
      const rows = 8
      for (const side of [0, 1])
        for (let i = 0; i <= rows; i++) {
          const a = -1.9 + (i / rows) * (3.1 + 0.6)
          const r = 0.0042 + side * 0.0003 + (i / rows) ** 3 * w * 0.5
          for (const x of [-L, -L / 3, L / 3, L]) s.vertex(x, Math.cos(a) * -r, Math.sin(a) * r, c)
        }
      const n = 4 * (rows + 1)
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < 3; k++) {
          const [p, q] = [i * 4 + k, (i + 1) * 4 + k]
          s.tri(p, q + 1, q)
          s.tri(p, p + 1, q + 1)
          s.tri(n + p, n + q, n + q + 1)
          s.tri(n + p, n + q + 1, n + p + 1)
        }
      const fill = tube(Array.from({ length: 7 }, (_, k): V3 => [-L * 1.02 + (k / 6) * L * 2.04, Math.sin(k * 2.1) * 0.0005, Math.cos(k * 1.7) * 0.0005]), 0.0036, { seg: 7, steps: 1, round: [0.001, 0.001] }).fill(TOBACCO).shade((x, y, z) => 0.8 + 0.5 * Math.sin(x * 1900 + y * 900) * Math.sin(z * 1700 + x * 700)) // prettier-ignore
      return { parts: [s, fill], both: L * 2, grip: { at: [0, -0.03, -0.05], along: [0, 0, 1], out: [0, -1, 0] } }
    },
  ],
}
/** A small flame that stands from `y` up, as high as `h`. */
function flame(y: number, h: number, d: Dice): Shape {
  const s = loft([[0, 0.3], [0.2, 1], [0.45, 0.86], [0.75, 0.4], [1, 0.02]].map(([t, k]) => ({ c: [Math.sin(t * 3 + d.in(0, 0.3)) * 0.0008, y + t * h, 0] as V3, rx: 0.0042 * k, ry: 0.0042 * k })), { seg: 8, steps: 2, up: [0, 0, 1] }) // prettier-ignore
  return s.paint((_x, v) => mixC([0.5, 0.75, 1.8], FLAME, Math.min(1, ((v - y) / h) * 4)))
}
