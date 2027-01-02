import { Bone, Group, Object3D, type Quaternion, type Vector3 } from 'three'
import { ARM_OUT, BONES, PARENT, boneOf, type Bone as BoneName } from '../../people/bones'
import { FEATURES, featuresAt, MOUTH, type Feature } from '../../people/engine/faceFields'
import { baseBody, jointsOf, MIDDLE, type Shape } from '../../people/engine/shape'
import { arr, clamp, mix, type Arr } from './math'

// What a movement has to know of a person: how long each limb is, how thick the body is at every height, where the sole
// begins and ends. Measured once for each person. All of it in the body's own metres, before `tall` scales the whole.

export type V3 = [number, number, number]
/** Whatever has the skeleton: a made person (`Person` in assemble.ts), or the bare bones of a test. */
export type Mannequin = {
  bones: Record<BoneName, { quaternion: Quaternion; position: Vector3 }>
  info: { joints: Record<BoneName, V3>; tall: number; head?: number }
  root?: Object3D
  clear?: number
  /** what hangs on them (../../people/engine/sway.ts); `gives`: how far that held each hand off in the last frame;
   *  `lend`: it is told how far each was moved for it (the world's metres), and whether the hand has nothing to do */
  sway?: { on: 'chair' | 'lie' | null; gives?: readonly [V3, V3] | null; lend?: (hands: readonly { by: V3; free: boolean }[]) => void }
  recipe?: { shape?: Partial<Shape>; face?: Partial<Record<Feature, number>>; parts?: Record<string, { id: string } | undefined> }
}

export const N = BONES.length
export const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>
export const UP = BONES.map((b) => (PARENT[b] ? boneOf(PARENT[b]!) : -1))
export type Side = 0 | 1
/** the bones of an arm and of a leg: left, right */
export const ARM: [number, number, number, number][] = [
  [B.armL, B.elbowL, B.wristL, B.fingersL],
  [B.armR, B.elbowR, B.wristR, B.fingersR],
]
export const LEG: [number, number, number][] = [
  [B.thighL, B.kneeL, B.ankleL],
  [B.thighR, B.kneeR, B.ankleR],
]

/** How far out the closed lips are, in the head's own space (measured on the sculpted head). */
const LIPS = 0.098
const moved = new Float32Array(FEATURES.length * 3)
/** From the head's joint to the lips, on a head `by` times the middle one, with a face of its own. */
export function lipsOf(by: number, face: Partial<Record<Feature, number>> = {}): V3 {
  const at: V3 = [0, MOUTH.y, LIPS]
  featuresAt(0, MOUTH.y, LIPS, 'skin', moved)
  for (const [k, f] of FEATURES.entries()) for (let a = 0; a < 3; a++) at[a] += moved[k * 3 + a] * (face[f] ?? 0)
  const { headAt, joints, b } = baseBody
  return at.map((v, a) => (v * b.head + headAt[a] - joints.head[a]) * by) as V3
}

/** The trunk at a height (0 at the hip joints, 1 at the shoulders): half its width, how far out in front and behind. */
const RINGS: [h: number, chest: number, waist: number, hip: number, front: number, belly: number, bust: number, back: number][] = [
  [-0.15, 0, 0, 0.158, 0.1, 0.012, 0, 0.112],
  [0.04, 0, 0, 0.166, 0.1, 0.035, 0, 0.12],
  [0.17, 0, 0.044, 0.113, 0.098, 0.075, 0, 0.11],
  [0.33, 0, 0.137, 0, 0.092, 0.098, 0, 0.092],
  [0.49, 0.058, 0.089, 0, 0.096, 0.08, 0.004, 0.094],
  [0.69, 0.136, 0.025, 0, 0.106, 0.035, 0.036, 0.102],
  [0.88, 0.166, 0, 0, 0.113, 0, 0.03, 0.108],
  [1.02, 0.14, 0, 0, 0.098, 0, 0, 0.1],
]

export type Figure = {
  tall: number
  /** against the middle body's height: places on the floor and in the air are given in this */
  k: number
  /** the skeleton's steps from bone to bone, the arms hanging straight down (3 a bone) */
  off: Arr
  leg: number
  legs: [number, number][]
  arm: number
  arms: [number, number][]
  /** the hip joint's height, and half the way between the two */
  hip: number
  hipX: number
  shoulder: number
  /** from the ankle: down to the sole, back to the heel's edge, forward to the toe's */
  ankle: number
  heel: number
  toe: number
  /** a hand against the middle one */
  hand: number
  head: number
  /** from the head's joint to where the lips meet, on their skin (the head's own axes) */
  lips: V3
  /** how thick arms and legs are against the middle ones */
  limb: number
  /** half width, front, back at each of RINGS' heights, with what is worn */
  rings: Arr
  clear: number
  /** how much a skirt keeps the knees together (0: none, 1: narrow and long) */
  skirt: number
}
export const RING_AT = RINGS.map((r) => r[0])
/** How far a straight back is behind the hips' own line (own metres of one so tall): where a wall is that they lean on. */
export const backOf = (f: Figure) => Math.max(...RING_AT.map((_, k) => f.rings[k * 3 + 2]))

