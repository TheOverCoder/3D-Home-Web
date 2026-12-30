import { expect, test } from 'vitest'
import { Vector3 } from 'three'
import { CHARACTERS, type Character } from '../../../src/life/temper'
import { shapeOf } from '../../people/engine/people'
import { usual } from '../base/rows'
import { LOOKS } from '../life/look'
import { ACTS } from './acts'
import engine, { actOf, charactersAt, readWays, waysFor, waysIn } from './engine'
import { mannequin } from './figure'
import { ALSO, SUIT } from './ways'

// Who someone is, seen in what they do: the same act with the same thing in the hand, by two who are nothing alike.

const BODY = { height: 1.72, age: 30, frame: 0.5, weight: 0, muscle: 0 }
/** One act by a whole character (in the usual way of it): how long a round takes, and how far the hand comes in it. */
function done(act: string, is?: Character) {
  const m = mannequin(shapeOf(BODY), 0.12, {})
  const mv = engine.make({ ...usual(engine.rows), ...(is ? waysIn({ temper: is }) : {}), age: 30, act, rest: 'stand', speed: 0 }, 3)
  const at = new Vector3()
  const [lo, hi] = [new Vector3(9, 9, 9), new Vector3(-9, -9, -9)]
  let [was, rounds] = [0, 0]
  for (let i = 0; i < 30 * 9; i++) {
    mv.step(m, i / 30, 1 / 30)
    if (i < 45) continue
    m.root!.updateMatrixWorld(true)
    m.root!.worldToLocal((m.bones.wristR as unknown as { getWorldPosition: (v: Vector3) => Vector3 }).getWorldPosition(at))
    lo.min(at)
    hi.max(at)
    if (mv.through < was - 0.5) rounds++
    was = mv.through
  }
  return { size: hi.sub(lo).length(), rounds }
}

test.each(['sweep', 'water', 'wave', 'hammer'])('%s: the fighter is quick and short, the romantic slow and wide', (act) => {
  const [f, r] = [done(act, 'fighter'), done(act, 'romantic')]
  expect(f.rounds).toBeGreaterThan(r.rounds * 1.3)
  expect(r.size).toBeGreaterThan(f.size * 1.2)
})
test('each does a thing in the way that suits them, with the same grip', () => {
  const share = (id: string, is: Character, own: string) => Array.from({ length: 300 }, (_, k) => actOf(id, { seed: k + 1, temper: is })).filter((a) => a === own).length / 300
  expect(share('water', 'romantic', 'water-high')).toBeGreaterThan(0.7)
  expect(share('water', 'fighter', 'water-short')).toBeGreaterThan(0.7)
  expect(share('sweep', 'romantic', 'sweep-wide')).toBeGreaterThan(0.7)
  expect(share('hammer', 'careful', 'hammer-tap')).toBeGreaterThan(0.7)
  expect(Object.keys(SUIT).filter((a) => !Object.values(ALSO).flat().includes(a))).toEqual([])
  for (const id of ['water', 'sweep', 'hammer', 'drink', 'flower']) for (const a of ALSO[id]) expect(ACTS.get(a)!.holds?.[0].what, a).toBe(ACTS.get(id)!.holds![0].what)
})
test('a character picked by hand gives ways of its own, for its age, and is kept as it is', () => {
  for (const is of Object.keys(CHARACTERS) as Character[]) {
    const w = waysFor(5, { age: 40 }, is)
    expect(w.temper).toBe(is)
    expect(waysFor(5, { age: 40 }, is)).toEqual(w)
    expect(readWays(JSON.parse(JSON.stringify(w)))).toEqual(w)
  }
  const ids = (age: number) => charactersAt(age).map(([id]) => id)
  expect(ids(9)).not.toContain('romantic')
  expect(ids(9)).toContain('playful')
  for (let s = 0; s < 400; s++) expect([undefined, ...ids(9)]).toContain(waysFor(s, { age: 9 }).temper)
  expect(readWays({ temper: [3, 0, -7, 0.5] })).toEqual({ temper: [1, 0, -1, 0.5] })
  expect(readWays({ temper: 'constructor' })).toBeUndefined()
})
test('the five are who their traits make them', () => {
  const four = Object.values(LOOKS).map((w) => w.moves!.temper as readonly number[])
  for (const [i, t] of four.entries()) {
    expect(Math.hypot(...t)).toBeGreaterThan(0.4)
    for (const o of four.slice(i + 1)) expect(Math.hypot(...t.map((v, k) => v - o[k]))).toBeGreaterThan(0.3)
  }
})
