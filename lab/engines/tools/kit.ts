import { loft, rgb, Shape, spin, squircle, tube, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Thing } from '../base/thing'

// What tools are made of: how a hand holds one, the sticks, sheets, pots and handles they share, their metals.

/** Where a hand takes it: the place, which way the thumb points along it, and which way the fingers' knuckles look. */
export type Grip = {
  at: V3
  along: V3
  out: V3
  /** `out` is where the palm looks, whichever hand it is: what lies in a hand and not in a fist */
  palm?: true
  /** a thin thing between the first two fingers, near their ends: `along` is the way it comes out on the palm's side, and
   *  `out` the way the fingers point */
  pinch?: true
}
export type Held = Thing & {
  grip: Grip
  /** the other hand's place, for a tool of two hands */
  second?: Grip
  /** how heavy it is (./heft.ts), and how thick where a fist closes on it (metres); none: it lies in an open hand or
   *  between two */
  kg: number
  thick?: number
  /** it hangs from the hand and stays upright (a bucket), or two hands carry it before the body: how far apart */
  hangs?: boolean
  both?: number
  /** it is full of what gives and shifts (grain): it hangs round the hands that have it (people/engine/full.ts) */
  full?: true
  /** two carry it, one at each end: how long it is from end to end (along its x) */
  ends?: number
  /** two hands push it and this place of it stays on the ground (a wheelbarrow's wheel) */
  rolls?: V3
  /** two hands turn it about this line (a steering wheel) */
  spins?: V3
  /** the round of it that arms go over and not through (a guitar): its middle and its half sizes */
  solid?: Solid
  /** what of it touches the lips, and which way it goes into them (none: it does not go to a mouth) */
  mouth?: Mouth
  /** where it glows and smokes */
  burns?: V3
  /** where its flame is hottest (a lighter): it burns only by what it lights */
  flame?: V3
  /** the end a hose goes out of, to a water pipe that stands by, and the hose's colour */
  hose?: { at: V3; c: V3 }
}
export type Solid = { at: V3; half: V3 }
/** `rim`: one drinks over the edge of a round so wide about `at`, whichever side of it is nearest */
export type Mouth = { at: V3; along: V3; rim?: number }
export type Make = (
  o: Told,
  d: Dice,
) => { parts: Shape[]; metal?: Shape[]; /** what gives light: over 1 by day, and it glows at night */ fire?: Shape[]; grip?: Grip; second?: Grip } & Partial<
  Pick<Held, 'thick' | 'hangs' | 'both' | 'full' | 'ends' | 'rolls' | 'spins' | 'solid' | 'mouth' | 'burns' | 'flame' | 'hose'>
>
/** a tool: its name, its two looks' names, how it is made */
export type Tool = [label: string, looks: [string, string], make: Make]
export type Told = { long: number; big: number; wood: V3; main: V3; worn: number; style: number }

export const UP: Grip = { at: [0, 0, 0], along: [0, 1, 0], out: [0, 0, 1] }
export const at = (y: number, z = 0): Grip => ({ ...UP, at: [0, y, z] })
export const ink = (c: string) => rgb(parseInt(c.slice(1), 16))
export const STEEL = ink('#8f979c')
export const EDGE = ink('#c3c9cc')
export const IRON = ink('#4a4e52')
export const BRASS = ink('#c79a45')
export const mixC = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
export const dark = (c: V3, k = 0.6): V3 => [c[0] * k, c[1] * k, c[2] * k]

/** A round stick up from y0 to y1, a little thinner and thicker as wood is, its ends rounded. */
export function pole(y0: number, y1: number, r: number, c: V3, o: { bend?: number; end?: V3; swell?: number } = {}): Shape {
  const n = 7
  const s = loft(
    Array.from({ length: n }, (_, k) => {
      const t = k / (n - 1)
      const w = r * (1 + (o.swell ?? 0.08) * Math.sin(t * 7 + 1) + (t > 0.86 ? 0.12 : 0))
      return { c: [0, y0 + (y1 - y0) * t, (o.bend ?? 0) * Math.sin(t * Math.PI)] as V3, rx: w, ry: w }
    }),
    { seg: 8, steps: 1, up: [0, 0, 1], round: [r * 0.5, r * 0.7] },
  )
  return s.fill(c).shade((x, y) => 0.9 + 0.16 * Math.sin(y * 60 + x * 400) ** 2 * 0.6)
}
/** A flat sheet: an outline (x, y) `thick` in z, a little rounded; `dish` bends it back at its middle. */
export function sheet(outline: [number, number][], thick: number, c: V3, dish: (x: number, y: number) => number = () => 0): Shape {
  const s = new Shape()
  const mid: V3 = [outline.reduce((q, v) => q + v[0], 0) / outline.length, outline.reduce((q, v) => q + v[1], 0) / outline.length, 0]
  const ring = (k: number, z: number) => outline.map(([x, y]) => s.vertex(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, z + dish(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k), c))
  const n = outline.length
  const h = thick / 2
  const rings = [ring(0.5, h), ring(1, h), ring(1, -h), ring(0.5, -h)]
  const a = s.vertex(mid[0], mid[1], h + dish(mid[0], mid[1]), c)
  const b = s.vertex(mid[0], mid[1], -h + dish(mid[0], mid[1]), c)
  let area = 0
  for (let k = 0; k < n; k++) area += outline[k][0] * outline[(k + 1) % n][1] - outline[(k + 1) % n][0] * outline[k][1]
  const tri = (p: number, q: number, r: number) => (area > 0 ? s.tri(p, q, r) : s.tri(p, r, q))
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    tri(a, rings[0][k], rings[0][j])
    for (let q = 0; q < 3; q++) {
      tri(rings[q][k], rings[q + 1][k], rings[q][j])
      tri(rings[q][j], rings[q + 1][k], rings[q + 1][j])
    }
    tri(b, rings[3][j], rings[3][k])
  }
  return s
}
export const box = (w: number, h: number, d: number, c: V3, r = 6): Shape =>
  loft(
    [
      { c: [0, 0, 0], rx: w / 2, ry: d / 2 },
      { c: [0, h, 0], rx: w / 2, ry: d / 2 },
    ],
    { seg: 16, steps: 1, up: [0, 0, 1], caps: [true, true], shape: (a) => squircle(a, r) },
  ).fill(c)
