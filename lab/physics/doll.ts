import { Skeleton, type Bone } from 'three'
import { mannequin } from '../engines/motion/figure'
import { BONES } from '../people/bones'
import { shapeOf } from '../people/engine/people'
import { baseBody } from '../people/engine/shape'
import { Sway } from '../people/engine/sway'

// Who the laws are measured on where nobody is drawn: the bones and the round of a body, a plain skirt's cloth as points and a
// fall of hair, in the same engines that move the real ones (the cloth's net, the hair's strands).

export const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
export const CUT = { short: { hem: 0.66, flare: 1.35 }, knee: { hem: 0.47, flare: 1.4 }, long: { hem: 0.2, flare: 1.5 }, coat: { hem: 0.5, flare: 1.25, slit: 0.35 } }
export type Cut = { hem: number; flare: number; slit?: number }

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
  const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
  const { joints } = m.info
  const cloth = mesh()
  if (cut)
    for (let y = 1.05; y > cut.hem - 0.001; y -= 0.02)
      for (let a = cut.slit ?? 0; a < Math.PI * 2 - (cut.slit ?? 0); a += 0.12) {
        const k = 1 + (cut.flare - 1) * Math.max(0, (0.93 - y) / (0.93 - cut.hem))
        const [x, z] = [Math.sin(a) * 0.19 * k * (y > 0.95 ? 1 - 1.6 * (y - 0.95) : 1), Math.cos(a) * 0.145 * k]
        corner(cloth, x, y, z, baseBody.move(x, y, z, { skirt: 1 }))
      }
  const legs: number[] = []
  for (const s of ['L', 'R'] as const)
    for (const [p, q, r0, r1] of [
      [joints[`thigh${s}`], joints[`knee${s}`], 0.08, 0.055],
      [joints[`knee${s}`], joints[`ankle${s}`], 0.055, 0.04],
    ] as const)
      // prettier-ignore
      for (let t = 0; t <= 1; t += 0.05)
        for (let a = 0; a < 6.2; a += 0.5) legs.push(p[0] + (q[0] - p[0]) * t + Math.sin(a) * (r0 + (r1 - r0) * t), p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + Math.cos(a) * (r0 + (r1 - r0) * t))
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