const SKIRTS: Record<string, number> = { 'skirt-long': 0.75, 'skirt-knee': 0.45, 'skirt-short': 0.15, sundress: 0.45, shirtdress: 0.4, pinafore: 0.35, coat: 0.3 }

export function measure(m: Mannequin): Figure {
  const j = m.info.joints
  const s: Shape = { ...MIDDLE, ...m.recipe?.shape }
  const off = arr(N * 3)
  for (const b of BONES) {
    const up = PARENT[b]
    const at = B[b] * 3
    const d = [0, 1, 2].map((a) => j[b][a] - (up ? j[up][a] : 0))
    // (an arm's bones hang from the arm: turned down with it)
    if (/^(elbow|wrist|fingers)/.test(b)) {
      const t = b.endsWith('L') ? -ARM_OUT : ARM_OUT
      const [c, n] = [Math.cos(t), Math.sin(t)]
      off[at] = d[0] * c - d[1] * n
      off[at + 1] = d[0] * n + d[1] * c
      off[at + 2] = d[2]
    } else for (let a = 0; a < 3; a++) off[at + a] = d[a]
  }
  const long = (b: BoneName) => Math.hypot(off[B[b] * 3], off[B[b] * 3 + 1], off[B[b] * 3 + 2])
  const legs = (['L', 'R'] as const).map((q) => [long(`knee${q}`), long(`ankle${q}`)] as [number, number])
  const arms = (['L', 'R'] as const).map((q) => [long(`elbow${q}`), long(`wrist${q}`)] as [number, number])
  const feet = j.ankleL[1] / 0.085
  const ids = Object.values(m.recipe?.parts ?? {}).map((p) => p?.id ?? '')
  const over = m.recipe?.parts?.over ? 0.028 : 0.014
  const rings = arr(RINGS.length * 3)
  for (const [k, r] of RINGS.entries()) {
    rings[k * 3] = r[1] * s.chest + r[2] * s.waist + r[3] * s.hip + 0.024 * s.belly * Math.exp(-(((r[0] - 0.33) / 0.2) ** 2)) + over
    rings[k * 3 + 1] = r[4] + r[5] * s.belly + r[6] * (s.bust + s.full) + over
    rings[k * 3 + 2] = r[7] * mix(1, s.hip, clamp(1 - r[0] * 3)) + over
  }
  const head = (m.info.head ?? 1.18 * s.head) / 1.18
  return {
    tall: m.info.tall,
    k: j.head[1] / 1.515,
    off,
    leg: legs[0][0] + legs[0][1],
    legs,
    arm: arms[0][0] + arms[0][1],
    arms,
    hip: j.thighL[1],
    hipX: j.thighL[0],
    shoulder: j.armL[1],
    ankle: j.ankleL[1],
    heel: 0.066 * feet,
    toe: 0.174 * feet,
    hand: s.hands * (0.6 + 0.4 * s.limb) * 0.98,
    head,
    lips: lipsOf(head, m.recipe?.face),
    limb: (s.limb + 0.1 * s.mass) / MIDDLE.limb,
    rings,
    clear: m.clear ?? 0.1,
    skirt: Math.max(0, ...ids.map((i) => SKIRTS[i] ?? 0)),
  }
}

/** The bones alone, in a shape, as a made person has them: for tests and for looking without a browser. */
export function mannequin(shape: Shape, clear = 0.1, parts: Record<string, { id: string }> = {}): Mannequin & { root: Group } {
  const joints = jointsOf(shape)
  const bones = {} as Record<BoneName, Bone>
  for (const b of BONES) {
    const bone = (bones[b] = new Bone())
    const up = PARENT[b]
    const at = joints[b].map((v, a) => v - (up ? joints[up][a] : 0))
    bone.position.set(at[0], at[1], at[2])
    if (up) bones[up].add(bone)
  }
  const root = new Group()
  const mid = new Group()
  mid.scale.setScalar(shape.tall)
  mid.add(bones.hips)
  root.add(mid)
  return { bones, root, clear, info: { joints, tall: shape.tall, head: 1.18 * shape.head }, recipe: { shape, parts } }
}
