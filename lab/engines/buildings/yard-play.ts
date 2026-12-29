import type { V3 } from '../../../src/lib/sculpt'
import { bucket } from './yard-water'
import {
  as, bead, beam, bent, box3, CREAM, crown, dark, EMBER, face, footGrass, gable, gableWall, hoop, IRON, lantern, logBetween, mix, pipe, pole, post, rope, ROPE, sheet, stick, stone, tube, turned, vine, weave, WHITE, TAU, type Y,
} from './yard-kit' // prettier-ignore

// What is there to play with and to sit round: swings, a slide, a seesaw, a house in a tree, a fire with logs round it,
// tents, a box of sand.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]

/** A seat on two ropes from a beam at height `h`, swung a little. Faces +z. */
function hangSeat(y: Y, x: number, h: number, wide: number, out: number, tyre = false) {
  const { put, look } = y
  const foot = 0.46
  if (tyre) {
    rope(y, [x, h, 0], [x, foot + 0.63, out], 0, 0.014)
    hoop(as(put, 'metal', 'rubber'), [x, foot + 0.34, out], 0.25, 0.085, [0.035, 0.035, 0.04], Z, y.n(14, 9), 6)
    y.mark('sit', [x, foot + 0.18, out], 0, [0.15, 0.1])
    return
  }
  box3(put.wood, [x, foot, out], X, UP, Z, [-wide / 2, wide / 2], [-0.022, 0.022], [-0.11, 0.11], y.painted ? look.accent : y.bare(1.2))
  for (const m of [-1, 1]) rope(y, [x + m * (wide / 2 - 0.05), h, 0], [x + m * (wide / 2 - 0.05), foot - 0.03, out], 0, 0.013)
  y.mark('sit', [x, foot + 0.022, out], 0, [wide / 2 - 0.08, 0.1])
}
export function swing(y: Y, form: number) {
  const { put, look, d } = y
  if (form === 2) {
    // a bench that swings, under a little roof
    const [w, h] = [1.05, 2.05]
    for (const m of [-1, 1]) {
      for (const q of [-1, 1]) beam(put.wood, [m * w, 0, q * 0.62], [m * w, h, q * 0.09], 0.042, 0.042, y.w())
      beam(put.wood, [m * w, 0.55, -0.48], [m * w, 0.55, 0.48], 0.03, 0.035, y.w(0.93))
      y.solid(m * w, 0, 0.07, h, 0.6)
    }
    beam(put.wood, [-w - 0.1, h, 0], [w + 0.1, h, 0], 0.055, 0.06, y.w())
    y.sub([0, 0, 0], Math.PI / 2, () => {
      gable(y, 0.62, w + 0.2, h + 0.06, 0.32)
      for (const m of [-1, 1]) gableWall(y.put.wood, [0.62, h + 0.06, 0.32], 0.42, h + 0.03, m * (w + 0.08), 0.018, y.w(0.95))
    })
    const z = 0.08
    const L = 0.78
    for (let k = 0; k < 4; k++) box3(put.wood, [0, 0.46, z - 0.16 + k * 0.115], X, UP, Z, [-L, L], [-0.016, 0.016], [-0.05, 0.05], y.w(1.03))
    for (let k = 0; k < 4; k++) box3(put.wood, [0, 0.62 + k * 0.115, z - 0.25 - k * 0.028], X, UP, Z, [-L, L], [-0.05, 0.05], [-0.014, 0.014], y.w(1.03))
    for (const m of [-1, 1]) {
      const x = m * (L - 0.06)
      beam(put.wood, [x, 0.425, z - 0.26], [x, 0.425, z + 0.25], 0.025, 0.025, y.w(0.9))
      beam(put.wood, [x, 0.43, z - 0.235], [x, 1.03, z - 0.365], 0.022, 0.022, y.w(0.9))
      beam(put.wood, [x, 0.7, z - 0.29], [x, 0.7, z + 0.24], 0.028, 0.018, y.w(0.95))
      beam(put.wood, [x, 0.44, z + 0.2], [x, 0.7, z + 0.2], 0.02, 0.02, y.w(0.9))
      for (const [q, v] of [[0.2, 0.7], [-0.28, 0.7]]) stick(put.metal, [x, v, z + q], [x, h - 0.02, 0], 0.009, IRON) // prettier-ignore
    }
    for (const [x, c] of [
      [-0.5, look.accent],
      [0.48, look.flower],
    ] as [number, V3][])
      box3(put.cloth, [x, 0.48, z - 0.12], X, [0, 0.95, -0.31], [0, 0.31, 0.95], [-0.19, 0.19], [0, 0.35], [-0.055, 0.055], c, 0)
    y.mark('sit', [-0.25, 0.476, z], 0, [0.3, 0.18])
    y.mark('sit', [0.25, 0.476, z], 0, [0.3, 0.18])
    if (y.full > 0.4) for (const m of [-1, 1]) vine(y, bent([m * (w + 0.05), 0, 0.6], [m * (w + 0.08), 1.2, 0.3], [m * (w + 0.12), 2.1, 0.1], 5), 14 + y.full * 26, 0.35)
  } else if (form === 3) {
    // from a branch of an old tree
    const bark = y.bare(0.7)
    put.wood.add(pipe([[-1.0, 0, 0], [-0.96, 0.25, 0], [-0.98, 1.3, 0.04], [-0.86, 2.3, 0], [-0.9, 3.1, -0.1]], [0.42, 0.27, 0.22, 0.24, 0.13], { seg: 9, ends: ['open', 'flat'], foot: 0, ring: (i, a) => 1 + (i ? 0.06 : 0.24) * Math.sin(a * 4 + 1), colour: () => bark, cut: () => CREAM })) // prettier-ignore
    put.wood.add(pipe([[-0.9, 2.1, 0], [-0.3, 2.55, 0.02], [0.5, 2.62, 0], [1.25, 2.85, 0.06]], [0.15, 0.12, 0.09, 0.045], { seg: 7, ends: ['flat', 'flat'], colour: () => bark, cut: () => CREAM })) // prettier-ignore
    put.wood.add(pipe([[-0.9, 2.5, 0], [-1.35, 2.9, 0.15], [-1.7, 3.05, 0.2]], [0.11, 0.07, 0.03], { seg: 6, ends: ['flat', 'flat'], colour: () => bark, cut: () => CREAM })) // prettier-ignore
    // its crown: clumps of leaves
    for (const [p, r] of [[[-0.9, 3.3, -0.05], 0.72], [[-1.55, 3.05, 0.2], 0.5], [[0.0, 3.0, 0.05], 0.55], [[1.05, 3.0, 0.05], 0.55], [[-0.3, 3.5, 0], 0.55]] as [V3, number][]) clump(y, p, r) // prettier-ignore
    if (d.yes(0.35)) hangSeat(y, 0.42, 2.58, 0.5, 0.12, true)
    else hangSeat(y, 0.42, 2.58, 0.62, 0.14)
    for (const x of d.yes(0.5) ? [0.16, 0.68] : [0.42]) hoop(as(put, 'trim', 'rope'), [x, 2.615, 0], 0.1, 0.014, ROPE, X, 8)
    y.solid(-0.97, 0, 0.25, 2.4, 0.25)
  } else {
    // one, two or three hang from it
    const seats = d.pick([1, 2, 2, 3])
    const [w, h] = [0.33 + seats * 0.51, d.in(2, 2.3)]
    for (const m of [-1, 1]) {
      for (const q of [-1, 1])
        if (y.painted) beam(put.wood, [m * w, 0, q * 0.75], [m * (w - 0.08), h + 0.02, q * 0.03], 0.045, 0.045, y.w())
        else pole(y.raw, [m * w, 0, q * 0.75], [m * (w - 0.08), h + 0.12, -q * 0.05], 0.052, y.bare(), 7)
      beam(put.wood, [m * (w - 0.03), 0.8, -0.48], [m * (w - 0.03), 0.8, 0.48], 0.028, 0.034, y.w(0.93))
      y.solid(m * w, 0, 0.09, h, 0.7)
    }
    if (y.painted) beam(put.wood, [-w - 0.1, h, 0], [w + 0.1, h, 0], 0.055, 0.06, look.accent)
    else logBetween(y.raw, [-w - 0.14, h, 0], [w + 0.14, h, 0], 0.07, y.bare(1.05), CREAM, 8)
    const other = d.yes(0.4) ? Math.floor(d() * seats) : -1
    for (let k = 0; k < seats; k++) {
      const x = (k - (seats - 1) / 2) * 1.04
      hangSeat(y, x, h, 0.48, [0.2, -0.14, 0.05][k], k === other)
      for (const m of [-0.19, 0.19]) hoop(put.metal, [x + m, h, 0], 0.075, 0.011, IRON, X, 8)
    }
  }
  footGrass(y, 1.4, 12, 0.7)
}
const clump = (y: Y, p: V3, r: number) => crown(y, p, r, y.d, y.fine < 0.6 ? 45 : 120 * (0.4 + y.fine * 0.6), y.fine < 0.6 ? 0.5 : 0.3)

