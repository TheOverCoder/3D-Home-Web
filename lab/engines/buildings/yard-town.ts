import type { V3 } from '../../../src/lib/sculpt'
import { block } from '../../../src/models/wildsKit'
import { canopy } from './yard-farm'
import { seat } from './yard-home'
import { bucket, jar, potted } from './yard-water'
import {
  as, basket, bead, beam, bent, bloom, box3, crate, CREAM, dark, face, footGrass, gable, gableEnd, gableWall, heap, hoop, IRON, lantern, logBetween, mix, pipe, pole, post, rope, ROPE, scallops, sheet, slope, stick, stone, tube, turned, vine, weave, WHITE, wheel, TAU, type Good, type Y,
} from './yard-kit' // prettier-ignore

// What a lane and a square have: a stall and its goods, lamps, signposts, a notice board, a letter box, a statue, flags,
// a stand for bicycles, a shelter for who waits. No letters on any of them: a board is painted, a sheet has lines.

const X: V3 = [1, 0, 0]
const UP: V3 = [0, 1, 0]
const Z: V3 = [0, 0, 1]
type V2 = [number, number]
const FRUIT: Good[] = ['apple', 'orange', 'tomato', 'cabbage', 'carrot', 'lemon', 'melon', 'plum']
const PAPER: V3 = [0.83, 0.79, 0.68]
const STEEL: V3 = [0.45, 0.47, 0.49]

export function stall(y: Y, form: number) {
  const { put, look, d } = y
  const what = d.pick(['fruit', 'fruit', 'bread', 'jars', 'flowers'] as const)
  const good = (): Good => (what === 'fruit' ? d.pick(FRUIT) : what === 'bread' ? d.pick(['bread', 'bread', 'egg']) : what === 'jars' ? 'jar' : 'flower')
  const [a, b] = [look.accent, mix(look.trim, WHITE, 0.45)]
  if (form === 4) {
    // of the desert: mats, sacks and jars under a cloth on four poles
    for (const [x, z, h] of [[-1.25, -0.85, 1.75], [1.25, -0.85, 1.85], [-1.25, 0.95, 1.95], [1.3, 0.9, 1.9]]) {
pole(y.raw, [x, 0, z], [x * 0.98, h + 0.08, z * 0.98], 0.035, y.bare(), 6)
y.solid(x, z, 0.06, h, 0.06)
} // prettier-ignore
    const n = y.n(8, 4)
    sheet(
      y,
      n,
      n,
      (s, t) => [1.38 * (1 - 2 * s), 1.88 + 0.1 * (t - 0.4) - 0.07 * s - 0.3 * Math.sin(s * 3.14) * Math.sin(t * 3.14) + 0.03 * Math.sin(s * 15), 1.02 * (2 * t - 1) + 0.03],
      (i, j) => weave(y, a, b, i, j),
    )
    scallops(y, [-1.38, 1.9, 1.05], [1.38, 1.93, 1.05], 10, 0.16, (k) => weave(y, look.flower, a, k, 0))
    box3(put.cloth, [0, 0, 0.1], X, UP, Z, [-1.1, 1.1], [0, 0.02], [-0.7, 0.7], look.flower, 0)
    box3(put.cloth, [0, 0, 0.1], X, UP, Z, [-0.95, 0.95], [0.018, 0.026], [-0.55, 0.55], mix(look.flower, CREAM, 0.65), 0)
    const spices: V3[] = [[0.75, 0.36, 0.03], [0.55, 0.1, 0.03], [0.62, 0.5, 0.12], [0.3, 0.14, 0.06], [0.35, 0.4, 0.1]] // prettier-ignore
    spices.forEach((c, k) => {
      const [x, z] = [-0.78 + k * 0.39, 0.42 + (k % 2) * 0.1]
      turned(put.cloth, x, z, [[0.12, 0.02], [0.165, 0.12], [0.15, 0.24], [0.17, 0.27], [0.14, 0.26]], 9, (i) => dark([0.55, 0.43, 0.26], 0.8 + i * 0.07), { foot: true, top: true }) // prettier-ignore
      turned(as(put, 'trim', 'food'), x, z, [[0.143, 0.24], [0.1, 0.3], [0, 0.37]], 9, (i) => dark(c, 0.85 + i * 0.12), { foot: true }) // prettier-ignore
    })
    jar(y, [-0.95, 0.02, -0.3], 0.62, look.wall)
    jar(y, [-0.55, 0.02, -0.42], 0.46, look.roof)
    jar(y, [0.92, 0.02, -0.35], 0.55, mix(look.wall, look.roof, 0.5))
    basket(y, [0.45, 0.02, -0.3], 0.21, 0.24, d.pick(FRUIT))
    basket(y, [0, 0.02, -0.34], 0.2, 0.22, d.pick(FRUIT))
    // rolled rugs
    for (let k = 0; k < 3; k++) logBetween(put.cloth, [1.12, 0.092 + (k === 2 ? 0.14 : 0), -0.62 - (k === 2 ? 0.1 : k * 0.19)], [0.3, 0.092 + (k === 2 ? 0.14 : 0), -0.62 - (k === 2 ? 0.1 : k * 0.19)], 0.09, [look.accent, look.flower, look.roof][k], CREAM, 9) // prettier-ignore
    y.solid(0, 0.1, 1.0, 0.4, 0.6)
    y.mark('sit', [0, 0.03, -0.05], 0)
    return
  }
  const [w, h, D] = [1.05, 0.82, 0.42]
  // the table: boards or a cloth before it
  box3(y.raw, [0, h, 0], X, UP, Z, [-w, w], [-0.05, 0], [-D, D], y.bare(1.1))
  for (const m of [-1, 1]) for (const q of [-1, 1]) post(y, m * (w - 0.06), q * (D - 0.06), h - 0.04, 0.034, y.w(0.9))
  if (form !== 3) {
    const n = 11
    if (y.painted || form === 1) for (let k = 0; k < n; k++) box3(put.wood, [-w + (2 * w * (k + 0.5)) / n, 0, D - 0.01], X, UP, Z, [-w / n + 0.003, w / n - 0.003], [0.08, h - 0.04], [-0.012, 0.012 + (k % 2) * 0.006], y.cloth === 'stripes' && k % 2 ? dark(b, 0.95) : dark(y.painted ? a : look.wood, d.in(0.94, 1.06))) // prettier-ignore
    else sheet(y, 10, 2, (s, t) => [w * (2 * s - 1), h + 0.004 - 0.62 * t, D + 0.03 + 0.03 * Math.sin(s * 28) * t], (i, j) => weave(y, a, b, i, j)) // prettier-ignore
  }
  // the goods, on a slope to who comes: two rows of crates
  const n = 4
  for (let k = 0; k < n; k++) {
    const x = -w + 0.27 + ((2 * w - 0.54) * k) / (n - 1)
    crate(y, [x, h, D - 0.19], 0.23, 0.15, 0.16, good())
    if (y.full > 0.35) crate(y, [x, h + 0.12, -0.12], 0.23, 0.15, 0.15, good())
  }
  if (y.full > 0.35) box3(y.raw, [0, h, -0.12], X, UP, Z, [-w + 0.04, w - 0.04], [0, 0.12], [-0.13, 0.13], y.bare(0.85))
  y.solid(0, 0, w, 1.05, D)
  y.mark('top', [w - 0.1, h, -D + 0.1])
  const top = 2.05
  if (form === 2) {
    // a hut's roof over it
    for (const m of [-1, 1]) for (const q of [-1, 1]) post(y, m * (w + 0.04), q * (D + 0.05), top, 0.042)
    for (const q of [-1, 1]) beam(put.wood, [-w - 0.1, top, q * (D + 0.05)], [w + 0.1, top, q * (D + 0.05)], 0.035, 0.045, y.w())
    y.sub([0, 0, 0], Math.PI / 2, () => {
      gable(y, D + 0.3, w + 0.26, top - 0.02, 0.5)
      for (const m of [-1, 1]) gableWall(y.put.wood, [D + 0.3, top - 0.02, 0.5], D + 0.06, top - 0.02, m * (w + 0.03), 0.018, y.w(0.95))
    })
    if (y.full > 0.3) {
      // a plain painted board, bunches and a lantern under the eaves
      box3(put.trim, [0, top - 0.17, D + 0.1], X, UP, Z, [-0.55, 0.55], [-0.12, 0.12], [-0.015, 0.015], a, 0)
      box3(put.trim, [0, top - 0.17, D + 0.1], X, UP, Z, [-0.49, 0.49], [-0.075, 0.075], [0.013, 0.022], b, 0)
      for (const x of [-0.42, 0.42]) stick(put.metal, [x, top - 0.06, D + 0.1], [x, top + 0.0, D + 0.08], 0.006, IRON)
      lantern(y, [-w + 0.12, top - 0.03, D + 0.06], 0.85)
    }
  } else if (form === 3) {
    // on wheels, under a big umbrella
    for (const m of [-1, 1]) wheel(y, [m * (w + 0.1), 0.36, -0.12], 0.36, X, y.painted ? look.flower : y.bare(1.1), 8)
    logBetween(y.raw, [-w - 0.14, 0.36, -0.12], [w + 0.14, 0.36, -0.12], 0.035, y.bare(0.7), CREAM, 6)
    for (const m of [-1, 1]) box3(put.wood, [m * 0.6, 0, -0.12], X, UP, Z, [-0.04, 0.04], [0.36, h - 0.04], [-0.05, 0.05], y.w(0.85))
    for (const z of [-D, D]) box3(put.wood, [0, h - 0.14, z], X, UP, Z, [-w, w], [-0.09, 0.09], [-0.015, 0.015], y.painted ? a : y.w())
    for (const m of [-0.4, 0.4]) beam(put.wood, [m, h - 0.1, -D], [m, h - 0.02, -D - 0.62], 0.022, 0.022, y.w())
    stick(y.raw, [-0.46, h - 0.02, -D - 0.6], [0.46, h - 0.02, -D - 0.6], 0.022, y.bare(1.2))
    pole(y.raw, [0, h - 0.02, -0.28], [0, 2.55, -0.28], 0.026, y.bare(1.2), 7)
    const [r, N] = [1.3, 8]
    const cone = (t: number, k: number): V3 => [Math.sin(((k + 0.5) / N) * TAU) * r * t, 2.52 - 0.46 * t ** 1.3, -0.28 + 0.2 + Math.cos(((k + 0.5) / N) * TAU) * r * t - 0.2]
    for (let k = 0; k < N; k++) {
      const c = weave(y, a, b, k, 0)
      face(put.cloth, [cone(0, 0), cone(0.5, k), cone(0.5, k + 1)], c, 0)
      face(put.cloth, [cone(0.5, k), cone(1, k), cone(1, k + 1), cone(0.5, k + 1)], dark(c, 0.95), 0)
      scallops(y, cone(1, k), cone(1, k + 1), 3, 0.15, () => c)
      stick(y.raw, [0, 2.0, -0.28], cone(0.72, k), 0.008, y.bare(1.1))
    }
    bead(put.trim, [0, 2.55, -0.28], 0.05, look.flower, 1.2)
  } else {
    for (const m of [-1, 1]) {
      post(y, m * (w - 0.02), -D - 0.02, top + 0.18, 0.032)
      post(y, m * (w - 0.02), D + 0.16, top - 0.08, 0.03)
    }
    canopy(y, w + 0.16, D + 0.32, top + 0.06, 0.2, 0.07, a, b)
    for (const m of [-1, 1]) beam(put.wood, [m * (w - 0.02), top + 0.08, -D - 0.02], [m * (w - 0.02), top - 0.12, D + 0.16], 0.02, 0.025, y.w(0.95))
    beam(put.wood, [-w, top + 0.1, -D - 0.02], [w, top + 0.1, -D - 0.02], 0.02, 0.025, y.w(0.95))
    beam(put.wood, [-w, top - 0.12, D + 0.16], [w, top - 0.12, D + 0.16], 0.02, 0.025, y.w(0.95))
    if (y.full > 0.5) for (const x of [-0.5, 0.1, 0.6]) bunch(y, [x, top - 0.1, D + 0.16])
  }
  if (y.full > 0.55) crate(y, [-w - 0.36, 0, 0.3], 0.24, 0.24, 0.18, good(), 0.3)
  if (y.full > 0.7) basket(y, [w + 0.3 + (form === 3 ? 0.15 : 0), 0, 0.32], 0.2, 0.24, good())
}
/** Something hanging in a bunch: garlic, herbs. */
function bunch(y: Y, p: V3) {
  stick(as(y.put, 'trim', 'rope'), p, [p[0], p[1] - 0.1, p[2]], 0.005, ROPE)
  const herbs = y.d.yes()
  for (let k = 0; k < y.n(6, 3); k++) {
    const q: V3 = [p[0] + Math.sin(k * 2.2) * 0.022, p[1] - 0.1 - Math.floor(k / 2) * 0.04, p[2] + Math.cos(k * 2.2) * 0.022]
    bead(as(y.put, 'trim', 'food'), q, 0.032, herbs ? [0.2, 0.34, 0.1] : [0.8, 0.74, 0.66], herbs ? 1.6 : 1, 5)
  }
}

