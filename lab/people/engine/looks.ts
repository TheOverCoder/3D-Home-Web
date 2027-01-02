import type { Feature } from './faceFields'
import { heights, MOST, type Figure, type Tweak } from './people'
import type { Marks, Teeth, Worn } from './recipe'
import { TOUCH_NAMES, TOUCHES, type Touch, type Touches } from './touches'

// Who the dice make: a face, a body and colours whose parts belong together. A person has roots (one side of the world, or
// two), which lean every feature a little one way; a kind of face, of nose, of eyes and of mouth over them; and then what
// is only theirs. So two people out of the dice are seldom alike, and each could be somebody.

type Lean = Partial<Record<Feature, number>>
type Weighed<T> = readonly (readonly [T, number])[]
export type Dice = { r: () => number; /** round 0, seldom further than `w` */ bell: (w?: number) => number; pick: <T>(l: readonly T[]) => T; of: <T>(l: Weighed<T>) => T }
export function diceOf(seed: number): Dice {
  let s = seed | 0
  const r = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    r,
    bell: (w = 1) => ((r() + r() + r()) / 1.5 - 1) * w,
    pick: (l) => l[Math.floor(r() * l.length)],
    of: (l) => {
      let at = r() * l.reduce((a, q) => a + q[1], 0)
      for (const [v, w] of l) if ((at -= w) < 0) return v
      return l[l.length - 1][0]
    },
  }
}

export const SKINS = ['#f6d3b5', '#f0c09c', '#e3ad88', '#cf9670', '#b57e5b', '#95644a', '#774c36', '#583829', '#412a20']
/** hair colours of nature, [colour, tips]; the grey ones come with the years */
export const HAIRS: [string, string][] = [
  ['#17131a', '#2c2632'],
  ['#241712', '#4a2f1e'],
  ['#4a2c1a', '#7a4d2c'],
  ['#6b4128', '#96643c'],
  ['#8a3d1c', '#c06a34'],
  ['#b07a3c', '#dcae68'],
  ['#d9b878', '#f0dca8'],
  ['#8f8a84', '#b9b4ac'],
  ['#d8d3ca', '#efeae2'],
]
export const EYES = ['#2e1b10', '#4a2c18', '#6a4526', '#6d5535', '#5d6b3c', '#557a6a', '#4a7590', '#5a7898', '#76828a']
const [INK, BROWN, HONEY, HAZEL, GREEN, SEA, BLUE, SKY, STONE] = EYES

