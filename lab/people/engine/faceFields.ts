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
/** the rows of teeth, over and under the middle of the mouth as it was sculpted: where they end and where the gum begins */
export const BITE = { edge: -0.0022, gum: 0.0052 }
export const LOW_BITE = { edge: -0.0052, gum: -0.0112 }
/** the tongue: its middle's height, its tip (from the face's front) and half its length */
export const TONGUE = { y: -0.0088, tip: -0.0145, long: 0.0175 }
/** the face's own front, where the lips are */
export const FACE_Z = 0.0871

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
  'faceLong',
  'full',
  'bones',
  'forehead',
  'chinWide',
  'sag',
  'eyeOpen',
  'hood',
  'noseRoot',
  'noseHump',
  'noseTip',
  'muzzle',
  'mouthHigh',
  'lipTop',
  'browArch',
  'browApart',
  'earsOut',
  'eyeOut',
  'innerFold',
  'oneLid',
  'bags',
  'dimples',
  'cleft',
  'noseBent',
  'mouthBent',
  'lipLow',
  'underbite',
  'temples',
  'lobes',
  'tongueLong',
  'tongueThick',
] as const
export type Feature = (typeof FEATURES)[number]
/** The features as a player finds them: under which heading, and each one's name. */
export const FEATURE_NAMES: [string, [Feature, string][]][] = [
  ['צורת הפנים', [['faceLong', 'אורך'], ['wide', 'רוחב'], ['full', 'מלאות'], ['forehead', 'מצח'], ['bones', 'עצמות לחיים'], ['cheek', 'לחיים'], ['jaw', 'לסת'], ['chin', 'סנטר'], ['chinWide', 'רוחב הסנטר'], ['cleft', 'גומה בסנטר'], ['temples', 'רקות שקועות'], ['sag', 'עור רפוי']]],
  ['עיניים', [['eyeSize', 'גודל'], ['eyeOpen', 'פתיחה'], ['eyeApart', 'מרחק'], ['eyeTilt', 'הטיה'], ['hood', 'קפל העפעף'], ['oneLid', 'עפעף חלק'], ['innerFold', 'קפל בזווית הפנימית'], ['eyeOut', 'עיניים בולטות'], ['bags', 'שקיות מתחת']]],
  ['אף', [['noseLong', 'אורך'], ['noseWide', 'רוחב'], ['noseOut', 'בליטה'], ['noseRoot', 'שורש'], ['noseHump', 'גשר'], ['noseTip', 'קצה'], ['noseUp', 'סולד'], ['noseBent', 'אף עקום']]],
  ['פה', [['lipsFull', 'שפתיים'], ['lipTop', 'שפה עליונה'], ['lipLow', 'שפה תחתונה'], ['lipsWide', 'רוחב'], ['mouthHigh', 'גובה'], ['muzzle', 'בליטה'], ['underbite', 'לסת קדימה'], ['mouthBent', 'פה עקום'], ['dimples', 'גומות חן']]],
  ['גבות', [['browThick', 'עובי'], ['browHigh', 'גובה'], ['browTilt', 'הטיה'], ['browArch', 'קשת'], ['browApart', 'מרחק'], ['ridge', 'עצם הגבה']]],
  ['אוזניים', [['ears', 'גודל'], ['earsOut', 'בולטות'], ['lobes', 'תנוכים']]],
] // prettier-ignore
/** what is in the mouth, and is set beside its teeth */
export const TONGUE_NAMES: [Feature, string][] = [
  ['tongueLong', 'אורך הלשון'],
  ['tongueThick', 'עובי הלשון'],
]
/** what is in the mouth: the upper teeth in their gum, the lower ones, which go with the jaw, and the tongue on them */
const INNER = ['teeth', 'jaw', 'tongue'] as const
export type Inner = (typeof INNER)[number]
export const isInner = (p?: HeadPart): p is Inner => INNER.includes(p as Inner)
/** what moves a mouth whole, or makes it wider: all that is in it goes with its lips */
const MOUTH_WHOLE: Feature[] = ['wide', 'jaw', 'faceLong', 'noseLong', 'muzzle', 'mouthHigh', 'mouthBent', 'lipsWide']
/** how far along the tongue a place is, from its root to its tip */
const along = (z: number) => smooth(FACE_Z + TONGUE.tip - TONGUE.long * 1.9, FACE_Z + TONGUE.tip - 0.001, z)
/** what a part of the head is, for the fields that treat it apart */
export type HeadPart = 'skin' | 'eye' | 'lash' | 'brow' | Inner | 'worn' | 'hair' | 'hat' | 'beard'
const HAIR: Feature[] = ['wide', 'jaw', 'cheek', 'ears', 'full', 'bones']
/** glasses sit on the nose and on the ears */
const WORN: Feature[] = ['wide', 'noseOut', 'cheek', 'noseRoot', 'noseHump']

