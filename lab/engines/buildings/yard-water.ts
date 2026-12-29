import { Shape, type V3 } from '../../../src/lib/sculpt'
import { barrel } from './dress'
import { drawnAs } from './mesh'
import {
  as, band, basket, bead, beam, bent, bloom, box3, CREAM, dark, face, footGrass, gable, gableWall, hoop, IRON, lantern, logBetween, mix, pipe, pole, pool, post, rope, ROPE, round, stick, stone, tip, tube, tuft, turned, WATER, WHITE, type Y,
} from './yard-kit' // prettier-ignore

// What holds water in a yard, and what goes on it: wells, fountains, troughs, pumps, bird baths, boats, jetties.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]

/** A bucket on its rope or its foot: staves, two hoops, a handle. */
export function bucket(y: Y, p: V3, k = 1, full = true, c = y.bare(1.1)) {
  const [r, h] = [0.13 * k, 0.26 * k]
  turned(y.put.wood, p[0], p[2], [[r * 0.8, p[1]], [r, p[1] + h], [r * 0.88, p[1] + h], [r * 0.8, p[1] + h * 0.7]], 9, (i) => dark(c, i === 3 ? 0.4 : 1), { foot: true, top: true, surf: 1 }) // prettier-ignore
  for (const t of [0.2, 0.75]) band(y.put.metal, p[0], p[2], [[r * 0.8, p[1] + h * t], [r * (0.83 + t * 0.2) + 0.006, p[1] + h * t], [r * (0.85 + t * 0.2) + 0.006, p[1] + h * (t + 0.1)], [r * 0.8, p[1] + h * (t + 0.1)]], 9, IRON) // prettier-ignore
  if (full) turned(y.put.water, p[0], p[2], [[r * 0.9, p[1] + h * 0.66], [r * 0.9, p[1] + h * 0.84], [0, p[1] + h * 0.841]], 9, mix(WATER, WHITE, 0.2), { foot: true }) // prettier-ignore
  tube(y.put.metal, [-1, -0.7, 0, 0.7, 1].map((t): V3 => [p[0] + t * r * 0.97, p[1] + h * 0.92 + Math.sqrt(1 - t * t) * r * 1.5, p[2]]), 0.007, IRON, 4) // prettier-ignore
}
const drum = (y: Y, x0: number, x1: number, h: number, r: number, z = 0) => {
  pole(y.raw, [x0, h, z], [x1, h, z], r * 0.7, y.bare(0.95), 7)
  // the rope wound on it
  for (let k = 0; k < y.n(6, 3); k++) logBetween(as(y.put, 'trim', 'rope'), [-0.13 + k * 0.045, h, z], [-0.09 + k * 0.045, h, z], r * 0.95, dark(ROPE, 1 - (k % 2) * 0.12), ROPE, 7)
}

