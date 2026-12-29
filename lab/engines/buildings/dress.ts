import { noise3, Shape, type V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Mark } from '../base/thing'
import { as, at, bar, dark, face, mix, moved, near, plate, stick, turned, WHITE, type Frame, type P2 } from './mesh'
import { arc, type Open } from './walls'

// What is laid on the walls: windows, shutters, doors, steps, lamps, awnings, rails, ivy, and the small things that stand
// by a door. Each is put on a wall's frame, so it goes on any side of any part of a building.

export type PartName = 'wall' | 'upper' | 'stone' | 'roof' | 'trim' | 'glass' | 'leaf'
export type Look = { wall: V3; upper: V3; trim: V3; roof: V3; door: V3; accent: V3; stone: V3; wood: V3; flower: V3 }
export type WindowLook = {
  /** how it is divided: bars up and across */
  up: number
  across: number
  /** what stands round it */
  round: 'none' | 'sill' | 'boards' | 'stone' | 'lintel'
  shutters: 'none' | 'planks' | 'slats' | 'panel'
  /** boxes of flowers under it */
  box: boolean
  frame: V3
  /** curtains behind the panes */
  cloth?: V3
}
export type Yard = {
  put: Record<PartName, Shape>
  look: Look
  d: Dice
  /** seen from far off */
  far?: boolean
  marks: Mark[]
  solids: { at: V3; half: V3 }[]
  /** how much may be spent on each window: 3 all of it … 0 a pane in its frame */
  rich: number
  thrift?: number
}

const IRON: V3 = [0.022, 0.022, 0.025]
const SOIL: V3 = [0.055, 0.035, 0.02]
export const LEAF_DARK: V3 = [0.05, 0.13, 0.045]
export const LEAF_LIGHT: V3 = [0.2, 0.34, 0.09]
const POT: V3 = [0.5, 0.2, 0.1]

/** A frame round an opening: from an outline to another inside it, corner by corner. `back`: closed behind too (it goes
 *  round a hole, not on a pane). */
export function ring(s: Shape, f: Frame, outer: readonly P2[], inner: readonly P2[], d0: number, d1: number, c: V3, surf = 0, back = false) {
  const n = outer.length
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    const [a, b, p, q] = [outer[k], outer[j], inner[k], inner[j]]
    face(s, [at(f, ...a, d1), at(f, ...b, d1), at(f, ...q, d1), at(f, ...p, d1)], c, surf)
    face(s, [at(f, ...a, d0), at(f, ...b, d0), at(f, ...b, d1), at(f, ...a, d1)], c, surf)
    face(s, [at(f, ...p, d1), at(f, ...q, d1), at(f, ...q, d0), at(f, ...p, d0)], dark(c, 0.8), surf)
    if (back) face(s, [at(f, ...p, d0), at(f, ...q, d0), at(f, ...b, d0), at(f, ...a, d0)], c, surf)
  }
}
/** A frame in a hole that falls from its sides to the pane: thinner than a ring, and made of less. */
export function bevel(s: Shape, f: Frame, outer: readonly P2[], inner: readonly P2[], d0: number, d1: number, c: V3) {
  outer.forEach((a, k) => {
    const j = (k + 1) % outer.length
    const [b, p, q] = [outer[j], inner[k], inner[j]]
    face(s, [at(f, ...a, d1), at(f, ...b, d1), at(f, ...q, d0), at(f, ...p, d0)], c, 0)
    face(s, [at(f, ...a, d0), at(f, ...b, d0), at(f, ...b, d1), at(f, ...a, d1)], c, 0)
  })
}
/** A thin bar on something flat, its section a triangle: across (from u0 to u1 at height v) or up (from v0 to v1 at u). */
export function lath(s: Shape, f: Frame, a: P2, b: P2, half: number, d: number, out: number, c: V3) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [x, y] = [((b[1] - a[1]) / l) * half, (-(b[0] - a[0]) / l) * half]
  // (its right side, its left, its crest)
  const [r0, r1, l0, l1] = [at(f, a[0] + x, a[1] + y, d), at(f, b[0] + x, b[1] + y, d), at(f, a[0] - x, a[1] - y, d), at(f, b[0] - x, b[1] - y, d)]
  const [t0, t1] = [at(f, ...a, d + out), at(f, ...b, d + out)]
  face(s, [r0, r1, t1, t0], dark(c, 0.93), 0)
  face(s, [t0, t1, l1, l0], c, 0)
  face(s, [r0, t0, l0], c, 0)
  face(s, [r1, l1, t1], c, 0)
}
/** The outline of an opening, `grow` wider all round; round at its top where it is. */
export function outline(o: { u0: number; u1: number; v0: number; v1: number; arch: number; seg?: number }, grow = 0, foot = grow): P2[] {
  const low: P2[] = [[o.u0 - grow, o.v0 - foot], [o.u1 + grow, o.v0 - foot]] // prettier-ignore
  return o.arch > 0.01 ? [...low, ...arc(o, grow).reverse()] : [...low, [o.u1 + grow, o.v1 + grow], [o.u0 - grow, o.v1 + grow]]
}