export function lamp(y: Y, form: number) {
  const { put, look } = y
  const c = y.painted ? dark(look.accent, 0.5) : IRON
  const head = (p: V3, k = 1) => {
    // a lantern of four panes that stands on its foot
    const s = put.metal
    turned(s, p[0], p[2], [[0.03 * k, p[1]], [0.08 * k, p[1] + 0.05 * k], [0.095 * k, p[1] + 0.05 * k], [0.095 * k, p[1] + 0.07 * k]], 6, c, { foot: true, top: true }) // prettier-ignore
    turned(put.glass, p[0], p[2], [[0.08 * k, p[1] + 0.07 * k], [0.125 * k, p[1] + 0.33 * k]], 6, [0.95, 0.62, 0.26], { foot: true, top: true }) // prettier-ignore
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      stick(s, [p[0] + Math.sin(a) * 0.082 * k, p[1] + 0.07 * k, p[2] + Math.cos(a) * 0.082 * k], [p[0] + Math.sin(a) * 0.128 * k, p[1] + 0.33 * k, p[2] + Math.cos(a) * 0.128 * k], 0.008 * k, c)
    }
    turned(s, p[0], p[2], [[0.155 * k, p[1] + 0.33 * k], [0.15 * k, p[1] + 0.35 * k], [0.06 * k, p[1] + 0.45 * k], [0.03 * k, p[1] + 0.47 * k], [0.035 * k, p[1] + 0.5 * k], [0, p[1] + 0.54 * k]], 6, c, { foot: true }) // prettier-ignore
    y.mark('light', [p[0], p[1] + 0.2 * k, p[2]])
  }
  const shaft = (H: number) => {
    turned(put.metal, 0, 0, [[0.17, 0], [0.17, 0.06], [0.12, 0.1], [0.1, 0.32], [0.11, 0.36], [0.055, 0.44], [0.042, H * 0.55], [0.055, H * 0.56], [0.055, H * 0.58], [0.036, H * 0.6], [0.03, H]], 8, (i) => dark(c, 1 + (i % 2) * 0.35), { foot: true, top: true }) // prettier-ignore
    y.solid(0, 0, 0.12, H, 0.12)
  }
  if (form === 2) {
    // a post of wood, an arm, a lantern hanging from it
    beam(put.wood, [0, 0, 0], [0, 2.45, 0], 0.062, 0.062, y.w())
    box3(put.wood, [0, 0, 0], X, UP, Z, [-0.1, 0.1], [0, 0.22], [-0.1, 0.1], y.w(0.85))
    beam(put.wood, [-0.16, 2.26, 0], [0.62, 2.26, 0], 0.036, 0.04, y.w())
    put.wood.add(pipe(bent([0.02, 1.78, 0], [0.12, 2.14, 0], [0.42, 2.24, 0], 5), [0.03, 0.03, 0.03, 0.03, 0.03, 0.03], { seg: 5, ends: ['flat', 'flat'], colour: () => y.w(0.9) }))
    box3(put.wood, [0, 2.45, 0], X, UP, Z, [-0.085, 0.085], [-0.005, 0.04], [-0.085, 0.085], y.w(1.1))
    lantern(y, [0.52, 2.23, 0], 1.25)
    if (y.full > 0.35) hang(y, [-0.11, 2.23, 0], 0.85)
    y.solid(0, 0, 0.1, 2.45, 0.1)
  } else if (form === 3) {
    // two arms, a lantern on each and one above
    const H = 2.7
    shaft(H)
    for (const m of [-1, 1]) {
      tube(put.metal, [[0, H - 0.5, 0], [m * 0.2, H - 0.62, 0], [m * 0.4, H - 0.52, 0], [m * 0.46, H - 0.36, 0]], 0.02, c, 5) // prettier-ignore
      hoop(put.metal, [m * 0.14, H - 0.46, 0], 0.108, 0.011, c, Z, 9)
      head([m * 0.46, H - 0.37, 0], 0.85)
      if (y.full > 0.4) hang(y, [m * 0.25, H - 0.593, 0], 0.8)
    }
    head([0, H - 0.01, 0], 0.95)
  } else if (form === 4) {
    // of today: a slim post bent over
    tube(put.metal, [[0, 0, 0], [0, 1.2, 0], [0, 2.3, 0], [0.05, 2.52, 0], [0.2, 2.64, 0], [0.62, 2.66, 0]], 0.032, dark(c, 1.4), 7) // prettier-ignore
    turned(put.metal, 0, 0, [[0.12, 0], [0.12, 0.03], [0.04, 0.05]], 10, dark(c, 1.4), { foot: true, top: true }) // prettier-ignore
    turned(put.glass, 0.6, 0, [[0.13, 2.6], [0.13, 2.625]], 12, [0.95, 0.72, 0.42], { foot: true, top: true }) // prettier-ignore
    turned(put.metal, 0.6, 0, [[0.145, 2.622], [0.145, 2.66], [0.06, 2.7]], 12, dark(c, 1.4), { foot: true, top: true }) // prettier-ignore
    y.mark('light', [0.6, 2.58, 0])
    y.solid(0, 0, 0.08, 2.4, 0.08)
  } else if (form === 5) {
    // a low one by a path, of stone
    const s = put.stone
    stone(y, [0, 0.05, 0], [0.24, 0.06, 0.24], 0)
    turned(s, 0, 0, [[0.12, 0.1], [0.09, 0.2], [0.1, 0.52], [0.19, 0.58], [0.19, 0.63]], 6, look.stone, { foot: true, top: true, surf: 1 }) // prettier-ignore
    turned(put.glass, 0, 0, [[0.115, 0.62], [0.115, 0.82]], 6, [0.95, 0.62, 0.26], { foot: true, top: true }) // prettier-ignore
    for (let i = 0; i < 6; i++) stone(y, [Math.sin((i / 6) * TAU) * 0.13, 0.72, Math.cos((i / 6) * TAU) * 0.13], [0.024, 0.1, 0.024], (i / 6) * TAU)
    turned(s, 0, 0, [[0.27, 0.8], [0.29, 0.85], [0.1, 1.0], [0.05, 1.02], [0.06, 1.08], [0, 1.14]], 6, dark(look.stone, 0.95), { foot: true, surf: 1 }) // prettier-ignore
    y.mark('light', [0, 0.74, 0])
    y.solid(0, 0, 0.22, 1, 0.22)
  } else {
    shaft(2.4)
    head([0, 2.39, 0], 1.25)
    if (y.full > 0.5)
      for (const m of [-1, 1]) {
        stick(put.metal, [0, 2.12, 0], [m * 0.3, 2.12, 0], 0.011, c)
        hang(y, [m * 0.27, 2.12, 0], 0.8)
      }
  }
  footGrass(y, 0.17, 7)
}
/** A basket of flowers hanging. */
export function hang(y: Y, p: V3, k = 1) {
  const { put, look, d } = y
  const h = 0.3 * k
  const q: V3 = [p[0], p[1] - h, p[2]]
  for (let i = 0; i < 3; i++) stick(put.metal, p, [q[0] + Math.sin(i * 2.094) * 0.13 * k, q[1], q[2] + Math.cos(i * 2.094) * 0.13 * k], 0.004, IRON)
  turned(put.wood, q[0], q[2], [[0.03 * k, q[1] - 0.13 * k], [0.11 * k, q[1] - 0.08 * k], [0.145 * k, q[1]], [0, q[1] + 0.02 * k]], 8, (i) => dark(i === 3 ? [0.06, 0.036, 0.02] : [0.4, 0.26, 0.12], 0.8 + i * 0.12), { foot: true }) // prettier-ignore
  for (let i = 0; i < y.n(8, 4); i++) {
    const a = i * 2.4
    bloom(y, [q[0] + Math.sin(a) * 0.09 * k, q[1] - 0.01, q[2] + Math.cos(a) * 0.09 * k], d.in(0.05, 0.17) * k, i % 3 ? look.flower : mix(look.flower, WHITE, 0.6), 0.055 * k)
  }
  vine(y, [[q[0] + 0.1 * k, q[1], q[2] + 0.06 * k], [q[0] + 0.15 * k, q[1] - 0.12 * k, q[2] + 0.08 * k], [q[0] + 0.14 * k, q[1] - 0.27 * k, q[2] + 0.07 * k]], 9, 0.3, 0.075 * k) // prettier-ignore
  vine(y, [[q[0] - 0.1 * k, q[1], q[2] - 0.03 * k], [q[0] - 0.15 * k, q[1] - 0.1 * k, q[2] - 0.02 * k], [q[0] - 0.15 * k, q[1] - 0.22 * k, q[2]]], 9, 0.3, 0.075 * k) // prettier-ignore
}

