import { noise3, type V3 } from '../../../src/lib/sculpt'
import { cat, FURS } from './life'
import { bucket, potted } from './yard-water'
import {
  as, basket, bead, beam, bent, bloom, box3, cap, CREAM, crop, dark, EMBER, face, footGrass, gable, gableEnd, gableWall, hoop, IRON, lantern, logBetween, mix, pipe, pole, post, rope, ROPE, round, scallops, sheet, slope, SOIL, stick, stone, tube, tuft, turned, vine, weave, WHITE, TAU, type Y,
} from './yard-kit' // prettier-ignore

// What stands about a home: washing on its line, an oven, firewood, compost, beds of plants, an arch of roses, a pergola
// with its table, a table for a meal outside, a hammock, houses for birds.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]
type V2 = [number, number]

/** A thing of cloth cut to an outline, hanging in a small wind: `p` its top's middle, along x. */
function hung(y: Y, p: V3, pts: V2[], c: (v: number) => V3, seed: number) {
  const s = y.put.cloth
  const bend = (u: number, v: number): V3 => [p[0] + u, p[1] + v, p[2] + v * -0.12 * Math.sin(seed + u * 5) * 0.8 + 0.025 * Math.sin(u * 11 + seed) * Math.min(1, -v * 6)]
  const i = pts.map(([u, v]) => s.vertex(...bend(u, v), c(v), 0))
  for (let k = 1; k + 1 < i.length; k++) s.tri(i[0], i[k], i[k + 1])
}
/** One thing of the washing, its width given back. */
export function washing(y: Y, p: V3, what: number, seed: number): number {
  const { look, d } = y
  const cols: V3[] = [[0.84, 0.82, 0.76], look.accent, mix(look.flower, WHITE, 0.3), mix(look.accent, WHITE, 0.6), [0.8, 0.62, 0.25], [0.2, 0.3, 0.45]]
  const c = cols[Math.floor(seed * 7.3) % cols.length]
  const peg = (u: number) => box3(y.raw, [p[0] + u, p[1], p[2]], X, UP, Z, [-0.012, 0.012], [-0.045, 0.045], [-0.016, 0.016], y.bare(1.4), 0)
  const shade = (v: number) => dark(c, 1 + v * 0.18)
  if (what === 0) {
    // a sheet, its hem in the wind
    const [w, h] = [0.78, 0.92]
    const [nu, nv] = [y.n(6, 3), y.n(3, 2)]
    const f = (a: number, b: number): V3 => [p[0] - w / 2 + w * a, p[1] - h * b, p[2] + b * (0.1 * Math.sin(a * 6 + seed) + 0.09)]
    sheet(y, nu, nv, f, (i, j) => dark(weave(y, c, mix(c, WHITE, 0.6), i, j), 1 - 0.06 * (i % 2)))
    for (const u of [-0.33, 0, 0.33]) peg(u)
    return w
  }
  if (what === 1) {
    // a shirt by its hem, its arms down
    hung(y, p, [[0.17, 0], [-0.17, 0], [-0.176, -0.32], [-0.18, -0.5], [-0.08, -0.55], [0.08, -0.55], [0.18, -0.5], [0.176, -0.32]].reverse() as V2[], shade, seed) // prettier-ignore
    for (const m of [-1, 1]) hung(y, [p[0], p[1], p[2]], m > 0 ? [[0.18, -0.5], [0.176, -0.32], [0.34, -0.62], [0.27, -0.68]] : [[-0.176, -0.32], [-0.18, -0.5], [-0.27, -0.68], [-0.34, -0.62]], shade, seed) // prettier-ignore
    for (const u of [-0.13, 0.13]) peg(u)
    return 0.62
  }
  if (what === 2) {
    // trousers
    hung(y, p, [[-0.17, 0], [-0.18, -0.24], [-0.01, -0.24], [0.01, -0.24], [0.18, -0.24], [0.17, 0]], shade, seed) // prettier-ignore
    for (const m of [-1, 1]) hung(y, p, [[m * 0.18, -0.24], [m * 0.01, -0.24], [m * 0.05, -0.8], [m * 0.19, -0.8]], shade, seed) // prettier-ignore
    for (const u of [-0.14, 0.14]) peg(u)
    return 0.42
  }
  if (what === 3) {
    // a towel
    const h = d.in(0.45, 0.62)
    hung(y, p, [[-0.19, 0], [-0.19, -h], [0.19, -h], [0.19, 0]], (v) => (v < -0.3 ? mix(c, WHITE, 0.5) : c), seed) // prettier-ignore
    for (const u of [-0.15, 0.15]) peg(u)
    return 0.44
  }
  // a pair of socks
  for (const m of [-0.075, 0.075]) {
    hung(y, [p[0] + m, p[1] + 0.008, p[2]], [[-0.04, 0], [-0.042, -0.2], [0.03, -0.27], [0.1, -0.25], [0.1, -0.2], [0.04, -0.15], [0.04, 0]], shade, seed) // prettier-ignore
    peg(m)
  }
  return 0.32
}
/** Things along a line from a to b (sagging `sag`), as many as it holds. */
export function washLine(y: Y, a: V3, b: V3, sag: number, full: number) {
  rope(y, a, b, sag, 0.007, [0.7, 0.66, 0.58], as(y.put, 'trim', 'rope'), 8)
  const L = Math.hypot(b[0] - a[0], b[2] - a[2])
  const turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0])
  let u = 0.2
  while (u < L - 0.5) {
    const what = y.d.pick([0, 0, 1, 1, 2, 3, 3, 4])
    const w = [0.78, 0.62, 0.42, 0.44, 0.32][what]
    if (u + w > L - 0.15) break
    const t = (u + w / 2) / L
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t) + 0.006, a[2] + (b[2] - a[2]) * t]
    if (y.d.yes(0.35 + full * 0.65)) y.sub(p, turn, () => void washing(y, [0, 0, 0], what, y.d() * 6))
    u += w + y.d.in(0.06, 0.16)
  }
}
export function laundry(y: Y, form: number) {
  const { put } = y
  const full = y.full
  if (form === 2) {
    // one that turns: four arms and lines round them
    pole(put.metal, [0, 0, 0], [0, 1.95, 0], 0.032, [0.5, 0.52, 0.53], 8)
    const tipAt = (k: number, r: number): V3 => [Math.sin(k * 1.571) * r, 1.35 + r * 0.42, Math.cos(k * 1.571) * r]
    for (let k = 0; k < 4; k++) stick(put.metal, [0, 1.36, 0], tipAt(k, 1.25), 0.016, [0.5, 0.52, 0.53])
    for (const r of [0.62, 0.92, 1.2])
      for (let k = 0; k < 4; k++) {
        if (r === 1.2 && k < 3) washLine(y, tipAt(k, r), tipAt(k + 1, r), 0.02, full)
        else rope(y, tipAt(k, r), tipAt(k + 1, r), 0, 0.006, [0.7, 0.66, 0.58])
      }
    y.solid(0, 0, 0.08, 1.9, 0.08)
  } else if (form === 3) {
    // two crooked poles and a prop between them
    for (const m of [-1, 1]) {
      put.wood.add(pipe([[m * 1.72, 0, 0], [m * 1.66, 0.9, 0.03], [m * 1.7, 1.75, 0]], [0.055, 0.045, 0.04], { seg: 6, ends: ['flat', 'flat'], colour: () => y.look.wood, cut: () => CREAM })) // prettier-ignore
      for (const q of [-1, 1]) pole(y.raw, [m * 1.7, 1.68, 0], [m * 1.7 + 0.02, 1.95, q * 0.12], 0.025, y.bare(), 5)
      y.solid(m * 1.7, 0, 0.06, 1.8, 0.06)
    }
    washLine(y, [-1.69, 1.72, 0], [1.69, 1.72, 0], 0.13, full)
    pole(y.raw, [0.35, 0, 0.45], [0.05, 1.66, 0.0], 0.022, y.bare(1.1), 5)
  } else {
    // two posts with arms, two lines
    for (const m of [-1, 1]) {
      post(y, m * 1.6, 0, 1.85, 0.05)
      beam(put.wood, [m * 1.6, 1.78, -0.5], [m * 1.6, 1.78, 0.5], 0.035, 0.035, y.w(0.95))
      for (const q of [-1, 1]) beam(put.wood, [m * 1.6, 1.5, 0], [m * 1.6, 1.76, q * 0.28], 0.022, 0.022, y.w(0.9))
      y.solid(m * 1.6, 0, 0.06, 1.8, 0.06)
    }
    for (const z of [-0.42, 0.42]) washLine(y, [-1.6, 1.8, z], [1.6, 1.8, z], 0.06, z > 0 ? full : full * 0.5)
  }
  if (full > 0.4) {
    basket(y, [0.9, 0, 0.72], 0.26, 0.24, null)
    for (let k = 0; k < 3; k++) bead(put.cloth, [0.82 + k * 0.09, 0.2 + (k % 2) * 0.03, 0.7 + (k % 2) * 0.07], 0.11, k === 1 ? y.look.accent : [0.82, 0.8, 0.74], 0.6, 6)
  }
}

