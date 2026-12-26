import type { V3 } from '../../../src/lib/sculpt'
import type { Bench } from './bench'
import { board, circle, cutRect, curve, pillow, pipe, plank, plankAt, post, rail, rod, squared, steps, sweep, thrown, turned } from './form'
import { apron, bolster, chairBack, crestAt, crestXs, cushion, legs, thrownCushion, weave } from './joinery'
import type { Ask, Kind } from './kinds'
import type { Arms, Design, Legs } from './looks'

// Everything one sits on. A seat is 0.42 to 0.48 m high where one sits (a bar stool's 0.65 to 0.75), a dining chair 0.42 to
// 0.52 wide, a lounge seat 0.5 to 0.62 deep; a back leans 8 to 14 degrees, an arm is 0.18 to 0.24 over the seat.

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const seatHeight = (D: Design) => 0.45 + 0.015 * D.look.high
/** The legs a chair can have (a table's trestle is no chair's). */
export const chairLegs = (k: Legs): Legs => (k === 'trestle' || k === 'bun' || k === 'plinth' ? 'square' : k === 'panel' ? 'sled' : k)
/** The legs under something low and heavy. */
export const lowLegs = (k: Legs): Legs => (k === 'trestle' || k === 'panel' ? 'square' : k === 'pedestal' ? 'plinth' : k)
const GOES_UP: Legs[] = ['square', 'turned', 'tapered', 'cabriole', 'sled']

/** A seat, its top at y; returns how high the legs under it reach. */
function seat(b: Bench, D: Design, hx: number, hz: number, y: number, o: { round?: boolean; apron?: boolean } = {}): number {
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const r = D.soft * 0.06 + 0.012
  const out = o.round ? (i: number) => circle(hx - i, 20, hz - i) : squared(hx, hz, r, 3)
  if (D.seat === 'woven' && !o.round) {
    // four bars, and rush woven round them to the middle
    const k = 0.016 * D.thick
    for (const s of [-1, 1]) {
      b.put(rod([-hx + k, y - 0.02, s * (hz - k)], [hx - k, y - 0.02, s * (hz - k)], k, { seg: b.seg(7) }), f)
      b.put(rod([s * (hx - k), y - 0.021, -hz + k], [s * (hx - k), y - 0.021, hz - k], k, { seg: b.seg(7) }), f)
    }
    const n = 6
    const rush = pillow(hx - k * 0.7, 0.02, hz - k * 0.7, { nx: n, nz: n, square: 5, corner: 0, rim: 0.8, crown: -0.35, mark: (i, j) => Math.max(Math.abs(i - n / 2), Math.abs(j - n / 2)) % 2 === 1 })
    b.put(rush, D.straw, { at: [0, y - 0.014, 0], plain: true })
    return y - 0.012
  }
  if (D.seat === 'cushion') {
    const t = 0.024
    const c = 0.05
    b.put(board(out, [[0.004, 0], [0, 0.004], [0, t - 0.004], [0.004, t]], { edges: [0, 2] }), f, { at: [0, y - c - t + 0.006, 0] }) // prettier-ignore
    if (o.round)
      b.put(turned([[hx * 0.86, 0], [hx * 0.95, 0.012], [hx * 0.95, 0.03], [hx * 0.8, c - 0.006], [hx * 0.4, c], [0, c]], b.seg(18)).place([0, y - c, 0], [0, 0, 0], [1, 1, hz / hx]), D.cloth) // prettier-ignore
    else cushion(b, D.cloth, -hx + 0.008, hx - 0.008, y - c, y, -hz + 0.008, hz - 0.008, { pattern: D.pattern, corner: 0.03 + 0.08 * D.soft, tuft: D.buttons ? 0.006 : 0, crown: 0 })
    return y - c - t + 0.006
  }
  const t = 0.03 * (0.7 + 0.3 * D.thick)
  b.put(board(out, [[0.012, 0], [0, 0.01], [0, t - 0.007], [0.008, t]], { edges: [2] }), f, { at: [0, y - t, 0] }) // prettier-ignore
  return y - t
}