/** How far a place moves for one unit of each feature, into `out` (FEATURES × 3) from `at`. */
export function featuresAt(x: number, y0: number, z: number, part: HeadPart, out: Float32Array, at = 0) {
  out.fill(0, at, at + FEATURES.length * 3)
  if (part === 'hat') return
  if (isInner(part)) {
    // (as the line between the lips goes, at the same place across: a mouth made wider has wider teeth, and none come out of it)
    featuresAt(x, lipLine(Math.abs(x)), FACE_Z, 'skin', out, at)
    for (const [k, f] of FEATURES.entries()) if (!MOUTH_WHOLE.includes(f)) out.fill(0, at + k * 3, at + k * 3 + 3)
    const set = (f: Feature, v: V3) => out.set(v, at + FEATURES.indexOf(f) * 3)
    if (part === 'jaw') set('underbite', [0, 0, 0.0052])
    if (part === 'tongue') {
      const t = along(z)
      set('tongueLong', [0, 0.0012 * t, 0.01 * t])
      set('tongueThick', [x * 0.14, (y0 - MOUTH.y - TONGUE.y) * 0.62 + 0.001, 0])
    }
    return
  }
  // (what hangs under the chin goes with the chin; the lips are measured closed, so nothing draws one from the other)
  const y = part === 'beard' ? Math.max(-0.1, y0) : part === 'skin' ? y0 + shutAt(x, y0, z) : y0
  const ax = Math.abs(x)
  const sx = Math.sign(x) || 1
  // (across the middle nothing jumps)
  const mid = sx * smooth(0, 0.006, ax)
  const put = (f: Feature, dx: number, dy: number, dz: number) => {
    if ((part === 'hair' && !HAIR.includes(f)) || (part === 'worn' && !WORN.includes(f))) return
    const k = at + FEATURES.indexOf(f) * 3
    out[k] = dx
    out[k + 1] = dy
    out[k + 2] = dz
  }
  const front = smooth(-0.045, 0.03, z)
  // (the neck is the body's: at its edge the face moves nothing)
  const chinUp = smooth(-0.134, -0.116, y)
  const ex = ax - EYE[0]
  const de = Math.hypot(ex, y - EYE[1], (z - EYE[2]) * 0.8)
  const eye = part === 'eye' ? 1 : smooth(0.05, 0.02, de)
  put('eyeSize', sx * ex * eye, y * eye, (z - EYE[2]) * eye)
  const far = part === 'eye' ? 1 : smooth(0.055, 0.02, Math.hypot(ex, y * 0.8)) * front
  put('eyeApart', mid * 0.0325 * far * (part === 'eye' ? 1 : smooth(0.008, 0.02, ax)), 0, 0)
  // (the ball and its lids come out together)
  put('eyeOut', 0, 0, 0.0066 * (part === 'eye' ? 1 : smooth(0.034, 0.0215, de)))
  if (part === 'eye') return
  // the mouth goes up or down whole, in or out with the bone under it
  const lipsAt = smooth(-0.04, -0.047, y) * smooth(-0.094, -0.073, y) * smooth(0.048, 0.026, ax) * smooth(0.02, 0.05, z)
  put('mouthHigh', 0, 0.005 * lipsAt, 0)
  const bone = spot(ax, y, 0, -0.0585, 0.036, 0.0215) * smooth(0.02, 0.055, z)
  put('muzzle', 0, 0, 0.0085 * bone)
  // (longer or shorter from the eyes down: the nose, the mouth and the chin all have their share)
  const down0 = Math.min(0, y + 0.012)
  put('faceLong', 0, down0 * smooth(-0.03, 0.03, z) * chinUp, 0)
  if (part === 'worn') {
    put('wide', x * 0.55, 0, 0)
    put('noseOut', 0, 0, 0.0035)
    put('cheek', 0, 0.0012, 0.0045)
    put('noseRoot', 0, 0, 0.0022)
    put('noseHump', 0, 0, 0.0014)
    return
  }
  // the inner corner's own fold: the skin by the nose comes out over it and a little down, and the corner is a soft point
  const inEye = spot(ax, y, 0.0168, 0.0005, 0.0062, 0.0075) * front
  put('innerFold', mid * 0.0046 * inEye, -0.002 * inEye * smooth(-0.004, 0.006, y), 0.0026 * inEye)
  // no fold over the lid: the hollow above it is filled, and the lid's skin is one smooth slope from the brow
  const over1 = spot(ax, y, 0.034, 0.0165, 0.021, 0.0062) * front
  put('oneLid', 0, -0.0024 * over1, 0.0056 * over1)
  put(
    'bags',
    0,
    -0.0008 * spot(ax, y, 0.032, -0.0205, 0.0155, 0.005) * front,
    0.0046 * spot(ax, y, 0.032, -0.0205, 0.0155, 0.0052) * front - 0.0026 * spot(ax, y, 0.0315, -0.0285, 0.016, 0.0035) * front,
  )
  put('eyeTilt', mid * -y * eye * 0.12, ex * eye * 0.3, 0)
  const lower = smooth(0.03, -0.035, y) * chinUp
  put('wide', x * lower * front, 0, 0)
  put('jaw', x * smooth(-0.025, -0.06, y) * front * chinUp, 0, 0)
  const c = Math.exp(-(((ax / 0.026) ** 2 + ((y + 0.098) / 0.024) ** 2) as number)) * smooth(0, 0.045, z)
  put('chin', 0, -0.012 * c, 0.02 * c)
  // a line down the chin; a dent beside each corner of the mouth; the hollow of the temples
  put('cleft', 0, 0, (-0.0056 * bell(ax, 0, 0.0052) + 0.0022 * bell(ax, 0.0085, 0.005)) * bell(y, -0.0955, 0.0095) * smooth(0.03, 0.055, z))
  const dim = spot(ax, y, 0.0395, -0.0525, 0.0048, 0.0068) * front
  put('dimples', mid * -0.0034 * dim, 0, -0.0048 * dim)
  put('temples', mid * -0.0052 * spot(y, z, 0.026, 0.03, 0.021, 0.024) * smooth(0.045, 0.062, ax), 0, 0)
  put('underbite', 0, 0, 0.0068 * smooth(-0.056, -0.066, y) * smooth(0.045, 0.02, ax) * smooth(0.01, 0.05, z) * chinUp)
  put('chinWide', x * smooth(-0.066, -0.09, y) * smooth(0, 0.035, z) * chinUp, 0, 0)
  const ch = spot(ax, y, 0.041, -0.035, 0.027, 0.027) * front
  put('cheek', mid * 0.009 * ch, 0, 0.012 * ch)
  // the bones of the cheeks, and the hollow under them
  const zy = spot(ax, y, 0.052, -0.017, 0.017, 0.013) * front
  const hollow = spot(ax, y, 0.05, -0.052, 0.018, 0.018) * front
  put('bones', mid * (0.0042 * zy - 0.0052 * hollow), 0.0006 * zy, 0.0036 * zy - 0.0036 * hollow)
  // full: the lower cheeks round out and the chin has a second under it
  const low = bell(y, -0.056, 0.03) * smooth(0.018, 0.05, ax) * smooth(-0.055, 0.0, z) * chinUp
  const under = bell(y, -0.113, 0.016) * smooth(0.055, 0.015, ax) * smooth(-0.015, 0.02, z) * chinUp
  put('full', mid * 0.0098 * low, -0.0075 * under, 0.005 * low * smooth(0.0, 0.05, z) + 0.004 * under)
  // the years: cheeks come down, and gather beside the chin
  const jowl = spot(ax, y, 0.039, -0.084, 0.0135, 0.012) * front
  const fallen = spot(ax, y, 0.04, -0.045, 0.02, 0.018) * front
  put('sag', mid * (0.0042 * jowl - 0.0016 * fallen), -0.0066 * jowl - 0.0034 * fallen, 0.0034 * jowl - 0.0008 * fallen)
  put('forehead', 0, 0, 0.0065 * spot(ax, y, 0, 0.0475, 0.052, 0.018) * smooth(0.071, 0.057, y) * front)
  const nose = smooth(0.026, 0.012, ax) * smooth(0.068, 0.082, z)
  put('noseWide', x * nose * smooth(0.012, -0.018, y) * smooth(-0.052, -0.041, y), 0, 0)
  const down = smooth(0.006, -0.03, y) * smooth(-0.058, -0.04, y) * smooth(0.034, 0.012, ax) * smooth(0.05, 0.075, z)
  // (the mouth goes some of the way with it: a short nose leaves no long lip)
  put('noseLong', 0, -0.031 * down - 0.014 * lipsAt * (1 - down), 0)
  put('noseOut', 0, 0, 0.0145 * nose * smooth(0.016, -0.024, y) * smooth(-0.049, -0.038, y))
  const tip = spot(ax, y, 0, -0.031, 0.014, 0.011) * smooth(0.075, 0.095, z)
  put('noseUp', 0, 0.0045 * tip, -0.0006 * tip)
  const ball = spot(ax, y, 0, -0.031, 0.0135, 0.0125) * smooth(0.082, 0.1, z)
  put('noseTip', x * ball, (y + 0.031) * ball, (z - 0.103) * ball * 0.8)
  put('noseRoot', 0, 0, 0.0052 * spot(ax, y, 0, 0.007, 0.0125, 0.0165) * smooth(0.06, 0.085, z))
  put('noseHump', 0, 0, 0.0034 * spot(ax, y, 0, -0.0105, 0.0095, 0.0105) * smooth(0.075, 0.09, z))
  // (a nose that was broken once, a mouth that is not level: the only features whose two sides differ)
  put('noseBent', 0.0052 * smooth(0.03, 0.012, ax) * smooth(0.06, 0.08, z) * (bell(y, -0.008, 0.011) - 0.55 * bell(y, -0.031, 0.0105)), 0, 0)
  put('mouthBent', 0.0016 * lipsAt, x * 0.075 * lipsAt, 0)
  const m = lipLine(ax)
  const lips = spot(ax, y, 0, m, 0.03, 0.0125) * smooth(0.04, 0.07, z)
  const off = y - m
  put('lipsFull', 0, off * lips * 1.1, 0.0032 * lips * smooth(0.03, 0.01, ax))
  const over = smooth(m, m + 0.003, y)
  put('lipTop', 0, off * lips * 1.1 * over, 0.0026 * lips * over * smooth(0.03, 0.01, ax))
  const below = smooth(m, m - 0.003, y)
  put('lipLow', 0, off * lips * 1.1 * below, 0.0032 * lips * below * smooth(0.03, 0.01, ax))
  put('lipsWide', x * smooth(0.046, 0.026, ax) * spot(0, y, 0, m, 1, 0.022) * smooth(0.03, 0.06, z), 0, 0)
  // the skin over the upper lid, down on it
  const fold = spot(ax, y, 0.036, 0.0148, 0.0195, 0.0058) * front
  put('hood', 0, -0.0036 * fold, 0.0024 * fold)
  const isBrow = part === 'brow'
  const br = isBrow ? 1 : 0.55 * spot(ax, y, 0.034, 0.0255, 0.03, 0.013) * front
  put('browHigh', 0, 0.005 * br, 0)
  put('browTilt', 0, br * 0.16 * (ax - 0.033), 0)
  // (a bow, whose inner ends stay where they are: lowered, they look cross)
  put('browArch', 0, br * (0.0034 * bell(ax, 0.037, 0.013) - 0.0012 * smooth(0.05, 0.057, ax)), 0)
  if (isBrow) {
    put('browThick', 0, y - browLine(ax), 0)
    put('browApart', mid * 0.0045 * smooth(0.036, 0.014, ax), 0, 0)
  }
  const rg = spot(ax, y, 0.03, 0.0225, 0.028, 0.0095) * front
  put('ridge', 0, -0.0008 * rg, 0.0042 * rg)
  const ear = smooth(0.0665, 0.078, ax) * smooth(0.045, 0.02, z) * bell(y, -0.01, 0.045)
  put('ears', mid * 0.35 * Math.max(0, ax - 0.066) * ear, (y + 0.008) * ear, (z + 0.012) * ear)
  if (part === 'skin') {
    // (turned out from where they join the head)
    const back = Math.max(0, 0.002 - z) * smooth(0.066, 0.074, ax) * bell(y, -0.006, 0.05)
    const lobe = smooth(-0.022, -0.034, y) * smooth(0.0665, 0.074, ax) * smooth(0.03, 0.01, z)
    put('lobes', 0, -0.0085 * lobe, 0.001 * lobe)
    put('earsOut', mid * 0.42 * back, 0, 0.1 * back)
  }
}
/** the brow's own middle line */
export const browLine = curve([
  [0.012, 0.0222],
  [0.026, 0.0258],
  [0.04, 0.0268],
  [0.056, 0.0192],
])