export function oven(y: Y, form: number, made: string) {
  const { put, look, d } = y
  const [bs, bc] = made === 'brick' ? [put.brick, y.brick()] : made === 'clay' ? [put.wall, dark(y.clay(), 0.95)] : [put.stone, look.stone]
  const clay: V3 = made === 'clay' ? y.clay() : mix([0.62, 0.4, 0.24], look.wall, 0.35)
  /** An opening, round above, with fire in it. */
  const mouth = (x: number, y0: number, z: number, r: number, h: number) => {
    const n = 6
    const arc = (q: number, e: number): V3[] => Array.from({ length: n + 1 }, (_, k): V3 => [x + Math.cos((k / n) * Math.PI) * q, y0 + (h - r) + Math.sin((k / n) * Math.PI) * q, z + e])
    const a = [[x - r, y0, z] as V3, [x + r, y0, z] as V3, ...arc(r, 0)]
    // the dark in it (a thin closed leaf), stones round it
    face(put.trim, a.map((p): V3 => [p[0], p[1], z + 0.012]), [0.02, 0.012, 0.008], 0) // prettier-ignore
    face(put.trim, [...a].reverse().map((p): V3 => [p[0], p[1], z - 0.05]), [0.02, 0.012, 0.008], 0) // prettier-ignore
    a.forEach((p, k) => {
      const q = a[(k + 1) % a.length]
      face(put.trim, [[p[0], p[1], z - 0.05], [q[0], q[1], z - 0.05], [q[0], q[1], z + 0.012], [p[0], p[1], z + 0.012]], [0.02, 0.012, 0.008], 0) // prettier-ignore
    })
    for (let k = 0; k < 7; k++) {
      const t = ((k + 0.5) / 7) * Math.PI
      y.sub([x + Math.cos(t) * (r + 0.05), y0 + (h - r) + Math.sin(t) * (r + 0.05), z - 0.01], 0, () => {
        const c = made === 'brick' ? dark(y.brick(), d.in(0.85, 1.1)) : y.st(1.08)
        const [u, v]: V3[] = [[-Math.sin(t), Math.cos(t), 0], [Math.cos(t), Math.sin(t), 0]] // prettier-ignore
        box3(y.put.stone, [0, 0, 0], v, u, Z, [-0.05, 0.05], [-((r + 0.05) * 1.5) / 7, ((r + 0.05) * 1.5) / 7], [-0.05, 0.055], c, 0.6)
      })
    }
    for (let k = 0; k < y.n(5, 2); k++) turned(as(put, 'glass', 'none'), x + d.in(-r * 0.55, r * 0.55), z + 0.02, [[0.03, y0 + 0.0], [0.035, y0 + 0.05], [0, y0 + d.in(0.12, 0.2)]], 5, mix(EMBER, [1, 0.75, 0.2], d()), { foot: true }) // prettier-ignore
    y.mark('light', [x, y0 + 0.12, z + 0.12])
  }
  if (form === 2) {
    // a chimney and a hearth of one piece
    box3(bs, [0, 0, 0], X, UP, Z, [-0.7, 0.7], [0, 0.82], [-0.42, 0.42], bc, 1)
    box3(put.stone, [0, 0, 0.04], X, UP, Z, [-0.78, 0.78], [0.82, 0.89], [-0.5, 0.5], look.stone, 1)
    box3(bs, [0, 0, -0.1], X, UP, Z, [-0.5, 0.5], [0.885, 1.42], [-0.32, 0.3], bc, 1)
    // (the hood narrows to the flue)
    const a: V3[] = [[-0.5, 1.42, 0.2], [0.5, 1.42, 0.2], [0.5, 1.42, -0.42], [-0.5, 1.42, -0.42]] // prettier-ignore
    const b: V3[] = [[-0.18, 1.8, 0.02], [0.18, 1.8, 0.02], [0.18, 1.8, -0.34], [-0.18, 1.8, -0.34]] // prettier-ignore
    for (let k = 0; k < 4; k++) face(bs, [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], dark(bc, 1.03), 1)
    face(bs, [...a].reverse(), bc, 0)
    face(bs, b, bc, 0)
    box3(bs, [0, 0, -0.16], X, UP, Z, [-0.18, 0.18], [1.79, 2.3], [-0.18, 0.18], bc, 1)
    box3(put.stone, [0, 0, -0.16], X, UP, Z, [-0.23, 0.23], [2.29, 2.37], [-0.23, 0.23], look.stone, 1)
    mouth(0, 0.89, 0.2, 0.26, 0.4)
    mouth2(y, 0, 0.02, 0.42, 0.3, 0.56)
    y.solid(0, 0, 0.75, 1.4, 0.5)
    y.mark('top', [0.62, 0.89, 0.2])
  } else if (form === 3) {
    // a jar of clay in the ground, for flat bread
    turned(put.wall, 0, 0, [[0.52, 0], [0.55, 0.3], [0.44, 0.68], [0.3, 0.82], [0.26, 0.82], [0.24, 0.6]], 14, (i) => dark(clay, [0.75, 0.95, 1.05, 1.12, 1, 0.3][i]), { foot: true, top: true, surf: 1 }) // prettier-ignore
    turned(as(put, 'glass', 'none'), 0, 0, [[0.25, 0.62], [0.25, 0.64], [0, 0.66]], 10, EMBER, { foot: true }) // prettier-ignore
    for (const a of [-1.9, -1.0, 1.0, 1.9, 2.9]) stone(y, [Math.sin(a) * 0.6, 0.09, Math.cos(a) * 0.6], [0.16, 0.1, 0.13], a)
    y.mark('light', [0, 0.95, 0])
    for (let k = 0; k < 3; k++) turned(as(put, 'trim', 'food'), 0.78, 0.35, [[0.16, 0.36 + k * 0.03], [0.17, 0.375 + k * 0.03], [0, 0.392 + k * 0.03]], 9, dark([0.62, 0.4, 0.18], 1 - k * 0.05), { foot: true, spin: k * 0.4 }) // prettier-ignore
    logBetween(y.raw, [0.78, 0, 0.35], [0.78, 0.36, 0.35], 0.19, y.bare(0.8), CREAM, 8)
    y.solid(0, 0, 0.55, 0.82, 0.55)
  } else {
    // a dome on a base, wood under it
    box3(bs, [0, 0, 0], X, UP, Z, [-0.78, 0.78], [0, 0.7], [-0.66, 0.66], bc, 1)
    box3(put.stone, [0, 0, 0.04], X, UP, Z, [-0.86, 0.86], [0.7, 0.78], [-0.74, 0.74], y.st(1.05), 1)
    const dn = (i: number) => dark(clay, 0.8 + i * 0.055)
    turned(put.wall, 0, -0.08, [[0.64, 0.77], [0.65, 0.98], [0.58, 1.2], [0.42, 1.37], [0.2, 1.45], [0, 1.47]], 16, dn, { foot: true, surf: 1 }) // prettier-ignore
    box3(put.wall, [0, 0.77, 0.5], X, UP, Z, [-0.31, 0.31], [0, 0.4], [-0.25, 0.08], dark(clay, 1), 1)
    mouth(0, 0.78, 0.58, 0.2, 0.32)
    turned(put.wall, 0, 0.12, [[0.1, 1.28], [0.085, 1.72], [0.12, 1.74], [0.12, 1.8], [0.08, 1.8]], 9, dark(clay, 0.9), { foot: true, top: true, surf: 1 }) // prettier-ignore
    mouth2(y, 0, 0.02, 0.66, 0.38, 0.5)
    if (y.full > 0.35) {
      pole(y.raw, [0.92, 0.02, 0.5], [0.72, 1.7, 0.36], 0.017, y.bare(1.2), 5)
      box3(y.raw, [0.72, 1.7, 0.36], X, UP, Z, [-0.11, 0.11], [-0.02, 0.32], [-0.01, 0.01], y.bare(1.3))
    }
    y.solid(0, 0, 0.8, 1.4, 0.7)
    y.mark('top', [0.66, 0.78, 0.45])
  }
  if (y.full > 0.45 && form !== 3) {
    for (let k = 0; k < 2; k++) bead(as(put, 'trim', 'food'), [form === 2 ? 0.62 : -0.6, (form === 2 ? 0.89 : 0.78) + 0.05, 0.5 - k * 0.2 - (form === 2 ? 0.22 : 0)], 0.085, [0.55, 0.3, 0.1], 0.65, 8)
  }
  footGrass(y, 0.85, 10, 0.75)
}
/** A square mouth low in a base, logs in it. */
function mouth2(y: Y, x: number, y0: number, z: number, hx: number, h: number) {
  const { put, d } = y
  box3(put.trim, [x, y0, z], X, UP, Z, [-hx, hx], [0, h], [-0.05, 0.008], [0.022, 0.015, 0.01], 0)
  stone(y, [x, y0 + h + 0.05, z], [hx + 0.1, 0.055, 0.05], 0, y.st(1.05))
  const r = 0.062
  const n = Math.floor((hx * 1.9) / (r * 2))
  for (let j = 0; j < 3; j++) for (let k = 0; k < n - (j % 2); k++) logBetween(y.raw, [x - hx * 0.95 + r + (k + (j % 2) * 0.5) * r * 2.02, y0 + r + j * r * 1.75, z - 0.06], [x - hx * 0.95 + r + (k + (j % 2) * 0.5) * r * 2.02, y0 + r + j * r * 1.75, z + d.in(0.03, 0.07)], r * d.in(0.85, 1), y.bare(0.6), mix(CREAM, y.look.wood, d.in(0.2, 0.5)), 6, '', d()) // prettier-ignore
}

