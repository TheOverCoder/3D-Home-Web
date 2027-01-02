import { Bone, Skeleton, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { BONES, type Bone as BoneName } from '../bones'
import { without } from '../../physics/switch'
import { cling } from './assemble'
import { MOST, Press, roomsOf } from './press'

const B = (b: BoneName) => BONES.indexOf(b)
/** a corner that goes with these bones, by so much */
const corners = (...l: [BoneName, number][][]) => {
  const [BI, BW] = [new Uint8Array(l.length * 4), new Uint8Array(l.length * 4)]
  for (const [v, on] of l.entries()) for (const [k, [b, w]] of on.entries()) [BI[v * 4 + k], BW[v * 4 + k]] = [B(b), w]
  return [BI, BW] as const
}

it('cloth gives on an arm and on the trunk as far as the room under it, and not where the two meet or on a leg', () => {
  const [BI, BW] = corners([['armL', 255]], [['wristR', 255]], [['chest', 200], ['spine', 55]], [['armL', 128], ['chest', 127]], [['kneeL', 255]], [['elbowL', 255]]) // prettier-ignore
  const own = roomsOf([0, 1, 2, 3, 4, 5], (v) => (v === 5 ? 0 : 0.03), BI, BW)
  expect([0, 1, 2, 3, 4, 5].map((v) => own[v * 4 + 1])).toEqual([1, 2, 3, 0, 0, 0])
  expect((own[0] / 255) * MOST).toBeCloseTo(0.03, 3)
})

it('knows where the hands are, and no arm presses without the law of touch', () => {
  const at: Partial<Record<BoneName, number[]>> = {
    elbowL: [0.3, 1.1, 0],
    wristL: [0.1, 1.1, 0.2],
    fingersL: [0.02, 1.1, 0.22],
    elbowR: [-0.3, 1.1, 0],
    wristR: [-0.3, 0.85, 0],
    fingersR: [-0.3, 0.76, 0],
  }
  const bones = BONES.map((b) => {
    const m = new Bone()
    m.matrixWorld.setPosition(new Vector3(...(at[b] ?? [0, 1, 0])))
    return m
  })
  const s = new Skeleton(bones)
  const joints = Object.fromEntries(BONES.map((b) => [b, at[b] ?? [0, 1, 0]])) as Record<BoneName, number[]>
  const [BI, BW] = corners([['chest', 255]])
  const own = roomsOf([0], () => 0.02, BI, BW)
  const p = new Press(own, joints, BI, 40)
  expect(own[2]).toBe(40)
  p.step(s)
  const g = p.bones[1].matrixWorld.elements // (the left palm, from the wrist to the fingers)
  for (const [k, v] of [0.1, 1.1, 0.2].entries()) expect(g[k]).toBeCloseTo(v, 6)
  for (const [k, v] of [0.02, 1.1, 0.22].entries()) expect(g[4 + k]).toBeCloseTo(v, 6)
  expect(g[3]).toBeGreaterThan(0.005)
  expect(g[3]).toBeLessThan(0.03)
  without(['contact'], () => p.step(s))
  expect(p.bones.slice(0, 6).every((b) => b.matrixWorld.elements[3] === 0)).toBe(true)
})

it('a shirt that stands out through a waistcoat is pressed in under it, and moves with it; beside it, it stays', () => {
  // (a flat piece of the one at z = 0, 20 cm wide; three corners of the other: out through it, close under it, beside it)
  const P = new Float32Array([-0.1, -0.1, 0, 0.1, -0.1, 0, 0.1, 0.1, 0, -0.1, 0.1, 0, 0.02, 0.01, 0.012, 0.09, 0.09, -0.01, 0.14, 0, 0.012])
  const N = new Float32Array(Array.from({ length: 7 }, () => [0, 0, 1]).flat())
  const [BI, BW] = corners([['chest', 255]], [['chest', 255]], [['chest', 255]], [['chest', 255]], [['armL', 255]], [['armL', 255]], [['armL', 255]])
  cling(P, N, BI, BW, [[4, 15], [5, 1], [6, 15]], [0, 1, 2, 0, 2, 3]) // prettier-ignore
  expect(P[4 * 3 + 2]).toBeLessThan(-0.004)
  expect(P[5 * 3 + 2]).toBeCloseTo(-0.01, 5)
  expect(P[6 * 3 + 2]).toBeCloseTo(0.012, 5)
  expect([BI[5 * 4], BW[5 * 4], BI[6 * 4]]).toEqual([B('chest'), 255, B('armL')])
})