/** A ladder from a to b, `w` wide along x. */
function ladder(y: Y, a: V3, b: V3, w: number, n: number) {
  for (const m of [-1, 1]) beam(y.put.wood, [a[0] + (m * w) / 2, a[1], a[2]], [b[0] + (m * w) / 2, b[1], b[2]], 0.024, 0.03, y.w())
  for (let k = 0; k < n; k++) {
    const t = (k + 0.7) / (n + 0.3)
    const p = (x: number): V3 => [a[0] + x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
    logBetween(y.raw, p(-w / 2), p(w / 2), 0.02, y.bare(1.2), CREAM, 6)
  }
}
export function slide(y: Y, form: number) {
  const { put, look } = y
  const h = form === 2 ? 1.5 : 1.3
  const c = y.painted ? look.accent : mix(look.accent, look.wood, 0.25)
  // a floor on four posts, a roof over it; the ladder at its back, the chute before it
  const w = 0.42
  const top = h + (form === 2 ? 1.35 : 0.72)
  for (const a of [-1, 1]) for (const b of [-1, 1]) post(y, a * w, -0.75 + b * w, top, 0.045)
  y.solid(0, -0.75, w, top, w)
  for (let k = 0; k < 5; k++) box3(put.wood, [0, h, -0.75 - w + (2 * w * (k + 0.5)) / 5], X, UP, Z, [-w - 0.03, w + 0.03], [-0.035, 0], [-w / 5 + 0.004, w / 5 - 0.004], y.w(1.05))
  for (const m of [-1, 1]) {
    for (const v of [h + 0.34, h + 0.62]) beam(put.wood, [m * w, v, -0.75 - w], [m * w, v, -0.75 + w], 0.024, 0.03, y.painted ? look.flower : y.w())
    beam(put.wood, [m * w, h - 0.07, -0.75 - w], [m * w, h - 0.07, -0.75 + w], 0.028, 0.035, y.w(0.93))
  }
  y.mark('top', [0, h, -0.75], 0, [w, w])
  if (form === 2) {
    y.sub([0, 0, -0.75], 0, () => {
      gable(y, w + 0.22, w + 0.2, top - 0.02, 0.48)
      for (const m of [-1, 1]) gableWall(y.put.wood, [w + 0.22, top - 0.02, 0.48], w + 0.02, top - 0.05, m * (w - 0.01), 0.018, y.painted ? look.accent : y.w(0.95))
    })
    if (y.full > 0.5) {
      stick(put.wood, [0, top + 0.42, -0.75], [0, top + 1.0, -0.75], 0.012, CREAM)
      face(put.cloth, [[0.01, top + 0.98, -0.75], [0.01, top + 0.72, -0.75], [0.38, top + 0.85, -0.7]], look.flower, 0) // prettier-ignore
    }
  }
  ladder(y, [0, 0, -1.72], [0, h + 0.1, -0.75 - w - 0.03], 0.5, 5)
  // the chute: it runs down and flattens out
  const n = y.n(9, 5)
  const mid = (t: number): V3 => {
    const s = t * t * (3 - 2 * t)
    return [form === 2 ? 0.0 : 0, h + 0.005 - (h - 0.24) * (t * 0.55 + s * 0.45), -0.75 + w + 0.02 + t * 1.75]
  }
  const sec = (t: number): V3[] => {
    const p = mid(t)
    return ([[-0.27, 0.15], [-0.245, 0.15], [-0.235, 0.012], [0.235, 0.012], [0.245, 0.15], [0.27, 0.15], [0.262, -0.02], [-0.262, -0.02]] as const).map(([a, b]): V3 => [p[0] + a, p[1] + b, p[2]]) // prettier-ignore
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [sec(i / n), sec((i + 1) / n)]
    for (let k = 0; k < 8; k++) face(put.metal, [a[k], b[k], b[(k + 1) % 8], a[(k + 1) % 8]], k === 2 ? mix(c, WHITE, 0.45) : dark(c, k > 5 ? 0.8 : 1), 0)
  }
  for (const t of [0, 1]) {
    const q = sec(t)
    for (const l of [[7, 0, 1, 2], [7, 2, 3, 6], [6, 3, 4, 5]]) face(put.metal, (t ? [...l].reverse() : l).map((k) => q[k]), c, 0) // prettier-ignore
  }
  const e = mid(0.97)
  for (const m of [-1, 1]) {
    stick(put.metal, [m * 0.2, 0, e[2] - 0.06], [m * 0.2, e[1] - 0.005, e[2] - 0.06], 0.02, IRON)
    stick(put.metal, [m * 0.2, 0, mid(0.55)[2]], [m * 0.2, mid(0.55)[1] - 0.005, mid(0.55)[2]], 0.02, IRON)
  }
  y.mark('sit', [0, h + 0.02, -0.75 + w - 0.1], 0)
  y.solid(0, 0.55, 0.28, 0.6, 0.9)
  if (form === 2 && y.full > 0.35) {
    rope(y, [w + 0.03, top - 0.25, -0.75 + w], [w + 0.5, 0.05, -0.75 + w], 0, 0.02)
    for (let k = 1; k < 5; k++) bead(as(put, 'trim', 'rope'), [w + 0.03 + 0.47 * (k / 5), top - 0.25 - (top - 0.3) * (k / 5), -0.75 + w], 0.042, ROPE, 1, 6)
  }
  footGrass(y, 0.5, 8, 1.4)
}

export function seesaw(y: Y, form: number) {
  const { put, look } = y
  if (form === 2) {
    // a beast to rock on, its legs on two bows
    const c = y.painted ? look.accent : y.bare(1.1)
    for (const m of [-1, 1]) {
      put.wood.add(pipe(Array.from({ length: 7 }, (_, k): V3 => { const t = (k / 6) * 2 - 1; return [m * 0.19, 0.029 + 0.2 * t * t, t * 0.62] }), Array(7).fill(0.035), { seg: 6, ends: ['flat', 'flat'], colour: () => look.flower, cut: () => look.flower })) // prettier-ignore
      for (const q of [-1, 1]) beam(put.wood, [m * 0.18, 0.06, q * 0.3], [m * 0.1, 0.52, q * 0.2], 0.03, 0.03, dark(c, 0.92))
    }
    for (const z of [-0.36, 0.36]) logBetween(y.raw, [-0.2, 0.105, z], [0.2, 0.105, z], 0.02, y.bare(), CREAM, 6)
    put.trim.add(pipe([[0, 0.55, -0.4], [0, 0.6, -0.33], [0, 0.58, 0], [0, 0.62, 0.28], [0, 0.68, 0.38]], [0.06, 0.13, 0.14, 0.13, 0.08], { seg: 9, ends: ['flat', 'flat'], colour: () => c, cut: () => c })) // prettier-ignore
    put.trim.add(
      pipe(
        [
          [0, 0.62, 0.3],
          [0, 0.85, 0.42],
          [0, 0.98, 0.45],
        ],
        [0.105, 0.075, 0.06],
        { seg: 8, ends: ['flat', 'flat'], colour: () => c, cut: () => c },
      ),
    )
    put.trim.add(pipe([[0, 1.0, 0.4], [0, 0.99, 0.5], [0, 0.9, 0.66]], [0.06, 0.085, 0.055], { seg: 8, ends: ['flat', 'flat'], colour: (_, i) => (i > 1 ? mix(c, CREAM, 0.6) : c), cut: () => mix(c, CREAM, 0.6) })) // prettier-ignore
    for (const m of [-1, 1]) {
      bead(put.trim, [m * 0.045, 1.09, 0.42], 0.03, dark(c, 0.9), 1.9, 5)
      bead(put.trim, [m * 0.074, 1.0, 0.53], 0.014, [0.02, 0.02, 0.02], 1, 5)
    }
    // mane and tail of rope
    for (let k = 0; k < y.n(8, 4); k++) bead(put.hay, [0, 0.72 + k * 0.047, 0.29 + Math.sqrt(k / 8) * 0.105], 0.042, dark(CREAM, 0.75 + (k % 2) * 0.15), 1.2, 5)
    put.hay.add(pipe([[0, 0.62, -0.42], [0, 0.6, -0.55], [0, 0.42, -0.6]], [0.022, 0.045, 0.012], { seg: 5, ends: ['flat', 'flat'], colour: () => dark(CREAM, 0.8), cut: () => CREAM })) // prettier-ignore
    box3(put.cloth, [0, 0.715, -0.05], X, UP, Z, [-0.1, 0.1], [-0.02, 0.025], [-0.15, 0.15], look.flower, 0)
    logBetween(y.raw, [-0.19, 0.86, 0.39], [0.19, 0.86, 0.39], 0.018, y.bare(1.2), CREAM, 6)
    y.mark('sit', [0, 0.74, -0.05], 0)
    y.solid(0, 0, 0.2, 0.8, 0.45)
    return
  }
  const [L, h, tilt] = [1.55, 0.52, 0.17]
  // its foot: two frames, an axle
  for (const z of [-0.2, 0.2]) {
    for (const m of [-1, 1]) beam(put.wood, [m * 0.34, 0, z], [m * 0.02, h + 0.02, z], 0.036, 0.036, y.w(0.9))
    beam(put.wood, [-0.26, 0.16, z], [0.26, 0.16, z], 0.025, 0.035, y.w(0.9))
  }
  logBetween(put.metal, [0, h, -0.25], [0, h, 0.25], 0.028, IRON, IRON, 7)
  const at2 = (x: number, up = 0): V3 => [x * Math.cos(tilt) - up * Math.sin(tilt), h + 0.06 + x * Math.sin(tilt) + up * Math.cos(tilt), 0]
  const u: V3 = [Math.cos(tilt), Math.sin(tilt), 0]
  const v: V3 = [-Math.sin(tilt), Math.cos(tilt), 0]
  box3(put.wood, at2(0), u, v, Z, [-L, L], [-0.045, 0.02], [-0.11, 0.11], y.painted ? look.accent : y.bare(1.15))
  for (const m of [-1, 1]) {
    const p = at2(m * (L - 0.2))
    box3(put.wood, p, u, v, Z, [-0.17, 0.17], [0.018, 0.05], [-0.16, 0.16], y.painted ? look.flower : y.bare(1.35))
    const g = at2(m * (L - 0.55), 0.3)
    for (const z of [-0.085, 0.085]) stick(put.metal, [at2(m * (L - 0.5))[0], at2(m * (L - 0.5))[1], z], [g[0], g[1], z], 0.013, IRON)
    logBetween(put.trim, [g[0], g[1], -0.17], [g[0], g[1], 0.17], 0.02, look.flower, look.flower, 6)
    y.mark('sit', at2(m * (L - 0.2), 0.05), m > 0 ? -Math.PI / 2 : Math.PI / 2)
  }
  // a stump under each end to land on
  for (const m of [-1, 1]) logBetween(y.raw, [m * 1.45, 0, 0], [m * 1.45, 0.13, 0], 0.14, y.bare(0.7), CREAM, 9)
  y.solid(0, 0, L, 0.7, 0.25)
  footGrass(y, 0.7, 10, 0.3)
}

export function tree(y: Y, form: number) {
  const { put, look, d } = y
  const bark = y.bare(0.62)
  const H = 1.95
  // the trunk goes up through the floor, its arms over the roof
  put.wood.add(pipe([[0.05, 0, 0], [0.02, 0.3, 0], [-0.04, 1.4, 0.03], [0, 2.6, 0], [0.1, 3.9, -0.05]], [0.62, 0.38, 0.3, 0.27, 0.17], { seg: 10, ends: ['open', 'flat'], foot: 0, ring: (i, a) => 1 + (i ? 0.06 : 0.24) * Math.sin(a * 5 + 1), colour: () => bark, cut: () => CREAM })) // prettier-ignore
  for (const [x, z] of [[1.05, 0.85], [-1.05, 0.85], [1.05, -0.85], [-1.05, -0.85]]) beam(y.raw, [x * 0.2, 0.95, z * 0.2], [x * 0.92, H - 0.08, z * 0.92], 0.045, 0.045, y.bare(0.85)) // prettier-ignore
  y.solid(0, 0, 0.35, 3, 0.35)
  const [w, D] = [1.15, 0.98]
  for (const z of [-0.8, 0.8]) beam(y.raw, [-w, H - 0.09, z], [w, H - 0.09, z], 0.05, 0.055, y.bare(0.8))
  const n = 10
  for (let k = 0; k < n; k++) box3(y.raw, [-w + (2 * w * (k + 0.5)) / n, H, 0], X, UP, Z, [-w / n + 0.005, w / n - 0.005], [-0.04, 0], [-D - d() * 0.06, D + d() * 0.06], y.bare(d.in(0.95, 1.2)))
  y.solids.push({ at: [0, H, 0], half: [w, 0.05, D] })
  y.mark('top', [0.75, H, 0.7], 0, [0.3, 0.2])
  ladder(y, [0.78, 0, D + 0.62], [0.78, H + 0.28, D + 0.02], 0.44, 7)
  // a rail round the front
  const rail = (a: V3, b: V3) => {
    const m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (y.fine < 0.8 ? 0.28 : 0.2)))
    for (let k = 0; k <= m; k++) {
      const p: V3 = [a[0] + ((b[0] - a[0]) * k) / m, H, a[2] + ((b[2] - a[2]) * k) / m]
      pole(put.wood, p, [p[0], H + (k % m ? 0.56 : 0.68), p[2]], k % m ? 0.018 : 0.034, y.w(d.in(0.9, 1.1)), 5)
    }
    pole(put.wood, [a[0], H + 0.56, a[2]], [b[0], H + 0.56, b[2]], 0.026, y.w(), 6)
  }
  rail([-w + 0.05, H, D - 0.04], [0.5, H, D - 0.04])
  if (form === 2) {
    // only a floor: a rail all round, a sail for shade
    rail([-w + 0.05, H, -D + 0.05], [-w + 0.05, H, D - 0.04])
    rail([w - 0.05, H, -D + 0.05], [w - 0.05, H, D - 0.04])
    rail([-w + 0.05, H, -D + 0.05], [w - 0.05, H, -D + 0.05])
    const c: V3[] = [[-w + 0.05, H + 1.35, D], [w, H + 1.2, D], [0.12, H + 1.7, 0]] // prettier-ignore
    for (const p of c.slice(0, 2)) pole(y.raw, [p[0] * 0.96, H, D - 0.04], [p[0] * 0.98, p[1] + 0.03, p[2] - 0.03], 0.03, y.bare(), 6)
    const m = y.n(6, 3)
    sheet(y, m, m, (s, t) => { const p = [0, 1, 2].map((i) => (c[0][i] * (1 - s) + c[1][i] * s) * (1 - t) + c[2][i] * t) as V3; return [p[0], p[1] - 0.3 * s * (1 - s) * (1 - t) - 0.18 * t * (1 - t), p[2]] }, (i, j) => weave(y, look.accent, mix(look.trim, WHITE, 0.4), i, j)) // prettier-ignore
    if (y.full > 0.4) lantern(y, [-0.3, H + 1.27, D - 0.05], 0.9)
  } else {
    // a hut on it: walls of boards, a door and a round window
    const [hw, z0, z1, h] = [0.82, -D + 0.06, 0.42, 1.12]
    const wall = (o: V3, u: V3, nn: V3, L: number, hole: 'none' | 'door' | 'win') => {
      const c = Math.max(4, Math.round(L / (y.fine < 0.8 ? 0.24 : 0.17)))
      for (let k = 0; k < c; k++) {
        const [a, b] = [-L / 2 + (L * k) / c, -L / 2 + (L * (k + 1)) / c]
        const mid = (a + b) / 2
        const cut = hole === 'door' ? Math.abs(mid) < 0.27 : hole === 'win' ? Math.abs(mid) < 0.16 : false
        const tone = dark(y.painted ? look.wall : look.wood, d.in(0.9, 1.1) * (y.painted ? 1 : 1.15))
        const t = 0.014 + (k % 2) * 0.008
        if (!cut || hole === 'win') box3(put.wood, o, u, UP, nn, [a + 0.003, b - 0.003], [0, cut ? 0.42 : h], [-0.014, t], tone)
        if (cut) box3(put.wood, o, u, UP, nn, [a + 0.003, b - 0.003], [hole === 'door' ? 0.95 : 0.78, h], [-0.014, t], tone)
      }
    }
    wall([0, H, z1], X, Z, hw * 2, 'door')
    wall([0, H, z0], [-1, 0, 0], [0, 0, -1], hw * 2, 'none')
    wall([hw, H, (z0 + z1) / 2], [0, 0, -1], X, z1 - z0, 'win')
    wall([-hw, H, (z0 + z1) / 2], Z, [-1, 0, 0], z1 - z0, 'win')
    for (const m of [-1, 1]) {
      const p: V3 = [m * hw, H + 0.6, (z0 + z1) / 2]
      box3(put.trim, p, Z, UP, [-1, 0, 0], [-0.2, 0.2], [-0.21, -0.17], [-0.03, 0.03], look.trim, 0)
      box3(put.trim, p, Z, UP, [-1, 0, 0], [-0.2, 0.2], [0.17, 0.21], [-0.03, 0.03], look.trim, 0)
      box3(put.trim, p, Z, UP, [-1, 0, 0], [-0.012, 0.012], [-0.17, 0.17], [-0.012, 0.012], look.trim, 0)
      box3(put.glass, p, Z, UP, [-1, 0, 0], [-0.165, 0.165], [-0.168, 0.168], [-0.004, 0.004], [0.95, 0.7, 0.36], 0)
      for (const z of [z0, z1]) box3(put.wood, [m * hw, H, z], X, UP, Z, [-0.035, 0.035], [0, h + 0.02], [-0.035, 0.035], y.w(0.95))
    }
    // the door standing open
    y.sub([-0.27, H, z1 + 0.02], -1.9, () => {
      for (let k = 0; k < 3; k++) box3(y.put.wood, [0.09 + k * 0.175, 0.01, 0], X, UP, Z, [-0.083, 0.083], [0, 0.92], [-0.014, 0.014], dark(look.door, d.in(0.92, 1.08)))
      for (const v of [0.2, 0.72]) box3(y.put.wood, [0, v, 0], X, UP, Z, [0.02, 0.51], [-0.035, 0.035], [0.012, 0.028], dark(look.door, 0.85))
    })
    y.mark('door', [0, H, z1 + 0.25], 0)
    // (the trunk leans out behind: the ridge passes before it)
    y.sub([0, 0, (z0 + z1) / 2], 0, () => {
      gable(y, hw + 0.28, (z1 - z0) / 2 + 0.24, H + h - 0.16, 0.72)
      for (const m of [-1, 1]) gableWall(y.put.wood, [hw + 0.28, H + h - 0.16, 0.72], hw, H + h - 0.004, (m * (z1 - z0)) / 2, 0.018, dark(y.painted ? look.wall : look.wood, 1.05))
    })
    if (y.full > 0.45) lantern(y, [0.42, H + 0.98, z1 + 0.1], 0.8)
    if (y.full > 0.45) stick(put.metal, [0.42, H + 0.99, z1], [0.42, H + 0.99, z1 + 0.12], 0.009, IRON)
  }
  // arms, leaves
  for (const [p, r] of [
    [[0.1, 4.25, -0.1], 0.95],
    [[-0.95, 3.75, -0.25], 0.75],
    [[1.05, 3.8, 0.1], 0.72],
    [[0.2, 3.75, 0.65], 0.6],
  ] as [V3, number][]) {
    // prettier-ignore
    put.wood.add(pipe([[0.04, 3.1, 0], [p[0] * 0.55, p[1] - 0.45, p[2] * 0.6], p], [0.13, 0.08, 0.035], { seg: 6, ends: ['flat', 'flat'], colour: () => bark, cut: () => CREAM }))
    clump(y, p, r)
  }
  if (y.full > 0.5) {
    rope(y, [-0.9, H - 0.02, D - 0.02], [-0.9, 0.55, D + 0.04], 0, 0.012)
    bucket(y, [-0.9, 0.32, D + 0.04], 0.85, false)
  }
  footGrass(y, 0.6, 14)
}