/** A board cut to an arrow, its point to +x, its middle at the origin. */
function arrow(y: Y, L: number, h: number, c: V3) {
  const s = y.put.wood
  const p: V2[] = [[-L * 0.42, -h], [L * 0.42, -h], [L * 0.6, 0], [L * 0.42, h], [-L * 0.42, h], [-L * 0.36, 0]] // prettier-ignore
  // (a tail cut in: two halves, each bulging)
  for (const m of [1, -1]) {
    const half: V2[] = m > 0 ? [p[5], [p[2][0], 0], p[3], p[4]] : [p[0], p[1], [p[2][0], 0], p[5]] // prettier-ignore
    face(s, half.map(([u, v]): V3 => [u, v, 0.016]), c, 0.6) // prettier-ignore
    face(s, [...half].reverse().map(([u, v]): V3 => [u, v, -0.016]), c, 0.6) // prettier-ignore
  }
  p.forEach(([u, v], k) => {
    const [a, b] = p[(k + 1) % 6]
    face(s, [[u, v, 0.016], [u, v, -0.016], [a, b, -0.016], [a, b, 0.016]], dark(c, 0.8), 0.3) // prettier-ignore
  })
  // a line of paint where words would be, a nail at each end
  for (const v of [0.022, -0.022]) box3(y.put.trim, [0.02, v, 0], X, UP, Z, [-L * 0.27, L * (v > 0 ? 0.3 : 0.14)], [-0.007, 0.007], [0.014, 0.0185], y.painted ? dark(c, 0.45) : CREAM, 0)
}
export function sign(y: Y, form: number) {
  const { put, look, d } = y
  const n = 2 + Math.round(y.full * 2.4)
  const cols = [look.accent, mix(look.trim, WHITE, 0.3), look.door, mix(look.flower, look.wood, 0.3)]
  const arrows = (top: number, r: number) => {
    for (let k = 0; k < n; k++) {
      const turn = [0.35, Math.PI + 0.45, -0.4, Math.PI - 0.35][k % 4] + d.in(-0.12, 0.12)
      const h = top - k * 0.235
      y.sub([0, h, 0], turn, () => y.sub([0.14, 0, r], 0, () => arrow(y, d.in(0.72, 0.95), d.in(0.075, 0.09), y.painted ? cols[k % 4] : y.bare(d.in(0.95, 1.35)))))
    }
  }
  if (form === 2) {
    // a stone by the way, one arm out of its head
    y.put.stone.add(block(0.22, 0.42, 0.13, 0.07).fill(look.stone).surface(1).place([0, 0.4, 0], [0, 0, 0.04])) // prettier-ignore
    box3(put.stone, [0, 0.52, 0.125], X, UP, Z, [-0.12, 0.12], [-0.06, 0.06], [-0.01, 0.012], dark(look.stone, 0.75), 0.5)
    beam(put.wood, [0, 0.7, -0.02], [0, 1.62, -0.02], 0.038, 0.038, y.w())
    y.sub([0, 1.45, 0], 0.2, () => y.sub([0.16, 0, 0.032], 0, () => arrow(y, 0.85, 0.085, y.painted ? cols[0] : y.bare(1.2))))
    if (y.full > 0.4) y.sub([0, 1.2, 0], Math.PI - 0.3, () => y.sub([0.14, 0, 0.032], 0, () => arrow(y, 0.7, 0.075, y.painted ? cols[1] : y.bare(1.05)))) // (its other way) prettier-ignore
    stone(y, [0.26, 0.06, 0.08], [0.11, 0.07, 0.1], 0.6)
    stone(y, [-0.24, 0.05, 0.1], [0.12, 0.06, 0.09], 0.2)
    y.solid(0, 0, 0.24, 0.9, 0.18)
  } else if (form === 3) {
    // a shop's: a board hanging from an arm of iron
    post(y, 0, 0, 2.15, 0.055)
    bead(put.wood, [0, 2.18, 0], 0.075, y.w(), 0.9, 7)
    stick(put.metal, [0, 1.98, 0], [0.78, 1.98, 0], 0.014, IRON)
    tube(put.metal, [[0.03, 1.55, 0], [0.12, 1.8, 0], [0.32, 1.93, 0], [0.6, 1.97, 0]], 0.011, IRON, 4) // prettier-ignore
    hoop(put.metal, [0.16, 1.9, 0], 0.055, 0.009, IRON, Z, 9)
    const shape = d.pick(['round', 'shield', 'square'] as const)
    for (const x of [0.24, 0.68]) stick(put.metal, [x, 1.98, 0], [x, shape === 'round' ? 1.77 : 1.85, 0], 0.006, IRON)
    const pts: V2[] = shape === 'round' ? Array.from({ length: 16 }, (_, k): V2 => [Math.cos((k / 16) * TAU) * 0.31, Math.sin((k / 16) * TAU) * 0.24]) : shape === 'shield' ? [[-0.05, -0.27], [0.05, -0.27], [0.22, -0.14], [0.29, 0.05], [0.29, 0.24], [-0.29, 0.24], [-0.29, 0.05], [-0.22, -0.14]] : [[-0.3, -0.2], [0.3, -0.2], [0.3, 0.24], [-0.3, 0.24]] // prettier-ignore
    y.sub([0.46, 1.64, 0], 0, () => {
      const slab = (k: number, t: number, c: V3) => {
        const q = pts.map(([u, v]): V2 => [u * k, v * k])
        face(y.put.trim, q.map(([u, v]): V3 => [u, v, t]), c, 0) // prettier-ignore
        face(y.put.trim, [...q].reverse().map(([u, v]): V3 => [u, v, -t]), c, 0) // prettier-ignore
        q.forEach(([u, v], i) => {
          const [a, b] = q[(i + 1) % q.length]
          face(y.put.trim, [[u, v, t], [u, v, -t], [a, b, -t], [a, b, t]], dark(c, 0.8), 0) // prettier-ignore
        })
      }
      slab(1, 0.018, look.accent)
      slab(0.86, 0.024, mix(look.trim, WHITE, 0.35))
      // what is sold there, in a plain shape: a loaf, a fish, a flower
      const c = look.door
      if (shape === 'round') for (const m of [-1, 1]) for (let i = 0; i < 6; i++) bead(y.put.trim, [Math.cos(i * 1.047) * 0.07, Math.sin(i * 1.047) * 0.07, m * 0.026], 0.034, look.flower, 1, 5)
      else for (const m of [-1, 1]) bead(y.put.trim, [0, -0.01, m * 0.018], 0.09, c, 0.6, 9)
    })
    if (y.full > 0.45) hang(y, [-0.28, 1.86, 0], 0.85)
    if (y.full > 0.45) stick(put.metal, [0, 1.86, 0], [-0.32, 1.86, 0], 0.011, IRON)
    y.solid(0, 0, 0.09, 2.1, 0.09)
    footGrass(y, 0.14, 7)
    return
  } else {
    const lean = (y.worn - 0.3) * 0.12
    if (y.painted) beam(put.wood, [0, 0, 0], [lean * 0.4, 2.2, 0], 0.05, 0.05, y.w())
    else put.wood.add(pipe([[0, 0, 0], [0.02, 0.9, 0], [lean * 0.4, 2.2, 0]], [0.075, 0.062, 0.056], { seg: 7, ends: ['flat', 'flat'], colour: () => look.wood, cut: () => CREAM })) // prettier-ignore
    bead(put.trim, [lean * 0.4, 2.23, 0], 0.07, y.painted ? look.accent : look.wood, 0.9, 7)
    arrows(1.98, 0.056)
    for (const [x, z] of [[0.16, 0.1], [-0.14, 0.13], [0.02, -0.17]]) stone(y, [x, 0.045, z], [0.1, 0.055, 0.085], x * 9) // prettier-ignore
    if (y.full > 0.6) lantern(y, [0.2, 2.06, 0], 0.7)
    if (y.full > 0.6) stick(put.metal, [0, 2.07, 0], [0.22, 2.07, 0], 0.01, IRON)
    y.solid(0, 0, 0.1, 2.2, 0.1)
  }
  footGrass(y, 0.24, 10)
}