/** Round and open: walls out from the bottom up and back down inside. */
export const pot = (rs: [number, number][], thick: number, c: V3, inside: V3, seg = 18): Shape => {
  const top = rs[rs.length - 1]
  const prof: [number, number][] = [
    [0, rs[0][1]],
    ...rs,
    [top[0] - thick, top[1]],
    ...rs
      .slice(0, -1)
      .reverse()
      .map(([r, y]): [number, number] => [r - thick, y + thick]),
    [0, rs[0][1] + thick],
  ]
  return spin(prof, seg).paint((x, y, z) => (Math.hypot(x, z) < top[0] - thick * 0.6 && y > rs[0][1] + thick * 0.6 && y < top[1] - 0.002 ? inside : c))
}
/** A bar bent over a pot from side to side: a bucket's handle; the hand takes its middle. */
export const bail = (w: number, y: number, up: number, r: number, c: V3) =>
  tube(
    Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * Math.PI
      return [-Math.cos(a) * w, y + Math.sin(a) ** 0.8 * up, 0] as V3
    }),
    r,
    { seg: 6, steps: 1, round: [r, r] },
  ).fill(c)
export const HANG = (y: number): Grip => ({ at: [0, y, 0], along: [1, 0, 0], out: [0, -1, 0] })
export const socket = (y0: number, y1: number, r0: number, r1: number) => tube([[0, y0, 0], [0, y1, 0]], [r0, r1], { seg: 8, steps: 1, round: [0.002, 0.004] }).fill(IRON) // prettier-ignore

/** A leaf of paper as `box` makes one, its front in small squares: something may be painted on it. */
export function page(w: number, h: number, d: number, c: V3, n = 12, m = 14): Shape {
  const s = new Shape()
  const row = (z: number) => Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => s.vertex((i / n - 0.5) * w, (j / m) * h, z, c)))
  const [f, b] = [row(d / 2), row(-d / 2)]
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      s.tri(f[j][i], f[j][i + 1], f[j + 1][i + 1])
      s.tri(f[j][i], f[j + 1][i + 1], f[j + 1][i])
      s.tri(b[j][i], b[j + 1][i + 1], b[j][i + 1])
      s.tri(b[j][i], b[j + 1][i], b[j + 1][i + 1])
    }
  const side = (a: number, q: number, e: number, g: number) => {
    s.tri(a, q, e)
    s.tri(q, g, e)
  }
  for (let i = 0; i < n; i++) {
    side(b[0][i], b[0][i + 1], f[0][i], f[0][i + 1])
    side(f[m][i], f[m][i + 1], b[m][i], b[m][i + 1])
  }
  for (let j = 0; j < m; j++) {
    side(f[j][0], f[j + 1][0], b[j][0], b[j + 1][0])
    side(b[j][n], b[j + 1][n], f[j][n], f[j + 1][n])
  }
  return s
}

/** Walls between rings of the same corners, one on another, and flat ends: a shape that is not round. */
export function walls(s: Shape, rings: number[][]) {
  const n = rings[0].length
  for (let q = 0; q < rings.length - 1; q++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      s.tri(rings[q][k], rings[q + 1][j], rings[q][j])
      s.tri(rings[q][k], rings[q + 1][k], rings[q + 1][j])
    }
  const top = rings[rings.length - 1]
  for (let k = 1; k < n - 1; k++) {
    s.tri(rings[0][0], rings[0][k], rings[0][k + 1])
    s.tri(top[0], top[k + 1], top[k])
  }
}

/** Open and not round (a box, a bag, a tray): rings of half a width, a height and half a depth, up outside and down inside. */
export function tub(rings: [w: number, y: number, d: number][], q: number, c: V3, seg = 24): Shape {
  const s = new Shape()
  const ring = ([w, y, d]: [number, number, number]) =>
    Array.from({ length: seg }, (_, k) => {
      const a = ((k + 0.5) / seg) * Math.PI * 2
      const r = squircle(a, q)
      return s.vertex(Math.sin(a) * w * r, y, -Math.cos(a) * d * r, c)
    })
  walls(s, rings.map(ring))
  return s
}

/** How large a tool is for someone (against the middle grown-up): a child has a child's rake. */
export const toolSize = (tall: number) => Math.min(1.12, Math.max(0.7, tall))