const PANE_LOW: V3 = [0.2, 0.125, 0.05]
const PANE_HIGH: V3 = [0.17, 0.165, 0.135]
/** Glass: the sky in its top, the room's warmth in its foot (at night it is lit by its own colour). */
export function pane(y: Yard, f: Frame, pts: readonly P2[], d: number, warm = 1) {
  const [lo, hi] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
  const k = y.d.in(0.8, 1.25) * warm
  face(
    y.put.glass,
    pts.map(([u, v]) => at(f, u, v, d)),
    pts.map(([, v]) => dark(mix(PANE_LOW, PANE_HIGH, ((v - lo) / (hi - lo)) * 0.9), k)),
  )
}

/** A bush, a bunch: a few triangles, lit as a lump. */
export const clump = (s: Shape, p: V3, r: number, c: V3, tall = 1, n = 5, spin = 0) =>
  turned(s, p[0], p[2], [[0, p[1] - r * 0.6 * tall], [r, p[1]], [0, p[1] + r * tall]], n, (i) => dark(c, 0.6 + i * 0.28), { spin }) // prettier-ignore

export function shutterRoom(w: number, room: number) {
  return Math.max(0, Math.min(w / 2, room / 2 - 0.06))
}

/** A window: its pane and bars in the hole, what stands round it, its shutters and its flowers. `skin`: how far the wall
 *  itself stands out (logs); `room`: how much wall there is on both sides of it; `root`: how far into the wall what lies on
 *  it goes (a round wall falls back from a flat board). */
export function dressWindow(y: Yard, wall: Frame, o: Open, q: WindowLook, skin: number, room: number, front: boolean, root = 0) {
  const { put, look } = y
  const f = wall
  const t = put.trim
  const D = -o.deep
  const rim = Math.min(0.06, (o.u1 - o.u0) * 0.09)
  const out = outline(o)
  const small = { ...o, u0: o.u0 + rim, u1: o.u1 - rim, v0: o.v0 + rim, v1: o.v1 - rim, arch: o.arch > 0.01 ? o.arch - rim * 0.5 : 0 }
  // (the pane goes on behind a round top's two corners, so the hole is shut whole)
  pane(y, f, outline({ ...o, arch: 0 }), D)
  if (q.cloth && y.rich > 0) {
    // two curtains drawn aside, behind the bars
    const [a, h] = [o.u1 - o.u0, o.v1 - o.v0]
    for (const m of [-1, 1]) {
      const u = (t: number) => (m < 0 ? o.u0 + a * t : o.u1 - a * t)
      const c = q.cloth
      for (const [t0, t1, p0, p1, k] of [
        [0.34, 0.16, 0.34, 0.985, 1],
        [0.2, 0.34, 0.01, 0.34, 0.86],
      ]) {
        const [lo, hi] = [o.v0 + h * p0, o.v0 + h * p1]
        const [low, top] = p0 > 0.1 ? [t1, t0 + 0.08] : [t0, t1 * 0.47]
        const pts: V3[] = [at(f, u(0), lo, D + 0.004), at(f, u(low), lo, D + 0.004), at(f, u(top), hi, D + 0.004), at(f, u(0), hi, D + 0.004)]
        face(as(put, 'glass', 'cloth'), m < 0 ? pts : pts.reverse(), dark(c, k), 0)
      }
    }
  }
  if (!y.thrift || y.thrift < 3) bevel(t, f, out, outline(small), D, D + 0.055, q.frame)
  const w = o.u1 - o.u0
  if (y.rich > 0) {
    for (let k = 1; k <= q.up; k++) {
      const u = o.u0 + (w * k) / (q.up + 1)
      lath(t, f, [u, o.v0 + rim * 0.7], [u, o.v1 - rim * 0.7 - (o.arch && q.up > 1 ? o.arch * 0.3 : 0)], 0.022, D, 0.04, q.frame)
    }
    const top = o.v1 - o.arch
    for (let k = 1; k <= q.across; k++) {
      const v = o.v0 + ((top - o.v0) * k) / (q.across + (o.arch ? 0 : 1))
      lath(t, f, [o.u0 + rim * 0.7, v], [o.u1 - rim * 0.7, v], 0.022, D, 0.036, q.frame)
    }
  }
  const S = skin
  let side = 0
  // (its two uprights stand between the sill and the head)
  const sat = y.rich > 0 && !root ? 'tb' : 'k'
  if (q.round === 'boards') {
    side = 0.09
    if (o.arch > 0.01) ring(t, f, outline(o, 0.09, 0), outline(o, 0, 0), root, S + 0.045, q.frame, 0, true)
    else {
      for (const m of [-1, 1]) bar(t, f, m < 0 ? o.u0 - 0.09 : o.u1, m < 0 ? o.u0 : o.u1 + 0.09, o.v0, o.v1, root, S + 0.04, q.frame, sat)
      bar(t, f, o.u0 - 0.13, o.u1 + 0.13, o.v1, o.v1 + 0.13, root, S + 0.06, q.frame)
    }
  } else if (q.round === 'stone') {
    side = 0.13
    if (o.arch > 0.01) ring(put.stone, f, outline(o, 0.13, 0), outline(o, 0, 0), root, S + 0.045, look.stone, 0.3, true)
    else {
      for (const m of [-1, 1]) bar(put.stone, f, m < 0 ? o.u0 - 0.13 : o.u1, m < 0 ? o.u0 : o.u1 + 0.13, o.v0, o.v1, root, S + 0.035, look.stone, sat, 0.3)
      bar(put.stone, f, o.u0 - 0.2, o.u1 + 0.2, o.v1, o.v1 + 0.19, root, S + 0.05, dark(look.stone, 1.06), '', 0.3)
    }
  } else if (q.round === 'lintel' && !o.arch) bar(as(put, 'trim', 'wood'), f, o.u0 - 0.15, o.u1 + 0.15, o.v1, o.v1 + 0.16, root, S + 0.04, look.wood)
  // the sill, out over the wall
  if (q.round !== 'none' && y.rich > 0) {
    const stony = q.round === 'stone'
    bar(
      stony ? put.stone : q.round === 'boards' ? t : as(put, 'trim', 'stone'),
      f,
      o.u0 - side - 0.05,
      o.u1 + side + 0.05,
      o.v0 - 0.08,
      o.v0,
      root,
      S + 0.11,
      stony ? look.stone : q.round === 'boards' ? q.frame : dark(look.stone, 1.05),
      o.floor > 0 ? '' : 'k',
      stony ? 0.2 : 0,
    )
  }
  // the shutters, open against the wall
  const lw = shutterRoom(w, room - side * 2)
  if (q.shutters !== 'none' && lw > 0.16 && y.rich > 0) {
    const c = look.accent
    const v1 = o.v1 - o.arch * 0.35
    for (const m of [-1, 1]) {
      const [a, b] = m < 0 ? [o.u0 - side - lw, o.u0 - side - 0.01] : [o.u1 + side + 0.01, o.u1 + side + lw]
      bar(t, f, a, b, o.v0, v1, root, S + 0.035, y.rich > 1 ? dark(c, 0.82) : c, 'k')
      if (y.rich < 2) continue
      const e = S + 0.035
      if (q.shutters === 'planks') {
        for (const v of [0.2, 0.8]) slat(t, f, a + 0.02, b - 0.02, o.v0 + (v1 - o.v0) * v - 0.045, o.v0 + (v1 - o.v0) * v + 0.05, e, 0.028, c)
        if (y.rich > 2) bar(t, f, (a + b) / 2 - lw * 0.22, (a + b) / 2 + lw * 0.22, o.v0 + 0.02, v1 - 0.02, e, e + 0.008, c, 'k')
      } else if (q.shutters === 'slats') {
        const n = y.rich > 2 ? 4 : 3
        for (let k = 0; k < n; k++) slat(t, f, a + 0.045, b - 0.045, o.v0 + 0.06 + ((v1 - o.v0 - 0.1) * k) / n, o.v0 + 0.06 + ((v1 - o.v0 - 0.1) * (k + 0.8)) / n, e, 0.026, dark(c, 1.12))
      } else for (const v of [0.05, 0.53]) slat(t, f, a + 0.05, b - 0.05, o.v0 + (v1 - o.v0) * v, o.v0 + (v1 - o.v0) * (v + 0.42), e, 0.022, dark(c, 1.1))
    }
  }
  if (q.box && front && y.rich > 1) flowerBox(y, f, (o.u0 + o.u1) / 2, w * 0.56, o.v0 - 0.09, S, o.floor > 0)
}