export function board(y: Y, form: number) {
  const { put, look, d } = y
  const sheets = (x0: number, x1: number, y0: number, y1: number, z: number) => {
    const n = y.n(3 + Math.round(y.full * 5), 2)
    const cols: V3[] = [PAPER, mix(PAPER, look.accent, 0.35), mix(PAPER, look.flower, 0.3), [0.8, 0.68, 0.36]]
    for (let k = 0; k < n; k++) {
      const [c, r] = [k % 4, Math.floor(k / 4)]
      const x = x0 + ((x1 - x0) * (c + 0.5)) / 4 + d.in(-0.03, 0.03)
      const v = y1 - ((y1 - y0) * (r + 0.5)) / 2 + d.in(-0.03, 0.03)
      const [a, b] = [d.in(0.08, 0.105), d.in(0.1, 0.14)]
      const q = d.in(-0.12, 0.12)
      const [u, w]: V3[] = [[Math.cos(q), Math.sin(q), 0], [-Math.sin(q), Math.cos(q), 0]] // prettier-ignore
      box3(as(put, 'trim', 'paper'), [x, v, z], u, w, Z, [-a, a], [-b, b], [-0.004, 0.006 + k * 0.0012], cols[(k * 3) % 4], 0)
      for (let i = 0; i < 3; i++)
        box3(as(put, 'trim', 'paper'), [x, v + b * (0.45 - i * 0.38), z], u, w, Z, [-a * 0.7, a * (i === 2 ? 0.1 : 0.7)], [-0.006, 0.006], [0, 0.0085 + k * 0.0012], [0.25, 0.22, 0.2], 0)
      bead(as(put, 'trim', 'iron'), [x, v + b * 0.82, z + 0.012 + k * 0.0012], 0.011, d.pick([look.flower, look.accent, [0.7, 0.1, 0.05] as V3]), 1, 4)
    }
  }
  if (form === 2) {
    // two boards leaning together before a shop
    const c: V3 = [0.035, 0.045, 0.042]
    for (const m of [-1, 1]) y.sub([0, 0, 0], m > 0 ? 0 : Math.PI, () => {
      const l = Math.hypot(1.02, 0.24)
      const [v, n]: V3[] = [[0, 1.02 / l, -0.24 / l], [0, 0.24 / l, 1.02 / l]] // prettier-ignore
      const o: V3 = [0, 0, 0.26]
      const s = y.put.wood
      box3(s, o, X, v, n, [-0.27, 0.27], [0.1, 0.99], [-0.008, 0.008], c, 0)
      for (const q of [-0.29, 0.29]) box3(s, o, X, v, n, [q - 0.03, q + 0.03], [0.006, 1.03], [-0.018, 0.022], y.w())
      for (const q of [0.12, 0.99]) box3(s, o, X, v, n, [-0.27, 0.27], [q - 0.03, q + 0.03], [-0.016, 0.02], y.w())
      // a drawing in chalk: a cup and its steam, or a flower
      const p = (a: number, b: number): V3 => [a, v[1] * b + n[1] * 0.012, 0.26 + v[2] * b + n[2] * 0.012]
      const t = y.put.trim
      const chalk = (l2: V2[], k: V3 = [0.8, 0.8, 0.76]) => l2.slice(1).forEach((e, i) => stick(t, p(...l2[i]), p(...e), 0.007, k))
      chalk([[-0.11, 0.5], [-0.08, 0.36], [0.06, 0.36], [0.09, 0.5], [-0.11, 0.5]]) // prettier-ignore
      chalk([[0.085, 0.47], [0.14, 0.45], [0.12, 0.4], [0.07, 0.4]]) // prettier-ignore
      for (const q of [-0.05, 0.03]) chalk([[q, 0.55], [q + 0.02, 0.6], [q - 0.01, 0.66]], [0.6, 0.75, 0.8]) // prettier-ignore
      chalk([[-0.18, 0.82], [0.18, 0.82]], look.flower) // prettier-ignore
      chalk([[-0.12, 0.26], [0.12, 0.26]], [0.85, 0.7, 0.3]) // prettier-ignore
    }) // prettier-ignore
    y.solid(0, 0, 0.32, 1, 0.27)
    if (y.full > 0.6) potted(y, [0.55, 0, 0.05], 0.85)
    return
  }
  if (form === 3) {
    // a round pillar for posters, a little hat over it
    turned(put.stone, 0, 0, [[0.46, 0], [0.46, 0.22], [0.42, 0.26]], 14, look.stone, { foot: true, top: true, surf: 1 }) // prettier-ignore
    turned(put.trim, 0, 0, [[0.39, 0.25], [0.39, 2.0]], 14, look.trim, { foot: true, top: true }) // prettier-ignore
    const n = y.n(10, 6)
    for (let k = 0; k < n; k++) {
      const a = (Math.floor(k / 2) / Math.ceil(n / 2)) * TAU + (k % 2) * 0.35
      const c = d.pick([look.accent, look.flower, PAPER, [0.8, 0.62, 0.25] as V3, look.door])
      y.sub([Math.sin(a) * 0.395, k % 2 ? 0.75 : 1.45, Math.cos(a) * 0.395], a, () => {
        box3(as(y.put, 'trim', 'paper'), [0, 0, 0], X, UP, Z, [-0.16, 0.16], [-0.24, 0.24], [-0.03, 0.006], c, 0)
        logBetween(as(y.put, 'trim', 'paper'), [0, 0.07, -0.01], [0, 0.07, 0.0085], 0.095, mix(c, WHITE, 0.6), mix(c, WHITE, 0.6), 10) // prettier-ignore
        for (const v of [-0.1, -0.16]) box3(as(y.put, 'trim', 'paper'), [0, v, 0], X, UP, Z, [-0.1, 0.1], [-0.01, 0.01], [0, 0.0095], dark(c, 0.35), 0)
      })
    }
    turned(put.metal, 0, 0, [[0.5, 2.0], [0.52, 2.06], [0.42, 2.12]], 14, look.accent, { foot: true, top: true }) // prettier-ignore
    turned(put.metal, 0, 0, [[0.42, 2.11], [0.36, 2.3], [0.14, 2.45], [0.05, 2.5], [0.05, 2.58], [0, 2.66]], 14, dark(look.accent, 0.85), { foot: true }) // prettier-ignore
    y.solid(0, 0, 0.45, 2, 0.45)
    y.mark('wall', [0, 1.1, 0.4], 0)
    return
  }
  const [w, y0, y1] = [0.72, 0.85, 1.72]
  for (const m of [-1, 1]) {
    post(y, m * (w + 0.05), 0, y1 + 0.29, 0.052)
    y.solid(m * (w + 0.05), 0, 0.07, 1.8, 0.07)
  }
  box3(y.raw, [0, 0, 0], X, UP, Z, [-w, w], [y0, y1], [-0.025, 0.025], mix(y.bare(1.1), [0.55, 0.36, 0.18], 0.4))
  for (const v of [y0, y1]) beam(put.wood, [-w, v, 0], [w, v, 0], 0.045, 0.035, y.w(0.96))
  sheets(-w + 0.06, w - 0.06, y0 + 0.07, y1 - 0.07, 0.026)
  y.sub([0, 0, 0], Math.PI / 2, () => {
    gable(y, 0.34, w + 0.24, y1 + 0.1, 0.27)
    for (const m of [-1, 1]) gableWall(y.put.wood, [0.34, y1 + 0.1, 0.27], 0.17, y1 + 0.09, m * (w + 0.05), 0.02, y.w(0.95))
  })
  if (y.full > 0.45) for (const m of [-1, 1]) potted(y, [m * (w + 0.05), 0, 0.26], 0.8)
  y.mark('wall', [0, (y0 + y1) / 2, 0.04], 0, [w, 0.4])
  footGrass(y, w + 0.12, 10, 0.12)
}