export function well(y: Y, form: number, made: string) {
  const { put, look, d } = y
  const r = 0.62
  const h = 0.78
  if (form === 4) {
    // a long pole balanced on a fork: one end the bucket, the other a stone
    round(y, 0.5, 0, 0.5, 2, 0.17)
    pool(y, 0, 0, 0.36, 0.3)
    const px = -1.5
    pole(y.raw, [px, 0, 0], [px, 1.75, 0], 0.1, y.bare(0.9), 7)
    for (const m of [-1, 1]) pole(y.raw, [px, 1.62, m * 0.03], [px, 2.12, m * 0.145], 0.055, y.bare(), 6)
    const [a, b]: V3[] = [[px - 1.35, 1.35, 0], [0, 2.95, 0]] // prettier-ignore
    put.wood.add(pipe([a, [px, 1.96, 0], b], [0.075, 0.062, 0.035], { seg: 6, ends: ['flat', 'flat'], colour: () => y.look.wood, cut: () => CREAM }))
    for (let k = 0; k < 3; k++) hoop(as(put, 'trim', 'rope'), [a[0] + 0.12 + k * 0.05, a[1] + 0.06 + k * 0.022, 0], 0.09, 0.018, ROPE, X, 8)
    stone(y, [a[0] + 0.17, a[1] - 0.14, 0], [0.17, 0.15, 0.14], 0.3)
    rope(y, b, [0, 1.2, 0], 0)
    bucket(y, [0, 0.72, 0], 1.1, false)
    tube(as(put, 'trim', 'rope'), [[0, 1.2, 0], [0, 1.13, 0]], 0.02, ROPE, 5) // prettier-ignore
    y.solid(0, 0, 0.55, 0.6, 0.55)
    y.solid(px, 0, 0.12, 1.8, 0.12)
    footGrass(y, 0.6, 10)
    return
  }
  // what it stands in
  if (made === 'brick') {
    turned(put.brick, 0, 0, [[r + 0.06, 0], [r + 0.06, h], [r - 0.14, h], [r - 0.14, 0.1], [r + 0.06, 0]], 8, y.brick(), { surf: 1, spin: 0.5 }) // prettier-ignore
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      stone(y, [Math.sin(a) * (r - 0.03) * 0.95, h + 0.05, Math.cos(a) * (r - 0.03) * 0.95], [0.29, 0.06, 0.15], a)
    }
  } else if (made === 'wood') {
    for (let i = 0; i < 4; i++) for (const m of [-1, 1]) {
      pole(y.raw, [-r - 0.16, 0.1 + i * 0.2, m * (r - 0.05)], [r + 0.16, 0.1 + i * 0.2, m * (r - 0.05)], 0.1, y.bare(), 6)
      pole(y.raw, [m * (r - 0.05), 0.1 + i * 0.2 + (i < 3 ? 0.09 : 0.05), -r - 0.16], [m * (r - 0.05), 0.1 + i * 0.2 + (i < 3 ? 0.09 : 0.05), r + 0.16], 0.1, y.bare(), 6)
    } // prettier-ignore
  } else if (made === 'clay')
    turned(put.wall, 0, 0, [[r + 0.16, 0], [r + 0.08, 0.3], [r + 0.02, h], [r - 0.05, h + 0.06], [r - 0.13, h], [r - 0.13, 0.1], [r + 0.16, 0]], 14, (i) => dark(y.clay(), 0.82 + (i % 6) * 0.045), { surf: 1 }) // prettier-ignore
  else round(y, r + 0.06, 0, h, 3, 0.2)
  pool(y, 0, 0, r - 0.08, 0.34)
  y.solid(0, 0, r + 0.08, h, r + 0.08)
  const top = h + 1.35
  if (form === 1 || form === 2) {
    const s = form === 1 ? 0.64 : 0.7
    for (const m of [-1, 1]) {
      post(y, m * s, 0, top, 0.062, y.w())
      if (form === 1) for (const q of [-1, 1]) beam(put.wood, [m * s, top - 0.36, 0], [m * s, top - 0.02, q * 0.36], 0.032, 0.032, y.w(0.9))
    }
    if (form === 1) {
      // a roof across, its gables of boards
      y.sub([0, 0, 0], Math.PI / 2, () => {
        gable(y, 0.74, 0.86, top - 0.12, 0.56)
        for (const m of [-1, 1]) gableWall(y.put.wood, [0.74, top - 0.12, 0.56], 0.6, top - 0.06, m * 0.64, 0.02, y.w(0.95))
      })
    } else tip(y, 1, top - 0.02, 0.72, y.cover === 'planks' ? 4 : 10, 0, 0, y.cover, y.cover === 'planks' ? 0.5 : 0)
    drum(y, -s - 0.05, s + 0.12, h + 0.62, 0.08)
    // the crank
    stick(put.metal, [s + 0.1, h + 0.62, 0], [s + 0.16, h + 0.62, 0], 0.016, IRON)
    stick(put.metal, [s + 0.16, h + 0.63, 0], [s + 0.16, h + 0.4, 0.12], 0.016, IRON)
    stick(y.raw, [s + 0.15, h + 0.41, 0.12], [s + 0.32, h + 0.41, 0.12], 0.024, y.bare(1.2))
    rope(y, [0, h + 0.58, 0.05], [0, h + 0.33, 0.05], 0)
    bucket(y, [0, h - 0.08, 0.05], 1, false)
    if (y.full > 0.45) bucket(y, [0.62, 0, 0.72], 1.05, true)
  } else {
    // two leaning beams and a wheel
    for (const m of [-1, 1]) for (const q of [-1, 1]) pole(y.raw, [m * 0.62, 0, q * 0.5], [m * 0.52, top + 0.12, -q * 0.05], 0.05, y.bare(), 6)
    pole(y.raw, [-0.72, top, 0], [0.72, top, 0], 0.055, y.bare(1.05), 7)
    stick(put.metal, [0, top, 0], [0, top - 0.16, 0], 0.012, IRON)
    hoop(put.metal, [0, top - 0.27, 0], 0.11, 0.022, IRON, X, 12, 4)
    logBetween(put.metal, [-0.02, top - 0.27, 0], [0.02, top - 0.27, 0], 0.1, dark(IRON, 1.6), IRON, 10)
    rope(y, [0, top - 0.27, 0.12], [0, h + 0.3, 0.12], 0)
    rope(y, [0, top - 0.27, -0.12], [0, h - 0.02, -0.5], 0.03)
    bucket(y, [0, h - 0.08, 0.12], 1, false)
    if (y.full > 0.4) for (const [a, k] of [[0.9, 1], [1.45, 0.8]]) jar(y, [Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05], 0.5 * k, k === 1 ? look.wall : look.roof) // prettier-ignore
  }
  if (made === 'stone' && y.full > 0.3) footGrass(y, r + 0.12, 14)
  if (y.full > 0.6 && d.yes(0.6)) tuft(y, [-0.72, 0, 0.3], 0.3, 0.2, 7, 0.4, 0.04)
}
/** A clay jar with two ears. */
export function jar(y: Y, p: V3, h: number, c: V3) {
  const r = h * 0.36
  turned(y.put.wall, p[0], p[2], [[r * 0.55, p[1]], [r * 0.95, p[1] + h * 0.35], [r, p[1] + h * 0.55], [r * 0.5, p[1] + h * 0.84], [r * 0.45, p[1] + h * 0.92], [r * 0.62, p[1] + h], [r * 0.4, p[1] + h * 0.96]], 10, (i) => dark(c, [0.75, 0.95, 1.05, 1, 0.9, 1.15, 0.3][i]), { foot: true, top: true, surf: 0.6 }) // prettier-ignore
  for (const m of [-1, 1]) tube(y.put.wall, [[p[0] + m * r * 0.42, p[1] + h * 0.92, p[2]], [p[0] + m * r * 0.95, p[1] + h * 0.86, p[2]], [p[0] + m * r * 0.8, p[1] + h * 0.68, p[2]]], 0.02 * (h / 0.5), dark(c, 0.95), 4) // prettier-ignore
}

