import { Bone, Matrix4, Skeleton, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { headOf, roundOf } from '../../physics/doll'
import { BONES } from '../bones'
import { CUTS } from './cuts'
import { grow } from './grow'
import { jointsOf, MIDDLE } from './shape'
import { Hairs } from './strands'

// What is drawn between the hairs that are reckoned (strands.ts): it lies on the body as they do.
const joints = jointsOf(MIDDLE)
it.each(['long', 'straight', 'long-curls'])('%s: after she went aside and stopped, the hairs between the reckoned ones lie on her too', (id) => {
  const h = new Hairs(grow(CUTS[id], roundOf(joints), headOf(joints), 1, 7))
  const s = new Skeleton(BONES.map(() => new Bone()))
  s.boneInverses = BONES.map(() => new Matrix4())
  for (let t = 0; t < 1.5; t += 1 / 60) {
    for (const b of s.bones) b.matrixWorld.makeTranslation(0.5 * Math.sin(Math.min(1, t / 0.5) * (Math.PI / 2)), 0, 0)
    h.step(s, 1 / 60, new Vector3())
  }
  const { k: K, under, fine, look } = h.grown
  let [all, deep] = [0, 0]
  for (let i = 0; i < under + fine; i++)
    for (let k = Math.ceil(0.15 * K); k < K * Math.min(1, look[i * 4 + 3]); k++) {
      all++
      if (h.deep(h.point(i, k)) > 0.002) deep++
    }
  expect(deep / all).toBeLessThan(0.02)
})
