import { expect, test } from 'vitest'
import { faults, LIMIT, oversOf } from '../packs/look.check'
import { shapeOf } from '../../people/engine/people'
import { act, type Act } from './act'
import { B, mannequin } from './figure'
import { Mover } from './mover'
import { memberOf, thingOf } from './needs'
import { atBasin, joined, toMouth, unsteady, watching } from './pieces'
import { offGaze, offRim } from './touch'
import { BODIES, WHO } from './watch.check'

// The parts many acts are made of do on four bodies what they say: a thing at the lips, hands at the edge, eyes on the
// screen, feet that stay. Each act here is nothing but its piece.

const R = { upper: { arms: 'R', back: 0.6 } } as const
const has = (what: string) => ({ ...R, holds: [{ what, hand: 'R' as const }] })
// prettier-ignore
const ACTS: Act[] = [
  act('x-cup', 'x', 'home', 4, { ...has('cup'), ...toMouth({ at: [0.3, 0.55], how: 'cup' }) }),
  act('x-gulp', 'x', 'home', 4, { ...has('cup'), ...toMouth({ at: [0.3, 0.55], how: 'cup', tips: 1.15 }) }),
  act('x-bite', 'x', 'home', 4, { ...has('apple'), ...toMouth({ at: [0.3, 0.36], how: 'bite' }) }),
  act('x-twice', 'x', 'home', 7, { ...has('bread'), ...joined(toMouth({ at: [0.2, 0.25], how: 'bite', way: 0.12 }), toMouth({ at: [0.6, 0.65], how: 'bite', way: 0.12 }), { keys: [[0.45, { ny: 0.3 }]] }) }),
  act('x-basin', 'x', 'home', 3, atBasin()),
  act('x-tv', 'x', 'sit', 6, joined({ rest: 'chair', needs: { fam: 'tv', at: 'stand', far: 2.2 }, base: { L: ['thigh', 0, 0.6, 0.02], R: ['thigh', 0, 0.6, 0.02], bx: -0.2 } }, watching())),
  act('x-tv-bent', 'x', 'sit', 6, joined({ rest: 'chair', base: { L: ['thigh', 0, 0.8, 0.02], R: ['thigh', 0, 0.8, 0.02], bx: 0.4 }, play: (p, c) => { p.by += 0.25 * Math.sin(c.u * 6.283) } }, watching())),
  act('x-tipsy', 'x', 'stand', 5, unsteady()),
  act('x-very', 'x', 'stand', 5, unsteady(1.6)),
  act('x-over', 'x', 'stand', 5, { upper: { arms: 'none', back: 1 }, ...unsteady() }),
]
test.each(WHO)('every piece does what it says: %s', (who) => {
  expect(ACTS.flatMap((a) => oversOf(a).flatMap((over) => faults(a, who, over)))).toEqual([])
})

const run = (a: Act, who: (typeof WHO)[number], set: (mv: Mover) => void, each: (mv: Mover, m: ReturnType<typeof mannequin>) => void) => {
  const m = mannequin(shapeOf(BODIES[who]), 0.12, {})
  const mv = new Mover({}, 2)
  mv.meet(m)
  set(mv)
  mv.join(a, a.long)
  for (let i = 0; i < a.long * 30; i++) {
    mv.step(m, i / 30, 1 / 30)
    m.root!.updateMatrixWorld(true)
    if (i > 30) each(mv, m)
  }
}
const of = (id: string) => ACTS.find((a) => a.id === id)!
test.each(WHO)('hands go to the edge there is, a low one and a high one: %s', (who) => {
  const basin = thingOf(memberOf('sink', 'basin'))
  for (const rim of [0.7, Math.max(...basin.solids!.map((q) => q.at[1] + q.half[1])), 0.95]) {
    let far = 0
    run(of('x-basin'), who, (mv) => mv.before(rim), (mv) => (far = Math.max(far, offRim(mv, rim)))) // prettier-ignore
    expect(far, `${rim}`).toBeLessThan(0.07)
    expect(far, `${rim}`).toBeGreaterThan(0.01)
  }
})
test.each(WHO)('the eyes stay on a screen that stands aside, and look about where nothing is watched: %s', (who) => {
  const tv = [1.1, 0.85, 2.2] as const
  let [far, off] = [0, 0]
  run(of('x-tv'), who, (mv) => mv.look([...tv]), (mv, m) => (far = Math.max(far, offGaze(mv, m, tv)))) // prettier-ignore
  expect(far).toBeLessThan(LIMIT.gaze)
  run({ ...of('x-tv'), watches: undefined }, who, () => {}, (mv, m) => (off = Math.max(off, offGaze(mv, m, tv)))) // prettier-ignore
  expect(off).toBeGreaterThan(LIMIT.gaze)
})
test.each(WHO)('one who is unsteady is seen to be: %s', (who) => {
  const x: number[] = []
  run(of('x-tipsy'), who, () => {}, (mv) => x.push(mv.body.p[B.head * 3])) // prettier-ignore
  expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(0.04)
})