/** Water falling in a thread. */
const jet = (y: Y, a: V3, b: V3, up = 0.12, r = 0.012) => {
  const pts = bent(a, [(a[0] * 2 + b[0]) / 3 + (b[0] - a[0]) * 0.35, a[1] + up, (a[2] * 2 + b[2]) / 3 + (b[2] - a[2]) * 0.35], b, y.n(6, 3))
  y.put.water.add(pipe(pts, pts.map((_, i) => r * (1 + i * 0.12)), { seg: 4, ends: ['flat', 'flat'], colour: () => [0.6, 0.8, 0.82], cut: () => [0.6, 0.8, 0.82] })) // prettier-ignore
}
export function fountain(y: Y, form: number) {
  const { put, look } = y
  const s = put.stone
  const c = mix(look.stone, WHITE, 0.12)
  if (form === 2) {
    // against a wall: a tall stone, a face for the spout, a half round basin
    box3(s, [0, 0, -0.32], X, UP, Z, [-0.75, 0.75], [0, 1.45], [-0.14, 0.14], c, 1)
    box3(s, [0, 0, -0.32], X, UP, Z, [-0.86, 0.86], [1.43, 1.55], [-0.2, 0.2], dark(c, 1.08), 1)
    box3(s, [0, 0, -0.32], X, UP, Z, [-0.86, 0.86], [0, 0.2], [-0.18, 0.2], dark(c, 0.92), 1)
    turned(s, 0, -0.32, [[0.42, 1.5], [0.4, 1.66], [0.22, 1.86], [0, 1.92]], 10, c, { foot: true, surf: 1 }) // prettier-ignore
    logBetween(s, [0, 1.06, -0.2], [0, 1.06, -0.13], 0.2, dark(c, 0.9), dark(c, 1.05), 12)
    bead(s, [0, 1.07, -0.12], 0.1, dark(c, 1.02), 1.1, 8)
    stick(put.metal, [0, 1.02, -0.1], [0, 1.0, 0.06], 0.02, [0.45, 0.28, 0.08])
    turned(s, 0, 0.12, [[0.66, 0], [0.78, 0.46], [0.86, 0.5], [0.86, 0.58], [0.72, 0.58], [0.66, 0.4]], 14, (i) => dark(c, [0.8, 0.95, 1.05, 1.1, 1, 0.5][i]), { foot: true, top: true, surf: 1 }) // prettier-ignore
    pool(y, 0, 0.12, 0.71, 0.53)
    jet(y, [0, 1.0, 0.05], [0, 0.52, 0.3], 0.02, 0.018)
    y.solid(0, -0.1, 0.86, 1.5, 0.9)
    if (y.full > 0.4) for (const m of [-1, 1]) potted(y, [m * 1.05, 0, -0.1])
    y.mark('sit', [0.6, 0.58, 0.7], 0.7)
    return
  }
  if (form === 4) {
    // a spring between boulders
    const d = y.d
    for (let k = 0; k < 7; k++) {
      const a = 2.2 + (k / 6) * 3.9
      const h = 0.2 + (k > 1 && k < 5 ? 0.22 : 0) + d.in(0, 0.1)
      stone(y, [Math.sin(a) * 0.72, h * 0.8, Math.cos(a) * 0.72], [0.34, h, 0.27], a + d.in(-0.3, 0.3), y.st(), s, 0.11)
    }
    stone(y, [0, 0.85, -0.7], [0.36, 0.26, 0.28], 0.2, y.st(1.05), s, 0.1)
    for (const a of [-0.9, -0.35, 0.3, 0.95]) stone(y, [Math.sin(a) * 0.82, 0.1, Math.cos(a) * 0.82], [0.25, 0.12, 0.17], a, y.st(), s, 0.06)
    pool(y, 0, 0, 0.78, 0.16)
    box3(put.water, [0, 0, 0], X, UP, Z, [-0.14, 0.14], [0.1, 0.92], [-0.43, -0.38], [0.52, 0.74, 0.77], 0)
    y.solid(0, 0, 0.95, 0.5, 0.95)
    for (const a of [1.6, 2.4, 3.9, 4.7]) tuft(y, [Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05], 0.34, 0.22, 7, 0.55, 0.03)
    footGrass(y, 1.05, 14)
    return
  }
  // (round, or with eight or six sides)
  const n = form === 3 ? 8 : y.d.pick([18, 18, 8, 6])
  const R = form === 3 ? 1.35 : 1.25
  const spin = n < 9 ? 0.5 : 0
  turned(s, 0, 0, [[R + 0.1, 0], [R + 0.1, 0.1], [R, 0.14], [R, 0.4], [R + 0.08, 0.44], [R + 0.08, 0.54], [R - 0.16, 0.54], [R - 0.16, 0.12], [0, 0.12]], n, (i) => dark(c, [0.8, 0.95, 0.88, 0.95, 1.05, 1.1, 1.05, 0.5, 0.45][i]), { foot: true, surf: 1, spin }) // prettier-ignore
  pool(y, 0, 0, R - 0.13, 0.42, n)
  y.solid(0, 0, R + 0.08, 0.54, R + 0.08)
  for (let k = 0; k < 4; k++) y.mark('sit', [Math.sin(k * 1.571 + 0.785) * R, 0.54, Math.cos(k * 1.571 + 0.785) * R], k * 1.571 + 0.785)
  if (form === 1) {
    turned(s, 0, 0, [[0.26, 0.1], [0.22, 0.5], [0.12, 0.62], [0.1, 0.9], [0.18, 1.0], [0.6, 1.14], [0.64, 1.22], [0.56, 1.22], [0.2, 1.1]], 14, (i) => dark(c, 0.82 + (i % 7) * 0.05), { surf: 1, foot: true, top: true }) // prettier-ignore
    pool(y, 0, 0, 0.55, 1.19, 14)
    turned(s, 0, 0, [[0.1, 1.08], [0.07, 1.4], [0.12, 1.5], [0.32, 1.6], [0.34, 1.66], [0.28, 1.66], [0.1, 1.58]], 12, (i) => dark(c, 0.85 + (i % 5) * 0.05), { surf: 1, foot: true, top: true }) // prettier-ignore
    pool(y, 0, 0, 0.27, 1.64, 10)
    turned(s, 0, 0, [[0.06, 1.58], [0.05, 1.74], [0.1, 1.82], [0.06, 1.92], [0, 1.98]], 8, c, { surf: 1, foot: true }) // prettier-ignore
    for (let k = 0; k < y.n(8, 4); k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2
      const o = (q: number, h: number): V3 => [Math.sin(a) * q, h, Math.cos(a) * q]
      jet(y, o(0.55, 1.23), o(0.85, 0.41), 0.04)
      if (k % 2) jet(y, o(0.29, 1.66), o(0.44, 1.18), 0.03, 0.009)
    }
  } else {
    turned(s, 0, 0, [[0.36, 0.1], [0.36, 0.6], [0.44, 0.66], [0.44, 0.74], [0.17, 0.78], [0.13, 1.35], [0.2, 1.42]], 8, (i) => dark(c, [0.8, 1, 1.1, 1.05, 0.9, 1, 1.1][i]), { surf: 1, foot: true, top: true, spin: 0.5 }) // prettier-ignore
    turned(s, 0, 0, [[0.1, 1.4], [0.09, 1.48], [0.24, 1.72], [0.26, 1.84], [0.2, 1.92], [0.27, 1.98], [0.1, 1.96]], 12, (i) => dark(c, 0.88 + (i % 5) * 0.05), { surf: 1, foot: true, top: true }) // prettier-ignore
    if (y.full > 0.3) for (let k = 0; k < y.n(5); k++) bloom(y, [Math.sin(k * 1.3) * 0.1, 1.94, Math.cos(k * 1.3) * 0.1], 0.22, look.flower)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2
      const o = (q: number, h: number): V3 => [Math.sin(a) * q, h, Math.cos(a) * q]
      stick(put.metal, o(0.12, 0.95), o(0.24, 0.95), 0.018, [0.45, 0.28, 0.08])
      jet(y, o(0.24, 0.95), o(0.85, 0.41), 0.1, 0.014)
    }
  }
}
/** A pot of flowers, of this yard's clay. */
export function potted(y: Y, p: V3, k = 1, tall = 0.26) {
  const c: V3 = mix([0.5, 0.2, 0.1], y.look.accent, y.painted ? 0.65 : 0.1)
  turned(as(y.put, 'trim', 'clay'), p[0], p[2], [[0.12 * k, p[1]], [0.18 * k, p[1] + 0.27 * k], [0.21 * k, p[1] + 0.28 * k], [0.21 * k, p[1] + 0.34 * k], [0.17 * k, p[1] + 0.33 * k], [0, p[1] + 0.32 * k]], 8, (i) => (i > 3 ? [0.06, 0.036, 0.02] : dark(c, [0.8, 0.95, 0.9, 1.12][i])), { foot: true }) // prettier-ignore
  const h = p[1] + 0.32 * k
  tuft(y, [p[0], h, p[2]], 0.2 * k, 0.2 * k, 7, 0.45, 0.035)
  for (let i = 0; i < y.n(5, 2); i++)
    bloom(y, [p[0] + y.d.in(-0.09, 0.09) * k, h, p[2] + y.d.in(-0.09, 0.09) * k], tall * k * y.d.in(0.75, 1.2), i % 3 ? y.look.flower : mix(y.look.flower, WHITE, 0.6), 0.058)
}

