import { Skeleton, type Bone } from 'three'
import { mannequin } from '../engines/motion/figure'
import { BONES } from '../people/bones'
import { shapeOf } from '../people/engine/people'
import { amounts, baseBody, bend, fieldsOf, jointsOf, MIDDLE } from '../people/engine/shape'
import { Sway } from '../people/engine/sway'

// Who the laws are measured on where nobody is drawn: the bones and the round of a body, a plain skirt's cloth as points and a
// fall of hair, in the same engines that move the real ones (the cloth's net, the hair's strands).

export const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
/** how wide and how deep (half of each) the hem is: as the drawn skirts are, for a doll in a wider one proves nothing of them */
export const CUT = {
  short: { hem: 0.66, wide: 0.215, deep: 0.172 },
  knee: { hem: 0.467, wide: 0.233, deep: 0.194 },
  long: { hem: 0.239, wide: 0.24, deep: 0.197 },
  coat: { hem: 0.5, wide: 0.2375, deep: 0.18, slit: 0.35 },
}
export type Cut = { hem: number; wide: number; deep: number; slit?: number }
/** and round the hips, where all of them are alike: how high, half as wide, as deep */
const HIPS = [[1.05, 0.137, 0.103], [0.934, 0.169, 0.122], [0.824, 0.19, 0.14]] as const // prettier-ignore
function girth(y: number, c: Cut): readonly [number, number] {
  const rows = [...HIPS, [c.hem, c.wide, c.deep] as const]
  const k = Math.max(
    1,
    rows.findIndex((q) => y >= q[0] - 1e-6),
  )
  const [a, b] = [rows[k - 1], rows[k]]
  const u = Math.max(0, (a[0] - y) / (a[0] - b[0]))
  return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
}

type Mesh = { at: number[]; P: number[]; BI: number[]; BW: number[] }
const mesh = (): Mesh => ({ at: [], P: [], BI: [], BW: [] })
function corner(m: Mesh, x: number, y: number, z: number, w: readonly (readonly [number, number])[]) {
  m.at.push(m.P.length / 3)
  m.P.push(x, y, z)
  for (let t = 0; t < 4; t++) {
    m.BI.push(w[t]?.[0] ?? 0)
    m.BW.push(Math.round((w[t]?.[1] ?? 0) * 255))
  }
}
export function doll(who: keyof typeof BODIES, cut: Cut | null, hair = 0) {
  const shape = shapeOf(BODIES[who])
  const m = mannequin(shape, 0.12, {})
  const { joints } = m.info
  // (made on the middle body, then given this one's shape, as what is drawn is: a skirt cut for another body is tight before
  // anything touches it)
  const mid = jointsOf(MIDDLE)
  const given = (p: number[]) => {
    const out = new Float32Array(p.length)
    bend(p, fieldsOf(p, { hang: true }), amounts(shape), out)
    return Array.from(out)
  }
  const cloth = mesh()
  if (cut)
    for (let y = 1.05; y > cut.hem - 0.001; y -= 0.02)
      for (let a = cut.slit ?? 0; a < Math.PI * 2 - (cut.slit ?? 0); a += 0.12) {
        const [w, d] = girth(y, cut)
        const [x, z] = [Math.sin(a) * w, Math.cos(a) * d]
        corner(cloth, x, y, z, baseBody.move(x, y, z, { skirt: 1 }))
      }
  cloth.P = given(cloth.P)
  const limbs: number[] = []
  for (const s of ['L', 'R'] as const)
    for (const [p, q, r0, r1] of [
      [mid[`thigh${s}`], mid[`knee${s}`], 0.096, 0.043],
      [mid[`knee${s}`], mid[`ankle${s}`], 0.06, 0.03],
    ] as const)
      // prettier-ignore
      for (let t = 0; t <= 1; t += 0.05)
        for (let a = 0; a < 6.2; a += 0.5) limbs.push(p[0] + (q[0] - p[0]) * t + Math.sin(a) * (r0 + (r1 - r0) * t), p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + Math.cos(a) * (r0 + (r1 - r0) * t))
  const legs = given(limbs)
  // (hair: a ring of locks from the crown down, as long as it is asked)
  const locks = mesh()
  const [hx, hy, hz] = joints.head
  if (hair)
    for (let a = 0.6; a < Math.PI * 2 - 0.6; a += 0.2)
      for (let d = 0; d <= hair; d += 0.02) corner(locks, hx + Math.sin(a) * 0.1, hy + 0.1 - d, hz - 0.02 + Math.cos(a) * 0.1, [[BONES.indexOf('head'), 1]])
  const [c, l] = [cloth, locks].map((q) => ({ P: Float32Array.from(q.P), BI: Uint8Array.from(q.BI), BW: Uint8Array.from(q.BW) }))
  const sway = new Sway(new Uint8Array(locks.P.length + 4 * locks.at.length))
  if (hair) sway.add(locks.at, l.P, l.BI, l.BW, [hx, hy, hz - 0.02], (_, y) => (y < hy + 0.09 ? 1 : 0), joints, 1)
  const h = { at: cloth.at, legs, ...c, joints }
  if (cut) sway.hang(h)
  sway.bonesNow()
  m.sway = sway
  m.root.updateMatrixWorld(true)
  // (the bones as they stand in `joints`, whatever pose they were made in)
  const skeleton = new Skeleton(BONES.map((b) => m.bones[b] as unknown as Bone))
  skeleton.boneInverses.forEach((e, k) => e.makeTranslation(...(joints[BONES[k]].map((v) => -v) as [number, number, number])))
  return { m, skeleton, sway, h }
}