/** One slat of a shutter: it leans out at its foot. */
function slat(s: Shape, f: Frame, u0: number, u1: number, v0: number, v1: number, d: number, out: number, c: V3) {
  const [a, b, e, g, p, q] = [at(f, u0, v0, d), at(f, u1, v0, d), at(f, u1, v0, d + out), at(f, u0, v0, d + out), at(f, u0, v1, d), at(f, u1, v1, d)]
  face(s, [g, e, q, p], c, 0)
  face(s, [a, b, e, g], dark(c, 0.6), 0)
  face(s, [a, g, p], c, 0)
  face(s, [b, q, e], c, 0)
}

/** A box of flowers on a wall, its top at `v` (`hung`: on a rail, seen from behind too). */
export function flowerBox(y: Yard, f: Frame, u: number, half: number, v: number, skin = 0, hung = false) {
  const { put, look, d } = y
  // (the earth is the box's own lid)
  const [box, green] = [as(put, 'trim', 'wood'), as(put, 'trim', 'leaf')]
  bar(box, f, u - half, u + half, v - 0.17, v + 0.02, 0, skin + 0.22, look.wood, hung ? 't' : 'kt')
  face(box, [at(f, u - half, v + 0.02, skin + 0.22), at(f, u + half, v + 0.02, skin + 0.22), at(f, u + half, v + 0.02, 0), at(f, u - half, v + 0.02, 0)], SOIL, 0)
  const n = Math.max(3, Math.round(half / 0.13))
  for (let k = 0; k < n; k++) {
    const p = at(f, u - half + (2 * half * (k + 0.5)) / n, v + 0.05, skin + 0.13 + (k % 2) * 0.04)
    clump(green, p, 0.115, mix(LEAF_DARK, LEAF_LIGHT, d.in(0.2, 0.7)), 1, 4, d())
    if (k % 3 !== 2) clump(green, [p[0], p[1] + 0.1, p[2]], 0.085, k % 2 ? look.flower : mix(look.flower, WHITE, 0.55), 1, 4, d())
  }
}