export function mail(y: Y, form: number) {
  const { put, look, d } = y
  const c = look.accent
  if (form === 3) {
    // a round pillar, its cap wider
    const r = 0.23
    turned(put.metal, 0, 0, [[r + 0.05, 0], [r + 0.05, 0.1], [r, 0.13], [r, 1.18], [r + 0.045, 1.22], [r + 0.045, 1.28], [r * 0.8, 1.38], [0, 1.42]], 14, (i) => dark(i < 2 ? IRON : c, i < 2 ? 1 : 0.9 + (i % 3) * 0.08), { foot: true }) // prettier-ignore
    box3(put.metal, [0, 1.02, r - 0.03], X, UP, Z, [-0.12, 0.12], [-0.05, 0.05], [0, 0.05], dark(c, 1.15), 0)
    box3(put.trim, [0, 1.02, r - 0.03], X, UP, Z, [-0.09, 0.09], [-0.018, 0.018], [0.04, 0.054], [0.01, 0.01, 0.01], 0)
    box3(as(put, 'trim', 'paper'), [0, 0.78, r - 0.03], X, UP, Z, [-0.07, 0.07], [-0.07, 0.07], [0, 0.04], PAPER, 0)
    hoop(put.metal, [0, 0.5, 0], r, 0.014, dark(c, 1.15), UP, 14)
    y.solid(0, 0, 0.27, 1.4, 0.27)
  } else if (form === 4) {
    // let into a pillar of stones
    for (let k = 0; k < 6; k++) for (const m of [-1, 1]) stone(y, [k % 2 ? m * 0.125 : 0, 0.1 + k * 0.198, k % 2 ? 0 : m * 0.1], k % 2 ? [0.124, 0.1, 0.2] : [0.25, 0.1, 0.099], 0) // prettier-ignore
    stone(y, [0, 1.24, 0], [0.31, 0.055, 0.26])
    box3(put.metal, [0, 0.93, 0.18], X, UP, Z, [-0.17, 0.17], [-0.12, 0.12], [0, 0.045], c, 0)
    box3(put.trim, [0, 0.99, 0.18], X, UP, Z, [-0.12, 0.12], [-0.014, 0.014], [0.03, 0.05], [0.01, 0.01, 0.01], 0)
    box3(put.metal, [0, 1.02, 0.225], X, [0, -0.5, 0.86], [0, 0.86, 0.5], [-0.14, 0.14], [0, 0.045], [-0.004, 0.004], dark(c, 1.15), 0)
    if (y.full > 0.35) potted(y, [0, 1.29, 0], 0.8)
    if (y.full > 0.5)
      vine(
        y,
        [
          [0.27, 0, 0.12],
          [0.3, 0.45, 0.14],
          [0.22, 0.95, 0.21],
        ],
        26,
        0.25,
        0.1,
      )
    y.solid(0, 0, 0.26, 1.25, 0.21)
  } else {
    const H = 1.02
    if (d.yes(0.5) && !y.painted)
      put.wood.add(pipe([[0.02, 0, 0], [-0.03, 0.5, 0], [0, H, 0]], [0.06, 0.048, 0.05], { seg: 7, ends: ['flat', 'flat'], colour: () => look.wood, cut: () => CREAM })) // prettier-ignore
    else post(y, 0, 0, H, 0.045)
    beam(put.wood, [0, H - 0.3, -0.02], [0, H - 0.02, 0.2], 0.022, 0.022, y.w(0.9))
    box3(put.wood, [0, H, 0], X, UP, Z, [-0.12, 0.12], [-0.025, 0.01], [-0.26, 0.26], y.w())
    if (form === 2) {
      // a little house for letters, like the house it belongs to
      box3(put.wood, [0, H, 0], X, UP, Z, [-0.14, 0.14], [0.008, 0.23], [-0.2, 0.2], look.wall)
      for (const m of [-1, 1]) gableEnd(put.wood, 0.14, H + 0.227, 0.115, m * 0.186, 0.014, look.wall)
      gable(y, 0.2, 0.25, H + 0.18, 0.17, y.cover === 'tile' ? 'shingle' : y.cover)
      box3(put.trim, [0, H + 0.09, 0.2], X, UP, Z, [-0.05, 0.05], [-0.075, 0.075], [-0.01, 0.012], look.door, 0)
      box3(put.trim, [0, H + 0.2, 0.2], X, UP, Z, [-0.075, 0.075], [-0.01, 0.01], [-0.01, 0.01], [0.01, 0.01, 0.01], 0)
      bead(put.trim, [0.03, H + 0.09, 0.214], 0.009, [0.6, 0.42, 0.1], 1, 4)
      for (const m of [-1, 1]) for (const z of [-0.08, 0.08]) box3(put.trim, [m * 0.14, H + 0.13, z], X, UP, Z, [-0.012, 0.012], [-0.04, 0.04], [-0.035, 0.035], mix([0.2, 0.28, 0.3], WHITE, 0.2), 0)
    } else {
      // of tin, round above, its flag up
      const n = 8
      const arc = (z: number, q: number): V3[] => [[-q, H + 0.01, z], [q, H + 0.01, z], ...Array.from({ length: n + 1 }, (_, k): V3 => [Math.cos((k / n) * Math.PI) * q, H + 0.15 + Math.sin((k / n) * Math.PI) * q, z])] // prettier-ignore
      const slab = (z0: number, z1: number, q: number, k0: V3) => {
        const [a, b] = [arc(z0, q), arc(z1, q)]
        face(put.metal, b, dark(k0, 1.05), 0)
        face(put.metal, [...a].reverse(), dark(k0, 1.05), 0)
        a.forEach((p, k) => face(put.metal, [p, a[(k + 1) % a.length], b[(k + 1) % a.length], b[k]], dark(k0, 0.85 + 0.3 * Math.sin((k / a.length) * 3)), 0))
      }
      slab(-0.26, 0.25, 0.13, c)
      slab(0.245, 0.27, 0.138, dark(c, 0.9))
      box3(put.metal, [0, H + 0.21, 0.268], X, UP, Z, [-0.025, 0.025], [-0.03, 0.03], [0, 0.03], dark(c, 1.3), 0)
      stick(put.metal, [0.135, H + 0.12, 0.05], [0.142, H + 0.36, 0.05], 0.007, IRON)
      box3(put.trim, [0.142, H + 0.33, 0.05], X, UP, Z, [-0.006, 0.006], [-0.035, 0.035], [-0.09, 0.0], look.flower, 0)
    }
    if (y.full > 0.3)
      for (let k = 0; k < y.n(4 + y.full * 6, 2); k++)
        bloom(y, [Math.sin(k * 1.9) * d.in(0.12, 0.28), 0, Math.cos(k * 1.9) * d.in(0.12, 0.28)], d.in(0.2, 0.42), k % 3 ? look.flower : mix(look.flower, WHITE, 0.6), 0.055)
    if (y.full > 0.65)
      vine(
        y,
        [
          [0.08, 0, 0.05],
          [-0.06, 0.35, 0.06],
          [0.06, 0.7, 0.05],
          [-0.05, 0.95, 0.05],
        ],
        26,
        0.25,
        0.1,
      )
    y.solid(0, 0, 0.1, 1.2, 0.2)
  }
  footGrass(y, 0.27, 9)
}

export function statue(y: Y, form: number, bird: (p: V3, turn: number) => void) {
  const { put, look, d } = y
  const c = mix(look.stone, WHITE, 0.15)
  const s = put.stone
  const base = (r: number, h: number) => {
    stone(y, [0, 0.07, 0], [r + 0.12, 0.075, r + 0.12], 0, dark(c, 0.88))
    box3(s, [0, 0, 0], X, UP, Z, [-r, r], [0.13, h - 0.07], [-r, r], c, 1)
    stone(y, [0, h - 0.04, 0], [r + 0.07, 0.05, r + 0.07], 0, dark(c, 1.06))
    y.solid(0, 0, r + 0.1, h + 0.4, r + 0.1)
  }
  if (form === 2) {
    // an urn, flowers falling from it
    base(0.24, 0.72)
    turned(s, 0, 0, [[0.16, 0.7], [0.09, 0.8], [0.1, 0.84], [0.25, 0.98], [0.28, 1.12], [0.22, 1.2], [0.31, 1.27], [0.29, 1.3], [0.1, 1.26]], 14, (i) => dark(c, 0.85 + (i % 5) * 0.06), { foot: true, top: true, surf: 1 }) // prettier-ignore
    for (let k = 0; k < y.n(6 + y.full * 9, 4); k++) bloom(y, [Math.sin(k * 2.4) * 0.17, 1.25, Math.cos(k * 2.4) * 0.17], d.in(0.12, 0.32), k % 3 ? look.flower : mix(look.flower, WHITE, 0.6), 0.065)
    for (const a of [0.6, 2.7, 4.6]) vine(y, [[Math.sin(a) * 0.2, 1.26, Math.cos(a) * 0.2], [Math.sin(a) * 0.36, 1.26, Math.cos(a) * 0.36], [Math.sin(a) * 0.4, 0.98, Math.cos(a) * 0.4]], 12, 0.2, 0.09) // prettier-ignore
  } else if (form === 3) {
    // a hare sitting up, or a bear with a fish: stone, worn round
    base(0.26, 0.5)
    const egg = (p: V3, r: V3, tilt = 0) => {
      const b = block(1, 1, 1, 0.55)
      for (let k = 0; k < b.p.length; k += 3) {
        const l = Math.hypot(b.p[k], b.p[k + 1], b.p[k + 2])
        for (let j = 0; j < 3; j++) b.p[k + j] /= l
      }
      s.add(b.fill(dark(c, d.in(0.95, 1.04))).surface(1).place(p, [tilt, 0, 0], r)) // prettier-ignore
    }
    const y0 = 0.465
    if (d.yes(0.6)) {
      egg([0, y0 + 0.2, -0.03], [0.17, 0.22, 0.19])
      egg([0, y0 + 0.42, 0.02], [0.12, 0.17, 0.12])
      egg([0, y0 + 0.61, 0.06], [0.095, 0.09, 0.115])
      for (const m of [-1, 1]) {
        egg([m * 0.045, y0 + 0.79, 0.0], [0.032, 0.14, 0.022], -0.2)
        egg([m * 0.12, y0 + 0.09, 0.08], [0.07, 0.07, 0.15])
        egg([m * 0.07, y0 + 0.38, 0.13], [0.03, 0.09, 0.035], 0.5)
        bead(put.trim, [m * 0.075, y0 + 0.64, 0.125], 0.014, dark(c, 0.3), 1, 5)
      }
      egg([0, y0 + 0.11, -0.19], [0.07, 0.07, 0.06])
    } else {
      egg([0, y0 + 0.24, 0], [0.2, 0.27, 0.19])
      egg([0, y0 + 0.565, 0.035], [0.14, 0.14, 0.14])
      egg([0, y0 + 0.55, 0.16], [0.06, 0.05, 0.06])
      for (const m of [-1, 1]) {
        egg([m * 0.1, y0 + 0.69, 0.02], [0.045, 0.045, 0.028])
        egg([m * 0.13, y0 + 0.06, 0.12], [0.075, 0.065, 0.13])
        egg([m * 0.17, y0 + 0.33, 0.1], [0.055, 0.12, 0.06], 0.7)
        bead(put.trim, [m * 0.055, y0 + 0.61, 0.155], 0.014, dark(c, 0.3), 1, 5)
      }
      bead(put.trim, [0, y0 + 0.565, 0.215], 0.02, dark(c, 0.3), 0.8, 5)
    }
  } else if (form === 4) {
    // a ball of rings on a pillar
    base(0.2, 0.42)
    turned(s, 0, 0, [[0.15, 0.4], [0.1, 0.5], [0.09, 0.88], [0.15, 0.95], [0.15, 1.0]], 10, c, { foot: true, top: true, surf: 1 }) // prettier-ignore
    const g: V3 = [0.5, 0.32, 0.09]
    stick(put.metal, [0, 0.98, 0], [0, 1.1, 0], 0.02, g)
    hoop(put.metal, [0, 1.36, 0], 0.27, 0.014, g, UP, 18)
    hoop(put.metal, [0, 1.36, 0], 0.27, 0.014, dark(g, 0.9), X, 18)
    hoop(put.metal, [0, 1.36, 0], 0.26, 0.014, dark(g, 1.1), [0, 0.5, 0.866], 18)
    stick(put.metal, [-0.0, 1.05, -0.17], [0, 1.72, 0.19], 0.01, g)
    bead(put.metal, [0, 1.36, 0], 0.045, g, 1, 7)
  } else if (form === 5) {
    // a garden's small man with a red hat (dressed: a coat, trousers, boots)
    const [coat, legs] = [look.accent, dark(look.wood, 0.8)]
    stone(y, [0, 0.05, 0], [0.24, 0.055, 0.2], 0.2)
    const t = put.trim
    for (const m of [-1, 1]) {
      logBetween(t, [m * 0.055, 0.12, 0], [m * 0.055, 0.25, 0], 0.052, legs, legs, 7)
      bead(t, [m * 0.06, 0.13, 0.03], 0.062, [0.08, 0.05, 0.03], 0.7, 7)
      t.add(pipe([[m * 0.06, 0.42, 0], [m * 0.17, 0.33, 0.04], [m * 0.13, 0.27, 0.1]], [0.042, 0.04, 0.034], { seg: 6, ends: ['flat', 'flat'], colour: () => dark(coat, 0.9), cut: () => coat })) // prettier-ignore
      bead(t, [m * 0.125, 0.265, 0.115], 0.034, [0.75, 0.5, 0.36], 1, 6)
    }
    turned(t, 0, 0, [[0.11, 0.2], [0.135, 0.27], [0.12, 0.38], [0.07, 0.46]], 10, (i) => dark(coat, 0.85 + i * 0.06), { foot: true, top: true }) // prettier-ignore
    hoop(t, [0, 0.285, 0], 0.128, 0.013, [0.1, 0.06, 0.03], UP, 10)
    bead(t, [0, 0.52, 0.01], 0.088, [0.78, 0.54, 0.4], 0.95, 9)
    t.add(
      pipe(
        [
          [0, 0.51, 0.055],
          [0, 0.42, 0.095],
          [0, 0.31, 0.12],
        ],
        [0.075, 0.066, 0.006],
        { seg: 7, ends: ['flat', 'flat'], colour: () => [0.82, 0.8, 0.75], cut: () => [0.82, 0.8, 0.75] },
      ),
    )
    bead(t, [0, 0.535, 0.1], 0.02, [0.75, 0.36, 0.26], 1, 5)
    for (const m of [-1, 1]) bead(t, [m * 0.033, 0.56, 0.08], 0.0105, [0.02, 0.02, 0.02], 1, 4)
    t.add(pipe([[0, 0.565, 0], [0, 0.68, -0.012], [0.015, 0.8, -0.03], [0.04, 0.88, -0.03]], [0.098, 0.065, 0.032, 0.004], { seg: 9, ends: ['flat', 'flat'], colour: () => look.flower, cut: () => look.flower })) // prettier-ignore
    if (d.yes()) {
      stick(y.raw, [0.17, 0.1, 0.13], [0.15, 0.62, 0.13], 0.011, y.bare(1.2))
      lantern(y, [0.15, 0.62, 0.17], 0.55)
      stick(put.metal, [0.15, 0.61, 0.13], [0.15, 0.615, 0.175], 0.006, IRON)
    } else {
      bead(as(put, 'trim', 'food'), [-0.22, 0.17, 0.08], 0.075, [0.7, 0.08, 0.05], 0.7, 9)
      logBetween(as(put, 'trim', 'food'), [-0.22, 0.09, 0.08], [-0.22, 0.16, 0.08], 0.03, CREAM, CREAM, 6)
    }
    y.solid(0, 0, 0.22, 0.8, 0.2)
  } else {
    // a sundial
    turned(s, 0, 0, [[0.3, 0], [0.3, 0.1], [0.2, 0.14], [0.13, 0.24], [0.1, 0.55], [0.13, 0.74], [0.22, 0.82], [0.32, 0.86], [0.34, 0.92], [0, 0.93]], 12, (i) => dark(c, [0.85, 1, 0.9, 0.85, 0.95, 0.95, 0.9, 1.05, 1.1, 1.1][i]), { foot: true, surf: 1 }) // prettier-ignore
    const g: V3 = [0.48, 0.31, 0.09]
    turned(as(put, 'metal', 'brass'), 0, 0, [[0.24, 0.92], [0.24, 0.935], [0, 0.936]], 16, g, { foot: true }) // prettier-ignore
    // its hand: a thin wedge
    const w: V3[] = [[-0.006, 0.93, -0.13], [-0.006, 0.93, 0.14], [-0.006, 1.13, -0.13]] // prettier-ignore
    const e = w.map((p): V3 => [0.006, p[1], p[2]])
    face(as(put, 'metal', 'brass'), w, g, 0)
    face(as(put, 'metal', 'brass'), [...e].reverse(), g, 0)
    w.forEach((p, k) => face(as(put, 'metal', 'brass'), [w[(k + 1) % 3], p, e[k], e[(k + 1) % 3]], dark(g, 1.2), 0))
    for (let k = 0; k < 12; k++)
      box3(
        put.trim,
        [Math.sin(k * 0.5236) * 0.2, 0.935, Math.cos(k * 0.5236) * 0.2],
        [Math.cos(k * 0.5236), 0, -Math.sin(k * 0.5236)],
        UP,
        [Math.sin(k * 0.5236), 0, Math.cos(k * 0.5236)],
        [-0.006, 0.006],
        [-0.004, 0.005],
        [-0.02, 0.02],
        dark(g, 0.3),
        0,
      )
    y.solid(0, 0, 0.3, 0.93, 0.3)
  }
  if (y.full > 0.55 && form !== 5 && form !== 2) bird(form === 4 ? [0, 1.632, 0] : form === 3 ? [0.26, 0.508, 0.22] : [0.21, 0.924, 0.18], 0.4)
  if (form !== 5 && y.full > 0.3) for (let k = 0; k < y.n(6, 2); k++) bloom(y, [Math.sin(k * 1.1) * 0.44, 0, Math.cos(k * 1.1) * 0.44], d.in(0.12, 0.26), look.flower)
  footGrass(y, form === 5 ? 0.27 : 0.4, 12)
}