export function firewood(y: Y, form: number) {
  const { put, look, d } = y
  const end = () => mix(CREAM, look.wood, d.in(0.1, 0.5))
  /** Logs, some of them split, stacked along x. */
  const stack = (x0: number, x1: number, y0: number, y1: number, z: number, L: number) => {
    const r = y.fine < 0.6 ? 0.12 : 0.078
    const rows = Math.floor((y1 - y0) / (r * 1.62))
    // (dark between them: no light comes through)
    box3(y.put.wood, [0, y0, z], X, UP, Z, [x0 + r * 1.3, x1 - r * 1.6], [y0 ? 0 : 0.02, r * (0.7 + (rows - 1) * 1.62)], [-L + 0.05, L - 0.05], [0.05, 0.03, 0.02], 0)
    for (let j = 0; j < rows; j++) {
      const n = Math.floor((x1 - x0) / (r * 1.92)) - (j % 2)
      const o = (x1 - x0 - n * r * 1.92) / 2
      for (let k = 0; k < n; k++) {
        const p: V3 = [x0 + o + r + k * r * 1.92, y0 + r * 0.9 + j * r * 1.62, z]
        const e = d.in(-0.03, 0.03)
        logBetween(y.raw, [p[0], p[1], p[2] - L + e], [p[0], p[1], p[2] + L + e], r * d.in(0.98, 1.08), y.bare(d.in(0.45, 0.8)), end(), d.yes(0.35) ? 4 : 6, '', d())
      }
    }
  }
  if (form === 2) {
    // a round pile, its logs pointing to its middle, a cone of them for a roof
    const n = y.n(15, 9)
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < n; k++) {
        const a = ((k + (j % 2) * 0.5) / n) * TAU
        const o = (q: number, h: number): V3 => [Math.sin(a) * q, h, Math.cos(a) * q]
        logBetween(y.raw, o(0.3, 0.09 + j * 0.165), o(0.74 + d.in(-0.03, 0.03), 0.09 + j * 0.165), 0.098 * d.in(0.92, 1.05), y.bare(d.in(0.5, 0.8)), end(), 5, 'a', d())
      }
    turned(
      put.wood,
      0,
      0,
      [
        [0.5, 0],
        [0.5, 0.95],
      ],
      9,
      [0.05, 0.03, 0.02],
      { foot: true, top: true },
    )
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      box3(y.raw, [0, 1.145, 0], [Math.cos(a), 0, -Math.sin(a)], [Math.sin(a) * 0.93, -0.36, Math.cos(a) * 0.93], [Math.sin(a) * 0.36, 0.93, Math.cos(a) * 0.36], [-0.15, 0.15], [0.04, 0.86], [-0.02 + (k % 2) * 0.012, 0.02 + (k % 2) * 0.012], y.bare(d.in(0.55, 0.85))) // prettier-ignore
    }
    bead(y.raw, [0, 1.18, 0], 0.09, y.bare(0.7), 0.8)
    y.solid(0, 0, 0.72, 1.1, 0.72)
  } else if (form === 3) {
    // the block, the axe in it, what was split round it
    put.wood.add(pipe([[0, 0, 0], [0, 0.1, 0], [0, 0.5, 0]], [0.34, 0.28, 0.27], { seg: 11, ends: ['open', 'flat'], foot: 0, ring: (i, a) => 1 + (i ? 0.03 : 0.12) * Math.sin(a * 5), colour: () => dark(look.wood, 0.62), cut: (k) => mix(CREAM, look.wood, k * 0.45) })) // prettier-ignore
    pole(y.raw, [0.03, 0.55, 0.02], [0.52, 0.93, 0.12], 0.018, y.bare(1.3), 5)
    y.sub([0.05, 0.56, 0.02], -0.2, () => {
      box3(y.put.metal, [0, 0, 0], [0.79, 0.61, 0], [-0.61, 0.79, 0], Z, [-0.055, 0.04], [-0.11, 0.05], [-0.016, 0.016], [0.36, 0.37, 0.38], 0)
    })
    const m = y.n(6 + y.full * 12)
    for (let k = 0; k < m; k++) {
      const [a, q] = [d.in(0.7, 5.6), d.in(0.5, 0.95)]
      const t = d() * 3.14
      const p: V3 = [Math.sin(a) * q, 0.034, Math.cos(a) * q]
      logBetween(
        put.wood,
        [p[0] - Math.cos(t) * 0.18, p[1], p[2] - Math.sin(t) * 0.18],
        [p[0] + Math.cos(t) * 0.18, p[1], p[2] + Math.sin(t) * 0.18],
        0.064,
        y.bare(d.in(0.7, 1.2)),
        end(),
        d.yes(0.6) ? 3 : 5,
        '',
        d(),
      )
    }
    if (y.full > 0.4) y.sub([-0.95, 0, -0.35], 0.4, () => stack(-0.42, 0.42, 0, 0.42, 0, 0.2))
    y.solid(0, 0, 0.3, 0.5, 0.3)
    y.mark('sit', [0, 0.5, 0], 0)
  } else {
    // a rack with a roof
    const w = 0.92
    for (const m of [-1, 1]) {
      post(y, m * w, -0.24, 1.18, 0.04, y.w(0.9))
      post(y, m * w, 0.24, 1.4, 0.04, y.w(0.9))
      for (const v of [0.1, 0.66]) beam(put.wood, [m * w, v, -0.24], [m * w, v, 0.24], 0.026, 0.03, y.w(0.85))
    }
    for (const z of [-0.18, 0.18]) beam(put.wood, [-w, 0.1, z], [w, 0.1, z], 0.035, 0.035, y.w(0.9))
    stack(-w + 0.05, w - 0.05, 0.135, 0.3 + 0.8 * cap(y.full + 0.15), 0, 0.23)
    const l = Math.hypot(0.86, 0.36)
    slope(y, [0, 1.53, 0.42], [0, -0.3 / l, -0.8 / l], [0, 0.8 / l, -0.3 / l], w + 0.14, 0.92)
    y.solid(0, 0, w, 1.3, 0.3)
    if (y.full > 0.55) bucket(y, [w + 0.28, 0, 0.1], 0.9, false)
  }
  footGrass(y, 0.9, 10, form === 1 ? 0.4 : 0.9)
}

