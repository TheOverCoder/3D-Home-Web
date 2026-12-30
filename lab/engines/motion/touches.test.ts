import { Quaternion, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { shapeOf } from '../../people/engine/people'
import { ACTS } from './acts'
import { mannequin, type Mannequin } from './figure'
import { Mover } from './mover'
import { pair } from './pair'
import { ALL as ROWS } from '../life/events'
import { TOUCHES, type Touch, type TouchName } from './touches'
import { armsIn } from './watch.check'

// Two bodies that touch, measured on eight pairs who are nothing alike: hands meet, no head is in the other one's head or
// trunk, no foot on a foot, elbows stay on the table, and lips and foreheads really come together.

const SKIRT = { bottom: { id: 'skirt-long' } }
const BODIES = {
  short: { height: 1.55, age: 28, frame: 0.05, weight: -0.3, muscle: 0 },
  tall: { height: 1.9, age: 34, frame: 0.95, weight: 0.05, muscle: 0.5 },
  slim: { height: 1.7, age: 24, frame: 0.2, weight: -0.5, muscle: 0 },
  heavy: { height: 1.74, age: 50, frame: 0.7, weight: 0.85, muscle: 0.1 },
  long: { height: 1.66, age: 31, frame: 0.05, weight: 0.1, muscle: 0, parts: SKIRT },
  child: { height: 1.2, age: 8, frame: 0.4, weight: 0, muscle: 0 },
} as const
type Who = keyof typeof BODIES
const PAIRS: [Who, Who][] = [['short', 'tall'], ['tall', 'short'], ['slim', 'heavy'], ['heavy', 'heavy'], ['tall', 'long'], ['short', 'long'], ['child', 'tall'], ['child', 'child']] // prettier-ignore
/** the skull, about the head's joint (own metres): as ./touch.ts has it */
const [SKULL, MID] = [new Vector3(0.1, 0.15, 0.118), new Vector3(0, 0.095, 0.018)]
type One = { person: Mannequin; mover: Mover }
const one = (who: Who, k: number): One => {
  const { parts, ...figure } = { parts: {}, ...BODIES[who] }
  return { person: mannequin(shapeOf(figure), 0.12, parts), mover: new Mover({}, k) }
}
const bone = (o: One, b: string) => (o.person.bones as unknown as Record<string, { getWorldPosition: (v: Vector3) => Vector3; localToWorld: (v: Vector3) => Vector3; getWorldQuaternion: (q: Quaternion) => Quaternion; worldToLocal: (v: Vector3) => Vector3 }>)[b] // prettier-ignore
/** How deep one's skull is in the other one's: along the line between their middles (metres; under 0: air). */
function heads(a: One, b: One) {
  const mid = (o: One) => bone(o, 'head').localToWorld(MID.clone().multiplyScalar(o.mover.figure.head))
  const [p, q] = [mid(a), mid(b)]
  const way = q.clone().sub(p)
  const reach = (o: One, d: Vector3) => {
    const v = d.clone().applyQuaternion(bone(o, 'head').getWorldQuaternion(new Quaternion()).invert()).divide(SKULL)
    return (o.mover.figure.head * o.mover.figure.tall) / v.length()
  }
  const d = way.clone().normalize()
  return reach(a, d) + reach(b, d) - way.length()
}
/** How deep a face (its nose and brow) is in the other one's trunk. */
function faceIn(a: One, b: One) {
  let most = 0
  for (const at of [
    [0, 0.09, 0.13],
    [0, 0.05, 0.1],
    [0, 0.14, 0.12],
  ]) {
    // prettier-ignore
    const p = b.person.root!.worldToLocal(bone(a, 'head').localToWorld(new Vector3(...at).multiplyScalar(a.mover.figure.head))).divideScalar(b.mover.figure.tall)
    const push = [0, 0, 0] as unknown as Float64Array
    if (p.y < b.mover.figure.shoulder && b.mover.body.off(0, p.x, p.y, p.z, -0.02, push)) most = Math.max(most, Math.hypot(push[0], push[1], push[2]))
  }
  return most
}
/** How much air there is between one's shoes and the other's, as they stand on the ground (metres; under 0: a foot on a foot).
 *  A sole is as wide as a hand is in its middle and round at its ends. */
function feet(a: One, b: One) {
  const line = (o: One, s: 'L' | 'R') => {
    const { ankle, heel, toe, tall } = o.mover.figure
    const at = (z: number) => bone(o, `ankle${s}`).localToWorld(new Vector3(0, -ankle, z))
    return Array.from({ length: 9 }, (_, k) => ({ at: at(-heel + ((heel + toe) * k) / 8), wide: 0.04 * tall * Math.sqrt(1 - ((k - 4) / 4.2) ** 2) }))
  }
  const [mine, theirs] = [a, b].map((o) => [...line(o, 'L'), ...line(o, 'R')])
  return Math.min(...mine.flatMap((x) => theirs.map((y) => Math.hypot(x.at.x - y.at.x, x.at.z - y.at.z) - x.wide - y.wide)))
}
const may = (t: Touch, who: Who) => Math.max(t.from ?? 0, ...t.acts.map((id) => ACTS.get(id)!.from ?? 0)) <= BODIES[who].age

function played(what: TouchName, x: Who, y: Who, side: 1 | -1 = 1) {
  const row: Touch = TOUCHES[what]
  const [a, b] = [one(x, 1), one(y, 2)]
  const two = pair(a, b, what, { x: 0, z: 0, yaw: 0 }, 0.1, { side, ages: [BODIES[x].age, BODIES[y].age] })
  if (row.seat) for (const o of [a, b]) o.mover.rest('chair', 0.44)
  if (row.walks) a.mover.go(0.9)
  const w: Record<string, number> = { hand: 0, head: -1, face: 0, foot: 1, arm: 0, met: 0, elbow: 0, lips: 1, brow: 1 }
  const long = two.long
  for (let i = 0; i < 60 * (long + 1.2) && !two.done; i++) {
    const t = i / 60
    two.step(t, 1 / 60)
    if (two.done) break
    for (const o of [a, b]) {
      const { x, y, z, yaw } = o.mover.place
      o.person.root!.position.set(x, y, z)
      o.person.root!.rotation.y = yaw
      o.person.root!.updateMatrixWorld(true)
    }
    if (t < 1.2 || i % 3) continue
    const u = (t % long) / long
    for (const o of [a, b]) {
      for (const s of [0, 1] as const) {
        const h = o.mover.meets[s]
        if (!h || h.w < 0.995) continue
        w.met++
        const p = o.mover.body.palm
        const at = o.person.root!.localToWorld(new Vector3(p[s * 3], p[s * 3 + 1], p[s * 3 + 2]).multiplyScalar(o.mover.figure.tall))
        const far = at.distanceTo(new Vector3(...h.at))
        if (far > w.hand) [w.hand, w.handAt] = [far, u]
      }
      armsIn(o.person, o.mover, (deep) => (w.arm = Math.max(w.arm, deep)))
    }
    const h = heads(a, b)
    if (h > w.head) [w.head, w.headAt] = [h, u]
    w.face = Math.max(w.face, faceIn(a, b), faceIn(b, a))
    if (!row.seat) w.foot = Math.min(w.foot, feet(a, b))
    if (what === 'arm-wrestle' && u > 0.16 && u < 0.88)
      for (const i of [0, 1] as const)
        w.elbow = Math.max(
          w.elbow,
          bone([a, b][i], 'elbowR')
            .getWorldPosition(new Vector3())
            .distanceTo(new Vector3(...two.elbows[i])),
        )
    const on = (o: One, p: number[]) => bone(o, 'head').localToWorld(new Vector3(...p))
    if (what === 'couple-kiss') {
      if (u > 0.37 && u < 0.46) w.lips = Math.min(w.lips, on(a, a.mover.figure.lips).distanceTo(on(b, b.mover.figure.lips)))
      if (u > 0.66 && u < 0.88) w.brow = Math.min(w.brow, on(a, [0, 0.135, 0.132].map((v) => v * a.mover.figure.head)).distanceTo(on(b, [0, 0.135, 0.132].map((v) => v * b.mover.figure.head)))) // prettier-ignore
    }
  }
  return w
}
/** the worst that is let through, in metres (an elbow: where a hand is pinned down or comes up again) */
const MOST = { hand: 0.045, head: 0.03, face: 0.01, arm: 0.05, elbow: 0.09 }
test.each(Object.keys(TOUCHES) as TouchName[])('two who touch, whatever their sizes: %s', { timeout: 240_000 }, (what) => {
  const row: Touch = TOUCHES[what]
  const out: string[] = []
  let pairs = 0
  for (const [k, [x, y]] of PAIRS.entries()) {
    if (!may(row, x) || !may(row, y)) continue
    pairs++
    // (side by side, now and then the other one is at the right)
    const w = played(what, x, y, k % 3 === 1 ? -1 : 1)
    const say = (v: string) => out.push(`${x} and ${y}: ${v}`)
    for (const [id, most] of Object.entries(MOST)) if (w[id] > most) say(`${id} ${(w[id] * 100).toFixed(1)} cm, at ${(w[`${id}At`] ?? 0).toFixed(2)}`)
    if (w.met < 8) say(`met ${w.met} times`)
    if (w.foot < -0.01) say(`a foot ${(w.foot * -100).toFixed(1)} cm on a foot`)
    if (what === 'couple-kiss' && !(w.lips < 0.025 && w.brow < 0.025)) say(`lips ${w.lips.toFixed(3)}, foreheads ${w.brow.toFixed(3)} apart`)
  }
  expect(pairs).toBeGreaterThanOrEqual(6)
  expect(out).toEqual([])
})

test('one remote, and only for one of them at a time; what is for the grown is for them alone', () => {
  const at = (id: string, u: number) => (ACTS.get(id)!.holds ?? []).some((h) => h.what === 'remote' && u >= (h.from ?? 0) && u < (h.to ?? 1.01))
  for (let u = 0; u < 1; u += 0.01) expect(Number(at('tv-two', u)) + Number(at('tv-grab', u)), `at ${u.toFixed(2)}`).toBe(1)
  for (const [what, row] of Object.entries(TOUCHES) as [string, Touch][]) if (row.from) for (const id of row.acts) expect(ACTS.get(id)!.from, `${what}: ${id}`).toBe(row.from)
})
test('what is a couple’s is for two who are grown: its row, its acts and its scenes say so, and the two bodies do not begin otherwise', () => {
  const couples = (Object.entries(TOUCHES) as [TouchName, Touch][]).filter(([, t]) => t.couple)
  expect(couples.map(([what]) => what)).toEqual(['shoulder-rest', 'slow-dance', 'hand-walk', 'couple-kiss', 'couple-hug'])
  for (const [what, { from, acts }] of couples) {
    expect(from, what).toBe(18)
    const scenes = ROWS.scenes.filter((s) => s.roles.some((r) => acts.includes(r.act)))
    expect(scenes.length, what).toBeGreaterThan(0)
    for (const s of scenes) expect([s.from, ...s.roles.map((r) => r.who)], s.id).toEqual([18, 'grown', 'grown'])
    // (whoever asks, and with whatever: a child, a teenager, somebody of no known age)
    const [a, b] = [one('tall', 1), one('short', 2)]
    for (const ages of [[17, 30], [30, 17], [40, 9], [30, undefined], undefined] as ([number, number | undefined] | undefined)[])
      expect(() => pair(a, b, what, null, 0.1, { ages }), `${what} ${ages?.join()}`).toThrow('grown')
    expect(() => pair(a, b, what, null, 0.1, { ages: [18, 80] }), what).not.toThrow()
  }
  // (a child's own: a comfort, a hug, a hand to hold)
  const [a, b] = [one('tall', 1), one('short', 2)]
  for (const what of ['comfort', 'hug', 'walk'] as const) expect(() => pair(a, b, what, null, 0.1, { ages: [40, 7] }), what).not.toThrow()
})