export function flag(y: Y, form: number) {
  const { put, look, d } = y
  const [a, b, c] = [look.accent, mix(look.trim, WHITE, 0.4), look.flower]
  if (form === 2) {
    // strings of little flags between two poles
    const L = 2.3
    for (const m of [-1, 1]) {
      pole(put.wood, [m * L, 0, 0], [m * L * 0.99, 2.5, 0], 0.04, y.painted ? b : y.bare(), 7)
      bead(put.trim, [m * L * 0.99, 2.53, 0], 0.06, c, 1, 7)
      y.solid(m * L, 0, 0.06, 2.4, 0.06)
    }
    const rows = y.full > 0.5 ? 2 : 1
    for (let r = 0; r < rows; r++) {
      const [p, q]: V3[] = [[-L * 0.99, 2.45 - r * 0.42, 0], [L * 0.99, 2.45 - r * 0.42, 0]] // prettier-ignore
      const sag = 0.24
      rope(y, p, q, sag, 0.007, [0.7, 0.66, 0.58], as(put, 'trim', 'rope'), 14)
      const n = 14
      for (let k = 0; k < n; k++) {
        const at2 = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] - 4 * sag * t * (1 - t), 0]
        const [t0, t1] = [(k + 0.12) / n, (k + 0.88) / n]
        const [u, v] = [at2(t0), at2(t1)]
        const w = d.in(-0.07, 0.07)
        face(put.cloth, r ? [u, [u[0], u[1] - 0.17, w], [v[0], v[1] - 0.17, w * 0.7], v] : [u, [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 - 0.27, w], v], [a, b, c, mix(c, [0.9, 0.7, 0.1], 0.7)][(k + r) % 4], 0) // prettier-ignore
      }
    }
    if (y.full > 0.7) for (const t of [0.25, 0.5, 0.75]) lantern(y, [-L + 2 * L * t, 2.45 - 4 * 0.24 * t * (1 - t) + 0.008, 0], 0.8)
    footGrass(y, 0.1, 0)
    return
  }
  if (form === 3) {
    // a sleeve that shows the wind
    pole(put.metal, [0, 0, 0], [0, 2.9, 0], 0.03, STEEL, 7)
    hoop(put.metal, [0.12, 2.82, 0], 0.12, 0.01, IRON, X, 10)
    stick(put.metal, [0, 2.82, 0], [0.12, 2.94, 0], 0.007, IRON)
    stick(put.metal, [0, 2.8, 0], [0.12, 2.7, 0], 0.007, IRON)
    const n = 10
    const m = 6
    const p = (i: number, k: number): V3 => {
      const t = i / m
      const r = 0.12 - 0.055 * t
      const e = (k / n) * TAU
      return [0.12 + 0.95 * t, 2.82 - 0.14 * t * t + Math.cos(e) * r + 0.02 * Math.sin(t * 9), Math.sin(e) * r + 0.03 * Math.sin(t * 7)]
    }
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) face(put.cloth, [p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)].reverse(), i % 2 ? b : a, 0)
    y.solid(0, 0, 0.05, 2.8, 0.05)
  } else if (form === 4) {
    // little windmills on sticks
    const n = 1 + Math.round(y.full * 3)
    for (let k = 0; k < n; k++) {
      const [x, z, h] = [k ? Math.sin(k * 2.3) * 0.4 : 0, k ? Math.cos(k * 2.3) * 0.3 : 0, 1.05 - k * 0.16 + d.in(-0.05, 0.05)]
      pole(put.wood, [x, 0, z], [x, h, z], 0.014, mix(CREAM, WHITE, 0.4), 5)
      const N = 6
      const r = 0.23 - k * 0.02
      for (let i = 0; i < N; i++) {
        const e = (j: number, q: number, o: number): V3 => [x + Math.cos((j / N) * TAU + k) * q, h - 0.02 + Math.sin((j / N) * TAU + k) * q, z + 0.035 + o]
        face(put.cloth, [e(0, 0, 0.02), e(i, r, 0), e(i + 0.5, r * 0.72, 0.045)], i % 2 ? b : [a, c][k % 2], 0) // prettier-ignore
        face(put.cloth, [e(0, 0, 0.02), e(i + 0.5, r * 0.72, 0.045), e(i + 0.62, r * 0.42, 0.045)], dark(i % 2 ? b : [a, c][k % 2], 0.75), 0) // prettier-ignore
      }
      logBetween(put.trim, [x, h - 0.02, z], [x, h - 0.02, z + 0.07], 0.018, look.door, look.door, 6)
    }
    for (let k = 0; k < y.n(5, 2); k++) bloom(y, [d.in(-0.4, 0.4), 0, d.in(-0.3, 0.3)], d.in(0.15, 0.3), c)
  } else {
    // a tall pole and one flag in the wind
    const H = 3.6
    round2(y)
    pole(put.wood, [0, 0.1, 0], [0, H, 0], 0.035, y.painted ? b : y.bare(1.1), 8)
    bead(put.trim, [0, H + 0.04, 0], 0.07, [0.62, 0.42, 0.1], 1, 8)
    const [nu, nv] = [y.n(8, 4), 3]
    const f = (s: number, t: number): V3 => [0.022 + 1.15 * s, H - 0.1 - 0.72 * t - 0.1 * s * s, 0.12 * Math.sin(s * 5.5 + t) * s]
    // (of no country)
    const kind = d.pick(['corner', 'slant', 'sun', 'check'] as const)
    sheet(y, nu, nv, f, (i, j) =>
      kind === 'corner' ? (j < 2 && i < nu * 0.4 ? c : j === 2 ? b : a) : kind === 'slant' ? [a, b, c, b][(i + j) % 4] : kind === 'check' ? (((i >> 1) + j) % 2 ? b : a) : a,
    )
    if (kind === 'sun') for (const m of [-1, 1]) y.sub([...f(0.45, 0.5)], 0.35, () => turned(y.put.cloth, 0, m * 0.012, [[0.0, -0.17], [0.17, 0], [0, 0.17]], 3, b)) // prettier-ignore
    rope(y, [0.055, H - 0.05, 0.01], [0.05, 1.1, 0.03], 0, 0.005, CREAM)
    stick(put.metal, [0.03, 1.1, 0.01], [0.07, 1.1, 0.04], 0.012, IRON)
    y.solid(0, 0, 0.12, H, 0.12)
  }
  footGrass(y, form === 1 ? 0.3 : 0.12, 8)
}
const round2 = (y: Y) => {
  for (let k = 0; k < 6; k++) stone(y, [Math.sin(k * 1.047) * 0.19, 0.08, Math.cos(k * 1.047) * 0.19], [0.1, 0.085, 0.085], k * 1.047)
  turned(
    y.put.stone,
    0,
    0,
    [
      [0.16, 0.02],
      [0.13, 0.17],
      [0, 0.18],
    ],
    8,
    dark(y.look.stone, 0.8),
    { foot: true, surf: 1 },
  )
}

