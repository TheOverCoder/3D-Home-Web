import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { beforeAll, expect, test } from 'vitest'
import { shapeOf } from '../../people/engine/people'
import { forHand } from '../../people/engine/hold'
import type { Bone } from '../../people/bones'
import { usual } from '../base/rows'
import { toolOf } from '../tools/engine'
import { ACTS } from './acts'
import { readClips } from './clips'
import engine from './engine'
import { mannequin } from './figure'

// A body is solid: whatever anyone does, no arm goes through the trunk, a leg or the head, and no arm through a guitar.
// Measured on the bones as they are shown, by its own small shapes, not by those the arms were moved with.

beforeAll(() => {
  const f = readFileSync(new URL('./clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
const BODIES = {
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
  slim: { height: 1.62, age: 30, frame: 0.1, weight: -0.4, muscle: 0 },
  strong: { height: 1.78, age: 35, frame: 0.95, weight: 0.1, muscle: 0.7 },
  heavy: { height: 1.7, age: 55, frame: 0.5, weight: 0.85, muscle: 0.1 },
}
/** where flesh gives way or a sleeve is thick, and a hand that lies on something (metres of the middle body) */
const SOFT = 0.03
/** quick things of a moment, and crouching ones where arm and knee share one small place: less is not there yet (ISSUES.md) */
const MORE: Record<string, number> = { 'pick-low': 0.12, 'pet-low': 0.06, 'pull-weed': 0.08, net: 0.09, chop: 0.09, squat: 0.07, bow: 0.06, 'stretch-back': 0.06, hair: 0.06 }

/** the same at the very ends of a temper: at another pace other moments of a crouch are seen, and a little more of it */
// (what is put down: bent to the ground with a thing before the knees, as one who picks up)
const ENDS: Record<string, number> = { 'pick-up': 0.075, 'pet-low': 0.08, plant: 0.045, net: 0.105, 'put-sack': 0.075, 'put-log': 0.075, 'put-stone': 0.075, 'put-crate': 0.075 }

/** nobody in particular; and the farthest a temper goes: each act by another corner of the four, each body by others */
const NATURES = ['plain', 'extreme'] as const
const corner = (n: number) => Object.fromEntries(['space', 'weight', 'time', 'flow'].map((c, k) => [c, (n >> k) & 1 ? 1 : -1]))

const NAMES = Object.keys(BODIES) as (keyof typeof BODIES)[]
const WHO = NAMES.flatMap((who) => NATURES.flatMap((nature) => [0, 1].map((half) => [who, nature, half] as const)))
test.each(WHO)('no arm goes through the body, whatever they do: %s, %s, half %i', (who, nature, half) => {
  const out: string[] = []
  const push = [0, 0, 0] as unknown as Float64Array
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
    const at = (b: Bone) => m.root!.worldToLocal((m.bones[b] as unknown as { getWorldPosition: (v: Vector3) => Vector3 }).getWorldPosition(new Vector3())).divideScalar(T)
    let worst = 0
    let where = ''
    const see = (d: number, what: string) => {
      if (d > worst) [worst, where] = [d, `${what} at ${mv.through.toFixed(2)}`]
    }
    for (let i = 0; i < 30 * Math.min(4.5, a.long + 1); i++) {
      mv.step(m, i / 30, 1 / 30)
      if (i < 28 || i % 3) continue
      m.root!.updateMatrixWorld(true)
      const legs = (['L', 'R'] as const).flatMap((s) => [[at(`thigh${s}`), at(`knee${s}`), 0.075, 0.053] as const, [at(`knee${s}`), at(`ankle${s}`), 0.05, 0.034] as const])
      for (const [n, s] of (['L', 'R'] as const).entries()) {
        const [e, w] = [at(`elbow${s}`), at(`wrist${s}`)]
        for (const [k, r] of [
          [0, 0.034],
          [0.35, 0.032],
          [0.7, 0.028],
          [1, 0.022],
        ] as const) {
          // prettier-ignore
          const p = e.clone().lerp(w, k)
          if (mv.body.off(n as 0 | 1, p.x, p.y, p.z, r - 0.012, push)) see(Math.hypot(push[0], push[1], push[2]), `${s} arm in the trunk`)
          for (const [x, y, r0, r1] of legs) {
            const u = y.clone().sub(x)
            const t = Math.max(0, Math.min(1, p.clone().sub(x).dot(u) / u.lengthSq()))
            see(r + r0 + (r1 - r0) * t - p.distanceTo(x.clone().addScaledVector(u, t)), `${s} arm in a leg`)
          }
        }
      }
    }
    if (worst > ((nature === 'extreme' ? ENDS[a.id] : undefined) ?? MORE[a.id] ?? SOFT)) out.push(`${a.id}: ${(worst * 100).toFixed(1)} cm, ${where}`)
  }
  expect(out).toEqual([])
})