function chair(b: Bench, D: Design, a: Ask, o: { arms?: boolean; rock?: boolean } = {}) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = seatHeight(D)
  const kind = o.rock ? (GOES_UP.includes(D.legs) ? 'square' : 'round') : chairLegs(D.legs)
  const H = Math.max(0.3, a.h - y)
  const round = D.top !== 'planks' && D.top !== 'plain' && D.seat !== 'woven' && ['splayed', 'pedestal', 'hairpin'].includes(kind)
  const lift = o.rock ? 0.05 : 0
  const under = seat(b, D, hx, hz, y, { round })
  const rake = 0.17
  const r = 0.0165 * D.thick
  const f = D.frame
  const back = D.back === 'shell' && D.look.id !== 'deco' && D.look.id !== 'royal' && D.look.id !== 'bamboo' ? 'panel' : D.back
  // (a bow or a fan is set in the seat; the rest stands between the rear legs)
  const whole = GOES_UP.includes(kind) && back !== 'hoop' && back !== 'shell'
  const zb = -hz + r + 0.003
  if (whole) {
    // the rear legs go up into the back, bent at the seat
    for (const x of [-1, 1]) {
      const X = x * (hx - r - 0.003)
      const top: V3 = [X, y + (H - 0.012) * Math.cos(rake), zb - (H - 0.012) * Math.sin(rake)]
      const path: V3[] = [[X, lift, zb - 0.045], [X, y * 0.5, zb - 0.008], [X, y - 0.01, zb], [X, y + 0.05, zb - 0.006], top] // prettier-ignore
      b.put(
        sweep(path, (_, t) => cutRect(r * (t > 0.9 ? 0.82 : 1), r * (t < 0.1 ? 0.85 : t > 0.9 ? 0.8 : 1.1), 0.004), { up: [0, 0, 1], caps: [true, true] }),
        f,
        { up: true },
      )
    }
    legs(b, D, kind === 'sled' ? 'square' : kind, hx, hz, under, { r: 0.019, front: true, inset: 0.002, f })
    if (kind !== 'cabriole') {
      apron(b, D, hx - r * 1.4, hz - r * 1.2, under + 0.002, 0.045, D.frame)
      if (kind === 'sled') for (const x of [-1, 1]) b.put(plankAt(x * (hx - r - 0.003), 0.015, -0.02, r, 0.015, hz + 0.02, 0.004), f)
      else for (const x of [-1, 1]) b.put(plankAt(x * (hx - r - 0.004), y * 0.42, -0.002, r * 0.5, r * 0.8, hz - r, 0.002), f)
      if (kind !== 'sled') b.put(plankAt(0, y * 0.42, 0.01, hx - r * 1.2, r * 0.75, r * 0.5, 0.002), f)
    } else apron(b, D, hx - r * 1.4, hz - r * 1.2, under + 0.002, 0.055, D.frame)
  } else if (kind === 'pedestal') legs(b, D, 'pedestal', hx * 1.25, hz * 1.25, under, {})
  else {
    legs(b, D, kind, hx, hz, under, {
      r: 0.0185,
      inset: GOES_UP.includes(kind) ? 0.008 : D.look.id === 'bamboo' ? 0.004 : 0.02,
      bars: !!o.rock || kind === 'round' || (kind === 'splayed' && D.thick > 0.8),
    })
    if (kind === 'round') apron(b, D, hx - 0.03, hz - 0.03, under + 0.002, 0.034, D.leg)
  }
  // (on a round seat its foot stands in from the rim)
  const [hw, z0] = whole ? [hx - r - 0.003, zb] : round ? [hx * 0.62, -hz * 0.72] : [hx * 0.8, -hz + 0.05]
  chairBack(b, D, { kind: back, hw, tall: H / Math.cos(rake), y, z: z0, rake, posts: !whole && back !== 'hoop' && back !== 'shell' })
  if (o.arms) {
    const ay = y + 0.215
    const zr = z0 - (ay - y) * Math.tan(rake)
    for (const x of [-1, 1]) {
      const X = x * (hw + r * 0.4)
      const [front, rear]: V3[] = [[x * (hx + 0.012), ay, hz - 0.05], [X, ay + 0.012, zr]] // prettier-ignore
      b.put(sweep(curve([rear, [x * (hx + 0.022), ay + 0.012, (hz - 0.05 + zr) / 2], front, [x * (hx + 0.008), ay - 0.012, hz + 0.005]], 2), (_, t) => cutRect(0.017 + 0.009 * Math.sin(t * 2.6), 0.0105, 0.004)), f) // prettier-ignore
      b.put(rod([x * (round ? hx * 0.8 : hx - 0.034), y - 0.02, hz * (round ? 0.3 : 0.45)], [x * (hx + 0.014), ay - 0.002, hz - 0.075], r * 0.72, { seg: b.seg(7) }), f, { up: true })
    }
  }
  if (o.rock)
    for (const x of [-1, 1]) {
      const X = x * (whole ? hx - r - 0.003 : hx - 0.03)
      const line = steps(-1, 1, 10).map((t): V3 => [X, 0.0145 + 0.075 * t * t, t * (hz + 0.2) - 0.04])
      b.put(
        sweep(line, () => cutRect(0.012, 0.0145, 0.004)),
        f,
      )
      for (const z of [-hz + 0.02, hz - 0.03]) b.put(plankAt(X, 0.05, z - (z < 0 && whole ? 0.04 : 0), 0.011, 0.034, 0.014, 0.002), f, { up: true })
    }
  if (a.cosy) thrownCushion(b, D.accent, [0, y + 0.14, zb + 0.075], 0.155, 0.3, 0.06, D.pattern === 'dots' ? undefined : D.pattern)
  b.mark('sit', [0, y, 0.02], { turn: 0, room: [hx, hz] })
  b.solid(-hx, hx, 0, y, -hz, hz).solid(-hx, hx, y, a.h, -hz - 0.12, -hz + 0.04)
}