export function compost(y: Y, form: number) {
  const { look, d } = y
  const heapOf = (hx: number, hz: number, h: number, seed: number, round = false) => {
    // earth with leaves, straw and peel in it
    const n = 6
    const f = (a: number, b: number): V3 => {
      let [u, v] = [a * 2 - 1, b * 2 - 1]
      if (round) [u, v] = [u * Math.sqrt(1 - (v * v) / 2), v * Math.sqrt(1 - (u * u) / 2)]
      return [u * hx, h + 0.15 * (1 - u * u) * (1 - v * v) + 0.05 * noise3(u * 3 + seed, v * 3, seed), v * hz]
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) face(as(y.put, 'trim', 'earth'), [f(i / n, j / n), f(i / n, (j + 1) / n), f((i + 1) / n, (j + 1) / n), f((i + 1) / n, j / n)], dark(d.yes(0.2) ? [0.2, 0.13, 0.04] : SOIL, d.in(0.8, 1.7)), 0) // prettier-ignore
    const rim = [
      ...Array.from({ length: n }, (_, k) => f(k / n, 1)),
      ...Array.from({ length: n }, (_, k) => f(1, 1 - k / n)),
      ...Array.from({ length: n }, (_, k) => f(1 - k / n, 0)),
      ...Array.from({ length: n }, (_, k) => f(0, k / n)),
    ]
    rim.forEach((p, k) => face(as(y.put, 'trim', 'earth'), [[p[0], 0, p[2]], [rim[(k + 1) % rim.length][0], 0, rim[(k + 1) % rim.length][2]], rim[(k + 1) % rim.length], p], SOIL, 0)) // prettier-ignore
    return (x: number, z: number): V3 => f((x / hx + 1) / 2, (z / hz + 1) / 2)
  }
  const scraps = (at2: (x: number, z: number) => V3, r: number) => {
    for (let k = 0; k < y.n(5 + y.full * 9, 2); k++) {
      const p = at2(d.in(-r, r), d.in(-r, r))
      const c = d.pick([[0.6, 0.06, 0.03], [0.8, 0.4, 0.04], [0.75, 0.6, 0.15], [0.3, 0.42, 0.1], [0.55, 0.42, 0.25]] as V3[]) // prettier-ignore
      if (k % 3) tuft(y, [p[0], p[1] - 0.02, p[2]], 0.05, 0.12, 3, d(), 0.03)
      else bead(as(y.put, 'trim', 'food'), [p[0], p[1] + 0.005, p[2]], 0.04, c, 0.7, 5)
    }
    if (y.full > 0.4) {
      const p = at2(0.05, 0.02)
      crop(y, [p[0], p[1] - 0.02, p[2]], 'pumpkin')
    }
  }
  if (form === 3) {
    // woven of branches, round
    const [r, h, n] = [0.58, 0.78, 12]
    for (let k = 0; k < n; k++)
      pole(y.raw, [Math.sin((k / n) * TAU) * r, 0, Math.cos((k / n) * TAU) * r], [Math.sin((k / n) * TAU) * r, h + 0.1 + (k % 3) * 0.02, Math.cos((k / n) * TAU) * r], 0.024, y.bare(0.8), 5)
    const rows = y.n(8, 4)
    for (let j = 0; j < rows; j++) {
      const pts = Array.from({ length: n + 1 }, (_, k): V3 => {
        const q = r + ((k + j) % 2 ? 0.032 : -0.032)
        return [Math.sin((k / n) * TAU) * q, 0.05 + ((h - 0.06) * (j + 0.5)) / rows + 0.01 * Math.sin(k * 2 + j), Math.cos((k / n) * TAU) * q]
      })
      tube(y.raw, pts, (h / rows) * 0.42, y.bare(d.in(0.75, 1.25)), 4)
    }
    scraps(heapOf(r * 0.93, r * 0.93, h * 0.62, 3, true), 0.24)
    y.solid(0, 0, r, h, r)
  } else {
    const bays = form === 2 ? 2 : 1
    const [w, h] = [0.52, 0.8]
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * (w * 2 + 0.02)
      y.sub([x, 0, 0], 0, () => {
        const s = y.put.wood
        for (const a of [-1, 1]) for (const b of [-1, 1]) post(y, a * (w - 0.03), b * (w - 0.03), h + 0.05, 0.036, y.w(0.88))
        for (let k = 0; k < 5; k++)
          for (const m of [-1, 1]) {
            const [v0, v1] = [0.04 + (k * h) / 5, 0.04 + ((k + 0.76) * h) / 5]
            const e = d.in(-0.012, 0.012) * (1 + y.worn)
            if (!(m > 0 && k > 2)) box3(s, [0, 0, m * (w + 0.012)], X, UP, Z, [-w, w], [v0 + e, v1 + e], [-0.013, 0.013], y.w(d.in(0.9, 1.1)))
            box3(s, [m * (w + 0.012), 0, 0], X, UP, Z, [-0.013, 0.013], [v0 - e, v1 - e], [-w, w], y.w(d.in(0.9, 1.1)))
          }
      })
    }
    for (let i = 0; i < bays; i++) y.sub([(i - (bays - 1) / 2) * (w * 2 + 0.02), 0, 0], 0, () => scraps(heapOf(w - 0.01, w - 0.01, h * (i ? 0.32 : 0.55), 3 + i * 9), 0.3))
    y.solid(0, 0, w * bays, h, w)
  }
  // a fork in it
  if (y.full > 0.3) {
    const x = form === 2 ? 0.55 : 0.14
    pole(y.raw, [x - 0.07, 0.18, 0.053], [x + 0.18, 1.5, 0.22], 0.016, y.bare(1.2), 5)
    logBetween(y.raw, [x + 0.12, 1.5, 0.24], [x + 0.25, 1.5, 0.2], 0.018, y.bare(1.1), look.wood, 5)
  }
  footGrass(y, form === 2 ? 1.15 : 0.68, 12, 0.66)
}
export function planter(y: Y, form: number, made: string) {
  const { put, look, d } = y
  const kinds = y.look.flower && d.yes(0.35) ? ['flower', 'lavender', 'flower'] : d.pick([['cabbage', 'carrot', 'lettuce'], ['tomato', 'lettuce', 'carrot'], ['pumpkin', 'sun', 'cabbage'], ['flower', 'lettuce', 'tomato'], ['cabbage', 'flower', 'lavender']]) // prettier-ignore
  const bed = (hx: number, hz: number, h: number, kind: string, x = 0, z = 0) => {
    const { put } = y
    const c = made === 'brick' ? y.brick() : made === 'clay' ? y.clay() : look.stone
    const wood = made === 'wood'
    const s = wood ? put.wood : made === 'brick' ? put.brick : made === 'clay' ? put.wall : put.stone
    const t = wood ? 0.028 : 0.07
    if (wood) {
      const n = Math.max(1, Math.round(h / 0.16))
      for (let k = 0; k < n; k++) {
        for (const m of [-1, 1]) box3(s, [x, 0, z + m * hz], X, UP, Z, [-hx - t, hx + t], [(h * k) / n, (h * (k + 1)) / n - 0.006], [-t, t], y.w(d.in(0.88, 1.1)))
        for (const m of [-1, 1]) box3(s, [x + m * hx, 0, z], X, UP, Z, [-t + 0.002, t - 0.002], [(h * k) / n + 0.002, (h * (k + 1)) / n - 0.008], [-hz + t, hz - t], y.w(d.in(0.88, 1.1)))
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) post(y, x + a * (hx - 0.03), z + b * (hz - 0.03), h + 0.05, 0.04, y.w(0.9))
    } else {
      for (const m of [-1, 1]) {
        box3(s, [x, 0, z + m * hz], X, UP, Z, [-hx - t, hx + t], [0, h], [-t, t], c, 1)
        box3(s, [x + m * hx, 0, z], X, UP, Z, [-t + 0.003, t - 0.003], [0, h - 0.003], [-hz + t, hz - t], dark(c, 0.95), 1)
      }
      if (made === 'stone') {
        const n = y.n(Math.round(hx * 5), 2)
        for (const m of [-1, 1]) for (let k = 0; k < n; k++) stone(y, [x - hx + (hx * 2 * (k + 0.5)) / n, h + 0.01, z + m * hz], [hx / n - 0.004, 0.035, t * 1.15], 0) // prettier-ignore
      }
    }
    box3(as(put, 'trim', 'earth'), [x, 0, z], X, UP, Z, [-hx + t * 0.9, hx - t * 0.9], [0, h - 0.06], [-hz + t * 0.9, hz - t * 0.9], SOIL, 0)
    const gap = kind === 'cabbage' || kind === 'pumpkin' ? 0.32 : kind === 'tomato' || kind === 'sun' ? 0.34 : 0.21
    const [nx, nz] = [Math.max(1, Math.floor((hx * 2 - 0.12) / gap)), Math.max(1, Math.floor((hz * 2 - 0.1) / gap))]
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        if (!d.yes(0.35 + y.full * 0.75)) continue
        if (y.fine < 0.6 && (i + k) % 2) continue
        crop(y, [x + ((i + 0.5) / nx - 0.5) * (hx * 2 - 0.14) + d.in(-0.02, 0.02), h - 0.06, z + ((k + 0.5) / nz - 0.5) * (hz * 2 - 0.12)], kind)
      }
    y.solids.push({ at: [x, h / 2, z], half: [hx + t, h / 2, hz + t] })
  }
  if (form === 2) {
    // steps of three
    for (let k = 0; k < 3; k++) bed(0.82, 0.2, 0.2 + k * 0.22, kinds[k], 0, 0.44 - k * 0.44)
  } else if (form === 3) {
    // a ring of stones, tall in the middle
    round(y, 0.72, 0, 0.34, 2, 0.17)
    turned(
      as(put, 'trim', 'earth'),
      0,
      0,
      [
        [0.58, 0.2],
        [0.56, 0.3],
        [0, 0.36],
      ],
      12,
      SOIL,
      { foot: true },
    )
    for (let k = 0; k < y.n(5 + y.full * 9, 4); k++) {
      const q = 0.44 * Math.sqrt((k + 0.4) / 14)
      const a = k * 2.4
      crop(y, [Math.sin(a) * q, 0.31, Math.cos(a) * q], k < 2 ? kinds[0] : k % 3 ? 'flower' : 'lavender')
    }
    for (let k = 0; k < 3; k++) y.mark('sit', [Math.sin(k * 2.1) * 0.66, 0.34, Math.cos(k * 2.1) * 0.66], k * 2.1)
    y.solid(0, 0, 0.72, 0.34, 0.72)
  } else if (form === 4) {
    // on legs, to work at standing
    y.sub([0, 0.5, 0], 0, () => bed(0.62, 0.3, 0.26, kinds[1]))
    for (const a of [-1, 1]) for (const b of [-1, 1]) post(y, a * 0.57, b * 0.25, 0.56, 0.036, y.w(0.9))
    box3(put.wood, [0, 0, 0], X, UP, Z, [-0.55, 0.55], [0.18, 0.21], [-0.23, 0.23], y.w(0.95))
    potted(y, [-0.3, 0.21, 0], 0.62, 0.2)
    basket(y, [0.12, 0.21, 0], 0.13, 0.14, 'tomato')
  } else {
    bed(0.78, 0.42, 0.34, kinds[0], 0, 0.5)
    if (y.full > 0.3) bed(0.78, 0.42, 0.34, kinds[1], 0, -0.62)
  }
  // a little sign with a plant's picture would stand here: a plain peg
  if (y.full > 0.4 && form === 1) for (const [x, z] of [[0.66, 0.5], [-0.66, -0.62]]) { stick(y.raw, [x, 0.24, z], [x, 0.6, z], 0.011, y.bare(1.2)); box3(put.trim, [x, 0.56, z], X, UP, Z, [-0.08, 0.08], [-0.05, 0.05], [0.005, 0.022], look.trim, 0) } // prettier-ignore
  footGrass(y, 0.95, 10, 1.1)
}

