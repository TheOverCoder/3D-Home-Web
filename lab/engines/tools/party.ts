import { blob, Shape, spin, tube, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { at, box, dark, EDGE, ink, mixC, pot, STEEL, type Grip, type Tool } from './kit'

// What a party has in its hands: juice with a slice of orange, a horn to blow, paper to throw, cake on a small plate; and a
// bar's shaker.

const GLASS: V3 = [0.86, 0.92, 0.93]
const BRIGHT = ['#e4574c', '#f2b632', '#3f9fc0', '#5aa95a', '#d773a8', '#f4ead2'].map(ink)

/** A strip of paper through these points, seen from both its sides (`w` wide, across the way it goes). */
function ribbon(way: V3[], w: number, c: V3): Shape {
  const s = new Shape()
  const flat = 0.0012
  const rings = way.map((p, k) => {
    const [a, b] = [way[Math.max(0, k - 1)], way[Math.min(way.length - 1, k + 1)]]
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
    const l = Math.hypot(dx, dz) || 1
    const [nx, nz] = [(-dz / l) * (w / 2), (dx / l) * (w / 2)]
    return [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([q, h]) => s.vertex(p[0] + nx * q, p[1] + flat * h, p[2] + nz * q, c))
  })
  for (let k = 1; k < rings.length; k++)
    for (let q = 0; q < 4; q++) {
      const [a, b, d, e] = [rings[k - 1][q], rings[k - 1][(q + 1) % 4], rings[k][(q + 1) % 4], rings[k][q]]
      s.tri(a, b, d)
      s.tri(a, d, e)
    }
  for (const [r, back] of [
    [rings[0], true],
    [rings.at(-1)!, false],
  ] as const)
    // prettier-ignore
    for (const [a, b, d] of [
      [0, 1, 2],
      [0, 2, 3],
    ])
      if (back) s.tri(r[a], r[d], r[b])
      else s.tri(r[a], r[b], r[d])
  return s
}
/** Paper of a party about its middle: streamers that curl out of it, each with small squares on it. */
function burst(R: number, n: number, d: Dice): Shape[] {
  const parts: Shape[] = [blob(R * 0.09, 1).fill(BRIGHT[1])]
  for (let k = 0; k < n; k++) {
    const e = d.of(k)
    const y = 1 - (2 * (k + 0.5)) / n
    const a = k * 2.4
    const out: V3 = [Math.sin(a) * Math.sqrt(1 - y * y), y * 0.8, Math.cos(a) * Math.sqrt(1 - y * y)]
    const far = R * e.in(0.75, 1)
    const curl = e.in(0, 6)
    const way = Array.from({ length: 13 }, (_, i): V3 => {
      const t = i / 12
      const c = 0.13 * R * Math.min(1, t * 3)
      return [out[0] * far * t + c * Math.sin(curl + t * 11), out[1] * far * t - 0.1 * R * t * t + c * 0.6 * Math.sin(curl + 2 + t * 9), out[2] * far * t + c * Math.cos(curl + t * 11)]
    })
    parts.push(ribbon(way, 0.022, BRIGHT[k % 6]))
    for (const i of [3, 5, 7, 9, 11, 12])
      parts.push(
        ribbon(
          [
            [0, 0, -R * 0.06],
            [0, 0, R * 0.06],
          ],
          R * 0.1,
          BRIGHT[(k + i) % 6],
        ).place(way[i], [e.in(-0.7, 0.7), e.in(0, 3), e.in(-0.7, 0.7)]),
      )
  }
  return parts
}

export const PARTY: Record<string, Tool> = {
  juice: [
    'כוס מיץ',
    ['תפוזים', 'פטל'],
    (o) => {
      const b = o.big
      const [r, h] = [0.036 * b, 0.125 * b]
      const c = o.style ? ink('#c93a55') : ink('#f2992e')
      const wide = (y: number) => r * (0.78 + (0.22 * y) / h)
      const bands: [number, V3][] = [[0.08, GLASS], [0.8, c], [1, GLASS]] // prettier-ignore
      const rings = bands.flatMap(([to], k): [number, number][] => [k ? bands[k - 1][0] * h + 0.0004 : 0, to * h].map((y) => [wide(y), y]))
      const tint = (_x: number, y: number) => bands.find(([to]) => y <= to * h + 0.0002)?.[1] ?? GLASS
      const parts = [
        pot(rings, 0.0035, c, GLASS, 18).paint(tint),
        spin([[0, h * 0.7], [wide(h * 0.8) - 0.003, h * 0.7], [wide(h * 0.8) - 0.003, h * 0.8], [0, h * 0.8]], 14).fill(mixC(c, [1, 1, 1], 0.12)), // prettier-ignore
        // (a round of orange astride the edge, on the side away from the hand)
        tube([[r * 0.98, h * 0.97, 0.0022], [r * 0.98, h * 0.97, -0.0022]], 0.023 * b, { seg: 16, steps: 1, caps: [true, true] }).paint((x, y) => (Math.hypot(x - r * 0.98, y - h * 0.97) > 0.017 * b ? ink('#ee8420') : ink('#ffc65c'))), // prettier-ignore
      ]
      return { parts, grip: { at: [0, h * 0.42, 0.01], along: [0, 1, 0], out: [0, 0, -1] }, hangs: true, mouth: { at: [0, h, 0], along: [0, 1, 0], rim: r } }
    },
  ],
  partyhorn: [
    'צפצפת מסיבות',
    ['לשון נגללת', 'חצוצרה'],
    (o, d) => {
      const b = o.big
      const [c, c2] = [o.main, d.pick(BRIGHT)]
      const L = 0.34 * b
      const pipe = spin([[0, 0], [0.0055, 0], [0.006, 0.05], [0.0085, 0.062], [0, 0.064]], 12).fill([0.95, 0.93, 0.86]) // prettier-ignore
      const grip: Grip = { at: [0, 0.044, 0], along: [0, -1, 0], out: [0, 0, 1] }
      const mouth = { at: [0, 0, 0] as V3, along: [0, -1, 0] as V3 }
      const stripe = (y: number) => (Math.floor(((y - 0.05) / (L - 0.05)) * 9) % 2 ? c2 : c)
      const steps = Array.from({ length: 10 }, (_, k) => 0.055 + ((L - 0.055) * k) / 9)
      const rings = (wide: (y: number) => number) => steps.flatMap((y, k): [number, number][] => (k && k < 9 ? [[wide(y), y - 0.0004], [wide(y), y + 0.0004]] : [[wide(y), y]])) // prettier-ignore
      if (o.style) {
        const wide = (y: number) => 0.009 + 0.05 * b * ((y - 0.055) / (L - 0.055)) ** 1.6
        return { parts: [pipe, pot(rings(wide), 0.002, c, dark(c, 0.6), 18).paint((_x, y) => stripe(y))], grip, mouth }
      }
      // (blown out to its end, where the last of it is still rolled)
      const tongue = spin([[0, 0.05], ...rings(() => 0.0125), [0, L]], 10).paint((_x, y) => stripe(y)).place([0, 0, 0], [0, 0, 0], [1, 1, 0.5]) // prettier-ignore
      const roll = tube([[0.0125, L + 0.008, 0.012], [-0.0125, L + 0.008, 0.012]], 0.016, { seg: 14, steps: 1, caps: [true, true], round: [0.002, 0.002] }).fill(c2) // prettier-ignore
      return { parts: [pipe, tongue, roll], grip, mouth }
    },
  ],
  confetti: [
    'חופן קונפטי',
    ['צבעוני', 'זהב'],
    (o, d) => {
      // (what a hand holds of it, and what stands up out of it)
      const r = 0.05 * o.big
      const all = o.style ? ['#e8b53c', '#fbe9a8', '#c98a25'].map(ink) : BRIGHT
      const parts = [blob(r, 2).fill(all[0]).place([0, r * 0.45, 0], [0, 0, 0], [1.15, 0.5, 1.25])] // prettier-ignore
      for (let k = 0; k < 26; k++) {
        const e = d.of(k)
        const [a, u] = [k * 2.4, Math.sqrt((k + 0.5) / 26)]
        parts.push(ribbon([[0, 0, -0.013], [0, 0, 0.013]], 0.02, all[k % all.length]).place([Math.sin(a) * r * u * 1.1, r * (0.45 + 0.55 * Math.sqrt(1 - u * u * 0.9)), Math.cos(a) * r * u * 1.2], [e.in(-0.9, 0.9), e.in(0, 3), e.in(-0.9, 0.9)])) // prettier-ignore
      }
      return { parts, grip: { at: [0, 0, 0], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  confettifly: [
    'קונפטי באוויר',
    ['סרטים', 'ענן גדול'],
    (o, d) => {
      const R = (o.style ? 0.38 : 0.34) * o.big
      return { parts: burst(R, 13, d), grip: { at: [0, 0, 0], along: [0, 1, 0], out: [0, 0, 1] }, both: 0.12 }
    },
  ],
  cakeplate: [
    'צלחת עם עוגה',
    ['שוקולד', 'תות'],
    (o) => {
      const R = 0.088 * o.big
      const [cream, crumb] = [o.style ? ink('#f4a9bd') : ink('#6b3a22'), o.style ? ink('#f6e2b4') : ink('#a5642f')]
      const white: V3 = [0.97, 0.94, 0.88]
      const plate = spin([[0, 0], [R * 0.6, 0], [R, 0.014], [R * 0.97, 0.018], [R * 0.6, 0.006], [0, 0.006]], 22).fill([0.97, 0.95, 0.9]).blend(o.main, (x, _y, z) => (Math.abs(Math.hypot(x, z) - R * 0.88) < 0.005 ? 1 : 0)) // prettier-ignore
      // a wedge lying as it was cut: crumb, cream, crumb, and icing on the top
      const s = new Shape()
      const ys: [number, V3][] = [[0.004, crumb], [0.024, crumb], [0.0242, white], [0.031, white], [0.0312, crumb], [0.05, crumb], [0.0502, cream], [0.06, cream]] // prettier-ignore
      const k = 1.15 * o.big
      const rings = ys.map(([y, c]) => [[0, -0.05], [0.034, 0.042], [0, 0.05], [-0.034, 0.042]].map(([x, z]) => s.vertex(x * k, y * k, z * k, c))) // prettier-ignore
      for (let i = 1; i < rings.length; i++)
        for (let q = 0; q < 4; q++) {
          const [a, b, c, e] = [rings[i - 1][q], rings[i - 1][(q + 1) % 4], rings[i][(q + 1) % 4], rings[i][q]]
          s.tri(a, c, b)
          s.tri(a, e, c)
        }
      const [low, top] = [rings[0], rings.at(-1)!]
      for (const [a, b] of [
        [1, 2],
        [2, 3],
      ] as const) {
        s.tri(top[0], top[b], top[a])
        s.tri(low[0], low[a], low[b])
      }
      const berry = blob(0.0125 * o.big, 2)
        .fill(ink('#c02f38'))
        .place([0, 0.068 * k, 0.018 * k])
      return { parts: [plate, s, berry], grip: { at: [0, 0, 0.02], along: [1, 0, 0], out: [0, 1, 0], palm: true }, hangs: true }
    },
  ],
  cakefork: [
    'מזלג עם עוגה',
    ['שוקולד', 'תות'],
    (o) => {
      const L = 0.16 * o.long
      const bite = box(0.022, 0.02, 0.018, o.style ? ink('#f6e2b4') : ink('#a5642f'), 5).place([0, 0, 0])
      const icing = box(0.022, 0.007, 0.018, o.style ? ink('#f4a9bd') : ink('#6b3a22'), 5).place([0, -0.004, 0])
      const stem = tube([[0, 0.014, 0], [0, 0.04, 0.004], [0, L * 0.7, 0.002], [0, L, 0]], [0.0035, 0.0022, 0.0034, 0.0048], { seg: 7, steps: 3, round: [0.001, 0.003] }).fill(STEEL) // prettier-ignore
      return { parts: [bite, icing], metal: [stem], grip: { at: [0, L * 0.72, 0], along: [0, -1, 0], out: [0, 0, 1] }, mouth: { at: [0, 0, 0], along: [0, -1, 0] } }
    },
  ],
  shaker: [
    'שייקר',
    ['פלדה', 'נחושת'],
    (o) => {
      const b = o.big
      const [r, h] = [0.041 * b, 0.235 * b]
      const c = o.style ? ink('#c9824f') : EDGE
      const lip = dark(c, 0.75)
      const metal = [
        spin([[0, 0], [r * 0.78, 0], [r * 0.82, 0.004], [r, h * 0.6], [r * 1.05, h * 0.605], [r * 1.05, h * 0.64], [r * 0.98, h * 0.645], [r * 0.62, h * 0.82], [r * 0.58, h * 0.83], [r * 0.58, h * 0.96], [r * 0.45, h], [0, h]], 20) // prettier-ignore
          .fill(c)
          .shade((x, y, z) => (y > h * 0.6 && y < h * 0.65 ? lip[0] / c[0] : 0.92 + 0.2 * Math.max(0, Math.sin(Math.atan2(z, x) * 2 + 0.6)))),
      ]
      const band = spin([[r * 0.5, h * 0.3], [r * 0.93, h * 0.3], [r * 0.955, h * 0.4], [r * 0.5, h * 0.4]], 18).fill(o.main) // prettier-ignore
      return { parts: [band], metal, grip: at(h * 0.3), second: { at: [0, h * 0.86, 0], along: [0, -1, 0], out: [0, 0, 1] } }
    },
  ],
}
