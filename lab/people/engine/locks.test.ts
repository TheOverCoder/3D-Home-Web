import { expect, it } from 'vitest'
import { HAIRS } from '../../physics/scenes/body'

// A head that turns and stops, at the pace of a good phone and of one that is stuck: the hair goes as far on both.
const farthest = (each: number) => {
  const s = HAIRS[0].make()
  let far = 0
  for (let t = 0; t < 3; t += 1 / each) {
    s.step(1 / each)
    if (t > 0.5) far = Math.max(far, ...s.actors[0].sway.locks!.look().tips.map((q) => q.length()))
  }
  return far
}
it('hair swings as far on a slow device as on a quick one', () => {
  const quick = farthest(60)
  expect(quick).toBeGreaterThan(0.02)
  for (const each of [30, 15, 6]) expect(farthest(each), `${each} pictures a second`).toBeLessThan(quick * 1.35)
}, 20000)