export function arch(y: Y, form: number) {
  const { put, look, d } = y
  const [w, h] = [0.72, 2.15]
  const D = 0.32
  if (form === 4) {
    // a round gate of stones
    const [R, cy] = [1.02, 1.06]
    const n = 22
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      const p: V3 = [Math.sin(a) * (R + 0.13), cy + Math.cos(a) * (R + 0.13), 0]
      if (p[1] < 0.02) continue
      const [u, v]: V3[] = [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0]] // prettier-ignore
      box3(put.stone, p, u, v, Z, [-0.155, 0.155], [-0.13, 0.13 + (k % 2) * 0.05], [-0.2, 0.2], y.st(d.in(0.94, 1.1)), 0.9)
    }
    for (const m of [-1, 1]) {
      for (let j = 0; j < 5; j++) stone(y, [m * (R + 0.42 + (j > 2 ? -0.02 * j : 0) + (j % 2) * 0.05), 0.16 + j * 0.31, 0], [0.26 - (j % 2) * 0.03, 0.163, 0.19], 0)
      stone(y, [m * (R - 0.16), 0.09, 0], [0.34, 0.1, 0.2])
      y.solid(m * (R + 0.35), 0, 0.3, 1.6, 0.2)
    }
    box3(put.stone, [0, 0, 0], X, UP, Z, [-0.62, 0.62], [0, 0.05], [-0.3, 0.3], y.st(0.95), 1)
    if (y.full > 0.25) for (const m of [-1, 1]) vine(y, bent([m * 1.35, 0, 0.24], [m * 1.75, 1.9, 0.26], [m * 0.35, 2.3, 0.22], 7), 26 + y.full * 40, 0.3)
    footGrass(y, 1.4, 14, 0.35)
    return
  }
  if (form === 2) {
    // of iron, round
    const line = (r: number, z: number): V3[] => [[-r, 0, z], [-r, 0.8, z], ...Array.from({ length: 9 }, (_, k): V3 => [-Math.cos((k / 8) * Math.PI) * r, 1.42 + Math.sin((k / 8) * Math.PI) * r, z]), [r, 0.8, z], [r, 0, z]] // prettier-ignore
    const c = y.painted ? mix(look.trim, WHITE, 0.3) : IRON
    for (const z of [-D, D]) for (const r of [w, w - 0.14]) tube(put.metal, line(r, z), 0.013, c, 4)
    const n = y.n(15, 9)
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const p = (r: number): V2 =>
        t < 0.27 ? [-r, (t / 0.27) * 1.42] : t > 0.73 ? [r, ((1 - t) / 0.27) * 1.42] : [-Math.cos(((t - 0.27) / 0.46) * Math.PI) * r, 1.42 + Math.sin(((t - 0.27) / 0.46) * Math.PI) * r]
      if (k && k < n) stick(put.metal, [...p(w), -D] as V3, [...p(w), D] as V3, 0.008, c)
      if (k && k < n && k % 2) for (const z of [-D, D]) stick(put.metal, [...p(w), z] as V3, [...p(w - 0.14), z] as V3, 0.007, c)
    }
  } else {
    const roofed = form === 3
    const H = roofed ? 1.95 : h
    for (const m of [-1, 1]) {
      for (const z of [-D, D]) post(y, m * w, z, H, 0.042)
      // a trellis between them
      for (let k = 1; k < 7; k++) stick(put.wood, [m * w, (H * k) / 7, -D], [m * w, (H * k) / 7, D], 0.013, y.w(0.95))
      stick(put.wood, [m * w, 0.12, 0], [m * w, H - 0.05, 0], 0.013, y.w(0.95))
      y.solid(m * w, 0, 0.07, H, D)
    }
    if (roofed) {
      for (const z of [-D, D]) beam(put.wood, [-w - 0.12, H, z], [w + 0.12, H, z], 0.04, 0.045, y.w())
      y.sub([0, 0, 0], 0, () => gable(y, w + 0.3, D + 0.24, H - 0.02, 0.52))
      for (const m of [-1, 1]) gableWall(put.wood, [w + 0.3, H - 0.02, 0.52], w + 0.04, H + 0.03, m * (D - 0.02), 0.018, y.w(0.96))
      // a gate standing open
      y.sub([-w + 0.03, 0, D], -1.15, () => {
        for (let k = 0; k < 5; k++) box3(y.put.wood, [0.1 + k * 0.13, 0, 0], X, UP, Z, [-0.042, 0.042], [0.08, 0.85 + 0.12 * Math.sin((k / 4) * 3.14)], [-0.012, 0.012], y.w(d.in(0.94, 1.08)))
        for (const v of [0.25, 0.68]) box3(y.put.wood, [0, v, 0], X, UP, Z, [0, 0.7], [-0.035, 0.035], [-0.03, -0.009], y.w(0.92))
      })
      if (y.full > 0.4) lantern(y, [0, H - 0.035, D], 0.85)
      y.mark('hang', [0, H - 0.05, 0])
    } else {
      // beams over it, their ends cut
      for (const z of [-D, D]) beam(put.wood, [-w - 0.26, H, z], [w + 0.26, H, z], 0.032, 0.055, y.w())
      for (let k = 0; k < 7; k++) beam(put.wood, [-w - 0.12 + ((w + 0.12) * 2 * k) / 6, H + 0.07, -D - 0.2], [-w - 0.12 + ((w + 0.12) * 2 * k) / 6, H + 0.07, D + 0.2], 0.018, 0.034, y.w(0.96))
      y.mark('hang', [0, H - 0.04, 0])
    }
  }
  if (y.full > 0.12) {
    const n = 22 + y.full * 48
    const top = form === 3 ? 1.9 : form === 2 ? 2.14 : h + 0.1
    for (const m of [-1, 1]) for (const z of [-D, D * 0.8]) vine(y, [[m * (w + 0.06), 0, z], [m * (w + 0.03), top * 0.3, z * 0.5], [m * (w + 0.05), top * 0.62, -z * 0.7], [m * (form === 2 ? w * 0.86 : w), top * (form === 2 ? 0.86 : 0.96), z * 0.4], ...(form === 3 ? [] : [[m * w * 0.4, top + 0.03, -z * 0.5] as V3])], n * (z > 0 ? 0.9 : 0.7), 0.32) // prettier-ignore
  }
  footGrass(y, w + 0.1, 10, 0.4)
}

/** A table and what is on it. */
function laid(y: Y, h: number, hx: number, hz: number) {
  const { put, look, d } = y
  y.mark('top', [0, h, 0], 0, [hx, hz])
  if (y.full < 0.2) return
  const plates = y.full > 0.5 ? [[-hx * 0.5, hz * 0.55], [hx * 0.5, hz * 0.55], [-hx * 0.5, -hz * 0.55], [hx * 0.5, -hz * 0.55]] : [[-hx * 0.4, hz * 0.5], [hx * 0.4, -hz * 0.5]] // prettier-ignore
  for (const [x, z] of plates) {
    turned(as(put, 'trim', 'glaze'), x, z, [[0.07, h], [0.105, h + 0.018], [0.09, h + 0.018], [0, h + 0.01]], 10, (i) => dark([0.85, 0.82, 0.75], 0.8 + i * 0.08), { foot: true }) // prettier-ignore
    turned(as(put, 'trim', 'glaze'), x + 0.15, z * 0.8, [[0.028, h], [0.034, h + 0.085], [0.026, h + 0.085], [0.024, h + 0.05]], 7, look.accent, { foot: true, top: true }) // prettier-ignore
  }
  // a jug with flowers, bread, a bowl of fruit
  turned(as(put, 'trim', 'glaze'), 0, 0, [[0.05, h], [0.075, h + 0.07], [0.045, h + 0.15], [0.06, h + 0.18], [0.04, h + 0.17]], 9, (i) => dark(look.accent, 0.8 + i * 0.08), { foot: true, top: true }) // prettier-ignore
  for (let k = 0; k < y.n(5, 3); k++) bloom(y, [d.in(-0.02, 0.02), h + 0.16, d.in(-0.02, 0.02)], d.in(0.12, 0.2), k % 2 ? look.flower : mix(look.flower, WHITE, 0.6), 0.04)
  if (y.full > 0.4 && hx > 0.5) {
    turned(as(put, 'trim', 'glaze'), hx * 0.3, 0, [[0.06, h], [0.13, h + 0.06], [0.11, h + 0.06], [0.06, h + 0.03]], 9, mix(look.trim, WHITE, 0.4), { foot: true, top: true }) // prettier-ignore
    for (let k = 0; k < 4; k++) bead(as(put, 'trim', 'food'), [hx * 0.3 + Math.sin(k * 1.6) * 0.05, h + 0.064, Math.cos(k * 1.6) * 0.05], 0.042, k % 2 ? [0.6, 0.05, 0.03] : [0.8, 0.45, 0.05], 0.95, 5)
    box3(y.raw, [-hx * 0.3, h, 0], X, UP, Z, [-0.15, 0.15], [0, 0.018], [-0.08, 0.08], y.bare(1.3))
    bead(as(put, 'trim', 'food'), [-hx * 0.3, h + 0.055, 0], 0.07, [0.55, 0.3, 0.1], 0.65, 8)
  }
}
/** A bench: a seat on two feet, a back to lean on if asked. Its middle at the origin, faces +z. */
export function seat(y: Y, L: number, back: boolean, h = 0.44) {
  const { put } = y
  for (const v of [-0.1, 0.06]) box3(put.wood, [0, h, v + 0.02], X, UP, Z, [-L, L], [-0.04, 0], [-0.075, 0.075], y.w())
  for (const m of [-1, 1]) {
    const x = m * (L - 0.14)
    beam(put.wood, [x, 0, 0.13], [x, h - 0.03, 0.09], 0.028, 0.028, y.w(0.9))
    beam(put.wood, [x, 0, -0.18], [x, back ? 0.86 : h - 0.03, back ? -0.2 : -0.1], 0.028, 0.028, y.w(0.9))
    beam(put.wood, [x, h - 0.075, -0.16], [x, h - 0.075, 0.13], 0.022, 0.03, y.w(0.88))
  }
  if (back) for (const v of [0.58, 0.74]) box3(put.wood, [0, v, -0.165], X, UP, Z, [-L, L], [-0.055, 0.055], [-0.014, 0.014], y.w())
  y.mark('sit', [0, h, 0], 0, [L, 0.15])
}
/** A folding chair by a table, facing +z. */
function chair(y: Y, h = 0.44) {
  const { put, look } = y
  const c = look.accent
  for (const m of [-0.19, 0.19]) {
    beam(put.wood, [m, 0, 0.2], [m, 0.86, -0.2], 0.014, 0.018, c)
    beam(put.wood, [m * 0.86, 0, -0.2], [m * 0.86, h, 0.18], 0.014, 0.018, c)
  }
  for (let k = 0; k < 4; k++) box3(put.wood, [0, h, -0.14 + k * 0.1], X, UP, Z, [-0.2, 0.2], [-0.018, 0.004], [-0.042, 0.042], dark(c, 1.1))
  for (const v of [0.68, 0.8]) box3(put.wood, [0, v, -0.125 - (v - 0.68) * 0.46], X, UP, Z, [-0.2, 0.2], [-0.045, 0.045], [-0.012, 0.012], dark(c, 1.1))
  for (const m of [-0.15, 0.15]) beam(put.wood, [m, h - 0.028, -0.17], [m, h - 0.028, 0.2], 0.012, 0.015, dark(c, 0.95))
  stick(put.wood, [-0.19, 0.24, -0.02], [0.19, 0.24, -0.02], 0.012, c)
  y.mark('sit', [0, h, 0], 0, [0.2, 0.2])
}

