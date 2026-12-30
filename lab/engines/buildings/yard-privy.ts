import type { V3 } from '../../../src/lib/sculpt'
import { bead, beam, box3, CREAM, dark, face, gable, gableEnd, gableWall, IRON, mix, pool, slope, tube, turned, WHITE, type Y } from './yard-kit'

// A little house to be alone in, at the edge of a square or a camp: boards or plaster, a door with a heart or a moon cut in
// it, and at its side a basin with a tap. Its door is made by itself too (yard-kit.ts, `hung`), so it can stand open.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]
/** half its width and depth, its floor, and its door: half as wide, and as high */
const [W, D, SILL] = [0.6, 0.62, 0.12]
const [DOOR, HIGH] = [0.36, 1.74]
const INK: V3 = [0.02, 0.015, 0.012]

/** 1: boards under a gable. 2: a slanting roof, a pipe, slats for air. 3: plaster on a stone foot, its eaves over the door. */
export function privy(y: Y, form: number) {
  const { put, look, d } = y
  const c = y.painted ? look.wall : look.wood
  const top = SILL + HIGH + 0.06
  /** boards side by side from `a` along `u`, each as high as the roof is there */
  const boards = (a: V3, u: V3, n: V3, long: number, y0: number, high: (k: number) => number) => {
    const m = y.n(Math.max(2, Math.round(long / 0.17)), 2)
    for (let k = 0; k < m; k++) box3(put.wood, a, u, UP, n, [(long * k) / m + 0.003, (long * (k + 1)) / m - 0.003], [y0, high((k + 0.5) / m)], [-0.02, 0.02], dark(c, d.in(0.9, 1.08)), 0.8)
  }
  box3(put.stone, [0, 0, 0], X, UP, Z, [-W - 0.05, W + 0.05], [0, SILL], [-D - 0.05, D + 0.16], y.st(), 0.9)
  const rich = form === 3
  const [hf, hb] = form === 2 ? [2.24, 1.92] : [2.02, 2.02]
  if (rich) {
    const q = look.wall
    box3(put.wall, [0, 0, -D], X, UP, Z, [-W, W], [SILL, hb], [-0.04, 0.04], q, 0.8)
    for (const m of [-1, 1]) box3(put.wall, [0, 0, D], X, UP, Z, m < 0 ? [-W, -DOOR - 0.03] : [DOOR + 0.03, W], [SILL, hf], [-0.05, 0.03], q, 0.8)
    box3(put.wall, [0, 0, D], X, UP, Z, [-W, W], [top, hf + 0.04], [-0.05, 0.03], q, 0.8)
    // (its ridge goes along its front)
    y.sub([0, 0, 0], Math.PI / 2, () => {
      for (const m of [-1, 1]) gableWall(y.put.wall, [D + 0.22, 1.94, 0.5], D + 0.03, SILL, m * W, 0.04, q)
      gable(y, D + 0.22, W + 0.14, 1.94, 0.5)
    })
    for (const m of [-1, 1]) for (const z of [-D, D]) box3(put.stone, [m * W, 0, z], X, UP, Z, [-0.075, 0.075], [SILL, 0.5 + d.in(0, 0.12)], [-0.075, 0.075], y.st(), 0.9)
    // a little round window at each side
    for (const m of [-1, 1]) y.sub([m * (W + 0.045), 1.62, 0], (m * Math.PI) / 2, () => round(y, 0.11))
  } else {
    const at = (k: number) => hf + (hb - hf) * k
    for (const m of [-1, 1]) boards([m * W, 0, D], [0, 0, -1], [m, 0, 0], D * 2, SILL, (k) => at(k) - (form === 2 ? 0.02 : 0))
    boards([-W, 0, -D], X, Z, W * 2, SILL, () => hb)
    boards([-W, 0, D], X, Z, W - DOOR - 0.03, SILL, () => hf)
    boards([DOOR + 0.03, 0, D], X, Z, W - DOOR - 0.03, SILL, () => hf)
    if (form === 2) {
      // slats over the door, for air
      box3(put.trim, [0, 0, D], X, UP, Z, [-DOOR, DOOR], [top, hf], [-0.03, -0.02], INK, 0)
      for (let k = 0; k < 4; k++) beam(put.wood, [-DOOR - 0.03, top + 0.07 + k * 0.075, D], [DOOR + 0.03, top + 0.07 + k * 0.075, D], 0.018, 0.024, dark(c, 1.05))
      const l = Math.hypot(D * 2, hf - hb)
      const v: V3 = [0, (hb - hf) / l, (-D * 2) / l]
      slope(y, [0, hf + 0.05 - v[1] * 0.22, D - v[2] * 0.22], v, [0, -v[2], v[1]], W + 0.13, l + 0.36)
      tube(put.metal, [[-W * 0.55, hb - 0.2, -D - 0.09], [-W * 0.55, hf + 0.55, -D - 0.09]], 0.045, IRON, 7) // prettier-ignore
      turned(put.metal, -W * 0.55, -D - 0.09, [[0.1, hf + 0.56], [0, hf + 0.66]], 8, dark(IRON, 1.4), { foot: true }) // prettier-ignore
    } else {
      box3(put.wood, [0, 0, D], X, UP, Z, [-DOOR - 0.03, DOOR + 0.03], [top, hf], [-0.02, 0.02], dark(c, 0.96), 0.8)
      for (const m of [-1, 1]) gableEnd(put.wood, W + 0.02, hf, 0.5, m * D, 0.02, dark(c, 0.94))
      gable(y, W + 0.17, D + 0.18, hf - 0.1, 0.62)
    }
    for (const x of [-W, W]) for (const z of [-D, D]) beam(put.wood, [x, SILL, z], [x, z > 0 ? hf : hb, z], 0.045, 0.045, y.w(0.9))
  }
  // round the door
  const frame = rich || y.painted ? look.trim : dark(look.wood, 0.75)
  for (const m of [-1, 1]) box3(put.trim, [m * (DOOR + 0.035), 0, D], X, UP, Z, [-0.04, 0.04], [SILL, top + 0.05], [0, 0.055], frame, 0.4)
  box3(put.trim, [0, 0, D], X, UP, Z, [-DOOR - 0.09, DOOR + 0.09], [top - 0.03, top + 0.06], [0, 0.065], frame, 0.4)
  y.hung([-DOOR, 0, D + 0.03], -1.8, () => leaf(y, form))
  y.marks.push({ kind: 'door', at: [0, 0, D + 0.03], turn: 0, room: [DOOR, 0.4], leaf: { deep: 0, sill: SILL, high: HIGH } })
  y.solid(0, 0, W + 0.05, hf, D + 0.08)
  basin(y, d.yes() ? 1 : -1, W + (rich ? 0.04 : 0.02))
}