export function fire(y: Y, form: number) {
  const { put, d } = y
  const flames = (r: number, h: number, y0: number, n = 7) => {
    for (let k = 0; k < y.n(n, 4); k++) {
      const q = k ? r * 0.55 : 0
      const [x, z] = [Math.sin(k * 2.4) * q, Math.cos(k * 2.4) * q]
      const t = h * (k ? d.in(0.45, 0.85) : 1)
      const s = r * (k ? 0.34 : 0.5)
      const [bx, bz] = [d.in(-0.05, 0.05), d.in(-0.05, 0.05)]
      const c = k % 3 === 1 ? ([1, 0.72, 0.18] as V3) : EMBER
      as(put, 'glass', 'none').add(pipe([[x, y0, z], [x + bx * 0.4, y0 + t * 0.35, z + bz * 0.4], [x - bx, y0 + t * 0.7, z - bz], [x + bx, y0 + t, z + bz]], [s * 0.6, s, s * 0.5, 0.004], { seg: 5, ends: ['flat', 'open'], colour: (_, i) => mix(mix([1, 0.8, 0.3], c, i / 2), [0.9, 0.16, 0.03], i > 2 ? 0.5 : 0), cut: () => c })) // prettier-ignore
    }
    y.mark('light', [0, y0 + h * 0.6, 0])
  }
  const ring = (r: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + d.in(-0.05, 0.05)
      stone(y, [Math.sin(a) * r, 0.075, Math.cos(a) * r], [(r * 3.05) / n, d.in(0.075, 0.1), 0.095], a + d.in(-0.15, 0.15), y.st(d.in(0.8, 1.1)))
    }
    turned(as(put, 'trim', 'earth'), 0, 0, [[r - 0.05, 0], [r * 0.6, 0.04], [0, 0.05]], 10, [0.05, 0.045, 0.045], { foot: true }) // prettier-ignore
  }
  if (form === 3) {
    // a bowl of iron on three feet
    turned(put.metal, 0, 0, [[0.12, 0.34], [0.34, 0.42], [0.46, 0.58], [0.49, 0.58], [0.49, 0.61], [0.44, 0.61], [0.33, 0.48], [0, 0.45]], 14, IRON, { foot: true }) // prettier-ignore
    for (let k = 0; k < 3; k++) stick(put.metal, [Math.sin(k * 2.094) * 0.42, 0, Math.cos(k * 2.094) * 0.42], [Math.sin(k * 2.094) * 0.2, 0.4, Math.cos(k * 2.094) * 0.2], 0.02, IRON)
    for (let k = 0; k < 5; k++)
      logBetween(y.raw, [Math.sin(k * 1.257) * 0.33, 0.51, Math.cos(k * 1.257) * 0.33], [-Math.sin(k * 1.257) * 0.06, 0.62 + k * 0.012, -Math.cos(k * 1.257) * 0.06], 0.042, y.bare(0.55), CREAM, 5)
    flames(0.27, 0.7, 0.44)
    y.solid(0, 0, 0.5, 0.6, 0.5)
    return
  }
  ring(0.5, 11)
  // logs leaning together
  const n = 6
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + 0.3
    logBetween(
      put.wood,
      [Math.sin(a) * 0.36, 0.04, Math.cos(a) * 0.36],
      [-Math.sin(a) * 0.05, 0.5 + (k % 3) * 0.035, -Math.cos(a) * 0.05],
      0.05,
      y.bare(d.in(0.4, 0.7)),
      mix(CREAM, [0.1, 0.05, 0.02], 0.3),
      6,
    )
  }
  flames(0.25, 0.78, 0.1)
  y.solid(0, 0, 0.55, 0.5, 0.55)
  // what one sits on, round it
  const R = 1.35
  if (form === 2) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + 0.5
      const p: V3 = [Math.sin(a) * R, 0, Math.cos(a) * R]
      const h = d.in(0.36, 0.44)
      logBetween(y.raw, p, [p[0], h, p[2]], d.in(0.17, 0.21), y.bare(0.68), CREAM, 9, '', d())
      y.mark('sit', [p[0], h, p[2]], a + Math.PI, [0.17, 0.17])
      y.solid(p[0], p[2], 0.18, h, 0.18)
    }
    // three poles, a pot over the fire
    for (let k = 0; k < 3; k++)
      pole(y.raw, [Math.sin(k * 2.094 + 0.2) * 0.75, 0, Math.cos(k * 2.094 + 0.2) * 0.75], [-Math.sin(k * 2.094 + 0.2) * 0.07, 1.62, -Math.cos(k * 2.094 + 0.2) * 0.07], 0.028, y.bare(), 6)
    turned(
      as(put, 'trim', 'rope'),
      0,
      0,
      [
        [0.075, 1.44],
        [0.08, 1.5],
        [0.06, 1.54],
      ],
      7,
      ROPE,
      { foot: true, top: true },
    )
    stick(put.metal, [0, 1.5, 0], [0, 1.16, 0], 0.008, IRON)
    turned(put.metal, 0, 0, [[0.1, 0.8], [0.17, 0.86], [0.19, 0.98], [0.15, 1.05], [0.17, 1.07], [0.13, 1.07], [0, 1.04]], 11, (i) => (i === 6 ? [0.4, 0.16, 0.04] : dark(IRON, 1 + i * 0.1)), { foot: true }) // prettier-ignore
    tube(put.metal, [[-0.155, 1.06, 0], [-0.12, 1.15, 0], [0, 1.19, 0], [0.12, 1.15, 0], [0.155, 1.06, 0]], 0.009, IRON, 4) // prettier-ignore
  } else
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + 0.55
      y.sub([Math.sin(a) * R, 0, Math.cos(a) * R], a + Math.PI, () => {
        logBetween(y.raw, [-0.62, 0.27, 0], [0.62, 0.27, 0], 0.17, y.bare(0.72), CREAM, 9, '', d())
        box3(y.raw, [0, 0.42, 0], X, UP, Z, [-0.57, 0.57], [-0.02, 0.035], [-0.12, 0.12], y.bare(1.25))
        for (const m of [-0.4, 0.4]) logBetween(y.raw, [m, 0.06, -0.17], [m, 0.06, 0.17], 0.075, y.bare(0.6), CREAM, 6)
        y.mark('sit', [0, 0.455, 0], 0, [0.55, 0.12])
        y.solid(0, 0, 0.62, 0.45, 0.17)
        if (k === 0 && y.full > 0.4) box3(y.put.cloth, [0.3, 0.44, 0], X, UP, Z, [-0.16, 0.16], [0, 0.025], [-0.14, 0.15], y.look.accent, 0)
      })
    }
  if (y.full > 0.55) y.sub([-0.95, 0, -1.4], 0.7, () => { for (let k = 0; k < 6; k++) logBetween(y.raw, [-0.28, 0.052 + (k > 2 ? (k > 4 ? 0.23 : 0.115) : 0), (k > 2 ? (k > 4 ? 1 : k - 2.5) : k) * 0.135], [0.28, 0.052 + (k > 2 ? (k > 4 ? 0.23 : 0.115) : 0), (k > 2 ? (k > 4 ? 1 : k - 2.5) : k) * 0.135], 0.066, y.bare(d.in(0.6, 0.9)), CREAM, 6) }) // prettier-ignore
}

