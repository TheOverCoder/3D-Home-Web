import { readFileSync } from 'node:fs'
import { Bone, Skeleton } from 'three'
import { beforeAll, expect, test } from 'vitest'
import { baseBody } from '../../people/engine/shape'
import { BONES } from '../../people/bones'
import { Cage } from '../../people/engine/cage'
import { Cuffs } from '../../people/engine/cuff'
import { shapeOf } from '../../people/engine/people'
import { usual } from '../base/rows'
import { readClips } from './clips'
import engine from './engine'
import { mannequin } from './figure'
import type { Rest } from './act'

// Cloth has a weight, and lies on what is under it: whatever its length and whoever wears it, at rest and on the way it is
// as long as it was cut, outside the legs, over the ground. With the knees wide apart (on the ground, squatting, on one
// knee) a skirt is too narrow for them: a real one rides up, this one gives, and how far it may is held here.
const GIVES = (rest: Rest, when: string) => (when !== 'up again' && (rest === 'floor' || rest === 'squat' || rest === 'kneel') ? 3.2 : 1.45)

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
const CUT = { short: { hem: 0.66, flare: 1.35 }, knee: { hem: 0.47, flare: 1.4 }, long: { hem: 0.2, flare: 1.5 }, coat: { hem: 0.5, flare: 1.25, slit: 0.35 } }
type Cut = { hem: number; flare: number; slit?: number }
const dressed = (who: keyof typeof BODIES, cut: Cut) => {
  const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
  const { joints } = m.info
  const [at, P, BI, BW]: number[][] = [[], [], [], []]
  for (let y = 1.05; y > cut.hem - 0.001; y -= 0.02)
    for (let a = cut.slit ?? 0; a < Math.PI * 2 - (cut.slit ?? 0); a += 0.12) {
      const k = 1 + (cut.flare - 1) * Math.max(0, (0.93 - y) / (0.93 - cut.hem))
      const [x, z] = [Math.sin(a) * 0.19 * k * (y > 0.95 ? 1 - 1.6 * (y - 0.95) : 1), Math.cos(a) * 0.145 * k]
      at.push(P.length / 3)
      P.push(x, y, z)
      const w = baseBody.move(x, y, z, { skirt: 1 })
      for (let t = 0; t < 4; t++) {
        BI.push(w[t]?.[0] ?? 0)
        BW.push(Math.round((w[t]?.[1] ?? 0) * 255))
      }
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
  const h = { at, legs, P: Float32Array.from(P), BI: Uint8Array.from(BI), BW: Uint8Array.from(BW), joints }
  const cage = Cage.of(h, BONES.length)!
  // (an arm gives way to the cloth it lies on, as `Sway` has it)
  m.sway = { on: null, gives: cage.off }
  m.root!.updateMatrixWorld(true)
  const own = BONES.map((b) => m.bones[b] as unknown as Bone)
  // (the bones as they stand in `joints`, whatever pose they were made in)
  const s = new Skeleton(own)
  s.boneInverses.forEach((e, k) => e.makeTranslation(...(joints[BONES[k]].map((v) => -v) as [number, number, number])))
  return { m, cage, s, h }
}
const RESTS: Rest[] = ['stand', 'chair', 'floor', 'kneel', 'squat', 'lie']

test.each(Object.keys(CUT) as (keyof typeof CUT)[])('it falls and lies, and is as long as it was cut: %s', (cut) => {
  const out: string[] = []
  for (const who of Object.keys(BODIES) as (keyof typeof BODIES)[])
    for (const rest of RESTS) {
      const { m, cage, s } = dressed(who, CUT[cut])
      const mv = engine.make({ ...usual(engine.rows), age: BODIES[who].age, act: 'none', rest, speed: 0 }, 3)
      mv.meet(m)
      mv.rest(rest)
      const see = (when: string) => {
        const { long, deep } = cage.look()
        const low = Math.min(...Array.from({ length: cage.x.length / 3 }, (_, i) => cage.x[i * 3 + 1]))
        const all = `${who} ${rest} ${when}: ${long.toFixed(2)} long, ${(deep * 1000).toFixed(0)} mm in, lowest ${low.toFixed(3)}`
        if (!(long < GIVES(rest, when)) || !(deep < 0.055) || !(low > -0.05) || cage.bones.some((b) => b.matrixWorld.elements.some((e) => !Number.isFinite(e)))) out.push(all)
      }
      const go = (n: number, t0: number) => {
        for (let i = 0; i < n; i++) {
          mv.step(m, t0 + i / 60, 1 / 60)
          cage.on = rest === 'chair' || rest === 'lie' ? rest : null
          m.root!.updateMatrixWorld(true)
          cage.step(s, 1 / 60)
        }
      }
      go(1, 0)
      see('at once')
      const first = cage.x.slice()
      go(90, 0.02)
      see('after a while')
      if (rest === 'stand') {
        // (upright it hangs as it was sculpted, but for where an arm hangs against it: a wide one is pushed in by as much)
        const off = Math.max(...Array.from(cage.x, (v, i) => Math.abs(v - first[i])))
        if (off > 0.065) out.push(`${who} hangs ${off.toFixed(3)} from where it hung`)
        mv.go(1.3)
        go(90, 2)
        see('walking')
        mv.go(4)
        go(90, 4)
        see('running')
      } else {
        mv.rest('stand')
        go(150, 2)
        see('up again')
      }
    }
  expect(out).toEqual([])
})

test('a wide trouser leg lies on a raised thigh, and stands clear of an upright one', () => {
  const m = mannequin(shapeOf(BODIES.slim), 0.12, {})
  const { joints } = m.info
  const [a, b] = [joints.thighL, joints.kneeL]
  const tube = (r: number) => {
    const out: number[] = []
    for (let t = 0; t <= 0.9; t += 0.03) for (let k = 0; k < 6.28; k += 0.2) out.push(a[0] + (b[0] - a[0]) * t + Math.sin(k) * r, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + Math.cos(k) * r)
    return out
  }
  const P = Float32Array.from(tube(0.09))
  const n = P.length / 3
  const [BI, BW] = [new Uint8Array(n * 4), new Uint8Array(n * 4)]
  for (let v = 0; v < n; v++) [BI[v * 4], BW[v * 4]] = [BONES.indexOf('thighL'), 255]
  const share = new Uint8Array(n * 4)
  const cuffs = new Cuffs([{ of: 'legs', at: Array.from({ length: n }, (_, v) => v) }], tube(0.06), joints, P, BI, BW, share, 40)
  expect(cuffs.bones.length).toBe(1)
  expect(Math.max(...share.filter((_, k) => k % 4 === 0))).toBeGreaterThan(200)
  const s = new Skeleton(BONES.map((k) => m.bones[k] as unknown as Bone))
  const bone = m.bones.thighL as unknown as Bone
  s.boneInverses.forEach((e, k) => e.makeTranslation(...(joints[BONES[k]].map((v) => -v) as [number, number, number])))
  const at = (turn: number) => {
    bone.rotation.set(turn, 0, 0)
    m.root!.updateMatrixWorld(true)
    cuffs.reset()
    cuffs.step(s, 1 / 60)
    return cuffs.bones[0].matrixWorld.elements.slice(12, 15)
  }
  const [up, level] = [at(0), at(-Math.PI / 2)]
  expect(Math.hypot(...up)).toBeLessThan(0.006)
  // (the room there is: 3 cm, less what is left between cloth and skin)
  expect(level[1]).toBeLessThan(-0.022)
  expect(level[1]).toBeGreaterThan(-0.031)
  // and on the way it is late, never more than there is room
  bone.rotation.set(0, 0, 0)
  for (let k = 0; k < 40; k++) {
    bone.rotation.x = -k * 0.04
    m.root!.updateMatrixWorld(true)
    cuffs.step(s, 1 / 60)
    expect(Math.hypot(...cuffs.bones[0].matrixWorld.elements.slice(12, 15))).toBeLessThan(0.031)
  }
})

test('seated, no point of it jumps at the edge of the seat', () => {
  const out: string[] = []
  for (const who of Object.keys(BODIES) as (keyof typeof BODIES)[])
    for (const cut of ['knee', 'long'] as const) {
      const { m, cage, s } = dressed(who, CUT[cut])
      const mv = engine.make({ ...usual(engine.rows), age: BODIES[who].age, act: 'none', rest: 'chair', speed: 0 }, 3)
      mv.meet(m)
      mv.rest('chair')
      cage.on = 'chair'
      let [jumps, was] = [0, cage.x.slice()]
      for (let i = 0; i < 180; i++) {
        mv.step(m, i / 60, 1 / 60)
        m.root!.updateMatrixWorld(true)
        // (never let it fall asleep: what shivers is seen only awake)
        ;(cage as unknown as { still: number }).still = 0
        cage.step(s, 1 / 60)
        if (i > 90 && cage.x.some((v, k) => Math.abs(v - was[k]) > 0.01)) jumps++
        was = cage.x.slice()
      }
      if (jumps) out.push(`${who} ${cut}: ${jumps} of 89`)
    }
  expect(out).toEqual([])
})
