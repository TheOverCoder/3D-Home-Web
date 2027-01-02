import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { beforeAll, expect, test } from 'vitest'
import type { Bone } from '../../people/bones'
import { shapeOf } from '../../people/engine/people'
import { forHand } from '../../people/engine/hold'
import { usual } from '../base/rows'
import { toolOf } from '../tools/engine'
import { ACTS } from './acts'
import { readClips } from './clips'
import engine from './engine'
import { mannequin } from './figure'
import { armsIn, BODIES, SOFT, WHO as NAMES } from './watch.check'

// A body is solid: whatever anyone does, no arm goes through the trunk, a leg or the head, and no arm through a guitar.
// Measured by `armsIn` (watch.check.ts).

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
/** At the very ends of a temper: at another pace other moments of a crouch are seen, and a little more of an arm in a leg */
// (what is put down: bent to the ground with a thing before the knees)
const ENDS: Record<string, number> = { plant: 0.045, 'put-sack': 0.065, 'put-log': 0.06, 'put-stone': 0.075, 'put-crate': 0.04 }

/** nobody in particular; and the farthest a temper goes: each act by another corner of the four, each body by others */
const NATURES = ['plain', 'extreme'] as const
const corner = (n: number) => Object.fromEntries(['space', 'weight', 'time', 'flow'].map((c, k) => [c, (n >> k) & 1 ? 1 : -1]))

const WHO = NAMES.flatMap((who) => NATURES.flatMap((nature) => [0, 1].map((half) => [who, nature, half] as const)))
test.each(WHO)('no arm goes through the body, whatever they do: %s, %s, half %i', (who, nature, half) => {
  const out: string[] = []
  for (const [k, a] of [...ACTS.values()].entries()) {
    if (k % 2 !== half) continue
    const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
    const T = m.info.tall
    const mv = engine.make({ ...usual(engine.rows), age: BODIES[who].age, ...(nature === 'plain' ? {} : corner(k * 5 + NAMES.indexOf(who) * 7)), act: 'none', rest: 'stand', speed: 0 }, 3)
    mv.meet(m)
    if (a.upper && a.group === 'craft') mv.rest('chair')
    mv.do(a.id, { again: true })
    const h = a.holds?.[0]
    if (h) mv.has(forHand(toolOf(h.what, 3), T), h.what)
    let worst = 0
    let where = ''
    const see = (d: number, what: string) => {
      if (d > worst) [worst, where] = [d, `${what} at ${mv.through.toFixed(2)}`]
    }
    for (let i = 0; i < 30 * Math.min(4.5, a.long + 1); i++) {
      mv.step(m, i / 30, 1 / 30)
      if (i < 28 || i % 3) continue
      m.root!.updateMatrixWorld(true)
      armsIn(m, mv, see)
    }
    if (worst > ((nature === 'extreme' ? ENDS[a.id] : undefined) ?? SOFT)) out.push(`${a.id}: ${(worst * 100).toFixed(1)} cm, ${where}`)
  }
  expect(out).toEqual([])
})

test.each(NAMES)('a hand on the other arm lies on it, with folded arms too: %s', (who) => {
  // (it went in to its own middle, and a sleeve closed over its fingers)
  for (const id of ['fold', 'think-fold', 'hug-self', 'tap']) {
    const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
    const T = m.info.tall
    const mv = engine.make({ ...usual(engine.rows), age: BODIES[who].age, act: 'none', rest: 'stand', speed: 0 }, 3)
    mv.meet(m)
    mv.do(id, { again: true })
    const { limb, hand } = mv.body.f
    const at = (b: Bone) => (m.bones[b] as unknown as { getWorldPosition: (v: Vector3) => Vector3 }).getWorldPosition(new Vector3()).divideScalar(T)
    let worst = 0
    for (let i = 0; i < 100; i++) {
      mv.step(m, i / 30, 1 / 30)
      if (i < 28 || i % 3) continue
      m.root!.updateMatrixWorld(true)
      for (const [s, o] of [
        ['L', 'R'],
        ['R', 'L'],
      ] as const) {
        const [a, e] = [at(`arm${o}`), at(`elbow${o}`)]
        const u = e.clone().sub(a)
        for (const [k, r] of [
          [0.5, 0.016],
          [1, 0.013],
          [1.8, 0.009],
        ]) {
          const p = at(`wrist${s}`).lerp(at(`fingers${s}`), k)
          const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(u) / u.lengthSq()))
          worst = Math.max(worst, (0.044 - 0.008 * t) * limb + r * hand - p.distanceTo(a.clone().addScaledVector(u, t)))
        }
      }
    }
    expect(worst, id).toBeLessThan(0.013)
  }
})