export function trough(y: Y, form: number, made: string) {
  const { put, look } = y
  const L = 0.95
  if (form === 2) {
    // half a trunk, hollowed
    const c = y.bare(0.8)
    const n = 7
    const s = put.wood
    const arc = (r: number, x: number, k: number): V3 => {
      const a = Math.PI + (k / n) * Math.PI
      return [x, 0.5 + Math.sin(a) * r, Math.cos(a) * r]
    }
    for (let k = 0; k < n; k++) {
      face(s, [arc(0.3, -L, k), arc(0.3, -L, k + 1), arc(0.3, L, k + 1), arc(0.3, L, k)].reverse(), dark(c, 0.8 + (k % 2) * 0.12), 1)
      face(s, [arc(0.22, L - 0.12, k), arc(0.22, L - 0.12, k + 1), arc(0.22, 0.12 - L, k + 1), arc(0.22, 0.12 - L, k)].reverse(), dark(CREAM, 0.42), 0.5)
      for (const m of [-1, 1]) {
        const [x, i] = [m * L, m * (L - 0.12)]
        const f = (p: V3[], q: V3, k2 = 1) => face(s, m > 0 ? [...p].reverse() : p, dark(q, k2), 0.3)
        f([[x, 0.5, 0], arc(0.3, x, k + 1), arc(0.3, x, k)].reverse() as V3[], CREAM, 0.8 + (k % 2) * 0.05)
        f([[i, 0.5, 0], arc(0.22, i, k), arc(0.22, i, k + 1)].reverse() as V3[], CREAM, 0.4)
      }
    }
    for (const z of [-1, 1]) face(s, z > 0 ? [[-L, 0.5, 0.3], [L, 0.5, 0.3], [L - 0.12, 0.5, 0.22], [0.12 - L, 0.5, 0.22]] : [[L, 0.5, -0.3], [-L, 0.5, -0.3], [0.12 - L, 0.5, -0.22], [L - 0.12, 0.5, -0.22]], dark(CREAM, 0.85), 0.3) // prettier-ignore
    for (const m of [-1, 1]) for (const q of [-1, 1]) { const l: V3[] = [[m * L, 0.5, 0], [m * (L - 0.12), 0.5, 0], [m * (L - 0.12), 0.5, q * 0.22], [m * L, 0.5, q * 0.3]]; face(s, m * q > 0 ? l : l.reverse(), dark(CREAM, 0.85), 0.3) } // prettier-ignore
    box3(put.water, [0, 0, 0], X, UP, Z, [0.13 - L, L - 0.13], [0.32, 0.43], [-0.2, 0.2], mix(WATER, WHITE, 0.25), 0)
    for (const x of [-0.6, 0.6]) for (const q of [-1, 1]) pole(y.raw, [x, 0, q * 0.34], [x, 0.42, q * -0.12], 0.045, y.bare(), 5)
  } else if (form === 4) {
    // a tin tub
    const c: V3 = [0.42, 0.45, 0.47]
    const s = new Shape()
    turned(s, 0, 0, [[0.36, 0], [0.42, 0.42], [0.45, 0.44], [0.42, 0.46], [0.4, 0.42], [0.36, 0.2]], 16, (i) => dark(c, [0.7, 0.95, 1.15, 1.15, 0.8, 0.5][i]), { foot: true, top: true }) // prettier-ignore
    band(s, 0, 0, [[0.38, 0.2], [0.405, 0.22], [0.38, 0.24]], 16, dark(c, 1.1)) // prettier-ignore
    const w = new Shape()
    turned(w, 0, 0, [[0.385, 0.33], [0.385, 0.38], [0, 0.381]], 16, mix(WATER, WHITE, 0.25), { foot: true }) // prettier-ignore
    put.metal.add(s.place([0, 0, 0], [0, 0, 0], [2, 1, 1]))
    put.water.add(w.place([0, 0, 0], [0, 0, 0], [2, 1, 1]))
  } else {
    // four thick sides
    const [s, c] = form === 3 || made === 'wood' ? [put.wood, y.w()] : made === 'brick' ? [put.brick, y.brick()] : made === 'clay' ? [put.wall, y.clay()] : [put.stone, look.stone]
    const t = form === 3 || made === 'wood' ? 0.05 : 0.13
    const [y0, y1] = form === 3 ? [0.28, 0.66] : [0, 0.52]
    box3(s, [0, 0, 0], X, UP, Z, [-L + 0.01, L - 0.01], [y0, y0 + 0.1], [-0.29, 0.29], dark(c, 0.8), 1)
    for (const m of [-1, 1]) {
      box3(s, [0, 0, m * (0.3 - t / 2)], X, UP, Z, [-L, L], [y0 + 0.002, y1], [-t / 2, t / 2], dark(c, 1), 1)
      box3(s, [m * (L - t / 2 - 0.004), 0, 0], X, UP, Z, [-t / 2, t / 2], [y0 + 0.004, y1 - 0.004], [-0.3 + t - 0.01, 0.3 - t + 0.01], dark(c, 0.94), 1)
    }
    box3(put.water, [0, 0, 0], X, UP, Z, [-L + t - 0.01, L - t + 0.01], [y1 - 0.2, y1 - 0.08], [-0.3 + t - 0.01, 0.3 - t + 0.01], mix(WATER, WHITE, 0.25), 0)
    if (form === 3)
      for (const x of [-0.68, 0.68]) {
        for (const q of [-1, 1]) beam(put.wood, [x, 0, q * 0.36], [x, 0.7, q * 0.3], 0.04, 0.04, y.w(0.9))
        beam(put.wood, [x, 0.25, -0.38], [x, 0.25, 0.38], 0.04, 0.045, y.w(0.9))
      }
    else if (made !== 'wood') for (const m of [-1, 1]) for (const x of y.n(4) > 2 ? [-0.68, -0.23, 0.23, 0.68] : [-0.45, 0.45]) stone(y, [x, y1 + 0.02, m * (0.3 - t / 2)], [y.n(4) > 2 ? 0.225 : 0.45, 0.045, t * 0.62], 0) // prettier-ignore
  }
  y.solid(0, 0, L, 0.55, 0.36)
  if (y.full > 0.5 && form !== 4) {
    // a tap that fills it
    const c: V3 = [0.4, 0.25, 0.08]
    beam(y.raw, [L + 0.14, 0, 0], [L + 0.14, 0.95, 0], 0.045, 0.045, y.bare(0.9))
    tube(put.metal, [[L + 0.09, 0.02, 0], [L + 0.09, 0.84, 0], [L - 0.02, 0.88, 0], [L - 0.16, 0.86, 0], [L - 0.18, 0.76, 0]], 0.018, c, 5) // prettier-ignore
    stick(put.metal, [L - 0.02, 0.88, 0], [L - 0.02, 0.95, 0], 0.01, c)
    stick(put.metal, [L - 0.02, 0.95, -0.05], [L - 0.02, 0.95, 0.05], 0.013, [0.5, 0.06, 0.04])
    jet(y, [L - 0.18, 0.77, 0], [L - 0.2, form === 3 ? 0.57 : 0.42, 0], 0, 0.01)
  }
  footGrass(y, L * 1.02, 14, 0.4)
}

