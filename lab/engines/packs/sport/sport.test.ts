import { Group, Vector3 } from 'three'
import { expect, test } from 'vitest'
import type { Person } from '../../../people/engine/assemble'
import { forHand, Holding } from '../../../people/engine/hold'
import { shapeOf } from '../../../people/engine/people'
import type { Bone } from '../../../people/bones'
import type { Built } from '../../base/thing'
import { ACTS } from '../../motion/acts'
import { mannequin } from '../../motion/figure'
import { inHand, sideOf } from '../../motion/hands'
import { Mover } from '../../motion/mover'
import { BODIES, WHO, type Who } from '../../motion/watch.check'
import { toolOf } from '../../tools/engine'

// What makes these acts true and no check of all packs sees: where the rope and the ball are, and the lines of a body.

/** Plays an act on a body, and shows every frame once it is in it: two rounds and more. */
function played(id: string, who: Who, see: (q: { u: number; at: (b: Bone, x?: number, y?: number, z?: number) => Vector3; thing: Vector3[]; f: Mover['figure'] }) => void) {
  const act = ACTS.get(id)!
  const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
  const mv = new Mover({}, 2)
  mv.meet(m)
  const what = act.holds?.[0].what
  const held = what ? forHand(toolOf(what, 3), m.info.tall) : null
  mv.has(held, what)
  const hold = held && new Holding(m as unknown as Person, held, { root: new Group() } as unknown as Built)
  mv.do(id, { left: false, at: 0 })
  const points = held ? Object.values(held.parts).flatMap((p) => Array.from({ length: p.shape.p.length / 3 }, (_, i) => new Vector3().fromArray(p.shape.p, i * 3))) : []
  for (let i = 0; i < 60 * (1.2 + act.long * 3.2); i++) {
    mv.step(m, i / 60, 1 / 60)
    if (i < 60 * Math.max(1.2, act.long)) continue
    if (hold) {
      hold.side = sideOf(mv, act.holds![0], 0)
      hold.step()
      inHand(hold, mv, what!)
    }
    m.root.updateMatrixWorld(true)
    const at = (b: Bone, x = 0, y = 0, z = 0) => (m.bones[b] as unknown as Group).localToWorld(new Vector3(x, y, z)).divideScalar(m.info.tall)
    see({ u: mv.through, at, f: mv.figure, thing: hold ? points.map((p) => hold.group.localToWorld(p.clone()).divideScalar(m.info.tall)) : [] })
  }
}
/** the middle of all its corners */
const middle = (l: Vector3[]) => l.reduce((a, p) => a.add(p), new Vector3()).divideScalar(l.length)
const from = (p: Vector3, a: Vector3, b: Vector3) => {
  const u = b.clone().sub(a)
  return p.distanceTo(a.clone().addScaledVector(u, Math.max(0, Math.min(1, p.clone().sub(a).dot(u) / u.lengthSq()))))
}

test.each(WHO)('the rope goes under both feet and over the head, and through nobody: %s', (who) => {
  let [under, over, leg, head, low] = [0, 0, 9, 9, 9]
  let was = -1
  played('skip', who, ({ at, thing, f }) => {
    // (the piece of it before or behind the feet)
    const mid = thing.filter((p) => Math.abs(p.x) < f.hipX * 1.6)
    const z = middle(mid).z
    const soles = (['L', 'R'] as const).flatMap((s) => [at(`ankle${s}`, 0, -f.ankle, -f.heel), at(`ankle${s}`, 0, -f.ankle, f.toe)])
    const y = Math.max(...mid.map((p) => p.y))
    for (const p of thing) {
      low = Math.min(low, p.y)
      for (const s of ['L', 'R'] as const) leg = Math.min(leg, from(p, at(`thigh${s}`), at(`knee${s}`)) - 0.075, from(p, at(`knee${s}`), at(`ankle${s}`)) - 0.045)
      head = Math.min(head, p.distanceTo(at('head', 0, 0.09 * f.head, 0.01)) - 0.15 * f.head)
    }
    if (y < f.legs[0][1] && z < 0 && was > 0) under += soles.every((p) => p.y > y) ? 1 : -9
    if (y > at('head').y && z > 0 && was < 0) over++
    was = z
  })
  expect(under, 'under the feet').toBeGreaterThanOrEqual(2)
  expect(over, 'over the head').toBeGreaterThanOrEqual(2)
  expect(leg, 'off the legs').toBeGreaterThan(0)
  expect(head, 'off the head').toBeGreaterThan(0)
  expect(low, 'off the ground').toBeGreaterThan(-0.005)
})

test.each(WHO)('the ball meets knee and foot, and is in nobody meanwhile: %s', (who) => {
  const near = [9, 9, 9, 9]
  let deep = 9
  let r = 0
  played('keep-up', who, ({ u, at, thing, f }) => {
    const ball = middle(thing)
    r ||= Math.max(...thing.map((p) => p.distanceTo(ball)))
    const limb = (a: Vector3, b: Vector3, by: number) => from(ball, a, b) - by * f.k * f.limb - r
    const off = (['L', 'R'] as const).map((s) => ({
      knee: limb(at(`thigh${s}`), at(`knee${s}`), 0.065),
      foot: from(ball, at(`ankle${s}`), at(`ankle${s}`, 0, -f.ankle * 0.5, f.toe * 0.8)) - 0.03 * f.k - r,
    }))
    for (const [k, q] of ACTS.get('keep-up')!.hits!.entries()) if (Math.abs(u - q) < 0.012) near[k] = Math.min(near[k], Math.abs([off[1].knee, off[0].foot, off[1].knee, off[0].knee][k]))
    for (const o of off) deep = Math.min(deep, o.knee, o.foot)
  })
  expect(Math.max(...near), near.map((v) => v.toFixed(3)).join(' ')).toBeLessThan(0.025)
  expect(deep, 'in a leg').toBeGreaterThan(-0.025)
})

test.each(WHO)('a plank is one line, a tree’s sole is by the other knee, and a curl’s elbow stays: %s', (who) => {
  let bent = 0
  let low = 9
  played('plank', who, ({ u, at }) => {
    const [a, b, c] = [at('armL').add(at('armR')), at('thighL').add(at('thighR')), at('ankleL').add(at('ankleR'))]
    if (u < 0.5) bent = Math.max(bent, b.clone().sub(a).angleTo(c.sub(b)))
    low = Math.min(low, at('elbowL').y, at('elbowR').y)
  })
  expect(bent).toBeLessThan(0.15)
  expect(low).toBeGreaterThan(0.015)
  expect(low).toBeLessThan(0.07)
  let far = 0
  played('yoga-tree', who, ({ at, f }) => {
    const sole = at('ankleR', 0, -f.ankle, f.toe * 0.4)
    far = Math.max(far, Math.abs(from(sole, at('thighL'), at('kneeL')) - 0.055 * f.k * f.limb))
  })
  expect(far).toBeLessThan(0.05)
  const elbows: Vector3[] = []
  played('curls', who, ({ at }) => elbows.push(at('elbowR').sub(at('armR'))))
  expect(Math.max(...elbows.map((p) => p.distanceTo(elbows[0])))).toBeLessThan(0.1)
})