export type DoorLook = { kind: 'planks' | 'panel' | 'glass' | 'double' | 'barn' | 'bay' | 'roll'; round: WindowLook['round']; frame: V3 }
/** A door in its hole: a closed leaf, and on it what its kind asks. */
export function dressDoor(y: Yard, f: Frame, o: Open, q: DoorLook, skin: number, root = 0) {
  const { put, look } = y
  const t = put.trim
  const iron = as(put, 'trim', 'iron')
  const D = -o.deep
  const e = D + 0.06
  plate(t, f, outline({ ...o, arch: 0 }), D, e, dark(look.door, q.kind === 'planks' ? 0.8 : 0.92))
  const [w, m, top] = [o.u1 - o.u0, (o.u0 + o.u1) / 2, o.v1 - o.arch * 0.55]
  const c = look.door
  const v0 = o.v0
  if (q.kind === 'planks') {
    const n = Math.max(3, Math.round(w / 0.24))
    for (let k = 0; k < n; k++) bar(t, f, o.u0 + (w * k) / n + 0.012, o.u0 + (w * (k + 1)) / n - 0.012, v0 + 0.03, top - 0.03, e, e + 0.018, dark(c, [1.05, 0.93, 1, 0.96][k % 4]), 'k')
    for (const v of [0.2, 0.78]) bar(iron, f, o.u0 + 0.02, o.u1 - w * 0.25, v0 + (top - v0) * v - 0.03, v0 + (top - v0) * v + 0.03, e, e + 0.032, IRON, 'k')
  } else if (q.kind === 'panel' || q.kind === 'double') {
    for (const s of [-1, 1])
      for (const [a, b] of [[0.06, 0.42], [0.5, 0.94]]) bar(t, f, m + (s < 0 ? -w / 2 + 0.09 : 0.05), m + (s < 0 ? -0.05 : w / 2 - 0.09), v0 + (top - v0) * a, v0 + (top - v0) * b, e, e + 0.022, dark(c, 1.1), 'k') // prettier-ignore
    if (q.kind === 'double') bar(t, f, m - 0.015, m + 0.015, v0 + 0.02, top, e, e + 0.03, dark(c, 0.6), 'k')
  } else if (q.kind === 'glass') {
    bar(t, f, o.u0 + 0.12, o.u1 - 0.12, v0 + 0.12, v0 + (top - v0) * 0.36, e, e + 0.022, dark(c, 1.1), 'k')
    const g = { u0: o.u0 + 0.14, u1: o.u1 - 0.14, v0: v0 + (top - v0) * 0.42, v1: top - 0.1, arch: 0 }
    // (from inside the leaf: in a crooked house what is only laid on it stands off it)
    ring(t, f, outline(g, 0.045), outline(g), e - 0.014, e + 0.03, dark(c, 1.12))
    pane(y, f, outline(g, 0.01), e + 0.012, 1.2)
  } else if (q.kind === 'bay') {
    // a fire station's: two leaves, glass high in them, a panel low
    const v = v0 + (top - v0) * 0.56
    for (const [a, b] of [
      [o.u0, m],
      [m, o.u1],
    ]) {
      // prettier-ignore
      const k = y.rich > 1 ? 2 : 1
      for (let i = 0; i < k; i++) {
        const g = { u0: a + 0.12 + ((b - a - 0.17) * i) / k, u1: a + 0.05 + ((b - a - 0.17) * (i + 1)) / k, v0: v, v1: top - 0.14, arch: 0 }
        ring(t, f, outline(g, 0.04), outline(g), e, e + 0.03, look.trim)
        pane(y, f, outline(g), e + 0.012, 1.2)
      }
      bar(t, f, a + 0.09, b - 0.09, v0 + 0.14, v - 0.16, e, e + 0.024, dark(c, 1.12), 'k')
    }
    bar(t, f, m - 0.02, m + 0.02, v0 + 0.02, top, e, e + 0.03, dark(c, 0.55), 'k')
  } else if (q.kind === 'roll') {
    // a garage's: slats that roll up, a row of panes in one of them
    const n = 7
    for (let k = 0; k < n; k++) {
      const [a, b] = [v0 + 0.03 + ((top - v0 - 0.05) * k) / n, v0 + 0.03 + ((top - v0 - 0.05) * (k + 1)) / n - 0.025]
      bar(t, f, o.u0 + 0.02, o.u1 - 0.02, a, b, e, e + 0.03, dark(c, k % 2 ? 1.02 : 1.12), 'k')
      if (k !== 4) continue
      const r = Math.max(2, Math.round(w / 0.6))
      for (let i = 0; i < r; i++) {
        const g = { u0: o.u0 + (w * (i + 0.18)) / r, u1: o.u0 + (w * (i + 0.82)) / r, v0: a + 0.05, v1: b - 0.05, arch: 0 }
        pane(y, f, outline(g), e + 0.0315, 1.3)
      }
    }
  } else {
    // two leaves of a barn: boards within a frame, a cross on each
    const n = 6
    for (let k = 0; k < n; k++) bar(t, f, o.u0 + (w * k) / n + 0.01, o.u0 + (w * (k + 1)) / n - 0.01, v0 + 0.02, top - 0.02, e, e + 0.012, dark(c, k % 2 ? 0.94 : 1.05), 'k')
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [o.u0 + 0.02, m - 0.02] : [m + 0.02, o.u1 - 0.02]
      const [lo, hi] = [v0 + 0.05, top - 0.05]
      const z0 = e + 0.012
      for (const v of [lo, (lo + hi) / 2 - 0.06, hi - 0.12]) bar(t, f, a, b, v, v + 0.12, z0, z0 + 0.03, look.trim, 'k')
      for (const u of [a, b - 0.12]) bar(t, f, u, u + 0.12, lo, hi, z0, z0 + 0.028, look.trim, 'k')
      const g = 0.075
      for (const [p, r] of [[lo + 0.12, (lo + hi) / 2 - 0.06], [(lo + hi) / 2 + 0.06, hi - 0.12]]) // prettier-ignore
        plate(t, f, s < 0 ? [[a + 0.1, p], [a + 0.1 + g * 1.6, p], [b - 0.1, r], [b - 0.1 - g * 1.6, r]] : [[b - 0.1 - g * 1.6, p], [b - 0.1, p], [a + 0.1 + g * 1.6, r], [a + 0.1, r]], z0, z0 + 0.026, look.trim, 'k') // prettier-ignore
    }
  }
  // the handle
  const hu = q.kind === 'double' || q.kind === 'barn' || q.kind === 'bay' ? m + 0.1 : q.kind === 'roll' ? m : o.u1 - 0.13
  bar(q.kind === 'barn' ? iron : as(put, 'trim', 'brass'), f, hu - 0.025, hu + 0.025, v0 + 0.92, v0 + 1.08, e, e + 0.075, q.kind === 'barn' ? IRON : [0.45, 0.32, 0.12], 'k')
  const S = skin
  if (q.round === 'boards') {
    if (o.arch > 0.01) ring(t, f, outline(o, 0.12, 0), outline(o, 0, 0), root, S + 0.05, q.frame, 0, true)
    else {
      for (const s of [-1, 1]) bar(t, f, s < 0 ? o.u0 - 0.12 : o.u1, s < 0 ? o.u0 : o.u1 + 0.12, v0, o.v1, root, S + 0.045, q.frame, 'k')
      bar(t, f, o.u0 - 0.17, o.u1 + 0.17, o.v1, o.v1 + 0.16, root, S + 0.07, q.frame)
    }
  } else if (q.round === 'stone' || (q.round === 'sill' && o.arch > 0.01)) {
    if (o.arch > 0.01) ring(put.stone, f, outline(o, 0.19, 0), outline(o, 0, 0), root, S + 0.05, look.stone, 0.4, true)
    else {
      for (const s of [-1, 1]) bar(put.stone, f, s < 0 ? o.u0 - 0.18 : o.u1, s < 0 ? o.u0 : o.u1 + 0.18, v0, o.v1, root, S + 0.04, look.stone, 'k', 0.4)
      bar(put.stone, f, o.u0 - 0.26, o.u1 + 0.26, o.v1, o.v1 + 0.24, root, S + 0.06, dark(look.stone, 1.06), '', 0.3)
    }
  } else if (!o.arch) bar(as(put, 'trim', 'wood'), f, o.u0 - 0.18, o.u1 + 0.18, o.v1, o.v1 + 0.18, root, S + 0.05, look.wood)
}