function stool(b: Bench, D: Design, a: Ask) {
  const y = a.h
  const r = a.w / 2
  const kind = chairLegs(D.legs)
  const round = D.seat !== 'woven' && D.look.id !== 'japanese' && b.d.of('round').yes(0.7)
  const under = seat(b, D, r, round ? r : a.d / 2, y, { round })
  const k = kind === 'cabriole' || kind === 'sled' ? 'turned' : kind
  if (k === 'pedestal') legs(b, D, k, r * 1.35, r * 1.35, under)
  const out = r * (round ? (k === 'splayed' ? 0.86 : 0.74) : 1)
  if (k !== 'pedestal') legs(b, D, k, out, round ? out : a.d / 2, under, { r: 0.017, bars: true, inset: k === 'splayed' && y > 0.55 ? -0.012 : 0.008 })
  if (y > 0.55 && k !== 'pedestal') {
    // a ring for the feet
    const h = 0.2
    const leg = 0.017 * D.thick
    // (through the middle of its legs, where they are at that height)
    const q = 1.414 * (k === 'splayed' ? out + 0.012 - leg * 0.6 - Math.min(0.09, under * 0.16) * (h / under) : out - 0.008 - leg)
    if (round && (k === 'splayed' || k === 'round')) b.put(sweep(Array.from({ length: 14 }, (_, i): V3 => [Math.sin((i / 14) * 6.2832) * q, h, Math.cos((i / 14) * 6.2832) * q]), () => circle(0.0075, 5), { ring: true, round: true }), D.metal) // prettier-ignore
  }
  b.mark('sit', [0, y, 0], { turn: 0, room: [r, r] }).solid(-r, r, 0, y, -r, r)
}

function bench(b: Bench, D: Design, a: Ask) {
  const [hx, hz] = [a.w / 2, a.d / 2]
  const y = seatHeight(D)
  const kind: Legs = D.legs === 'pedestal' ? 'panel' : D.legs === 'plinth' || D.legs === 'bun' ? 'square' : D.legs
  const f = D.frame.is === 'metal' ? D.wood : D.frame
  const t = 0.036
  const soft = D.seat === 'cushion' ? 0.05 : 0
  const top = y - soft
  if (D.top === 'planks') for (const s of [-1, 1]) b.put(plank(-hx, hx, top - t, top, s > 0 ? 0.004 : -hz, s > 0 ? hz : -0.004, 0.006), f)
  else b.put(board(squared(hx, hz, 0.012 + 0.05 * D.soft, 3), [[0.006, 0], [0, 0.006], [0, t - 0.007], [0.008, t]], { edges: [0, 2] }), f, { at: [0, top - t, 0] }) // prettier-ignore
  legs(b, D, kind, hx - 0.02, hz - (kind === 'trestle' ? 0 : 0.01), top - t, { r: 0.022, bars: kind === 'square' || kind === 'turned' })
  if (['square', 'turned', 'tapered', 'cabriole'].includes(kind)) apron(b, D, hx - 0.05, hz - 0.04, top - t + 0.002, 0.06, D.frame)
  if (D.top === 'planks' && kind !== 'trestle') for (const x of [-0.6, 0.6]) b.put(plankAt(x * hx, top - t - 0.008, 0, 0.03, 0.012, hz - 0.02, 0.003), f, { tone: 0.8 })
  if (soft)
    for (let k = 0; k < Math.max(1, Math.round(hx / 0.5)); k++) {
      const n = Math.max(1, Math.round(hx / 0.5))
      const w = (2 * hx - 0.02) / n
      cushion(b, D.cloth, -hx + 0.012 + k * w, -hx + 0.008 + (k + 1) * w, top - 0.002, y, -hz + 0.01, hz - 0.01, { pattern: D.pattern, tuft: D.buttons ? 0.006 : 0, nz: 4 })
    }
  if (a.h > y + 0.2) {
    const H = a.h - y
    for (const x of [-1, 1]) b.put(post(x * (hx - 0.03), -hz + 0.02, top - 0.03, a.h - 0.02, 0.018, 0.018, { lean: [0, -(a.h - top) * 0.192], foot: true }), D.frame, { up: true })
    chairBack(b, D, { kind: D.back === 'hoop' || D.back === 'shell' || D.back === 'vase' ? 'slats' : D.back, hw: hx - 0.03, tall: H + 0.005, y, z: -hz + 0.014, rake: 0.19, bow: 0.004 })
  }
  if (a.cosy) for (const s of [-1, 1]) if (a.h > y + 0.2) thrownCushion(b, s > 0 ? D.accent : D.second, [s * (hx - 0.24), y + 0.16, -hz + 0.12], 0.17, 0.32, s * -0.12, s > 0 ? undefined : D.pattern)
  const n = Math.max(1, Math.round(a.w / 0.55))
  for (let k = 0; k < n; k++) b.mark('sit', [-hx + (a.w * (k + 0.5)) / n, y, 0.02], { turn: 0, room: [a.w / n / 2, hz] })
  b.solid(-hx, hx, 0, y, -hz, hz)
}