export function pump(y: Y, form: number) {
  const { put, look } = y
  if (form === 3) {
    // a tap on a pillar, over a basin
    const brick = y.painted
    box3(brick ? put.brick : put.stone, [0, 0, -0.18], X, UP, Z, [-0.2, 0.2], [0, 0.98], [-0.17, 0.17], brick ? y.brick() : look.stone, 1)
    stone(y, [0, 1.02, -0.18], [0.27, 0.06, 0.24])
    const c: V3 = [0.5, 0.31, 0.09]
    tube(put.metal, [[0, 0.72, -0.03], [0, 0.72, 0.12], [0, 0.68, 0.19], [0, 0.61, 0.2]], 0.022, c, 6) // prettier-ignore
    stick(put.metal, [0, 0.72, 0.06], [0, 0.81, 0.06], 0.011, c)
    logBetween(put.metal, [0, 0.803, 0.06], [0, 0.823, 0.06], 0.05, look.accent, look.accent, 8)
    round(y, 0.36, 0, 0.26, 1, 0.12, 0, 0.3)
    pool(y, 0, 0.3, 0.27, 0.16, 10)
    if (y.full > 0.5) potted(y, [0, 1.07, -0.18], 0.7, 0.2)
    if (y.full > 0.3) bucket(y, [0.52, 0, 0.1])
    y.solid(0, 0, 0.36, 1.05, 0.6)
    return
  }
  // a base, a body, a handle on its fork, a spout with a bucket under it
  const c = y.painted ? look.accent : form === 2 ? y.bare() : dark([0.05, 0.12, 0.09], 1)
  stone(y, [0, 0.07, 0], [0.5, 0.075, 0.42])
  if (form === 2) {
    turned(put.wood, 0, -0.1, [[0.13, 0.12], [0.115, 1.3]], 8, c, { foot: true, top: true, surf: 1 }) // prettier-ignore
    band(put.metal, 0, -0.1, [[0.12, 0.3], [0.14, 0.3], [0.14, 0.35], [0.12, 0.35]], 8, IRON) // prettier-ignore
    band(put.metal, 0, -0.1, [[0.108, 1.1], [0.13, 1.1], [0.13, 1.15], [0.108, 1.15]], 8, IRON) // prettier-ignore
    turned(put.wood, 0, -0.1, [[0.17, 1.29], [0.17, 1.34], [0, 1.44]], 8, dark(c, 0.85), { foot: true }) // prettier-ignore
    pole(put.wood, [0, 0.78, 0], [0, 0.7, 0.3], 0.045, c, 6)
    beam(put.wood, [0, 1.12, -0.18], [0, 1.24, -0.32], 0.03, 0.03, c)
    put.wood.add(pipe([[0, 1.34, -0.1], [0, 1.26, -0.34], [0, 0.72, -0.62]], [0.024, 0.026, 0.024], { seg: 6, ends: ['flat', 'flat'], colour: () => dark(c, 1.15) })) // prettier-ignore
  } else {
    turned(put.metal, 0, -0.1, [[0.17, 0.13], [0.17, 0.17], [0.075, 0.22], [0.07, 0.7], [0.12, 0.74], [0.125, 1.02], [0.15, 1.04], [0.15, 1.08], [0.08, 1.15], [0.03, 1.2]], 10, (i) => dark(c, 0.8 + (i % 3) * 0.14), { foot: true, top: true }) // prettier-ignore
    tube(put.metal, [[0, 0.9, 0], [0, 0.9, 0.18], [0, 0.85, 0.26], [0, 0.76, 0.27]], 0.035, dark(c, 1.05), 7) // prettier-ignore
    stick(put.metal, [0, 1.12, -0.1], [0, 1.34, -0.1], 0.013, IRON)
    stick(put.metal, [0, 1.05, -0.2], [0, 1.28, -0.27], 0.02, c)
    put.metal.add(pipe([[0, 1.33, -0.08], [0, 1.27, -0.28], [0, 1.0, -0.55], [0, 0.72, -0.6]], [0.018, 0.024, 0.02, 0.026], { seg: 6, ends: ['flat', 'flat'], colour: () => dark(c, 1.1), cut: () => c })) // prettier-ignore
  }
  bucket(y, [0, 0.145, 0.27], 1.05, true)
  y.solid(0, 0, 0.45, 1.2, 0.4)
  if (y.full > 0.6) barrel(y, [0.72, 0, -0.1], 0.85)
  footGrass(y, 0.6, 10)
}