/** A bicycle: its wheels along x, its front to +x. */
export function bike(y: Y, c: V3, holds: Good | null) {
  const { put, look } = y
  const m = put.metal
  const r = 0.33
  // (a flat of the wheel on the ground)
  const n = 4 * Math.max(2, Math.round(y.n(18, 8) / 4))
  const B: V3 = [-0.52, r, 0]
  const F: V3 = [0.55, r, 0]
  for (const p of [B, F]) {
    hoop(m, p, r - 0.012, 0.017, [0.02, 0.02, 0.022], Z, n, 4)
    hoop(m, p, r - 0.034, 0.009, STEEL, Z, n, 3)
    for (let i = 0; i < y.n(6, 3); i++)
      stick(
        m,
        [p[0] - Math.cos(i * 0.524) * (r - 0.03), p[1] - Math.sin(i * 0.524) * (r - 0.03), 0],
        [p[0] + Math.cos(i * 0.524) * (r - 0.03), p[1] + Math.sin(i * 0.524) * (r - 0.03), 0],
        0.0025,
        STEEL,
      )
    logBetween(m, [p[0], p[1], -0.045], [p[0], p[1], 0.045], 0.02, STEEL, STEEL, 6)
  }
  const [P, S, H]: V3[] = [[-0.06, 0.29, 0], [-0.2, 0.78, 0], [0.38, 0.82, 0]] // prettier-ignore
  const D: V3 = [0.41, 0.66, 0]
  for (const [a, b, t] of [
    [P, S, 0.017],
    [S, H, 0.017],
    [P, D, 0.019],
    [H, D, 0.02],
  ] as [V3, V3, number][])
    tube(m, [a, b], t, c, 6)
  for (const z of [-0.035, 0.035]) {
    tube(
      m,
      [
        [P[0], P[1], 0],
        [B[0], B[1], z],
      ],
      0.01,
      c,
      4,
    )
    tube(
      m,
      [
        [S[0], S[1] - 0.05, 0],
        [B[0], B[1], z],
      ],
      0.009,
      c,
      4,
    )
    tube(
      m,
      [
        [D[0], D[1] + 0.01, 0],
        [0.46, 0.5, z],
        [F[0], F[1], z],
      ],
      0.011,
      c,
      4,
    )
  }
  // saddle, bars, pedals, guard
  stick(m, S, [-0.225, 0.885, 0], 0.012, STEEL)
  as(put, 'trim', 'cloth').add(pipe([[-0.36, 0.895, 0], [-0.27, 0.9, 0], [-0.1, 0.89, 0]], [0.07, 0.075, 0.022], { seg: 6, ends: ['flat', 'flat'], ring: (_, a) => (Math.abs(Math.sin(a)) > 0.8 ? 0.4 : 1), colour: () => [0.2, 0.1, 0.045] })) // prettier-ignore
  stick(m, H, [0.365, 0.95, 0], 0.012, STEEL)
  tube(m, [[0.24, 0.96, -0.27], [0.34, 0.97, -0.17], [0.37, 0.95, 0], [0.34, 0.97, 0.17], [0.24, 0.96, 0.27]], 0.011, STEEL, 5) // prettier-ignore
  for (const z of [-1, 1]) logBetween(put.trim, [0.25, 0.96, z * 0.255], [0.18, 0.957, z * 0.3], 0.018, [0.2, 0.1, 0.045], [0.2, 0.1, 0.045], 5)
  hoop(m, [P[0], P[1], 0.03], 0.085, 0.008, STEEL, Z, 10, 3)
  for (const z of [-1, 1]) {
    stick(m, [P[0], P[1], z * 0.02], [P[0] + z * 0.12, P[1] - z * 0.1, z * 0.07], 0.009, STEEL)
    box3(as(put, 'trim', 'iron'), [P[0] + z * 0.12, P[1] - z * 0.1, z * 0.12], X, UP, Z, [-0.045, 0.045], [-0.012, 0.012], [-0.05, 0.05], IRON, 0)
  }
  stick(m, [P[0], P[1] + 0.08, 0.035], [B[0], B[1] + 0.04, 0.035], 0.005, IRON)
  stick(m, [P[0], P[1] - 0.08, 0.035], [B[0], B[1] - 0.04, 0.035], 0.005, IRON)
  tube(
    m,
    Array.from({ length: 6 }, (_, i): V3 => [B[0] - Math.cos(i * 0.42 - 0.2) * (r + 0.012), B[1] + Math.sin(i * 0.42 - 0.2) * (r + 0.012), 0]),
    0.014,
    c,
    4,
  )
  if (holds) {
    basket(y, [0.6, 0.74, 0], 0.15, 0.17, null)
    if (holds === 'flower')
      for (let i = 0; i < y.n(7, 4); i++) bloom(y, [0.6 + Math.sin(i * 2) * 0.07, 0.83, Math.cos(i * 2) * 0.07], y.d.in(0.12, 0.2), i % 2 ? look.flower : mix(look.flower, WHITE, 0.6), 0.05)
    else heap(y, [0.6, 0.86, 0], 0.09, 0.09, holds, 5)
    stick(m, [0.52, 0.84, 0], [0.36, 0.86, 0], 0.01, IRON)
  }
}
export function bikes(y: Y, form: number) {
  const { put, look, d } = y
  const cols: V3[] = [look.accent, look.flower, mix(look.trim, WHITE, 0.3), look.door]
  if (form === 2) {
    // one, leaning on a post with a pot by it
    post(y, -0.1, -0.24, 1.05, 0.05)
    beam(put.wood, [-0.85, 0.95, -0.24], [0.75, 0.95, -0.24], 0.03, 0.045, y.w())
    for (const x of [-0.8, 0.7]) post(y, x, -0.24, 1.05, 0.05)
    y.sub([0, 0, 0], 0, () => {
      bike(y, cols[0], d.pick(['flower', 'flower', 'bread', 'apple']))
      // (it leans on the bar)
      for (const s of Object.values(y.put)) if (s.p.length) s.warp((a, b, c) => [a, b * 0.982, c - b * 0.19 + 0.02])
    })
    for (const s of [put.metal]) s.warp((a, b, c) => [a, Math.max(b, 0), c])
    if (y.full > 0.4) potted(y, [0.95, 0, -0.1], 1)
    y.solid(0, 0, 0.9, 1, 0.2)
  } else {
    // hoops in a row, a few taken
    const n = 4
    const gap = 0.46
    const c = y.painted ? dark(look.accent, 0.7) : STEEL
    for (let k = 0; k < n; k++) {
      const z = (k - (n - 1) / 2) * gap
      if (form === 3) for (const x of [-0.05, 0.05]) post(y, 0.55 + x * 2.4, z, 0.62, 0.028, y.w(), 0)
      else tube(put.metal, [[0.25, 0, z], [0.25, 0.5, z], [0.33, 0.68, z], [0.5, 0.74, z], [0.67, 0.68, z], [0.75, 0.5, z], [0.75, 0, z]], 0.02, c, 6) // prettier-ignore
    }
    if (form === 3) for (const x of [0.43, 0.67]) beam(put.wood, [x, 0.6, (-n * gap) / 2], [x, 0.6, (n * gap) / 2], 0.022, 0.03, y.w(0.95))
    const taken = y.full > 0.65 ? [0, 1, 3] : y.full > 0.3 ? [0, 2] : [1]
    if (y.fine < 0.6) taken.length = 1
    taken.forEach((k, i) => y.sub([0, 0, (k - (n - 1) / 2) * gap + (form === 3 ? 0.0 : 0.07)], 0, () => bike(y, cols[i % 4], i === 1 ? 'flower' : null)))
    y.solid(0, 0, 0.9, 0.9, 0.95)
  }
}