/** How hair grows: what styles suit it (hairs.ts). */
export type Texture = 'straight' | 'wavy' | 'curly' | 'tight'
type Root = {
  /** from which skin to which (SKINS' places, and between them), and how rosy (−: olive, golden) */
  skin: [number, number]
  rosy: number
  hair: Weighed<number>
  eyes: Weighed<string>
  grows: Weighed<Texture>
  face: Lean
  /** how tall and how broad against the world's middle (−1 to 1) */
  tall?: number
  often: number
}
const DARK_EYES: Weighed<string> = [[INK, 5], [BROWN, 4], [HONEY, 1]] // prettier-ignore
export const ROOTS: Record<string, Root> = {
  north: {
    skin: [0, 1.4], rosy: 0.7, often: 3, tall: 0.3,
    hair: [[2, 3], [3, 4], [4, 1.6], [5, 3], [6, 3]], eyes: [[BLUE, 3], [SKY, 2], [STONE, 2], [GREEN, 1.4], [SEA, 1.4], [HAZEL, 1.6], [BROWN, 2]],
    grows: [['straight', 5], ['wavy', 4], ['curly', 1]],
    face: { noseRoot: 0.2, noseWide: -0.04, lipsFull: -0.06, faceLong: 0.01, eyeSize: -0.01, ridge: 0.1 },
  },
  isles: {
    skin: [0, 1], rosy: 1, often: 1.6,
    hair: [[4, 5], [3, 3], [2, 2], [5, 1]], eyes: [[GREEN, 3], [BLUE, 2], [SEA, 2], [HAZEL, 2], [STONE, 1]],
    grows: [['wavy', 5], ['curly', 3], ['straight', 3]],
    face: { noseUp: 0.35, noseTip: 0.06, browThick: -0.12, lipsFull: -0.08, full: 0.1, earsOut: 0.2 },
  },
  east: {
    skin: [0.3, 1.8], rosy: 0.3, often: 1.6,
    hair: [[2, 4], [3, 4], [5, 2], [6, 1], [1, 2]], eyes: [[STONE, 3], [HAZEL, 3], [BROWN, 3], [GREEN, 1], [BLUE, 1]],
    grows: [['straight', 6], ['wavy', 3]],
    face: { bones: 0.4, wide: 0.02, noseTip: 0.08, eyeTilt: 0.12, hood: 0.15, jaw: 0.02 },
  },
  middleSea: {
    skin: [1.4, 3.4], rosy: -0.1, often: 3,
    hair: [[1, 5], [2, 4], [0, 2], [3, 1]], eyes: [[BROWN, 5], [HONEY, 3], [INK, 2], [HAZEL, 2], [GREEN, 0.8]],
    grows: [['wavy', 5], ['curly', 3], ['straight', 2]],
    face: { noseRoot: 0.35, noseHump: 0.3, noseOut: 0.12, browThick: 0.18, lipsFull: 0.04, eyeSize: 0.01 },
  },
  levant: {
    skin: [1.8, 4.2], rosy: -0.4, often: 3,
    hair: [[0, 4], [1, 5], [2, 2]], eyes: [[BROWN, 5], [INK, 4], [HONEY, 2], [HAZEL, 1], [GREEN, 0.7]],
    grows: [['wavy', 4], ['curly', 4], ['straight', 2]],
    face: { noseRoot: 0.35, noseHump: 0.45, noseLong: 0.02, browThick: 0.28, browApart: -0.2, eyeSize: 0.02, lipsFull: 0.06, faceLong: 0.01 },
  },
  southAsia: {
    skin: [3, 6.4], rosy: -0.5, often: 2.4,
    hair: [[0, 7], [1, 3]], eyes: DARK_EYES,
    grows: [['straight', 5], ['wavy', 5], ['curly', 1]],
    face: { eyeSize: 0.035, eyeTilt: 0.1, browThick: 0.15, noseWide: 0.05, noseTip: 0.06, lipsFull: 0.1, lipTop: 0.05 },
    tall: -0.15,
  },
  farEast: {
    skin: [0.6, 2.8], rosy: -0.2, often: 2.6,
    hair: [[0, 8], [1, 2]], eyes: [[INK, 6], [BROWN, 3]],
    grows: [['straight', 9], ['wavy', 1]],
    face: { noseRoot: -0.65, noseHump: -0.3, noseOut: -0.12, noseWide: 0.04, hood: 0.55, eyeOpen: -0.06, eyeTilt: 0.3, bones: 0.25, wide: 0.025, ridge: -0.4, cheek: 0.15, browThick: -0.1, eyeApart: 0.015 },
    tall: -0.1,
  },
  islands: {
    skin: [2.4, 5], rosy: -0.3, often: 1.5,
    hair: [[0, 6], [1, 4]], eyes: DARK_EYES,
    grows: [['straight', 4], ['wavy', 5], ['curly', 3]],
    face: { noseRoot: -0.35, noseWide: 0.12, noseTip: 0.1, lipsFull: 0.14, wide: 0.03, full: 0.2, hood: 0.2, eyeTilt: 0.1, jaw: 0.03 },
  },
  andes: {
    skin: [2.6, 4.8], rosy: 0.2, often: 1.8,
    hair: [[0, 7], [1, 3]], eyes: DARK_EYES,
    grows: [['straight', 7], ['wavy', 3]],
    face: { bones: 0.6, wide: 0.035, noseHump: 0.3, noseWide: 0.08, noseRoot: 0.05, hood: 0.25, eyeTilt: 0.2, lipsFull: 0.05 },
    tall: -0.35,
  },
  westAfrica: {
    skin: [5.4, 8], rosy: 0, often: 2.6,
    hair: [[0, 6], [1, 4]], eyes: [[INK, 7], [BROWN, 3]],
    grows: [['tight', 1]],
    face: { noseRoot: -0.35, noseWide: 0.18, noseTip: 0.1, noseOut: -0.05, lipsFull: 0.26, lipTop: 0.14, bones: 0.25, forehead: 0.2, eyeSize: 0.01, browThick: -0.08 },
  },
  horn: {
    skin: [4.8, 7.4], rosy: -0.2, often: 1.5, tall: 0.15,
    hair: [[0, 5], [1, 5]], eyes: [[INK, 5], [BROWN, 4], [HONEY, 1]],
    grows: [['tight', 6], ['curly', 4]],
    face: { noseRoot: 0.15, noseWide: -0.02, noseLong: 0.02, faceLong: 0.03, wide: -0.025, bones: 0.35, forehead: 0.35, eyeSize: 0.03, lipsFull: 0.12, lipTop: 0.05, browThick: -0.1 },
  },
  southAfrica: {
    skin: [4, 6.6], rosy: 0.1, often: 1,
    hair: [[0, 5], [1, 5]], eyes: DARK_EYES,
    grows: [['tight', 1]],
    face: { noseRoot: -0.5, noseWide: 0.14, bones: 0.55, hood: 0.35, eyeTilt: 0.2, lipsFull: 0.18, chinWide: -0.08, cheek: 0.2 },
  },
} // prettier-ignore