/** Steps up to a door whose sill is at `high`, going straight out from the wall. Returns how far they reach. */
export function steps(s: Shape, f: Frame, u: number, half: number, high: number, from: number, c: V3, surf: number, land = 0.35, open = false): number {
  const n = Math.max(1, Math.ceil((high - 0.02) / 0.19))
  if (open) {
    // treads between two boards that lean on the deck's edge
    const t = 0.27
    for (let k = 1; k < n; k++)
      bar(s, f, u - half, u + half, high - (high * k) / n - 0.05, high - (high * k) / n, from + (k - 1) * t - 0.02, from + k * t + 0.02, dark(c, 1.05 - (k % 2) * 0.08), '', surf)
    const g: Frame = { ...f, o: at(f, u, 0, from), u: f.n, n: [-f.u[0], 0, -f.u[2]] }
    const end = (n - 1) * t
    for (const m of [-1, 1]) plate(s, g, [[end - 0.12, 0], [end + 0.16, 0], [end + 0.16, high / n + 0.02], [0, high - 0.02], [-0.04, high - 0.02], [-0.04, high - 0.3]], m * half - 0.03, m * half + 0.03, dark(c, 0.85), '', surf) // prettier-ignore
    for (const m of [-1, 1]) {
      const [a, b] = [at(f, u + m * half, high + 0.85, from), at(f, u + m * half, high / n + 0.85, from + end)]
      stick(s, a, b, 0.035, c)
      stick(s, at(f, u + m * half, 0, from + end), [b[0], b[1] + 0.05, b[2]], 0.045, c)
      stick(s, at(f, u + m * half, high - 0.1, from), [a[0], a[1] + 0.05, a[2]], 0.045, c)
    }
    return from + end
  }
  for (let k = 0; k < n; k++) {
    const top = (high * (n - k)) / n - (k ? 0 : 0.015)
    const [a, b] = [k ? from + land + (k - 1) * 0.29 : 0, from + land + k * 0.29]
    bar(s, f, u - half - k * 0.05, u + half + k * 0.05, 0, top, a, b, dark(c, 1 - k * 0.03), 'b', surf)
  }
  return from + land + (n - 1) * 0.29
}