export function bath(y: Y, form: number, bird: (p: V3, turn: number) => void) {
  const { put, look, d } = y
  const c = mix(look.stone, WHITE, 0.1)
  let h = 0.82
  if (form === 2) {
    // on a stump
    h = 0.62
    put.wood.add(pipe([[0, 0, 0], [0, 0.12, 0], [0, h - 0.02, 0]], [0.3, 0.22, 0.2], { seg: 9, ends: ['open', 'flat'], foot: 0, ring: (i, a) => 1 + (i === 0 ? 0.22 * Math.sin(a * 5) : 0.03 * Math.sin(a * 4)), colour: () => dark(look.wood, 0.75), cut: (k) => mix(CREAM, look.wood, k * 0.5) })) // prettier-ignore
    turned(put.wall, 0, 0, [[0.22, h - 0.03], [0.36, h + 0.05], [0.38, h + 0.1], [0.34, h + 0.1], [0.26, h + 0.04]], 12, (i) => dark(look.roof, [0.7, 0.95, 1.15, 1.1, 0.7][i]), { foot: true, top: true, surf: 0.5 }) // prettier-ignore
    pool(y, 0, 0, 0.32, h + 0.075, 12)
  } else if (form === 3) {
    // hung on three chains from a hook
    h = 1.02
    pole(put.wood, [-0.5, 0, 0], [-0.5, 1.95, 0], 0.045, y.w(), 7)
    beam(put.wood, [-0.58, 1.85, 0], [0.12, 1.85, 0], 0.03, 0.035, y.w())
    beam(put.wood, [-0.48, 1.5, 0], [-0.16, 1.84, 0], 0.024, 0.024, y.w(0.9))
    for (let k = 0; k < 3; k++) stick(put.metal, [0, 1.82, 0], [Math.sin(k * 2.094) * 0.33, h + 0.09, Math.cos(k * 2.094) * 0.33], 0.005, IRON)
    turned(put.wall, 0, 0, [[0.12, h - 0.06], [0.32, h + 0.02], [0.36, h + 0.1], [0.32, h + 0.1], [0.24, h + 0.02]], 12, (i) => dark(look.accent, [0.7, 0.95, 1.2, 1.1, 0.7][i]), { foot: true, top: true, surf: 0.4 }) // prettier-ignore
    pool(y, 0, 0, 0.3, h + 0.07, 12)
    y.solid(-0.5, 0, 0.06, 1.9, 0.06)
  } else {
    turned(put.stone, 0, 0, [[0.25, 0], [0.25, 0.08], [0.18, 0.12], [0.1, 0.2], [0.085, 0.42], [0.12, 0.58], [0.1, 0.66], [0.2, 0.74], [0.4, h], [0.43, h + 0.07], [0.38, h + 0.075], [0.28, h + 0.02]], 14, (i) => dark(c, [0.8, 1, 1.05, 0.85, 0.95, 1.05, 0.85, 0.85, 1, 1.12, 1.1, 0.7][i]), { foot: true, top: true, surf: 1 }) // prettier-ignore
    pool(y, 0, 0, 0.36, h + 0.05, 14)
    y.solid(0, 0, 0.25, h, 0.25)
  }
  // (on the rim, wherever its sides fall)
  const [q, up] = form === 1 ? [0.402, 0.068] : form === 2 ? [0.355, 0.094] : [0.335, 0.094]
  const rim = (a: number): V3 => [Math.sin(a) * q * (form === 1 ? 1 : 0.98), h + up, Math.cos(a) * q * (form === 1 ? 1 : 0.98)]
  if (y.full > 0.2) bird(rim(0.8), d.in(0, 3))
  if (y.full > 0.75) bird(rim(-1.35), d.in(1, 4))
  footGrass(y, 0.32, 10)
}

// ───────────────────────────── on the water ─────────────────────────────

