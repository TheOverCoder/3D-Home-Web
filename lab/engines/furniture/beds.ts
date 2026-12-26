import type { V3 } from '../../../src/lib/sculpt'
import { hex, mixed, type Bench, type Finish } from './bench'
import { board, circle, cutRect, drape, hanging, pillow, plank, plankAt, post, rail, rod, squared, steps, sweep, turned } from './form'
import { bolster, crestAt, crestXs, cushion, legs, marksOf, thrownCushion, weave } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Design, Legs } from './looks'

// Beds, their head to −z. The mattress' top is 0.45 to 0.56 m up (a low bed's 0.4, so one still sits on its edge), 2.0 long,
// 0.9 wide for one and 1.4 to 1.8 for two; a child's 1.45 to 1.7 long. A duvet hangs over the sides, its head turned down.

const legsOf = (k: Legs): Legs => (k === 'pedestal' || k === 'trestle' || k === 'sled' || k === 'panel' ? 'square' : k)

/** The mattress and all that lies on it. `foot`: whether the cover hangs over the foot too. */
function bedding(
  b: Bench,
  D: Design,
  hx: number,
  z0: number,
  z1: number,
  y: number,
  thick: number,
  o: { sleeps: number; hangs: number; foot: boolean; cosy: boolean; plain?: boolean; /** how far out it hangs, over the bed's sides */ out?: number; slim?: boolean },
) {
  const d = b.d.of('bedding')
  b.put(bolster(-hx, hx, y - thick, y, z0, z1, 0.045), D.linen, { plain: true })
  const cover = D.cloth.is === 'leather' ? D.second : D.cloth
  const pattern = o.plain ? 'plain' : D.pattern
  const head = z0 + Math.min(0.62, (z1 - z0) * 0.34)
  const nx = b.fine && !o.slim ? (o.sleeps > 1 ? 11 : 9) : o.sleeps > 1 ? 9 : 7
  const nz = b.fine && !o.slim ? 8 : 6
  const quilt = d.yes(0.5)
  const [cz, hz] = [(head + z1 + (o.foot ? 0.02 : -0.01)) / 2, (z1 - head + (o.foot ? 0.02 : -0.01)) / 2]
  const low = y - o.hangs
  const out = o.out ?? 0.018
  const sheet = drape(hx + out, hz, y + 0.05, low, {
    nx,
    nz,
    fold: 0.018,
    round: 0.045,
    puff: (u, v) => (quilt ? 0.012 * Math.sin(u * nx * 1.57) * Math.sin(v * nz * 1.57) : 0.012 * Math.sin(u * 3.1 + v * 2) + 0.01 * Math.cos(v * 4 - u)) + 0.008,
    hang: (_u, v) => (v < -0.99 ? 0.12 : v > 0.99 && !o.foot ? 0.2 : 1 - 0.12 * Math.max(0, -v - 0.6)),
    mark: marksOf(pattern) && ((i, j) => marksOf(pattern)!(i, j)),
  })
  b.put(sheet, cover, { at: [0, 0, cz], plain: pattern !== 'plain' })
  // its head, turned down
  b.put(drape(hx + out + 0.006, 0.13, y + 0.066, low + 0.03, { nx: b.fine ? 7 : 5, nz: 2, fold: 0.012, round: 0.035, puff: () => 0.008, hang: (_u, v) => (Math.abs(v) > 0.99 ? 0.12 : 1) }), D.linen, {
    at: [0, 0, head + 0.09],
    plain: true,
  })
  // pillows, two deep on a made bed
  const w = o.sleeps > 1 ? hx / 2 : hx * 0.78
  const pw = Math.min(0.34, w * 0.94)
  for (const s of o.sleeps > 1 ? [-1, 1] : [0]) {
    b.put(pillow(pw, 0.075, 0.2, { nx: 4, nz: 4, square: 2.6, corner: -0.05, rim: 0.82 }), D.linen, { at: [s * w, y + 0.055, z0 + 0.24], turn: [0.42, 0, 0] })
    if (o.cosy)
      b.put(
        pillow(pw * 0.92, 0.07, 0.19, { nx: 4, nz: 4, square: 2.6, corner: -0.05, rim: 0.82 }),
        o.sleeps > 1 || pattern !== 'plain' ? { ...D.linen, c: mixed(cover.c, [1, 1, 1], 0.55) } : D.second,
        { at: [s * w, y + 0.105, z0 + 0.33], turn: [0.62, 0, 0] },
      )
  }
  if (o.cosy) {
    thrownCushion(b, D.accent, [o.sleeps > 1 ? 0 : 0.03, y + (o.sleeps > 1 ? 0.18 : 0.15), z0 + (o.sleeps > 1 ? 0.46 : 0.435)], o.sleeps > 1 ? 0.17 : 0.14, 0.7, 0.05, 'plain')
    // a blanket across the foot
    b.put(drape(hx + out + 0.016, 0.19, y + 0.076, low + 0.02, { nx: b.fine ? 7 : 5, nz: 4, fold: 0.014, round: 0.04, puff: (u) => 0.006 * Math.sin(u * 9), hang: (_u, v) => (Math.abs(v) > 0.99 ? 0.12 : 1), mark: (_i, j) => j === 1 || j === 3 }), D.accent, { at: [0, 0, z1 - 0.42], plain: true }) // prettier-ignore
  }
}
/** A bed's head or foot between its posts, standing at z: from y0 to its top. */
function bedEnd(b: Bench, D: Design, hw: number, z: number, y0: number, top: number, o: { foot?: boolean } = {}) {
  const f = D.frame
  const H = top - y0
  const r = 0.026 * D.thick
  const t = 0.012
  const lined = D.crest !== 'flat'
  const rise = lined ? Math.min(0.16, H * 0.24) : 0
  const xs = crestXs(D.crest, hw)
  const head = (x: number) => top - rise + rise * crestAt(D.crest, x / hw)
  let kind = D.back
  if (kind === 'vase' || kind === 'ladder') kind = 'panel'
  if (kind === 'hoop') kind = 'spindles'
  if (kind === 'shell') kind = D.look.id === 'bamboo' ? 'cane' : 'soft'
  if (kind === 'soft' || kind === 'buttoned') {
    const pad = D.cloth
    if (o.foot) return void b.put(bolster(-hw, hw, y0 - 0.12, y0 + H * 0.8, z - 0.035, z + 0.035, 0.03), pad)
    b.put(
      rail(xs, (x) => [y0 - 0.2, head(x), z - 0.03, z + 0.012], 0.01),
      f,
      { plain: true },
    )
    const n = Math.max(2, Math.round(hw / 0.3))
    if (kind === 'buttoned' || D.buttons)
      cushion(
        b,
        pad,
        -hw + 0.03,
        hw - 0.03,
        -0.03,
        0.04,
        -(H - rise - 0.03) / 2 - 0.02,
        (H - rise - 0.03) / 2 + 0.02,
        { square: 7, nx: Math.min(12, 2 * Math.round(hw / 0.13)), nz: 5, tuft: 0.016 },
        { at: [0, y0 + (H - rise) / 2, z + 0.022] },
      )
    else
      for (let k = 0; k < n; k++) {
        const w = (2 * hw - 0.05) / n
        const x = -hw + 0.025 + (k + 0.5) * w
        cushion(b, pad, x - w / 2 + 0.002, x + w / 2 - 0.002, -0.02, 0.055, -(H - rise) / 2 + 0.01, (H - rise) / 2 + 0.03, { square: 6 }, { at: [0, y0 + (H - rise) / 2, z + 0.022] })
      }
    return
  }
  for (const s of [-1, 1]) {
    const X = s * (hw - r)
    b.put(post(X, z, 0, top - rise * 0.75, r, r), f, { up: true })
    if (D.look.cornice > 0.4 || D.look.id === 'play') b.put(turned([[r * 0.5, 0], [r * 1.05, 0.022], [r * 1.2, 0.045], [r * 0.7, 0.07], [0, 0.078]], b.seg(9)).place([X, top - rise * 0.75 - 0.004, z]), D.look.id === 'royal' ? D.metal : f, { up: true }) // prettier-ignore
  }
  const w = hw - r * 1.4
  if (kind === 'panel' || kind === 'cross') {
    if (D.door === 'planks' || D.top === 'planks') {
      const n = Math.max(3, Math.round(hw / 0.075))
      for (let k = 0; k < n; k++) {
        const [a, c] = [-w + (2 * w * k) / n, -w + (2 * w * (k + 1)) / n]
        b.put(plank(a, c, y0 - 0.12, Math.min(head(a), head(c)) - 0.03, z - t * 0.6, z + t * 0.6, 0.005, 'z'), f, { up: true })
      }
      b.put(rail(xs.map((x) => (x * w) / hw), (x) => [head((x * hw) / w) - 0.05, head((x * hw) / w), z - t * 1.4, z + t * 1.4], 0.005), f) // prettier-ignore
    } else {
      b.put(rail(xs.map((x) => (x * w) / hw), (x) => [y0 - 0.12, head((x * hw) / w), z - t, z + t], 0.007), f) // prettier-ignore
      if (D.look.cornice > 0.4) {
        const n = hw > 0.6 ? 2 : 1
        for (let k = 0; k < n; k++) {
          const c = n > 1 ? (k ? w / 2 : -w / 2) : 0
          const q = w / n - 0.05
          b.put(board(squared(q, (H - rise) / 2 - 0.06, 0.03, 2), [[0, 0], [0.004, 0.006], [0.016, 0.006], [0.022, 0.002], [0.045, 0.008]], { edges: [0, 2, 3] }), f, { at: [c, y0 + (H - rise) / 2, z + t - 0.001], turn: [Math.PI / 2, 0, 0], tone: 1.03 }) // prettier-ignore
        }
      }
    }
    return
  }
  if (kind === 'cane') {
    b.put(rail(xs.map((x) => (x * w) / hw), (x) => [head((x * hw) / w) - 0.055, head((x * hw) / w), z - t, z + t], 0.006), f) // prettier-ignore
    b.put(plankAt(0, y0 - 0.02, z, w, 0.025, t, 0.004, 'z'), f)
    const n = hw > 0.6 ? 3 : 2
    for (let k = 1; k < n; k++) b.put(post(-w + (2 * w * k) / n, z, y0 - 0.02, top - rise - 0.02, 0.016, t, { foot: true }), f, { up: true })
    weave(b, D, w, (H - rise) / 2 - 0.015, { at: [0, y0 + (H - rise) / 2 - 0.015, z] }, 0.003)
    return
  }
  // slats or spindles between two rails
  b.put(rail(xs.map((x) => (x * w) / hw), (x) => [head((x * hw) / w) - 0.05, head((x * hw) / w), z - t, z + t], 0.006), f) // prettier-ignore
  b.put(plankAt(0, y0, z, w, 0.028, t * 0.9, 0.004, 'z'), f)
  const n = Math.round((2 * w) / (kind === 'slats' ? 0.13 : 0.1))
  for (let k = 0; k < n; k++) {
    const x = -w + (2 * w * (k + 0.5)) / n
    if (kind === 'slats') b.put(post(x, z, y0, head((x * hw) / w) - 0.02, 0.028, 0.007, { foot: true, e: 0.002 }), f, { up: true })
    else b.put(rod([x, y0, z], [x, head((x * hw) / w) - 0.02, z], 0.0095, { seg: b.seg(6) }), f, { up: true })
  }
}
function bed(b: Bench, D: Design, a: Ask) {
  const [hx, z0, z1] = [a.w / 2, -a.d / 2, a.d / 2]
  const y = clamp(0.5 + 0.055 * D.look.high, 0.44, 0.56)
  const f = D.frame
  const kind = legsOf(D.legs)
  const low = D.look.high < -0.6 || kind === 'plinth'
  const under = y - 0.2
  const t = 0.017 * D.thick
  const wide = low ? 0.05 : 0
  const back = D.back
  const soft = back === 'soft' || back === 'buttoned'
  // the box it lies in
  if (low) {
    // a low deck, standing out round the mattress
    b.put(board(squared(hx + wide, (z1 - z0) / 2 + wide / 2, 0.02 + 0.06 * D.soft, 3), [[0.006, 0], [0, 0.006], [0, 0.05], [0.006, 0.056]], { edges: [0, 2] }), f, { at: [0, under - 0.03, wide / 2] }) // prettier-ignore
    b.put(plank(-hx + 0.14, hx - 0.14, 0, under - 0.02, z0 + 0.1, z1 - 0.14, 0), f, { tone: 0.55 })
  } else {
    const rail_ = soft ? D.cloth : f
    for (const s of [-1, 1]) {
      if (soft) b.put(bolster(s > 0 ? hx - 0.035 : -hx - 0.01, s > 0 ? hx + 0.01 : -hx + 0.035, under - 0.09, under + 0.11, z0 - 0.01, z1, 0.018), rail_)
      else b.put(plankAt(s * (hx - t), under + 0.005, (z0 + z1) / 2, t, 0.085, (z1 - z0) / 2 - 0.02, 0.005, 'x'), rail_)
    }
    if (soft) b.put(bolster(-hx - 0.01, hx + 0.01, under - 0.09, under + 0.11, z1 - 0.03, z1 + 0.015, 0.018), rail_)
    else b.put(plankAt(0, under + 0.005, z1 - t, hx - 0.01, 0.085, t, 0.005, 'z'), f)
    b.put(plank(-hx + 0.02, hx - 0.02, under - 0.03, under + 0.02, z0 - 0.004, z1 - 0.02, 0), f, { tone: 0.6 })
    const foot = a.h > 0.95 && !soft && !D.look.id.match(/scandi|sixties|modern|deco/)
    legs(b, D, kind, hx, (z1 - z0) / 2, under - 0.02, { r: 0.03, inset: 0.004 })
    if (foot && !a.extra) bedEnd(b, D, hx + 0.012, z1 + 0.012, under + 0.06, y + 0.16 + (a.h - 0.95) * 0.3, { foot: true })
  }
  const bare = low || soft || a.h <= 0.95 || !!D.look.id.match(/scandi|sixties|modern|deco/)
  bedEnd(b, D, hx + (low ? wide : 0.012), z0 + (soft ? 0.012 : -0.012), y - 0.02, a.h)
  if (a.extra) {
    // four posts, a frame and a cloth over them
    const H = 2.02
    const r = 0.024 * D.thick
    const [X, Z] = [hx + 0.01 + wide, z1 + 0.012 + wide / 2]
    for (const x of [-X, X])
      for (const z of [z0 - 0.012, Z]) {
        if (D.legs === 'turned' || D.legs === 'cabriole') {
          b.put(post(x, z, 0, 0.62, r * 1.15, r * 1.15), f, { up: true })
          b.put(turned([[r * 0.9, 0.615], [r * 1.25, 0.68], [r * 0.7, 0.75], [r * 1.1, 1.0], [r * 0.85, 1.5], [r * 0.7, H - 0.12], [r * 1.2, H - 0.08], [r, H]], b.seg(8)).place([x, 0, z]), f, { up: true }) // prettier-ignore
        } else b.put(post(x, z, 0, H, r, r), f, { up: true })
      }
    for (const z of [z0 - 0.012, Z]) b.put(plankAt(0, H - 0.02, z, X + r, 0.024, r * 0.8, 0.005, 'z'), f)
    for (const x of [-X, X]) b.put(plankAt(x, H - 0.02, (z0 + Z) / 2, r * 0.8, 0.024, (Z - z0) / 2, 0.005, 'x'), f)
    for (const x of [-1, 1]) {
      b.put(hanging(0.17, 0.14, H - 0.03, { folds: 3, rows: 2, deep: 0.028, wide: (t_) => 0.8 + 0.35 * Math.abs(t_ - 0.45) }), D.linen, { at: [x * (X - 0.12), 0, z0 + 0.03], plain: true }) // prettier-ignore
      b.put(hanging(0.12, 0.14, H - 0.03, { folds: 2, rows: 2, deep: 0.028, wide: (t_) => 0.8 + 0.4 * Math.abs(t_ - 0.45) }), D.linen, { at: [x * X, 0, Z - 0.16], turn: [0, Math.PI / 2, 0], plain: true }) // prettier-ignore
    }
  }
  bedding(b, D, hx - 0.035, z0 + 0.03, z1 - (bare ? 0.03 : 0.05), y, 0.19, { sleeps: a.sleeps, hangs: low ? 0.13 : 0.2, foot: bare && !a.extra, cosy: a.cosy, out: low ? 0.02 : 0.05, slim: a.extra })
  const n = a.sleeps
  for (let k = 0; k < n; k++) b.mark('lie', [n > 1 ? (k ? hx / 2 : -hx / 2) : 0, y + 0.05, 0], { turn: 0, room: [hx / n, (z1 - z0) / 2] })
  b.mark('sit', [hx - 0.08, y + 0.05, 0.25], { turn: Math.PI / 2, room: [0.3, 0.3] })
  b.solid(-hx, hx, 0, y, z0, z1).solid(-hx, hx, y, a.h, z0 - 0.04, z0 + 0.04)
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Two beds one over the other, a ladder at the foot. */
function bunk(b: Bench, D: Design, a: Ask) {
  const [hx, z0, z1] = [a.w / 2, -a.d / 2, a.d / 2]
  const f = D.frame
  const r = 0.028 * Math.min(1.2, D.thick)
  const H = a.h
  for (const x of [-1, 1])
    for (const z of [z0 + r, z1 - r]) {
      b.put(post(x * (hx - r), z, 0, H, r, r), f, { up: true })
      if (D.soft > 0.4) b.put(turned([[r * 0.5, 0], [r * 1.2, 0.03], [r * 0.8, 0.06], [0, 0.066]], 8).place([x * (hx - r), H - 0.004, z]), D.look.id === 'play' ? { is: 'paint', c: hex(D.plan.accent) } : f) // prettier-ignore
    }
  for (const [k, y] of [0.42, H - 0.42].entries()) {
    const deck = y - 0.12
    for (const s of [-1, 1]) b.put(plankAt(s * (hx - r), deck, 0, 0.012, 0.075, a.d / 2 - r, 0.005, 'x'), f)
    for (const z of [z0 + r, z1 - r]) b.put(plankAt(0, deck, z, hx - r, 0.075, 0.012, 0.005, 'z'), f)
    b.put(plank(-hx + r, hx - r, deck - 0.02, deck + 0.01, z0 + r, z1 - r, 0), f, { tone: 0.6 })
    const c = k ? { ...D, cloth: D.cloth.is === 'leather' ? D.accent : D.second, second: D.cloth } : D
    bedding(b, c, hx - r * 2 - 0.004, z0 + r * 2, z1 - r * 2, y, 0.12, { sleeps: 1, hangs: 0.05, foot: false, cosy: false, plain: k === 0 })
    // the ends, and a rail so nobody falls
    for (const z of [z0 + r, z1 - r]) if (!(k && z > 0)) for (const q of k ? [0.2, 0.32] : [0.2]) b.put(plankAt(0, y + q, z, hx - r, 0.028, 0.0095, 0.004, 'z'), f)
    if (k) for (const s of [-1, 1]) for (const q of [0.17, 0.3]) b.put(plankAt(s * (hx - r), y + q, s > 0 ? -0.0 : 0, 0.0095, 0.028, a.d / 2 - r, 0.004, 'x'), f)
    b.mark('lie', [0, y + 0.05, 0], { turn: 0, room: [hx, a.d / 2] })
  }
  // the ladder, leaning on the foot
  const lean = 0.2
  const top = H - 0.14
  for (const s of [-1, 1]) b.put(sweep([[s * 0.17, 0, z1 + lean], [s * 0.17, top, z1 + 0.012]], () => cutRect(0.016, 0.024, 0.004), { up: [0, 0, 1], caps: [false, true] }), f, { up: true }) // prettier-ignore
  const n = Math.round(top / 0.24)
  for (let k = 1; k < n; k++) {
    const y = (top * k) / n
    b.put(plankAt(0, y, z1 + 0.012 + (lean - 0.012) * (1 - y / top), 0.17, 0.011, 0.03, 0.004), D.look.id === 'play' ? D.wood : f)
  }
  b.mark('sit', [0.15, 0.47, 0.1], { turn: Math.PI / 2, room: [0.3, 0.3] })
  b.solid(-hx, hx, 0, H, z0, z1)
}
/** A child's bed: low, a rail at its side, its head a shape to like. */
function childbed(b: Bench, D: Design, a: Ask) {
  const [hx, z0, z1] = [a.w / 2, -a.d / 2, a.d / 2]
  const f = D.frame
  const y = 0.38
  const r = 0.024 * Math.min(1.25, D.thick)
  for (const s of [-1, 1]) b.put(plankAt(s * (hx - 0.012), y - 0.13, 0, 0.012, 0.085, a.d / 2 - 0.02, 0.006, 'x'), f)
  b.put(plank(-hx + 0.015, hx - 0.015, y - 0.17, y - 0.12, z0 + 0.02, z1 - 0.02, 0), f, { tone: 0.6 })
  if (a.extra) {
    // a little house round it
    const H = 1.15
    const peak = H + hx * 0.85
    for (const z of [z0 + r, z1 - r]) {
      for (const s of [-1, 1]) {
        b.put(post(s * (hx - r), z, 0, H, r, r), f, { up: true })
        b.put(sweep([[s * (hx - r * 0.4), H - 0.03, z], [0, peak, z]], () => cutRect(r * 0.9, r * 0.95, 0.004), { up: [0, 0, 1] }), f) // prettier-ignore
      }
      b.put(plankAt(0, y - 0.13, z, hx - r, 0.085, 0.012, 0.005, 'z'), f)
      b.put(plankAt(0, y + 0.22, z, hx - r, 0.03, 0.01, 0.004, 'z'), f)
    }
    b.put(plankAt(0, peak - 0.012, 0, r * 0.9, r * 0.9, a.d / 2, 0.005, 'x'), f)
    for (const s of [-1, 1]) b.put(plankAt(s * (hx - r), H - 0.02, 0, r * 0.8, r * 0.8, a.d / 2 - r, 0.004, 'x'), f)
    // a string of flags under its ridge
    const flags = [D.plan.accent, D.plan.cloth, D.plan.second, D.plan.paint]
    const line = steps(-1, 1, 8).map((t): V3 => [t * (hx - r), H - 0.02 - 0.13 * (1 - t * t), z1 - r + 0.004])
    b.put(
      sweep(line, () => circle(0.003, 4), { round: true }),
      D.linen,
    )
    for (let k = 1; k < 8; k++) b.put(plankFlag(line[k], 0.05), { is: 'cloth', c: hex(flags[k % 4]) }, { plain: true })
  } else {
    for (const [z, top] of [
      [z0 + 0.012, a.h],
      [z1 - 0.012, a.h * 0.72],
    ] as const) {
      // prettier-ignore
      const rise = 0.12
      const xs = crestXs(D.crest === 'flat' ? 'round' : D.crest, hx)
      b.put(
        rail(xs, (x) => [y - 0.2, top - rise + rise * crestAt(D.crest === 'flat' ? 'round' : D.crest, x / hx), z - 0.012, z + 0.012], 0.006),
        f,
      )
      if (z < 0 || top > 0.5) {
        const dot: Finish = { is: 'paint', c: hex(D.plan.accent) }
        const s = z < 0 ? 1 : 1
        b.put(board((i) => star(0.075 - i, 0.036 - i * 0.5), [[0, -0.004], [0, 0.006], [0.004, 0.009]], { edges: [1] }), dot, { at: [0, (y + top) / 2 + 0.02, z + 0.012 * s], turn: [Math.PI / 2, 0, 0] }) // prettier-ignore
      }
    }
    legs(b, D, D.legs === 'turned' || D.legs === 'square' || D.legs === 'tapered' ? D.legs : 'round', hx, a.d / 2, y - 0.17, { r: 0.026, inset: 0.003 })
  }
  // the rail at the head's end, on both sides
  for (const s of [-1, 1]) {
    const [p, q] = [z0 + 0.02, z0 + a.d * 0.5]
    b.put(plankAt(s * (hx - 0.012), y + 0.17, (p + q) / 2, 0.011, 0.026, (q - p) / 2, 0.006, 'x'), f)
    for (let k = 1; k <= 3; k++) b.put(plankAt(s * (hx - 0.012), y + 0.05, p + ((q - p) * k) / 3 - 0.02, 0.0085, 0.13, 0.017, 0.003, 'x'), f, { up: true })
  }
  bedding(b, D, hx - 0.03, z0 + 0.03, z1 - 0.03, y, 0.13, { sleeps: 1, hangs: 0.045, foot: false, cosy: a.cosy })
  b.mark('lie', [0, y + 0.05, 0], { turn: 0, room: [hx, a.d / 2] }).mark('sit', [hx - 0.08, y + 0.05, a.d * 0.22], { turn: Math.PI / 2, room: [0.25, 0.25] })
  b.solid(-hx, hx, 0, y, z0, z1)
}
export const star = (r: number, q: number): [number, number][] => Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2 + Math.PI / 2; const l = k % 2 ? q : r; return [Math.cos(a) * l, -Math.sin(a) * l] }) // prettier-ignore
/** A small flag hanging from a string. */
export const plankFlag = ([x, y, z]: V3, w: number) => {
  const s = plank(-w * 0.75, w * 0.75, -w * 2, 0, -0.002, 0.002, 0)
  s.warp((px, py, pz) => [py < -w ? 0 : px, py, pz])
  return s.place([x, y + 0.002, z])
}
/** A cradle on its rockers. */
function cradle(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = D.frame
  const [y0, y1] = [0.2, a.h * 0.66]
  const out = (y: number) => 0.7 + (0.3 * (y - y0)) / (y1 - y0)
  for (const [z, s] of [
    [-hz, 1],
    [hz, 0],
  ] as const) {
    // prettier-ignore
    const top = s ? a.h : y1 + 0.06
    const crest = D.crest === 'flat' ? 'round' : D.crest
    const end = rail(crestXs(crest, 1), () => [0, 1, z - 0.011, z + 0.011], 0.004).warp((u, v, w) => {
      const y = y0 - 0.02 + (top - 0.09 + 0.09 * crestAt(crest, u) - y0 + 0.02) * v
      return [u * hx * out(Math.min(y, y1 + 0.05)), y, w]
    })
    b.put(end, f)
    // the rocker under each end
    b.put(sweep(steps(-1, 1, 10).map((t): V3 => [t * (hx + 0.09), 0.016 + 0.07 * t * t, z]), () => cutRect(0.014, 0.016, 0.004), { up: [0, 1, 0] }), f) // prettier-ignore
    for (const x of [-1, 1]) b.put(post(x * hx * 0.5, z, 0.02, y0 + 0.02, 0.016, 0.011, { foot: true }), f, { up: true })
  }
  // slatted sides
  for (const s of [-1, 1]) {
    const go = (y: number): V3 => [s * hx * out(y), y, 0]
    for (const y of [y0 + 0.012, y1]) b.put(plankAt(go(y)[0], y, 0, 0.0115, 0.02, hz, 0.005, 'x'), f)
    const n = 7
    for (let k = 0; k < n; k++) {
      const z = -hz + (2 * hz * (k + 0.5)) / n
      b.put(rod([go(y0)[0], y0, z], [go(y1)[0], y1, z], 0.0085, { seg: 5 }), f, { up: true })
    }
  }
  b.put(plank(-hx * 0.72, hx * 0.72, y0 - 0.004, y0 + 0.014, -hz, hz, 0), f, { tone: 0.7 })
  const w = hx * 0.76
  b.put(bolster(-w, w, y0 + 0.01, y0 + 0.1, -hz + 0.02, hz - 0.02, 0.03), D.linen, { plain: true })
  b.put(pillow(w * 0.98, 0.05, hz * 0.62, { nx: 7, nz: 7, square: 5, mark: marksOf(D.pattern === 'plain' ? 'dots' : D.pattern), dots: true }), D.cloth.is === 'leather' ? D.accent : D.cloth, {
    at: [0, y0 + 0.11, hz * 0.34],
  })
  b.put(pillow(w * 0.7, 0.04, 0.11, { nx: 4, nz: 4, square: 2.6 }), D.linen, { at: [0, y0 + 0.12, -hz + 0.16], turn: [0.2, 0, 0] })
  b.mark('lie', [0, y0 + 0.13, 0], { turn: 0, room: [w, hz] }).solid(-hx, hx, 0, y1, -hz, hz)
}
export const BEDS: Kind[] = [
  { id: 'bed', label: 'מיטה', group: 'beds', layer: 'floor', w: [0, 0.5, 1], d: [2.02, 2.08, 2.14], h: [0.8, 1.05, 1.4], rows: ['sleeps', 'extra', 'legs', 'back', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 2.4, make: (b, D, a) => bed(b, D, { ...a, w: a.w <= 1 ? (a.sleeps > 1 ? 1.45 + 0.42 * a.w : 0.95 + 0.2 * a.w) : a.w }) }, // prettier-ignore
  { id: 'bunk', label: 'מיטת קומותיים', group: 'beds', layer: 'floor', w: [0.96, 1.0, 1.08], d: [1.95, 2.05, 2.1], h: [1.6, 1.7, 1.82], rows: ['cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.7, make: bunk }, // prettier-ignore
  { id: 'childbed', label: 'מיטת ילדים', group: 'beds', layer: 'floor', w: [0.76, 0.84, 0.92], d: [1.5, 1.62, 1.76], h: [0.68, 0.8, 0.95], rows: ['extra', 'legs', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.8, make: childbed }, // prettier-ignore
  { id: 'cradle', label: 'עריסה', group: 'beds', layer: 'floor', w: [0.5, 0.56, 0.64], d: [0.86, 0.94, 1.02], h: [0.78, 0.86, 0.96], rows: ['wood', 'paint', 'cloth', 'pattern'], weight: 0.6, make: cradle }, // prettier-ignore
]