/** A lantern on a bracket; at night it shines. */
export function lamp(y: Yard, f: Frame, u: number, v: number, skin = 0) {
  const { put } = y
  const g = moved(f, u, v, skin)
  const iron = as(put, 'trim', 'iron')
  bar(iron, g, -0.03, 0.03, 0.02, 0.2, -skin, 0.02, IRON, 'k')
  bar(iron, g, -0.014, 0.014, 0.15, 0.18, 0.02, 0.19, IRON, '')
  const p = at(g, 0, 0, 0.16)
  turned(put.glass, p[0], p[2], [[0.045, p[1] - 0.1], [0.065, p[1] + 0.07]], 4, [0.9, 0.55, 0.2], { spin: 0.5 }) // prettier-ignore
  turned(iron, p[0], p[2], [[0.085, p[1] + 0.065], [0, p[1] + 0.16]], 4, IRON, { spin: 0.5, foot: true }) // prettier-ignore
  turned(iron, p[0], p[2], [[0.055, p[1] - 0.12], [0.055, p[1] - 0.095]], 4, IRON, { spin: 0.5, foot: true, top: true }) // prettier-ignore
  y.marks.push({ kind: 'light', at: p })
}

/** Striped cloth over a shop's front, from the wall out and down, its edge in scallops. */
export function awning(s: Shape, f: Frame, u0: number, u1: number, v: number, out: number, drop: number, a: V3, b: V3) {
  const n = Math.max(3, Math.round((u1 - u0) / 0.34) | 1)
  const w = (u1 - u0) / n
  const [y2, low] = [v - drop, v - drop - 0.16]
  const P = (u: number, y: number, d: number) => at(f, u, y, d)
  const wall = v - 0.03
  for (let k = 0; k < n; k++) {
    const c = k % 2 ? b : a
    const [l, r, m] = [u0 + k * w, u0 + (k + 1) * w, u0 + (k + 0.5) * w]
    const inn = out - 0.025
    face(s, [P(l, y2, out), P(r, y2, out), P(r, v, 0), P(l, v, 0)], c, 0)
    face(s, [P(l, low, out), P(m, low - 0.07, out), P(r, low, out), P(r, y2, out), P(l, y2, out)], c, 0)
    face(s, [P(l, y2 - 0.03, inn), P(r, y2 - 0.03, inn), P(r, low, inn), P(m, low - 0.07, inn), P(l, low, inn)], dark(c, 0.6), 0)
    face(s, [P(l, low, inn), P(m, low - 0.07, inn), P(m, low - 0.07, out), P(l, low, out)], c, 0)
    face(s, [P(m, low - 0.07, inn), P(r, low, inn), P(r, low, out), P(m, low - 0.07, out)], c, 0)
    face(s, [P(r, wall, 0), P(l, wall, 0), P(l, v, 0), P(r, v, 0)], c, 0)
    face(s, [P(l, wall, 0), P(r, wall, 0), P(r, y2 - 0.03, inn), P(l, y2 - 0.03, inn)], dark(c, 0.6), 0)
  }
  for (const [u, flip] of [
    [u0, 1],
    [u1, 0],
  ]) {
    const p = [P(u, y2 - 0.03, out - 0.025), P(u, low, out - 0.025), P(u, low, out), P(u, y2, out), P(u, v, 0), P(u, wall, 0)] // prettier-ignore
    face(s, flip ? p : p.reverse(), u === u0 ? a : (n - 1) % 2 ? b : a, 0)
  }
}

export type RailLook = 'pickets' | 'bars' | 'cross' | 'boards'
/** A rail from a point to another, standing on a floor: its top bar, its foot bar and what is between. */
export function rail(s: Shape, a: V3, b: V3, high: number, kind: RailLook, c: V3, thin = 0.035) {
  const w: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l = Math.hypot(w[0], w[2])
  if (l < 0.12) return
  const P = (t: number, h: number): V3 => [a[0] + w[0] * t, a[1] + w[1] * t + h, a[2] + w[2] * t]
  stick(s, P(0, high), P(1, high), thin * 1.15, c)
  const foot = 0.1
  if (kind === 'bars') {
    for (const h of [0.35, 0.65]) stick(s, P(0, high * h), P(1, high * h), thin * 0.75, c)
    return
  }
  stick(s, P(0, foot), P(1, foot), thin * 0.8, c)
  if (kind === 'cross') {
    const n = Math.max(1, Math.round(l / 1.1))
    const e = 0.06 / l
    // (a steep one's ends come out of the rails: closed)
    const shut = l / n < 1.1
    for (let k = 0; k < n; k++) {
      stick(s, P(k / n + e, foot), P((k + 1) / n - e, high), thin * 0.65, c, shut)
      stick(s, P(k / n + e, high), P((k + 1) / n - e, foot), thin * 0.6, c, shut)
      if (k) stick(s, P(k / n, foot + 0.006), P(k / n, high - 0.006), thin * 0.65, c, false)
    }
    return
  }
  const n = Math.max(2, Math.round(l / (kind === 'boards' ? 0.2 : 0.17)))
  const [ux, uz] = [w[0] / l, w[2] / l]
  const half = kind === 'boards' ? 0.065 : 0.022
  for (let k = 0; k < n; k++) {
    const p = P((k + 0.5) / n, 0)
    const f: Frame = { o: p, u: [ux, 0, uz], n: [-uz, 0, ux] }
    bar(s, f, -half, half, foot, high, -0.014, 0.014, c, 'tb')
  }
}