export function tent(y: Y, form: number) {
  const { put, look } = y
  const [a, b] = [look.accent, mix(look.trim, WHITE, 0.45)]
  if (form === 2) {
    // a cone of poles and hide
    const [R, H, n] = [1.2, 2.45, 12]
    for (let k = 0; k < 7; k++) {
      const e = (k / 7) * TAU + 0.25
      pole(y.raw, [Math.sin(e) * (R - 0.03), 0, Math.cos(e) * (R - 0.03)], [-Math.sin(e) * 0.24, H + 0.38, -Math.cos(e) * 0.24], 0.024, y.bare(1.1), 5)
    }
    const p = (t: number, k: number, open = 0): V3 => {
      const e = ((k + 0.5) / n) * TAU + open
      const q = (R + 0.012) * (1 - t) + 0.085 * t
      return [Math.sin(e) * q, 0.004 + (H - 0.004) * t, Math.cos(e) * q]
    }
    const c0: V3 = mix(CREAM, look.wall, 0.4)
    for (let k = 0; k < n - 1; k++)
      for (const [t0, t1, c] of [
        [0, 0.12, a],
        [0.12, 0.2, look.flower],
        [0.2, 0.72, c0],
        [0.72, 0.8, look.flower],
        [0.8, 1, a],
      ] as [number, number, V3][])
        // prettier-ignore
        face(put.cloth, [p(t0, k), p(t0, k + 1), p(t1, k + 1), p(t1, k)], dark(c, k % 2 ? 1 : 0.95), 0)
    // the way in: two flaps drawn aside, closed over it
    face(put.cloth, [p(0.55, n - 1), p(0.55, n), p(1, n), p(1, n - 1)], c0, 0) // prettier-ignore
    for (const m of [-1, 1]) {
      const [u, v] = m > 0 ? [p(0, n), p(0.55, n)] : [p(0, n - 1), p(0.55, n - 1)]
      const q: V3 = [u[0] + m * 0.07, 0.45, u[2] + 0.17]
      face(put.cloth, m > 0 ? [u, q, v] : [q, u, v], dark(a, 0.9), 0)
    }
    const lace = (k: number) => p((1.42 + k * 0.17) / H, n)[2]
    for (let k = 0; k < 4; k++) stick(y.raw, [-0.07, 1.42 + k * 0.17, lace(k)], [0.07, 1.42 + k * 0.17, lace(k)], 0.008, y.bare(1.2))
    turned(put.cloth, 0, 0, [[R - 0.06, 0], [R - 0.06, 0.02], [0, 0.03]], 12, mix(look.flower, look.wood, 0.4), { foot: true }) // prettier-ignore
    for (const [x, c] of [
      [-0.45, a],
      [0.4, look.flower],
    ] as [number, V3][])
      box3(put.cloth, [x, 0.03, -0.15], X, UP, Z, [-0.24, 0.24], [0, 0.12], [-0.24, 0.24], c, 0)
    y.mark('door', [0, 0, R + 0.2], 0)
    y.mark('sit', [-0.45, 0.15, -0.15], 0)
    y.solid(0, -0.15, R * 0.9, 1.6, R * 0.8)
  } else if (form === 3) {
    // round and striped, as at a fair
    const [R, h, H, n] = [1.35, 1.6, 2.6, 14]
    const at2 = (r: number, v: number, k: number): V3 => [Math.sin(((k + 0.5) / n) * TAU) * r, v, Math.cos(((k + 0.5) / n) * TAU) * r]
    for (let k = 0; k < n; k++) {
      const c = k % 2 ? b : a
      if (k < n - 1) face(put.cloth, [at2(R, 0, k), at2(R, 0, k + 1), at2(R, h, k + 1), at2(R, h, k)], dark(c, 0.96), 0)
      face(put.cloth, [at2(R + 0.1, h - 0.02, k), at2(R + 0.1, h - 0.02, k + 1), at2(R * 0.45, h + 0.5, k + 1), at2(R * 0.45, h + 0.5, k)], c, 0)
      face(put.cloth, [at2(R * 0.45, h + 0.5, k), at2(R * 0.45, h + 0.5, k + 1), [0, H, 0]], c, 0)
      const [p, q] = [at2(R + 0.1, h - 0.02, k), at2(R + 0.1, h - 0.02, k + 1)]
      face(put.cloth, [q, p, [p[0], p[1] - 0.12, p[2]], [(p[0] + q[0]) / 2, p[1] - 0.21, (p[2] + q[2]) / 2], [q[0], q[1] - 0.12, q[2]]].reverse() as V3[], k % 2 ? look.flower : b, 0) // prettier-ignore
      if (k % 2 === 0) {
        const o = at2(R + 0.75, 0, k)
        stick(as(put, 'trim', 'rope'), at2(R + 0.09, h - 0.03, k), [o[0], 0.02, o[2]], 0.007, ROPE)
        stick(y.raw, [o[0], 0, o[2]], [o[0] * 1.03, 0.11, o[2] * 1.03], 0.018, y.bare())
      }
    }
    for (const m of [-1, 1]) {
      const p = at2(R, 0, m > 0 ? n : n - 1)
      face(put.cloth, [[p[0], 0, p[2]], [p[0] + m * 0.16, 0.75, p[2] + 0.14], [p[0], h - 0.1, p[2]]].slice() as V3[], dark(a, 0.85), 0) // prettier-ignore
      stick(y.raw, [p[0], 0, p[2]], [p[0], h, p[2]], 0.025, y.bare(1.2))
    }
    pole(y.raw, [0, 0, 0], [0, H + 0.42, 0], 0.03, y.bare(1.2), 7)
    bead(put.trim, [0, H + 0.44, 0], 0.05, [0.62, 0.42, 0.1], 1, 7)
    face(put.cloth, [[0.02, H + 0.4, 0], [0.02, H + 0.14, 0], [0.46, H + 0.29, 0.06]], look.flower, 0) // prettier-ignore
    y.mark('door', [0, 0, R + 0.2], 0)
    y.mark('light', [0, 1.5, 0])
    y.solid(0, -0.1, R * 0.9, 1.7, R * 0.85)
  } else if (form === 4) {
    // of today: a dome on two bows, a porch
    const [w, D, h] = [1.05, 1.2, 1.15]
    const m = y.n(10, 6)
    const f = (s: number, t: number): V3 => {
      const [u, v] = [s * 2 - 1, t * 2 - 1]
      const r = Math.max(Math.abs(u), Math.abs(v))
      const k = Math.hypot(u, v) ? r / Math.hypot(u, v) : 1
      const e = 0.55 + 0.45 * k
      return [u * w * e, h * Math.sqrt(Math.max(0, 1 - r ** 2.3)), v * D * e]
    }
    sheet(y, m, m, (s, t) => f(s, 1 - t), (i, j) => (Math.abs(i - (m - 1) / 2) < m * 0.14 ? b : j < m / 2 ? a : dark(a, 0.92))) // prettier-ignore
    // (its floor, its poles, a window in front)
    box3(put.cloth, [0, 0, 0], X, UP, Z, [-w * 0.98, w * 0.98], [0.0, 0.02], [-D * 0.98, D * 0.98], dark(a, 0.45), 0)
    for (const q of [-1, 1]) tube(put.metal, Array.from({ length: 9 }, (_, k): V3 => { const t = k / 8; const p = f(t, q > 0 ? t : 1 - t); return [p[0] * 1.012, p[1] * 1.012 + 0.008, p[2] * 1.012] }), 0.012, dark(IRON, 1.5), 4) // prettier-ignore
    const g = (s: number, t: number): V3 => {
      const p = f(0.5 + s * 0.36, 0.5 + t * 0.5)
      return [p[0], p[1], p[2] + 0.012]
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) face(put.cloth, [g(-0.5 + i / 4, 0.98 - j * 0.13), g(-0.5 + (i + 1) / 4, 0.98 - j * 0.13), g(-0.5 + (i + 1) / 4, 0.85 - j * 0.13), g(-0.5 + i / 4, 0.85 - j * 0.13)], [0.08, 0.075, 0.07], 0) // prettier-ignore
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        stick(put.trim, [s * w * 0.9, 0.35, t * D * 0.8], [s * (w + 0.4), 0.02, t * (D + 0.35)], 0.006, look.flower)
        stick(put.metal, [s * (w + 0.4), 0, t * (D + 0.35)], [s * (w + 0.44), 0.09, t * (D + 0.39)], 0.012, IRON)
      }
    y.mark('door', [0, 0, D + 0.25], 0)
    y.mark('light', [0, 0.7, 0.3])
    y.solid(0, 0, w * 0.9, 1, D * 0.9)
  } else {
    // two slopes over a ridge pole, open in front
    const [w, D, h] = [1.05, 1.3, 1.62]
    for (const z of [-D, D]) for (const m of [-1, 1]) pole(y.raw, [m * w, 0, z], [-m * 0.13, h + 0.2, z], 0.028, y.bare(), 6)
    logBetween(y.raw, [0, h + 0.0, -D - 0.1], [0, h + 0.0, D + 0.1], 0.03, y.bare(1.1), CREAM, 6)
    const [nu, nv] = [y.n(8, 4), y.n(4, 2)]
    for (const m of [-1, 1]) {
      sheet(y, nu, nv, (s, t) => [m * (0.02 + (w - 0.03) * t) + m * -0.07 * Math.sin(t * 3.14) * Math.sin(s * 3.14), h + 0.034 - (h + 0.01) * t, m * (D - 2 * D * s)], (i, j) => weave(y, a, b, i, j)) // prettier-ignore
      for (const z of [-D * 0.9, 0, D * 0.9]) {
        stick(y.raw, [m * (w + 0.1), 0, z], [m * (w + 0.16), 0.12, z], 0.016, y.bare())
        rope(y, [m * (w - 0.03), 0.07, z], [m * (w + 0.13), 0.08, z], 0, 0.007)
      }
    }
    // its back closed, its front drawn aside
    face(put.cloth, [[w - 0.03, 0.02, -D + 0.05], [-w + 0.03, 0.02, -D + 0.05], [0, h, -D + 0.05]], dark(a, 0.85), 0) // prettier-ignore
    for (const m of [-1, 1]) {
      const l: V3[] = [[m * (w - 0.03), 0.02, D - 0.05], [m * 0.02, h, D - 0.05], [m * 0.42, 0.62, D + 0.12], [m * 0.72, 0.02, D + 0.1]] // prettier-ignore
      face(put.cloth, [l[0], l[2], l[1]], dark(b, 0.95), 0) // prettier-ignore
      face(put.cloth, [l[0], l[3], l[2]], dark(b, 0.88), 0) // prettier-ignore
      hoop(put.trim, [m * 0.5, 0.62, D + 0.05], 0.05, 0.012, look.flower, Z, 6)
    }
    box3(put.cloth, [0, 0, 0], X, UP, Z, [-w + 0.1, w - 0.1], [0, 0.03], [-D + 0.1, D + 0.25], look.flower, 0)
    for (const x of y.full > 0.5 ? [-0.42, 0.42] : [0]) {
      box3(put.cloth, [x, 0.03, -0.1], X, UP, Z, [-0.32, 0.32], [0, 0.13], [-0.95, 0.95], x > 0 ? b : mix(look.accent, WHITE, 0.45), 0)
      box3(put.cloth, [x, 0.16, -0.78], X, UP, Z, [-0.24, 0.24], [-0.02, 0.09], [-0.15, 0.15], [0.84, 0.82, 0.76], 0)
      y.mark('lie', [x, 0.17, -0.1], 0, [0.3, 0.9])
    }
    if (y.full > 0.35) lantern(y, [0, h - 0.02, D + 0.06], 0.9)
    y.mark('door', [0, 0, D + 0.3], 0)
    for (const m of [-1, 1]) y.solid(m * w * 0.6, 0, w * 0.35, 1, D)
  }
  footGrass(y, 1.3, 12)
}

