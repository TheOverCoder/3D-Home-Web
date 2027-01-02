import { boneOf, type Bone } from '../bones'
import { front } from '../body'
import { fromHead, onNeck, toHead } from '../head'
import { KIND, type Kind, type Piece } from '../piece'
import { blend, type Self } from '../person'
import { CHIN_Y } from '../body'
import { mix, smin, smooth, type Sdf, type V3 } from '../sdf'
import type { HeadPart } from './faceFields'
import { MOUTH } from './faceFields'
import { lipIn, lipRed, makeHead } from './head'
import { appleAt, baseBody, type Follow } from './shape'

// What the parts are made on and of: the middle body with the one head, colours that are only marks, and the catalogue's
// own words.

/** The three colours a part may have, as marks: what is baked is how much of each a place is, never the colour itself. */
export const [ONE, TWO, THREE] = ['#ff0000', '#00ff00', '#0000ff']

export const SLOTS = [
  'head',
  'eyes',
  'brows',
  'lashes',
  'body',
  'socks',
  'top',
  'bottom',
  'over',
  'neck',
  'shoes',
  'hair',
  'beard',
  'hat',
  'glasses',
  'ears',
  'pierce',
  'nails',
  'hands',
  'wrist',
  'jewel',
  'back',
] as const
export type Slot = (typeof SLOTS)[number]
export type Way = {
  of?: HeadPart
  hang?: boolean
  /** bare skin of the body */ skin?: boolean
  off?: number
  /** each thing in it moves whole: a button, a buckle */ whole?: boolean
  /** from the head down over the shoulders */ drape?: boolean
  /** the apple of a throat, under its skin */ apple?: boolean
}
export type Baked = Piece & { way?: Way }
/** One thing of the catalogue. `colors`: what it wears unless told otherwise. */
export type Spec = {
  id: string
  slot: Slot
  name: string
  colors: string[]
  /** the cloth may be given another pattern */
  cloth?: boolean
  /** tucked in: what is worn on the legs goes over it */
  tuck?: boolean
  /** legs so narrow that a boot goes over them */
  slim?: boolean
  /** how thick it is, and the thickest it goes over */
  bulk?: 1 | 2 | 3
  takes?: 1 | 2 | 3
  /** other slots it takes the place of */
  instead?: Slot[]
  /** a hat: where hair goes in under it, in the head's space (its edge at y + fw·z + side·x; there it is w wide and d deep, half, round z) */
  press?: { y: number; fw: number; side: number; w: number; d: number; z: number }
  tags?: string[]
  make: (s: Self) => { pieces: Baked[]; cover: Sdf[] }
}
export const follow = (w: Way): Follow => ({
  head: w.of !== undefined && w.of !== 'skin' && w.of !== 'hair',
  drape: w.drape || w.of === 'hair',
  hang: w.hang,
  skin: w.skin,
  still: w.skin || w.of === 'skin',
  apple: w.apple,
  off: w.off ?? (w.of === 'hair' ? 0.03 : 0),
})

const NECK_CUT = CHIN_Y - 0.03
const blob = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2)