/** Something that climbs a wall from the ground at `u`, `wide` to the side it grows to (its sign): two or three stems, and
 *  leaves in clouds along them, thick low down and ragged at the top. `free`: whether a leaf may be there. */
export function climber(
  y: Yard,
  f: Frame,
  u: number,
  tall: number,
  wide: number,
  n: number,
  skin: (v: number) => [number, number],
  free: (u: number, v: number) => boolean,
  bloom: V3 | null,
  leaf = 1,
) {
  const d = y.d.of('climb').of(Math.round(u * 100))
  const s = y.put.leaf
  const seed = d() * 50
  const stems = 3
  const path = (r: number, t: number): P2 => {
    const v = tall * [1, 0.82, 0.62][r] * t
    return [u + wide * [0.12, 0.5, 0.95][r] * Math.sin(t * 1.5) ** 0.8 + 0.07 * Math.sin(v * 3 + r * 2), v]
  }
  for (let r = 0; r < stems; r++)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [path(r, k / 4), path(r, (k + 1) / 4)]
      if (!free(a[0], Math.max(0.05, a[1])) || !free(b[0], b[1])) break
      stick(as(y.put, 'trim', 'bark'), at(f, a[0], a[1], skin(a[1])[1] + 0.005), at(f, b[0], b[1], skin(b[1])[1] + 0.005), 0.024 - k * 0.003, [0.13, 0.08, 0.045])
    }
  // (from far off fewer leaves, each as wide as a few)
  const few = y.far ? 3.4 : 1
  // (one that falls on a window looks for another place)
  for (let i = 0, on = 0; i < (n / few) * 2 && on < n / few; i++) {
    const r = d.pick([0, 0, 1, 1, 2])
    const t = d() ** 0.75
    const [px, pv] = path(r, t)
    const [x, v] = [px + d.bell() * (0.34 - t * 0.14), Math.max(0.05, pv + d.in(-0.12, 0.2))]
    // (bare here and there)
    if (noise3(x * 1.7 + seed, v * 1.7, seed) < 0.22 || !free(x, v)) continue
    on++
    const c = bloom && d.yes(0.28) ? mix(bloom, WHITE, d.in(0, 0.35)) : mix(LEAF_DARK, LEAF_LIGHT, d() * 0.7 + (t > 0.7 ? 0.25 : 0))
    leafOn(s, f, x, v, skin(v), d.in(0.2, 0.34) * (1 - t * 0.3) * Math.sqrt(few) * leaf, d.in(-0.9, 0.9) - Math.PI / 2, c)
  }
}
/** One leaf on a wall: a kite, its foot on the wall and its tip out (`skin`: how far out the wall is at its foot, and
 *  under the rest of it). */
export function leafOn(s: Shape, f: Frame, u: number, v: number, [root, skin]: [number, number], big: number, a: number, c: V3) {
  const [x, z] = [Math.cos(a), Math.sin(a)]
  const p = (l: number, w: number, d: number): V3 => at(f, u + x * l - z * w, Math.max(0.01, v + z * l + x * w), d)
  const v0 = [p(0, 0, root - 0.006), p(big * 0.45, -big * 0.42, skin + 0.05), p(big, 0, skin + 0.085), p(big * 0.45, big * 0.42, skin + 0.05)]
  const i = v0.map((q, k) => s.vertex(...q, dark(c, k === 0 ? 0.6 : k === 2 ? 1.15 : 1), 0))
  s.tri(i[0], i[1], i[2])
  s.tri(i[0], i[2], i[3])
}

/** A pot with a plant in it. */
export function pot(y: Yard, p: V3, big: number, kind: number) {
  const { put, look, d } = y
  const c = mix(POT, look.accent, kind === 2 ? 0.7 : 0.05)
  const green = as(put, 'trim', 'leaf')
  turned(as(put, 'trim', 'clay'), p[0], p[2], [[0.13 * big, p[1]], [0.19 * big, p[1] + 0.3 * big], [0.21 * big, p[1] + 0.31 * big], [0.21 * big, p[1] + 0.36 * big], [0, p[1] + 0.35 * big]], 7, (i) => (i === 4 ? SOIL : dark(c, i === 2 || i === 3 ? 1.1 : 0.9)), { foot: true }) // prettier-ignore
  const top = p[1] + 0.36 * big
  if (kind === 1) {
    // clipped to a ball on a stem
    stick(as(put, 'trim', 'bark'), [p[0], top - 0.05, p[2]], [p[0], top + 0.4 * big, p[2]], 0.025, [0.12, 0.07, 0.035], false)
    turned(green, p[0], p[2], [[0, top + 0.25 * big], [0.2 * big, top + 0.36 * big], [0.24 * big, top + 0.5 * big], [0.15 * big, top + 0.68 * big], [0, top + 0.74 * big]], 7, (i) => mix(LEAF_DARK, LEAF_LIGHT, i * 0.16)) // prettier-ignore
  } else
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + d()
      const q: V3 = [p[0] + Math.cos(a) * 0.1 * big, top + (0.07 + (k % 2) * 0.08) * big, p[2] + Math.sin(a) * 0.1 * big]
      clump(green, q, 0.15 * big, mix(LEAF_DARK, LEAF_LIGHT, 0.2 + k * 0.15), 1.1, 5, a)
      if (kind !== 3) clump(green, [q[0] * 1 + Math.cos(a) * 0.04, q[1] + 0.13 * big, q[2] + Math.sin(a) * 0.04], 0.075 * big, k % 2 ? look.flower : mix(look.flower, WHITE, 0.5), 1, 4, a)
    }
}