export function pergola(y: Y, form: number) {
  const { put, look, d } = y
  if (form === 3) {
    // sails of cloth between four posts, cushions on low benches
    const [w, D, h] = [1.35, 1.1, 2.25]
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        post(y, a * w, b * D, h + (a * b > 0 ? 0.18 : 0), 0.05)
        y.solid(a * w, b * D, 0.07, h, 0.07)
      }
    const n = y.n(7, 4)
    sheet(y, n, n, (s, t) => [w * (1 - 2 * s) * 1.0, h - 0.04 + 0.18 * (s * t + (1 - s) * (1 - t)) - 0.42 * Math.sin(s * 3.14159) * Math.sin(t * 3.14159) * 0.45, D * (2 * t - 1)], (i, j) => dark(weave(y, look.accent, mix(look.trim, WHITE, 0.4), i, j), 1)) // prettier-ignore
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        turned(
          as(put, 'trim', 'rope'),
          a * w,
          b * D,
          [
            [0.062, h - 0.09 + (a * b > 0 ? 0.18 : 0)],
            [0.062, h - 0.03 + (a * b > 0 ? 0.18 : 0)],
          ],
          6,
          ROPE,
          { foot: true, top: true },
        )
    for (const m of [-1, 1]) y.sub([m * 0.95, 0, 0], -m * 1.571, () => {
      box3(y.raw, [0, 0, -0.05], X, UP, Z, [-0.8, 0.8], [0, 0.3], [-0.3, 0.3], y.bare(0.95))
      for (const q of [-1, 0, 1]) box3(y.put.cloth, [q * 0.52, 0.3, -0.04], X, UP, Z, [-0.25, 0.25], [0, 0.11], [-0.28, 0.28], q ? look.accent : look.flower, 0)
      for (const q of [-0.5, 0.35]) box3(y.put.cloth, [q, 0.4, -0.2], X, [0, 0.94, -0.34], [0, 0.34, 0.94], [-0.19, 0.19], [0, 0.34], [-0.05, 0.05], q < 0 ? mix(look.flower, WHITE, 0.4) : look.wall, 0)
      y.mark('sit', [-0.4, 0.41, 0.05], 0, [0.35, 0.25])
      y.mark('sit', [0.4, 0.41, 0.05], 0, [0.35, 0.25])
      y.solid(0, 0, 0.8, 0.4, 0.3)
    }) // prettier-ignore
    logBetween(y.raw, [0, 0, 0], [0, 0.32, 0], 0.3, y.bare(0.9), CREAM, 12)
    y.sub([0, 0, 0], 0, () => laid(y, 0.32, 0.24, 0.24))
    if (y.full > 0.4) lantern(y, [w - 0.14, h - 0.02, D - 0.05], 0.9)
    if (y.full > 0.4) stick(put.metal, [w, h - 0.01, D], [w - 0.15, h - 0.01, D - 0.05], 0.01, IRON)
    return
  }
  const [w, D, h] = form === 2 ? [1.25, 1.25, 2.2] : [1.6, 1.1, 2.25]
  const legs: V2[] = form === 2 ? Array.from({ length: 6 }, (_, k): V2 => [Math.sin((k / 6) * TAU) * 1.45, Math.cos((k / 6) * TAU) * 1.45]) : [[-w, -D], [w, -D], [-w, D], [w, D]] // prettier-ignore
  for (const [x, z] of legs) {
    if (form !== 2 && !y.painted) box3(put.stone, [x, 0, z], X, UP, Z, [-0.13, 0.13], [0, 0.55], [-0.13, 0.13], look.stone, 1)
    post(y, x, z, h, 0.058)
    y.solid(x, z, 0.12, h, 0.12)
  }
  if (form === 2) {
    // six sides, its beams to a ring in the middle
    for (let k = 0; k < 6; k++) {
      const [a, b] = [legs[k], legs[(k + 1) % 6]]
      beam(put.wood, [a[0] * 1.02, h, a[1] * 1.02], [b[0] * 1.02, h, b[1] * 1.02], 0.035, 0.05, y.w())
      beam(put.wood, [a[0] * 1.16, h + 0.05, a[1] * 1.16], [0, h + 0.55, 0], 0.028, 0.04, y.w(0.96))
      const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      beam(put.wood, [m[0], h + 0.05, m[1]], [0, h + 0.53, 0], 0.02, 0.03, y.w(0.96))
      for (const t of [0.4, 0.72]) stick(put.wood, [a[0] * t, h + 0.07 + 0.5 * (1 - t), a[1] * t], [b[0] * t, h + 0.07 + 0.5 * (1 - t), b[1] * t], 0.016, y.w(0.94))
    }
    turned(
      put.wood,
      0,
      0,
      [
        [0.1, h + 0.45],
        [0.1, h + 0.62],
        [0, h + 0.75],
      ],
      6,
      y.w(),
      { foot: true },
    )
    if (y.full > 0.35) lantern(y, [0, h + 0.46, 0], 1.1)
    else y.mark('hang', [0, h + 0.45, 0])
  } else {
    for (const z of [-D, D]) beam(put.wood, [-w - 0.3, h, z], [w + 0.3, h, z], 0.04, 0.07, y.w())
    const n = 9
    for (let k = 0; k < n; k++)
      beam(put.wood, [-w - 0.15 + ((w + 0.15) * 2 * k) / (n - 1), h + 0.09, -D - 0.28], [-w - 0.15 + ((w + 0.15) * 2 * k) / (n - 1), h + 0.09, D + 0.28], 0.022, 0.045, y.w(0.96))
    for (const [x, z] of legs) beam(put.wood, [x, h - 0.4, z], [x - Math.sign(x) * 0.36, h - 0.03, z], 0.028, 0.028, y.w(0.92))
    y.mark('hang', [0, h - 0.04, 0])
    if (y.full > 0.45) {
      stick(as(put, 'trim', 'rope'), [0, h + 0.08, 0], [0, h - 0.24, 0], 0.006, ROPE)
      lantern(y, [0, h - 0.22, 0], 1)
    }
  }
  // vines over it
  if (y.full > 0.15) {
    const n = 20 + y.full * 40
    const up = form === 2 ? 1 : 0
    legs.forEach(([x, z], k) => {
      if (form === 2 && k % 2) return
      const o = Math.sign(x || 1)
      const mid: V3 = up ? [x * 0.5, h + 0.38, z * 0.5] : [x - o * 0.9, h + 0.15, z * 0.35]
      vine(y, [[x * 1.05, 0, z * 1.06], [x * 1.03, 0.9, z * 1.05], [x * 1.05, h * 0.8, z * 1.04], [x * 0.97, h + 0.12, z * 0.95], mid], n * 1.35, form === 1 ? 0.12 : 0.28, 0.19)
      if (y.full > 0.4 && !up)
        for (let i = 0; i < y.n(3, 1); i++) {
          // grapes
          const p: V3 = [x - (o * ((w + 0.15) * 2 * i)) / 8 - o * 0.21, h - 0.03, z * d.in(0.3, 0.85)]
          for (let j = 0; j < y.n(6, 3); j++)
            bead(as(put, 'trim', 'food'), [p[0] + Math.sin(j * 2.4) * 0.03 * (1 - j / 9), p[1] - 0.02 - j * 0.03, p[2] + Math.cos(j * 2.4) * 0.03 * (1 - j / 9)], 0.034, [0.2, 0.05, 0.2], 1, 4)
          stick(put.wood, [p[0], h + 0.1, p[2]], [p[0], p[1] - 0.02, p[2]], 0.006, LEAFSTEM)
        }
    })
  }
  // the table under it
  y.sub([0, 0, 0], 0, () => (form === 2 ? roundTable(y) : longTable(y, 0.85, 0.36)))
}
const LEAFSTEM: V3 = [0.16, 0.12, 0.05]
function longTable(y: Y, L: number, hz: number) {
  const { put } = y
  const h = 0.74
  for (let k = 0; k < 4; k++) box3(put.wood, [0, h, -hz + (hz * 2 * (k + 0.5)) / 4], X, UP, Z, [-L, L], [-0.04, 0], [-hz / 4 + 0.004, hz / 4 - 0.004], y.w(y.d.in(0.94, 1.06)))
  for (const m of [-1, 1]) {
    beam(put.wood, [m * (L - 0.2), 0, -hz + 0.05], [m * (L - 0.2), h - 0.03, -hz + 0.12], 0.034, 0.034, y.w(0.9))
    beam(put.wood, [m * (L - 0.2), 0, hz - 0.05], [m * (L - 0.2), h - 0.03, hz - 0.12], 0.034, 0.034, y.w(0.9))
    beam(put.wood, [m * (L - 0.2), h - 0.07, -hz + 0.04], [m * (L - 0.2), h - 0.07, hz - 0.04], 0.03, 0.035, y.w(0.9))
  }
  beam(put.wood, [-L + 0.2, 0.3, 0], [L - 0.2, 0.3, 0], 0.028, 0.032, y.w(0.9))
  for (const m of [-1, 1]) beam(put.wood, [m * (L - 0.2), 0.3, -hz + 0.07], [m * (L - 0.2), 0.3, hz - 0.07], 0.026, 0.03, y.w(0.88))
  laid(y, h, L, hz)
  for (const m of [-1, 1]) y.sub([0, 0, m * (hz + 0.28)], m > 0 ? Math.PI : 0, () => seat(y, L - 0.05, false))
  y.solid(0, 0, L, h, hz)
}
function roundTable(y: Y) {
  const { put, look } = y
  const h = 0.72
  if (y.painted) {
    turned(put.trim, 0, 0, [[0.4, h - 0.03], [0.44, h - 0.02], [0.44, h], [0, h]], 14, mix(look.trim, WHITE, 0.3), { foot: true }) // prettier-ignore
    turned(put.metal, 0, 0, [[0.24, 0], [0.06, 0.05], [0.035, 0.12], [0.035, h - 0.02]], 9, IRON, { foot: true, top: true }) // prettier-ignore
    for (let k = 0; k < 3; k++) y.sub([Math.sin(k * 2.094) * 0.78, 0, Math.cos(k * 2.094) * 0.78], k * 2.094 + Math.PI, () => chair(y))
  } else {
    turned(put.stone, 0, 0, [[0.24, 0], [0.19, 0.3], [0.22, h - 0.09]], 9, dark(look.stone, 0.92), { foot: true, top: true, surf: 1 }) // prettier-ignore
    turned(put.stone, 0, 0, [[0.5, h - 0.1], [0.54, h - 0.06], [0.54, h - 0.02], [0.5, h], [0, h]], 13, (i) => dark(look.stone, 0.9 + i * 0.05), { foot: true, surf: 1 }) // prettier-ignore
    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + 0.4
      const p: V3 = [Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95]
      logBetween(y.raw, p, [p[0], 0.43, p[2]], 0.18, y.bare(0.7), CREAM, 9)
      y.mark('sit', [p[0], 0.43, p[2]], a + Math.PI, [0.17, 0.17])
    }
  }
  laid(y, h, 0.4, 0.4)
  y.solid(0, 0, 0.5, h, 0.5)
}
export function picnic(y: Y, form: number) {
  const { put, look } = y
  if (form === 2) return roundTable(y)
  if (form === 3) {
    // a round table under a parasol
    y.sub([0, 0, 0], 0, () => {
      const was = y.painted
      y.painted = true
      roundTable(y)
      y.painted = was
    })
    const [r, h] = [1.35, 2.15]
    pole(y.raw, [0, 0.7, 0], [0, h + 0.42, 0], 0.022, y.bare(1.2), 7)
    const n = 8
    const m = 2
    const cone = (t: number, k: number): V3 => [Math.sin((k / n) * TAU) * r * t, h + 0.4 * (1 - t ** 1.35), Math.cos((k / n) * TAU) * r * t]
    for (let k = 0; k < n; k++) {
      const c = weave(y, look.accent, mix(look.trim, WHITE, 0.5), k, 0)
      for (let i = 0; i < m; i++) {
        const [t0, t1] = [i / m, (i + 1) / m]
        face(put.cloth, i ? [cone(t0, k), cone(t1, k), cone(t1, k + 1), cone(t0, k + 1)] : [cone(0, 0), cone(t1, k), cone(t1, k + 1)], dark(c, 1 - i * 0.05), 0)
      }
      stick(y.raw, [0, h - 0.18, 0], cone(0.75, k), 0.008, y.bare(1.1))
      scallops(y, cone(1, k), cone(1, k + 1), 2, 0.13, () => c)
    }
    bead(put.trim, [0, h + 0.44, 0], 0.045, look.flower, 1.2)
    y.solid(0, 0, 0.45, 0.72, 0.45)
    footGrass(y, 0.5, 6)
    return
  }
  if (form === 4) return longTable(y, 0.95, 0.38)
  // all of one piece: the table and its benches
  const [L, h] = [0.9, 0.74]
  for (let k = 0; k < 5; k++) box3(put.wood, [0, h, -0.32 + k * 0.16], X, UP, Z, [-L, L], [-0.04, 0], [-0.075, 0.075], y.w(y.d.in(0.94, 1.06)))
  for (const m of [-1, 1]) {
    for (const v of [-0.07, 0.08]) box3(put.wood, [0, 0.45, m * 0.72 + v], X, UP, Z, [-L, L], [-0.04, 0], [-0.07, 0.07], y.w())
    y.mark('sit', [0, 0.45, m * 0.72], m > 0 ? Math.PI : 0, [L, 0.15])
  }
  for (const x of [-0.6, 0.6]) {
    for (const m of [-1, 1]) beam(put.wood, [x + m * 0.03, 0, m * 0.62], [x + m * 0.03, h - 0.03, m * 0.2], 0.022, 0.042, y.w(0.9))
    beam(put.wood, [x, 0.375, -0.84], [x, 0.375, 0.84], 0.024, 0.04, y.w(0.9))
    beam(put.wood, [x, h - 0.075, -0.36], [x, h - 0.075, 0.36], 0.024, 0.035, y.w(0.9))
  }
  laid(y, h, L, 0.38)
  y.solid(0, 0, L, h, 0.8)
  footGrass(y, 0.95, 10, 0.75)
}