/** The middle body and the head, as the clothes' and the hair's makers know a person. */
export function middle(age = 0, kid = 0): Self & { skinPieces: Baked[]; bodyPieces: Baked[] } {
  const body = baseBody
  const head = makeHead(age, kid)
  const H = body.b.head
  const headSkin = onNeck(body, head.skin)
  const rigid = (b: Bone) => {
    const w: [number, number][] = [[boneOf(b), 1]]
    return () => w
  }
  const whole: Sdf = (x, y, z) => (y > 1.36 ? smin(body.bare(x, y, z), headSkin(x, y, z), 0.014) : body.bare(x, y, z))
  const headBones = (x: number, y: number, z: number): [number, number][] => {
    const k = smooth(CHIN_Y - 0.03, CHIN_Y + 0.012, y + (z - body.headAt[2]) * 0.35)
    return k > 0.98 ? [[boneOf('head'), 1]] : blend(body.move(x, y, z), [[boneOf('head'), 1]], k)
  }
  const skinPieces: Baked[] = [
    {
      name: 'head',
      f: whole,
      lo: fromHead(body, [-0.1, -0.2, -0.125]).map((v, k) => (k === 1 ? NECK_CUT - 0.003 : v)) as V3,
      hi: fromHead(body, [0.1, 0.135, 0.125]),
      h: 0.0017 * H,
      tris: 7300,
      error: 0.006,
      kind: 'skin',
      // the skin, warmed by the blood near it; the lips are the second colour, with a clean edge
      look: (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        const ax = Math.abs(x)
        let red = 0
        if (z > 0.01) red = 0.85 * blob(ax, y, 0.045, -0.029, 0.021, 0.016) + 0.7 * blob(ax, y, 0.003, -0.031, 0.013, 0.01) + 0.2 * blob(ax, y, 0, -0.095, 0.02, 0.01)
        if (ax > 0.066 && z < 0.02) red = Math.max(red, 0.62)
        // (the wet edge of the lids, and the corner by the nose)
        const inLid = Math.hypot(ax - 0.0325, y, z - 0.0655) < 0.0222 && z > 0.05
        if (inLid) red = 0.75
        const k = red * 0.6
        const dim = 1 - 0.06 * blob(ax, y, 0.031, 0.006, 0.022, 0.012) - 0.05 * age * blob(ax, y, 0.032, -0.018, 0.018, 0.006)
        const edge = z > 0.04 ? lipRed(x, y) : -1
        // (in the mouth: wet and red, darker the deeper, and black at the throat)
        if (z > 0.03 && z < head.faceZ - 0.0015 && head.pocket(x, y, z) < 0.0016) {
          const k = mix(0.55, 0.12, smooth(-0.004, -0.036, z - head.faceZ))
          return { c: [0, 0, k], c2: [0, 0, k], m: 0 }
        }
        const deep = z > 0.04 && z < head.faceZ - 0.0045 - 11 * x * x && Math.abs(y - MOUTH.y) < 0.012 && ax < MOUTH.w
        const low = y < MOUTH.y - 0.002
        return { c: [dim * (1 - k), 0, dim * k], c2: [0, deep ? 0.1 : (low ? 1 : 0.86) * mix(1, 0.16, smooth(-0.0009, 0.0007, lipIn(x, y))), 0], m: Math.max(0, Math.min(1, 0.5 + edge / 0.006)) }
      },
      air: (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        return z > 0.03 ? mix(0.3, 0.8, Math.max(blob(Math.abs(x), y, 0.032, 0.002, 0.026, 0.02), 0.9 * blob(x, y, 0, MOUTH.y, 0.03, 0.015))) : 0.3
      },
      care: (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        if (z < 0.03) return z < -0.03 ? 0.3 : 0.7
        if (z < head.faceZ - 0.006 && head.pocket(x, y, z) < 0.0016) return 0.35
        return (
          1.05 +
          1.2 * age * smooth(0.036, 0.044, y) * smooth(0.066, 0.058, y) +
          2.4 * blob(Math.abs(x), y, 0.0325, 0.002, 0.021, 0.0165) +
          8 * blob(x, y, 0, MOUTH.y, 0.028, 0.012) +
          0.8 * blob(x, y, 0, -0.032, 0.02, 0.012)
        )
      },
      uv: (x, y) => [x, y],
      bones: headBones,
      mirror: true,
      way: { of: 'skin' },
    },
    {
      // a patch of the throat far finer than the skin, and under it, deeper towards its edge: only the hill itself comes out
      // (`appleAt` in shape.ts), and of whoever has none, nothing
      name: 'apple',
      f: (x, y, z) => whole(x, y, z) + 0.0008 + 0.0008 * (1 - appleAt(Math.abs(x), y, z)),
      lit: whole,
      lo: [-0.026, 1.42, 0.03],
      hi: [0.026, 1.475, 0.085],
      h: 0.0025,
      tris: 200,
      error: 0.0005,
      kind: 'skin',
      look: [1, 0, 0],
      air: 0.3,
      uv: (x, y) => [x, y],
      bones: headBones,
      mirror: true,
      way: { apple: true },
    },
    ...(
      [
        ['teeth', head.teeth, 'teeth', 260],
        ['teethLow', head.teethLow, 'jaw', 200],
        ['tongue', head.tongue, 'tongue', 300],
      ] as const
    ).map(([name, f, of, tris]): Baked => ({
      name,
      f: onNeck(body, f),
      lo: fromHead(body, [-0.03, -0.085, 0.03]),
      hi: fromHead(body, [0.03, -0.044, 0.11]),
      h: 0.0014 * H,
      tris,
      kind: 'rubber',
      look: [0.62, 0.62, 0.62],
      bones: rigid('head'),
      light: true,
      mirror: true,
      way: { of },
    })),
  ]
  const at = body.armLine(1)
  const bodyPieces: Baked[] = [
    {
      name: 'body',
      f: whole,
      lo: [-0.6, 0.05, -0.2],
      hi: [0.6, NECK_CUT + 0.003, 0.26],
      h: 0.0072,
      tris: 3700,
      deep: -0.008,
      // (where the hands and the feet go on from it, its edge is as round as theirs)
      whole: (x, y, z) => (Math.abs(x) > 0.3 ? body.armT(x, y, z) > 0.935 : y < 0.131),
      // (what goes on from it throws no shade on it)
      air: (x, y, z) => (y < 0.2 || (Math.abs(x) > 0.3 && body.armT(x, y, z) > 0.88) ? 1 : 0.3),
      under: [(_x, y) => (NECK_CUT + 0.002 - y) * 3 + 0.008, (x, y, z) => (Math.abs(x) > 0.3 ? 0.97 - body.armT(x, y, z) + 0.008 : 1), (_x, y) => (y < 0.3 ? y - 0.112 + 0.008 : 1)],
      kind: 'skin',
      look: [1, 0, 0],
      uv: (x, y) => [x, y],
      mirror: true,
      way: { skin: true },
    },
    {
      name: 'hands',
      f: (x, y, z) => body.handIn(Math.abs(x), y, z) + 0.003 * smooth(0.962, 0.945, body.armT(x, y, z)),
      // (it begins under the arm's own skin, and is lit as if it did not: no edge is seen at the wrist)
      lit: (x, y, z) => body.handIn(Math.abs(x), y, z),
      lo: [at[0] - 0.05, at[1] - 0.2, at[2] - 0.07],
      hi: [at[0] + 0.19, at[1] + 0.05, at[2] + 0.09],
      // (fine enough for a finger's end to be round, and for a nail to lie on it)
      h: 0.0016,
      air: (x, y, z) => smooth(1.02, 0.97, body.armT(x, y, z)),
      tris: 3000,
      error: 0.0025,
      kind: 'skin',
      look: (x, y, z) => {
        const k = 0.32 * smooth(1.22, 1.36, body.armT(x, y, z))
        return { c: [1 - k, 0, k] }
      },
      uv: (x, y) => [x, y],
      mirror: true,
    },
    {
      name: 'feet',
      // (as the hands: it begins under the leg's own skin)
      f: (x, y, z) => body.footIn(Math.abs(x), y, z) + 0.003 * smooth(0.114, 0.124, y),
      lit: (x, y, z) => body.footIn(Math.abs(x), y, z),
      lo: [0.03, -0.005, -0.09],
      hi: [0.17, 0.13, 0.17],
      h: 0.0028,
      tris: 1700,
      error: 0.0025,
      air: (_x, y) => mix(0.35, 1, smooth(0.09, 0.112, y)),
      kind: 'skin',
      look: [1, 0, 0],
      uv: (x, y) => [x, y],
      mirror: true,
    },
  ]
  const onFace = (x: number, y: number, out = 0): V3 => fromHead(body, [x, y, front(head.plain, x, y, 1, 0.16) + out])
  return { body, head, headSkin, skin: { base: ONE }, rigid, hairColor: ONE, pieces: [...skinPieces, ...bodyPieces], skinPieces, bodyPieces, onFace }
}
export { KIND, type Kind }