// ── movements ──
export const MOVES = ['shut', 'blinkL', 'blinkR', 'arcL', 'arcR', 'squint', 'browIn', 'browOut', 'browDown', 'smileL', 'smileR', 'frown', 'open', 'broad', 'round', 'press', 'tongue'] as const
export type Move = (typeof MOVES)[number]

/** an upper lid turned down over its ball, `k` of the way (1 shut); it goes round the ball, never through it */
function lidDown(ax: number, y: number, z: number, k: number, lash = false): [number, number] {
  const dz = z - EYE[2]
  const u = (ax - EYE[0]) / LID.w
  const r = Math.hypot(y, dz)
  const R = Math.sqrt(Math.max(1e-6, LID.r ** 2 - (ax - EYE[0]) ** 2))
  if (dz < 0.002 || Math.abs(u) > (lash ? 3 : 1.6)) return [0, 0]
  const uc = clamp(u, -0.99, 0.99)
  const ang = (v: number) => Math.asin(clamp(v / R, -0.98, 0.98))
  const [top, low] = [ang(lidTop(uc)), ang(lidLow(uc))]
  const meet = mix(low, top, 0.13) - 0.02
  const th = Math.atan2(y, dz)
  const side = lash ? 1 : smooth(1.5, 0.96, Math.abs(u))
  // (long lashes go round whole with their edge)
  const skin = lash ? 1 : smooth(R + 0.013, R + 0.004, r)
  let to = 0
  const middle = mix(low, top, 0.5)
  if (th >= top) {
    // (the fold over the lid gives the skin for it)
    to = (meet - top) * (lash ? 1 : smooth(top + 0.72, top, th))
  } else if (th > middle) to = meet - top
  else if (th > low - 0.4) to = (meet - low) * smooth(low - 0.4, low, th)
  const turned = th + to * k * side * skin
  return [Math.sin(turned) * r - y, Math.cos(turned) * r - dz]
}