const FACES: Weighed<Lean> = [
  [{}, 2],
  [{ faceLong: -0.045, wide: 0.05, full: 0.45, cheek: 0.35, bones: -0.35, chinWide: 0.04 }, 1.6],
  [{ faceLong: 0.07, wide: -0.045, full: -0.15, forehead: 0.15, chin: 0.15 }, 1.5],
  [{ jaw: 0.085, chinWide: 0.24, full: 0.12, chin: 0.15, bones: 0.1 }, 1.4],
  [{ chinWide: -0.13, jaw: -0.08, bones: 0.45, forehead: 0.35, wide: 0.02, full: -0.1 }, 1.6],
  [{ wide: 0.065, bones: 0.35, jaw: 0.04, chinWide: 0.1, faceLong: -0.02 }, 1.2],
  [{ wide: -0.065, jaw: -0.05, faceLong: 0.035, chinWide: -0.08, bones: 0.2 }, 1.2],
  [{ bones: 0.85, jaw: -0.06, forehead: -0.25, full: -0.3, chinWide: -0.08 }, 1],
  [{ chin: 0.55, chinWide: 0.12, faceLong: 0.03 }, 0.8],
  [{ chin: -0.55, full: 0.25, faceLong: -0.02, muzzle: 0.1 }, 0.7],
]
const NOSES: Weighed<Lean> = [
  [{}, 2],
  [{ noseLong: -0.08, noseUp: 0.6, noseTip: 0.12, noseOut: -0.12, noseRoot: -0.25, noseHump: -0.5 }, 1.4],
  [{ noseHump: 0.95, noseLong: 0.05, noseOut: 0.25, noseUp: -0.4, noseRoot: 0.35 }, 1.1],
  [{ noseLong: 0.11, noseOut: 0.12, noseWide: -0.05, noseUp: -0.15 }, 1.2],
  [{ noseWide: 0.17, noseRoot: -0.25, noseTip: 0.12 }, 1.2],
  [{ noseUp: 1, noseLong: -0.1, noseWide: 0.03, noseHump: -0.7, noseOut: 0.05 }, 1],
  [{ noseWide: -0.12, noseTip: -0.18, noseRoot: 0.15, noseOut: 0.05 }, 1.3],
  [{ noseTip: 0.32, noseWide: 0.1, noseOut: 0.2, noseLong: 0.02 }, 1],
]
const LOOKS: Weighed<Lean> = [
  [{}, 1.6],
  [{ eyeSize: 0.065, eyeOpen: 0.16, eyeTilt: -0.05, browHigh: 0.2 }, 1.4],
  [{ eyeOpen: -0.05, eyeTilt: 0.42, eyeSize: 0.01 }, 1.4],
  [{ eyeOpen: -0.19, eyeSize: -0.03, hood: 0.3 }, 1.1],
  [{ hood: 0.8, eyeOpen: -0.06 }, 0.9],
  [{ ridge: 0.45, eyeSize: -0.035, hood: 0.35, browHigh: -0.12 }, 0.8],
  [{ eyeTilt: -0.5, eyeOpen: -0.03, eyeSize: 0.02, browTilt: -0.25 }, 1],
  [{ eyeApart: 0.045, eyeSize: 0.02 }, 0.9],
  [{ eyeApart: -0.045, eyeSize: -0.02 }, 0.8],
]
const MOUTHS: Weighed<Lean> = [
  [{}, 1.6],
  [{ lipsFull: 0.22, lipTop: 0.12, lipsWide: -0.02 }, 1.2],
  [{ lipsFull: -0.2, lipsWide: 0.05 }, 1.1],
  [{ lipsWide: 0.13, lipsFull: 0.02 }, 1.2],
  [{ lipsWide: -0.13, lipsFull: 0.13 }, 1],
  [{ lipTop: 0.38, lipsFull: 0.04 }, 0.9],
  [{ lipsFull: 0.14, lipTop: -0.3 }, 0.9],
  [{ mouthHigh: 0.55 }, 0.6],
  [{ mouthHigh: -0.45 }, 0.6],
]
const BROWS: Weighed<Lean> = [
  [{}, 1.5],
  [{ browArch: 0.8, browHigh: 0.15 }, 1.3],
  [{ browArch: -0.6, browTilt: 0.05 }, 1.2],
  [{ browTilt: 0.2, browArch: 0.2 }, 0.8],
  [{ browTilt: -0.45 }, 0.9],
  [{ browApart: 0.75, browHigh: 0.25 }, 0.7],
  [{ browApart: -0.45, browThick: 0.3 }, 0.8],
  [{ browThick: -0.3, browHigh: 0.3 }, 0.8],
]
/** what is only theirs: how far each feature strays by itself */
const OWN: Lean = {
  wide: 0.035, jaw: 0.045, chin: 0.35, cheek: 0.35, eyeSize: 0.045, eyeApart: 0.022, eyeTilt: 0.28, noseWide: 0.075, noseLong: 0.06, noseOut: 0.2, noseUp: 0.4, lipsFull: 0.1, lipsWide: 0.055,
  browHigh: 0.2, browTilt: 0.18, browThick: 0.25, ridge: 0.3, ears: 0.13, faceLong: 0.03, full: 0.2, bones: 0.25, forehead: 0.3, chinWide: 0.08, hood: 0.2, eyeOpen: 0.05, noseRoot: 0.25, noseHump: 0.3,
  noseTip: 0.12, muzzle: 0.16, mouthHigh: 0.2, lipTop: 0.1, browArch: 0.25, browApart: 0.25, earsOut: 0.35, sag: 0.1,
} // prettier-ignore
/** what of a grown face's kind a child already has */
const YOUNG: Lean = {
  noseHump: 0.1,
  noseOut: 0.45,
  noseLong: 0.4,
  noseRoot: 0.5,
  noseTip: 0.5,
  noseWide: 0.6,
  muzzle: 0.5,
  jaw: 0.4,
  chinWide: 0.6,
  chin: 0.4,
  faceLong: 0.6,
  bones: 0.4,
  ridge: 0.2,
  browThick: 0.5,
  sag: 0,
  hood: 0.7,
}