export function sand(y: Y, form: number) {
  const { put, look, d } = y
  const S: V3 = [0.72, 0.55, 0.31]
  const [R, h] = [0.85, 0.24]
  const n = y.n(7, 4)
  const f = (a: number, b: number): V3 => {
    const [u, v] = [a * 2 - 1, b * 2 - 1]
    return [u * (R - 0.04), 0.13 + 0.06 * Math.sin(u * 3 + 1) * Math.cos(v * 4) + 0.22 * Math.exp(-((u + 0.35) ** 2 + (v + 0.3) ** 2) * 9), v * (R - 0.04)]
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) face(as(put, 'trim', 'earth'), [f(i / n, j / n), f(i / n, (j + 1) / n), f((i + 1) / n, (j + 1) / n), f((i + 1) / n, j / n)], dark(S, d.in(0.95, 1.05)), 0) // prettier-ignore
  const rim: V3[] = [0, 1, 2, 3].flatMap((q) => Array.from({ length: n }, (_, k): V3 => (q === 0 ? f(k / n, 1) : q === 1 ? f(1, 1 - k / n) : q === 2 ? f(1 - k / n, 0) : f(0, k / n))))
  rim.forEach((p, k) => face(as(put, 'trim', 'earth'), [[p[0], 0, p[2]], [rim[(k + 1) % rim.length][0], 0, rim[(k + 1) % rim.length][2]], rim[(k + 1) % rim.length], p], S, 0)) // prettier-ignore
  for (const m of [-1, 1]) {
    if (form === 2) {
      logBetween(y.raw, [-R - 0.1, 0.12, m * R], [R + 0.1, 0.12, m * R], 0.13, y.bare(0.8), CREAM, 8)
      logBetween(y.raw, [m * R, 0.12, -R + 0.1], [m * R, 0.12, R - 0.1], 0.125, y.bare(0.75), CREAM, 8)
    } else {
      const c = y.painted ? [look.accent, look.flower] : [y.w(), y.w(0.92)]
      box3(put.wood, [0, 0, m * R], X, UP, Z, [-R - 0.04, R + 0.04], [0, h], [-0.035, 0.035], c[0])
      box3(put.wood, [m * R, 0, 0], X, UP, Z, [-0.034, 0.034], [0, h - 0.003], [-R + 0.035, R - 0.035], c[1])
    }
    for (const q of [-1, 1]) if (form !== 2) face3(y, m, q, R, h)
  }
  if (form !== 2) for (const m of [-1, 1]) y.mark('sit', [m * (R - 0.1), h + 0.03, m * (R - 0.1)], m > 0 ? -2.36 : 0.78)
  // a castle, a pail, a spade, a ball
  y.sub([0.25, 0.12, 0.2], 0.4, () => {
    const s = as(y.put, 'trim', 'earth')
    box3(s, [0, 0, 0], X, UP, Z, [-0.15, 0.15], [0, 0.17], [-0.15, 0.15], dark(S, 0.95), 0)
    for (const a of [-1, 1]) for (const b of [-1, 1]) turned(s, a * 0.16, b * 0.16, [[0.075, 0], [0.06, 0.22], [0, 0.34]], 7, (i) => dark(S, 0.9 + i * 0.08), { foot: true }) // prettier-ignore
    turned(s, 0, 0, [[0.075, 0.16], [0.065, 0.3], [0, 0.42]], 7, (i) => dark(S, 0.9 + i * 0.08), { foot: true }) // prettier-ignore
    stick(y.put.wood, [0, 0.4, 0], [0, 0.56, 0], 0.006, CREAM)
    face(y.put.cloth, [[0, 0.56, 0], [0, 0.47, 0], [0.12, 0.515, 0.01]], look.flower, 0) // prettier-ignore
  })
  turned(put.trim, -0.35, 0.42, [[0.07, 0.1], [0.1, 0.26], [0.085, 0.26], [0, 0.22]], 9, (i) => (i > 2 ? S : look.accent), { foot: true }) // prettier-ignore
  bead(put.trim, [0.45, 0.24, -0.4], 0.13, look.flower, 1, 10)
  if (y.full > 0.45) {
    // a sail over it on two posts
    for (const m of [-1, 1]) {
      post(y, m * (R + 0.02), -R - 0.02, 1.75, 0.04)
      post(y, m * (R + 0.02), R + 0.02, 1.5, 0.04)
    }
    const k = y.n(6, 3)
    sheet(y, k, k, (s, t) => [(R + 0.1) * (1 - 2 * s), 1.77 - 0.25 * t - 0.28 * Math.sin(s * 3.14) * Math.sin(t * 3.14), (R + 0.1) * (2 * t - 1)], (i, j) => weave(y, look.accent, mix(look.trim, WHITE, 0.4), i, j)) // prettier-ignore
  }
  y.solid(0, 0, R, h, R)
  footGrass(y, R + 0.08, 12)
}
/** A corner's seat: a triangle of board. */
function face3(y: Y, m: number, q: number, R: number, h: number) {
  const p = (e: number): V3[] => [[m * (R + 0.04), h + e, q * (R + 0.04)], [m * (R + 0.04), h + e, q * (R - 0.36)], [m * (R - 0.36), h + e, q * (R + 0.04)]] // prettier-ignore
  const [a, b] = [p(0.035), p(0.002)]
  const c = y.w(1.05)
  const flip = m * q > 0
  face(y.put.wood, flip ? a : [...a].reverse(), c, 0.5)
  face(y.put.wood, flip ? [...b].reverse() : b, c, 0.5)
  for (let k = 0; k < 3; k++) {
    const l = [b[k], b[(k + 1) % 3], a[(k + 1) % 3], a[k]]
    face(y.put.wood, flip ? l : l.reverse(), dark(c, 0.9), 0.5)
  }
}
