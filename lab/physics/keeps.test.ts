import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { dice } from '../engines/base/dice'
import { G } from './formulas'
import { PHYS } from './matters'
import { BENCH, whirlOf } from './scenes/bench'
import type { Bench } from './scenes/bench'
import { without, type LawId } from './switch'
import { World, type Thing } from './world'

// What no law may break, however many are added: nothing comes from nowhere. What moves all together goes on moving all together, what
// turns goes on turning, and of energy there is never more than there was. And a push does what the book says.

/** the energy of the world, its momentum, and how much all of it turns round its middle */
function all(w: World) {
  const [p, l] = [new Vector3(), new Vector3()]
  for (const b of w.bodies) {
    if (b.held || b.broken) continue
    p.addScaledVector(b.v, b.kg)
    l.add(whirlOf(b)).add(b.at.clone().cross(b.v).multiplyScalar(b.kg))
  }
  return { p, l, e: w.energy() }
}
const EMPTY: LawId[] = ['gravity', 'air', 'strength']
const FORMS = ['box', 'ball', 'drum', 'rod'] as const
const MATTERS = ['wood', 'stone', 'rubber', 'iron', 'cushion'] as const
const any = (r: ReturnType<typeof dice>, id: string, o: Partial<Thing> & Pick<Thing, 'at'>): Thing => {
  const [form, s] = [r.pick(FORMS), 0.06 + r() * 0.08]
  const size: Thing['size'] = form === 'ball' ? [s] : form === 'box' ? [s, s * 0.7, s] : [s * 0.6, s * 1.3]
  return { id, is: r.pick(MATTERS), kg: 0.4 + r() * 4, form, size, spin: [r() * 4, r() * 4, r() * 4], ...o }
}

it('what turns by itself keeps how much it turns, and its energy', () => {
  without(EMPTY, () => {
    const r = dice(3).of('alone')
    for (let n = 0; n < 30; n++) {
      const w = new World([any(r, 'a', { at: [0, 0, 0], spin: [r() * 12, r() * 12, r() * 12] })])
      const was = all(w)
      for (let k = 0; k < 240; k++) w.run(1 / 120)
      const is = all(w)
      expect(is.l.distanceTo(was.l) / was.l.length()).toBeLessThan(1e-6)
      expect(is.e / was.e).toBeCloseTo(1, 4)
    }
  })
})
it('two that hit, of any form and matter: what moves and what turns is kept, and energy is not made', () => {
  without(EMPTY, () => {
    const r = dice(7).of('pairs')
    const turned: number[] = []
    const gains: string[] = []
    for (let n = 0; n < 400; n++) {
      const w = new World([0, 1].map((k) => any(r, `${k}`, { at: [k ? 0.25 : -0.25, r() * 0.06, r() * 0.06], v: [k ? -1.5 : 1.5, 0, 0] })))
      const was = all(w)
      const size = w.bodies.reduce((q, b) => q + b.kg * b.v.length(), 0)
      for (let k = 0; k < 120; k++) w.run(1 / 120)
      const is = all(w)
      expect(is.p.distanceTo(was.p) / size, `${n}`).toBeLessThan(1e-9)
      if (is.e > 1.001 * was.e) gains.push(w.bodies.map((b) => b.form).sort().join('+')) // prettier-ignore
      turned.push(is.l.distanceTo(was.l) / (size * 0.08))
    }
    turned.sort((a, b) => a - b)
    // (an edge that crosses an edge is not felt, only corners and rims are: a few drums and rods are deep in the other before they
    // meet, and get out with more than they came with. ISSUES.md; 8 of a thousand)
    expect(gains.filter((f) => f.includes('ball') || f === 'box+box')).toEqual([])
    expect(gains.length).toBeLessThan(8)
    expect(turned[200]).toBeLessThan(0.02)
    expect(turned[380]).toBeLessThan(0.1)
  })
})
/** whose energy comes from outside as well: a hand that throws, holds or moves a thing, wind and water */
const GIVEN = ['tray', 'topple', 'rope', 'air', 'float', 'whirl']
it.each(BENCH.filter((s) => !GIVEN.includes(s.of ?? s.id)).map((s) => [s.id, s] as const))('%s: never more energy than there was a moment before', (_, s) => {
  const r = s.make() as Bench
  // (a spring that is pressed gives back what it took: that is a moment)
  const last: number[] = []
  const most = r.world.energy()
  for (let k = 0; k < s.secs * 120; k++) {
    last.push(r.world.energy())
    if (last.length > 18) last.shift()
    r.step(1 / 120)
    expect(r.world.energy(), `${r.world.time.toFixed(2)}`).toBeLessThan(Math.max(...last) + 0.002 * Math.abs(most))
  }
})
it('a crate that is pushed slides or falls over at the push that the book says, and then gains as it says', () => {
  const [kg, hold, slide] = [20, PHYS.wood.stick, PHYS.wood.grip]
  for (const [hw, hh] of [
    [0.25, 0.25],
    [0.2, 0.5],
    [0.15, 0.7],
  ])
    // prettier-ignore
    for (const share of [0.15, 0.5, 0.9]) {
      const w = new World([
        { id: 'floor', is: 'wood', kg: 1, size: [4, 0.5, 4], at: [0, -0.5, 0], held: true, earth: true },
        { id: 'c', is: 'wood', kg, size: [hw, hh, 0.25], at: [0, hh, 0], touch: 400 },
      ])
      const [c, y] = [w.of('c'), share * 2 * hh]
      const [at, f] = [new Vector3(-hw, y - hh, 0), new Vector3()]
      // (a hand comes to its push in a fifth of a second: nothing is pushed all at once)
      let now = 0
      const go = (secs: number, push: number) => {
        for (let k = 0; k < secs * 120; k++) w.run(1 / 120, () => w.push(c, at, f.set((now += (push - now) * 0.04), 0, 0)))
      }
      const [slides, tips] = [hold * kg * G, (kg * G * hw) / y]
      const least = Math.min(slides, tips)
      const says = `${hw * 2}×${hh * 2} at ${y.toFixed(2)}`
      go(0.3, 0)
      go(1.5, 0.9 * least)
      // (it stands: what it gave under the hand as the push came is millimetres)
      expect(c.v.length() + Math.abs(c.w.z), says).toBeLessThan(0.001)
      expect(Math.abs(c.at.x), says).toBeLessThan(0.01)
      if (Math.abs(slides / tips - 1) < 0.1) continue
      go(0.9, 1.12 * least)
      if (slides < tips) {
        const v = c.v.x
        go(0.3, 1.12 * least)
        expect((c.v.x - v) / 0.3 / ((1.12 * least) / kg - slide * G), says).toBeCloseTo(1, 1)
        expect(Math.abs(c.w.z), says).toBeLessThan(0.05)
      } else expect(-c.w.z, says).toBeGreaterThan(0.1)
    }
})