/** A hull: `w(t)` half its width and `k(t)` its keel's height along it (0 the stern, 1 the bow); open above. */
function hull(y: Y, L: number, w: (t: number) => number, keel: (t: number) => number, top: (t: number) => number, c: V3, band: V3, stern: boolean) {
  const n = y.n(9, 5)
  const s = put2(y)
  const inn = 0.035
  const rib = (t: number, k: number): V3[] => {
    const [x, z] = [w(t), (t - 0.5) * L]
    const [lo, hi] = [keel(t), top(t)]
    const q = Math.max(0.004, x - k)
    const e = k ? 0.03 : 0
    return [[0, lo + e, z], [q * 0.62, lo + (hi - lo) * 0.16 + e, z], [q * 0.92, lo + (hi - lo) * 0.55, z], [q, hi - (hi - lo) * 0.16, z], [q, hi, z]] // prettier-ignore
  }
  const flip = (p: V3): V3 => [-p[0], p[1], p[2]]
  for (let i = 0; i < n; i++) {
    const [a, b] = [rib(i / n, 0), rib((i + 1) / n, 0)]
    const [e, f] = [rib(i / n, inn), rib((i + 1) / n, inn)]
    for (let k = 0; k < 4; k++) {
      const q = k === 3 ? band : dark(c, 0.86 + k * 0.07)
      face(s, [a[k], a[k + 1], b[k + 1], b[k]], q, 0.5)
      face(s, [flip(b[k]), flip(b[k + 1]), flip(a[k + 1]), flip(a[k])], q, 0.5)
      face(s, [f[k], f[k + 1], e[k + 1], e[k]], dark(y.look.wood, 0.7 + k * 0.08), 0.8)
      face(s, [flip(e[k]), flip(e[k + 1]), flip(f[k + 1]), flip(f[k])], dark(y.look.wood, 0.7 + k * 0.08), 0.8)
    }
    // the rim
    const g = (p: V3, o: number, h: number): V3 => [p[0] + o, p[1] + h, p[2]]
    for (const m of [1, -1]) {
      const r = (l: V3[]) => (m > 0 ? l : l.map(flip).reverse())
      face(s, r([g(a[4], 0.03, 0.02), g(b[4], 0.03, 0.02), g(f[4], -0.01, 0.02), g(e[4], -0.01, 0.02)].reverse()), y.look.wood, 0.6)
      face(s, r([g(a[4], 0.03, -0.03), g(b[4], 0.03, -0.03), g(b[4], 0.03, 0.02), g(a[4], 0.03, 0.02)].reverse()), dark(y.look.wood, 0.85), 0.6)
      face(s, r([g(a[4], 0, -0.03), g(b[4], 0, -0.03), g(b[4], 0.03, -0.03), g(a[4], 0.03, -0.03)].reverse()), dark(y.look.wood, 0.7), 0.6)
      face(s, r([g(e[4], -0.01, 0.02), g(f[4], -0.01, 0.02), g(f[4], 0, 0), g(e[4], 0, 0)].reverse()), dark(y.look.wood, 0.8), 0.6)
    }
  }
  if (stern) {
    const a = rib(0, 0)
    const z = a[0][2]
    const pts = [...a, ...[...a].reverse().map(flip)].filter((_, k) => k !== 9)
    face(s, pts.map((p): V3 => [p[0], p[1], z - 0.002]).reverse(), dark(c, 0.9), 0.5) // prettier-ignore
    face(s, pts.map((p): V3 => [p[0], p[1], z + 0.002]), dark(y.look.wood, 0.75), 0.6) // prettier-ignore
  }
}
/** (seen from both sides: a boat is a shell) */
const put2 = (y: Y) => y.put.cloth
export function boat(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.accent : look.wood
  const band = y.painted ? mix(look.trim, WHITE, 0.3) : dark(look.wood, 1.3)
  const row = (L: number, W: number, H: number) => {
    const w = (t: number) => W * (t < 0.55 ? 0.72 + 0.28 * Math.sin((t / 0.55) * 1.571) : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2.2)))
    const keel = (t: number) => (t > 0.8 ? (t - 0.8) ** 2 * 5.5 * H : 0)
    const top = (t: number) => H * (1 + 0.28 * (t - 0.4) ** 2 * 3)
    hull(y, L, w, keel, top, c, band, true)
    for (const t of [0.12, 0.42, 0.7]) box3(y.raw, [0, 0, (t - 0.5) * L], X, UP, Z, [-w(t) + 0.02, w(t) - 0.02], [H * 0.62, H * 0.62 + 0.035], [-0.12, 0.12], y.bare(1.15))
    return { w, top }
  }
  const oar = (a: V3, b: V3) => {
    pole(y.raw, a, b, 0.022, y.bare(1.3), 5)
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map((v) => v / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) as V3
    beam(y.put.wood, [b[0] - t[0] * 0.06, b[1] - t[1] * 0.06, b[2] - t[2] * 0.06], [b[0] + t[0] * 0.42, b[1] + t[1] * 0.42, b[2] + t[2] * 0.42], 0.065, 0.014, look.accent)
  }
  if (form === 2) {
    // out of the water, upside down on two trestles, its oars against it
    y.sub([0, 1.12, 0], 0, () => row(2.7, 0.62, 0.46))
    for (const [k, s] of Object.entries(y.put)) if (['cloth', 'wood'].includes(drawnAs(k))) s.warp((a, b, e) => [-a, 1.12 - (b - 1.12), e])
    for (const z of [-0.75, 0.6]) {
      beam(y.raw, [-0.66, 0.62, z], [0.66, 0.62, z], 0.045, 0.05, y.bare(0.85))
      for (const m of [-1, 1]) for (const q of [-1, 1]) beam(y.raw, [m * 0.5, 0, z + q * 0.2], [m * 0.5, 0.62, z + q * 0.03], 0.035, 0.035, y.bare(0.9))
    }
    oar([0.8, 0.02, -0.7], [0.56, 0.95, 0.35])
    if (y.full > 0.4) {
      turned(put.trim, -0.95, 0.5, [[0.09, 0], [0.09, 0.2], [0.08, 0.2], [0.08, 0.17]], 8, look.accent, { foot: true, top: true }) // prettier-ignore
      stick(put.wood, [-0.97, 0.12, 0.5], [-0.9, 0.34, 0.5], 0.01, CREAM)
    }
    y.solid(0, 0, 0.66, 1.15, 1.3)
    footGrass(y, 0.8, 14, 1.2)
    return
  }
  if (form === 4) {
    // a canoe, both ends alike and high
    const w = (t: number) => 0.4 * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.3))
    const L = 3.6
    hull(
      y,
      L,
      w,
      (t) => 0.32 * Math.abs(t * 2 - 1) ** 5,
      (t) => 0.34 + 0.26 * Math.abs(t * 2 - 1) ** 4,
      c,
      band,
      false,
    )
    for (const t of [0.28, 0.72]) box3(y.raw, [0, 0, (t - 0.5) * L], X, UP, Z, [-w(t) + 0.02, w(t) - 0.02], [0.24, 0.27], [-0.09, 0.09], y.bare(1.2))
    oar([0.12, 0.275, -1.0], [-0.08, 0.29, 0.6])
    y.solid(0, 0, 0.4, 0.4, L / 2)
    y.mark('sit', [0, 0.27, -0.22 * L], 0)
    return
  }
  const long = form === 3 ? 3.4 : 2.9
  const { w, top } = row(long, form === 3 ? 0.72 : 0.64, form === 3 ? 0.55 : 0.46)
  const H = form === 3 ? 0.55 : 0.46
  y.mark('sit', [0, H * 0.62 + 0.035, -0.08 * long], Math.PI)
  y.mark('sit', [0, H * 0.62 + 0.035, -0.38 * long], 0)
  y.solid(0, 0, form === 3 ? 0.72 : 0.64, H, long / 2)
  if (form === 3) {
    // one mast, a sail, a little flag
    const z = 0.18 * long
    pole(y.raw, [0, 0.03, z], [0, 3.1, z], 0.045, y.bare(1.15), 7)
    pole(y.raw, [0, 0.95, z], [0, 0.88, z - 1.75], 0.028, y.bare(1.1), 6)
    const a: V3 = [0, 2.95, z - 0.05]
    const n = y.n(6, 3)
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [i / n, (i + 1) / n]
      const at2 = (t: number, q: number): V3 => {
        const back = 1.68 * (1 - t)
        return [0.2 * Math.sin(q * 3.14) * (1 - t) * Math.sin(0.4 + t * 2), 0.97 - 0.06 * q * (1 - t) + (a[1] - 0.97) * t, z - 0.05 - back * q]
      }
      const m = 3
      for (let j = 0; j < m; j++) face(put.cloth, [at2(t0, j / m), at2(t0, (j + 1) / m), at2(t1, (j + 1) / m), at2(t1, j / m)], y.cloth === 'plain' || i % 2 ? [0.86, 0.8, 0.66] : look.accent, 0) // prettier-ignore
    }
    face(put.cloth, [[0, 3.1, z], [0, 2.95, z], [0.05, 3.02, z - 0.36]], look.flower, 0) // prettier-ignore
    stick(as(put, 'trim', 'rope'), a, [0, top(1) + 0.02, long * 0.48], 0.007, ROPE)
    for (const m of [-1, 1]) stick(as(put, 'trim', 'rope'), [0, 2.7, z], [m * (w(0.6) - 0.01), top(0.6), z - 0.25], 0.006, ROPE)
    if (y.full > 0.4) basket(y, [0.2, H * 0.62 + 0.03, -0.38 * long], 0.13, 0.16, 'bread')
  } else {
    for (const m of [-1, 1]) {
      hoop(put.metal, [m * 0.655, H + 0.066, 0.127], 0.034, 0.013, IRON, X, 7)
      oar([m * 0.18, H + 0.14, -0.12], [m * 1.22, H - 0.02, 0.42])
    }
    if (y.full > 0.5) {
      const z = 0.3 * long
      for (let k = 0; k < 3; k++) hoop(as(put, 'trim', 'rope'), [0, 0.065 + k * 0.03, z], 0.13 - k * 0.012, 0.02, dark(ROPE, 1 - k * 0.06), UP, 9)
    }
    if (d.yes(0.4) && y.full > 0.3) lantern(y, [0, top(0.95) + 0.36, long * 0.46])
    if (put.metal.count && y.marks.some((m) => m.kind === 'light')) tube(put.metal, [[0, top(1) - 0.02, long * 0.5], [0, top(1) + 0.42, long * 0.5], [0, top(0.95) + 0.36, long * 0.46]], 0.012, IRON, 4) // prettier-ignore
  }
}

