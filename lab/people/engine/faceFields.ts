import { clamp, curve, mix, smooth, type V3 } from '../sdf'

// The face, moved. Like the body's shape, a feature's size and an expression are each a field in the head's own space
// (the eyes at y 0, the chin at −0.11, the face to +z; +x is the person's left): brows, lashes, glasses and a beard go
// with the skin under them. The head is sculpted with its mouth a little open and its eyes open; `shut` is the field that
// closes the mouth, and a person at rest has all of it.

export const EYE: V3 = [0.0325, 0, 0.0655]
export const EYE_R = 0.0199
/** the eye's opening: half its width and height, and how far its middle hangs under the ball's */
export const LID = { w: 0.0175, h: 0.0106, low: 0.0024, r: EYE_R + 0.0028 }
/** where the lips meet: its height, half its width, how far the corners rise; and how far it is sculpted open */
export const MOUTH = { y: -0.0595, w: 0.0246, up: 0.0026, gap: 0.0085, share: 0.72 }

const bell = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2))
const spot = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2)

/** the eye's opening at `u` (−1 the inner corner, 1 the outer): its upper and its lower edge */
export const lidTop = (u: number) => LID.h * Math.max(0, 1 - Math.abs(u + 0.08) ** 2.3) ** 0.62 - LID.low
export const lidLow = (u: number) => -LID.h * 0.92 * Math.max(0, 1 - Math.abs(u - 0.1) ** 2.4) ** 0.7 - LID.low
/** the line between the lips, closed */
export const lipLine = (ax: number) => MOUTH.y + MOUTH.up * clamp(ax / MOUTH.w, 0, 1.15) ** 2
/** how far apart the lips are sculpted there */
export const lipGap = (ax: number) => MOUTH.gap * Math.max(0, 1 - (ax / (MOUTH.w * 0.97)) ** 2) ** 0.62

/** Closes the mouth as it was sculpted: how far a place goes up. */
export function shutAt(x: number, y: number, z: number): number {
  const ax = Math.abs(x)
  const g = lipGap(ax)
  if (g <= 0 || z < 0.02) return 0
  const m = lipLine(ax)
  const [hi, lo] = [m + g * (1 - MOUTH.share), m - g * MOUTH.share]
  const w = smooth(0.02, 0.045, z)
  if (y > hi) return -(hi - m) * smooth(0.016, 0, y - hi) * w
  if (y < lo) return (m - lo) * smooth(0.034, 0, lo - y) * w
  return (m - y) * w
}

// ── features: sliders, each 0 as sculpted ──
export const FEATURES = [
  'wide',
  'jaw',
  'chin',
  'cheek',
  'eyeSize',
  'eyeApart',
  'eyeTilt',
  'noseWide',
  'noseLong',
  'noseOut',
  'noseUp',
  'lipsFull',
  'lipsWide',
  'browHigh',
  'browTilt',
  'browThick',
  'ridge',
  'ears',
] as const
export type Feature = (typeof FEATURES)[number]
/** what a part of the head is, for the fields that treat it apart */
export type HeadPart = 'skin' | 'eye' | 'lash' | 'brow' | 'teeth' | 'worn' | 'hair' | 'hat'
const HAIR: Feature[] = ['wide', 'jaw', 'cheek', 'ears']

