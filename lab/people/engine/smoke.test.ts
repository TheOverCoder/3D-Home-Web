import { Vector3, type Group, type Mesh } from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { FAMILIES, memberOf } from '../../engines/motion/needs'
import { mannequin } from '../../engines/motion/figure'
import { Mover } from '../../engines/motion/mover'
import type { Person } from './assemble'
import { InHands } from './hands'
import type { Holding } from './hold'
import { shapeOf } from './people'
import { DISCS, type Smoke } from './smoke'

// Who smokes: what drifts from it and when, the flame at the end of what it lights, the tray under what is tapped.

afterEach(() => vi.unstubAllGlobals())
type Thing = { hold: Holding; smoke?: Smoke; fire?: Mesh; flame?: boolean }
function someone(act: string, what = 'cigarette') {
  const m = mannequin(shapeOf({ height: 1.7, age: 30, frame: 0.6, weight: 0, muscle: 0.2 }))
  const mv = new Mover({}, 2)
  mv.meet(m)
  mv.do(act, { left: false, at: 0 })
  const hands = new InHands(m as unknown as Person, mv)
  hands.ask(act, 1, null, { refs: { 'fam:smoke': memberOf('smoke', what) }, age: 30 })
  let t = 0
  return {
    mv,
    hands,
    root: m.root as unknown as Group,
    lips: () => (m as unknown as Person).bones.head.localToWorld(new Vector3(...mv.figure.lips)),
    things: () => (hands as unknown as { things: Thing[] }).things,
    /** on until this much of the round is over, or so long at the most (seconds) */
    to(u: number, most = 12) {
      for (let k = 0; k < most * 30 && mv.through < u; k++) {
        mv.step(m, (t += 1 / 30), 1 / 30)
        m.root.updateWorldMatrix(true, true)
        hands.step()
      }
    },
  }
}
/** The discs of a smoker that are seen: how strong each is, the ember first, then the line over it, then the breath. */
const strong = (s: Smoke) => Array.from({ length: DISCS }, (_, k) => s.mesh.geometry.getAttribute('how').getY(k * 4))
const breath = (s: Smoke) =>
  strong(s)
    .slice(5)
    .filter((q) => q > 0.01).length

test('the breath comes after the draw and not in it; the ember is brighter in it; one draw of few triangles', () => {
  const p = someone('smoke')
  const [{ smoke }] = p.things() as [Required<Thing>]
  expect(smoke.mesh.geometry.index!.count / 3).toBeLessThanOrEqual(30)
  p.to(0.1)
  const rest = smoke.glows
  expect([strong(smoke)[0] > 0, breath(smoke)]).toEqual([true, 0])
  p.to(0.33)
  expect(smoke.glows).toBeGreaterThan(rest + 0.4)
  expect(breath(smoke)).toBe(0)
  p.to(0.49)
  expect(breath(smoke)).toBeGreaterThan(3)
  p.to(0.98)
  expect(breath(smoke)).toBe(0)
})
test.each(['cigarette', 'cigar', 'vape'])('the breath goes up from the lips, over no neck, and is gone a hand from the face: %s', (what) => {
  const p = someone('smoke', what)
  const [{ smoke }] = p.things() as [Required<Thing>]
  const [at, how] = ['at', 'how'].map((n) => smoke.mesh.geometry.getAttribute(n))
  let [low, far, most] = [0, 0, 0]
  for (let u = 0.02; u < 0.98; u += 0.01) {
    p.to(u)
    const lips = p.lips()
    for (let k = 5; k < DISCS; k++) {
      if (how.getY(k * 4) < 0.02) continue
      most++
      low = Math.min(low, at.getY(k * 4) - how.getX(k * 4) - lips.y)
      far = Math.max(far, Math.hypot(at.getX(k * 4) - lips.x, at.getY(k * 4) - lips.y, at.getZ(k * 4) - lips.z))
    }
  }
  expect(most).toBeGreaterThan(20)
  // (the chin is 4 to 5 cm under the lips)
  expect(low).toBeGreaterThan(-0.04)
  expect(far).toBeLessThan(0.24)
})
test('under less motion nothing drifts, and what has no ember has no line', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const p = someone('smoke')
  const [{ smoke }] = p.things() as [Required<Thing>]
  for (const u of [0.1, 0.33, 0.5, 0.6]) {
    p.to(u)
    expect(strong(smoke).map((q) => q > 0.01)).toEqual([true, ...Array.from({ length: DISCS - 1 }, () => false)])
  }
  vi.unstubAllGlobals()
  const v = someone('smoke', 'vape')
  v.to(0.12)
  expect(strong((v.things()[0] as Required<Thing>).smoke).every((q) => q < 0.01)).toBe(true)
})
test.each(FAMILIES.lit.kinds)('the flame comes to the end of what is in the lips, and then that burns: %s', (what) => {
  const p = someone('smoke-light', what)
  const [lighter, smoked] = p.things()
  p.to(0.15)
  expect([lighter.fire!.visible, smoked.fire!.visible]).toEqual([false, false])
  p.to(0.56)
  p.root.updateWorldMatrix(true, true)
  const [flame, end] = [lighter.hold.held.flame!, smoked.hold.held.burns!].map((at, k) => [lighter, smoked][k].hold.group.localToWorld(new Vector3(...at)))
  expect(flame.distanceTo(end)).toBeLessThan(0.02)
  expect([lighter.fire!.visible, smoked.fire!.visible]).toEqual([true, true])
})
test('what is lit is smoked next, by itself and with the same thing', () => {
  const p = someone('smoke-light', 'cigar')
  p.to(2, 6)
  expect(p.mv.act?.id).toBe('smoke')
  expect(p.things().map((q) => [(q as unknown as { what: string }).what, q.hold.side])).toEqual([['cigar', 'R']])
})
test('what is tapped is over the tray and what is put out is left there: the hand is empty, and nothing falls beside', () => {
  const tray = (p: ReturnType<typeof someone>) => (p.hands as unknown as { by: { built: { root: Group } } }).by.built.root.position
  const end = ({ hold }: Thing) => hold.group.localToWorld(new Vector3(...hold.held.burns!))
  const beside = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z)
  const p = someone('smoke-tap')
  p.to(0.45)
  p.root.updateWorldMatrix(true, true)
  expect(beside(end(p.things()[0]), tray(p))).toBeLessThan(0.05)
  const q = someone('smoke-out')
  q.to(0.55)
  q.root.updateWorldMatrix(true, true)
  expect(beside(end(q.things()[0]), tray(q))).toBeLessThan(0.05)
  expect(q.things()[0].hold.group.visible).toBe(true)
  q.to(0.8)
  expect(q.things()[0].hold.group.visible).toBe(false)
})
