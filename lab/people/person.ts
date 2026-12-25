import { makeBody, type Body, type Build } from './body'
import { boneOf } from './bones'
import { faceOf, fromHead, makeHead, onNeck, toHead, type FaceWish, type Head } from './head'
import { hex, tone, wash, type Look, type Piece } from './piece'
import { along, clamp, mix, smin, smooth, type Sdf, type V3 } from './sdf'
import { CHIN_Y, front } from './body'

const NECK_CUT = CHIN_Y - 0.03

// The person themselves: skin, face, hands, feet, eyes, brows.

export type Skin = { base: string; lips?: string; blush?: string }
export type Self = {
  body: Body
  head: Head
  headSkin: Sdf
  skin: Skin
  rigid: (b: Parameters<typeof boneOf>[0]) => () => [number, number][]
  hairColor: string
  pieces: Piece[]
  onFace: (x: number, y: number, out?: number) => V3
}

export function self(build: Build, face: FaceWish, skin: Skin, hairColor: string, o: { feet?: boolean; beard?: (x: number, y: number, z: number) => number } = {}): Self {
  const body = makeBody(build)
  const f = faceOf(face)
  const head = makeHead(f)
  const headSkin = onNeck(body, head.skin)
  const hs = build.head
  const base = hex(skin.base)
  const lipC = hex(f.lips.color ?? skin.lips ?? '#b5655a')
  const blushC = hex(skin.blush ?? '#d9604a')
  const browC = hex(f.brow.color ?? hairColor)
  const rigid = (b: Parameters<typeof boneOf>[0]) => {
    const w: [number, number][] = [[boneOf(b), 1]]
    return () => w
  }
  const box = (lo: V3, hi: V3): { lo: V3; hi: V3 } => ({ lo: fromHead(body, lo), hi: fromHead(body, hi) })
  const blob = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2)
  const faceLook = (px: number, py: number, pz: number): Look => {
    const [x, y, z] = toHead(body, [px, py, pz])
    const ax = Math.abs(x)
    let c = base
    if (z > 0.01) {
      // warmer where the blood is near: cheeks, nose, ears; a little darker round the eyes
      c = wash(c, wash(base, blushC, 0.6), f.blush * (0.75 * blob(ax, y, 0.044, -0.026, 0.02, 0.015) + 0.55 * blob(ax, y, 0.003, -0.031, 0.013, 0.01) + 0.25 * blob(ax, y, 0, -0.095, 0.02, 0.01)))
      c = tone(c, 1 - 0.07 * blob(ax, y, 0.031, 0.004, 0.022, 0.013) - 0.1 * f.age * blob(ax, y, 0.032, -0.014, 0.018, 0.006))
      if (f.lashes > 0.5) c = wash(c, tone(base, 0.5), 0.2 * f.lashes * blob(ax, y, 0.034, 0.0105, 0.016, 0.005))
    }
    if (ax > 0.066 && z < 0.02) c = wash(c, wash(base, blushC, 0.5), 0.45 * f.blush)
    if (o.beard) c = wash(c, tone(browC, 0.7), 0.5 * o.beard(x, y, z))
    return { c }
  }
  // one skin from the chest to the crown; made in two pieces, the face finer
  const whole: Sdf = (x, y, z) => (y > 1.36 ? smin(body.bare(x, y, z), headSkin(x, y, z), 0.014) : body.bare(x, y, z))
  // the eyes and the mouth are what is looked at
  const careOf = (px: number, py: number, pz: number) => {
    const [x, y, z] = toHead(body, [px, py, pz])
    if (z < 0.03) return z < -0.03 ? 0.35 : 0.7
    return 0.8 + 2.2 * blob(Math.abs(x), y, 0.032, 0.002, 0.021, 0.015) + 1.5 * blob(x, y, 0, head.mouthY, 0.028, 0.013) + 0.8 * blob(x, y, 0, -0.032, 0.02, 0.012)
  }
  // (the lids' own small shade reads as dirt: they keep a little of it)
  const airOf = (px: number, py: number, pz: number) => {
    const [x, y, z] = toHead(body, [px, py, pz])
    return z > 0.03 ? mix(0.3, 0.85, Math.max(blob(Math.abs(x), y, 0.032, 0.002, 0.026, 0.02), 0.7 * blob(x, y, 0, head.mouthY, 0.03, 0.015))) : 0.3
  }
  const headBones = (x: number, y: number, z: number): [number, number][] => {
    const k = smooth(CHIN_Y - 0.03, CHIN_Y + 0.012, y + (z - body.headAt[2]) * 0.35)
    if (k > 0.98) return [[boneOf('head'), 1]]
    return blend(body.move(x, y, z), [[boneOf('head'), 1]], k)
  }
  const pieces: Piece[] = [
    {
      name: 'head',
      f: whole,
      lo: fromHead(body, [-0.1, -0.2, -0.125]).map((v, k) => (k === 1 ? NECK_CUT - 0.003 : v)) as V3,
      hi: fromHead(body, [0.1, 0.135, 0.125]),
      h: 0.0023 * hs,
      tris: 4000,
      air: airOf,
      care: careOf,
      kind: 'skin',
      look: faceLook,
      uv: (x, y) => [x, y],
      bones: headBones,
      mirror: true,
    },
    {
      name: 'eyes',
      f: onNeck(body, head.eyeball),
      ...box([-0.056, -0.02, 0.045], [0.056, 0.02, 0.09]),
      h: 0.0026 * hs,
      tris: 260,
      kind: 'eye',
      look: hex(f.eye.color),
      part: (x) => (x > 0 ? 1 : 0),
      uv: (x, y, z, part) => {
        const [hx, hy] = toHead(body, [x, y, z])
        // (in quarter millimetres like any pattern: a radius is a metre there, so a hundredth stands for one)
        return [(hx - (part ? 1 : -1) * (head.eyeAt[0] - 0.0009)) / head.er, (hy + 0.0006) / head.er]
      },
      bones: rigid('head'),
      mirror: true,
    },
    {
      name: 'lips',
      f: onNeck(body, head.lipsOnly),
      ...box([-0.036, -0.09, 0.05], [0.036, -0.035, 0.13]),
      h: 0.0011 * hs,
      tris: 460,
      kind: 'skin',
      air: 0.6,
      look: (px, py, pz) => {
        const [x, y] = toHead(body, [px, py, pz])
        const line = head.mouthY + 0.0058 * f.lips.smile * clamp((Math.abs(x) / 0.024) ** 2)
        return { c: tone(lipC, (y > line ? 0.86 : 1) * mix(0.3, 1, smooth(0.0002, 0.0019, Math.abs(y - line)))) }
      },
      uv: (x, y) => [x, y],
      bones: rigid('head'),
      light: true,
      mirror: true,
    },
    {
      name: 'brows',
      f: onNeck(body, head.brow),
      ...box([-0.064, 0.01, 0.03], [0.064, 0.044, 0.105]),
      h: 0.0014 * hs,
      tris: 220,
      kind: 'hair',
      look: browC,
      uv: (x, y) => [y, x],
      bones: rigid('head'),
      light: true,
      mirror: true,
    },
    {
      name: 'lashes',
      f: onNeck(body, head.lash),
      ...box([-0.06, -0.012, 0.04], [0.06, 0.022, 0.1]),
      h: 0.0009 * hs,
      tris: 200,
      kind: 'rubber',
      look: hex(f.lashes > 0.3 ? '#17100d' : '#3a2a22'),
      bones: rigid('head'),
      light: true,
      mirror: true,
    },
    {
      name: 'body',
      f: whole,
      lo: [-0.6, 0.05, -0.2],
      hi: [0.6, NECK_CUT + 0.003, 0.26],
      h: 0.0075,
      tris: 2600,
      deep: -0.008,
      air: 0.3,
      under: [(_x, y) => (NECK_CUT + 0.002 - y) * 3 + 0.008, (x, y, z) => (Math.abs(x) > 0.3 ? 0.97 - body.armT(x, y, z) + 0.008 : 1)],
      kind: 'skin',
      look: base,
      uv: (x, y) => [x, y],
      mirror: true,
    },
  ]
  const at = body.armLine(1)
  pieces.push({
    name: 'hands',
    f: (x, y, z) => body.handIn(Math.abs(x), y, z),
    lo: [at[0] - 0.05, at[1] - 0.2, at[2] - 0.07],
    hi: [at[0] + 0.19, at[1] + 0.05, at[2] + 0.09],
    h: 0.0032,
    tris: 1500,
    kind: 'skin',
    look: (x, y, z) => ({ c: wash(base, wash(base, blushC, 0.45), 0.5 * smooth(1.22, 1.36, body.armT(x, y, z))) }),
    uv: (x, y) => [x, y],
    mirror: true,
  })
  if (o.feet)
    pieces.push({
      name: 'feet',
      f: (x, y, z) => body.footIn(Math.abs(x), y, z),
      lo: [0.03, -0.005, -0.09],
      hi: [0.17, 0.12, 0.17],
      h: 0.004,
      tris: 1000,
      kind: 'skin',
      look: base,
      uv: (x, y) => [x, y],
      mirror: true,
    })
  const onFace = (x: number, y: number, out = 0): V3 => {
    const z = front(head.plain, x, y, 1, 0.16)
    return fromHead(body, [x, y, z + out])
  }
  return { body, head, headSkin, skin, rigid, hairColor, pieces, onFace }
}
export { along }

/** Two ways of moving mixed: `k` of the second. */
export function blend(a: [number, number][], b: [number, number][], k: number): [number, number][] {
  const w = new Map<number, number>()
  for (const [i, v] of a) w.set(i, (w.get(i) ?? 0) + v * (1 - k))
  for (const [i, v] of b) w.set(i, (w.get(i) ?? 0) + v * k)
  const all = [...w]
    .filter((q) => q[1] > 0.004)
    .sort((p, q) => q[1] - p[1])
    .slice(0, 4)
  const sum = all.reduce((s, q) => s + q[1], 0) || 1
  return all.map(([i, v]) => [i, v / sum])
}