function pouf(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const y = clamp(a.h, 0.38, 0.46)
  const wedge = D.look.id === 'bamboo' || D.look.id === 'rustic'
  const n = b.seg(16)
  const s = turned([[r * 0.8, 0], [r * 0.97, y * 0.14], [r, y * 0.45], [r * 0.95, y * 0.8], [r * 0.7, y * 0.985], [r * 0.12, y], [0, y - 0.008]], n) // prettier-ignore
  for (let k = 0; k < n * 6; k++) s.m[k] = wedge ? ((k % n) + Math.floor(k / n)) % 2 : (k % n) % 4 === 1 ? 1 : 0
  b.put(s, wedge ? D.straw : D.cloth, { plain: true })
  b.put(turned([[0.02, y - 0.006], [0.018, y + 0.004], [0, y + 0.006]], 8), D.accent, { plain: true }) // prettier-ignore
  b.mark('sit', [0, y, 0], { turn: 0, room: [r, r] }).solid(-r, r, 0, y, -r, r)
}

// ───────────────────────────── armchairs and sofas ─────────────────────────────

const ARM: Record<Arms, number> = { square: 0.13, round: 0.19, scroll: 0.15, wood: 0.05, wing: 0.13 }
/** An arm, about its own middle in x: its foot at y0, its top at y1, from z0 to z1. */
function arm(b: Bench, D: Design, kind: Arms, x: number, side: number, y0: number, y1: number, z0: number, z1: number, backTop: number) {
  const w = ARM[kind] / 2
  const f = D.cloth
  if (kind === 'square') b.put(bolster(x - w, x + w, y0, y1, z0, z1, 0.02 + 0.035 * D.soft), f)
  if (kind === 'round') b.put(bolster(x - w, x + w, y0, y1, z0, z1, 0.05 + (w - 0.05) * (0.5 + 0.5 * D.soft), { seg: b.fine ? 5 : 3 }), f)
  if (kind === 'scroll' || kind === 'wing') {
    const r = kind === 'wing' ? 0.05 : 0.068
    const out = x + side * 0.018
    b.put(bolster(x - w * 0.62, x + w * 0.62, y0, y1 - r * 0.7, z0, z1 - 0.012, 0.025), f)
    b.put(rod([out, y1 - r, z0 + 0.03], [out, y1 - r, z1 + 0.006], r, { seg: b.seg(12) }), f)
    // the rose at its front
    b.put(turned([[r * 0.98, 0], [r * 0.9, 0.012], [r * 0.55, 0.008], [r * 0.4, 0.016], [0, 0.018]], b.seg(12)).place([out, y1 - r, z1 + 0.003], [Math.PI / 2, 0, 0]), D.frame, { up: true }) // prettier-ignore
    b.put(
      rail([-w * 0.42, w * 0.42], () => [y0, y1 - r * 1.7, -0.006, 0.006], 0.004),
      D.frame,
      { at: [x, 0, z1 - 0.008], up: true },
    )
  }
  if (kind === 'wing') {
    // the wing: from the arm up to the back's head, bulging to the front
    const n = 5
    const ring = steps(0, 1, n).map((t) => {
      const y = y1 - 0.06 + (backTop - 0.03 - y1 + 0.06) * t
      const reach = (z1 - z0) * (0.36 + 0.16 * Math.sin(Math.PI * (0.1 + t * 0.8)) - 0.12 * t)
      return { y, z: z0 + reach }
    })
    b.put(sweep(ring.map((q): V3 => [x, q.y, (z0 + q.z) / 2 + 0.01]), (i) => cutRect(0.03, (ring[i].z - z0) / 2, 0.018), { up: [0, 0, 1] }), f) // prettier-ignore
  }
}