/** The door, shut. */
function leaf(y: Y, form: number) {
  const { put, look } = y
  const s = put.wood
  const c = y.painted || form === 3 ? look.door : mix(look.wood, look.door, 0.35)
  const n = 5
  for (let k = 0; k < n; k++) {
    const [a, b] = [-DOOR + (DOOR * 2 * k) / n + 0.003, -DOOR + (DOOR * 2 * (k + 1)) / n - 0.003]
    box3(s, [0, 0, D], X, UP, Z, [a, b], [SILL + 0.02, SILL + HIGH], [0, 0.028], dark(c, y.d.in(0.92, 1.08)), 0.8)
  }
  for (const h of [0.28, 1.2]) box3(s, [0, SILL + h, D], X, UP, Z, [-DOOR + 0.02, DOOR - 0.02], [-0.05, 0.05], [0.028, 0.046], dark(c, 0.85), 0.6)
  beam(s, [-DOOR + 0.07, SILL + 0.34, D + 0.034], [DOOR - 0.07, SILL + 1.14, D + 0.034], 0.04, 0.01, dark(c, 0.88))
  for (const h of [0.28, 1.2]) box3(put.metal, [-DOOR, SILL + h, D], X, UP, Z, [-0.01, 0.26], [-0.016, 0.016], [0.046, 0.054], IRON, 0)
  tube(put.metal, [[DOOR - 0.08, SILL + 0.82, D + 0.03], [DOOR - 0.08, SILL + 0.84, D + 0.075], [DOOR - 0.08, SILL + 0.98, D + 0.075], [DOOR - 0.08, SILL + 1, D + 0.03]], 0.011, IRON, 5) // prettier-ignore
  cut(y, form === 2 ? 'moon' : 'heart', SILL + 1.46, D + 0.0285)
}
/** A shape cut through a board: dark, with the board's own edge round it. */
function cut(y: Y, what: 'heart' | 'moon', h: number, z: number) {
  const n = 9
  /** its two sides, from the bottom up: for the heart the one half and the other, for the moon its back and its hollow */
  const sides = (k: number, by: number): [number, number][] => {
    if (what === 'moon') {
      const a = (k / n - 0.5) * Math.PI
      return [0.085, 0.02 / by].map((r) => [r * by * Math.cos(a) - 0.045, 0.09 * by * Math.sin(a)])
    }
    const t = Math.PI * (1 - k / n)
    const [x, v] = [0.083 * by * Math.sin(t) ** 3, 0.0052 * by * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]
    return [[x, v], [-x, v]] // prettier-ignore
  }
  for (const [by, e, c] of [
    [1.25, 0, dark(y.look.wood, 0.6)],
    [1, 0.002, INK],
  ] as const)
    // prettier-ignore
    for (let k = 0; k < n; k++) {
      const [[a, b], [o, q]] = [sides(k, by), sides(k + 1, by)]
      const put = (...l: number[][]) => face(y.put.trim, l.map(([x, v]): V3 => [x, h + v, z + e]), c, 0) // prettier-ignore
      if (what === 'moon') put(b, a, o, q)
      // (round its middle: there is a notch at its top)
      else for (const l of [[a, o], [q, b]]) put([0, 0], ...l) // prettier-ignore
    }
}
/** A round window with a cross in it, in a wall that looks along z. */
function round(y: Y, r: number) {
  const n = 12
  const p = (k: number, q: number, z: number): V3 => [Math.cos((k / n) * Math.PI * 2) * q, Math.sin((k / n) * Math.PI * 2) * q, z]
  face(y.put.glass, Array.from({ length: n }, (_, k) => p(k, r, 0.004)), [0.3, 0.36, 0.38], 0) // prettier-ignore
  for (let k = 0; k < n; k++) face(y.put.trim, [p(k, r, 0.02), p(k, r + 0.035, 0.02), p(k + 1, r + 0.035, 0.02), p(k + 1, r, 0.02)], y.look.trim, 0.3)
  for (const [a, b] of [[r, 0.01], [0.01, r]]) box3(y.put.trim, [0, 0, 0], X, UP, Z, [-a, a], [-b, b], [0.004, 0.016], y.look.trim, 0) // prettier-ignore
}
/** A basin on a foot at its side, a tap over it, soap, and a towel on a nail. `m`: which side, `wall`: how far out that is. */
function basin(y: Y, m: 1 | -1, wall: number) {
  const { look } = y
  y.sub([m * wall, 0, -0.02], (m * Math.PI) / 2, () => {
    const [z, h] = [0.27, 0.82]
    const s = y.put
    const c = mix(WHITE, CREAM, 0.25)
    turned(s.stone, 0, z, [[0.11, 0], [0.09, 0.06], [0.06, 0.3], [0.08, h - 0.16]], 8, y.st(1.05), { foot: true }) // prettier-ignore
    turned(s.trim, 0, z, [[0.07, h - 0.17], [0.19, h - 0.1], [0.225, h], [0.195, h], [0.15, h - 0.08], [0, h - 0.1]], 14, c, { foot: true }) // prettier-ignore
    pool(y, 0, z, 0.17, h - 0.045, 12)
    tube(s.metal, [[0, 0.3, 0.012], [0, h + 0.22, 0.012], [0, h + 0.24, 0.06], [0, h + 0.24, 0.17], [0, h + 0.19, 0.19]], 0.014, mix(IRON, WHITE, 0.25), 6) // prettier-ignore
    bead(s.metal, [0, h + 0.265, 0.05], 0.026, look.accent, 0.7)
    // (soap on the rim)
    box3(s.trim, [0.185, h - 0.004, z - 0.09], X, UP, Z, [-0.035, 0.035], [0, 0.028], [-0.022, 0.022], mix(look.flower, WHITE, 0.55), 0)
    tube(s.metal, [[-0.3, 1.3, 0], [-0.3, 1.3, 0.05]], 0.008, IRON, 4) // prettier-ignore
    for (const [a, b, q] of [[0.9, 1.3, 0.024], [0.86, 0.9, 0.022]]) box3(s.cloth, [-0.3, 0, 0], X, UP, Z, [-0.09, 0.09], [a, b], [0, q], b > 1 ? CREAM : look.accent, 0) // prettier-ignore
    y.solid(0, z, 0.22, h, 0.22)
    y.marks.push({ kind: 'stand', at: [0, 0, z + 0.22 + 0.24], turn: Math.PI, act: 'wash' }, { kind: 'top', at: [0, h, z], room: [0.18, 0.18] })
  })
}
