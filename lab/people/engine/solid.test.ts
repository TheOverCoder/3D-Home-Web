import { Matrix4, SphereGeometry } from 'three'
import { expect, it } from 'vitest'
import { Moving, Solid } from './solid'

it('is as far from a ball as the ball says, in and out, and goes with its bone', () => {
  const g = new SphereGeometry(0.1, 48, 32)
  const at = (k: 'position' | 'normal') => g.getAttribute(k).array
  const s = Solid.of(at('position'), at('normal'), g.index!.array, () => true)!
  let most = 0
  for (let i = 0; i < 2000; i++) {
    const [r, a, b] = [0.06 + 0.058 * ((i * 0.618) % 1), i * 2.4, Math.acos(1 - (2 * (i + 0.5)) / 2000)]
    const [x, y, z] = [r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)]
    const d = s.off(x, y, z)
    if (r > 0.086 && r < 0.114) most = Math.max(most, Math.abs(d - (r - 0.1)))
    expect((s.out.x * x + s.out.y * y + s.out.z * z) / r).toBeGreaterThan(r > 0.086 && r < 0.114 ? 0.96 : 0) // (deep in, only that the way is out)
  }
  expect(most).toBeLessThan(0.0012)
  expect(s.off(0, 0, 0)).toBeLessThan(-0.06)
  expect(s.off(1, 0, 0)).toBe(9)
  const m = new Moving(s)
  m.place(new Matrix4().makeTranslation(1, 0, 0))
  m.place(new Matrix4().makeTranslation(1, 2, 0))
  const o = new Float64Array(6)
  expect(m.off(1.11, 2, 0, o)).toBeCloseTo(0.01, 3)
  expect([...o.slice(0, 1), ...o.slice(3)].map((v) => +v.toFixed(2))).toEqual([1, 0, 2, 0])
})