/** How far a place moves for the whole of each movement (FEATURES' own neighbours: evaluated on the head as sculpted). */
export function movesAt(x: number, y: number, z: number, part: HeadPart, out: Float32Array, at = 0) {
  out.fill(0, at, at + MOVES.length * 3)
  if (isInner(part)) {
    const set = (f: Move, v: V3) => out.set(v, at + MOVES.indexOf(f) * 3)
    // (further in while the lips are together: nothing white between them. What is on the jaw goes down with it)
    const [up, down, back, fore] = { teeth: [0, 0, -0.007, 0.011], jaw: [0.0032, -0.015, -0.007, 0.0085], tongue: [0.001, -0.0141, -0.0125, 0.0125] }[part]
    set('shut', [0, up, back])
    set('open', [0, down, fore])
    if (part === 'tongue') {
      // over the lower teeth and the lip, and its tip hangs
      const t = along(z)
      set('tongue', [0, 0.0195 * smooth(0, 0.45, t) - 0.009 * smooth(0.8, 1, t), 0.034 * t])
    }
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
    const [y1, z1] = lidDown(ax, y, z, 1, part === 'lash')
    const [yh, zh] = lidDown(ax, y, z, 0.5, part === 'lash')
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
  put('open', 0, -0.0125 * jaw * mix(pin * near, chinPart, smooth(L - 0.006, L - 0.03, yc)), -0.0022 * under * chinPart)
  put('open', -x * 0.06 * lipZone, 0, 0)
}