export function featuresAt(x: number, y: number, z: number, part: HeadPart, out: Float32Array, at = 0) {
  out.fill(0, at, at + FEATURES.length * 3)
  if (part === 'hat') return
  const ax = Math.abs(x)
  const sx = Math.sign(x) || 1
  // (across the middle nothing jumps)
  const mid = sx * smooth(0, 0.006, ax)
  const put = (f: Feature, dx: number, dy: number, dz: number) => {
    if ((part === 'hair' && !HAIR.includes(f)) || (part === 'worn' && f !== 'wide' && f !== 'noseOut' && f !== 'cheek')) return
    const k = at + FEATURES.indexOf(f) * 3
    out[k] = dx
    out[k + 1] = dy
    out[k + 2] = dz
  }
  const front = smooth(-0.045, 0.03, z)
  const ex = ax - EYE[0]
  const de = Math.hypot(ex, y - EYE[1], (z - EYE[2]) * 0.8)
  const eye = part === 'eye' ? 1 : smooth(0.05, 0.02, de)
  put('eyeSize', sx * ex * eye, y * eye, (z - EYE[2]) * eye)
  const far = part === 'eye' ? 1 : smooth(0.055, 0.02, Math.hypot(ex, y * 0.8)) * front
  put('eyeApart', mid * 0.0325 * far * (part === 'eye' ? 1 : smooth(0.008, 0.02, ax)), 0, 0)
  if (part === 'eye' || part === 'teeth') return
  if (part === 'worn') {
    put('wide', x * 0.55, 0, 0)
    put('noseOut', 0, 0, 0.0035)
    put('cheek', 0, 0.0012, 0.0045)
    return
  }
  put('eyeTilt', mid * -y * eye * 0.12, ex * eye * 0.3, 0)
  const lower = smooth(0.03, -0.035, y)
  put('wide', x * lower * front, 0, 0)
  put('jaw', x * smooth(-0.025, -0.06, y) * front, 0, 0)
  const c = Math.exp(-(((ax / 0.026) ** 2 + ((y + 0.098) / 0.024) ** 2) as number)) * smooth(0, 0.045, z)
  put('chin', 0, -0.012 * c, 0.02 * c)
  const ch = spot(ax, y, 0.041, -0.035, 0.027, 0.027) * front
  put('cheek', mid * 0.009 * ch, 0, 0.012 * ch)
  const nose = smooth(0.026, 0.012, ax) * smooth(0.068, 0.082, z)
  put('noseWide', x * nose * smooth(0.012, -0.018, y) * smooth(-0.052, -0.041, y), 0, 0)
  const down = smooth(0.006, -0.03, y) * smooth(-0.058, -0.04, y) * smooth(0.034, 0.012, ax) * smooth(0.05, 0.075, z)
  put('noseLong', 0, -0.031 * down, 0)
  put('noseOut', 0, 0, 0.0145 * nose * smooth(0.016, -0.024, y) * smooth(-0.049, -0.038, y))
  const tip = spot(ax, y, 0, -0.031, 0.014, 0.011) * smooth(0.075, 0.095, z)
  put('noseUp', 0, 0.0045 * tip, -0.0006 * tip)
  const m = lipLine(ax)
  const lips = spot(ax, y, 0, m, 0.03, 0.0125) * smooth(0.04, 0.07, z)
  put('lipsFull', 0, (y - m) * lips * 1.1, 0.0032 * lips * smooth(0.03, 0.01, ax))
  put('lipsWide', x * smooth(0.046, 0.026, ax) * spot(0, y, 0, m, 1, 0.022) * smooth(0.03, 0.06, z), 0, 0)
  const isBrow = part === 'brow'
  const br = isBrow ? 1 : 0.55 * spot(ax, y, 0.034, 0.0255, 0.03, 0.013) * front
  put('browHigh', 0, 0.005 * br, 0)
  put('browTilt', 0, br * 0.16 * (ax - 0.033), 0)
  if (isBrow) put('browThick', 0, y - browLine(ax), 0)
  const rg = spot(ax, y, 0.03, 0.0225, 0.028, 0.0095) * front
  put('ridge', 0, -0.0008 * rg, 0.0042 * rg)
  const ear = smooth(0.0665, 0.078, ax) * smooth(0.045, 0.02, z) * bell(y, -0.01, 0.045)
  put('ears', mid * 0.35 * Math.max(0, ax - 0.066) * ear, (y + 0.008) * ear, (z + 0.012) * ear)
}
/** the brow's own middle line */
export const browLine = curve([
  [0.012, 0.0222],
  [0.026, 0.0258],
  [0.04, 0.0268],
  [0.056, 0.0192],
])

// ── movements ──
export const MOVES = ['shut', 'blinkL', 'blinkR', 'arcL', 'arcR', 'squint', 'browIn', 'browOut', 'browDown', 'smileL', 'smileR', 'frown', 'open', 'broad', 'round', 'press'] as const
export type Move = (typeof MOVES)[number]

/** an upper lid turned down over its ball, `k` of the way (1 shut); it goes round the ball, never through it */
function lidDown(ax: number, y: number, z: number, k: number): [number, number] {
  const dz = z - EYE[2]
  const u = (ax - EYE[0]) / LID.w
  const r = Math.hypot(y, dz)
  const R = Math.sqrt(Math.max(1e-6, LID.r ** 2 - (ax - EYE[0]) ** 2))
  if (dz < 0.002 || Math.abs(u) > 1.6) return [0, 0]
  const uc = clamp(u, -0.99, 0.99)
  const ang = (v: number) => Math.asin(clamp(v / R, -0.98, 0.98))
  const [top, low] = [ang(lidTop(uc)), ang(lidLow(uc))]
  const meet = mix(low, top, 0.13) - 0.02
  const th = Math.atan2(y, dz)
  const side = smooth(1.5, 0.96, Math.abs(u))
  const skin = smooth(R + 0.013, R + 0.004, r)
  let to = 0
  const middle = mix(low, top, 0.5)
  if (th >= top) {
    // (the fold over the lid gives the skin for it)
    to = (meet - top) * smooth(top + 0.72, top, th)
  } else if (th > middle) to = meet - top
  else if (th > low - 0.4) to = (meet - low) * smooth(low - 0.4, low, th)
  const turned = th + to * k * side * skin
  return [Math.sin(turned) * r - y, Math.cos(turned) * r - dz]
}