export function hammock(y: Y, form: number) {
  const { put, look, d } = y
  const L = 1.55
  const top = 1.35
  if (form === 2) {
    // on a bow of wood
    for (const z of [-0.09, 0.09]) put.wood.add(pipe(Array.from({ length: 11 }, (_, k): V3 => { const t = (k / 10) * 2 - 1; return [t * (L + 0.15), 0.06 + 1.32 * Math.abs(t) ** 2.6, z] }), Array(11).fill(0.045), { seg: 6, ends: ['flat', 'flat'], colour: () => look.wood, cut: () => CREAM })) // prettier-ignore
    for (const x of [-0.5, 0.5]) box3(y.raw, [x, 0, 0], X, UP, Z, [-0.06, 0.06], [0, 0.07], [-0.55, 0.55], y.bare(0.85))
    for (const m of [-1, 1]) beam(y.raw, [m * (L + 0.08), 1.2, -0.13], [m * (L + 0.08), 1.2, 0.13], 0.03, 0.03, y.bare(0.95))
  } else
    for (const m of [-1, 1]) {
      // between two trunks
      y.raw.add(pipe([[m * (L + 0.2), 0, 0], [m * (L + 0.14), 0.2, 0], [m * (L + 0.12), 1.2, 0.02], [m * (L + 0.2), 2.1, 0]], [0.17, 0.115, 0.095, 0.085], { seg: 8, ends: ['open', 'flat'], foot: 0, ring: (i, a) => 1 + (i ? 0.05 : 0.2) * Math.sin(a * 4 + m), colour: () => y.bare(0.75), cut: () => CREAM })) // prettier-ignore
      hoop(as(put, 'trim', 'rope'), [m * (L + 0.12), top, 0.015], 0.1, 0.018, ROPE, UP, 9)
      hoop(as(put, 'trim', 'rope'), [m * (L + 0.12), top - 0.035, 0.015], 0.1, 0.018, dark(ROPE, 0.85), UP, 9)
      if (y.full > 0.5)
        vine(
          y,
          [
            [m * (L + 0.24), 0, 0.13],
            [m * (L + 0.05), 0.9, 0.1],
            [m * (L + 0.25), 1.7, 0.08],
          ],
          26,
          0.25,
          0.13,
        )
    }
  const w = 0.42
  const at2 = (s: number, t: number): V3 => {
    const x = s * 2 - 1
    const u = t * 2 - 1
    const open = Math.min(1, 1.15 - 0.35 * x * x)
    return [x * 1.12, 0.46 + 0.52 * x * x + 0.2 * u * u * (1 - x * x * 0.6), u * w * open]
  }
  const [nu, nv] = [12, y.n(6, 4)]
  sheet(y, nu, nv, at2, (i) => (y.cloth === 'plain' ? dark(look.accent, 0.95 + (i % 2) * 0.05) : i % 3 === 0 ? mix(look.trim, WHITE, 0.4) : i % 3 === 1 ? look.accent : look.flower))
  for (const m of [-1, 1]) {
    logBetween(y.raw, [m * 1.13, 0.99, -w * 0.88], [m * 1.13, 0.99, w * 0.88], 0.02, y.bare(1.2), CREAM, 6)
    for (let k = 0; k < 6; k++) stick(as(put, 'trim', 'rope'), [m * 1.13, 0.99, -w * 0.8 + (w * 1.6 * k) / 5], [m * (L - 0.16), 1.17 + (form === 2 ? 0 : 0.08), 0], 0.005, ROPE)
    stick(as(put, 'trim', 'rope'), [m * (L - 0.18), 1.16 + (form === 2 ? 0 : 0.08), 0], [m * (L + 0.08), form === 2 ? 1.2 : top, 0.0], 0.012, ROPE)
    // a fringe under both its sides
    for (let k = 1; k < 12; k += y.fine < 0.7 ? 2 : 1) {
      const p = at2(k / 12, m > 0 ? 1 : 0)
      face(put.cloth, [[p[0] - 0.03, p[1], p[2]], [p[0], p[1] - 0.1, p[2]], [p[0] + 0.03, p[1], p[2]]], mix(look.trim, WHITE, 0.4), 0) // prettier-ignore
    }
  }
  if (y.full > 0.3) box3(put.cloth, [-0.72, 0.66, 0], [0.86, -0.5, 0], [0.5, 0.86, 0], Z, [-0.16, 0.16], [0, 0.1], [-0.22, 0.22], look.flower, 0)
  if (y.full > 0.6) cat(as(put, 'trim', 'none'), [0.1, 0.475, 0], d.in(-0.6, 0.6), d.pick(FURS))
  y.mark('lie', [0, 0.52, 0], Math.PI / 2, [1.1, 0.35])
  for (const m of [-1, 1]) y.solid(m * (L + 0.1), 0, 0.12, 1.5, 0.12)
  footGrass(y, L + 0.2, 10, 0.3)
}