/** A bench against a wall, its middle at u. */
export function bench(y: Yard, f: Frame, u: number, skin: number) {
  const t = as(y.put, 'trim', 'wood')
  const c = mix(y.look.wood, y.look.accent, 0.25)
  const d = skin + 0.08
  for (const s of [-1, 1]) {
    bar(t, f, u + s * 0.55 - 0.035, u + s * 0.55 + 0.035, 0, 0.42, d, d + 0.38, dark(c, 0.8), 'b')
    bar(t, f, u + s * 0.55 - 0.03, u + s * 0.55 + 0.03, 0.42, 0.86, d, d + 0.06, dark(c, 0.8), 'b')
  }
  bar(t, f, u - 0.68, u + 0.68, 0.42, 0.47, d - 0.02, d + 0.42, c)
  for (const v of [0.58, 0.74]) bar(t, f, u - 0.68, u + 0.68, v, v + 0.1, d + 0.05, d + 0.09, c)
  y.marks.push({ kind: 'sit', at: at(f, u, 0.47, d + 0.2), turn: Math.atan2(f.n[0], f.n[2]), room: [0.6, 0.2] })
  const m = at(f, u, 0.43, d + 0.2)
  y.solids.push({ at: m, half: near(f.u, [0, 0, f.u[2]]) ? [0.21, 0.43, 0.68] : [0.68, 0.43, 0.21] })
}
/** A barrel: staves and two hoops. */
export function barrel(y: Yard, p: V3, big = 1) {
  const c = y.look.wood
  const r = 0.27 * big
  const h = 0.72 * big
  turned(as(y.put, 'trim', 'wood'), p[0], p[2], [[r * 0.82, p[1]], [r * 0.97, p[1] + h * 0.22], [r, p[1] + h * 0.5], [r * 0.97, p[1] + h * 0.78], [r * 0.82, p[1] + h]], 9, (i) => dark(c, 0.85 + i * 0.06), { top: true, foot: true }) // prettier-ignore
  for (const t of [0.2, 0.74]) turned(as(y.put, 'trim', 'iron'), p[0], p[2], [[r * 0.9, p[1] + h * t], [r * 1.03, p[1] + h * t], [r * 1.03, p[1] + h * (t + 0.07)], [r * 0.9, p[1] + h * (t + 0.07)]], 9, IRON) // prettier-ignore
  y.solids.push({ at: [p[0], p[1] + h / 2, p[2]], half: [r, h / 2, r] })
}
/** Firewood stacked against a wall. */
export function woodPile(y: Yard, f: Frame, u: number, half: number, skin: number) {
  const { put, d } = y
  const c = y.look.wood
  const r = 0.1
  const n = Math.floor((half * 2) / (r * 2.05))
  const rows = 4
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < n - j; k++) {
      const m = at(f, u - half + r + (k + j * 0.5) * r * 2.05, r + j * r * 1.72, 0)
      const [a, b]: V3[] = [
        [m[0] - f.n[0] * 0.02, m[1], m[2] - f.n[2] * 0.02],
        [m[0] + f.n[0] * (skin + 0.42 + d.in(0, 0.06)), m[1], m[2] + f.n[2] * (skin + 0.42)],
      ]
      logBetween(as(put, 'trim', 'bark'), a, b, r * d.in(0.98, 1.06), dark(c, d.in(0.45, 0.75)), [0.55, 0.38, 0.2], 5, 'a', d() * 1.2)
    }
}
/** A round log between two points, its cut ends pale. `open`: the ends left out (buried). */
export function logBetween(s: Shape, a: V3, b: V3, r: number, c: V3, end: V3, n = 6, open = '', spin = 0, surf = 0) {
  const w: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l = Math.hypot(...w) || 1
  const t: V3 = [w[0] / l, w[1] / l, w[2] / l]
  const m = Math.hypot(t[0], t[2])
  const x: V3 = m < 0.05 ? [1, 0, 0] : [t[2] / m, 0, -t[0] / m]
  const y: V3 = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]]
  const spot = (p: V3): V3[] =>
    Array.from({ length: n }, (_, k) => {
      const an = (k / n) * Math.PI * 2 + spin
      return [0, 1, 2].map((j) => p[j] + (x[j] * Math.cos(an) + y[j] * Math.sin(an)) * r) as V3
    })
  const [p, q] = [spot(a), spot(b)]
  // (one round skin: its corners are shared)
  const ip = p.map((v) => s.vertex(...v, c, 0))
  const iq = q.map((v) => s.vertex(...v, c, 0))
  for (const k of [...ip, ...iq]) s.s[k] = surf
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    s.tri(ip[k], ip[j], iq[j])
    s.tri(ip[k], iq[j], iq[k])
  }
  if (!open.includes('a')) face(s, [...p].reverse(), end, 0)
  if (!open.includes('b')) face(s, q, end, 0)
}