/** Something to lounge on: one seat or four, round a corner or not. */
function lounge(b: Bench, D: Design, a: Ask) {
  const open = D.arms === 'wood'
  const kind: Arms = a.seats > 1 && D.arms === 'wing' ? 'scroll' : D.arms
  const y = 0.44 + 0.012 * D.look.high
  const armW = ARM[kind]
  const hw = a.w / 2
  const [z0, z1] = [-a.d / 2, a.d / 2]
  const armY = y + (D.look.high < -0.3 ? 0.14 : 0.2)
  const top = Math.max(armY + 0.08, a.h)
  const inner = hw - armW
  const n = a.seats
  const w = (inner * 2) / n
  const legH = D.legs === 'plinth' || D.legs === 'pedestal' ? 0.045 : D.legs === 'bun' ? 0.075 : D.look.high < -0.6 ? 0.08 : 0.135
  const long = a.corner && n > 1 ? 0.62 : 0
  const backD = 0.17
  const lowL = lowLegs(D.legs)
  const tufted = D.buttons || D.back === 'buttoned'
  const most = n > 1 ? (n > 2 || !b.fine ? 7 : 9) : 11
  if (open) {
    // a frame of wood, its cushions loose in it
    const f = D.frame
    const r = 0.021 * D.thick
    const seatY = y - 0.13
    const X = hw - r
    const rake = 0.2
    const bar = D.look.id === 'bamboo'
    const beam = (p: V3, q: V3, k = r) =>
      bar
        ? b.put(rod(p, q, k * 1.05, { seg: b.seg(8) }), f)
        : b.put(
            sweep([p, q], () => cutRect(k * 0.75, k * 1.15, 0.004)),
            f,
          )
    for (const x of [-X, X]) {
      const h = armY - 0.012
      if (bar) {
        b.put(rod([x, 0, z1 - r], [x, h, z1 - r], r, { seg: b.seg(8) }), f, { up: true }).put(rod([x, 0, z0 + 0.1], [x, top - 0.06, z0 + 0.02], r, { seg: b.seg(8) }), f, { up: true })
        b.put(
          pipe(
            curve(
              [
                [x, 0.1, z1 - r],
                [x, seatY + 0.02, (z0 + z1) / 2 + 0.05],
                [x, 0.1, z0 + 0.1],
              ],
              3,
            ),
            0.009,
            5,
          ),
          f,
        )
      } else {
        b.put(post(x, z1 - r, 0, h, r, r * 1.1), f, { up: true })
        b.put(post(x, z0 + 0.1, 0, top - 0.05, r, r * 1.1, { lean: [0, -0.1 - (top - 0.5) * 0.1] }), f, { up: true })
      }
      b.put(plank(x - r * 1.7, x + r * 1.7, armY - 0.013, armY + 0.011, z0 + 0.04, z1 + 0.012, 0.008), f)
      beam([x, seatY - 0.012, z0 + 0.08], [x, seatY - 0.012, z1 - r])
    }
    beam([-X, seatY - 0.012, z1 - r * 1.2], [X, seatY - 0.012, z1 - r * 1.2])
    beam([-X, seatY - 0.012, z0 + 0.1], [X, seatY - 0.012, z0 + 0.1])
    b.put(plank(-X, X, seatY - 0.006, seatY + 0.008, z0 + 0.09, z1 - r, 0), f, { tone: 0.8 })
    // the back's slats show from behind
    const back = Math.max(3, Math.round((hw * 2) / 0.16))
    const lean = (h: number) => z0 + 0.075 - (h - y) * Math.tan(rake) * 0.62
    beam([-X, top - 0.075, lean(top - 0.075)], [X, top - 0.075, lean(top - 0.075)])
    for (let k = 0; k < back; k++) {
      const x = -X + ((k + 0.5) / back) * 2 * X
      const [h0, h1] = [seatY - 0.01, top - 0.08]
      if (D.back === 'cane' || D.back === 'shell') continue
      b.put(
        bar
          ? rod([x, h0, z0 + 0.1], [x, h1, lean(h1)], 0.009, { seg: 5 })
          : sweep(
              [
                [x, h0, z0 + 0.1],
                [x, h1, lean(h1)],
              ],
              () => cutRect(0.02, 0.006, 0.002),
              { up: [0, 0, 1] },
            ),
        f,
        { up: true },
      )
    }
    if (D.back === 'cane' || D.back === 'shell') weave(b, D, X, (top - 0.08 - seatY) / 2, { at: [0, 0, 0], way: { at: [0, (top - 0.08 + seatY) / 2, (z0 + 0.1 + lean(top - 0.08)) / 2], turn: [-Math.atan((z0 + 0.1 - lean(top - 0.08)) / (top - 0.08 - seatY)), 0, 0] } }) // prettier-ignore
    const iw = (2 * (X - r)) / n
    for (let k = 0; k < n; k++) {
      const x = -X + r + (k + 0.5) * iw
      cushion(b, D.cloth, x - iw / 2 + 0.003, x + iw / 2 - 0.003, seatY + 0.004, y, z0 + 0.11, z1 - 0.01, { pattern: D.pattern, most, square: 7, tuft: D.buttons ? 0.008 : 0 })
      const h = (top - 0.015 - y + 0.03) / 2
      cushion(b, D.cloth, -iw / 2 + 0.006, iw / 2 - 0.006, -0.06, 0.06, -h, h, { pattern: D.pattern, most, square: 5, tuft: D.buttons ? 0.008 : 0 }, { way: { at: [x, y + h - 0.03, z0 + 0.135 - h * 0.12], turn: [-rake, 0, 0] } }) // prettier-ignore
    }
  } else {
    const f = D.cloth
    const base = legH + (y - 0.13 - legH)
    // the body under the cushions
    b.put(bolster(-hw + 0.012, hw - 0.012, legH, base, z0 + 0.012, z1 - 0.018, 0.022 + 0.03 * D.soft), f)
    legs(b, D, lowL, hw - 0.02, a.d / 2 - 0.03, legH + 0.012, { r: 0.022 })
    if (a.w > 1.9 && lowL !== 'plinth') for (const z of [z0 + 0.06, z1 - 0.08]) b.put(post(0, z, 0, legH + 0.012, 0.018, 0.018), D.leg, { up: true })
    // the back: soft, its head in the set's line
    const line = D.crest === 'crown' || D.crest === 'swoop' || D.crest === 'arch' || D.crest === 'scallop' || D.crest === 'step'
    const rise = line ? (a.seats > 1 ? 0.1 : 0.075) : 0
    if (line) {
      const xs = crestXs(D.crest, hw - 0.015)
      const at = (x: number) => top - rise + rise * crestAt(D.crest, x / (hw - 0.015)) - 0.012
      b.put(
        rail(xs, (x) => [legH + 0.03, at(x), z0, z0 + backD], 0.035),
        f,
        { plain: true },
      )
      b.put(
        rail(xs, (x) => [at(x) - 0.012, at(x) + 0.014, z0 + 0.012, z0 + backD - 0.03], 0.006),
        D.frame,
      )
    } else b.put(bolster(-hw + 0.004, hw - 0.004, legH + 0.02, top, z0, z0 + backD, 0.03 + 0.05 * D.soft, { seg: b.fine ? 4 : 3 }), f)
    for (const s of [-1, 1]) arm(b, D, kind, s * (hw - armW / 2), s, legH + 0.004, armY, z0 + 0.02, z1, top - rise)
    const deep = z1 - (z0 + backD) - 0.005
    for (let k = 0; k < n; k++) {
      const x = -inner + (k + 0.5) * w
      const far = long && k === n - 1 ? long : 0
      cushion(b, f, x - w / 2 + 0.002, x + w / 2 - 0.002, base - 0.006, y, z1 - deep, z1 + 0.012 + far, {
        pattern: D.pattern,
        most,
        square: 7,
        corner: 0.03 + 0.05 * D.soft,
        tuft: tufted && kind !== 'round' ? 0.008 : 0,
      })
      if (far) {
        b.put(bolster(x - w / 2 - 0.004, x + w / 2 + 0.004, legH, base, z1 - 0.05, z1 + far, 0.022 + 0.03 * D.soft), f)
        for (const q of [-1, 1]) b.put(post(x + q * (w / 2 - 0.05), z1 + far - 0.05, 0, legH + 0.01, 0.018, 0.018), D.leg, { up: true })
      }
      const h = (Math.min(top - rise, top - 0.02) - y + 0.05) / 2
      if (tufted) cushion(b, f, -w / 2 + 0.002, w / 2 - 0.002, -0.045, 0.045, -h, h, { square: 6, nx: 6, nz: 5, tuft: 0.014 }, { way: { at: [x, y + h - 0.03, z0 + backD + 0.012], turn: [-0.1, 0, 0] } }) // prettier-ignore
      else cushion(b, f, -w / 2 + 0.008, w / 2 - 0.008, -0.075, 0.075, -h, h, { pattern: D.pattern, most, square: 4, crown: 0.25 }, { way: { at: [x, y + h - 0.028, z0 + backD + 0.045], turn: [-0.2, 0, 0] } }) // prettier-ignore
    }
  }
  if (a.cosy) {
    const d = b.d.of('cosy')
    const zc = open ? z0 + 0.3 : z0 + backD + 0.19
    const half = clamp(w * 0.34, 0.15, 0.2)
    const x0 = inner - half - 0.02
    if (n === 1) thrownCushion(b, D.accent, [0.03, y + half * 0.86, zc], half, 0.36, 0.1, D.pattern === 'plain' ? undefined : 'stripes')
    else {
      thrownCushion(b, D.accent, [-x0, y + half * 0.86, zc], half, 0.36, 0.3)
      thrownCushion(b, D.second, [x0, y + half * 0.86, zc], half, 0.36, -0.28, d.pick(['stripes', 'checks', 'dots']))
      if (d.yes(0.6)) thrownCushion(b, D.accent, [-x0 + half * 1.5, y + half * 0.69, zc + 0.05], half * 0.82, 0.42, 0.12, 'checks')
    }
    if (d.yes(0.6) && !open && kind !== 'wing') {
      // a blanket over one arm
      const s = -1
      const [xi, xo] = [s * (hw - armW + 0.004), s * (hw - 0.004)]
      const path: [number, number][] = [[y + 0.02, xi], [armY - 0.05, xi + 0.002], [armY - 0.006, xi - 0.03], [armY - 0.002, (xi + xo) / 2], [armY - 0.008, xo + 0.03], [armY - 0.06, xo - 0.004], [(armY + legH) / 2, xo - 0.008], [legH + 0.07, xo - 0.012]] // prettier-ignore
      b.put(blanketOver(path, 0.17), D.second, { at: [0, 0, z1 - 0.32] })
    }
  }
  for (let k = 0; k < n; k++) b.mark('sit', [-inner + (k + 0.5) * w, y, z0 + backD + (z1 - z0 - backD) * 0.52], { turn: 0, room: [w / 2, (z1 - z0 - backD) / 2] })
  b.solid(-hw, hw, 0, y, z0, z1).solid(-hw, hw, y, top, z0, z0 + backD)
  if (long) b.solid(inner - w, inner, 0, y, z1, z1 + long)
}
/** A blanket's path across an arm (y, x), turned to lie over it. */
function blanketOver(path: [number, number][], hw: number) {
  const s = thrownStrip(path, hw)
  return s.place([0, 0, 0], [0, Math.PI / 2, 0])
}
const thrownStrip = (path: [number, number][], hw: number) => thrown(path, hw, { nx: 6, thick: 0.013, wave: (i, k) => (i % 2 ? 0.6 : 0) * (k > 1 ? 1 : 0.3), mark: (i) => i === 1 || i === 5 })