/** A round hole in a wall of boards, a ring and a perch. */
const birdDoor = (y: Y, p: V3, r = 0.036) => {
  const t = (q: number, z: number, n = 9): V3[] => Array.from({ length: n }, (_, k): V3 => [p[0] + Math.cos((k / n) * TAU) * q, p[1] + Math.sin((k / n) * TAU) * q, p[2] + z])
  const [a, b] = [t(r, 0.008), t(r, -0.008)]
  face(y.put.trim, a, [0.015, 0.01, 0.008], 0)
  face(y.put.trim, [...b].reverse(), [0.015, 0.01, 0.008], 0)
  a.forEach((q, k) => face(y.put.trim, [b[k], b[(k + 1) % 9], a[(k + 1) % 9], q], [0.015, 0.01, 0.008], 0))
  hoop(y.put.trim, p, r + 0.006, 0.01, y.look.trim, Z, 9)
  stick(y.raw, [p[0], p[1] - r - 0.035, p[2] - 0.01], [p[0], p[1] - r - 0.035, p[2] + 0.075], 0.007, y.bare(1.2))
}
export function nest(y: Y, form: number, bird: (p: V3, turn: number) => void) {
  const { put, look, d } = y
  const H = 1.55
  if (form !== 4) put.wood.add(pipe([[0, 0, 0], [0.02, 0.7, 0.01], [0, H + 0.02, 0]], [0.055, 0.042, 0.04], { seg: 7, ends: ['flat', 'flat'], colour: () => (y.painted ? look.trim : look.wood) })) // prettier-ignore
  const house = (p: V3, k: number, c: V3, turn: number, floors = 1) =>
    y.sub(p, turn, () => {
      const [w, h, D] = [0.14, 0.2 * floors, 0.12]
      box3(y.raw, [0, 0, 0], X, UP, Z, [-w - 0.03, w + 0.03], [-0.018, 0.004], [-D - 0.03, D + 0.06], y.bare(0.9))
      box3(y.put.wood, [0, 0, 0], X, UP, Z, [-w, w], [0, h], [-D, D], c)
      for (const m of [-1, 1]) gableEnd(y.put.wood, w, h - 0.003, 0.12, m * (D - 0.013), 0.012, dark(c, 1.04))
      gable(y, w + 0.055, D + 0.05, h - 0.045, 0.165, y.cover === 'tile' ? 'shingle' : y.cover)
      for (let i = 0; i < floors; i++) birdDoor(y, [floors > 1 ? (i % 2 ? 0.055 : -0.055) : 0, 0.115 + i * 0.19, D])
    }, k) // prettier-ignore
  if (form === 2) {
    // a whole street of them on one board
    box3(put.wood, [0, H, 0], X, UP, Z, [-0.62, 0.62], [0, 0.035], [-0.13, 0.13], y.w(0.9))
    for (const m of [-1, 1]) beam(put.wood, [0, H - 0.3, 0], [m * 0.36, H, 0], 0.02, 0.02, y.w(0.9))
    const cols: V3[] = [look.accent, mix(look.wall, WHITE, 0.2), mix(look.flower, look.wall, 0.25)]
    ;[-0.42, 0, 0.42].forEach((x, k) => house([x, H + 0.05, 0], 1, y.painted ? cols[k] : y.bare(d.in(0.9, 1.4)), 0, k === 1 ? 2 : 1))
  } else if (form === 3) {
    // a table for them, under a roof
    box3(y.raw, [0, H, 0], X, UP, Z, [-0.27, 0.27], [0, 0.025], [-0.22, 0.22], y.bare(1.1))
    for (const m of [-1, 1]) {
      box3(put.wood, [0, H, m * 0.215], X, UP, Z, [-0.28, 0.28], [0.02, 0.06], [-0.012, 0.012], y.w())
      box3(put.wood, [m * 0.27, H, 0], X, UP, Z, [-0.012, 0.012], [0.02, 0.06], [-0.205, 0.205], y.w())
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) stick(put.wood, [a * 0.24, H + 0.02, b * 0.18], [a * 0.24, H + 0.36, b * 0.18], 0.014, y.w(0.95))
    y.sub([0, H + 0.32, 0], 0, () => gable(y, 0.36, 0.28, 0, 0.2, y.cover === 'tile' ? 'shingle' : y.cover))
    turned(as(put, 'trim', 'food'), 0, 0, [[0.16, H + 0.02], [0.1, H + 0.05], [0, H + 0.06]], 9, [0.6, 0.42, 0.16], { foot: true }) // prettier-ignore
    bird([0.05, H + 0.055, 0.02], 0.5)
  } else if (form === 4) {
    // hung from a bent branch
    put.wood.add(pipe([[0.45, 0, 0], [0.42, 0.9, 0], [0.38, 1.7, 0], [0.2, 2.02, 0], [-0.06, 2.0, 0]], [0.06, 0.048, 0.042, 0.035, 0.02], { seg: 7, ends: ['flat', 'flat'], colour: () => look.wood, cut: () => CREAM })) // prettier-ignore
    stick(as(put, 'trim', 'rope'), [0, 2.0, 0], [0, 1.72, 0], 0.007, ROPE)
    turned(put.wall, 0, 0, [[0.05, 1.3], [0.14, 1.36], [0.165, 1.48], [0.13, 1.6], [0.05, 1.7], [0.02, 1.74]], 10, (i) => dark(look.accent, 0.78 + i * 0.07), { foot: true, top: true }) // prettier-ignore
    turned(put.roof, 0, 0, [[0.2, 1.56], [0.21, 1.575], [0.02, 1.73]], 10, look.roof, { foot: true, top: true }) // prettier-ignore
    birdDoor(y, [0, 1.47, 0.154])
    y.solid(0.43, 0, 0.06, 1.8, 0.06)
    if (y.full > 0.4) for (let k = 0; k < 6; k++) tuft(y, [0.4 - k * 0.07, 1.6 + Math.min(0.4, k * 0.1), 0], 0.1, 0.14, 4, 0.6, 0.04)
  } else house([0, H + 0.02, 0], 1.45, y.painted ? look.accent : y.bare(1.2), 0, y.full > 0.6 ? 2 : 1)
  if (form !== 4) y.solid(0, 0, 0.06, H, 0.06)
  if (form !== 3 && y.full > 0.3) bird(form === 2 ? [0.6, H + 0.035, 0.1] : form === 4 ? [0.06, 2.026, 0] : [0, H + (y.full > 0.6 ? 0.855 : 0.565) + (y.cover === 'thatch' ? 0.075 : 0), 0.05], 0.7)
  if (y.full > 0.5 && form !== 4)
    vine(
      y,
      [
        [0.06, 0, 0.05],
        [-0.05, 0.5, 0.06],
        [0.05, 1.0, 0.05],
      ],
      20,
      0.3,
      0.1,
    )
  footGrass(y, 0.12, 6)
}