/** One or two roots: most people's are one. */
export function rootsOf(d: Dice): [Root, Root, number] {
  const l = Object.values(ROOTS).map((q) => [q, q.often] as const)
  const a = d.of(l)
  return d.r() < 0.24 ? [a, d.of(l), 0.35 + 0.3 * d.r()] : [a, a, 0]
}
/** A face of its own: how much each feature differs from what the age and the frame give. */
/** What makes the foot of a face narrow, and how much of each is a lot. */
const SLIM: readonly (readonly [Feature, number])[] = [['chinWide', -0.24], ['jaw', -0.1], ['bones', 1.2], ['full', -0.5]] // prettier-ignore
/** A narrow chin, a narrow jaw, high cheekbones and thin cheeks each make a face; all at once, by chance, hollow it out. */
export function slimmed(f: Lean) {
  const sum = SLIM.reduce((s, [n, lot]) => s + Math.max(0, (f[n] ?? 0) / lot), 0)
  if (sum > SLIMMEST) for (const [n, lot] of SLIM) if ((f[n] ?? 0) / lot > 0) f[n] = (f[n]! * SLIMMEST) / sum
}
const SLIMMEST = 1.3
export function faceBy(d: Dice, [a, b, k]: [Root, Root, number], age: number): Lean {
  const out: Lean = {}
  const add = (l: Lean, by: number) => {
    for (const [f, v] of Object.entries(l) as [Feature, number][]) out[f] = (out[f] ?? 0) + v * by
  }
  add(a.face, 1 - k)
  add(b.face, k)
  for (const l of [FACES, NOSES, LOOKS, MOUTHS, BROWS]) add(d.of(l), 0.65 + 0.5 * d.r())
  for (const [f, v] of Object.entries(OWN) as [Feature, number][]) out[f] = (out[f] ?? 0) + d.bell(v)
  const kid = Math.max(0, Math.min(1, (16 - age) / 4))
  for (const [f, v] of Object.entries(YOUNG) as [Feature, number][]) out[f] = (out[f] ?? 0) * (1 - kid + kid * v)
  // (brows whose inner ends are low look cross, and more so when they are arched: by chance nobody is cross at rest)
  slimmed(out)
  out.browTilt = Math.min(out.browTilt ?? 0, 0.02 - 0.25 * Math.max(0, out.browArch ?? 0) - 0.15 * Math.max(0, out.ridge ?? 0))
  return out
}
const channels = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))
const colour = (v: number[]) =>
  `#${v
    .map((q) =>
      Math.max(0, Math.min(255, Math.round(q)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
/** Between two of a row of colours. */
export function between(row: readonly string[], at: number): string {
  const q = Math.max(0, Math.min(row.length - 1, at))
  const k = Math.min(row.length - 2, Math.floor(q))
  const [a, b] = [channels(row[k]), channels(row[k + 1])]
  return colour(a.map((v, j) => v + (b[j] - v) * (q - k)))
}
export type Colours = {
  skin: string
  /** its place among SKINS */ depth: number
  hair: string
  tips: string
  /** how much of it is white */ white: number
  /** its place among HAIRS */ tone: number
  eye: string
  grows: Texture
}
export function coloursBy(d: Dice, [a, b, k]: [Root, Root, number], age: number): Colours {
  const from = (q: Root) => q.skin[0] + (q.skin[1] - q.skin[0]) * (0.5 + d.bell(0.5))
  const depth = from(a) * (1 - k) + from(b) * k
  const rosy = a.rosy * (1 - k) + b.rosy * k + d.bell(0.6)
  const v = channels(between(SKINS, depth))
  const skin = colour([v[0] * (1 + 0.012 * rosy), v[1] * (1 - 0.022 * rosy), v[2] * (1 + 0.028 * rosy)])
  // (the darker of two parents' hair and eyes shows)
  const [ha, hb] = [d.of(a.hair), d.of(b.hair)]
  let tone = k ? Math.min(ha, hb) : ha
  let eye = d.of((k && depth > 2.5 ? a.skin[1] > b.skin[1] : true) ? a.eyes : b.eyes)
  if (depth > 5) eye = [INK, BROWN, HONEY].includes(eye) ? eye : BROWN
  const grows = d.of(d.r() < k ? b.grows : a.grows)
  // (a child is fairer than they will be; grey comes from the forties on)
  if (age < 13 && (tone === 3 || tone === 5) && d.r() < 0.4) tone++
  if (tone === 4 && ha !== 4) tone = 3
  let [hair, tips] = HAIRS[tone]
  // (a hair is white or it is not: between brown and grey are brown ones with white ones among them)
  let white = 0
  const grey = Math.max(0, Math.min(1, (age - 41 + d.bell(12)) / 26))
  if (grey > 0.12) {
    const to = age > 66 || d.r() < 0.2 ? HAIRS[8] : HAIRS[7]
    if (grey > 0.6) [hair, tips, tone] = [to[0], to[1], age > 66 ? 8 : 7]
    else white = grey
  } else {
    const by = 1 + d.bell(0.16)
    hair = colour(channels(hair).map((q) => q * by))
    tips = colour(channels(tips).map((q) => q * by))
  }
  return { skin, depth, hair, tips, white, tone, eye, grows }
}

type Build = {
  weight: number
  muscle: number
  tall?: number
  by?: Partial<Record<Tweak, number>>
  /** which frames it is of: more of hers (−), of his (+) */ his?: number
  /** of a grown woman, besides */ grown?: Partial<Record<Tweak, number>>
}
const BUILDS: Weighed<Build> = [
  [{ weight: 0, muscle: 0 }, 2.4],
  [{ weight: -0.55, muscle: -0.1, by: { limb: -0.3 } }, 1.5],
  [{ weight: -0.8, muscle: -0.35, tall: 0.6, by: { limb: -0.6, neck: -0.4, legs: 0.4, arms: 0.3 } }, 0.9],
  [{ weight: 0.05, muscle: 0.75, by: { shoulder: 0.5, hip: -0.3 } }, 1.2],
  [{ weight: 0.35, muscle: 0.85, tall: 0.4, by: { shoulder: 0.8, neck: 0.6, limb: 0.4, hands: 0.4 }, his: 1 }, 0.8],
  [{ weight: 0.5, muscle: 0.1, by: { belly: 0.2 } }, 1.5],
  [{ weight: 0.9, muscle: 0.15, by: { belly: 0.5, neck: 0.3 } }, 1.2],
  [{ weight: 0.4, muscle: -0.05, by: { belly: 0.9, limb: -0.4, hip: -0.3 }, his: 0.6 }, 0.9],
  [{ weight: 0.35, muscle: 0, by: { hip: 0.95, limb: 0.35, shoulder: -0.4, bust: -0.2 }, his: -0.8, grown: { waist: -0.4 } }, 1.1],
  [{ weight: 0.55, muscle: 0.1, by: { hip: 0.5, bust: 0.7, limb: 0.2 }, his: -0.9, grown: { waist: -0.8 } }, 1],
  [{ weight: 0.5, muscle: 0.5, tall: -0.7, by: { legs: -0.5, shoulder: 0.4, limb: 0.4 } }, 1],
  [{ weight: -0.3, muscle: 0.2, tall: -0.7, by: { legs: -0.1 } }, 1],
  // (the few at the ends: really heavy, and really strong)
  [{ weight: 1.3, muscle: 0.1, by: { belly: 0.3 } }, 0.55],
  [{ weight: 0, muscle: 1.35, by: { shoulder: 0.5, neck: 0.4 }, his: 0.8 }, 0.5],
]
/** Everyone's age: some children, some old, most between. */
export const AGES: Weighed<[number, number]> = [[[7, 10], 1.1], [[10, 14], 1], [[14, 20], 1.1], [[20, 30], 1.9], [[30, 42], 1.8], [[42, 56], 1.6], [[56, 68], 1.3], [[68, 80], 1.1]] // prettier-ignore
export function figureBy(d: Dice, [a, b, k]: [Root, Root, number], woman: boolean): Figure {
  const [from, to] = d.of(AGES)
  const age = Math.round(from + (to - from) * d.r())
  const frame = Math.max(0, Math.min(1, (woman ? 0.07 : 0.93) + d.bell(0.16)))
  const q = d.of(BUILDS.map(([v, w]) => [v, w * Math.max(0.05, 1 + (v.his ?? 0) * (frame * 2 - 1))] as const))
  const tall = (q.tall ?? 0) * 0.5 + ((a.tall ?? 0) * (1 - k) + (b.tall ?? 0) * k) * 0.4 + d.bell(0.8)
  const [lo, mid, hi] = heights(age, frame)
  const by: Partial<Record<Tweak, number>> = {}
  for (const t of ['shoulder', 'hip', 'legs', 'arms', 'limb', 'neck', 'hands', 'feet', 'bust', 'belly'] as const) by[t] = Math.max(-1, Math.min(1, (q.by?.[t] ?? 0) + d.bell(0.35)))
  if (q.grown && woman && age >= 18) Object.assign(by, q.grown)
  // (the middle years put on a little)
  const more = Math.max(0, Math.min(1, (age - 28) / 30)) * 0.12
  const cut = (v: number, most = 1) => Math.max(-1, Math.min(age >= 18 ? most : 1, v))
  return {
    height: cut(tall) > 0 ? mid + cut(tall) * (hi - mid) : mid + cut(tall) * (mid - lo),
    age,
    frame,
    weight: cut(q.weight + more + d.bell(0.22), MOST.weight),
    muscle: cut(q.muscle * (age > 60 ? 0.6 : 1) + d.bell(0.25), MOST.muscle),
    head: 1 + d.bell(0.035),
    by,
  }
}

// ── what is only theirs: small things that some have and most have not, all of them ordinary ──
type Who = { woman: boolean; age: number; /** a skin's place among SKINS */ depth: number }
export type Quirks = { face: Lean; marks: Marks; eye2?: string; white?: number; teeth?: Teeth; /** a smile that shows them */ open?: number; pierce?: string; brows?: string; ear?: string }
/** what is drawn on a skin (cloth/prints.ts) */
export const INKS = ['rose', 'butterfly', 'moon', 'star', 'anchor', 'sunflower', 'heart', 'sun', 'cat', 'wreath', 'crest', 'boat'] as const
/** Each with its own chance, for this person's age and roots. */
export function quirksBy(d: Dice, [a, b, k]: [Root, Root, number], w: Who): Quirks {
  const { r, bell, pick, of } = d
  const { age, woman, depth } = w
  const face: Lean = {}
  const marks: Marks = { seed: 1 + Math.floor(r() * 15) }
  const out: Quirks = { face, marks }
  const some = (often: number) => r() < often
  const add = (f: Feature, v: number) => (face[f] = (face[f] ?? 0) + v)
  const grown = age >= 18
  const kid = age < 14
  // (eyes with an inner fold and a smooth lid: by their roots)
  const fold = (ROOT_LIDS.get(a) ?? 0) * (1 - k) + (ROOT_LIDS.get(b) ?? 0) * k
  if (some(fold)) {
    add('innerFold', 0.55 + 0.5 * r())
    add('oneLid', of([[0.95, 5], [0.5, 3], [0.1, 2]])) // prettier-ignore
  }
  if (some(0.06)) add('eyeOut', 0.5 + 0.6 * r())
  if (some(age > 45 ? 0.42 : grown ? 0.14 : 0.03)) {
    add('bags', 0.35 + 0.6 * r())
    marks.tired = 0.4 + 0.6 * r()
  } else if (some(grown ? 0.16 : 0)) marks.tired = 0.3 + 0.6 * r()
  if (some(0.15)) add('dimples', 0.6 + 0.5 * r())
  if (some(woman ? 0.05 : 0.13)) add('cleft', 0.6 + 0.5 * r())
  if (some(grown ? 0.12 : 0.02)) add('noseBent', (some(0.5) ? 1 : -1) * (0.35 + 0.6 * r()))
  if (some(0.14)) add('mouthBent', (some(0.5) ? 1 : -1) * (0.3 + 0.6 * r()))
  if (some(0.05)) add('underbite', 0.4 + 0.5 * r())
  if (some(0.12)) add('temples', 0.4 + 0.6 * r())
  if (some(0.07)) add('earsOut', 0.7)
  if (some(age > 60 ? 0.4 : 0.12)) add('lobes', 0.4 + 0.7 * r())
  add('lipLow', bell(0.14))
  if (some(age > 12 && age < 20 ? 0.36 : age < 34 && !kid ? 0.13 : 0.02)) marks.pimples = 0.25 + 0.75 * r() ** 1.4
  if (some(kid ? 0.08 : 0.3)) marks.moles = 0.2 + 0.7 * r()
  if (some(grown ? 0.1 : 0.04)) {
    // (anywhere on a face but the eyes and the lips)
    let at: [number, number] = [0.04, -0.04]
    for (let n = 0; n < 12; n++) {
      at = [(r() * 2 - 1) * 0.055, -0.092 + r() * 0.15]
      if (Math.hypot(Math.abs(at[0]) - 0.0325, at[1] * 1.2) > 0.019 && Math.hypot(at[0], (at[1] + 0.0595) * 1.8) > 0.027 && Math.hypot(at[0], at[1] + 0.02) > 0.016) break
    }
    marks.scar = { at, turn: r() * Math.PI, long: 0.008 + 0.022 * r() ** 1.5 }
  }
  if (some(woman ? 0.02 : 0.05) && !kid) out.brows = 'brows-joined'
  if (some(0.012)) marks.vitiligo = 0.35 + 0.6 * r()
  else if (some(0.025)) marks.birthmark = 1 + Math.floor(r() * 8)
  if (some(0.012)) out.eye2 = pick(depth > 5 ? [HONEY, BLUE] : [BLUE, GREEN, HONEY, BROWN])
  if (some(0.012)) out.white = 0.3
  const teeth: Teeth = { white: grown ? Math.max(0.05, 0.5 - age * 0.004 + bell(0.2)) : 0.6 }
  if (some(0.1)) teeth.gap = 0.4 + 0.6 * r()
  if (age < 10 && some(0.4)) teeth.with = 'missing'
  else if (some(age >= 11 && age < 18 ? 0.24 : age < 30 && grown ? 0.04 : 0)) teeth.with = 'braces'
  else if (some(age > 40 ? 0.05 : 0)) teeth.with = 'gold'
  out.teeth = teeth
  if (some(teeth.gap || teeth.with ? 0.5 : 0.13)) out.open = 0.22 + 0.14 * r()
  if (grown && some(age < 45 ? 0.26 : age < 66 ? 0.12 : 0.04)) {
    const one = () => pick(INKS)
    marks.ink = of<() => Marks['ink']>([[() => ({ left: one() }), 3], [() => ({ right: one() }), 3], [() => ({ left: one(), right: one() }), 2], [() => ({ left: 'sleeve' }), 1.2], [() => ({ right: 'sleeve', left: one() }), 0.8], [() => ({ left: 'sleeve', right: 'sleeve' }), 0.4]])() // prettier-ignore
    if (!woman && some(0.4)) marks.ink = { ...marks.ink, chest: one() }
  }
  if (grown && some(age < 45 ? 0.12 : 0.02)) out.pierce = of([['nose-stud', woman ? 5 : 1.5], ['nose-ring', woman ? 3 : 1], ['septum', 1.4], ['brow-bar', woman ? 0.6 : 1.6], ['lip-ring', 1]]) // prettier-ignore
  if (some(age > 68 ? 0.22 : 0.012)) out.ear = 'hearing-aid'
  else if (grown && some(woman ? 0.2 : 0.08)) out.ear = 'ear-studs'
  return out
}
const ROOT_LIDS = new Map<Root, number>([[ROOTS.farEast, 0.85], [ROOTS.southAfrica, 0.3], [ROOTS.andes, 0.25], [ROOTS.islands, 0.3], [ROOTS.east, 0.1]]) // prettier-ignore
/** What they had done: most nothing, some a thing or two, and a few a good deal. */
export function touchesBy(d: Dice, w: { woman: boolean; age: number }): Touches | undefined {
  const much = d.r() < (w.age < 50 ? 0.09 : 0.05)
  const out: Touches = {}
  for (const n of TOUCH_NAMES) {
    const q: Touch = TOUCHES[n]
    if (q.kind) continue
    const v = [d.r(), d.r()]
    if ((q.who === 'woman') !== w.woman || w.age < q.from || w.age > (q.to ?? 99) || v[0] >= q.often[much ? 1 : 0]) continue
    // (which kind of it: by what the second number has after its first places, so that nobody else's dice change)
    const kinds = [n, ...TOUCH_NAMES.filter((k) => (TOUCHES[k] as Touch).kind === n)]
    out[kinds[Math.floor(((v[1] * 997) % 1) * kinds.length)]] = much ? 0.6 + 0.4 * v[1] : 0.3 + 0.55 * v[1]
  }
  return Object.keys(out).length ? out : undefined
}
export const POLISH = ['#c8313e', '#8c1f33', '#e6a3a0', '#d9727a', '#f3e3dc', '#2a1a24', '#7a5a96', '#3f86a8', '#e8836a', '#2f7f7b', '#f2b8c6', '#b98f5a']
export function nailsBy(d: Dice, much: boolean): Worn {
  const id = d.of(much ? [['nails-almond', 3], ['nails-square', 3], ['nails-point', 2], ['nails-french', 2]] : [['nails-round', 6], ['nails-french', 1.6], ['nails-almond', 1.6], ['nails-square', 0.5], ['nails-point', 0.3]]) // prettier-ignore
  const c = d.pick(POLISH)
  return id === 'nails-french' ? { id } : { id, colors: [c, c] }
}