function office(b: Bench, D: Design, a: Ask) {
  const y = seatHeight(D)
  const [hx, hz] = [a.w / 2, a.d / 2]
  const f = D.metal
  for (let k = 0; k < 5; k++) {
    const t = (k / 5) * Math.PI * 2 + 0.3
    const go = (r: number, h: number): V3 => [Math.sin(t) * r, h, Math.cos(t) * r]
    b.put(
      sweep([go(0.02, 0.105), go(0.16, 0.085), go(0.27, 0.066)], (_, u) => cutRect(0.018 - 0.006 * u, 0.012 - 0.003 * u, 0.004)),
      f,
    )
    b.put(rod([go(0.27, 0.026)[0] - Math.cos(t) * 0.014, 0.026, go(0.27, 0)[2] + Math.sin(t) * 0.014], [go(0.27, 0)[0] + Math.cos(t) * 0.014, 0.026, go(0.27, 0)[2] - Math.sin(t) * 0.014], 0.026, { seg: 8 }), D.dark) // prettier-ignore
    b.put(rod(go(0.268, 0.03), go(0.268, 0.07), 0.008, { seg: 5 }), f)
  }
  b.put(turned([[0.032, 0.08], [0.032, 0.13], [0.022, 0.135], [0.018, y - 0.1], [0.07, y - 0.09], [0.09, y - 0.07]], 10), f) // prettier-ignore
  b.put(board(squared(hx - 0.02, hz - 0.02, 0.07, 3), [[0.02, 0], [0, 0.016], [0, 0.024]]), D.dark, { at: [0, y - 0.088, 0] }) // prettier-ignore
  cushion(b, D.cloth, -hx, hx, y - 0.07, y, -hz, hz, { pattern: D.pattern, corner: 0.09, square: 5, tuft: D.buttons ? 0.006 : 0 })
  const H = a.h - y
  b.put(sweep(curve([[0, y - 0.07, -hz * 0.3], [0, y - 0.06, -hz - 0.03], [0, y + 0.06, -hz - 0.065], [0, y + H * 0.5, -hz - 0.075]], 2), () => cutRect(0.026, 0.006, 0.002)), f) // prettier-ignore
  const shell = D.back === 'panel' || D.back === 'slats' || D.back === 'spindles'
  const h = H * 0.4
  if (shell && D.wood.is === 'wood')
    b.put(
      rail(steps(-hx * 0.9, hx * 0.9, 6), (x) => [y + H * 0.18, a.h - 0.03 * (x / hx) ** 4, -hz - 0.068 + 0.07 * (x / hx) ** 2, -hz - 0.052 + 0.07 * (x / hx) ** 2], 0.005),
      D.wood,
    )
  else
    cushion(
      b,
      D.cloth,
      -hx * 0.92,
      hx * 0.92,
      -0.032,
      0.032,
      -h,
      h,
      { pattern: D.pattern, corner: 0.1, square: 4.5, tuft: D.buttons ? 0.008 : 0 },
      { way: { at: [0, a.h - h, -hz - 0.045], turn: [-0.1, 0, 0] } },
    )
  for (const s of D.arms === 'wood' || D.arms === 'square' ? [-1, 1] : []) {
    b.put(
      pipe(
        [
          [s * (hx - 0.05), y - 0.07, 0],
          [s * (hx + 0.03), y - 0.066, 0],
          [s * (hx + 0.035), y + 0.1, -0.02],
          [s * (hx + 0.03), y + 0.19, -0.03],
        ],
        0.009,
        6,
        2,
      ),
      f,
    )
    b.put(plankAt(s * (hx + 0.028), y + 0.198, 0, 0.024, 0.011, 0.11, 0.006), shell ? D.wood : D.dark)
  }
  b.mark('sit', [0, y, 0.02], { turn: 0, room: [hx, hz] }).solid(-hx, hx, 0, a.h, -hz, hz)
}
export const SEATS: Kind[] = [
  { id: 'chair', label: 'כיסא', group: 'seats', layer: 'floor', w: [0.41, 0.45, 0.52], d: [0.4, 0.43, 0.48], h: [0.8, 0.9, 1.08], rows: ['legs', 'back', 'seat', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 2.2, make: (b, D, a) => chair(b, D, a) }, // prettier-ignore
  { id: 'carver', label: 'כיסא עם ידיות', group: 'seats', layer: 'floor', w: [0.48, 0.53, 0.58], d: [0.43, 0.46, 0.5], h: [0.84, 0.94, 1.12], rows: ['legs', 'back', 'seat', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], make: (b, D, a) => chair(b, D, a, { arms: true }) }, // prettier-ignore
  { id: 'rocker', label: 'כיסא נדנדה', group: 'seats', layer: 'floor', w: [0.5, 0.54, 0.6], d: [0.46, 0.49, 0.53], h: [0.98, 1.08, 1.2], rows: ['back', 'seat', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.7, make: (b, D, a) => chair(b, D, a, { arms: true, rock: true }) }, // prettier-ignore
  { id: 'office', label: 'כיסא מסתובב', group: 'seats', layer: 'floor', w: [0.44, 0.48, 0.54], d: [0.42, 0.45, 0.5], h: [0.82, 0.94, 1.14], rows: ['back', 'arms', 'cloth', 'wood', 'metal', 'pattern'], weight: 0.6, make: office }, // prettier-ignore
  { id: 'stool', label: 'שרפרף', group: 'seats', layer: 'floor', w: [0.32, 0.37, 0.44], d: [0.3, 0.36, 0.44], h: [0.42, 0.45, 0.48], rows: ['legs', 'seat', 'wood', 'paint', 'cloth', 'pattern'], weight: 0.7, make: stool }, // prettier-ignore
  { id: 'barstool', label: 'שרפרף גבוה', group: 'seats', layer: 'floor', w: [0.32, 0.36, 0.42], d: [0.32, 0.36, 0.42], h: [0.63, 0.68, 0.76], rows: ['legs', 'seat', 'wood', 'paint', 'cloth', 'metal'], weight: 0.7, make: stool }, // prettier-ignore
  { id: 'bench', label: 'ספסל', group: 'seats', layer: 'floor', w: [0.95, 1.25, 1.8], d: [0.34, 0.38, 0.46], h: [0.44, 0.6, 1.0], rows: ['legs', 'back', 'seat', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], make: bench }, // prettier-ignore
  { id: 'pouf', label: 'פוף', group: 'seats', layer: 'floor', w: [0.42, 0.5, 0.7], d: [0.42, 0.5, 0.7], h: [0.38, 0.42, 0.46], rows: ['cloth'], weight: 0.5, make: pouf }, // prettier-ignore
  { id: 'armchair', label: 'כורסה', group: 'seats', layer: 'floor', w: [0.74, 0.84, 0.98], d: [0.76, 0.84, 0.94], h: [0.76, 0.9, 1.12], rows: ['legs', 'back', 'arms', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 2, make: (b, D, a) => lounge(b, D, { ...a, seats: 1, corner: false }) }, // prettier-ignore
  { id: 'sofa', label: 'ספה', group: 'seats', layer: 'floor', w: [1.35, 1.95, 2.7], d: [0.8, 0.88, 0.98], h: [0.72, 0.84, 1.0], rows: ['seats', 'corner', 'legs', 'back', 'arms', 'cosy', 'wood', 'paint', 'cloth', 'pattern'], weight: 2.4, make: lounge }, // prettier-ignore
]