export function bus(y: Y, form: number) {
  const { put, look, d } = y
  // the sign of a stop: a round plate on its pole
  const stop = (x: number, z: number) => {
    pole(put.metal, [x, 0, z], [x, 2.35, z], 0.025, STEEL, 6)
    logBetween(put.trim, [x, 2.2, z - 0.014], [x, 2.2, z + 0.014], 0.19, look.accent, look.accent, 16)
    logBetween(put.trim, [x, 2.2, z - 0.019], [x, 2.2, z + 0.019], 0.145, PAPER, PAPER, 16)
    // a bus on it: a body and two wheels
    for (const m of [-1, 1]) {
      box3(put.trim, [x, 2.205, z + m * 0.02], X, UP, Z, [-0.09, 0.09], [-0.04, 0.05], [-0.004, 0.004], look.accent, 0)
      for (const u of [-0.055, 0, 0.055]) box3(put.trim, [x + u, 2.225, z + m * 0.024], X, UP, Z, [-0.02, 0.02], [-0.016, 0.016], [-0.004, 0.004], PAPER, 0)
      for (const u of [-0.05, 0.05]) logBetween(put.trim, [x + u, 2.16, z + m * 0.02 - 0.006], [x + u, 2.16, z + m * 0.02 + 0.006], 0.022, IRON, IRON, 7)
    }
    box3(as(put, 'trim', 'paper'), [x, 1.5, z + 0.03], X, UP, Z, [-0.12, 0.12], [-0.17, 0.17], [-0.01, 0.01], PAPER, 0)
    for (let i = 0; i < 5; i++) box3(as(put, 'trim', 'paper'), [x, 1.6 - i * 0.05, z + 0.03], X, UP, Z, [-0.09, i % 2 ? 0.03 : 0.09], [-0.007, 0.007], [0.005, 0.013], [0.25, 0.23, 0.21], 0)
    y.solid(x, z, 0.06, 2.3, 0.06)
  }
  const [w, D, H] = [1.35, 0.62, 2.15]
  if (form === 2) {
    // steel and glass
    for (const m of [-1, 1])
      for (const z of [-D, D * 0.7])
        tube(
          put.metal,
          [
            [m * w, 0, z],
            [m * w, z < 0 ? H : H + 0.12, z],
          ],
          0.03,
          dark(STEEL, 0.6),
          6,
        )
    const glass = (a: V3, b: V3, y0: number, y1: number) => {
      const s = put.water
      const l = Math.hypot(b[0] - a[0], b[2] - a[2])
      const [u, n]: V3[] = [[(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l], [(a[2] - b[2]) / l, 0, (b[0] - a[0]) / l]] // prettier-ignore
      box3(s, a, u, UP, n, [0.05, l - 0.05], [y0, y1], [-0.008, 0.008], [0.5, 0.64, 0.66], 0)
      for (const h of [y0, y1]) beam(put.metal, [a[0], h, a[2]], [b[0], h, b[2]], 0.014, 0.018, dark(STEEL, 0.6), 0)
    }
    glass([-w, 0, -D], [0, 0, -D], 0.3, H - 0.15)
    glass([0, 0, -D], [w, 0, -D], 0.3, H - 0.15)
    glass([-w, 0, -D], [-w, 0, D * 0.7], 0.3, H - 0.15)
    tube(put.metal, [[0, 0, -D], [0, H, -D]], 0.024, dark(STEEL, 0.6), 6) // prettier-ignore
    box3(put.metal, [0, H + 0.05, 0.05], X, [0, 0.094, 0.9956], [0, -0.9956, 0.094], [-w - 0.18, w + 0.18], [-D - 0.18, D + 0.1], [-0.06, 0.02], look.accent, 0) // prettier-ignore
    // a lit poster at the far end
    box3(put.metal, [w, 0, 0], Z, UP, [-1, 0, 0], [-D * 0.6, D * 0.55], [0.35, 1.9], [-0.05, 0.05], dark(STEEL, 0.6), 0)
    for (const m of [-1, 1]) box3(put.glass, [w, 0, 0], Z, UP, [-1, 0, 0], [-D * 0.52, D * 0.47], [0.45, 1.8], m > 0 ? [0.045, 0.056] : [-0.056, -0.045], mix(look.flower, CREAM, 0.55), 0)
    for (const z of [-0.26, 0.24]) box3(put.metal, [w, 0, z], X, UP, Z, [-0.03, 0.03], [0, 0.4], [-0.03, 0.03], dark(STEEL, 0.6), 0)
    y.mark('light', [w - 0.1, 1.2, 0])
    y.sub([-0.2, 0, -D + 0.3], 0, () => {
      box3(y.raw, [0, 0.45, 0], X, UP, Z, [-0.75, 0.75], [-0.05, 0], [-0.17, 0.17], y.bare(1.2))
      for (const m of [-0.5, 0.5]) box3(y.put.metal, [m, 0, 0], X, UP, Z, [-0.03, 0.03], [0, 0.41], [-0.12, 0.12], dark(STEEL, 0.6), 0)
      y.mark('sit', [0, 0.45, 0], 0, [0.75, 0.17])
    })
    y.solid(0, -D, w, H, 0.06)
    stop(w + 0.45, 0.5)
  } else if (form === 3) {
    // three walls of stone, a roof on them
    const c = look.stone
    box3(put.stone, [0, 0, -D], X, UP, Z, [-w, w], [0, 1.95], [-0.13, 0.13], c, 1)
    for (const m of [-1, 1]) box3(put.stone, [m * (w - 0.13), 0, 0], X, UP, Z, [-0.13, 0.13], [0.0, 1.95], [-D + 0.12, D * 0.6], dark(c, 0.96), 1)
    for (const m of [-1, 1]) box3(put.trim, [m * (w - 0.13), 1.25, 0.02], X, UP, Z, [-0.135, 0.135], [-0.22, 0.22], [-0.16, 0.16], [0.1, 0.085, 0.07], 0)
    beam(put.wood, [-w, 1.98, D * 0.55], [w, 1.98, D * 0.55], 0.06, 0.07, y.w())
    y.sub([0, 0, -0.05], Math.PI / 2, () => {
      gable(y, D + 0.32, w + 0.16, 1.88, 0.62)
      for (const m of [-1, 1]) gableWall(y.put.wood, [D + 0.32, 1.88, 0.62], D + 0.14, 1.93, m * (w - 0.1), 0.05, y.w(0.95))
    })
    y.sub([0, 0, -D + 0.34], 0, () => seat(y, 0.95, false))
    if (y.full > 0.4) hang(y, [w - 0.35, 1.93, D * 0.55], 0.85)
    if (y.full > 0.5) potted(y, [-w + 0.05, 0, D * 0.6 + 0.24], 1)
    y.solid(0, -D, w, 1.95, 0.15)
    for (const m of [-1, 1]) y.solid(m * (w - 0.13), 0, 0.14, 1.95, 0.5)
    y.mark('wall', [0, 1.3, -D + 0.14], 0, [0.8, 0.5])
    stop(w + 0.4, 0.55)
  } else {
    // of wood, open to the road
    for (const m of [-1, 1]) for (const z of [-D, D * 0.7]) post(y, m * w, z, z < 0 ? H - 0.12 : H + 0.12, 0.055)
    const n = 15
    for (let k = 0; k < n; k++) box3(put.wood, [-w + 0.05 + ((2 * w - 0.1) * (k + 0.5)) / n, 0, -D], X, UP, Z, [-(w - 0.05) / n + 0.003, (w - 0.05) / n - 0.003], [0.12, H - 0.15], [-0.016, 0.016 + (k % 2) * 0.008], dark(y.painted ? look.wall : look.wood, d.in(0.92, 1.07))) // prettier-ignore
    for (const m of [-1, 1]) for (let k = 0; k < 6; k++) box3(put.wood, [m * w, 0, -D + 0.05 + ((D * 1.7 - 0.1) * (k + 0.5)) / 6], X, UP, Z, [-0.016, 0.016], [0.12, 1.05], [-0.082, 0.082], dark(y.painted ? look.wall : look.wood, d.in(0.92, 1.07))) // prettier-ignore
    for (const m of [-1, 1]) for (const v of [0.12, 1.06]) beam(put.wood, [m * w, v, -D], [m * w, v, D * 0.7], 0.03, 0.03, y.w())
    beam(put.wood, [-w - 0.06, H + 0.1, D * 0.7], [w + 0.06, H + 0.1, D * 0.7], 0.045, 0.055, y.w())
    beam(put.wood, [-w - 0.06, H - 0.14, -D], [w + 0.06, H - 0.14, -D], 0.045, 0.055, y.w())
    const [l, run] = [1.66, Math.sqrt(1.66 ** 2 - 0.3 ** 2)]
    slope(y, [0, H + 0.265, D + 0.2], [0, -0.3 / l, -run / l], [0, run / l, -0.3 / l], w + 0.22, l)
    y.sub([0, 0, -D + 0.32], 0, () => seat(y, 1.05, false))
    // a round window, a timetable
    box3(put.trim, [0.45, 1.45, -D + 0.02], X, UP, Z, [-0.26, 0.26], [-0.2, 0.2], [0, 0.03], look.trim, 0)
    box3(as(put, 'trim', 'paper'), [0.45, 1.45, -D + 0.02], X, UP, Z, [-0.22, 0.22], [-0.16, 0.16], [0.02, 0.035], PAPER, 0)
    for (let i = 0; i < 4; i++) box3(as(put, 'trim', 'paper'), [0.45, 1.55 - i * 0.065, -D + 0.02], X, UP, Z, [-0.17, i % 2 ? 0.05 : 0.17], [-0.01, 0.01], [0.03, 0.039], [0.25, 0.23, 0.21], 0)
    if (y.full > 0.4) hang(y, [-w + 0.4, H + 0.06, D * 0.7], 0.85)
    y.mark('wall', [-0.4, 1.4, -D + 0.03], 0, [0.6, 0.4])
    y.solid(0, -D, w, 2, 0.08)
    for (const m of [-1, 1]) y.solid(m * w, 0.05, 0.08, 1.1, 0.5)
    stop(w + 0.42, 0.5)
  }
  if (y.full > 0.65) bucket(y, [-w - 0.3, 0, 0.3], 1, false)
}
