import { expect, it } from 'vitest'
import { dice } from '../../engines/base/dice'
import { least, type Held } from '../../physics/least'
import { G } from '../../physics/formulas'
import { Band } from './girth'

const mean = (v: ArrayLike<number>) => Array.from(v).reduce((s, q) => s + q, 0) / v.length

it('what has weight on a spring comes to rest where the book says, and its energy never grows, in any step', () => {
  for (const [kg, k] of [
    [1, 100],
    [70, 20000],
    [0.01, 5],
  ])
    for (const h of [1 / 240, 1 / 60, 1 / 10]) {
      const held: Held = (x, g, H) => {
        if (g) g[0] += k * x[0] - kg * G
        if (H) H[0] += k
        return 0.5 * k * x[0] ** 2 - kg * G * x[0]
      }
      const [x, v] = [new Float64Array(1), new Float64Array(1)]
      let was = 0
      for (let t = 0; t < 60; t += h) {
        least(x, v, kg, h, held)
        const now = held(x, null, null) + 0.5 * kg * v[0] ** 2
        expect(now).toBeLessThan(was + 1e-9 * kg)
        was = now
      }
      expect(x[0] / ((kg * G) / k)).toBeCloseTo(1, 3)
    }
})
it('a band goes as deep into a body as the book says: any waist, cloth, flesh and size', () => {
  const r = dice(7)
  const of = (lo: number, hi: number) => lo + (hi - lo) * r()
  for (let n = 0; n < 60; n++) {
    const wide = of(0.1, 0.24)
    const b = new Band({ round: [wide, wide * of(0.75, 1), wide * of(0.75, 1)], high: of(0.02, 0.06), pulls: 300 * 100 ** r(), flesh: of(120000, 600000) })
    b.rest = b.way * of(0.88, 0.99)
    for (let k = 0; k < 90; k++) b.step(1 / 60)
    const says = JSON.stringify([b.g, b.rest / b.way])
    expect(Math.abs(mean(b.deep) / b.book - 1), says).toBeLessThan(0.15)
    // (at rest it is at rest)
    const was = mean(b.deep)
    b.step(0.5)
    expect(Math.abs(mean(b.deep) - was), says).toBeLessThan(1e-5)
  }
})
it('a band that is not small on them does not press, and the smaller it is the deeper it goes', () => {
  const on = (wide: number, small: number) => {
    const b = new Band({ round: [wide, wide, wide], high: 0.04, pulls: 30000, flesh: 200000 })
    b.rest = b.way * (1 - small)
    b.step(1.5)
    return mean(b.deep)
  }
  expect(on(0.15, 0)).toBeLessThan(1e-6)
  expect(on(0.15, -0.05)).toBeLessThan(1e-6)
  expect(on(0.15, 0.1)).toBeGreaterThan(on(0.15, 0.05))
})