export function jetty(y: Y, form: number) {
  const { put, look, d } = y
  const L = form === 2 ? 4.2 : 3.6
  const H = 0.62
  const w = 0.7
  const plank = (x0: number, x1: number, z: number, along: boolean) => {
    const e = y.worn > 0.5 ? d.in(-0.06, 0.06) * y.worn : 0
    if (along) box3(y.raw, [0, H, z], X, UP, Z, [x0 + e, x1 + e], [-0.04, d.in(0, 0.012)], [-0.092, 0.092], y.bare(d.in(0.9, 1.2)))
    else box3(y.raw, [z, H, 0], X, UP, Z, [-0.092, 0.092], [-0.04, d.in(0, 0.012)], [x0 + e, x1 + e], y.bare(d.in(0.9, 1.2)))
  }
  const legs = (x: number, z: number, tall: number) => {
    pole(y.raw, [x, 0, z], [x, tall, z], 0.075, y.bare(0.72), 7)
    if (tall > H + 0.1) turned(put.trim, x, z, [[0.078, tall - 0.12], [0.078, tall + 0.004], [0, tall + 0.05]], 7, mix(look.trim, WHITE, 0.4), { foot: true }) // prettier-ignore
  }
  for (const m of [-1, 1]) beam(y.raw, [m * (w - 0.18), H - 0.1, -L / 2], [m * (w - 0.18), H - 0.1, L / 2], 0.05, 0.065, y.bare(0.75))
  const n = Math.round(L / 0.2)
  for (let k = 0; k < n; k++) if (y.worn < 0.75 || k % 9 !== 5) plank(-w, w, -L / 2 + (L * (k + 0.5)) / n, true)
  for (let k = 0; k < 3; k++) for (const m of [-1, 1]) legs(m * (w + 0.05), -L / 2 + 0.3 + ((L - 0.6) * k) / 2, k === 2 || (k === 1 && m > 0) ? H + 0.55 : H - 0.02) // prettier-ignore
  if (form === 2) {
    // a cross piece at its end
    const z0 = L / 2
    for (const z of [z0 + 0.2, z0 + 1]) beam(y.raw, [-1.65, H - 0.1, z], [1.65, H - 0.1, z], 0.05, 0.065, y.bare(0.75))
    for (let k = 0; k < 17; k++) plank(z0 + 0.03, z0 + 1.2, -1.6 + 0.2 * k, false)
    for (const x of [-1.62, 1.62]) for (const z of [z0 + 0.1, z0 + 1.12]) legs(x, z, z > z0 + 1 ? H + 0.55 : H - 0.02)
    y.sub([0.9, H - 0.004, z0 + 0.45], 0, () => {
      box3(y.put.wood, [0, 0, 0], X, UP, Z, [-0.55, 0.55], [0.38, 0.43], [-0.17, 0.17], y.w())
      for (const m of [-0.42, 0.42]) box3(y.put.wood, [m, 0, 0], X, UP, Z, [-0.035, 0.035], [0, 0.39], [-0.14, 0.14], y.w(0.85))
      y.mark('sit', [0, 0.43, 0], 0, [0.5, 0.17])
    })
  }
  const end = form === 2 ? L / 2 + 1.2 : L / 2
  // a ladder down into the water, a rope between two posts, a lantern on the last
  for (const m of [-0.2, 0.2]) stick(y.raw, [m, 0.02, end - 0.02], [m, H + 0.32, end - 0.045], 0.025, y.bare(0.95))
  for (let k = 1; k < 4; k++) stick(y.raw, [-0.2, k * 0.17, end - 0.028], [0.2, k * 0.17, end - 0.028], 0.018, y.bare(1.1))
  const x = form === 2 ? 1.62 : w + 0.05
  const pz = form === 2 ? end - 0.08 : L / 2 - 0.3
  const p: V3 = [x, H + 0.5, pz]
  if (form === 1) rope(y, [w + 0.05, H + 0.42, -L / 2 + 0.3 + (L - 0.6) / 2], [p[0], H + 0.42, p[2]], 0.14, 0.016)
  for (let k = 0; k < 3; k++) hoop(as(put, 'trim', 'rope'), [-x, H + 0.2 + k * 0.035, pz], 0.092, 0.019, dark(ROPE, 1 - k * 0.07), UP, 8)
  if (y.full > 0.3) {
    tube(put.metal, [[p[0], H + 0.55, p[2]], [p[0], H + 0.98, p[2]], [p[0], H + 1.04, p[2] - 0.12], [p[0], H + 0.98, p[2] - 0.2]], 0.014, IRON, 5) // prettier-ignore
    lantern(y, [p[0], H + 0.99, p[2] - 0.2], 0.95)
  }
  if (y.full > 0.6) bucket(y, [-0.42, H - 0.004, end - 0.5], 0.9)
  y.solid(0, 0, w, H, L / 2)
  if (form === 2) y.solids.push({ at: [0, H / 2, L / 2 + 0.6], half: [1.7, H / 2, 0.6] })
  y.mark('sit', [-0.45, H, end - 0.05], 0)
  y.mark('hang', [x, H + 0.5, pz])
}