/** How far a place moves for the whole of each movement (FEATURES' own neighbours: evaluated on the head as sculpted). */
export function movesAt(x: number, y: number, z: number, part: HeadPart, out: Float32Array, at = 0) {
  out.fill(0, at, at + MOVES.length * 3)
  if (part === 'teeth') {
    // (further in while the lips are together: nothing white between them)
    out[at + MOVES.indexOf('shut') * 3 + 2] = -0.007
    out[at + MOVES.indexOf('open') * 3 + 2] = 0.011
    return
  }
  if (part !== 'skin' && part !== 'lash' && part !== 'brow') return
  const ax = Math.abs(x)
  const sx = Math.sign(x) || 1
  const mid = sx * smooth(0, 0.006, ax)
  const put = (f: Move, dx: number, dy: number, dz: number) => {
    const k = at + MOVES.indexOf(f) * 3
    out[k] += dx
    out[k + 1] += dy
    out[k + 2] += dz
  }
  const front = smooth(0.0, 0.04, z)
  const shut = shutAt(x, y, z)
  put('shut', 0, shut, 0)
  // where the place is with the mouth closed: what the rest is measured from
  const yc = y + shut
  if (part !== 'brow') {
    const [y1, z1] = lidDown(ax, y, z, 1)
    const [yh, zh] = lidDown(ax, y, z, 0.5)
    put(x > 0 ? 'blinkL' : 'blinkR', 0, y1, z1)
    put(x > 0 ? 'arcL' : 'arcR', 0, yh - y1 / 2, zh - z1 / 2)
  }
  // the lower lid, pushed up by the cheek
  const lw = spot(ax, y, EYE[0], -0.0165, 0.02, 0.0085) * front
  put('squint', 0, 0.0042 * lw, 0.0012 * lw)
  const ck = spot(ax, y, 0.041, -0.031, 0.019, 0.015) * front
  put('squint', 0, 0.002 * ck, 0.0012 * ck)
  const b = part === 'brow' ? 1 : spot(ax, y, 0.032, 0.027, 0.034, 0.016) * front
  const inner = smooth(0.042, 0.012, ax)
  const outer = smooth(0.02, 0.044, ax)
  put('browIn', 0, 0.0062 * b * inner, 0)
  put('browOut', 0, 0.0052 * b * (0.35 + 0.65 * outer), 0)
  put('browDown', mid * -0.0022 * b * inner, -(0.0052 * inner + 0.0018) * b, 0.0008 * b * inner)

  // ── the mouth ──
  const L = lipLine(ax)
  const near = smooth(0.035, 0.065, z)
  const corner = spot(ax, yc, MOUTH.w + 0.001, L, 0.0145, 0.0135) * near
  const smile: Move = x > 0 ? 'smileL' : 'smileR'
  const wide = spot(ax, yc, 0.021, L, 0.018, 0.012) * near
  put(smile, sx * (0.0046 * corner), 0.0062 * corner, -0.0028 * corner)
  put(smile, sx * 0.0018 * ck, 0.0042 * ck, 0.0026 * ck)
  // (the middle of the lips goes a little down and flat as the corners go up: across the middle both halves share it)
  const mids = spot(ax, yc, 0, L, 0.012, 0.01) * near
  put('smileL', 0, -0.0005 * mids, -0.0005 * mids)
  put('smileR', 0, -0.0005 * mids, -0.0005 * mids)
  put('frown', sx * -0.0008 * corner, -0.0052 * corner, -0.0002 * corner)
  put('frown', 0, 0.0012 * mids, 0.0008 * mids)
  put('broad', sx * 0.0048 * wide, 0.0006 * corner, -0.0016 * corner)
  const lipZone = spot(ax, yc, 0, L, 0.034, 0.014) * near
  put('broad', 0, -(yc - L) * 0.22 * lipZone, -0.0008 * mids)
  put('round', -x * 0.36 * lipZone, (yc - L) * 0.12 * lipZone, 0.0052 * lipZone * smooth(0.032, 0.008, ax))
  put('press', 0, -(yc - L) * 0.5 * lipZone, -0.0016 * lipZone * smooth(0.03, 0.01, ax))
  // open: the lips part as they were sculpted, and the jaw goes down with the lower one
  const under = yc < L ? smooth(0, 0.004, L - yc) : 0
  const pin = Math.max(0, 1 - (ax / (MOUTH.w * 1.04)) ** 2) ** 0.6
  const jaw = smooth(L + 0.001, L - 0.004, yc)
  const chinPart = smooth(-0.02, -0.06, yc) * front * smooth(0.075, 0.05, ax)
  put('open', 0, -shut, 0)
  put('open', 0, -0.0095 * jaw * mix(pin * near, chinPart, smooth(L - 0.006, L - 0.03, yc)), -0.0022 * under * chinPart)
  put('open', -x * 0.06 * lipZone, 0, 0)
}
